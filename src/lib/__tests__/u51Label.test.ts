import { createElement, type FC, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// U51 item 2 (Lance, Dec 8): the Sample data label moves to the right of the app header, beside the Dark/Light switch and
// Sign in/out. Small, bold, plain text; same words; never dismissible. Phones keep the strip under the header row.
vi.mock("@clerk/nextjs", () => ({ useUser: () => ({ isLoaded: true, user: null }) }));
vi.mock("@/components/AuthLink", () => ({ AuthLink: () => createElement("a", { href: "/sign-in" }, "Sign in") }));

const { ShellFrame } = await import("@/components/AppShell");
const LABEL = "Sample data, not real opportunities.";
const html = renderToStaticMarkup(createElement(ShellFrame as FC<{ pathname: string | null; children?: ReactNode }>, { pathname: "/programs" }, createElement("main", null, "page")));
const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));

describe("the label sits on the right, beside the switch and Sign in", () => {
  it("reading order in the header: logo, label, switch, Sign in", () => {
    const logo = header.indexOf('href="/"');
    const label = header.indexOf(LABEL);
    const toggle = header.indexOf("Dark mode");
    const auth = header.indexOf('href="/sign-in"');
    expect(logo).toBeGreaterThan(-1);
    expect(label).toBeGreaterThan(logo);
    expect(toggle).toBeGreaterThan(label);
    expect(auth).toBeGreaterThan(toggle);
  });

  it("not centered any more, small and bold, and never a box from md up", () => {
    const cls = /<div class="([^"]*)">Sample data, not real opportunities\.<\/div>/.exec(header)![1];
    expect(cls).not.toMatch(/left-1\/2|translate-x/);
    expect(cls).not.toMatch(/\babsolute\b/);
    expect(cls).toMatch(/\bfont-bold\b/);
    expect(cls).toMatch(/\btext-sm\b/);
    expect(cls).toMatch(/md:order-none/);
    expect(cls).toMatch(/md:border-0/);
    expect(cls).toMatch(/md:bg-transparent/);
    expect(cls).not.toMatch(/\brounded|\bshadow|\bbg-card\b/);
  });

  it("phones: still the slim full-width strip, under the header row", () => {
    const cls = /<div class="([^"]*)">Sample data, not real opportunities\.<\/div>/.exec(header)![1];
    expect(cls).toMatch(/\border-last\b/);
    expect(cls).toMatch(/\bbasis-\[calc\(100%\+2rem\)\]/);
    expect(cls).toMatch(/\bbg-muted\b/);
    expect(cls).toMatch(/\bpy-1\.5\b/);
    expect(cls).toMatch(/\btext-center\b/);
  });
});
