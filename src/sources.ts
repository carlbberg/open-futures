import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Links } from "./jobs.js";
import { checkable, load } from "./records.js";
import { type Found, judge, plain, report } from "./quotes.js";

/**
 * Opens every source again and looks for the quote. Run it by hand: npm run sources.
 * It isn't part of the checks, because sites change, and some refuse programs.
 */
const run = promisify(execFile);
const tmp = mkdtempSync(join(tmpdir(), "sources-"));
const wait = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

/** The US library of medicine asks programs to use its service, and not its pages. */
function address(url: string): string {
  const paper =
    /pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC(\d+)|pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/.exec(
      url,
    );
  if (!paper) return url;
  const [, pmc, pubmed = ""] = paper;
  return `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=${pmc ? "pmc" : "pubmed"}&id=${pmc ?? pubmed}&retmode=xml`;
}

/** The service gives only the summary of some papers, so their quote may be further on. */
const onlyAbstract = (file: string): boolean => {
  const raw = readFileSync(file, "utf8");
  return raw.includes("<pmc-articleset") && !raw.includes("<body");
};

/** The text of a page, or null when it doesn't open. */
async function open(url: string, file: string): Promise<string | null> {
  for (const pause of [0, 3000]) {
    await wait(pause);
    try {
      await run("curl", [
        ...["-fsSL", "--compressed", "-m", "40"],
        ...["-A", "Mozilla/5.0 (compatible; source-check)"],
        ...["-o", file, address(url)],
      ]);
      const raw = readFileSync(file);
      if (raw.subarray(0, 4).toString() !== "%PDF")
        return plain(raw.toString("utf8"));
      await run("pdftotext", [file, `${file}.txt`]);
      return readFileSync(`${file}.txt`, "utf8").replace(/-\n/g, "");
    } catch {
      // Try once more, then say that it didn't open.
    }
  }
  return null;
}

const records = load(".");
// With ids, it only looks at those, and writes nothing.
const only = process.argv.slice(2);
const items = checkable(records).filter(
  (s) => s.status !== "withdrawn" && (only.length === 0 || only.includes(s.id)),
);
if (only.length > items.length) throw new Error("Unknown signal");
const sites = new Map<string, typeof items>();
for (const s of items) {
  const { host } = new URL(address(s.url));
  sites.set(host, [...(sites.get(host) ?? []), s]);
}
const found: Found[] = [];
// Different sites at the same time, but only one page at a time from each.
await Promise.all(
  [...sites.values()].map(async (list) => {
    for (const s of list) {
      const text = await open(s.url, join(tmp, s.id));
      const result = judge(text, s.quote);
      const missing = result === "quote not found";
      found.push({
        id: s.id,
        url: s.url,
        result:
          missing && onlyAbstract(join(tmp, s.id)) ? "did not open" : result,
      });
      await wait(400);
    }
  }),
);
found.sort((a, b) => a.id.localeCompare(b.id));
if (only.length > 0) for (const f of found) console.log(`${f.id}: ${f.result}`);
else save();
if (found.some((f) => f.result === "quote not found")) process.exitCode = 1;

function save(): void {
  const today = new Date().toISOString().slice(0, 10);
  const before: Links = existsSync("checks/links.json")
    ? (JSON.parse(readFileSync("checks/links.json", "utf8")) as Links)
    : {};
  const fine = (r: Found["result"]): boolean =>
    r === "quote found" || r === "no quote";
  // A page that was fine once and is gone now isn't the same as one that nobody ever opened.
  const links: Links = Object.fromEntries(
    found.map(({ id, url, result }) => {
      const old = before[id]?.url === url ? before[id].last_fine : null;
      return [id, { url, result, last_fine: fine(result) ? today : old }];
    }),
  );
  mkdirSync("checks", { recursive: true });
  writeFileSync("checks/links.json", `${JSON.stringify(links, null, 2)}\n`);
  writeFileSync("docs/source-check.md", report(found, today));
  console.log(readFileSync("docs/source-check.md", "utf8"));
}
