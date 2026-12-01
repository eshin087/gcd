## 2026-11-30 — Fire phoenixes replace the drakelings (`dragon/phoenix`, ADR-phoenix)

The owner: the summoned fire birds should not be outlines, should look like phoenixes, attack quickly like missiles
and look scary. **Built** `dragon/phoenix.js` (behaviour + drawing; `BROOD.phoenix`), behind `?phoenix=a|b|c|off`
(default a; off = the drakelings as before; Lab row `phoenix`). The drakelings move now calls up phoenixes in the
same pool: they climb out of the circle, wheel 5 - 6.6 m out, then strike once each, one rearing at a time: a tell
with a shriek (`combat:tell` `phoenix: true`, the `screech` synth), 0.62 s red / 0.72 s blue windup, the flash, and a
committed dive that lands exactly flashLead later where he stood at the flash. Drawn filled (rate-based blobs in the
fire field, ~0.1 s each) inside stroke outlines on the letter grid (leading edges, jagged feathers, hooked beak,
scowl, tail streamers), white-hot eyes and heart. First pass drew in plain `fire` with few blobs and read as a red
smear; the script ink for the fill, hotter blobs, a 1.35 scale and outlines made the bird read at 11 m and at the
game camera. Tests: integ `phoenix` (new), `brood` / `broodbusy` on `?phoenix=off`, `lab` (accepts their red / blue),
`sfx`, `pressure` green. Perf (five, phase 3, RTX 4090): +0.08 ms script, render within noise, ~2,500 fire blobs.

**Open:** the owner picks a / b / c (shots in `.review/phoenix/`, not committed); b reads dim at the game camera.
