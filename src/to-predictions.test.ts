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
const run = (root: string): string =>
  execFileSync("node", ["scripts/to-predictions.mjs", root], {
    encoding: "utf8",
    stdio: "pipe",
  });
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

function old(): string {
  const root = mkdtempSync(join(tmpdir(), "old-"));
  for (const id of ["said", "pension-age-70", "alone"])
    write(root, `claims/${id}.json`, {
      id,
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

it("moves each record to its place, and changes no sentence", () => {
  const root = old();
  run(root);
  expect(existsSync(join(root, "claims"))).toBe(false);
  expect(readdirSync(join(root, "predictions"))).toEqual(["said.json"]);
  expect(readdirSync(join(root, "ideas"))).toEqual([
    "alone.json",
    "pension-age-70.json",
  ]);
  expect(readdirSync(join(root, "signals/2026"))).toEqual(["sig-2.json"]);
  expect(read(root, "ideas/alone.json")).toMatchObject({
    relations: [{ prediction: "said", why: "The claim." }],
  });
  expect(read(root, "quotes/sig-1.json")).toEqual({
    ...{ id: "sig-1", type: "forecast" },
    predictions: [
      { id: "said", effect: "expects", why: 'The claim says "claims".' },
    ],
  });
  // This quote never predicted it, so its link is only context now.
  expect(read(root, "quotes/sig-20240524-zmkg.json")).toMatchObject({
    predictions: [{ effect: "context" }],
  });
  expect(read(root, "answers/sig-1-x.json")).toHaveProperty("predictions", []);
  expect(read(root, "trends/t.json")).toHaveProperty("predictions");
});

it("changes nothing the second time, and takes in newer records", () => {
  const root = old();
  run(root);
  const once = all(root);
  run(root);
  expect(all(root)).toEqual(once);
  // Another branch brings a new forecast in the old layout.
  write(root, "signals/2026/sig-9.json", {
    ...{ id: "sig-9", type: "forecast" },
    ...link("alone", "expects"),
  });
  run(root);
  expect(readdirSync(join(root, "predictions"))).toEqual([
    "alone.json",
    "said.json",
  ]);
  expect(existsSync(join(root, "quotes/sig-9.json"))).toBe(true);
});

it("stops before it writes when a record is in both places", () => {
  const root = old();
  run(root);
  write(root, "claims/said.json", { id: "said", relations: [] });
  const before = all(root);
  expect(() => run(root)).toThrow(/both places/);
  expect(all(root)).toEqual(before);
});
