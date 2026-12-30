import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";

/** Goes away together with scripts/to-predictions.mjs. */
const said = { en: "In 2040, 10 do it.", "pt-BR": "Em 2040, 10 fazem isso." };
const title = (id: string): { en: string; "pt-BR": string } => ({
  ...{ en: `Title of ${id}`, "pt-BR": `Título de ${id}` },
});
const texts: Record<string, object> = {
  said: {
    statement: title("said"),
    quotes: {
      "sig-1": { why: "It says ten.", by: 2045 },
      "sig-not-here": { effect: "context" },
    },
  },
  "pension-age-70": {
    statement: title("pension"),
    ours: { why: "We think so.", since: "2026-12-30" },
    relations_note: "For people.",
  },
  alone: {
    statement: title("alone"),
    test: { en: "By 2035, 5 do it.", "pt-BR": "Até 2035, 5 fazem isso." },
    wrong_if: "Fewer than 5 do it.",
    withdrawn: true,
    quotes: { "sig-3": { effect: "context" } },
  },
};
const run = (root: string, data = texts): string => {
  const file = join(mkdtempSync(join(tmpdir(), "texts-")), "texts.json");
  writeFileSync(file, JSON.stringify(data));
  return execFileSync("node", ["scripts/to-predictions.mjs", root, file], {
    encoding: "utf8",
    stdio: "pipe",
  });
};
const write = (root: string, file: string, data: object): void => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), JSON.stringify(data));
};
const read = (root: string, file: string): unknown =>
  JSON.parse(readFileSync(join(root, file), "utf8"));
const all = (root: string): string[] =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => `${f} ${readFileSync(join(root, f), "utf8")}`);
const link = (id: string, effect: string): object => ({
  claims: [{ id, effect, why: 'The claim says "claims".' }],
});
const record = (id: string): object => ({
  ...{ id, statement: said, by: 2040, wrong_if: "Nobody does it." },
});

function old(): string {
  const root = mkdtempSync(join(tmpdir(), "old-"));
  for (const id of ["said", "pension-age-70", "alone"])
    write(root, `claims/${id}.json`, {
      ...record(id),
      relations: [{ type: "related", claim: "said", why: "The claim." }],
    });
  const signal = (id: string, type: string, more: object): void =>
    write(root, `signals/2026/${id}.json`, { id, type, ...more });
  signal("sig-1", "forecast", link("said", "expects"));
  signal("sig-2", "event", link("said", "supports"));
  signal("sig-3", "scenario", link("alone", "expects"));
  signal("sig-20240524-zmkg", "plan", link("pension-age-70", "expects"));
  write(root, "answers/sig-1-x.json", {
    ...{ id: "sig-1-x", signal: "sig-1", claims: [] },
  });
  write(root, "trends/t.json", { id: "t", claims: [{ id: "said" }] });
  return root;
}

it("moves each record to its place", () => {
  const root = old();
  const told = run(root);
  expect(existsSync(join(root, "claims"))).toBe(false);
  expect(readdirSync(join(root, "predictions"))).toEqual([
    ...["alone.json", "pension-age-70.json", "said.json"],
  ]);
  expect(readdirSync(join(root, "signals/2026"))).toEqual(["sig-2.json"]);
  expect(read(root, "predictions/alone.json")).toMatchObject({
    relations: [{ prediction: "said", why: "The claim." }],
  });
  // This quote never predicted it, so its link is only context now.
  expect(read(root, "quotes/sig-20240524-zmkg.json")).toMatchObject({
    predictions: [{ effect: "context", why: 'The claim says "claims".' }],
  });
  expect(read(root, "answers/sig-1-x.json")).toHaveProperty("predictions", []);
  expect(read(root, "trends/t.json")).toHaveProperty("predictions");
  expect(told).toContain("sig-1: its link or its year changed");
  expect(told).toContain("sig-not-here: no link to said here");
});

it("gives each one a title, and keeps the old sentence as its test", () => {
  const root = old();
  run(root);
  expect(read(root, "predictions/said.json")).toMatchObject({
    ...{ statement: title("said"), test: said, wrong_if: "Nobody does it." },
  });
  expect(read(root, "predictions/said.json")).not.toHaveProperty("ours");
  expect(read(root, "predictions/pension-age-70.json")).toMatchObject({
    ours: { why: "We think so.", since: "2026-12-30" },
  });
  expect(read(root, "predictions/pension-age-70.json")).not.toHaveProperty(
    "relations_note",
  );
  expect(read(root, "predictions/alone.json")).toMatchObject({
    status: "withdrawn",
    test: { en: "By 2035, 5 do it." },
    wrong_if: "Fewer than 5 do it.",
  });
  expect(read(root, "quotes/sig-1.json")).toEqual({
    ...{ id: "sig-1", type: "forecast", by: 2045 },
    predictions: [{ id: "said", effect: "expects", why: "It says ten." }],
  });
  expect(read(root, "quotes/sig-3.json")).toMatchObject({
    predictions: [{ effect: "context" }],
  });
});

it("changes nothing the second time, not even with other titles", () => {
  const root = old();
  run(root);
  const once = all(root);
  const quotes = { "sig-1": { by: 2050 } };
  run(root, { said: { statement: title("other"), quotes } });
  expect(all(root)).toEqual(once);
  // Another branch brings a new forecast in the old layout.
  write(root, "signals/2026/sig-9.json", {
    ...{ id: "sig-9", type: "forecast" },
    ...link("alone", "expects"),
  });
  run(root);
  expect(existsSync(join(root, "quotes/sig-9.json"))).toBe(true);
  expect(all(root).filter((f) => !f.startsWith("quotes/sig-9"))).toEqual(once);
});

it("also starts from the layout with ideas/", () => {
  const root = mkdtempSync(join(tmpdir(), "ideas-"));
  write(root, "ideas/alone.json", record("alone"));
  write(root, "predictions/said.json", record("said"));
  run(root);
  expect(existsSync(join(root, "ideas"))).toBe(false);
  expect(read(root, "predictions/alone.json")).toHaveProperty("test");
  expect(read(root, "predictions/said.json")).toHaveProperty("test", said);
});

it("stops before it writes when a record is in both places", () => {
  const root = old();
  run(root);
  write(root, "claims/said.json", record("said"));
  const before = all(root);
  expect(() => run(root)).toThrow(/both places/);
  expect(all(root)).toEqual(before);
});

it.each<[string, object, RegExp]>([
  ["a missing title", { said: undefined }, /said: not in the file/],
  [
    "a year in a title",
    { said: { statement: { ...title("said"), en: "By 2040" } } },
    /number in it/,
  ],
  ["one language", { said: { statement: { en: "x" } } }, /needs en and pt-BR/],
  [
    "a key that nobody knows",
    { said: { statement: title("said"), quotes: { "sig-1": { years: 1 } } } },
    /I don't know "years"/,
  ],
])("stops before it writes at %s", (_, change, want) => {
  const root = old();
  const before = all(root);
  expect(() => run(root, { ...texts, ...change })).toThrow(want);
  expect(all(root)).toEqual(before);
});
