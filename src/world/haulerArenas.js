import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createDragonObjectMaterial, createCarvedGlyphMaterial, createPropArtMaterial } from '../render/materials.js';
import { markCaster } from '../render/pipeline.js';
import { mulberry32, range, hash2, fbm2 } from '../core/rng.js';
import { CONFIG } from '../core/config.js';
import { TAU } from '../core/math.js';
import { prep, carve, mul, slabGeometry, SLAB_LOOK, buildBonfire, buildRubble, geosHeight } from './forest.js';
import { facetCol } from './landmarks.js';
import { bx, cy, rod, place } from './foundryProps.js';
import { buildTree, buildSkyDome } from './townProps.js';

// PROTOTYPE, NOT A LEVEL: three block-out arenas for the Hauler (`?boss=hauler&haulerStage=highway|yard|quarry`,
// entities/enemies/hauler/level.js), shown to the owner so its charges, shells, missiles and burrowing can be seen
// in each place before one is built as the Hauler's own level. Shapes and layout only, by day (the owner's picks for
// stages: daylight, a place that says where it is, no people, nothing black over the fight): boxes and cylinders
// through the prop art path, every piece that stands in reach a breakable (bites, topples, fire on wood).
//   highway  THE INTERCHANGE: a six-lane highway under an overpass, stalled cars, a jackknifed trailer, a sign gantry
//   yard     THE BREAKER'S YARD: a scrapyard, stacks of crushed cars, containers, a crane with its magnet, a crusher
//   quarry   THE QUARRY: a pale limestone pit, its benches stepping up round the fight, a giant haul truck, a conveyor
// The floor is carved slabs (its paint thin carved strips), the far scenery one static prop-art mesh. No Math.random:
// the set's streams.

export const HAULER_STAGES = Object.freeze(['highway', 'yard', 'quarry']);

/** The stage a URL asks for (`?haulerStage=`), or null. */
export function haulerStageOf(search) {
  let v = null;
  try {
    v = new URLSearchParams(search ?? '').get('haulerStage');
  } catch {
    v = null;
  }
  v = (v ?? '').trim().toLowerCase();
  return HAULER_STAGES.includes(v) ? v : null;
}

// ---------------------------------------------------------------- shared helpers
const edgeBand = (px, py, pz, nx, ny) => (ny > 0.5 && ny < 0.95 ? 1 : 0);
const lit = (nx, ny, nz) => 0.8 + 0.22 * (Math.abs(nx) * 0.9 + ny * 1.1 + Math.abs(nz) * 0.75);
/** Carve parts [[geo, col | fn, k?]] for prop art; returns the geos (local frame). */
function ink(parts, H = 3, ao0 = 0.55) {
  for (const [g, col, k = 1] of parts) {
    carve(g, { col: typeof col === 'function' ? col : facetCol(col, k), ao: (px, py) => ao0 + (1 - ao0) * Math.min(1, Math.max(0, py) / H), edge: edgeBand });
  }
  return parts.map((p) => p[0]);
}
/** A worn colour: the base x a slow blotch (world position). */
const worn = (col, f = 0.9, seed = 0) => (px, py, pz, nx, ny, nz) => mul(col, (0.72 + 0.34 * fbm2(px * f + seed, pz * f + py * 0.7 - seed, 2)) * lit(nx, ny, nz));
/** Corrugated sheet: ribs every 0.3 m along u (a function of the position). */
const ribbed = (col, along = 'x') => (px, py, pz, nx, ny, nz) => {
  const u = along === 'x' ? px : along === 'z' ? pz : py;
  const rib = 0.82 + 0.22 * Math.abs(Math.sin(u * 10.5));
  return mul(col, rib * (0.78 + 0.3 * fbm2(px * 0.8 + pz * 0.6, py * 0.9, 2)) * lit(nx, ny, nz));
};
/** A wheel standing on its edge, its axle along local x, centred on (x, y, z). */
function wheel(r, t, x, y, z, sides = 10) {
  const g = prep(new THREE.CylinderGeometry(r, r, t, sides, 1));
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
/** A disc lying flat (a tyre on its side, a drum's lid). */
const flat = (r, t, x, y, z, sides = 10) => cy(r, r, t, x, y, z, sides);
/** A sloping box from (x, y0, z0) to (x, y1, z1) along local z, w wide, t thick (a ramp, a boom, a belt). */
function slope(w, t, x, y0, z0, y1, z1) {
  const len = Math.hypot(z1 - z0, y1 - y0);
  const g = bx(w, t, len);
  g.translate(0, -t / 2, 0);
  g.rotateX(-Math.atan2(y1 - y0, z1 - z0));
  g.translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

// palette (linear albedo, by day)
const K = Object.freeze({
  asphalt: [0.085, 0.085, 0.09],
  asphaltWorn: [0.11, 0.105, 0.1],
  white: [0.62, 0.6, 0.55],
  yellow: [0.62, 0.44, 0.07],
  concrete: [0.3, 0.29, 0.27],
  concreteDark: [0.17, 0.165, 0.16],
  gravel: [0.2, 0.185, 0.16],
  steel: [0.2, 0.205, 0.215],
  steelDark: [0.07, 0.072, 0.078],
  rubber: [0.03, 0.03, 0.032],
  glass: [0.06, 0.09, 0.12],
  signGreen: [0.03, 0.2, 0.1],
  rust: [0.22, 0.1, 0.045],
  rustDark: [0.11, 0.05, 0.025],
  dirt: [0.27, 0.22, 0.165],
  oil: [0.05, 0.045, 0.04],
  cat: [0.33, 0.225, 0.025], // machinery yellow (brighter glowed)
  catDark: [0.3, 0.2, 0.03],
  lime: [0.36, 0.34, 0.29], // the quarry's limestone
  limeDark: [0.24, 0.22, 0.185],
  limeFloor: [0.4, 0.38, 0.33],
  wood: [0.2, 0.12, 0.06],
  red: [0.32, 0.05, 0.035],
  burnt: [0.035, 0.03, 0.028],
});
const CAR_COLS = [[0.4, 0.07, 0.05], [0.5, 0.5, 0.48], [0.08, 0.14, 0.3], [0.3, 0.31, 0.32], [0.36, 0.26, 0.035], [0.06, 0.2, 0.12], [0.06, 0.06, 0.065]];
const BOX_COLS = [[0.34, 0.08, 0.05], [0.07, 0.17, 0.32], [0.08, 0.24, 0.12], [0.45, 0.2, 0.04], [0.28, 0.28, 0.27], [0.4, 0.36, 0.1]];

// ---------------------------------------------------------------- shared builders (local frame, +z forward)
/** A car: body, cabin with its glass, four wheels, lamps. `rust` 0..1 its paint gone to rust (the yard). */
function buildCar(rng, col, { rust = 0, wheels = 4 } = {}) {
  const c = rust > 0 ? (px, py, pz, nx, ny, nz) => {
    const r = fbm2(px * 1.6 + 7, pz * 1.6 + py, 2) < rust ? K.rust : col;
    return mul(r, (0.75 + 0.3 * fbm2(px * 3, pz * 3 + py, 2)) * lit(nx, ny, nz));
  } : worn(col, 1.2);
  const parts = [
    [bx(1.8, 0.7, 4.3, 0, 0.3, 0), c],
    [bx(1.55, 0.55, 2.1, 0, 1.0, -0.25), c],
    [bx(1.6, 0.42, 0.08, 0, 1.03, 0.82), K.glass, 1.4], [bx(1.6, 0.4, 0.08, 0, 1.05, -1.32), K.glass, 1.4],
    [bx(1.84, 0.12, 0.1, 0, 0.55, 2.14), [0.6, 0.58, 0.5], 1.2], [bx(1.84, 0.12, 0.1, 0, 0.62, -2.14), K.red, 1.3],
  ];
  const spots = [[-0.88, 1.35], [0.88, 1.35], [-0.88, -1.35], [0.88, -1.35]];
  for (let i = 0; i < Math.min(4, wheels); i++) parts.push([wheel(0.36, 0.26, spots[i][0], 0.36, spots[i][1]), K.rubber]);
  const geos = ink(parts, 1.6, 0.5);
  const burnt = ink([[bx(1.75, 0.45, 4.1, 0, 0.15, 0), K.burnt], [bx(1.4, 0.25, 1.6, 0, 0.6, -0.3), mul(K.burnt, 0.8)]], 1, 0.6);
  return { geos, burnt };
}
/** A concrete jersey barrier 3 m long along local z. */
function buildBarrier(len = 3) {
  return ink([[bx(0.62, 0.3, len, 0, 0, 0), worn(K.concrete, 1.4)], [bx(0.3, 0.55, len, 0, 0.3, 0), worn(K.concrete, 1.4, 3)], [bx(0.34, 0.05, len, 0, 0.85, 0), K.concreteDark]], 1, 0.6);
}
/** A lamp post on a shoulder, its arm over the road (local +x). */
function buildLampPost(h = 8) {
  return ink([[cy(0.16, 0.1, h, 0, 0, 0, 6), K.steel], [bx(2.2, 0.1, 0.1, 1.05, h - 0.2, 0), K.steel], [bx(0.7, 0.16, 0.36, 2.05, h - 0.36, 0), [0.55, 0.55, 0.5], 1.3], [cy(0.28, 0.24, 0.5, 0, 0, 0, 6), K.concreteDark]], h, 0.6);
}
/** A shipping container (6.1 x 2.6 x 2.44), its doors at local +z, ribbed sides. */
function buildContainer(col) {
  const parts = [[bx(2.44, 2.6, 6.1, 0, 0, 0), ribbed(col, 'z')]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push([bx(0.18, 2.62, 0.18, sx * 1.16, 0, sz * 2.98), mul(col, 0.55)]);
  for (const sx of [-0.55, -0.2, 0.2, 0.55]) parts.push([bx(0.06, 2.3, 0.06, sx, 0.15, 3.07), K.steelDark]);
  parts.push([bx(2.5, 0.12, 6.16, 0, 2.55, 0), mul(col, 0.7)]);
  return ink(parts, 2.6, 0.6);
}
/** A crushed car cube 1.6 x 1.1 x 2.3 (the yard), a mix of colours and rust. */
function crushedCube(rng, y0) {
  const col = BOX_COLS[(rng() * BOX_COLS.length) | 0];
  const g = bx(1.6, 1.0, 2.3, range(rng, -0.08, 0.08), y0, range(rng, -0.1, 0.1), range(rng, -0.08, 0.08));
  const f = (px, py, pz, nx, ny, nz) => {
    const band = Math.abs(Math.sin(py * 14 + px * 3)) > 0.7 ? 0.7 : 1;
    const r = fbm2(px * 2 + y0 * 5, pz * 2 + py, 2) < 0.45 ? K.rust : col;
    return mul(r, band * (0.7 + 0.35 * hash2(Math.floor(px * 4), Math.floor(py * 6 + pz * 3))) * lit(nx, ny, nz));
  };
  return [g, f];
}
/** A tyre pile: tyres lying flat, n high. */
function buildTyres(rng, n) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const x = range(rng, -0.12, 0.12), z = range(rng, -0.12, 0.12);
    parts.push([flat(0.46, 0.24, x, i * 0.25, z, 10), K.rubber, 1.3], [flat(0.24, 0.26, x, i * 0.25, z, 8), [0.012, 0.012, 0.014]]);
  }
  return ink(parts, 1.5, 0.6);
}
/** Oil drums: 3 to 5 standing, one fallen. */
function buildDrums(rng, n = 4) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng(), d = i ? 0.6 : 0, col = [K.red, [0.08, 0.17, 0.3], K.cat, K.steel][i % 4];
    parts.push([cy(0.3, 0.3, 0.9, Math.cos(a) * d, 0, Math.sin(a) * d, 9), worn(col, 2.2)]);
    parts.push([flat(0.31, 0.04, Math.cos(a) * d, 0.42, Math.sin(a) * d, 9), mul(col, 0.6)]);
  }
  return ink(parts, 1, 0.6);
}
/** A gravel cone r across, h tall (the quarry's stockpiles; carved pale). */
function buildCone(rng, r, h, col) {
  const g = prep(new THREE.ConeGeometry(r, h, 14, 3));
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    if (y > 0.05 && y < h - 0.05) {
      const k = 1 + 0.12 * (fbm2(x * 0.9 + r, z * 0.9, 2) - 0.5);
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
  }
  const tone = (px, py, pz, nx, ny, nz) => mul(col, (0.75 + 0.35 * hash2(Math.floor(px * 5), Math.floor(pz * 5 + py * 5))) * lit(nx, ny, nz));
  return ink([[g, tone]], h, 0.6);
}

