## ADR-sheath-tripo — Lu Wusheng on a rigged Tripo model and its sword (2026-12-07)

**Context.** The owner had a rigged Tripo AI model of Lu Wusheng made (`docs/art/tripo/Wusheng.glb`: a long grey coat
with tiered sleeves, a pale scarf, balloon trousers and wrapped shins, 30 k vertices, eight clips: a walk, a run, five
hit reactions and a fall) and a second one of his sword (`wushengsword.glb`: a straight double-edged blade, a cross
guard, a corded grip, no scabbard), and asked for him on them: every move working and looking good, the walk and run
from the clips, the hit clips as his reactions, the fall for his death if it fits. Neither file is committed (the
models' licence is still unchecked; the owner plans to sell the game). Wen Yao went the same way (ADR-fox-tripo).

**Decision.**
- `?wsModel=tripo` (`sheathed/tripo.js`): **the owner picked it, 2026-12-08, from the films** (One Breath and the
  stagger, today's against the model): his body in the game (lookSwitch `PICKED`), its hit reactions kept, his kneel
  kept for his death (`wsDeath: '0'`). `?wsModel=0` (or `?looks=old`) brings back the Wanderer; the headless suites
  never see the model (their budgets and benches are of the Wanderer). With `?wsModel=0` the generated parts
  (`tripoParts.js` ~0.76 MB, `tripoSword.js` ~0.1 MB) are not loaded.
- **The body** is Wen Yao's way, copied (the two fold together later): the model's mesh cut into rigid parts on the
  hero's joints by its skin weights, every bend spread over tween joints (`scripts/blender/tripo_sheath.py`, run by
  `node scripts/blender/build-tripo-sheath.mjs`, Blender 4.2+). Its fists are curled in Blender before the cut (the
  model's hands are open; he holds a sword and a scabbard). The wide sleeves stay on the arms; cloth far from a leg
  goes to the pelvis (the coat's skirt). Colours are read from the texture into his own material names (coat, collar,
  lining = the frayed rust edges, leather = the scarf, pants, hem = the shin wraps, shirt = hair / belt / shoes, skin)
  and filled from `TRIPO_TONE`, about twice the paint, as the Wanderer's palette is.
- **The sword** (`scripts/blender/sheath_sword.py` → `tripoSword.js`) is scaled so its point meets his drawn point; the
  model has no scabbard, so a flat black one is fitted to the blade. The sheath's three states keep their pieces'
  names (`sheathCarry`, `sheathDrawn`, `sheathBlade` / `sheathEdge`, the wrist piece), so the draw, the click, the
  bamboo's cut line and every move run as they did. The gameplay spans (`BLADE_SPAN`) are today's.
- **The clips** (`TripoMotion`, wrapping his animator's `update`; no shared-engine change): the walk and run replace the
  gait while he walks or runs forward or back (by ground speed, paced by stride; the sword arm at 0.55 of the clip so
  the carried sword stays near his side). The five hit clips play over his flinch and stagger, picked by where the blow
  landed (high: the head clip; a thrust: the stomach; from the side: the side clip; else the two body clips in turn,
  a heavy blow the bigger), trimmed to the engine's reaction time (`TRIPO_REACT`), the sword arm at 0.2 of the clip and
  its upper arm held in the world, not on the chest (the clips are unarmed: at full weight his arm flew out with the
  sword in it, and the clip's chest twist alone still swung the sword out flat at his side). `?wsDeath=a` plays the
  fall over his death, its hips at their own height (over the death pose's sink they ended half a metre under the
  floor); the default keeps his kneel (the fall is a collapse onto his back, his kneel is the grove's ending).
  When a clip moves the forearm, the sword joint moves with it.
- **His print**: `?wsPrint=a` (the default with the model) one step finer and following his size on screen, Wen Yao's
  pick (`?foxPrint=a`); `0` the bosses' fixed cell.
- Lab rows `wsModel`, `wsPrint`, `wsDeath`; the picks in `lookSwitch PICKED` (`tripo`, `a`, `0`).

**Consequences.** One more Tripo character the shared engine never sees; the cost budget does not move (the headless
build never makes the model). His draw, click and cuts are unchanged in time and reach. What still reads off is in the
devlog entry of the same date.
