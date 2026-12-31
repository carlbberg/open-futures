import raw from "../../dist/data/lenses/futures-wheel.json";
import type { Words } from "../shared/lang";

export interface Shown {
  id: string;
  kind: string;
  effect: string;
  title: { en: string; "pt-BR": string | null };
  publisher: string;
  url: string;
  published: string;
}
/** A prediction of Open Futures, as the records have it today. */
export interface About {
  id: string;
  level: string;
  contested: boolean;
  signals_for: number;
  signals_against: number;
  page: string;
  evidence: { shown: Shown[]; checked: number; waiting: number };
}
export interface Item {
  id: string;
  short: Words;
  says: Words;
  because: Words | null;
  prediction: About | null;
  next: Item[];
}
export interface Stone extends Item {
  question: Words;
}
export interface Meeting {
  stones: string[];
  short: Words;
  says: Words;
  because: Words;
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Wheel {
  format: number;
  edition: string;
  as_of: string;
  question: Words;
  method: { name: string; by: string; year: number; url: string };
  draft: boolean;
  used_ai: boolean;
  approved_by: string | null;
  stones: Stone[];
  together: Meeting[];
}
export const wheel = raw as unknown as Wheel;
if (wheel.format !== 1)
  throw new Error("This drawing can't read this version of the data.");