// ---------------------------------------------------------------- the stage machinery
const FLOOR = Object.freeze({ x0: -36, x1: 36, z0: -38, z1: 40, cell: 3 });

/**
 * Build one stage. spec: { floorTone(x, z, i, j) → col fn | null (no slab: the ground), build(ctx), sky, grass(x, z),
 * paint: [[x0, z0, x1, z1, col]] thin strips on the floor }. Returns a set (world.js's shape; the training room's).
 */
function buildStage(U, colliders, spec, seed) {
  const pr = mulberry32(CONFIG.seed + seed), br = mulberry32(CONFIG.seed + seed + 1), sr = mulberry32(CONFIG.seed + seed + 2);
  const slabGeos = [], slabs = [], scenery = [], noShadow = [], propGeos = [], breakables = [];
  // ---- the floor: slabs where the stage paves it
  const F = FLOOR;
  for (let z = F.z0 + F.cell / 2, j = 0; z < F.z1; z += F.cell, j++) {
    for (let x = F.x0 + F.cell / 2, i = 0; x < F.x1; x += F.cell, i++) {
      const tone = spec.floorTone(x, z, i, j);
      if (!tone) continue;
      // (seamless: asphalt, dirt and gravel have no joints; the slabs overlap a little and carry no rim)
      const w = F.cell + 0.04, pts = [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]];
      const g = slabGeometry(pts, { top: 0.03, inset: 0.001, drop: 0.001 });
      g.translate(x, 0, z);
      carve(g, { col: tone, ao: 0.95, edge: 0 });
      slabGeos.push(g);
      slabs.push({ x, z, r: w * 0.71, outline: pts.map(([a, b]) => [x + a, z + b]) });
    }
  }
  for (const [x0, z0, x1, z1, col] of spec.paint ?? []) {
    const g = bx(x1 - x0, 0.025, z1 - z0, (x0 + x1) / 2, 0.03, (z0 + z1) / 2);
    carve(g, { col: () => col, ao: 1 });
    slabGeos.push(g);
  }
  // ---- what stands: the stage's builder
  const piece = (kind, x, z, r, geos, o = {}) => {
    const cs = o.cs ?? (o.cr === 0 ? [] : [colliders.add(x, z, o.cr ?? r * 0.9, o.ctag ?? 'stone')]);
    const def = { kind, mat: o.mat ?? 'stone', look: 'prop', x, z, r, h: Math.max(0.3, geosHeight(geos) - (o.y0 ?? 0)), geos, colliders: cs, lift: o.lift ?? 0, wreck: o.wreck ?? true };
    for (const k of ['hp', 'topples', 'cover', 'broken', 'holds', 'y0', 'fallT', 'fallOff', 'weight', 'blocks', 'brick']) if (o[k] !== undefined) def[k] = o[k];
    breakables.push(def);
    return def;
  };
  const ctx = { piece, breakables, scenery, noShadow, colliders, pr, br, sr };
  spec.build(ctx);
  // ---- the bonfire (the flow's rest and respawn), south
  const BF = HAULER_WORLD.bonfire;
  propGeos.push(...buildBonfire(pr, BF.x, BF.z));
  colliders.add(BF.x, BF.z, 0.75, 'bonfire');
  noShadow.push(...buildSkyDome(170));

  // ---- meshes
  const group = new THREE.Group();
  group.name = `haulerStage`;
  const mat = createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide });
  // (a calm floor: the courtyard paving's sparse ramp, no rim; the hero and the boss stay the brightest things on it)
  const slabMat = createCarvedGlyphMaterial(U, {
    ...SLAB_LOOK, gain: 1.8, lumScale: 2.1, edge: 0, inkFloor: 0.05, crackAmount: 0.04, topGlyphs: ['.   ', '. . ', '.:. ', ':.;.', ';:=.', '=;%:'],
    dp: { k: 0.6, sat: 0.75, top: 0.04, rimW: 0 }, viewPitch: CONFIG.camera.pitch, ...(spec.slabLook ?? {}),
  });
  const stoneMat = createPropArtMaterial(U, { fadeNearPlayer: true, gain: spec.propGain ?? 1.3 });
  const add = (geos, m, name, shadow = true) => {
    if (!geos.length) return null;
    const mesh = new THREE.Mesh(mergeGeometries(geos), m);
    mesh.name = name;
    group.add(mesh);
    if (shadow) markCaster(mesh);
    return mesh;
  };
  add(slabGeos, slabMat, 'floor');
  add(scenery, stoneMat, 'scenery');
  add(propGeos, mat, 'props');
  add(noShadow, stoneMat, 'far', false);
  return {
    group, treeSpots: [], bare: [{ x: BF.x, z: BF.z, r: 2.4 }], slabs, nest: { x: HAULER_WORLD.dragonSleep.x, z: HAULER_WORLD.dragonSleep.z }, bonfire: { x: BF.x, z: BF.z },
    material: mat, stoneMaterial: stoneMat, slabMaterial: slabMat,
    breakables,
    scarInk: spec.scarInk ?? [0.02, 0.02, 0.022],
    grass: { ash: 0, height: 0.5, density: spec.grass ?? (() => 0) },
    sky: spec.sky,
  };
}

