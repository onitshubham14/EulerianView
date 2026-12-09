# EulerianView

**Turn the pages you browse into a knowledge graph you can search and ask questions about.**

EulerianView is a Chrome Manifest V3 extension that indexes useful web pages, extracts entities and relationships, and builds a personal, cross-page knowledge graph. It combines a local browser database with Google Gemini and optional Chrome Built-in AI.

## Screenshots

### Page side panel

The side panel summarizes a page and shows its extracted knowledge graph. You can index or re-index the active page.

![EulerianView side panel showing a page summary and knowledge graph](docs/images/eulerianview-side-panel.jpg)

### Searchable knowledge graph

The New Tab page brings indexed pages together into an interactive graph. Search your indexed content or ask a question and review the cited sources.

![EulerianView interactive knowledge graph](docs/images/eulerianview-knowledge-graph.png)

## Features

- **Automatic and manual indexing** — Index completed page visits automatically or start indexing from the side panel.
- **Page summaries and entity graphs** — Extract a summary, entities, and relationships from useful pages.
- **Cross-page graph** — Explore a graph that connects shared entities from multiple indexed pages.
- **Semantic search** — Search indexed passages from the New Tab page, with links back to matching pages.
- **GraphRAG questions and answers** — Ask questions about indexed pages and see source citations.
- **Local browser storage** — Keep page graphs, preferences, and vector embeddings in browser storage using IndexedDB and PGlite with pgvector.
- **Bring your own key** — Add your Google Gemini API key in the extension settings.
- **Optional Chrome Built-in AI** — Use on-device AI for supported filtering and preference tasks when available; cloud Gemini is used as a fallback.
- **Settings** — Configure AI models, automatic indexing, excluded domains, and local data.

## How it works

```mermaid
flowchart TD
    A[Browse a web page] --> B[Extension extracts page text]
    B --> C{Chrome Built-in AI available and enabled?}
    C -->|Yes| D[Filter and prepare page locally]
    C -->|No| E[Use Gemini for supported AI tasks]
    D --> F[Gemini extracts page graph and summary]
    E --> F
    F --> G[Create text chunks and embeddings]
    G --> H[(PGlite + pgvector in browser storage)]
    F --> I[(IndexedDB page graphs and preferences)]
    H --> J[Semantic search and GraphRAG answers]
    I --> J
```

## Requirements

- Google Chrome with support for Manifest V3 extensions.
- Node.js and npm to build from source.
- A Google Gemini API key for Gemini-powered indexing, embeddings, and question answering. Chrome Built-in AI is optional and depends on browser support and availability.

## Build and install

1. Clone or download this repository, then open a terminal in the project root (the folder containing `package.json`).
2. Install dependencies and build the extension:

   ```bash
   npm install
   npm run build
   ```

3. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
4. Select **Load unpacked** and choose the generated `build` folder inside the project.
5. Open **EulerianView Settings**, add your Gemini API key, and save. You can also configure a key before building by copying `.env.example` to `.env` and setting `VITE_GOOGLE_GENERATIVE_AI_API_KEY`.
6. Open a page you want to keep, then use the EulerianView side panel to index it. Open a new tab to explore your graph and search or ask questions.

After changing the source, run `npm run build` again and click **Reload** for EulerianView on `chrome://extensions`.

## Privacy and AI processing

EulerianView stores indexed page graphs, preferences, and embeddings in local browser databases. Some AI operations use Google Gemini: page text is sent for graph extraction; text and questions are sent for embeddings; and retrieved passages are sent to generate answers. If Chrome Built-in AI is enabled and available, it handles supported filtering and preference tasks on-device. When it is unavailable, recent page titles used for preference inference may also be sent to Gemini. Operations that require Gemini use the configured Google API key.

Your API key is saved in `chrome.storage.local` when entered in extension settings. Keep `.env` private and never commit a real API key to a public repository.

## Built with

- React, TypeScript, and Vite
- Chrome Extensions Manifest V3
- Google Gemini through the Vercel AI SDK
- Chrome Built-in AI when supported
- PGlite, pgvector, and IndexedDB
- React Flow for graph visualization

## Acknowledgements

EulerianView is an independent clone and adaptation inspired by [BrowseGraph](https://github.com/talperetz/browsegraph). The original project is available under the MIT License; see its [license](https://github.com/talperetz/browsegraph/blob/main/LICENSE).

## Contributing

Issues and pull requests are welcome. For a substantial change, open an issue first to discuss the proposal.
