import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { mulberry32, range, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import { prep, lumpy, carve, mul } from './forest.js';

// THE END OF THE MAP (ADR-roam-whole-map; the owner, 2026-12-01: "don't ever have the player run into invisible
// walls. allow the player to roam everywhere and make sure there are no holes at the very borders to make it look
// like natural walls that stop the player"). Until then every level but Cinderwood held the hero in a bare circle
// (CONFIG.world.playerBound: 28 to 40 m) out in open scenery, and its boss in a smaller one. Now every level ends
// at something that stands: Cinderwood's ridge (forest.js), and here, for the others, the same idea in their own
// stone: a closed ring of crags (prop art, breakable: they chip and crumble to rubble that still blocks), two rows
// deep, wobbling round the level's centre; in the two cities heaps of fallen concrete; in the grove the canes
// themselves (no new stone: the ground ends where the wall of canes is solid); in the cathedral the town's houses
// (cathedralSet.js `townGround`).
//
// The ground that ring leaves (world/edge.js WALK mode: `edge: { base, walk: { at } }`) is the hero's AND every
// duelist's (duelist.js `bound`, edge.js resolveOn 'boss'): the whole map is the combat zone, and what stops anyone
// is what is drawn. A set that already has an edge (Cinderwood) keeps its own.
//
//   addBorder(set, level, colliders)   appends the ring's pieces to set.breakables and sets set.edge and
//                                      set.border (the spec); returns the spec or null. levels/index.js wraps
//                                      every level's buildSet with it (`bordered`), so whatever builds a set
//                                      (the world, the tests, the cost budget) gets its end
//   BORDERS[levelId]                   the spec per level (below)

/**
 * Per level: `r` m (the line the crags' inner faces stand on; the ground ends `inset` m past it), `wob` its wobble
 * ([amplitude m, lobes, phase] each), `kind` 'crag' | 'heap' | 'none' (the set closes itself; `at` its ground), `col`
 * the stone's albedo, `step` m between crags, `size` / `h` [min, max] m, `back` a second row `out` m further,
 * taller. `hp` a crag's structure (as Cinderwood's: ~9), `brick` its bricks x BREAK.chip.brick (far from the fight:
 * coarse, its triangles down). The radius is past the scenery that matters (the bonfire and its path, the landmarks)
 * and short of where the fog swallows a stone.
 */
const ROW = Object.freeze({ step: 2.1, size: Object.freeze([1.25, 1.9]), h: Object.freeze([2.4, 4.6]), out: 1.15 });
const BACK = Object.freeze({ out: 3.0, size: Object.freeze([1.5, 2.2]), h: Object.freeze([3.8, 6.2]) });
const HEAP = Object.freeze({ step: 2.3, size: Object.freeze([1.6, 2.3]), h: Object.freeze([1.9, 3.3]), out: 1.3, flat: 0.75 });
const HEAP_BACK = Object.freeze({ out: 3.4, size: Object.freeze([2.0, 2.8]), h: Object.freeze([2.6, 4.4]) });
const WOB = Object.freeze([Object.freeze([1.4, 3, 0.7]), Object.freeze([0.8, 7, 2.1]), Object.freeze([0.4, 13, 4.0])]);
export const BORDER_TUNING = Object.freeze({ inset: 0.25, hp: 9, stub: 0.85, brick: 3, pathH: 1.25, seed: 7301, back: false });

export const BORDERS = Object.freeze({
  // the ruined sect's mountainside: ash-grey crags beyond the dead trees
  ash: Object.freeze({ kind: 'crag', r: 46, col: [0.11, 0.11, 0.12] }),
  // the crater's outer wall: black glassy rock
  starless: Object.freeze({ kind: 'crag', r: 46, col: [0.11, 0.1, 0.13] }),
  // the badlands: red clay buttes in a ring (the crown, `?ring=c`, has its own rim and its own walk edge: skybreakRing.js)
  ring: Object.freeze({ kind: 'crag', r: 46, col: [0.19, 0.125, 0.09], skip: () => lookOf('ring', 'a', 'a') === 'c' }),
  // the terrace's hillside: mossy grey rock among the dead trees
  fox: Object.freeze({ kind: 'crag', r: 46, col: [0.1, 0.11, 0.1] }),
  // the hall stands in the dark: black stone round it, green in its clefts
  code: Object.freeze({ kind: 'crag', r: 41, col: [0.06, 0.08, 0.065] }),
  // the city: heaps of fallen concrete where the blocks came down
  city: Object.freeze({ kind: 'heap', r: 40, col: [0.14, 0.14, 0.145] }),
  veil: Object.freeze({ kind: 'heap', r: 37, col: [0.13, 0.13, 0.14] }),
  // the False Saint: the cathedral's town closes itself (cathedralSet.js); the Nave and the Last Foundry, soot-black rock
  foundry: Object.freeze({ kind: 'crag', r: 44, col: [0.1, 0.09, 0.09] }),
  // the grove: the wall of canes is the end (denseBamboo.js closes it with colliders out to `canes` m); its ground
  // ends just behind their first row, and behind the bonfire as far as the canes leave open
  grove: Object.freeze({ kind: 'none', at: (a) => groveAt(a) }),
});

/** The grove's ground (m from its centre) at angle a: the first canes with colliders at ~25.6 m all round; south, past
 *  the bonfire (0, 24), the canes start ~4 m behind it. */
function groveAt(a) {
  const x = Math.cos(a), z = Math.sin(a);
  // (the bonfire's pocket: a narrow lobe south, where the stepping stones end)
  const south = z > 0 ? Math.max(0, 1 - Math.abs(x / z) / 0.28) : 0;
  return 25.6 + 2.6 * south;
}

/** A geometry's top (m). */
function topOf(g) {
  g.computeBoundingBox();
  return g.boundingBox.max.y;
}

/** The ring's line at angle a: `r` with its wobble. */
export function borderLine(spec, a) {
  let r = spec.r;
  for (const [amp, lobes, ph] of spec.wob ?? WOB) r += amp * Math.sin(lobes * a + ph);
  return r;
}

/** A crag of the ring (undergrowth.js buildCrag in the level's stone): a tall rough rock, wider at its foot. A
 *  `heap` is flatter and wider, its top broken: a pile of fallen concrete. */
function buildStone(rng, x, z, w, h, yaw, col, heap) {
  const g = prep(new THREE.IcosahedronGeometry(1, 0));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = 1 - (heap ? 0.15 : 0.35) * Math.max(0, y);
    p.setX(i, p.getX(i) * t);
    p.setZ(i, p.getZ(i) * t);
  }
  g.scale(w, h * 0.55, w * range(rng, heap ? 0.85 : 0.7, heap ? 1.1 : 0.95));
  lumpy(g, w * (heap ? 0.38 : 0.3), 1.2 / w, rng() * 99);
  g.rotateZ((rng() - 0.5) * (heap ? 0.35 : 0.22));
  g.rotateY(yaw);
  g.translate(x, h * (heap ? 0.36 : 0.42), z);
  carve(g, {
    col: (px, py, pz) => mul(col, 0.62 + 0.55 * fbm2(px * 1.2 + x, pz * 1.2 + py * 0.7, 2)),
    moss: heap ? 0 : (px, py, pz, nx, ny) => (ny > 0.55 ? 0.6 : py < 0.6 ? 0.35 : 0.05),
    ink: 0.95,
    ao: (px, py) => 0.45 + 0.55 * Math.min(1, py / (h * 0.8)),
  });
  return g;
}

