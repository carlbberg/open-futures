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

/**
 * The sea of the first story, from the surface to the bottom. It gets deeper and bluer on the way down, and it never gets
 * gloomy: on the sand, somebody can still see far.
 */
const OLD: Water[] = [
  {
    up: [0.3, 0.95, 1.0],
    mid: [0.12, 0.68, 0.78],
    low: [0.02, 0.2, 0.3],
    day: [1.3, 1.4, 1.3],
    soak: [1.5, 0.95, 0.9],
    thick: 0.9,
    sun: 1.25,
    beams: 0.35,
  },
  {
    up: [0.5, 1.45, 1.38],
    mid: [0.1, 0.66, 0.72],
    low: [0.015, 0.26, 0.34],
    day: [3.1, 3.2, 3.05],
    soak: [1.4, 0.9, 0.85],
    thick: 0.8,
    sun: 1.3,
    beams: 0.28,
  },
  {
    up: [0.2, 0.9, 1.65],
    mid: [0.035, 0.36, 0.86],
    low: [0.006, 0.1, 0.33],
    day: [2.9, 3.1, 3.2],
    soak: [1.6, 1, 0.8],
    thick: 0.8,
    sun: 1.3,
    beams: 0.26,
  },
  {
    up: [0.48, 1.4, 1.38],
    mid: [0.09, 0.53, 0.6],
    low: [0.02, 0.18, 0.23],
    day: [3.9, 3.7, 3.3],
    soak: [1.5, 0.95, 0.9],
    thick: 0.8,
    sun: 1.45,
    beams: 0.24,
  },
];
/** The same sea with another story at the bottom: warmer, clearer, and with more light. */
const NEW: Water[] = [
  {
    up: [0.55, 1.2, 1.05],
    mid: [0.22, 0.84, 0.8],
    low: [0.04, 0.24, 0.3],
    day: [1.5, 1.45, 1.25],
    soak: [1.3, 0.95, 0.95],
    thick: 0.7,
    sun: 1.4,
    beams: 0.5,
  },
  {
    up: [0.85, 1.7, 1.4],
    mid: [0.2, 0.8, 0.74],
    low: [0.03, 0.28, 0.33],
    day: [3.5, 3.3, 2.9],
    soak: [1.3, 0.9, 0.95],
    thick: 0.65,
    sun: 1.4,
    beams: 0.42,
  },
  {
    up: [0.42, 1.15, 1.55],
    mid: [0.07, 0.46, 0.87],
    low: [0.012, 0.13, 0.33],
    day: [3.3, 3.3, 3.1],
    soak: [1.5, 1, 0.85],
    thick: 0.65,
    sun: 1.4,
    beams: 0.4,
  },
  {
    up: [0.8, 1.6, 1.38],
    mid: [0.15, 0.61, 0.61],
    low: [0.03, 0.2, 0.23],
    day: [4.4, 4.0, 3.3],
    soak: [1.3, 0.95, 0.95],
    thick: 0.62,
    sun: 1.55,
    beams: 0.38,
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
