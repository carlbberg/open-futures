import type { Lang } from "../shared/lang";
import { wheel } from "./data";
import { PALETTE, pairOf, type Pond } from "./pond";
import { Water, type Camera } from "./water";
import { WORDS } from "./words";

const W = 1080;
/** As tall as a post on a phone. Long words make the page taller, not the picture too small. */
const H = 1350;
const ART = { most: 800, least: 620 };
const EDGE = 64;

function lines(c: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  return [...out, line];
}

/** What the card says when somebody keeps the print. */
export interface Said {
  /** The drops before this one, or the two that met. */
  from: string[];
  title: string;
  text: string;
  imagined: boolean;
}

/** Lays paper on the water: the pattern as it is now, the words of the open card, and the other steps. */
export async function makePrint(
  pond: Pond,
  lang: Lang,
  said: Said,
): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const w = WORDS[lang];
  const page = document.createElement("canvas");
  const c = page.getContext("2d");
  if (!c) throw new Error("no canvas");
  const width = W - EDGE * 2;
  const FONT = {
    path: '500 25px "Karla Variable", sans-serif',
    title: '50px "Young Serif", serif',
    text: '400 30px "Karla Variable", sans-serif',
    step: '500 24px "Karla Variable", sans-serif',
    small: '400 22px "Karla Variable", sans-serif',
  };
  const split = (font: string, words: string): string[] => {
    c.font = font;
    return words ? lines(c, words, width) : [];
  };
  const path = split(
    FONT.path,
    [wheel.question[lang], ...said.from].join("  \u203a  "),
  );
  const title = split(FONT.title, said.title);
  const text = split(FONT.text, said.text);
  // What else was opened. What the words above already name isn't said again.
  const named = new Set([said.title, ...said.from]);
  const steps = [
    ...pond.opened.flatMap((id) => pond.spots.get(id)?.item ?? []),
    ...wheel.together
      .filter((t) =>
        pond.meetings.has(pairOf(t.stones[0] ?? "", t.stones[1] ?? "")),
      )
      .map((t) => ({ short: t.short, prediction: null })),
  ].filter((s) => !named.has(s.short[lang]));
  const small = [
    w.imagined,
    ...(wheel.used_ai ? [w.made] : []),
    `Open Futures${wheel.draft ? ` (${w.draft.toLowerCase()})` : ""}, github.com/carlbberg/open-futures`,
  ];
  // Where a row of steps would break, so that the page has room for it.
  const [row, rows, gap] = [42, 3, 28];
  c.font = FONT.step;
  let [x, line] = [EDGE, 0];
  const places: { words: string; x: number; line: number; solid: boolean }[] =
    [];
  for (const [i, s] of steps.entries()) {
    const words = s.short[lang];
    const wide = c.measureText(words).width;
    const more = `+ ${String(steps.length - i)}`;
    if (x > EDGE && x + wide > W - EDGE) [x, line] = [EDGE, line + 1];
    const last = line === rows - 1 && i < steps.length - 1;
    if (last && x + wide + gap + c.measureText(more).width > W - EDGE) {
      places.push({ words: more, x, line, solid: true });
      break;
    }
    places.push({ words, x, line, solid: Boolean(s.prediction) });
    x += wide + gap;
  }
  const below =
    32 +
    path.length * 34 +
    34 +
    title.length * 58 +
    12 +
    text.length * 42 +
    (places.length > 0 ? 26 + 36 + (line + 1) * row : 0) +
    30 +
    small.length * 29;
  const art = {
    w: width,
    h: Math.max(ART.least, Math.min(ART.most, H - EDGE * 2 + 16 - below)),
  };
  const high = Math.max(H, EDGE * 2 - 16 + art.h + below);
  const at = pond.opened.flatMap((id) => {
    const s = pond.spots.get(id);
    return s ? [{ ...pond.at(s), r: s.reach * 1.5 }] : [];
  });
  const xs = at.flatMap((p) => [p.x - p.r, p.x + p.r]);
  const ys = at.flatMap((p) => [p.y - p.r, p.y + p.r]);
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const cam: Camera = {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    zoom: Math.min(art.w / (x1 - x0), art.h / (y1 - y0)),
  };
  const sheet = document.createElement("canvas");
  [sheet.width, sheet.height] = [art.w, art.h];
  const water = new Water(sheet, PALETTE, true);
  water.drawInk(pond.ops, cam, Infinity, 1, true);
  water.drawSurface([], cam, 0, true);

  [page.width, page.height] = [W, high];
  c.fillStyle = "#fffdf8";
  c.fillRect(0, 0, W, high);
  c.drawImage(sheet, EDGE, EDGE);
  water.free();

  const [ink, soft] = ["#17181d", "#565b61"];
  c.textBaseline = "top";
  let y = EDGE + art.h + 32;
  const write = (
    font: string,
    color: string,
    step: number,
    all: string[],
  ): void => {
    c.font = font;
    c.fillStyle = color;
    for (const l of all) {
      c.fillText(l, EDGE, y);
      y += step;
    }
  };
  /** Solid for a prediction, broken for what we imagined, as on the card. */
  const rule = (
    from: number,
    to: number,
    solid: boolean,
    thick: number,
  ): void => {
    c.strokeStyle = ink;
    c.lineWidth = thick;
    c.setLineDash(solid ? [] : [thick * 3, thick * 2.4]);
    c.beginPath();
    c.moveTo(from, y);
    c.lineTo(to, y);
    c.stroke();
  };
  write(FONT.path, soft, 34, path);
  y += 12;
  rule(EDGE, EDGE + 88, !said.imagined, 5);
  y += 22;
  write(FONT.title, ink, 58, title);
  y += 12;
  write(FONT.text, ink, 42, text);
  if (places.length > 0) {
    y += 26;
    write(FONT.step, soft, 36, [w.steps]);
    const top = y;
    c.font = FONT.step;
    for (const p of places) {
      y = top + p.line * row;
      c.fillStyle = ink;
      c.fillText(p.words, p.x, y);
      const wide = c.measureText(p.words).width;
      y += 30;
      if (!p.words.startsWith("+ ")) rule(p.x, p.x + wide, p.solid, 2.2);
    }
  }
  y = high - EDGE + 8 - small.length * 29;
  write(FONT.small, soft, 29, small);
  return page;
}
