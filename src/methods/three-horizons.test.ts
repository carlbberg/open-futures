import { describe, expect, it } from "vitest";
import {
  lensPages,
  lensProblems,
  lensRelease,
  lensWarnings,
  loadLenses,
  seenNow,
} from "../lens.js";
import { load } from "../records.js";
import { release } from "../release.js";
import {
  threeHorizons,
  type Horizons,
  type HorizonsEdition,
} from "./three-horizons.js";

const now = release(load("."));
/** Every prediction is there, so a withdrawal of the weekly loop can't break these tests. */
const out = structuredClone(now);
for (const p of out.predictions) p.status = "draft";
const all = loadLenses(".", now).find((w) => w.lens.id === "three-horizons") as
  Horizons | undefined;
const first = all?.editions[0];
if (!all || !first) throw new Error("no lens to test with");
const real: Horizons = { lens: all.lens, editions: [first] };
const copy = (): Horizons => structuredClone(real);
const newest = (w: Horizons): HorizonsEdition => {
  const e = w.editions.at(-1);
  if (!e) throw new Error("no edition");
  return e;
};
const without = (...ids: string[]) => {
  const r = structuredClone(out);
  for (const p of r.predictions) if (ids.includes(p.id)) p.status = "withdrawn";
  return r;
};
const draw = (w: Horizons, r: typeof out) => lensRelease(w, r, threeHorizons);
const part = (d: ReturnType<typeof draw>, id: string) => {
  const p = d.parts.find((x) => x.id === id);
  if (!p) throw new Error(`no ${id}`);
  return p;
};
/** The first part of the edition, to spoil it. */
const work = (e: HorizonsEdition) => {
  const [p] = e.parts;
  if (!p) throw new Error("no part");
  return p;
};
const ICELAND = "sig-20210601-z74d";
/** The real edition, with a fact as the seed of its first point that could be born. */
const withSeed = (): Horizons => {
  const w = copy();
  const [x] = work(newest(w)).third;
  if (x) x.seeds = [{ prediction: "shorter-week", signal: ICELAND }];
  return w;
};

