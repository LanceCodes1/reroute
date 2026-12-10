import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FLYER_CARD_LINE, FlyerDropCard } from "@/components/FlyerDropCard";
import { guideFor } from "@/lib/guide";

// Admin additions (Lance, Dec 9): Flyer Drop is hard to miss on /navigator, and /navigator gets "Show me how".
const html = renderToStaticMarkup(createElement(FlyerDropCard));
const plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("the Flyer Drop card on /navigator", () => {
  it("has the camera icon, the title, Lance's line, and one clear button to the photo page", () => {
    expect(FLYER_CARD_LINE).toBe("Snap a program flyer. Reroute drafts the listing; you check every field before it counts.");
    expect(html).toContain("data-flyer-card");
    expect(html).toMatch(/<h2[^>]*>Add from a flyer<\/h2>/);
    expect(plain(html)).toContain(FLYER_CARD_LINE);
    expect(html).toMatch(/lucide-camera/);
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], plain(m[2])]);
    expect(links).toEqual([["/navigator/programs/new?from=flyer", "Add from a flyer"]]);
    expect(html).not.toContain("<button");
  });

  it("sits at the top of the signed-in navigator view, only when Flyer Drop is on; the small outline button is gone", () => {
    const page = readFileSync("src/app/navigator/page.tsx", "utf8");
    expect(page).toMatch(/flyerDropEnabled\(process\.env\.FLYER_DROP_DISABLED\) && <FlyerDropCard \/>/);
    // Above the admin guide and the pending reports.
    expect(page.indexOf("<FlyerDropCard />")).toBeLessThan(page.indexOf("<AdminGuide />"));
    expect(page).not.toContain('href="/navigator/programs/new?from=flyer"');
  });
});

describe("Show me how on /navigator", () => {
  const guide = guideFor("/navigator")!;
  const words = (steps: typeof guide.steps) => steps.map((s) => s.parts.map((p) => (p.control ? `**${p.text}**` : p.text)).join(""));

  it("has three steps in Lance's words, naming real controls", () => {
    expect(words(guide.steps)).toEqual([
      "Tap **Add from a flyer** and take or upload a photo.",
      "Check every field Reroute filled in. Blank means the flyer didn't say.",
      "Press **Add program** only when it's right; nothing counts until you do.",
    ]);
  });

  it("visitors (signed out, no role, or Flyer Drop off) get steps that don't name the missing card", () => {
    expect(guide.empty?.whenMissing).toBe("[data-flyer-card]");
    expect(words(guide.empty!.steps).join(" ")).not.toContain("Add from a flyer");
    expect(words(guide.empty!.steps)[0]).toContain("**Sign in**");
  });
});
