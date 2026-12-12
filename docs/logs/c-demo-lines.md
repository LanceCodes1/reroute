# c-demo-lines (Dec 12): Lance's final Demo Day lines in the live exam

Tests only; no app or prompt changes. Run once with COPILOT_LIVE=1 (real Haiku 5.5).
- Exam: 32 phrases (25 + 7 real-talk variants). Bar: one miss at most per 25 (31/32). Result: 31/32, slowest #1 at 1087 ms, none over 3 s.
- Miss: #26 "Yo Ari, what's up? I just landed home and I need money ASAP. Show me some programs that pay right away." -> no action, replied with the Browse explanation.
- Demo script (6 lines), round 1: line 2 failed, "I just came home and I need money fast. Show me programs that pay right away." -> no action (the fixed Browse explanation). Lines 1, 3, 4, 5, 6 passed in round 1. Rounds 2-5 did not run (the test stops at the first failing round).
- Why: Ari Copilot is only given program NAMES. Pay and first-pay timing are facts the code owns and are kept out of the model's prompt ("Never state pay, hours, counts or outcomes"), and pick_programs is described as for when the person asks to pick, tick or select. With no pay data to choose from, the model falls back to explaining the page. The test's "pays from Month 1" check (seed: a job, or a paid program with first pay within 30 days) never even got a pick to check.
- Not changed to force a pass. Stopped for Lance.
