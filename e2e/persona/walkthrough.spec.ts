import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "../helpers/clerkRetry";
import { PERSONAS } from "../../src/lib/persona/personas";
import { runPersona, type Brain, type Driver } from "../../src/lib/persona/loop";
import { compareFinished, finalScore, flyerStarted, judgeFinished } from "../../src/lib/persona/finished";
import { renderScorecard, type LighthouseRow, type PersonaResult } from "../../src/lib/persona/scorecard";
import type { PageElement, PageView, Persona } from "../../src/lib/persona/types";

// Persona walkthrough scorecard (Lance, Dec 11). OPT-IN ONLY: playwright.config.ts ignores e2e/persona unless PERSONA=1,
// so it is never in the normal smoke. READ-ONLY: the guard refuses write/ask presses, and every non-GET request to the
// site is aborted here (a second lock). Never run against production without Lance's OK.
//
//   PERSONA=1 SMOKE_URL=<site> npx playwright test e2e/persona --workers=1
//   PERSONA_STAND_IN=1 … uses a scripted stand-in instead of Claude (plumbing check, no API calls).

const OUT = "e2e/persona/.out";
const SCORECARD = "docs/review/persona-scorecard.md";
const MAX_STEPS = 25;
const standIn = process.env.PERSONA_STAND_IN === "1";
const navigatorEmail = process.env.E2E_CLERK_NAVIGATOR_EMAIL;

test.describe.configure({ mode: "default" });

// Each run starts clean (Lighthouse's scores, written by lighthouse.mts, are kept).
test.beforeAll(() => {
  if (!existsSync(OUT)) return;
  for (const f of readdirSync(OUT)) if (f !== "lighthouse.json") rmSync(`${OUT}/${f}`);
});

// Tag every visible thing you can press or type into with a number; return the page as the persona sees it.
async function viewOf(page: Page): Promise<PageView> {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  const { elements, text, title } = await page.evaluate(() => {
    document.querySelectorAll("[data-persona-id]").forEach((e) => e.removeAttribute("data-persona-id"));
    const sel = "a[href], button, input:not([type=hidden]), textarea, select, summary, [role=button], [role=link], [role=checkbox], [role=tab], [role=menuitem], [role=switch]";
    const roleOf = (e: Element): string => {
      const r = e.getAttribute("role");
      if (r) return r;
      const tag = e.tagName.toLowerCase();
      if (tag === "a") return "link";
      if (tag === "button" || tag === "summary") return "button";
      if (tag === "textarea") return "textbox";
      if (tag === "select") return "combobox";
      if (tag === "input") {
        const t = (e as HTMLInputElement).type;
        if (t === "checkbox" || t === "radio" || t === "file") return t;
        if (t === "search") return "searchbox";
        if (t === "submit" || t === "button") return "button";
        return "textbox";
      }
      return tag;
    };
    const nameOf = (e: Element): string => {
      const aria = e.getAttribute("aria-label");
      if (aria) return aria;
      const by = e.getAttribute("aria-labelledby");
      if (by) return by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
      const input = e as HTMLInputElement;
      if (input.labels && input.labels.length) return [...input.labels].map((l) => l.textContent ?? "").join(" ");
      const inner = (e as HTMLElement).innerText;
      if (inner && inner.trim()) return inner;
      return input.placeholder || e.getAttribute("title") || e.querySelector("img")?.getAttribute("alt") || "";
    };
    const visible = (e: Element) => {
      const el = e as HTMLElement;
      if (el.closest("[aria-hidden=true], [inert]")) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return (r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none") || (el as HTMLInputElement).type === "checkbox";
    };
    const out: { id: number; role: string; name: string; href: string | null; external: boolean; disabled: boolean }[] = [];
    for (const e of document.querySelectorAll(sel)) {
      if (!visible(e) || out.length >= 120) continue;
      const name = nameOf(e).replace(/\s+/g, " ").trim().slice(0, 120);
      if (!name) continue;
      const id = out.length + 1;
      e.setAttribute("data-persona-id", String(id));
      const a = e as HTMLAnchorElement;
      const href = e.tagName === "A" ? a.getAttribute("href") : null;
      out.push({
        id,
        role: roleOf(e),
        name,
        href,
        external: e.tagName === "A" && a.host !== location.host,
        disabled: (e as HTMLButtonElement).disabled === true || e.getAttribute("aria-disabled") === "true",
      });
    }
    return { elements: out, text: document.body.innerText.replace(/\n{3,}/g, "\n\n").slice(0, 8000), title: document.title };
  });
  return { url: page.url(), title, text, elements: elements as PageElement[] };
}

function driverFor(page: Page): Driver {
  const settle = async () => {
    await page.waitForLoadState("domcontentloaded").catch(() => {});
    await page.waitForTimeout(700);
  };
  const at = (id: number) => page.locator(`[data-persona-id="${id}"]`).first();
  return {
    view: () => viewOf(page),
    async click(id) {
      await at(id).click({ timeout: 5_000 });
      await settle();
    },
    async type(id, text) {
      await at(id).fill(text, { timeout: 5_000 });
      await settle();
    },
    async scroll() {
      await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.8)));
      await page.waitForTimeout(300);
    },
    async back() {
      await page.goBack({ timeout: 10_000 }).catch(() => {});
      await settle();
    },
  };
}

