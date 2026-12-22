## ADR-fighters-apart — The two fighters stand out from the stage and from each other, behind a switch (2026-12-22)

**Context.** The owner asked for "good visual and combat clarity". A scripted fight was filmed at the game's camera on every
level, and the light of the letters read off it (mean brightness, 0 - 255; a boss is 100 - 150 px tall at 1080p):

| level | boss | hero | scenery | | level | boss | hero | scenery |
|---|---|---|---|---|---|---|---|---|
| Ashfall | 30 | 32 | 44 | | Falling Script | read by eye: two dark figures | | |
| Obsidian Throne | 37 | 32 | 75 | | Halcyon Plaza | 42 | 43 | 92 |
| Skybreak Ring | 24 | 24 | 32 | | Veiled Crossing | 41 | 32 | 98 |
| Foxfire Terrace | 27 | 25 | 49 | | Last Foundry | 32 | 30 | 85 |
| Windless Grove | 35 | 26 | 70 | | the Interchange | 76 | 58 | 162 |

The boss and the hero are equally dark, and the scenery is the brightest thing in the frame. Once they are in reach of each
other they merge: people who were shown a film and not told what it was wrote "two dark shapes merge". The wyrm reads well.

**Decision.** `?apart=0|a|b` (`render/apart.js`, two uniforms and four small functions in the ASCII pass; default `0`,
awaiting the owner; live; the Lab's LOOKS row). It changes how bright a letter is, never which letter:

- **the boss lit** (`a` and `b`): his own letters lifted by his level's gain (1.8 - 3.6) where they are dark, less and less
  up to `FULL` 0.7 of full light and not at all over it, so nothing glows, and a little fuller in his own colours. Not a recolour: he keeps his
  colours and his clothes **[owner, 2026-11-26]**;
- **the gaps cut** (`a` and `b`): the empty cells round the two bodies at 15 % of the light behind them: an outline of dark,
  no drawn line;
- **the stage turned down** (`b`): the scenery at 60 % of its light, 15 % greyer, while the fight is on. It comes and goes
  with the fight (eased in over 0.7 s, out over 1.2), never for one parry or dodge: a change of the background for those was
  turned down (2026-11-23).

Left alone: the hero (his figure is the owner's), the wyrm's level (the house's reference look), everything that is not a
letter of a body or of the scenery: effects, glints, sparks, fire, the marks on the floor, the HUD.

**Consequences.**

- Seen on ten levels, at the phone's size too. The warnings on the floor (Varr Nihil's lightning, his seal) are as bright as before, and in `b`
  stand out more. A black blow (`?black=d`) still drains the world and leaves the boss lit.
- Off, the pass skips all of it. 132 pictures of a fight on eleven levels, compared pixel for pixel with the build before: 130 are
  the same, and the other two (one of Varr Nihil's, one of Anselm's) the build before does not draw the same twice either.
  Every fight went exactly the same way.
- Cost: none measurable (the ASCII pass 0.05 ms at 1080p and 0.07 ms at the phone's size on this machine, before and after).
- Held by `tests/integration/clarity.mjs`: off by default, never darkens a boss, eased in and out, the wyrm's level untouched.
