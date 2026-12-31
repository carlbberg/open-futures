import { futuresWheel } from "./futures-wheel.js";
import type { AnyMethod } from "./kit.js";
import { threeHorizons } from "./three-horizons.js";

/** One for each folder in lenses/. A new method adds its line here, and nothing else changes. */
export const METHODS: Record<string, AnyMethod | undefined> = {
  "futures-wheel": futuresWheel as unknown as AnyMethod,
  "three-horizons": threeHorizons as unknown as AnyMethod,
};
