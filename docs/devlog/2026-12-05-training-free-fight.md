## 2026-12-05 — Training: a free fight button (training-free-fight)

**What changed:** Training gets a FREE FIGHT situation (`FIGHT` in `src/dev/training.js`): the boss loaded fights for
real (AI on) while the hero is in god mode; the boss's health is refilled just before he dies, a killing blow sets it
up again, and it runs until ■ / Esc (like the DUMMY, it is not in `SITUATIONS`). Its button in the panel is big, gold
and at the top (turns green and reads FIGHTING while it runs).

**Why:** the owner could not get the boss to fight back in training mode: his AI is off in every situation unless one asks for it.

**Files:** `src/dev/training.js`, `src/dev/trainingPanel.js`, `src/dev/README.md`, `tests/integration/duel.mjs`.
**Tested by:** `node tests/integration/duel.mjs . training`.

**Next / open:** no per-boss tuning of where the hero is placed (the boss's default distance is used).
