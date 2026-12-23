## 2026-12-22 — Bosses that face a gcd who runs at them, and move cleaner (claude/boss-clarity, ADR-face-the-hero, ADR-limb-memory, ADR-straight-punch)

**The goal.** The owner, away from the PC: "what other improvements can you make to this game in terms of animation, models, and
combat ... focus on polishing all the existing content and making the game feel legit, fun, good visual and combat clarity". A PR of
its own, beside PR 368 (the bosses' body) and PR 369 (Halcyon). Six ideas went to them behind switches, with clips from the phone's
view; they picked: "only do these 2, Running straight at a boss, Cleaner moves". Those are on by default now, the rest is out.

**How they were chosen.** Eleven fights were filmed at the game's camera and every duelist's every move read: whether a wind-up
shows, where each blow goes when the hero steps, how far each joint moves in each frame.

**What changed,** each still behind its switch (`0`: the game before):

- `?face=a` (`duelist/facing.js`): the aim of every blow goes round the boss's own body, as the hero will, and looks at most 60
  degrees ahead (85 in the last tenth of a second), so he no longer turns his back on a hero who runs at him.
- `?limbs=a` (`duelist/limbMemory.js`, `followTime.js`, `anim.js`): a pose only tried out leaves nothing behind, a yanked limb gets
  the time to come back, a rush lets the feet go over 0.1 s, in a step's arc when they have far to go.
- `?straight=a` (`duelist/straight.js`): Tian Lei's Snap Jab goes out and back on one line; Wen Yao's Fox Bite lands and is held
  with a long arm.
- `?freeWrist=b` (built 2026-11-30, ADR-311; it had waited for a pick since): Shen Hui's and Varr Nihil's empty hand hangs on a
  wrist, stays out of the ribs and turns toward gcd when it is raised.

**Measured** (before -> now, each alone). His back turned on a hero who runs straight at him: before 47 % of the blows -> 0; a
well-timed parry by that hero meets a wide blow 21 -> 94 % of the time; he is hit a little more often for it, 108 -> 118 hits for every
100 blows at a run, 85 -> 95 at a sprint, and a hero who circles as before. One-frame jumps in 174 moves 150 -> 81, the longest 133 ->
100 cm; feet drawn over the ground 159 -> 90 m over 549 moves; all 334 contacts of the nine at the same moment with the same result.
Snap Jab side to side 49 -> 9 cm; Fox Bite's elbow at the blow 119 -> 158 - 166 degrees. No cost to the frame.

**Turned down the same day** (HANDOVER.md, Scrapped): telling the two fighters apart by light (`?apart=`: the boss lit in his own
colours, a dark gap round both, in `b` the scenery dimmed) and straight blows that go for the spot gcd stood on, so that a step aside
dodges them (`?commit=`). With the second went the beams run from the boss's real eyes: Halcyon's and Anselm's can still pass a hero
who stands still, a plain fault that is in the plan.

**Joined with the bosses' body** (ADR-boss-body, picked in the same message, on by default since). Two things met. Both mend the elbow that
jumped before a close blow: each saves and puts back what the animator remembers, one inside the other, and each has its own test, so
`clarity.mjs` plays every limb take twice, with `limbs` alone and as the game ships (195 frames with a jump in the first phase's
attacks today, 130 with the body, 103 with `limbs`, 98 with both). And a clip that has its own way off the floor keeps it, so
`feetRelease` stands aside there. `face` does with the new bodies what it did without them. One thing only showed with both on: Bai Wuji's left hand was
still on its way into his pocket as his phase 3 axe heel ended, because `followTime` had given the falling leg all the time there was, and the body's
joins carry a speed on: it swung behind his back. The last pose of a move now leaves 0.1 s to come home.

**The full set on the joined branch** (91 tasks) went red in nine, and each was read to its cause. One was a fault: Varr Nihil's knee, turned the
wrong way out of the floor by the new body, 64 cm in one frame of Veiled Hand (`bossBody.js` `_kneeUp`, mended). Two said the empty hand of
Shen Hui and Varr Nihil never turns, which is what the owner picked `?freeWrist=b` to change: they hold it to a hand's range now, and to
rigid under `0`. Two measured a mend against clips the limb memory had already mended (`bossBody.mjs` JUMPS, `veil.mjs` polish): against the clips
as they are, now. Three pace meters (Wen Yao, Varr Nihil, Halcyon) missed a limit by a hair in one of their three fixed fights: thirty fights a side
show the same rhythm with and without this work, and the limits come from those sixty now. One was a time limit met while the machine was busy.

**What the numbers missed.**
- `limbs` first left the cloth out of the tried-out poses, which is cleaner. On the film Varr Nihil's cape then swung wide at every
  blow and hid the arm that strikes. Every number was green. The cloth is as it was.
- "Every blow lands with the same result" was first checked by lost health, with the hero unable to lose any: zero against zero. It
  counts the hurt events now. A check that cannot fail is not a check: break the thing once and see it go red.
- **Nobody had run straight AT him.** All trials stood the hero still, ran him round or ran him away, and so do the pressure meters;
  that the boss spins round in the middle of his own wind-up came out of a fresh review. Send the hero in every direction.
- **Dead centre is one line.** The first test of `face` ran the hero exactly through the boss's middle. A second reviewer ran him past, 10 cm
  to 1 m beside it: the aim that waited in front of the body let half of a sprinter's passes go by unhurt (75 of 143 blows, 129 before),
  and every bar was green. The lead goes round the body now, as he does.
- With `limbs=a` Anselm's sliding moves went 21 -> 43 in `bossMotionAll`: a foot let go near the floor was drawn over the ground to a
  spot half a metre on. A jump mended by spreading it over six frames is a skate. It is carried in an arc now, and all nine skate less
  than before. A bar that goes red is read to its cause, also when the first excuse is true.
- **Figures are drawn leaning away from the camera** (from the part turned down): never judge a hit from a drawn point, and test a blow
  from eight sides, not only straight up the screen, the one line on which the lean does not show.

**Read blind.** Six readers, one a version, who knew neither the move nor that there were two. Xin Yi's Long Lesson: the two worst
jumps are not in the new one's notes, two smaller ones at the hits are. Fox Bite: "flat, then a small upward hook" -> "a flat line ...
arm at full reach". Snap Jab: "the arm then swings out to his left" -> "goes straight out at shoulder height and back".

**Files:** `src/entities/enemies/duelist/{facing,limbMemory,followTime,straight}.js` (new); `duelist/{brain,duelist,realise,lookSwitch,freeWrist,bossBody}.js`,
`src/entities/player/anim.js`, `ascendant/{motion,tripo}.js`, `thousandFox/{limbs,moves,tuning}.js`, `{starlessLord,halcyon}/tuning.js` (the pace meters'
limits), `src/dev/labLooks.js`; `tests/integration/clarity.mjs` (new), `tests/integration/{duel,lord,veil,fox,city,bossBody}.mjs`,
`tests/{run,changed,changedcheck}.mjs`.

**Tested by:** `node tests/integration/clarity.mjs .` (run.mjs `clarity 1/3 .. 3/3`), all nine duelists; the bosses' own suites.

**Next:** `docs/roadmap/2026-12-22-boss-clarity.md`.
