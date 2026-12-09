import { storeUserPreferences } from "@/background/actions";
import { keepAlive } from "@/background/keep-alive";
import { startPageIndexer } from "@/background/pageIndexer";

async function initializeExtension() {
  try {
    keepAlive(true);
    await storeUserPreferences().catch((err) =>
      console.debug("Initial preference generation deferred:", err),
    );
  } finally {
    keepAlive(false);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  initializeExtension().catch(console.error);
  startPageIndexer();
});

chrome.runtime.onStartup.addListener(() => {
  initializeExtension().catch(console.error);
  startPageIndexer();
});

// Keep listener active whenever service worker wakes up
startPageIndexer();

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error("Failed to set sidePanel behavior:", error));
