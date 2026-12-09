import { PGlite, Results } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";

import { EMBEDDING_DIMENSIONS } from "@/lib/agents/googleAI";

export interface EmbeddingInput {
  url: string;
  title: string;
  content: string;
  embedding: number[];
}

export interface VectorSearchRow {
  id: number;
  url: string;
  title: string;
  content: string;
  score: number;
}

let dbPromise: Promise<PGlite> | null = null;
let schemaReady = false;

async function createPGliteInstance(): Promise<PGlite> {
  const isExtension =
    typeof chrome !== "undefined" && Boolean(chrome.runtime?.getURL);

  if (isExtension) {
    const [wasmRes, dataRes] = await Promise.all([
      fetch(chrome.runtime.getURL("pglite/pglite.wasm")),
      fetch(chrome.runtime.getURL("pglite/pglite.data")),
    ]);
    const wasmModule = await WebAssembly.compileStreaming(wasmRes);
    const fsBundle = await dataRes.blob();

    const vectorExt = {
      name: "pgvector",
      setup: async (_pg: unknown, emscriptenOpts: unknown) => ({
        emscriptenOpts,
        bundlePath: new URL(chrome.runtime.getURL("pglite/vector.tar.gz")),
      }),
    };

    const db = new PGlite("idb://browsegraph-db", {
      wasmModule,
      fsBundle,
      extensions: {
        vector: vectorExt,
      },
    });
    await db.waitReady;
    await initSchema(db);
    return db;
  }

  const db = new PGlite("idb://browsegraph-db", {
    extensions: {
      vector,
    },
  });
  await db.waitReady;
  await initSchema(db);
  return db;
}

export async function getDB(): Promise<PGlite> {
  if (!dbPromise) {
    dbPromise = createPGliteInstance().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export async function initSchema(db: PGlite): Promise<void> {
  if (schemaReady) return;
  await db.exec(`
    create extension if not exists vector;
    create table if not exists embeddings (
      id bigint primary key generated always as identity,
      url text not null,
      title text not null default '',
      content text not null,
      embedding vector(${EMBEDDING_DIMENSIONS}),
      created_at timestamptz not null default now()
    );
    create index if not exists embeddings_idx
      on embeddings using hnsw (embedding vector_ip_ops);
    create index if not exists embeddings_url_idx
      on embeddings (url);
  `);
  schemaReady = true;
}

export async function insertEmbeddings(
  dataArray: EmbeddingInput[],
): Promise<void> {
  if (dataArray.length === 0) return;
  const db = await getDB();

  await db.transaction(async (tx) => {
    // Replace previous chunks for the same URL if re-indexing
    const uniqueUrls = Array.from(new Set(dataArray.map((d) => d.url)));
    for (const url of uniqueUrls) {
      await tx.query(`DELETE FROM embeddings WHERE url = $1`, [url]);
    }

    for (const item of dataArray) {
      const vecJson = JSON.stringify(item.embedding);
      await tx.query(
        `INSERT INTO embeddings (url, title, content, embedding)
         VALUES ($1, $2, $3, $4)`,
        [item.url, item.title, item.content, vecJson],
      );
    }
  });
}

export async function searchVectorEmbeddings(
  embedding: number[],
  matchThreshold = 0.2,
  limit = 10,
): Promise<VectorSearchRow[]> {
  const db = await getDB();
  const vecJson = JSON.stringify(embedding);
  const res: Results<VectorSearchRow> = await db.query<VectorSearchRow>(
    `
    SELECT
      id,
      url,
      title,
      content,
      -(embeddings.embedding <#> $1) AS score
    FROM embeddings
    WHERE -(embeddings.embedding <#> $1) >= $2
    ORDER BY embeddings.embedding <#> $1 ASC
    LIMIT $3;
    `,
    [vecJson, matchThreshold, limit],
  );
  return res.rows;
}

export async function deleteEmbeddingsForUrl(url: string): Promise<void> {
  const db = await getDB();
  await db.query(`DELETE FROM embeddings WHERE url = $1`, [url]);
}

export async function getVectorStats(): Promise<{
  chunkCount: number;
  urlCount: number;
}> {
  const db = await getDB();
  const res = await db.query<{ chunk_count: string; url_count: string }>(
    `SELECT COUNT(*)::text AS chunk_count, COUNT(DISTINCT url)::text AS url_count FROM embeddings`,
  );
  const row = res.rows[0];
  return {
    chunkCount: Number(row?.chunk_count ?? 0),
    urlCount: Number(row?.url_count ?? 0),
  };
}

export async function clearVectorDB(): Promise<void> {
  const db = await getDB();
  await db.query(`TRUNCATE TABLE embeddings RESTART IDENTITY`);
}
