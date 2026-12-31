import type { Dive, Thing } from "./data";
import type { Water } from "./sea";

/** The surface, the systems, the ways of seeing, and the story. */
export const BOTTOM = 3;
export const layerOf = (deep: number): number =>
  Math.min(BOTTOM, Math.max(0, Math.round(deep)));

/** What lies in a layer, for one of the two stories. The surface and the bottom hold one thing each. */
export function thingsIn(d: Dive, layer: number, other: boolean): Thing[] {
  if (layer === 1) return other ? d.other.systems : d.systems;
  if (layer === 2) return other ? d.other.ways : d.ways;
  return [];
}

/** Where a finger that let go ends up. A quick flick goes one layer on, and a slow one goes to the closest. */
export function rest(deep: number, speed: number, from: number): number {
  const flick = Math.abs(speed) > 0.45 ? Math.sign(speed) : 0;
  const goal = flick
    ? flick > 0
      ? Math.floor(deep) + 1
      : Math.ceil(deep) - 1
    : Math.round(deep);
  // One movement never jumps over a layer, or somebody would miss it.
  return layerOf(Math.min(from + 1, Math.max(from - 1, goal)));
}

/** Turns a wheel or a trackpad into steps. One long swipe is one step, however long it goes on. */
export class Steps {
  private sum = 0;
  private last = -1e9;
  private stepped = -1e9;
  /** Gives back 1 for down, -1 for up, and 0 for not yet. `now` is in milliseconds. */
  take(delta: number, now: number): -1 | 0 | 1 {
    const quiet = now - this.last > 160;
    this.last = now;
    if (quiet) this.sum = 0;
    // What is left of the last swipe is no new one.
    if (now - this.stepped < 650 || (!quiet && now - this.stepped < 1300))
      return 0;
    this.sum += delta;
    if (Math.abs(this.sum) < 40) return 0;
    const way = this.sum > 0 ? 1 : -1;
    this.sum = 0;
    this.stepped = now;
    return way;
  }
}

/** The sea of the old story, from the surface to the bottom. */
const OLD: Water[] = [
  {
    up: [0.1, 0.44, 0.5],
    mid: [0.028, 0.2, 0.27],
    low: [0.006, 0.06, 0.11],
    day: [0.82, 1.02, 0.98],
    soak: [1.7, 0.95, 0.9],
    thick: 1,
    sun: 1,
    beams: 0.55,
  },
  {
    up: [0.085, 0.31, 0.25],
    mid: [0.036, 0.165, 0.138],
    low: [0.012, 0.06, 0.056],
    day: [0.62, 0.98, 0.78],
    soak: [1.9, 0.95, 1.15],
    thick: 1,
    sun: 1,
    beams: 0.8,
  },
  {
    up: [0.035, 0.2, 0.36],
    mid: [0.012, 0.085, 0.19],
    low: [0.004, 0.025, 0.07],
    day: [0.36, 0.74, 1.0],
    soak: [2.4, 1.15, 0.95],
    thick: 1,
    sun: 1,
    beams: 0.6,
  },
  {
    up: [0.0012, 0.004, 0.009],
    mid: [0.0018, 0.006, 0.011],
    low: [0.0008, 0.002, 0.004],
    day: [0.02, 0.05, 0.08],
    soak: [1.5, 1.05, 1.0],
    thick: 1,
    sun: 0,
    beams: 0,
  },
];
/** The same sea with another story at the bottom: warmer, clearer, and with more light. */
const NEW: Water[] = [
  {
    up: [0.36, 0.62, 0.5],
    mid: [0.09, 0.32, 0.31],
    low: [0.02, 0.11, 0.14],
    day: [1.15, 1.08, 0.88],
    soak: [1.35, 0.95, 1.0],
    thick: 0.7,
    sun: 1.25,
    beams: 1,
  },
  {
    up: [0.31, 0.44, 0.24],
    mid: [0.1, 0.25, 0.17],
    low: [0.035, 0.09, 0.07],
    day: [1.1, 1.08, 0.78],
    soak: [1.35, 0.95, 1.15],
    thick: 0.62,
    sun: 1.35,
    beams: 1.25,
  },
  {
    up: [0.16, 0.36, 0.4],
    mid: [0.035, 0.15, 0.23],
    low: [0.012, 0.045, 0.09],
    day: [0.78, 0.95, 0.95],
    soak: [1.7, 1.1, 1.0],
    thick: 0.66,
    sun: 1.3,
    beams: 1,
  },
  {
    up: [0.006, 0.006, 0.008],
    mid: [0.012, 0.009, 0.008],
    low: [0.004, 0.003, 0.002],
    day: [0.06, 0.06, 0.06],
    soak: [1.1, 1.05, 1.1],
    thick: 0.8,
    sun: 0,
    beams: 0,
  },
];
const blend = <T>(a: T, b: T, k: number): T =>
  (typeof a === "number"
    ? a + ((b as number) - a) * k
    : Array.isArray(a)
      ? a.map((x: number, i) => blend(x, (b as number[])[i] ?? 0, k))
      : Object.fromEntries(
          Object.entries(a as object).map(([key, v]) => [
            key,
            blend(v, (b as Record<string, unknown>)[key], k),
          ]),
        )) as T;
/** The water at any depth, somewhere between the two stories. */
export function waterAt(deep: number, other: number): Water {
  const at = Math.min(BOTTOM, Math.max(0, deep));
  const i = Math.min(BOTTOM - 1, Math.floor(at));
  const pick = (all: Water[]): Water =>
    blend(all[i] as Water, all[i + 1] as Water, at - i);
  return blend(pick(OLD), pick(NEW), other);
}
