import { defineConfig } from "vite";

// The index, and each drawing as one page in its own folder. "./" makes the finished files work at any address.
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    rollupOptions: {
      input: {
        index: "index.html",
        "futures-wheel": "futures-wheel/index.html",
      },
    },
  },
});
