import { describe, expect, it } from "vitest";
import {
  cardWarnings,
  lensPages,
  lensProblems,
  lensRelease,
  lensWarnings,
  loadLenses,
  seenNow,
} from "./lens.js";
import {
  futuresWheel,
  type Wheel,
  type WheelEdition,
} from "./methods/futures-wheel.js";
import { load } from "./records.js";
import { release } from "./release.js";

const now = release(load("."));
/** Every prediction is there, so a withdrawal of the weekly loop can't break these tests. */
const out = structuredClone(now);
for (const p of out.predictions) p.status = "draft";
const all = loadLenses(".", now).find((w) => w.lens.id === "futures-wheel") as
  Wheel | undefined;
const first = all?.editions[0];
if (!all || !first) throw new Error("no lens to test with");
const real: Wheel = { lens: all.lens, editions: [first] };
const copy = (): Wheel => structuredClone(real);
const newest = (w: Wheel): WheelEdition => {
  const e = w.editions.at(-1);
  if (!e) throw new Error("no edition");
  return e;
};
/** The records with one prediction withdrawn, as the weekly loop could do. */
const without = (id: string) => {
  const r = structuredClone(out);
  for (const p of r.predictions) if (p.id === id) p.status = "withdrawn";
  return r;
};
const ids = (items: { id: string; next: unknown[] }[]): string[] =>
  items.flatMap((x) => [x.id, ...ids(x.next as typeof items)]);

describe("the cards", () => {
  const cards = all.cards ?? {};
  const [id, card] = Object.entries(cards)[0] ?? [];
  if (!id || !card) throw new Error("no card to test with");

  it("rest on their signals, in both languages", () => {
    for (const [x, c] of Object.entries(cards))
      expect(cardWarnings(x, c, now)).toEqual([]);
  });

  it("are read again when a number has no source or a signal is gone", () => {
    const wrong = structuredClone(card);
    wrong.summary.en += " It was 98765.";
    wrong.signals.push("sig-19990101-none");
    const said = cardWarnings(id, wrong, now).join("\n");
    expect(said).toContain("none of its signals says 98765");
    expect(said).toContain("the two languages have different numbers");
    expect(said).toContain("sig-19990101-none is gone");
  });

  it("give a prediction one title and one summary in every lens", () => {
    const w = { ...copy(), cards: structuredClone(cards) };
    expect(lensProblems(w, now)).toEqual([]);
    const stone = newest(w).stones[0];
    if (!stone) throw new Error("no stone");
    expect(
      lensRelease(w, now, futuresWheel).stones[0]?.prediction?.summary,
    ).toEqual(cards[stone.prediction]?.summary);
    stone.short.en = "Another name";
    expect(lensProblems(w, now).join("\n")).toContain("isn't the title of");
    Reflect.deleteProperty(w.cards, stone.prediction);
    expect(lensProblems(w, now).join("\n")).toContain("has no card");
  });
});

