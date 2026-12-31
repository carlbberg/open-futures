import { readFileSync, writeFileSync } from "node:fs";
import { lensWarnings, loadLenses, seenNow } from "./lens.js";
import { load } from "./records.js";
import { release } from "./release.js";

/** npm run lenses says what to read again. With --seen, it notes how the predictions stand today. */
const out = release(load("."));
for (const w of loadLenses(".", out)) {
  const e = w.editions.at(-1);
  if (!e) continue;
  if (process.argv.includes("--seen")) {
    const file = `lenses/${w.lens.id}/${e.id}.json`;
    const data = JSON.parse(readFileSync(file, "utf8")) as object;
    writeFileSync(
      file,
      `${JSON.stringify({ ...data, seen: seenNow(e, out) }, null, 2)}\n`,
    );
    console.log(
      `${file}: noted how its predictions stand today. Now run npx prettier --write lenses`,
    );
    continue;
  }
  const todo = lensWarnings(w, out);
  console.log(`${w.lens.id} ${e.id}: ${todo.length > 0 ? "" : "up to date"}`);
  for (const t of todo) console.log(`  ${t}`);
}
