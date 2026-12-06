## ADR-wyrm-glb — The Cinder Wyrm is the owner's own GLB model, in its own texture (2026-12-05)

- **Context:** the owner brought a rigged, textured model of the wyrm (`docs/art/tripo/`, made in Tripo) and asked
  to try it in place of the procedural drake. Of the two ways to draw it, it in its own texture (`tex`) or it in the
  wyrm's letters (`tripo`), they picked the texture ("looks way better"), then decided: "go with the new dragon with
  own texture to replace the old dragon model ... polished for all the attacks and animations". The export has five
  tail bones, no jaw, a hand of two bones holding each whole wing, and a skull split across two bones.
- **Decision:**
  - The drake's rig stays the wyrm: its AI, tells, hit spheres and effects read `rig.pt` as before. The GLB
    (`assets/models/wyrm-tripo.glb`) is a skinned mesh retargeted onto the drake's joints every drawn frame
    (`dragon/glbModel.js`, `attachWyrmGlb`); the drake's own meshes are hidden. `?wyrmModel=0` draws the drake,
    `?wyrmModel=tripo` the GLB in the wyrm's letters. The headless suites (no `location`) build the drake, so the
    seeded sims do not move. If the file fails to load, the drake stays drawn.
  - Bones the export lacks are added at load and the mesh re-skinned onto them: a 12-bone tail (`reskinTail`), a
    lower jaw split from the skull along the mouth's slit by surface distance (`reskinJaw`), and four finger bones
    per wing fanned over the membrane's spread from the wrist (`reskinWing`).
  - Every visible point that the fight reads sits where the drake's does ([hard] the hitbox matches the visual): the
    mouth on `pt.mouth` (the fire, the bite and the roar come from it; the neck stretches to put it there), each
    finger reaching the drake's finger tip (aimed and stretched along itself), the feet by IK on the drake's claws,
    the spine, tail and upper legs stretched to the drake's lengths, the eyes' glints on the model's painted eyes.
  - The tail springs as a whip: each bone toward the drake's bend from the bone before it, laid on where that bone
    has got to (`TAIL.couple`), held within `TAIL.maxDev` of the drake's own direction so the tail's hit spheres stay
    on it (tip within ~2.3 m through the tail lash; independent springs drifted up to 5.6 m). A slow wave runs down it
    (`SWAY`), as much as the drake's `tailWave` asks: 0 in the tail attacks, asleep and dead. `?wyrmTail=0` follows
    the drake's tail stiffly. While a beat strikes with the tail it follows the drake's closely (`TAIL.weapon`: the
    owner saw the lash's tail lag and curve off the attack).
  - The fire leaves from the middle of the open mouth, a little inside the tip (`FIRE`; `fx.mouthShift`, visual only:
    the hit cones keep `pt.mouth`), not from the lip line at the snout's tip, where it read as coming from the nose.
  - The wings keep apart: the drake's beat crosses its wings over its back (a buffet's windup), so each GLB wing's
    elbow, wrist and finger tips ease to stay out on their own side (`keepSide`, `WING.keep`). That moves a wing off its
    hit spheres only over the back at the top of the beat (the windup, the downstroke's first frames), where no hero
    stands; out at its side, where it strikes, the clamp does nothing.
  - Two changes to the wyrm itself (the drake's too), asked for in the review: its tail strikes lay the tail out
    almost straight (`TAIL_STRIKE` in `rig/anim.js`: the curl and hook out of the rest shape and a tight bend limit on
    the v0.4 solve, which folded the tail under the body as a spin stopped). The straight tail meets the hero sooner,
    so the jab's, sweep's and whip's flashes come `TUNING.tailStrikeFlash` (0.06 s) earlier, and what it sweeps
    through breaks as it passes (`tailWorld`, `TUNING.world.tailStrike`). How stiff that tail is: `?tailGive=a|b|c`
    (`tailGive.js`: the strike's springs, a bend limit growing toward the tip, the GLB's tail spring; `b`, the owner's
    pick 2026-12-06) to keep each blow on its
    flash + lead: a timing change, not only a look. How it comes to rest: `TAIL_STRIKE.settle` damps it once nothing
    drives it, so it stops instead of wiggling on (`tailGive.js` `TAIL_SETTLES`, `?tailSettle=a|b|dead|0`). `?tailStrike=0` the solve and flashes before, which the headless
    suites keep (`GCD_TAIL_STRIKE=1` runs them on the new one). And the wing buffet's
    downstroke rumbles and cracks the floor where it lands (`WING_GROUND`: shake, a shock ring, `slam` and `cut`
    floor marks; no damage of its own).
  - The tells the drake's materials showed are on the GLB's material (`texLook`, driven by `Dragon._applyMaterials`):
    the red / black tell, the hit flash, the death's dissolve, the throat charge rising along the chest-to-mouth line
    (`Dragon.heatLine`), and the fire inside: veins between the scales of the chest, belly, throat and tail's
    underside glow with `uGlow`, a smoulder in phase 1 brightening to death (`EMBER`; the texture paints few embers).
  - The model reads its texture through an `<img>` (`TextureLoader`), not a `blob:` fetch, so the built page's
    `connect-src 'self'` (ADR-310) stays as it is.
- **Consequences:** the wyrm's look is now the model's: STYLE.md's "house style" still points at the drake's look
  for other new art until the owner says otherwise. 2 MB more for the page to load (the GLB), one skinned mesh of
  ~10 k triangles and 62 bones instead of the drake's parts. The model's licence is the owner's to confirm before a sale (Tripo's
  terms depend on the plan it was made on). Open: the GLB's own snout tip sits ~0.8 m ahead of `pt.snout` (the bite's
  sphere covers it); its fingers are straight rays where the drake's bend at a knuckle.
