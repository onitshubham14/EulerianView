import { storeUserPreferences } from "@/background/actions";
import { keepAlive } from "@/background/keep-alive";
import { embedBatchTexts } from "@/lib/agents/googleAI";
import { classifyShouldReadPage } from "@/lib/agents/pageClassifier";
import { chunkPage } from "@/lib/agents/pageChunker";
import { generatePageKnowledgeGraph } from "@/lib/agents/pageGraphTransformer";
import { getSettings, isUrlExcluded } from "@/lib/settings";
import {
  getKnowledgeGraphFromDB,
  saveKnowledgeGraphToDB,
} from "@/lib/storage/knowledgeGraphDB";
import { getLatestUserPreferencesFromDB } from "@/lib/storage/userDB";
import { insertEmbeddings } from "@/lib/storage/vectorDB";
import { PageItem, RuntimeMessage, UserPreferences } from "@/types";

const activeUrls = new Set<string>();
let cachedPrefs: UserPreferences | null = null;
let cachedPrefsAt = 0;

function notifyStatus(
  url: string,
  status: "indexing" | "done" | "skipped" | "error",
  message?: string,
) {
  chrome.runtime
    .sendMessage({
      type: "INDEX_STATUS_UPDATE",
      url,
      status,
      message,
    } satisfies RuntimeMessage)
    .catch(() => {});
}

async function loadUserPreferencesIfNeeded(): Promise<UserPreferences | null> {
  const now = Date.now();
  const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
  if (!cachedPrefs || now - cachedPrefsAt > oneWeekMs) {
    cachedPrefs = (await getLatestUserPreferencesFromDB()) ?? null;
    cachedPrefsAt = now;
  }
  return cachedPrefs;
}

const tabUpdatedListener = (
  tabId: number,
  changeInfo: chrome.tabs.TabChangeInfo,
  tab: chrome.tabs.Tab,
): void => {
  if (
    changeInfo.status !== "complete" ||
    !tab.url ||
    !/^https?:\/\//i.test(tab.url)
  ) {
    return;
  }

  getSettings()
    .then((settings) => {
      if (!settings.autoIndex) return;
      if (isUrlExcluded(tab.url!, settings.excludedDomains)) return;

      chrome.tabs
        .sendMessage(tabId, {
          type: "TAB_CHANGE",
          title: tab.title,
          url: tab.url,
        } satisfies RuntimeMessage)
        .catch(() => {});
    })
    .catch(() => {});
};

let listenerRegistered = false;

export function startPageIndexer(): void {
  if (listenerRegistered) return;
  listenerRegistered = true;

  chrome.tabs.onUpdated.addListener(tabUpdatedListener);

  chrome.runtime.onMessage.addListener(
    (message: RuntimeMessage, _sender, sendResponse) => {
      if (message.type === "REFRESH_PREFERENCES") {
        storeUserPreferences(true)
          .then((prefs) => {
            cachedPrefs = prefs;
            cachedPrefsAt = Date.now();
            sendResponse({ ok: true, prefs });
          })
          .catch((err) => sendResponse({ ok: false, error: String(err) }));
        return true;
      }

      if (message.type === "INDEX_TAB_NOW") {
        const targetTabId = message.tabId;
        const trigger = async () => {
          const tabId =
            targetTabId ??
            (
              await chrome.tabs.query({
                active: true,
                currentWindow: true,
              })
            )[0]?.id;
          if (!tabId) throw new Error("No active tab found");
          try {
            await chrome.tabs.sendMessage(tabId, {
              type: "INDEX_TAB_NOW",
            } satisfies RuntimeMessage);
          } catch {
            // Fallback for tabs already open before the extension was loaded/reloaded
            const results = await chrome.scripting.executeScript({
              target: { tabId },
              func: () => {
                const headers: string[] = [];
                document.querySelectorAll("h1, h2, h3, h4").forEach((el) => {
                  const t = (el as HTMLElement).innerText?.trim();
                  if (t && t.length > 1 && t.length < 240) headers.push(t);
                });
                const meta = document.querySelector(
                  'meta[name="description"], meta[property="og:description"]',
                );
                const article = document.querySelector("article, main");
                const source = (article as HTMLElement | null) ?? document.body;
                return {
                  title: document.title,
                  url: window.location.href,
                  headers: headers.slice(0, 40),
                  content: (source?.innerText ?? "")
                    .replace(/\s+\n/g, "\n")
                    .trim(),
                  description:
                    meta?.getAttribute("content")?.trim() || undefined,
                };
              },
            });
            const details = results[0]?.result;
            if (!details || !details.content) {
              throw new Error("Could not extract content from this tab.");
            }
            handleTabContent({
              type: "TAB_CONTENT",
              timestamp: new Date().toISOString(),
              force: true,
              details,
            }).catch((err) =>
              console.error("Error in handleTabContent:", err),
            );
          }
        };
        trigger()
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: String(err) }));
        return true;
      }

      if (message.type === "TAB_CONTENT") {
        handleTabContent(message).catch((err) =>
          console.error("Error in handleTabContent:", err),
        );
      }

      return false;
    },
  );
}

async function handleTabContent(
  message: Extract<RuntimeMessage, { type: "TAB_CONTENT" }>,
): Promise<void> {
  const url = message.details.url?.trim();
  const title = message.details.title?.trim() || url || "Untitled";
  const content = message.details.content?.trim();

  if (!url || !content || content.length < 200) {
    return;
  }

  const settings = await getSettings();
  if (!message.force && isUrlExcluded(url, settings.excludedDomains)) {
    return;
  }

  if (!settings.googleApiKey) {
    notifyStatus(
      url,
      "skipped",
      "Set your Google Gemini API key in Options to index pages.",
    );
    return;
  }

  if (activeUrls.has(url)) return;
  activeUrls.add(url);
  keepAlive(true);

  try {
    if (!message.force) {
      const existing = await getKnowledgeGraphFromDB(url).catch(() => undefined);
      if (existing) {
        return;
      }
    }

    notifyStatus(url, "indexing", "Analyzing page...");

    const page: PageItem = {
      url,
      title,
      headers: message.details.headers ?? [],
      content,
      description: message.details.description,
    };

    if (!message.force) {
      const prefs = await loadUserPreferencesIfNeeded();
      const shouldRead = await classifyShouldReadPage(prefs, page);
      if (!shouldRead) {
        notifyStatus(url, "skipped", "Filtered as low-signal or off-topic.");
        return;
      }
    }

    const graph = await generatePageKnowledgeGraph(page);
    await saveKnowledgeGraphToDB(page.url, page.title, graph);

    const docs = await chunkPage(page);
    if (docs.length > 0) {
      const embeddings = await embedBatchTexts(docs.map((d) => d.content));
      await insertEmbeddings(
        docs.map((doc, i) => ({
          url: doc.url,
          title: doc.title,
          content: doc.content,
          embedding: embeddings[i],
        })),
      );
    }

    notifyStatus(url, "done", "Indexed into Knowledge Graph & Vector DB.");
  } catch (err) {
    console.error("Indexing failed for", url, err);
    notifyStatus(
      url,
      "error",
      err instanceof Error ? err.message : "Failed to index page.",
    );
  } finally {
    activeUrls.delete(url);
    if (activeUrls.size === 0) {
      keepAlive(false);
    }
  }
}
