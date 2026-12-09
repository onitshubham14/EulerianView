import React from "react";
import ReactDOM from "react-dom/client";

import "@/styles/globals.css";
import NewTabApp from "@/newtab/App";
import { getDB } from "@/lib/storage/vectorDB";

// Warm up local PGlite vector DB on New Tab load
getDB().catch((err) => console.error("PGlite init warning:", err));

ReactDOM.createRoot(document.getElementById("app") as HTMLElement).render(
  <React.StrictMode>
    <NewTabApp />
  </React.StrictMode>,
);