/** The world overrides every stage shares (levels/index.js's `world`). */
export const HAULER_WORLD = Object.freeze({
  arenaRadius: 30,
  playerBound: 31,
  dragonBound: 24,
  bonfire: Object.freeze({ x: 0, z: 28 }),
  playerSpawn: Object.freeze({ x: 0.6, z: 26.3 }),
  dragonSleep: Object.freeze({ x: 0, z: -6, yaw: 0 }),
  bossTriggerZ: 15,
  wakeRadius: 12,
});

// ---------------------------------------------------------------- A. THE INTERCHANGE
const ROAD = Object.freeze({ half: 12.6, shoulder: 15.2, lanes: [4.6, 8.6], overpassZ: -31, gantryZ: 21 });
function highway({ piece, breakables, scenery, noShadow, colliders, pr, br, sr }) {
  const R = ROAD;
  // the median: jersey barriers, gaps to cross where the hero comes in and mid-field
  for (let z = -36; z < 37; z += 3.05) {
    if ((z > -4.5 && z < 2.5) || (z > 13 && z < 22)) continue;
    piece('barrier', 0, z, 1.5, place(buildBarrier(3), 0, z), { mat: 'stone', cs: [colliders.add(0, z - 0.8, 0.45, 'stone'), colliders.add(0, z + 0.8, 0.45, 'stone')], topples: false, cover: false, lift: 1, hp: 1.0 });
  }
  // stalled cars across the lanes
  const cars = [[-7, -15, 0.3], [5.5, -19, -0.2], [9.5, -3.5, 0.15], [-10, 4, -0.45], [6.5, 9, 2.9], [-5.5, 15, 0.1], [10, 21, 0.25], [-8.5, -25, 0], [3, -27, 0.6], [-10.5, 22, 3.3]];
  cars.forEach(([x, z, yaw], k) => {
    const c = buildCar(pr, CAR_COLS[k % CAR_COLS.length]);
    piece('car', x, z, 1.6, place(c.geos, x, z, yaw), { mat: 'metal', cs: [colliders.add(x + Math.sin(yaw) * 1.1, z + Math.cos(yaw) * 1.1, 0.95, 'stone'), colliders.add(x - Math.sin(yaw) * 1.1, z - Math.cos(yaw) * 1.1, 0.95, 'stone')], hp: 1.2, topples: false, cover: true, lift: 1, broken: { geos: place(c.burnt, x, z, yaw), r: 0 } });
  });
  // the jackknifed rig: a box trailer across two lanes, its tractor turned against it
  {
    const tx = -6.5, tz = -6.5, ty = 0.55;
    const tr = ink([
      [bx(2.5, 2.9, 12, 0, 1.0, 0), ribbed([0.55, 0.54, 0.5], 'z')], [bx(2.52, 0.4, 12.02, 0, 2.2, 0), K.red, 1.2],
      [bx(2.3, 0.3, 11, 0, 0.7, 0), K.steelDark], ...[-4.6, -3.4].flatMap((z) => [-1, 1].map((s) => [wheel(0.5, 0.35, s * 1.0, 0.5, z), K.rubber])),
      [bx(0.3, 0.8, 0.3, -0.8, 0, 4.2), K.steelDark], [bx(0.3, 0.8, 0.3, 0.8, 0, 4.2), K.steelDark],
    ], 4, 0.55);
    const trail = place(tr, tx, tz, ty);
    piece('trailer', tx, tz, 6, trail, { mat: 'metal', cs: [-4.5, -1.5, 1.5, 4.5].map((d) => colliders.add(tx + Math.sin(ty) * d, tz + Math.cos(ty) * d, 1.35, 'stone')), hp: 3.2, topples: false, cover: true, broken: { geos: buildRubble(br, tx, tz, 2.4, { col: K.steelDark, h: 0.6 }), r: 0 } });
    const cx = tx + Math.sin(ty) * 7.4 + 1.4, cz = tz + Math.cos(ty) * 7.4 + 1.2, cyaw = ty + 1.25;
    const cab = ink([
      [bx(2.5, 2.4, 2.6, 0, 0.7, 0.6), worn([0.07, 0.15, 0.3], 1)], [bx(2.3, 0.9, 0.08, 0, 2.0, 1.92), K.glass, 1.4], [bx(2.52, 1.3, 1.9, 0, 0.6, 2.4), worn([0.07, 0.15, 0.3], 1, 2)],
      [bx(1.3, 0.8, 0.1, 0, 0.6, 3.36), [0.4, 0.4, 0.38], 1.2], [bx(2.4, 0.3, 4.2, 0, 0.35, -0.6), K.steelDark],
      [cy(0.12, 0.12, 2.4, 1.0, 1.3, -0.6, 6), K.steel], ...[[1.9, 1.15], [-0.8, -1.4]].flatMap(([z]) => [-1, 1].map((s) => [wheel(0.55, 0.38, s * 1.12, 0.55, z), K.rubber])),
    ], 3.4, 0.55);
    piece('tractor', cx, cz, 2.2, place(cab, cx, cz, cyaw), { mat: 'metal', cs: [colliders.add(cx, cz, 1.7, 'stone')], hp: 2.2, topples: false, cover: true, broken: { geos: buildRubble(br, cx, cz, 1.6, { col: K.burnt, h: 0.6 }), r: 0 } });
  }
  // the sign gantry over the road on the way in, south of the fight (over it, it hid the fight: its left leg holds
  // the truss and its signs)
  {
    const gz = ROAD.gantryZ, y0 = 6.2;
    const truss = [];
    for (const dy of [0, 1.2]) for (const dz of [-0.4, 0.4]) truss.push([rod([-14, y0 + dy, gz + dz], [14, y0 + dy, gz + dz], 0.09, 5), K.steel]);
    for (let x = -14; x <= 14; x += 1.4) truss.push([rod([x, y0, gz - 0.4], [x + 0.7, y0 + 1.2, gz + 0.4], 0.04, 4), K.steel]);
    truss.push([bx(5.6, 2.2, 0.12, -6.6, y0 - 1.2, gz + 0.55), K.signGreen, 1.3], [bx(5.6, 2.2, 0.12, 6.6, y0 - 1.2, gz + 0.55), K.signGreen, 1.3]);
    for (const sx of [-6.6, 6.6]) {
      truss.push([bx(5.3, 0.06, 0.14, sx, y0 + 0.82, gz + 0.56), K.white, 1.2], [bx(5.3, 0.06, 0.14, sx, y0 - 1.0, gz + 0.56), K.white, 1.2]);
      for (let k = 0; k < 6; k++) truss.push([bx(0.5, 0.42, 0.14, sx - 2.0 + k * 0.72, y0 - 0.2, gz + 0.57), K.white, 1.3]); // its words, as blocks of letters
      truss.push([bx(0.9, 0.5, 0.14, sx - 1.6, y0 - 0.85, gz + 0.57), K.white, 1.3], [bx(0.5, 0.5, 0.14, sx + 1.9, y0 - 0.85, gz + 0.57), K.white, 1.3]);
    }
    const head = { kind: 'gantry', mat: 'metal', look: 'prop', x: 0, z: gz, r: 14, y0: y0 - 1.3, h: 2.8, geos: ink(truss, 8, 0.7), colliders: [], hp: 3, topples: true, cover: false, lift: 0, fallOff: 0.4, fallT: 1.2, wreck: true };
    const leg = (x) => ink([[bx(0.7, y0 + 1.4, 0.7, x, 0, gz), K.steel], [bx(1.2, 0.5, 1.6, x, 0, gz), K.concrete]], y0, 0.6);
    piece('gantryLeg', -14, gz, 0.8, leg(-14), { mat: 'metal', hp: 3.5, topples: true, cover: true, holds: head });
    piece('gantryLeg', 14, gz, 0.8, leg(14), { mat: 'metal', hp: 3.5, topples: true, cover: true });
    breakables.push(head);
  }
  // lamp posts down both shoulders
  for (let z = -26; z < 30; z += 12) {
    for (const s of [-1, 1]) {
      const x = s * 14.2;
      if (Math.abs(z - R.gantryZ) < 3) continue;
      piece('lamp', x, z, 0.3, place(buildLampPost(8.5), x, z, s > 0 ? Math.PI : 0), { mat: 'metal', cr: 0.22, ctag: 'trunk', hp: 0.8, topples: true, cover: false, wreck: false });
    }
  }
  // billboards on the verges
  for (const [x, z, yaw] of [[-21, -12, 0.25], [21, 10, -0.25]]) {
    const bb = ink([[cy(0.22, 0.2, 6.5, -2.4, 0, 0, 6), K.steel], [cy(0.22, 0.2, 6.5, 2.4, 0, 0, 6), K.steel], [bx(7.2, 3.2, 0.25, 0, 5.4, 0.1), worn([0.5, 0.48, 0.44], 0.7)],
      [bx(3.2, 2.2, 0.08, -1.6, 5.9, 0.27), [0.55, 0.14, 0.05], 1.3], [bx(2.6, 0.6, 0.08, 1.9, 7.2, 0.27), K.signGreen, 1.4], [bx(2.6, 0.5, 0.08, 1.9, 6.2, 0.27), K.yellow, 1.3]], 8, 0.6);
    piece('billboard', x, z, 3.6, place(bb, x, z, yaw), { mat: 'wood', cs: [colliders.add(x - 2.4, z, 0.4, 'trunk'), colliders.add(x + 2.4, z, 0.4, 'trunk')], hp: 2.5, topples: true, cover: true });
  }
  // the overpass crossing the north end: its piers stand in reach (they chip), its deck rises out of it (static)
  {
    const oz = R.overpassZ, deckY = 8;
    for (const x of [-15.5, 0, 15.5]) {
      const pier = ink([[bx(1.6, deckY - 0.6, 2.2, x, 0, oz), worn(K.concrete, 0.6)], [bx(3.6, 0.6, 7.6, x, deckY - 0.6, oz), worn(K.concrete, 0.7, 4)]], deckY, 0.55);
      piece('pier', x, oz, 1.4, pier, { mat: 'stone', cs: [colliders.add(x, oz - 0.5, 1.2, 'stone'), colliders.add(x, oz + 0.5, 1.2, 'stone')], hp: Infinity, topples: false, cover: true, wreck: false });
    }
    for (const x of [-34, 34]) scenery.push(...ink([[bx(2, deckY - 0.6, 2.2, x, 0, oz), worn(K.concrete, 0.6)]], deckY, 0.55));
    scenery.push(...ink([
      [bx(110, 1.3, 8.4, 0, deckY, oz), worn(K.concrete, 0.25)], [bx(110, 0.06, 8.0, 0, deckY + 1.3, oz), mul(K.asphalt, 0.45)],
      [bx(110, 0.9, 0.35, 0, deckY + 1.3, oz - 4.0), worn(K.concrete, 0.5)], [bx(110, 0.9, 0.35, 0, deckY + 1.3, oz + 4.0), worn(K.concrete, 0.5)],
      [bx(110, 0.04, 0.16, 0, deckY + 1.36, oz - 0.2), K.yellow, 1.0], ...[-2, 2].flatMap((dz) => Array.from({ length: 28 }, (_, k) => [bx(1.6, 0.04, 0.12, -54 + k * 4, deckY + 1.36, oz + dz), K.white, 0.9])),
    ], deckY + 2, 0.7));
  }
  // the road on north and south past the floor, the embankments' trees, a far city
  scenery.push(...ink([[bx(31, 0.04, 60, 0, -0.02, -68), K.asphalt], [bx(31, 0.04, 40, 0, -0.02, 60), K.asphalt]], 1, 1));
  for (let k = 0; k < 40; k++) {
    const s = k % 2 ? 1 : -1, x = s * range(sr, 20, 48), z = range(sr, -60, 50);
    if (Math.abs(z - R.overpassZ) < 7 || (Math.abs(x) < 26 && Math.abs(z) < 26 && Math.abs(Math.abs(z) - 11) < 4)) continue;
    if (Math.hypot(x, z) < 22) continue;
    scenery.push(...buildTree(sr, x, z, range(sr, 0.9, 1.3)));
  }
  for (let k = 0; k < 12; k++) {
    const x = -66 + k * 12 + range(sr, -2, 2), h = range(sr, 14, 34);
    noShadow.push(...ink([[bx(range(sr, 7, 10), h, 8, x, 0, -84 - range(sr, 0, 10)), worn([0.32, 0.34, 0.38], 0.2)]], h, 0.7));
  }
}

