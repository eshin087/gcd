## ADR-sword-100 — The knight sword 12 cm shorter than b (2026-12-08)

### Context
ADR-sword-106 made size d (b's width, 6 cm shorter) the default. The owner then tried the next film option, 12 cm
shorter than b ("1.00 m" on the decision page), in game and said "Switch to 1.00 m".

### Decision
Size `e`: b's width (1.6x), nothing added to the drawn point (`len` 0): the point is 0.93 m from the grip's centre (was
0.99 under d, 1.05 under b), about 1.11 m pommel to point (1.17 / 1.23). Default; `?knightSize=d` and `=b` are the
lengths before. 0.94 m (18 cm shorter) was filmed and not picked.

### Consequences
Visual only, as in ADR-sword-106: the hit reach, trail and flame are unchanged in kind. The headless suites never
build the knight sword.
