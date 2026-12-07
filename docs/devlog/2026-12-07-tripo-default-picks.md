## 2026-12-07 — The default hero gets his long backhand and flip cut again (player/tripo-default-picks, ADR-tripo-default)

Found by the techronin outfit session: since PR 324 made the Tripo look the game's (`GAME_LOOK`), the URL usually names no
`heroLook`, and two of the owner's Tripo picks read the URL only: `?armEnd` (hit 2 ends with the arm long, swings.js) and
`?hit3` (hit 3 is the flip cut, combos.js) were on with `?heroLook=tripo` written out and OFF for a player who opened
the game plainly. Both now ask `searchLook` (new `gear/gameLook.js`: GAME_LOOK and the look a URL names, with no
imports, so swings.js and combos.js import no outfit), so the Tripo look gets them whether named or the default.
`gear/looks.js` re-exports GAME_LOOK from there. Checked in the browser: with no `heroLook`, flatBackhand's last key is
the long one (h [-0.55, 0.03, -0.07]) and hit 3 is `flipCut`; `?armEnd=0&hit3=0` gives the short end and the rising slash.

**Files:** src/entities/player/gear/gameLook.js (new), gear/looks.js, swings.js, combos.js, main.js (a stale comment).
**Tested by:** the browser check above; integ (the headless suites have no `location`, so nothing changes there).
