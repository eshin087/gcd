import * as THREE from 'three';
import { hash2 } from '../core/rng.js';
import { prep, carve, mul } from './forest.js';
import { limb, frustum, caught, buildWatcher, WATCHER_SUIT, WATCHER_CODE } from './landmarks.js';
import { inkFigure } from './scriptInk.js';

// The Hall of Falling Script's watchers, redressed (`?watcher=0|a|b`; read when the set is built; the default,
// `off`, builds none: the owner's pick, 2026-12-01). The
// same places, count, footprint, hp and scene tags as the men in suits (scriptHall.js `watcher`); only
// what is drawn changes, and each stays at or under their triangle count (~250).
//   0  the men in dark suits (landmarks.js buildWatcher; as shipped)
//   a  scribes: a long hemp robe, wide sleeves meeting over a scroll held before the chest, a black
//      gauze cap; robe tones and caps differ from one to the next (by place, never the layout stream)
//   b  folded-paper figures: a paper body of a few flat folds (a skirt fold, a diamond chest, folded
//      strips for arms, a faceted head), a written mark on the chest
// In the Source each is drawn in the ink's hue (scriptInk.js inkFigure), as the men were in green.

/** The scribes' colours: three robe tones (picked by place), the sash, the scroll, the face, the cap. */
export const SCRIBE = Object.freeze({
  robes: Object.freeze([[0.17, 0.155, 0.13], [0.12, 0.115, 0.1], [0.2, 0.17, 0.12]]),
  robe: [0.17, 0.155, 0.13], sash: [0.045, 0.04, 0.035], scroll: [0.42, 0.38, 0.3], rod: [0.06, 0.04, 0.025],
  skin: [0.34, 0.28, 0.24], cap: [0.02, 0.018, 0.017],
});
/** The paper figures' colours: the paper, its shaded folds, the ink of the mark. */
export const PAPER_FIG = Object.freeze({ paper: [0.4, 0.37, 0.3], fold: [0.3, 0.27, 0.21], ink: [0.02, 0.02, 0.022] });

/** Carve parts ([geo, colour]) for prop art, turned and placed (buildWatcher's way). */
function placeParts(parts, x, z, yaw) {
  const out = [];
  for (const [g, c] of parts) {
    g.rotateY(yaw);
    g.translate(x, 0, z);
    carve(g, { col: (px, py, pz, nx, ny, nz) => mul(c, 0.85 + 0.3 * hash2(Math.round(nx * 5) + 3.1, Math.round(nz * 5) + Math.round(ny * 5) * 7)), ao: caught(0.65, 1.25) });
    out.push(g);
  }
  return out;
}

/** A scribe (~1.8 m, faces +z): `col` SCRIBE or its ink form. */
export function buildScribe(x, z, yaw = 0, col = SCRIBE) {
  const P = [];
  const add = (g, c, k = 1) => P.push([g, mul(c, k)]);
  const v = hash2(x * 1.37 + 5.1, z * 0.91 - 2.3);
  const robe = col.robes ? col.robes[Math.floor(v * 2.999)] : col.robe;
  // the robe: one long fold from the floor to the shoulders, wide at the hem; the sash
  add(frustum(0, 1.44, 0.3, 0.24, 0.21, 0.13, 6, Math.PI / 6), robe, 1.05);
  add(frustum(0.9, 0.11, 0.215, 0.165, 0.21, 0.155, 6, Math.PI / 6), col.sash);
  // the wide sleeves, meeting before the chest over the scroll
  for (const sx of [-1, 1]) add(limb(new THREE.Vector3(sx * 0.22, 1.4, 0), new THREE.Vector3(sx * 0.1, 1.02, 0.2), 0.075, 0.11, 5), robe, 1.2);
  // the scroll held across, its rod's ends dark
  add(limb(new THREE.Vector3(-0.2, 1.08, 0.27), new THREE.Vector3(0.2, 1.08, 0.27), 0.045, 0.045, 6), col.scroll);
  // the neck, the head a little bowed, the cap
  add(limb(new THREE.Vector3(0, 1.44, 0), new THREE.Vector3(0, 1.55, 0.02), 0.05, 0.05, 5), col.skin, 0.8);
  const head = prep(new THREE.IcosahedronGeometry(0.11, 0));
  head.scale(0.9, 1.08, 0.98);
  head.translate(0, 1.65, 0.035);
  add(head, col.skin, 1.05);
  const cap = frustum(1.7, v > 0.5 ? 0.14 : 0.1, 0.1, 0.1, 0.08, 0.075, 4, Math.PI / 4);
  cap.translate(0, 0, 0.01);
  add(cap, col.cap);
  return placeParts(P, x, z, yaw);
}

/** A folded-paper figure (~1.8 m, faces +z): `col` PAPER_FIG or its ink form. */
export function buildPaperFigure(x, z, yaw = 0, col = PAPER_FIG) {
  const P = [];
  const add = (g, c, k = 1) => P.push([g, mul(c, k)]);
  // the skirt fold: a three-sided cone from the floor to the waist, its point forward
  add(frustum(0, 0.86, 0.27, 0.2, 0.11, 0.08, 3, Math.PI / 2), col.paper, 1.0);
  // the chest: a diamond fold, widest at the shoulders
  add(frustum(0.86, 0.62, 0.11, 0.08, 0.27, 0.11, 4), col.paper, 1.15);
  add(frustum(1.48, 0.05, 0.27, 0.11, 0.07, 0.05, 4), col.fold);
  // the arms: folded strips hanging
  for (const sx of [-1, 1]) add(limb(new THREE.Vector3(sx * 0.27, 1.44, 0), new THREE.Vector3(sx * 0.32, 0.86, 0.04), 0.06, 0.035, 3), col.fold, 1.2);
  // the head: a faceted fold on a short neck
  const head = prep(new THREE.OctahedronGeometry(0.13, 0));
  head.scale(0.85, 1.15, 0.7);
  head.translate(0, 1.67, 0.01);
  add(head, col.paper, 1.25);
  add(limb(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 1.57, 0.01), 0.035, 0.035, 3), col.fold);
  // the written mark on the chest
  const mark = prep(new THREE.BoxGeometry(0.09, 0.16, 0.02));
  mark.translate(0, 1.2, 0.115);
  add(mark, col.ink);
  return placeParts(P, x, z, yaw);
}

/**
 * A watcher of the option `style` ('0' | 'a' | 'b') at (x, z), facing yaw; `code` true in the Source
 * (drawn in `tone`, the ink's hue; the men in suits keep WATCHER_CODE in the green ink).
 */
export function buildHallWatcher(style, rng, x, z, yaw, code, tone, green) {
  if (style === 'a') return buildScribe(x, z, yaw, code ? inkFigure({ robe: SCRIBE.robe, sash: SCRIBE.sash, scroll: SCRIBE.scroll, rod: SCRIBE.rod, skin: SCRIBE.skin, cap: SCRIBE.cap }, tone) : SCRIBE);
  if (style === 'b') return buildPaperFigure(x, z, yaw, code ? inkFigure(PAPER_FIG, tone) : PAPER_FIG);
  return buildWatcher(rng, x, z, yaw, code ? (green ? WATCHER_CODE : inkFigure(WATCHER_SUIT, tone)) : WATCHER_SUIT);
}
