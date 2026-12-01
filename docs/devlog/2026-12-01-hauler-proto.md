## 2026-12-01 — The Hauler: a robot that folds into a truck, a prototype (`enemies/transformer-proto`, ADR-hauler-proto)

The owner wants to replace bosses #2 and #3 and asked for a transforming robot ("a somewhat big robot looking
transformer ... transform into vehicles and jetplanes"). Before any fight is built, this answers the one
question that decides the idea: does the fold look good enough in this engine and this look. **Built (dev only,
`?hauler`, e.g. `?level=ash&hauler`; `?hauler=hold` folds / unfolds on T):**
- `enemies/hauler/parts.js`: hard-surface pieces (chamfered boxes, wedges, wheels with tread and lugs) with
  `aGUV`, eight art sources through the wyrm's path (FLAG.ART): gunmetal, oxide amber paint, dark frame, steel,
  smoked glass, tyres, warm lamps, red tail lamps. The chamfers print as bright rims: it reads as machined metal.
- `enemies/hauler/fold.js`: the two shapes as joint values (robot ~8.6 m; a cab-over tractor ~6.4 m: the chest is
  the cab and its windows the windscreen, the pelvis the front axle and bumper, the legs swing back into the
  chassis on the calves' wheels, the arms run down the cab and back along the deck, the back plates drop into a
  flatbed whose extension slides out) and the fold as keyed tracks with overshoots (Hermite through the keys).
  Robot → truck 2.05 s (crouch, hop, the legs thrown back with the knees tucked, the head sinks into the chest,
  a landing on the front wheels with a squash); truck → robot 2.1 s, its own move (the cab rears up, the legs
  plant, the deck folds up, the arms unfold, the head comes up last and the visor lights).
- `enemies/hauler/hauler.js`: the rig (rigid batch: one draw call per material, a shadow caster), the pose
  blend, wheels that roll with the ground speed, a sprung lean on braking, the idle breath and the engine's
  shiver, beats for the show (land, plant); the robot leans back and is drawn 10 % taller at the game camera
  (the fox spirit's and the landmarks' rule), the truck lies flat.
- `dev/haulerShow.js` + two guarded lines in `main.js`: the loop beside the hero in the Ashfall courtyard (the
  disciple hidden, never woken): stand, fold, a loop round the courtyard with dust behind the wheels, then it comes
  at the hero, brakes and unfolds while still sliding; floor marks and camera shake on the landing and the plant.

**Filmed** (headless Edge, 30 fps): the game camera over the whole loop, a close side camera on the fold and the
unfold (real time and half speed), turnarounds of both shapes. Glyph, page and serve checks pass; the build passes.

**Open:** not the owner's pick yet (the films go to them first). The jet and other forms, the fight itself (moves,
tells, hurt spheres, colliders, destruction, sounds), its own arena, and the robot's walk are not started. Seen and
left: the robot's back-lean shows from a low side camera (it is for the game camera only); at the game camera the
robot reads mostly by its shoulders, head and stacks.

**Later the same night: v2.** The owner: "this is looking good. make the transformer a bit smaller, this is way too big,
and make the vehicles look cool", then the jet and anything else for the morning. **Smaller:** the body is drawn at
`HAULER_SCALE` 0.7 (the robot ~6 m, the truck ~4.5 m long). **The truck:** fenders over the front wheels, mudguards
over the rear pair, chrome fuel tanks on the forearms, mirrors, a roof deflector, a wider bumper with turn signals;
the stacks smoke in the fire field's smoke while it drives. **The jet** (`TO_JET` 1.9 s, `JET_TO_ROBOT` 2.0 s): a
third set of joint values on the same tree; the robot leaps and pitches into a dive, the legs become the engines and
the feet the nozzles, the back plates swing out as the wings, a nose cone carried down the back flips over the sunk
head, tail fins rise off the calves, the wheels tuck in; the afterburners are fire-field heat out of the nozzles. The
fold drives the altitude (`lift` keys; the landing scales them by the height it starts at); the show flies a
racetrack over the courtyard with banking and lands it where it took off, a crouch landing with a floor mark.
**Options:** `?haulerPaint=amber|crimson|steel`, `?haulerJet=a|b` (swept / long and straight). The structure:
a stage group (position, the robot's lean) over a body group (heading, the jet's attitude, the scale); `play(name)`
starts any fold from its form. Filmed: the full loop at the game camera, the jet and the truck close up, turnarounds
of the three forms, the options sheet; all in `.claude/hauler-review/` with a README and a first fight idea.
**Open:** crimson reads close to the famous red truck robot (said in the README); the jet never sits on the ground; a
third vehicle, the fight and its arena are not started.

