/**
 * Tells the page around a lens what somebody did, so that whoever hosts the lenses can count it. By itself it sends
 * nothing: it raises an event on the page, and if nobody listens, that is all.
 * docs/counting.md has the list, and what is never told. Change both together.
 */
export const HEARD = "open-futures";

/** What somebody can do in each lens, and what it takes to see all that a lens is about. */
const LENSES = {
  index: { steps: [], end: {} },
  "futures-wheel": {
    steps: ["drop", "first ring", "second ring", "third ring", "meeting"],
    end: { meeting: 1 },
  },
  "futures-cone": {
    steps: [
      "light moved",
      "future: light",
      "future: edge",
      "light off",
      "future: dark",
    ],
    end: { "future: dark": 1 },
  },
  backcasting: {
    steps: ["future", "lamp", "warning", "today"],
    end: { today: 1 },
  },
  "futures-triangle": {
    steps: ["rope", "ring"],
    end: { rope: 3, ring: 1 },
  },
  "three-horizons": {
    steps: ["light read", "second horizon", "third horizon"],
    end: { "third horizon": 1 },
  },
  "causal-layers": {
    steps: [
      "surface",
      "systems",
      "ways of seeing",
      "story",
      "other story",
      "new headline",
    ],
    end: { "new headline": 1 },
  },
} as const;
type Place = keyof typeof LENSES;
export type Step = (typeof LENSES)[Place]["steps"][number];
const OPTIONS = [
  "text",
  "English",
  "Portuguese",
  "sound",
  "print",
  "guide",
] as const;
export type Option = (typeof OPTIONS)[number];

const placeOf = (path: string): Place =>
  (Object.keys(LENSES) as Place[]).find((l) => path.includes(`/${l}/`)) ??
  "index";
const english = (): boolean => document.documentElement.lang !== "pt-BR";

function tell(name: string, values: Record<string, string | number> = {}) {
  const detail = {
    name,
    values: {
      lens: placeOf(location.pathname),
      lens_language: english() ? "English" : "Portuguese",
      lens_view: document.body.classList.contains("reading")
        ? "text"
        : "picture",
      ...values,
    },
  };
  document.dispatchEvent(new CustomEvent(HEARD, { detail }));
}
/** Nothing that goes wrong here may reach a lens. */
function safely(what: () => void): void {
  try {
    what();
  } catch {
    // Then it isn't counted.
  }
}

/** Where somebody was before. Another site is never named. */
function cameFrom(): string {
  if (!document.referrer) return "elsewhere";
  const { origin, pathname } = new URL(document.referrer);
  if (origin !== location.origin) return "elsewhere";
  if (placeOf(pathname) !== "index") return "a lens";
  const folder = (path: string): string => path.replace(/[^/]*$/, "");
  const here = folder(location.pathname);
  const index = placeOf(here) === "index" ? here : here.replace(/[^/]+\/$/, "");
  return folder(pathname) === index ? "the index" : "this site";
}
let begun = false;
/** The lens is on the page, as a picture or as text. */
export function opened(): void {
  if (begun) return;
  begun = true;
  safely(() => {
    tell("lens_open", { came: cameFrom() });
  });
}

const seen = new Map<string, Set<string>>();
let number = 0;
let complete = false;
/**
 * Somebody took a step in a lens. `which` tells two things of the same kind apart, so that each one counts once in a
 * visit. It stays here and is never told.
 */
export function reached(what: Step, which = ""): void {
  opened();
  safely(() => {
    const { steps, end } = LENSES[placeOf(location.pathname)];
    const at = (steps as readonly string[]).indexOf(what);
    const before = seen.get(what) ?? new Set();
    if (at < 0 || before.has(which)) return;
    seen.set(what, before.add(which));
    tell("lens_step", {
      step: `${String(at + 1)}. ${what}`,
      step_number: ++number,
    });
    if (
      complete ||
      !Object.entries(end).every(([w, n]) => (seen.get(w)?.size ?? 0) >= n)
    )
      return;
    complete = true;
    tell("lens_complete");
  });
}

/** Somebody used something that a lens offers next to its picture. */
export function option(what: Option): void {
  opened();
  safely(() => {
    if (OPTIONS.includes(what)) tell("lens_option", { option: what });
  });
}

/** The options at the top and the links to the signals are the same in every lens, so one ear is enough for all. */
function hear(e: Event): void {
  const at = e.target;
  if (!(at instanceof Element)) return;
  const face = at.closest("#top button")?.querySelector("[data-icon]");
  const icon = face?.getAttribute("data-icon");
  if (icon === "text") option("text");
  if (icon === "help") option("guide");
  if (icon === "soundOff") option("sound");
  if (icon === "language") option(english() ? "Portuguese" : "English");
  if (at.closest(".signals a, .known a")) tell("lens_signal_click");
}
safely(() => {
  document.addEventListener(
    "click",
    (e) => {
      safely(() => {
        hear(e);
      });
    },
    true,
  );
});
