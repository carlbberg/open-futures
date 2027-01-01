/**
 * The walk, without any drawing: where somebody stands, what they look at, and how bright each lamp is. `s` is the
 * place on the way. 0 is the far end, in the future. Then comes one stop for each sign, one for the sign that would say
 * no, and the last one is today. The camera always looks ahead, so the walk goes backwards.
 */
import type { Light, Way } from "./data";

export type Station = "A" | "B" | "C";
export const STATIONS: Station[] = ["A", "B", "C"];
/** The road was built with this many lamps. Lamp 1 is the last one before today. */
export const LAMPS = 6;

export type Stop =
  | { at: "end" }
  | { at: "sign"; i: number; lamp: number }
  | { at: "against" }
  | { at: "today" };

/** With fewer signs than lamps, the farthest lamps stay dark and have no name. */
export function stopsOf(way: Way): Stop[] {
  const signs = way.signs.slice(0, LAMPS);
  return [
    { at: "end" },
    ...signs.map((_, i): Stop => ({
      at: "sign",
      i,
      lamp: signs.length - i,
    })),
    { at: "against" },
    { at: "today" },
  ];
}

export type Aim = "home" | "no" | "all" | `lamp${number}`;
export interface Shot {
  station: Station;
  aim: Aim;
  zoom: number;
}
export function shotOf(stop: Stop): Shot {
  if (stop.at === "end") return { station: "A", aim: "home", zoom: 1.55 };
  if (stop.at === "against") return { station: "C", aim: "no", zoom: 1.5 };
  if (stop.at === "today") return { station: "C", aim: "all", zoom: 1 };
  return {
    station: stop.lamp > 4 ? "A" : stop.lamp > 2 ? "B" : "C",
    aim: `lamp${stop.lamp}`,
    zoom: stop.lamp % 2 ? 1.04 : 1.3,
  };
}

export interface Layer extends Shot {
  /** Where the look comes from while it moves, and how much of the way it has gone. */
  from: Aim;
  part: number;
  opacity: number;
}
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** How much larger the far end looks from one place than from the one behind it. */
export const CLOSER: Record<Station, number> = { A: 1, B: 1.46, C: 1.24 };

/** What to draw at `s`, from the back to the front. Between two places, one picture goes over into the other. */
export function look(stops: Stop[], s: number): Layer[] {
  const last = stops.length - 1;
  const i = Math.min(last, Math.max(0, Math.floor(s)));
  const t = i === last ? 0 : Math.max(0, s - i);
  const a = shotOf(stops[i] as Stop);
  const still = { ...a, from: a.aim, part: 1, opacity: 1 };
  if (t < 0.001) return [still];
  const b = shotOf(stops[i + 1] as Stop);
  if (a.station === b.station)
    return [
      {
        ...b,
        zoom: mix(a.zoom, b.zoom, t),
        from: a.aim,
        part: t,
        opacity: 1,
      },
    ];
  return [
    { ...still, zoom: mix(a.zoom, 1, smooth(0, 0.6, t)) },
    {
      ...b,
      zoom: mix(Math.max(b.zoom, CLOSER[b.station]), b.zoom, smooth(0, 1, t)),
      from: "home",
      part: smooth(0.1, 1, t),
      opacity: smooth(0.12, 0.72, t),
    },
  ];
}

/** How much of the picture is seen: the same sum as in site/shared/plate.ts. */
export function seen(
  page: number,
  aspect: number,
  zoom: number,
): [number, number] {
  return [Math.min(1, page / aspect) / zoom, Math.min(1, aspect / page) / zoom];
}

/** The middle of the look, moved so that the page never goes past the edge of the picture. A little is kept for the eye. */
export function inside(middle: number, size: number): number {
  const half = size / 2 + 0.012;
  return half >= 0.5 ? 0.5 : Math.min(1 - half, Math.max(half, middle));
}

/** How bright a lamp is now. A steady flame breathes a little. One that waits for a check catches and fades. */
export function flame(light: Light, t: number, seed: number): number {
  if (light === "dark") return 0;
  const n = (f: number): number => Math.sin(t * f + seed * 7.3);
  if (light === "burns") return 1 + 0.03 * n(2.1) + 0.02 * n(5.3);
  const catches = Math.max(0, 0.45 * n(0.9) + 0.35 * n(2.3) + 0.2 * n(6.1));
  return 0.05 + 0.3 * catches ** 1.4;
}
/** The same for somebody who wants no motion. */
export const STILL: Record<Light, number> = { burns: 1, waits: 0.16, dark: 0 };
