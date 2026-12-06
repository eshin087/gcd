## 2026-12-05 — The False Saint in the Tripo models, behind `?saintModel=tripo` (claude/tripo-false-saint-2877bc, ADR-tripo-saint)

The owner gave two rigged Tripo AI models for Anselm (the calm man and the machine under him, Mixamo-named autorig, 1 m
tall, Tripo's walk / run / boxing / front-kick clips) and asked to wear them on him: the man while he is the calm man,
the machine once the shell comes off, every move working, the walk and run from the clips, the boxing and kicks as new
close attacks. All behind the switch; no switch = today.

**What was built.**
- `scripts/blender/tripo_saint.py` (run by `build-tripo-saint.mjs`, Blender 5.2 here) bakes both GLBs into
  `falseSaint/tripoParts.js` (1.08 MB, generated; loaded only with the switch): skin weights onto the rig's 16 joints,
  bind maps fitted to the rig's fixed lengths (torso x1.19 / x1.25 upright between the hips and shoulders, limbs turned
  and stretched, boots squashed), materials from the texture, a fist morph, and every clip on the rig's joints.
  `--render DIR [--by-mat]` draws both on the rig at rest for checking.
- `falseSaint/tripo.js`: one CPU-skinned mesh per material per model; every triangle owned by the nearest shard of the
  disguise, so the man tears onto the machine where the shell tears (hit mode, `?fsReveal=b`); today's body at scale 0.
