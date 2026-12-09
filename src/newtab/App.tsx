import {
  Background,
  Controls,
  Node,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  MessageSquare,
  Settings,
  RefreshCw,
  Sparkles,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AskGraphDrawer } from "@/components/AskGraphDrawer";
import { CommandMenu } from "@/components/CommandMenu";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { isChromeAIAvailable } from "@/lib/agents/localAI";
import { buildFlowGraph, MergedGraphMeta } from "@/lib/graph/layout";
import { getSettings } from "@/lib/settings";
import { getRecentKnowledgeGraphsFromDB } from "@/lib/storage/knowledgeGraphDB";
import { KnowledgeGraphRecord } from "@/types";

type TimeRange = 1 | 7 | 30 | 0;

const NewTabCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const dimensions = useResizeObserver(containerRef);

  const [daysFilter, setDaysFilter] = useState<TimeRange>(7);
  const [records, setRecords] = useState<KnowledgeGraphRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [chromeAIReady, setChromeAIReady] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, nanoReady, graphs] = await Promise.all([
        getSettings(),
        isChromeAIAvailable(),
        getRecentKnowledgeGraphsFromDB(daysFilter),
      ]);
      setHasApiKey(Boolean(settings.googleApiKey));
      setChromeAIReady(nanoReady);
      setRecords(graphs);
    } finally {
      setLoading(false);
    }
  }, [daysFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Refresh automatically if background indexes a new page while New Tab is open
  useEffect(() => {
    const listener = (msg: { type?: string; status?: string }) => {
      if (msg.type === "INDEX_STATUS_UPDATE" && msg.status === "done") {
        loadData();
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [loadData]);

  const graphMeta: MergedGraphMeta = useMemo(
    () => buildFlowGraph(records, dimensions),
    [records, dimensions],
  );

  const selectedDetail = selectedNodeId
    ? graphMeta.nodeDetails.get(selectedNodeId)
    : undefined;

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <div
      ref={containerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#09090b] text-zinc-100"
    >
      {/* Top Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4">
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/85 px-3 py-1.5 backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
            <span className="text-sm font-semibold tracking-tight">
              EulerianView
            </span>
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
              {records.length} pages · {graphMeta.nodes.length} nodes
            </span>
          </div>

          <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-950/85 p-1 text-xs backdrop-blur-md">
            {(
              [
                [1, "Today"],
                [7, "7d"],
                [30, "30d"],
                [0, "All"],
              ] as Array<[TimeRange, string]>
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setDaysFilter(val)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  daysFilter === val
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className="hidden sm:flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/85 px-2.5 py-1.5 text-[11px] text-zinc-400 backdrop-blur-md"
            title="Chrome Built-in AI (Gemini Nano) status"
          >
            <Sparkles
              className={`h-3.5 w-3.5 ${
                chromeAIReady ? "text-emerald-400" : "text-zinc-500"
              }`}
            />
            {chromeAIReady ? "Chrome AI + Gemini" : "Gemini Cloud"}
          </div>

          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-600/20 px-3 py-1.5 text-xs font-medium text-indigo-200 backdrop-blur-md transition hover:bg-indigo-600/30"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Ask GraphRAG
          </button>

          <button
            type="button"
            onClick={loadData}
            title="Refresh graph"
            className="rounded-xl border border-zinc-800 bg-zinc-950/85 p-2 text-zinc-400 backdrop-blur-md hover:text-zinc-100"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={openOptions}
            title="Settings"
            className="rounded-xl border border-zinc-800 bg-zinc-950/85 p-2 text-zinc-400 backdrop-blur-md hover:text-zinc-100"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* API Key Warning Banner */}
      {!hasApiKey && (
        <div className="absolute top-16 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            onClick={openOptions}
            className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs text-amber-200 backdrop-blur-md hover:bg-amber-500/25"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            Google Gemini API key not set. Click here to configure EulerianView Settings.
          </button>
        </div>
      )}

      {/* Search Overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
        <div className="pointer-events-auto w-full max-w-[640px]">
          <CommandMenu hasApiKey={hasApiKey} />
        </div>
      </div>

      {/* Knowledge Graph Canvas */}
      <ReactFlow
        fitView
        colorMode="dark"
        nodes={graphMeta.nodes}
        edges={graphMeta.edges}
        onNodeClick={(_e, node: Node) => setSelectedNodeId(node.id)}
        onPaneClick={() => setSelectedNodeId(null)}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#27272a" gap={20} />
        <Controls />
      </ReactFlow>

      {/* Empty State */}
      {!loading && records.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="max-w-md rounded-2xl border border-zinc-800 bg-zinc-950/80 p-6 text-center backdrop-blur-md">
            <h2 className="text-base font-semibold text-zinc-100">
              Your Knowledge Graph is waiting
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Browse articles, docs, or papers in Chrome and EulerianView will
              automatically extract entities, build connections, and index
              embeddings into your local PGlite vector store.
            </p>
          </div>
        </div>
      )}

      {/* Selected Node Inspector */}
      {selectedDetail && (
        <div className="fixed bottom-4 left-4 z-20 w-80 max-w-[90vw] rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-indigo-300">
                {selectedDetail.type}
              </span>
              <h3 className="mt-1 text-sm font-semibold text-zinc-100">
                {selectedDetail.id}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              className="text-xs text-zinc-500 hover:text-zinc-300"
            >
              Close
            </button>
          </div>
          {selectedDetail.description && (
            <p className="mt-2 text-xs text-zinc-400">
              {selectedDetail.description}
            </p>
          )}
          <div className="mt-3 space-y-1 border-t border-zinc-800 pt-2">
            <div className="text-[11px] font-medium text-zinc-500">
              Appears in ({selectedDetail.sourceUrls.length}):
            </div>
            {selectedDetail.sourceUrls.slice(0, 5).map((s) => (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 truncate text-xs text-indigo-400 hover:text-indigo-300"
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{s.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      <AskGraphDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        hasApiKey={hasApiKey}
      />
    </div>
  );
};

export default function NewTabApp() {
  return (
    <ReactFlowProvider>
      <NewTabCanvas />
    </ReactFlowProvider>
  );
}
