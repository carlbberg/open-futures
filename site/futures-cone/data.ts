import raw from "../../dist/data/lenses/futures-cone.json";
import { readable, type About, type Head } from "../shared/evidence";
import type { Words } from "../shared/lang";

export type Zone = "light" | "edge" | "dark";
export interface Future {
  id: string;
  zone: Zone;
  /** What carries it in the dark. */
  thing: string | null;
  short: Words;
  says: Words;
  because: Words;
  prediction: About | null;
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Cone extends Head {
  /** From the lamp outwards. */
  futures: Future[];
}
export const cone = readable<Cone>(raw);
