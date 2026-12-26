import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { Records } from "./records.js";
import { load, problems, sameLink } from "./records.js";
import { release } from "./release.js";

let real: Records;
beforeAll(() => {
  real = load(".");
});
const copy = (): Records => structuredClone(real);
const first = <T>(items: T[]): T => {
  const [x] = items;
  if (x === undefined) throw new Error("no record to test with");
  return x;
};

describe("the records", () => {
  it("all pass, and say honestly that no person has checked them", () => {
    expect(problems(real)).toEqual([]);
    expect(release(real).draft).toBe(
      real.signals.some((s) => s.checked_by === null),
    );
  });

  it("give the same release twice", () => {
    expect(JSON.stringify(release(load(".")))).toBe(
      JSON.stringify(release(load("."))),
    );
  });

  it.each<[string, (r: Records) => void, RegExp]>([
    [
      "a quote over 25 words",
      (r) => {
        first(r.signals).quote = "word ".repeat(26);
      },
      /over 25 words/,
    ],
    [
      "a repeated id",
      (r) => {
        r.signals.push({
          ...first(r.signals),
          url: "https://example.org/other",
        });
      },
      /used twice/,
    ],
    [
      "a repeated link",
      (r) => {
        const s = first(r.signals);
        r.signals.push({ ...s, id: "other", url: `${s.url}?utm_source=x` });
      },
      /share this link/,
    ],
    [
      "an unknown source",
      (r) => {
        first(r.signals).source = "nobody";
      },
      /unknown source/,
    ],
    [
      "an unknown claim",
      (r) => {
        const s = first(r.signals.filter((x) => x.claims.length > 0));
        first(s.claims).id = "nothing";
      },
      /unknown claim/,
    ],
    [
      "opened before it was published",
      (r) => {
        first(r.signals).opened_on = "1999-01-01";
      },
      /opened before/,
    ],
    [
      "accepted without a person",
      (r) => {
        first(r.signals).status = "accepted";
      },
      /no person/,
    ],
    [
      "a check without a date",
      (r) => {
        first(r.signals).checked_by = "someone";
      },
      /both a person and a date/,
    ],
    [
      "stored figures from a cite-only source",
      (r) => {
        const m = first(r.measurements);
        first(r.sources.filter((s) => s.id === m.source)).permission = "cite";
      },
      /does not let us store/,
    ],
    [
      "a quote from a link-only source",
      (r) => {
        const s = first(r.signals.filter((x) => x.quote));
        first(r.sources.filter((x) => x.id === s.source)).permission = "link";
      },
      /link only/,
    ],
  ])("refuse %s", (_, spoil, want) => {
    const r = copy();
    spoil(r);
    expect(problems(r).join("\n")).toMatch(want);
  });

  it.each<[string, string, (r: Record<string, unknown>) => void, RegExp]>([
    [
      "a link that is not https",
      "signals",
      (s) => {
        s.url = "http://example.org";
      },
      /url/,
    ],
    [
      "a field nobody knows",
      "signals",
      (s) => {
        s.score = 9;
      },
      /additional properties/,
    ],
    [
      "a measurement without a licence",
      "measurements",
      (m) => {
        delete m.licence;
      },
      /licence/,
    ],
    [
      "a measurement without a credit",
      "measurements",
      (m) => {
        m.credit = "";
      },
      /credit/,
    ],
    [
      "a claim that cannot be wrong",
      "claims",
      (c) => {
        delete c.wrong_if;
      },
      /wrong_if/,
    ],
  ])("refuse the file: %s", (_, kind, spoil, want) => {
    const dir = mkdtempSync(join(tmpdir(), "open-futures-"));
    for (const d of ["schema", "sources", "signals", "claims", "measurements"])
      cpSync(d, join(dir, d), { recursive: true });
    const id = first<{ id: string }>(real[kind as keyof Records]).id;
    const file =
      kind === "signals"
        ? join(dir, kind, "2026", `${id}.json`)
        : join(dir, kind, `${id}.json`);
    const data = JSON.parse(readFileSync(file, "utf8")) as Record<
      string,
      unknown
    >;
    spoil(data);
    writeFileSync(file, JSON.stringify(data));
    expect(() => load(dir)).toThrow(want);
  });

  it("see the same page behind different links", () => {
    expect(sameLink("https://WWW.Example.org/a/?utm_source=x")).toBe(
      sameLink("https://example.org/a"),
    );
    expect(sameLink("https://example.org/a?id=1")).not.toBe(
      sameLink("https://example.org/a?id=2"),
    );
  });
});
