import raw from "../../dist/data/lenses/causal-layers.json";
import {
  readable,
  type About,
  type Head,
  type Shown,
} from "../shared/evidence";
import type { Words } from "../shared/lang";

export interface Thing {
  id: string;
  short: Words;
  says: Words;
  because: Words | null;
  /** Null for what we imagined. */
  prediction: About | null;
}
export interface Story {
  id: string;
  known: boolean;
  image: Words;
  says: Words;
}
export interface Dive {
  id: string;
  short: Words;
  surface: { says: Words; prediction: About; fact: Shown | null };
  systems: Thing[];
  ways: Thing[];
  story: Story;
  other: {
    story: Story;
    ways: Thing[];
    systems: Thing[];
    surface: { id: string; headline: Words; because: Words };
  };
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Layers extends Head {
  dives: Dive[];
}
export const layers = readable<Layers>(raw);
