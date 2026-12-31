import raw from "../../dist/data/lenses/three-horizons.json";
import {
  readable,
  type About,
  type Head,
  type Shown,
} from "../shared/evidence";
import type { Words } from "../shared/lang";
import type { Horizon } from "./time";

export interface Seed {
  says: Words;
  prediction: About;
  fact: Shown | null;
  waiting: boolean;
}
export interface Item {
  id: string;
  short: Words;
  says: Words;
  because: Words;
  prediction: About | null;
  /** Only in the first horizon. */
  miss?: Words;
  /** Only in the second. */
  leads?: "old" | "new" | "both";
  /** Only in the third. */
  seeds?: Seed[];
}
export interface Part extends Record<Horizon, Item[]> {
  id: string;
  name: Words;
  question: Words;
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Valley extends Head {
  parts: Part[];
}
export const valley = readable<Valley>(raw);
