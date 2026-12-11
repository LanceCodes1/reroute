import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CreatorView } from "@/components/CreatorView";

// U19 render test. Lance's copy is checked word for word (apostrophes are HTML-escaped in the markup).
const render = (props: Parameters<typeof CreatorView>[0] = {}) => renderToStaticMarkup(createElement(CreatorView, props));
const html = render();
const text = (s: string) => s.replace(/'/g, "&#x27;");

const COPY = [
  "Lance Gonzalez",
  // Dec 11 (Lance approved): the title under the name is now "AI Practitioner & Reentry Technologist"; test 2b checks it exactly.
  "Lance Gonzalez is an AI practitioner and reentry technologist. After roughly two decades on a life sentence, he came home in March 2025 and hit the ground running. He's been a participant, a navigator and now a builder in reentry, and Reroute is the tool he wished he'd had.",
  "Inside, Lance treated every year as preparation: studying, troubleshooting, brainstorming and working through ideas with others. He earned multiple degrees across different fields, mentored others, volunteered, and kept a clean record when it counted most.",
  "At his initial Board of Parole Hearings, he was found suitable and deemed no longer a risk to society, an outcome where the stakes are high and the odds are low. A governor's review, a full-board en banc process and a statewide court case affecting many people serving life sentences stood between him and home. Fortunately, he cleared every hurdle, and with the district attorney recommending his resentencing, he came home in March 2025.",
  "A lifelong student with seven degrees and counting, backed by mentors who help him sharpen every new skill.",
  "Lance is building at the intersection of tech, reentry and entrepreneurship. He wants to show the creative side of AI (video, avatars, storytelling) alongside what's under the hood: the frameworks and workflows that make it work. He wants to bring both to the places that shaped him: community centers, schools, juvenile halls and back inside prisons, in person and online. His goal: stability for his family, and a lasting path for the people coming home after him.",
];
const SINCE = [
  "Graduate, The Knowledge House (AI Business Solutions), with IBM Generative AI Engineering on Coursera",
  "California Justice Leaders Fellow (AmeriCorps), community navigator at Mass Liberation",
  "Case Manager, Reentry Services, Re-Evolution",
  "Technical Facilitator and Teaching Assistant, Firme Coding",
  "AI Builder, Next Chapter, where he built Reroute",
  "AI Tech Corps (TKH × OptimaNova AI)",
  "Defy Ventures entrepreneurship bootcamp",
  "Computer Science, Cal State LA",
  "Founder, The Reframe Network",
];

describe("CreatorView", () => {
  it("1. one h1 'Meet the creator' and the three section h2s, in order", () => {
    expect(html.match(/<h1[^>]*>([^<]*)<\/h1>/g)).toEqual([expect.stringContaining(">Meet the creator<")]);
    const h2s = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((m) => m[1]);
    expect(h2s).toEqual(["The road home", "Since coming home", text("What's next")]);
  });

  it("2. Lance's copy, word for word", () => {
    for (const line of COPY) expect(html, line.slice(0, 40)).toContain(text(line));
  });

  it("2b. the title under the name reads exactly 'AI Practitioner & Reentry Technologist' (Lance, Dec 11)", () => {
    expect(html).toContain(">AI Practitioner &amp; Reentry Technologist</p>");
    expect(html).not.toContain(">AI practitioner and reentry technologist</p>");
  });

  it("3. 'Since coming home' is a list of the nine items, in order", () => {
    const items = [...html.matchAll(/<li[^>]*>([^<]*)<\/li>/g)].map((m) => m[1]);
    expect(items).toEqual(SINCE.map((s) => text(s).replace(/&/g, "&amp;").replace(/&amp;#x27;/g, "&#x27;")));
  });

  it("4. no photo: a neutral placeholder circle with 'LG'; no image", () => {
    // Round 3 (Lance approved): defaults now include the photo, so this case passes photo "" explicitly.
    const noPhoto = render({ photo: "" });
    expect(noPhoto).toMatch(/rounded-full[^"]*"[^>]*>LG</);
    expect(noPhoto).not.toContain("<img");
  });

  it("5. with a photo: the image has alt 'Lance Gonzalez, creator of Reroute.' and the placeholder is gone", () => {
    // Round 3 (Lance approved): alt text is now the longer wording.
    const withPhoto = render({ photo: "/creator.jpg" });
    expect(withPhoto).toMatch(/<img[^>]*alt="Lance Gonzalez, creator of Reroute\."/);
    expect(withPhoto).not.toMatch(/>LG</);
  });

  it("6. empty links: no Portfolio or LinkedIn button", () => {
    // Round 3 (Lance approved): defaults now include Portfolio, so this case passes empty links explicitly.
    expect(render({ links: { portfolio: "", linkedin: "" } })).not.toMatch(/Portfolio|LinkedIn/);
  });

  it("7. set links: buttons that open in a new tab with rel noopener noreferrer", () => {
    const withLinks = render({ links: { portfolio: "https://a.example", linkedin: "https://b.example" } });
    expect(withLinks).toMatch(/<a[^>]*href="https:\/\/a\.example"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>Portfolio<\/a>/);
    expect(withLinks).toMatch(/<a[^>]*href="https:\/\/b\.example"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>LinkedIn<\/a>/);
  });

  it("8. a back link to About", () => {
    expect(html).toMatch(/<a[^>]*href="\/about"[^>]*>[^<]*Back to About/);
  });
});