describe("the futures wheel", () => {
  it("has no problems", () => {
    expect(lensProblems(all, now)).toEqual([]);
  });

  it("refuses what the drawing or the records can't hold", () => {
    const cases: [string, (e: WheelEdition) => void][] = [
      [
        "unknown prediction nobody-said-this",
        (e) => {
          if (e.stones[0]) e.stones[0].prediction = "nobody-said-this";
        },
      ],
      [
        "won't fit",
        (e) => {
          if (e.stones[0]) e.stones[0].short.en = "x".repeat(60);
        },
      ],
      ["the drawing takes 4 to 6 stones", (e) => e.stones.splice(3)],
      ["the drawing takes 3 next to it", (e) => e.stones[0]?.next.pop()],
      ["needs exactly one text", (e) => e.together.pop()],
      [
        "the picture has no whale",
        (e) => {
          if (e.stones[0]) e.stones[0].thing = "whale";
        },
      ],
      [
        "two stones with one laptop",
        (e) => {
          if (e.stones[0]) e.stones[0].thing = "laptop";
        },
      ],
      [
        "is used twice",
        (e) => {
          const [a, b] = e.stones;
          if (a && b) b.id = a.id;
        },
      ],
      [
        "an approval needs both",
        (e) => {
          e.approved_by = "Somebody";
          e.approved_on = null;
        },
      ],
    ];
    for (const [says, spoil] of cases) {
      const w = copy();
      spoil(newest(w));
      expect(lensProblems(w, out).join("\n")).toContain(says);
    }
  });

  it("takes the words and the level of a prediction from the records", () => {
    const r = structuredClone(out);
    const id = newest(real).stones[0]?.prediction;
    const p = r.predictions.find((x) => x.id === id);
    if (!p) throw new Error("no prediction");
    p.level = "plausible";
    p.statement.en = "New words.";
    const [stone] = lensRelease(real, r, futuresWheel).stones;
    expect(stone?.prediction?.level).toBe("plausible");
    expect(stone?.says.en).toBe("New words.");
    expect(lensWarnings(real, r).join()).toContain(`read again, ${p.id}`);
  });

  it("drops a withdrawn prediction with all that follows, and doesn't stop the build", () => {
    const r = without("few-relatives-to-care");
    expect(lensProblems(real, r)).toEqual([]);
    const left = ids(lensRelease(real, r, futuresWheel).stones);
    expect(left).toContain("older-world");
    for (const gone of [
      "fewer-relatives",
      "robot-for-company",
      "inherit-a-robot",
    ])
      expect(left).not.toContain(gone);
    expect(lensWarnings(real, r).join("\n")).toContain(
      "older-world: only 2 next to it",
    );
  });

  it("drops the meetings of a stone that is gone", () => {
    const r = without("many-more-older-people");
    const d = lensRelease(real, r, futuresWheel);
    expect(d.stones).toHaveLength(real.lens.limits.stones[1] - 1);
    expect(d.together.some((t) => t.stones.includes("older-world"))).toBe(
      false,
    );
  });

  it("shows only what a person or two AIs checked, and counts the rest", () => {
    const r = structuredClone(out);
    const p = "fewer-first-jobs";
    const seen = () =>
      lensRelease(real, r, futuresWheel).stones.find(
        (s) => s.prediction?.id === p,
      )?.prediction?.evidence;
    const fact = r.signals.find((s) =>
      s.predictions.some((l) => l.id === p && l.effect === "supports"),
    );
    if (!fact) throw new Error("no fact to test with");
    for (const s of r.signals) s.checked = "nobody";
    const before = seen();
    expect(before?.shown.map((s) => s.id)).not.toContain(fact.id);
    fact.checked = "two AIs";
    const after = seen();
    expect(after?.shown[0]?.id).toBe(fact.id);
    expect(after?.waiting).toBe((before?.waiting ?? 0) - 1);
  });

  it("never leaves out the only fact that points the other way", () => {
    const r = structuredClone(out);
    const p = "fewer-first-jobs";
    const facts = r.signals.slice(0, real.lens.limits.facts + 1);
    for (const s of [...r.signals, ...r.quotes])
      s.predictions = s.predictions.filter((l) => l.id !== p);
    facts.forEach((s, i) => {
      s.checked = "two AIs";
      s.predictions = [
        { id: p, effect: i === 0 ? "weakens" : "supports" },
      ] as typeof s.predictions;
    });
    const seen = lensRelease(real, r, futuresWheel).stones.find(
      (s) => s.prediction?.id === p,
    )?.prediction?.evidence;
    expect(seen?.shown).toHaveLength(real.lens.limits.facts);
    expect(seen?.checked).toBe(facts.length);
    expect(seen?.shown.map((s) => s.effect)).toContain("weakens");
  });

  it("goes on when a record with a translated title is withdrawn", () => {
    const w = copy();
    newest(w).titles["sig-19990101-gone"] = "Um registro que saiu";
    expect(lensProblems(w, out)).toEqual([]);
    expect(lensWarnings(w, out).join()).toContain("sig-19990101-gone");
  });

  it("is a draft until a person approves it", () => {
    const w = copy();
    newest(w).approved_by = null;
    expect(lensRelease(w, { ...out, draft: false }).draft).toBe(true);
  });

  it("notes how each prediction stood", () => {
    const e = newest(real);
    expect(Object.keys(seenNow(e, out))).toEqual(Object.keys(e.seen));
  });

  it("writes a page that no text can turn into a link or HTML", () => {
    const w = copy();
    const [s] = newest(w).stones;
    if (s) s.question.en = "<img src=x> [click](https://example.org)";
    const page = lensPages([w], out).get("pages/lenses/futures-wheel.md");
    expect(page).toContain("\\<img src=x\\> \\[click\\](https://example.org)");
    expect(page).toContain("not evidence");
  });
});
