import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { data } from "./data";
import notes from "./place/road.json";
import {
  flame,
  LAMPS,
  look,
  onPage,
  pace,
  poseFrom,
  poseOf,
  seconds,
  seen,
  shotOf,
  STATIONS,
  STILL,
  stopsOf,
  stroll,
  type Layer,
  type Pose,
  type Stop,
  type World,
} from "./walk";
import { WORDS } from "./words";

const way = data.roads[0];
if (!way) throw new Error("no road to test with");
const stops = stopsOf(way);

const all = notes as unknown as Record<string, World["places"]["A"]>;
const places = (name: (s: string) => string): World["places"] =>
  Object.fromEntries(
    STATIONS.map((s) => [s, all[name(s)]]),
  ) as unknown as World["places"];
/** A laptop, a phone on its side, and a phone that stands. */
const worlds: World[] = [
  { places: places((s) => s), page: 1.6, goal: [0.67, 0.42], room: 0.028 },
  { places: places((s) => s), page: 2.16, goal: [0.67, 0.42], room: 0.028 },
  {
    places: places((s) => `tall-${s.toLowerCase()}`),
    page: 0.5,
    goal: [0.5, 0.25],
    room: 0,
  },
];
/** Two pictures of the walk that follow each other look the same. */
function same(a: Layer[], b: Layer[], by: number): void {
  expect(b[0]?.opacity).toBe(1);
  for (const l of b) {
    expect(l.zoom).toBeGreaterThanOrEqual(1);
    const old = a.find((x) => x.station === l.station);
    if (!old) {
      // A picture that comes in is still clear, or it lies behind one that still covers it.
      const over = b[b.indexOf(l) + 1]?.opacity ?? 0;
      expect(Math.min(l.opacity, 1 - over)).toBeLessThan(by);
      continue;
    }
    expect(Math.abs(Math.log(old.zoom / l.zoom))).toBeLessThan(by);
    expect(Math.hypot(old.at[0] - l.at[0], old.at[1] - l.at[1])).toBeLessThan(
      by,
    );
  }
}
/** While two pictures show at once, both have the house in the same place and of the same size. */
function meet(w: World, layers: Layer[]): void {
  const [far, near] = layers;
  if (!far || !near || near.opacity > 0.99) return;
  const [a, b] = [onPage(w, far, "home"), onPage(w, near, "home")];
  expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.006);
  expect(Math.abs(size(w, [far]) - size(w, [near]))).toBeLessThan(0.006);
}
/** How large the house is on the page, as a logarithm. */
const size = (w: World, [l]: Layer[]): number =>
  l ? Math.log(w.places[l.station].metre * l.zoom) : 0;
function ends(a: Layer[], b: Layer[]): void {
  expect(a).toHaveLength(1);
  expect(a[0]?.station).toBe(b[0]?.station);
  expect(a[0]?.zoom).toBeCloseTo(b[0]?.zoom ?? 0, 4);
  expect(a[0]?.at[0]).toBeCloseTo(b[0]?.at[0] ?? 0, 3);
  expect(a[0]?.at[1]).toBeCloseTo(b[0]?.at[1] ?? 0, 3);
}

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
    for (const w of worlds) {
      let before = look(w, stops, 0);
      for (let s = 0; s <= stops.length - 1; s += 0.005) {
        const now = look(w, stops, s);
        same(before, now, 0.06);
        before = now;
      }
    }
  });

  it("lays the house of the next picture on the house of the last one", () => {
    for (const w of worlds)
      for (let s = 0; s <= stops.length - 1; s += 0.01)
        meet(w, look(w, stops, s));
  });

  it("walks a long way past the lamps, and only ever gets nearer", () => {
    const last = stops.length - 1;
    for (const w of worlds)
      for (const [from, to] of [
        [last, 0],
        [0, last],
        [1, 6],
        [6, 2],
      ] as const) {
        const [a, b] = [from, to].map((i) => poseOf(w, stops[i] as Stop)) as [
          Pose,
          Pose,
        ];
        let before = stroll(w, a, b, 0);
        ends(before, look(w, stops, from));
        for (let p = 0; p <= 1.0001; p += 0.0025) {
          const now = stroll(w, a, b, Math.min(1, p));
          same(before, now, 0.06);
          if (p > 0.3 && p < 0.7) meet(w, now);
          const grows = size(w, now) - size(w, before);
          expect(grows * Math.sign(b.size - a.size)).toBeGreaterThanOrEqual(
            -1e-9,
          );
          before = now;
        }
        ends(before, look(w, stops, to));
      }
  });

  it("can turn around in the middle of a walk", () => {
    for (const w of worlds) {
      const [a, b, c] = [8, 0, 5].map((i) => poseOf(w, stops[i] as Stop)) as [
        Pose,
        Pose,
        Pose,
      ];
      for (let p = 0.05; p < 1; p += 0.05) {
        const mid = stroll(w, a, b, p);
        same(mid, stroll(w, poseFrom(w, mid), c, 0), 0.02);
      }
    }
  });

  it("takes five to six seconds from today to the far end, at a steady pace", () => {
    expect(seconds(8)).toBeGreaterThanOrEqual(5);
    expect(seconds(8)).toBeLessThanOrEqual(6);
    expect([pace(0), pace(0.5), pace(1)]).toEqual([0, 0.5, 1]);
    for (let p = 0.01; p <= 1; p += 0.01) {
      expect(pace(p)).toBeGreaterThan(pace(p - 0.01));
      expect(pace(p) - pace(p - 0.01)).toBeLessThan(0.014);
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
        for (const l of [
          ...(place?.lights ?? []),
          ...(kind.startsWith("tall") ? [] : ["depth"]),
        ])
          expect(
            existsSync(new URL(`./place/${kind}-${l}.webp`, import.meta.url)),
          ).toBe(true);
      }
    }
  });

  it("never shows more than the picture, and never looks past its edge", () => {
    for (const page of [0.4, 0.8, 1.6, 2.4])
      for (const w of worlds.map((x) => ({ ...x, page })))
        for (let s = 0; s <= stops.length - 1; s += 0.05)
          for (const l of look(w, stops, s)) {
            const part = seen(w, l.station, l.zoom);
            for (const i of [0, 1] as const) {
              expect(part[i]).toBeGreaterThan(0);
              expect(l.at[i] - part[i] / 2).toBeGreaterThanOrEqual(-1e-9);
              expect(l.at[i] + part[i] / 2).toBeLessThanOrEqual(1 + 1e-9);
            }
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
