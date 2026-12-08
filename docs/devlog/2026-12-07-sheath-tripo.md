## 2026-12-07 — Lu Wusheng on his Tripo model and sword (claude/tripo-wusheng-6cc47b, ADR-sheath-tripo)

**Why:** the owner had a rigged Tripo model of Lu Wusheng made (`docs/art/tripo/Wusheng.glb`) and one of his sword
(`wushengsword.glb`), and asked for him on them: every move working and looking good, the bamboo still falling along
his cuts, the model's walk and run as his gait, its hit clips as his reactions, its fall for his death if it fits.

**What changed (`?wsModel=tripo`; the owner's pick, 2026-12-08, the game's default; the headless suites never see it):**
- `scripts/blender/tripo_sheath.py` (run by `node scripts/blender/build-tripo-sheath.mjs`, Blender 4.2+) curls the
  model's open hands into fists, then cuts it on the hero's joints by its skin weights into 102 rigid parts (13.1 k
  triangles), three tween joints per bend; the wide sleeves stay on the arms, cloth far from a leg goes to the
  pelvis; colours from the texture into his material names; the eight clips retargeted onto the rig's joints.
  Output: `src/entities/enemies/sheathed/tripoParts.js` (~0.77 MB, loaded only with the switch).
- `scripts/blender/sheath_sword.py` (`build-sheath-sword.mjs`) → `tripoSword.js`: the sword in pieces named as the
  sheath's today (`sheathCarry`, `sheathDrawn`, `sheathBlade` / `sheathEdge`), scaled so its point meets his drawn
  point, with a flat black scabbard fitted to the blade (the model has none).
- `sheathed/tripo.js`: the parts on the rig (`buildTripoSlot`, `buildTripoSword`, `buildTripoOffSheath`, called
  from `gear.js opted()` and `sheathed.js`), the model's tints (`tintTripo`), and `TripoMotion` over his animator's
  `update` (`installTripo`): walk / run by ground speed while he goes forward or back (the sword arm at 0.55 of the
  clip), the five hit clips over his flinch / stagger picked by where the blow lands (`TRIPO_REACT`, the sword arm at
  0.2 and its upper arm held in the world: the clips are unarmed, and at full weight the arm flew out with the sword;
  then the clip's chest twist alone swung the sword out flat), `?wsDeath=a` the fall over his death (default: his
  kneel, the grove's ending; the fall's hips at their own height: over the death pose's sink he ended 0.5 m under the
  floor). The sword joint follows the forearm when a clip moves it.
- `?wsPrint=a` (the default with the model): his letters one step finer and following his size on screen, Wen
  Yao's pick; `0` the bosses' fixed cell (`SHEATHED_KIT.letters / letterBold`).
- Lab rows `wsModel`, `wsPrint`, `wsDeath`. No shared engine file touched.

**The owner's picks** (2026-12-08, a decision page of the films, `.moves/decide/ws-tripo.json`): the model as his body
(yes), its hit reactions (yes), his death: the kneel kept over the model's fall. In `lookSwitch PICKED`: `wsModel:
'tripo'`, `wsPrint: 'a'`, `wsDeath: '0'`; `?wsModel=0` the Wanderer before.

**Filmed** (`node scripts/moves/sheet.mjs --actor grove --move <m> --query wsModel=tripo`, and `--base` an unchanged
checkout for the compare films): the idle, One Breath (the drawn blade at contact; the only one-frame jumps are the
draw itself, by design), the flinch (the sword arm flying out: fixed by `armR`), the stagger (the clip's chest twist swung
the sword further round: fixed by holding the upper arm in the world, the blade's direction now within 0.07 of
today's on every frame; today's stagger itself swings it out flat at his side, where the model's wider coat hides it
from the game camera a little longer; the hips lead the chest by 0.23 s where today's body moves all on one frame,
no spikes),
the walk (five one-frame jumps as today's, the worst 21 cm against 32 cm), the fall (checked in the page: he lies
on the floor, pelvis 0.19 m, head 0.28 m, and stays). A blind watcher read the stagger on both bodies as a step or
shove back, no blow; on the model it saw the sword sweep out (since fixed). One Breath's contact is 0.17 s later on
the model in the film: the draw's hold is random (0.15 - 0.75 s) and the model's objects shift the seeded random
numbers, so a different hold was drawn; its windup and cue are unchanged.

**Tested by:** `node tests/integration/duel.mjs . fxlooks` (the new switches are listed as awaiting); the grove's
suites (`npm test -- --changed`). The model is not in the headless build, so the cost budget does not move.

**Open:**
- Close up, a few black patches show inside the tiered sleeves and the coat where the hands-on-belt idle opens
  them (their inner faces); not seen at the game camera.
- The Tripo output licence is unchecked (the owner plans to sell the game); the .glb files stay uncommitted.
- The fall (`?wsDeath=a`) is a collapse onto his back; it reads less well than his kneel for the grove's ending.
- Wen Yao's `thousandFox/tripo.js` and this file are near copies: fold them into one shared module when a third
  boss goes onto a Tripo model.
