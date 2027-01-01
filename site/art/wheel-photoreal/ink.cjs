/* eslint-disable */
/**
 * Saves the ink of the real lens as a picture with clear water left out, so Blender can float the same rings.
 * Needs the dev server:  npx vite --port 5391   then   node ink.cjs <folder>
 */
const fs = require("node:fs");
const { chromium } = require("playwright");
/** Where the drops may be, in halves of the page. The same numbers that room() in main.ts gives at these sizes. */
const SHAPES = {
  wide: { w: 2560, h: 1440, top: -0.4, bottom: 0.95 },
  tall: { w: 1170, h: 2532, top: -0.53, bottom: 0.77 },
};
(async () => {
  const out = process.argv[2];
  const browser = await chromium.launch({
    args: [
      "--use-gl=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const page = await browser.newPage();
  await page
    .goto("http://127.0.0.1:5391/art/wheel-photoreal/blank.html")
    .catch(() => undefined);
  for (const [name, s] of Object.entries(SHAPES)) {
    const got = await page.evaluate(async ({ w, h, top, bottom }) => {
      const { Pond, PALETTE } = await import("/futures-wheel/pond.ts");
      const { Water } = await import("/futures-wheel/water.ts");
      const { wheel } = await import("/futures-wheel/data.ts");
      const c = document.createElement("canvas");
      [c.width, c.height] = [w, h];
      const pond = new Pond(wheel, w / h, top, bottom);
      const water = new Water(c, PALETTE, true);
      water.drawInk(pond.ops, { x: 0, y: 0, zoom: h / 2 }, 999, 1, true);
      // drawInk leaves its own picture bound, so this reads the ink and not the finished water.
      const gl = c.getContext("webgl2");
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let text = "";
      for (let i = 0; i < px.length; i += 32768)
        text += String.fromCharCode(...px.subarray(i, i + 32768));
      return {
        px: btoa(text),
        spots: [...pond.spots.values()].map((p) => ({
          id: p.item.id,
          ...pond.at(p),
        })),
        radius: pond.radius,
      };
    }, s);
    fs.writeFileSync(`${out}/ink-${name}.raw`, Buffer.from(got.px, "base64"));
    fs.writeFileSync(
      `${out}/ink-${name}.json`,
      JSON.stringify({ ...s, spots: got.spots, radius: got.radius }),
    );
    console.log(name, got.radius, got.spots.length);
  }
  await browser.close();
})();
