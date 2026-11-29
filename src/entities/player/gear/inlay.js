// The white inlays' switch (costume 11's shirt, trousers and front robe panels, ADR-291): `?inlay=1|2` draws them. Their
// material (model.js HERO_INK `inlay`) is made only then (INLAY_ONLY_MATS), so a rig without them builds exactly as
// before: every material draws a uuid from Math.random, which the seeded sims replay.
// `?inlay=1` fine strokes (2.6 cm: crisp up close, faint at the game camera, where a letter cell spans about 5 cm of
// him); `?inlay=2` bold ones (4 cm: they read at the game camera, heavy up close). The owner picks.
export const INLAY_MODE = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('inlay') : null;
    return q === '1' || q === '2' ? q : null;
  } catch {
    return null;
  }
})();
export const INLAY_ON = INLAY_MODE != null;
export const INLAY_ONLY_MATS = ['inlay'];
