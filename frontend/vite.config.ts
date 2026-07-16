import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// On build, assets are served from the GitHub Pages project subpath
// (https://<user>.github.io/portolio_analyzer/). In dev, base stays "/".
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/portolio_analyzer/" : "/",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
}));
