import { randomInt } from "node:crypto";

/** A signal or a statement. */
export type Kind = "sig" | "st";

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";

/** A date and a short random ending, such as sig-20261103-k7f2. Never changed, never reused. */
export function newId(kind: Kind, date: Date): string {
  const day = date.toISOString().slice(0, 10).replaceAll("-", "");
  const end = Array.from({ length: 4 }, () =>
    LETTERS.charAt(randomInt(LETTERS.length)),
  ).join("");
  return `${kind}-${day}-${end}`;
}

export const isId = (text: string): boolean =>
  /^(sig|st)-\d{8}-[a-hjkmnp-z2-9]{4}$/.test(text);
