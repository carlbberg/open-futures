import { describe, expect, it } from "vitest";
import {
  lensPages,
  lensProblems,
  lensRelease,
  lensWarnings,
  loadLenses,
} from "../lens.js";
import { load } from "../records.js";
import { release } from "../release.js";
import {
  FORCES,
  futuresTriangle,
  type Question,
  type Strand,
  type Triangle,
  type TriangleEdition,
} from "./futures-triangle.js";

const now = release(load("."));
/** Every prediction is there, so a withdrawal of the weekly loop can't break these tests. */
const out = structuredClone(now);
for (const p of out.predictions) p.status = "draft";
const all = loadLenses(".", now).find(
  (w) => w.lens.id === "futures-triangle",
) as Triangle | undefined;
const last = all?.editions.at(-1);
if (!all || !last) throw new Error("no lens to test with");
const kept: Triangle = { lens: all.lens, editions: [last] };

const copy = (): Triangle => structuredClone(kept);
const edition = (w: Triangle): TriangleEdition => {
  const e = w.editions.at(-1);
  if (!e) throw new Error("no edition");
  return e;
};
const drawn = (w: Triangle, r: typeof out) =>
  lensRelease(w, r, futuresTriangle);
const strands = (q: Question): Strand[] => FORCES.flatMap((f) => q[f].strands);
const strandsShown = (id: string): number => {
  const q = drawn(kept, out).questions.find((x) => x.id === id);
  return q ? FORCES.flatMap((f) => q[f].strands).length : 0;
};
const bySignal = () => {
  for (const q of edition(kept).questions)
    for (const f of FORCES)
      for (const s of q[f].strands)
        if (s.signal) return { q: q.id, f, s, signal: s.signal };
  throw new Error("no record to test with");
};

