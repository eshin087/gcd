## ADR-wj-own-marks — Bai Wuji's head and spell colours made his own (2026-12-01)

**Context.** A legal review before selling found that Bai Wuji stacked the signature marks of one outside
character: white spiky hair over a dark cloth band that comes off to glowing ice-blue eyes, and a trio of spells
in blue (a pull), red (a push) and violet (a beam). A new name does not fix a stack of marks. The owner asked
for the bare minimum per boss: remove only those marks; body, moves, timings, hitboxes, damage and the level
unchanged. The owner had already commissioned a replacement head (`docs/art/bai-wuji-reference-v02`).

**Decision.** Two look switches through `lookOf`, picked by the owner from synced before / after films (near and
from the player's view, real speed and 0.4x):
- `?wjHead=b` (gear.js `buildVisorHead`): white hair swept back in layers to a small low tie, and a single broad
  smoked-black wraparound visor on a woven band with two short ribbon tails, in place of the spiky hair and the
  cloth band. From phase 2 the visor hangs at his neck on its band and a few locks fall loose over the brow (the
  band did the same before). `a` (the visor pushed up onto the brow) stays behind the switch; `0` is the head
  before. The sheet's small cyan temple marks were left out: no cyan on a boss.
- `?wjSpells=c` (`untouched/spellTone.js`): the pull, the push and the beam in ONE family, cold jade, told apart
  by weight (the pull light, the push deep round a dark core, the beam palest round a dark heart). With a family
  on, the push prints in the fire field's `void` slot (fx.js swaps the slot's palette per spell), so the `fire`
  slot and the red cues stay the engine's. What stays red on purpose: the floor's telegraphs of a red-cued spell
  (the Cast's ring, the Null line's inner stroke), Dark Spark, the realm's red stretch, fall marks. His eyes take
  the family's pull colour (at a reload). `a` moon and `b` bone and ink stay behind the switch; `0` the
  blue / red / violet.

**Consequences.** No tell, timing, hitbox or damage changed; the veil suite runs on the picks. The spells are
renamed The Draw, The Cast, The Null and The Last Null, and the phase-2 banner reads THE VISOR COMES DOWN (the
owner's yes); the move ids under them (`azureDraw`, `crimsonCast`, `violetNull`) are unchanged, as no player
sees them. The old head and
colours are one URL switch away, as every redraw is.
