# Persona walkthrough scorecard

- Date: Dec 11, 2026, 6:23 PM PT
- Site: https://reroutenav.com (commit 1cd84a1)
- Model: claude-sonnet-5-5
- Read-only run: every write and Ari ask was blocked (guard plus a network block on non-GET requests). Sample data, not real opportunities.

## Persona 1: just home

- Persona: Just home 3 weeks, new to smartphones, wants a program that pays now.
- Goal: Find two paid programs and compare 2 programs side by side.
- Screen: 390×844 (phone, touch)
- Finished: **yes** (checked by code); said it was done after 7 steps
- Score: **4 / 5**: Finished the goal with a couple of small detours: scrolling on loading pages twice, and a mismatch between the stated second pick (EV Charger) and the program actually clicked (Big Rig Academy).

### Steps

| # | Action | Element | Page | Thought |
|---|---|---|---|---|
| 1 | click | Explore programs | / | I want to see the list of programs that pay money so I can pick two to compare. |
| 2 | scroll |  | /programs | The page says it's still loading programs, so I'll scroll to see if the list shows up. |
| 3 | click | Compare Gold Coast Solar Fellowship | /programs | Gold Coast Solar pays $25/hr and 8 of 10 got jobs, so I'll pick it first to compare. |
| 4 | click | Compare Big Rig Academy | /programs | Gold Coast Solar pays $25/hr and most people got jobs, so I'll pick a second paid program to compare, like the EV Charger one at $22/hr. |
| 5 | click | Compare → | /programs | I picked two programs that pay money, so now I'll press Compare to see them side by side. |
| 6 | scroll |  | /compare (2 programs) | The page says it is still loading the comparison, so I'll scroll down to see if the side-by-side shows up. |
| 7 | done |  | /compare (2 programs) | I can see two programs side by side now: Gold Coast Solar pays $25/hr right away, while Big Rig Academy gives training instead of cash at first. |

### Where they got stuck

- steps 2–4: stayed on /programs

### Confusing words

- "stipend" on /
- "Routes" on /
- "Fellowship" on /programs
- "Compare" on /programs
- "Ask Ari" on /compare (2 programs)
- "Path Builder" on /compare (2 programs)
- "Stops" on /compare (2 programs)
- "Stack these" on /compare (2 programs)
- "Year 1 projected" on /compare (2 programs)

## Persona 2: reentry navigator

- Persona: Reentry navigator. Already signed in to Reroute with a navigator account.
- Goal: Find where a program led (how people did after it), then start a flyer for a program that's missing.
- Screen: 1280×800
- Finished: **yes** (checked by code); said it was done after 10 steps
- Score: **3 / 5**: Reached the comparison and the flyer form, but loading states and blocked sample and typing actions made it a struggle.

### Steps

| # | Action | Element | Page | Thought |
|---|---|---|---|---|
| 1 | click | Programs | / | I'll browse the Programs list to find a program and see where it led. |
| 2 | scroll |  | /programs | The programs list says it's still loading, so I'll scroll to see whether anything shows up. |
| 3 | click | Compare AOD Counselor Training | /programs | The page says to check Compare on a couple of programs to see where they led, so I'll start by ticking the first one. |
| 4 | click | Compare Big Rig Academy | /programs | AOD is selected; I need a second program checked to compare how people did, so I'll pick Big Rig Academy. |
| 5 | click | Compare → | /programs | Two programs are selected, so I'll open the comparison to see how people did after each one. |
| 6 | click | See three sample routes | /compare (2 programs) | The comparison says Loading, and I want to see where programs led, so the sample routes link looks like it shows outcomes. |
| 7 | click | Send a flyer | /routes | I've seen how the sample routes turned out, so now I'll start a flyer from Send a flyer. |
| 8 | click (blocked) | Try Harbor Lights Welding Pathway (Sample flyer — fictional program) | /flyer-drop | I'm on the flyer page now, so I'll try a sample flyer to start filling in the form for a missing program. |
| 9 | type (blocked) | Program name | /flyer-drop | The sample flyer button is blocked, so I'll start the flyer by typing the program name into the form myself. |
| 10 | done |  | /flyer-drop | I found the outcomes comparison and reached the flyer form, though typing and sample buttons are blocked here, so I can't go further. |

