import * as THREE from 'three';
import { range, hash2, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { TELL } from '../combat/rules.js';
import { prep, lumpy, carve, mul, buildRubble } from './forest.js';
import { bx, cy, rod, place } from './foundryProps.js';
import { buildTree } from './townProps.js';
import { ink, worn, ribbed, wheel, lit, K, CAR_COLS, buildCar, buildBarrier, buildLampPost, buildStage } from './haulerArenas.js';

// THE INTERCHANGE (ADR-interchange): the Hauler's own level, the owner's pick of three block-outs (ADR-hauler-arenas,
// 2026-12-01: "lets do the interchange but make sure all the terrain is destructible and cool interactions that
// naturally happen during the fight"). A six-lane highway runs north-south by day, an overpass crosses its north end,
// sound walls close it down both verges and pile-ups of wrecks and fallen concrete across the road close its two ends
// (the end of the map: ADR-roam-whole-map, nothing invisible stops anyone).
//   Everything in reach breaks: the road's slabs (world/floor.js: cracked, then potholes), the median's jersey
//   barriers, the guardrails, the stalled cars, the jackknifed rig, the fuel tanker, the lamp posts, the sign gantry
//   (its truss comes down when its leg goes), the billboards, the verges' trees, the overpass (each span falls in
//   blocks when the blows on its pier have broken it, then the pier), the sound walls and the pile-ups (they crumble
//   to rubble that still closes the map, as every border does).
//   What happens on its own in the fight (`ambience`, here, and the Hauler's own body, hauler/boss.js `_plough`):
//   a vehicle broken open burns, then its fuel goes up (FUEL): the hero sees it burn, a red hazard cue (combat:tell,
//   then combat:flash 0.35 s before), a blast that breaks what stands near it (the next car: chains), knocks the hero
//   down if he is in it and hurts the Hauler too if it is; a broken tanker goes up big. The Hauler's body ploughs
//   through what it drives or walks into; its rounds stop on a car between it and the hero (cover).
// Built on haulerArenas.js `buildStage` (the seamless carved floor, the pieces, the sky dome). No Math.random: the
// set's streams (the ambience's own flicker draws on a stream of its own).

export const ICH = Object.freeze({
  half: 12.6, shoulder: 15.2, lanes: Object.freeze([4.6, 8.6]),
  overpassZ: -31, deckY: 8, piers: Object.freeze([-17, 0, 17]),
  gantryZ: 21, wallX: 27, northZ: -40.5, southZ: 37,
  floor: Object.freeze({ x0: -15, x1: 15, z0: -42, z1: 39, cell: 3 }),
});

/** The level's world numbers (levels/interchange.js `world`). The ground is the walls' and the pile-ups' (`edge`). */
export const INTERCHANGE_WORLD = Object.freeze({
  arenaRadius: 30,
  playerBound: 46,
  dragonBound: 24,
  bonfire: Object.freeze({ x: 0, z: 28 }),
  playerSpawn: Object.freeze({ x: 0.6, z: 26.3 }),
  dragonSleep: Object.freeze({ x: 0, z: -6, yaw: 0 }),
  bossTriggerZ: 15,
  wakeRadius: 12,
});

/** A vehicle's fuel when it is broken open (`def.fuel` = k): it burns `fuse` s, then goes up: a blast `r` m x k, its
 *  `power` x k on what stands there, `damage` x k to the hero in it (knocked down), `boss` x k to the Hauler. */
export const FUEL = Object.freeze({ fuse: 1.7, r: 3.0, power: 2.0, damage: 14, knock: 4.5, boss: 110, posture: 55, flash: 0.35, rk: 0.6 });

// ---------------------------------------------------------------- the end of the map
/** Distance from the centre to the walk edge at angle a (x = cos a, z = sin a): the sound walls' faces and the
 *  pile-ups' (+ the border's 0.25 m). */
function walkAt(a) {
  const c = Math.cos(a), s = Math.sin(a), I = 0.25;
  let r = Infinity;
  if (Math.abs(c) > 1e-6) r = Math.min(r, (ICH.wallX + I) / Math.abs(c));
  if (s > 1e-6) r = Math.min(r, (ICH.southZ + I) / s);
  if (s < -1e-6) r = Math.min(r, (-ICH.northZ + I) / -s);
  return r;
}

/** A sound wall's panel, 2 m along local z, 3.4 m tall, grooved concrete, its post; and what is left of it. */
function buildWallPanel(rng, x, z, side) {
  const grooves = (px, py, pz, nx, ny, nz) => mul(K.concrete, (Math.abs(Math.sin(pz * 7.8)) > 0.86 ? 0.7 : 1) * (0.78 + 0.3 * fbm2(pz * 0.7 + x, py * 0.6, 2)) * lit(nx, ny, nz));
  const P = [[bx(0.32, 3.2, 1.98, 0, 0.25, 0), grooves], [bx(0.5, 0.3, 2.0, 0, 0, 0), K.concreteDark], [bx(0.42, 3.6, 0.3, 0, 0, -0.99), K.steelDark], [bx(0.36, 0.12, 2.0, 0, 3.45, 0), K.concreteDark]];
  const geos = place(ink(P, 3.4, 0.55), x, z, 0);
  const stubH = range(rng, 0.9, 1.4);
  const st = bx(0.34, stubH, 1.9, 0, 0, 0);
  const p = st.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > stubH * 0.9) p.setY(i, p.getY(i) - hash2(p.getZ(i) * 9 + z, x) * 0.6);
  const stub = place(ink([[st, K.concrete, 0.9], [bx(0.5, 0.3, 2.0, 0, 0, 0), K.concreteDark]], 1.4, 0.6), x, z, 0);
  stub.push(...buildRubble(rng, x - side * 0.8, z, 0.9, { col: K.concrete, h: 0.4 }));
  return { geos, stub };
}

