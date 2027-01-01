import { existsSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import { arrive } from "./arrive";

const here = new URL("./", import.meta.url);
/** Every folder with a page is a drawing. */
const drawings = readdirSync(here).filter(
  (name) => name !== "dist" && existsSync(new URL(`${name}/index.html`, here)),
);

// The index, and each drawing as one page in its own folder. "./" makes the finished files work at any address.
export default defineConfig({
  base: "./",
  plugins: [arrive()],
  build: {
    target: "es2022",
    // Rendered places stay files, so a page loads only what it shows.
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        index: "index.html",
        ...Object.fromEntries(drawings.map((d) => [d, `${d}/index.html`])),
      },
    },
  },
});
