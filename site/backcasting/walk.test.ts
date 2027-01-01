import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { data } from "./data";
import notes from "./place/road.json";
import {
  flame,
  inside,
  LAMPS,
  look,
  seen,
  shotOf,
  stopsOf,
  STILL,
} from "./walk";
import { WORDS } from "./words";

const way = data.roads[0];
if (!way) throw new Error("no road to test with");
const stops = stopsOf(way);

describe("the walk", () => {
  it("starts in the future and ends today, with one lamp for each sign", () => {
    expect(stops[0]).toEqual({ at: "end" });
    expect(stops.slice(-2).map((s) => s.at)).toEqual(["against", "today"]);
    const lamps = stops.flatMap((s) => (s.at === "sign" ? [s.lamp] : []));
    expect(lamps).toEqual(way.signs.map((_, i) => way.signs.length - i));
  });

  it("leaves the farthest lamp without a name when a sign is gone", () => {
    const short = stopsOf({ ...way, signs: way.signs.slice(0, LAMPS - 1) });
    const lamps = short.flatMap((s) => (s.at === "sign" ? [s.lamp] : []));
    expect(lamps[0]).toBe(LAMPS - 1);
    expect(lamps.at(-1)).toBe(1);
  });

  it("never shows a hole between two pictures, and never jumps", () => {
    let before = look(stops, 0);
    for (let s = 0; s <= stops.length - 1; s += 0.01) {
      const now = look(stops, s);
      expect(now[0]?.opacity).toBe(1);
      for (const l of now) {
        expect(l.zoom).toBeGreaterThanOrEqual(1);
        const old = before.find((x) => x.station === l.station);
        // A picture that comes in is still clear when it starts.
        if (old) expect(Math.abs(old.zoom - l.zoom)).toBeLessThan(0.03);
        else
          expect(
            Math.min(l.opacity, 1 - (before[1]?.opacity ?? 1)),
          ).toBeLessThan(0.05);
      }
      before = now;
    }
  });

  it("knows where everything stands that it looks at", () => {
    const places = notes as unknown as Record<
      string,
      { lights: string[]; spots: Record<string, number[]> }
    >;
    for (const s of stops) {
      const shot = shotOf(s);
      for (const kind of [shot.station, `tall-${shot.station.toLowerCase()}`]) {
        const place = places[kind];
        expect(place, kind).toBeDefined();
        if (shot.aim !== "all")
          expect(place?.spots[shot.aim], `${kind} ${shot.aim}`).toBeDefined();
        for (const l of [...(place?.lights ?? []), "depth"])
          expect(
            existsSync(new URL(`./place/${kind}-${l}.webp`, import.meta.url)),
          ).toBe(true);
      }
    }
  });

  it("shows a part of the picture that is never larger than the picture", () => {
    for (const page of [0.4, 0.8, 1.6, 2.4])
      for (const n of seen(page, 1.78, 1)) {
        expect(n).toBeGreaterThan(0);
        expect(n).toBeLessThanOrEqual(1);
      }
  });

  it("never looks past the edge of the picture", () => {
    for (const size of [1, 0.96, 0.6, 0.3])
      for (const to of [-0.4, 0, 0.2, 0.5, 0.97, 1.3]) {
        const m = inside(to, size);
        expect(m - size / 2).toBeGreaterThanOrEqual(0);
        expect(m + size / 2).toBeLessThanOrEqual(1);
      }
  });

  it("never lets a lamp that waits look like one that burns", () => {
    for (let t = 0; t < 60; t += 0.05) {
      expect(flame("burns", t, 1)).toBeGreaterThan(0.9);
      expect(flame("waits", t, 1)).toBeLessThan(0.4);
      expect(flame("waits", t, 1)).toBeGreaterThan(0);
      expect(flame("dark", t, 1)).toBe(0);
    }
    expect(STILL.waits).toBeLessThan(STILL.burns / 3);
    expect(STILL.dark).toBe(0);
  });
});

describe("the words", () => {
  it("say the same things in both languages, in sentences of at most 18 words", () => {
    const texts = (x: unknown): string[] =>
      typeof x === "string"
        ? [x]
        : typeof x === "function"
          ? [String((x as (...a: number[]) => string)(2, 6))]
          : x && typeof x === "object"
            ? Object.values(x).flatMap(texts)
            : [];
    expect(Object.keys(WORDS["pt-BR"])).toEqual(Object.keys(WORDS.en));
    for (const w of Object.values(WORDS))
      for (const s of texts(w).flatMap((x) => x.split(/(?<=[.?!:])\s+/))) {
        expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(18);
        expect(s).not.toContain("—");
      }
  });
});