/** A heap of the pile-up: a crushed car hulk or a slab of fallen concrete with its rebar, and its scree. */
function buildPile(rng, x, z, k) {
  const out = [];
  if (k % 3 === 0) {
    // a hulk on its side, burnt out
    const g = bx(1.7, 4.0, 1.4, 0, 0, 0);
    g.rotateZ(Math.PI / 2 * 0.92);
    g.translate(0.2, 0.9, 0);
    out.push([g, (px, py, pz, nx, ny, nz) => mul(fbm2(px * 2 + x, pz * 2 + py, 2) > 0.5 ? K.rust : CAR_COLS[k % CAR_COLS.length], (0.6 + 0.35 * fbm2(px * 3, py * 3 + pz, 2)) * lit(nx, ny, nz))]);
    out.push([wheel(0.36, 0.26, -0.6, 1.6, 1.2), K.rubber], [wheel(0.36, 0.26, -0.6, 1.6, -1.2), K.rubber]);
  } else {
    const g = prep(new THREE.IcosahedronGeometry(1, 0));
    g.scale(range(rng, 1.3, 1.8), range(rng, 1.0, 1.7), range(rng, 1.1, 1.5));
    lumpy(g, 0.4, 0.8, rng() * 99);
    g.rotateY(rng() * TAU);
    g.translate(0, 0.8, 0);
    out.push([g, (px, py, pz, nx, ny, nz) => mul(K.concrete, (0.62 + 0.45 * fbm2(px * 1.4 + x, pz * 1.4 + py, 2)) * lit(nx, ny, nz))]);
    for (let i = 0; i < 3; i++) out.push([rod([range(rng, -0.6, 0.6), range(rng, 0.8, 1.6), range(rng, -0.6, 0.6)], [range(rng, -1.4, 1.4), range(rng, 1.4, 2.8), range(rng, -1.2, 1.2)], 0.04, 4), K.rustDark]);
  }
  const geos = place(ink(out, 2.6, 0.5), x, z, rng() * TAU);
  const sc = prep(new THREE.IcosahedronGeometry(1, 0));
  sc.scale(1.25, 0.75, 1.1);
  lumpy(sc, 0.3, 1.2, rng() * 99);
  sc.translate(x, 0.2, z);
  carve(sc, { col: (px, py, pz) => mul(k % 3 === 0 ? K.burnt : K.concreteDark, 0.7 + 0.5 * fbm2(px * 2 + x, pz * 2 + py, 2)), ink: 0.9, ao: (px, py) => 0.5 + 0.5 * Math.min(1, py / 0.8) });
  return { geos, stub: [sc] };
}

/** The walls down both verges and the pile-ups across both ends: breakables of the border (they chip and crumble
 *  to what still closes the map); returns the set's `edge`. */
