## ADR-sword-b — The crystal blade at the sword's earlier length (2026-12-01)

### Context
ADR-318's glacier look (D) also lengthened the blade by 14 % (1.24 m pommel to point on a ~1.75 m hero). The owner,
2026-12-01: "the sword seems a bit long or big compared to gcd and something doesn't feel right". Four options were
filmed (move sheets, idle and the combo): A today, B the length before the crystal looks (1.12 m), C 1.0 m, D 1.0 m
at three-quarter width.

### Decision
B: the glacier look's `len` is 0, so `DIM.drawnTip` / `DIM.steelTip` are the sword's before. `?bladeLen=` now
reaches -0.25 m (shorter than before) and `?bladeW=` (bladeLook.js `narrowBladeX`, the PLAYER's blade past the
forte) narrows it; C and D stay behind them (`?bladeLen=-0.12`, `&bladeW=0.75`).

### Consequences
Visual only: the hit segment (`DIM.bladeTip` + `REACH.tipExt`) and the swing's reach are unchanged. The green flame
follows `DIM.drawnTip`. The headless suites already built this length (they build the steel before).
