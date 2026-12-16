import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FlyerDropPage from "@/app/whats-next/flyer-drop/page";
import MyRoutePage from "@/app/whats-next/my-route/page";
import { SEED_PROGRAMS } from "@/data/seedData";
import { formatPay } from "@/lib/formatPay";
import {
  DRAFT_FIELDS,
  FLYER_DROP_LINE,
  MY_ROUTE_LINE,
  FLYER_LIVE_BANNER, PREVIEW_BANNER,
  SAMPLE_DRAFT,
  SAMPLE_FLYER,
  SAVED_ROUTES,
  draftRows,
  savedRouteView,
} from "@/lib/previews";
import { toPayInfo } from "@/lib/toProgramCard";
import { validateProgramInput } from "@/lib/validateProgramInput";

// U45 (Lance, Dec 8): preview pages for Flyer Drop and My Route. Real components, wired up later. Nothing saves or sends,
// nothing pretends to be AI, and no outcome numbers are typed in.
const plain = (s: string) =>
  s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const flyer = renderToStaticMarkup(createElement(FlyerDropPage));
const myRoute = renderToStaticMarkup(createElement(MyRoutePage));

describe("Lance's words", () => {
  it("banner and plain lines, exactly", () => {
    expect(PREVIEW_BANNER).toBe("Preview: coming soon. This page doesn't save or send anything yet.");
    expect(FLYER_DROP_LINE).toBe("Paste a flyer. AI drafts the listing. A navigator checks it before anyone sees it.");
    expect(MY_ROUTE_LINE).toBe("Save the routes you're weighing and come back to them.");
  });
});

describe("both preview pages", () => {
  // Changed Dec 9, 2026 (Flyer Drop v1, Lance approved updating the U45 preview tests): Flyer Drop is live for
  // navigators, so its page's banner says that (same place, same look) instead of "coming soon".
  for (const [name, html, banner] of [["Flyer Drop", flyer, FLYER_LIVE_BANNER], ["My Route", myRoute, PREVIEW_BANNER]] as const) {
    it(`${name}: the banner comes first, before the h1, bold, and says it out loud (role=note)`, () => {
      expect(html).toContain("data-preview-banner");
      expect(html.indexOf("data-preview-banner")).toBeLessThan(html.indexOf("<h1"));
      expect(plain(html)).toContain(banner);
      const tag = /<[^>]*data-preview-banner[^>]*>/.exec(html)![0];
      expect(tag).toMatch(/font-bold/);
      expect(tag).toMatch(/role="note"/);
      expect((html.match(/<h1[ >]/g) ?? []).length).toBe(1);
    });

    it(`${name}: every button is off and says why; no form, no text box that can be typed in`, () => {
      const buttons = [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0]);
      expect(buttons.length).toBeGreaterThan(0);
      for (const b of buttons) {
        expect(b).toMatch(/ disabled=""/);
        expect(b).toMatch(/aria-describedby="[^"]+"/);
      }
      expect(html).not.toMatch(/<form[ >]/);
      for (const input of [...html.matchAll(/<(input|textarea|select)[^>]*>/g)].map((m) => m[0])) {
        expect(input, input).toMatch(/ (disabled|readOnly|readonly)=""/);
      }
    });

    it(`${name}: no outcome numbers, percentages or "best"`, () => {
      const text = plain(html);
      expect(text).not.toMatch(/%|got a job|within 90 days|\bbest\b|reported a job/i);
    });

    it(`${name}: links back to What's next`, () => {
      expect(html).toMatch(/href="\/whats-next"/);
    });
  }
});

