import { num } from "./num";

/**
 * Three heavy ropes and a ring on a table, seen from above. Only numbers in here: no page, no picture.
 *
 * Each rope is a chain of points. Its far end leaves the table and hangs over the edge with a weight on it, the same
 * weight for all three, because we have no measure of who is winning. So a rope that gets tight gives way after a
 * while, with a jerk, and one that is slack is taken back a little. Rough wood holds everything where it lies.
 */
export const FORCES = ["push", "pull", "weight"] as const;
export type Force = (typeof FORCES)[number];
export interface Point {
  x: number;
  y: number;
}

/** Where each rope goes, in degrees. The future is away from us, and the angles between them are the same. */
const WAY: Record<Force, number> = { pull: 95, push: 215, weight: 335 };
export const way = (f: Force): Point => {
  const a = (WAY[f] * Math.PI) / 180;
  return { x: Math.cos(a), y: Math.sin(a) };
};

/** In metres and seconds. */
export const RING = 0.083;
/** From the middle of the ring to where a rope can bend: the eye around the ring is stiff. */
export const EYE = RING + 0.125;
/** How far the ring can go from the middle. */
export const REACH = 0.17;
const EDGE = 1.02;
const POINTS = 26;
/** At rest, a rope is this much longer than its way. */
const EASY = 1.022;
const STEP = 1 / 120;
const ROUNDS = 26;
const STIFF = 0.035;
/** The wood holds a point that would move less than this in one step. */
const HOLD = 3e-5;

export interface Rope {
  force: Force;
  /** x, y of each point, from the ring to the edge of the table. */
  at: Float64Array;
  was: Float64Array;
  /** The way the eye points from the ring, in radians. */
  eye: number;
  length: number;
  /** How tight it is: 0 is slack, and over 1 it gives way. */
  tight: number;
  slips: boolean;
}

const clamp = (v: number, a: number, b: number): number =>
  Math.min(b, Math.max(a, v));
