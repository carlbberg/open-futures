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
  causalLayers,
  type Dive,
  type Layers,
  type LayersEdition,
} from "./causal-layers.js";
import { LANGS } from "./kit.js";

const now = release(load("."));
/** Every prediction is there and every record is checked, so the weekly loop can't break these tests. */
const out = structuredClone(now);
for (const p of out.predictions) p.status = "draft";
for (const s of out.signals) s.checked = "two AIs";
const all = loadLenses(".", now).find((w) => w.lens.id === "causal-layers") as
  Layers | undefined;
const first = all?.editions[0];
if (!all || !first) throw new Error("no lens to test with");
const real: Layers = { lens: all.lens, editions: [first] };
const copy = (): Layers => structuredClone(real);
const newest = (w: Layers): LayersEdition => {
  const e = w.editions.at(-1);
  if (!e) throw new Error("no edition");
  return e;
};
const dive = (w: Layers, id = "doctor"): Dive => {
  const d = newest(w).dives.find((x) => x.id === id);
  if (!d) throw new Error(`no dive ${id}`);
  return d;
};
const drawn = (r = out, id = "doctor") =>
  lensRelease(real, r, causalLayers).dives.find((d) => d.id === id);
const without = (id: string) => {
  const r = structuredClone(out);
  for (const p of r.predictions) if (p.id === id) p.status = "withdrawn";
  return r;
};

