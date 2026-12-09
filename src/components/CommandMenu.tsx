import { Command } from "cmdk";
import { Search, ExternalLink, Loader2 } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

import { embedSingleText } from "@/lib/agents/googleAI";
import {
  searchVectorEmbeddings,
  VectorSearchRow,
} from "@/lib/storage/vectorDB";

function buildSnippet(content: string, query: string, maxLength = 110): string {
  const idx = content.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) {
    return content.length > maxLength
      ? `${content.slice(0, maxLength)}...`
      : content;
  }
  const half = Math.floor((maxLength - query.length) / 2);
  const start = Math.max(0, idx - half);
  const end = Math.min(content.length, start + maxLength);
  return `${start > 0 ? "..." : ""}${content.slice(start, end)}${end < content.length ? "..." : ""}`;
}

export const CommandMenu: React.FC<{ hasApiKey: boolean }> = ({ hasApiKey }) => {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<VectorSearchRow[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setRows([]);
      setError(null);
      return;
    }
    if (!hasApiKey) {
      setError("Add your Gemini API key in Settings to enable vector search.");
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const embedding = await embedSingleText(trimmed);
        const hits = await searchVectorEmbeddings(embedding, 0.1, 15);
        if (cancelled) return;

        // Deduplicate by URL, keeping highest-scoring chunk
        const byUrl = new Map<string, VectorSearchRow>();
        for (const hit of hits) {
          const prev = byUrl.get(hit.url);
          if (!prev || hit.score > prev.score) {
            byUrl.set(hit.url, hit);
          }
        }
        setRows(Array.from(byUrl.values()));
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Vector search failed.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, hasApiKey]);

  const openResult = (row: VectorSearchRow) => {
    const words = row.content
      .replace(/[^\w\s-]/g, " ")
      .trim()
      .split(/\s+/)
      .slice(0, 4)
      .join(" ");
    const target = words
      ? `${row.url}#:~:text=${encodeURIComponent(words)}`
      : row.url;
    window.open(target, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="w-full max-w-[640px]">
      <Command shouldFilter={false}>
        <div className="flex items-center px-3.5">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <Command.Input
            ref={inputRef}
            placeholder="Semantic search across your browsed knowledge... (Ctrl+K)"
            value={query}
            onValueChange={setQuery}
          />
          {loading && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-400" />
          )}
        </div>

        {query.trim().length > 0 && (
          <Command.List>
            {error && (
              <div className="px-3 py-3 text-xs text-amber-400">{error}</div>
            )}
            {!loading && !error && rows.length === 0 && (
              <Command.Empty>
                No matching pages found yet in your vector index.
              </Command.Empty>
            )}
            {rows.map((row) => (
              <Command.Item
                key={row.id}
                value={`${row.url}-${row.id}`}
                onSelect={() => openResult(row)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-zinc-100">
                      {row.title || row.url}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-zinc-400">
                      {buildSnippet(row.content, query.trim())}
                    </div>
                    <div className="mt-1 truncate text-[11px] text-zinc-500">
                      {row.url}
                    </div>
                  </div>
                  <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                </div>
              </Command.Item>
            ))}
          </Command.List>
        )}
      </Command>
    </div>
  );
};
