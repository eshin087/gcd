## 2026-12-06 — The Tripo AI model as the hero, behind ?heroLook=tripo (player/tripo-hero, ADR-tripo-hero)

**Why:** the owner wanted a more detailed hero than the code-built gear and tried models made with Tripo AI. The rigged
model (`docs/art/tripo/gcd.glb`, not in the repo) is cut onto the game's joints by its skin weights and plays its own
walk and run. Eleven review rounds on decide pages shaped it; every fix below was the owner's note or pick.

**What changed (all behind `?heroLook=tripo` unless it says every look):**
- The cut model (`tripoParts.js`, `tripoPartsRaw.js`, built by `scripts/blender/tripo_hero.py`), its gear (`gear/tripo.js`:
  widened build, skirt panels, a cape that bends on the cloth joints, silver boots, trousers in the cloak's grey cloth,
  the cloak's fold shade softer) and its clips (`tripoClip.js`, `?tripoAnim=1`; the run's stop starts from the clip's step).
- The sword hand turned a quarter round the grip (`gripRoll`), the arm following the hand (`tripoElbow`), the game's walk
  when backing off (`tripoBack`).
- Locked on, the hero takes hold E and keeps it on the move (`?stance=lock`, `?moveGuard=0` before; every look).
- Combo A on this look: hit 2 ends fully straight and holds (`armEnd`, `armStraight`), hit 3 is the flip cut from over
  the right shoulder to the left (`hit3`, swings.js `flipCut`; `?hit3=0` the rising slash). A swing may lift the soft
  reach with `open: [u0, u1]` (anim.js).
- The heavy's way in (`?heavyGrip=a`, `?chargeIn=a`; ADR-heavy-entry): the hand takes the grip, the charge rises in one
  motion. Every look.

**Files:** src/entities/player/{gear/tripo.js, tripoClip.js, tripoParts.js, tripoPartsRaw.js, anim.js, swings.js, combos.js,
heavyEntry.js, refStance.js, model.js, player.js}, scripts/blender/, docs/adr/tripo-hero.md, docs/adr/heavy-entry.md.

**Tested by:** `integ hero + world` (HERO*, LOOKS), `duel`, `movecheck`, `glyphcheck`, `changelogcheck`; the Tripo rig is never
built headless, so the film pages (scripts/moves/decide.mjs) held the looks.

**Open:** the model's licence; the 0.9 MB of cut data is imported for every player (a loader would move it out); the
owner's A-pose model and a separate Tripo sword are the next models.
