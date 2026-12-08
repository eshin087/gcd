- **The iai lets go of gcd as soon as its effect ends** (2026-12-07, ADR-deathblow-moves). *Fixed:* after the iai's
  last cut gcd stayed locked for about 2 s more after the burst's slow-motion (the attack's clock crawled through the
  stillness), and the burst's slow-motion stuck near a standstill for 1.1 s; he now runs 0.4 s after the last cut,
  through a short slow-motion.

## What's new
- After the iai deathblow you can move gcd less than half a second after the last cut, instead of waiting over three seconds.
