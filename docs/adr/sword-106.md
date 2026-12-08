## ADR-sword-106 — The knight sword 6 cm shorter (2026-12-07)

### Context
The Tripo hero (the game's look) carries the owner's knight sword at size b (ADR-knight-sword): its blade 1.6x as wide
and 12 cm longer than modelled, its point 1.05 m from the grip's centre. The owner: "i think the current new sword model
is a bit long". The combo was filmed with it against 6, 12 and 18 cm shorter (`?bladeLen=-0.06 / -0.12 / -0.18`, which
moves the drawn point the knight sword's size is added to), at the game camera and close, with play links. The owner
picked 6 cm shorter and asked whether it holds in the guard and the heavy: yes, the length is set once at page load.

### Decision
A new size `d` = b's width (1.6x) and 6 cm added (not 12): `KNIGHT_SIZES.d`, `KNIGHT_SIZE_DEFAULT` 'd'. The point is
0.99 m from the grip's centre (about 1.17 m pommel to point, was 1.23 m). `?knightSize=b` is the length before. Made on
the knight sword, not on `?bladeLen=`, so the crystal blade the other looks carry keeps its length.

### Consequences
Visual only, the same in every move: the hit reach (`DIM.bladeTip` + `REACH.tipExt`) is unchanged; the trail and the
green flame follow `DIM.drawnTip`. The headless suites never draw the knight sword, so no seeded sim moves.
