import { mkdirSync, writeFileSync } from "node:fs";
import { pages, writePages } from "./pages.js";
import { load } from "./records.js";
import { release } from "./release.js";

try {
  const out = release(load("."));
  mkdirSync("dist/data", { recursive: true });
  writeFileSync(
    "dist/data/open-futures.json",
    `${JSON.stringify(out, null, 2)}\n`,
  );
  console.log(`dist/data/open-futures.json, as of ${out.as_of}`);
  const changed = writePages(".", pages(out));
  console.log(`pages/: ${String(changed.length)} updated`);
  for (const [name, n] of Object.entries(out.counts))
    console.log(`  ${name.replaceAll("_", " ")}: ${String(n)}`);
  for (const c of out.claims)
    console.log(
      `  ${c.id}: ${c.level}${c.contested ? ", contested" : ""}${c.missing.length > 0 ? ` (needs ${c.missing.join(", ")})` : ""}`,
    );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
