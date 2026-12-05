## ADR-wyrm-neck — The wyrm's chest follows its neck, and it loses a foe behind it (2026-12-03)

**Context.** The owner's audit of the Cinder Wyrm (2026-12-03, fourteen filmed problems, all marked fix) named two
faults again and again: "the transition from neck and chest doesn't look smooth and seems disconnected", and the
neck "twists in weird ways". Measured (`node tests/integration/integ.mjs . wyrmgaze`, `wyrmLookAudit.mjs`):

- the chest never moved with the neck. Its rotation took breathing, stagger, a dip and idle sway, nothing from where
  the head went: at a bite the snout moved at 42 m/s while the chest's turn speed stayed about zero;
- the look target was clamped to ±1.3 rad and the head's aim to ±2.35 rad with a side swap, so a foe passing behind
  the wyrm flipped the head from one shoulder to the other, and a foe held behind it wrung the neck about half a turn
  (stagger 178°, breath 179°);
- in a perfect-dodge flash (hit-stop, frames of 1-10 ms) the look kept chasing the hero, and each cut of the flurry
  threw the head along its own direction (`flinchDir`, react.js's head snaps start at full strength), so the head
  swung after every blink;
- the plunge (the slam after the first perfect dodge) rolled the neck up to 4,059°/s.

**Decision.** `?wyrmNeck=a`, the default since the owner's pick (2026-12-04, two rounds of filmed before / after on
the decision page; `?wyrmNeck=0` the neck before; Lab LOOKS row):

1. *Chest carry* (`rig/anim.js` `_chestCarry`): the chest yaws toward the head (0.6 of its heading, at most 0.55
   rad, the hips take 30 %) and pitches with its drop or rise (at most 0.3 rad), through a critically damped spring
   (ω = 9), faded out when the head is over or behind the chest so it never chases a head swung round its back.
   (Round 1 had 0.42 / 0.4 / 0.2: the owner asked for "More", then called this "about right".)
   The carry is drawn, not aimed: the neck's measured chain and every attack's aim read the chest as it was
   before the carry (the "gameplay chest", `qChestG` / `_qNeckBaseG`), so a bite lands where it did. What rides
   the chest (the shoulders and paws, the wing roots, their hit and hurt spheres) does move with it, so the carry
   runs only in the idle, the walk and the head-led moves (`CARRY_MOVES`: bite, hesitant maw, black maw, furnace
   maw, breath, fireball, roar); in every other attack (`ai.js` sets `pose.carry = 0`) the chest is today's. With
   the carry in the paw and wing moves the wing buffet's first hit stopped landing (0 of 90) and the pivot lash's
   cue came 117 ms late. The claw combo the owner saw carried in round 2 keeps today's chest for that reason.
