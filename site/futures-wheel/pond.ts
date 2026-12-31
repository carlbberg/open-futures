import type { Item, Wheel } from "./data";
import {
  push,
  rosette,
  type Bands,
  type Drop,
  type Op,
  type Point,
} from "./marble";
import { MOST } from "./water";

/** Three tones for each stone: deep, middle and pale. */
export const INKS = [
  ["#c9301c", "#f0755a", "#f9c3ac"],
  ["#1c3585", "#4f7fd0", "#b3cdf0"],
  ["#c77f00", "#f2b430", "#fbe09a"],
  ["#6b1f55", "#b5578f", "#e6b6d3"],
  ["#17181d", "#5c626c", "#b9bec2"],
  ["#0b5f55", "#2fa38d", "#a9dccb"],
] as const;
const MIST = 1 + INKS.length * 3;
const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** Clear water, the tones of each stone, and the thin grey lines that were there before. */
export const PALETTE = ["#ffffff", ...INKS.flat(), "#a9bab7"].flatMap(rgb);
while (PALETTE.length < 32 * 3) PALETTE.push(1);

const tone = (stone: number, k: 0 | 1 | 2): number =>
  1 + (stone % INKS.length) * 3 + k;
/** The same number for the same question, so a stone always looks like itself. */
const chance = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Bands of ink with clear water between them, each stone in its own way. */
function wide(s: number, turn = 0): Bands {
  const order = [0, 1, 0, 2, 1, 0] as const;
  const parts = order.map((k, i): [ink: number, wide: number, gap: number] => {
    const c = chance(s * 17 + turn * 5 + i);
    return [
      tone(s, k),
      k === 0 && i > 0 ? 0.28 + c * 0.5 : 0.8 + c * 1.1,
      0.2 + chance(s + i * 3.7) * 0.28,
    ];
  });
  const all = parts.reduce((n, [, w, g]) => n + w + g, 0);
  let edge = 0;
  const bands: Bands = parts.flatMap(([ink, w, gap]): Bands => [
    [(edge += w / all), ink],
    [(edge += gap / all), 0],
  ]);
  return [...bands.slice(0, -1), [1, 0]];
}
/** The first drop of a stone: a body of ink, and thin lines around it that touch the others. */
const BODY = 0.6;
export function first(s: number): Bands {
  const body = wide(s).map(([edge, ink]): Bands[number] => [edge * BODY, ink]);
  const rings = 4;
  const lines = Array.from({ length: rings }, (_, i): Bands => {
    const edge =
      BODY + ((1 - BODY) * (i + 1)) / rings - chance(s * 9 + i) * 0.03;
    return [
      [edge - 0.016 - chance(s + i * 5) * 0.012, 0],
      [edge, tone(s, i % 2 === 0 ? 1 : 0)],
    ];
  });
  return [...body, ...lines.flat()];
}
const seed = (s: number): Bands => [
  [0.55, tone(s, 0)],
  [1, 0],
];
const mixed = (a: number, b: number): Bands => [
  [0.18, tone(b, 0)],
  [0.34, tone(a, 1)],
  [0.42, 0],
  [0.58, tone(b, 1)],
  [0.74, tone(a, 0)],
  [0.82, 0],
  [1, tone(b, 0)],
];

export interface Spot {
  item: Item;
  stone: number;
  parent: Spot | null;
  /** Where it was dropped, and how many things had happened to the water before that. */
  born: Point;
  since: number;
  /** How far away the next ones land. */
  reach: number;
  /** The way it lies from its parent. */
  angle: number;
  open: boolean;
}

/** How each step gets smaller. The camera goes closer, so it looks the same. */
const SMALLER = 0.52;

/** One name for two stones, whichever came first. */
export const pairOf = (a: string, b: string): string => [a, b].sort().join("+");