function buildEdge({ breakables, colliders, br }) {
  const W = ICH.wallX;
  for (const side of [-1, 1]) {
    for (let z = ICH.northZ + 1; z < ICH.southZ; z += 2) {
      const x = side * (W + 0.2);
      const p = buildWallPanel(br, x, z + 1, side);
      const cs = [colliders.add(side * (W + 0.75), z + 0.5, 0.6, 'stone'), colliders.add(side * (W + 0.75), z + 1.5, 0.6, 'stone')];
      breakables.push({ kind: 'soundWall', mat: 'stone', look: 'prop', x, z: z + 1, r: 1.05, h: 3.6, geos: p.geos, colliders: cs, hp: 5, topples: false, cover: true, lift: 0, wreck: true, border: true, brick: 2, broken: { geos: p.stub, r: 1.05 } });
    }
  }
  let k = 0;
  for (const [zLine, out] of [[ICH.northZ, -1], [ICH.southZ, 1]]) {
    for (let x = -W + 1.1; x < W; x += 2.1, k++) {
      const z = zLine + out * range(br, 1.0, 1.5);
      const p = buildPile(br, x, z, k);
      breakables.push({ kind: 'pileup', mat: k % 3 === 0 ? 'metal' : 'stone', look: 'prop', x, z, r: 1.2, h: 2.8, geos: p.geos, colliders: [colliders.add(x, z, 1.15, 'stone')], hp: 7, topples: false, cover: true, lift: 0, wreck: false, border: true, brick: 2, broken: { geos: p.stub, r: 1.1 } });
    }
  }
  let least = Infinity;
  for (let i = 0; i < 96; i++) least = Math.min(least, walkAt((i / 96) * TAU - Math.PI));
  return { base: least, walk: { at: walkAt, exact: true } };
}

// ---------------------------------------------------------------- the vehicles
/** The fuel tanker: a cab and a silver tank on its chassis, red hazard bands. Faces +z. */
function buildTanker() {
  // (the tank lies along z: a cylinder turned onto its side, its centre over the chassis)
  const tank = cy(1.25, 1.25, 8.6, 0, -4.3, 0, 14);
  tank.rotateX(Math.PI / 2);
  tank.translate(0, 2.35, -2.0);
  const P = [
    [bx(2.4, 0.5, 11.5, 0, 0.6, -0.6), K.steelDark],
    [tank, (px, py, pz, nx, ny, nz) => mul(Math.abs(Math.sin(pz * 0.9)) > 0.93 ? K.red : [0.42, 0.43, 0.45], (0.8 + 0.25 * fbm2(pz * 0.6, py, 2)) * lit(nx, ny, nz))],
    [bx(2.5, 2.3, 2.4, 0, 0.75, 4.1), worn([0.32, 0.05, 0.04], 1)], [bx(2.3, 0.85, 0.08, 0, 2.0, 5.32), K.glass, 1.4], [bx(2.5, 1.2, 1.6, 0, 0.6, 5.9), worn([0.32, 0.05, 0.04], 1, 2)],
    [bx(1.4, 0.6, 0.08, 0, 0.7, 6.72), [0.45, 0.44, 0.4], 1.2],
  ];
  for (const z of [-6.2, -5.0, 1.6, 4.6]) for (const s of [-1, 1]) P.push([wheel(0.55, 0.38, s * 1.12, 0.55, z), K.rubber]);
  P.push([bx(0.5, 0.25, 8.0, 0, 3.55, -2.0), K.steelDark], [bx(0.06, 0.5, 8.6, 1.27, 1.9, -2.0), K.red, 1.2], [bx(0.06, 0.5, 8.6, -1.27, 1.9, -2.0), K.red, 1.2]);
  return ink(P, 3.6, 0.55);
}

