import { describe, expect, it } from "vitest";
import { judge, plain, report } from "./quotes.js";

const page = plain(
  `<script>var x = "hidden words"</script><p>The share <b>fell</b> by 1.6&nbsp;points, &#8220;says&#x201D; the report.</p>${"<p>More text.</p>".repeat(60)}`,
);

describe("looking for a quote", () => {
  it.each([
    ["the share fell by 1.6 points", "quote found"],
    ['by 1.6 points, "says" the report', "quote found"],
    ["the share fell by 2.6 points", "quote not found"],
    ["hidden words", "quote not found"],
    [null, "no quote"],
  ])("%s: %s", (quote, result) => {
    expect(judge(page, quote)).toBe(result);
  });

  it("doesn't blame the quote when a site refuses programs", () => {
    expect(judge("Checking your browser", "anything")).toBe("did not open");
    expect(judge(null, "anything")).toBe("did not open");
  });

  it("lists what an AI should look at", () => {
    const url = "https://example.org/a";
    const text = report(
      [{ id: "sig-1", url, result: "did not open" }],
      "2026-12-28",
    );
    expect(text).toContain("an AI tries another way");
    expect(text).toContain(`\`sig-1\`: <${url}>`);
  });
});
