import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ARI_AUTH_WAIT_MS,
  ARI_NOTE_LABEL,
  ARI_QUICK_BUTTON,
  ARI_QUICK_TITLE,
  ARI_SIGN_IN_BUTTON,
  ARI_SIGN_IN_LINE,
  ARI_SIGN_IN_TITLE,
  ariPanelMode,
} from "@/lib/ariInvite";
import { AriSignInCard } from "@/components/AriSignInCard";

// U48: Ask Ari is clear about who gets what. Signed out: two cards (sign in, or a quick summary from the 3 questions), no
// typing box, because a signed-out note never reaches Ari. Signed in: the typing box first. Display only; the server decides.
describe("ariPanelMode", () => {
  it("1. waits for sign-in to load before showing either version (no flash of the wrong one)", () => {
    expect(ariPanelMode({ isLoaded: false, isSignedIn: undefined, waitedTooLong: false })).toBe("loading");
    expect(ariPanelMode({ isLoaded: false, isSignedIn: true, waitedTooLong: false })).toBe("loading");
  });
  it("2. signed out once loaded: the two cards", () => {
    expect(ariPanelMode({ isLoaded: true, isSignedIn: false, waitedTooLong: false })).toBe("signed-out");
  });
  it("3. signed in once loaded: the typing box", () => {
    expect(ariPanelMode({ isLoaded: true, isSignedIn: true, waitedTooLong: false })).toBe("signed-in");
    expect(ariPanelMode({ isLoaded: true, isSignedIn: true, waitedTooLong: true })).toBe("signed-in");
  });
  it("4. if sign-in never loads, the quick summary still works after a wait (the server still decides)", () => {
    expect(ariPanelMode({ isLoaded: false, isSignedIn: undefined, waitedTooLong: true })).toBe("signed-out");
    expect(ARI_AUTH_WAIT_MS).toBeGreaterThanOrEqual(5_000);
  });
});

describe("U48 wording (Lance's)", () => {
  it("5. the two signed-out cards and the signed-in box label", () => {
    expect(ARI_SIGN_IN_TITLE).toBe("Sign in to unlock Ari's full answers");
    expect(ARI_SIGN_IN_LINE).toBe("Ask your own question and get an answer about these programs.");
    expect(ARI_SIGN_IN_BUTTON).toBe("Sign in to ask Ari");
    expect(ARI_QUICK_TITLE).toBe("No account? Get a quick summary");
    expect(ARI_QUICK_BUTTON).toBe("Get my quick summary");
    expect(ARI_NOTE_LABEL).toBe("What do you want to ask Ari?");
  });
});

describe("AriSignInCard", () => {
  const html = renderToStaticMarkup(createElement(AriSignInCard, { href: "/sign-in?redirect_url=%2Fari%3Fids%3Da%252Cb" }));

  it("6. the heading, the line, and one amber 'Sign in to ask Ari' link to the given address", () => {
    expect(html).toContain("Sign in to unlock Ari&#x27;s full answers");
    expect(html).toContain("Ask your own question and get an answer about these programs.");
    expect(html).toMatch(/<a[^>]*href="\/sign-in\?redirect_url=%2Fari%3Fids%3Da%252Cb"[^>]*>Sign in to ask Ari<\/a>/);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain("bg-action");
  });

  it("7. the glow pulses only when motion is allowed (none with Reduce Motion), and there is no typing box", () => {
    expect(html).toMatch(/motion-safe:animate-\[ari-glow/);
    expect(html).not.toMatch(/<textarea|<input/);
  });
});
