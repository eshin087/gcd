## 2026-12-13 — A reusable review for real poses and proposed changes (codex/astra63-lab, ADR-astra-motion)

Motion Lab records a seeded encounter at the point the game submits the pose. Replaying the same input with a new inspection camera previously leaked camera-facing lean into the next frame. Render-scoped overrides keep the simulation and its event locations comparable. The UI can show model comparisons, a limb guide and paired color-coded surfaces. Each take can carry exact review questions, slow playback, event jumps, saved notes and a decision.

**Files:** `scripts/motion/`, `tests/motioncheck.mjs`, `tests/run.mjs`, `tests/changed.mjs`, `docs/ASTRA-6.3-PHASE-PLAN.md`.

**Tested by:** `npm test -- --only motioncheck,changedcheck,changelogcheck` covers projections, paired clocks, foot and grip constraints, timelines, transfer, album indexing, archive playback, frame export and camera restoration. Browser checks are listed in `scripts/motion/README.md`.

The owner reviews the rendered changes separately. Feedback stays in browser storage until copied or exported. Large archives should stay in the local review folder.
