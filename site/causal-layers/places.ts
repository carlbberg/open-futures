import surface from "./place/places.json";
import dives from "./place/dives.json";
import type { Three } from "./sea";

export interface Light {
  url: string;
  /** What the brightest value of the picture stands for. */
  white: number;
}
export interface Place {
  lights: Light[];
  /** How near everything is, and how clear the water in front of it is. */
  far: string;
  clear: string;
  /** The same distance with more steps, where a net of light lies on the ground. */
  exact: string | null;
  aspect: number;
  haze: number;
  /** How far away the closest thing is, in metres. */
  first: number;
  /** The camera that took the pictures, in metres. The surface is at a height of 0 in the first place. */
  eye: {
    at: Three;
    right: Three;
    up: Three;
    ahead: Three;
    lens: [number, number];
  };
  /** The way that the light of the sun goes. */
  ray: Three;
  /** The middle of the view, for a page of another shape than the pictures. */
  at: [number, number];
  /** Where the beams come from, on the page. */
  beam: [number, number];
  /** How fine the net of light on the ground is. */
  net: number;
  /** True where nothing stands on anything, so everything drifts a little. */
  open: boolean;
  /** How many fish, with the old story and with the other one. */
  fish: [number, number];
  /** The middle of the school on the page, where it starts, and how large a fish is. */
  school: [number, number, number, number];
  /** Fish swim behind everything that is clearer than this. */
  before: number;
  /** Where the names of up to three things stand: x, y in the pictures, and how near. */
  tags: [number, number, number][];
}

const urls = import.meta.glob<string>("./place/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const url = (name: string): string => {
  const u = urls[`./place/${name}.webp`];
  if (!u) throw new Error(`no picture ${name}`);
  return u;
};

const minus = (a: Three, b: Three): Three => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Three): Three => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

interface Made {
  white: Record<string, number>;
  haze: number;
  near: number;
  size: number[];
  at: Three;
  look: Three;
  lens: number;
  ray: Three;
  tags?: [number, number, number][];
}
type Own = Pick<Place, "at" | "beam" | "net" | "fish" | "school" | "before">;
const MADE = { ...surface, ...dives } as unknown as Record<
  string,
  Made | undefined
>;

function place(name: string, own: Own): Place {
  const m = MADE[name];
  if (!m) throw new Error(`no place ${name}`);
  const ahead = unit(minus(m.look, m.at));
  const right = unit(cross(ahead, [0, 0, 1]));
  const [w = 1, h = 1] = m.size;
  const wide = 36 / m.lens / Math.max(w, h);
  return {
    ...own,
    // At the surface, two more pictures come along: what the water mirrors, and how much of it there is.
    lights: [
      ...Object.entries(m.white),
      ...("mirror" in m.white ? [["mirrored", 1] as const] : []),
    ].map(([k, white]) => ({ url: url(`${name}-${k}`), white })),
    open: /-(systems|ways)/.test(name),
    far: url(`${name}-depth`),
    clear: url(`${name}-clear`),
    exact: urls[`./place/${name}-exact.webp`] ?? null,
    aspect: w / h,
    haze: m.haze,
    first: m.near,
    eye: {
      at: m.at,
      right,
      up: cross(right, ahead),
      ahead,
      lens: [w * wide, h * wide],
    },
    ray: m.ray,
    tags: m.tags ?? [],
  };
}

const AT: [number, number] = [0.5, 0.5];
/** How each scene of a dive lies in the water, on a wide page and on a phone. */
const SCENES: [scene: string, wide: Own, tall: Own][] = [
  [
    "systems",
    {
      at: AT,
      beam: [0.68, -0.4],
      net: 1,
      fish: [10, 40],
      school: [0.7, 0.3, 0.3, 0.009],
      before: 0.72,
    },
    {
      at: AT,
      beam: [0.6, -0.25],
      net: 1,
      fish: [8, 30],
      school: [0.55, 0.24, 0.5, 0.009],
      before: 0.72,
    },
  ],
  [
    "ways",
    {
      at: AT,
      beam: [0.6, -0.4],
      net: 1,
      fish: [14, 50],
      school: [0.66, 0.4, 1.2, 0.008],
      before: 0.72,
    },
    {
      at: AT,
      beam: [0.5, -0.25],
      net: 1,
      fish: [10, 36],
      school: [0.5, 0.25, 1.2, 0.007],
      before: 0.72,
    },
  ],
  [
    "story",
    {
      at: AT,
      beam: [0.66, -0.4],
      net: 1.15,
      fish: [12, 40],
      school: [0.68, 0.2, 0.4, 0.008],
      before: 0.55,
    },
    {
      at: AT,
      beam: [0.55, -0.25],
      net: 1.15,
      fish: [9, 30],
      school: [0.5, 0.11, 0.4, 0.008],
      before: 0.55,
    },
  ],
  [
    "other",
    {
      at: AT,
      beam: [0.66, -0.4],
      net: 1.15,
      fish: [20, 60],
      school: [0.68, 0.2, 0.4, 0.008],
      before: 0.55,
    },
    {
      at: AT,
      beam: [0.55, -0.25],
      net: 1.15,
      fish: [14, 46],
      school: [0.5, 0.11, 0.4, 0.008],
      before: 0.55,
    },
  ],
];
/** Every dive begins at the same surface. Its own scenes lie below it, and only the bottom has a floor. */
export function placesFor(tall: boolean, dive: string | null): Place[] {
  const top = tall
    ? place("1t", {
        at: AT,
        beam: [0.6, -0.25],
        net: 1.6,
        fish: [0, 40],
        school: [0.5, 0.42, 0.2, 0.011],
        before: 0.25,
      })
    : place("1", {
        at: AT,
        beam: [0.7, -0.35],
        net: 1.6,
        fish: [0, 46],
        school: [0.62, 0.7, 0.2, 0.012],
        before: 0.25,
      });
  if (dive === null || !(`${dive}-systems` in MADE)) return [top];
  return [
    top,
    ...SCENES.map(([scene, wide, high]) =>
      place(`${dive}-${scene}${tall ? "-t" : ""}`, tall ? high : wide),
    ),
  ];
}
