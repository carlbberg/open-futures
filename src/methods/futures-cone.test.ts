import { describe, expect, it } from "vitest";
import {
  lensPages,
  lensProblems,
  lensRelease,
  lensWarnings,
  loadLenses,
  seenNow,
} from "../lens.js";
import { LEVELS } from "../level.js";
import { load } from "../records.js";
import { release } from "../release.js";
import {
  futuresCone,
  zoneOf,
  type Cone,
  type ConeEdition,
} from "./futures-cone.js";

const now = release(load("."));
/** Every prediction is there, so a withdrawal of the weekly loop can't break these tests. */
const out = structuredClone(now);
for (const p of out.predictions) p.status = "draft";
const all = loadLenses(".", now).find((w) => w.lens.id === "futures-cone") as
  Cone | undefined;
const first = all?.editions[0];
if (!all || !first) throw new Error("no lens to test with");
const real: Cone = { lens: all.lens, editions: [first] };
const spoilt = (how: (e: ConeEdition) => void): Cone => {
  const w = structuredClone(real);
  for (const e of w.editions) how(e);
  return w;
};
const futures = (r = out, w = real) => lensRelease(w, r, futuresCone).futures;
/** The records with one prediction changed, as the weekly loop could do. */
const changed = (
  id: string,
  how: (p: (typeof out.predictions)[number]) => void,
) => {
  const r = structuredClone(out);
  for (const p of r.predictions) if (p.id === id) how(p);
  return r;
};
const some = first.predictions[0]?.prediction ?? "";

