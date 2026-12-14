# Reroute

**See where paid programs actually lead before you spend your time on one.** Reroute is like Waze for paid learn-and-earn programs, built for people coming home from prison.

![Reroute: See where paid programs actually lead. Sample data.](docs/review/og-image/share-image.png)

- **Live:** [reroutenav.com](https://reroutenav.com)
- **2-minute video:** [youtu.be/Osgujl7vqyY](https://youtu.be/Osgujl7vqyY)

> **Sample data: fictional programs.** Every program, organization, person, route and outcome on Reroute is made up for the demo. None of them are real opportunities, and every screen says so ("Sample data, not real opportunities").

---

## The problem: the stipend hop

In your first year home, you need money right away. Most stable jobs need training first, and most people can't afford to train for free. Paid learn-and-earn programs do exist, but they're scattered, people hear about them by word of mouth, and there's no easy way to see which ones actually led to a job.

So people go from one stipend to the next. Each one pays for a few weeks or months, then ends with no job after it, and many burn out by month six to eight.

## The core feature

**Put two or three paid programs side by side and see where each one actually led for the people who went before you.**

Pay is always the first row. Outcomes read "X of Y got a job within 90 days of leaving," counting only approved reports with a known answer. Reroute never picks a "best" program.

---

## Feature tour

### Compare
Pick two or three programs and see them side by side:
- what each one pays now
- where it led ("2 of 11 got a job within 90 days of leaving")
- a projected first year, month by month, with Years 2, 3 and 5

Under the chart, one plain sentence per program describes the shape of its first year. Code writes that sentence from the chart's own numbers.

![Compare: pay now, where it led, projected Year 1](docs/review/compare-mid/after-1180-closed-light.png)

### Ask Ari
Ari is an AI explainer, not a case manager. Ask about the programs you're comparing, and Ari explains them using the numbers already on the page.
- **Signed in:** Ari writes a live answer.
- **Signed out:** you get a quick summary built from three short questions. Code writes it, with no AI involved.
- **Ari Copilot:** a small helper you can open on any page. It can take you to the right screen or set up a comparison for you.

![Ask Ari: the signed-out quick summary](docs/design/hallmark-fixes/after-ari-chips-1280-light.jpg)

### Flyer Drop
Upload a photo of a program flyer. Claude reads it and fills in a draft listing. Nothing goes live until a navigator reviews and approves it. Daily limits apply, and the photo is never stored.

<!-- TODO(screenshot): no Flyer Drop screenshot in docs/review yet. -->

### Build my stack
Pick two programs and the month you'd start each one, and see one money line for your first year home. While the first program is still running, its pay is added to the second one's, and expected job pay is never counted twice.

![Build my stack: two programs, one first-year money line](docs/design/references/u36/stack-example-1280.png)

<!-- TODO(screenshot): this is an earlier design; replace with a current one. -->

### Routes
Three fictional first years home, month by month:
- **Short-term income:** going from one quick-cash program to the next.
- **Steady training:** one longer training program.
- **Combined pathway:** stacking programs.

Each route marks its turning points (got stuck, pivoted, what came next) and shows how the year ended.

![Routes: three fictional first years home](docs/design/hallmark-fixes/after-routes-tabs-1280-light.jpg)

### Navigator admin
Navigators sign in with Clerk, and the server checks their role on every action. They can:
- add, edit, confirm and retire programs (retired, never deleted)
- approve or reject participant outcome reports, which are saved as pending
- review Flyer Drop drafts

<!-- TODO(screenshot): no navigator admin screenshot in docs/review yet. -->

### Also: the Reroute MCP server
A read-only [MCP server](mcp/README.md) lets Claude, or any MCP client, list, look up and compare Reroute programs with the same numbers as the website. It's hosted at `https://reroutenav.com/api/mcp`.

---

## Tech stack

| Layer | Tools |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui, Motion |
| Data | Neon Postgres, Prisma 7 (`@prisma/adapter-pg`) |
| Sign-in | Clerk (navigator role checked on the server) |
| AI | Claude API (`@anthropic-ai/sdk`): Ari, Ari Copilot, Flyer Drop |
| MCP | `@modelcontextprotocol/sdk` (local and hosted, read-only) |
| Tests | Vitest (unit), Playwright (end-to-end smoke) |
| Hosting | Vercel (preview per branch, production at reroutenav.com) |

## Architecture

```mermaid
flowchart LR
  user([Person coming home<br/>or navigator]) --> web[Next.js app on Vercel]
  web --> core["Core logic (pure, tested)<br/>formatPay · programOutcomes<br/>comparePrograms · projection"]
  core --> db[(Neon Postgres<br/>via Prisma)]
  web --> clerk[Clerk sign-in<br/>role checked on the server]
  web --> ari[Ari / Copilot / Flyer Drop]
  ari -- "only the computed facts" --> claude[Claude API]
  claude -- "words only" --> check{Server checks<br/>every reply}
  check -- passes --> web
  check -- fails --> fallback[Prewritten fallback<br/>from the same facts]
  fallback --> web
  mcp[MCP server<br/>read-only] --> core
```

## Code owns the facts; Ari owns the words

The server computes every number: pay, outcome counts, projections and summaries. Claude never does math for Reroute. It only puts the computed facts into plain words.

**Ari's guardrails:**
- **Only the facts on screen.** Ari gets the selected programs' computed data, plus an optional "your situation" note, and nothing else.
- **No number Ari wasn't given.** The server checks every answer and rejects it if it contains a number, count or ratio that isn't in the input.
- **No picking.** Ari never recommends, ranks or scores a program and never says "best." It names one real upside and one real cost for each program, with equal weight, and says when a quick-cash option fits.
- **No percentages** from Ari, ever.
- **Code owns the rules.** A program's requirements are passed through word for word, not reworded by Ari.
- **Always an answer.** If Claude fails, is too slow (28-second limit) or breaks a rule, the person gets a prewritten fallback built from the same facts.
- **Limits.** Live answers are for signed-in people, with fixed daily limits per person.
- **Copilot is boxed in.** It can only open a page the server built or set up a comparison. Its replies are one or two short sentences, with no digits, links or ranking words, and any reply that fails the check is swapped for a fixed line.

## Evidence rules

- Pay is shown in its original unit ("$22–$28/hr", "$600/week"), or "Not specified."
- Outcomes come from approved reports only. Unknown answers are left out of the count, not treated as failures.
- An outcome is hidden until there are at least 3 known answers.
- No percentages, with one exception: the Compare "Where it led" figure also shows a whole-number percentage next to its count, worked out from the same numbers.
- Retired programs never count.
- Projections are labeled "Projection from sample data — not a promise."

---

## Testing and the ship flow

- **Tests first for core logic.** Pay formatting, outcomes, comparison, projections, Ari's answer check and role checks each had a failing test before the code. A failing test is never weakened to pass.
- **About 2,500 Vitest unit tests** and **about 560 Playwright end-to-end tests** (the smoke suite).
- **Every change** goes on its own branch with its own Vercel preview. It passes `tsc`, lint, unit tests and a build, and a fresh reviewer agent checks the diff. It's merged by pull request only after Lance says "ship it." `main` always builds and deploys live.
- **After each merge**, the full smoke suite runs against production. If it passes, that commit gets a **`demo-safe-YYYY-MM-DD` tag** (with a letter suffix after the first one that day), so there's always a known-good commit to fall back to.

## How it was built

- **Human in the loop.** Lance made every product and design decision. The AI proposed options and tradeoffs, and Lance decided. Merges happened only after he said "ship it."
- **Three Claude Code lanes.** Three parallel Claude Code sessions (Lanes A, B and C), each in its own git worktree and on its own branches, shared one machine under a few rules: a shared lock for smoke runs, its own port for each lane, and never stopping another lane's process.
- **Tests first** for anything that produces numbers, permissions or Ari validation. Screens and styling were built a whole feature at a time against a checklist.
- **Prompt log.** Each task records what was asked, what changed and how it was verified, in [docs/prompt-log.md](docs/prompt-log.md) and [docs/logs/](docs/logs/).

Project rules: [CLAUDE.md](CLAUDE.md) · Scope: [docs/scope.md](docs/scope.md) · Design system: [docs/design/DESIGN-SYSTEM.md](docs/design/DESIGN-SYSTEM.md)

---

## Run it locally

You need Node.js, a Postgres database (Neon works), a Clerk app and an Anthropic API key.

```bash
git clone <this repo>
cd reroute
npm install                 # also runs prisma generate
cp .env.example .env        # then fill in your own values
npx prisma migrate deploy --config prisma7.config.ts
npx prisma db seed --config prisma7.config.ts   # fictional sample data only
npm run dev                 # http://localhost:3000
```

Checks before any deploy:

```bash
npx tsc --noEmit && npm test && npm run build
```

The smoke suite (`npm run smoke`) runs Playwright against `SMOKE_URL`. Without the AI key, Ari answers with its prewritten fallback, so the app still works.

## Roadmap

These ideas are on the site's "What's next" page, marked "Coming soon," with no dates:
- **Reroute Inside:** plan your route before release, with lessons from people already home.
- **My Route:** save the routes you're weighing and come back to them.
- **Route sharing:** share your route to help the next person coming home. No names, and a navigator approves it first.
- Later: Doors, status taps, mixed pay types, and conditions reported by participants.

---

## About the builder

Reroute was built by **Lance Gonzalez** as the Next Chapter Fall '26 capstone. There's more on the site's [Meet the creator](https://reroutenav.com/about/creator) page.

<!--
TODO(Lance): write this section in your own words. Nothing here should be invented.
Ideas only: why you built Reroute, what you'd want a reader to know about you, and where to reach you.
-->
