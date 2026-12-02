## ADR-settings-panel — Settings, quick retry, a fuller death recap, rush splits, hold / toggle, MOVES (2026-12-01)

- **Context:** after the menu fixes (ADR-travel-begins) the owner asked for six UI additions in the same PR: a settings
  panel (sound levels, screen shake, camera distance, HUD size, labels for colour-blind players), an instant retry after
  a death, a death recap that says what to do, live boss-rush splits against the best run, hold vs. toggle for lock-on
  and sprint plus two buttons per action on the controller, and a list of the boss's moves in the pause menu.
- **Decision:**
  - One store, `game/prefs.js` (`Prefs`, localStorage `gcd.prefs.v1`): every setting is a short list of steps (a stored
    value that is not a step falls back to the default), so the panel, the pad and the tests all step the same values.
    `applyPrefs` pushes the ones that live elsewhere (audio mix, the camera rig's `shakeScale` / `distScale`, the HUD's
    `--ab-hud` zoom and `tell-labels` class) at boot and on every change. The defaults are today's game.
  - The audio levels are their own gains after the buses (`musicPref`, `sfxPref`, `cuePref`): the buses' gains are
    already moved by the pause duck and the dips, and a player level written there would be undone.
  - Tell labels are off by default and only add words and a border shape by the attacker while the flare's edges show
    (`▲ DODGE`, `◆ PARRY`, `■ CHARGED · DODGE`): the tells themselves stay in the world (the HUD rule of `ui/tells.js`).
  - The quick retry is a choice on the death screen (`[interact] Fight again at once`, a tappable prompt on touch),
    beside "any other key: rise at the fire". The hero rises on the line from the boss to the fire, inside the wake
    radius (≤ 12 m), so the level's own trigger starts the intro and the fight; no level needed its own spot.
  - The recap adds the killing move's tell with its answer and the boss's health left.
  - Splits: `recorder.rushClock().delta` against the best rush's stored splits, only when that run had the same order.
  - Hold / toggle reads the prefs in `player.js` for the keyboard and the pad only (the touch layer has its own sprint
    and lock rules). Every pad action has two button cells (`bindPadAt`), with the keyboard's refusal rule.
  - MOVES lists only the moves met (`MoveLog.seen`, the stored totals and this attempt; the tell is now stored per move),
    so it fills in as the player learns the boss instead of spoiling him.
- **Consequences:** new pause items SETTINGS and MOVES; the death screen's hint text changed. Tests: integ `settings`
  (the store, applyPrefs, both panels, sprint toggle, the recap, the quick retry, the pad cells), records `splits`.
  Open: the touch layer has no settings for hold / toggle; lock-on HOLD is not covered by a test yet.
