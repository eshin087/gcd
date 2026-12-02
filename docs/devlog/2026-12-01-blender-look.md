## 2026-12-01 — Blender: live first, headless otherwise, always look (docs/blender-look, ADR-blender-full)

**Goal:** the owner asked whether agents will use Blender headless. They will when no live Blender is
open, and that is fine: headless Blender has the same tools. What limited the old pipeline was modelling
from formulas without ever looking at the result.

**Changed (docs only):** ADR-blender-full gains one rule (same day, an addition, not a reversal). Use the
live Blender when it is open and answers, headless otherwise. Either way, render the model from the front,
side, back, three-quarter and the game camera, and compare it with the reference before the owner sees it.
The line in `CLAUDE.md` says the same.

**Next:** unchanged: the one-character trial.
