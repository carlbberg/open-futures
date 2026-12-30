/**
 * Moves the records from the old layout to the new one. The plan is in docs/plan-predictions.md.
 *
 *   node scripts/to-predictions.mjs [folder]
 *
 * claims/ becomes predictions/ and ideas/, and the views in signals/ become quotes/. No sentence changes.
 * Only files in the old shape change, so it is safe to run again, also after new records came in.
 *
 * For a branch that still has the old layout, merge the new draft into it first:
 *
 *   git -c merge.directoryRenames=false merge origin/draft
 *   node scripts/to-predictions.mjs
 *   npm run build
 *
 * If only pages/ is in conflict, take either side before the build. The command merge does all of this by itself.
 *
 * Delete this file, src/to-predictions.test.ts and `modern` in src/open.ts when no branch has the old layout.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { format } from "prettier";

const root = process.argv[2] ?? ".";
const FACTS = ["official_series", "study", "survey", "event"];
/** These say that something will, may or could happen. The other views don't predict. */
const PREDICTS = ["forecast", "opinion"];

/** Quotes that don't really predict what they were linked to. See the second table of the plan. */
const ONLY_CONTEXT = {
  "sig-20261028-fr3b": "ai-acts-without-asking",
  "sig-20261218-ha2b": "ai-programs-carry-id",
  "sig-20261218-ha4d": "ai-tested-before-use",
  "sig-20260116-gmaj": "basic-income",
  "sig-20260618-cx46": "every-adult-owns-a-share",
  "sig-20260116-v9cw": "lasting-citizens-assemblies",
  "sig-20260604-sfsr": "lasting-citizens-assemblies",
  "sig-20250822-bj3y": "new-rules-to-approve-universities",
  "sig-20240524-zmkg": "pension-age-70",
  "sig-20260604-63m8": "shorter-week",
  "sig-20261216-az6f": "start-own-company-first",
};

const list = (folder) =>
  existsSync(join(root, folder))
    ? readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
        .filter((f) => f.endsWith(".json"))
        .sort()
        .map((f) => join(folder, f))
    : [];

/** What every file will hold, by its old place. Nothing is written until all of it is worked out. */
const files = new Map();
for (const folder of [
  ...["claims", "predictions", "ideas", "signals", "quotes"],
  ...["trends", "answers"],
])
  for (const from of list(folder)) {
    const before = readFileSync(join(root, from), "utf8");
    // Inside a text these would be \"claims\", so only the names of fields match.
    let text = before
      .replaceAll('"claims":', '"predictions":')
      .replaceAll('"claim":', '"prediction":');
    const { id } = JSON.parse(before);
    const idea = ONLY_CONTEXT[id];
    // Only once: a later decision about the same quote stays.
    if (folder === "signals" && idea && before.includes('"claims":'))
      text = text.replace(
        new RegExp(`("id":\\s*"${idea}",\\s*"effect":\\s*)"expects"`),
        '$1"context"',
      );
    files.set(from, { folder, before, text, data: JSON.parse(text) });
  }

const items = [...files.values()];
const predicted = new Set(
  items
    .filter((f) => f.folder === "signals" || f.folder === "quotes")
    .map((f) => f.data)
    .filter((q) => PREDICTS.includes(q.type) && q.status !== "withdrawn")
    .flatMap((q) => q.predictions)
    .filter((l) => l.effect === "expects")
    .map((l) => l.id),
);
const placeOf = (from, { folder, data }) => {
  if (["claims", "predictions", "ideas"].includes(folder))
    return join(
      predicted.has(data.id) ? "predictions" : "ideas",
      `${data.id}.json`,
    );
  if (folder === "signals" && !FACTS.includes(data.type))
    return join("quotes", `${data.id}.json`);
  return from;
};

const changes = [...files]
  .map(([from, f]) => ({ from, to: placeOf(from, f), ...f }))
  .filter((c) => c.from !== c.to || c.before !== c.text);
const twice = changes.filter((c) => c.from !== c.to && files.has(c.to));
if (twice.length > 0) {
  process.stderr.write(
    `Nothing changed. These are in both places:\n${twice.map((c) => `${c.from} and ${c.to}`).join("\n")}\n`,
  );
  process.exit(1);
}

const answered = new Set(
  items.filter((f) => f.folder === "answers").map((f) => f.data.signal),
);
for (const c of changes) {
  mkdirSync(join(root, dirname(c.to)), { recursive: true });
  if (c.before !== c.text)
    writeFileSync(
      join(root, c.to),
      await format(c.text, { filepath: c.to, parser: "json" }),
    );
  else renameSync(join(root, c.from), join(root, c.to));
  if (c.from !== c.to) rmSync(join(root, c.from), { force: true });
  if (
    c.from !== c.to &&
    ONLY_CONTEXT[c.data.id] &&
    c.folder === "signals" &&
    answered.has(c.data.id)
  )
    process.stdout.write(
      `${c.data.id}: its link changed, so its old answers end\n`,
    );
}

// The names of finished jobs.
if (existsSync(join(root, "scans")))
  for (const f of readdirSync(join(root, "scans")))
    if (f.startsWith("new-claim-"))
      renameSync(
        join(root, "scans", f),
        join(root, "scans", f.replace("new-claim-", "new-prediction-")),
      );
if (existsSync(join(root, "claims")) && list("claims").length === 0)
  rmdirSync(join(root, "claims"));

process.stdout.write(
  `${String(changes.length)} files changed. Now there are ${["predictions", "ideas", "quotes", "signals"].map((f) => `${String(list(f).length)} ${f}`).join(", ")}.\n`,
);
