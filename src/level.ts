import type { Effect, EvidenceType, Verdict } from "./strength.js";

export type Level = "speculative" | "early signs" | "plausible" | "likely";

export interface Sign {
  type: EvidenceType;
  effect: Effect;
  /** The study, dataset or event it rests on. Ten articles about one share it. */
  origin: string;
  /** Country codes, or WORLD or EU, which count as more than one place. */
  places: string[];
}
export interface ClaimEvidence {
  signals: Sign[];
  lookedAgainst: boolean;
  trends: Verdict[];
  /** The origins of the forecasts that say the same. Opinions and scenarios are left out. */
  forecasts: string[];
  approved: boolean;
}
export interface Rating {
  level: Level;
  /** At least one signal points the other way. */
  contested: boolean;
  signals_for: number;
  signals_against: number;
  /** What it still needs for the next level. Empty when it is likely. */
  missing: string[];
}

const FACTS: EvidenceType[] = ["official_series", "study", "survey", "event"];
const MEASURED: EvidenceType[] = ["official_series", "study", "survey"];

/**
 * How far a claim has moved from pure speculation. docs/levels.md says the same in plain
 * words. How many sources repeat a claim never raises it.
 */
export function rate(e: ClaimEvidence): Rating {
  const facts = e.signals.filter((s) => FACTS.includes(s.type));
  const pro = facts.filter((s) => s.effect === "supports");
  const origins = (items: Sign[]): number =>
    new Set(items.map((s) => s.origin)).size;
  const signals_for = origins(pro);
  const signals_against = origins(facts.filter((s) => s.effect === "weakens"));
  const net = signals_for - signals_against;
  const places = new Set(pro.flatMap((s) => s.places));

  const enough = (n: number): [boolean, string] => [
    net >= n,
    `${String(n - net)} more independent signal${n - net === 1 ? "" : "s"}`,
  ];
  const steps: [Level, [boolean, string][]][] = [
    ["early signs", [enough(2)]],
    [
      "plausible",
      [
        enough(3),
        [
          pro.some((s) => MEASURED.includes(s.type)),
          "a signal with measured data",
        ],
        [
          places.size > 1 || places.has("WORLD") || places.has("EU"),
          "a signal from a second place",
        ],
        [e.lookedAgainst, "a search for evidence against it"],
      ],
    ],
    [
      "likely",
      [
        [
          e.trends.some(
            (t) =>
              t.direction === "supported" && t.strength !== "weak" && !t.stale,
          ),
          "a measured trend with at least medium evidence",
        ],
        [new Set(e.forecasts).size > 1, "two independent forecasts that agree"],
        [e.approved, "a person's approval"],
      ],
    ],
  ];

  let level: Level = "speculative";
  let missing: string[] = [];
  for (const [next, needs] of steps) {
    missing = needs.filter(([ok]) => !ok).map(([, what]) => what);
    if (missing.length > 0) break;
    level = next;
  }
  return {
    level,
    contested: signals_against > 0,
    signals_for,
    signals_against,
    missing,
  };
}
