## 2026-12-01 — Menu fixes: the worlds begin, a travel lands in the fight, two keys per action (`claude/ui-menu-fixes`, ADR-travel-begins)

The owner listed three annoyances. **Title:** the BEGIN HERE / TRAVEL button is gone (the worlds on the path are the
buttons; a hint says so), and the rush's second "BOSS RUSH" (its detail heading, shown on hover beside its button) is
gone too: the rush's best moved onto its button. **Travel:** a world picked on the title (or the Lab) reloads into its
fight with no title; `bootLoader.travelArrived` reads the travel note before the boot forgets it. **Found:** QUIT TO
TITLE reloads through the same `pickLevel` and would have skipped the title too, so it passes `begin: false`; and the
HUD built the title visible before the flow hid it, so it faded out behind the loader: a travelled page now builds it
hidden. **Controls:** two keys per action on the keyboard tab (not the moves), a × to remove the second, a refused
key says why.

Checked in the browser (1280 x 720 and 852 x 393): one BOSS RUSH, no BEGIN HERE; Cinderwood → Ashfall and → the Ring
land in the level with no title; a reload of that page and QUIT TO TITLE show the title; the remap cells bind, refuse
and clear. Suites: records `menus`, `travel`; integ `remap`.

**Next / open:** the pad's CONTROLLER tab still has one cell per action (not asked); the owner was offered more UI ideas.
