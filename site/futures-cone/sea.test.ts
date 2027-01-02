import { describe, expect, it } from "vitest";
import { SAYS } from "../shared/evidence";
import { cone, type Future, type Zone } from "./data";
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
const make = (zone: Zone, things: string[]): Future[] =>
  things.map((thing) => ({
    id: thing,
    zone,
    thing,
    short: words,
    says: words,
    because: words,
    prediction: null,
  }));
const far = (at: number[]): number => aimAt(s, at)[1];

describe("the sea", () => {
  it("has a thing for every future, and no thing carries two", () => {
    const got = put(cone.futures, s);
    expect(got.map((p) => p.future.id)).toEqual(cone.futures.map((f) => f.id));
    expect(new Set(got.map((p) => p.slot.x)).size).toBe(got.length);
  });

  it("was painted with whatever has a signal nearer to the lamp", () => {
    const at = (z: Record<string, { at: number[] }>): number[] =>
      Object.values(z).map((t) => far(t.at));
    expect(Math.max(...at(s.light))).toBeLessThan(Math.min(...at(s.edge)));
  });

  it("keeps the thing of a future whose level has changed since", () => {
    const [name = ""] = Object.keys(s.edge);
    const [got] = put(make("light", [name]), s);
    expect(got?.slot.x).toBe(s.edge[name]?.x);
    expect(got && strength(aimAt(s, got.slot.at), s, [got])).toBe(1);
  });

  it("leaves out what isn't painted", () => {
    const got = put(make("dark", ["moon", "duck"]), s);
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
      const lit = slots.filter((o) => reach(beam, aimAt(s, o.at)) > 0.3);
      expect(lit.length).toBeLessThanOrEqual(3);
    }
  });

  it("is weaker on a future without a fact than on one with a fact", () => {
    const all = put(
      [
        ...make("light", Object.keys(s.light)),
        ...make("edge", Object.keys(s.edge)),
      ],
      s,
    );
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
