import { describe, expect, it } from "vitest";
import { bypassOutcome, cookiesFromSetCookie, needsBypass } from "@/lib/previewBypass";

describe("needsBypass", () => {
  it("is true only for https preview hosts under .vercel.app", () => {
    expect(needsBypass("https://reroute-git-c3-bypass-header-lance-codes-1.vercel.app")).toBe(true);
    expect(needsBypass("https://reroute-abc123-lance-codes-1.vercel.app/programs")).toBe(true);
    expect(needsBypass("https://REROUTE-GIT-X.VERCEL.APP")).toBe(true);
  });

  it("is false for local, production and everything else", () => {
    expect(needsBypass(undefined)).toBe(false);
    expect(needsBypass("")).toBe(false);
    expect(needsBypass("http://localhost:3000")).toBe(false);
    expect(needsBypass("http://localhost:3002")).toBe(false);
    expect(needsBypass("https://reroutenav.com")).toBe(false);
    expect(needsBypass("https://reroute-puce.vercel.app.example.com")).toBe(false);
  });

  it("does not match lookalike hosts or non-https", () => {
    expect(needsBypass("https://vercel.app")).toBe(false);
    expect(needsBypass("https://evilvercel.app")).toBe(false);
    expect(needsBypass("https://vercel.app.evil.com")).toBe(false);
    expect(needsBypass("http://reroute-git-x.vercel.app")).toBe(false);
    expect(needsBypass("https://clerk.example.vercel.app.attacker.net")).toBe(false);
  });

  it("is false for text that is not a URL", () => {
    expect(needsBypass("not a url")).toBe(false);
    expect(needsBypass("reroute.vercel.app")).toBe(false);
  });
});

describe("cookiesFromSetCookie", () => {
  const NOW = 1_700_000_000_000;
  const HOST = "reroute-git-x.vercel.app";

  it("parses name, value, flags and Max-Age", () => {
    const [c] = cookiesFromSetCookie(["_vercel_jwt=abc.def.ghi; Max-Age=3600; Path=/; Secure; HttpOnly; SameSite=Lax"], HOST, NOW);
    expect(c).toEqual({
      name: "_vercel_jwt",
      value: "abc.def.ghi",
      domain: HOST,
      path: "/",
      expires: Math.floor(NOW / 1000) + 3600,
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
    });
  });

  it("keeps '=' inside the value", () => {
    const [c] = cookiesFromSetCookie(["t=a=b==; Path=/"], HOST, NOW);
    expect(c.value).toBe("a=b==");
  });

  it("pins every cookie to the given host, ignoring a Domain attribute", () => {
    const [c] = cookiesFromSetCookie(["t=1; Domain=.clerk.accounts.dev; Path=/"], HOST, NOW);
    expect(c.domain).toBe(HOST);
  });

  it("defaults: path /, session cookie (-1), not httpOnly/secure, SameSite Lax", () => {
    const [c] = cookiesFromSetCookie(["t=1"], HOST, NOW);
    expect(c).toMatchObject({ path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" });
  });

  it("reads SameSite case-insensitively and supports None and Strict", () => {
    expect(cookiesFromSetCookie(["a=1; samesite=none"], HOST, NOW)[0].sameSite).toBe("None");
    expect(cookiesFromSetCookie(["a=1; SAMESITE=STRICT"], HOST, NOW)[0].sameSite).toBe("Strict");
    expect(cookiesFromSetCookie(["a=1; SameSite=Bogus"], HOST, NOW)[0].sameSite).toBe("Lax");
  });

  it("reads Expires when there is no Max-Age, and Max-Age wins when both exist", () => {
    const exp = new Date(NOW + 7_200_000).toUTCString();
    expect(cookiesFromSetCookie([`a=1; Expires=${exp}`], HOST, NOW)[0].expires).toBe(Math.floor((NOW + 7_200_000) / 1000));
    expect(cookiesFromSetCookie([`a=1; Expires=${exp}; Max-Age=60`], HOST, NOW)[0].expires).toBe(Math.floor(NOW / 1000) + 60);
  });

  it("uses a session cookie for a bad Max-Age or Expires", () => {
    expect(cookiesFromSetCookie(["a=1; Max-Age=soon"], HOST, NOW)[0].expires).toBe(-1);
    expect(cookiesFromSetCookie(["a=1; Expires=whenever"], HOST, NOW)[0].expires).toBe(-1);
  });

  it("skips entries with no name or no '='", () => {
    expect(cookiesFromSetCookie(["", "justtext", "=novalue-name; Path=/", "ok=1"], HOST, NOW).map((c) => c.name)).toEqual(["ok"]);
  });

  it("returns an empty list when there are no cookies", () => {
    expect(cookiesFromSetCookie([], HOST, NOW)).toEqual([]);
  });

  it("handles several cookies in order", () => {
    expect(cookiesFromSetCookie(["a=1", "b=2"], HOST, NOW).map((c) => [c.name, c.value])).toEqual([["a", "1"], ["b", "2"]]);
  });
});

describe("bypassOutcome", () => {
  it("is cookie when Vercel redirects with a cookie", () => {
    expect(bypassOutcome(307, 1)).toBe("cookie");
    expect(bypassOutcome(308, 2)).toBe("cookie");
    expect(bypassOutcome(200, 1)).toBe("cookie");
  });

  it("is unprotected for a 2xx with no cookie (protection is off)", () => {
    expect(bypassOutcome(200, 0)).toBe("unprotected");
    expect(bypassOutcome(204, 0)).toBe("unprotected");
  });

  it("fails on a redirect with no cookie", () => {
    expect(bypassOutcome(307, 0)).toBe("failed");
    expect(bypassOutcome(308, 0)).toBe("failed");
  });

  it("fails on the login redirect, auth errors and server errors, even when a cookie came back", () => {
    for (const status of [301, 302, 303, 401, 403, 404, 500, 502, 503]) {
      expect(bypassOutcome(status, 0), `${status} no cookie`).toBe("failed");
      expect(bypassOutcome(status, 1), `${status} with cookie`).toBe("failed");
    }
  });

  it("fails on a status that is not a real HTTP status", () => {
    expect(bypassOutcome(0, 1)).toBe("failed");
    expect(bypassOutcome(Number.NaN, 1)).toBe("failed");
  });
});
