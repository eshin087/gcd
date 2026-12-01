- **Review links: a target dummy and an approve bar** (2026-12-01, ADR-review-links). *Added:* `?show=dummy` (and
  Training's DUMMY button) loads straight into free play on the level's boss: he stands still with his AI off and his
  guard down, takes every cut with his real reactions and never dies, and the hero (god mode) is placed in sword reach
  with the player's own aim. On a local review link (`?show=...` or `&review=<what>`) an APPROVE / CHANGES bar with a
  note sits at the foot of the screen and posts the verdict to the dev server (`POST /__review` →
  `.review/verdict.json`); `node scripts/review-wait.mjs` waits for it (exit 0 approve, 1 changes).

## What's new
- The training menu has a target dummy: the boss stands still and takes your cuts, so you can try any attack on him.
