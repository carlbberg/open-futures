import { readFileSync, writeFileSync } from "node:fs";
import { lensWarnings, loadLenses, seenNow } from "./lens.js";
import { load } from "./records.js";
import { release } from "./release.js";

/**
 * npm run lenses says what to read again, for all lenses or for those that you name. With --seen, it notes how
 * their predictions stand today.
 */
const named = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const out = release(load("."));
const all = loadLenses(".", out);
for (const id of named)
  if (!all.some((w) => w.lens.id === id))
    throw new Error(`There is no lens ${id}`);
for (const w of all) {
  if (named.length > 0 && !named.includes(w.lens.id)) continue;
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
