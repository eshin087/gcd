## 2026-12-05 — The heavy's way in: the hand takes the grip first, the charge rises in one motion (player/tripo-hero, ADR-heavy-entry)

**Why:** the owner's notes on the attack audit page (every light hit, the heavy and the charge, filmed on the Tripo
model): the tapped heavy's left hand should take the sword before it goes back; the charge looked like a thrust coming.

**What changed:**
- `?heavyGrip=a` (default): Piercing Gale's windup gains a gather key: both hands meet on the grip in front of him, then
  draw it back together. The blow's frames are unchanged.
- `?chargeIn=a` (default): a held heavy no longer runs the thrust's wind-up to its coil while it waits to become the
  charge; it gathers and creeps, and the charge rises out of it over 0.3 s. The cleave lands on the same frame.
- `?heavyGrip=0&chargeIn=0` gives back the motion before. Numbers and the attempts that failed: `docs/adr/heavy-entry.md`.
- `scripts/moves/moves.js`: a `charge` move (heavy held 70 frames, released) for the move sheet.

**Files:** `src/entities/player/heavyEntry.js` (new), `swings.js` (`heavyThrustGrip`), `combat.js` (HEAVY[0]'s clip),
`player.js` (`pendingT`, `chargeBlend`), `scripts/moves/moves.js`, `docs/adr/heavy-entry.md`, `HANDOVER.md`.

**Tested by:** `npm test -- --only integ,movecheck` (the headless suites keep `0`); the before / after measured with
`scripts/moves/sheet.mjs --base . --base-query` on `heavy` and `charge`; films handed over on a decide.mjs page.

**Next / open:**
- The heavy branches after a light (HEAVY[1..4]) were not looked at; held, they now wait at 0.42 of their windups.
- No test holds the new way in (the suites run with the switches off).
