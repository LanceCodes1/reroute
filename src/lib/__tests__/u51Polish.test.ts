import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { AdminGuide } from "@/components/AdminGuide";
import { ProgramContactCard } from "@/components/ProgramContactCard";
import { StackBuilder } from "@/components/StackBuilder";
import { SEED_PROGRAMS } from "@/data/seedData";
import { ADMIN_GUIDE_KEY, readGuideOpen, writeGuideOpen } from "@/lib/adminGuide";
import { contrastRatio } from "@/lib/contrast";
import { NO_CONTACT_TEXT, PROGRAM_CONTACTS, SAMPLE_CONTACT_LABEL, contactFor } from "@/lib/programContacts";

// U51 polish, round 1 (Lance, Dec 8).
const plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

describe("1. landing: flyers and the road at night", () => {
  const html = renderToStaticMarkup(createElement(LandingPage));
  const flyerLinks = [...html.matchAll(/<a[^>]*href="\/programs\/[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].filter((m) => m[1].includes("data-flyer-part"));
  const road = () => {
    const how = html.slice(html.indexOf('data-scene="how"'), html.indexOf('data-scene="ari"'));
    return how.slice(how.indexOf("data-road="), how.indexOf("data-road-end"));
  };
  const paths = (attr: string) => [...road().matchAll(new RegExp(`<path[^>]*${attr}[^>]*>`, "g"))].map((m) => m[0]);
  const width = (tag: string) => Number(/stroke-width="([\d.]+)"/.exec(tag)![1]);

  it("the two flyers have no amber pin dot", () => {
    expect(flyerLinks).toHaveLength(2);
    for (const [, inner] of flyerLinks) expect(inner).not.toMatch(/<span aria-hidden="true" class="[^"]*rounded-full[^"]*bg-action/);
    expect(readFileSync("src/components/story/Flyers.tsx", "utf8")).not.toMatch(/\bpin\b|ring-4 ring-background/i);
  });

  it("each road has wide dark pavement, wider than the amber line, on both layouts", () => {
    const pave = paths("data-road-pavement");
    const line = paths("data-road-line");
    expect(pave).toHaveLength(2);
    pave.forEach((p, i) => {
      expect(width(p)).toBeGreaterThanOrEqual(20);
      expect(width(p)).toBeLessThan(width(line[i])); // the lit amber edges show on both sides of the pavement
      const stroke = /stroke="(#[0-9A-Fa-f]{6})"/.exec(p)![1];
      expect(contrastRatio(stroke, "#FFBF47")).toBeGreaterThanOrEqual(3); // dark, so the amber edges stand out
    });
  });

  it("a soft amber edge glow (blurred), decoration only", () => {
    const glow = paths("data-road-glow");
    expect(glow).toHaveLength(2);
    for (const g of glow) {
      expect(g).toMatch(/stroke="#FFBF47"/i);
      expect(g).toMatch(/blur/);
      expect(Number(/stroke-opacity="([\d.]+)"/.exec(g)![1])).toBeLessThanOrEqual(0.5);
    }
  });

  it("a dashed center line on top of the pavement", () => {
    const center = paths("data-road-center");
    expect(center).toHaveLength(2);
    for (const c of center) expect(c).toMatch(/stroke-dasharray="\d+ \d+"/);
    const r = road();
    expect(r.indexOf("data-road-center")).toBeGreaterThan(r.indexOf("data-road-pavement"));
  });

  it("first HTML (no JavaScript, Reduce Motion): fully lit and still, so no travelling light yet", () => {
    expect(road()).not.toContain("data-road-light");
    for (const m of road().matchAll(/<a[^>]*data-lit="([^"]*)"/g)) expect(m[1]).toBe("true");
    const src = readFileSync("src/components/story/Road.tsx", "utf8");
    expect(src).toMatch(/data-road-light/);
    expect(src).toMatch(/light && <RoadLight/);
    expect(src).toMatch(/light=\{animate && !wide\}/);
    expect(src).toMatch(/light=\{animate && wide\}/);
  });

  it("same four stops, words and links", () => {
    expect([...road().matchAll(/<a[^>]*href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"))).toEqual([
      "/programs",
      "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support",
      "/ari",
      "/stack",
    ]);
  });
});

describe("3. contact info by program id", () => {
  const ids = SEED_PROGRAMS.map((p) => p.id);

  it("every sample program has one, and every contact belongs to a sample program", () => {
    for (const id of ids) expect(contactFor(id), id).not.toBeNull();
    for (const id of Object.keys(PROGRAM_CONTACTS)) expect(ids, id).toContain(id);
    expect(contactFor("prog-no-such")).toBeNull();
  });

  it("made up: phones 555-0100 to 555-0199 (no two the same), emails ending in .example, a staff role and no names", () => {
    const phones = Object.values(PROGRAM_CONTACTS).map((c) => c.phone);
    for (const c of Object.values(PROGRAM_CONTACTS)) {
      expect(c.phone).toMatch(/^555-01\d\d$/);
      expect(c.email).toMatch(/^[a-z0-9.-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.example$/);
      expect(c.role).toMatch(/^[A-Z][a-z-]+( [a-z-]+)+$/); // a role in sentence case, like "Intake coordinator"
      expect(Object.keys(c).sort()).toEqual(["email", "phone", "role"]);
    }
    expect(new Set(phones).size).toBe(phones.length);
  });

  it("the card: heading, role, phone and email as plain text, labeled sample; no call or email links", () => {
    const html = renderToStaticMarkup(createElement(ProgramContactCard, { contact: contactFor("prog-cashout-crew") }));
    const c = contactFor("prog-cashout-crew")!;
    const text = plain(html);
    expect(text).toContain("Contact this program");
    expect(text).toContain(SAMPLE_CONTACT_LABEL);
    expect(SAMPLE_CONTACT_LABEL).toBe("Sample contact, not real");
    for (const v of [c.role, c.phone, c.email]) expect(text).toContain(v);
    expect(html).not.toMatch(/<a[\s>]|tel:|mailto:/);
    expect(html).toMatch(/<h2[^>]*>Contact this program<\/h2>/);
  });

  it("a program without one says 'Contact not listed yet.'", () => {
    const html = renderToStaticMarkup(createElement(ProgramContactCard, { contact: null }));
    expect(NO_CONTACT_TEXT).toBe("Contact not listed yet.");
    expect(plain(html)).toContain("Contact this program");
    expect(plain(html)).toContain(NO_CONTACT_TEXT);
    expect(html).not.toMatch(/555-/);
  });

  it("the program page shows it by id, and asks phones not to turn the numbers into call links", () => {
    const page = readFileSync("src/app/programs/[id]/page.tsx", "utf8");
    expect(page).toMatch(/<ProgramContactCard contact=\{contactFor\(program\.id\)\} \/>/);
    expect(page).toMatch(/formatDetection: \{ telephone: false, email: false/);
  });
});

describe("4. Build my stack: roomy panels with a soft glow, clear steps 1 and 2", () => {
  const html = renderToStaticMarkup(createElement(StackBuilder, { options: [] }));
  const fieldsets = [...html.matchAll(/<fieldset([^>]*)>([\s\S]*?)<\/fieldset>/g)];

  // R2 part C (Lance approved "the stack panel's look", Dec 8): the teal-violet .stack-panel edge felt off from the rest of the
  // site, so the panels now use the site's card style (bg-card, hairline border) with a soft amber glow. Same strength: still
  // glowing, roomy, never lifting. The new look is checked in r2Ari.test.ts.
  it("the two program cards are glowing panels that never lift (they aren't clickable)", () => {
    expect(fieldsets).toHaveLength(2);
    for (const [, attrs] of fieldsets) {
      expect(attrs).toMatch(/\bbg-card\b/);
      expect(attrs).toMatch(/shadow-\[var\(--shadow-card\),[^\]]*rgb\(255_191_71/);
      expect(attrs).toMatch(/\bp-6\b/);
      expect(attrs).toMatch(/\bsm:p-8\b/);
      expect(attrs).not.toMatch(/\blift/);
    }
    const src = readFileSync("src/components/StackBuilder.tsx", "utf8");
    expect(src).toMatch(/<article aria-labelledby="stack-result" className="[^"]*\bbg-card\b[^"]*rgb\(255_191_71/);
    expect(/<article aria-labelledby="stack-result" className="([^"]*)"/.exec(src)![1]).not.toMatch(/\blift/);
  });

  it("step 1 and step 2 are clear, and the group names stay the same words", () => {
    const steps = fieldsets.map(([, , inner]) => /<span[^>]*data-step="(\d)"[^>]*>(\d)<\/span>/.exec(inner));
    expect(steps.map((m) => m && [m[1], m[2]])).toEqual([["1", "1"], ["2", "2"]]);
    for (const [, , inner] of fieldsets) expect(inner).toMatch(/<span aria-hidden="true"[^>]*data-step=/);
    const legends = fieldsets.map(([, , inner]) => plain(/<legend[^>]*>([\s\S]*?)<\/legend>/.exec(inner)![1].replace(/<span aria-hidden="true"[^>]*>\d<\/span>/, "")));
    expect(legends).toEqual(["First program", "Second program"]); // U49: was "Second program (takes over)" (Lance approved)
  });

  // R2 part C (approved): the glow moved from a .stack-panel CSS rule to the panels' own classes. Same strength: the glow is
  // the same for both panels, outside only (a box-shadow), and text sits on the plain card color, so AA is the card's.
  it("the glow is the same for both panels and only outside: text stays on the plain card color (AA in both modes)", () => {
    const glow = fieldsets.map(([, attrs]) => /shadow-\[[^\]]*\]/.exec(attrs)![0]);
    expect(glow[0]).toBe(glow[1]);
    for (const [, attrs] of fieldsets) expect(attrs).not.toMatch(/gradient|bg-\[/);
    expect(readFileSync("src/app/globals.css", "utf8")).not.toMatch(/\.stack-panel:hover/);
  });
});

describe("5. admin guide", () => {
  const store = (initial: Record<string, string> = {}) => {
    const data = { ...initial };
    return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
  };
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };

  it("open the first time; remembers when it is closed; blocked storage = open", () => {
    expect(ADMIN_GUIDE_KEY).toBe("reroute.adminGuide");
    expect(readGuideOpen(store())).toBe(true);
    expect(readGuideOpen(null)).toBe(true);
    expect(readGuideOpen(blocked)).toBe(true);
    const s = store();
    writeGuideOpen(s, false);
    expect(s.data[ADMIN_GUIDE_KEY]).toBe("closed");
    expect(readGuideOpen(s)).toBe(false);
    writeGuideOpen(s, true);
    expect(readGuideOpen(s)).toBe(true);
    expect(() => writeGuideOpen(blocked, false)).not.toThrow();
    expect(() => writeGuideOpen(null, false)).not.toThrow();
  });

  it("'How this works': three steps in order, and only approved reports count", () => {
    const html = renderToStaticMarkup(createElement(AdminGuide));
    expect(html).toMatch(/<details[^>]*\bopen=""/);
    expect(html).toMatch(/<summary[^>]*>[\s\S]*How this works[\s\S]*<\/summary>/);
    const steps = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1]));
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/^Check new reports\./);
    expect(steps[1]).toMatch(/^Approve or reject each one\./);
    expect(steps[2]).toMatch(/^Keep programs current\./);
    expect(plain(html)).toContain("Only approved reports count");
    expect(html).toMatch(/<ol/);
  });

  it("admins only: it sits after the server's role check, at the top of the admin tools", () => {
    const page = readFileSync("src/app/navigator/page.tsx", "utf8");
    const gate = page.indexOf("if (!isNavigator(user?.publicMetadata))");
    const guide = page.indexOf("<AdminGuide />");
    expect(gate).toBeGreaterThan(-1);
    expect(guide).toBeGreaterThan(gate);
    expect(guide).toBeLessThan(page.indexOf("Pending reports"));
    expect(page.split("<AdminGuide />")).toHaveLength(2);
    expect(page.slice(page.indexOf("export default function NavigatorPage"))).not.toContain("AdminGuide");
  });
});
