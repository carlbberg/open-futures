import { expect, it } from "vitest";
import { dropJob, known, plain } from "./drop.js";
import { load } from "./records.js";
import { ready } from "./ready.js";

const real = load(ready());

it("gives one name to the same page", () => {
  const link = "https://www.example.org/a/?utm_source=x&id=2#part";
  expect(plain(link)).toBe("example.org/a?id=2");
  expect(dropJob(link)).toBe(dropJob("http://example.org/a?id=2"));
  expect(dropJob(link)).not.toBe(dropJob("http://example.org/a?id=3"));
  expect(dropJob(link)).toMatch(/^drop-[0-9a-f]{8}$/);
});

it.each(["example.org", "file:///etc/hosts", "https://me:secret@example.org"])(
  "refuses %s",
  (link) => {
    expect(() => plain(link)).toThrow();
  },
);

it("says where we already have a link", () => {
  const signal = real.signals[0];
  if (!signal) throw new Error("There are no signals");
  expect(known(`${signal.url}#x`, real, []).join()).toContain(signal.id);
  const open = {
    ...{ job: "gap-x", by: "google", unchecked: [], waits: false },
    ...{ alone: false, changes: [], passages: [] },
    ...{ improvement: null, week: null },
    signals: [{ ...signal, id: "sig-new", url: "https://example.org/new" }],
  };
  expect(known("https://example.org/new", real, [open])).toEqual([
    `sig-new, on job/gap-x: ${signal.title}`,
  ]);
  expect(known("https://example.org/other", real, [open])).toEqual([]);
});
