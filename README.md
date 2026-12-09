<div align="center">
  <img src="public/icons/icon128.png" width="104" alt="EulerianView logo">
  <h1>EulerianView</h1>
  <p><strong>Connect what you browse. Find it when you need it.</strong></p>
  <p>A Chrome extension for building a searchable knowledge graph from the pages you read.</p>
  <p>
    <img src="https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white" alt="Chrome extension">
    <img src="https://img.shields.io/badge/Manifest-V3-34A853" alt="Manifest V3">
    <img src="https://img.shields.io/badge/Version-0.2.0-7C3AED" alt="Version 0.2.0">
  </p>
</div>

## ✨ What you can do

- **Capture useful pages** automatically or index one from the side panel.
- **See page knowledge at a glance** with a summary and a graph of key people, ideas, products, and relationships.
- **Connect ideas across pages** in an interactive graph on the New Tab page.
- **Search by meaning** with semantic search, then jump back to a matching passage. Press **Ctrl+K** to focus search.
- **Ask questions about your indexed pages** and review cited sources in the GraphRAG answer drawer.
- **Choose how pages are indexed** with automatic indexing, excluded domains, model settings, and optional Chrome Built-in AI.

## 🖼️ Screenshots

### Page side panel

Review a page summary and its extracted graph, then index or re-index the active tab.

![EulerianView side panel](docs/images/eulerianview-side-panel.jpg)

### Cross-page knowledge graph

Explore connections between concepts across your indexed pages.

![EulerianView cross-page knowledge graph](docs/images/eulerianview-knowledge-graph.png)

## 🧩 How it works

```mermaid
flowchart TD
    A[Browse a page] --> B[Extension extracts page text]
    B --> C{Chrome Built-in AI available and enabled?}
    C -->|Yes| D[Use on-device AI for supported filtering and preference tasks]
    C -->|No| E[Use Gemini for supported AI tasks]
    D --> F[Gemini extracts the page graph and summary]
    E --> F
    F --> G[Create text chunks and embeddings]
    G --> H[(PGlite and pgvector in browser storage)]
    F --> I[(IndexedDB page graphs and preferences)]
    H --> J[Semantic search and GraphRAG answers]
    I --> J
```

## 🚀 Install from source

### Requirements

- Google Chrome with Manifest V3 support
- Node.js and npm
- A Google Gemini API key for graph extraction, embeddings, and question answering

### Build and load the extension

1. Clone the repository and open its folder:

   ```bash
   git clone https://github.com/onitshubham14/EulerianView.git
   cd EulerianView
   ```

2. Install dependencies and create a production build:

   ```bash
   npm ci
   npm run build
   ```

3. In Chrome, visit `chrome://extensions` and enable **Developer mode**.
4. Click **Load unpacked** and select the generated `build` folder.
5. Open **EulerianView Settings**, add your Gemini API key, and save.
6. Open a page and use the side panel to index it. Open a new tab to explore your graph, search, or ask a question.

After editing the source, run `npm run build` again and click **Reload** for EulerianView on `chrome://extensions`.

## 🔐 Privacy and AI processing

Your page graphs, preferences, and vector embeddings are stored locally in the browser using IndexedDB and PGlite with pgvector. Some AI work uses Google Gemini: page text is sent for graph extraction; text chunks and search questions are sent to create embeddings; and retrieved passages are sent to generate answers. When Chrome Built-in AI is enabled and available, supported filtering and preference tasks run on-device. If it is unavailable, recent page titles used for preference inference may also be sent to Gemini.

The Gemini API key you enter in Settings is saved in `chrome.storage.local`. Do not commit a real API key or your `.env` file to a public repository.

## 🛠️ Built with

- React, TypeScript, and Vite
- Chrome Extensions Manifest V3
- Google Gemini and the Vercel AI SDK
- Chrome Built-in AI when supported
- PGlite, pgvector, and IndexedDB
- React Flow for interactive graphs

## 🤝 Contributing

Bug reports, ideas, and pull requests are welcome. For a larger change, open an issue first so the approach can be discussed.
