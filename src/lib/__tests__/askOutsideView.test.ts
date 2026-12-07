import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskOutside } from "@/components/AskOutside";

// C5 "Ask another AI" box (render test; the copy-and-open behavior is in e2e/ask-outside.spec.ts).
const QUESTION = "Sample data, not real opportunities.\n\nCashOut Crew\n- Pay: $22–$28/hr\n\nExplain the differences in plain words.";
const html = renderToStaticMarkup(createElement(AskOutside, { question: QUESTION }));

describe("AskOutside", () => {
  it("1. two text links, Ask Claude and Ask ChatGPT, that open claude.ai and chatgpt.com in a new tab", () => {
    expect(html).toMatch(/<a[^>]*href="https:\/\/claude\.ai\/new"[^>]*>[^<]*Ask Claude/);
    expect(html).toMatch(/<a[^>]*href="https:\/\/chatgpt\.com\/"[^>]*>[^<]*Ask ChatGPT/);
    expect(html.match(/target="_blank"/g)).toHaveLength(2);
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
  });

  it("2. no logos: no images or icons in the box", () => {
    expect(html).not.toMatch(/<img|<svg/);
  });

  it("3. a visible note says what will be copied, that nothing about you is in it, and that the sites are run by others", () => {
    expect(html).toContain("Ask another AI");
    expect(html).toContain("copies a question with these programs&#x27; pay, where they led, length, area and projected earnings");
    expect(html).toContain("Nothing about you is in it.");
    expect(html).toContain("run by other companies");
  });

  it("4. the full question is there to read (folded), and the URLs carry none of it", () => {
    expect(html).toContain("See the question");
    expect(html).toContain("CashOut Crew");
    expect(html).not.toMatch(/href="[^"]*\?/);
  });

  it("5. no fallback text area until the clipboard fails", () => {
    expect(html).not.toContain("<textarea");
  });
});
