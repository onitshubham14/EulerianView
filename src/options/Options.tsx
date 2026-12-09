import {
  CheckCircle2,
  Database,
  KeyRound,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";

import { isChromeAIAvailable } from "@/lib/agents/localAI";
import { DEFAULT_SETTINGS, getSettings, saveSettings } from "@/lib/settings";
import {
  clearKnowledgeGraphsDB,
  getAllKnowledgeGraphsFromDB,
} from "@/lib/storage/knowledgeGraphDB";
import {
  clearUserPreferencesDB,
  getLatestUserPreferencesFromDB,
} from "@/lib/storage/userDB";
import { clearVectorDB, getVectorStats } from "@/lib/storage/vectorDB";
import { ExtensionSettings, RuntimeMessage, UserPreferences } from "@/types";

export default function Options() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [excludedText, setExcludedText] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [stats, setStats] = useState({ graphs: 0, chunks: 0, urls: 0 });
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [chromeAI, setChromeAI] = useState(false);
  const [refreshingPrefs, setRefreshingPrefs] = useState(false);

  const loadAll = useCallback(async () => {
    const [s, graphs, vecStats, latestPrefs, nanoReady] = await Promise.all([
      getSettings(),
      getAllKnowledgeGraphsFromDB(),
      getVectorStats().catch(() => ({ chunkCount: 0, urlCount: 0 })),
      getLatestUserPreferencesFromDB(),
      isChromeAIAvailable(),
    ]);
    setSettings(s);
    setExcludedText(s.excludedDomains.join(", "));
    setStats({
      graphs: graphs.length,
      chunks: vecStats.chunkCount,
      urls: vecStats.urlCount,
    });
    setPrefs(latestPrefs ?? null);
    setChromeAI(nanoReady);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const excludedDomains = excludedText
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);

    await saveSettings({
      ...settings,
      excludedDomains,
    });
    setSavedNotice("Settings saved.");
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleRefreshPrefs = () => {
    setRefreshingPrefs(true);
    chrome.runtime.sendMessage(
      { type: "REFRESH_PREFERENCES" } satisfies RuntimeMessage,
      () => {
        setRefreshingPrefs(false);
        loadAll();
      },
    );
  };

  const handleClearAll = async () => {
    if (
      !window.confirm(
        "Delete all stored knowledge graphs, vector embeddings, and inferred preferences?",
      )
    ) {
      return;
    }
    await Promise.all([
      clearKnowledgeGraphsDB(),
      clearVectorDB().catch(() => {}),
      clearUserPreferencesDB(),
    ]);
    await loadAll();
    setSavedNotice("Local databases cleared.");
    setTimeout(() => setSavedNotice(null), 2500);
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-10 text-zinc-100">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            EulerianView Settings
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Configure Google Gemini services, Chrome Built-in AI, and local
            storage.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            chromeAI
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
              : "bg-zinc-800 text-zinc-400"
          }`}
        >
          Chrome AI: {chromeAI ? "Available" : "Using Gemini Fallback"}
        </span>
      </div>

      <form
        onSubmit={handleSave}
        className="mt-8 space-y-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-6"
      >
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-zinc-200">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            Google Gemini API Key
          </label>
          <input
            type="password"
            value={settings.googleApiKey}
            onChange={(e) =>
              setSettings({ ...settings, googleApiKey: e.target.value })
            }
            placeholder="AQ.... or AIza..."
            className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-indigo-500"
          />
          <p className="mt-1.5 text-xs text-zinc-500">
            Stored locally in <code>chrome.storage.local</code> and sent only to{" "}
            <code>generativelanguage.googleapis.com</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-zinc-200">
              Gemini Chat / Graph Model
            </label>
            <input
              type="text"
              value={settings.chatModel}
              onChange={(e) =>
                setSettings({ ...settings, chatModel: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-zinc-200">
              Gemini Embedding Model (768-dim)
            </label>
            <input
              type="text"
              value={settings.embeddingModel}
              onChange={(e) =>
                setSettings({ ...settings, embeddingModel: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-zinc-800 pt-4">
          <label className="flex items-center justify-between text-sm">
            <span>
              <span className="font-medium text-zinc-200">
                Prefer Chrome Built-in AI (Gemini Nano)
              </span>
              <span className="block text-xs text-zinc-500">
                Uses on-device AI for filtering &amp; chunk summaries when
                available, falling back to Gemini API.
              </span>
            </span>
            <input
              type="checkbox"
              checked={settings.preferLocalChromeAI}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  preferLocalChromeAI: e.target.checked,
                })
              }
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          <label className="flex items-center justify-between text-sm">
            <span>
              <span className="font-medium text-zinc-200">
                Auto-index visited pages
              </span>
              <span className="block text-xs text-zinc-500">
                Automatically extract graphs &amp; embeddings on completed tab
                loads.
              </span>
            </span>
            <input
              type="checkbox"
              checked={settings.autoIndex}
              onChange={(e) =>
                setSettings({ ...settings, autoIndex: e.target.checked })
              }
              className="h-4 w-4 accent-indigo-600"
            />
          </label>
        </div>

        <div>
          <label className="text-sm font-medium text-zinc-200">
            Excluded Domains (comma-separated)
          </label>
          <textarea
            rows={2}
            value={excludedText}
            onChange={(e) => setExcludedText(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-200 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2 text-xs text-emerald-400">
            {savedNotice && (
              <>
                <CheckCircle2 className="h-4 w-4" />
                {savedNotice}
              </>
            )}
          </div>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Save className="h-4 w-4" />
            Save Settings
          </button>
        </div>
      </form>

      {/* Local Storage & Preferences */}
      <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Database className="h-4 w-4 text-indigo-400" />
            Local Knowledge Base
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshPrefs}
              disabled={refreshingPrefs}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshingPrefs ? "animate-spin" : ""}`}
              />
              Refresh Interests
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear DB
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
            <div className="text-lg font-bold">{stats.graphs}</div>
            <div className="text-xs text-zinc-500">Page Graphs</div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
            <div className="text-lg font-bold">{stats.chunks}</div>
            <div className="text-xs text-zinc-500">Vector Chunks</div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
            <div className="text-lg font-bold">{stats.urls}</div>
            <div className="text-xs text-zinc-500">Indexed URLs</div>
          </div>
        </div>

        {prefs?.preferredContent && (
          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
            <div className="text-xs font-medium text-zinc-400">
              Inferred Interests (from 30d history):
            </div>
            <pre className="mt-1 overflow-x-auto text-xs text-zinc-300">
              {prefs.preferredContent}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
