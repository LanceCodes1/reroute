# c-hello-fix (Dec 14, 2026): the hello never covers page content

- No hello on /compare (`skipsHello`, unit test red first).
- Phones: the hello sits ABOVE the spark; wider screens keep beside, then above. Each spot is tried and skipped if any visible page text is under it;
  no free spot means no hello. A 200 ms watch and any scroll hide it if text slides under. Marked "seen" either way, so it never nags.
- Tests: `e2e/ari-hello.spec.ts` (390, 375, 1280: overlaps no visible text, above the spark on phones, none on /compare, scroll hides; 3 runs 18/18).
- Existing tests changed (reason: Lance, Dec 14): `ari-copilot.spec.ts` hello test (Compare now has none, /stack is the "new page"; phones check "above" instead of
  "left of"), and the hello tests there clear the page's text first so the mechanics (wording, fade, once a session) stay deterministic.
- Consequence to know: on busy phone pages (e.g. /programs) there is often no clean spot, so the hello simply doesn't show there.
Local: units 2577, tsc, lint, build clean; hello + ari-copilot + mic + fixes + sheet + phone-fit specs green.
Preview smoke (23d42d6): 667 passed, 0 failed, 10 skipped, 0 network errors.
