import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { TAP_QUESTIONS } from "@/lib/ari/tapAnswers";
import { PREVIEW_AS_OF, landingPreview } from "@/lib/landingPreview";
import { FLYER_COMPARE_HREF, FLYER_IDS, flyerCards } from "@/lib/story/flyers";
import { ASK_ARI_HREF } from "@/lib/story/roadGeometry";

// U41 rework (Lance, Dec 8): no blank gaps, a pinned top bar, hero → two flyers → the road → Meet Ari → call to action.
const html = renderToStaticMarkup(createElement(LandingPage));
const clean = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const section = (name: string, next: string | null) => {
  const start = html.indexOf(`data-scene="${name}"`);
  expect(start, name).toBeGreaterThan(-1);
  return html.slice(start, next ? html.indexOf(`data-scene="${next}"`) : html.indexOf("</main>"));
};
const css = readFileSync("src/app/globals.css", "utf8");

describe("flyers: the two programs, from landingPreview's code", () => {
  it("are CashOut Crew and Peer Support Specialist Scholarship, in that order", () => {
    expect(FLYER_IDS).toEqual(["prog-cashout-crew", "prog-peer-support"]);
    const cards = flyerCards(landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF));
    expect(cards.map((c) => c.name)).toEqual(["CashOut Crew", "Peer Support Specialist Scholarship"]);
  });

  it("are exactly the landingPreview cards (numbers never typed in)", () => {
    const all = landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF);
    expect(flyerCards(all)).toEqual(all.filter((c) => c.id === "prog-cashout-crew" || c.id === "prog-peer-support"));
  });

  it("skip a program that isn't there, instead of inventing it", () => {
    const all = landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF).filter((c) => c.id !== "prog-peer-support");
    expect(flyerCards(all).map((c) => c.id)).toEqual(["prog-cashout-crew"]);
  });

  it("the Compare button compares exactly these two", () => {
    expect(FLYER_COMPARE_HREF).toBe("/compare?ids=prog-cashout-crew,prog-peer-support");
  });
});

describe("the flyers section", () => {
  const f = () => section("flyers", "how");

  it("asks 'Which one would you take?' with the Time is currency words as its intro (Lance's sentences kept)", () => {
    const words = clean(f());
    expect(words).toContain("Which one would you take?");
    expect(words).toContain("Time is currency.");
    expect(words).toContain(
      "Most of us need money right out the gate, and it's easy to bounce from one stipend program to the next without knowing which ones actually lead somewhere.",
    );
    expect(words).toContain("See where the road goes before you spend yours.");
  });

  it("has the Sample data label and the counts note", () => {
    const words = clean(f());
    expect(words).toContain("Sample data, not real opportunities.");
    expect(words).toContain("Counts are people who got a job within 90 days of leaving, among those whose outcome is known.");
  });

  it("each flyer shows its pay tag, then where it led, with the numbers from code", () => {
    for (const card of flyerCards(landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF))) {
      const at = f().indexOf(`href="/programs/${card.id}"`);
      expect(at).toBeGreaterThan(-1);
      const flyer = clean(f().slice(at, f().indexOf("</a>", at)));
      expect(flyer).toContain(card.payText);
      if (card.outcome.kind === "shown") expect(flyer).toContain(`${card.outcome.jobCount} of ${card.outcome.knownCount} got a job within 90 days of leaving`);
      expect(flyer.indexOf(card.payText)).toBeLessThan(flyer.indexOf("got a job"));
    }
  });

  it("both flyers get the same size and color treatment (the same classes on every part)", () => {
    const shape = (id: string) => {
      const at = f().indexOf(`href="/programs/${id}"`);
      const a = f().slice(f().lastIndexOf("<a", at), f().indexOf("</a>", at));
      return [...a.matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
    };
    expect(shape("prog-cashout-crew")).toEqual(shape("prog-peer-support"));
  });

  it("no green or red, no percentages, no winner; 'No cash' is shown as a plain fact", () => {
    expect(f()).not.toMatch(/\b(text|bg|border)-(green|red|emerald|rose|lime)-/);
    const words = clean(f());
    expect(words).not.toContain("%");
    expect(words.toLowerCase()).not.toMatch(/\bbest\b|\bwinner\b|\bbetter\b|\branked?\b|\bonly\b/);
    expect(words).toContain("No cash — Tuition covered");
  });
});

