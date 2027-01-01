import { link, text, titleOf } from "../pages.js";
import type { About } from "./kit.js";

export { link, text };
/** Bold words with a full stop, unless they already end a sentence. */
export const bold = (words: string): string =>
  `**${text(words)}${/[.?!]$/.test(words) ? "" : "."}**`;
/** A link to a prediction with its level, or nothing for what we imagined. */
export const level = (p: About | null): string =>
  p
    ? ` (${link(titleOf(p.id), `../predictions/${p.id}.md`)}, ${p.level}${p.contested ? ", and there are facts against it" : ""})`
    : "";