describe("three horizons", () => {
  it("has no problems", () => {
    expect(lensProblems(all, now)).toEqual([]);
  });

  it("gives every part of life all three horizons, in both languages", () => {
    const d = draw(real, out);
    expect(d.parts).toHaveLength(newest(real).parts.length);
    for (const p of d.parts) {
      for (const h of [p.first, p.second, p.third]) {
        expect(h.length).toBeGreaterThanOrEqual(2);
        for (const x of h)
          for (const w of [x.short, x.says, x.because])
            for (const l of ["en", "pt-BR"] as const)
              expect(w[l].trim().length).toBeGreaterThan(2);
      }
      expect(p.question.en).not.toBe(p.question["pt-BR"]);
    }
  });

  it("refuses what the method, the drawing or the records can't hold", () => {
    const cases: [string, (e: HorizonsEdition) => void][] = [
      ["the drawing takes 4 to 5 parts of life", (e) => e.parts.splice(3)],
      ["takes 2 to 3 in the first horizon", (e) => work(e).first.splice(1)],
      ["is no question", (e) => (work(e).question.en = "Keep the weekend.")],
      [
        "it sounds like a fact",
        (e) => {
          const x = work(e).third.find((i) => i.says);
          if (x?.says) x.says.en = "People will work hard for a season.";
        },
      ],
      [
        "this method has no dates",
        (e) => {
          const [x] = work(e).second;
          if (x) x.because["pt-BR"] = "Em 2035, isso pode mudar.";
        },
      ],
      [
        "is no signal in the records",
        (e) => {
          const [x] = work(e).third;
          if (x)
            x.seeds = [{ prediction: "shorter-week", signal: "sig-nobody" }];
        },
      ],
      [
        "isn't linked to basic-income",
        (e) => {
          const [x] = work(e).third;
          if (x) x.seeds = [{ prediction: "basic-income", signal: ICELAND }];
        },
      ],
      [
        "unknown prediction nobody-said-this",
        (e) => {
          const [x] = work(e).third;
          if (x) x.seeds = [{ prediction: "nobody-said-this" }];
        },
      ],
    ];
    for (const [says, spoil] of cases) {
      const w = copy();
      spoil(newest(w));
      expect(lensProblems(w, out).join("\n")).toContain(says);
    }
  });

  it("takes the words and the level of a prediction from the records", () => {
    const r = structuredClone(out);
    const p = r.predictions.find((x) => x.id === "four-day-week");
    if (!p) throw new Error("no prediction");
    p.level = "plausible";
    p.statement.en = "New words.";
    const x = part(draw(real, r), "work").second.find(
      (i) => i.prediction?.id === p.id,
    );
    expect(x?.prediction?.level).toBe("plausible");
    expect(x?.says.en).toBe("New words.");
    expect(lensWarnings(real, r).join()).toContain(`read again, ${p.id}`);
  });

  it("lets a withdrawn prediction go, and keeps the rest", () => {
    const r = without("four-day-week", "work-shared-by-law");
    expect(lensProblems(real, r)).toEqual([]);
    const p = part(draw(real, r), "work");
    expect(p.second.map((x) => x.prediction?.id)).toEqual([
      "daily-orders-from-ai",
    ]);
    expect(p.first).toHaveLength(2);
    expect(lensWarnings(real, r).join("\n")).toContain(
      "work: only 1 in the second horizon",
    );
  });

  it("leaves out a part of life that lost a whole horizon", () => {
    const r = without("same-doctor-costs-extra", "small-hospitals-close");
    const d = draw(real, r);
    expect(d.parts.map((p) => p.id)).not.toContain("health");
    expect(d.parts).toHaveLength(newest(real).parts.length - 1);
  });

  it("lets a seed go with its prediction", () => {
    const seeds = (r: typeof out) =>
      part(draw(withSeed(), r), "work").third[0]?.seeds;
    expect(seeds(out)).toHaveLength(1);
    expect(seeds(without("shorter-week"))).toEqual([]);
  });

  it("says so when a prediction has no seed in the records", () => {
    const r = structuredClone(out);
    const id = newest(real)
      .parts.flatMap((p) => p.third)
      .find((x) => x.prediction && x.seeds.length === 0)?.prediction;
    const p = r.predictions.find((x) => x.id === id);
    if (!p) throw new Error("no prediction");
    const line = () =>
      lensPages([real], r)
        .get("pages/lenses/three-horizons.md")
        ?.split("\n")
        .find((x) => x.includes(`${p.id}.md`));
    p.signals_for = 0;
    expect(line()).toContain("none in the records yet");
    p.signals_for = 3;
    expect(line()).not.toContain("none in the records yet");
  });

  it("names a fact as a seed only while it is checked", () => {
    const r = structuredClone(out);
    const s = r.signals.find((x) => x.id === ICELAND);
    if (!s) throw new Error("no signal");
    const seed = () => part(draw(withSeed(), r), "work").third[0]?.seeds[0];
    s.checked = "two AIs";
    expect(seed()?.fact?.id).toBe(ICELAND);
    for (const nearly of ["nobody", "one AI"] as const) {
      s.checked = nearly;
      expect(seed()?.fact).toBeNull();
      expect(seed()?.waiting).toBe(true);
      expect(JSON.stringify(draw(withSeed(), r))).not.toContain(s.title);
      const page = lensPages([withSeed()], r).get(
        "pages/lenses/three-horizons.md",
      );
      expect(page).not.toContain(s.title);
      expect(page).toContain("still waits for its check");
    }
  });

  it("is a draft until a person approves it", () => {
    const w = copy();
    newest(w).approved_by = null;
    expect(lensRelease(w, { ...out, draft: false }).draft).toBe(true);
  });

  it("notes how each prediction stood", () => {
    const e = newest(real);
    expect(Object.keys(seenNow(e, out))).toEqual(Object.keys(e.seen));
  });
});
