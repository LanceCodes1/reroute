import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { HOME_ITEM, activeKey, mobileNav, navItems } from "@/lib/appShell";
import { ariSignInHref } from "@/lib/ariInvite";

// U37 add-on (Lance approved the small app-menu change): a Home item, and the landing page as everyone's first stop.
describe("Home item", () => {
  it("is Home, pointing at the landing page", () => {
    expect(HOME_ITEM).toEqual({ key: "home", label: "Home", href: "/" });
  });

  it("is its own item, so the existing sidebar and More lists stay as they were (Home is drawn first, before them)", () => {
    expect(navItems(true).map((i) => i.key)).not.toContain("home");
    expect(mobileNav(true).more.map((i) => i.key)).not.toContain("home");
    expect(mobileNav(true).primary.map((i) => i.key)).not.toContain("home");
  });

  it("is never highlighted inside the app (the landing page has no sidebar)", () => {
    expect(activeKey("/")).toBeNull();
  });
});

describe("first stop: a fresh visit shows the landing page", () => {
  const read = (p: string) => readFileSync(p, "utf8");

  it("no redirect or rewrite in the Next config, and the proxy only runs Clerk (it sends nobody anywhere)", () => {
    const config = read("next.config.ts");
    expect(config).not.toMatch(/redirects|rewrites/);
    const proxy = read("src/proxy.ts");
    expect(proxy).not.toMatch(/redirect|rewrite/i);
    expect(proxy).toMatch(/matcher: \["\/navigator\/:path\*", "\/sign-in\/:path\*", "\/compare", "\/ari"\]/); // not "/" (U39, Lance approved: "/ari" added)
  });

  it("the installed app starts on the landing page", () => {
    const m = manifest();
    expect(m.start_url).toBe("/");
    expect(m.scope).toBe("/");
    expect(m.display).toBe("browser"); // opens like the website, nothing else changes
  });

  it("signing out goes to the landing page", () => {
    expect(read("src/app/layout.tsx")).toMatch(/afterSignOutUrl="\/"/);
  });

  it("signing in from Ari comes back to the same comparison", () => {
    const ids = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
    expect(new URLSearchParams(ariSignInHref(ids).split("?")[1]).get("redirect_url")).toBe(ids);
  });

  it("signing in from Admin (no return address) comes back to Admin", () => {
    expect(read("src/app/sign-in/[[...sign-in]]/page.tsx")).toMatch(/fallbackRedirectUrl="\/navigator"/);
  });
});
