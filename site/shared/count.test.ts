import { existsSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Option, Step } from "./count";

interface Told {
  name: string;
  values: Record<string, string | number>;
}
let told: Told[] = [];
/** A page that is just large enough, and somebody who listens. */
async function visit(
  path: string,
  { from = "", lang = "en", reading = false, listens = true } = {},
) {
  vi.resetModules();
  told = [];
  const page = new EventTarget();
  vi.stubGlobal(
    "document",
    Object.assign(page, {
      referrer: from,
      documentElement: { lang },
      body: { classList: { contains: () => reading } },
    }),
  );
  vi.stubGlobal("location", new URL(path, "https://example.org"));
  const count = await import("./count");
  if (listens)
    page.addEventListener(count.HEARD, (e) => {
      told.push((e as CustomEvent<Told>).detail);
    });
  return count;
}
const names = (): string[] => told.map((t) => t.name);

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe("counting", () => {
  it("does nothing if nobody listens", async () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    const { option, opened, reached } = await visit("/futures-wheel/", {
      listens: false,
    });
    opened();
    reached("drop", "a");
    option("text");
    expect(send).not.toHaveBeenCalled();
    expect(told).toEqual([]);
  });

  it("never throws, not even without a page", async () => {
    const { option, opened, reached } = await visit("/futures-wheel/");
    vi.stubGlobal("document", undefined);
    vi.stubGlobal("location", undefined);
    expect(() => {
      opened();
      reached("drop", "a");
      option("text");
    }).not.toThrow();
    vi.resetModules();
    await expect(import("./count")).resolves.toBeDefined();
  });

  it("says once that a lens opened, before anything else", async () => {
    const { opened, reached } = await visit("/futures-wheel/", {
      lang: "pt-BR",
    });
    reached("drop", "a");
    opened();
    expect(names()).toEqual(["lens_open", "lens_step"]);
    expect(told[0]?.values).toEqual({
      lens: "futures-wheel",
      lens_language: "Portuguese",
      lens_view: "picture",
      came: "elsewhere",
    });
  });

  it("knows where somebody came from, and never names another site", async () => {
    const at = async (path: string, from: string) => {
      (await visit(path, { from })).opened();
      return told[0]?.values["came"];
    };
    const here = "https://example.org/open-futures/";
    const wheel = "/open-futures/futures-wheel/";
    expect(await at(wheel, here)).toBe("the index");
    expect(await at(wheel, `${here}index.html#backcasting`)).toBe("the index");
    expect(await at(wheel, `${here}backcasting/`)).toBe("a lens");
    expect(await at("/open-futures/", `${here}backcasting/`)).toBe("a lens");
    expect(await at(wheel, `${here}four-doors/`)).toBe("this site");
    expect(await at(wheel, "https://example.org/")).toBe("this site");
    expect(await at(wheel, "https://example.com/somebody?x=1")).toBe(
      "elsewhere",
    );
    expect(JSON.stringify(told)).not.toContain("example.com");
  });

  it("counts each thing once in a visit, and never says which one it was", async () => {
    const { reached } = await visit("/futures-wheel/");
    for (const which of ["secret-a", "secret-a", "secret-b"])
      reached("drop", which);
    reached("first ring", "secret-c");
    expect(
      told.slice(1).map((t) => [t.values["step"], t.values["step_number"]]),
    ).toEqual([
      ["1. drop", 1],
      ["1. drop", 2],
      ["2. first ring", 3],
    ]);
    expect(JSON.stringify(told)).not.toContain("secret");
  });

  it("says once that somebody saw all of a lens", async () => {
    const { reached } = await visit("/futures-triangle/");
    for (const which of ["push", "pull"]) reached("rope", which);
    reached("ring", "jobs");
    expect(names()).not.toContain("lens_complete");
    reached("rope", "weight");
    reached("rope", "another");
    expect(names().filter((n) => n === "lens_complete")).toHaveLength(1);
  });

  it("drops a step or an option that isn't on the list", async () => {
    const { option, reached } = await visit("/backcasting/");
    reached("what somebody typed" as Step);
    reached("drop");
    option("what somebody typed" as Option);
    expect(names()).toEqual(["lens_open"]);
  });

  it("hears the options and the links that every lens has", async () => {
    /** As much of an element as the ear looks at. */
    class Thing {
      constructor(
        readonly icon: string,
        readonly signal = false,
      ) {}
      closest(what: string) {
        if (what.startsWith("#top")) return this.icon ? this : null;
        return this.signal ? this : null;
      }
      querySelector() {
        return { getAttribute: () => this.icon };
      }
    }
    vi.stubGlobal("Element", Thing);
    await visit("/backcasting/");
    const touch = (on: Thing): void => {
      const e = new Event("click");
      Object.defineProperty(e, "target", { value: on });
      document.dispatchEvent(e);
    };
    for (const icon of ["text", "view", "help", "language", "soundOn"])
      touch(new Thing(icon));
    touch(new Thing("", true));
    touch(new Thing(""));
    expect(told.slice(1).map((t) => t.values["option"] ?? t.name)).toEqual([
      "text",
      "guide",
      "Portuguese",
      "lens_signal_click",
    ]);
  });

  it("knows every lens by its folder", async () => {
    const here = new URL("../", import.meta.url);
    for (const id of readdirSync(here)) {
      if (["dist", "node_modules"].includes(id)) continue;
      if (!existsSync(new URL(`${id}/index.html`, here))) continue;
      (await visit(`/anywhere/${id}/`)).opened();
      expect(told[0]?.values["lens"]).toBe(id);
    }
  });
});