// ---------------------------------------------------------------- the set
function interchange({ piece, breakables, scenery, noShadow, colliders, pr, br, sr }) {
  const R = ICH, oz = R.overpassZ;
  // ---- the median: jersey barriers, gaps to cross where the hero comes in and mid-field; none round the pier
  for (let z = -39; z < 36; z += 3.05) {
    if ((z > -4.5 && z < 2.5) || (z > 13 && z < 22) || Math.abs(z - oz) < 3.2) continue;
    piece('barrier', 0, z, 1.5, place(buildBarrier(3), 0, z), { mat: 'stone', cs: [colliders.add(0, z - 0.8, 0.45, 'stone'), colliders.add(0, z + 0.8, 0.45, 'stone')], topples: false, cover: false, lift: 1, hp: 1.0 });
  }
  // ---- the guardrails along both shoulders (no colliders: the hero steps over them; they bend and go)
  for (const s of [-1, 1]) {
    for (let z = -39; z < 35; z += 4) {
      const x = s * (R.shoulder - 0.15);
      const P = [[bx(0.1, 0.32, 4.0, 0, 0.45, 2), ribbed(K.steel, 'y')], [bx(0.12, 0.8, 0.12, 0, 0, 0.1), K.steelDark], [bx(0.12, 0.8, 0.12, 0, 0, 2), K.steelDark]];
      piece('rail', x, z + 2, 2.0, place(ink(P, 1, 0.6), x, z, 0), { mat: 'metal', cr: 0, hp: 0.5, topples: false, cover: false, lift: 1, wreck: false });
    }
  }
  // ---- stalled cars across the lanes (fuel: they burn, then go up)
  const cars = [[-7, -15, 0.3], [5.5, -12, -0.2], [9.5, -3.5, 0.15], [-10, 4, -0.45], [6.5, 9, 2.9], [-5.5, 15, 0.1], [10, 21, 0.25], [-8.5, -24, 0], [3.5, -25, 0.6], [-10.5, 22, 3.3], [-3, -17, 1.4], [4, 2.5, -0.8]];
  cars.forEach(([x, z, yaw], k) => {
    const c = buildCar(pr, CAR_COLS[k % CAR_COLS.length]);
    piece('car', x, z, 1.6, place(c.geos, x, z, yaw), { mat: 'metal', cs: [colliders.add(x + Math.sin(yaw) * 1.1, z + Math.cos(yaw) * 1.1, 0.95, 'stone'), colliders.add(x - Math.sin(yaw) * 1.1, z - Math.cos(yaw) * 1.1, 0.95, 'stone')], hp: 1.2, topples: false, cover: true, lift: 1, fuel: 1, broken: { geos: place(c.burnt, x, z, yaw), r: 0 } });
  });
  // ---- the jackknifed rig: a box trailer across two lanes, its tractor turned against it
  {
    const tx = -6.5, tz = -6.5, ty = 0.55;
    const tr = ink([
      [bx(2.5, 2.9, 12, 0, 1.0, 0), ribbed([0.55, 0.54, 0.5], 'z')], [bx(2.52, 0.4, 12.02, 0, 2.2, 0), K.red, 1.2],
      [bx(2.3, 0.3, 11, 0, 0.7, 0), K.steelDark], ...[-4.6, -3.4].flatMap((z) => [-1, 1].map((s) => [wheel(0.5, 0.35, s * 1.0, 0.5, z), K.rubber])),
      [bx(0.3, 0.8, 0.3, -0.8, 0, 4.2), K.steelDark], [bx(0.3, 0.8, 0.3, 0.8, 0, 4.2), K.steelDark],
    ], 4, 0.55);
    piece('trailer', tx, tz, 6, place(tr, tx, tz, ty), { mat: 'metal', cs: [-4.5, -1.5, 1.5, 4.5].map((d) => colliders.add(tx + Math.sin(ty) * d, tz + Math.cos(ty) * d, 1.35, 'stone')), hp: 3.2, topples: false, cover: true, broken: { geos: buildRubble(br, tx, tz, 2.4, { col: K.steelDark, h: 0.6 }), r: 0 } });
    const cx = tx + Math.sin(ty) * 7.4 + 1.4, cz = tz + Math.cos(ty) * 7.4 + 1.2, cyaw = ty + 1.25;
    const cab = ink([
      [bx(2.5, 2.4, 2.6, 0, 0.7, 0.6), worn([0.07, 0.15, 0.3], 1)], [bx(2.3, 0.9, 0.08, 0, 2.0, 1.92), K.glass, 1.4], [bx(2.52, 1.3, 1.9, 0, 0.6, 2.4), worn([0.07, 0.15, 0.3], 1, 2)],
      [bx(1.3, 0.8, 0.1, 0, 0.6, 3.36), [0.4, 0.4, 0.38], 1.2], [bx(2.4, 0.3, 4.2, 0, 0.35, -0.6), K.steelDark],
      [cy(0.12, 0.12, 2.4, 1.0, 1.3, -0.6, 6), K.steel], ...[1.9, -1.4].flatMap((z) => [-1, 1].map((s) => [wheel(0.55, 0.38, s * 1.12, 0.55, z), K.rubber])),
    ], 3.4, 0.55);
    piece('tractor', cx, cz, 2.2, place(cab, cx, cz, cyaw), { mat: 'metal', cs: [colliders.add(cx, cz, 1.7, 'stone')], hp: 2.2, topples: false, cover: true, fuel: 1.2, broken: { geos: buildRubble(br, cx, cz, 1.6, { col: K.burnt, h: 0.6 }), r: 0 } });
  }
  // ---- the fuel tanker, stopped in the fast lane north-east: it goes up big
  {
    const x = 8.6, z = -19.5, yaw = 0.12;
    piece('tanker', x, z, 3.2, place(buildTanker(), x, z, yaw), { mat: 'metal', cs: [-4.5, -1.8, 1, 3.8].map((d) => colliders.add(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 1.3, 'stone')), hp: 2.6, topples: false, cover: true, fuel: 2.4, broken: { geos: buildRubble(br, x, z, 2.6, { col: K.burnt, h: 0.7 }), r: 0 } });
  }
  // ---- the sign gantry over the road on the way in (its left leg holds the truss and its signs)
  {
    const gz = R.gantryZ, y0 = 6.2;
    const truss = [];
    for (const dy of [0, 1.2]) for (const dz of [-0.4, 0.4]) truss.push([rod([-16, y0 + dy, gz + dz], [16, y0 + dy, gz + dz], 0.09, 5), K.steel]);
    for (let x = -16; x <= 16; x += 1.4) truss.push([rod([x, y0, gz - 0.4], [x + 0.7, y0 + 1.2, gz + 0.4], 0.04, 4), K.steel]);
    truss.push([bx(5.6, 2.2, 0.12, -6.6, y0 - 1.2, gz + 0.55), K.signGreen, 1.3], [bx(5.6, 2.2, 0.12, 6.6, y0 - 1.2, gz + 0.55), K.signGreen, 1.3]);
    for (const sx of [-6.6, 6.6]) {
      truss.push([bx(5.3, 0.06, 0.14, sx, y0 + 0.82, gz + 0.56), K.white, 1.2], [bx(5.3, 0.06, 0.14, sx, y0 - 1.0, gz + 0.56), K.white, 1.2]);
      for (let k = 0; k < 6; k++) truss.push([bx(0.5, 0.42, 0.14, sx - 2.0 + k * 0.72, y0 - 0.2, gz + 0.57), K.white, 1.3]); // its words, as blocks of letters
      truss.push([bx(0.9, 0.5, 0.14, sx - 1.6, y0 - 0.85, gz + 0.57), K.white, 1.3], [bx(0.5, 0.5, 0.14, sx + 1.9, y0 - 0.85, gz + 0.57), K.white, 1.3]);
    }
    const head = { kind: 'gantry', mat: 'metal', look: 'prop', x: 0, z: gz, r: 16, y0: y0 - 1.3, h: 2.8, geos: ink(truss, 8, 0.7), colliders: [], hp: 3, topples: true, cover: false, lift: 0, fallOff: 0.4, fallT: 1.2, wreck: true };
    const leg = (x) => ink([[bx(0.7, y0 + 1.4, 0.7, x, 0, gz), K.steel], [bx(1.2, 0.5, 1.6, x, 0, gz), K.concrete]], y0, 0.6);
    piece('gantryLeg', -16, gz, 0.8, leg(-16), { mat: 'metal', hp: 3.5, topples: true, cover: true, holds: head });
    piece('gantryLeg', 16, gz, 0.8, leg(16), { mat: 'metal', hp: 3.5, topples: true, cover: true });
    breakables.push(head);
  }
  // ---- lamp posts behind the rails, their arms over the road
  for (let z = -26; z < 32; z += 12) {
    for (const s of [-1, 1]) {
      if (Math.abs(z - R.gantryZ) < 3) continue;
      const x = s * (R.shoulder + 0.5);
      piece('lamp', x, z, 0.3, place(buildLampPost(8.5), x, z, s > 0 ? Math.PI : 0), { mat: 'metal', cr: 0.22, ctag: 'trunk', hp: 0.8, topples: true, cover: false, wreck: false });
    }
  }
  // ---- billboards and trees on the verges (the trees burn)
  for (const [x, z, yaw] of [[-21.5, -12, 0.25], [21.5, 10, -0.25]]) {
    const bb = ink([[cy(0.22, 0.2, 6.5, -2.4, 0, 0, 6), K.steel], [cy(0.22, 0.2, 6.5, 2.4, 0, 0, 6), K.steel], [bx(7.2, 3.2, 0.25, 0, 5.4, 0.1), worn([0.5, 0.48, 0.44], 0.7)],
      [bx(3.2, 2.2, 0.08, -1.6, 5.9, 0.27), [0.55, 0.14, 0.05], 1.3], [bx(2.6, 0.6, 0.08, 1.9, 7.2, 0.27), K.signGreen, 1.4], [bx(2.6, 0.5, 0.08, 1.9, 6.2, 0.27), K.yellow, 1.3]], 8, 0.6);
    piece('billboard', x, z, 3.6, place(bb, x, z, yaw), { mat: 'wood', cs: [colliders.add(x - 2.4, z, 0.4, 'trunk'), colliders.add(x + 2.4, z, 0.4, 'trunk')], hp: 2.5, topples: true, cover: true });
  }
  for (let k = 0; k < 16; k++) {
    const s = k % 2 ? 1 : -1, x = s * range(pr, 19, 25), z = range(pr, -36, 33);
    if (Math.abs(z - oz) < 6 || Math.abs(z - R.gantryZ) < 3 || (Math.abs(x) < 25 && Math.abs(x) > 18 && (Math.abs(z + 12) < 4.5 || Math.abs(z - 10) < 4.5))) continue;
    const t = range(pr, 0.85, 1.2);
    piece('tree', x, z, 0.45 * t, buildTree(pr, x, z, t), { mat: 'wood', cr: 0.35 * t, ctag: 'trunk', topples: true, cover: true });
  }
  // ---- the overpass: its piers stand in reach; each holds its span of deck over the road (a blow on a pier goes to
  // its span first: the span comes down in blocks onto the road, then the pier can go). Past the walls it is static.
  {
    const Y = R.deckY, deckParts = (x0, x1) => {
      const w = x1 - x0, cx = (x0 + x1) / 2, P = [
        [bx(w, 1.3, 8.4, cx, Y, oz), worn(K.concrete, 0.25)], [bx(w, 0.06, 8.0, cx, Y + 1.3, oz), mul(K.asphalt, 0.45)],
        [bx(w, 0.9, 0.35, cx, Y + 1.3, oz - 4.0), worn(K.concrete, 0.5)], [bx(w, 0.9, 0.35, cx, Y + 1.3, oz + 4.0), worn(K.concrete, 0.5)],
        [bx(w, 0.04, 0.16, cx, Y + 1.36, oz - 0.2), K.yellow],
      ];
      for (let x = x0 + 1; x < x1 - 1; x += 4) for (const dz of [-2, 2]) P.push([bx(1.6, 0.04, 0.12, x + 0.8, Y + 1.36, oz + dz), K.white, 0.9]);
      return P;
    };
    const edges = [-R.wallX, -8.5, 8.5, R.wallX];
    R.piers.forEach((px, i) => {
      const x0 = edges[i], x1 = edges[i + 1], cx = (x0 + x1) / 2;
      const rub = buildRubble(br, cx, oz, Math.min(4, (x1 - x0) / 3), { col: K.concrete, h: 0.9 });
      const span = { kind: 'deck', mat: 'stone', look: 'prop', x: px, z: oz, r: (x1 - x0) / 2, y0: Y - 0.1, h: 2.4, geos: ink(deckParts(x0, x1), Y + 2, 0.7), colliders: [], hp: 5, topples: false, cover: false, lift: 0, wreck: true, blocks: 5, brick: 2, broken: { geos: rub, r: 0 } };
      const pier = ink([[bx(1.6, Y - 0.6, 2.2, px, 0, oz), worn(K.concrete, 0.6)], [bx(3.6, 0.6, 7.6, px, Y - 0.6, oz), worn(K.concrete, 0.7, 4)]], Y, 0.55);
      piece('pier', px, oz, 1.4, pier, { mat: 'stone', cs: [colliders.add(px, oz - 0.5, 1.2, 'stone'), colliders.add(px, oz + 0.5, 1.2, 'stone')], hp: 7, topples: true, cover: true, fallT: 1.5, holds: span, brick: 1.5, broken: { geos: ink([[bx(1.7, 1.1, 2.3, px, 0, oz), worn(K.concrete, 0.6)]], 1, 0.6), r: 1.1 } });
      breakables.push(span);
    });
    for (const s of [-1, 1]) {
      scenery.push(...ink([[bx(2, Y - 0.6, 2.2, s * 36, 0, oz), worn(K.concrete, 0.6)], ...deckParts(s > 0 ? R.wallX : -64, s > 0 ? 64 : -R.wallX)], Y + 2, 0.7));
    }
  }
  // ---- past the walls (static, out of reach): the verge's trees, the road on north and south, a far city
  scenery.push(...ink([[bx(31, 0.04, 60, 0, -0.02, -74), K.asphalt], [bx(31, 0.04, 40, 0, -0.02, 62), K.asphalt]], 1, 1));
  for (let k = 0; k < 34; k++) {
    const s = k % 2 ? 1 : -1, x = s * range(sr, 31, 50), z = range(sr, -60, 50);
    if (Math.abs(z - oz) < 7) continue;
    scenery.push(...buildTree(sr, x, z, range(sr, 0.9, 1.3)));
  }
  for (let k = 0; k < 12; k++) {
    const x = -66 + k * 12 + range(sr, -2, 2), h = range(sr, 14, 34);
    noShadow.push(...ink([[bx(range(sr, 7, 10), h, 8, x, 0, -86 - range(sr, 0, 10)), worn([0.32, 0.34, 0.38], 0.2)]], h, 0.7));
  }
  const edge = buildEdge({ breakables, colliders, br });
  return { edge, ambience: fuelFires() };
}

