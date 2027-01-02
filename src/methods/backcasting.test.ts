import { describe, expect, it } from "vitest";
import {
  lensPages,
  lensProblems,
  lensRelease,
  lensWarnings,
  loadLenses,
} from "../lens.js";
import { load } from "../records.js";
import { release } from "../release.js";
import { backcasting, type RoadEdition, type Roads } from "./backcasting.js";
import type { Release } from "./kit.js";

const now = release(load("."));
/** Every prediction is there, so a withdrawal of the weekly loop can't break these tests. */
const out = structuredClone(now);
for (const p of out.predictions) p.status = "draft";
const all = loadLenses(".", now).find((w) => w.lens.id === "backcasting") as
  Roads | undefined;
const first = all?.editions[0];
if (!all || !first) throw new Error("no lens to test with");
const real: Roads = { lens: all.lens, editions: [first] };
const newest = (w: Roads): RoadEdition => {
  const e = w.editions.at(-1);
  if (!e) throw new Error("no edition");
  return e;
};
const draw = (r: Release, w = real) => lensRelease(w, r, backcasting);
const records = (change: (r: Release) => void): Release => {
  const r = structuredClone(out);
  change(r);
  return r;
};
const check = (r: Release, id: string, by: string): void => {
  for (const s of r.signals) if (s.id === id) s.checked = by as "two AIs";
};
/** The first sign on a road that has a fact, and the road it stands on. */
const road = first.roads.find((r) => r.signs.some((s) => s.facts));
const sign = road?.signs.find((s) => s.facts);
const fact = sign?.facts?.[0]?.signal;
if (!road || !sign || !fact) throw new Error("no sign with a fact");
const seen = (r: Release, w = real) => {
  const s = draw(r, w)
    .roads.find((x) => x.id === road.id)
    ?.signs.find((x) => x.id === sign.id);
  if (!s) throw new Error("the sign left");
  return s;
};

