import { defineManifest } from "@crxjs/vite-plugin";

export const isProduction =
  (globalThis as { process?: { env?: Record<string, string> } }).process?.env
    ?.NODE_ENV === "production";

export default defineManifest({
  name: isProduction ? "EulerianView" : "EulerianView (Dev)",
  description:
    "Local-first Chrome extension that transforms your browsing history into an interactive GraphRAG knowledge network powered by Google Gemini & Chrome AI.",
  version: "0.2.0",
  manifest_version: 3,
  icons: {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png",
  },
  action: {
    default_icon: "icons/icon48.png",
    default_title: "Open EulerianView Side Panel",
  },
  options_page: "options.html",
  background: {
    service_worker: "src/background/index.ts",
    type: "module",
  },
  side_panel: {
    default_path: "sidepanel.html",
  },
  content_scripts: [
    {
      matches: ["<all_urls>"],
      js: ["src/content/index.ts"],
      run_at: "document_idle",
    },
  ],
  chrome_url_overrides: {
    newtab: "newtab.html",
  },
  web_accessible_resources: [
    {
      resources: [
        "icons/icon16.png",
        "icons/icon32.png",
        "icons/icon48.png",
        "icons/icon128.png",
        "pglite/*",
      ],
      matches: ["<all_urls>"],
    },
  ],
  permissions: [
    "sidePanel",
    "tabs",
    "activeTab",
    "storage",
    "history",
    "webNavigation",
    "scripting",
  ],
  host_permissions: [
    "https://generativelanguage.googleapis.com/*",
    "http://*/*",
    "https://*/*",
  ],
  content_security_policy: {
    extension_pages:
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws://localhost:5174 http://localhost:5174 https://generativelanguage.googleapis.com;",
  },
});
