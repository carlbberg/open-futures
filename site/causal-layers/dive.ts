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

/** Where a finger that let go ends up: one layer on after a flick or a clear pull, and back where it was after less. */
export function rest(deep: number, speed: number, from: number): number {
  const pull = deep - from;
  const way = Math.abs(speed) > 0.45 ? speed : Math.abs(pull) > 0.22 ? pull : 0;
  // One movement never jumps over a layer, or somebody would miss it.
  return layerOf(from + Math.sign(way));
}

/** Turns a wheel or a trackpad into steps. One swipe is one step, however long it goes on. */
export class Steps {
  private sum = 0;
  private last = -1e9;
  private stepped = -1e9;
  /** The weakest that the last swipe has become. A new one starts clearly stronger. */
  private low = 0;
  /** Gives back 1 for down, -1 for up, and 0 for not yet. `now` is in milliseconds. */
  take(delta: number, now: number): -1 | 0 | 1 {
    const quiet = now - this.last > 160;
    const strong = Math.abs(delta);
    this.last = now;
    if (quiet) this.sum = 0;
    if (now - this.stepped < 650) {
      this.low = strong;
      return 0;
    }
    if (!quiet && this.low > 0 && strong <= this.low * 1.5 + 6) {
      this.low = Math.max(1, Math.min(this.low, strong));
      this.sum = 0;
      return 0;
    }
    this.low = 0;
    this.sum += delta;
    if (Math.abs(this.sum) < 40) return 0;
    const way = this.sum > 0 ? 1 : -1;
    this.sum = 0;
    this.stepped = now;
    this.low = Infinity;
    return way;
  }
}

/** Goes to a layer like somebody who swims: slow to start, and slow to end. */
export class Swim {
  speed = 0;
  /** Gives back where somebody is after `dt` seconds. */
  on(from: number, to: number, dt: number): number {
    const pull = 2.7;
    let at = from;
    for (let left = dt; left > 0; left -= 0.016) {
      const t = Math.min(left, 0.016);
      this.speed += (pull * pull * (to - at) - 2 * pull * this.speed) * t;
      at += this.speed * t;
    }
    if (Math.abs(to - at) > 0.0004 || Math.abs(this.speed) > 0.002) return at;
    this.speed = 0;
    return to;
  }
}

/** Draws softer pictures when a phone can't keep up, and only if that makes it faster. */
export class Pace {
  private sum = 0;
  private count = 0;
  private before = 0;
  private was = 0;
  private done = false;
  constructor(public sharp: number) {}
  /** `dt` is how long the last picture took, in seconds. */
  take(dt: number): void {
    this.sum += dt;
    if (this.done || ++this.count < 45) return;
    const mean = this.sum / this.count;
    this.sum = this.count = 0;
    if (this.was > 0 && mean > this.before * 0.92) {
      this.sharp = this.was;
      this.done = true;
      return;
    }
    this.was = 0;
    if (mean < 0.024 || this.sharp <= 0.75) return;
    this.before = mean;
    this.was = this.sharp;
    this.sharp = Math.max(0.75, this.sharp * 0.8);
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
