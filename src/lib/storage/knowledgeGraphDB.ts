import { openDB } from "idb";

import { KnowledgeGraphData, KnowledgeGraphRecord } from "@/types";

const DB_NAME = "knowledgeGraphDB";
const STORE_NAME = "knowledgeGraphs";

const dbPromise = openDB(DB_NAME, 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
      store.createIndex("createdAt", "createdAt");
    }
  },
});

export async function saveKnowledgeGraphToDB(
  url: string,
  title: string,
  graph: KnowledgeGraphData,
): Promise<KnowledgeGraphRecord> {
  const db = await dbPromise;
  const existing = await db.get(STORE_NAME, url);
  const now = new Date().toISOString();
  const record: KnowledgeGraphRecord = {
    id: url,
    title,
    summary: graph.summary,
    nodes: graph.nodes,
    relationships: graph.relationships,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.put(STORE_NAME, record);
  return record;
}

export async function getKnowledgeGraphFromDB(
  url: string,
): Promise<KnowledgeGraphRecord | undefined> {
  const db = await dbPromise;
  return await db.get(STORE_NAME, url);
}

export async function getRecentKnowledgeGraphsFromDB(
  days = 10,
): Promise<KnowledgeGraphRecord[]> {
  const db = await dbPromise;
  const all: KnowledgeGraphRecord[] = await db.getAll(STORE_NAME);
  if (days <= 0) {
    return all.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  cutoff.setHours(0, 0, 0, 0);

  return all
    .filter((item) => new Date(item.createdAt) >= cutoff)
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
}

export async function getAllKnowledgeGraphsFromDB(): Promise<
  KnowledgeGraphRecord[]
> {
  return getRecentKnowledgeGraphsFromDB(0);
}

export async function deleteKnowledgeGraphFromDB(url: string): Promise<void> {
  const db = await dbPromise;
  await db.delete(STORE_NAME, url);
}

export async function clearKnowledgeGraphsDB(): Promise<void> {
  const db = await dbPromise;
  await db.clear(STORE_NAME);
}
