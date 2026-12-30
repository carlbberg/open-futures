import { createHash } from "node:crypto";
import type { OpenWork } from "./jobs.js";
import { checkable, futures, type Records } from "./records.js";

/** One form for each address, without the parts that only follow a reader around. */
export function plain(link: string): string {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new Error("That isn't a full link. It starts with https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error("Only links to web pages work here");
  if (url.username || url.password)
    throw new Error("This link has a password in it. Don't add it");
  for (const name of [...url.searchParams.keys()])
    if (/^(utm_\w+|fbclid|gclid|igshid|mc_[ce]id)$/i.test(name))
      url.searchParams.delete(name);
  const host = url.host.replace(/^www\./, "");
  const query = url.searchParams.toString();
  return `${host}${url.pathname.replace(/\/+$/, "")}${query ? `?${query}` : ""}`;
}

/** The same link always gives the same name, so nobody adds it twice at the same time. */
export const dropJob = (link: string): string =>
  `drop-${createHash("sha256").update(plain(link)).digest("hex").slice(0, 8)}`;

/** Where we already have this link. */
export function known(
  link: string,
  draft: Records,
  open: OpenWork[],
): string[] {
  const same = (url: string): boolean => {
    try {
      return plain(url) === plain(link);
    } catch {
      return false;
    }
  };
  const ours = checkable(draft);
  const old = new Set(ours.map((s) => s.id));
  return [
    ...ours
      .filter((s) => same(s.url))
      .map((s) => `${s.id}, in draft: ${s.title}`),
    ...open.flatMap((o) =>
      o.signals
        .filter((s) => !old.has(s.id) && same(s.url))
        .map((s) => `${s.id}, on job/${o.job}: ${s.title}`),
    ),
    ...futures(draft).flatMap((c) =>
      c.not_counted
        .filter((n) => same(n.url))
        .map((n) => `seen for ${c.id}, but not counted: ${n.says}`),
    ),
  ];
}
