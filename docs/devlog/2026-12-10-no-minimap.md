## 2026-12-10 — The minimap removed (ui/no-minimap, ADR-no-minimap)

The owner: "get rid of the minimap on the top right since its not required". The disc (canvas, baked clearing layer,
live dots) is gone. The corner block also carried the FPS line and the boss rush's clock and split, so those stay:
`ui/minimap.js` became `ui/cornerLines.js` (`CornerLines`, `.ab-corner`, `hud.corner`) with only those lines, right
aligned in the corner. The boss's top row now measures its room to the screen's edge on desktop (LOCK on touch as
before). The touch buttons keep their places. Docs (ARCHITECTURE, STYLE, COMBAT, HANDOVER, dev README) and comments
that named the minimap were updated.

`colliders.version` / `edge.version` stay: other readers use them; their comments still name the minimap as one reader
and could be tidied later.

**Files:** `src/ui/cornerLines.js` (was `minimap.js`), `src/ui/hud.js`, `src/ui/hudStyle.js`, `src/ui/touchStyle.js`,
docs. **Tested by:** `integ` (ASCIIHUD: the corner has no panel and no `.ab-map` exists), `records`, `cost`; a browser
check (no disc, the FPS line shows when on).
