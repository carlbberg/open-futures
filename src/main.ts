import { mkdirSync, writeFileSync } from "node:fs";
import { lensPages, lensRelease, lensWarnings, loadLenses } from "./lens.js";
import { pages, writePages } from "./pages.js";
import { load } from "./records.js";
import { release } from "./release.js";
import { weekPages } from "./week.js";

try {
  const records = load(".");
  const out = release(records);
  mkdirSync("dist/data", { recursive: true });
  writeFileSync(
    "dist/data/open-futures.json",
    `${JSON.stringify(out, null, 2)}\n`,
  );
  console.log(`dist/data/open-futures.json, as of ${out.as_of}`);
  const lenses = loadLenses(".", out);
  mkdirSync("dist/data/lenses", { recursive: true });
  for (const w of lenses) {
    writeFileSync(
      `dist/data/lenses/${w.lens.id}.json`,
      `${JSON.stringify(lensRelease(w, out), null, 2)}\n`,
    );
    console.log(`dist/data/lenses/${w.lens.id}.json`);
    for (const t of lensWarnings(w, out)) console.warn(`  ${t}`);
  }
  const changed = writePages(
    ".",
    new Map([...pages(out), ...weekPages(records), ...lensPages(lenses, out)]),
  );
  console.log(`pages/: ${String(changed.length)} updated`);
  for (const [name, n] of Object.entries(out.counts))
    console.log(`  ${name.replaceAll("_", " ")}: ${String(n)}`);
  for (const c of out.predictions)
    console.log(
      `  ${c.id}: ${c.level}${c.contested ? ", contested" : ""}${c.missing.length > 0 ? ` (needs ${c.missing.join(", ")})` : ""}`,
    );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
