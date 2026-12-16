# Reroute

**See where paid programs actually lead before you spend your time on one.** Reroute is like Waze for paid learn-and-earn programs, built for people coming home from prison.

![Reroute: See where paid programs actually lead. Sample data.](docs/review/og-image/share-image.png)

- **Live:** [reroutenav.com](https://reroutenav.com)
- **2-minute story video:** [youtu.be/Osgujl7vqyY](https://youtu.be/Osgujl7vqyY). It also plays right on the landing page ("Watch the 2-minute story"), with captions on. Nothing loads from YouTube until you press Play.

> **Sample data: fictional programs.** Every program, organization, person, route and outcome on Reroute is made up for the demo. None of them are real opportunities, and every screen says so ("Sample data, not real opportunities").

---

## The problem: the stipend hop

In your first year home, you need money right away. Most stable jobs need training first, and most people can't afford to train for free. Paid learn-and-earn programs do exist, but they're scattered, people hear about them by word of mouth, and there's no easy way to see which ones actually led to a job.

So people go from one stipend to the next. Each one pays for a few weeks or months, then ends with no job after it, and many burn out by month six to eight.

## The core feature

**Put two or three paid programs side by side and see where each one actually led for the people who went before you.**

Pay is always the first row. Outcomes read "X of Y got a job within 90 days of leaving," counting only approved reports with a known answer. Reroute never picks a "best" program.

## What's new (Dec 14–15, 2026)

- **Ari's voice on iPhone (#119).** Ari now talks back in iPhone Safari too. If the phone blocks sound, the browser's own voice tries next, and if that fails too, one line says "Sound is blocked on this device. Check the silent switch."
- **Phone sheet fix (#117).** On phones, the Ari Copilot sheet is solid (nothing shows through), sits above page chrome, stays pinned just above the keyboard, and the spark hides while it's open.
- **Teal selected look (#108).** Selected cards and chips keep their ✓ and now get a teal ring and a light teal fill. The focus ring is the same teal, and clickable cards share one hover lift. AA in light and dark.
- **Coming-soon previews with samples (#120, #122).** Reroute Inside and Route sharing each have a preview page with a fictional sample of what the feature would look like. Their buttons are marked "coming soon" and do nothing yet.
- **Send a flyer lands on the draft (#123).** Once Ari fills the form from a flyer, the page glides to the "AI draft from a flyer: check every field." banner, with "Ari filled these from the flyer. Check them before you send." and the first field under it. Fields Ari filled stand out from empty ones.
- **Demo props protected (#118).** The few review items kept for the live demo can't be changed on production. Approve, Reject and Retire on them change nothing and say so.
- **Compare answers and a longer mic pause (#124, live, tag `demo-safe-2026-12-15c`).** On Compare, Ari's answers about programs now end in an Open Browse button instead of an Open Compare button that went nowhere, and the mic waits about 5 seconds of silence before it stops listening.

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

![Ask Ari: the signed-out quick summary](docs/design/hallmark-fixes/after-ari-chips-1280-light.jpg)

### Ari Copilot
A small spark in the corner of every page opens Ari Copilot. Tell it what you want ("compare the two night-shift programs") and it takes you to the right screen or sets up the comparison. It can only open a page the server built, and Back undoes the move.
- **The sheet.** A solid violet panel anchored above the spark, about 380 px wide. The title and the text field stay put, and only the reply scrolls, so it never covers the page or runs off a short screen. Moving to another page yourself closes it. When Ari moves you, it stays open. On phones it's solid, stays above the keyboard, and the spark hides while it's open.
- **Talk instead of type (signed in).** Tap the mic and speak. Your words appear live, and listening stops after about 5 seconds of silence. The check puts the words in the text box to review or edit, and the cross throws them away. Nothing is sent until you press Send. Tapping again adds to what's already there. Your browser does the speech-to-text, and the sheet says it may send your speech to its speech service. Browsers without it show one plain line, and typing still works.
- **Ari talks back (signed in, Off by default).** Pick Savvy, Zion or Trinity and Ari reads each reply aloud with ElevenLabs. The reply text always stays on screen as the caption. It works in iPhone Safari too. If there's no voice key, the call fails or the day's cap is reached, the browser's own voice says the same words. If the device blocks sound, one line says so. Mute and closing the sheet stop it at once, and so does tapping the mic, so Ari never talks over you. The server signs the exact words Ari produced, and only those words are ever voiced. Ari never says digits.

![Ari Copilot: the sheet with a reply](docs/review/sheet-fix/1280x800-light-reply.png)

### Flyer Drop
Upload a photo of a program flyer, or try a sample flyer. Claude reads it and fills in a draft listing. Nothing goes live until a navigator reviews and approves it. Daily limits apply, and the photo is never stored.

On **Send a flyer**, once the draft is in, the page glides to the "AI draft from a flyer: check every field." banner (it jumps instead under Reduce Motion), with "Ari filled these from the flyer. Check them before you send." under it. Fields Ari filled get a darker border, a soft shadow, a faint tint and medium-weight text. Empty fields keep the usual border. Editing a field updates its look.

![Send a flyer: the Bridgeway sample flyer read into the form, before Send](docs/readme/send-a-flyer-sample-read-1280-light.png)

### Build my stack
Pick two programs and the month you'd start each one, and see one money line for your first year home. While the first program is still running, its pay is added to the second one's, and expected job pay is never counted twice.

![Build my stack: CashOut Crew then Peer Support Specialist Scholarship, one first-year money line](docs/readme/build-my-stack-1280-light.png)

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

A few review items are kept for the live demo. On production, Approve, Reject and Retire on them change nothing and show "Demo item: kept for the demo, nothing changed."

![Navigator admin: Waiting for you and Pending reports](docs/readme/navigator-admin-1280-light.png)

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
| Voice | ElevenLabs text-to-speech (Ari talks back), the browser's Web Speech API (mic and fallback voice) |
| MCP | `@modelcontextprotocol/sdk` (local and hosted, read-only) |
| Tests | Vitest (unit), Playwright (end-to-end smoke) |
| Hosting | Vercel (preview per branch, production at reroutenav.com) |

## Architecture

```mermaid
flowchart LR
  browser(["Browser<br/>person coming home or navigator<br/>(mic speech-to-text runs here)"])
  subgraph vercel["Vercel"]
    app["Next.js 16 app<br/>pages + API routes"]
    core["Core logic (pure, tested)<br/>formatPay · programOutcomes<br/>comparePrograms · projection"]
    check{"Server checks<br/>every AI reply"}
    mcp["Reroute MCP server<br/>/api/mcp, read-only"]
  end
  db[("Neon Postgres<br/>via Prisma 7")]
  clerk["Clerk<br/>sign-in, navigator role"]
  claude["Claude API<br/>Ari · Ari Copilot · Flyer Drop"]
  eleven["ElevenLabs<br/>Ari's voice"]
  client(["Claude or any MCP client"])

  browser --> app
  app --> core --> db
  app <--> clerk
  app -- "only the computed facts" --> claude
  claude -- "words only" --> check
  check -- "passes" --> app
  check -- "fails: prewritten fallback" --> app
  app -- "signed words of a checked reply" --> eleven
  client --> mcp --> core
```

The server computes every number before any AI sees it. Claude only turns those facts into words, and a reply that fails the check is replaced by a prewritten one built from the same facts. ElevenLabs only voices words the server has already checked and signed. The MCP server reads the same core logic as the website, so both give the same numbers.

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

## Testing and shipping

- **Tests first for core logic.** Pay formatting, outcomes, comparison, projections, Ari's answer check, the voice rules and role checks each had a failing test before the code. A failing test is never weakened to pass. One changes only with Lance's OK and a logged reason.
- **Unit tests (Vitest):** 2,687 passed and 2 skipped, across 199 files (Dec 15, 2026).
- **End-to-end smoke (Playwright):** 701 tests. The latest production run (Dec 15, 2026, tag `demo-safe-2026-12-15b`) gave 670 passed, 31 skipped and 0 failed. The skips are opt-in tests: live Flyer Drop and Copilot calls, the voice-off build, screenshot runs and some navigator tests. Every AI call in the smoke goes to a stand-in, never a real model or voice. The smoke covers 390 and 1280 px, light and dark, keyboard use and Reduce Motion.
- **The ship flow:**
  1. **Branch and checks.** Every change gets its own branch. It must pass `tsc`, lint, unit tests and a build, and a fresh reviewer agent checks the diff.
  2. **Preview.** Vercel builds a preview for the branch, and the full smoke suite runs against it (`SMOKE_REQUIRE_ARI=1`, 2 workers).
  3. **Merge.** Merging is by pull request only, after Lance says "ship it." `main` always builds and deploys live to reroutenav.com.
  4. **Production smoke.** After each merge, the full suite runs against production from a clean checkout of the merge commit.
  5. **Tag.** If that passes, the commit gets a **`demo-safe-YYYY-MM-DD` tag** (a, b, c… after the first one that day), so there's always a known-good commit to fall back to.
- **Retests.** A test that fails on a slow network or an Ari timeout is run alone 5 times, 15 seconds apart. If more than 3 tests fail on network errors, the run doesn't count and is run again.
- **A shared lock for smoke runs.** Parallel lanes share one machine, so each smoke run holds a lock file, created with `noclobber` and released by a trap.

## How it was built

- **Human in the loop.** Lance made every product and design decision. The AI proposed options and tradeoffs, and Lance decided. Merges happened only after he said "ship it."
- **Three Claude Code lanes.** Three parallel Claude Code sessions (Lanes A, B and C), each in its own git worktree and on its own branches, shared one machine under a few rules: a shared lock for smoke runs, its own port for each lane, and never stopping another lane's process.
- **Tests first** for anything that produces numbers, permissions or Ari validation. Screens and styling were built a whole feature at a time against a checklist.
- **Prompt log.** Each task records what was asked, what changed and how it was verified, in [docs/prompt-log.md](docs/prompt-log.md) and [docs/logs/](docs/logs/).
- Built with Claude Code; CLAUDE.md and AGENTS.md hold the working rules the agents follow.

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

These ideas are on the site's "What's next" page, marked "Coming soon," with no dates. Reroute Inside, My Route and Route sharing each have a preview page that shows a fictional sample of the feature. Nothing on those pages works yet.
- **Reroute Inside:** plan your route before release, with lessons from people already home.
- **My Route:** save the routes you're weighing and come back to them.
- **Route sharing:** share your route to help the next person coming home. No names, and a navigator approves it first.
- Later: Doors, status taps, mixed pay types, and conditions reported by participants.

---

## About the builder

**About the builder.** I'm Lance Gonzalez, a reentry community navigator and AI builder in Los Angeles. I spent nearly two decades on the inside. Since coming home, I've sat with people choosing between paid programs with no way to see where each one leads. Reroute is the tool I wanted to hand them. It's my capstone for Next Chapter (Fall 2026). [LinkedIn](https://linkedin.com/in/lance-o-gonzalez/) · [Portfolio](https://lance-gonzalez-portfolio.vercel.app/)
