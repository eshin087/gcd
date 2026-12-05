## ADR-guard-stakes — The guard meter with stakes (2026-12-04)

**Context.** ADR-095's guard meter refilled from empty in 1.7 s and a break only staggered the hero for 0.55 s with
no damage, so it almost never mattered. The owner (2026-12-04): movement and attacks must not use it; it should go
down when a blow is not answered with a perfect parry or dodge; a player who cannot parry or dodge decently gets the
guard broken and is stunned into one hit, balanced so it is stressful and fun to manage, neither too punishing nor too
easy. They picked the proposed numbers to playtest.

**Decision.** `GUARD.stakes` (`rules.js`), the default (`GUARD_MODE`, `?guardMeter=old` the meter before):
blocking drains as before; parries give back as before (every parry in the window is already perfect, ADR-307's
`one`), a perfect dodge +15; the meter refills 8/s from 1 s after he stops guarding or attacking (none while he does; the owner's note 2026-12-04, it was 3 s after the last blow); a broken guard stuns at least
1.2 s and holds until the boss's next blow lands (2.4 s at most), that blow capped at 20 % of the hero's health,
the meter back at 40 as it lands or the stun ends. The duelists' brains read `player.openHold` and punish at once (as
for a hero drinking a flask). The wyrm and the Hauler have no such hook yet: their next blow lands if it comes within
the hold.

**Consequences.** Blocking is safe for a string, not for a whole fight; it reverses 2026-11-14's "defensive play not
punished" for the guard. The numbers are a first guess for the owner's playtest.
