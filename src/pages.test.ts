import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lensPages, loadLenses } from "./lens.js";
import { predicts } from "./level.js";
import { outdated, pages, titleOf, writePages } from "./pages.js";
import { checkable, cited, load, predicting, type Records } from "./records.js";
import { release } from "./release.js";
import { weekPages } from "./week.js";

const all = (from: string): [Records, Map<string, string>] => {
  const r = load(from);
  const out = release(r);
  const lenses = lensPages(loadLenses(from, out), out);
  return [r, new Map([...pages(out), ...weekPages(r), ...lenses])];
};
const [records, made] = all(".");
const kept = records.predictions.filter((c) => c.status !== "withdrawn");
const keeps = (l: { id: string }): boolean => kept.some((c) => c.id === l.id);
const titleText = (s: string): string => `**[${s}]`;
const page = (id: string): string =>
  made.get(`pages/predictions/${id}.md`) ?? "";
const part = (body: string, title: string): string =>
  body.split(`## ${title}\n`)[1]?.split("\n## ")[0] ?? "";

describe("the pages", () => {
  it("match the records (if not, run npm run build and commit pages/)", () => {
    expect(outdated(".", all(".")[1])).toEqual([]);
  });

  it("show every prediction, its test and every signal and quote about it", () => {
    const index = made.get("pages/README.md") ?? "";
    for (const c of kept) {
      expect(index).toContain(`(<predictions/${c.id}.md>)`);
      const how = part(page(c.id), "How we would check this");
      expect(how).toContain("These numbers are ours, not the sources'.");
      expect(how).toContain("**It came true if:**");
      expect(how).toContain("**It's wrong if:**");
      expect(page(c.id)).toContain("**Level:**");
      expect(page(c.id)).toContain("**When could this be common?**");
    }
    for (const s of checkable(records).filter((x) => x.status !== "withdrawn"))
      for (const l of s.predictions.filter(keeps))
        expect(page(l.id)).toContain(`(<${s.url}>)`);
  });

  it("keep a short page for a withdrawn prediction, and leave it out of the list", () => {
    const dropped = records.predictions.filter((c) => !kept.includes(c));
    expect(dropped.length).toBeGreaterThan(0);
    const index = made.get("pages/README.md") ?? "";
    for (const c of dropped) {
      expect(page(c.id)).toContain("**This prediction was withdrawn.**");
      expect(index).not.toContain(c.id);
    }
    expect(index).toContain(
      `There are ${String(kept.length)} predictions here.`,
    );
  });

  it("give a link for every finding that isn't a signal, and say if it wasn't opened", () => {
    for (const c of kept) {
      const lines = page(c.id).split("\n");
      for (const n of c.not_counted) {
        const line = lines.find((l) => l.includes(`(<${n.url}>)`)) ?? "";
        expect(line.includes("not opened")).toBe(!n.opened);
      }
      expect(page(c.id)).toContain("**Last search for evidence:**");
    }
  });

  it("say what the publisher may gain beside each source", () => {
    expect(page("work-shared-by-law")).toContain(
      "SHRM (represents people who work in human resources), 2026-11-20",
    );
  });

  it("show every trend with its predictions, and a link for every fact in its text", () => {
    for (const t of records.trends) {
      const body = made.get(`pages/trends/${t.id}.md`) ?? "";
      expect(made.get("pages/README.md")).toContain(`(<trends/${t.id}.md>)`);
      expect(body).not.toMatch(/[{}]/);
      for (const { id } of t.predictions) {
        expect(body).toContain(`(<../predictions/${id}.md>)`);
        expect(page(id)).toContain(`(<../trends/${t.id}.md>)`);
      }
      for (const id of cited(Object.values(t.text).flat().join(" "))) {
        const s = records.signals.find((x) => x.id === id);
        expect(body).toContain(`(<${s?.url ?? "missing"}>)`);
      }
    }
  });

  it("only link to pages and records that exist", () => {
    for (const [file, body] of made)
      for (const [, to = ""] of body.matchAll(/\(<((?!https:)[^>]+)>\)/g))
        expect([file, made.has(join(file, "..", to))]).toEqual([file, true]);
  });

  it("keep quotes apart from facts, and never show one as evidence", () => {
    expect(records.quotes.length).toBeGreaterThan(0);
    for (const s of records.quotes.filter((x) => x.status !== "withdrawn"))
      for (const l of s.predictions.filter(keeps)) {
        const mine = part(
          page(l.id),
          predicts(s.type, l.effect)
            ? "Who predicts it"
            : "Others who talk about it",
        );
        expect(mine).toContain(titleText(s.title));
        expect(mine).toContain(`(<${s.url}>)`);
        expect(page(l.id).replace(mine, "")).not.toContain(titleText(s.title));
      }
  });

  it("say who predicts it, and that the sentence is ours", () => {
    for (const c of kept) {
      const who = part(page(c.id), "Who predicts it");
      const quoted = predicting(records, c.id).length > 0;
      expect(who.includes("is our wording")).toBe(quoted);
      expect(who.includes("_Compared with our sentence:_")).toBe(quoted);
      expect(who.includes("**Predicted by Open Futures,**")).toBe(!!c.ours);
    }
    expect(records.predictions.some((c) => c.ours)).toBe(true);
  });

  it("say when it could be common only when a source gives a year", () => {
    const r = structuredClone(records);
    const [c] = r.predictions.filter((x) => predicting(r, x.id).length > 1);
    if (!c) throw new Error("no prediction to test with");
    const mine = predicting(r, c.id);
    const body = (...years: (number | null)[]): string => {
      mine.forEach((q, i) => {
        q.by = years[i] ?? null;
      });
      return pages(release(r)).get(`pages/predictions/${c.id}.md`) ?? "";
    };
    expect(body()).toContain("No source gives a date.");
    expect(body(2035)).toContain("By 2035, say the sources");
    expect(body(2035, 2030)).toContain("Between 2030 and 2035.");
  });

  it("say when two quotes have the same origin", () => {
    const r = structuredClone(records);
    const [q] = r.quotes.filter((x) =>
      x.predictions.some((l) => predicts(x.type, l.effect)),
    );
    const [l] = q?.predictions ?? [];
    if (!q || !l) throw new Error("no quote to test with");
    r.quotes = r.quotes.filter(
      (x) => x === q || !x.predictions.some((y) => y.id === l.id),
    );
    const body = (): string =>
      pages(release(r)).get(`pages/predictions/${l.id}.md`) ?? "";
    expect(body()).not.toContain("**Same origin:**");
    r.quotes.push({ ...q, id: "sig-again", quote: "Other words" });
    expect(body()).toContain("one prediction, told twice");
    r.quotes.push({ ...q, id: "sig-other", origin_id: "another" });
    expect(body()).toContain("one prediction, told twice");
  });

  it("keep the old address of every page, with a link to the new one", () => {
    for (const c of kept)
      expect(made.get(`pages/claims/${c.id}.md`)).toContain(
        `(<../predictions/${c.id}.md>)`,
      );
  });

  it("keep text from a record as text", () => {
    const r = structuredClone(records);
    const [c] = r.predictions;
    if (!c) throw new Error("no prediction to test with");
    c.wrong_if = "<img src=x> [click](https://example.org) *now*\n# Big";
    const out = pages(release(r)).get(`pages/predictions/${c.id}.md`) ?? "";
    expect(out).toContain(
      "\\<img src=x\\> \\[click\\](https://example.org) \\*now\\* \\# Big",
    );
  });

  it("are repaired by the build when changed, missing or left behind", () => {
    const root = mkdtempSync(join(tmpdir(), "pages-"));
    expect(writePages(root, made)).toHaveLength(made.size);
    writeFileSync(join(root, "pages/README.md"), "changed by hand");
    writeFileSync(join(root, "pages/predictions/gone.md"), "old");
    expect(writePages(root, made)).toEqual([
      "pages/README.md",
      "pages/predictions/gone.md",
    ]);
    expect(outdated(root, made)).toEqual([]);
  });

  it("write names as words", () => {
    expect(titleOf("ai-acts-without-asking")).toBe("AI acts without asking");
  });
});