/** What a crag leaves when it crumbles: one low heap of scree (a single facetted lump: the ring is long, its rubble
 *  cheap), still as wide as the crag's foot so the ring stays shut. */
function buildScree(rng, x, z, w, col) {
  const g = prep(new THREE.IcosahedronGeometry(1, 0));
  g.scale(w * 0.95, range(rng, 0.7, 1.0), w * 0.85);
  lumpy(g, w * 0.25, 1.4 / w, rng() * 99);
  g.rotateY(rng() * TAU);
  g.translate(x, 0.15, z);
  carve(g, { col: (px, py, pz) => mul(col, 0.6 + 0.5 * fbm2(px * 2.1 + x, pz * 2.1 + py, 2)), ink: 0.9, ao: (px, py) => 0.5 + 0.5 * Math.min(1, py / 0.8) });
  return g;
}

/**
 * Close the level's map (see the header). `set`: what its buildSet returned (mutated: `breakables`, `edge`);
 * `level`: levels/index.js's; `colliders`: the world's. Returns the spec used, or null.
 */
export function addBorder(set, level, colliders) {
  if (!set || set.edge || level?.stage === 'lab') return null;
  const spec = BORDERS[level?.id];
  if (!spec || spec.skip?.()) return null;
  const pb = Number(CONFIG.world.playerBound);
  if (spec.kind === 'none') {
    const at = spec.at;
    let least = Infinity;
    for (let k = 0; k < 96; k++) least = Math.min(least, at((k / 96) * TAU - Math.PI));
    set.edge = { base: Math.min(Number.isFinite(pb) ? pb : least, least), walk: { at, exact: true } };
    set.border = spec;
    return spec;
  }
  const B = BORDER_TUNING, heap = spec.kind === 'heap';
  const rng = mulberry32(CONFIG.seed + B.seed);
  const defs = Array.isArray(set.breakables) ? set.breakables : (set.breakables = []);
  const front = heap ? HEAP : ROW, back = heap ? HEAP_BACK : BACK;
  for (const row of B.back ? [front, back] : [front]) {
    const out = row.out;
    let a = -Math.PI + (row === front ? 0 : (0.5 * front.step) / spec.r);
    while (a < Math.PI) {
      const line = borderLine(spec, a), rr = line + out;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const w = range(rng, row.size[0], row.size[1]);
      // (across the way in, south: taller, a rockfall over the old road)
      const path = z > 0 && Math.abs(x) < 9;
      const h = range(rng, row.h[0], row.h[1]) * (path ? B.pathH : 1);
      const geo = buildStone(rng, x, z, w, h, -a + (rng() - 0.5) * 0.8, spec.col, heap);
      const c = colliders.add(x, z, w * 0.92, 'stone');
      defs.push({
        kind: heap ? 'heap' : 'crag', mat: 'stone', look: 'prop', x, z, r: Math.min(2.2, w * 0.95), h: topOf(geo), geos: [geo], colliders: [c],
        hp: B.hp, topples: false, cover: true, lift: 0, wreck: false, brick: B.brick, border: true,
        broken: { geos: [buildScree(rng, x, z, w, spec.col)], r: w * B.stub },
      });
      a += front.step / line;
    }
  }
  const at = (a) => borderLine(spec, a) + B.inset;
  let least = Infinity;
  for (let k = 0; k < 96; k++) least = Math.min(least, at((k / 96) * TAU - Math.PI));
  set.edge = { base: Math.min(Number.isFinite(pb) ? pb : least, least), walk: { at, exact: true } };
  set.border = spec;
  return spec;
}
