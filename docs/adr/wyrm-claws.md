## ADR-wyrm-claws — The wyrm's claw blows keyed like an animator's curves, the paw's own shape on the model (2026-12-07)

- **Context:** the owner on `?wyrmPaws=c` (ADR-wyrm-paws: the paw kept under the chest, the body giving the blow its
  height): "it still looks really stiff and unnatural. can you spend time making sure the dragons claw animation and
  attacks look good. do whatever you need to do on the rigging or model as a test". Filmed side-on with the bones
  drawn, `c` (and the blows before it) shared four faults:
  1. the windup eased the paw to one spot by 40 % of it and held it there still for ~0.4 s (a held pose, not a coil);
  2. the elbow cocked out, up and behind, like a wing;
  3. the strike eased in and out evenly (no slow-in to the extreme, no snap through the contact);
  4. the paw a rigid block on the forearm: the GLB paw is one bone (741 vertices, the toes in its front half), and
     footIK only ever pointed it along the drake's own paw, which curls the other way.
  Measured headless (`.moves/jolt.mjs`: the largest frame-to-frame change of a joint's velocity in the root's frame),
  the swipe's forelegs jolted 99 cm/frame² today and 96 on `c`.
- **Decision:** `?wyrmPaws=d` (`clawKeys.js`, `tuningMotion.js WYRM_CLAW`; off until the owner picks):
  1. **Keys, not targets.** Every claw blow is a timeline of keys (`ph` windup / active / recovery, `k` through it)
     played on a monotone cubic spline per channel: the claws' point (`toe`), the claws' direction (`dir`: curled
     back as the paw lifts, snapped forward in the strike), the elbow's side (`pole`), and the body's pitch, roll,
     twist and crouch on their own keys. Keys are in the chest's frame (x mirrored to the striking side), so the
     body carries the paw. The first key is wherever the paw is, so a blow starts from any pose.
  2. **The body leads.** The rake coils (the chest turned toward the paw, sitting back onto the other foreleg), then
     uncoils into the sweep a little before the paw, which swings out wide, crosses the front at full speed with the
     claws snapped forward, and follows through down in front of the chest. The root turns 0.15 rad into the sweep
     and lunges 0.3 on a bell leaning early (12k(1-k)², fastest a third of the way in; no jolt at either end), and the
     body's keys play 0.1 s ahead of the paw's (`lead`): the rig smooths the body ~0.05 s behind its targets, and a
     blind watcher read the first version as "the limb pulls and the body follows" (the paw's peak 1.02 s, the chest's
     and hips' 1.09). Now the pelvis peaks at 0.97 s, the chest moves at 1.00, the turn and the paw at 1.03 (today:
     the chest's turn jumps to its peak in one frame as the strike starts, the paw 0.13 s later). The cock stays in
     front of the shoulder, the elbow low. The strike's first key is a short way from the cock (a strike from rest
     keeps speeding up into the contact), the claws already turning forward: on film, a wider first key made the paw
     rush out and stall (46 -> 15 cm a frame) before the sweep.
  3. **The paw's own shape on the model.** `pose.pawAim` (anim.js) gives the GLB's footIK the claws' direction and
     the elbow's pole each frame, so the paw turns over and the claws lead instead of riding as a block.
  4. **Aimed once, on the blow as drawn.** As the strike starts, the swept path is predicted (keys, twist and the
     root's turn and lunge) and offset so its nearest point to the hero lands within `WYRM_REACH.aim`: the hit
     spheres stay on the drawn paw (COMBAT.md [hard]).
  5. **Landing.** The paw is set down near its stance spot and the wrist eases into the stance over ~0.15 s
     (`pose.pawSoft`, anim.js `pawLanded`): the 65 cm one-frame snap of a plant is gone. Inside a string (the claw
     combo and the flurries) the rake's recovery runs under the next windup, which moves the body (the lunge bite
     sits back, the shoulders rise 1.5 m): the paw falls over 0.14 s onto its stance spot pulled each frame into the
     shoulder's reach, and the body eases into the next windup at the soft rate.
  6. **The white overhead** (`WYRM_CLAW.smash`) the same way: cocked in front under the chest (3.8 m of travel
     against 9.3 today), it comes straight down on the hero's spot and plants on the impact.
  Windups, actives, cues, damage and tells are unchanged.
