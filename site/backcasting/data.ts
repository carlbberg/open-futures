import raw from "../../dist/data/lenses/backcasting.json";
import { readable, type About, type Head } from "../shared/evidence";
import type { Words } from "../shared/lang";

/** A lamp burns for a checked fact, and it glimmers while a record waits for its check. */
export type Light = "burns" | "waits" | "dark";
export interface Fact {
  title: { en: string; "pt-BR": string | null };
  publisher: string;
  url: string;
  published: string;
}
export interface Sign {
  id: string;
  short: Words;
  says: Words;
  because: Words;
  /** Set if the sign is itself a prediction from the records. */
  prediction: About | null;
  light: Light;
  facts: Fact[];
  waiting: number;
  but: Words | null;
}
export interface Way {
  id: string;
  short: Words;
  says: Words;
  scene: Words;
  prediction: About;
  /** From the future back to today. */
  signs: Sign[];
  against: Sign;
  today: Words;
}
/** What npm run build writes. docs/lenses.md says what each field means. */
export interface Roads extends Head {
  read: { name: string; by: string; year: number; url: string; for: Words }[];
  roads: Way[];
}
export const data = readable<Roads>(raw);