describe("the futures cone", () => {
  it("has no problems", () => {
    expect(lensProblems(all, now)).toEqual([]);
  });

  it("puts a prediction where its level says, and nothing else", () => {
    expect(LEVELS.map((level) => zoneOf({ level }))).toEqual([
      "edge",
      "light",
      "light",
      "light",
      "light",
    ]);
    for (const level of LEVELS) {
      const f = futures(changed(some, (p) => (p.level = level))).find(
        (x) => x.prediction?.id === some,
      );
      expect(f?.prediction?.level).toBe(level);
      expect(f?.zone).toBe(level === "no signals yet" ? "edge" : "light");
    }
  });

  it("starts with the highest level, and ends with what we imagined", () => {
    const r = changed(
      first.predictions.at(-1)?.prediction ?? "",
      (p) => (p.level = "likely"),
    );
    const got = futures(r);
    expect(got[0]?.prediction?.level).toBe("likely");
    const at = got.map((f) =>
      f.prediction ? -LEVELS.indexOf(f.prediction.level) : 1,
    );
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("takes the words of a prediction from the records, and asks to read it again", () => {
    const r = changed(some, (p) => (p.statement.en = "New words."));
    expect(futures(r).find((f) => f.prediction?.id === some)?.says.en).toBe(
      "New words.",
    );
    expect(lensWarnings(real, r).join()).toContain(`read again, ${some}`);
  });

  it("lets a withdrawn prediction go, and doesn't stop the build", () => {
    let r = changed(some, (p) => (p.status = "withdrawn"));
    expect(lensProblems(real, r)).toEqual([]);
    expect(futures(r)).toHaveLength(futures().length - 1);
    expect(futures(r).some((f) => f.prediction?.id === some)).toBe(false);
    r = structuredClone(out);
    for (const p of r.predictions) p.status = "withdrawn";
    expect(futures(r).every((f) => f.zone === "dark")).toBe(true);
    expect(lensWarnings(real, r).join("\n")).toContain("only 0 predictions");
    expect(() => lensPages([real], r)).not.toThrow();
  });

  it("warns when a part of the light is empty or too full", () => {
    const r = structuredClone(out);
    for (const p of r.predictions) p.level = "no signals yet";
    expect(lensWarnings(real, r).join("\n")).toMatch(
      /nothing stands in the light[^]*more than 6/,
    );
  });

  it("never shows a fact that nobody has fully checked", () => {
    const r = structuredClone(out);
    for (const s of [...r.signals, ...r.quotes]) s.checked = "one AI";
    const about = futures(r).flatMap((f) => f.prediction ?? []);
    expect(about.flatMap((a) => a.evidence.shown)).toEqual([]);
    expect(about.some((a) => a.evidence.waiting > 0)).toBe(true);
    const fact = r.signals.find((s) =>
      s.predictions.some((l) => l.id === some && l.effect === "supports"),
    );
    if (!fact) throw new Error("no fact to test with");
    fact.checked = "two AIs";
    const one = futures(r).find((f) => f.prediction?.id === some)?.prediction;
    expect(one?.evidence.shown.map((s) => s.id)).toEqual([fact.id]);
  });

  it("marks what we imagined: no prediction, no level, no fact", () => {
    for (const f of futures())
      expect(f.prediction === null).toBe(f.zone === "dark");
    expect(futures().filter((f) => f.zone === "dark")).toHaveLength(
      first.imagined.length,
    );
  });

  it("refuses what the picture can't hold, and what sounds too sure", () => {
    const cases: [string, (e: ConeEdition) => void][] = [
      [
        "unknown prediction",
        (e) =>
          e.predictions.forEach((p) => (p.prediction = "nobody-said-this")),
      ],
      [
        "stands in two places",
        (e) => e.predictions.forEach((p) => (p.prediction = some)),
      ],
      ["the drawing takes 6 to 9 predictions", (e) => e.predictions.splice(5)],
      ["the drawing takes 4 to 5 imagined", (e) => e.imagined.splice(3)],
      [
        "two futures on one whale",
        (e) => e.imagined.forEach((i) => (i.thing = "whale")),
      ],
      [
        "two futures on one phone",
        (e) => e.predictions.forEach((p) => (p.thing = "phone")),
      ],
      [
        "the picture has no whale",
        (e) => e.predictions.forEach((p) => (p.thing = "whale")),
      ],
      [
        "the picture has no duck",
        (e) => e.imagined.forEach((i) => (i.thing = "duck")),
      ],
      [
        "a word like could or may",
        (e) =>
          e.imagined.forEach(
            (i) => (i.says.en = "Whales decide where ships go."),
          ),
      ],
      [
        "a word like could or may",
        (e) =>
          e.imagined.forEach(
            (i) => (i.says["pt-BR"] = "As baleias decidem tudo."),
          ),
      ],
      [
        "it has no source",
        (e) =>
          e.predictions.forEach((p) => (p.because.en = "By 2040 it is here.")),
      ],
      [
        "won't fit",
        (e) => e.predictions.forEach((p) => (p.short.en = "x".repeat(60))),
      ],
      ["an approval needs both", (e) => (e.approved_by = "Somebody")],
    ];
    for (const [says, how] of cases)
      expect(lensProblems(spoilt(how), out).join("\n")).toContain(says);
  });

  it("never writes a zone, a level or a count into the edition", () => {
    const { seen, titles, ...own } = first;
    expect(Object.keys(seen)).toEqual(Object.keys(seenNow(first, out)));
    expect(Object.keys(titles).length).toBeGreaterThan(0);
    for (const p of own.predictions)
      expect(Object.keys(p).sort()).toEqual([
        "because",
        "id",
        "prediction",
        "short",
        "thing",
      ]);
  });

  it("is a draft until a person approves it", () => {
    const w = spoilt((e) => (e.approved_by = null));
    expect(lensRelease(w, { ...out, draft: false }).draft).toBe(true);
  });

  it("writes a page that keeps ours apart, and that no text can turn into HTML", () => {
    const w = spoilt((e) => {
      for (const i of e.imagined) i.short.en = "<img src=x>";
    });
    const page = lensPages([w], out).get("pages/lenses/futures-cone.md") ?? "";
    expect(page).toContain("\\<img src=x\\>");
    expect(page).toContain("not evidence");
    const dark = page.split("## In the dark")[1] ?? "";
    expect(dark).not.toContain("../predictions/");
  });
});
