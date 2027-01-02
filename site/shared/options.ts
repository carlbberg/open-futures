import "./options.css";
import { el } from "./dom";

/** Line drawings on a grid of 24, in the colour of the words next to them. */
const ICONS = {
  /** Lines of text: everything to read. */
  text: "M5 6h14M5 10.5h14M5 15h14M5 19.5h8",
  /** A picture, for the way back to the drawing. */
  view: "M4 5.5h16v13H4zM4 15.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5h.01",
  /** A question mark in a circle: how to read this. */
  help: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM9.6 9.7a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.9M12 16.6h.01",
  /** A globe, for the other language. */
  language:
    "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c2.6 2.3 3.8 5.1 3.8 8.5s-1.2 6.2-3.8 8.5c-2.6-2.3-3.8-5.1-3.8-8.5s1.2-6.2 3.8-8.5z",
  soundOn:
    "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11",
  soundOff: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5",
  /** An arrow that goes round: start again. */
  again: "M5 12a7 7 0 1 0 2.3-5.2M5 4.5v4h4",
  close: "M6 6l12 12M18 6L6 18",
  back: "M19 12H5M11 6l-6 6 6 6",
  up: "M12 19V5M6 11l6-6 6 6",
};
export type Icon = keyof typeof ICONS;

/** Only the drawing. A screen reader needs a name next to it. */
export function icon(name: Icon): HTMLElement {
  const box = el("span", {
    class: "icon",
    "aria-hidden": "true",
    "data-icon": name,
  });
  box.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`;
  return box;
}

/**
 * What stands on an option at the top: an icon and its name. A small screen shows only the icon, and a screen reader
 * hears the name on every screen.
 */
export const face = (drawing: Icon, name: string): Node[] => [
  icon(drawing),
  el("span", { class: "name" }, name),
];
