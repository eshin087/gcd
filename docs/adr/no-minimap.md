## ADR-no-minimap — No minimap (2026-12-10)

- **Context:** the HUD had a small faint minimap disc in the top right (ADR-096, ADR-098). Every fight is one boss in
  one arena; the owner, 2026-12-10: "get rid of the minimap on the top right since its not required".
- **Decision:** the disc is removed, with no switch to bring it back. The corner keeps the lines that lived under it
  (`ui/cornerLines.js`): the FPS readout and the boss rush's clock and split (ADR-179, ADR-settings-panel).
- **Consequences:** the boss's top row may run to the screen's edge on desktop. Nothing draws the world from above any
  more; `colliders.version` and `edge.version` stay for their other readers. Do not add a map back unless the owner asks.
