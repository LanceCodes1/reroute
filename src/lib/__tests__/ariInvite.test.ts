import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ARI_INVITE_LINE, ariSignInHref, askAriButtonVariant, showAriInvite } from "@/lib/ariInvite";
import { AriSignInInvite } from "@/components/AriSignInInvite";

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

describe("showAriInvite", () => {
  it("3. shows only once Clerk has loaded and the visitor is signed out", () => {
    expect(showAriInvite({ isLoaded: true, isSignedIn: false, resultAccess: null })).toBe(true);
    expect(showAriInvite({ isLoaded: false, isSignedIn: false, resultAccess: null })).toBe(false);
    expect(showAriInvite({ isLoaded: true, isSignedIn: true, resultAccess: null })).toBe(false);
  });

  it("4. steps aside while a quick summary shows its own sign-in link (no duplicate), and comes back after", () => {
    expect(showAriInvite({ isLoaded: true, isSignedIn: false, resultAccess: "quick" })).toBe(false);
    expect(showAriInvite({ isLoaded: true, isSignedIn: false, resultAccess: "live" })).toBe(true);
  });
});

describe("AriSignInInvite", () => {
  const html = renderToStaticMarkup(createElement(AriSignInInvite, { href: "/sign-in?redirect_url=%2Fcompare" }));

  it("5. one short line on what Ari adds", () => {
    expect(ARI_INVITE_LINE).toBe("Sign in to get Ari's take: your answers explained in plain words.");
    expect(html).toContain("Sign in to get Ari&#x27;s take: your answers explained in plain words.");
  });

  it("6. a primary 'Sign in for Ari's full take' link to the given href", () => {
    expect(html).toMatch(/<a[^>]*href="\/sign-in\?redirect_url=%2Fcompare"[^>]*>Sign in for Ari&#x27;s full take<\/a>/);
    expect(html).toContain("bg-action");
  });
});

// Lance's tweak (Dec 6): signed out, the invite is the only primary (amber) button; "Ask Ari" (quick summary) is outline.
describe("askAriButtonVariant", () => {
  it("7. signed out: outline, so the invite is the one primary button", () => {
    expect(askAriButtonVariant({ isLoaded: true, isSignedIn: false })).toBe("outline");
  });
  it("8. signed in, or before Clerk has loaded: the usual primary button", () => {
    expect(askAriButtonVariant({ isLoaded: true, isSignedIn: true })).toBe("default");
    expect(askAriButtonVariant({ isLoaded: false, isSignedIn: undefined })).toBe("default");
  });
});
