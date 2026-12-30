import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OLD = ["claims", "ideas", "predictions"];

/**
 * For tests only: a folder with records in the new layout. That is this repository, once
 * scripts/to-predictions.mjs has run here. Until then it is a copy with made-up titles.
 */
export function ready(): string {
  const old = OLD.filter((d) => existsSync(d)).flatMap((d) =>
    readdirSync(d).map(
      (f) =>
        JSON.parse(readFileSync(join(d, f), "utf8")) as {
          id: string;
          test?: object;
        },
    ),
  );
  if (old.every((c) => c.test)) return ".";
  const root = mkdtempSync(join(tmpdir(), "ready-"));
  for (const d of [
    ...[...OLD, "signals", "quotes", "sources", "trends", "schema"],
    ...["answers", "weeks", "notes", "improvements", "scans"],
  ])
    if (existsSync(d)) cpSync(d, join(root, d), { recursive: true });
  const title = (id: string): string => `A made-up title for ${id}`;
  const entry = ({ id }: { id: string }): [string, object] => [
    id,
    {
      statement: {
        en: title(id).replace(/\d/g, "x"),
        "pt-BR": title(id).replace(/\d/g, "x"),
      },
    },
  ];
  const file = join(root, "made-up.json");
  writeFileSync(file, JSON.stringify(Object.fromEntries(old.map(entry))));
  execFileSync("node", ["scripts/to-predictions.mjs", root, file], {
    stdio: "pipe",
  });
  // What no quote predicts needs our own reason.
  type Quote = { type: string; predictions: { id: string; effect: string }[] };
  const said = new Set(
    readdirSync(join(root, "quotes"))
      .map(
        (f) =>
          JSON.parse(readFileSync(join(root, "quotes", f), "utf8")) as Quote,
      )
      .filter((q) => ["forecast", "opinion"].includes(q.type))
      .flatMap((q) => q.predictions.filter((l) => l.effect === "expects"))
      .map((l) => l.id),
  );
  for (const { id } of old.filter((c) => !said.has(c.id))) {
    const path = join(root, "predictions", `${id}.json`);
    const ours = { why: "Made up.", since: "2026-12-30", before_rule: true };
    const c = JSON.parse(readFileSync(path, "utf8")) as object;
    writeFileSync(path, JSON.stringify({ ...c, ours }));
  }
  return root;
}
