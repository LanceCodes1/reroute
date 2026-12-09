import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FC, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// U43 (Lance, Dec 8): the app frame. The Sample data label lives in the app header on every app page, so no page carries
// its own. The sidebar gets a divider, then What's next and Meet the creator, and both highlight on their own pages.
const state = vi.hoisted(() => ({ admin: false }));
vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, user: state.admin ? { publicMetadata: { role: "navigator" } } : null }),
}));
vi.mock("@/components/AuthLink", () => ({ AuthLink: () => null })); // reads the live address; not part of the frame

const { ShellFrame } = await import("@/components/AppShell");
const { SAMPLE_DATA_LABEL } = await import("@/lib/appShell");

const LABEL = "Sample data, not real opportunities.";
const frame = (pathname: string | null) =>
  renderToStaticMarkup(createElement(ShellFrame as FC<{ pathname: string | null; children?: ReactNode }>, { pathname }, createElement("main", null, "page")));
const plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const sidebar = (html: string) => html.slice(html.indexOf('<nav aria-label="Main"'), html.indexOf("</nav>"));
const links = (nav: string) => [...nav.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((m) => plain(m[1]));
const current = (nav: string) => [...nav.matchAll(/<a [^>]*aria-current="page"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => plain(m[1]));

beforeEach(() => {
  state.admin = false;
});

describe("the Sample data label lives in the app header", () => {
  it("uses Lance's exact words", () => {
    expect(SAMPLE_DATA_LABEL).toBe(LABEL);
  });

  for (const pathname of ["/programs", "/about/creator", "/whats-next", "/navigator", "/sign-in", "/no-such-page", null]) {
    it(`shows once, inside the header, before the page, on ${pathname ?? "the loading frame"}`, () => {
      const html = frame(pathname);
      expect(html.split(LABEL)).toHaveLength(2);
      const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
      expect(header).toContain(LABEL);
      expect(html.indexOf(LABEL)).toBeLessThan(html.indexOf("<main"));
    });
  }

  const tag = () => /<div([^>]*)>Sample data, not real opportunities\.<\/div>/.exec(frame("/programs"));

  it("is bold text, centered, and never dismissible (no button, no close)", () => {
    const m = tag();
    expect(m).not.toBeNull();
    const cls = m![1];
    expect(cls).toMatch(/\bfont-bold\b/);
    expect(cls).toMatch(/\btext-center\b/);
    // Changed Dec 8, 2026 (U51, Lance approved "where the label sits"): from tablet up it sits on the right of the header
    // row, beside the Dark/Light switch and Sign in, instead of centered. Same strength: still checked to be in the row.
    expect(cls).toMatch(/md:order-none/);
    const header = frame("/programs").slice(0, frame("/programs").indexOf("</header>"));
    // Changed Dec 8, 2026 (U50, Lance approved in chat: "Narrow to dismiss buttons"): the top bar now holds the Dark/Light
    // mode switch. Same promise: the only button in the top bar is that switch; nothing can dismiss or close the label.
    const buttons = [...header.matchAll(/<button[\s\S]*?<\/button>/g)].map((m) => m[0].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
    expect(buttons).toEqual(["Dark mode"]);
    expect(header).not.toMatch(/dismiss|close/i);
  });

  it("can't look like a text box: no rounded box or card fill, and no box on wide screens", () => {
    const cls = tag()![1];
    expect(cls).not.toMatch(/\brounded/);
    expect(cls).not.toMatch(/\bbg-card\b|\bshadow/);
    expect(cls).toMatch(/md:border-0/);
    expect(cls).toMatch(/md:bg-transparent/);
  });

  it("on phones is a slim full-width strip under the header row", () => {
    const html = frame("/programs");
    const cls = tag()![1];
    expect(cls).toMatch(/\bbg-muted\b/);
    expect(cls).toMatch(/\bpy-1(\.5)?\b/);
    expect(cls).not.toMatch(/\bw-fit\b/);
    // the strip comes after the logo row (the row holding the logo link)
    expect(html.indexOf(LABEL)).toBeGreaterThan(html.indexOf('href="/"'));
  });
});

describe("no app page carries its own label (the header does)", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx$/.test(name)) files.push(p);
    }
  };
  walk("src/app");
  walk("src/components");
  // The landing page keeps its own look (no app frame), and the header itself is the one place left.
  const allowed = new Set(["src/app/page.tsx", "src/components/AppShell.tsx"]);

  it("finds the pages", () => {
    expect(files).toContain("src/app/routes/page.tsx");
    expect(files).toContain("src/components/AboutView.tsx");
  });

  it("only the landing page and the app header write the label", () => {
    const carriers = files.filter((f) => readFileSync(f, "utf8").includes(LABEL)).sort();
    expect(carriers.filter((f) => !allowed.has(f))).toEqual([]);
  });
});

describe("sidebar: order, divider, and the two new items", () => {
  it("everyone: Home, Browse, Compare, Ask Ari, Build my stack, Sample routes, About, a divider, What's next, Meet the creator", () => {
    const nav = sidebar(frame("/programs"));
    expect(links(nav)).toEqual(["Home", "Browse", "Compare", "Ask Ari", "Build my stack", "Sample routes", "About", "What's next", "Meet the creator"]);
    const divider = nav.search(/<hr[\s>]|role="separator"/);
    expect(divider).toBeGreaterThan(nav.indexOf(">About<"));
    expect(divider).toBeLessThan(nav.indexOf("What&#x27;s next"));
  });

  it("admins: the divider comes after Admin", () => {
    state.admin = true;
    const nav = sidebar(frame("/programs"));
    expect(links(nav)).toEqual([
      "Home", "Browse", "Compare", "Ask Ari", "Build my stack", "Sample routes", "About", "Admin", "What's next", "Meet the creator",
    ]);
    const divider = nav.search(/<hr[\s>]|role="separator"/);
    expect(divider).toBeGreaterThan(nav.indexOf(">Admin<"));
    expect(divider).toBeLessThan(nav.indexOf("What&#x27;s next"));
  });

  it("What's next and Meet the creator point at their pages", () => {
    const nav = sidebar(frame("/programs"));
    expect(nav).toMatch(/href="\/whats-next"[^>]*>[\s\S]*?What&#x27;s next/);
    expect(nav).toMatch(/href="\/about\/creator"[^>]*>[\s\S]*?Meet the creator/);
  });

  it("highlights exactly the current page, including the two new items", () => {
    const cases: [string, string][] = [
      ["/whats-next", "What's next"],
      ["/about/creator", "Meet the creator"],
      ["/about", "About"],
      ["/ari", "Ask Ari"],
      ["/programs/prog-x", "Browse"],
    ];
    for (const [path, label] of cases) expect(current(sidebar(frame(path))), path).toEqual([label]);
    expect(current(sidebar(frame("/whats-nextx")))).toEqual([]);
  });
});
