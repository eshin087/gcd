## 2026-12-08 — The iai ends as Lu Wusheng's draw does (combat/iai-end, ADR-iai-sheathe)

**Why:** the owner: "wusheng has a good sheath unsheathe attack, especially on how it ends. study wusheng's unsheathe
attack and apply it to the deathblow isai". Studied his One Breath move sheet: the finish is held still while the
cut lands, then a flick, the sweep round his front to the left hip, and only then up. Filmed today vs W vs W cut by
a run-off (synced, real + 0.4x, the player's camera + two close angles); the owner said yes to W as the default.

**What changed:**
- swings.js `dbIaiDrawW`: today's draw to the cut, then the held finish, the flick, the sweep, the hilt at the left
  hip (`rp`), the sword into its green flame (`stow: [2.84, 2.93]`), up.
- anim.js: a clip's `stow` drives `anim.stow` during the attack (`swingStow`), `sheathed` holds the put-away while
  he stands still; a stow clip's recovery skips the combo feel's warp (it put the sword away at once) for the blade
  and the hip / chest lead clocks.
- deathblow.js: `IAI_END` `?iaiEnd=0|a|b|c|w`, default `w` (`IAIEND_DEFAULT`); `IAI_SHEATHE` paces the sheathe
  (1.0 s from the last cut, cancelled by a step or the guard).
- killLance.js: the lance's charge (`lancePrelude`) no longer plays in the iai's tail (a white ball on the point).

**Files:** src/entities/player/swings.js, src/entities/player/anim.js, src/entities/player/deathblow.js,
src/combat/killLance.js, tests/integration/duel.mjs.

**Tested by:** `node tests/integration/duel.mjs . deathblow`, (sets): the iai under w locks him 0.83 s outside the
freezes (its 1.0 s sheathe), ends with the sword put away (stow 1.00) and keeps it away while he stands; a run-off
from the tail frees him at once with the sword out; today's ending (`0`) still frees him in 0.20 s.

**Next:** the other deathblow sets the owner picked: reverse grip, whirlwind, the pin, sheathe and open. The film
rig's game camera in the training room is the steep overhead view; crop in on the pair for the player's-view tile.
