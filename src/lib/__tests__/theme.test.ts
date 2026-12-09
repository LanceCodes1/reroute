import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { SIGN_IN_APPEARANCE, SIGN_IN_APPEARANCE_DARK, SIGN_IN_COLORS, SIGN_IN_COLORS_DARK } from "@/lib/signInAppearance";
import { THEME_SCRIPT, THEME_STORAGE_KEY, readTheme, writeTheme } from "@/lib/theme";

// U50 dark/light switch (Lance, Dec 8): opens light, remembers the choice in this browser, no flash, blocked storage = light.
const store = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
};
const blocked = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("readTheme / writeTheme", () => {
  it("opens in light mode when nothing is stored", () => {
    expect(readTheme(store())).toBe("light");
    expect(readTheme(null)).toBe("light");
  });

  it("reads back the saved choice", () => {
    expect(THEME_STORAGE_KEY).toBe("reroute.theme");
    expect(readTheme(store({ [THEME_STORAGE_KEY]: "dark" }))).toBe("dark");
    expect(readTheme(store({ [THEME_STORAGE_KEY]: "light" }))).toBe("light");
  });

  it("anything unexpected, or blocked storage, means light", () => {
    for (const v of ["", "DARK", "night", "1"]) expect(readTheme(store({ [THEME_STORAGE_KEY]: v })), v).toBe("light");
    expect(readTheme(blocked)).toBe("light");
  });

  it("writes the choice, and never throws when storage is missing or blocked", () => {
    const s = store();
    writeTheme(s, "dark");
    expect(s.data[THEME_STORAGE_KEY]).toBe("dark");
    expect(() => writeTheme(null, "dark")).not.toThrow();
    expect(() => writeTheme(blocked, "dark")).not.toThrow();
  });
});

describe("the no-flash script (runs in <head> before the page paints)", () => {
  // Runs the script against a fake document and localStorage.
  function run(storage: { getItem: (k: string) => string | null } | "blocked") {
    const classes = new Set<string>();
    const attrs: Record<string, string> = {};
    const documentElement = {
      classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
      setAttribute: (k: string, v: string) => void (attrs[k] = v),
      style: {} as Record<string, string>,
    };
    const localStorage =
      storage === "blocked"
        ? {
            getItem: () => {
              throw new Error("blocked");
            },
          }
        : storage;
    new Function("document", "localStorage", THEME_SCRIPT)({ documentElement }, localStorage);
    return { classes, attrs };
  }

  it("dark saved: adds the dark class before paint", () => {
    const r = run(store({ [THEME_STORAGE_KEY]: "dark" }));
    expect(r.classes.has("dark")).toBe(true);
    expect(r.attrs["data-theme"]).toBe("dark");
  });

  it("light, nothing saved, or blocked storage: stays light", () => {
    for (const s of [store({ [THEME_STORAGE_KEY]: "light" }), store(), "blocked" as const]) {
      const r = run(s);
      expect(r.classes.has("dark")).toBe(false);
      expect(r.attrs["data-theme"]).toBe("light");
    }
  });

  it("is in the root layout's <head>, and <html> allows the class it adds (no cookie, so static pages stay static)", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toMatch(/<head>[\s\S]*dangerouslySetInnerHTML=\{\{ __html: THEME_SCRIPT \}\}[\s\S]*<\/head>/);
    expect(layout).toMatch(/<html[^>]*suppressHydrationWarning/);
    expect(layout).not.toMatch(/cookies\(\)/);
  });
});

