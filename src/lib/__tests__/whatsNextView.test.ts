import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WhatsNextView } from "@/components/WhatsNextView";
import { AboutView } from "@/components/AboutView";

// L2 "What's next": calm, short, honest. Text with tags removed and entities decoded, so copy matches word for word.
const html = renderToStaticMarkup(createElement(WhatsNextView));
const plain = (s: string) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
const text = plain(html);
const section = (key: string) => {
  const start = html.indexOf(`data-section="${key}"`);
  const end = html.indexOf("</section>", start);
  return html.slice(start, end);
};
const items = (key: string) => [...section(key).matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1]));

describe("WhatsNextView", () => {
  // Changed Dec 8, 2026 (U43, Lance approved label-location changes): the label lives in the app header on every app page
  // (appFrame.test.ts), so the page no longer repeats it.
  it("is labeled Sample data by the app header (not its own copy), and has one h1, 'What's next'", () => {
    expect(text).not.toContain("Sample data, not real opportunities.");
    expect((html.match(/<h1[ >]/g) ?? []).length).toBe(1);
    expect(html).toMatch(/<h1[^>]*>What&#x27;s next<\/h1>/);
  });

  // Changed Dec 9, 2026 (Flyer Drop v1, Lance approved updating the what's-next tests): Flyer Drop moves to Live today,
  // last, with the scope.md sentence Lance gave word for word.
  // Changed Dec 14, 2026 (radar sweep Dec 14, Lance approved): four more live features (titles only, except Ari Copilot's line).
  it("lists the ten live features in order", () => {
    const live = items("live");
    expect(live).toHaveLength(10);
    const titles = [...section("live").matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => plain(m[1]));
    expect(titles).toEqual(["Compare programs", "Path Builder", "Ask Ari", "Navigator approval", "Reroute in Claude", "Flyer Drop", "Build my stack", "Sample routes", "Ari Copilot", "The two-minute story video"]);
    expect(live[8]).toContain("Type or talk, answers out loud.");
    expect(section("live")).not.toContain("Coming soon");
    // Each line was checked against the code (L2); pinned so a rewrite can't drift into something untrue.
    const sentences = [
      "Put two or three paid programs side by side, with pay first and where each one led.",
      "See what each path could earn month by month, and where people tended to stop.",
      "Ari explains the numbers and the trade-offs. You make the decision.",
      "Reports from people who went through a program count only after a navigator approves them.",
      "Add Reroute to Claude to look up programs, pay and outcomes. It only reads and can't change anything.",
      "Snap a photo of a program flyer, and Reroute turns it into a listing for a navigator to approve.",
    ];
    live.slice(0, sentences.length).forEach((item, i) => expect(item).toContain(sentences[i])); // the four new ones are titles (Ari Copilot checked above)
  });

  // Changed Dec 8, 2026 (U45, Lance approved the matching whatsNextView changes): My Route joins as a fourth card, and
  // Flyer Drop's sentence is Lance's new one (paste, not photo). Reroute Inside and Route sharing are unchanged.
  // Changed Dec 9, 2026 (Flyer Drop v1, Lance approved): Flyer Drop left Coming next for Live today; the other three stay.
  it("lists Reroute Inside, Route sharing and My Route in that order, each tagged Coming soon, in Lance's words", () => {
    const next = items("next");
    expect(next).toHaveLength(3);
    const titles = [...section("next").matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => plain(m[1]));
    expect(titles).toEqual(["Reroute Inside", "Route sharing", "My Route"]);
    const sentences = [
      "Plan your route before release, with lessons learned from people already home.",
      "Share your route to help the next person coming home. No names, and a navigator approves it first.",
      "Save the routes you're weighing and come back to them.",
    ];
    next.forEach((item, i) => {
      expect(item).toContain("Coming soon");
      expect(item).toContain(sentences[i]);
    });
  });

  it("says plainly that today's programs are sample data", () => {
    expect(text).toContain(
      "Today's programs are sample data. Real programs come after testing with navigators and partners.",
    );
  });

  // Changed Dec 8, 2026 (U45, Lance approved): Flyer Drop's and My Route's cards link to their preview pages. Still one
  // button (Explore programs), and still no <button>.
  // Changed Dec 14, 2026 (radar sweep Dec 14, Lance approved): Flyer Drop's link says "Send a flyer" and goes to the live page.
  // Changed Dec 14, 2026 (Lance approved: coming-soon previews, Dec 14): Reroute Inside and Route sharing link to their
  // new preview pages, like My Route.
  it("has one button, Explore programs, going to /programs, plus Send a flyer and the three preview links on their cards", () => {
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], plain(m[2])]);
    expect(links).toEqual([
      ["/flyer-drop", "Send a flyer →"],
      ["/whats-next/reroute-inside", "See the Reroute Inside preview →"],
      ["/whats-next/route-sharing", "See the Route sharing preview →"],
      ["/whats-next/my-route", "See the My Route preview →"],
      ["/programs", "Explore programs"],
    ]);
    // Flyer Drop v1 (Lance approved): its card, and the link to its example page, now sit in Live today.
    expect(section("live")).toContain('href="/flyer-drop"');
    expect(section("next")).not.toContain('href="/whats-next/flyer-drop"');
    expect(html).not.toContain("<button");
  });

  it("makes no dates, numbers or partner names", () => {
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/%|\b(19|20)\d\d\b|January|February|March|April|May|June|July|August|September|October|November|December|Q[1-4]|spring|summer|fall|winter/i);
    expect(text).not.toMatch(/Edovo|CDCR|partnered with|in partnership/i);
    expect(text).not.toMatch(/\b(will|guarantee|promise)\b/i);
  });
});

describe("About links to What's next", () => {
  it("has a quiet link to /whats-next", () => {
    const about = renderToStaticMarkup(createElement(AboutView));
    expect(about).toMatch(/<a [^>]*href="\/whats-next"[^>]*>What(&#x27;|')s next →<\/a>/);
  });
});