const turn = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Ropes {
  ring: Point = { x: 0, y: 0 };
  /** How far the ring has turned, in radians. */
  spin = 0;
  ropes: Rope[];
  /** True when nothing has moved for a while. Then there is nothing to work out or to draw. */
  asleep = false;
  /** Ropes that gave way since somebody last asked. Dust falls there. */
  jerks: Force[] = [];
  private speed: Point = { x: 0, y: 0 };
  private goal: Point | null = null;
  private left = 0;
  private quiet = 0;
  /** Seconds since the ring last moved. The longer it lies still, the better the wood holds the ropes. */
  private calm = 0;

  constructor() {
    this.ropes = FORCES.map((force, i) => {
      const a = (WAY[force] * Math.PI) / 180;
      const at = new Float64Array(POINTS * 2);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      for (let k = 0; k < POINTS; k++) {
        const t = k / (POINTS - 1);
        const d = EYE + (EDGE - EYE) * t;
        // A soft bend to start with. Without one, a rope wouldn't know which way to give.
        const side =
          0.03 *
          Math.sin(t * Math.PI * (2.2 + i * 0.45)) *
          Math.sin(t * Math.PI) *
          (i === 1 ? -1 : 1);
        at[k * 2] = c * d - s * side;
        at[k * 2 + 1] = s * d + c * side;
      }
      return {
        force,
        at,
        was: at.slice(),
        eye: a,
        length: (EDGE - EYE) * EASY,
        tight: 0,
        slips: false,
      };
    });
    this.settle();
    this.jerks = [];
  }

  /** Somebody holds the ring, or lets go of it with null. */
  hold(p: Point | null): void {
    this.goal = p && within(p);
    this.wake();
  }
  of(force: Force): Rope {
    const r = this.ropes.find((x) => x.force === force);
    if (!r) throw new Error(`There is no rope for ${force}.`);
    return r;
  }
  get held(): boolean {
    return this.goal !== null;
  }
  wake(): void {
    this.asleep = false;
    this.quiet = 0;
  }

  /** Goes on by so many seconds, in small steps of the same size. */
  go(seconds: number): void {
    if (this.asleep) return;
    this.left += Math.min(seconds, 0.05);
    while (this.left >= STEP) {
      this.left -= STEP;
      this.step();
    }
  }
  /** Lets everything come to rest at once, for people who ask for less motion. */
  settle(most = 1500): void {
    const calm = this.jerks;
    this.wake();
    for (let i = 0; i < most && !this.asleep; i++) this.step();
    this.jerks = calm;
    this.left = 0;
  }

  private step(): void {
    const before = { ...this.ring };
    this.moveRing();
    let moved = Math.hypot(this.ring.x - before.x, this.ring.y - before.y);
    this.calm = moved > 2e-5 ? 0 : this.calm + STEP;
    const grip = HOLD * (1 + Math.min(40, 2 * this.calm ** 2));
    for (const r of this.ropes) moved = Math.max(moved, this.moveRope(r, grip));
    this.apart();
    this.quiet = moved < 6e-6 ? this.quiet + 1 : 0;
    if (this.quiet > 45) {
      this.asleep = true;
      this.speed = { x: 0, y: 0 };
    }
  }
  /** The ring is heavy, so it comes a little later than the hand, and tight ropes hold it back. */
  private moveRing(): void {
    let [fx, fy] = [0, 0];
    for (const r of this.ropes) {
      const pull = Math.max(0, r.tight) ** 1.5 * (this.goal ? 13 : 5);
      fx += Math.cos(r.eye) * pull;
      fy += Math.sin(r.eye) * pull;
    }
    if (this.goal) {
      fx += (this.goal.x - this.ring.x) * 420;
      fy += (this.goal.y - this.ring.y) * 420;
    }
    const v = this.speed;
    const drag = this.goal ? 30 : 38;
    v.x += (fx - v.x * drag) * STEP;
    v.y += (fy - v.y * drag) * STEP;
    // Wood holds a ring that hardly moves.
    const speed = Math.hypot(v.x, v.y);
    const grip = (this.goal ? 0.5 : 5.2) * STEP;
    const k = speed <= grip ? 0 : 1 - grip / speed;
    v.x *= k;
    v.y *= k;
    this.ring.x += v.x * STEP;
    this.ring.y += v.y * STEP;
    const r = Math.hypot(this.ring.x, this.ring.y);
    if (r > REACH) {
      this.ring.x *= REACH / r;
      this.ring.y *= REACH / r;
    }
  }

  private moveRope(r: Rope, grip: number): number {
    const { at, was } = r;
    const n = POINTS - 1;
    const end = way(r.force);
    const gap = r.length / n;

    // The eye turns to where the rope goes, a few points further on.
    const to = Math.atan2(num(at, 9) - this.ring.y, num(at, 8) - this.ring.x);
    const swing =
      turn(r.eye, to) * (1 - Math.exp(-STEP * (6 + 16 * clamp(r.tight, 0, 1))));
    // The mean of how the eyes slide is what turns the ring.
    if (Math.abs(swing) > 2e-6) {
      r.eye += swing;
      this.spin += swing / FORCES.length;
    }

    // What moves goes on a little. What hardly moves is held by the wood.
    for (let k = 1; k < n; k++) {
      const [i, j] = [k * 2, k * 2 + 1];
      const [dx, dy] = [num(at, i) - num(was, i), num(at, j) - num(was, j)];
      const d = Math.hypot(dx, dy);
      const keep = d <= grip ? 0 : 0.965 * (1 - grip / d);
      was[i] = num(at, i);
      was[j] = num(at, j);
      at[i] = num(at, i) + dx * keep;
      at[j] = num(at, j) + dy * keep;
    }
    at[0] = this.ring.x + Math.cos(r.eye) * EYE;
    at[1] = this.ring.y + Math.sin(r.eye) * EYE;
    at[n * 2] = end.x * EDGE;
    at[n * 2 + 1] = end.y * EDGE;

    for (let round = 0; round < ROUNDS; round++) {
      // It leaves the eye straight on, and goes over the edge straight on.
      const ex = num(at, 0) + Math.cos(r.eye) * gap;
      const ey = num(at, 1) + Math.sin(r.eye) * gap;
      at[2] = num(at, 2) + (ex - num(at, 2)) * 0.12;
      at[3] = num(at, 3) + (ey - num(at, 3)) * 0.12;
      const [px, py] = [end.x * (EDGE - gap), end.y * (EDGE - gap)];
      at[n * 2 - 2] = num(at, n * 2 - 2) + (px - num(at, n * 2 - 2)) * 0.5;
      at[n * 2 - 1] = num(at, n * 2 - 1) + (py - num(at, n * 2 - 1)) * 0.5;
      for (let q = 0; q < n; q++) {
        const k = round % 2 ? n - 1 - q : q;
        link(at, k, k + 1, gap, k === 0 ? 0 : 1, k + 1 === n ? 0 : 1);
      }
      // A thick rope can't bend sharply, and a bend spreads out along it.
      for (let k = 2; k < n - 1; k++) ease(at, k * 2);
    }

    const straight = Math.hypot(
      num(at, n * 2) - num(at, 0),
      num(at, n * 2 + 1) - num(at, 1),
    );
    r.tight = (straight / r.length - 0.994) / 0.012;
    if (!r.slips && r.tight > 1) {
      r.slips = true;
      this.jerks.push(r.force);
    }
    if (r.slips) {
      r.length += STEP * 0.42;
      if (r.tight < 0.45) r.slips = false;
    }
    const most = straight * 1.085;
    if (r.length > most) r.length = Math.max(most, r.length - STEP * 0.3);

    let moved = 0;
    for (let i = 2; i < n * 2; i += 2) {
      const d = Math.hypot(
        num(at, i) - num(was, i),
        num(at, i + 1) - num(was, i + 1),
      );
      if (d < grip) {
        at[i] = num(was, i);
        at[i + 1] = num(was, i + 1);
      } else moved = Math.max(moved, d);
    }
    return moved;
  }

  /** Two eyes can't be at the same place on the ring. */
  private apart(): void {
    const least = 0.72;
    for (const a of this.ropes)
      for (const b of this.ropes) {
        if (a === b) break;
        const d = turn(a.eye, b.eye);
        if (Math.abs(d) < least) {
          const by = ((least - Math.abs(d)) / 2) * Math.sign(d || 1);
          a.eye -= by;
          b.eye += by;
        }
      }
  }
}

