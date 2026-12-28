import { defineConfig } from "vite";

// `vite build --mode web` makes the page to put online: the panda only, in a folder that works from any address.
export default defineConfig(({ mode }) => ({
  base: mode === "web" ? "./" : "/",
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: "esnext",
    minify: !process.env.TAURI_DEBUG ? "esbuild" : false,
    sourcemap: !!process.env.TAURI_DEBUG,
    outDir: mode === "web" ? "dist-web" : "dist",
    rollupOptions: {
      input: mode === "web" ? { main: "index.html", docs: "docs.html" } : { main: "index.html", settings: "settings.html" }
    }
  },
}));