- `falseSaint/tripoClip.js`: TripoLoco (the walk / run in `loco`, mostly forward or back, paced by ground speed) and
  TripoAct (a blow's clip stretched onto its beats: the contact frame on the impact). Both draw only.
- `moves/tripoMoves.js` + `tuningTripo.js`: Lead Hand, Rising Hands (man only), Rising Heel (blue), Turning Heel (red);
  the man's in phases 1-2, the machine's in 3-4, harder. Spread into `moves/melee.js` only with the switch.
- `look.js`: five small guards (`D.tripo`): the helm, the sensors, shard centres for the hits, falling shards at size,
  the pose and the skin calls.

**Bugs found on the way (films and the sheets' speed curves):**
- The bake's fist step set every pose bone to Euler mode, so all clips baked flat (every frame the rest). Fixed (quaternion
  mode restored); the first walk film showed the game's own run for that reason.
- Tripo's front kick is a turning kick that lands to his left (the toe 0.5 m off his line at contact): each clip may carry
  a `turn`, eased in to the contact and out (front kick -1.5 rad, spin kick -0.3).
- The clip was still mid-turn when the move ended (a 466 deg/s hip spike): the recovery is now stretched to the move's end.
- The walk/run mix snapped when his speed fell 7 -> 2.6 m/s in a frame (an 83 cm ankle pop): the mix eases over 0.2 s; the
  walk film's jolt spikes now fall where today's body has them (the game's own transitions).

**Perf (`npm run perf --levels foundry`, RTX 4090):** today 78 draws / 320 k triangles, GPU 0.90 ms at 1080p (1.19 ms at the
phone's size), script 4.38 ms; Tripo 86 / 331 k, GPU 0.97 ms (1.23), script 5.14 ms (CPU skinning +0.75, the boss +0.26).
The cost budget (headless, today's body) is unchanged.

**The owner's verdict (first page) and the lighter letters.** Keep the models (behind the switch), add the four blows,
leave Rising Hands' small first punch and the short legs for now, and "show me a little light ascii to show his new
details". A first try lit his fills brighter (`?tripoLight`); the owner meant the Hauler's way instead, so it was
dropped unpushed. Built after the Hauler (`hauler/tripoPlain.js`): `?tripoView=a|b` prints each model from its own
texture through the creature letter pass, with the picture showing between the letters (the pipeline's `uArtUnder`,
the Hauler's lines copied as they are).
- The bake also writes one texture point per vertex (`tuv`; both GLBs have exactly one UV per vertex) and the two
  textures as `docs/art/tripo/saint-human.png` / `saint-cyborg.png` (untracked, as the GLBs); `tripoLoad` fetches them
  with the parts, so the print is there from his first frame.
- The textures are decoded to linear light, so his charcoal suit came out ~2 % bright (gain 1.9 and 4.5 printed him
  black; an exp curve whitened the face). `pow(c, 0.62)` gives the texture's own tones back.
- The letter pass runs only inside the creature box, which `_updateActorBoxes` built from batched ART meshes; his set
  has none. One additive hook: a set's `root.userData.artBox` (extra meshes whose bounds join the box), here a
  two-point `printBox` round him (`TUNING_TRIPO.printBox`). Without it his letters were clipped to rectangles.
- Never in the sold build (`STORE_BUILD`). For films, `?tripoBare=1` with `?fsReveal=a` holds his shell off so the
  machine shows (the default hit mode only tears where blows land; dev only).

**The owner's verdict (second page, 2026-12-06).** The man: "more letters" (`a`). The machine: keep its letters, show
"a more letters comparison" next time, and "add a glowing left green eye for the cyborg".
- With `?saintModel=tripo` and no `?tripoView`, each model takes its pick (`TUNING_TRIPO.viewDefault`: the man `a`, the
  machine its letters); `?tripoView=a|b` prints both (the comparisons), `?tripoView=0` neither. Only the textures a view
  needs are fetched.
- The green left eye: the visor slit's triangles on his left (+x at rest past `eyeL.x0`) become their own part in the
  sensors' green (`FS_ART.flask`, which glows). The half-slit is far under a letter cell at the game camera (nothing green
  showed), so a small lamp in the same green sits on it on the head joint and grows with the camera's distance, as today's
  sensors do (`eyeLamp`; x1 at 5 m up to x5 at 26 m). Its light follows `d.eyesK` as the sensors' does (look.js `sensors()`
  stands aside for the models); it goes out a second into his dying, as the first sensor did. `?tripoEye=0`: the visor as
  before.

**The owner's verdict (third page, 2026-12-06).** The eye: "brighter / bigger" (lamp radius 0.01 -> 0.016, light 0.5 +
0.5 x d.eyesK, from the sensors' 0.28 + 0.5). The machine in `a`: "more letters looks like less letters? I mean more
detailed letters so the ascii fuzzy look doesn't hide too much of the 3d model detail". The cause: views `a` / `b` print
through the CREATURES' letter pass, whose digits are bigger than his own letters, so a printed model has fewer, larger
letters. View `c` (`tripoInk`) keeps him in his own fine letters (the human bosses' print) and takes each letter's tone
from the texture: per part a twin of his material sharing its uniform objects, whose fill is `uArtFill x texture / the
texture's mean over the part` (clamped at 2.5x): today's palette per part, the model's panels and piping inside it.
Filmed, `c` alone changed the machine little (its plates were already split by the texture's tones in the bake): the limit
is the letter size. `?tripoFine=1|2` (Tripo models only) asks for his letters that many sizes finer through his kit's
`letterBold` (negative), which the pipeline already reads for Halcyon (`_updateBossLetters`; one guard added so a step
below the smallest size, 4 px, stays there). At 1080p his letters go one size down; on a frame where he is already on the
smallest (a phone, a small window) nothing changes. It bends the house style's one letter size: an option to judge.
The eye's lamp: radius 0.005 growing x16 by the far distance (the game camera keeps the bigger eye, the close views a
small one).

**The owner's verdict (fourth page, 2026-12-06).** The machine keeps today's letters (no finer letters; `?tripoFine`
stays an option, off). The eye: "way too big, keep it like a normal eye size, just make the glow a bit bright to be noticeable
during the fight and player camera". The man: "his ascii detail is too detailed and doesn't have the ascii art like the main
character". The far camera of the films had grown the lamp x16 (three letters wide). Now: radius 0.009 (about 3 cm across up
close), growing only x5 by 26 m, light 0.85 + 0.15 x d.eyesK. Filmed: with no growth, or x3, the eye vanished at the far camera
(under a letter cell); x5 prints one small green letter there, and at the fight camera behind the hero a small green eye. The
man: view `a` is mostly the model's own picture under faint letters (the "too detailed"); view `c` at his normal letter size
prints him in his own letters as the hero is printed, the suit's tones in them; `?tripoView=0` (plain letters) looked nearly
the same as `c`, so only `c` went on the fifth page.

**The owner's picks (fifth page, 2026-12-06).** Both taken: the smaller, brighter eye, and the man printed like the hero
(view `c`). `c` is now the man's default with the Tripo switch (`TUNING_TRIPO.viewDefault.human`); `a` / `b` stay for
comparisons, `?tripoFine` stays an option, off. The saint suite's `tripoView` default check reads `none->c/null`.

**Files:** `scripts/blender/tripo_saint.py`, `scripts/blender/build-tripo-saint.mjs`, `src/entities/enemies/falseSaint/`
(`tripo.js`, `tripoClip.js`, `tripoParts.js`, `tuningTripo.js`, `moves/tripoMoves.js`, `moves/melee.js`, `look.js`),
`tests/integration/saint.mjs` (`tripo`), `src/render/pipeline.js` (`uArtUnder`, `artBox`, the negative bold's guard),
`falseSaint/saint.js` (`letterBold`), `docs/ARCHITECTURE.md`.
The GLBs and the textures stay untracked in `docs/art/tripo/`.

**Tested by:** `node tests/integration/saint.mjs . tripo` (off: no Tripo blow; on: data rules, clip frames, contact on
the impact), `saint.mjs . data`; films with `scripts/moves/sheet.mjs --actor foundry --query saintModel=tripo`.

**Open:** the owner's pick of view `c` + `?tripoFine=1` for the machine and the man; Tripo's output licence before anything ships; the legs read ~10 % shorter than Tripo drew
them (the rig's fixed lengths); the clips' own root travel is not used (a step can slide); the jacket's skirt is read as
pants (both charcoal); Rising Hands' first (left) punch is small; the machine's blows are gated by phase (3-4) while the
drawn model follows the shards; not yet checked: the guns against the Tripo hands, the death on the models, a blind
watcher pass; no `duelist/*` change; the print's cells step at his outline as the Hauler's do.
