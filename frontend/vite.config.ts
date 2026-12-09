import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    outDir: resolve(__dirname, "../custom_components/awtrix_fleet/frontend/dist"),
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, "src/awtrix-fleet-panel.ts"),
      name: "AwtrixFleetPanel",
      formats: ["es"],
      fileName: () => "awtrix-fleet-panel.js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
    sourcemap: false,
    minify: "esbuild",
  },
});