describe("backcasting", () => {
  it("has no problems", () => {
    expect(lensProblems(all, now)).toEqual([]);
  });

  it("says so when a fact left the records, or the prediction of its road", () => {
    const told = lensWarnings(real, out).join("\n");
    for (const r of first.roads)
      for (const s of [...r.signs, r.against])
        for (const f of s.facts ?? []) {
          const there = out.signals
            .find((x) => x.id === f.signal)
            ?.predictions.some((p) => p.id === r.prediction);
          if (!there) expect(told).toContain(f.signal);
        }
  });

  it("refuses what the drawing can't hold, and what sounds too sure", () => {
    const cases: [string, (e: RoadEdition) => void][] = [
      ["the drawing takes 3 to 4 roads", (e) => e.roads.splice(2)],
      ["the drawing takes 5 to 6 signs", (e) => e.roads[0]?.signs.splice(4)],
      [
        "can light only one lamp",
        (e) => {
          const [a, b] = e.roads[0]?.signs ?? [];
          const facts = [{ signal: fact, read_as: "x" }];
          if (a && b) a.facts = b.facts = facts;
        },
      ],
      [
        "sounds as if it were sure",
        (e) => {
          const s = e.roads[0]?.signs[0];
          if (s) s.says = { en: "It will happen.", "pt-BR": "Vai acontecer." };
        },
      ],
      [
        "unknown prediction nobody-said-this",
        (e) => {
          if (e.roads[0]) e.roads[0].prediction = "nobody-said-this";
        },
      ],
      [
        "won't fit",
        (e) => {
          if (e.roads[0]) e.roads[0].against.short.en = "x".repeat(60);
        },
      ],
    ];
    for (const [says, spoil] of cases) {
      const w = structuredClone(real);
      spoil(newest(w));
      expect(lensProblems(w, out).join("\n")).toContain(says);
    }
  });

  it("lights a lamp only for a checked fact, and never shows the others", () => {
    for (const by of ["two AIs", "a person"]) {
      const s = seen(records((r) => check(r, fact, by)));
      expect(s.light).toBe("burns");
      expect(s.facts).toHaveLength(1);
      expect(s.but).toEqual(sign.but);
    }
    for (const by of ["one AI", "nobody", "disputed"]) {
      const r = records((x) => check(x, fact, by));
      const s = seen(r);
      expect(s).toMatchObject({ light: "waits", facts: [], waiting: 1 });
      expect(s.but).toBeNull();
      const title = r.signals.find((x) => x.id === fact)?.title ?? "";
      expect(title).not.toBe("");
      expect(JSON.stringify(draw(r))).not.toContain(title);
    }
  });

  it("puts a lamp out when its fact says something else, or left", () => {
    const changed = records((r) => {
      check(r, fact, "two AIs");
      for (const s of r.signals) if (s.id === fact) s.title = "Something else";
    });
    expect(seen(changed)).toMatchObject({ light: "waits", reread: [fact] });
    expect(lensWarnings(real, changed).join("\n")).toContain(fact);
    const gone = records((r) => {
      for (const p of r.predictions)
        p.signals = p.signals.filter((x) => x !== fact);
      r.signals = r.signals.filter((x) => x.id !== fact);
    });
    expect(seen(gone)).toMatchObject({ light: "dark", waiting: 0 });
    expect(lensProblems(real, gone).join("\n")).not.toContain("light");
  });

  it("never lights a lamp for a quote", () => {
    const quote = structuredClone(out.quotes[0]);
    if (!quote) throw new Error("no quote");
    const w = structuredClone(real);
    for (const r of newest(w).roads)
      for (const s of r.signs)
        if (s.id === sign.id)
          s.facts = [{ signal: quote.id, read_as: quote.title }];
    const r = records((x) => {
      const [q] = x.quotes;
      if (!q) return;
      q.checked = "two AIs";
      q.predictions = [
        { id: road.prediction, effect: "expects" },
      ] as typeof q.predictions;
    });
    expect(seen(r, w).light).toBe("dark");
  });

  it("leaves a sign that is a prediction dark, and shows its level of today", () => {
    const own = first.roads.flatMap((r) =>
      r.signs.filter((s) => s.prediction).map((s) => ({ r, s })),
    );
    expect(own.length).toBeGreaterThan(0);
    for (const { r, s } of own) {
      const raised = records((x) => {
        for (const p of x.predictions)
          if (p.id === s.prediction) p.level = "plausible";
      });
      const drawn = draw(raised)
        .roads.find((x) => x.id === r.id)
        ?.signs.find((x) => x.id === s.id);
      expect(drawn?.light).toBe("dark");
      expect(drawn?.prediction?.level).toBe("plausible");
      expect(drawn?.says).toEqual(
        out.predictions.find((p) => p.id === s.prediction)?.statement,
      );
    }
  });

  it("shows the level of today, and asks somebody to read the road again", () => {
    const r = records((x) => {
      for (const p of x.predictions)
        if (p.id === road.prediction) p.level = "plausible";
    });
    expect(draw(r).roads.find((x) => x.id === road.id)?.prediction?.level).toBe(
      "plausible",
    );
    expect(lensWarnings(real, r).join("\n")).toContain(road.prediction);
  });

  it("goes on without a prediction that was withdrawn", () => {
    for (const id of backcasting.used(first)) {
      const r = records((x) => {
        for (const p of x.predictions) if (p.id === id) p.status = "withdrawn";
      });
      const d = draw(r);
      expect(lensProblems(real, r)).toEqual([]);
      expect(JSON.stringify(d.roads)).not.toContain(`"id":"${id}"`);
      expect(d.roads.length).toBeGreaterThan(0);
      expect(lensPages([real], r).size).toBe(1);
    }
    const none = records((x) => {
      for (const p of x.predictions) p.status = "withdrawn";
    });
    expect(draw(none).roads).toEqual([]);
    expect(lensWarnings(real, none).join("\n")).toContain("0 roads");
  });

  it("has a Portuguese title for every fact that could light a lamp", () => {
    for (const r of first.roads)
      for (const s of [...r.signs, r.against])
        for (const f of s.facts ?? [])
          expect(first.titles[f.signal]).toBeTruthy();
  });
});
