import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/**
 * A prototype, not part of the site: the real lens, and only its water is another file.
 *   npx vite --config art/wheel-photoreal/vite.config.ts --port 5392      (from site/)
 */
const mine = fileURLToPath(new URL("./water.ts", import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL("../../", import.meta.url)),
  base: "./",
  cacheDir: "node_modules/.vite-photoreal",
  plugins: [
    {
      name: "photoreal-water",
      enforce: "pre",
      resolveId: (id, from) =>
        id === "./water" && from?.includes("/futures-wheel/") ? mine : null,
    },
  ],
});
