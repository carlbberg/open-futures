export type Result =
  "quote found" | "no quote" | "quote not found" | "did not open";
export interface Found {
  id: string;
  url: string;
  result: Result;
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
};

/** The words of a web page, without its code. */
export const plain = (page: string): string =>
  page
    .replace(/<(script|style)\b(?![^>]*json)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(
      /<\/?(a|abbr|b|em|i|italic|bold|span|strong|sub|sup)\b[^>]*>/gi,
      "",
    )
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (all, n: string) => NAMED[n] ?? all);

/** Only letters, digits, % and $, so that spaces, line breaks and curly marks don't matter. */
const bare = (s: string): string =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%$]/gu, "");

/** Most sites that refuse a program answer with a very short page. */
const SHORTEST = 500;

export function judge(text: string | null, quote: string | null): Result {
  if (text === null || text.trim().length < SHORTEST) return "did not open";
  if (quote === null) return "no quote";
  return bare(text).includes(bare(quote)) ? "quote found" : "quote not found";
}

export function report(found: Found[], today: string): string {
  const of = (r: Result): Found[] => found.filter((f) => f.result === r);
  const list = (title: string, r: Result): string[] =>
    of(r).length === 0
      ? []
      : [
          `## ${title}`,
          of(r)
            .map((f) => `- \`${f.id}\`: <${f.url}>`)
            .join("\n"),
        ];
  return `${[
    "# Do the sources say what we quote?",
    `A program opened every link on ${today} and looked for our quote, word for word. \`npm run sources\` does it again and writes this page.`,
    [
      "| Result | Records |",
      "| --- | --- |",
      `| The page opened and has the quote | ${String(of("quote found").length)} |`,
      `| The page opened. It is a table of figures, so there is no quote | ${String(of("no quote").length)} |`,
      `| The page opened, but the quote isn't there | ${String(of("quote not found").length)} |`,
      `| The page, or all of it, didn't open for a program | ${String(of("did not open").length)} |`,
    ].join("\n"),
    "This finds dead links and invented quotes. It can't tell whether a summary is fair: two AIs, or a person, read the page for that.",
    ...list("The quote isn't there", "quote not found"),
    ...list("Didn't open, so an AI tries another way", "did not open"),
    ...list("Tables of figures", "no quote"),
  ].join("\n\n")}\n`;
}
