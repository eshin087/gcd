import { commitOn } from './commit.js';

// WHERE A BEAM REALLY RUNS (`?commit=a`; ADR-straight-line). Every figure is DRAWN leaning away from the camera (player/model.js
// installLean): the higher a point of him, the further up the screen it is drawn, a boss's eyes about 1.1 m, his palm 0.7 m. It is
// the picture's business only: the hero's blade and every melee blow are judged on the upright body. But a beam left the eyes, or
// the palm, AS DRAWN and was judged along the line from there. Fired up or down the screen that is the same line; fired across it,
// it ran up to a metre beside the spot it was aimed at. Measured 2026-12-22, a hero who stands still, from eight sides: The Stare
// passed him from the two sides and White Glare from up to four, unhurt and with nothing to parry. With 'a' it starts from the
// real eyes, and its far end is drawn with the lean of what stands there, so the light crosses the drawn hero where the real beam
// crosses the real one. Off, both offsets are 0: today's line exactly.

/** How far from its real place a point `y` m above the feet of whoever it belongs to is drawn: m along x and z, into `out`. */
export function drawnOff(d, y, out) {
  const L = d.lean, k = commitOn() && Number.isFinite(y) ? (L?.k || 0) * y : 0;
  out.x = k * (L?.dx || 0);
  out.z = k * (L?.dz || 0);
  return out;
}
