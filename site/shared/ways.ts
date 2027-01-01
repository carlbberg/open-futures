import "./ways.css";
import { el } from "./dom";
import { icon, type Icon } from "./options";

export interface Way {
  icon: Extract<Icon, "close" | "back" | "up">;
  /** What a screen reader says, and what a mouse shows: where it leads. */
  name: string;
  act: () => void;
}

/**
 * The top of a card: what it is, and at the right the ways out of it. To leave or to go back is never a button among
 * the things to do, which stand below the words.
 */
export const ways = (
  first: Node | null,
  ...all: (Way | false | null | undefined)[]
): HTMLElement =>
  el(
    "div",
    { class: "ways" },
    el("div", { class: "what" }, first),
    ...all.map(
      (w) =>
        w &&
        el(
          "button",
          {
            type: "button",
            class: "way-out",
            "aria-label": w.name,
            title: w.name,
            click: w.act,
          },
          icon(w.icon),
        ),
    ),
  );
