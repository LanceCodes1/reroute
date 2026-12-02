Ship the current branch. Reports are FLAGS ONLY. Never merge until Lance says "ship it".

Preview URL: `https://reroute-git-<branch>-lance-codes-1.vercel.app` (branch = `git branch --show-current`).
Production URL: `https://reroute-puce.vercel.app`.
Previews are behind Vercel Authentication. Smoke runs against them need `VERCEL_AUTOMATION_BYPASS_SECRET` set in the shell (never print it). If it's unset, stop and say so.
The signed-in smoke (`e2e/ari-signed-in.spec.ts`) also needs `E2E_CLERK_USER_EMAIL`, `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (from `.env`; never print them). With `SMOKE_REQUIRE_ARI=1` it fails on purpose if they're missing. If any is unset, stop and say so; never drop `SMOKE_REQUIRE_ARI` to get past it.

## 1. Local checks (stop on the first failure)
Run in order: `npx vitest run` → `npx tsc --noEmit` → `npm run lint` → `npm run build`.
Then start the production build in the background (`npm start`), wait until `http://localhost:3000/programs` answers, run `npm run smoke`, and stop the server by port (`kill $(lsof -tiTCP:3000 -sTCP:LISTEN)`). If port 3000 is already taken before you start, stop and say so.

## 1b. Review (before opening the PR)
Launch a fresh reviewer subagent (Agent tool, general-purpose) that has not seen this work. Give it only: the branch name, the task prompt or spec (`docs/specs/<task>.md` or Lance's task text, verbatim), and these instructions:
- Review `git diff main...HEAD` against `CLAUDE.md`, `docs/scope.md` and the task prompt/spec. Read surrounding code as needed.
- Report flags only, ranked high / medium / low: bugs, spec misses, weakened or deleted tests, secrets, missing server-side permission checks, invented numbers (numbers not computed by the server). No style nits.
- Do not edit files.

Don't pass it your own conclusions. Fix every high flag, then rerun step 1. Keep the full flag list (with what you did about each) for the step 5 report.

## 2. Draft the prompt-log entry
From `git log main..HEAD` and the task spec (`docs/specs/<task>.md`, if any), in the existing `docs/prompt-log.md` format. Include:
- **Verified (automated):** the step 1 results (vitest count, tsc, lint, build, smoke local), plus a line "Smoke on preview (SMOKE_REQUIRE_ARI=1): pending".
- **Verified (Lance):** leave empty unless Lance gives lines.
Show me the entry and wait for my OK.

## 3. After my OK
- Commit `Log <task>` and push the branch.
- Open the PR with gh: title `<TASK>: <name>`. Body sections: What this adds · Known limitations · Checks (ticked boxes for step 1, plus an unticked `- [ ] Smoke on preview (SMOKE_REQUIRE_ARI=1)`) · Preview (the preview URL).

## 4. Preview smoke
- Wait for the PR's `Vercel` check to pass: poll `gh pr checks <n>` every 20 s, for up to 5 min. If it fails or times out, flag it and stop.
- Run `SMOKE_URL=<preview URL> SMOKE_REQUIRE_ARI=1 npm run smoke`.
- If it passes, tick the preview box in the PR body (`gh pr edit <n> --body-file …`).
- Update the entry's "Smoke on preview (SMOKE_REQUIRE_ARI=1): pending" line in `docs/prompt-log.md` to the result (e.g. "passed, Ari's take (9 s)"), commit "Update log: preview smoke result", and push. Wait for the `Vercel` check on that commit to pass before merging.

## 5. Report: FLAGS ONLY
List only: failures (with the failing output), anything off-spec, and every reviewer flag from step 1b (high/medium/low, and whether it was fixed). (Codex review is skipped until it is connected to the repo.)
If there are none, reply with one line: "Ready to ship".

## 6. When Lance says "ship it"
- `gh pr merge <n> --merge --delete-branch`, then `git checkout main && git pull`.
- Wait for the production deploy: poll `gh api repos/{owner}/{repo}/commits/main/status` and `gh api repos/{owner}/{repo}/commits/main/check-runs` until Vercel reports success for the merge commit (up to 5 min).
- Run `SMOKE_URL=https://reroute-puce.vercel.app SMOKE_REQUIRE_ARI=1 npm run smoke`.
- Record the result in the entry as "Smoke on production (SMOKE_REQUIRE_ARI=1): <result>". Never push to main: make it the first commit, "Update log: production smoke result", on the next task's branch.
- Report pass/fail in one line.