/** Everything that floats: what was dropped where, and what it stands for. */
export class Pond {
  ops: Op[] = [];
  spots = new Map<string, Spot>();
  opened: string[] = [];
  /** Where two stones met, and how much had happened to the water by then. */
  meetings = new Map<string, { at: Point; since: number }>();
  radius = 0.2;
  /**
   * The unit is half the height of the page. The stones share the space between top and bottom,
   * which the words leave free.
   */
  constructor(
    private wheel: Wheel,
    readonly aspect: number,
    readonly top: number,
    readonly bottom: number,
  ) {
    const columns = aspect < 0.85 ? 2 : 3;
    const rows = Math.ceil(wheel.stones.length / columns);
    const [across, down] = [(aspect * 2) / columns, (bottom - top) / rows];
    this.radius = Math.min(across * 0.46, down * 0.5);
    // Thin old lines, so the water isn't empty at the start.
    for (const [x, y, r] of [
      [-aspect * 1.05, -1.1, 1.15],
      [aspect * 1.02, 1.12, 1.2],
    ] as const) {
      const lines: Bands = [];
      for (let e = 0.1; e <= 1.001; e += 0.09)
        lines.push([e - 0.009, 0], [e, MIST]);
      this.ops.push(...rosette({ x, y }, r, lines, -9, 0));
    }
    const since = this.ops.length;
    const homes = wheel.stones.map((_, i): Point => ({
      x: -aspect + across * ((i % columns) + 0.5),
      // Not quite in line, as nobody drops ink on a grid.
      y:
        top +
        down * (Math.floor(i / columns) + 0.47 + (chance(i + 2) - 0.5) * 0.08),
    }));
    // Every drop pushes the ones before it, so we look for the places that end up where we want.
    let from = homes;
    for (let k = 0; k < 9; k++) {
      this.ops.length = since;
      this.spots.clear();
      wheel.stones.forEach((item, i) =>
        this.add(
          item,
          i,
          null,
          from[i] ?? { x: 0, y: 0 },
          this.radius * 0.72,
          -90,
        ),
      );
      [...this.spots.values()].forEach((s, i) => {
        s.since = this.ops.length;
        const size = this.radius * (0.99 + chance(i * 3) * 0.12);
        this.ops.push(
          ...this.on(s, rosette(s.born, size, first(i), 0.1 + i * 0.24, 2.2)),
        );
      });
      this.breathe(homes);
      from = [...this.spots.values()].map((s, i): Point => {
        const [is, want] = [this.at(s), homes[i] ?? s.born];
        return { x: s.born.x + want.x - is.x, y: s.born.y + want.y - is.y };
      });
    }
  }

  /** Somebody blows on the water: soft pushes beside each stone, so no two look alike. */
  private breathe(homes: Point[]): void {
    homes.forEach((p, i) => {
      for (const k of [0, 1, 2]) {
        const a = (chance(i * 7 + k) + k / 3) * Math.PI * 2;
        const far = this.radius * 0.8;
        const pull = this.radius * (0.2 + chance(i + k * 13) * 0.2);
        this.ops.push({
          x: p.x + Math.cos(a) * far,
          y: p.y + Math.sin(a) * far,
          dx: -Math.sin(a) * pull,
          dy: Math.cos(a) * pull,
          r: this.radius * 0.6,
          at: 1.7 + i * 0.12 + k * 0.3,
          lasts: 2.4,
        });
      }
    });
  }

  private add(
    item: Item,
    stone: number,
    parent: Spot | null,
    born: Point,
    reach: number,
    angle: number,
  ): Spot {
    const spot: Spot = {
      item,
      stone,
      parent,
      born,
      since: this.ops.length,
      reach,
      angle,
      open: false,
    };
    this.spots.set(item.id, spot);
    return spot;
  }

  private drift(p: Point, since: number, now: number, own?: string): Point {
    for (let i = since; i < this.ops.length; i++) {
      const o = this.ops[i];
      if (o && !("of" in o && o.of === own)) p = push(p, o, now);
    }
    return p;
  }

