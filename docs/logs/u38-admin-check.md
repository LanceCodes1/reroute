# U38: admin security check (proof only)

Branch `a-u38-admin-check`, from origin/main 996ca1a. Tests and this log only: no app code and no access-rule changes.

**Lance tested it live, Dec 8:** signed in on production with a regular account and went straight to /navigator. Result: "You don't have Admin · Navigator access." The Admin menu link was hidden. That page is done for a regular user.

## Pages left (view only, production, regular Playwright test user)
`e2e/navigator-regular-user.spec.ts`: signs in as the smoke test user (no navigator role), then only loads pages. Nothing is submitted.
- /navigator: "You don't have Admin · Navigator access." This shows the session reached the server.
- /navigator/programs/new: "We can't find that page." No `<form>`, no program fields, no "Add program" button.
- /navigator/programs/[id]/edit for one sample program: the same, and the program's name isn't on the page.
- `SMOKE_URL=https://reroutenav.com`: 1 passed (7.1 s). Skipped when `E2E_CLERK_USER_EMAIL` isn't set. No ids or emails printed.

## The actions (Vitest, stand-ins)
`src/lib/__tests__/navigatorActionsGate.test.ts` (69 tests) calls each real export of `src/app/navigator/actions.ts` directly, the way a forged POST would.
- **Stand-ins:** Clerk (`auth`, `currentUser`), and Prisma as a proxy that records every call to any model. Next's `redirect` and `revalidatePath` are stand-ins too.
- **Forged form:** every call's form data also carries `role=navigator`, plus `publicMetadata`, `unsafeMetadata` and `metadata` set to `{"role":"navigator"}`.
- **Retire and un-retire** send `confirm=yes`, so only the role check can stop them.
- **Refusal** means the "no access" message (add, edit, approve, reject) or `/navigator?saved=failed` (confirm, retire, un-retire), with **0 Prisma calls**: no writes, and not even a read.
- **Control:** a navigator reaches the matching Prisma write for each action.
- **Guard:** the module must export exactly the 6 known functions, and the matrix must cover all 7 actions.

| Action | Regular user | Signed out | Clerk `auth()` throws* | Clerk user lookup throws | Role only in unsafeMetadata | Wrong role ("Navigator") | Navigator (control) |
|---|---|---|---|---|---|---|---|
| Add | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · program.create |
| Edit | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · program.update |
| Confirm | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · program.update |
| Retire | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · program.update |
| Un-retire | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · program.update |
| Approve | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · outcomeReport.updateMany |
| Reject | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | refused · 0 | allowed · outcomeReport.updateMany |

Also refused · 0 for all 7 actions: **signed in with null metadata** and **role only on the prototype** (added after the review). A navigator posting a tampered decision ("pending", "approved ", "APPROVED", empty) gets "That action isn't allowed." with 0 calls.

\* This is also what happens when an action is posted to a path `src/proxy.ts` doesn't cover. Clerk's `auth()` throws there, and every action refuses.

## Proof the tests can fail (local only, each break restored with `git checkout`)
| Break | Red |
|---|---|
| `isNavigator` returns true | 26 of 51 |
| `getMetadata` reads `unsafeMetadata` | 10 (5 unsafeMetadata refusals and 5 navigator controls) |
| `allowed()` returns true on a Clerk error | 10 (both Clerk-throws rows, for the 5 program actions) |
| Own-property check removed from `isNavigator` | 7 of 69 (the prototype row) |

- Each break had the expected effect. A break in `isNavigator` didn't affect the Clerk-throws rows, because the exception stops the call before the role check runs.
- After the restores, `git diff` showed no change under src/ or mcp/. The only new files are the two tests and this log.

## Checks
- tsc and lint: clean.
- vitest: 1526 passed (104 files).
- build: passed.
- No admin action was posted to local, preview or production. E2E_NAVIGATOR was never set. No existing test changed.

## Fresh reviewer (read-only): no bypass found
- All 6 exports re-read the role from Clerk `publicMetadata` on every call, and refuse when Clerk throws. Bound ids can be tampered with, but only a navigator gets past the check. Approve and reject only change a report that is still pending.
- The pages run the role check before any Prisma read. Report submission always saves `pending` with `self_reported`. Ari writes only `ariAsk` rows. MCP has no writes.
- **Defense in depth, not changed (proof only):**
  - The 24-hour duplicate check on report submission is keyed to a cookie, so clearing the cookie allows unlimited pending rows. They never count, but they could bury real reports, since /navigator shows the oldest 100.
  - Retire and un-retire check `confirm=yes` before the role. This is harmless: same redirect, no write.
- **Test gaps:** closed 3 (prototype role, null metadata, tampered decision). Still open: the guard covers only `navigator/actions.ts`. A new `"use server"` file that writes Program or OutcomeReport would not be caught.
