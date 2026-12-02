## 2026-12-01 — Bai Wuji's head and spell colours made his own (claude/legal-bai-wuji-9796cd, ADR-wj-own-marks)

**What changed.** Two switches, both picked by the owner from synced near / player-view films: `?wjHead=b`
(white hair swept back to a low tie, a smoked-black wraparound visor on a woven band with ribbon tails; from
phase 2 the visor hangs at his neck) and `?wjSpells=c` (the pull, push and beam in one cold-jade family, in the
void slot; the fire slot keeps the red cues). New file `untouched/spellTone.js` holds the three families; fx.js,
fxSpells.js and fxDomain.js read it; gear.js builds the visor head; look.js colours the eyes from the family.

**Why.** The legal review's minimum change for him: drop the one character's marks, keep everything else.

**Names.** The spells are now The Draw / The Cast / The Null / The Last Null and the phase-2 banner THE VISOR
COMES DOWN (the owner's yes), in labels, the level, tests, docs and comments; history files keep the old words.

**Open.** The move ids (`azureDraw`, `crimsonCast`, `violetNull`) keep the old words (no player sees them). The store build still
reads the look switches (`?wjHead=0`, `?wjSpells=0` reach the old looks): the review's "Should" item.
