import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isFact } from "./level.js";
import { outdated, pages, titleOf, writePages } from "./pages.js";
import { cited, load } from "./records.js";
import { release } from "./release.js";
import { weekPages } from "./week.js";

const records = load(".");
const made = new Map([...pages(release(records)), ...weekPages(records)]);
const titleText = (s: string): string => `**[${s}]`;
const page = (id: string): string => made.get(`pages/claims/${id}.md`) ?? "";

describe("the pages", () => {
  it("match the records (if not, run npm run build and commit pages/)", () => {
    expect(outdated(".", made)).toEqual([]);
  });

  it("show every claim, its test and every signal about it", () => {
    const index = made.get("pages/README.md") ?? "";
    for (const c of records.claims) {
      expect(index).toContain(`(<claims/${c.id}.md>)`);
      expect(page(c.id)).toContain("**It's wrong if:**");
    }
    for (const s of records.signals.filter((x) => x.status !== "withdrawn"))
      for (const l of s.claims) expect(page(l.id)).toContain(`(<${s.url}>)`);
  });

  it("give a link for every finding that isn't a signal, and say if it wasn't opened", () => {
    for (const c of records.claims) {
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

  it("show every trend with its claims, and a link for every fact in its text", () => {
    for (const t of records.trends) {
      const body = made.get(`pages/trends/${t.id}.md`) ?? "";
      expect(made.get("pages/README.md")).toContain(`(<trends/${t.id}.md>)`);
      expect(body).not.toMatch(/[{}]/);
      for (const { id } of t.claims) {
        expect(body).toContain(`(<../claims/${id}.md>)`);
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

  it("keep views apart from facts, and never show one as evidence", () => {
    for (const s of records.signals.filter((x) => !isFact(x.type)))
      for (const l of s.claims) {
        const [facts = "", views = ""] = page(l.id).split(
          "## What others say about the future",
        );
        expect(views).toContain(`(<${s.url}>)`);
        expect(facts).not.toContain(titleText(s.title));
      }
  });

  it("keep text from a record as text", () => {
    const r = structuredClone(records);
    const [c] = r.claims;
    if (!c) throw new Error("no claim to test with");
    c.wrong_if = "<img src=x> [click](https://example.org) *now*\n# Big";
    const out = pages(release(r)).get(`pages/claims/${c.id}.md`) ?? "";
    expect(out).toContain(
      "\\<img src=x\\> \\[click\\](https://example.org) \\*now\\* \\# Big",
    );
  });

  it("are repaired by the build when changed, missing or left behind", () => {
    const root = mkdtempSync(join(tmpdir(), "pages-"));
    expect(writePages(root, made)).toHaveLength(made.size);
    writeFileSync(join(root, "pages/README.md"), "changed by hand");
    writeFileSync(join(root, "pages/claims/gone.md"), "old");
    expect(writePages(root, made)).toEqual([
      "pages/README.md",
      "pages/claims/gone.md",
    ]);
    expect(outdated(root, made)).toEqual([]);
  });

  it("write names as words", () => {
    expect(titleOf("ai-acts-without-asking")).toBe("AI acts without asking");
  });
});
