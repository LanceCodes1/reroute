import { describe, expect, it } from "vitest";
import { CREATOR_LINKS, CREATOR_PHOTO, creatorButtons } from "@/lib/creator";

// U19 "Meet the creator": links live in one config; a button shows only when its URL is set.
describe("creator config", () => {
  it("1. has the two link slots and the photo path, all empty for now", () => {
    expect(CREATOR_LINKS).toEqual({ portfolio: "", linkedin: "" });
    expect(CREATOR_PHOTO).toBe("");
  });
});

describe("creatorButtons (hide when empty)", () => {
  it("2. both empty: no buttons", () => {
    expect(creatorButtons({ portfolio: "", linkedin: "" })).toEqual([]);
  });

  it("3. only the set ones show, in order Portfolio then LinkedIn, with their URLs", () => {
    expect(creatorButtons({ portfolio: "https://example.com", linkedin: "" })).toEqual([
      { key: "portfolio", label: "Portfolio", href: "https://example.com" },
    ]);
    expect(creatorButtons({ portfolio: "", linkedin: "https://www.linkedin.com/in/example" })).toEqual([
      { key: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/example" },
    ]);
    expect(creatorButtons({ portfolio: "https://a.example", linkedin: "https://b.example" }).map((b) => b.label)).toEqual([
      "Portfolio",
      "LinkedIn",
    ]);
  });

  it("4. spaces only count as empty, and URLs are trimmed", () => {
    expect(creatorButtons({ portfolio: "   ", linkedin: " https://b.example " })).toEqual([
      { key: "linkedin", label: "LinkedIn", href: "https://b.example" },
    ]);
  });

  it("5. only http(s) links show (a typo or javascript: link is hidden, never rendered)", () => {
    expect(creatorButtons({ portfolio: "javascript:alert(1)", linkedin: "linkedin.com/in/x" })).toEqual([]);
  });
});
