/**
 * Moves the records from the old layouts to the new one. The plan is in docs/plan-predictions.md.
 *
 *   node scripts/to-predictions.mjs [folder] [data file]
 *
 * 1. claims/ and ideas/ become predictions/, and the views in signals/ become quotes/.
 * 2. Each prediction gets a title without numbers. Its old sentence, word for word, becomes its `test`.
 *
 * The titles come from scripts/predictions-text.json:
 *
 *   { "<id>": { "statement": {"en", "pt-BR"}, "test"?: {"en", "pt-BR"}, "wrong_if"?, "by"?, "relations_note"?,
 *       "ours"?: {"why", "since"}, "withdrawn"?: true, "quotes"?: { "<quote id>": {"effect"?, "why"?, "by"?} } } }
 *
 * A `test` or `wrong_if` there replaces the old one. `relations_note` is only for people. Any other key is a mistake.
 * A record that has a `test` was done before, so nothing from the data file changes it, or its quotes, again.
 *
 * For a branch that still has the old layout, merge the new draft into it first:
 *
 *   git -c merge.directoryRenames=false merge origin/draft
 *   node scripts/to-predictions.mjs
 *   npm run build
 *
 * If only pages/ is in conflict, take either side before the build. The command merge does all of this by itself.
 *
 * When no branch has an old layout, delete this file, its data file, src/to-predictions.test.ts and `modern` in
 * src/open.ts.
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
import { basename, dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { format } from "prettier";

const root = process.argv[2] ?? ".";
const FACTS = ["official_series", "study", "survey", "event"];
const dataFile =
  process.argv[3] ??
  join(dirname(fileURLToPath(import.meta.url)), "predictions-text.json");
const stop = (title, lines) => {
  process.stderr.write(`Nothing changed. ${title}\n${lines.join("\n")}\n`);
  process.exit(1);
};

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
  ...["claims", "ideas", "predictions", "signals", "quotes"],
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
const isPrediction = (f) =>
  ["claims", "ideas", "predictions"].includes(f.folder);
const print = (data) => JSON.stringify(data, null, 2);

// The titles. Only a record without a `test` gets one.
const todo = items.filter((f) => isPrediction(f) && !f.data.test);
const said = new Set();
if (todo.length > 0) {
  if (!existsSync(dataFile))
    stop(`${String(todo.length)} records need a title from this file:`, [
      dataFile,
    ]);
  const texts = JSON.parse(readFileSync(dataFile, "utf8"));
  const wrong = [
    ...todo
      .filter((f) => !texts[f.data.id])
      .map((f) => `${f.data.id}: not in the file`),
    ...Object.entries(texts).flatMap(([id, t]) => mistakes(id, t)),
  ];
  if (wrong.length > 0) stop(`${basename(dataFile)} isn't right:`, wrong);
  const quotes = new Map(
    items
      .filter((f) => f.folder === "signals" || f.folder === "quotes")
      .map((f) => [f.data.id, f]),
  );
  for (const f of todo) {
    const { id, status, area, factors, statement, ...rest } = f.data;
    const t = texts[id];
    f.data = {
      ...{ id, status: t.withdrawn ? "withdrawn" : status, area, factors },
      statement: t.statement,
      test: t.test ?? statement,
      ...(t.ours ? { ours: t.ours } : {}),
      ...rest,
      ...(t.wrong_if ? { wrong_if: t.wrong_if } : {}),
      ...(t.by ? { by: t.by } : {}),
    };
    f.text = print(f.data);
    for (const [quote, change] of Object.entries(t.quotes ?? {})) {
      const q = quotes.get(quote);
      const link = q?.data.predictions.find((l) => l.id === id);
      // An older commit may not have the quote yet.
      if (!link) {
        said.add(`${quote}: no link to ${id} here, so it didn't change`);
        continue;
      }
      const was = print(q.data);
      if (change.effect) link.effect = change.effect;
      if (change.why) link.why = change.why;
      if ("by" in change) q.data.by = change.by;
      if (print(q.data) === was) continue;
      q.text = print(q.data);
      q.changed = true;
    }
  }
}

/** Everything in one entry of the data file that can't be right. */
function mistakes(id, t) {
  const words = (x) => typeof x === "string" && x.trim() !== "";
  const both = (x) =>
    words(x?.en) && words(x?.["pt-BR"]) && Object.keys(x).length === 2;
  const unknown = (x, known) =>
    Object.keys(x)
      .filter((k) => !known.includes(k))
      .map((k) => `${id}: I don't know "${k}"`);
  const { ours, quotes = {} } = t;
  return [
    ...unknown(t, [
      ...["statement", "test", "wrong_if", "by", "relations_note"],
      ...["ours", "withdrawn", "quotes"],
    ]),
    ...(both(t.statement) ? [] : [`${id}: statement needs en and pt-BR`]),
    ...(/\p{Nd}/u.test(Object.values(t.statement ?? {}).join(" "))
      ? [`${id}: the title has a number in it`]
      : []),
    ...("test" in t && !both(t.test) ? [`${id}: test needs en and pt-BR`] : []),
    ...("by" in t && !Number.isInteger(t.by) ? [`${id}: by is one year`] : []),
    ...("wrong_if" in t && !words(t.wrong_if)
      ? [`${id}: wrong_if is empty`]
      : []),
    ...("withdrawn" in t && t.withdrawn !== true
      ? [`${id}: withdrawn is true, or not there`]
      : []),
    ...(ours
      ? [
          ...unknown(ours, ["why", "since"]),
          ...(words(ours.why) && /^\d{4}-\d{2}-\d{2}$/.test(ours.since)
            ? []
            : [`${id}: ours needs a why and a date in since`]),
        ]
      : []),
    ...Object.entries(quotes).flatMap(([quote, q]) => [
      ...unknown(q, ["effect", "why", "by"]),
      ...("effect" in q && !["expects", "context"].includes(q.effect)
        ? [`${id}: the effect of ${quote} is expects or context`]
        : []),
      ...("by" in q && q.by !== null && !Number.isInteger(q.by)
        ? [`${id}: by of ${quote} is one year, or null`]
        : []),
    ]),
  ];
}