describe("the futures triangle", () => {
  it("has no problems, and says so in both languages", () => {
    expect(lensProblems(all, now)).toEqual([]);
    for (const q of edition(kept).questions)
      for (const s of strands(q))
        for (const w of [s.short, s.because, ...(s.says ? [s.says] : [])]) {
          expect(w.en).not.toBe(w["pt-BR"]);
          expect(w.en + w["pt-BR"]).not.toMatch(/—|–/);
        }
  });

  it("never lets a sentence that we imagined sound certain", () => {
    const soft = /\b(could|may|might|some)\b/i;
    const softPt =
      /\b(poderia|poderiam|pode|podem|talvez|alguns|algumas|algum)\b/i;
    for (const q of edition(kept).questions) {
      const own = [
        ...strands(q).flatMap((s) => s.says ?? []),
        ...FORCES.map((f) => q[f].wins),
      ];
      for (const w of own) {
        expect(w.en).toMatch(soft);
        expect(w["pt-BR"]).toMatch(softPt);
        expect(w.en + w["pt-BR"]).not.toMatch(/\d/);
      }
    }
  });

  it("gives no force a weight, a count or a score", () => {
    const text = JSON.stringify(drawn(kept, out).questions);
    expect(text).not.toMatch(/"(score|strength|share|percent)"/);
  });

  it("shows a record only after two AIs or a person checked it, and counts it until then", () => {
    const { q, f, s, signal } = bySignal();
    const r = structuredClone(out);
    const record = [...r.signals, ...r.quotes].find((x) => x.id === signal);
    if (!record) throw new Error("no record");
    const rope = () => {
      const it = drawn(kept, r).questions.find((x) => x.id === q)?.[f];
      if (!it) throw new Error("no rope");
      return it;
    };
    record.checked = "one AI";
    const before = rope();
    expect(before.strands.map((x) => x.id)).not.toContain(s.id);
    record.checked = "two AIs";
    for (const l of record.predictions) if (l.id === s.of) l.effect = "context";
    const after = rope();
    const shown = after.strands.find((x) => x.id === s.id);
    expect(after.waiting).toBe(before.waiting - 1);
    // Its title comes from the records, and nobody copied it into the edition.
    expect(shown?.record?.title.en).toBe(record.title);
    record.title = "New words.";
    expect(rope().strands.find((x) => x.id === s.id)?.record?.title.en).toBe(
      "New words.",
    );
  });

  it("never shows an unchecked record anywhere", () => {
    const r = structuredClone(out);
    for (const s of [...r.signals, ...r.quotes]) s.checked = "nobody";
    const d = drawn(kept, r);
    expect(JSON.stringify(d.questions)).not.toContain("sig-");
    // There is still something to read on each rope.
    for (const q of d.questions)
      for (const f of FORCES) expect(q[f].strands.length).toBeGreaterThan(0);
  });

  it("takes a fact off a rope when the records turn it around", () => {
    const r = structuredClone(out);
    const q = edition(kept).questions.find((x) =>
      x.push.strands.some((s) => s.signal),
    );
    const s = q?.push.strands.find((x) => x.signal);
    const record = r.signals.find((x) => x.id === s?.signal);
    if (!q || !s || !record) throw new Error("no fact that pushes");
    record.checked = "a person";
    for (const l of record.predictions) l.effect = "weakens";
    const rope = drawn(kept, r).questions.find((x) => x.id === q.id)?.push;
    expect(rope?.strands.map((x) => x.id)).not.toContain(s.id);
    expect(rope?.lost).toEqual([s.id]);
    expect(lensWarnings(kept, r).join("\n")).toContain(`${s.id}: left out`);
  });

  it("goes on without a record that is gone", () => {
    const { q, f, s, signal } = bySignal();
    const r = structuredClone(out);
    for (const p of r.predictions) {
      p.signals = p.signals.filter((x) => x !== signal);
      p.quotes = p.quotes.filter((x) => x !== signal);
    }
    for (const x of [...r.signals, ...r.quotes])
      if (x.id === signal) x.predictions = [];
    expect(lensProblems(kept, r)).toEqual([]);
    const rope = drawn(kept, r).questions.find((x) => x.id === q)?.[f];
    expect(rope?.lost).toContain(s.id);
  });

  it("drops a question with its prediction, and a strand alone", () => {
    const first = edition(kept).questions[0];
    const strand = strands(first as Question).find((s) => s.prediction);
    if (!first || !strand) throw new Error("no strand to test with");
    const without = (id: string | undefined) => {
      const r = structuredClone(out);
      for (const p of r.predictions) if (p.id === id) p.status = "withdrawn";
      expect(lensProblems(kept, r)).toEqual([]);
      return drawn(kept, r);
    };
    const n = edition(kept).questions.length;
    expect(without(first.prediction).questions).toHaveLength(n - 1);
    const d = without(strand.prediction);
    expect(d.questions).toHaveLength(n);
    const left = FORCES.flatMap((f) => d.questions[0]?.[f].strands ?? []);
    expect(left).toHaveLength(strandsShown(first.id) - 1);
    expect(left.map((s) => s.id)).not.toContain(strand.id);
  });

  it("takes the words and the level of a prediction from the records", () => {
    const r = structuredClone(out);
    const id = edition(kept).questions[0]?.prediction;
    const p = r.predictions.find((x) => x.id === id);
    if (!p) throw new Error("no prediction");
    p.level = "plausible";
    p.statement.en = "New words.";
    const [q] = drawn(kept, r).questions;
    expect(q?.prediction.level).toBe("plausible");
    expect(q?.says.en).toBe("New words.");
    expect(lensWarnings(kept, r).join()).toContain(`read again, ${p.id}`);
  });

  it("keeps the list under a prediction short, and never hides the only fact against it", () => {
    const r = structuredClone(out);
    const id = edition(kept).questions[0]?.prediction ?? "";
    const some = r.signals.slice(0, kept.lens.limits.shown + 2);
    for (const s of [...r.signals, ...r.quotes])
      s.predictions = s.predictions.filter((l) => l.id !== id);
    some.forEach((s, i) => {
      s.checked = "two AIs";
      s.predictions = [
        { id, effect: i === 0 ? "weakens" : "supports" },
      ] as typeof s.predictions;
    });
    const seen = drawn(kept, r).questions[0]?.prediction.evidence;
    expect(seen?.shown).toHaveLength(kept.lens.limits.shown);
    expect(seen?.checked).toBe(some.length);
    expect(seen?.shown.map((s) => s.effect)).toContain("weakens");
  });

  it("refuses what the drawing can't hold", () => {
    const cases: [string, (e: TriangleEdition) => void][] = [
      ["the drawing takes 4 to 6 questions", (e) => e.questions.splice(3)],
      [
        "a rope takes 2 to 4 strands",
        (e) => e.questions[0]?.push.strands.splice(1),
      ],
      [
        "every strand waits for a check",
        (e) => {
          const [q] = e.questions;
          if (q)
            q.push.strands = q.push.strands.map((s) => ({ ...s, signal: "x" }));
        },
      ],
      [
        "its own prediction can't pull on it",
        (e) => {
          const s = e.questions[0]?.push.strands.find((x) => x.prediction);
          if (s) s.prediction = e.questions[0]?.prediction ?? "";
        },
      ],
      [
        "has no title in Portuguese",
        (e) => {
          e.titles = {};
        },
      ],
      [
        "won't fit",
        (e) => {
          const [q] = e.questions;
          if (q) q.pull.wins.en = "x".repeat(200);
        },
      ],
      [
        "has a percentage",
        (e) => {
          const [q] = e.questions;
          if (q) q.pull.wins.en = "Some 40% could.";
        },
      ],
    ];
    for (const [says, spoil] of cases) {
      const w = copy();
      spoil(edition(w));
      expect(lensProblems(w, out).join("\n")).toContain(says);
    }
  });

  it("is a draft until a person approves it", () => {
    const w = copy();
    edition(w).approved_by = null;
    expect(lensRelease(w, { ...out, draft: false }).draft).toBe(true);
  });

  it("writes a page that no text can turn into a link or HTML", () => {
    const w = copy();
    const [q] = edition(w).questions;
    if (q) q.question.en = "<img src=x> [click](https://example.org)";
    const page = lensPages([w], out).get("pages/lenses/futures-triangle.md");
    expect(page).toContain("\\<img src=x\\> \\[click\\](https://example.org)");
    expect(page).toContain("not evidence");
  });
});