function link(
  at: Float64Array,
  a: number,
  b: number,
  length: number,
  wa: number,
  wb: number,
): void {
  const [i, j] = [a * 2, b * 2];
  const [dx, dy] = [num(at, j) - num(at, i), num(at, j + 1) - num(at, i + 1)];
  const d = Math.hypot(dx, dy) || 1e-9;
  const k = (d - length) / d / (wa + wb);
  at[i] = num(at, i) + dx * k * wa;
  at[i + 1] = num(at, i + 1) + dy * k * wa;
  at[j] = num(at, j) - dx * k * wb;
  at[j + 1] = num(at, j + 1) - dy * k * wb;
}
/** Moves a point to where a stiff rod would want it. Short bends go away fast, and long ones stay. */
function ease(at: Float64Array, i: number): void {
  for (const j of [i, i + 1])
    at[j] =
      num(at, j) +
      ((4 * (num(at, j - 2) + num(at, j + 2)) -
        num(at, j - 4) -
        num(at, j + 4)) /
        6 -
        num(at, j)) *
        STIFF;
}

/** The nearest place that the ring can be. */
export function within(p: Point): Point {
  const r = Math.hypot(p.x, p.y);
  const k = r > REACH ? REACH / r : 1;
  return { x: p.x * k, y: p.y * k };
}

export type Place =
  | { at: "middle" }
  | { at: "corner"; force: Force }
  | { at: "between"; forces: [Force, Force] };
/** Where the ring lies, in words that a person would use. `was` keeps it from flickering at a border. */
export function placeOf(p: Point, was?: Place): Place {
  const far = Math.hypot(p.x, p.y) / REACH;
  const near = FORCES.map((f) => {
    const w = way(f);
    return { f, cos: far > 0 ? (p.x * w.x + p.y * w.y) / (far * REACH) : 0 };
  }).sort((a, b) => b.cos - a.cos);
  const [a, b] = near as [(typeof near)[0], (typeof near)[0]];
  if (far < (was && was.at !== "middle" ? 0.3 : 0.36)) return { at: "middle" };
  const same = was?.at === "corner" && was.force === a.f;
  if (far > (same ? 0.6 : 0.68) && a.cos > (same ? 0.72 : 0.78))
    return { at: "corner", force: a.f };
  return { at: "between", forces: [a.f, b.f] };
}
/** Where a corner is for the ring. */
export const corner = (f: Force): Point => {
  const w = way(f);
  return { x: w.x * REACH * 0.96, y: w.y * REACH * 0.96 };
};
