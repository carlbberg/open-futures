import raw from "../../dist/data/lenses/futures-triangle.json";
import {
  readable,
  type About,
  type Head,
  type Shown,
} from "../shared/evidence";
import type { Words } from "../shared/lang";
import type { Force } from "./rope";

export interface Strand {
  id: string;
  short: Words;
  because: Words;
  says: Words | null;
  prediction: About | null;
  /** A checked record. `here` is true when it is linked to the prediction of this question. */
  record: (Shown & { here: boolean }) | null;
}
export interface Rope {
  /** Imagined: what life could look like if this force won. */
  wins: Words;
  strands: Strand[];
  /** Records that still wait for a full check. */
  waiting: number;
}
export interface Question extends Record<Force, Rope> {
  id: string;
  name: Words;
  question: Words;
  says: Words;
  prediction: About;
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Triangle extends Head {
  questions: Question[];
}
export const triangle = readable<Triangle>(raw);
