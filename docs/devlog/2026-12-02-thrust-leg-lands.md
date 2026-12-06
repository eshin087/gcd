## 2026-12-02 — The heavy thrust's back leg lands with it (player/thrust-leg-land)

**Goal:** the owner: on a quick heavy thrust (the heavy barely held), "the right leg takes too long to come down back to
the ground ... it hangs in the air for too long and falls down after the attack is done".

**Cause (measured, a headless 0.1 s press):** Piercing Gale (`HEAVY[0]`, `feet: 'dash'`, `dashW`) has a 0.3 s windup.
`dashFeet`'s touchdown times (rear 0.175-0.215 s, front 0.275 s) are absolute, tuned on the cleave's 0.08 s windup, so
both fell inside this windup: at the dash's start both feet were already "planted" and stayed on their spots while the
root travelled 3 m. The rear foot stretched behind and its ankle rose to 0.88 m (the toe-drag lift, `0.35 × overshoot`),
held there through the recovery (the way home only brings the front foot in) and dropped over 0.17 s after the attack
ended, when the stance planner took the feet.

**Changed:**
- `anim.js` `DASH.w0` (0.08): a dash whose windup is longer shifts its step times by the difference. The cleave (0.08),
  the execution thrust (0.07) and One Breath (0.04) are unchanged. Piercing Gale's rear foot now drives through and lands
  at 0.40 s (peak 0.31 m), the front at 0.50 s, as the dash dies out.
- `swings.js` heavyThrust `rearHome: { rear, lift, front, frontLift }` (fractions of the recovery; anim.js attackPose):
  the rear foot, left behind the lunge, steps THROUGH to its place in the stance (in front of him: ~0.8 m) from 0.08 to
  0.58 of the recovery with the knee lifting it 0.11 m, then the front foot draws back from 0.48 to 1. First version
  (same day) squeezed the rear step into the way home's last third: 0.8 m in 0.08 s, 19 cm a frame; the owner, on the
  film: "it looks the right leg teleports to the ending pose instead of having an animation transition". Now each step
  takes ~0.2 s, peaking near 11 cm a frame, and both feet are flat two frames before the attack ends.
- `scripts/moves/` `--follow <m>`: the clip's close crop tracks the pelvis (the fixed crop lost a 3 m dash off its edge).

**Files:** `src/entities/player/anim.js`, `src/entities/player/swings.js`, `tests/integration/integ.mjs`,
`scripts/moves/{page.js,sheet.mjs,README.md}`.
**Tested by:** `node tests/integration/integ.mjs . dashland` (peak, recovery height, the fastest foot frame of the steps home
< 14 cm, both feet at the end; fails on the old code with 0.88 m). Film: `node scripts/moves/sheet.mjs --actor hero
--move heavy --follow 2.6 --base <main copy>`.

**Open:** the charged cleave's rear foot still ends the attack stretched behind (its toe drags; the planner steps it in
after). Not reported; `rearHome` on the `cleave` clip would do the same there if the owner wants it.