/** The road's floor: asphalt lanes, a concrete median strip, gravel shoulders (grass past them: the ground). */
function floorTone(x) {
  const ax = Math.abs(x);
  if (ax > ICH.shoulder) return null;
  if (ax > ICH.half) return worn(K.gravel, 1.1);
  if (ax < 1.2) return worn(K.concreteDark, 1.3);
  return (px, py, pz, nx, ny, nz) => mul(fbm2(px * 0.3 + 5, pz * 0.3, 2) > 0.66 ? K.asphaltWorn : K.asphalt, (0.72 + 0.34 * fbm2(px * 0.7, pz * 0.7, 2)) * lit(nx, ny, nz));
}
function paint() {
  const out = [], Z0 = ICH.floor.z0, Z1 = ICH.floor.z1;
  for (const s of [-1, 1]) {
    out.push([s * 1.25 - 0.09, Z0, s * 1.25 + 0.09, Z1, K.yellow]); // the inner edge lines
    out.push([s * 12.3 - 0.09, Z0, s * 12.3 + 0.09, Z1, K.white]); // the outer
    for (const lx of ICH.lanes) for (let z = Z0; z < Z1; z += 9) out.push([s * lx - 0.08, z, s * lx + 0.08, z + 3, K.white]); // the lane dashes
  }
  return out;
}

