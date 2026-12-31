import type { Lang } from "../shared/lang";
import { wheel } from "./data";
import { PALETTE, type Pond } from "./pond";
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
  const art = { w: W - EDGE * 2, h: 900 };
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
  y += 10;
  const steps = pond.opened.flatMap(
    (id) => pond.spots.get(id)?.item.short[lang] ?? [],
  );
  const way = lines(c, steps.join("  /  "), art.w);
  const room = 5;
  way.slice(0, room).forEach((l, i) => {
    c.fillText(i === room - 1 && way.length > room ? `${l} …` : l, EDGE, y);
    y += 36;
  });
  c.fillStyle = "#565b61";
  c.font = '400 23px "Karla Variable", sans-serif';
  c.fillText(w.imagined, EDGE, H - EDGE - 50);
  c.fillText(
    "Open Futures, github.com/carlbberg/open-futures",
    EDGE,
    H - EDGE - 20,
  );
  return page;
}
