- **Opt-in performance switches for adaptive quality, shadows and audio** (2026-11-30, ADR-adaptive-shadows).
  *Changed:* phones (`camera.userData.zoomArtOff`) build only zoom-ladder step 0 in `pipeline.setSize` (lazily
  expanding in `updateZoomArt` if `zoomArtOff` clears) on top of ADR-317's unified atlas caches, and
  `applyQuality` skips redundant `setGrassQuality` calls (zero visual change). *Added (all behind URL parameters
  and the Lab `PERF` section, today's behaviour as default):* `?asyncBench=1` (non-blocking start-up AUTO
  benchmark via `gpuTimer` / WebGL2 `fenceSync`, completing even if the game leaves `'title'` immediately and
  picking a tier even on fence timeout/failure; today's blocking `gl.readPixels` benchmark stays the default),
  `?autoShadow=1` (1024 shadow step on step-down and at the 1x floor), `?liteAuto=1` (non-touch automatic lite
  world + live Lab `liteWorld` toggle), `?shadowPcf=9|4|hw` (4-tap RGSS or WebGL2 hardware `sampler2DShadow`
  PCF), `?shadowSingle=1` (reuses the first `shadowAt` lookup per fragment across cell-center and per-pixel
  reads, halving shadow fetches on ground/floors/carved stones at the cost of cell-blockier shadow edges),
  `?reliefHalf=1` (half-float 27 MB ground relief bake), `?wyrmTaps=16|9|4` (fewer wyrm ASCII source taps),
  `?reverb=full|lite|off` (1.1 s mono or bypassed audio reverb), and `?shadowCull=1` (excludes beyond-ridge
  `deepForest`, low `brush`, flagstones and rubble from Cinderwood's moon shadow pass).

## What's new
- Phones skip building unused zoom-level letter atlases on start-up and quality changes, keeping automatic
  quality transitions lighter with no change to how the game looks.
- Added opt-in performance options (all off by default so the game looks, sounds and adapts as before) to try
  on slower phones and laptops: adaptive 1024 shadows, automatic lite world on laptops, faster shadow filtering,
  single-sample ground shadows with blockier shadow edges, half-precision ground relief, lighter wyrm lettering,
  lighter or off reverb, outer forest shadow culling, and a non-blocking start-up benchmark.