  metAt(pair: string, now = Infinity): Point | null {
    const m = this.meetings.get(pair);
    return m ? this.drift(m.at, m.since, now) : null;
  }

  /** Where a spot is now. Later drops push it away. */
  at(s: Spot, now = Infinity): Point {
    return this.drift(s.born, s.since, now, s.item.id);
  }

  private on(s: Spot, drops: Drop[]): Drop[] {
    return drops.map((d) => ({ ...d, of: s.item.id }));
  }

  /** Lets go of the oldest strokes first, and never of a drop. */
  private room(): void {
    while (this.ops.length > MOST) {
      const i = this.ops.findIndex((o) => !("ink" in o));
      if (i < 0) return;
      this.ops.splice(i, 1);
      for (const s of this.spots.values()) if (s.since > i) s.since--;
      for (const m of this.meetings.values()) if (m.since > i) m.since--;
    }
  }

  /** Drops ink on a spot, and lets what follows from it come up around it. */
  open(id: string, now: number, lasts = 1.5): Spot | undefined {
    const s = this.spots.get(id);
    if (!s || s.open) return s;
    s.open = true;
    this.opened.push(id);
    const at = this.at(s);
    const next = s.item.next;
    const size = s.reach * (next.length > 0 ? 0.92 : 0.5);
    this.ops.push(
      ...this.on(
        s,
        rosette(at, size, wide(s.stone, this.opened.length), now, lasts),
      ),
    );
    next.forEach((item, i) => {
      const n = next.length;
      const angle = s.parent
        ? s.angle + (n === 1 ? 0 : (i - (n - 1) / 2) * 104)
        : -90 + (i * 360) / n;
      const rad = (angle * Math.PI) / 180;
      const p = {
        x: at.x + Math.cos(rad) * s.reach,
        y: at.y + Math.sin(rad) * s.reach,
      };
      const child = this.add(item, s.stone, s, p, s.reach * SMALLER, angle);
      this.ops.push(
        ...rosette(
          p,
          s.reach * 0.2,
          seed(s.stone),
          now + lasts * (0.75 + i * 0.16),
          lasts * 0.5,
        ),
      );
      // It starts in the middle of its own drop, which doesn't move it.
      child.since = this.ops.length;
    });
    this.room();
    return s;
  }

  /** A drop of both inks where two stones meet. They leave it only once. */
  meet(a: Spot, b: Spot, now: number, lasts = 1.5): Point {
    const [p, q] = [this.at(a), this.at(b)];
    const at = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    this.ops.push(
      ...rosette(at, this.radius * 0.95, mixed(a.stone, b.stone), now, lasts),
    );
    this.meetings.set(pairOf(a.item.id, b.item.id), {
      at,
      since: this.ops.length,
    });
    this.room();
    return at;
  }

  /** A drop of clear water, so large that no ink is left where anybody looks. */
  clear(at: Point, r: number, now: number, lasts: number): void {
    this.ops.push({ x: at.x, y: at.y, r, ink: 0, full: 1, at: now, lasts });
    this.room();
  }

  stir(at: Point, dx: number, dy: number, r: number, now: number): void {
    this.ops.push({ x: at.x, y: at.y, dx, dy, r, at: now, lasts: 0.35 });
    this.room();
  }

  /** The same drops on water of another shape, for a page that was turned or resized. */
  again(aspect: number, top: number, bottom: number): Pond {
    const next = new Pond(this.wheel, aspect, top, bottom);
    for (const o of next.ops) o.at = -99;
    for (const id of this.opened) next.open(id, -99);
    for (const pair of this.meetings.keys()) {
      const [a, b] = pair.split("+").map((id) => next.spots.get(id));
      if (a && b) next.meet(a, b, -99);
    }
    return next;
  }

  busyUntil(): number {
    return this.ops.slice(-90).reduce((t, o) => Math.max(t, o.at + o.lasts), 0);
  }
}
