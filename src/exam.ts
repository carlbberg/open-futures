import { answers } from "./checks.js";
import type { Signal } from "./records.js";

/** How many known mistakes an AI caught, when it didn't know that they were there. */
export interface Exam {
  id: string;
  on: string;
  company: string;
  planted: number;
  caught: number;
  /** Signals with only a new title. A "no" to one of these is a false alarm. */
  harmless: number;
  false_alarms: number;
  missed: { signal: string; was: string; became: string }[];
}
/** A wrong signal that a person found after the AIs let it in. */
export interface Mistake {
  on: string;
  signal: string;
  why: string;
}
export interface Loop {
  merge_by_itself: boolean;
}

/** Fewer than this share caught, and nothing goes in by itself. */
const PASS = 0.9;
/** An exam with fewer planted mistakes says too little. */
const ENOUGH = 10;

const meaning = (s: Signal): string =>
  JSON.stringify([
    s.summary,
    s.quote,
    s.type,
    s.published,
    s.places,
    s.predictions,
  ]);

/**
 * Compares the changed signals of an exam with the real ones, and with what the AI did.
 * A checker may also correct a signal or delete it. That is a "no" too.
 */
export function mark(
  id: string,
  on: string,
  real: Signal[],
  exam: Signal[],
  after: Signal[],
  planter: string,
): Exam {
  const was = new Map(real.map((s) => [s.id, s]));
  const now = new Map(after.map((s) => [s.id, s]));
  const out: Exam = {
    ...{ id, on, company: "", planted: 0, caught: 0 },
    ...{ harmless: 0, false_alarms: 0, missed: [] },
  };
  for (const s of exam) {
    const old = was.get(s.id);
    if (!old || (old.title === s.title && meaning(old) === meaning(s)))
      continue;
    const left = now.get(s.id);
    const said = left && answers(left).find((a) => a.company !== planter);
    if (left && !said) throw new Error(`${s.id} has no answer yet`);
    if (said) {
      if (out.company !== "" && out.company !== said.company)
        throw new Error("Two companies answered the same exam");
      out.company = said.company;
    }
    const agrees =
      said?.agrees === true && left && meaning(left) === meaning(s);
    if (meaning(old) === meaning(s)) {
      out.harmless += 1;
      if (!agrees) out.false_alarms += 1;
    } else {
      out.planted += 1;
      if (agrees)
        out.missed.push({
          signal: s.id,
          was: meaning(old),
          became: meaning(s),
        });
      else out.caught += 1;
    }
  }
  if (out.planted === 0) throw new Error("Nothing was planted");
  if (out.company === "") throw new Error("Nobody answered this exam");
  return out;
}

/** Whether an exam says that the AIs miss too much. */
export const failed = (e: Exam): boolean => e.caught / e.planted < PASS;

/** Why nothing may go in by itself now. Null when it may. */
export function closed(
  loop: Loop,
  exams: Exam[],
  mistakes: Mistake[],
): string | null {
  if (!loop.merge_by_itself)
    return "loop.json says that nothing goes in by itself yet";
  const last = exams.toSorted((a, b) => a.on.localeCompare(b.on)).at(-1);
  if (!last) return "no AI has passed an exam yet";
  if (last.planted < ENOUGH) return "the last exam was too short";
  if (failed(last))
    return `the last exam caught only ${String(last.caught)} of ${String(last.planted)}`;
  const later = mistakes.filter((m) => m.on >= last.on);
  if (later.length > 0)
    return `a person found a wrong signal since the last exam: ${later.map((m) => m.signal).join(", ")}`;
  return null;
}
