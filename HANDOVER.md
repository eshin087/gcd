# HANDOVER — what is deliberate in gcd, and why

**Read this before you touch anything, every session** (CLAUDE.md, start-of-session checklist). It is the
project's memory of choices that look like mistakes, numbers that were tuned on purpose, and things the
owner turned down. A fresh session that "fixes" one of these undoes a decision. If something here blocks
work you believe in, build it behind a switch, film it, and ask the owner; do not quietly change it back.

This file is about the game. How to work (sync, test, film, PRs, Vercel) lives in `CLAUDE.md`. What happened
in each session lives in `docs/devlog/` (one file per change; ADR-history-fragments). The full reasoning
behind a decision lives in its ADR (`docs/adr/<slug>.md`, or `docs/DECISIONS.md` for ADR-1..325).

**Tags** (as in `docs/ANIMATION.md`, ADR-303): **[hard]** protects fairness or trust; raise it, never cross it.
**[owner, date]** a pick the owner made on a film, about that one thing; it binds the default, not the idea
next to it, and taste can move. **[tuned]** a number set on purpose; change it only with a measurement.
**[scrapped]** turned down; do not revive unless the owner raises it.

**Keeping it right.** This file is edited in place (it is a digest, not a log). When your change makes, moves
or reverses a decision of this kind, update its line in the same PR: one line, the decision, the why, the ADR,
the switch that keeps the other options, and the test that guards it. Delete a line the owner reverses; do
not stack history here (that is the devlog's job). Keep each section short.

---

## Every change, every area

- **[hard] The default is what the owner tried and approved**, never the variant the agent preferred. PR 117
  shipped option C as the default over the A the owner had tested; production looked wrong to them and it
  was reverted (#122). Before a merge, check the default matches the pick; if they never named one, ask.
- **[hard] Looks are picked from renders or films, not from text.** Options ship behind a `?switch=`; the
  turned-down ones stay behind it. Films: before | after synced, real speed and slowed, close shot AND the
  game camera (36 m, 58° pitch, behind the hero). Ticks on a text description proved not to be picks.
- **[owner] Change only what the owner named.** Many rounds of "new motion" were rejected wholesale; targeted
  fixes on production were kept. Finding the root cause is still your job (ANIMATION.md).
- **[owner] "Subtle" is a manner, not an amount.** Check every effect at 1x at the game camera and on the phone
  before calling it done: "make it subtle" shipped an invisible grass cut once; "make it seen" overshot into
  big bright strokes the next.

- **[owner, 2026-12-30] The version number is automatic** (ADR-auto-version). No one types it: each change file says
  `bump: patch | minor | major`, Deploy live tags the release. `package.json` and `GAME_VERSION` read `0.0.0-dev`
  on purpose; do not "fix" them. 1.0 (`bump: major`) is the owner's word. Guarded by `tests/versioncheck.mjs`.

## Combat and fairness

- **[owner, 2026-12-13] All boss rewards are paused** (ADR-rewards-paused). Keep One Breath and The Long Second unavailable to the hero, including in practice. Preserve existing saves and the bosses’ own moves. Wait for the owner to reopen the system.

- **[hard] Timing floors** (COMBAT.md): first melee windup ≥ 0.7 s in phase 1, hits of a string ≥ 0.45 s
  apart, the cue ~0.35 s before impact. A boss is made fast by links, gap-closers, dashes and short
  recoveries, never by going under these. The owner was asked on 2026-12-01 and said "keep the limits".
  [owner, 2026-12-04: the combat audit, "fix all, Wen Yao too", ADR-combat-standard] Every boss keeps them now,
  through the readable pace (a held cocked pose, the strike as fast as before), Wen Yao included (his 0.42 s
  exception, ADR-249, is gone; `?pace=0` brings his old speed back); the cue is 0.35 s on all eleven. The only
  exceptions are COMBAT.md "The standard"'s: quick jabs (kept, decision 3), counters and flurries, spells, Tian
  Lei's run-in blows. `tests/integration/standard.mjs` holds it.
- **[owner, 2026-12-24 to 2026-12-30] The blade against shots** (ADR-shot-cut; ON for every boss with something to throw since
  2026-12-30: "i approve everything. can we incorporate this for all bosses with projectiles"; `?shotcut=0` is the game before it).
  Whoever threw it, it stays his: his colour, his shape. Left alone on purpose, not for a sword: ground waves, rings, what falls from the sky,
  instant lightning, grips and pulls, sweeping beams, the Lord's Wheeling Blade (he is holding it), all of Lu Wusheng. A thrown sword cannot be cut in two, only
  knocked away or sent home. The Howl goes back down the fox's throat. Red shots can be cut and sent back like any other. A cut shot must fly on, never
  vanish, never look bigger than it was; both halves land or both leave the picture, and which is random on purpose. What goes back is the
  shot itself, never something drawn anew, and the heavy lunges out to meet it. One swing cuts several shots one by one, each as the
  blade is at it, never all at once ("right now cant tell whats going on"). No projectile bounces: a beam on the blade
  never moves back. No arrows or markers for a beam's beat. The streak's reward is the green on the sword, let go by the
  next hit on the boss; that flame ends where the steel ends. What it does in the boss: crack, pause, burst (`?greenHit=a`, their pick 2026-12-26;
  `b|c|d` stay behind the switch). **One rule starts a clash** (their pick): a guard, a light or a heavy in time with the front of the ultimate
  beam or the giant orb, nothing else; a smaller beam is done with in one hit. He climbs it surge by surge, a heavy ends it whenever he
  likes, and **one miss ends it** (their pick over a second chance). It ends in one swing, and **there is one beam from first to last**, turned round on the steel ("i dont
  want it to be a disconnect between the beams"). Its end is on the sword in every picture, as the guards flow one into the next too, and it tears there in sparks; its two halves are STRAIGHT and turn with the sword ("i didn't mean the beams to get wavy"); it leaves WITH the swing that throws it back, never after it ("has to happen during the swing"); it goes back dead straight; a miss
  hits him in the chest and carries him off, never through him; the orb has no beam behind it; what lands in the boss bursts behind him, and `?greenHit=d` hits at once: a star behind him and a short burst of flying shards in the very picture the sword is in him ("impact needs to happen right way. vfx too small and boring"; then, of a 9 m flood, "too much ... not come out so much"; then, of thin shards alone, "boring and doesn't seem like a powerful hit"; the floor now breaks behind him). A beam sent home leaves no line on the floor ("get rid of the line streak"), and the small one throws the boss onto a knee ("a bit more than just sparks"). **The great beam never changes its angle** ("never have the beam change angles"): it lies on one line from the block to the boss, and he moves to that. What happens at the sword and in the boss is a manga's star
  with black ink in it, thick sparks off the edge ("way more epic then these tiny sparks", later "a bit more sparks"); the orb is one orb of one size: nothing is shaved off it and it never swells, and it never leaves the sword till he throws it back ("i dont want a bouncy effect. i want the orb to be constantly clashing and pressuring gcd"). **He holds ONE guard all through a clash**, the game's own block (round 11's was only near it: "doesnt look like a natural guard pose"), his arms to be seen from behind; only the slant of the blade changes from cut to cut ("not have such drastic different poses/stances"). **The sword must be clearly seen** in a clash, as his own sword in its own colours, not as a light ("glow is a little too much") nor as a bar painted over it ("the sword coloring"), and the two halves of the beam swing with it. **One quiet sign for a perfect hit**: a green glint that runs up the blade, on every one of them (their pick; pale blue could not be seen, violet turned down). A miss is one explosion that flows, not two. **Scrapped:** round 1's shards of light and the great sword
  (the owner: "get rid of the white swords"), its yellow beat arrows; round 2's giant green slash ("i dont want it to big
  huge"), the flame past the sword's point ("twice as long, seems like its bugged out"), the beam blown back and rushing in
  again, the crests and wings on the held beam ("just visual mess"); round 3's three separate ways to cut a beam (`?beamCut=`, gone) and the beam
  driven back up itself ("looks like the projectile is going back in time"): it goes back by a swing seen to strike it; round 4's beam that broke, a gap, and a last mass of its own after it; round 5's two clean halves ("a perfect line being split looks unnatural"), its wind-up with the beam past his hip, the beam that
  ran through him on a miss, and the thick green beam of `d`; round 7's sprays of small sparks, at the sword and on the boss; round 8's orb cut smaller, its fat uneven surges ("really fat and uneven"), and the long thick spikes out of the boss's back in `d` ("too much visual clutter and covers the character"); round 9's halves in waves, the orb knocked back a step by each cut, the stop of the world as a small beam meets the sword ("a pause in time"), and the green hits `d` in thin veins and `e` ("scraap this"). In a clash he holds the sword in both hands, right across the beam (`hold.js`). [tuned] The window (0.16 s, `SHOTCUT.window`) starts as the
  drawn blade crosses in front of him, and mashing gets a quarter of it. The green is let go only into a boss with his feet on the
  floor. `tests/integration/shotcut.mjs` holds it (`bosses`: every boss's throws one by one; `fights`: whole fights with it on).
- **[owner, 2026-12-04] Every fight has a black blow** (ADR-combat-standard): Axe Heel (Bai Wuji), the Long Walk
  (Anselm) and Stomp (the Hauler) were re-tagged. The owner wants every black blow to look "scary, epic, and very
  impactful whether it hits or misses": a look pass for the boss-effects phase.
  - **[owner, 2026-12-04] The Long Walk's wind-up is the drawn bow** (`?lwWind=a`, falseSaint/moves/melee.js; `0` the
    walk and short coil before): he plants wide, turned away, the right palm drawn back past the hip, the left arm
    aimed at the hero; the straight lands with the arm STRAIGHT ("make the punch straight and not bent": his arms
    open to full reach through the move, SAINT_KIT.motion). Turned down: b, both arms raised wide and high.
  - **[owner, 2026-12-04] Bai Wuji's raised Axe Heel**: the foot follows the shin (`flat` 0.2), the knee up and back;
    at `flat` 1 the raised foot was wrenched flat across the top of the leg ("the leg broke and the feet is upside
    down").
  - **[owner, 2026-12-05] The Hauler's Stomp winds up heavier** (`?stompWind=a`, hauler/moves.js, ADR-stomp-wind; `0` the
    stomp before): it sinks its weight, the knee comes up high with the chest arched back and the arms wide, and the slam
    drives the body down after the foot; the standing foot stays planted. Turned down: b, the roar (fists overhead,
    head back); c, the shiko (the leg out to its side).
- **[hard] Blue means parry.** Nothing of a boss that signals an attack is blue / cyan (cosmetic cyan only).
  Red cues and red floor telegraphs stay red under any spell family (ADR-wj-own-marks).
- **[hard] Combat must read to a watcher.** At the game camera you can tell who strikes, where the blades meet
  and who is pushed back; bodies never merge and no flash hides the contact for more than a few frames.
- **[owner, 2026-12-04] The guard has stakes** (ADR-guard-stakes, replacing 2026-11-14's "defence is never
  punished" for the guard; `?guardMeter=old` the meter before). Moving, rolling and attacking never touch it;
  blocking drains it; parries and perfect dodges (+15) fill it; it refills slowly (8/s from 1 s after he stops guarding or attacking; the owner, 2026-12-04: it was 3 s and felt too long). A broken guard
  stuns 1.2 s and holds until the boss's next blow lands (2.4 s at most), that blow capped at 20 % health, the
  meter back at 40. A block still never costs health. Numbers picked to playtest: tune from the owner's notes.
- **[owner, 2026-12-01] Hazards need visible causes** (ADR-terrain-causes, ADR-fall-hint). No timed or random
  spawns near the hero; every effect comes visibly from its source. No red dashed ground strips under falling
  pieces on any level (`?fallCue=dust`). A boss-felled piece that lands on the hero covers him (no cyan ghost).
- **[owner, 2026-11-23] No background colour change for a single perfect parry / dodge** (ADR-181: a dozen calm
  orange spark letters off the glancing blade). Exceptions the owner asked for: a streak COMBO may take the
  flurry's cold cast; a BLACK blow may darken the picture.
- **[owner, 2026-12-02] The black blow's dark CUTS in on its cue** (`?black=d`, ADR-black-blow-d; b, the dark
  building through the charge, before): all at once, held 0.3 s through the strike, colour back over 0.3 s
  (eased, real time); a blow during the fade keeps the dark; at most 3 cuts a second (a 4th eases in). `e` (the
  cut at the charge's start) was shown beside it and not picked. No new light, no flash.
- **[owner, 2026-12-05] The slam: the charged heavy AND the riposte's last blow throw a duelist into the set**
  (ADR-arena-throws, `?slam=a`, duelist/slam.js, tuning `DUEL_SLAM`; on by default, the owner's pick; `?slam=0` off):
  1.6-3 m along the blow; a breakable on the path takes his body (felled by the hero, so it never lands on him),
  breaks or holds (he rebounds), his stagger restarts 0.25 s longer. Only a blow that already staggered him throws
  him (no tell or floor moves). `node tests/integration/duel.mjs . slam`.
- **[owner, 2026-11-27] The parry streak's reward is planted deathblows** (ADR-211): Shatter Web cuts, blood,
  the flesh sound, no big blade arcs during the combo ("distracting").
- **[owner, 2026-12-04] The deathblow's last cut: impact frames, one flash, the blade through him**
  (ADR-kill-frame): `?killfx=b` (paper with the fighters and blood in ink, then the hit lit red; `a`, two dark
  flashes, "hurts the eyes"), `?killAt=finisher` (not at the parry, not at his death), `?dbThrough=a` (the
  finisher is the thrust and lands with the point out of his back: "right now it just looks like the sword is
  pushing the boss"). Round 1's big crimson starburst and long streaks were "too messy". A second exception to
  "no background colour change", for this moment only.
  `?killClean=a` (round 5, the owner's note: "make it go into the charcter and the tip disappears"): nothing is
  drawn where the blade goes in on that cut (no flash, cut line, starburst, hit spark, blade flare or damage number);
  only his blood comes out of his back.
- **[owner, 2026-12-06] The deathblow's ending is a beam through him: `?dbLance=m`** (ADR-kill-frame, rounds 12-17;
  the default, `?dbLance=0` turns it off; the headless suites keep it off). On the last cut's contact: a spiky burst
  and a ring round the wound behind his body, a shake, him driven back ~1 m; then a beam starts AT THE HIT, inside him,
  comes out of his back, runs only ~4.5 m past it, stops, and THEN fizzles (dashes going out far end first, cooling
  white to red, embers). Turned down: a beam from behind the hero or off camera ("a random projectile"), any
  static line below the hit, a beam that breaks up before it shoots out, an endless beam, and any part of the burst
  or beam drawn over his body ("the boss needs to be a layer on top of the beam"). Why it lay over him: duelists are
  drawn sheared away from the camera (`installLean`), so aim at his drawn centre (`dragon.lean`), never his root.
  Under this ending the last blow does NOT ask for the arena slam (`?slam=a`, ADR-arena-throws): the beam's own
  ~1 m drive-back is the weight the owner approved, and a 1.6-3 m throw on top of it was never filmed.
- **[owner, 2026-12-06] Four deathblows, dealt from a shuffled bag: `?dbMoves=mix`** (ADR-deathblow-moves; the
  default, the headless suites keep today's). Today's blows ship as they are, the quickening tempo on purpose ("i
  really like the 'today' one"). The iai (`?dbMoves=iai`): sheathed in a crouch, he zips through to stand behind him,
  stillness, every cut opens at once, the last knocks him BACKWARDS along the zip and the beam stops 1 m short of the
  hero; burst `?iaiBurst=c` (the cuts; the round sprays were "circly/fireworks like"). The pose took ten rounds: the
  hilt beside his left waist, the blade near level with its flat toward his body (the camera sees its thin top), both
  hands on the hilt (a fist on the blade, holding a scabbard we do not draw, read as clipping). The pose is now Lu
  Wusheng's draw (`?iaiPose=ws`, the owner's yes 2026-12-08, ADR-iai-wusheng-pose; the owner: it "looks really off from
  gcd in different angles"): the set deep and side-on, right foot ahead; the finish arm straight at shoulder height,
  the blade level and forward-right, the body lunging along the cut; the flick from there, the point off the floor.
  This reverses round 5's "finish arm a little behind the shoulder": from his right the blade read as a stub.
  `?iaiPose=0` the pose before. Which one plays: `?iaiWhen=bag`
  (each set once per bag, never three running; 'big' / 'kill' were "too rare"); a new set joins MIX_SETS. Turned down
  and deleted: heavy ("hitting empty air"), the air juggle, brutal close combat. The screen-wide slash lines are gone
  from the deathblow (`?dbScreenCut=1` brings them back) and he lives until its last blow. After the iai he runs 0.4 s
  after the last cut (the owner, 2026-12-07: "too much of a delay where gcd is frozen", then "still too slow": the last
  cut skips his clock to the clip's home ease, `IAI.free`, and the burst's slow-motion is the short `IAI_SLOW`).
  The iai's ending is Lu Wusheng's (`?iaiEnd=w`, the owner's yes 2026-12-08, ADR-iai-sheathe): the finish held, the
  flick, the blade swept round to his left hip and sheathed into its flame, then up; ~0.8 s locked if the player does
  nothing (on purpose: it is the sheathe), a step cuts it at once. `?iaiEnd=0` the ending before; `a|b|c` (the blade
  raised to 40 / 55 / 70 deg) were never answered.
  The phantom steps (`?dbMoves=phantom`, the owner's yes 2026-12-07, round 2): a flicker to a point 1.5 m round him
  before each cut (never the same side twice), today's cuts, then the X from his front (high right, then high left)
  and the beam. Its last cut keys its own free hand (`fallingBackhandRest`, `ownHand`): the owner, "have the left hand
  down in neutral position after it ends not lifted up" (the combo's fist by the chest lingered after the kill).
  The reverse grip (`?dbMoves=rgrip`, the owner's yes 2026-12-08, round 5, ADR-deathblow-rgrip): the sword tossed up to
  the right and caught point down (the spin inside the hand was turned down twice), close cuts round him from ONE guard
  ("always ... the blade in the reversed natural position after every attack"), the arm bent and the blade along the
  forearm (a straight arm and a blade square to it were "unnatural and awkward"; the pick driven down was turned down),
  then today's thrust in the forward grip.
- **[owner, 2026-12-04] Big hits: starburst a** (`?bigHit=a`: a small white star, two tilted rings turning, a
  few drops). Turned down: the glint, the echo, the ember (fire) and the ground ring.
- **[owner] Grove: an unanswered sword draw costs about half health (75 of 160 + knockdown), not a kill**;
  Lu Wusheng's blows are unseen air pulses, seen only as canes bending and falling (ADR-316, `?airPulse=0`).

## The hero

- **[owner, 2026-12-27/29] A redrawn stance, guard, locked run, cloak, thrusts and joins** (ADR-hero-refine; defaults since 2026-12-29):
  five switches, `?heroStance=j`, `?lockRun=e`, `?cloak=c`, `?thrust=g`, `?cleanJoin=c`; `?refine=0` is the motion before, `?<switch>=0` one of them off.
  Only the hero the game ships with has them: the other outfits (`?heroLook=`) and `?heroMotion=0` keep the motion they were fitted to
  (on the block figure the stance's sword stands 69° off the forearm; on him the wrist bends 34° at the most, 49° before).
  With a foe locked on, this replaces the lines below on hold E, the arms on the move and the Tripo guard.
  Picked over nine rounds: the clean joins (no old heavy between two
  moves, cuts into his guard, out of cuts into a charge, a roll or the run), the way into a charge (one motion from the press on, no stop
  where the heavy becomes a charge; out of a second heavy he coils on the side he stands on), the cloak (`?cloak=c`: the cape before in motion, hanging as cloth once he stands and as he backs off), the locked run
  ahead and sideways (`?lockRun=b`), the straight running light (`?thrust=b`), the stance (`?heroStance=c`: the original pose, the blade rolled upright, the feet less splayed),
  the guard's feet (from `?heroStance=e`: they stay where he stands, nothing steps as it goes up), the guard's sword at 34° on the
  player's screen (`?heroStance=i`, picked over 30°), the locked run backward (`?lockRun=e`), the first heavy, the standing and the running
  charge (`?thrust=f`: the running charge's arm is their measure for a thrust: level, one line with the sword, nothing turning), the
  rolling light (`?thrust=g`), and the heavy after it, which is Piercing Gale now (54, was 50 with more stagger).
  The guard with NO foe locked on stays the one that ships (`?heroStance=j`: the 34° guard is for a foe he is locked on to).
  How he holds the sword in the stance and the thrusts: straight, the thin edge toward him and his foe, the flat to his left and
  right. The guard is the exception: they had it so in round 3 and went back to the original, flat to the foe.
  Turned down, don't bring back. Round 1 (`?refine=a`): a side-on stance with the blade drawn out behind his hip and a guard
  held level; a cloth cloak that lies on his legs as he moves; a locked run that trails the sword behind him; a sword arm that
  winds up in the thrusts. Round 2 (`?refine=b`): the stance with both forearms raised and the guard with its sword arm lowered
  (they want the original two poses, the sword straight and the feet less splayed); the left arm held folded as he backs off;
  a rolling light with the elbow out at the shoulder. Round 3 (`?refine=c`): the guard with the edge to the foe and the right elbow
  raised; the four thrusts rebuilt from the trunk up. Both are to be the original with one thing changed: the guard's right arm a
  little lower; the thrusts level and without a twist. And the cape's lower half as he backs off, fanned out behind him.
  Round 4 (`?refine=d`): the guard's sword as steep as the original's from the player's view, and its right arm; a sword hand
  moved or bent to hold the thrusts level (it is to be the original's, only the sword straight in it); the left forearm pointing
  at the foe as he stops backing off. Round 5 (`?refine=e`): the guard's sword at 15° on the player's screen (far too low) and at 24°
  (a little too low; the original's 38° was too high); the left hand bent off the forearm as he stops backing off; a sword arm that
  turns about its own length during a thrust, its sleeve included. Round 6 (`?refine=f`): a rolling light whose arm climbs to the hand.
  Round 7 (`?refine=g`): the 34° guard with no foe locked on; the sword swung once round in front of him between a second heavy and its charge.
- **[owner, 2026-12-06; its arms, sword and feet redrawn 2026-12-29, above] The coiled guard while locked on** (ADR-tripo-hero, `?stance=lock` + hold E; as it was: `?refine=0`):
  locked onto a target he takes hold E, the coiled guard, and keeps it through the run and the stop; unlocked he
  stands at ease. Picked of three filmed holds (K the middle guard, E, the blade upright) over staying at ease; it
  narrows 2026-12-01's no fight stance (ADR-no-fight-stance, `?stance=ease`) to the unlocked game. `?stance=fight`
  is the old hold in every fight (headless suites still use it). Four rounds of holds and three rounds of low
  guards before were turned down: change the hold only when the owner asks.
  On the move his arms keep the guard (the owner's pick 2026-12-06; `?moveGuard=0`: the blade level at the right
  hip, which they called "too flat" from the side and front).
- **[owner, 2026-12-06] The Tripo model's fixes stay on (the game's look since ADR-tripo-default; `?tripoFix=0` the raw model)** (ADR-tripo-hero): the turned fist
  (`gripRoll`), the arm following the hand (`tripoElbow`), no Tripo run when backing off (`tripoBack`), the run's stop
  from the clip's own step (`tripoStop`, picked). The owner rated each "better" or asked for more, never back: improve
  them, don't revert them. Picked 2026-12-06: `armEnd` with `armStraight` (hit 2 ends fully straight out to the right
  and holds) and `hit3` (the flip: the blade turned up with the arm still out, then hit 3 cut from over the right
  shoulder down to the left; `armChamber`, the rising slash's coil, only applies with `?hit3=0`). Being rated: the
  trousers in the cloak's cloth (`tripoPants`) and the cloak's softer fold shade (`tripoCrease`, `sub` 0.3).
  Kept 2026-12-06: the cloak shorter, the boots seen from behind (`tripoHem`, `TRIPO_HEM` 0.6 / 0.66), and lower in a
  run (`tripoRun`, `TRIPO_RUN`; asked "lower still" twice, then waving: the hem's lift ~2-5° over its drape, costume
  11's springs ~40°, swaying ±26 cm with the stride, `wob` 1.25).
  [owner, 2026-12-06] At rest the blade shows its FLAT, like costume 11 ("the sword side is full visible"): `tripoRest`
  sets the hand on its wrist from the forearm outside the cuts, the forearm a little straighter so the hilt's end
  shows below the fist ("i'm not seeing the bottom tip of the sword"); this reverses `gripRoll`'s edge-on blade at rest
  only (the cuts keep the turned fist). Its forearm turn (`_restHand`) takes back the elbow solver's ±92° flips and turns
  only as fast as it moves the blade (`restTwist`, ADR-rest-twist-idle, 2026-12-10: "the sword twirls randomly" in the
  idles); letting the blade go to the pose's in the tricks was tried and is itself a half-turn twirl: don't.
  [owner, 2026-12-06] The sword hand is the SEGMENTED model's own right hand (`gcdsegmentApose.glb`, `tripoHand=seg`,
  `tripoHand.js` from `scripts/blender/build-tripo-hand.mjs`): "the right hand should look like this. its completely
  broken". The body is cut from `gcd.glb`, whose sword is fused into the hand, so its glove came out in shards; costume
  11's fist (`tripoHand=fist`, "Always, on the Tripo look", round 6) was the first fix. Do not go back to cutting the hand
  from `gcd.glb`. The whole right arm (sleeve, bracer) is that model's too (`tripoArm`, "lets restore the right arm to
  this model"), its hand's rest turn in the forearm the model's own (`TRIPO_ARM_WRIST`); the rest of the body is still
  `gcd.glb`'s. With it the coat's hips are drawn back behind the arms and the sleeves' two ragged tails cut at the
  elbow (`tripoTuck`), after "a lot of the cloak clipping through the hands". The owner, of the arm and hand: "ok this is fixed" (2026-12-06).
  [owner, 2026-12-06] The model's OWN walk and run play by default on this look (`tripoAnim`, `?tripoAnim=0` the
  game's), picked over the game's on film (walk, run up and across the screen), though the blade drops out of view
  beside the leg in them. The look is named "Tripo segmented" in the game (was "Tripo assassin"; the owner: to tell
  it from "0 - tripo gcd", the planned look that is not segmented). The default look since 2026-12-06 (ADR-tripo-default; the owner: "Yes, follow-up PR" to make it the default): `GAME_LOOK` = `tripo`, its fixes on (`?tripoFix=0` the raw model), costume 11 behind `?heroLook=ref11`.
- **[owner, 2026-12-24] Keep the original Tripo sprint** (ADR-sprint-pose). Follow the distance travelled
  until the player attacks. Keep the Quick strikes and Wild Forks. Use `?sprintPose=attack` to compare
  the previous looping running-light approach.
- **[owner, 2026-12-01] Sword length B, 1.12 m** (ADR-sword-b); the glacier blade look (deep cold blue, soft
  bloom at rest; ADR-318, `?blade=`). Hit reach did not change with the look.
- **[owner, 2026-12-07] The knight sword (`?sword=knight`, ADR-knight-sword) at size E**: the owner's
  `gcdknightsword.glb`, its whole blade 1.6x as wide (95 mm) and as long as modelled (`?knightSize=e`, the
  default; ADR-sword-106/100: b, 12 cm longer, was "a bit long"; d, 6 cm shorter, then e, 12 cm shorter, the owner's pick after trying both in game;
  a, c passed over, `0` as modelled: "too small"). Widen the WHOLE blade: its foot sits
  inside the guard, and widening only past the guard flared it toward the point. The Tripo hero's sword since
  2026-12-07 (ADR-tripo-guard-run round 9: "lets replace the current sword with the new sword model ... that i chose";
  `?sword=today` the crystal blade); the other outfits keep theirs. Its grip is thinned to 1,065 triangles.
- **[owner, 2026-12-01] The light step stops 1 m off the boss's hurt surface** (ADR-lunge-stop, `?lungeStop=`):
  before, the step-in assist only ever lengthened a step and pushed him into the boss's face.
- **[owner, 2026-12-18] Quick combo A and Wild Forks** (ADR-wild-forks). The default hero has five
  lights and the same first heavy after every light. Keep the second rising hit, the charged walk and
  broken lightning on the fitted blade path. Both opening thrusts bend in depth on one side of the
  blade. Use `?heroMotion=0` to compare the old timing, heavy branches and ending slash (PR 167).
- **[owner, 2026-11-30] The parry meets the blade in front and beats it away** (ADR-307, `?parryMove=b`). Do
  not bring back the rock-back or a contact beside the chest.
  The visible crossing and spark adjustment in sword duels (ADR-duel-contact) runs after both actors.
  Keep it out of the hit tests, event timings and next pose. Compare with `?duelContact=0` in development.
- **[owner, 2026-12-02] Every parry shoves him back by its blow's weight** (ADR-parry-weight, `?parryWeight=b`):
  in five parries he moves five times (light 0.2 m, a string's last 0.3 m, a blue blow 0.95 m with a skid, dust
  and a furrow under each foot); the boss is thrown back to match. Picked over `a` (softer) and `0` (the even
  0.16 m drift before).
- **[owner, 2026-12-05] The heavy's way in** (ADR-heavy-entry, `?heavyGrip=a`, `?chargeIn=a`; `=0` the motion
  before): on a tapped heavy (Piercing Gale) the left hand takes the grip in front of him BEFORE both hands draw it
  back (before, the grip ran back and the hand chased it to his hip); a held heavy no longer plays the thrust's
  wind-up first: the hands gather in front and the sword rises to the charge in one motion. The blow and the
  cleave land on the same frames as before.
- **[owner, 2026-11-30] Guard feet stay planted; the roll rises with the point out at his side** (ADR-308,
  `?guardFeet=a`, `?rollRise=b`).
- **[owner, 2026-12-06] The Tripo hero's guard crouch is shallower: B** (ADR-guard-sink, `?guardSink=b`; "Only the
  Tripo hero": every other look keeps `today`'s deep crouch; `a` / `c` the others filmed). The guard sinks the hips 9 cm, the knees 58 deg and pointing ahead
  (before: 26 cm, 92 deg, pushed out: a frog squat once the feet stayed planted). Picked of three filmed crouches
  (A 74 deg, B 58, C 45) on the Tripo hero: "the leg movement and bent shape is still looking bad and unnatural".
- **[owner, 2026-12-07; the guard with a foe locked on redrawn 2026-12-29, above] The Tripo hero's guard B and his run sword A** (ADR-tripo-guard-run, `?tripoGuard=b`,
  `?tripoRunSword=a`; `=0` the motion before; picked on a decision page over `a` and today's): in the guard he stands
  upright (chest 12°, not 24°) with the sword elbow hanging, and his feet settle into a fighting base (right foot back
  and turned out, left at the foe), which bends ADR-308's `?guardFeet=a` on the Tripo hero only; in the run the blade is
  carried forward and down beside the right leg instead of swinging from the ground to over his head. The charge's
  round-1 options (`a` the front foot at the foe, `b` half the coil) were turned down: "i still don't like the leg
  placement, angles, overall shape, and the way the arms and sword are being held. something about the cape gets
  twisted too"; round 2's `c` (costume 11's charge) and `d` (a high guard) too: "i dont like the feet also changing
  position as the charge happens ... i dont want the character to be doing any bending or twisting as the cloak looks
  really bad". Round 3's `e` (overhead) and `f` (high at the right temple) keep the feet where he stood, square and
  upright, and wait on a pick. With them, on by default: his waist, knees, hood and joints sealed (`?tripoSeal=0`
  before; the owner: "so many holes and random stuff clipping and floating"). The left hand on the grip is his own glove
  : the owner confirmed the stock fist was the "another close fist" they meant. His free hand is that glove too, on every
  Tripo model (the owner: "in neutral the hand looks all bugged": gcd.glb's left hand is a torn glove with loose shards
  at the cuff). The game's stock left hand is never built for the Tripo hero (ADR-tripo-no-stock-hands, the owner
  2026-12-07: "stop the ultimate root cause of the random 2 hand issue"): `?tripoOffFist=0` and `?tripoFreeHand=0` are
  gone; do not bring a stock hand back under his glove. Round 5, on
  until the owner says otherwise: the grip glove shut round the grip (`?tripoGloveShut=0`; "the right hand clips"), the
  left glove 2.5 cm lower with the arm aimed at its wrist, not the grip (`?tripoGripPair=0`; "theres 2 left hands holding
  the sword", "Still a double fist"), the free hand a closed fist (`?tripoFreeFist=0`; "make it a closed fist"). Round 6, on until the owner says otherwise: the cut's copies left out (`?tripoClean=0` before; "random floating
  pieces around the model ... did something cause this?"): PR 318's cut drew every face near a bend and along the skirt
  seams twice, 6 mm inside, and those 884 copies were the shards that poked out wherever he bent; the joints are filled
  since round 3. Do not bring the copies back to close a seam: fill the joint. Round 7, on until the owner
  says otherwise: no letters' seam (`?tripoSeam=0` before; "the cape still looks like 2 separate parts": the stripe down
  the cape was the letters squeezed where they wrap round, not the cloth), and in the guard the sword a half turn in the
  hand so the glove meets its forearm (`?tripoGuardHand=0` before; "the right hand looks all messed up on the guard"; the
  blade keeps its line). Round 8, on until the owner says otherwise: the trousers lined under
  the holes where the coat's teeth were fused on (`?tripoSleeve=0` before) and the coat pushed back out of the legs in a
  bend (`?tripoPush=0` before); "i'm still seeing a lot of clipping". The far floating thing the owner saw is the wisp. And the cloak's weights eased across
  it (`?tripoBlend=0` before, 32 passes): "looks like its 2 separate pieces and about to fall apart" in the lunge was a row
  of cloth torn open where the cape's joints meet the skirt's. Round 9: the shoulder cape follows 0.4 of costume 11's
  lift over a raised arm (`?tripoCapeArm=0` before): "the upper part of the cloak bends a bit ... like 2 pieces subtly"
  in the guard and the charge was a band stretched across his shoulder blades. Round 10: in the charge the blade's flat
  is turned (`?tripoChargeArm=0` before, `TRIPO_CHARGE_FLAT`) so the arm solver's elbow comes out at his side: "the right
  arm like disappears and clips" was the elbow 9 cm inside his chest. The
  sword hand's place on the grip is NOT moved in a one-handed hold: it sets the reach; ask the owner first. **[owner, 2026-12-07]
  In every two-handed hold (the guard, the heavy's charge and cleave) the right hand is at the BOTTOM of the grip and the left
  hand on top** (`?gripOrder=0` before, ADR-tripo-grip-order; **[owner, 2026-12-07]** the gloves print SMOOTH, not as finger bands, `?gloveSmooth=0` before, ADR-tripo-glove-smooth; and the sword hand ROLLS on the grip toward the elbow so it never reads detached from its arm, `?gloveRoll=0` before, ADR-tripo-wrist-roll; "the right hand needs to be at the bottom of the sword and the left
  hand on top"): the sword hand slides 12.3 cm to the pommel by `twoHand`, the blade and every hit stay put. **[owner,
  2026-12-08]** the hood is gcdlatest.glb's, closed below the eyes by its face mask (`?hood=0` gcd.glb's open hood,
  ADR-tripo-model-clean); the boots stand on the ground, the bracers print smooth, the cloak's tucked scraps move with the
  cloak (`?bootSole=0`, `?wrapSmooth=0`, `?tuckWeights=0`, kept by the owner). Round 3 (asked for, **[owner, 2026-12-08]** "all looks good"): a
  wrist runs from the bracer into the sword glove ("a hole at the end of the wrist", `?wristFill=0`) and the boots are kept on
  the floor in every move, the run clip's ankle lifted and tipped feet turned up (`?soleFloor=0`). **Every hand and arm fix above is
  held by `npm test` (`tripohands`, ADR-tripo-hands-test, the owner's ask 2026-12-07: "make sure all the hand bugs we
  fixed doesn't happen"):** a FAIL names the bug and its switch; never widen a limit to pass, move it only when the owner
  changed the pose or the model, between the new number and the bug's.
- **[owner, 2026-12-07] The Tripo hero's diagonal run and his guard into the heavy: both B** (ADR-diag-run `?diagRun=b`,
  ADR-guard-charge `?guardCharge=b`; `=0` the motion before; picked on a decision page over `a` and today's). Running
  W+A with the cursor ahead, his whole figure turns onto the way he goes, the head 40 % back toward the cursor (the model's
  run clip only runs forward: "he looks like he's running straight" was the clip facing the cursor while he slid 45° off,
  the planted foot skating). `a` turned only the hips and twisted the cloak: the owner does not want the trunk twisted.
  Out of the guard into the heavy, the sword rolls the short way and a held press rises into the charge from the guard
  ("the sword gets all messed up" was a 90° flat flip plus the guard's half turn unwinding, and a dip to Piercing Gale's
  gather). Both are held by `tripohands`. No walk key: the owner turned one down ("I don't want to press a walk key").
- **[owner, 2026-12-26] Run 03 for the Tripo hero** (ADR-run-carry, `?runSwing=d`). Keep the original
  stride, carry the sword with less pitch and plant into a low charge without an overhead swing first.
  Draw the green flame on the visible blade. Use `=c` for the carry with the earlier heavy entry, `=b`
  for the mirrored arm (ADR-run-swing), `=a` for the pendulum and `=0` for the original swing. The
  simulation still uses B for C and D. Covered by `runcarry`, `sprintpose` and `tripohands`.
- **[owner, 2026-12-02] Smoother joins and gripping feet are ON** (ADR-hero-joins `?joins=c`, ADR-hero-feet-plant
  `?feetPlant=a`; `=0` gives the old motion). Picked on film: a move's way out no longer stops a limb dead, and in his
  cuts a planted foot holds its spot and re-steps instead of sliding. Joins `a` and `b` (inertialization) were worse
  at the guard's entry: kept behind the switch, not the default. The guard's feet, the run and the roll are untouched.
- **[owner, 2026-11-25] The run: blade forward-down beside the right leg, natural free-arm swing** (ADR-229,
  `?runSword=g2`, `?runArm=a`). The sword hand is drawn in two pieces (back of hand on the forearm, fingers on
  the sword); a blade "in line" with the forearm reads as a pole.
- **[owner, 2026-11-30] Idles** (ADR-319): antics toss / shoulder / glance / perch and fairy loops / perch /
  explore / startle. Turned down: kata, stretch, palm, shoo, fairy sparkles, hiding the fairy. The fairy
  glides at ≤ 2.4 m/s (springs read "too fast"). Its look: a small round orb of dots with a faint halo, no trail (the owner, 2026-12-11; ADR-wisp-circle:
  the star "looks like a leaf"; stroke letters were "too blocky", larger was turned down: keep it this small). It
  drifts on its own (`?wispMove=old` the circle before: "too fast and like its stuck on him"): a slow wandering place
  near him that follows lazily on a soft spring, its own moves at 0.6 pace, no loops or darts while he runs. He
  never runs through it (`WISP_CLEAR`, `?wispClear=0` off): it slips aside off his path and is never within 0.45 m
  of his axis, except where it is meant to touch him (sitting on him, his calls).
- **[owner, 2026-11-21] Letter size B and a dark figure** (ADR-129): one dark figure of chunky letters, a dim
  rim, light only where something happens. The glowing swing arc is the owner's: do not dim it. Judge his look
  at 1440p as well as 720p (a look tied to a pixel size is a different look per screen).
- **Rated good on 2026-11-30, leave alone:** hit 1 (draw cut), hit 2, the join 1 → 2, run and stop, the
  wyrm's bite, Tian Lei circling, Wen Yao's flinch, Varr Nihil's stagger. A pop the numbers show in a move the
  owner rated good (hit 1's one-frame chest turn) is not a reason to change it.

## Bosses

- **[owner, 2026-11-26] Bosses are drawn like the hero in STYLE, not in colours** (ADR-193, ADR-220): each boss
  keeps his own colours, outfit and detail (Shen Hui's straw hat). Darkening a boss toward the hero's cloak
  was rejected.
- **[owner, 2026-12-22] The nine duelists move with their whole body: `b`** (ADR-boss-body, `?bossBody=b`, the default; from
  the films, "go with b"): he turns onto the hero with weight, steps into a blow, drives from the hips, steps back when he is
  knocked back. `a` is the same with about half the lean, `0` the motion before. Drawn only: a blow's moment, place and
  damage are the move's. Nobody is bigger in `b` (the page said "a bigger body", which misled the owner: say "leans further").
- **[owner, 2026-12-25] All eleven bosses are drawn on a body of their own for the eye: `a`** (ADR-boss-anatomy, `?anatomy=a`, the default; after the
  review of every move beside the game before: "i accept all the changes"; `0` the bosses before it). The fight is played on the old pose on purpose, so a hurt sphere or a shot may sit a few centimetres beside what is drawn: never
  let the fight read the drawn body (`anatomy.mjs . fight`, `parity.mjs --aside=1`). Kept on purpose in it: the held tells (blue cut high, blue thrust
  aimed, red coiled; the full turns of Shen Hui and Varr Nihil follow them round, so they whirl to the other side than on the old body), Lu Wusheng's draws told in one frame, Varr Nihil's glide, Bai Wuji's stillness, the owner's model clips, every pick below.
- **[owner, 2026-12-05] The wyrm is the owner's own GLB model in its own texture** (ADR-wyrm-glb, `?wyrmModel=0`
  the drake, `tripo` the model in the wyrm's letters, which they liked less). The drake's rig still drives it: keep
  the GLB's points on the rig's (mouth, finger tips, feet, tail). Before it, **[owner, 2026-11-20] build C** of the
  drake (lean, head high, quill mane; ADR-123, `?wyrmLook=`): three full redraws of the drake were rejected; it stays
  behind `?wyrmModel=0` as the house style's reference. From the owner's reviews of it: the fire leaves from inside
  the open mouth (not the snout's tip: "from the nose"), the two wings never pass through each other (the buffet
  crossed them), the tail lies out almost straight in a tail strike (`TAIL_STRIKE`, its blows' flash 0.06 s earlier to match;
  `?tailStrike=0`: it folded under the body, "tucked in"; a bend limit alone still read as tucked; round 4's tighter
  limits read "a bit stiff", round 5's "still too stiff"; **[owner, 2026-12-06] give `b`** of three, `?tailGive=a|b|c`:
  the outer half whips; then "when the dragon stops turning, the tail still wiggles": `TAIL_STRIKE.settle` damps it
  once nothing drives it; at 2.2 it "stops too dead"; **[owner, 2026-12-06] settle `a`**, one swing back then it fades, `?tailSettle=a|b|dead|0`), and what the striking tail sweeps through breaks as it passes (`world.tailStrike`), and the buffet's downstroke rumbles and cracks the floor (`WING_GROUND`).
  **[owner, 2026-12-06] Every fire comes from its mouth** (ADR-fire-tells): smoke from the nose and jaws before it,
  spells spat from the jaws (not written in place), each wave's spark on the fire itself 0.35 s out, red kept for
  dodge-only (the phoenix's spark is red, on the bird); the snap's burning ground rolls out from the jaws.
  **[owner, 2026-12-06] Its forelegs only stomp (up and down, in front) or swipe** ("study the skeleton rig"): a cat's
  or lizard's leg, elbow back; no paw over the head, behind the shoulder or out wide and high. **[owner, 2026-12-07]
  Natural: the leap stomp, the quake stomp, the pounce** (OK: the rear-up, its peak too high; bad: the claw swipe, the
  claws, the white overhead, the jab): the paw stays under the chest on its own side and the BODY gives the blow its
  height (sits back, pitches, drops). The claws and the overhead rebuilt that way: `?wyrmPaws=c` (ADR-wyrm-paws),
  **turned down 2026-12-07: "still looks really stiff and unnatural"**; then keyed like an animator's curves
  (`?wyrmPaws=d`, ADR-wyrm-claws: the paw's own path, the claws' aim and the elbow's side keyed in the chest's frame,
  the body leading it), **turned down 2026-12-07: "the claw hand area is bending down unnaturally"; the arm bends
  only at the shoulder, the elbow and the wrist** (the owner's marks on the model). Then `?wyrmPaws=e`: d's keys,
  the paw in line with its forearm and the model's own elbow, as every other paw blow: **2026-12-07 "much better",
  but "the arm is too stiff ... swat a fly ... a sideways swipe and hit the ground naturally" (it swept through the
  air and landed after the blow)**. Then `?wyrmPaws=f`: e's arm, the swipe as a swat (cocked out wide, the elbow
  folded, the paw cocked back on its wrist (-23 degrees, the stomps' way; the palm's way folds it under as on `d`),
  swung across INTO the ground in the strike, the body falling onto the planted paw and lunging on after a far hero;
  **the default since the owner's pick, 2026-12-07: the claw combo "Yes, keep it", then "Yes, ship both"**;
  `?wyrmPaws=0` the blows before): **2026-12-07 "getting better"; no trail; "the paw bottom needs to be showing when it lifts its
  paw for both left and right attacks"**: the swat draws no trail and the raised paw rolls its pad toward the hero
  (the forearm and paw rolled about the forearm, 90 degrees at most, one way round; `?wyrmPad=0` the paw before).
  **Palm up (the pad to the camera above) turned down 2026-12-07: "no its doing it the opposite way"**
  (`?wyrmPad=up`). Fix a bad-looking arm in the drake's paths and body, not in the model's IK (the pad's roll is the
  one turn the IK adds, about the forearm itself); never aim the paw against its forearm.
- **[owner, 2026-12-04] The wyrm's neck** (ADR-wyrm-neck, `?wyrmNeck=0` the neck before): the chest turns and dips
  after the head (CARRY: "More" in round 1, "about right" at yawK 0.6 / yawMax 0.55 / pitchMax 0.3; only in the
  idle, the walk and the head-led moves, `CARRY_MOVES`: in a paw, wing or tail move the chest carries the blows'
  spheres and their timing broke), a collar
  joins the neck to the chest (the rigid tubes left a gap and sank into the body), a foe behind is lost over
  one shoulder until the body turns ("lose you, then turn the whole body back, head leading"), the look holds
  through the flash cuts.
- **[owner, 2026-12-04] The wyrm's slam** (the plunge after the first perfect dodge; ADR-wyrm-neck point 5,
  `?wyrmSlam=0` the slam before), picked in round 4: in the tail sweep's spin the head turns with the body, a little
  ahead into the turn (`SPIN_HEAD`); in the slam and the thrash it looks along its body at the ground, and only as it
  rises does it look for the hero again; the head rides a loose spring thrown into the floor with a small bounce
  (`NECK_PLUNGE`). Turned down on the way: the roll held to 1.8 rad/s ("too slow"), then 6 rad/s alone ("not better",
  "neck stiff / too slow"); the spring alone was "better, not right": the head held one way in the world through the
  spin and looked at the hero every frame, so it read as tracking his perfect-dodge cuts.
- **[owner, 2026-12-05] The wyrm's neck in its moves** (ADR-wyrm-neck point 6, `?wyrmNeckMoves=0` the neck before):
  the tail whip's spin (pivot lash, cinder rake, rear guard, cataclysm) carries the head with the body like the tail
  sweep's (`spinHead`), and the neck's roll is held to ~340°/s in every move but the flights. The roll limit was
  turned down in the flights ("not better ... the head looks completely detached": the sky hunt's takeoff): they
  keep it free and are their own pass. Left on purpose: the maw bites' fast snap (the strike pass, ADR-257, the
  owner's pick: "leave the bite as it is").
- **[owner, 2026-12-11] Vaelgrim's polish pass** (ADR-wyrm-polish; each switch's `0` the wyrm before): the tail's
  open curve, smooth whip and slow dog's wag at rest (`?tailFlow=b`: "Keep the RIGHT: do b"; `a` without the wag),
  the hind legs carrying the weight (`?wyrmHind=a`), the fire built inside the jaws and pulled out of them
  (`?fireMouth=a`), the swat's paw kept off a limp fold as it lands (`?clawWrist=a`). All drawn only: the rig's gait,
  hit spheres and seeded fights are untouched (a hind-leg build that moved the gait changed seeded fights). Turned
  down: the bites' neck, the wings' fold, the leap's arc; the warning smoke set aside (below).
- **[owner, 2026-12-05] Wen Yao is his Tripo model** (ADR-fox-tripo; `?foxModel=0` today's figure; the headless suites
  build today's): his body and his selves' cut from the rigged model, its walk and run, and all four clip attacks kept
  (Paw Through the Gate, Under the Willow, Fox Tail High, The Turning Leaf). The model's own scarf tails were cut out:
  the owner chose tails that "hang and swing" (h1's two tails on the streamers' springs). A lighter print to show
  more of the model at the player's camera: the owner picked `?foxPrint=a`, letters one step finer (the default;
  `?foxPrint=0` the print before), and kept it over finer still (a 3 px cell with no gap, taken out). A flat light
  (washed his colours out) and b, the painted tone on top (darker, hardly different), were turned down unshown.
- **[owner, 2026-12-08] Lu Wusheng on his Tripo model** (ADR-sheath-tripo): the owner picked the model as his body
  and its hit reactions, and kept his kneel for his death over the model's fall (`?wsDeath=a`, turned down: the kneel
  ends the grove). `?wsModel=0` the Wanderer before; the headless suites keep the Wanderer. Wen Yao's way: the model
  cut into rigid parts, its walk, run and five hit clips (the sword arm at 0.2 of a hit clip and held in the world:
  the clips are unarmed and flung the sword out), a flat scabbard fitted to the model's sword (it has none), the
  gameplay spans today's. `?wsPrint=a` (finer, Wen Yao's pick) is the model's default.
- **[owner] Homage bosses keep their own names and drop the source's signature marks** (legal pass,
  2026-12-01: ADR-fox-pearl-fire, ADR-wj-own-marks, ADR-hall-set-marks). Never name an outside work in code,
  docs, commits or the game; write "the source". Move ids may keep old words (`wokenOne`, `azureDraw`) on
  purpose. Xin Yi is "the Keeper of the Page"; "the Source" (phase 3's scene) is still open with the owner.
  Tian Lei wears the ember gi (the source's colours are off on purpose).
- **[owner, 2026-12-05] Tian Lei is the Tripo model** (ADR-tripo-tian-lei, `?ascModel=0` the rig's own body before):
  its own walk and run, and all five clip blows (Stepping Jab, Lead Hook, Rising Cross, Turning Kick, Spinning Heel)
  kept in his moves alongside every old one ("yes, all together"). The headless suites still build the rig's body on
  purpose (seeded fights). His letters stay today's print (`ascView: 'letters'`, the owner's pick 2026-12-06): the Hauler-style letters from the
  model's own texture (`?ascView=a|b`) were built, filmed and played, and turned down; kept behind the switch. Tripo's output licence is to be checked before the game is sold.
- **[owner, 2026-12-01] The Hauler: body B** (sculpted armour on the block rig; ADR-hauler-sheet-body,
  `?haulerBody=box|model`). Its forms are machines, never animals (the beast was rejected); every
  transformation is a quick strike, one every 6-8 s with a ~0.5 s opening on landing (ADR-hauler-strikes).
  The drill is gone. The owner wants the whole game fast-paced: speed from folds and chaining, not the floors.
- **[owner, 2026-12-22] A boss keeps facing a hero who runs at him** ("Running straight at a boss"; ADR-face-the-hero,
  `?face=a`, `0` before): his aim goes round his own body, at most 60 degrees ahead. Before it he turned his back on a hero
  who ran in. Do not cap or cut it at his body's edge: a hero who sprints past his shoulder is then missed by half the blows.
- **[owner, 2026-12-22] "Cleaner moves"**: limbs that no longer jump (`?limbs=a`, ADR-limb-memory; his cloth keeps reading the
  tried-out poses on purpose: without it Varr Nihil's cape swings wide and hides the arm), Tian Lei's Snap Jab and Wen Yao's
  Fox Bite straight (`?straight=a`, ADR-straight-punch), Shen Hui's and Varr Nihil's empty hand on a wrist, turned toward the
  hero when raised (`?freeWrist=b`, ADR-311).
- **[owner, 2026-12-05] Halcyon wears the Tripo model** (ADR-hal-tripo, `?halModel=0` the body before): one skinned
  body on his rig, his cape on its spring, his own colours, the beams from the model's eyes ("yes, right"). The game's
  default only on the dev server: the release build leaves `tripoParts.js` out until Tripo's output licence is
  checked, and the headless suites keep the body before. On the model he lands on the street between some moves
  (`?halLand=0` he always hovers) and throws five blows from Tian Lei's model's boxing and kick clips, on the street,
  not hovering (`?halClips=0` none): both the owner's picks, 2026-12-05 ("Land him", "Yes, give him the five").
  - **[owner, 2026-12-22] His Backhand comes from over his head, and he plants himself out of his dash** (ADR-hal-backhand,
    `?halBackhand=b`; ADR-hal-touch, `?halTouch=b`, on the model only; `a` / `0` the options not taken). On purpose: the bent front
    knee at that blow (his others keep a flier's long legs), the low landing held 0.32 s with nothing after it, and the walk
    round you at 3 m/s where he circled at 7. Guarded by `tests/integration/halMotion.mjs`.
  - **[owner, 2026-12-05] The Hauler is 1.8x bigger in every form** ("he's a transformer"; `?haulerSize=b`, the
    default; `0` today's, `a` 1.4x; ADR-hauler-tripo). The Tripo robot is his robot form (the owner, 2026-12-05: "make
    the new body the default"; `?haulerBody=sheet` body B before it). It prints the cut's letters, as the live game always
    has (the owner, 2026-12-06: "go back to the live today version"; the model's textured views, `?tripoView=b` the
    lighter letters over the model picked 2026-12-05 and `a`, turned down as "too dark and doesn't fit the games
    artstyle"; they need the GLB, so only dev ever drew them, and they are no longer the default there), runs in on its own run clip (never the thruster skate, never the walk at a run's speed) and keeps
    all five of its attacks; its Iron String is two big blows (kept, 2026-12-05). The axe kick tips over as the
    clip throws it (2026-12-06: "do the before tips over"; `?axeUp=a` the upright one, turned down) and the swap eases
    its width (`?tripoFix=0` the before).
    He prints in letters two sizes smaller than the rest of the game (4x6 at 1080p), in EVERY form: first the robot
    (the owner, 2026-12-06, after "the truck ... look very detailed and clear and thats the feel i want on the boss
    itself too": at the interchange's camera his limbs were 3-4 letters wide and printed as edges), then the same day
    every vehicle form, the folds and any future form ("make sure all the existing forms and any new future forms also
    have the same prints in letters as the boss so its consistent"; the whole set is marked, so a new form needs
    nothing); `?haulerFine=0` the letters before, `1` one size smaller; ADR-hauler-fine). Turned down the same day as too small a change: no stroke marks inside him with smooth
    shading, a side light, his facets grown into flat panels.
- **[owner, 2026-12-01] The False Saint fights in a cathedral by day, open to its town** (ADR-saint-cathedral,
  look `warm`): no people shown, no black void above an interior (62 m ceiling), grass outside. His beams'
  floor marks are soot and a cooling glow, no letters (`?fsMarks=glow`).
- **[owner, 2026-12-05] The False Saint in the two Tripo models, kept behind `?saintModel=tripo`** (ADR-tripo-saint):
  with the four close blows from their clips. Left on purpose for now: the legs ~10 % shorter than Tripo drew them (the
  rig's fixed lengths) and Rising Hands' small first punch. "Lighter ASCII" means the Hauler's way (the texture's
  detail showing between fainter letters, `?tripoView`), not brighter fills. [owner, 2026-12-06] The man prints in view
  `a` ("more letters"), the machine keeps its letters (a more-letters comparison still to show), and the machine has a
  glowing green LEFT eye (`?tripoEye=0` off); then "brighter / bigger" (lamp radius 0.005 growing x16 by 26 m, light
  0.5 + 0.5 x eyes). "More letters" looked like FEWER letters to the owner (views a/b print through the creatures'
  bigger digits); what they want is finer letters that keep the model's detail: view `c` (his own letters toned by the
  texture) and `?tripoFine=1|2` (letters 1-2 sizes finer, bends the one-letter-size rule). [owner, 2026-12-06, page 4]
  The machine keeps today's letters (`?tripoFine` stays off); the eye "way too big": now ~3 cm up close, x5 by the far
  camera (x1 and x3 vanished there), light 0.85; the man "too detailed, not ascii like the main character": view `c` at
  his normal letter size. [owner, 2026-12-06, page 5] Both taken: the smaller, brighter eye, and view `c` as the man's
  default (the hero's letter size, the suit's tones in them). Tripo's output licence is unchecked.
- **[owner, 2026-11-29] The grove: thin, dense bamboo E** (ADR-316, `?bamboo=`); thick "timber" canes were
  rejected.

## The world and the look

- **Combat effects (ADR-combat-ink).** Keep individual attack choices in `src/combat/cinematic/profiles.js`. Draw from live hands, projectiles and contacts. Wild Forks owns Quick sword trails. Tian Lei stays in place for Heaven-Splitting Tide. In development compare `?astraFx=0` or force the smaller budget with `?astraFxReduced=1`. Run `combatink` for all eleven arenas.

- **[hard] One art design: the dragon look** (CLAUDE.md, STYLE.md "The house style"; ADR-093, 098, 100).
- **[owner, 2026-11-25] The dragon print for ground, floors, grass, props and trees** (ADR-198): printed grass
  tufts (a), a cut that visibly cuts the ground, leaves that do not read as letters, small chips (0.6x; 0.5x
  vanished).
- **[owner, 2026-11-23] Anything that drifts in the air is many tiny faint letters in a clump** (ADR-163,
  `LetterBatch`): wisps of 64-96 letters, banks of 160-220. Never big strokes or a lit band of the ground.
- **[owner, 2026-11-24] Effects are subtle AND immediate**: no visible projectile or foreshadowing line for an
  air blow, nothing that starts after the blow.
- **[owner, 2026-12-05] Big clashes push a ring of air** (`?gust=a`, world/life/clashGust.js, ADR-clash-gust; `0` the
  game before): a perfect parry, a parry, a clash, a blade lock, a charged cut and a black blow's impact lay the
  grass flat in a ring out from the contact and lean the trees, cloth and leaves away; no colour. Kept at the
  filmed strength ("as it is"), faint from the game camera on purpose. Turned down: b, dust letters riding the
  ring ("a is enough").

## Sound

- **[owner, 2026-11-24] Sound effects are the original synth** (ADR-178, `?sfx=new` turns the recordings on;
  superseded 2026-12-12 for gcd and the Cinder Wyrm by the ElevenLabs set below, `?sfx=old` the synth alone);
  the recorded MUSIC stays (ADR-117: dark ambience to explore, brooding / choral in fights; no chiptune, no
  rock). Five rounds of swing and warning sounds were all turned down: before another, ask the owner what
  they want (a reference, an instrument) instead of offering a menu.
- **[owner] Serious, weighty sounds**: pitch climbs and bells read "for kids".
- **[owner, 2026-12-10] The ElevenLabs set for gcd and the Cinder Wyrm** (ADR-eleven-sfx, `?sfx=eleven`): 39 takes
  picked by ear over eleven rounds; the footstep, the heal and the wyrm's windup stay today's synth (their pick). The
  wyrm's voice shares one finish so its takes sound like one animal; ElevenLabs' Voice Changer was tried and turned
  down. The owner wrote many prompts themself and asked for them as written: see `scripts/audio/elevenlabs-sfx.json`.
  2026-12-11 (rounds 12-16): the blue / red warnings and their timing flashes stay the original synth; the wyrm's
  step is silent in this set; one parry sound for every blade parry (t17); five designed picks from the Astra round
  (Edge rush, Throat snap, Giant turn, Deep focus held on its 0.9-1.9 s loop while charging, Chest hit). A light cut
  landing on the wyrm plays ONE blended hit (`?cutMix=c`: the scale's thud half as loud and cut at 0.16 s under the
  blade's, the whoosh faded at contact): the three layers together read cluttered (`?cutMix=0` brings them back).
  2026-12-12: the owner made this set THE DEFAULT (`DEFAULT_SFX = 'eleven'`); every cue behaves as the synth's
  (a tick on every tell), the other bosses keep their synth sounds, `?sfx=old` plays the synth alone.

## UI

- **[owner, 2026-11-14] The HUD is bare and faint** (ADR-096, 098): the lock-on mark fades within 3 s; no
  minimap (removed 2026-12-10, "not required"; ADR-no-minimap: do not bring it back); touch controls are outlines that do not cover the game; portrait is a real layout. A new
  marker defaults to small, dim and temporary.
- **[owner, 2026-12-11] The combat log is an ASCII box** (ADR-log-looks): B with header 1 (`.--[ GENERAL ]--( Combat
  )--.`), no panel behind it; picked over a bare log, a glyph feed and a lit rule, and over a terminal and a titled
  double-rule header.

## Scrapped: do not revive unless the owner raises it

- 2D sprites / pixel art for the characters (2026-11-21).
- Reference footage, pose tracking or mocap fitting for motion (2026-11-26, again 2026-11-27).
- The cinematic last blow (`?lastBlow=`, 2026-11-28).
- The digit slash, the slice, the belt hand, `?combo=e`, the shield, `?plant`, `?poke`, `?slashSoft`, the
  one-piece coat (2026-11-27/28).
- The soft wrist of PR 179 (2026-11-27).
- The low guards i / j / n1 / n4 / p / q / r (2026-11-30 and 12-01); the Shrike outfit (2026-12-01).
- A terminal / screen-filter finish, or a typed lattice ground (2026-11-14).
- Screen grade, dimming or vignettes for a single perfect parry / dodge (2026-11-23).
- The Hauler's drill and beast forms (2026-12-01).
- The wyrm's foreleg IK override `?wyrmArms=b` (elbow held open, the lifted paw straightened; 2026-12-06: "got worse").
- The wyrm's paw paths lifted to the shoulder with the body still `?wyrmPaws=b` (2026-12-06: "still look bad"; the
  paw went over the chest while the body hardly moved).
- The wyrm polish pass's bites' neck, wings' fold and leap arc (`biteNeck`, `wingFold`, `leapArc`; 2026-12-11), and
  its warning smoke: b "doesn't look like natural smoke ... it just scatters"; c (puffs) and d (a column) set aside
  ("we'll worry about it later"; local branch `wp/smoke-scrapped`).
- The clarity pass's other two ideas (2026-12-22, "only do these 2" of four; local branch `claude/boss-clarity-full`): boss and
  hero told apart by light (`?apart=`: the boss lit in his own colours, a dark gap round both, in `b` the scenery dimmed),
  and straight blows that keep the line they had at their glint, so that a step aside dodges them (`?commit=`).

## Tuned on purpose

Numbers a session may be tempted to "clean up". Each was measured or picked; change one only with a
measurement and say so in the PR.

| What | Value | Where | Why |
|---|---|---|---|
| Phase-1 first windup / string gap / cue lead | ≥ 0.7 s / ≥ 0.45 s / ~0.35 s | COMBAT.md, boss tuning | [hard] reaction floors |
| Wen Yao's first blows | ≥ 0.7 s (was 0.42) | the shared pace, `TUNING.pace` | owner's "fix all, Wen Yao too" (ADR-combat-standard) |
| Guard stakes | refill 8/s from 1 s after guarding or attacking stops, stun 1.2-2.4 s, cap 20 %, back at 40, perfect dodge +15 | `rules.js` `GUARD.stakes` | owner's pick to playtest (ADR-guard-stakes) |
| Hero sword | 1.12 m | ADR-sword-b | owner tried it in game |
| Light step stop | 1 m off the hurt surface | ADR-lunge-stop | no face-planting into the boss |
| Parry pushback | 0.2 / 0.3 / 0.95 m (light / last / blue) | `combat/parryWeight.js` `PARRY_WEIGHT_B` | owner picked b from a filmed five-blow string; `deflectPush` 0.16 m is `?parryWeight=0` |
| Grove draw damage | 75 of 160 + knockdown | `sheathed/tuning.js` | owner: half health, not a kill |
| Grove pace meter, P3 `rampMean` | 0.93 over three fights (was 1.01) | `sheathed/tuning.js` | thirty fights: phase 3 asks x1.06 of phase 2 with the bodies, x1.03 before; three cannot show it (ADR-boss-body). More pressure is the owner's call |
| Fairy peak speed | ≤ 2.4 m/s (eased glides) | `player/presence.js` | springs at 6-10 m/s read "too fast" |
| Wyrm bite contact | `biteEarly` 0.06 s | `dragon/tuning.js` | the motion fixes moved bites 100-133 ms early; `integ timing` holds ±85 ms |
| Fight length | ≤ 180 s | `bench.mjs` (every suite's `bench`) | owner: 3-minute fights; why the Saint has 5400 HP and Halcyon 7000 |
| Cost per level | +3 % max | `tests/cost-baseline.json` | 60 fps on every device (ADR-206) |
| Garbage a frame leaves (one Ashfall fight, no picture) | 690 KB (841 with the body Shen Hui is drawn with, counted since 2026-12-25, the baseline not moved) and 471 of the hero's objects, fails over +45 % / +25 % | `tests/garbage-baseline.json`, `ROOM` in `garbage.mjs` | wide on purpose: ordinary changes pass, the one line that brings back a megabyte does not (ADR-206) |
