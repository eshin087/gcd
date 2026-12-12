## ADR-log-looks — The combat log as an ASCII box (2026-12-11)

- **Context:** the bottom-left log was a dark panel with three tabs, timestamps and seven lines. The owner,
  2026-12-10: "i want to change the bottom left combat ui design. make 4 variations". Four were built behind
  `?logLook=a|b|c|d` (bare, ASCII box, glyph feed, a lit rule). The owner picked B, "but make the header area more
  better"; three headers followed (`?logHead=1|2|3`: rounded, terminal, titled double rule) and the owner picked 1
  on a decision page (2026-12-11).
- **Decision:** the default log is B with header 1: no panel behind it, the frame typed in letters,
  `.--[ GENERAL ]--( Combat )--( System )--.` with a curved foot. The tab in view is in capitals and bright; the
  others are dim and still click. The clock sits in brackets at each line's end; six lines.
  `?logLook=old` brings back the panel before; `a`, `c`, `d` and `?logHead=2|3` stay as switches for now.
- **Consequences:** the frame is CSS pseudo-content (`hudStyle.js`, "the log's looks"), so a wrapped line keeps its
  right border. The unpicked looks can be removed in a later tidy-up.