**The next morning: v3.** The owner: "make him more smaller and do the 3rd vehicle next". **Smaller:** `HAULER_SCALE`
0.5 (the robot ~4.6 m, about 2.5 times the hero), any other with `?haulerSize=`. **The tank** (`TO_TANK` 2.3 s,
`TANK_TO_ROBOT` 2.3 s): the truck's chassis spread wider, the cab slid back and sunk in as the turret, the back
plates down the flanks as the tracks' sides (their inner faces now carry cross ribs: the track shoes, and the
truck's ribbed deck), the arms laid back along the turret, the nose cone on its rear deck, the front wheels tucked
into their fenders, and last the exhaust stacks (now joints of their own) rise, tip over the shoulders and drop
level as a twin cannon. `turret` turns the waist (the skirts are turned back so they stay on the hull), `fire(i)`
recoils a barrel and rocks the hull, the wheels on each side roll with the turn (it pivots on the spot). The show
adds a tank leg to the loop (truck, jet, tank): a roll forward, a pivot, the turret onto a mark, two shots (a
muzzle flash, a tracer, `world.impact` with fire where it lands: the floor marks, chars and burns), turret home,
reverse home, unfold. Keys in hold mode: K the tank, F fire. Filmed: the tank close and at the game camera, its
turnaround, v2's size against v3's beside the hero (`.claude/hauler-review/`). **Open:** the turret keeps the
cab's windows to the front (a reversed turret is the alternative offered); no sound yet; the fight is not started.

**Then v4.** The owner: "little bit smaller and another form". **Smaller:** `HAULER_SCALE` 0.43 (~4 m, about twice
the hero). **The helicopter** (`TO_HELI` 2.5 s, `HELI_TO_ROBOT` 2.75 s): laid face-down as the jet, the legs pressed
into a tail boom (fins up, every wheel pulled in), the back plates turned flat across the back as the main rotor's two
blades round `ROTOR_HUB` (their root bosses meet as the hub), the arms straight out as stub wings with the forearms
bent forward as rocket pods, the cockpit over the head, the stacks under the chest as a chin gun. The rotor is the
turret's trick again: the blades are turned round the hub in the waist's frame each frame; it spins up from the clip's
`rotor` time and, out of it, runs down on an eased curve to the next whole turn by `rotorStop`, so the blades fold back
square. The show adds a helicopter leg (take off, fly out, a six-rocket salvo down a line of the floor with
`world.impact` at each, a pedal turn, fly home, land) and downwash dust while it is low; keys H / R in hold mode.
Filmed: the leg at the game camera and close, the turnaround, v3's size against v4's. **Open:** at the game camera the
spinning rotor reads as a flickering cross (no blur); the close film's camera does not follow the height.

**Then the beast, turned down, and v6.** The owner asked for a fifth form; a beast on all fours (a robot hound with a
trot, a roar and a pounce) was built and filmed, and the owner: "i dont like this beast form. do another form". It was
reverted whole. **The drill** (`TO_DRILL` 2.3 s, `DRILL_TO_ROBOT` 2.2 s) took its place: the truck's start, then the
body pitches forward and lies down on the leg-tracks, the arms back along its flanks, the stacks swung back as exhausts,
and a new part, the drill bit (a steel cone, three spiral flutes, a collar, on its own joint), kept small inside the
abdomen and chest in every other form, slides out of the neck and grows to size. It spins (`spin` in the fold; down in
the fold out). The drill alone may go below the floor (`alt < 0`). The show adds a drill leg: drive off, dive nose-first
(a floor mark, dust, chunks), tunnel toward the hero (a 'dash' mark every 0.7 m, dirt spat up over it, a rumble), burst
up beside him (`world.impact`, a crater, chunks), arc and slam down, drive home, stand; key D in hold mode. **Open:**
underground it has no sound yet; the tunnel's steering is a simple chase (it can swing wide before it surfaces).