- **Measured** (headless, `.moves/jolt.mjs`: the worst foreleg joint's frame-to-frame jolt in cm/frame², today →
  `d`): swipe 100 → 62, snap swipe 73 → 52, claw combo 123 → 110, frenzy 133 → 108, sky hammer 235 → 59, cinder
  flurry 146 → 129, wing rend 140 → 82, tail lash 166 → 90, furnace maw 151 → 110; the rending and storm flurries'
  worst frame (~150 - 170, in their blue scythe and lunge bite, not keyed) is about the same. The swipe's worst is now
  its elbow on the strike's first frame (the root's turn starts accelerating at once, 12k(1-k)² having a slope at
  k = 0); before the body's lead it was 39. The chest moves more, by design (the body leads): its worst jolt 12 → 19
  on the swipe, 24 → 54 on the sky hammer's impact. Filmed, the swipe's paw has 3 frame-to-frame spikes over 15 cm
  after its start against today's 9. The hits at eight hero positions around the wyrm are the same as today's.
- **`d` turned down, `e` (2026-12-07).** The owner on `d`'s swipe: "the claw hand area is bending down unnaturally. the
  bending of the arm pieces needs to be only [where the] arrows are pointed for the joints" (their marks on the model:
  the shoulder, the elbow, the wrist) "... the original dragon attacks look pretty good ... it needs to look like normal
  arm movements". Measured on the GLB's bones against its own rest pose (each joint's local turn split into its bend
  about the rest hinge, its twist about the parent bone and the rest), `d`'s swipe bent the wrist up to 157 degrees off
  the forearm's line and twisted it 88 (the paw folded back under itself, claws down the whole windup) and bent the
  elbow 91 degrees sideways; the blows the owner called natural (the leap and quake stomps, the pounce) keep the wrist
  within ~40 degrees of the forearm's line (bend -39 .. 6, twist <= 48) and the elbow's sideways bend under 34. `pawAim`
  turned the paw to the keyed claws' direction against its forearm, and pulled the elbow to the drake's elbow side.
  `?wyrmPaws=e` plays `d`'s keys (the paw's path, the body's lead, the aim, the landing) with `pawAim` off: the paw in
  line with its forearm while lifted and flat when planted, the model's own elbow side, as every other paw blow. The
  drake's own arm (the hit spheres, and the wrist the model's IK reaches for) is solved to the claws with the hand in
  line with the forearm (`pose.pawLine`, anim.js), easing into full reach: a free paw otherwise hangs straight under its
  wrist, which put the swipe's far-out wrist past the arm's reach and snapped the arm straight (42 cm in a frame on
  film, the swipe's elbow jolt 57; in line, 30). Its
  swipe: the wrist bend -20 .. 2, twist <= 21, line <= 32 degrees; the elbow's sideways bend <= 29; the claw combo and
  the overhead in the same ranges (the overhead's paw lands flat with its forearm leaning, 60 - 69 degrees, for a
  frame). Its hits are today's at the 24 positions. The drake's foreleg jolts (today → `e`): swipe 100 → 32, snap
  swipe 73 → 39, claw combo 123 → 89, frenzy 133 → 108, sky hammer 235 → 50, cinder flurry 146 → 129, wing rend
  140 → 82, tail lash 166 → 90, furnace maw 151 → 73 (the rending and storm flurries' worst, their untouched blue
  scythe and lunge bite, the same).
- **`e` stiff, `f` the swat (2026-12-07).** The owner on `e`: "much better. the arm is too stiff and make it like look
  its going to swat a fly and do a sideways swipe and hit the ground naturally. right now it looks like its hitting the
  air with no impact and weight and doesn't look like a swipe". Probed headless (the paw in the chest's frame and the
  world, frame by frame), `e`'s paw crossed the front 0.4 - 0.9 m off the ground, skimmed it for two frames at 0.97 s,
  rose again and only landed at 1.35 s, after the strike: no contact. `?wyrmPaws=f` (`WYRM_CLAW.swat`, played in the
  rake's place; `e`'s arm otherwise):
  1. **A swat's cock.** The paw lifts out to its own side and is cocked out wide in front of the shoulder (2.55 out
     against `e`'s 1.7), the elbow folded (1.65 from the shoulder against a reach of 2.7), the paw cocked back on its
     wrist (`curl`, 0.6 rad at most: the GLB's paw turned about its wrist's hinge while it is lifted, `pose.pawCurl`,
     glbModel.js footIK; on the model's bones the wrist's bend reaches -23 degrees at the cock, -37 .. 0 through the
     swipe, inside the -39 .. 6 of the stomps and the pounce; the other way, +23, folded the paw back under itself as
     on `d`), the chest coiled toward it.
  2. **Across and into the ground.** The strike swings the paw out and across the front, speeding up, the elbow
     opening and the wrist opening flat, and the plant key is IN the strike (`plantPh` 'a', 0.72 of it): the paw meets
     the ground at speed (the key's incoming speed kept), 4.5 m across from the cock, and the claws drag on 0.35 the
     way they were going over 0.1 s, slowing, before they plant (`slap`). The slap point is kept within the leg's reach
     of the ground as it comes down (the aim and the body's drop put it past, and the paw jumped 1.4 m in a frame onto
     its reach as it touched): as the aim is taken the slap key alone is pulled into the reach of the shoulder as it
     will be at the slap (`slapW`; `slap.shY`, `clampPaw`'s `shY`), so the sweep still crosses where it is aimed and
     curves down onto ground it reaches; and when the hero stands past that reach the body lunges on after the paw, by at
     most `lungeFar` (0.75 m). Taken with the cocked shoulder, raised past the arm's length, the reach was nil: the slap
     was pulled 4.5 m short and the swipe missed at seven of eight spots; pulling the whole sweep back, the combo's
     second blow crossed 2.6 - 2.9 m from a hero the first had knocked back (today's rake 1.5) and missed at four.
  3. **Weight.** The body's drop is keyed onto the slap (`lead` 0.05: with `e`'s 0.1 s lead and its drop keyed through
     the strike, the chest fell 1.7 m before the paw was down, the ground met the paw out wide half way through the
     sweep), sinks on past it (the crouch's overshoot) and settles; the paw is held there under the weight 0.3 s
     (`pose.pawHold`: the gait locks the planted forepaw; it lands a stride from its home and the gait stepped it home
     on the next frame), then the gait steps it home.
  4. **Impact.** At the slap (attacks.js `clawSlap`): dust off the claws, the step's thud, a 0.1 camera shake (the
     overhead smash's is 0.22), and the three claws' gash along the drag (`world.groundBlow` 'cut', 3 claws).
  5. **In a string** (the claw combo, the flurries) the next windup sits the body back and lifts the shoulders: a paw
     left planted out front ran out of reach, hung in the air and jumped 0.6 m onto its clamped spot; drawn back home
     in a keyed step, its home itself left the reach and the plant still jumped 0.75 m. There it slaps nearer its home
     (`chainAt`), drags 0.2 over 0.05 s so it is planted inside the strike while the body is still down on it, is not
     held, and the gait steps it home at once (0.17 s, under 0.22 m a frame).
  Windups, actives, cues and damage are unchanged; the hits at the 24 positions are today's. The foreleg jolts (today
  → `e` → `f`): swipe 100 → 32 → 56 (`f`'s worst is the slap's stop in the ground, by design), snap swipe 73 → 39 →
  69, claw combo 123 → 89 → 84, frenzy 133 → 108 → 108, cinder flurry 146 → 129 → 129, wing rend 140 → 82 → 91,
  tail lash 166 → 90 → 93, furnace maw 151 → 73 → 99; the rending and storm flurries' worst (their blue scythe and
  lunge bite) the same. The elbow's sideways bend stays under 28 degrees.
- **`f`: no trail, the paw palm up (2026-12-07).** The owner on `f`: "get rid of the animation trail effects showing
  the arm motion. this is getting better but the dragon claw direction and angle opening up the wrong way. the paw
  bottom needs to be showing when it lifts its paw for both left and right attacks".
  1. Under `f` the swat draws no claw trail (attacks.js `swipeHit`, `clawsSwat()`); every other blow keeps its own.
  2. Measured on the GLB's bones, the cocked paw's pad faced straight out to the side and a little down (out 0.93,
     down 0.31, on both paws), and the game's camera looks down at 58 degrees from the south: it saw the back of the
     paw, the claws pointing away from the hero. Now the lifted paw is turned palm up: the forearm and the paw roll
     about the forearm (glbModel.js footIK, `PAD_TURN`), 90 degrees at most, half as the forearm's roll and half at
     the wrist (the twist peaks at 43 degrees at the wrist and 45 at the elbow; the stomps' wrist goes to 48), aimed
     60 degrees above the level line toward the hero, by a keyed weight (`sole` in `WYRM_CLAW.swat`'s keys,
     `pose.pawSole`: from the lift, full at the cock, gone by the slap, which lands flat as before) and by how far
     the paw is up. At the cock the pad faces up (0.76 on each paw, from -0.33) and shows to the camera (0.43, from
     -0.76), and the claws point at the hero (0.62, from 0.30). It turns one way round only, palm up, the right paw
     mirrored: the shorter way round flipped from palm down toward the hero to palm up in 0.1 s as the forearm rose.
     `?wyrmPad=0` gives the paw as the owner first saw `f`. The hit spheres do not move (the GLB only).
  3. **Palm up turned down (2026-12-07): "no its doing it the opposite way"** (both items). The roll now goes the
     other way round, the pad turned toward the hero himself (2 m above his feet): at the cock it faces him 0.70 (from
     -0.15; down 0.86, the hero being below the raised paw), the claws still toward him; the wrist twists 43 degrees,
     the elbow 47, mirrored on both paws. Palm up stays behind `?wyrmPad=up`. Rolled this way the aim swung 38 degrees
     and back in three frames as the paw swept past the hero in the strike (a pop at the wrist): the turn is eased
     (`PAD_TURN.rate` 8/s) and its weight keyed out sooner in the strike (`sole` 0.6 at 0.3 of it, 0.1 at 0.55): now
     at most 5 degrees a frame.
- **Picked (2026-12-07).** The claw combo with the pad rolled toward the hero: "Yes, keep it"; asked whether that
  makes `f` the default for both moves (the swipe and the combo share the swat): "Yes, ship both". `f` is the default
  (pawTells.js `PAWS_MODE`, the Lab row's pick): the claw swipes are the swat, the white overhead `e`'s keys.
  As the default it met the timing tests, and the white overhead failed them: its paw came down in front of the chest
  from a third of the way into the strike and met the hero 0.13 - 0.17 s before its cue (integ `pawtells`, `timing`'s
  sky hammer). The strike's middle key (`smash`) now comes later and higher (k 0.7, the paw 0.6 under the chest, was
  0.4 and 1.25): it lands 0.05 s before the cue's lead, within the tests' 85 ms.
  Three seeded checks then landed just over their bars. The wyrm's attack rate is unchanged (~50 cues a minute in the
  whiff meter with the old claws, the swat, and the swat without its extra lunge `lungeFar`); only the melee share falls
  (393 / 336 / 365 blows), so the lunge stays. The owner's call (2026-12-07), raise the bars:
  - integ `pressure`, P1's mean longest gap 5.5 -> 6.0 s (tuning.js `pressure.meter.maxGap`): 5.64 s (4.94, 6.20,
    5.78) against main's 5.15, every seed inside main's own five-seed spread (4.40 - 6.40);
  - whiff's share 4 -> 5 % (`WHIFF_BAR`): cinderwood 2 air blows of 47 (the pivot lash, as on main, and a storm
    flurry); its long meter 3.3 %, the old claws 2.5 %;
  - integ `broodbusy` plays the claws as before (`setPawsMode('0')`, as it already turns off `wyrmFix`, `wyrmNeck` and
    the fire ground): the furnace maw opens on two claws, and the swat moved its scripted spell a frame and lost the one
    late cue the scenario is about.
- **Consequences:** `?wyrmPaws=f` is the default; `?wyrmPaws=0` keeps the blows before; `c`, `d` and `e` stay behind the switch, `?wyrmPad=up|0` the paw's other rolls. The scythe (blue
  overhead), the uppercut, the stomps, the pounce and the jab are unchanged. Rejected on the way: planting the paw
  far out where the strike ended (the gait stepped it straight home); a paw keyed under the floor while the body
  dropped (it skated); the twist's sign backwards (no cross-body sweep in the root's frame); a cock with the paw
  lifted beside the body ("a dog lifting its leg"); in a string, planting at the strike's end point or under the
  hover (the next windup's sit-back pulled the plant 3 - 6 m in a frame).
