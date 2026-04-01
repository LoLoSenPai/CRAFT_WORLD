import { defineConfig } from "vite";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@game": path.resolve(__dirname, "src/game"),
    },
  },
  server: {
    port: 3000,
    open: true,
  },
  build: {
    target: "ES2020",
    outDir: "dist",
  },
});
