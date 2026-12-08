import { describe, expect, it } from "vitest";
import { ADMIN_SIGN_IN_HREF, headerSignInHref, safeReturnPath } from "@/lib/signInReturn";

const back = (href: string) => new URL(href, "https://site.test").searchParams.get("redirect_url");
const at = (pathname: string, search = "", hash = "") => headerSignInHref({ pathname, search, hash });

describe("safeReturnPath: same-site paths only", () => {
  it.each([
    ["/programs", "/programs"],
    ["/compare?ids=prog-a,prog-b", "/compare?ids=prog-a,prog-b"],
    ["/programs/prog-a#share", "/programs/prog-a#share"],
    ["/routes?tab=2", "/routes?tab=2"],
  ])("keeps %s", (input, want) => {
    expect(safeReturnPath(input)).toBe(want);
  });

  it.each([
    "https://evil.example/x",
    "http://evil.example",
    "//evil.example",
    "//evil.example/programs",
    "/\\evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    " /programs",
    "javascript:alert(1)",
    "data:text/html,hi",
    "programs",
    "",
    "/sign-in",
    "/sign-in?redirect_url=%2Fprograms",
    "/sign-in/factor-one",
    "/" + "a".repeat(2100),
  ])("refuses %j", (input) => {
    expect(safeReturnPath(input)).toBeNull();
  });

  it("refuses non-strings", () => {
    for (const v of [null, undefined, 42, {}, ["/programs"]]) expect(safeReturnPath(v)).toBeNull();
  });

  it("an encoded double slash stays a path on this site", () => {
    expect(safeReturnPath("/%2F%2Fevil.example")).toBe("/%2F%2Fevil.example");
  });
});

describe("headerSignInHref: back to the page you were on", () => {
  it("keeps the page and its ?ids", () => {
    const href = at("/compare", "?ids=prog-cashout-crew,prog-gold-coast-solar");
    expect(href.startsWith("/sign-in?redirect_url=")).toBe(true);
    expect(back(href)).toBe("/compare?ids=prog-cashout-crew,prog-gold-coast-solar");
  });

  it("works for a program page and the browse page", () => {
    expect(back(at("/programs/prog-cashout-crew"))).toBe("/programs/prog-cashout-crew");
    expect(back(at("/programs"))).toBe("/programs");
  });

  it("home is a bare /sign-in (which lands on /)", () => {
    expect(at("/")).toBe("/sign-in");
  });

  it("on /sign-in it keeps a safe redirect_url, so the link never points at itself", () => {
    expect(back(at("/sign-in", "?redirect_url=%2Fcompare%3Fids%3Dprog-a%2Cprog-b"))).toBe("/compare?ids=prog-a,prog-b");
    expect(at("/sign-in")).toBe("/sign-in");
    expect(at("/sign-in/factor-one", "?redirect_url=%2Fprograms")).toBe("/sign-in?redirect_url=%2Fprograms");
  });

  it.each([
    "?redirect_url=https%3A%2F%2Fevil.example",
    "?redirect_url=%2F%2Fevil.example",
    "?redirect_url=%2F%5Cevil.example",
    "?redirect_url=javascript%3Aalert(1)",
    "?redirect_url=%2Fsign-in",
  ])("on /sign-in a hostile redirect_url (%s) becomes a bare /sign-in", (search) => {
    expect(at("/sign-in", search)).toBe("/sign-in");
  });

  it("a hostile current address falls back to a bare /sign-in", () => {
    expect(at("//evil.example")).toBe("/sign-in");
  });
});

describe("Admin's own Sign in", () => {
  it("returns to /navigator", () => {
    expect(ADMIN_SIGN_IN_HREF).toBe("/sign-in?redirect_url=%2Fnavigator");
  });
});