// The second lock: any non-GET request to the site under test is aborted and counted. Clerk's own host is untouched.
async function lockWrites(page: Page, origin: string, blocked: string[]) {
  await page.route(
    (url) => url.origin === origin,
    (route) => {
      const r = route.request();
      if (r.method() === "GET" || r.method() === "HEAD") return route.continue();
      blocked.push(`${r.method()} ${new URL(r.url()).pathname}`);
      return route.abort();
    },
  );
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
}

// Stand-in brain (PERSONA_STAND_IN=1): presses things in a fixed order by name, to check the plumbing with no API calls.
// It also tries one blocked press ("Send"-type) if one is on screen, so the guard shows up in the transcript.
function standInBrain(): Brain {
  const plans: Record<Persona["key"], RegExp[]> = {
    "just-home": [/^link:(Explore programs|Browse|Explore)$/, /^checkbox:.*Compare/, /^checkbox:.*Compare/, /^link:Compare →$/],
    navigator: [/^link:(Explore programs|Browse|Programs)$/, /^$/, /^link:Send a flyer$/],
    judge: [/^link:About Reroute$/, /^link:(Explore programs|Browse)$/],
  };
  const pressed = new Map<string, Set<string>>();
  const index = new Map<string, number>();
  return {
    async next({ persona, view }) {
      const plan = plans[persona.key];
      const i = index.get(persona.key) ?? 0;
      if (i >= plan.length) return { action: "done", target: -1, text: "", thought: "That's it.", confusing_words: [] };
      const used = pressed.get(persona.key) ?? new Set<string>();
      const el =
        view.elements.find((e) => plan[i].test(`${e.role}:${e.name}`) && !used.has(`${view.url}#${e.id}`) && !e.disabled) ??
        // Navigator: a program card's title link (its card has the outcome line); the stand-in takes the first program link.
        (persona.key === "navigator" && i === 1 ? view.elements.find((e) => e.role === "link" && /^\/programs\/[^/]+$/.test(e.href ?? "")) : undefined);
      if (!el) return { action: "scroll", target: -1, text: "", thought: "Looking further down.", confusing_words: [] };
      used.add(`${view.url}#${el.id}`);
      pressed.set(persona.key, used);
      index.set(persona.key, i + 1);
      return { action: "click", target: el.id, text: "", thought: `Pressing ${el.name}.`, confusing_words: [] };
    },
  };
}

const commit = () => {
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "unknown";
  }
};

