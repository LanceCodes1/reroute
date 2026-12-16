# Hero on phones (Lane B, b-hero-phone, Dec 16, 2026): STOPPED at the cause

Lance's ask: on some phones the LA skyline in the hero sits behind the two buttons; fine on his iPhone 14 Pro. CSS only, phones only,
393x852 must look the same as today.

## Cause (measured on prod, 85a0922)
- Below 768 px the hero art is `object-cover object-[50%_0%]` (top-anchored). On every phone the hero is taller-than-wide but shorter than
  the picture's 9:16, so the picture is scaled to the screen WIDTH: the skyline (about 60–63% down the picture) lands at a fixed
  ~1.07 × width below the hero top. The buttons sit at a fixed distance set by the text. Hero height (85svh, dvh vs vh, Chrome's bar)
  does not move the skyline at all; it only crops how much road shows under it.
- Measured (Chromium; skyline band vs. second button):
  - 360x780: skyline ~468–500, buttons 443–499 / 511–563
  - 390x844: ~466–501, buttons 410–466 / 478–530
  - 393x852: ~469–504, buttons 410–466 / 478–530
  - 412x915: ~489–525, buttons 410–466 / 478–530
  - 430x932: ~507–545, buttons 369–425 / 437–489
- WebKit with Playwright's iPhone 14 Pro and iPhone 13 profiles: identical layout (skyline ~480–504 under "See an example comparison").
  See before-webkit-iphone14pro-dark.png and before-webkit-iphone13-dark.png.

## Why stopped
393 and 390 wide render the same, so "393x852 looks the same as today" and "the skyline isn't covered by the second button at 393x852"
can't both hold. Per the hard rule: no code change, waiting for Lance. Before screenshots (prod) at all sizes are in docs/review/hero-phone/.
