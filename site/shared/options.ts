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
  down: "M12 5v14M6 13l6 6 6-6",
  next: "M5 12h14M13 6l6 6-6 6",
  /** An arrow into a tray: a file that somebody keeps. */
  save: "M12 4v11M7 10.5l5 5 5-5M4.5 16.5V20h15v-3.5",
  share: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 12v8h14v-8",
  /** An arrow that leaves its box: another site. */
  out: "M9 5H5v14h14v-4M13 4.5h6.5V11M19.5 4.5L11 13",
  want: "M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z",
  /** Two arrows that pass each other: one thing for another. */
  swap: "M4 8.5h14M14.5 5L18 8.5 14.5 12M20 15.5H6M9.5 12L6 15.5 9.5 19",
  lamp: "M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.2 1 2.1h5c0-.9.3-1.6 1-2.1A6 6 0 0 0 12 3z",
  dark: "M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z",
  ring: "M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  /** The mark of GitHub, only on links that lead there. It is filled, see options.css. */
  github:
    "M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.08 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3",
};
export type Icon = keyof typeof ICONS;
/** These lead on, so they stand after the words, where the eye goes next. */
const AFTER: Icon[] = ["next", "down", "out"];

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

/** The words of a button or a link, with the drawing that says what kind of thing it does. */
export const sign = (name: Icon, label: string): Node[] => {
  const all = [icon(name), el("span", {}, label)];
  return AFTER.includes(name) ? all.reverse() : all;
};
/** Something that somebody can do. Each one has a drawing. Only a list of names to pick from goes without. */
export const button = (
  name: Icon,
  label: string,
  act: () => void,
  kind = "",
  props: Record<string, string> = {},
): HTMLElement =>
  el(
    "button",
    { type: "button", ...props, class: `signed ${kind}`.trim(), click: act },
    ...sign(name, label),
  );
