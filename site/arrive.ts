import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import type { Plugin } from "vite";

/** What `art/first.mjs` saw when a page opened, on a tall and on a wide screen. */
interface First {
  /** A very small picture of the place, without any words. */
  picture: string;
  /** The pictures and letters that the place needed before it could be drawn. */
  files: string[];
}
type Firsts = Record<string, { tall: First; wide: First; border: number }>;

const at = new URL("./first.json", import.meta.url);

const STYLE = (tall: string, wide: string, border: number, line: string) => `
#arrive{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
#arrive::before{content:"";position:absolute;inset:-40px;background:url(${wide}) center/100% 100%;filter:blur(16px)}
@media (max-aspect-ratio:${String(border * 100)}/100){#arrive::before{background-image:url(${tall})}}
#arrive i{position:fixed;inset:0 0 auto;height:3px;background:${line};transform-origin:0 0;transform:scaleX(.03);transition:transform .5s,opacity .5s .4s;animation:arrive 6s cubic-bezier(.1,.6,.3,1) forwards}
@keyframes arrive{to{transform:scaleX(.2)}}
.arrived #arrive i{opacity:0}
.reading #arrive{display:none}
@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}::view-transition-group(root),::view-transition-old(root),::view-transition-new(root){animation-duration:.9s;animation-timing-function:ease-in-out}}
@media (prefers-reduced-motion:reduce){#arrive i{animation:none;transform:scaleX(.1);transition:none}}
`;

/** Dark letters or light ones, whichever can be seen on this colour. */
function against(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return (r ?? 0) * 0.3 + (g ?? 0) * 0.59 + (b ?? 0) * 0.11 > 110
    ? "#14181c"
    : "#fff3d9";
}

/**
 * Makes every page show something at once. The soft picture and the line stand in the page, and the styles come after
 * them, because a browser shows nothing before the styles that stand in the head are here. The files that the place
 * needs first are named in the head, so they don't have to wait for the code that asks for them.
 *
 * From one page to the next, the browser fades the old picture into the new one. Both pages have to ask for it.
 */
export function arrive(): Plugin {
  return {
    name: "arrive",
    transformIndexHtml: {
      order: "post",
      handler(html, { path, bundle }) {
        const id = path.split("/").at(-2) || "index";
        const firsts = existsSync(at)
          ? (JSON.parse(readFileSync(at, "utf8")) as Firsts)
          : {};
        const first = firsts[id];
        if (!first) {
          console.warn(`${id} opens empty. Run node art/first.mjs.`);
          return html;
        }
        const { tall, wide, border } = first;
        const color = /name="theme-color" content="(#\w{6})"/.exec(html)?.[1];
        const head = [
          `<style>${STYLE(tall.picture, wide.picture, border, against(color ?? "#000000")).trim()}</style>`,
        ];
        for (const name of new Set([...tall.files, ...wide.files])) {
          if (!bundle) break;
          const file = Object.values(bundle).find(
            (f) =>
              f.type === "asset" &&
              f.originalFileNames.some(
                (o) =>
                  basename(o) === name &&
                  (o.includes(`${id}/`) || o.includes("node_modules/")),
              ),
          )?.fileName;
          if (!file) {
            console.warn(`${id} has no ${name} now. Run node art/first.mjs.`);
            continue;
          }
          if (html.includes(`/${basename(file)}"`)) continue;
          const both = tall.files.includes(name) && wide.files.includes(name);
          const media = both
            ? ""
            : ` media="(${tall.files.includes(name) ? "max" : "min"}-aspect-ratio:${String(border * 100)}/100)"`;
          const kind = name.endsWith(".woff2")
            ? 'as="font" type="font/woff2" crossorigin'
            : 'as="image"';
          head.push(
            `<link rel="preload" ${kind}${media} href="${id === "index" ? "./" : "../"}${file}">`,
          );
        }
        const styles: string[] = [];
        return html
          .replace(/\s*<link rel="stylesheet"[^>]*>/g, (link) => {
            styles.push(link.trim());
            return "";
          })
          .replace("</head>", `  ${head.join("\n    ")}\n  </head>`)
          .replace(
            /<body>/,
            `<body>\n    <div id="arrive" aria-hidden="true"><i></i></div>\n    ${styles.join("\n    ")}`,
          );
      },
    },
  };
}
