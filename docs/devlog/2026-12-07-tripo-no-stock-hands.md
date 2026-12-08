## 2026-12-07 — The Tripo hero's stock hands removed (claude/tripo-no-stock-hands, ADR-tripo-no-stock-hands)

The owner: "i just want to stop the ultimate root cause of the random 2 hand issue", then "ok remove it". The cause: the
game's stock left hand was built in its three shapes (open, sword fingers, on the grip) under every outfit, and the Tripo
sleeves covered each with his glove behind its own switch; a shape left uncovered showed a second hand only in the poses
that use it. Now `buildFreeHand` takes an outfit's own hand and builds no stock one; the Tripo sleeves pass his glove in
all three shapes. `?tripoFreeHand=0` and `?tripoOffFist=0` are removed.

Proof that nothing visible changed: a scratch script hashed every shown mesh of the hero (geometry bytes, material type,
world matrix) per frame through eight moves and 25 s of idle, 2052 frames, on `main` and on the branch: identical.

**Files:** `src/entities/player/gear/hands.js` (`own`), `src/entities/player/gear/tripo.js` (the switches gone, the glove
passed in), `tests/integration/tripohands.mjs` (message), `docs/adr/tripo-hands-test.md`, `docs/tripo-hero-tweaks.md`,
`src/entities/player/gear/README.md`, `HANDOVER.md`.
**Tested by:** `tripohands` (all pass; `?tripoHand=0` and `?tripoGripPair=0` still fail it as they should).

Next: a new Tripo model gets the same glove hands with no work. Open: none.