describe("Flyer Drop preview", () => {
  const text = plain(flyer);

  it("points at the real feature: a link to Admin · Navigator, where navigators find Add from a flyer (Flyer Drop v1)", () => {
    expect(FLYER_LIVE_BANNER).toBe("Flyer Drop is live for navigators. This page shows an example; the real one is in Admin · Navigator.");
    expect(flyer).toMatch(/<a [^>]*href="\/navigator"[^>]*>Try it: Add from a flyer, in Admin · Navigator →<\/a>/);
  });

  it("says the plain line, and the flyer is labeled Sample data", () => {
    expect(text).toContain(FLYER_DROP_LINE);
    const card = flyer.slice(flyer.indexOf("data-sample-flyer"), flyer.indexOf("data-draft-fields"));
    expect(plain(card)).toMatch(/Sample data/);
    expect(plain(card)).toContain(SAMPLE_FLYER.title);
    for (const line of SAMPLE_FLYER.text.split("\n")) expect(plain(card), line).toContain(line); // nothing on the flyer is hidden
  });

  it("the draft fields are the real Add Program fields, with the form's own labels", () => {
    const form = readFileSync("src/components/ProgramForm.tsx", "utf8");
    for (const f of DRAFT_FIELDS) expect(form, f.key).toContain(`"${f.key}", "${f.label}"`);
    for (const f of DRAFT_FIELDS) expect(text, f.label).toContain(f.label);
  });

  it("pay and length stay blank because the flyer doesn't say; blanks say so in words", () => {
    const rows = draftRows(SAMPLE_DRAFT);
    const by = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    for (const k of ["payType", "duration"]) expect(by[k], k).toBeNull();
    expect(SAMPLE_FLYER.text).not.toMatch(/\$|\bpay\b|\bpaid\b|per hour|weekly|stipend|\bweeks?\b|\bmonths?\b|\bdays?\b/i);
    expect(text).toContain("Blank: the flyer doesn't say.");
  });

  it("every filled value is in the flyer word for word (nothing guessed)", () => {
    const flyerWords = `${SAMPLE_FLYER.title}\n${SAMPLE_FLYER.text}`;
    for (const r of draftRows(SAMPLE_DRAFT)) if (r.value !== null) expect(flyerWords, r.key).toContain(r.value);
  });

  it("the example draft passes the real Add Program check, and says it was typed in for the preview, not made by AI", () => {
    // The form's pay menu starts at "Not specified", so that is what a draft with blank pay sends.
    expect(validateProgramInput({ ...SAMPLE_DRAFT, payType: "not_specified" }).ok).toBe(true);
    expect(SAMPLE_DRAFT.payType).toBeUndefined();
    expect(text).toMatch(/typed in for this preview/i);
  });

  it("says a navigator checks it, and a new program starts with no outcomes", () => {
    expect(text).toContain("Not enough reports yet"); // the app's own words (CompareView, program cards)
    expect(text).toContain("A navigator checks every draft before anyone sees it.");
  });
});

describe("My Route preview", () => {
  const text = plain(myRoute);

  it("says the plain line, and that the routes are examples, not saved by you", () => {
    expect(text).toContain(MY_ROUTE_LINE);
    expect(text).toContain("Nothing here was saved by you.");
  });

  it("one saved comparison and one saved stack, using real active sample programs", () => {
    expect(SAVED_ROUTES.map((r) => r.kind)).toEqual(["comparison", "stack"]);
    for (const r of SAVED_ROUTES) {
      for (const id of r.ids) expect(SEED_PROGRAMS.find((p) => p.id === id)?.status, id).toBe("active");
    }
    expect(SAVED_ROUTES[0].ids.length).toBeGreaterThanOrEqual(2);
    expect(SAVED_ROUTES[1].ids).toHaveLength(2);
  });

  it("shows each program's name and its pay from formatPay (the code's numbers, not typed in)", () => {
    for (const r of SAVED_ROUTES) {
      const view = savedRouteView(r, SEED_PROGRAMS);
      expect(view.programs.map((p) => p.id)).toEqual(r.ids);
      for (const p of view.programs) {
        const seed = SEED_PROGRAMS.find((s) => s.id === p.id)!;
        expect(p.name).toBe(seed.name);
        expect(p.payText).toBe(formatPay(toPayInfo(seed)));
        expect(text).toContain(seed.name);
      }
    }
  });

  it("View on the comparison opens it for real; the stack's View and both Deletes are off", () => {
    const view = savedRouteView(SAVED_ROUTES[0], SEED_PROGRAMS);
    expect(view.viewHref).toBe(`/compare?ids=${SAVED_ROUTES[0].ids.join(",")}`);
    expect(savedRouteView(SAVED_ROUTES[1], SEED_PROGRAMS).viewHref).toBeNull();
    expect(myRoute).toContain(`href="/compare?ids=${SAVED_ROUTES[0].ids.join(",")}"`);
    const buttons = [...myRoute.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) => plain(m[1]));
    expect(buttons.filter((b) => /^Delete/.test(b))).toHaveLength(2);
    expect(buttons.filter((b) => /^View/.test(b))).toHaveLength(1);
  });

  it("a missing or retired program is left out, never invented", () => {
    const fake = { kind: "stack" as const, title: "x", ids: ["prog-cashout-crew", "prog-nope"] };
    expect(savedRouteView(fake, SEED_PROGRAMS).programs.map((p) => p.id)).toEqual(["prog-cashout-crew"]);
    const retired = { ...SEED_PROGRAMS.find((p) => p.id === "prog-cashout-crew")!, status: "retired" as const };
    const others = SEED_PROGRAMS.filter((p) => p.id !== "prog-cashout-crew");
    expect(savedRouteView({ ...fake, ids: ["prog-cashout-crew"] }, [retired, ...others]).programs).toEqual([]);
  });
});

