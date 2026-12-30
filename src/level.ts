/** Something that happened or was measured. */
const FACTS = ["official_series", "study", "survey", "event"] as const;
export type Fact = (typeof FACTS)[number];
/** What somebody expects or wants. It never counts as evidence. */
export type View = "forecast" | "plan" | "opinion" | "proposal" | "scenario";
export type SignalType = Fact | View;
export type Effect = "supports" | "weakens" | "context" | "expects";

export const isFact = (t: SignalType): t is Fact =>
  (FACTS as readonly string[]).includes(t);
/** Only these say that something will, may or could happen. A plan or a wish doesn't. */
export const predicts = (t: SignalType, effect: Effect): boolean =>
  effect === "expects" && (t === "forecast" || t === "opinion");

/** From the lowest to the highest. */
export const LEVELS = [
  "no signals yet",
  "speculative",
  "early signs",
  "plausible",
  "likely",
] as const;
export type Level = (typeof LEVELS)[number];

export interface Sign {
  type: SignalType;
  effect: Effect;
  /** The study, dataset or event it rests on. Ten articles about one share it. */
  origin: string;
  /** Country codes, or WORLD or EU, which count as more than one place. */
  places: string[];
  /** How many years of change official figures show. */
  years?: number;
}
export interface Evidence {
  signals: Sign[];
  lookedAgainst: boolean;
  /** The origins of the forecasts that say the same. Opinions, scenarios and what we predict ourselves are left out. */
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

const MEASURED: SignalType[] = ["official_series", "study", "survey"];
/** A change over fewer years can be a blip. */
const LASTING = 5;

/**
 * How far a prediction has moved from pure speculation. docs/levels.md says the same in plain
 * words. How many sources repeat a prediction never raises it.
 */
export function rate(e: Evidence): Rating {
  const facts = e.signals.filter((s) => isFact(s.type));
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
    ["speculative", [[signals_for > 0, "a first signal for it"]]],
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
          pro.some(
            (s) => s.type === "official_series" && (s.years ?? 0) >= LASTING,
          ),
          `official figures over at least ${String(LASTING)} years`,
        ],
        [new Set(e.forecasts).size > 1, "two independent forecasts that agree"],
        [e.approved, "a person's approval"],
      ],
    ],
  ];

  let level: Level = "no signals yet";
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