/** The interchange's floor: asphalt lanes, a concrete median strip, gravel shoulders; grass past them. */
function highwayFloor(x, z) {
  const ax = Math.abs(x);
  if (ax > ROAD.shoulder) return null;
  if (ax > ROAD.half) return worn(K.gravel, 1.1);
  if (ax < 1.2) return worn(K.concreteDark, 1.3);
  const patch = hash2(Math.floor(x / 3) * 1.3, Math.floor(z / 3) * 0.7);
  return worn(patch > 0.8 ? K.asphaltWorn : K.asphalt, 0.7);
}
function highwayPaint() {
  const out = [];
  const R = ROAD;
  for (const s of [-1, 1]) {
    out.push([s * 1.25 - 0.09, -38, s * 1.25 + 0.09, 40, K.yellow]); // the inner edge lines
    out.push([s * 12.3 - 0.09, -38, s * 12.3 + 0.09, 40, K.white]); // the outer
    for (const lx of R.lanes) for (let z = -38; z < 40; z += 9) out.push([s * lx - 0.08, z, s * lx + 0.08, z + 3, K.white]); // the lane dashes
  }
  return out;
}

// ---------------------------------------------------------------- B. THE BREAKER'S YARD
function yard({ piece, breakables, scenery, noShadow, colliders, pr, br, sr }) {
  // stacks of crushed cars round the yard's edge and three in the field
  const stacks = [[-27, -22], [-27, -14], [-28, -5], [-27, 4], [27, -18], [28, -8], [27, 3], [26, 14], [-12, -2], [10, 4], [-4, 14], [-20, 18]];
  for (const [x, z] of stacks) {
    const n = 2 + ((hash2(x, z) * 3) | 0), yaw = range(pr, -0.3, 0.3);
    const parts = [];
    for (let i = 0; i < n; i++) parts.push(crushedCube(pr, i * 1.02));
    piece('cubes', x, z, 1.4, place(ink(parts, n, 0.5), x, z, yaw), { mat: 'metal', cr: 1.2, hp: 0.8 + n * 0.35, topples: n > 2, cover: true, lift: 1, broken: { geos: buildRubble(br, x, z, 1.1, { col: K.rustDark, h: 0.45 }), r: 0 } });
  }
  // shipping containers
  const boxes = [[-15, -17, 0.1, 0], [16, -6, 1.5, 1], [13, 15, 0.35, 2], [-19, 7, -0.2, 3], [19, -24, 0, 4]];
  for (const [x, z, yaw, c] of boxes) {
    piece('container', x, z, 3.0, place(buildContainer(BOX_COLS[c]), x, z, yaw), { mat: 'metal', cs: [-2, 0, 2].map((d) => colliders.add(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 1.3, 'stone')), hp: 3, topples: false, cover: true, broken: { geos: buildRubble(br, x, z, 2.0, { col: mul(BOX_COLS[c], 0.4), h: 0.7 }), r: 0 } });
  }
  // the crawler crane in the north-east corner, its boom over the pile, the magnet hanging (the base holds the boom)
  {
    const x = 17, z = -27, yaw = -0.5;
    const base = ink([[bx(4.2, 1.0, 5.6, 0, 0, 0), K.steelDark], [bx(1.0, 1.1, 5.8, -1.7, 0, 0), K.rubber], [bx(1.0, 1.1, 5.8, 1.7, 0, 0), K.rubber], [bx(3.6, 2.4, 3.8, 0, 1.0, -0.4), worn(K.cat, 1)], [bx(1.4, 1.4, 1.6, 1.1, 2.0, 1.4), K.glass, 1.3], [bx(3.0, 1.2, 1.4, 0, 1.2, -2.6), K.steelDark]], 3.4, 0.55);
    const boom = [];
    const a = [0, 3.2, 1.0], tip = [0, 16, 9.5];
    for (const [dx, dz] of [[-0.6, 0], [0.6, 0]]) boom.push([rod([a[0] + dx, a[1], a[2] + dz], [tip[0] + dx * 0.4, tip[1], tip[2]], 0.1, 5), worn(K.cat, 1.5)]);
    boom.push([rod([0, a[1] + 0.9, a[2] - 0.6], [0, tip[1] + 0.2, tip[2] - 0.2], 0.08, 5), worn(K.cat, 1.5)]);
    for (let t = 0.08; t < 0.95; t += 0.09) {
      const p = [0, a[1] + (tip[1] - a[1]) * t, a[2] + (tip[2] - a[2]) * t], q = [0, a[1] + (tip[1] - a[1]) * (t + 0.045), a[2] + (tip[2] - a[2]) * (t + 0.045)];
      boom.push([rod([p[0] - 0.6, p[1], p[2]], [q[0] + 0.6, q[1] + 0.5, q[2]], 0.035, 4), K.catDark]);
    }
    for (let y = tip[1] - 0.3; y > 5.2; y -= 0.5) boom.push([bx(0.06, 0.45, 0.06, 0, y - 0.45, tip[2] + 0.1), K.steelDark]);
    boom.push([flat(1.3, 0.55, 0, 4.4, tip[2] + 0.1, 12), K.steelDark], [flat(1.0, 0.1, 0, 4.95, tip[2] + 0.1, 12), K.cat, 1.2]);
    const head = { kind: 'boom', mat: 'metal', look: 'prop', x, z, r: 5, y0: 3, h: 13.5, geos: place(ink(boom, 16, 0.7), x, z, yaw), colliders: [], hp: 3.5, topples: true, cover: false, lift: 0, fallOff: 2, fallT: 1.5, wreck: true };
    piece('crane', x, z, 2.8, place(base, x, z, yaw), { mat: 'metal', cr: 2.6, hp: 4.5, topples: false, cover: true, holds: head });
    breakables.push(head);
  }
  // the crusher on its pad at the north end
  {
    const x = -2, z = -27;
    const press = ink([[bx(9, 1.4, 4.4, 0, 0, 0), worn([0.12, 0.2, 0.32], 0.8)], [bx(8.2, 0.25, 3.6, 0, 1.4, 0), K.steelDark],
      ...[-3.6, 3.6].flatMap((dx) => [[bx(0.7, 4.8, 0.7, dx, 1.4, -1.5), K.steel], [bx(0.7, 4.8, 0.7, dx, 1.4, 1.5), K.steel]]),
      [bx(8.6, 1.0, 4.0, 0, 5.6, 0), worn([0.12, 0.2, 0.32], 0.8, 3)], [bx(7.4, 0.9, 3.2, 0, 4.0, 0), K.steelDark], [cy(0.3, 0.3, 1.2, -2, 4.6, 0, 6), K.steel], [cy(0.3, 0.3, 1.2, 2, 4.6, 0, 6), K.steel],
      [bx(9.1, 0.18, 4.5, 0, 1.0, 0), K.yellow, 1.2], [bx(2.4, 1.2, 1.0, 5.6, 0, 1.4), K.steelDark],
      [bx(2.8, 1.1, 2.0, 0, 1.65, 0), K.rust]], 6.6, 0.55);
    piece('crusher', x, z, 4.2, place(press, x, z), { mat: 'metal', cs: [-3, 0, 3].map((d) => colliders.add(x + d, z, 2.0, 'stone')), hp: Infinity, topples: false, cover: true, wreck: false });
  }
  // tyre piles, drums, wrecked cars, the office
  for (const [x, z, n] of [[-8, -21, 6], [-6, -19.6, 4], [7, -14, 5], [22, 6, 6], [-23, -9, 5], [4, 23, 4], [-14, 24, 6]]) piece('tyres', x, z, 0.5, place(buildTyres(pr, n), x, z), { mat: 'wood', cr: 0.48, ctag: 'trunk', hp: 0.9, topples: n > 4, cover: n > 4, lift: 1, wreck: false });
  for (const [x, z] of [[-17, -11], [9, -21], [20, 22], [-24, 14]]) piece('drums', x, z, 0.9, place(buildDrums(pr, 4), x, z), { mat: 'metal', cr: 0.8, hp: 0.8, topples: false, cover: false, lift: 1, wreck: false });
  const wrecks = [[-7, -9, 0.6], [5, -1, -1.2], [-14, -6, 2.0], [21, -14, 0.3], [12, 24, 1.1], [-3, 6, 2.6]];
  wrecks.forEach(([x, z, yaw], k) => {
    const c = buildCar(pr, CAR_COLS[(k + 2) % CAR_COLS.length], { rust: 0.55, wheels: k % 3 === 0 ? 2 : 4 });
    piece('wreck', x, z, 1.6, place(c.geos, x, z, yaw), { mat: 'metal', cs: [colliders.add(x + Math.sin(yaw) * 1.1, z + Math.cos(yaw) * 1.1, 0.95, 'stone'), colliders.add(x - Math.sin(yaw) * 1.1, z - Math.cos(yaw) * 1.1, 0.95, 'stone')], hp: 1.1, topples: false, cover: true, lift: 1, broken: { geos: place(c.burnt, x, z, yaw), r: 0 } });
  });
  {
    const x = -22, z = 24, yaw = 0.4;
    const office = ink([[bx(6.4, 2.7, 2.6, 0, 0.4, 0), ribbed([0.38, 0.37, 0.33], 'x')], [bx(6.6, 0.15, 2.8, 0, 3.1, 0), K.steelDark],
      [bx(1.2, 0.9, 0.08, -1.6, 1.6, 1.31), K.glass, 1.4], [bx(1.2, 0.9, 0.08, 1.4, 1.6, 1.31), K.glass, 1.4], [bx(0.9, 2.0, 0.08, 2.6, 0.45, 1.31), K.wood],
      [bx(6.2, 0.4, 2.2, 0, 0, 0), K.concreteDark], [bx(1.6, 0.5, 0.1, -1.6, 2.65, 1.32), K.red, 1.3]], 3, 0.55);
    piece('office', x, z, 3.2, place(office, x, z, yaw), { mat: 'wood', cs: [-2, 0, 2].map((d) => colliders.add(x + Math.cos(yaw) * d, z - Math.sin(yaw) * d, 1.3, 'stone')), hp: 2, topples: false, cover: true });
  }
  // the fence round it (static), with the gate open south where the hero comes in; heaps of scrap past it
  const fence = [];
  const run = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let t = 0; t < L - 0.1; t += 4) {
      const len = Math.min(4, L - t), mx = x0 + Math.sin(yaw) * (t + len / 2), mz = z0 + Math.cos(yaw) * (t + len / 2);
      const g = bx(0.08, 2.6, len - 0.1, 0, 0, 0);
      g.rotateY(yaw);
      g.translate(mx, 0, mz);
      fence.push([g, ribbed([0.24, 0.24, 0.23], 'y')]);
      const p = cy(0.07, 0.07, 2.8, x0 + Math.sin(yaw) * t, 0, z0 + Math.cos(yaw) * t, 5);
      fence.push([p, K.steelDark]);
    }
  };
  run(-33, -34, 33, -34);
  run(-33, -34, -33, 34);
  run(33, -34, 33, 34);
  run(-33, 34, -5, 34);
  run(5, 34, 33, 34);
  scenery.push(...ink(fence, 2.6, 0.6));
  for (let k = 0; k < 26; k++) {
    const a = range(sr, 0, TAU), r = range(sr, 40, 60), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 30 && Math.abs(x) < 16) continue;
    const parts = [];
    const n = 3 + ((sr() * 4) | 0);
    for (let i = 0; i < n; i++) parts.push(crushedCube(sr, i * 1.02));
    scenery.push(...place(ink(parts, n, 0.5), x, z, range(sr, 0, TAU)));
  }
  for (let k = 0; k < 8; k++) {
    const x = range(sr, -60, 60), z = -range(sr, 46, 70), r = range(sr, 5, 9), h = range(sr, 3, 6);
    const g = prep(new THREE.ConeGeometry(r, h, 9, 2));
    g.translate(x, h / 2, z);
    noShadow.push(...ink([[g, (px, py, pz, nx, ny, nz) => mul(hash2(Math.floor(px * 2), Math.floor(pz * 2 + py * 2)) > 0.5 ? K.rust : K.steelDark, lit(nx, ny, nz))]], h, 0.6));
  }
}
function yardFloor(x, z, i, j) {
  if (Math.abs(x) > 33.5 || z < -34.5 || z > 34.5) return null;
  const pad = Math.abs(x + 2) < 7 && z < -21;
  if (pad) return worn(K.concrete, 0.9);
  return (px, py, pz, nx, ny, nz) => {
    const n = 0.72 + 0.36 * fbm2(px * 0.5 + 3, pz * 0.5, 3), track = Math.abs(Math.sin(px * 0.55 + Math.sin(pz * 0.1) * 2)) > 0.93 ? 0.72 : 1;
    // (oil soaked into the dirt in soft blots, not slab by slab: a slab's square showed as a checker)
    const oil = Math.max(0, fbm2(px * 0.16 + 21, pz * 0.16 - 7, 3) - 0.58) * 2.6;
    return mul(K.dirt, n * track * (1 - Math.min(0.6, oil)) * lit(nx, ny, nz));
  };
}

