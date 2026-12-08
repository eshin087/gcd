## ADR-iai-sheathe — The iai ends as Lu Wusheng's draw does: held, flicked, sheathed (2026-12-08)

**Context.** The owner (2026-12-08): "i noticed wusheng has a good sheath unsheathe attack, especially on how it ends.
study wusheng's unsheathe attack and apply it to the deathblow isai for me to preview". Lu Wusheng's One Breath (his
move sheet, `.moves/wusheng-oneBreath`) ends in four beats: the finish held perfectly still while the cut lands, one
short flick of the blade, the sword swept round his front to the hilt at his left hip in one motion, and only then
does he straighten. The deathblow's iai (ADR-deathblow-moves) ended by standing up with the blade hanging at his
side (`IAI.free`: the clock skipped to the clip's home ease). An earlier question on the same finish (the blade's
angle, `?iaiEnd=a|b|c`) was left unanswered when this one was picked.

**Decision.**
- `?iaiEnd=w`, the default (the owner's "yes" to the filmed comparison; `0` today's ending, `a|b|c` the higher
  blades, kept as options): swings.js `dbIaiDrawW` holds the crouched finish (`HOLD`, to u 2.71), flicks, sweeps the
  blade round to the left hip (`rp`) and slides it home, then stands. The game draws no scabbard, so "home" is the
  put-away: the clip's `stow: [u0, u1]` (anim.js) drives `anim.stow` through the attack, `sheathed` keeps the sword
  away while he stands still after it, and any action brings it back.
- deathblow.js `IAI_SHEATHE` `{ R: 2.5, from: 0.6, ifr: 0.33 }`: the iai's recovery is 2.5 s and the last cut skips
  the clock to 0.6 of it (past `TUNE.moveCancel`), so the sheathe plays (1 − 0.6)·2.5 = 1.0 s when the player does
  nothing, and a step or the guard cuts it at once. His iframes run 0.33 s past the kill's freeze.
- A clip with `stow` plays its recovery on the plain swing clock: the combo's feel warp (`warpPhase`, the snap's early
  recovery) put the sheathe away far too early, and its hip and chest lead clocks too.
- killLance.js `lancePrelude` is off in the iai's tail (`S.phase !== 'tail'`): the lance's white-hot charge on the
  blade point was left live there and showed as a white ball after the last cut (today's ending too).

**Consequences.** After the iai the hero stands locked about 0.8 s outside the world's freezes if the player does
nothing (the other sets 0.12 s); moving frees him at once. The duel test (sets) checks both. A new sheathing finish
reuses the clip's `stow` field.
