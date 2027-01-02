import "./guide.css";
import { el } from "./dom";
import { SAYS } from "./evidence";
import type { Lang } from "./lang";
import { face } from "./options";
import { ways } from "./ways";

export interface Guide {
  /** What somebody can do here, in the order in which they would do it. */
  steps: string[];
  /** What a thing in the drawing means: the thing itself, and its meaning. */
  keys?: [drawing: Node, meaning: string][];
  /** Who made the method, and where we changed it. It stays folded until somebody asks. */
  method: (Node | string)[][];
  usedAi: boolean;
}

/** A piece of line, as on the cards. */
export const line = (kind: "solid" | "broken" | "double"): HTMLElement =>
  el("i", { class: `key-line ${kind}` });

/**
 * The option "How to read" at the top of every lens. A lens opens with its question and one sentence, and everything else
 * that explains it is here. `what` is asked each time, because the language can change.
 */
export function guide(lang: Lang, what: () => Guide): HTMLElement {
  const w = SAYS[lang];
  return el(
    "button",
    {
      type: "button",
      id: "guide",
      "aria-haspopup": "dialog",
      click: () => {
        open(lang, what());
      },
    },
    ...face("help", w.guide),
  );
}

function open(lang: Lang, g: Guide): void {
  const w = SAYS[lang];
  const keys: [Node, string][] = [
    ...(g.keys ?? []),
    [line("solid"), w.solid],
    [line("broken"), w.broken],
  ];
  // A site that hosts the lenses can name its privacy page, as docs/counting.md asks of a site that counts.
  const policy = document
    .querySelector('link[rel="privacy-policy"]')
    ?.getAttribute("href");
  const sheet = el(
    "dialog",
    { class: "guide", "aria-labelledby": "guide-title" },
    ways(el("h2", { id: "guide-title" }, w.guide), {
      icon: "close",
      name: w.shut,
      act: () => {
        sheet.close();
      },
    }),
    el(
      "div",
      { class: "inside" },
      el("ol", {}, ...g.steps.map((s) => el("li", {}, s))),
      el(
        "dl",
        {},
        ...keys.flatMap(([drawing, meaning]) => [
          el("dt", { "aria-hidden": "true" }, drawing),
          el("dd", {}, meaning),
        ]),
      ),
      el("p", {}, `${w.signal} ${w.sure}`),
      el(
        "details",
        {},
        el("summary", {}, w.behind),
        ...g.method.map((m) => el("p", {}, ...m)),
      ),
      el(
        "p",
        { class: "made" },
        g.usedAi && w.made,
        policy && " ",
        policy && el("a", { href: policy }, w.privacy),
      ),
    ),
  );
  // A touch next to it closes it too.
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) sheet.close();
  });
  // The keys and the wheel belong to it while it is open, and not to the drawing behind it.
  for (const what of ["keydown", "wheel", "pointerdown", "pointermove"])
    sheet.addEventListener(what, (e) => {
      e.stopPropagation();
    });
  sheet.addEventListener("close", () => {
    sheet.remove();
  });
  document.body.append(sheet);
  sheet.showModal();
}