// ---------------------------------------------------------------- C. THE QUARRY
function quarry({ piece, breakables, scenery, noShadow, colliders, pr, br, sr }) {
  // the benches: terraces of pale stone stepping up round the north, east and west (static, out of reach), the haul
  // road climbing the west wall
  const strata = (px, py, pz, nx, ny, nz) => {
    const band = 0.84 + 0.18 * Math.sin(py * 2.3 + fbm2(px * 0.08, pz * 0.08, 2) * 3) + 0.08 * hash2(Math.floor(py * 2), Math.floor((px + pz) * 0.4));
    // (the tops pale in the sun, the risers in their own shade: the steps read from above)
    return ny > 0.7 ? mul(K.lime, band * 1.1 * lit(nx, ny, nz)) : mul(K.limeDark, band * 0.62);
  };
  const parts = [];
  for (let k = 0; k < 4; k++) {
    const d = 33 + k * 7, h = 4.5 * (k + 1), span = 80 + k * 16;
    parts.push([bx(span, h, 7, 0, 0, -(d + 3.5)), strata]); // north
    parts.push([bx(7, h, span * 0.85, d + 3.5, 0, -span * 0.1), strata]); // east
    parts.push([bx(7, h, span * 0.85, -(d + 3.5), 0, -span * 0.1), strata]); // west
  }
  scenery.push(...ink(parts, 18, 0.7));
  noShadow.push(...ink([[slope(6, 0.6, -38, 0.1, 30, 9, -40), K.limeDark]], 9, 0.7));
  // the haul truck: a giant, parked, its bed half raised (cover; it breaks slowly)
  {
    const x = 14, z = -13, yaw = -0.55;
    const T = [];
    for (const [dz, s] of [[3.0, 1], [-1.6, 1], [-3.6, 1]]) for (const sx of [-1, 1]) T.push([wheel(1.65, 1.1, sx * 2.45, 1.65, dz, 12), K.rubber], [wheel(0.7, 1.14, sx * 2.45, 1.65, dz, 8), worn(K.cat, 2)]);
    T.push([bx(4.0, 1.2, 9, 0, 1.2, 0), K.steelDark], [bx(5.8, 0.4, 3.4, 0, 3.0, 3.6), worn(K.cat, 0.8)], [bx(2.2, 2.0, 2.0, -1.4, 3.4, 3.6), worn(K.cat, 0.8, 2)], [bx(1.9, 0.9, 0.1, -1.4, 4.4, 4.62), K.glass, 1.4],
      [bx(3.6, 1.8, 0.5, 0, 1.2, 4.8), K.steelDark], [rod([2.3, 0.4, 4.4], [2.3, 3.1, 3.4], 0.06, 4), K.steelDark], [bx(0.3, 0.1, 3.4, 2.9, 3.4, 3.6), K.yellow, 1.3]);
    const bed = slope(6.2, 0.4, 0, 3.0, -5.2, 5.4, 2.0);
    T.push([bed, worn(K.cat, 0.6)], [slope(0.4, 2.2, -2.9, 3.6, -5.2, 6.2, 2.0), worn(K.cat, 0.6, 1)], [slope(0.4, 2.2, 2.9, 3.6, -5.2, 6.2, 2.0), worn(K.cat, 0.6, 2)], [bx(6.2, 1.8, 0.4, 0, 5.4, 2.0), worn(K.cat, 0.6, 3)]);
    T.push([cy(0.25, 0.25, 3.2, 0, 1.4, -1.4, 6), K.steel]);
    const geos = place(ink(T, 6.5, 0.55), x, z, yaw);
    piece('hauler', x, z, 4.6, geos, { mat: 'metal', cs: [-3, 0, 3].map((d) => colliders.add(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 2.6, 'stone')), hp: 6, topples: false, cover: true, broken: { geos: buildRubble(br, x, z, 3.2, { col: K.catDark, h: 1.2 }), r: 0 } });
  }
  // an excavator by the face, its boom raised (the house holds the boom)
  {
    const x = -15, z = -20, yaw = 0.7;
    const base = ink([[bx(1.1, 1.0, 5.0, -1.6, 0, 0), K.rubber], [bx(1.1, 1.0, 5.0, 1.6, 0, 0), K.rubber], [bx(2.4, 0.7, 3.4, 0, 0.4, 0), K.steelDark],
      [bx(3.4, 1.6, 4.2, 0, 1.1, -0.4), worn(K.cat, 1)], [bx(1.3, 1.6, 1.5, -0.9, 2.7, 1.0), worn(K.cat, 1, 3)], [bx(1.1, 1.0, 0.08, -0.9, 3.0, 1.76), K.glass, 1.4], [bx(3.2, 1.2, 1.0, 0, 1.1, -2.6), K.steelDark]], 4.2, 0.55);
    const arm = ink([[rod([0.6, 2.4, 1.4], [0.6, 6.8, 4.8], 0.32, 6), worn(K.cat, 1.4)], [rod([0.6, 6.8, 4.8], [0.6, 2.4, 7.4], 0.26, 6), worn(K.cat, 1.4, 2)],
      [bx(1.6, 1.1, 1.3, 0.6, 1.0, 7.6), K.steelDark], [rod([0.95, 3.0, 1.6], [0.95, 5.8, 4.2], 0.1, 5), K.steel]], 7, 0.65);
    const head = { kind: 'boom', mat: 'metal', look: 'prop', x, z, r: 3.5, y0: 1.0, h: 6.2, geos: place(arm, x, z, yaw), colliders: [], hp: 3, topples: true, cover: false, lift: 0, fallOff: 1.5, fallT: 1.1, wreck: true };
    piece('excavator', x, z, 2.6, place(base, x, z, yaw), { mat: 'metal', cr: 2.3, hp: 4, topples: false, cover: true, holds: head });
    breakables.push(head);
  }
  // the conveyor up to the north-east, on trestles (each trestle and its run of belt one piece)
  {
    const from = [6, 0.8, 2], to = [29, 9, -20], n = 6;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, lerp = (t) => from.map((v, i) => v + (to[i] - v) * t);
      const a = lerp(t0), b = lerp(t1), m = lerp((t0 + t1) / 2);
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const loc = [[0, a[1], -len / 2], [0, b[1], len / 2]];
      const P = [[slope(1.2, 0.25, 0, loc[0][1], loc[0][2], loc[1][1], loc[1][2]), K.steelDark], [slope(1.0, 0.12, 0, loc[0][1] + 0.18, loc[0][2], loc[1][1] + 0.18, loc[1][2]), K.rubber],
        [slope(0.08, 0.35, 0.62, loc[0][1] + 0.3, loc[0][2], loc[1][1] + 0.3, loc[1][2]), K.cat, 1.2], [slope(0.08, 0.35, -0.62, loc[0][1] + 0.3, loc[0][2], loc[1][1] + 0.3, loc[1][2]), K.cat, 1.2]];
      const ty = m[1] - 0.15;
      P.push([rod([-0.7, 0, 0], [-0.55, ty, 0], 0.09, 5), K.steel], [rod([0.7, 0, 0], [0.55, ty, 0], 0.09, 5), K.steel], [rod([-0.6, ty * 0.5, 0], [0.6, ty * 0.5, 0], 0.05, 4), K.steel]);
      for (let i = 0; i < 4; i++) P.push([bx(0.7, 0.3, 0.55, range(pr, -0.2, 0.2), 0, range(pr, -len * 0.4, len * 0.4)).translate(0, (a[1] + (b[1] - a[1]) * (0.5 + range(pr, -0.4, 0.4))) + 0.25, 0), K.lime]);
      const geos = place(ink(P, 9, 0.6), m[0], m[2], yaw);
      piece('conveyor', m[0], m[2], len / 2, geos, { mat: 'metal', cs: [colliders.add(m[0], m[2], 0.6, 'trunk')], hp: 1.4, topples: true, cover: false, fallT: 0.9 });
    }
    const hop = ink([[bx(3, 3.5, 3, 0, 0.8, 0), worn(K.cat, 1)], [bx(1.2, 0.8, 1.2, 0, 0, 0), K.steelDark], [bx(3.2, 0.3, 3.2, 0, 4.3, 0), K.yellow, 1.2]], 4.6, 0.55);
    piece('hopper', 4.5, 4.5, 1.8, place(hop, 4.5, 4.5), { mat: 'metal', cr: 1.7, hp: 2.4, topples: true, cover: true });
  }
  // stockpiles, stacked blocks, the drill rig, the powder shed, light towers
  for (const [x, z, r, h] of [[23, 5, 4.2, 3.6], [-24, 9, 4.6, 3.8], [-6, -30, 5, 4.2]]) piece('stockpile', x, z, r * 0.8, place(buildCone(pr, r, h, K.limeDark), x, z), { mat: 'stone', cr: r * 0.75, hp: Infinity, topples: false, cover: true, wreck: false });
  for (const [x, z, yaw, n] of [[-8, 8, 0.2, 5], [6, 17, -0.4, 4], [-20, -5, 1.2, 6], [17, 9, 0.6, 3], [-11, 21, -0.1, 4]]) {
    const P = [];
    for (let i = 0; i < n; i++) {
      const row = i < 3 ? 0 : 1, col = row ? i - 3 : i;
      P.push([bx(1.9, 1.15, 1.15, range(pr, -0.05, 0.05), row * 1.17, (col - (row ? 0.5 : 1)) * 1.2 + range(pr, -0.05, 0.05), range(pr, -0.05, 0.05)), worn(K.lime, 1.6, i)]);
    }
    piece('blocks', x, z, 1.8, place(ink(P, 2.4, 0.55), x, z, yaw), { mat: 'stone', cr: 1.6, hp: 1 + n * 0.3, topples: false, cover: true, lift: 1, blocks: 3 });
  }
  {
    const x = -4, z = -21, yaw = 0.2;
    const rig = ink([[bx(1.0, 0.9, 4.2, -1.2, 0, 0), K.rubber], [bx(1.0, 0.9, 4.2, 1.2, 0, 0), K.rubber], [bx(2.6, 1.4, 3.0, 0, 0.7, -0.4), worn(K.cat, 1)],
      [bx(0.5, 10, 0.5, 0, 1.5, 1.4), worn(K.cat, 1.2, 2)], [cy(0.09, 0.09, 9, 0, 1.0, 1.75, 5), K.steel], [bx(1.0, 1.0, 1.0, 0, 9.5, 1.4), K.steelDark], [bx(1.2, 1.4, 1.2, -0.6, 2.1, -1.0), K.glass, 1.3]], 11, 0.6);
    piece('drillRig', x, z, 1.8, place(rig, x, z, yaw), { mat: 'metal', cr: 1.6, hp: 3, topples: true, cover: true, fallT: 1.2 });
  }
  {
    const x = -24, z = 22, yaw = -0.3;
    const shed = ink([[bx(4.4, 2.6, 3.2, 0, 0, 0), worn(K.wood, 1.2)], [bx(4.8, 0.2, 3.6, 0, 2.6, 0), K.steelDark], [bx(4.42, 0.5, 3.22, 0, 1.6, 0), K.red, 1.3], [bx(1.0, 1.9, 0.08, 0.8, 0, 1.62), mul(K.wood, 0.45)]], 2.8, 0.55);
    piece('shed', x, z, 2.4, place(shed, x, z, yaw), { mat: 'wood', cr: 2.0, hp: 2.5, topples: false, cover: true });
  }
  for (const [x, z] of [[19, 20], [-27, -14]]) {
    const tw = ink([[bx(1.6, 1.0, 3.0, 0, 0.4, 0), worn(K.cat, 1)], [cy(0.12, 0.1, 8, 0, 1.4, 0, 6), K.steel], [bx(2.2, 0.8, 0.4, 0, 9.2, 0), K.steelDark], ...[-0.7, 0, 0.7].map((dx) => [bx(0.5, 0.5, 0.1, dx, 9.35, 0.22), [0.9, 0.88, 0.75], 1.5]), [wheel(0.35, 0.2, -0.85, 0.35, 0), K.rubber], [wheel(0.35, 0.2, 0.85, 0.35, 0), K.rubber]], 10, 0.6);
    piece('lightTower', x, z, 0.9, place(tw, x, z, Math.atan2(-x, -z)), { mat: 'metal', cr: 0.8, hp: 1.2, topples: true, cover: false, wreck: false });
  }
  // blasted boulders lying where the last shot threw them
  for (let k = 0; k < 9; k++) {
    const a = range(pr, 0, TAU), r = range(pr, 7, 24), x = Math.cos(a) * r, z = Math.sin(a) * r - 4;
    if (Math.hypot(x, z + 6) < 5 || (Math.abs(x) < 4 && z > 10)) continue;
    const s = range(pr, 0.7, 1.3), g = prep(new THREE.IcosahedronGeometry(s, 1));
    g.scale(1.2, 0.75, 1);
    g.translate(0, s * 0.55, 0);
    const geos = place(ink([[g, worn(K.lime, 1.8, k)]], 1.5, 0.5), x, z, range(pr, 0, TAU));
    piece('boulder', x, z, s * 1.1, geos, { mat: 'stone', cr: s, topples: false, cover: s > 1, lift: 1 });
  }
  // the rim of the pit far above (the sky past it); a far wall south past the camera
  for (let k = 0; k < 14; k++) {
    const x = range(sr, -70, 70), z = -range(sr, 64, 74);
    noShadow.push(...buildTree(sr, x, z, range(sr, 1.1, 1.5)).map((g) => g.translate(0, 18, 0)));
  }
}
function quarryFloor(x, z, i, j) {
  if (Math.abs(x) > 33.5 || z < -33.5) return null;
  return (px, py, pz, nx, ny, nz) => {
    // (the haul road per point: per slab it came out in square steps)
    const road = Math.abs(px + 3 - pz * 0.25) < 3.2;
    const n = 0.74 + 0.34 * fbm2(px * 0.35 + 9, pz * 0.35, 3), rut = road && Math.abs(Math.sin((px + 3 - pz * 0.25) * 2.4)) > 0.85 ? 0.7 : 1;
    return mul(road ? mul(K.limeDark, 0.85) : K.limeFloor, n * rut * (0.85 + 0.2 * hash2(Math.floor(px * 3), Math.floor(pz * 3))) * lit(nx, ny, nz));
  };
}

