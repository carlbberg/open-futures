/**
 * The first moments of a page. `site/arrive.ts` puts a small, soft picture of the place and a thin line into the page
 * itself, so there is something to see before any code is here. This file moves the line as the real pictures come,
 * and takes both away when the place is on the page.
 */
import { opened } from "./count";

const box = document.getElementById("arrive");
const line = box?.querySelector("i") ?? null;
let wanted = 0;
let here = 0;
let far = 0;

function move(to: number): void {
  if (!line) return;
  if (far === 0) {
    // Until now the line moved by itself. It goes on from where it is.
    far = new DOMMatrix(getComputedStyle(line).transform).a;
    line.style.animation = "none";
    line.style.transform = `scaleX(${String(far)})`;
    line.getBoundingClientRect();
  }
  // More pictures can be asked for later. The line never goes back.
  far = Math.max(far, to);
  line.style.transform = `scaleX(${String(far)})`;
}
const say = (): void => {
  move(0.2 + 0.75 * (here / Math.max(1, wanted)));
};

/** Counts something that the page waits for. */
export function coming<T>(what: Promise<T>): Promise<T> {
  if (document.body.classList.contains("arrived")) return what;
  wanted++;
  say();
  void what.then(
    () => {
      here++;
      say();
    },
    () => undefined,
  );
  return what;
}

/** The place is drawn, or it can't be. The soft picture stays below until the real one has faded in. */
export function arrived(): void {
  if (document.body.classList.contains("arrived")) return;
  document.body.classList.add("arrived");
  move(1);
  setTimeout(opened);
  setTimeout(() => box?.remove(), 2200);
}
