export type Lang = "en" | "pt-BR";
export type Words = Record<Lang, string>;

const KEY = "open-futures-lang";
/** What the reader chose before, or else what the browser speaks. */
export function firstLang(): Lang {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept === "en" || kept === "pt-BR") return kept;
  } catch {
    // Some browsers refuse to remember. Then we only guess.
  }
  return navigator.language.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}
export function keepLang(l: Lang): void {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // Nothing is lost: the page still changes.
  }
}
