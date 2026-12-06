## ADR-parry-weight — A parry feels its blow: light, medium, heavy (2026-12-02)

**Context.** The owner studied another fight game's parry (2026-12-02) and asked to bring its core mechanics into
ours, not its look: they found its lighting too bright, kept our letter-printed effects, and kept their rule that a
single parry never changes the background (ADR-181). Of its parry they picked two things: "weight by blow" (a light,
a medium and a heavy parry each feel different) and "the bodies' motion" (who won the contact reads in how both
fighters move). Today every parry pushes the hero back the same 0.16 m (x1.6 for a blue blow) and the boss
recoils the same way whatever the blow; HANDOVER lists the pushback as tuned and its read as still open.

**Decision.** `?parryWeight=0|a|b` (`combat/parryWeight.js`), `b` the default (the owner's pick from the filmed five-blow string, 2026-12-02; a headless sim starts at `0`, as `clashDance.js` does); `0` the parry as it was; `b` is `a`
stronger, filmed beside it because `a`'s heavy skid read only faintly at the game camera. With `a`
the parry names the blow's weight from what the combat already knows, and every parry moves him by it (the owner
on the first films: "in 5 parries, the player should move 5 times"): `light` a string's blow before its last (a: 0.12 m,
b: 0.2), `medium` a last or single blow (0.2 / 0.3 m), `heavy` a blue blow or a parry moment (0.55 / 0.95 m, a shallow
`dash` furrow under each foot, the body sinking 7 / 11 cm). Each slide is quicker than other pushes (`skid.decay` 12),
with dust off his feet, so it reads as a shove and ends before the deathblow combo steps in. The boss is thrown back
to match: his jolt and his recoil's travel x1.05 - 1.6 (a) / x1.1 - 2 (b). Today every parry pushes 0.16 m (x1.6
blue) on a slow slide, so through a string he drifts back evenly; by weight he is shoved once per blow, the heavy one
hardest. The owner picked `b` (2026-12-02) and it is the default; `0` keeps the push as it was. A perfect parry weighs the same: with `?parry=one` (ADR-279) every parry is
perfect, so a perfect discount would only shrink every weight. The freeze, the windows, the guard, the posture,
the riposte and the deathblow are untouched; the light, bright layers of the other game (contact lights, flashes,
light shafts) were left out on the owner's word.

**Consequences.** The hero's spacing after a parry now depends on the blow (a heavy parry leaves him ~0.3 m
further out than today's blue push); the deathblow combo starts from where he stopped, as before. The furrow is the
existing `dash` floor mark (its shortest is 0.8 m, laid to end under his heels). Covered by `duel.mjs . parryweight`.
The Lab's `pWeight` row and the training situation "Parry a blue blow" (`?show=parryBlue`) show it alone.
