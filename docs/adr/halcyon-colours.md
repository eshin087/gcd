## ADR-halcyon-colours — Halcyon's colours: the gold cape on the navy suit, the eye heat white-gold (2026-12-01)

- **Context:** a legal review before the game is sold found that Halcyon stacked the signature marks of one outside
  character: a navy suit, a crimson cape and gold trim worn together, and red heat from the eyes. The owner asked for
  the bare minimum change, no revamp: his body, flight, cape shape, moves, timings, hitboxes, the city and his lines
  stay as they were. Two switches were built on the body the game draws (`halRef` a, `halCape` 3, `halCapeSize` b,
  `halAscii` b) and filmed side by side, today's look beside each option, at the game camera and close.
- **Decision:** the owner picked `?halSuit=c` (the navy suit and the gold kept, the cape gold: no red on him) and
  `?halHeat=a` (white-gold: an amber rim, a pale gold body, a white heart). Both are in `PICKED`; `0` keeps the look
  before behind each switch. Turned down: `halSuit` a (the golden saint, ivory and pale gold) and b (black and chrome
  with the crimson cape); `halHeat` b (white-hot).
- **Consequences:**
  - Colours only. `halSuit` recolours the anchor's `pants`, `armor`, `collar` (the boots), `coat`, `lining` and `hem`
    (look.js `HAL_SUIT`); a and b also draw the gold pieces in the `trim` part, because the art pass prints the `hair`
    part's outline gold whatever its fill (player/model.js `HERO_INK`, shared by every rig). The pick c keeps them in
    `hair`, so his rig is as before.
  - The boss print draws the cape as cloth: dark where it is in shadow, so its colour reads from behind, in flight and
    on the lit mantle; from the front it stays dark in every option, as the crimson did.
  - `halHeat` swaps, together, the fire field's void slot (his eyes, beams, the Falling Sky's ring, the screens from
    phase 2), the lights his heat casts, the eyes' material, the sparks and shimmer, the molten spot under a beam (now
    in the void slot, not the engine's fire) and Scorched Avenue's strokes (heat.js). The combat cues keep their
    colours (COMBAT.md); burning cars stay the engine's fire.
  - The two visible names that said red are renamed (the owner's pick, 2026-12-01): the gear is the `Long Gold
    Cape`, the move `White Glare` (its id stays `redGlare`; its tell stays red).
