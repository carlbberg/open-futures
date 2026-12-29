import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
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
        const s = first(r.signals.filter((x) => x.type === "event"));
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
      "the same quote twice",
      (r) => {
        const view = first(r.signals.filter((x) => x.type === "opinion"));
        r.signals.push({ ...view, id: "other" });
      },
      /share this quote/,
    ],
    [
      "a trend about a claim that doesn't exist",
      (r) => {
        first(first(r.trends).claims).id = "nothing";
      },
      /unknown claim/,
    ],
    [
      "a trend that uses a view as a fact",
      (r) => {
        const view = first(r.signals.filter((s) => s.type === "opinion"));
        first(r.trends).text.why = [`Everybody says so {${view.id}}.`];
      },
      /is a view, not a fact/,
    ],
    [
      "a trend that says what happens today without a source",
      (r) => {
        first(r.trends).text.now = ["It is everywhere."];
      },
      /has no source/,
    ],
    [
      "a trend of 500 words",
      (r) => {
        first(r.trends).text.why = ["word ".repeat(500)];
      },
      /500 words/,
    ],
    [
      "a trend with two claims that contradict each other",
      (r) => {
        const c = first(
          r.claims.filter((x) =>
            x.relations.some((l) => l.type === "contradicts"),
          ),
        );
        const other = first(
          c.relations.filter((l) => l.type === "contradicts"),
        );
        first(r.trends).claims = [c.id, other.claim].map((id) => ({
          id,
          why: "x",
        }));
      },
      /contradict each other/,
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
      "a prediction that supports a claim",
      "signals",
      (s) => {
        s.type = "forecast";
      },
      /effect/,
    ],
    [
      "a fact without a summary",
      "signals",
      (s) => {
        delete s.summary;
      },
      /summary/,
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
    for (const d of ["schema", "sources", "signals", "claims", "trends"])
      cpSync(d, join(dir, d), { recursive: true });
    const signal = first(
      real.signals.filter((s) => s.type === "event" && s.claims.length > 0),
    );
    const file =
      kind === "signals"
        ? join(dir, kind, "2026", `${signal.id}.json`)
        : join(dir, kind, `${first(real.claims).id}.json`);
    const data = JSON.parse(readFileSync(file, "utf8")) as Record<
      string,
      unknown
    >;
    spoil(data);
    writeFileSync(file, JSON.stringify(data));
    expect(() => load(dir)).toThrow(want);
  });

  it("never let a trend change a claim, and count each origin once", () => {
    const without = copy();
    without.trends = [];
    const levels = (r: Records): string =>
      JSON.stringify(release(r, "2026-12-29").claims);
    expect(levels(without)).toBe(levels(real));

    const twice = copy();
    const mine = new Set(first(twice.trends).claims.map((c) => c.id));
    const fact = first(
      twice.signals.filter((s) =>
        s.claims.some((l) => l.effect === "supports" && mine.has(l.id)),
      ),
    );
    twice.signals.push({ ...fact, id: "same-study-again" });
    expect(first(release(twice).trends).facts_for).toBe(
      first(release(real).trends).facts_for,
    );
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

/** A copy of the records on disk, so the files themselves are checked against schema/. */
function onDisk(change: (s: Records["signals"][number]) => void): Records {
  const root = mkdtempSync(join(tmpdir(), "views-"));
  for (const k of [
    ...["schema", "trends", "claims", "signals", "sources"],
    ...["answers", "weeks", "notes", "improvements"],
  ])
    if (existsSync(k)) cpSync(k, join(root, k), { recursive: true });
  const s = first(
    structuredClone(load(root)).signals.filter((x) => x.type === "forecast"),
  );
  delete s.ai_checks;
  change(s);
  writeFileSync(
    join(root, "signals", "2026", `${s.id}.json`),
    JSON.stringify(s),
  );
  return load(root);
}

describe("a prediction on disk", () => {
  it("may fit no claim yet", () => {
    let id = "";
    const r = onDisk((s) => {
      id = s.id;
      s.claims = [];
    });
    expect(r.signals.find((s) => s.id === id)?.claims).toEqual([]);
  });

  it("doesn't count as a forecast that agrees when it only adds context", () => {
    const r = copy();
    const id = first(
      release(r).claims.filter((c) => c.level === "plausible"),
    ).id;
    const base = first(r.signals.filter((s) => s.type === "forecast"));
    const missing = (effect: "expects" | "context"): string[] => {
      const more = ["a", "b"].map((x) => ({
        ...{ ...base, id: x, origin_id: x },
        claims: [{ id, effect, why: "x" }],
      }));
      const now = release({ ...r, signals: [...r.signals, ...more] });
      return now.claims.find((c) => c.id === id)?.missing ?? [];
    };
    expect(missing("expects").join()).not.toContain("forecasts");
    expect(missing("context").join()).toContain("forecasts");
  });

  it("never supports a claim", () => {
    expect(() =>
      onDisk((s) => {
        first(s.claims).effect = "supports";
      }),
    ).toThrow(/effect/);
  });
});
