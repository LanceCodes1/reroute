import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ariSignInHref, askAriButtonVariant, ariPanelMode } from "@/lib/ariInvite";
import { AriSignInCard } from "@/components/AriSignInCard";

// U5: a clear invite to Ari's full take for signed-out visitors on /compare.
describe("ariSignInHref", () => {
  it("1. goes to sign-in and comes back to the same comparison", () => {
    expect(ariSignInHref("/compare?ids=prog-cashout-crew,prog-night-aide")).toBe(
      "/sign-in?redirect_url=%2Fcompare%3Fids%3Dprog-cashout-crew%2Cprog-night-aide",
    );
  });

  it("2. only same-site paths come back; anything else returns to /compare", () => {
    for (const bad of ["https://evil.example/x", "//evil.example/x", "/\\evil.example", "javascript:alert(1)", ""]) {
      expect(ariSignInHref(bad), bad).toBe("/sign-in?redirect_url=%2Fcompare");
    }
  });
});

// U48 (Lance approved, signed-out wording and buttons): the invite became the sign-in card, which stays put signed out
// (the quick summary no longer carries its own sign-in link, so there is still exactly one). Same checks, new words.
describe("ariPanelMode (was showAriInvite)", () => {
  it("3. the sign-in card shows only once Clerk has loaded and the visitor is signed out", () => {
    expect(ariPanelMode({ isLoaded: true, isSignedIn: false, waitedTooLong: false })).toBe("signed-out");
    expect(ariPanelMode({ isLoaded: false, isSignedIn: false, waitedTooLong: false })).toBe("loading");
    expect(ariPanelMode({ isLoaded: true, isSignedIn: true, waitedTooLong: false })).toBe("signed-in");
  });

  // The one-sign-in-link rule (the summary has no link of its own signed out) is checked in e2e ari-invite and u48-ari-clear.
  it("4. the sign-in card still shows signed out if Clerk is slow to load (after the wait)", () => {
    expect(ariPanelMode({ isLoaded: false, isSignedIn: undefined, waitedTooLong: true })).toBe("signed-out");
  });
});

describe("AriSignInCard (was AriSignInInvite)", () => {
  const html = renderToStaticMarkup(createElement(AriSignInCard, { href: "/sign-in?redirect_url=%2Fcompare" }));

  it("5. one short line on what Ari adds", () => {
    expect(html).toContain("Ask your own question and get an answer about these programs.");
  });

  it("6. a primary 'Sign in to ask Ari' link to the given href", () => {
    expect(html).toMatch(/<a[^>]*href="\/sign-in\?redirect_url=%2Fcompare"[^>]*>Sign in to ask Ari<\/a>/);
    expect(html).toContain("bg-action");
  });
});

// Lance's tweak (Dec 6): signed out, the invite is the only primary (amber) button; the quick-summary button is outline.
describe("askAriButtonVariant", () => {
  it("7. signed out: outline, so the invite is the one primary button", () => {
    expect(askAriButtonVariant({ isLoaded: true, isSignedIn: false })).toBe("outline");
  });
  it("8. signed in, or before Clerk has loaded: the usual primary button", () => {
    expect(askAriButtonVariant({ isLoaded: true, isSignedIn: true })).toBe("default");
    expect(askAriButtonVariant({ isLoaded: false, isSignedIn: undefined })).toBe("default");
  });
});
