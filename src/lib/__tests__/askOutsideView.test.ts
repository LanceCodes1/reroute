import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskOutside } from "@/components/AskOutside";

// C5 "Ask another AI" box (render test; the copy-and-open behavior is in e2e/ask-outside.spec.ts).
// U44 (Lance approved, wording and links): "Open in Claude ↗" / "Open in ChatGPT ↗" now type the question in through
// ?q=, still copy it as the backup, and offer three questions (the first selected). Each check below is kept or tightened.
const QUESTION = "Sample data, not real opportunities.\n\nCashOut Crew\n- Pay: $22–$28/hr\n\nExplain the differences in plain words.";
const CHOICES = [
  { key: "differences", label: "Explain the differences", question: QUESTION },
  { key: "questions", label: "What should I ask each program?", question: `${QUESTION}\nQ2` },
  { key: "first90", label: "What would my first 90 days look like?", question: `${QUESTION}\nQ3` },
] as const;
const html = renderToStaticMarkup(createElement(AskOutside, { choices: [...CHOICES] }));
const enc = (s: string) => encodeURIComponent(s).replace(/'/g, "&#x27;");

describe("AskOutside", () => {
  it("1. two text links, Open in Claude ↗ and Open in ChatGPT ↗, that open claude.ai and chatgpt.com in a new tab", () => {
    expect(html).toMatch(/<a[^>]*href="https:\/\/claude\.ai\/new\?q=[^"]*"[^>]*>[^<]*Open in Claude ↗/);
    expect(html).toMatch(/<a[^>]*href="https:\/\/chatgpt\.com\/\?q=[^"]*"[^>]*>[^<]*Open in ChatGPT ↗/);
    expect(html.match(/target="_blank"/g)).toHaveLength(2);
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
  });

  it("2. no logos: no images or icons in the box", () => {
    expect(html).not.toMatch(/<img|<svg/);
  });

  it("3. a visible note says it leaves Reroute, what is sent, that nothing about you is in it, that it is copied too, and that the sites are run by others", () => {
    expect(html).toContain("Ask another AI");
    expect(html).toContain("This leaves Reroute and opens your own account. Your question will be typed in; just press send.");
    expect(html).toContain("these programs&#x27; pay, where they led, length, area and projected earnings");
    expect(html).toContain("Nothing about you is in it.");
    expect(html).toContain("also copies the question");
    expect(html).toContain("run by other companies");
  });

  it("4. the full question is there to read (folded), and the links carry exactly the selected (first) question", () => {
    expect(html).toContain("See the question");
    expect(html).toContain("CashOut Crew");
    expect(html).toContain(`href="https://claude.ai/new?q=${enc(QUESTION)}"`);
    expect(html).toContain(`href="https://chatgpt.com/?q=${enc(QUESTION)}"`);
    expect(html).not.toMatch(/href="[^"]*&amp;/); // one parameter only
  });

  it("5. no fallback text area until the clipboard fails", () => {
    expect(html).not.toContain("<textarea");
  });

  it("6. three choices as radios, the first one selected", () => {
    const radios = html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [];
    expect(radios).toHaveLength(3);
    expect(radios[0]).toMatch(/checked/);
    expect(radios.slice(1).join("")).not.toMatch(/checked/);
    for (const c of CHOICES) expect(html).toContain(c.label.replace(/'/g, "&#x27;"));
  });
});
