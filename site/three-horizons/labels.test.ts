import { describe, expect, it } from "vitest";
import { sides, type Box, type Name } from "./labels";

const name = (x: number, y: number, more: Partial<Name> = {}): Name => ({
  x,
  y,
  w: 150,
  h: 34,
  before: null,
  ...more,
});
const say = (names: Name[], width: number, blocked: Box[] = []) =>
  sides(names, blocked, width).map((s) => s && `${s.side} ${s.down}`);

describe("the names of the lights", () => {
  it("stand on the right, and go to the left before they meet the edge", () => {
    expect(say([name(100, 100)], 390)).toEqual(["right 0"]);
    expect(say([name(300, 100)], 390)).toEqual(["left 0"]);
  });

  it("never cover each other or another light", () => {
    expect(say([name(400, 100), name(390, 130)], 800)).toEqual([
      "right 0",
      "left 0",
    ]);
    expect(say([name(400, 100), name(460, 100)], 800)).toEqual([
      "left 0",
      "right 0",
    ]);
  });

  it("go a little lower or higher before they give up", () => {
    const card = { x: 110, y: 0, w: 400, h: 95 };
    expect(say([name(100, 100)], 390, [card])).toEqual(["right 15"]);
    expect(say([name(100, 100)], 390, [{ ...card, h: 400 }])).toEqual([null]);
  });

  it("stay where they are for as long as they can", () => {
    const before = { side: "left", down: -15 } as const;
    expect(say([name(400, 100, { before })], 800)).toEqual(["left -15"]);
  });
});
