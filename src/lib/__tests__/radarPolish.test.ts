import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { FlyerSignedOut } from "@/components/FlyerParticipant";
import { SIGN_IN_APPEARANCE, SIGN_IN_APPEARANCE_DARK } from "@/lib/signInAppearance";
import { SEND_MESSAGES } from "@/lib/flyer/submitFlyer";
import { FLYER_SIGN_IN_HREF } from "@/lib/flyer/participantPage";

// a-radar-polish (radar sweep Dec 14, Lance approved): five fixes from the production sweep.
const html = renderToStaticMarkup(createElement(LandingPage));
const SCENES = ["hero", "story", "flyers", "how", "ari", "start"] as const;
const sceneHtml = (name: string) => {
  const at = html.indexOf(`data-scene="${name}"`);
  const next = SCENES.map((n) => html.indexOf(`data-scene="${n}"`)).filter((i) => i > at);
  return html.slice(at, next.length ? Math.min(...next) : html.indexOf("</main>"));
};
const contentClasses = (name: string) => /<div data-scene-content="[^"]*" class="([^"]*)"/.exec(sceneHtml(name))![1].split(" ");

describe("landing: one left edge", () => {
  it("1. every section's content uses the hero's max-w-6xl outer wrapper, centered", () => {
    for (const n of SCENES) {
      expect(contentClasses(n), n).toContain("max-w-6xl");
      expect(contentClasses(n), n).toContain("mx-auto");
    }
  });

  it("2. text keeps its reading width: flyers, how, ari and start sit in their old width, left-aligned inside", () => {
    for (const [n, width] of [["flyers", "max-w-4xl"], ["how", "max-w-4xl"], ["ari", "max-w-4xl"], ["start", "max-w-3xl"]] as const) {
      const inner = /<div data-scene-content="[^"]*" class="[^"]*">\s*<div[^>]*class="([^"]*)"/.exec(sceneHtml(n))![1].split(" ");
      expect(inner, n).toContain(width);
      expect(inner, n).not.toContain("mx-auto");
    }
  });
});

describe("sign-in: no Development mode badge (cosmetic only)", () => {
  it("3. both appearances turn off Clerk's development-mode warnings", () => {
    for (const a of [SIGN_IN_APPEARANCE, SIGN_IN_APPEARANCE_DARK]) expect(a.layout.unsafe_disableDevelopmentModeWarnings).toBe(true);
  });
});

describe("flyer drop signed out", () => {
  it("4. says what Flyer Drop is above the Sign in button", () => {
    const h = renderToStaticMarkup(createElement(FlyerSignedOut));
    const line = "Snap a photo of a program flyer. A navigator checks it before it goes live.";
    expect(h).toContain(line);
    expect(h.indexOf(line)).toBeLessThan(h.indexOf(`href="${FLYER_SIGN_IN_HREF}"`));
    expect(h).toContain(SEND_MESSAGES.signedOut);
  });
});

describe("/ari with no picks", () => {
  it("5. says it's an example and how to pick your own", () => {
    const page = readFileSync("src/app/ari/page.tsx", "utf8");
    expect(page).toContain("Showing an example. Pick your own with Choose programs.");
    expect(page).not.toContain("Example: you haven't picked programs yet.");
  });
});

describe("sign-in: the Development mode badge is hidden by CSS (Clerk's layout flag doesn't hide it)", () => {
  it("6. globals.css hides only the footer's direct <p> (the badge), never the footer or 'Secured by Clerk'", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/\.cl-footerItem\s*>\s*div\s*>\s*p\s*\{\s*display:\s*none;?\s*\}/);
    expect(css).not.toMatch(/\.cl-footer(Item)?\s*\{[^}]*display:\s*none/);
  });
});