const placeOf = (from, f) => {
  if (isPrediction(f)) return join("predictions", `${f.data.id}.json`);
  if (f.folder === "signals" && !FACTS.includes(f.data.type))
    return join("quotes", `${f.data.id}.json`);
  return from;
};

const changes = [...files]
  .map(([from, f]) => ({ from, to: placeOf(from, f), ...f }))
  .filter((c) => c.from !== c.to || c.before !== c.text);
const places = changes.map((c) => c.to);
const twice = changes.filter(
  (c, i) => c.from !== c.to && (files.has(c.to) || places.indexOf(c.to) !== i),
);
if (twice.length > 0)
  stop(
    "These are in both places:",
    twice.map((c) => `${c.from} and ${c.to}`),
  );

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
  const { id } = c.data;
  if (
    answered.has(id) &&
    (c.changed ||
      (c.from !== c.to && c.folder === "signals" && ONLY_CONTEXT[id]))
  )
    said.add(`${id}: its link or its year changed, so its old answers end`);
}

// The names of finished jobs.
if (existsSync(join(root, "scans")))
  for (const f of readdirSync(join(root, "scans")))
    if (f.startsWith("new-claim-"))
      renameSync(
        join(root, "scans", f),
        join(root, "scans", f.replace("new-claim-", "new-prediction-")),
      );
for (const old of ["claims", "ideas"])
  if (existsSync(join(root, old)) && list(old).length === 0)
    rmdirSync(join(root, old));

for (const line of said) process.stdout.write(`${line}\n`);
process.stdout.write(
  `${String(changes.length)} files changed. Now there are ${["predictions", "quotes", "signals"].map((f) => `${String(list(f).length)} ${f}`).join(", ")}.\n`,
);
