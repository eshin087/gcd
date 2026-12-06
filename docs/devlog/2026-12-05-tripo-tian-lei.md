## 2026-12-05 — Tian Lei on the Tripo model (claude/tripo-tian-lei-09d562, ADR-tripo-tian-lei)

The owner's Tripo AI model of Tian Lei (`docs/art/tripo/Tian Lei.glb`, untracked) as his body behind `?ascModel=tripo`,
with its own walk and run and its five fighting clips as new attacks. Today's Tian Lei stays the default; the headless
suites never build the model.

**Built.** The bake (`scripts/blender/tripo_ascendant.py`, `node scripts/blender/build-tripo-ascendant.mjs`) re-poses the
model's skeleton onto the duelist rig's rest, fits its proportions (shoulders matched at x 1.887; waist stretched ~13 %,
limbs laid onto the rig's joints, boots x 0.85, fists closed onto the grip), lets Blender skin it, and writes per-vertex
weights on 16 rig joints, an ink per face from the texture (hair, skin, hem, coat, sash, boots, trousers), and the seven
clips retargeted as joint turns from rest. 13,375 vertices, 10,195 triangles. In the game (`ascendant/tripo.js`) one mesh
per ink is skinned on the CPU after every pose; the rig's own body is not drawn (its rigid batch hidden). The clip player
wraps `d.anim.update`: the walk / run on foot at his ground speed (eased mix, the run a quarter cycle on so the feet
match, cadence capped at 1.6x so his 9 m/s dash pumps rather than whirls), an attack clip on a beat with `clip`, each eased
in and out over 0.2 s. Five attacks (`ascendant/moves/tripo.js`, `TUNING.clips`), only with the model on: Stepping Jab,
Lead Hook (white), Rising Cross (white then blue), Turning Kick (blue), Spinning Heel (red, knock-down). Windups 0.72 - 1.0
s for a first blow, the cross 0.54 s after the straight (form 1); zones measured on the drawn model at each contact frame;
a kick's foot stamps the floor where it comes down.

**Found on the way.** (1) `Ascendant` had two `afterPose` methods: the later one (the aura, the trails) silently replaced
the one I added, so the skin was never written and the model stood in its bind pose while the rig's own body moved inside
it. The skin's update now sits in the one `afterPose`. (2) The game's stance twist (`body.rotation.y`) added to the clip's
pelvis turn and threw the jab 54° off line: the clips now fade it out with the pitch and roll. (3) Root-space numbers are
rig units; the zones are world metres (x 1.21, his draw scale). (4) The hips' travel was measured from each beat's own
first frame, so the cross's second beat jumped the whole body 16 cm: it is measured from the clip's first frame in the act.
(5) The walk and run each hold two strides with opposite feet at the same phase: mixing them at one phase crossed the legs
and a speed drop from 6 to 2.6 m/s popped an ankle 54 cm in a frame.

**Checked.** Films (sheet.mjs, `.moves/`) of the five new attacks, Tiger Descends, Spirit Shot (the blasts leave his hand),
the walk / approach, circling, flinch, stagger, broken; the form change (the aura, the title) and the death run clean on the
model in the Lab, no console warnings. Spikes left: at each clip's hit-stop (the engine's freeze at contact) and the first
frame of a blend. Two blind watchers (move-watcher on `blind.mjs` sheets) read the Turning Kick as a forward-weighted
rising kick landing at the hit-stop, and caught the Rising Cross holding its arm out frozen through the whole recovery: the
source clip ends on a held cross (box_02 stops moving at frame 56). A clip now lets go past its last frame (+0.1 s) and
fades into the move's own recovery pose; the cross ends at frame 57. Both watchers also said the windup before the cue
reads as standing still (the clips' first frames are a stand): the cue carries the tell.

**Perf** (`npm run perf -- --levels ring`, RTX 4090, off → `ascModel=tripo`): 76 → 78 draw calls, 200k → 196k triangles,
GPU 1.00 → 1.02 ms at 1080p, script 3.03 → 3.34 ms a frame (the boss 0.46 → 0.92 ms: the CPU skin of 13 k vertices).
`cost.mjs` unchanged (the suites do not build the model).

**The owner's pick** (the decision page): use the new model, keep all five blows, his old moves with them. It is the
default now (PICKED `ascModel: 'tripo'`; `?ascModel=0` the rig's body); the headless suites still build the rig's body
(`ascModelOn` needs a `location`). Their note: "show me a lighter ascii option to show more of his new detail from the
player camera perspective": a first answer lifted his colours (`?ascLight=a|b`, his inks evenly lit); the owner corrected it: "i
didnt mean make him color lighter. i meant the ascii detail lighter ... the current ascii look is hiding all the 3d model
detail", pointing at the Hauler's fix. Dropped and rebuilt that way: `?ascView=a|b` draws the model with its own texture
(the bake now writes per-vertex UVs and a 512 px JPEG, `tripoTex.js`) under a matcap as a `FLAG.ART` creature, printed by
the wyrm's letter pass, with the picture showing between the letters (`U.uArtUnder`, the same pipeline change as the
Hauler's PR, so the two merge cleanly). The duelist's set is human, so its root says `userData.artToo` and the pipeline
counts it in the creatures' box. Filmed first at the Hauler's numbers (gain 1.9): his dark cloth sank into the floor, fewer letters than
today. Tuned live with `__inspect`: `a` gain 4.2, under [0.2, 0.1] (the coat and legs print as letters in their own
colours, the model between them); `b` gain 3.0, under [0.4, 0.15] (letters on the bright parts, more of the model);
The owner played both and kept today's letters (PICKED `ascView: 'letters'`, 2026-12-06); `a` / `b` stay behind
the switch.

**Files:** `scripts/blender/tripo_ascendant.py`, `scripts/blender/build-tripo-ascendant.mjs`,
`src/entities/enemies/ascendant/tripo.js`, `tripoModel.js` (generated), `moves/tripo.js`, `moves.js`, `tuning.js`,
`ascendant.js`, `look.js` (`tintTripo`), `tripoTex.js` (generated), `src/render/pipeline.js` (`uArtUnder`, `artToo`), `src/render/rigidBatch.js` (`batchUnseen`),
`docs/ARCHITECTURE.md`, `src/dev/labLooks.js` (`ascModel`, `ascView`),
`duelist/lookSwitch.js` (the pick's line), `HANDOVER.md`.
**Tested by:** `node tests/integration/asc.mjs .` (model off: all passed); the clip blows' timings against COMBAT.md's
floors checked with `realise` under `setLook('ascModel', 'tripo')`.

**Fixed after the owner's audit (2026-12-06):** "his arms should be his bare skin color and his outfit has random
streaks of gray ... seems like the pants are clipping". Two causes. (1) The rig's own body was drawn under the model
all along: `frame()` hid the rigid batch's meshes, but `RigidBatch.sync()` runs after the actors and showed them
again, so the old body's arms (lavender, the human print) and trousers printed through the model. Now the set's
root says `userData.batchUnseen` and `sync()` draws no batch for it, keeping its box and its shadow (the model casts
none of its own). (2) The texture is hundreds of tiny islands; at the game camera (~80 px tall) its mip levels
averaged the coat's red with the trousers' grey and the skin: no mipmaps now (`LinearFilter`). The few letters `b`
had on him were the old body's arms; with it gone, `b` is mostly the model and `a` keeps letters on the coat and legs.

**Open.** The textured material (`a` / `b`) does not take the bosses' hit flash; `tripoTex.js` (105 KB) serves only
those turned-down options and could go if they are not revisited; `tripoModel.js` (~613 KB with its UVs) is in every page load, every level (the release is one file: slim it rather than load it lazily); Tripo's output licence must be checked before anything built from the model ships (the owner
plans to sell the game); the model's face is the texture's at the letter size; the clip blows have no own tells pose
beyond the clip (the cue glints at the limb as for every blow).
