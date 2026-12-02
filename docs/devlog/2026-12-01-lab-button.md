## 2026-12-01 — A LAB button on the title screen and the pause menu (ui/lab-button)
**What:** `game.openLab()` (main.js) reloads into `trainingUrl(href)` (levels/index.js): `?stage=lab&lab&training` on the
default level, the Cinder Wyrm, `?rush` and `?level` dropped. The title menu has a LAB entry beside WHAT'S NEW and
CONTROLS; the pause menu a LAB row above QUIT TO TITLE (no confirmation, like the title's entry it reloads the page).
**Why:** the owner wanted the training room one click away, with no stage or boss to pick first.
**Checked:** dev server, title LAB click lands in the training room with the Dragon and both panels open; `records`,
`changelogcheck`, `glyphcheck` suites. **Next / open:** the title's "press any key" still shows after the reload (it unlocks
sound); skipping it for the lab page is a one-line change if wanted.
