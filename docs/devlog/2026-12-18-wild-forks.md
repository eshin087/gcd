## 2026-12-18 — Quick sword attacks and Wild Forks (codex/gcd-wild-forks, ADR-wild-forks)

The hero uses twelve full-body sword motions. The final grip drives the
blade trail. The first heavy tap and release branch in depth to keep their
shape from the side. The running stop, planted feet and charged walk use
the current body transform. A separate pose graph keeps that work out of
combat and yields to sword contact.

**Files:** src/entities/player/motion/, combos.js, combat.js, player.js,
slashFx.js, src/main.js and src/dev/training.js.

**Tested by:** node tests/integration/wildForks.mjs . checks the five
light starts and heavy entries, restores the simulation pose on every
frame and probes both thrusts from 180 directions. Also exercise the
duelcontact, tripohands, gripreset and bodyskin suites. Review the first
heavy from the side at full speed and the second hit from behind.
