## 2026-12-12 — Visible sword contact (codex/duel-contact, ADR-duel-contact)

A clash can register between the reach volumes while the two drawn edges are still apart.
Try the correction after both actors have stepped in Ashfall, the Throne and the Grove.
The carry back out of hit-stop follows the live animation. Keep the actor roots, guard
costs, hit-stop and parry windows unchanged. Leave other encounters on their own effects.

**Files:** `src/combat/contactPose.js`, `src/combat/duelContact.js`, `src/main.js`,
`src/entities/player/player.js`, `src/entities/enemies/duelist/duelist.js`, `tests/run.mjs`.

**Tested by:** `node tests/integration/duelContact.mjs .` replays the same fights with the
view disabled and enabled. It compares combat state and events, checks wrist attachment,
visible crossings and transform restoration, and checks the roster filter. Measure the
clearance of both sleeves, the head and the chest as each contact blends out. Compare
`?level=ash&stage=lab&show=parry` with `&duelContact=0` for a visual check. Also inspect
`blockString`, `trade` and `hit`. Transitions into special counters still use their own clips.