describe("Meet Ari", () => {
  const a = () => section("ari", "start");

  it("stands out with its own heading and one plain sentence, labelled as an AI guide", () => {
    const words = clean(a());
    expect(a()).toMatch(/<h2[^>]*>Meet Ari, your AI guide\.<\/h2>/);
    expect(words).toContain("Ari explains the trade-offs between the programs you compare, in plain words, and leaves the choice to you.");
  });

  it("shows a sample situation built from Ari's own tap answers, labelled as a sample", () => {
    const words = clean(a());
    expect(words).toContain("Sample situation");
    const labels = TAP_QUESTIONS.flatMap((q) => q.options.map((o) => o.label));
    const shown = ["Yes, this month", "Only a short while", "Under 20"];
    for (const l of shown) {
      expect(labels).toContain(l);
      expect(words).toContain(l);
    }
  });

  it("lists what Ari helps with: its three tap questions, word for word", () => {
    const words = clean(a());
    for (const q of TAP_QUESTIONS) expect(words).toContain(q.question);
  });

  it("invents no answer: nothing in quotes from Ari, and no 'Ari says'", () => {
    expect(clean(a())).not.toMatch(/Ari says|Ari's answer|Ari's take/i);
  });

  it("one button: Ask Ari", () => {
    const buttons = [...a().matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)].map((m) => clean(m[1]).trim());
    expect(buttons).toEqual(["Ask Ari"]);
    expect(a()).toContain(`href="${ASK_ARI_HREF.replace(/&/g, "&amp;")}"`);
  });
});

describe("no blank gaps, nothing fades out", () => {
  it("no section uses the moving StoryScene wrapper any more (sections never fade or slide away)", () => {
    expect(readFileSync("src/app/page.tsx", "utf8")).not.toMatch(/StoryScene/);
  });

  it("sections are at most 96 px apart: 48 px of padding above and below each section's content at most", () => {
    for (const m of html.matchAll(/<section[^>]*data-scene="([^"]+)"[^>]*>/g)) {
      if (m[1] === "hero") continue;
      const tag = m[0];
      const py = /\bpy-(\d+)\b/.exec(tag);
      expect(py, m[1]).not.toBeNull();
      expect(Number(py![1]) * 4, m[1]).toBeLessThanOrEqual(48);
      expect(tag, m[1]).not.toMatch(/\b(pt|pb|my|mt|mb)-\d/);
    }
  });
});

describe("the top bar stays pinned and solid", () => {
  // Read from the source: rendering the bar needs Clerk's provider (its Sign in link).
  const bar = readFileSync("src/components/SiteHeader.tsx", "utf8");

  it("is sticky at the top, above the page, with a solid background", () => {
    const header = /<header[^>]*className="([^"]*)"/.exec(bar)![1].split(" ");
    for (const c of ["sticky", "top-0", "min-h-16", "bg-background"]) expect(header).toContain(c);
    expect(header.some((c) => /^z-\d+$/.test(c))).toBe(true);
    expect(header.some((c) => /^bg-background\/\d+/.test(c) || c.includes("backdrop"))).toBe(false);
  });

  it("is at least 4rem tall, and the landing keeps everything (keyboard focus, #anchors) out from under it", () => {
    // In rem, like the bar, so both grow together with a larger browser font.
    const pad = /html:has\(\.landing-story\)\s*\{[^}]*scroll-padding-top:\s*([\d.]+)rem/.exec(css);
    expect(pad).not.toBeNull();
    expect(Number(pad![1])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("entrances", () => {
  it("are springs and only after hydration: the first HTML has nothing hidden or moved", () => {
    expect(html).not.toMatch(/opacity:\s*0(?![.\d]*[1-9])/);
    expect(html).not.toMatch(/transform:/);
  });
});
