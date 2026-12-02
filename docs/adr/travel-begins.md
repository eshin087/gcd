## ADR-travel-begins — The worlds begin the fight; a travel lands in it; two keys per action (2026-12-01)

- **Context:** the owner called three things in the menus annoying. The title's panel had a BEGIN HERE / TRAVEL
  button that did what a click on the world above it already did, and hovering BOSS RUSH put a second "BOSS RUSH"
  (the rush's detail) beside the rush's own button. Picking another world reloaded the page (each level is its own
  page load) and the new page opened on the title again, so the player clicked the same world a second time. The
  CONTROLS panel took one key per action.
- **Decision:**
  - The worlds on the title (the path's fires, the cards, the list) are the only buttons that begin or travel: the
    panel's BEGIN HERE / TRAVEL button is gone and the panel ends in a short hint ("› choose its fire to begin the
    fight"). BOSS RUSH is one entry; its best time sits on its own sub line, and selecting it keeps the last world
    in the panel instead of a rush detail.
  - A travel starts the fight: `game.pickLevel(id)` writes the travel note with `begin: true`, the next page reads it
    (`bootLoader.travelArrived(id)`, under 2 minutes old, before `bootDone()` forgets it) into `game.arrived`; the HUD
    builds no title and the flow starts the fight on its first frame, as a boss rush page does. A reload of that page
    finds no note and shows the title. QUIT TO TITLE passes `begin: false`, the Lab's LEVEL row travels like the title.
  - Two keyboard / mouse keys per action (`Bindings.bindKeyAt(a, slot, code)`, `KB_SLOTS = 2`), not for the four
    moves, which keep one cell that replaces both their keys (W and ↑ by default). A code taken from another action
    leaves it; if that left it bare, it takes the cell's old code (the old swap). Into an EMPTY cell another action's
    only key is refused with a reason ("H is help's only key: give it another first"), so no action is ever unbound.
    A × empties a second cell. The pad keeps one cell (it was asked for the keyboard).
- **Consequences:** one fewer click on every world change, and no title flash behind the loading screen. Saved
  bindings stay `gcd.bindings.v2` (a stored third key, from a hand edit, is dropped). Tests: records `menus` (no act
  button, one BOSS RUSH, the rush's best), records `travel` (the note, a reload, QUIT TO TITLE, the flow and title),
  integ `remap` (the cells, the refusal, the ×).
