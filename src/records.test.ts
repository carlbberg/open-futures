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
import { checkable, futures, load, problems, sameLink } from "./records.js";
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
      checkable(real).some((s) => s.checked_by === null),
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
      "an unknown prediction",
      (r) => {
        const s = first(r.signals.filter((x) => x.predictions.length > 0));
        first(s.predictions).id = "nothing";
      },
      /unknown prediction/,
    ],
    [
      "the same quote twice",
      (r) => {
        const view = first(r.quotes.filter((x) => x.type === "opinion"));
        r.quotes.push({ ...view, id: "other" });
      },
      /share this quote/,
    ],
    [
      "a trend about a prediction that doesn't exist",
      (r) => {
        first(first(r.trends).predictions).id = "nothing";
      },
      /unknown prediction/,
    ],
    [
      "a trend that uses a quote as a fact",
      (r) => {
        const view = first(r.quotes.filter((s) => s.type === "opinion"));
        first(r.trends).text.why = [`Everybody says so {${view.id}}.`];
      },
      /is a quote, not a fact/,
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
      "a trend with two predictions that contradict each other",
      (r) => {
        const c = first(
          futures(r).filter((x) =>
            x.relations.some((l) => l.type === "contradicts"),
          ),
        );
        const other = first(
          c.relations.filter((l) => l.type === "contradicts"),
        );
        first(r.trends).predictions = [c.id, other.prediction].map((id) => ({
          id,
          why: "x",
        }));
      },
      /contradict each other/,
    ],
    [
      "an approval without a date",
      (r) => {
        first(r.predictions).approved_by = "someone";
      },
      /an approval needs/,
    ],
    [
      "a prediction without a source",
      (r) => {
        const { id } = first(r.predictions);
        r.quotes = r.quotes.filter(
          (q) => !q.predictions.some((l) => l.id === id),
        );
      },
      /nobody predicts this/,
    ],
    [
      "a prediction that only a plan, a proposal or a scenario stands behind",
      (r) => {
        const { id } = first(r.predictions);
        for (const q of r.quotes)
          if (q.predictions.some((l) => l.id === id)) q.type = "plan";
      },
      /nobody predicts this/,
    ],
    [
      "a prediction whose quotes only add context",
      (r) => {
        const { id } = first(r.predictions);
        for (const l of r.quotes.flatMap((q) => q.predictions))
          if (l.id === id) l.effect = "context";
      },
      /nobody predicts this/,
    ],
    [
      "a prediction whose only quote was withdrawn",
      (r) => {
        const { id } = first(r.predictions);
        for (const q of r.quotes)
          if (q.predictions.some((l) => l.id === id)) q.status = "withdrawn";
      },
      /nobody predicts this/,
    ],
    [
      "an idea that somebody predicts",
      (r) => {
        const q = first(r.quotes.filter((x) => x.type === "forecast"));
        q.predictions.push({
          ...{ id: first(r.ideas).id, effect: "expects", why: "x" },
        });
      },
      /belongs in predictions/,
    ],
    [
      "a quote among the signals",
      (r) => {
        r.signals.push(...r.quotes.splice(0, 1));
      },
      /belongs in quotes/,
    ],
    [
      "a fact among the quotes",
      (r) => {
        r.quotes.push(...r.signals.splice(0, 1));
      },
      /belongs in signals/,
    ],
    [
      "a prediction related to itself",
      (r) => {
        const c = first(r.predictions);
        c.relations = [{ type: "related", prediction: c.id, why: "x" }];
      },
      /related to itself/,
    ],
    [
      "two predictions related twice",
      (r) => {
        const c = first(r.predictions.filter((x) => x.relations.length > 0));
        c.relations.push({ ...first(c.relations), type: "related" });
      },
      /related twice/,
    ],
    [
      "predictions that lead to each other in a circle",
      (r) => {
        const [a, b, c] = r.predictions;
        if (!a || !b || !c) throw new Error("too few predictions");
        a.relations = [{ type: "leads_to", prediction: b.id, why: "x" }];
        b.relations = [{ type: "leads_to", prediction: c.id, why: "x" }];
        c.relations = [{ type: "leads_to", prediction: a.id, why: "x" }];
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
      "a quote that supports a prediction",
      "quotes",
      (s) => {
        s.predictions = [{ id: "x", effect: "supports", why: "x" }];
      },
      /effect/,
    ],
    [
      "a fact that is a forecast",
      "signals",
      (s) => {
        s.type = "forecast";
      },
      /type/,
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
      "a prediction that cannot be wrong",
      "predictions",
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
      "quotes",
      "predictions",
      "ideas",
      "trends",
    ])
      cpSync(d, join(dir, d), { recursive: true });
    const signal = first(
      real.signals.filter(
        (s) => s.type === "event" && s.predictions.length > 0,
      ),
    );
    const file =
      kind === "signals"
        ? join(dir, kind, "2026", `${signal.id}.json`)
        : join(
            dir,
            kind,
            `${(kind === "quotes" ? first(real.quotes) : first(real.predictions)).id}.json`,
          );
    const data = JSON.parse(readFileSync(file, "utf8")) as Record<
      string,
      unknown
    >;
    spoil(data);
    writeFileSync(file, JSON.stringify(data));
    expect(() => load(dir)).toThrow(want);
  });

  it("never let a trend change a prediction, and count each origin once", () => {
    const without = copy();
    without.trends = [];
    const levels = (r: Records): string =>
      JSON.stringify([
        release(r, "2026-12-29").predictions,
        release(r, "2026-12-29").ideas,
      ]);
    expect(levels(without)).toBe(levels(real));

    const twice = copy();
    const mine = new Set(first(twice.trends).predictions.map((c) => c.id));
    const fact = first(
      twice.signals.filter((s) =>
        s.predictions.some((l) => l.effect === "supports" && mine.has(l.id)),
      ),
    );
    twice.signals.push({ ...fact, id: "same-study-again" });
    expect(first(release(twice).trends).facts_for).toBe(
      first(release(real).trends).facts_for,
    );
  });

  it("show a relation from both ends", () => {
    const c = first(futures(real).filter((x) => x.relations.length > 0));
    const link = first(c.relations);
    expect(linksOf(link.prediction, futures(real))).toContainEqual(
      expect.objectContaining({ prediction: c.id, why: link.why }),
    );
  });

  it("never let two predictions that contradict each other both be likely", () => {
    const a = {
      id: "a",
      level: "likely",
      relations: [{ type: "contradicts" as const, prediction: "b", why: "x" }],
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
    ...["schema", "trends", "predictions", "ideas"],
    ...["signals", "quotes", "sources"],
    ...["answers", "weeks", "notes", "improvements"],
  ])
    if (existsSync(k)) cpSync(k, join(root, k), { recursive: true });
  const s = first(
    structuredClone(load(root)).quotes.filter((x) => x.type === "forecast"),
  );
  delete s.ai_checks;
  // It must be the last quote of nothing, or its prediction would turn into an idea.
  s.id = "sig-20260101-aaaa";
  s.quote = "Other words";
  change(s);
  writeFileSync(join(root, "quotes", `${s.id}.json`), JSON.stringify(s));
  return load(root);
}

describe("a quote on disk", () => {
  it("may fit no prediction yet", () => {
    let id = "";
    const r = onDisk((s) => {
      id = s.id;
      s.predictions = [];
    });
    expect(r.quotes.find((s) => s.id === id)?.predictions).toEqual([]);
  });

  it("doesn't count as a forecast that agrees when it only adds context", () => {
    const r = copy();
    const id = first(
      release(r).predictions.filter((c) => c.level === "plausible"),
    ).id;
    const base = first(r.quotes.filter((s) => s.type === "forecast"));
    const missing = (effect: "expects" | "context"): string[] => {
      const more = ["a", "b"].map((x) => ({
        ...{ ...base, id: x, origin_id: x },
        predictions: [{ id, effect, why: "x" }],
      }));
      const now = release({ ...r, quotes: [...r.quotes, ...more] });
      return now.predictions.find((c) => c.id === id)?.missing ?? [];
    };
    expect(missing("expects").join()).not.toContain("forecasts");
    expect(missing("context").join()).toContain("forecasts");
  });

  it("never supports a prediction", () => {
    expect(() =>
      onDisk((s) => {
        first(s.predictions).effect = "supports";
      }),
    ).toThrow(/effect/);
  });
});
