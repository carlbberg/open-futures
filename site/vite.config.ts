import { defineConfig } from "vite";

// Each drawing is one page in its own folder. "./" makes the finished files work at any address.
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    rollupOptions: { input: { "futures-wheel": "futures-wheel/index.html" } },
  },
});