// a-coming-soon (Lance, Dec 14): preview pages for Reroute Inside and Route sharing, in the My Route preview's layout.
// Changed Dec 15, 2026 (Lance approved: coming-soon pages show a sample, Dec 15): each page now shows a non-working
// sample of the feature, like My Route, instead of only its title and sentence. Its one button is off (aria-disabled).
describe("Reroute Inside and Route sharing previews", async () => {
  const lib = (await import("@/lib/previews")) as Record<string, unknown>;
  const inside = renderToStaticMarkup(createElement((await import("@/app/whats-next/reroute-inside/page")).default));
  const sharing = renderToStaticMarkup(createElement((await import("@/app/whats-next/route-sharing/page")).default));
  const pages = [
    ["Reroute Inside", inside, "Plan your route before release, with lessons learned from people already home.", "Start my plan (coming soon)"],
    ["Route sharing", sharing, "Share your route to help the next person coming home. No names, and a navigator approves it first.", "Share my route (coming soon)"],
  ] as const;
  const listItems = (html: string, marker: string) => {
    const start = html.indexOf(marker);
    const end = html.slice(start).search(/<\/(ol|ul)>/) + start; // the list the marker opens
    // what a screen reader reads: aria-hidden step numbers left out
    return [...html.slice(start, end).matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1].replace(/<span aria-hidden[^>]*>[^<]*<\/span>/g, "")));
  };

  it("the banner and the two lines are Lance's words, exactly", () => {
    expect(lib.COMING_SOON_BANNER).toBe("Coming soon: a preview, not live yet");
    expect(lib.REROUTE_INSIDE_LINE).toBe(pages[0][2]);
    expect(lib.ROUTE_SHARING_LINE).toBe(pages[1][2]);
  });

  for (const [title, html, line, button] of pages) {
    it(`${title}: banner first (bold, role=note), the way back, one h1 "${title}", then its sentence`, () => {
      const tag = /<[^>]*data-preview-banner[^>]*>/.exec(html)![0];
      expect(tag).toMatch(/font-bold/);
      expect(tag).toMatch(/role="note"/);
      expect(html.indexOf("data-preview-banner")).toBeLessThan(html.indexOf("<h1"));
      expect(plain(html).startsWith(`Coming soon: a preview, not live yet ← What's next ${title} ${line}`)).toBe(true);
      expect((html.match(/<h1[ >]/g) ?? []).length).toBe(1);
      expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
    });

    it(`${title}: one off button, "${button}": aria-disabled, says why, does nothing; no form or text box; the only link goes back`, () => {
      const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)];
      expect(buttons.map((b) => plain(b[1]))).toEqual([button]);
      const b = /<button[^>]*>/.exec(buttons[0][0])![0];
      expect(b).toMatch(/type="button"/);
      expect(b).toMatch(/aria-disabled="true"/);
      expect(b).toMatch(/aria-describedby="[^"]+"/);
      expect(b).not.toMatch(/on[A-Z]|href=/);
      expect(plain(html)).toContain("Not working yet");
      expect(html).not.toMatch(/<(form|input|textarea|select)[ >]/);
      expect([...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/whats-next"]);
    });

    it(`${title}: a sample, not facts: no pay, outcomes, percentages, "best" or people's names`, () => {
      const text = plain(html);
      expect(text).not.toMatch(/%|\$|got a job|within 90 days|reported a job|\bbest\b/i);
      expect(text).toMatch(/Sample/);
    });
  }

  it("Reroute Inside: a sample 'My release plan' card with the three steps in order", () => {
    expect(plain(inside)).toContain("My release plan");
    expect(listItems(inside, "data-release-plan")).toEqual([
      "Look at programs that pay from Month 1",
      "Save the ones that fit",
      "Share the plan with your navigator",
    ]);
  });

  it("Reroute Inside: 'Lessons from people already home' has the two sample tips, no names", () => {
    expect(inside).toMatch(/<h2[^>]*>Lessons from people already home<\/h2>/);
    expect(listItems(inside, "data-lessons")).toEqual([
      "Get your ID first. Most programs ask for it.",
      "Ask if pay starts week one or month two.",
    ]);
  });

  it("Route sharing: a sample shared route, home 9 months, navigator approved, three stops named from the sample programs", () => {
    const text = plain(sharing);
    expect(text).toContain("Home 9 months");
    expect(text).toContain("Navigator approved ✓");
    const stops = listItems(sharing, "data-shared-stops");
    expect(stops).toHaveLength(3);
    const ids = lib.SHARED_ROUTE_STOPS as { id: string }[];
    expect(ids).toHaveLength(3);
    ids.forEach((s, i) => {
      const name = SEED_PROGRAMS.find((p) => p.id === s.id)!.name; // existing sample programs only
      expect(stops[i]).toContain(name);
    });
  });

  it("Route sharing: 'What's shared' and 'Never shared' lists", () => {
    expect(sharing).toMatch(/<h2[^>]*>What&#x27;s shared<\/h2>/);
    expect(sharing).toMatch(/<h2[^>]*>Never shared<\/h2>/);
    expect(listItems(sharing, "data-shared-list")).toEqual(["Programs", "Order", "Months"]);
    expect(listItems(sharing, "data-never-shared")).toEqual(["Name", "Photo", "Location"]);
  });
});