// ---------------------------------------------------------------- the stages
const STAGES = {
  highway: {
    name: 'The Interchange', sub: 'a highway nobody drives any more',
    arrive: 'The highway runs empty under the overpass. Something huge kneels among the stalled cars, its engine ticking as it cools.',
    seed: 4101, build: highway, floorTone: highwayFloor, paint: highwayPaint(),
    grass: (x) => (Math.abs(x) > ROAD.shoulder + 0.4 ? 0.85 : 0),
    sky: { moonColor: [1.45, 1.36, 1.2], moonDir: [0.45, 0.8, 0.35], ambient: [0.3, 0.31, 0.34], fogColor: [0.55, 0.6, 0.68], fogNear: 46, fogFar: 150 },
  },
  yard: {
    name: "The Breaker's Yard", sub: 'where the machines come to be crushed',
    arrive: 'Stacks of crushed cars and a crane in the afternoon sun. Something huge kneels in the yard, its engine ticking as it cools.',
    seed: 4201, build: yard, floorTone: yardFloor,
    grass: (x, z) => (Math.abs(x) > 34 || Math.abs(z) > 35 ? 0.5 : 0),
    sky: { moonColor: [1.6, 1.22, 0.86], moonDir: [-0.55, 0.7, 0.3], ambient: [0.33, 0.28, 0.24], fogColor: [0.58, 0.46, 0.36], fogNear: 44, fogFar: 135 },
    scarInk: [0.03, 0.022, 0.016],
  },
  quarry: {
    name: 'The Quarry', sub: 'a pit cut into the white hills',
    arrive: 'Pale stone walls step up on every side. Something huge kneels on the quarry floor, its engine ticking as it cools.',
    seed: 4301, build: quarry, floorTone: quarryFloor,
    sky: { moonColor: [1.5, 1.42, 1.28], moonDir: [0.25, 0.9, 0.4], ambient: [0.34, 0.34, 0.35], fogColor: [0.64, 0.63, 0.6], fogNear: 50, fogFar: 160 },
    slabLook: { gain: 1.9, lumScale: 2.0 }, propGain: 1.15, scarInk: [0.08, 0.075, 0.065],
  },
};

/** The stage's level overrides ({ name, sub, world, buildSet, arrive }), or null for an unknown one. */
export function haulerStage(kind) {
  const S = STAGES[kind];
  if (!S) return null;
  return {
    name: S.name, sub: S.sub, arrive: S.arrive, world: HAULER_WORLD,
    buildSet: (U, colliders) => buildStage(U, colliders, S, S.seed),
  };
}
