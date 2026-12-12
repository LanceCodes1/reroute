import type { Ended, Step } from "@/lib/persona/types";

// docs/review/persona-scorecard.md, written by the opt-in run. No program ids, no emails, no account names.

export type LighthouseScores = { performance: number | null; accessibility: number | null; bestPractices: number | null; seo: number | null };
export type LighthouseRow = { path: string; mode: "mobile" | "desktop"; scores: LighthouseScores; note?: string };
export type PersonaResult = {
  title: string;
  persona: string;
  goal: string;
  viewport: string;
  finished: boolean;
  score: number;
  scoreWhy: string;
  steps: Step[];
  ended: Ended;
  summary?: string; // the judge's one sentence
};
export type ScorecardInput = {
  meta: { date: string; site: string; commit: string; model: string };
  personas: PersonaResult[];
  lighthouse: LighthouseRow[] | null;
};

const ID = /\bc[a-z0-9]{20,}\b/gi; // cuid-shaped program ids
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const scrub = (s: string) => s.replace(EMAIL, "[email]").replace(ID, "[id]");
const cell = (s: string) => scrub(s).replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

export function displayPath(path: string): string {
  const [p, q = ""] = path.split("?");
  const ids = new URLSearchParams(q).get("ids");
  const base = p.replace(/\/programs\/[^/]+/, "/programs/[id]").replace(/\/navigator\/programs\/[^/]+\/edit/, "/navigator/programs/[id]/edit");
  if (base === "/compare" && ids) return `/compare (${ids.split(",").filter(Boolean).length} programs)`;
  return scrub(base);
}

const ENDED: Record<Ended, string> = {
  done: "said it was done",
  give_up: "gave up",
  cap: "hit the 25-step cap",
  time: "ran out of its 3 minutes",
};

export function stuckPoints(steps: Step[], ended: Ended): string[] {
  const out: string[] = [];
  for (const s of steps) {
    if (s.outcome === "blocked") out.push(`step ${s.n}: tried "${s.target}" (blocked: read-only run) on ${displayPath(s.path)}`);
    else if (s.outcome === "invalid") out.push(`step ${s.n}: answer couldn't be used (${s.note ?? "invalid"}) on ${displayPath(s.path)}`);
    else if (s.outcome === "error") out.push(`step ${s.n}: action failed (${s.note ?? "error"}) on ${displayPath(s.path)}`);
    else if (s.action === "back") out.push(`step ${s.n}: went back from ${displayPath(s.path)}: "${s.thought}"`);
  }
  // The same page for 3+ steps in a row: circling.
  let run = 1;
  for (let i = 1; i < steps.length; i++) {
    run = steps[i].path === steps[i - 1].path ? run + 1 : 1;
    if (run === 3) out.push(`steps ${steps[i].n - 2}–${steps[i].n}: stayed on ${displayPath(steps[i].path)}`);
  }
  if (ended === "cap") out.push("ended: hit the 25-step cap");
  if (ended === "give_up") out.push("ended: gave up");
  if (ended === "time") out.push("ended: ran out of its 3 minutes");
  return out;
}

function confusing(steps: Step[]): { word: string; path: string }[] {
  const seen = new Set<string>();
  const out: { word: string; path: string }[] = [];
  for (const s of steps)
    for (const w of s.confusing) {
      const k = w.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ word: w, path: displayPath(s.path) });
    }
  return out;
}

const n = (v: number | null) => (v === null ? "–" : String(v));

export function lighthouseScores(lhr: { categories?: Record<string, { score: number | null } | undefined> }): LighthouseScores {
  const c = lhr.categories ?? {};
  const pct = (k: string) => (typeof c[k]?.score === "number" ? Math.round(c[k]!.score! * 100) : null);
  return { performance: pct("performance"), accessibility: pct("accessibility"), bestPractices: pct("best-practices"), seo: pct("seo") };
}

export function renderScorecard(input: ScorecardInput): string {
  const { meta } = input;
  const lines: string[] = [
    "# Persona walkthrough scorecard",
    "",
    `- Date: ${meta.date}`,
    `- Site: ${meta.site} (commit ${meta.commit})`,
    `- Model: ${meta.model}`,
    "- Read-only run: every write and Ari ask was blocked (guard plus a network block on non-GET requests). Sample data, not real opportunities.",
    "",
  ];
  for (const p of input.personas) {
    lines.push(
      `## ${p.title}`,
      "",
      `- Persona: ${cell(p.persona)}`,
      `- Goal: ${cell(p.goal)}`,
      `- Screen: ${p.viewport}`,
      `- Finished: **${p.finished ? "yes" : "no"}** (checked by code); ${ENDED[p.ended]} after ${p.steps.length} step${p.steps.length === 1 ? "" : "s"}`,
      `- Score: **${p.score} / 5**: ${cell(p.scoreWhy)}`,
    );
    if (p.summary) lines.push(`- Its one-sentence summary: "${cell(p.summary)}"`);
    lines.push("", "### Steps", "", "| # | Action | Element | Page | Thought |", "|---|---|---|---|---|");
    for (const s of p.steps) {
      const action = s.outcome === "ok" ? s.action : `${s.action} (${s.outcome})`;
      lines.push(`| ${s.n} | ${action} | ${cell(s.target ?? "")} | ${displayPath(s.path)} | ${cell(s.thought)} |`);
    }
    const stuck = stuckPoints(p.steps, p.ended);
    lines.push("", "### Where they got stuck", "", ...(stuck.length ? stuck.map((s) => `- ${cell(s)}`) : ["- Nowhere."]));
    const words = confusing(p.steps);
    lines.push("", "### Confusing words", "", ...(words.length ? words.map((w) => `- "${cell(w.word)}" on ${w.path}`) : ["- None reported."]), "");
  }
  if (!input.lighthouse) {
    lines.push("## Lighthouse", "", "Lighthouse: not run.", "");
  } else {
    lines.push("## Lighthouse", "", "Signed out. Scores are 0–100.", "", "| Page | Mode | Performance | Accessibility | Best Practices | SEO |", "|---|---|---|---|---|---|");
    for (const r of input.lighthouse) {
      const s = r.scores;
      lines.push(`| ${r.path} | ${r.mode} | ${n(s.performance)} | ${n(s.accessibility)} | ${n(s.bestPractices)} | ${n(s.seo)} |`);
    }
    const notes = input.lighthouse.filter((r) => r.note).map((r) => `- ${r.path} (${r.mode}): ${cell(r.note!)}`);
    if (notes.length) lines.push("", ...notes);
    lines.push("");
  }
  return lines.join("\n");
}
