/** A box on the page, in pixels: its left and top edge, and its size. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Where a name stands: on which side of its light, and how far below the middle of it. */
export interface Side {
  side: "right" | "left";
  down: number;
}
/** A light that wants to show its name: where it hangs, how large the name is, and where it was a moment ago. */
export interface Name {
  x: number;
  y: number;
  w: number;
  h: number;
  before: Side | null;
}

/** From the middle of a light to its name. style.css has the same number, plus half of the button. */
export const AWAY = 20;
/** Half of the ring around a light. */
const RING = 14;

/** Level with its light if that can be, and else a little lower or higher. */
const PLACES: Side[] = [0, 15, -15, 30, -30, 42, -42].flatMap((down) => [
  { side: "right", down },
  { side: "left", down },
]);

const meet = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where each name can stand without covering something, or null if there is no room for it.
 * A name stays where it is for as long as it can, so that nothing jumps while time moves.
 */
export function sides(
  names: readonly Name[],
  blocked: readonly Box[],
  width: number,
): (Side | null)[] {
  const taken = [...blocked];
  const ring = (n: Name): Box => ({
    x: n.x - RING,
    y: n.y - RING,
    w: 2 * RING,
    h: 2 * RING,
  });
  return names.map((n, i) => {
    const others = names.filter((_, k) => k !== i).map(ring);
    for (const at of [n.before, ...PLACES]) {
      if (!at) continue;
      const box = {
        x: at.side === "right" ? n.x + AWAY : n.x - AWAY - n.w,
        y: n.y + at.down - n.h / 2,
        w: n.w,
        h: n.h,
      };
      if (box.x < 4 || box.x + box.w > width - 4) continue;
      if ([...taken, ...others].some((b) => meet(box, b))) continue;
      taken.push(box);
      return at;
    }
    return null;
  });
}
