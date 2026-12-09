import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
// CompareView pulls in the Ask Ari server action, which needs a database; these tests only render words.
vi.mock("@/app/compare/actions", () => ({ askAriAction: async () => null }));

import NotFound from "@/app/not-found";
import RootError from "@/app/error";
import ProgramsError from "@/app/programs/error";
import ProgramDetailError from "@/app/programs/[id]/error";
import ProgramNotFound from "@/app/programs/[id]/not-found";
import CompareError from "@/app/compare/error";
import { CompareEmpty, CompareUnavailable } from "@/components/CompareView";
import { ProgramsEmpty } from "@/components/ProgramsEmpty";
import { StackUnavailable } from "@/components/StackUnavailable";
import { AriStatusNote } from "@/components/AriStatusNote";
import { PathBuilder } from "@/components/PathBuilder";
import { StateMessage } from "@/components/StateMessage";
import { TryAgainButton } from "@/components/TryAgainButton";

// L3: every "what could go wrong on stage" state says it in plain words, in our voice, with one clear next step.
const noop = () => {};
const states: [string, ReactElement][] = [
  ["404 page", createElement(NotFound)],
  ["any page failed to load", createElement(RootError, { retry: noop })],
  ["programs failed to load", createElement(ProgramsError, { retry: noop })],
  ["program failed to load", createElement(ProgramDetailError, { retry: noop })],
  ["compare failed to load", createElement(CompareError, { retry: noop })],
  ["program not found", createElement(ProgramNotFound)],
  ["no programs yet", createElement(ProgramsEmpty)],
  ["compare: fewer than 2 programs", createElement(CompareEmpty, { missingCount: 0, extraCount: 0 })],
  ["compare: bad ids removed", createElement(CompareEmpty, { missingCount: 2, extraCount: 0 })],
  ["compare unavailable", createElement(CompareUnavailable)],
  ["stack: programs can't load", createElement(StackUnavailable)],
  ["Ari over the limit", createElement(AriStatusNote, { source: "ari", access: "over_limit", dailyLimit: 10 })],
  ["Ari backup answer", createElement(AriStatusNote, { source: "backup", access: "live", dailyLimit: 10 })],
  ["projection unavailable", createElement(PathBuilder, { data: null })],
];
const html = (el: ReactElement) => renderToStaticMarkup(el);
const text = (el: ReactElement) =>
  html(el).replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

const TECH = /\b(error|exception|null|undefined|database|server|http|api|json|prisma|clerk|timeout|stack trace|500|404|failed|failure|invalid|oops)\b/i;
const BLAME = /\b(you (failed|forgot|must have|did it wrong)|your (fault|mistake)|illegal|wrong input)\b/i;

describe("states: plain words, no blame, a next step", () => {
  for (const [name, el] of states) {
    describe(name, () => {
      it("uses no tech words and doesn't blame the visitor", () => {
        expect(text(el)).not.toMatch(TECH);
        expect(text(el)).not.toMatch(BLAME);
        expect(text(el).length).toBeGreaterThan(20);
      });
    });
  }

  // The full-page states each have a heading and exactly one clear next step: a button or link, primary first.
  const fullPage = states.filter(([n]) => !/Ari|projection/.test(n));
  for (const [name, el] of fullPage) {
    it(`${name}: has a heading and at least one link or button`, () => {
      const h = html(el);
      expect(h).toMatch(/<h[12][ >]/);
      expect(h).toMatch(/<a [^>]*href=|<button/);
    });
  }

  it("the failed-to-load states have a Try again button and a way out", () => {
    for (const el of [createElement(RootError, { retry: noop }), createElement(ProgramsError, { retry: noop }), createElement(ProgramDetailError, { retry: noop }), createElement(CompareError, { retry: noop }), createElement(StackUnavailable)]) {
      const h = html(el);
      expect(h).toMatch(/<button[^>]*>\s*Try again\s*<\/button>/);
    }
    expect(html(createElement(RootError, { retry: noop }))).toContain('href="/"');
    expect(html(createElement(ProgramsError, { retry: noop }))).toContain('href="/"');
    expect(html(createElement(ProgramDetailError, { retry: noop }))).toContain('href="/programs"');
    expect(html(createElement(CompareError, { retry: noop }))).toContain('href="/programs"');
  });

  it("the error states are announced to screen readers", () => {
    for (const el of [createElement(RootError, { retry: noop }), createElement(ProgramsError, { retry: noop }), createElement(ProgramDetailError, { retry: noop }), createElement(CompareError, { retry: noop })]) {
      expect(html(el)).toContain('role="alert"');
    }
  });
});

// Next 16 gives an error page `retry` (re-fetch and re-render) and `reset` (re-render only). A server-side load failure needs the
// re-fetch, or the button looks like it does nothing.
function findTryAgain(node: unknown): { onClick?: () => void } | null {
  if (!node || typeof node !== "object") return null;
  const el = node as { type?: unknown; props?: { children?: unknown; onClick?: () => void; actions?: unknown } };
  if (el.type === TryAgainButton) return el.props ?? {};
  if (typeof el.type === "function") return findTryAgain((el.type as (p: unknown) => unknown)(el.props));
  const kids = [el.props?.children, el.props?.actions].flat(3);
  for (const k of kids) {
    const hit = findTryAgain(k);
    if (hit) return hit;
  }
  return null;
}

