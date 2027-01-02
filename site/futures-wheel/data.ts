import raw from "../../dist/data/lenses/futures-wheel.json";
import { readable, type About, type Head } from "../shared/evidence";
import type { Words } from "../shared/lang";

export interface Item {
  id: string;
  short: Words;
  says: Words;
  because: Words | null;
  prediction: About | null;
  next: Item[];
}
export interface Stone extends Item {
  /** What stands in its drop. */
  thing: string;
  question: Words;
}
export interface Meeting {
  stones: string[];
  short: Words;
  says: Words;
  because: Words;
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Wheel extends Head {
  stones: Stone[];
  together: Meeting[];
}
export const wheel = readable<Wheel>(raw);
