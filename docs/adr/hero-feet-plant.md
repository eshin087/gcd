## ADR-hero-feet-plant — The hero's feet grip the ground through his fight moves, behind `?feetPlant=` (2026-12-02)

**Context.** On 2026-12-02 the owner studied a reference game and picked "feet that grip the ground" among the
mechanics to bring into gcd: a foot the clip has down is pinned in the world; when the spot it should be on drifts
past a small reach it takes a quick arced step, one foot at a time; fast lunging feet fly with the move; a pushed-
back body makes the feet skid. In the hero's animator the walking planner (`anim.js _feet`) already does this for
the walking clips (the run, the guard, the parry, the charge, the heal), and `_feetClip` does it for a duelist's
moves that ask for it (`def.steps`). The hero's other clips (the attack, the bounce off a guard, the flinch, the
guard break, the Long Second, the blade lock) leave the feet as the clip's MODEL-space targets, so they slide with the
root. Measured with the move recorder (low feet's ground travel, frame by frame): straight cuts barely slide (his
footwork already holds the feet: ~0.05 m a hit); a combo whose aim swings 70° before each hit slides 0.24 m over its
five hits, a cut out of a run 0.09 m.

**Decision.** `src/entities/player/feetPlant.js`, the hero only, `?feetPlant=0|a`, default `a` (the owner picked it on film, 2026-12-02; `?feetPlant=0` is the old way). In `a`, in those clips (`PLANT_KEYS`), the planner `_feetClip` runs for duelists is run for the hero with its
own numbers (`FEET_PLANT.a`): a planted foot stays where it stands in the world; drifted more than 0.12 m (a turn
counts 0.22 m per rad) it takes a quick arced step (0.07-0.16 s, rising 3.5-12 cm), the further foot first, one at a
time; past 0.45 m it is pulled along; a foot the clip lifts more than 3 cm is the clip's, eased off its spot over
0.06 s, planted again where it comes down; a root carried faster than 5.5 m/s (a lunge, a dash) takes the feet with
it (the clip's footwork means those); knocked back faster than 0.8 m/s the planted feet skid with the body, as the
walking planner's do. Shares the per-foot state with the walking planner, so the walk takes over where it left the
feet. One hook in `anim.js _feet`.
Kept: the guard's feet (the owner's pick `?guardFeet=a`, the guard is a walking clip, untouched), the run cycle, the
roll (its own keyed feet: ADR-roll-run, ADR-roll-knee, ADR-roll-turn; and another session's work), the flurry and the plunge, and the lunge's own
toe drag (`lungeFeet`: the rear toe dragged behind a long step-in is a designed look; most of what slide is left in
the cuts is that drag).

**Results.** The turning combo's low-foot travel 0.24 → 0.17 m (the flat backhand's 0.051 → 0.005, the rising
slash's turn now re-steps), the cut out of a run 0.09 → 0.06 m, the move checks' `slide` for the turning combo 0.32 →
0.25; no pop or knee metric worse.

**Consequences.** On by default since 2026-12-02, the owner picked it on film. Headless suites stay on `0`
(`GCD_FEETPLANT=a` for a before / after). Guarded by `node tests/integration/integ.mjs . feetplant`.
