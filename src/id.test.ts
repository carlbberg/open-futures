import { describe, expect, it } from "vitest";
import { isId, newId } from "./id.js";

describe("record ids", () => {
  it("carries the date and is accepted", () => {
    const id = newId("sig", new Date("2026-11-03T12:00:00Z"));
    expect(id).toMatch(/^sig-20261103-/);
    expect(isId(id)).toBe(true);
  });
  it("works for statements too", () => {
    expect(isId(newId("st", new Date()))).toBe(true);
  });
  it("refuses letters that look like numbers, and anything longer", () => {
    for (const bad of ["sig-20261103-k0l1", "sig-20261103-abcde", "x"])
      expect(isId(bad)).toBe(false);
  });
});