const SPEC = Object.freeze({
  seed: 4101, build: interchange, floorTone, paint: paint(), floor: ICH.floor, world: INTERCHANGE_WORLD, floorBreaks: true, earth: [0.3, 0.27, 0.22],
  grass: (x) => (Math.abs(x) > ICH.shoulder + 0.4 ? 0.85 : 0),
  sky: { moonColor: [1.45, 1.36, 1.2], moonDir: [0.45, 0.8, 0.35], ambient: [0.3, 0.31, 0.34], fogColor: [0.55, 0.6, 0.68], fogNear: 46, fogFar: 150 },
});

/** The Interchange's set (levels/interchange.js `buildSet`). */
export function createInterchange(U, colliders) {
  return buildStage(U, colliders, SPEC, SPEC.seed);
}

// ---------------------------------------------------------------- what happens on its own: fuel
/** The set's ambience: every vehicle with `fuel` that breaks burns `FUEL.fuse` s and goes up (see the header). */
function fuelFires() {
  const burning = []; // { b, x, z, k, t, told, flashed }
  let game = null, s = 0x2f6b9a1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const tell = { source: 'world', attack: 'fuelBlast', tell: TELL.RED, impactIn: 0, x: 0, z: 0, hazard: true };
  const flash = { source: 'world', attack: 'fuelBlast', tell: TELL.RED, x: 0, y: 0.6, z: 0, hazard: true };
  const heroHit = { damage: 0, from: { x: 0, z: 0 }, knockback: 0, knockdown: true, kind: 'blast', tell: TELL.RED, parryable: false, blockable: false, attack: 'fuelBlast', attacker: null, plunge: false, perfect: false };
  const bossHit = { damage: 0, exact: true, heavy: true, posture: 0, point: { x: 0, y: 1, z: 0 }, dir: { x: 0, z: 1 }, part: 'body', world: true };
  const onImpact = (e) => {
    if (e?.kind !== 'break') return;
    const b = game?.world?.destructibles?.list?.[e.id];
    const k = Number(b?.def?.fuel);
    if (!(k > 0) || burning.some((f) => f.b === b)) return;
    burning.push({ b, x: b.x, z: b.z, k, t: 0, T: FUEL.fuse * (0.85 + 0.3 * rnd()) * (k > 2 ? 1.25 : 1), told: false, flashed: false });
  };
  const blast = (f) => {
    const g = game, x = f.x, z = f.z, k = f.k, r = FUEL.r * (1 + (k - 1) * FUEL.rk);
    g.world?.impact?.(x, z, r, FUEL.power * k, { kind: 'blast', by: 'world', fire: 1, mark: 'blast', hot: true });
    g.world?.groundBlow?.(x, z, { kind: 'blast', power: 0.9 * k, r: r * 0.6, by: 'world' });
    g.cameraRig?.addTrauma?.(Math.min(0.8, 0.35 * k));
    g.world?.gust?.(x, z, 1.4 * k, r * 3);
    const F = g.fx?.fire, A = g.fx?.alpha;
    for (let n = 0; F && n < 36 * k; n++) {
      const a = rnd() * TAU, up = rnd(), sp = 2 + 6 * rnd() * k;
      F.spawn({ x: x + Math.cos(a) * 0.4, y: 0.4 + rnd(), z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * sp * (1 - up * 0.6), vy: 3 + 8 * up, vz: Math.sin(a) * sp * (1 - up * 0.6), life: 0.4 + 0.6 * rnd(), size: 0.5, sizeEnd: 1.2, heat: 1, heatEnd: 0.15, kind: 'fire', drag: 3, gravity: 2 });
    }
    for (let n = 0; F && n < 14 * k; n++) {
      const a = rnd() * TAU;
      F.spawn({ x: x + Math.cos(a) * r * 0.4, y: 1 + rnd() * 2, z: z + Math.sin(a) * r * 0.4, vx: Math.cos(a) * 1.2, vy: 1.5 + rnd(), vz: Math.sin(a) * 1.2, life: 1.6 + rnd(), size: 0.6, sizeEnd: 2.2, heat: 0.4, heatEnd: 0, kind: 'smoke', drag: 1.2 });
    }
    for (let n = 0; A && n < 18 * k; n++) {
      const a = rnd() * TAU, sp = 3 + 7 * rnd();
      A.spawn({ x, y: 0.6, z, vx: Math.cos(a) * sp, vy: 4 + 6 * rnd(), vz: Math.sin(a) * sp, life: 1 + rnd(), size: 0.16, sizeEnd: 0.12, glyph: '#%=+', color: [0.3, 0.29, 0.27], colorEnd: [0.1, 0.1, 0.1], alpha: 1, alphaEnd: 0, gravity: 14, drag: 0.4 });
    }
    if (g.state !== 'boss') return;
    // the hero in it (never one already down: no blow on a downed hero), and the Hauler
    const p = g.player;
    if (!f.quiet && p?.takeHit && p.alive !== false && p.state !== 'knockdown' && Math.hypot(p.position.x - x, p.position.z - z) <= r + (p.radius ?? 0.45)) {
      heroHit.damage = FUEL.damage * Math.min(2, k);
      heroHit.knockback = FUEL.knock;
      heroHit.from.x = x;
      heroHit.from.z = z;
      try {
        p.takeHit(heroHit);
      } catch (err) {
        console.error('[interchange] fuel blast on the hero', err);
      }
    }
    const boss = g.boss ?? g.dragon, bp = boss?.position;
    if (bp && boss.takeHit && boss.isTargetable?.() !== false && Math.hypot(bp.x - x, bp.z - z) <= r + 1.6) {
      bossHit.damage = FUEL.boss * k;
      bossHit.posture = FUEL.posture * k;
      bossHit.point.x = bp.x;
      bossHit.point.z = bp.z;
      const l = Math.hypot(bp.x - x, bp.z - z) || 1;
      bossHit.dir.x = (bp.x - x) / l;
      bossHit.dir.z = (bp.z - z) / l;
      try {
        boss.takeHit(bossHit);
      } catch (err) {
        console.error('[interchange] fuel blast on the boss', err);
      }
    }
  };
  return {
    /** what burns now (the Lab, the tests): read only */
    get fires() {
      return burning;
    },
    setup(g) {
      game = g;
      g.events?.on?.('world:impact', onImpact);
    },
    setVisible() {},
    update(dt) {
      const g = game;
      if (!g || !(dt > 0)) return;
      const F = g.fx?.fire;
      for (let i = burning.length - 1; i >= 0; i--) {
        const f = burning[i];
        // the fight's reset stands it up again: it is out
        if (f.b.state === 0) {
          burning.splice(i, 1);
          continue;
        }
        f.t += dt;
        const u = Math.min(1, f.t / f.T), fight = g.state === 'boss';
        if (fight && !f.told) {
          f.told = true;
          tell.impactIn = Math.max(0.05, f.T - f.t);
          tell.x = f.x;
          tell.z = f.z;
          g.events?.emit?.('combat:tell', tell);
        }
        if (fight && !f.flashed && f.T - f.t <= FUEL.flash) {
          f.flashed = true;
          // (the boss's fairness guard: a blow of his already cued that needs the other answer near it: harmless)
          if (g.boss?.brain?.worldClash?.(f.T - f.t, TELL.RED)) f.quiet = true;
          else {
            flash.x = f.x;
            flash.z = f.z;
            g.events?.emit?.('combat:flash', flash);
          }
        }
        // it burns, harder as it goes: the fire is what tells the hero it is going to go
        const n = (1 + 5 * u * u) * f.k * dt * 30;
        for (let j = 0; F && j < n; j++) {
          const a = rnd() * TAU, d = rnd() * 1.4 * Math.sqrt(f.k);
          F.spawn({ x: f.x + Math.cos(a) * d, y: 0.5 + rnd() * 0.8, z: f.z + Math.sin(a) * d, vx: 0, vy: 1.5 + 2.5 * rnd() * (0.5 + u), vz: 0, life: 0.35 + 0.4 * rnd(), size: 0.35 + 0.35 * u, sizeEnd: 0.15, heat: 0.85 + 0.15 * u, heatEnd: 0.2, kind: 'fire', drag: 2 });
          if (rnd() < 0.25) F.spawn({ x: f.x + Math.cos(a) * d, y: 1.4, z: f.z + Math.sin(a) * d, vx: 0, vy: 1.2, vz: 0, life: 1.2 + rnd(), size: 0.4, sizeEnd: 1.4, heat: 0.3, heatEnd: 0, kind: 'smoke', drag: 1.2 });
        }
        if (f.t >= f.T) {
          burning.splice(i, 1);
          blast(f);
        }
      }
    },
  };
}
