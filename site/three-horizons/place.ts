import light from "./place/light.json";
import { between, MOMENTS, PICTURES, type Horizon } from "./time";

/** One value for each moment. */
type Track = readonly number[];
type Spot = readonly [x: Track, y: Track];
export interface Pictures {
  name: "wide" | "tall";
  /** Width by height. */
  aspect: number;
  /** What the brightest value of each picture stands for, from the first to the last of PICTURES. site/art/three-horizons.py measures it. */
  white: readonly number[];
  /** The colour of the air in each picture, in the same light. */
  air: readonly (readonly number[])[];
  /** How far down the valley lies, from 0 to 1. The mist goes there. */
  valley: number;
  /** Where the lights hang, from 0 to 1 in the picture, for the first, the second and the third of them. */
  spots: Record<Horizon, readonly Spot[]>;
}

const all = (x: number): Track => Array.from({ length: MOMENTS }, () => x);
/** For the old tree: until the night it stands, and then it lies. */
const falls = (stands: number, lies: number): Track =>
  Array.from({ length: MOMENTS }, (_, i) => (i < 4 ? stands : lies));
/** For the new one: from the grass up into the crown. */
const grows = (from: number, to: number): Track =>
  [0, 0.02, 0.05, 0.1, 0.2, 0.35, 0.6, 1].map((k) => from + (to - from) * k);

export const PLACES: Record<Pictures["name"], Pictures> = {
  wide: {
    name: "wide",
    aspect: 16 / 9,
    white: light.wide.white,
    air: light.wide.air,
    valley: 0.65,
    spots: {
      first: [
        [falls(0.14, 0.2), falls(0.2, 0.61)],
        [falls(0.33, 0.42), falls(0.3, 0.54)],
        [falls(0.21, 0.54), falls(0.4, 0.46)],
      ],
      second: [
        [all(0.405), all(0.6)],
        [all(0.575), all(0.665)],
        [all(0.3), all(0.735)],
      ],
      third: [
        [grows(0.845, 0.82), grows(0.69, 0.2)],
        [grows(0.6, 0.61), grows(0.665, 0.54)],
        [grows(0.92, 0.91), grows(0.675, 0.42)],
      ],
    },
  },
  tall: {
    name: "tall",
    aspect: 0.42,
    white: light.tall.white,
    air: light.tall.air,
    valley: 0.48,
    spots: {
      first: [
        [falls(0.3, 0.25), falls(0.325, 0.485)],
        [falls(0.18, 0.45), falls(0.38, 0.46)],
        [falls(0.28, 0.62), falls(0.435, 0.43)],
      ],
      second: [
        [all(0.3), all(0.4)],
        [all(0.62), all(0.435)],
        [all(0.3), all(0.505)],
      ],
      third: [
        [grows(0.813, 0.8), grows(0.497, 0.365)],
        [grows(0.66, 0.68), grows(0.495, 0.42)],
        [grows(0.74, 0.84), grows(0.51, 0.475)],
      ],
    },
  },
};

const pictures = import.meta.glob<string>("./place/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
/** The files of one view, from the first moment to the last: small ones for a quick start, or the real ones. */
export const files = (name: Pictures["name"], small: boolean): string[] =>
  PICTURES.map((at) => {
    const url = pictures[`./place/${name}${small ? "-small" : ""}-${at}.webp`];
    if (!url) throw new Error(`no picture ${name} ${at}`);
    return url;
  });

/** How far the eye opens for each picture. */
export const GAIN: Track = [1.05, 1, 1, 1.15, 1, 1.05, 1.07, 1.1, 1.4, 1.55];

/** Where a light hangs. */
export function spots(
  p: Pictures,
  h: Horizon,
  i: number,
  t: number,
): [number, number] {
  const s = p.spots[h][i];
  if (!s) throw new Error(`no place for light ${i + 1} in ${h}`);
  return [between(s[0], t), between(s[1], t)];
}
