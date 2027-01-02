type Child = Node | string | null | undefined | false;
/** Makes an element. Text always goes in as text, so no record can add HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string | boolean | ((e: Event) => void)> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    if (typeof v === "function") e.addEventListener(k, v);
    else if (typeof v === "boolean") e.toggleAttribute(k, v);
    else e.setAttribute(k, v);
  e.append(...children.filter((c): c is Node | string => Boolean(c)));
  return e;
}
/** A link to another site. Only https, whatever a record says. */
export const out = (label: string, url: string): HTMLElement =>
  url.startsWith("https://")
    ? el("a", { href: url, target: "_blank", rel: "noopener" }, label)
    : el("span", {}, label);
