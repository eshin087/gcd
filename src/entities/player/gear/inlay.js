// The white inlays on costume 11's shirt, trousers and front robe panels (ADR-291). The owner picked the fine strokes
// ("lets go with the fine lines"): on by default, 2.6 cm (`1`: crisp up close, a few lighter letters at the game
// camera, where a letter cell spans about 5 cm of him); `?inlay=2` the bold ones (4 cm), `?inlay=0` none. Their
// material (model.js HERO_INK `inlay`) is made only for a rig whose worn items ask for it (an item's `mats`, while the
// inlays are on: INLAY_ONLY_MATS), so every other rig builds exactly as before: every material draws a uuid from
// Math.random, which the seeded sims replay.
export const INLAY_MODE = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('inlay') : null;
    return q === '0' ? null : q === '2' ? '2' : '1';
  } catch {
    return '1';
  }
})();
export const INLAY_ON = INLAY_MODE != null;
export const INLAY_ONLY_MATS = ['inlay'];
