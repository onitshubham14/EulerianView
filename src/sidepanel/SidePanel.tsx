import {
  Background,
  Edge,
  Node,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Loader2, RefreshCw, Settings, Sparkles } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCurrentTab } from "@/hooks/useCurrentTab";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { buildFlowGraph } from "@/lib/graph/layout";
import { getKnowledgeGraphFromDB } from "@/lib/storage/knowledgeGraphDB";
import { KnowledgeGraphRecord, RuntimeMessage } from "@/types";

const SidePanelInner: React.FC = () => {
  const tab = useCurrentTab();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dimensions = useResizeObserver(wrapperRef);
  const { fitView } = useReactFlow();

  const [record, setRecord] = useState<KnowledgeGraphRecord | null>(null);
  const [indexing, setIndexing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadGraph = useCallback(async () => {
    if (!tab.url) {
      setRecord(null);
      return;
    }
    const existing = await getKnowledgeGraphFromDB(tab.url);
    setRecord(existing ?? null);
  }, [tab.url]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  useEffect(() => {
    const listener = (message: RuntimeMessage) => {
      if (
        message.type === "INDEX_STATUS_UPDATE" &&
        message.url === tab.url
      ) {
        if (message.status === "indexing") {
          setIndexing(true);
          setStatusMsg(message.message ?? "Indexing...");
        } else {
          setIndexing(false);
          setStatusMsg(message.message ?? null);
          if (message.status === "done") {
            loadGraph();
          }
        }
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [tab.url, loadGraph]);

  const flow = useMemo(
    () =>
      record
        ? buildFlowGraph([record], dimensions)
        : { nodes: [] as Node[], edges: [] as Edge[] },
    [record, dimensions],
  );

  useEffect(() => {
    if (flow.nodes.length > 0) {
      const id = setTimeout(() => fitView({ padding: 0.15 }), 80);
      return () => clearTimeout(id);
    }
  }, [flow.nodes, fitView]);

  const handleIndexNow = async () => {
    if (!tab.id || indexing) return;
    setIndexing(true);
    setStatusMsg("Extracting & building graph...");
    chrome.runtime.sendMessage(
      { type: "INDEX_TAB_NOW", tabId: tab.id } satisfies RuntimeMessage,
      (res) => {
        if (chrome.runtime.lastError || !res?.ok) {
          setIndexing(false);
          setStatusMsg(
            res?.error ||
              "Reload this page first so the content script can attach.",
          );
        }
      },
    );
  };

  return (
    <div className="flex h-screen w-full flex-col bg-[#09090b] text-zinc-100">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2.5">
        <div className="min-w-0 flex-1 pr-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            Page Knowledge Graph
          </div>
          <div className="truncate text-[11px] text-zinc-500">
            {tab.title || tab.url || "No active HTTP tab"}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!tab.id || indexing || !/^https?:\/\//i.test(tab.url)}
            onClick={handleIndexNow}
            className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            {indexing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            {record ? "Re-index" : "Index"}
          </button>
          <button
            type="button"
            onClick={() => chrome.runtime.openOptionsPage()}
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:text-zinc-100"
            title="Settings"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="border-b border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-[11px] text-zinc-300">
          {statusMsg}
        </div>
      )}

      {record?.summary && (
        <div className="border-b border-zinc-800 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-zinc-300">
          {record.summary}
        </div>
      )}

      <div ref={wrapperRef} className="relative flex-1">
        {record && flow.nodes.length > 0 ? (
          <ReactFlow
            fitView
            colorMode="dark"
            nodes={flow.nodes}
            edges={flow.edges}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#27272a" gap={18} />
          </ReactFlow>
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-zinc-500">
            {indexing
              ? "Generating knowledge graph with Google Gemini..."
              : "No graph stored for this page yet. Click Index to extract its entities & relationships."}
          </div>
        )}
      </div>
    </div>
  );
};

export default function SidePanel() {
  return (
    <ReactFlowProvider>
      <SidePanelInner />
    </ReactFlowProvider>
  );
}
