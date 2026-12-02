## 2026-12-01 — Settings, quick retry, recap, rush splits, hold / toggle, MOVES (`claude/ui-menu-fixes`, ADR-settings-panel)

The owner asked for the six UI ideas from the menu-fixes reply in the same PR (#278). **Built:** `game/prefs.js` and
the pause menu's SETTINGS (`ui/settings.js`: master / music / effects levels, screen shake, camera distance, HUD size,
colour-blind tell labels, lock-on toggle / hold, sprint hold / toggle), applied live and saved; MOVES (`ui/moveList.js`:
the boss's moves met so far with their tell, answer and landed %); the death screen's `[E] Fight again at once` (rises
in front of the boss) and a recap that names the tell's answer and his health left; live rush splits under the minimap;
two pad buttons per action. **Found:** the music bus's gain is already driven by the pause duck, so the player's levels
got gains of their own after the buses.

Checked in the browser (Ashfall, 1280 x 720): SETTINGS and MOVES panels, HUD at LARGEST, the DODGE label at a red
flare, the death recap and the quick retry (8 m from Shen Hui, intro running). Suites: integ `settings`, `remap`;
records `splits`, all.

**Next / open:** touch has no hold / toggle choice; a lock-on HOLD test; the move list could show unmet moves as "???"
if the owner wants a count to collect.
