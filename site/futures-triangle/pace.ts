/** How much of the loose fibres to draw, and how fine the picture is, from everything to the least. Fibres go first. */
const LEVELS = [
  { hair: 1, sharp: 1 },
  { hair: 0.35, sharp: 1 },
  { hair: 0.35, sharp: 0.8 },
  { hair: 0.2, sharp: 0.6 },
] as const;
/** A picture every 24 milliseconds still looks smooth. */
const SMOOTH = 0.024;
const LOOKS = 12;

/**
 * A slow phone gets a simpler picture while things move. A phone that saves power shows 30 pictures a second whatever
 * it has to draw, so when nothing gets faster, everything comes back.
 */
export class Pace {
  private at = 0;
  private sum = 0;
  private seen = 0;
  private skip = 0;
  private first = 0;
  private done = false;

  get level(): (typeof LEVELS)[number] {
    return LEVELS[this.at] ?? LEVELS[0];
  }
  /** Seconds since the picture before. */
  feed(gap: number): void {
    if (this.done || gap <= 0) return;
    // A page that was away for a moment says nothing about its speed.
    if (gap > 0.3) {
      this.sum = this.seen = 0;
      return;
    }
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    this.sum += gap;
    this.seen++;
    if (this.seen < LOOKS) return;
    const mean = this.sum / this.seen;
    this.sum = this.seen = 0;
    if (this.at === 0) this.first = mean;
    if (mean <= SMOOTH) return;
    if (this.at < LEVELS.length - 1) {
      this.at++;
      this.skip = 3;
      return;
    }
    this.done = true;
    if (mean > this.first * 0.88) this.at = 0;
  }
}
