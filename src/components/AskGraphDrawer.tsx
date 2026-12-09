import { MessageSquare, Send, X, ExternalLink, Loader2, Network } from "lucide-react";
import React, { useState } from "react";

import { askBrowseGraph, GraphRagAnswer } from "@/lib/agents/graphRagQA";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  meta?: GraphRagAnswer;
}

export const AskGraphDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  hasApiKey: boolean;
}> = ({ open, onClose, hasApiKey }) => {
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    setInput("");
    setTurns((prev) => [...prev, { role: "user", content: q }]);
    setLoading(true);

    try {
      const res = await askBrowseGraph(q);
      setTurns((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, meta: res },
      ]);
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Failed to query EulerianView.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed right-4 top-16 bottom-4 z-30 flex w-[400px] max-w-[92vw] flex-col rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <MessageSquare className="h-4 w-4 text-indigo-400" />
          Ask EulerianView (GraphRAG)
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        {turns.length === 0 && (
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 text-xs leading-relaxed text-zinc-400">
            Ask anything about the pages you&apos;ve read. EulerianView combines
            PGlite <code className="text-zinc-200">pgvector</code> similarity
            search with extracted knowledge graph relationships and answers using
            Google Gemini.
          </div>
        )}

        {turns.map((turn, idx) => (
          <div
            key={idx}
            className={`rounded-xl p-3 ${
              turn.role === "user"
                ? "ml-8 bg-indigo-600/20 text-zinc-100 border border-indigo-500/30"
                : "mr-4 bg-zinc-900/90 text-zinc-200 border border-zinc-800"
            }`}
          >
            <div className="whitespace-pre-wrap text-[13px] leading-relaxed">
              {turn.content}
            </div>

            {turn.meta && turn.meta.citations.length > 0 && (
              <div className="mt-2.5 space-y-1 border-t border-zinc-800 pt-2">
                <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  Sources
                </div>
                {turn.meta.citations.map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 truncate text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{c.title}</span>
                  </a>
                ))}
              </div>
            )}

            {turn.meta && turn.meta.matchedTriples.length > 0 && (
              <details className="mt-2 border-t border-zinc-800 pt-2">
                <summary className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200">
                  <Network className="h-3 w-3" />
                  {turn.meta.matchedTriples.length} graph triples used
                </summary>
                <ul className="mt-1.5 space-y-1 text-[11px] text-zinc-500">
                  {turn.meta.matchedTriples.slice(0, 8).map((t, i) => (
                    <li key={i} className="truncate">
                      {t}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
            Retrieving graph &amp; vector context...
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-zinc-800 p-3"
      >
        <input
          type="text"
          disabled={!hasApiKey || loading}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            hasApiKey
              ? "Ask across your browsing graph..."
              : "Configure Gemini API key in Options..."
          }
          className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={!hasApiKey || loading || !input.trim()}
          className="rounded-xl bg-indigo-600 p-2 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
