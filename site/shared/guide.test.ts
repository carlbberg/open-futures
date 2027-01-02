import { describe, expect, it } from "vitest";
import { WORDS as road } from "../backcasting/words";
import { WORDS as layers } from "../causal-layers/words";
import { WORDS as cone } from "../futures-cone/words";
import { WORDS as triangle } from "../futures-triangle/words";
import { WORDS as wheel } from "../futures-wheel/words";
import { WORDS as horizons } from "../three-horizons/words";

const STEPS = {
  wheel: { en: wheel.en.doing, "pt-BR": wheel["pt-BR"].doing },
  cone: { en: cone.en.steps, "pt-BR": cone["pt-BR"].steps },
  road: { en: road.en.steps, "pt-BR": road["pt-BR"].steps },
  triangle: { en: triangle.en.steps, "pt-BR": triangle["pt-BR"].steps },
  horizons: { en: horizons.en.steps, "pt-BR": horizons["pt-BR"].steps },
  layers: { en: layers.en.steps, "pt-BR": layers["pt-BR"].steps },
};
const LEADS = [wheel.en.lead(6), wheel["pt-BR"].lead(6)].concat(
  [cone, road, horizons, layers].flatMap((w) => [w.en.lead, w["pt-BR"].lead]),
);

describe("how to read a lens", () => {
  it.each(Object.entries(STEPS))("takes three short steps: %s", (_, s) => {
    for (const steps of [s.en, s["pt-BR"]]) {
      expect(steps).toHaveLength(3);
      for (const x of steps) expect(x.length, x).toBeLessThan(85);
    }
  });
  it("leaves only a short line for the opening screen", () => {
    for (const x of LEADS) expect(x.length, x).toBeLessThan(90);
  });
});
