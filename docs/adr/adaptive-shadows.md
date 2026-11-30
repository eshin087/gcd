## ADR-adaptive-shadows — Adaptive shadows, opt-in async AUTO bench, phone step-0 ladder, PCF/relief/taps/reverb/shadowCull perf switches (2026-11-30)

- **Context:** the owner's iPhone bench (`iPhone OS 18.7`, Apple GPU, dpr 3, `1338×1638` Cinderwood) showed three
  independent bottlenecks alongside an integrated-GPU laptop blind spot:
  1. `autoQuality` spiked to **29.0 ms** (and `9 ms` on the `0.1 s` boot frame): `main.js` `autoStep` called
     synchronous `gl.readPixels` (`syncGpu()`) on all 20 untimed `B.warm` frames plus the timed frames, and
     `pipeline.setSize` synchronously built unused zoom-ladder steps `> 0` on phones where `camera.userData.zoomArtOff`
     holds step 0.
  2. `shadows, redrawn` cost **4.3–11.0 ms** on Cinderwood (498k shadow tris rasterized into a `2048×2048` shadow
     map), and `CONFIG.autoQuality.floor = 1` made the `1024` shadow steps (which only lived at `0.75x`/`0.5x`)
     unreachable; meanwhile `game.liteWorld` (ADR-216) was gated on `game.touch?.active`, leaving 1x non-touch iGPU
     laptops with zero step-downs at the floor.
  3. Per-pixel shadow sampling ran 9-tap software PCF (18 fetches on ground/floors/carved stones), the ground relief
     bake allocated 54 MB of `RGBA32F`, the wyrm ASCII pass ran 16 extra source taps per cell (`phase2` `letters`
     4.5 ms on iPhone), Cinderwood cast shadows for 107k beyond-ridge `deepForest` + 29k low `brush` + flat slabs,
     and audio convolution ran a 2.8 s stereo IR continuously.
