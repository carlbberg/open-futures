import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { Records } from "./records.js";
import { load, problems, sameLink } from "./records.js";
import { clashes, linksOf, release } from "./release.js";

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
      [...real.signals, ...real.statements].some((s) => s.checked_by === null),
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
      "an unknown trend",
      (r) => {
        const s = first(r.signals.filter((x) => x.trends.length > 0));
        first(s.trends).id = "nothing";
      },
      /unknown trend/,
    ],
    [
      "a statement merged into no claim",
      (r) => {
        first(r.statements).claim = "nothing";
      },
      /unknown claim/,
    ],
    [
      "the same quote twice",
      (r) => {
        r.statements.push({ ...first(r.statements), id: "other" });
      },
      /share this quote/,
    ],
    [
      "a claim that came from nowhere",
      (r) => {
        delete first(r.claims.filter((c) => c.idea !== undefined)).idea;
        r.statements = [];
      },
      /whose idea it is/,
    ],
    [
      "an approval without a date",
      (r) => {
        first(r.claims).approved_by = "someone";
      },
      /an approval needs/,
    ],
    [
      "a claim related to itself",
      (r) => {
        const c = first(r.claims);
        c.relations = [{ type: "related", claim: c.id, why: "x" }];
      },
      /related to itself/,
    ],
    [
      "two claims related twice",
      (r) => {
        const c = first(r.claims.filter((x) => x.relations.length > 0));
        c.relations.push({ ...first(c.relations), type: "related" });
      },
      /related twice/,
    ],
    [
      "claims that lead to each other in a circle",
      (r) => {
        const [a, b, c] = r.claims;
        if (!a || !b || !c) throw new Error("too few claims");
        a.relations = [{ type: "leads_to", claim: b.id, why: "x" }];
        b.relations = [{ type: "leads_to", claim: c.id, why: "x" }];
        c.relations = [{ type: "leads_to", claim: a.id, why: "x" }];
      },
      /in a circle/,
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
      "a prediction filed as a signal",
      "signals",
      (s) => {
        s.evidence_type = "forecast";
      },
      /evidence_type/,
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
    for (const d of [
      "schema",
      "sources",
      "signals",
      "trends",
      "statements",
      "claims",
      "measurements",
    ])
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

  it("show a relation from both ends", () => {
    const c = first(real.claims.filter((x) => x.relations.length > 0));
    const link = first(c.relations);
    expect(linksOf(link.claim, real.claims)).toContainEqual(
      expect.objectContaining({ claim: c.id, why: link.why }),
    );
  });

  it("never let two claims that contradict each other both be likely", () => {
    const a = {
      id: "a",
      level: "likely",
      relations: [{ type: "contradicts" as const, claim: "b", why: "x" }],
    };
    expect(
      clashes([a, { id: "b", level: "plausible", relations: [] }]),
    ).toEqual([]);
    expect(
      clashes([a, { id: "b", level: "likely", relations: [] }]),
    ).toHaveLength(1);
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
