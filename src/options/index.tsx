import React from "react";
import ReactDOM from "react-dom/client";

import "@/styles/globals.css";
import Options from "@/options/Options";

ReactDOM.createRoot(document.getElementById("app") as HTMLElement).render(
  <React.StrictMode>
    <Options />
  </React.StrictMode>,
);