**Then the fight (ADR-hauler-fight).** The owner: "Start the fight". `?boss=hauler` puts the Hauler in the loaded level's
boss slot (main.js; `enemies/hauler/level.js` swaps the boss and its lines; e.g. `?level=ash&boss=hauler`). New:
`boss.js` (`HaulerBoss`: the boss slot's surface, a small brain, eight moves), `tuning.js` (the numbers: 2600 hp, phases
at 62 % and 30 %, posture 300 / 340 / 380, the moves' timings, tells, reach and damage), `moves.js` (the attack poses:
keyed offsets over the robot, `Hauler.doAct`; a haymaker, a jab-and-hammer, a stomp, the waking, a recoil, the break,
the fall), `fx.js` (dust, chunks, blasts, the shells and rockets in flight, the engines). hauler.js gained `doAct`, a
robot walk (legs, arms, bob), the fists' points and `hurtPoints` (spheres on the joints, in every form). Phase 1: the
fists and the truck's charge; phase 2 + the tank's barrels and the drill's undermining; phase 3 + the helicopter's
salvo and the jet's dive. The fold back into the robot is the opening (x1.5 damage). **Checked headless:** every move
runs to its end and lands its blow; every cue comes 0.33 - 0.36 s before its impact; the hero's real sword swings hit
it (nine swings, 328 damage), a parry of the haymaker is a parry (posture), a held guard blocks the combo; 90 s with
the AI on against a standing hero: no error, no NaN, it uses all eight moves by phase, keeps to its circle on the
floor, and beating it down reaches the victory screen. **Open:** sounds; its own arena and a cost-budget row; an
integration suite; the numbers want a playtest (damage, cooldowns, how often it transforms).

**The fight, second pass.** The owner: "the combat is too slow. make the boss faster, make it have more than just melee
attacks and have it use guns and missiles from its arsenal. dont make a phase only have a certain transformation".
**Faster:** a move's clock runs `TUNING.rate` [1.18, 1.3, 1.42] x real time by phase (its poses play at that rate:
`Hauler.doAct(def, rate)`), the folds at `foldRate` [1.6, 1.8, 2.0] (`Hauler.clipRate`; the rotor's run-down is
timed in real time), it walks at 4.2 m/s, pauses 0.2 / 0.12 / 0.05 s between moves and chains straight into the next
one 30 / 50 / 70 % of the time, never the same move twice running; the fists' follow-throughs are shorter (haymaker
1.75 -> 1.4 s). The floors hold: the haymaker's windup is 0.72 s in phase 1, the combo's hits 0.46 s apart in phase
3, every cue 0.33 - 0.37 s before its impact (measured per projectile; the truck's 0.56: it is cued from its top
speed, early, never late). **Its arsenal:** the Arm Cannon (the right arm up, the fist slid back into the forearm, six
rounds: white, a light parry, a plain dodge), the Missile Rain (it braces, the back plates open, eight missiles go up
out of the stacks and fall round the hero: red, each cued in its fall), the tank fires three shells, the helicopter
eight rockets, and the jet now flies out, turns and makes a strafing pass (its guns walked along the floor through
the hero, red) before it turns again and dives. **Every move in every phase:** `weight` is per phase (the fists heavier
early, the forms later). New: `fx.launch(kind, from, to, { speed | T, arc, lead, onCue, onLand })` (bullets, shells,
rockets, missiles), a held attack pose fades out over 0.22 s when it is let go. Against a bot hero that closes in,
parries and dodges: 21 moves in 90 s, every form in every phase. Film: `.claude/hauler-review/v8-faster-fight-game-camera.mp4`.

**The fight, third pass.** The owner: "still too slow. i want this game to be fast paced action". The folds now play at
2.6 / 2.9 / 3.2 x (a transformation ~0.7 s), a move's clock at 1.2 / 1.6 / 1.85 x (phase 1 stays at the 0.7 s floor for
the first melee windup; the later phases go under it, which COMBAT.md allows), it chains into its next move 75 / 90 /
100 % of the time with no pause, and past 6.5 m it skates in on thrusters in its feet at 11 m/s (crouched, heat off the
heels; `Hauler.skate`) instead of walking. The fists' follow-throughs are shorter again (haymaker 1.15 s of move
time), the combo's hammer moved to 0.85 s after the jab (0.46 s at phase 3: over the string floor), the tank fires its
three shells 0.42 apart (each waits for its own cue's lead in real time), the drill digs at 15 m/s and comes up under
the hero after 1.8 s at most, the truck runs at 22 m/s, the jet's pass at 20, the cannon fires eight rounds 0.1 apart
(slower rounds at close range so every one is cued 0.35 s ahead). Projectile cues carry a frame's margin. Measured:
every cue 0.33 - 0.47 s before its impact at phases 1 and 3; against the bot 26 moves in 90 s (21 before, 14 the first
time). Film: `.claude/hauler-review/v9-fast-fight-game-camera.mp4`.