describe("error pages use retry, so Try again re-fetches", () => {
  const pages: [string, (p: { retry: () => void }) => ReactElement][] = [
    ["root", RootError],
    ["programs", ProgramsError],
    ["program", ProgramDetailError],
    ["compare", CompareError],
  ];
  for (const [name, Page] of pages) {
    it(`${name}: the Try again button is wired to retry`, () => {
      const retry = () => {};
      expect(findTryAgain(Page({ retry }))?.onClick).toBe(retry);
    });
  }
});

describe("projection unavailable", () => {
  it("has a Try again button as its next step", () => {
    expect(html(createElement(PathBuilder, { data: null }))).toMatch(/<button[^>]*>\s*Try again\s*<\/button>/);
  });
});

describe("the 404 page", () => {
  const el = createElement(NotFound);
  it("says the page can't be found, and offers the programs and the home page", () => {
    expect(text(el)).toContain("We can't find that page.");
    expect(html(el)).toMatch(/<a [^>]*href="\/programs"[^>]*>\s*Explore programs\s*<\/a>/);
    expect(html(el)).toMatch(/<a [^>]*href="\/"[^>]*>\s*Go to the home page\s*<\/a>/);
  });
  it("matches the design: one h1, Card primitive (20 px), amber primary action (56/52 px)", () => {
    const h = html(el);
    expect((h.match(/<h1[ >]/g) ?? []).length).toBe(1);
    expect(h).toContain("rounded-[20px]");
    expect(h).toMatch(/<a[^>]*bg-action[^>]*h-14/);
  });
});

describe("existing wording that other tests and pages rely on", () => {
  it("program not found keeps its heading and says what to do", () => {
    expect(html(createElement(ProgramNotFound))).toMatch(/<h1[^>]*>Program not found<\/h1>/);
    expect(text(createElement(ProgramNotFound))).toContain("See all programs");
  });
  it("compare keeps 'Pick 2 or 3 programs to compare.' and the removed-programs note", () => {
    expect(text(createElement(CompareEmpty, { missingCount: 1, extraCount: 0 }))).toContain("Pick 2 or 3 programs to compare.");
    expect(text(createElement(CompareEmpty, { missingCount: 1, extraCount: 0 }))).toContain("1 program couldn't be found and was removed.");
    expect(text(createElement(CompareEmpty, { missingCount: 3, extraCount: 0 }))).toContain("3 programs couldn't be found and were removed.");
  });
  it("compare offers a primary 'Choose programs' button and the example link", () => {
    const h = html(createElement(CompareEmpty, { missingCount: 0, extraCount: 0 }));
    expect(h).toMatch(/<a [^>]*href="\/programs"[^>]*>\s*Choose programs\s*<\/a>/);
    expect(h).toContain("See an example: CashOut vs Gold Coast vs Big Rig");
  });
  it("Ari over the limit keeps the sentence the smoke spec looks for", () => {
    expect(text(createElement(AriStatusNote, { source: "ari", access: "over_limit", dailyLimit: 10 }))).toMatch(/You've used today's 10 Ari answers\. Back tomorrow\./);
  });
  // Release 2 (Lance approved): the comparison is folded under "See all the details" now, so the message points there.
  // R2 Compare (Lance approved, Dec 8): the fold is renamed "Program details: length, requirements, who verified".
  it("the projection message says the details still work, and says what to do", () => {
    const t = text(createElement(PathBuilder, { data: null }));
    expect(t).toContain("The projection isn't available right now. You can still open Program details below.");
    expect(t).toContain("Refresh the page to try again.");
  });
  it("Ari backup note says it is a plain summary from the same numbers and offers to ask again", () => {
    const t = text(createElement(AriStatusNote, { source: "backup", access: "live", dailyLimit: 10 }));
    expect(t).toContain("same numbers");
    expect(t).toContain("ask again");
  });
  it("nothing to say for a normal live Ari answer or the signed-out summary", () => {
    expect(html(createElement(AriStatusNote, { source: "ari", access: "live", dailyLimit: 10 }))).toBe("");
    expect(html(createElement(AriStatusNote, { source: "quick", access: "quick", dailyLimit: 10 }))).toBe("");
  });
});

describe("StateMessage", () => {
  it("renders the title as the heading level asked for, the body, and the actions", () => {
    const h = html(createElement(StateMessage, { title: "T", headingLevel: 2, actions: createElement("a", { href: "/x" }, "Go") }, "Body text"));
    expect(h).toMatch(/<h2[^>]*>T<\/h2>/);
    expect(h).toContain("Body text");
    expect(h).toContain('href="/x"');
  });
  it("alert: true adds role=alert", () => {
    expect(html(createElement(StateMessage, { title: "T", alert: true }, "b"))).toContain('role="alert"');
    expect(html(createElement(StateMessage, { title: "T" }, "b"))).not.toContain('role="alert"');
  });
});
