## 2026-12-13 — Pause all boss rewards (codex/astra-p5, ADR-rewards-paused)

The hero uses normal charge and backstep even on a profile that earned both techniques. No reward loading, grants or notices. No save migration. Boss moves and practice drills are unchanged.

**Files:** `src/game/unlocks.js`, `src/levels/scripthall.js`, `src/dev/lab.js`, `src/dev/astraPractice.js`, `tests/integration/{sheath,woke}.mjs`, `HANDOVER.md`, `docs/ARCHITECTURE.md`, `docs/COMBAT.md`.

**Tested by:** The sheath and woke reward scenarios exercise the runtime with prior saves and forced query parameters. They also test the dormant techniques separately to preserve coverage for future work.

Leave the reward system paused until the owner is ready.
