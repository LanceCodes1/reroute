import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { CompareSelection } from "@/components/CompareSelection";
import { PayLine } from "@/components/PayLine";
import { ProgramCard } from "@/components/ProgramCard";
import { ProgramDetail } from "@/components/ProgramDetail";
import { toProgramCard } from "@/lib/toProgramCard";
import { toProgramDetail } from "@/lib/toProgramDetail";

// Programs facelift (U25 part 1): pay is the biggest figure, the outcome sits right under it, name and place are quieter.
const NOW = new Date("2026-12-18T00:00:00Z");
const seed = (id: string) => SEED_PROGRAMS.find((p) => p.id === id)!;
const reports = (id: string) => SEED_REPORTS.filter((r) => r.programId === id);
const cardHtml = (id: string) =>
  renderToStaticMarkup(
    createElement(CompareSelection, null, createElement(ProgramCard, { card: toProgramCard(seed(id), reports(id), NOW) })),
  );
const detailHtml = (id: string) =>
  renderToStaticMarkup(createElement(ProgramDetail, { detail: toProgramDetail(seed(id), reports(id), NOW) }));
const at = (html: string, text: string) => {
  const i = html.indexOf(text);
  expect(i, text).toBeGreaterThanOrEqual(0);
  return i;
};

describe("PayLine", () => {
  it("shows the figure big with tabular numerals, and the conditions note quieter on its own line", () => {
    const html = renderToStaticMarkup(createElement(PayLine, { text: "$22–$28/hr (conditions apply)" }));
    expect(html).toContain("num");
    expect(html).toMatch(/<span[^>]*text-\[28px\][^>]*>\$22–\$28\/hr<\/span>/);
    expect(html).toMatch(/<span[^>]*text-sm[^>]*text-muted-foreground[^>]*>\(conditions apply\)<\/span>/);
  });

  it("keeps the whole pay text in one element, so it reads as one line", () => {
    const html = renderToStaticMarkup(createElement(PayLine, { text: "$750/week (conditions may apply)" }));
    expect(html.replace(/<[^>]*>/g, "")).toBe("$750/week (conditions may apply)");
  });

  it("steps a long non-cash line down in size", () => {
    const long = renderToStaticMarkup(createElement(PayLine, { text: "No cash — Class A CDL training ($6,000 value), DOT physical" }));
    expect(long).toContain("text-xl");
    expect(long).not.toContain("text-[28px]");
  });
});

describe("ProgramCard layout", () => {
  it("is the Card primitive: 20 px radius", () => {
    const html = cardHtml("prog-cashout-crew");
    expect(html).toContain("<article");
    expect(html).toContain("rounded-[20px]");
  });

  it("order: name, then org and area, then pay, then the outcome right under the pay, then Compare", () => {
    const html = cardHtml("prog-gold-coast-solar");
    const order = ["Gold Coast Solar Fellowship", "Harborview Workforce Alliance", "$25/hr", "of 10 got a job", ">Compare<"].map((t) => at(html, t));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("pay is the biggest text on the card, and the name is not the biggest", () => {
    const html = cardHtml("prog-gold-coast-solar");
    expect(html).toMatch(/text-\[28px\][^>]*>\$25\/hr/);
    expect(html).toMatch(/<h2[^>]*text-lg/);
  });

  it("keeps units, conditions and cash vs non-cash words", () => {
    expect(cardHtml("prog-cashout-crew").replace(/<[^>]*>/g, "")).toContain("$22–$28/hr (conditions apply)");
    expect(cardHtml("prog-big-rig-academy").replace(/<[^>]*>/g, "")).toContain("No cash — Class A CDL training ($6,000 value), DOT physical");
  });

  it("shows outcomes as counts 'X of Y', never a percent", () => {
    const text = cardHtml("prog-gold-coast-solar").replace(/<[^>]*>/g, "");
    expect(text).toContain("8 of 10 got a job within 90 days of leaving");
    expect(text).not.toContain("%");
  });

  // Changed Dec 8, 2026 (Round 2, Lance approved: Browse tests that relied on the old click behavior): the card no longer
  // has a stretched link, so a click on the card or a full card's Compare box never navigates; the name is the only link.
  it("keeps the second <p> as the pay line (the card spec clicks it) and the title link, with no stretched link", () => {
    const html = cardHtml("prog-gold-coast-solar");
    const ps = [...html.matchAll(/<p[ >][\s\S]*?<\/p>/g)].map((m) => m[0]);
    expect(ps[0]).toContain("Harborview Workforce Alliance");
    expect(ps[1]).toContain("$25/hr");
    expect(html).not.toContain("after:absolute");
    expect(html).toContain('href="/programs/prog-gold-coast-solar"');
  });

  it("keeps the Compare checkbox with its accessible name, unselected at first (no checkmark, no 'Selected')", () => {
    const html = cardHtml("prog-gold-coast-solar");
    expect(html).toContain('aria-label="Compare Gold Coast Solar Fellowship"');
    expect(html).toContain('type="checkbox"');
    expect(html).not.toContain("Selected");
  });

  it("keyboard focus on the title link rings the whole card (3 px outline, 2 px off), and the link itself draws no second outline", () => {
    const html = cardHtml("prog-gold-coast-solar");
    expect(html).toContain("has-[a:focus-visible]:outline-3");
    expect(html).toContain("has-[a:focus-visible]:outline-focus");
    expect(html).toContain("has-[a:focus-visible]:outline-offset-2");
    expect(html).toMatch(/<a[^>]*focus-visible:outline-none!/);
  });

  it("the Compare label is at least 44 px tall", () => {
    expect(cardHtml("prog-gold-coast-solar")).toContain("min-h-11");
  });
});

describe("ProgramDetail layout", () => {
  it("has one h1 (the name), quieter than the pay figure", () => {
    const html = detailHtml("prog-gold-coast-solar");
    expect((html.match(/<h1[ >]/g) ?? []).length).toBe(1);
    expect(html).toMatch(/<h1[^>]*>Gold Coast Solar Fellowship<\/h1>/);
    expect(html).toMatch(/text-\[28px\][^>]*>\$25\/hr/);
  });

  it("order: pay, then the outcome right under it, then the evidence notes", () => {
    const html = detailHtml("prog-gold-coast-solar");
    const order = [">Pay<", "$25/hr", ">Where it led<", "8 of 10 got a job", "Counts navigator-approved reports"].map((t) => at(html, t));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("the pay and outcome share one card (20 px radius)", () => {
    const html = detailHtml("prog-gold-coast-solar");
    expect(html).toContain("rounded-[20px]");
    const payToOutcome = html.slice(at(html, ">Pay<"), at(html, ">Where it led<"));
    expect(payToOutcome).not.toContain("</section>");
  });

  it("keeps the conditions line, a hidden outcome message and the confirmed date", () => {
    const text = detailHtml("prog-night-aide").replace(/<[^>]*>/g, "");
    expect(text).toMatch(/Requirements not listed|Conditions apply|Participants reported/);
    expect(text).toMatch(/Confirmed /);
    const hidden = detailHtml("prog-next-level-tech").replace(/<[^>]*>/g, "");
    expect(hidden).toContain("Not enough reports yet");
  });

  it("no percentages", () => {
    expect(detailHtml("prog-gold-coast-solar").replace(/<[^>]*>/g, "")).not.toContain("%");
  });
});
