import { mkdirSync, writeFileSync } from "node:fs";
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
  for (const c of out.claims)
    console.log(
      `  ${c.id}: ${c.direction}${c.strength === "none" ? "" : `, ${c.strength}`}`,
    );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
