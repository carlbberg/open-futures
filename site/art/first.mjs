// Looks at every page as it opens, on a tall and on a wide screen, and writes site/first.json: a very small picture of
// the place without its words, and the files that it needed first. `site/arrive.ts` puts both into the page.
// Run it again when a place looks different or has other pictures: npm run build, then node art/first.mjs [lens]...
// It needs Playwright with Chromium.
/* eslint-disable no-undef -- it runs in Node, and parts of it in the page */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const site = fileURLToPath(new URL("../", import.meta.url));
const out = `${site}first.json`;
const kept = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
const all = [
  "index",
  ...readdirSync(site).filter(
    (d) => d !== "dist" && existsSync(`${site}${d}/index.html`),
  ),
];
const ids = process.argv.length > 2 ? process.argv.slice(2) : all;
/** Under this width by height, a lens takes its tall pictures. The same number as in its code. */
const BORDER = { "causal-layers": 0.8 };
/** These draw themselves while somebody looks, so their picture is from the first moment. */
const AT_ONCE = ["index", "futures-wheel"];
const SCREENS = { tall: [390, 780, 40], wide: [1440, 900, 80] };

const server = await preview({
  root: site,
  preview: { port: Number(process.env.PORT ?? 4877), strictPort: true },
  logLevel: "error",
});
const browser = await chromium.launch();

async function look(id, [width, height, small]) {
  const page = await browser.newPage({ viewport: { width, height } });
  // Only what was here before the place was drawn. Later pictures can wait.
  await page.addInitScript(() => {
    new MutationObserver((_, me) => {
      if (!document.body?.classList.contains("arrived")) return;
      me.disconnect();
      const t = performance.now();
      window.first = performance
        .getEntriesByType("resource")
        .filter((r) => r.responseEnd > 0 && r.responseEnd < t)
        .map((r) => r.name.split("/").pop());
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });
  // Without the links in the head, the files are asked for when the code needs them.
  await page.route("**/", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      response: r,
      body: (await r.text()).replace(/<link rel="preload"[^>]*>/g, ""),
    });
  });
  await page.goto(
    `http://localhost:${process.env.PORT ?? 4877}/${id === "index" ? "" : `${id}/`}`,
  );
  await page.waitForSelector("body.arrived", {
    state: "attached",
    timeout: 40000,
  });
  // A page that draws itself starts before its letters are here, so for those every letter counts.
  const files = (
    await page.evaluate(
      (atOnce) =>
        atOnce
          ? performance
              .getEntriesByType("resource")
              .map((r) => r.name.split("/").pop())
              .filter((name) => name.endsWith(".woff2"))
          : window.first,
      AT_ONCE.includes(id),
    )
  ).filter((name) => /\.(webp|jpg|png|woff2)$/.test(name));
  await page.addStyleTag({
    content:
      "header, main, #shade, #spots, #arrive, dialog { visibility: hidden !important } main * , main::before { visibility: hidden !important } canvas, #road { transition: none !important }",
  });
  await page.waitForTimeout(AT_ONCE.includes(id) ? 250 : 2000);
  const shot = (await page.screenshot({ timeout: 40000 })).toString("base64");
  const picture = await page.evaluate(
    async ([data, w, h]) => {
      const i = new Image();
      i.src = `data:image/png;base64,${data}`;
      await i.decode();
      const c = document.createElement("canvas");
      [c.width, c.height] = [w, h];
      const pen = c.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(i, 0, 0, w, h);
      return c.toDataURL("image/webp", 0.7);
    },
    [shot, small, Math.round((small * height) / width)],
  );
  await page.close();
  return {
    picture,
    files: [
      ...new Set(
        files
          .map((f) => f.replace(/-[\w-]{8}(\.\w+)$/, "$1"))
          .filter((f) => !f.includes("latin-ext")),
      ),
    ].sort(),
  };
}

for (const id of ids) {
  const [tall, wide] = [
    await look(id, SCREENS.tall),
    await look(id, SCREENS.wide),
  ];
  kept[id] = { border: BORDER[id] ?? 0.85, tall, wide };
  writeFileSync(out, `${JSON.stringify(kept, null, 2)}\n`);
  console.log(
    id,
    `${tall.picture.length} + ${wide.picture.length} letters, ${tall.files.length} and ${wide.files.length} files`,
  );
}
await browser.close();
await server.close();
