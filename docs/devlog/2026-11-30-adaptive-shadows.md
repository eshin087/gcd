## 2026-11-30 — Adaptive quality, opt-in async bench, phone step-0 ladder and A/B shadow/perf switches (`gemini/perf-adaptive-shadows`, ADR-adaptive-shadows)

**Goal:** address `autoQuality` stalls and shadow/render bottlenecks measured on the owner's iPhone and non-touch iGPU
laptops behind clean opt-in switches (today's behaviour as default), rebased cleanly onto `origin/main` after PR #237
(ADR-312), PR #242 (ADR-317), and PR #258 (ADR-history-fragments).

**Changed:**
- Unconditional 0-pixel fix: `pipeline.js` `_buildZoomLadder` builds step 0 only while `camera.userData.zoomArtOff`
  holds (expanding lazily in `updateZoomArt`), unified on top of ADR-317's `_wyrmAtlasCache`/`_gridCache`/`_heroAtlasCache`
  (24-entry pruning, fresh-only `initTexture` uploads); `applyQuality` skips redundant `setGrassQuality` calls.
- Opt-in URL switches + Lab `PERF` section (all off/today by default): `?asyncBench=1` (`createAutoBench` async
  `gpuTimer` / WebGL2 `fenceSync` with guaranteed tier pick on 120-poll timeout/`WAIT_FAILED` and error-guarded finish;
  both default blocking and `?asyncBench=1` complete even when leaving `'title'` immediately), `?autoShadow=1`,
  `?liteAuto=1` (+ Lab `liteWorld` auto/on/off), `?shadowPcf=9|4|hw`, `?shadowSingle=1` (reuses first lookup across
  cell-center and per-pixel reads; cell-blockier edges tradeoff), `?reliefHalf=1`, `?wyrmTaps=16|9|4` (inside ADR-312's
  `uHasWyrm && inBox` block), `?reverb=full|lite|off`, `?shadowCull=1`.

**Verified:** post-rebase `autoq` (including `benchMachine` + `zoomStep0` + `autoShadow` + `perfSwitches`), `world`,
`cost`, `dpfloor`, `dgGrass`, `groundfx`, `glyphcheck`, `changelogcheck`, `changedcheck`, `pagecheck`, `servecheck`,
`npm run build`, and headless WebGL2 Chrome smoke check (combined `#237 + #242 + #239` `glError === 0`, `0` console
errors, off-title `autoBench` completion on both default and `?asyncBench=1`).

**Next:** owner A/B testing on iPhone and iGPU laptop.