for (const persona of PERSONAS) {
  test(`${persona.title}: ${persona.goal}`, async ({ browser, baseURL }) => {
    test.setTimeout(15 * 60_000);
    const origin = new URL(baseURL!).origin;
    const context = await browser.newContext({
      viewport: { width: persona.viewport.width, height: persona.viewport.height },
      isMobile: persona.viewport.mobile,
      hasTouch: persona.viewport.mobile,
    });
    const page = await context.newPage();
    const blocked: string[] = [];
    await lockWrites(page, origin, blocked);

    if (persona.signIn === "navigator") {
      test.skip(!navigatorEmail, "navigator test email not set");
      await gotoWithClerkRetry(page, "/");
      await withClerkRetry(() => clerk.signIn({ page, emailAddress: navigatorEmail! }), page);
      await reloadWithClerkRetry(page);
    } else {
      await gotoWithClerkRetry(page, "/");
    }

    // Prove the network lock before the agent starts: a write to the site never leaves the browser.
    const probe = await page.evaluate(async () => fetch("/", { method: "POST", body: "x" }).then(() => "sent", () => "aborted"));
    expect(probe).toBe("aborted");
    blocked.length = 0;

    const claude = standIn ? null : (await import("./brain")).createPersonaClaude();
    const brain = standIn ? standInBrain() : claude!.brain;
    const run = await runPersona({ persona, driver: driverFor(page), brain, maxSteps: MAX_STEPS, timeBudgetMs: persona.timeBudgetMs });
    const last = run.last ?? (await viewOf(page));

    let finished: boolean;
    let summary: string | undefined;
    if (persona.key === "just-home") finished = compareFinished(last) || run.views.some(compareFinished);
    else if (persona.key === "navigator") finished = run.outcomeSeen && (flyerStarted(last) || run.views.some(flyerStarted));
    else if (claude) {
      summary = await claude.summary(persona, run.steps, run.views);
      finished = judgeFinished(await claude.grade(summary));
    } else {
      summary = "(stand-in: no summary)";
      finished = false;
    }
    const scored = claude ? await claude.score(persona, run.steps, finished, run.ended) : { score: finished ? 5 : 1, why: "stand-in run, not a real score" };

    const result: PersonaResult & { blockedRequests: string[] } = {
      title: persona.title,
      persona: persona.persona,
      goal: persona.goal,
      viewport: `${persona.viewport.width}×${persona.viewport.height}${persona.viewport.mobile ? " (phone, touch)" : ""}`,
      finished,
      score: finalScore(scored.score, finished),
      scoreWhy: scored.why,
      steps: run.steps,
      ended: run.ended,
      summary,
      blockedRequests: blocked,
    };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(`${OUT}/${persona.key}.json`, JSON.stringify(result, null, 2));
    await context.close();

    // Read-only check: no write reached the site (everything non-GET was aborted, and listed).
    expect(run.steps.length).toBeGreaterThan(0);
  });
}

test.afterAll(() => {
  if (!existsSync(OUT)) return;
  const order = PERSONAS.map((p) => p.key);
  const personas = readdirSync(OUT)
    .filter((f) => order.includes(f.replace(/\.json$/, "") as Persona["key"]))
    .sort((a, b) => order.indexOf(a.replace(/\.json$/, "") as Persona["key"]) - order.indexOf(b.replace(/\.json$/, "") as Persona["key"]))
    .map((f) => JSON.parse(readFileSync(`${OUT}/${f}`, "utf8")) as PersonaResult & { blockedRequests: string[] });
  const lighthouse = existsSync(`${OUT}/lighthouse.json`) ? (JSON.parse(readFileSync(`${OUT}/lighthouse.json`, "utf8")) as LighthouseRow[]) : null;
  const site = process.env.SMOKE_URL ?? "http://localhost:3000";
  const date = new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" }) + " PT";
  let md = renderScorecard({ meta: { date, site, commit: commit(), model: standIn ? "stand-in (no Claude)" : (process.env.PERSONA_MODEL?.trim() || "claude-sonnet-5-5") }, personas, lighthouse });
  const locks = personas.map((p) => `- ${p.title}: ${p.blockedRequests.length} non-GET request(s) blocked by the network lock${p.blockedRequests.length ? ` (${[...new Set(p.blockedRequests.map((r) => r.replace(/\/programs\/[^/]+/, "/programs/[id]")))].join(", ")})` : ""}`);
  md += `\n## Network lock\n\n${locks.join("\n")}\n`;
  mkdirSync("docs/review", { recursive: true });
  writeFileSync(SCORECARD, md);
});