### Where they got stuck

- step 8: tried "Try Harbor Lights Welding Pathway (Sample flyer — fictional program)" (blocked: read-only run) on /flyer-drop
- step 9: tried "Program name" (blocked: read-only run) on /flyer-drop
- steps 2–4: stayed on /programs
- steps 8–10: stayed on /flyer-drop

### Confusing words

- "Sample routes" on /compare (2 programs)
- "Build my stack" on /compare (2 programs)

## Persona 3: Demo Day judge

- Persona: Demo Day judge with 3 minutes.
- Goal: Understand what Reroute does, well enough to say it in one sentence.
- Screen: 1280×800
- Finished: **no** (checked by code); said it was done after 1 step
- Score: **2 / 5**: The judge grasped Reroute's purpose in one step with no backtracking, but the code-checked finish flag was 'no', so a point is deducted.
- Its one-sentence summary: "Reroute lets people compare paid learn-and-earn programs by what they pay and where past participants ended up, so they can pick one that actually leads somewhere (the site shows sample data, not real opportunities)."

### Steps

| # | Action | Element | Page | Thought |
|---|---|---|---|---|
| 1 | done |  | / | The page makes it clear: Reroute compares paid learn-and-earn programs by pay and where past participants ended up, so people can choose without rankings. |

### Where they got stuck

- Nowhere.

### Confusing words

- None reported.

## Lighthouse

Signed out. Scores are 0–100.

| Page | Mode | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|---|
| / | mobile | 98 | 100 | 77 | 100 |
| / | desktop | 100 | 100 | 77 | 100 |
| /navigator | mobile | 91 | 100 | 77 | 100 |
| /navigator | desktop | 100 | 100 | 77 | 100 |
| /compare | mobile | 80 | 100 | 77 | 100 |
| /compare | desktop | 99 | 100 | 77 | 100 |

- /navigator (mobile): signed out, so this is what the public sees there
- /navigator (desktop): signed out, so this is what the public sees there

## Network lock

- Persona 1: just home: 0 non-GET request(s) blocked by the network lock
- Persona 2: reentry navigator: 0 non-GET request(s) blocked by the network lock
- Persona 3: Demo Day judge: 0 non-GET request(s) blocked by the network lock

## Findings (Lane A notes, Dec 11)

1. **The judge never says who Reroute is for.** Its one sentence named paid learn-and-earn programs and where past participants ended up, but not people coming home from prison. Under the strict rule (Lance kept it), that's not finished, 2 / 5. The home page's purpose reads clearly, but the reentry audience doesn't come through in a 3-minute look.
2. **Loading states were met on /programs and /compare.** P1 and P2 each scrolled or detoured while "Loading programs…" or the comparison was still loading. Part of this is the harness: it looks about 0.7 s after a click, faster than a person. P2 left /compare for Sample routes while it was still loading.
3. **P2 found "where a program led" on the Browse cards and the compare page, not on a program's own page,** then reached the flyer photo panel on /flyer-drop. Its blocked tries (a sample flyer tile, typing the program name) are the read-only guard working, not site faults.
4. **Words flagged by the phone persona:** "stipend", "Routes", "Fellowship", "Compare" (the checkbox), "Ask Ari", "Path Builder", "Stops", "Stack these", "Year 1 projected". The navigator flagged "Sample routes" and "Build my stack".
5. **Best Practices is 77 on every page because of sign-in:**
   - Production loads Clerk from its development instance (an `accounts.dev` host).
   - That host sets third-party cookies and logs a Chrome cookie issue: the `third-party-cookies` and `inspector-issues` audits.
   - Moving to a Clerk production instance (on a reroutenav.com subdomain) would likely clear both. That's a config change for Lance to decide, not code.
6. The header's commit (1cd84a1) is the test code. The site under test was production at the time, merge 762dee3 (tag `demo-safe-2026-12-11a`).