- **Decision:**
  1. **Zero-visual-change phone deferral (always on):** `pipeline.js` `_buildZoomLadder` (backed by ADR-317's single
     unified `_wyrmAtlasCache`, `_gridCache`, and `_heroAtlasCache` caches with 24-entry pruning and fresh-only
     `initTexture` uploads) builds step 0 only while `camera.userData.zoomArtOff` is true, lazily expanding in
     `updateZoomArt()` if `zoomArtOff` ever clears. `applyQuality()` skips redundant `setGrassQuality` calls.
  2. **A/B switches behind URL params + Lab `PERF` section (today's behaviour is the default for every switch):**
     - `?asyncBench=1` (`autoQuality.js` `createAutoBench` + `asyncBenchFromSearch`, `main.js`, reload; default off =
       today's blocking `gl.readPixels` benchmark so starting quality tiers never change by default): skips GPU waits
       during `B.warm`, measures via async `gpuT.poll()` where timer queries exist or non-blocking WebGL2 `gl.fenceSync`
       + `gl.clientWaitSync(..., 0, 0)` polling on no-timer GPUs (iOS Safari), and guarantees a tier pick even if the
       120-poll cap expires or `WAIT_FAILED` occurs (error-guarded via `safe()`). Both default and `?asyncBench=1` run
       to completion even if the game leaves `'title'` immediately (boss rush / quick BEGIN tap), so `game.autoBench` is
       always populated.
     - `?autoShadow=1` (`config.js` `stepsAutoShadow`, `autoQuality.js` `setAutoShadow`, live): drops shadows to
       `1024` on the first step down (`1.5x`) and keeps a `1x/1024` step at the `1x` floor without undoing
       shadow-only steps on quiet vsync windows.
     - `?liteAuto=1` (`autoQuality.js`, `main.js`, live) + direct Lab `liteWorld` (`auto`/`on`/`off`): lets
       `game.liteWorld` engage on any GPU-bound device pinned at the floor (including non-touch iGPU laptops).
     - `?shadowPcf=9|4|hw` (`shaderLib.js`, `pipeline.js`, reload): `9` (default 3×3), `4` (4-tap RGSS, -55%
       fetches, temporally stable), `hw` (WebGL2 `sampler2DShadow` `LessEqualCompare` + `LinearFilter` 4-tap
       bilinear = 16-sample smoothness in 4 fetches; `shadowRT` is depth-cleared at init before `warmDraw` so
       WebGL2 never sees an uninitialized sampler mismatch, and verified compatible with `ShadowCache`
       `gl.blitFramebuffer`).
     - `?shadowSingle=1` (`shaderLib.js`, reload): caches the first `shadowAt` lookup per fragment (`_shVal`) and
       reuses it across cell-center and per-pixel reads (`ground.js:270/:334`, `dragonFloor.js:344/:407`,
       `materials.js:918/:936`), halving shadow fetches on ground, dragon floors, and carved stones at the cost of
       cell-blockier shadow edges.
     - `?reliefHalf=1` (`ground.js`, live re-bake): allocates `uReliefN`/`uReliefR` as `THREE.HalfFloatType` (54 →
       27 MB, safe fallback to `FloatType`).
     - `?wyrmTaps=16|9|4` (`pipeline.js`, live, inside ADR-312's `uHasWyrm && inBox` block): `16` (4×4 default),
       `9` (3×3), `4` (reuses the 4 cell-hit taps).
     - `?reverb=full|lite|off` (`dsp.js`, `audio.js`, live): `full` (2.8 s stereo default), `lite` (1.1 s mono,
       ~5× lighter FFT), `off` (convolver bypassed, `reverbIn` sink retained).
     - `?shadowCull=1` (`forest.js`, live): removes beyond-ridge `deepForest` (107k tris), low `brush` (29k tris),
       flat `flagstones`/`flagstoneShards`, and low `rockRubble` from `LAYER_CASTER` (-136.8k / -23.9% Cinderwood shadow tris).
- **Consequences:**
  - All defaults match `origin/main` (0 pixel change, unchanged blocking AUTO start-up tier, exact `cost.mjs` match across all 10 levels + `@phone`).
  - Covered in `tests/integration/autoq.mjs` (`autoShadow`, `benchMachine` — blocking default, `?asyncBench=1` timer/fence/120-poll timeout/`WAIT_FAILED`/off-title completion/error guard, `zoomStep0` phone deferral + unified `#242` caches, and `perfSwitches`).
  - Verified on real desktop GPU WebGL2 (Chrome, 4K `3840×2160`) with `glError === 0`, `shadowCache.off === false`, and 0 console errors across every switch and combo (including Ashfall `shadowPcf=hw` + `grass.js` vertex `shadowAtFast`):
    - Cinderwood forced shadow redraw (`571,985` tris, `2048`): `0.132 ms` → `0.110 ms` (`-16.7%`, `435,213` tris) with `?shadowCull=1` → `0.074 ms` (`-43.9%`) at `1024` → `0.058 ms` (`-56.1%`) with `1024 + shadowCull=1` (`0.056 ms`, `-57.6%` with all switches + `1024`).
    - Halcyon Plaza (`city`) forced shadow redraw: `0.060 ms` → `0.036 ms` (`-40.0%`) at `1024` → `0.029 ms` (`-51.7%`) with `hw+single+lite+1024`.
    - Halcyon Plaza interleaved 4K scene pass (2 rounds, warm GPU): `3.571 ms` → `2.425 ms` (`-32.1%`) `?shadowPcf=4`, `2.715 ms` (`-24.0%`) `?shadowPcf=hw`, `3.000 ms` (`-16.0%`) `?shadowSingle=1`, `2.873 ms` (`-19.5%`) `hw+single`, `1.250 ms` (`-65.0%`) `?lite=1`, `1.216 ms` (`-66.0%`) `hw+single+lite`. On Cinderwood the desktop 4K scene pass is ground/grass/tree-bound (`2.313 ms` vs `2.260 ms` `-2.3%` with `shadowPcf=4`), and `asciiMat` stays `0.22 ms` (`?wyrmTaps=9|4` cuts Wyrm taps 44%/75% for iPhone `phase2` where `letters` hit `4.5 ms`).
    - `?reliefHalf=1`: halves relief VRAM `54 → 27 MB` (`reliefType: "half"`), same-frame `640×360` diff `58 / 230,400 px` (`0.025%`, `mae = 0.0004`).
  - Owner can A/B compare every switch on iPhone and iGPU laptop from the Lab `PERF` section or URL parameters.
