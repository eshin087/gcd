# After launch

Ideas that came up while working toward the launch list (nine bosses, nine fixed rewards, Steam first) and were
**not** built. One line each: what, where it came from, and the date. Add a line here instead of building it;
pick from here only after launch.

- The wyrm's own deathblow, so a parried blue flare pays the same on every boss (today the duelists open the deathblow,
  the wyrm answers with the hero's counter cuts). From the combat audit, decision 4, the owner's pick 2026-12-04.
- The two bosses outside the launch nine (the Hauler, Anselm) keep the combat standard and its test, but their kits and
  looks wait. Noted by the combat audit, 2026-12-04.
- A shot or a thrown blade fired from close range cues itself at launch with less than 0.35 s to fly (Tian Lei's
  Spirit Shot, Xin Yi's guns, Varr Nihil's bolts under ~4 m). It was so before the standard too; a fix would hold the
  shot or slow it up close. From the combat audit, 2026-12-04.
- The black blows' look: every black heavy blow scary, epic and very impactful, hit or miss (the owner's note on
  decision 5, 2026-12-04). Today the three new ones (Bai Wuji's Axe Heel, Anselm's Long Walk, the Hauler's Stomp)
  borrow the shared blackout, crater and shock (`?black=d`, `?blackImpact=a`); their own wind-ups wait for the
  boss-effects phase.
- The motion audit's takes the readable pace added (tests/bossmotion-baseline.json, raised on purpose with the pace,
  2026-12-04): Shen Hui elbowFwd 11 → 17 (crane, windSpin, emberWhirl, ashString), spike 8 → 10 (crane P2 / P3);
  Lu Wusheng, Xin Yi and Bai Wuji one or two each (spike, slide, popOut); Anselm slide 20 → 21 (the Long Walk's drawn
  bow, phase 1: a 0.42 m skate as the walk-in finishes by the bow's plant, `closeBy` 0.68). The hold itself enters and leaves the cocked
  pose at rest (poses.js tangents); the flags follow the moves' new timing. Clean them and lower the file.
