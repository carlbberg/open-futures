import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import dev from "./vite.config";

/** The prototype as plain files:  npx vite build --config art/wheel-photoreal/build.config.ts --outDir <folder> */
export default mergeConfig(dev, {
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL("./index.html", import.meta.url)),
    },
  },
});
