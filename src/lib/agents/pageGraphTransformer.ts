import { generateObject } from "ai";

import { getGeminiChatModel } from "@/lib/agents/googleAI";
import {
  KnowledgeGraphExtraction,
  KnowledgeGraphExtractionSchema,
} from "@/lib/schema/graph";
import { PageItem } from "@/types";

const GRAPH_SYSTEM_PROMPT = `
You are an expert Knowledge Graph extraction engine.
Given a webpage's title and content, extract a clean, accurate knowledge graph and a concise summary.

Rules:
1. Nodes represent key entities, concepts, technologies, people, organizations, or products explicitly present in the text.
2. Never use numeric IDs. Use canonical, human-readable names for node IDs (e.g., "PostgreSQL", "React Flow", "Google Gemini").
3. Keep node types elementary and consistent (e.g., "Technology", "Concept", "Person", "Organization", "Product", "Document", "Topic").
4. Relationships must use timeless, concise uppercase labels (e.g., "USES", "BUILT_BY", "DEPENDS_ON", "EXPLAINS", "INTEGRATES_WITH", "PART_OF").
5. Resolve coreferences to the single most complete entity name across the page.
6. Every relationship's sourceNodeId and targetNodeId should match an existing node id in the nodes list.
7. Do not invent facts outside the provided page text.
`.trim();

export async function generatePageKnowledgeGraph(
  page: PageItem,
): Promise<KnowledgeGraphExtraction> {
  const model = await getGeminiChatModel();
  const truncatedContent = page.content.slice(0, 24000);

  const { object } = await generateObject({
    model,
    maxRetries: 2,
    system: GRAPH_SYSTEM_PROMPT,
    prompt: `URL: ${page.url}\nTitle: ${page.title}\n\nContent:\n${truncatedContent}`,
    schema: KnowledgeGraphExtractionSchema,
    temperature: 0.1,
  });

  // Ensure every relationship references nodes present in the node set
  const nodeMap = new Map(object.nodes.map((n) => [n.id, n]));
  for (const rel of object.relationships) {
    if (!nodeMap.has(rel.sourceNodeId)) {
      nodeMap.set(rel.sourceNodeId, {
        id: rel.sourceNodeId,
        type: rel.sourceNodeType || "Concept",
      });
    }
    if (!nodeMap.has(rel.targetNodeId)) {
      nodeMap.set(rel.targetNodeId, {
        id: rel.targetNodeId,
        type: rel.targetNodeType || "Concept",
      });
    }
  }

  return {
    summary: object.summary,
    nodes: Array.from(nodeMap.values()),
    relationships: object.relationships,
  };
}
