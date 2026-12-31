import type { Lang } from "../shared/lang";
import { wheel } from "./data";
import { PALETTE, pairOf, type Pond } from "./pond";
import { Water, type Camera } from "./water";
import { WORDS } from "./words";

const W = 1080;
const H = 1350;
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

/** Lays paper on the water: the pattern as it is now, and the steps that made it. */
export async function makePrint(
  pond: Pond,
  lang: Lang,
): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const w = WORDS[lang];
  const art = { w: W - EDGE * 2, h: 800 };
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

  const page = document.createElement("canvas");
  [page.width, page.height] = [W, H];
  const c = page.getContext("2d");
  if (!c) throw new Error("no canvas");
  c.fillStyle = "#fffdf8";
  c.fillRect(0, 0, W, H);
  c.drawImage(sheet, EDGE, EDGE);
  water.free();

  c.fillStyle = "#17181d";
  c.textBaseline = "top";
  c.font = '44px "Young Serif", serif';
  let y = EDGE + art.h + 34;
  for (const l of lines(c, wheel.question[lang], art.w)) {
    c.fillText(l, EDGE, y);
    y += 52;
  }
  c.font = '500 27px "Karla Variable", sans-serif';
  y += 6;
  // The steps, in order. The line under each one says where it comes from.
  const steps = [
    ...pond.opened.flatMap((id) => pond.spots.get(id)?.item ?? []),
    ...wheel.together
      .filter((t) =>
        pond.meetings.has(pairOf(t.stones[0] ?? "", t.stones[1] ?? "")),
      )
      .map((t) => ({ short: t.short, prediction: null })),
  ];
  const [row, rows, gap] = [46, 4, 30];
  let [x, line] = [EDGE, 0];
  c.lineWidth = 2.5;
  c.strokeStyle = c.fillStyle;
  for (const [i, s] of steps.entries()) {
    const words = s.short[lang];
    const wide = c.measureText(words).width;
    const more = `+ ${String(steps.length - i)}`;
    if (x + wide > W - EDGE) [x, line] = [EDGE, line + 1];
    const last = line === rows - 1 && i < steps.length - 1;
    if (last && x + wide + gap + c.measureText(more).width > W - EDGE) {
      c.fillText(more, x, y + line * row);
      break;
    }
    c.fillText(words, x, y + line * row);
    c.setLineDash(s.prediction ? [] : [7, 6]);
    c.beginPath();
    c.moveTo(x, y + line * row + 33);
    c.lineTo(x + wide, y + line * row + 33);
    c.stroke();
    x += wide + gap;
  }
  c.fillStyle = "#565b61";
  c.font = '400 23px "Karla Variable", sans-serif';
  const small = [
    w.imagined,
    ...(wheel.used_ai ? [w.made] : []),
    `Open Futures${wheel.draft ? ` (${w.draft.toLowerCase()})` : ""}, github.com/carlbberg/open-futures`,
  ];
  small.forEach((l, i) => {
    c.fillText(l, EDGE, H - EDGE + 8 - (small.length - i) * 30);
  });
  return page;
}
