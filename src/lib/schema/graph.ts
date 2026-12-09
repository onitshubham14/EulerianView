import { z } from "zod";

export const GraphNodeSchema = z.object({
  id: z
    .string()
    .min(1)
    .describe("Human-readable canonical entity or concept name (never a numeric ID)."),
  type: z
    .string()
    .min(1)
    .describe(
      "Basic elementary category label such as Person, Organization, Technology, Concept, Product, Topic, Place, or Event.",
    ),
  description: z
    .string()
    .optional()
    .describe("Optional short 1-sentence description of the entity in context."),
});

export const GraphRelationshipSchema = z.object({
  sourceNodeId: z.string().min(1),
  sourceNodeType: z.string().min(1),
  relationshipType: z
    .string()
    .min(1)
    .describe("Concise uppercase relation label such as USES, CREATED_BY, PART_OF, COMPARES_TO, ABOUT."),
  targetNodeId: z.string().min(1),
  targetNodeType: z.string().min(1),
});

export const KnowledgeGraphExtractionSchema = z.object({
  summary: z
    .string()
    .describe("A concise 2-3 sentence summary of the page's key knowledge."),
  nodes: z.array(GraphNodeSchema).max(25).describe("Key entities and concepts."),
  relationships: z
    .array(GraphRelationshipSchema)
    .max(35)
    .describe("Directed relationships between extracted nodes."),
});

export type KnowledgeGraphExtraction = z.infer<
  typeof KnowledgeGraphExtractionSchema
>;
