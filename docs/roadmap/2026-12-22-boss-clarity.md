## Boss fights: what the clarity pass left open (2026-12-22, claude/boss-clarity, ADR-fighters-apart, ADR-straight-line, ADR-limb-memory, ADR-straight-punch)

### The owner's picks
- [ ] `?apart=` today, `a` or `b`; then the strengths per boss (`APART_BOSS`) with their eye, not only the meter's
- [ ] `?commit=` today or `a` (it also answers "Stepping aside should work on everyone" in the plan of PR 368)
- [ ] `?limbs=` today or `a`; if PR 368's body is picked too, keep one of the two ways to save the limbs' memory
- [ ] `?straight=` today or `a`
- [ ] `?freeWrist=` today, `a` or `b` (Shen Hui, Varr Nihil; built with ADR-311, still waiting)

### Found by the measuring, not built
- [ ] **If `?commit=` stays today's:** the beams that pass a hero who stands still (Halcyon's The Stare and White Glare, Anselm's Absolution) are a plain
      fault; fix them alone (`duelist/beamLine.js` without the switch)
- [ ] **Straight blows a side-stepper cannot leave:** Grasp and Sever, Drawn Under and Crushing Dark (2.2 - 2.4 m across), Borrowed Wall
      (from behind him). They keep their line too; whether they should be narrower is the owner's question
- [ ] **Shots thrown from too close touch gcd and do nothing.** The fairness rule (COMBAT.md: a shot announced less than 0.2 s before it lands
      hurts nobody) turns Tian Lei's Spirit Shot into nothing inside about 7 m of its 5 - 16 m band, Xin Yi's Two Thunders at 2.4 m and
      Pushing Hands at 6 m in phase 3. Fair, but it looks broken: throw them later or from further off. Varr Nihil's Returning
      Blade misses a hero who stands at 2.4 m from one side
- [ ] **A warning a player can read.** Ten of the first blows raise the arm so little that only the glint warns: Halcyon's Flick,
      Tap and The Stare, Bai Wuji's Too Slow, Tian Lei's Riposte, Tiger Descends and Hundred Hands, Anselm's Litany, Benediction and Scourge,
      Wen Yao's Fox Bite. PR 368's `b` doubles Anselm's; look again after that pick. The snap blows are thrown from the guard on
      purpose, so this is the owner's question first
- [ ] **Held dead still before the blow:** 23 of 328 wind-ups stand 0.2 s or longer without a hair moving (PR 368's `hold` breathes in them)
- [ ] **The jumps left:** 81 of 150. Xin Yi's spins (30), and the hold at a contact (17), which is the owner's pick and stays
- [ ] **The cloth was not measured,** only the joints. On the film of Halcyon's Meteor his cape turns some 40 degrees in one frame as he starts
      down, with `limbs` and without. Read the capes frame by frame as the limbs were
- [ ] **Other straight punches** of Tian Lei and Wen Yao, if the two are liked
- [ ] The Hauler is lit by `?apart=` and has nothing else of this pass: he has an engine of his own
