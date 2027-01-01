import { describe, expect, it } from "vitest";
import { SAYS } from "../shared/evidence";
import type { Future, Zone } from "./data";
import scene from "./place/place.json";
import {
  aim,
  aimAt,
  DIM,
  LIMIT,
  put,
  reach,
  strength,
  water,
  type Scene,
} from "./sea";
import { WORDS } from "./words";

const s: Scene = scene;
const words = { en: "x", "pt-BR": "x" };
const make = (zone: Zone, n: number, thing: string | null = null): Future[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${zone}-${String(i)}`,
    zone,
    thing,
    short: words,
    says: words,
    because: words,
    prediction: null,
  }));
const far = (at: number[]): number => aimAt(s, at)[1];

describe("the sea", () => {
  it("has room for every part that the data can ask for", () => {
    for (let light = 0; light <= 9; light++) {
      const all = [...make("light", light), ...make("edge", 9 - light)];
      const got = put(all, s);
      expect(got).toHaveLength(9);
      const [near, edge] = (["light", "edge"] as const).map((z) =>
        got.filter((p) => p.future.zone === z).map((p) => far(p.slot.at)),
      ) as [number[], number[]];
      // Whatever has a fact for it stands nearer to the lamp than whatever hasn't.
      if (near.length && edge.length)
        expect(Math.max(...near)).toBeLessThan(Math.min(...edge));
      if (light <= 6) expect(new Set(near).size).toBe(light);
    }
  });

  it("puts the highest level nearest to the lamp", () => {
    const at = put(make("light", 5), s).map((p) => far(p.slot.at));
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("carries what we imagined on its own thing, and leaves out what isn't painted", () => {
    const got = put(
      [...make("dark", 1, "moon"), ...make("dark", 1, "duck")],
      s,
    );
    expect(got).toHaveLength(1);
    expect(got[0]?.slot).toMatchObject(s.dark.moon ?? {});
  });

  it("lights every thing in reach when somebody points at it, and few others", () => {
    const slots = [...Object.values(s.light), ...Object.values(s.edge)];
    for (const slot of slots) {
      const beam = aim(s, slot.x, (slot.top + slot.foot) / 2, slots);
      expect(reach(beam, aimAt(s, slot.at)), String(slot.x)).toBeGreaterThan(
        0.8,
      );
      const lit = slots.filter((o) => reach(beam, aimAt(s, o.at)) > 0.42);
      expect(lit.length).toBeLessThanOrEqual(3);
    }
  });

  it("is weaker on a future without a fact than on one with a fact", () => {
    const all = put([...make("light", 4), ...make("edge", 4)], s);
    for (const p of all) {
      const much = strength(aimAt(s, p.slot.at), s, all);
      if (p.future.zone === "light") expect(much).toBe(1);
      else expect(much).toBeCloseTo(DIM, 5);
    }
  });

  it("never lets the light out into the dark", () => {
    const edge = (LIMIT - 0.5) * 2 * s.half;
    for (const x of [0.7, 0.9, 1.4])
      for (const y of [0, 0.62, 0.99]) {
        const [wx, wd] = water(s, x, y);
        expect(wx / wd).toBeLessThanOrEqual(edge + 1e-9);
      }
    for (const d of Object.values(s.dark))
      expect(d.x).toBeGreaterThan(LIMIT + 0.03);
  });
});

describe("its words", () => {
  const all = (x: object): string[] =>
    Object.values(x).flatMap((v) =>
      typeof v === "string"
        ? [v]
        : v && typeof v === "object"
          ? all(v as object)
          : [],
    );
  it("are short sentences, in both languages", () => {
    expect(Object.keys(WORDS.en)).toEqual(Object.keys(WORDS["pt-BR"]));
    for (const lang of ["en", "pt-BR"] as const) {
      const w = WORDS[lang];
      for (const t of [...all(w), w.found(3, 8), w.method("Ana", 1994)])
        for (const x of t.split(/(?<=[.?!])\s+/)) {
          expect(x.split(/\s+/).length, x).toBeLessThanOrEqual(18);
          expect(x).not.toMatch(/—|%/);
        }
    }
  });
  it("say who imagined it with the words of every lens", () => {
    expect(WORDS.en.ours).toBe(SAYS.en.ours);
    expect(WORDS["pt-BR"].ours).toBe(SAYS["pt-BR"].ours);
  });
  it("never call the light likely, and say that they don't", () => {
    for (const z of ["light", "edge", "dark"] as const) {
      const [en, pt] = [WORDS.en.stands[z], WORDS["pt-BR"].stands[z]];
      expect(en.replace(/doesn't make it (un)?likely/, "")).not.toMatch(
        /likely|probab/i,
      );
      expect(
        pt.replace(/não quer dizer que seja (im)?provável/, ""),
      ).not.toMatch(/prov[áa]ve/i);
    }
    expect(WORDS.en.chance).toMatch(/doesn't mean likely/);
  });
});
