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
