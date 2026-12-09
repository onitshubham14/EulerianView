import path, { resolve } from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { crx } from "@crxjs/vite-plugin";
import { viteStaticCopy } from "vite-plugin-static-copy";
import zipPack from "vite-plugin-zip-pack";

import manifest from "./src/manifest";

export default defineConfig(() => ({
  build: {
    emptyOutDir: true,
    outDir: "build",
    target: "esnext",
    rollupOptions: {
      input: {
        newtab: resolve(__dirname, "newtab.html"),
        sidepanel: resolve(__dirname, "sidepanel.html"),
        options: resolve(__dirname, "options.html"),
      },
      output: {
        chunkFileNames: "assets/chunk-[hash].js",
      },
    },
  },
  optimizeDeps: {
    exclude: ["@electric-sql/pglite"],
  },
  worker: {
    format: "es",
  },
  server: {
    port: 5174,
    strictPort: true,
    hmr: {
      port: 5174,
      protocol: "ws",
    },
  },
  plugins: [
    crx({ manifest }),
    react(),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/@electric-sql/pglite/dist/pglite.wasm",
          dest: "pglite",
        },
        {
          src: "node_modules/@electric-sql/pglite/dist/pglite.data",
          dest: "pglite",
        },
        {
          src: "node_modules/@electric-sql/pglite/dist/vector.tar.gz",
          dest: "pglite",
        },
      ],
    }),
    zipPack({
      outDir: "package",
      inDir: "build",
      outFileName: `eulerianview-v${manifest.version}.zip`,
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
