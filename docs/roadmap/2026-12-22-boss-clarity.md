## Boss fights: what the clarity pass left open (2026-12-22, claude/boss-clarity, ADR-face-the-hero, ADR-limb-memory, ADR-straight-punch)

- [ ] **Beams that pass a hero who stands still** (Halcyon's The Stare and White Glare, Anselm's Absolution; Tian Lei's by less): fired across the
      screen they leave the DRAWN eyes or palm, and a figure is drawn leaning away from the camera, so the beam runs up to a metre beside its mark. A plain
      fault, not a look: run them from where he really stands. A worked version is on the local branch `claude/boss-clarity-full` (`duelist/beamLine.js`)
- [ ] **Shots thrown from too close touch gcd and do nothing.** The fairness rule (COMBAT.md: a shot announced less than 0.2 s before it lands
      hurts nobody) turns Tian Lei's Spirit Shot into nothing inside about 7 m of its 5 - 16 m band, Xin Yi's Two Thunders at 2.4 m and
      Pushing Hands at 6 m in phase 3. Fair, but it looks broken: throw them later or from further off. Varr Nihil's Returning
      Blade misses a hero who stands at 2.4 m from one side
- [ ] **A warning a player can read.** Eleven of the first blows raise the arm so little that only the glint warns: Halcyon's Flick,
      Tap and The Stare, Bai Wuji's Too Slow, Tian Lei's Riposte, Tiger Descends and Hundred Hands, Anselm's Litany, Benediction and Scourge,
      Wen Yao's Fox Bite. Read them again on the new bodies (ADR-boss-body), which double Anselm's. The snap blows are thrown from the guard on
      purpose, so this is the owner's question first
- [ ] **The jumps left:** 81 of 150. Xin Yi's spins (30), and the hold at a contact (17), which is the owner's pick and stays
- [ ] **Feet that are pulled over the ground** by a body that leaves them behind: Wen Yao's Under the Willow, Varr Nihil's Veiled Hand and Starless
      Dirge, Tian Lei's Turning Kick. They need one more step in the move itself
- [ ] **The cloth was not measured,** only the joints. On the film of Halcyon's Meteor his cape turns some 40 degrees in one frame as he starts
      down, with `limbs` and without. Read the capes frame by frame as the limbs were
- [ ] **Other straight punches** of Tian Lei and Wen Yao, if the two are liked
- [ ] The Hauler has nothing of this pass: he has an engine of his own
