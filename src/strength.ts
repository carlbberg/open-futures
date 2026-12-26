export type EvidenceType =
  "official_series" | "study" | "survey" | "event" | "opinion" | "forecast";
export type Effect = "supports" | "weakens" | "context";

export interface Evidence {
  type: EvidenceType;
  effect: Effect;
  directness: "direct" | "indirect";
  /** The study or dataset it rests on. Ten articles about one study share it. */
  origin: string;
  /** Only for an official series: it measures the whole claim, not a part of it. */
  whole: boolean;
  regions: string[];
  incomeGroups: string[];
  /** The last day the data describes. */
  dataUntil: string;
  /** How often the source normally updates. */
  updateMonths: number;
}

export type Direction =
  "supported" | "against" | "mixed" | "not enough evidence";
export type Strength = "none" | "weak" | "medium" | "strong";
export interface Verdict {
  direction: Direction;
  strength: Strength;
  contested: boolean;
  stale: boolean;
}

const COUNTED: EvidenceType[] = ["official_series", "study", "survey"];
const ORDER: Strength[] = ["none", "weak", "medium", "strong"];

const counts = (e: Evidence): boolean =>
  COUNTED.includes(e.type) &&
  e.directness === "direct" &&
  e.effect !== "context";

function addMonths(day: string, months: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** Two regions and two income groups. A figure for the whole world covers both. */
function reachesTheWorld(items: Evidence[]): boolean {
  const regions = new Set(items.flatMap((e) => e.regions));
  const incomes = new Set(items.flatMap((e) => e.incomeGroups));
  return (
    regions.has("World") ||
    (regions.size > 1 && (incomes.size > 1 || incomes.has("all")))
  );
}

/** How strong one side is, taken alone. */
function side(items: Evidence[], world: boolean): Strength {
  const origins = new Set(items.map((e) => e.origin)).size;
  if (origins === 0) return "none";
  const methods = new Set(items.map((e) => e.type)).size;
  const official = items.some((e) => e.type === "official_series" && e.whole);
  const strong = (origins >= 3 && methods >= 2) || (official && origins >= 2);
  if (strong) return world && !reachesTheWorld(items) ? "medium" : "strong";
  return origins >= 2 || official ? "medium" : "weak";
}

/**
 * The evidence rule. docs/evidence-rule.md says the same in plain words.
 * `today` is passed in, so the same records always give the same answer.
 */
export function verdict(
  evidence: Evidence[],
  claim: { world: boolean; lastChecked: string },
  today: string,
): Verdict {
  const counted = evidence.filter(counts);
  const pro = side(
    counted.filter((e) => e.effect === "supports"),
    claim.world,
  );
  const con = side(
    counted.filter((e) => e.effect === "weakens"),
    claim.world,
  );
  const contested = pro !== "none" && con !== "none";
  const direction: Direction = contested
    ? "mixed"
    : pro !== "none"
      ? "supported"
      : con !== "none"
        ? "against"
        : "not enough evidence";
  const old = (e: Evidence): boolean =>
    addMonths(e.dataUntil, e.updateMonths + 12) < today;
  return {
    direction,
    strength: ORDER[Math.max(ORDER.indexOf(pro), ORDER.indexOf(con))] ?? "none",
    contested,
    stale:
      addMonths(claim.lastChecked, 6) < today ||
      (counted.length > 0 && counted.every(old)),
  };
}