describe("the app frame and the switch", () => {
  const shell = readFileSync("src/components/AppShell.tsx", "utf8");

  it("the top bar, sidebar and phone nav use the landing's midnight colors in both modes (scoped .dark)", () => {
    expect(shell).toMatch(/<header className="dark [^"]*"/);
    expect(shell).toMatch(/aria-label="Sidebar"\s+className=\{`dark /);
    expect(shell).toMatch(/aria-label="Main"\s+className="dark fixed inset-x-0 bottom-0/);
  });

  it("the selected page is amber", () => {
    expect(shell).toMatch(/isActive \? "bg-action font-semibold text-action-foreground"/);
  });

  it("the switch sits in the top bar", () => {
    expect(shell).toMatch(/<ThemeToggle /);
  });
});

describe("hover lift on clickable cards", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  it(".lift-within: a card that holds a link rises 2 px with the amber glow on hover and on keyboard focus, never under Reduce Motion", () => {
    // The glow is added to the card's own ring, so a selected card keeps its selected ring (review fix).
    expect(css).toMatch(/@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\) \{\s*\.lift-within:hover,\s*\.lift-within:has\(:focus-visible\) \{\s*transform: translateY\(-2px\);\s*box-shadow: var\(--tw-ring-offset-shadow, 0 0 #0000\), var\(--tw-ring-shadow, 0 0 #0000\), var\(--shadow-lift\);/);
    expect(css).toMatch(/@media \(hover: hover\) and \(prefers-reduced-motion: reduce\) \{\s*\.lift-within:hover,\s*\.lift-within:has\(:focus-visible\) \{\s*box-shadow: var\(--tw-ring-offset-shadow, 0 0 #0000\), var\(--tw-ring-shadow, 0 0 #0000\), var\(--shadow-lift\);\s*\}/);
    expect(css).toMatch(/@media \(hover: none\) and \(prefers-reduced-motion: no-preference\) \{\s*\.lift-within:active \{\s*transform: scale\(0\.99\);/);
  });

  it("program cards and the What's next cards with a link use it", () => {
    expect(readFileSync("src/components/SelectableCard.tsx", "utf8")).toMatch(/lift-within/);
    expect(readFileSync("src/components/WhatsNextView.tsx", "utf8")).toMatch(/lift-within/);
  });
});

describe("title glows", () => {
  it("soft amber and teal, subtle (at most 14% strength), behind the title only", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const rule = /\.title-glow::before \{([^}]*)\}/.exec(css)![1];
    const alphas = [...rule.matchAll(/rgb\([^)]*\/ ([\d.]+)\)/g)].map((m) => Number(m[1]));
    expect(alphas.length).toBeGreaterThanOrEqual(2);
    for (const a of alphas) expect(a).toBeLessThanOrEqual(0.14);
    expect(rule).toMatch(/pointer-events: none/);
    expect(rule).toMatch(/z-index: -1/);
  });
});

describe("sign-in in dark mode", () => {
  it("has a dark palette with AA text and 3:1 edges, and keeps Clerk's footer", () => {
    const C = SIGN_IN_COLORS_DARK;
    expect(contrastRatio(C.text, C.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(C.supporting, C.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(C.link, C.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(C.error, C.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(C.actionLabel, C.action)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(C.edge, C.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(C.focus, C.surface)).toBeGreaterThanOrEqual(3);
    expect(SIGN_IN_APPEARANCE_DARK.variables.colorBackground).toBe(C.surface);
    expect(JSON.stringify(SIGN_IN_APPEARANCE_DARK)).not.toMatch(/footer[^}]*display[^}]*none/i);
    // The light one is unchanged.
    expect(SIGN_IN_APPEARANCE.variables.colorBackground).toBe(SIGN_IN_COLORS.surface);
  });
});

describe("AA over the title glow, both modes", () => {
  const mix = (a: string, b: string, t: number) => {
    const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const [x, y] = [h(a), h(b)];
    return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  };
  // Titles are text-primary: Burnt Amber on the light page, Signal Amber on the dark one. Worst case: the amber and teal
  // glows both at full strength on the same spot.
  it("light: Burnt Amber title on Warm Canvas under the glow stays 4.5:1+", () => {
    const bg = mix(mix("#F6F5F0", "#FFBF47", 0.14), "#1FB5A7", 0.1);
    expect(contrastRatio("#995000", bg)).toBeGreaterThanOrEqual(4.5);
  });
  it("dark: Signal Amber title on Midnight under the glow stays 4.5:1+", () => {
    const bg = mix(mix("#101820", "#FFBF47", 0.14), "#1FB5A7", 0.1);
    expect(contrastRatio("#FFBF47", bg)).toBeGreaterThanOrEqual(4.5);
  });
});
