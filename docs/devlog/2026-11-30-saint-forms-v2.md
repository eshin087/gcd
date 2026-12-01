## 2026-11-30 — The False Saint at 1.5x; chunky guns that form as a code swarm, then lock (`enemies/saint-forms-v2`, ADR-saint-forms-v2)

**Goal (the owner):** a bigger boss ("he is a robot"), guns shaped after their armour references and their new sheet,
and transformations that read as a gun appearing; judged from close and player-view films. Asked first: fixed 1.5x,
slim body with chunky guns, reshape all + a long rifle + a drum-fed bolter, code swarm then plates lock.

**Changed:** `TUNING.scale` 1.5x (hit radius kept: 0.6 failed the pace floors); Rosary's piston heights and Penance
lowered (they passed over the hero's head), the grab's hold at 1.3 m; forms.js rewritten as one part-assembly for
every gun (shotgun, bolter in the `mg` slot, missile box, assault cannon + shoulder cannon, the new rifle on Verdict);
formsFx.js (the swarm, sparks, the lock's light) and two sounds (`fsForm`, `fsClamp`); the bolter's two-handed pose and
the rifle's grip; saint.mjs `CHROME_MOVES` (Verdict takes the rifle) and `FS_SIZE`.

**Verified:** saint `chromeForms` / `chromeCannon` / `chromeAlloc`, `mlgrab`, `bodyWeapons`, `saint reach`, `saint
pace` (with the 0.45 radius). Films (headless Edge, `__tick`): close camera full speed and 2.5x slow, the game camera
whole and a 2x crop (`.claude/forms-review/`, untracked).

**Open:** the owner's verdict; the left hand onto the bolter's foregrip exactly; the shotgun hidden behind the arm
from his far side; not pushed (local review first).

### 2026-12-01: the machined guns (`?fsForms=b`), after the transformer prototype

**Asked:** "the transformer chat and boss did amazing animation and gun style. can you incorporate some of its style
to this boss and make sure the boss looks good as well."

**What the Hauler does that the Saint's guns did not** (read from `enemies/transformer-proto`, unmerged): every plate
a prism with cut corners and chamfered edges (each bevel a face that catches the light as a rim); dark metal lit
only where it catches; parts on keyed Hermite curves that overshoot and settle, overlapping; the hull rocks as the
cannon locks; the barrel slams back on a shot and the brake vents out of its sides.

**Changed (all behind `?fsForms=b`, the new default on this branch; `a` the forms before):** forms.js `chamferBox`
(the frame's boxes machined, round bars faceted), `GUN_KEYS` SETTLE / SLAM for the parts' travel, `GUN_ROCK` (a
damped spring rocked at the lock and on a shot), `GUN_KICK` (the recoil, the Hauler's slam-then-ease shape), green
lamp strips that light at the lock (`lampPart`, the eye's flask material); the gun bodies in the weapons' metal made
a dark gunmetal (`FS_ART.gunD`: trim's chrome and part 8's table); fx.js `_shot` counts the shots (`shotN`,
`shotKind`, `shotAt`) so forms.js kicks the gun nearest; fxArsenal `gunFlash` vents the brake's sides and rolls a
little smoke. The muzzle markers never move (the kick and rock move the parts' nodes and the cannon's meshes only),
so no shot leaves from anywhere new; the cannon's bore now sits at its muzzle (the `mk` helper dropped its offset).

**Verified:** saint chrome / v04 shell / v04 hands / v04 motion, cost (within budget), glyphcheck. Films, before |
after side by side: `.claude/forms-review/saint_guns_close.mp4` (+ half speed) and `saint_guns_gamecam_x2.mp4`.

**Open:** the owner's pick (b or a); the launcher's close shot is framed from behind his head; the head's crown and
jaw, the torso's plates and the chrome's letter grid up close are still short of the sheet; `saint pace` P4 ≥ 0.98×P3
still fails (open since the 1.5x size).
