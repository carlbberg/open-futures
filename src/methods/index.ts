import { backcasting } from "./backcasting.js";
import { futuresCone } from "./futures-cone.js";
import { futuresWheel } from "./futures-wheel.js";
import { causalLayers } from "./causal-layers.js";
import { futuresTriangle } from "./futures-triangle.js";
import type { AnyMethod } from "./kit.js";
import { threeHorizons } from "./three-horizons.js";

/** One for each folder in lenses/. A new method adds its line here, and nothing else changes. */
export const METHODS: Record<string, AnyMethod | undefined> = {
  backcasting: backcasting as unknown as AnyMethod,
  "futures-cone": futuresCone as unknown as AnyMethod,
  "causal-layers": causalLayers as unknown as AnyMethod,
  "futures-wheel": futuresWheel as unknown as AnyMethod,
  "futures-triangle": futuresTriangle as unknown as AnyMethod,
  "three-horizons": threeHorizons as unknown as AnyMethod,
};
