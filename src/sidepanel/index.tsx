import React from "react";
import ReactDOM from "react-dom/client";

import "@/styles/globals.css";
import SidePanel from "@/sidepanel/SidePanel";

ReactDOM.createRoot(document.getElementById("app") as HTMLElement).render(
  <React.StrictMode>
    <SidePanel />
  </React.StrictMode>,
);
