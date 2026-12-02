## 2026-12-01 — Halcyon's colours: a gold cape, white-gold eye heat (`claude/legal-halcyon-68e633`, ADR-halcyon-colours)

Part of the pre-sale legal pass (one session per boss): Halcyon wore blue, red and gold together and burned red from
his eyes. Two colour switches on the body the game draws, nothing else touched: `?halSuit=a|b|c` (look.js `HAL_SUIT`,
refGear.js `halGoldOf`) and `?halHeat=a|b` (heat.js, read by fx.js, fxEyes.js and look.js). Shown to the owner as an
options sheet, then as synced before / after films (every option the same seeded moment, stepped with `__tick`, the
game camera over a close camera swung 55 degrees off it so the hero does not hide him). The owner picked suit c (navy
and gold kept, a gold cape) and heat a (white-gold); both are now the defaults in `PICKED`.

Found on the way: the boss print takes a fill letter's hue from the material but caps its brightness, and every
part's outline comes from the shared `HERO_INK` table, so a recolour reads mostly as hue and the `hair` part's lines
stay gold whatever its fill (a and b move the gold pieces to `trim`). The cape prints dark wherever it is in shadow.

Tests: `city.mjs` all passes but one check, `seed 4242 P2: no two cues of different sources ... within 0.3 s
(curbside/carBomb @28.0)`, which clean `main` fails the same way (it passes when `pace` runs alone, on both).

Names: the owner renamed the two visible names that said red: `Long Red Cape` is the `Long Gold Cape`, `Red Glare`
is `White Glare` (the move id `redGlare` and its red tell stay). Open: that `city.mjs` pace check in the full run on
`main`.
