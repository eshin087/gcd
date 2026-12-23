## Boss fights: what the clarity pass left open (2026-12-22, claude/boss-clarity, ADR-fighters-apart, ADR-straight-line, ADR-face-the-hero, ADR-limb-memory, ADR-straight-punch)

### The owner's picks
- [ ] `?apart=` today, `a` or `b`; then the strengths per boss (`APART_BOSS`) with their eye, not only the meter's
- [ ] `?commit=` today or `a` (it also answers "Stepping aside should work on everyone" in the plan of PR 368)
- [ ] `?face=` today or `a`: bosses that turn their back on a hero who runs at them. It makes them a little harder for one who charges in
- [ ] `?limbs=` today or `a`; if PR 368's body is picked too, keep one of the two ways to save the limbs' memory
- [ ] `?straight=` today or `a`
- [ ] `?freeWrist=` today, `a` or `b` (Shen Hui, Varr Nihil; built with ADR-311, still waiting)
- [ ] After the picks: the `clarity` suite measures every switch against the game before it and takes a tenth of a full test run. Drop the side that lost

### Found by the measuring, not built
- [ ] **If `?commit=` stays today's:** the beams that pass a hero who stands still (Halcyon's The Stare and White Glare, Anselm's Absolution) are a plain
      fault; fix them alone (`duelist/beamLine.js` without the switch)
- [ ] **Running away along the arena's edge** is running round the boss, so with `?commit=a` a sprinter there is hurt 7 times a minute instead of 9 (Varr
      Nihil loses most). If the owner finds bosses easier to run from, this is where to look first
- [ ] **Straight blows a side-stepper cannot leave:** Grasp and Sever, Drawn Under and Crushing Dark (2.2 - 2.4 m across), Borrowed Wall
      (from behind him). They keep their line too; whether they should be narrower is the owner's question
- [ ] **Shots thrown from too close touch gcd and do nothing.** The fairness rule (COMBAT.md: a shot announced less than 0.2 s before it lands
      hurts nobody) turns Tian Lei's Spirit Shot into nothing inside about 7 m of its 5 - 16 m band, Xin Yi's Two Thunders at 2.4 m and
      Pushing Hands at 6 m in phase 3. Fair, but it looks broken: throw them later or from further off. Varr Nihil's Returning
      Blade misses a hero who stands at 2.4 m from one side
- [ ] **A warning a player can read.** Eleven of the first blows raise the arm so little that only the glint warns: Halcyon's Flick,
      Tap and The Stare, Bai Wuji's Too Slow, Tian Lei's Riposte, Tiger Descends and Hundred Hands, Anselm's Litany, Benediction and Scourge,
      Wen Yao's Fox Bite. PR 368's `b` doubles Anselm's; look again after that pick. The snap blows are thrown from the guard on
      purpose, so this is the owner's question first
- [ ] **Held dead still before the blow:** 23 of 328 wind-ups stand 0.2 s or longer without a hair moving (PR 368's `hold` breathes in them)
- [ ] **The jumps left:** 81 of 150. Xin Yi's spins (30), and the hold at a contact (17), which is the owner's pick and stays
- [ ] **Feet that are pulled over the ground** by a body that leaves them behind (90 m over 549 moves with `limbs`, 159 today): Wen Yao's Under the
      Willow, Varr Nihil's Veiled Hand and Starless Dirge, Tian Lei's Turning Kick. They need one more step in the move itself
- [ ] **Together with the bosses' bodies (PR 368, `?bossBody=`) and Halcyon's moves (PR 369):** tried in one tree. With every switch off each side's own
      tests pass; with all of them on every blow lands when and where it did, the aim rules hold on the new bodies, and the frames in which a limb jumps
      (every phase 1 attack of the nine) are 195 today, 132 with the bodies, 103 with `limbs`, 102 with both. Seven files clash. Where a clip brings its
      own step numbers (`S.ease`, PR 368) its way off the floor wins and `feetRelease` stands aside. Varr Nihil and Bai Wuji then jump as they do with
      the bodies alone (28 and 16 frames, with `limbs` alone 20 and 11): look there first
- [ ] **The cloth was not measured,** only the joints. On the film of Halcyon's Meteor his cape turns some 40 degrees in one frame as he starts
      down, with `limbs` and without. Read the capes frame by frame as the limbs were
- [ ] **If `?commit=a` is picked: Bai Wuji's third phase** loses strings of close blows (91 -> 55 in twelve minutes), because he ends further from a hero who rolls out of his
      red ones. Give Three Count, Four Sides and Five Sides some weight back, or a longer band, and measure `veil.mjs . mix` over eight seeds
- [ ] **The PACE meters compare flashes; the rule is about landings** (COMBAT.md rule 10; `city`, `duel`, `lord`, `asc`, `fox`, `veil`, `woke`). The world's cue
      leads its blow by 0.30 s, a boss's by 0.35 s, so a blow that his fairness guard holds to 0.36 s after a burning car or a falling piece flashes a frame
      less than 0.3 s after it, and the meter calls that a conflict: 3 of 40 of Halcyon's fights of three minutes, with these switches and without. All six
      land 0.35 s apart, so the game keeps the rule. Compare flash + lead (as `saint.mjs` does) when one of these goes red on another seed
- [ ] **Other straight punches** of Tian Lei and Wen Yao, if the two are liked
- [ ] The Hauler is lit by `?apart=` and has nothing else of this pass: he has an engine of his own
