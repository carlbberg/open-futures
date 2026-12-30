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
import { beforeAll, describe, expect, it } from "vitest";
import type { Prediction, Records } from "./records.js";
import { checkable, load, problems, sameLink } from "./records.js";
import { ready } from "./ready.js";
import { clashes, linksOf, release } from "./release.js";

let real: Records;
let root = "";
beforeAll(() => {
  root = ready();
  real = load(root);
});
const copy = (): Records => structuredClone(real);
const first = <T>(items: T[]): T => {
  const [x] = items;
  if (x === undefined) throw new Error("no record to test with");
  return x;
};

/** A prediction that only quotes stand behind, and one that only we do. */
const theirs = (r: Records): Prediction =>
  first(r.predictions.filter((c) => !c.ours));
function onlyOurs(r: Records): Prediction {
  const c = theirs(r);
  for (const l of r.quotes.flatMap((q) => q.predictions))
    if (l.id === c.id) l.effect = "context";
  for (const s of r.signals)
    s.predictions = s.predictions.filter((l) => l.id !== c.id);
  c.ours = { why: "We see it coming.", since: "2026-12-30" };
  return c;
}

describe("the records in this repository", () => {
  it("can be read (if not, run scripts/to-predictions.mjs)", () => {
    expect(() => load(".")).not.toThrow();
  });

  it("use before_rule only for the predictions that a person agreed to", () => {
    const list = "scripts/predictions-text.json";
    type Entry = { ours?: { before_rule?: boolean } };
    const agreed = Object.entries(
      existsSync(list)
        ? (JSON.parse(readFileSync(list, "utf8")) as Record<string, Entry>)
        : {},
    )
      .filter(([, t]) => t.ours?.before_rule)
      .map(([id]) => id);
    const used = readdirSync("predictions")
      .map(
        (f) =>
          JSON.parse(readFileSync(join("predictions", f), "utf8")) as Entry & {
            id: string;
          },
      )
      .filter((c) => c.ours?.before_rule)
      .map((c) => c.id);
    expect(used.filter((id) => !agreed.includes(id))).toEqual([]);
  });
});

describe("the records", () => {
  it("all pass, and say honestly that no person has checked them", () => {
    expect(problems(real)).toEqual([]);
    expect(release(real).draft).toBe(
      checkable(real).some((s) => s.checked_by === null),
    );
  });

  it("give the same release twice", () => {
    expect(JSON.stringify(release(load(root)))).toBe(
      JSON.stringify(release(load(root))),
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
          r.predictions.filter((x) =>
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
      "a year in a title",
      (r) => {
        first(r.predictions).statement.en = "By 2040, it is everywhere.";
      },
      /has a number or a year/,
    ],
    [
      "a number in the Portuguese title",
      (r) => {
        first(r.predictions).statement["pt-BR"] = "Em 3 países.";
      },
      /has a number or a year/,
    ],
    [
      "a prediction of ours without a fact",
      (r) => {
        onlyOurs(r);
      },
      /without a fact that supports it/,
    ],
    [
      "a prediction of ours with only a fact against it",
      (r) => {
        const { id } = onlyOurs(r);
        first(r.signals).predictions = [{ id, effect: "weakens", why: "x" }];
      },
      /without a fact that supports it/,
    ],
    [
      "a prediction without a source",
      (r) => {
        const { id } = theirs(r);
        r.quotes = r.quotes.filter(
          (q) => !q.predictions.some((l) => l.id === id),
        );
      },
      /nobody predicts this/,
    ],
    [
      "a prediction that only a plan, a proposal or a scenario stands behind",
      (r) => {
        const { id } = theirs(r);
        for (const q of r.quotes)
          if (q.predictions.some((l) => l.id === id)) q.type = "plan";
      },
      /nobody predicts this/,
    ],
    [
      "a prediction whose quotes only add context",
      (r) => {
        const { id } = theirs(r);
        for (const l of r.quotes.flatMap((q) => q.predictions))
          if (l.id === id) l.effect = "context";
      },
      /nobody predicts this/,
    ],
    [
      "a prediction whose only quote was withdrawn",
      (r) => {
        const { id } = theirs(r);
        for (const q of r.quotes)
          if (q.predictions.some((l) => l.id === id)) q.status = "withdrawn";
      },
      /nobody predicts this/,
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
      "trends",
    ])
      cpSync(join(root, d), join(dir, d), { recursive: true });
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

  it("let us predict something ourselves, with one fact, and never count it as more", () => {
    const r = copy();
    const { id } = onlyOurs(r);
    const [s] = r.signals;
    s?.predictions.push({ id, effect: "supports", why: "x" });
    expect(problems(r)).toEqual([]);
    const now = (): object | undefined =>
      release(r).predictions.find((c) => c.id === id);
    const plain = { level: "speculative", signals_for: 1, common_by: null };
    expect(now()).toMatchObject(plain);
    // A withdrawn record stays for its history, and nobody has to stand behind it.
    const c = first(r.predictions.filter((x) => x.id === id));
    delete c.ours;
    expect(problems(r).join()).toContain("nobody predicts this");
    expect(now()).toMatchObject(plain);
    c.status = "withdrawn";
    expect(problems(r)).toEqual([]);
  });

  it("take the years only from quotes that predict it", () => {
    const r = copy();
    const { id } = theirs(r);
    const base = first(r.quotes.filter((q) => q.type === "forecast"));
    r.quotes = r.quotes.filter((q) => !q.predictions.some((l) => l.id === id));
    const say = (by: number | null, more: object = {}): void => {
      const name = `q${String(r.quotes.length)}`;
      const links = [{ id, effect: "expects" as const, why: "x" }];
      r.quotes.push({ ...base, id: name, predictions: links, by, ...more });
    };
    const range = (): unknown =>
      release(r).predictions.find((c) => c.id === id)?.common_by;
    say(null);
    expect(range()).toBeNull();
    say(2035);
    expect(range()).toEqual({ from: 2035, to: 2035 });
    say(2050);
    say(2028, { type: "plan" });
    say(2029, { status: "withdrawn" });
    say(2027, { predictions: [{ id, effect: "context", why: "x" }] });
    expect(range()).toEqual({ from: 2035, to: 2050 });
  });

  it("give every prediction a level", () => {
    for (const c of release(real).predictions)
      expect(c.level === "no signals yet").toBe(c.signals_for === 0);
  });

  it("never let a trend change a prediction, and count each origin once", () => {
    const without = copy();
    without.trends = [];
    const levels = (r: Records): string =>
      JSON.stringify(release(r, "2026-12-29").predictions);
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
    const c = first(real.predictions.filter((x) => x.relations.length > 0));
    const link = first(c.relations);
    expect(linksOf(link.prediction, real.predictions)).toContainEqual(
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
  const dir = mkdtempSync(join(tmpdir(), "views-"));
  for (const k of [
    ...["schema", "trends", "predictions"],
    ...["signals", "quotes", "sources"],
    ...["answers", "weeks", "notes", "improvements"],
  ])
    if (existsSync(join(root, k)))
      cpSync(join(root, k), join(dir, k), { recursive: true });
  const s = first(
    structuredClone(load(dir)).quotes.filter((x) => x.type === "forecast"),
  );
  delete s.ai_checks;
  // It must be the last quote of nothing, or nobody would predict it any more.
  s.id = "sig-20260101-aaaa";
  s.quote = "Other words";
  change(s);
  writeFileSync(join(dir, "quotes", `${s.id}.json`), JSON.stringify(s));
  return load(dir);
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
