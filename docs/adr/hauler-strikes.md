## ADR-hauler-strikes — Every transformation is a quick strike; the driller out, a motorcycle, a cruise missile and a sports car in (2026-12-01)

- **Context:** the owner, after playing the Interchange: "the boss transforms way too often and the transformation
  has a lot of down time. lets get rid of the digging transformation. i want all his transformation moments to be
  more of a quick epic attack" (the jet as the example: change quickly, fly over the hero firing missiles, land not
  far from him and be back in the fight at once), and new forms to replace the drill, all quick, all looking good.
  Asked, they picked a motorcycle, a cruise missile and a sports car (of four), a strike every 6 - 8 s, and a short
  opening (~0.5 s) as it lands back in the robot.
- **Found:** 7 of its 12 moves were forms; each folded in at 0.7 - 0.8 s, ran a long middle (a battery's crawl, its
  aim, its lids) and folded out at 0.7 - 1.0 s, and the robot's moves chained straight into the next form.
- **Decision:**
  - **A STRIKE** (`def.strike`, boss.js "the strikes"): it folds ON THE MOVE (`foldIn` ~0.4 s: the clip played that
    fast, `_rateFor`), makes one pass, and folds back into the robot as it lands or slides out of the pass
    (`foldOut` 0.5 s: `open`, the opening). A strike runs on real time (its move rate is 1). 1.3 - 2.4 s from its
    tell to standing.
  - **The pace** (`TUNING.strike`): a strike every 6 - 8 s from one's start to the next (3 s into the fight the
    first); the robot fights between them (its fists, the arm cannon, the missile rain). `_choose` picks from the
    strikes when one is due and in range, else the robot's moves.
  - **The eight strikes:** HIGHWAY (the truck rams through and rears up into the robot), CONVOY (the truck drives
    past: roof guns, then a missile volley out of the housings), BIG SHOT (the tank: one huge shell, two in the
    last phase; the recoil kicks it back up), ROTOR SALVO (the helicopter: a ring of rockets round the hero, then it
    drops out of the air onto him in a stomp), SKYFALL (the jet: a low pass dropping a string of bombs, it lands a
    little past him), ROAD RASH (the motorcycle: a drift whips its tail through him, a wheelie up into the robot),
    CRUISE MISSILE (it launches out of sight and plunges nose first onto him, unfolding in the crater), DRIFT KING
    (the sports car drifts a ring of fire round him, then cuts in through him and handbrake-turns up).
  - **The new forms** (fold.js BIKE / MISSILE / CAR and their folds both ways): the bike's pelvis is its front axle
    (its two hub wheels one fat tyre), the legs its frame to the shins' wheels, the torso leaning back over them,
    the arms its forks; the missile is the robot rigid and upright, the heel thrusters its nozzles, the jet's nose
    cone over the sunk head, the calves' fins out; the car is the truck's chassis with the torso lying back low as the
    cabin and the bumper out. The bike leans and pulls its wheelie through `pitch` / `bank`; the missile falls turned
    over (`pitch` PI, its root riding its length above the tip).
  - **The driller is gone** (its pose, its folds, its bit, its battery and its undermining).
  - **Fair blows:** every blow red but the drive-by's rounds; each cued FLASH s before it lands (a flight never
    shorter than the cue's lead; a ram's contact waits for its cue's full lead); a shot the cover ends before its cue
    has led it fully blows up on the cover harmless to the hero; the first blow of a strike >= 0.82 s after its tell.
    A ram ends a beat after contact (`after`), so its body does not shove the hero along.
- **Consequences:** measured over every strike in phases 1 and 3 with the hero 9, 14 and 20 m off: all cues >= 0.35 s
  (a rocket that met a car on its way in excepted: harmless), strikes 1.2 - 2.4 s, the opening 0.5 - 0.8 s. Filmed
  at the game camera on the Interchange and close on the training stage. Open: the owner's verdict on the forms'
  looks and the folds' speed; sounds for the new forms.
