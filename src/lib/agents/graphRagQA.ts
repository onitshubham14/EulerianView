import { generateText } from "ai";

import { embedSingleText, getGeminiChatModel } from "@/lib/agents/googleAI";
import { getAllKnowledgeGraphsFromDB } from "@/lib/storage/knowledgeGraphDB";
import {
  searchVectorEmbeddings,
  VectorSearchRow,
} from "@/lib/storage/vectorDB";
import { KnowledgeGraphRecord } from "@/types";

export interface GraphRagCitation {
  url: string;
  title: string;
  snippet: string;
  score: number;
}

export interface GraphRagAnswer {
  answer: string;
  citations: GraphRagCitation[];
  matchedTriples: string[];
}

export async function askBrowseGraph(question: string): Promise<GraphRagAnswer> {
  const trimmed = question.trim();
  if (!trimmed) {
    throw new Error("Please enter a question.");
  }

  // 1. Vector retrieval from PGlite pgvector
  const queryEmbedding = await embedSingleText(trimmed);
  const vectorHits: VectorSearchRow[] = await searchVectorEmbeddings(
    queryEmbedding,
    0.15,
    12,
  );

  // 2. Graph retrieval from IndexedDB knowledge graphs
  const allGraphs: KnowledgeGraphRecord[] = await getAllKnowledgeGraphsFromDB();
  const hitUrls = new Set(vectorHits.map((v) => v.url));
  const queryTerms = trimmed
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const relevantGraphs = allGraphs.filter((g) => {
    if (hitUrls.has(g.id)) return true;
    const text =
      `${g.title} ${g.summary} ${g.nodes.map((n) => n.id).join(" ")}`.toLowerCase();
    return queryTerms.some((term) => text.includes(term));
  });

  const matchedTriples: string[] = [];
  for (const g of relevantGraphs.slice(0, 8)) {
    for (const rel of g.relationships.slice(0, 12)) {
      matchedTriples.push(
        `(${rel.sourceNodeId} -[${rel.relationshipType}]-> ${rel.targetNodeId}) [source: ${g.title || g.id}]`,
      );
    }
  }

  // Build deduplicated citations
  const citationMap = new Map<string, GraphRagCitation>();
  for (const row of vectorHits) {
    if (!citationMap.has(row.url)) {
      citationMap.set(row.url, {
        url: row.url,
        title: row.title || row.url,
        snippet: row.content.slice(0, 220),
        score: row.score,
      });
    }
  }
  for (const g of relevantGraphs) {
    if (!citationMap.has(g.id) && citationMap.size < 6) {
      citationMap.set(g.id, {
        url: g.id,
        title: g.title || g.id,
        snippet: g.summary,
        score: 0.5,
      });
    }
  }

  const citations = Array.from(citationMap.values()).slice(0, 6);

  if (vectorHits.length === 0 && relevantGraphs.length === 0) {
    return {
      answer:
        "I couldn't find any matching pages in your EulerianView knowledge base yet. Browse a few pages (or open a page and click 'Index Page' in the Side Panel) and try again.",
      citations: [],
      matchedTriples: [],
    };
  }

  const passagesContext = vectorHits
    .slice(0, 8)
    .map(
      (h, idx) =>
        `[${idx + 1}] Title: ${h.title || h.url}\nURL: ${h.url}\nPassage: ${h.content}`,
    )
    .join("\n\n");

  const graphContext = matchedTriples.slice(0, 40).join("\n");

  const model = await getGeminiChatModel();
  const { text } = await generateText({
    model,
    temperature: 0.2,
    system: `You are EulerianView, a personal GraphRAG assistant answering questions strictly from the user's indexed browsing history, retrieved passages, and knowledge graph relationships.
Cite supporting pages clearly by title or URL. If the retrieved context doesn't contain enough information, state what is missing honestly.`,
    prompt: `User Question: ${trimmed}

### Retrieved Passages:
${passagesContext || "None"}

### Knowledge Graph Relationships:
${graphContext || "None"}`,
  });

  return {
    answer: text,
    citations,
    matchedTriples: matchedTriples.slice(0, 20),
  };
}
