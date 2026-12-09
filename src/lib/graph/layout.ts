import { Edge, MarkerType, Node } from "@xyflow/react";
import * as d3 from "d3";

import { KnowledgeGraphRecord } from "@/types";

const PALETTE = [
  "#6366f1", // indigo
  "#3b82f6", // blue
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ec4899", // pink
  "#8b5cf6", // violet
  "#06b6d4", // cyan
  "#f97316", // orange
];

const typeColorCache = new Map<string, string>();

export function getColorForNodeType(type: string): string {
  const key = (type || "Concept").toLowerCase();
  const cached = typeColorCache.get(key);
  if (cached) return cached;
  const color = PALETTE[typeColorCache.size % PALETTE.length];
  typeColorCache.set(key, color);
  return color;
}

export function getContrastingTextColor(hexColor: string): string {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#09090b" : "#ffffff";
}

function deterministicOffset(seed: string, span: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return (Math.abs(hash) % Math.max(100, span)) - span / 2;
}

export interface MergedGraphMeta {
  nodes: Node[];
  edges: Edge[];
  nodeDetails: Map<
    string,
    {
      id: string;
      type: string;
      description?: string;
      sourceUrls: Array<{ url: string; title: string }>;
    }
  >;
}

/**
 * Merges one or more KnowledgeGraphRecords into a deduplicated ReactFlow graph
 * and runs a d3 force-directed simulation.
 */
export function buildFlowGraph(
  records: KnowledgeGraphRecord[],
  dimensions: { width: number; height: number },
): MergedGraphMeta {
  const nodeDetails = new Map<
    string,
    {
      id: string;
      type: string;
      description?: string;
      sourceUrls: Array<{ url: string; title: string }>;
    }
  >();

  const canonicalIdMap = new Map<string, string>();
  const edgeSet = new Map<
    string,
    { source: string; target: string; label: string }
  >();

  for (const record of records) {
    for (const n of record.nodes) {
      const normalizedKey = n.id.trim().toLowerCase();
      if (!normalizedKey) continue;

      if (!canonicalIdMap.has(normalizedKey)) {
        canonicalIdMap.set(normalizedKey, n.id.trim());
      }
      const canonicalId = canonicalIdMap.get(normalizedKey)!;
      const existing = nodeDetails.get(canonicalId);

      if (existing) {
        if (!existing.description && n.description) {
          existing.description = n.description;
        }
        if (!existing.sourceUrls.some((s) => s.url === record.id)) {
          existing.sourceUrls.push({
            url: record.id,
            title: record.title || record.id,
          });
        }
      } else {
        nodeDetails.set(canonicalId, {
          id: canonicalId,
          type: n.type || "Concept",
          description: n.description,
          sourceUrls: [{ url: record.id, title: record.title || record.id }],
        });
      }
    }

    for (const rel of record.relationships) {
      const srcKey = rel.sourceNodeId.trim().toLowerCase();
      const tgtKey = rel.targetNodeId.trim().toLowerCase();
      const srcId = canonicalIdMap.get(srcKey) ?? rel.sourceNodeId.trim();
      const tgtId = canonicalIdMap.get(tgtKey) ?? rel.targetNodeId.trim();
      if (!srcId || !tgtId || srcId === tgtId) continue;

      if (!nodeDetails.has(srcId)) {
        nodeDetails.set(srcId, {
          id: srcId,
          type: rel.sourceNodeType || "Concept",
          sourceUrls: [{ url: record.id, title: record.title || record.id }],
        });
      }
      if (!nodeDetails.has(tgtId)) {
        nodeDetails.set(tgtId, {
          id: tgtId,
          type: rel.targetNodeType || "Concept",
          sourceUrls: [{ url: record.id, title: record.title || record.id }],
        });
      }

      const edgeKey = `${srcId}::${rel.relationshipType}::${tgtId}`;
      if (!edgeSet.has(edgeKey)) {
        edgeSet.set(edgeKey, {
          source: srcId,
          target: tgtId,
          label: rel.relationshipType,
        });
      }
    }
  }

  const width = Math.max(400, dimensions.width);
  const height = Math.max(400, dimensions.height);

  const simNodes: Array<
    Node & { x: number; y: number }
  > = Array.from(nodeDetails.values()).map((detail) => {
    const bg = getColorForNodeType(detail.type);
    const fg = getContrastingTextColor(bg);
    const multiPage = detail.sourceUrls.length > 1;
    return {
      id: detail.id,
      data: {
        label: detail.id,
        nodeType: detail.type,
        sourceCount: detail.sourceUrls.length,
      },
      position: {
        x: width / 2 + deterministicOffset(`${detail.id}-x`, width * 0.7),
        y: height / 2 + deterministicOffset(`${detail.id}-y`, height * 0.7),
      },
      x: width / 2 + deterministicOffset(`${detail.id}-x`, width * 0.7),
      y: height / 2 + deterministicOffset(`${detail.id}-y`, height * 0.7),
      style: {
        backgroundColor: bg,
        color: fg,
        padding: multiPage ? "8px 12px" : "6px 10px",
        borderRadius: "8px",
        border: multiPage ? "2px solid #f4f4f5" : "1px solid rgba(255,255,255,0.18)",
        fontWeight: multiPage ? 600 : 500,
      },
    };
  });

  const simLinks = Array.from(edgeSet.values()).map((e) => ({ ...e }));

  if (simNodes.length > 0) {
    const simulation = d3
      .forceSimulation(simNodes as d3.SimulationNodeDatum[])
      .force("charge", d3.forceManyBody().strength(-320))
      .force(
        "link",
        d3
          .forceLink(simLinks)
          .id((d: d3.SimulationNodeDatum) => (d as { id: string }).id)
          .distance(150),
      )
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide(55))
      .stop();

    for (let i = 0; i < 120; i++) {
      simulation.tick();
    }
  }

  const nodes: Node[] = simNodes.map((n) => ({
    id: n.id,
    data: n.data,
    position: { x: n.x, y: n.y },
    style: n.style,
  }));

  const edges: Edge[] = Array.from(edgeSet.entries()).map(([key, e]) => ({
    id: key,
    source: e.source,
    target: e.target,
    label: e.label,
    markerEnd: { type: MarkerType.ArrowClosed, color: "#71717a" },
    style: { stroke: "#52525b", strokeWidth: 1.5 },
    labelStyle: { fill: "#a1a1aa", fontSize: 10 },
    labelBgStyle: { fill: "#18181b", fillOpacity: 0.85 },
  }));

  return { nodes, edges, nodeDetails };
}