1b. *The collar* (`rig/collar.js`, round 2): round 1's carry did not answer the owner's note, and their picture
   showed why: the neck is drawn as rigid tubes hung from a pivot inside the ribcage, and nothing joined them to
   the chest, so a neck swung down or aside pulled its root out of the body on one side (a dark gap at the throat)
   and sank it in on the other. The first two tubes and their lava throat are taken out and drawn instead as one bent
   tube: its root ring fixed in the chest (the pivot's rest axis, turned 30 % with the first tube, 1.45 x the
   neck's radius), its end ring inside the third tube, a Hermite centreline between them with every ring square
   to it, rewritten each drawn frame in the chest's frame (`userData.noBatch`, render/rigidBatch.js). Drawn only:
   no joint, hit sphere or hurt sphere moves.
2. *Losing the foe* (`_updateLost` / `_lostYaw`): past 1.75 rad off the chest the foe is lost (found again inside
   1.35); the look settles 0.5 rad over the shoulder he went behind and never past 1.45; one sticky side for every
   clamp, so the head and the neck never pick opposite shoulders. The AI's own turn brings the body round; the head
   finds him first. (The owner's answer: "lose you for a moment, then turn the whole body back to you, head leading".)
3. *Hit-stop*: the look target holds while `game.hitstopTimer > 0`.
4. *A flurry*: a live head or neck reaction (react.js) and a live flinch (dragon.js, `flinch > 0.3`) keep their
   direction; later cuts add only a quarter of theirs.
5. *The slam* (the plunge after the first perfect dodge) has its own switch, `?wyrmSlam=a` (the owner's pick in round 4,
   2026-12-04; `0` the slam before): the neck's
   roll held to 6 rad/s (NECK_PLUNGE). Round 1 held it to the death's 1.8 rad/s (ADR-297): "turning too slow";
   round 2's 6 rad/s: "not better"; asked, "neck stiff / too slow". Round 3: the head follows the plunge's marks on
   a damped spring (`pose.headSpring`, ζ 0.38, ω = headRate) instead of the exponential lerp that eased it in and
   parked it, stopped by the floor with a small bounce; the roll governor stays. Round 3's verdict: "better, but not
   right yet": the head looked as if it tracked the hero's perfect-dodge attack through the spin. Measured, two causes:
   in the spin the body turned ~200° in a third of a second while the head held one direction in the world (the look
   lerp could not keep up), and in the plunge the look was the hero's chest every frame (ai.js's default). Round 4
   (picked): the tail sweep's spin drives the head in the body's frame, from where the windup left it to a point ahead
   and to the turn's side (`SPIN_HEAD`: side 2.0, ahead 3.8, reached by 0.35 of the spin, rate 14); the plunge looks
   along the body at the ground (`NECK_PLUNGE.lookAhead` 10), to the thrash's side, and eases back to the hero in the
   rise. Head relative to the body: −28..−67° through the spin (it was world-fixed), 0 ± 10° in the slam and thrash.
   A 29° one-frame turn remains at the plunge's first frame (85° before), under the knock-down blow's hit-stop.

6. *The neck in its moves* (`?wyrmNeckMoves=a`, the owner's pick, 2026-12-05): the roll governor (6 rad/s, bleed 4: the
   slam's numbers) runs in every move, not only the slam and the death (`resetPose` sets it; `FLIGHT_MOVES` keep it
   free), and the tail whip's spin drives the head in the body's frame (`spinHead`, shared with the tail sweep's
   `SPIN_HEAD`). Measured (`wyrmgaze`): the neck's twist through the whip 176° → 70-85°, its head yaw whip 2,900-4,900 →
   780-1,300°/s, roll 2,200 → 344°/s. Held in the sky hunt's takeoff (4,700 → 344°/s) the owner called it "not
   better ... the head looks completely detached", so the flights are left out. Not changed: the maws' strike (the
   head arcs onto the beat, still ~5 m up at the impact; the strike pass is the owner's pick, ADR-257).

**Consequences.** Look flips gone (idle orbit, tail lash, rear guard); the wring 178° → 39° (stagger), 179° → 25°
(breath), 175° → 72° (tail lash); chase roll 8,154 → 914 (round 1's numbers); the flash cuts' head range 77° →
42° (headless; the drawn reaction is not in the suite). Not fixed by it: the pivot lash and cinder rake (twist ~178°,
they hold the tail sweep's spin: with the tail-sweep work), the hesitant and black maw head speed (as today), flight.
The wyrm cannot breathe back over its own shoulder at a hero behind it any more: it has lost him. The collar adds
two small meshes (2 x 320 triangles, rewritten on the CPU each drawn frame) and takes four out of the graph.
Seeded fights shift: the carry moves the chest's hurt spheres and the lost look turns the head differently, so a
seeded fight takes other turns from the first frames on. Two tests whose subject is not the wyrm hold the neck
before (`setLook('wyrmNeck', '0')`, as they already hold `wyrmFix`): the hero's cloth route (the free hand's
count 14 → 21 frames) and the brood's busy spell (its one late cue).
