## ADR-heavy-entry — The heavy's way in: the hand takes the grip first, the charge rises in one motion (2026-12-05)

- **Context:** the owner's attack audit on the Tripo model (one page, every light hit, the heavy and the charge). Of
  the tapped heavy: "his left hand needs to grab the sword naturally and smooth in a smooth transition before the
  sword goes back". Of the charge: "the charge transition looks weird as it looks like gcd is going to do a thrust.
  it should be a smooth arm and sword motion transition". Both are the hero's own animation, the same in every look.
  Measured with `scripts/moves/sheet.mjs` (the `charge` move added to `moves.js`):
  - Piercing Gale (HEAVY[0], `swings.js heavyThrust`): the grip goes straight back 46 cm in 0.13 s while the free
    hand, starting at his left hip, chases it (8.7, 7.7, 4.0 then 11.2 m/s: a jolt mid-way) and closes on it only at
    0.15 s, behind his hip.
  - A held heavy press IS Piercing Gale's windup until `CHARGE.hold` turns it into the charge (`player.js` `pending`):
    for 0.3 s the grip goes back to the ribs with the point level (the thrust's coil), then the charge cuts in over
    0.16 s and whips the blade up (the tip at 12.7 m/s, 9° to 78° in ~0.13 s).
- **Decision:** both behind switches in `src/entities/player/heavyEntry.js`, `a` the default after the owner picked
  both from before / after films the same day; `0` the motion before. The headless suites keep `0` (as
  `lightStep.js`'s switches).
  - `?heavyGrip=a`: `swings.js heavyThrustGrip`, heavyThrust's keys plus a gather key at u 0.65 (both hands on the grip
    before his belly, the point at the foe; `two: 1`). The hand slows as it arrives (11.6 → 3.2 m/s), closes on the
    grip at 0.08 s while it is still in front, then both hands go back together at one speed. From 0.28 s on the
    frames are today's. (A first try at u 0.45 joined in three frames: the clip's entry tangent `SW_ENTRY` front-loads
    the first segment, so a key lands ~2x earlier than its u says.)
  - `?chargeIn=a`: a held heavy press's clock (`pendingT`) runs to 0.3 of the windup, then creeps at 0.15x up to 0.42,
    instead of running to the coil and waiting there; the charge's cross-fade is 0.3 s, not 0.16. The grip stays 14 cm
    behind the hip line instead of 35, never stops (slowest tip 0.27 m/s), the tip peaks at 7.6 m/s; the cleave lands on
    the same frame. (Tried first: wait 0.45 with no creep froze 0.13 s; a creep to 0.65 let the body's coil carry the
    grip back to his hip, the thrust's coil again, only slower.)
- **Consequences:** a heavy held past 0.3 of its windup and released before the charge now gets the rest of its windup
  after the release (up to ~0.1 s later than before); a tap is unchanged. The other heavy branches (HEAVY[1..4]) wait at
  0.42 of their own windups when held, as they did at their coils before. The blind watcher was not run: the sheet's key
  frames are the cleave's, not the 0.3 s way in.