describe("the dive", () => {
  it("has no problems", () => {
    expect(lensProblems(all, now)).toEqual([]);
  });

  it("refuses what the drawing, the method or the records can't hold", () => {
    const cases: [string, (d: Dive, e: LayersEdition) => void][] = [
      ["the drawing takes 4 to 5 dives", (_, e) => e.dives.splice(3)],
      ["the drawing takes 2 ways of seeing", (d) => d.ways.pop()],
      ["the drawing takes 2 to 3 systems", (d) => d.systems.splice(1)],
      [
        "systems need something that isn't a prediction",
        (d) => (d.systems = d.systems.filter((t) => t.prediction)),
      ],
      [
        "doesn't say why",
        (d) => {
          delete d.ways[0]?.because;
        },
      ],
      [
        "has a number, and no source said it",
        (d) => {
          d.other.surface.headline.en = "9 in 10 clinics give out seeds";
        },
      ],
      [
        "won't fit",
        (d) => {
          d.story.image.en = "x".repeat(60);
        },
      ],
      ["is no signal", (d) => (d.surface.fact = "sig-nobody")],
      [
        "belongs to no prediction in this dive",
        (d) => (d.surface.fact = "sig-20251203-5u6x"),
      ],
      [
        "unknown prediction nobody-said-this",
        (d) => (d.surface.prediction = "nobody-said-this"),
      ],
    ];
    for (const [says, spoil] of cases) {
      const w = copy();
      spoil(dive(w), newest(w));
      expect(lensProblems(w, out).join("\n")).toContain(says);
    }
  });

  it("takes the words and the level of a prediction from the records", () => {
    const r = structuredClone(out);
    const p = r.predictions.find((x) => x.id === "visits-without-doctor");
    if (!p) throw new Error("no prediction");
    p.level = "plausible";
    p.contested = true;
    p.statement.en = "New words.";
    const d = drawn(r);
    expect(d?.surface.prediction.level).toBe("plausible");
    expect(d?.surface.prediction.contested).toBe(true);
    expect(d?.surface.says.en).toBe("New words.");
    expect(lensWarnings(real, r).join()).toContain(`read again, ${p.id}`);
  });

  it("lets a withdrawn prediction leave its layer, and keeps the rest", () => {
    const r = without("many-more-older-people");
    expect(lensProblems(real, r)).toEqual([]);
    const d = drawn(r);
    expect(d?.systems.map((t) => t.id)).not.toContain("more-to-care-for");
    expect(d?.systems.map((t) => t.id)).toContain("short-visits");
    const other = drawn(without("doctors-prescribe-company"));
    expect(other?.other.systems.map((t) => t.id)).toEqual(["ai-pulls-weeds"]);
  });

  it("never has an empty layer, even if every prediction below the surface is withdrawn", () => {
    const r = structuredClone(out);
    const top = new Set(newest(real).dives.map((d) => d.surface.prediction));
    for (const p of r.predictions) if (!top.has(p.id)) p.status = "withdrawn";
    const { dives } = lensRelease(real, r, causalLayers);
    expect(dives).toHaveLength(newest(real).dives.length);
    for (const d of dives)
      for (const layer of [d.systems, d.ways, d.other.systems, d.other.ways])
        expect(layer.length).toBeGreaterThan(0);
    expect(lensWarnings(real, r).join("\n")).toContain(
      "only 1 of its systems is left",
    );
  });

  it("drops the whole dive when its headline is withdrawn", () => {
    expect(drawn(without("visits-without-doctor"))).toBeUndefined();
  });

  it("shows the fact at the surface only while it is checked", () => {
    const id = dive(real, "phone").surface.fact;
    const phone = (r = out) => drawn(r, "phone")?.surface;
    expect(phone()?.fact?.id).toBe(id);
    for (const checked of ["nobody", "one AI"] as const) {
      const r = structuredClone(out);
      for (const s of r.signals) if (s.id === id) s.checked = checked;
      expect(phone(r)?.fact).toBeNull();
      expect(lensWarnings(real, r).join("\n")).toContain(
        "phone: no checked fact shows next to its headline",
      );
    }
    // It belongs to a prediction. Without that one, nothing says why it is here.
    expect(phone(without("school-bans-on-ai-devices"))?.fact).toBeNull();
  });

  it("says what a fact belongs to, and which predictions are ours", () => {
    expect(drawn(out, "phone")?.surface.under?.en).toBe(
      "More countries ban AI glasses at school",
    );
    expect(drawn(out, "company")?.surface.under).toBeNull();
    expect(drawn(out, "company")?.surface.ours).toBe(true);
    expect(drawn(out, "phone")?.surface.ours).toBe(false);
    // A dive that never had a fact has nothing to warn about.
    expect(drawn(out, "work")?.surface).not.toHaveProperty("fact");
    const page = lensPages([real], out).get("pages/lenses/causal-layers.md");
    expect(page).toContain(
      "A checked signal about something below, “More countries ban AI glasses at school”",
    );
    expect(page).toContain("_We predict this ourselves._");
  });

  it("marks everything else as ours, and never gives it a level", () => {
    for (const d of lensRelease(real, out, causalLayers).dives) {
      for (const t of [...d.ways, ...d.other.ways])
        expect(t.prediction).toBeNull();
      for (const t of [...d.systems, ...d.other.systems])
        if (!t.prediction) expect(t.says.en).toMatch(/\b(could|may|some)\b/i);
    }
  });

  it("copies no level, count or quote into the edition", () => {
    const { seen, titles, ...own } = newest(real);
    expect(Object.keys(seen).length).toBeGreaterThan(0);
    expect(Object.keys(titles).length).toBeGreaterThan(0);
    const words = JSON.stringify(own);
    for (const p of out.predictions)
      expect(words).not.toContain(p.statement.en);
    expect(words).not.toMatch(/speculative|early signs|plausible|"likely/);
  });

  it("is complete in both languages, and a proverb may differ", () => {
    const check = (x: unknown): void => {
      if (Array.isArray(x)) x.forEach(check);
      else if (x && typeof x === "object") {
        if ("en" in x)
          for (const l of LANGS)
            expect((x as Record<string, string>)[l]?.trim()).toBeTruthy();
        Object.values(x).forEach(check);
      }
    };
    check(newest(real).dives);
    expect(Object.keys(seenNow(newest(real), out)).sort()).toEqual(
      Object.keys(newest(real).seen).sort(),
    );
  });

  it("writes a page that keeps the imagined headline apart", () => {
    const page = lensPages([real], out).get("pages/lenses/causal-layers.md");
    expect(page).toContain("not evidence");
    for (const d of newest(real).dives)
      expect(page).toContain(
        `An imagined headline, not news: **Imagine: ${d.other.surface.headline.en}`,
      );
  });
});
