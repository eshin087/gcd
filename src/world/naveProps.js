import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { range, hash2, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { prep, carve, mul, lumpy, buildRubble } from './forest.js';
import { facetCol } from './landmarks.js';
import { hangFrom } from './hang.js';
import { bx, cy, rod, place } from './foundryProps.js';

// THE NAVE OF GLASS's builders (world/naveSet.js places them; `?fsStage=nave`). A cathedral with its roof long gone,
// its windows still whole, candles burning on the chancel steps for no one. Every builder works in the prop's own
// frame (its base on the origin, facing +z), carves its parts for the prop art path (the house style: a dark body,
// brighter facets where the light catches, the chamfer band) and places them in WORLD space last. Non-indexed
// triangles only (`prep`, through foundryProps' primitives). No Math.random: every builder takes the set's stream.

// ---------------------------------------------------------------- palette (linear albedo)
export const NV_COL = Object.freeze({
  // (the first render printed the stone pale and flat up close: the house style's dark body, light only where it catches)
  stone: [0.145, 0.138, 0.126],
  stoneLit: [0.19, 0.178, 0.16],
  stoneDark: [0.075, 0.072, 0.074],
  marble: [0.22, 0.21, 0.195],
  marbleDark: [0.07, 0.068, 0.078],
  wood: [0.16, 0.088, 0.045],
  woodDark: [0.075, 0.044, 0.026],
  iron: [0.06, 0.058, 0.064],
  gilt: [0.52, 0.37, 0.1],
  bronze: [0.3, 0.18, 0.075],
  tin: [0.27, 0.27, 0.29],
  wax: [0.46, 0.42, 0.33],
  cloth: [0.32, 0.045, 0.05],
  oil: [0.14, 0.09, 0.03],
  burnt: [0.04, 0.036, 0.034],
  moss: [0.07, 0.09, 0.05],
});
const C = NV_COL;
/** The glass: deep blue, crimson, gold, green, violet, a pale white (bright: the moon is behind it). */
export const NV_GLASS = Object.freeze([[0.08, 0.2, 0.62], [0.58, 0.05, 0.07], [0.6, 0.42, 0.06], [0.06, 0.38, 0.18], [0.3, 0.08, 0.48], [0.55, 0.56, 0.62]]);

const edgeBand = (px, py, pz, nx, ny) => (ny > 0.5 && ny < 0.95 ? 1 : 0);
/** Carve parts [[geo, col | fn, k?]] for prop art (foundryProps' `ink`, kept local there). */
function ink(parts, H = 3, ao0 = 0.55) {
  for (const [g, col, k = 1] of parts) {
    carve(g, { col: typeof col === 'function' ? col : facetCol(col, k), ao: (px, py) => ao0 + (1 - ao0) * Math.min(1, Math.max(0, py) / H), edge: edgeBand });
  }
  return parts.map((p) => p[0]);
}
const lit = (nx, ny, nz) => 0.8 + 0.22 * (Math.abs(nx) * 0.9 + ny * 1.1 + Math.abs(nz) * 0.75);
/** Dressed stone: courses 0.42 m high, blocks offset row by row, a slow weathering. */
const ashlar = (col, k = 1) => (px, py, pz, nx, ny, nz) => {
  const row = Math.floor(py / 0.42), blk = Math.floor((px + pz) / 0.9 + (row % 2) * 0.5);
  const v = 0.8 + 0.28 * hash2(blk * 1.3 + row * 7.1, row);
  return mul(col, k * v * (0.78 + 0.26 * fbm2(px * 0.5 + pz * 0.3, py * 0.5, 2)) * lit(nx, ny, nz));
};
/** A disc standing on its edge (its axis along local z), centred on (x, y, z). */
function disc(r, t, x, y, z, sides = 10) {
  const g = prep(new THREE.CylinderGeometry(r, r, t, sides, 1));
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
/** A disc standing on its edge, its axis along local x, centred on (x, y, z). */
function discX(r, t, x, y, z, sides = 10) {
  const g = prep(new THREE.CylinderGeometry(r, r, t, sides, 1));
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
/** A chain from y0 up to y1 at (x, z): links every 0.21 m, a quarter turn each. */
function chain(y0, y1, x = 0, z = 0) {
  const out = [];
  for (let y = y0, i = 0; y < y1 - 0.12; y += 0.21, i++) out.push(bx(0.07, 0.2, 0.024, x, y, z, i % 2 ? Math.PI / 2 : 0));
  return out;
}

// ---------------------------------------------------------------- the nave's furniture
/** A pew along local x, `len` long, facing -z (the altar): the seat, the back, carved ends, the kneeler. */
export function buildPew(rng, x, z, yaw = 0, len = 2.9) {
  const wood = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.78 + 0.3 * fbm2(px * 4.2, py * 0.6 + pz * 3, 2)) * lit(nx, ny, nz));
  const parts = [
    [bx(len, 0.07, 0.44, 0, 0.44, 0.02), wood, 1.1],
    [bx(len, 0.62, 0.06, 0, 0.46, 0.25), wood],
    [bx(len + 0.04, 0.06, 0.1, 0, 1.08, 0.25), C.woodDark, 1.25],
    [bx(len - 0.14, 0.1, 0.2, 0, 0.1, -0.36), C.woodDark],
  ];
  for (const s of [-1, 1]) {
    const ex = s * (len / 2 - 0.035);
    // the end panel, its rounded top, the carved boss (a small gilt quatrefoil)
    parts.push([bx(0.07, 0.98, 0.62, ex, 0, 0.04), C.woodDark, 1.1], [discX(0.31, 0.07, ex, 0.98, 0.04, 8), C.woodDark, 1.15], [discX(0.08, 0.02, ex + s * 0.045, 0.62, 0.04, 6), C.gilt, 1.3]);
  }
  void rng;
  return place(ink(parts, 1.1, 0.55), x, z, yaw);
}

/** A clustered pillar h tall: a square plinth, a moulded base, a core with four shafts, a carved capital and its
 *  abacus. `stub`: what is left once it falls (the base and a broken length of the shafts). */
export function buildPillar(rng, x, z, h = 9, { stub = 0 } = {}) {
  const S = ashlar(C.stone), top = stub > 0 ? stub : h;
  const parts = [
    [bx(1.25, 0.42, 1.25), ashlar(C.stoneDark, 1.1)],
    [cy(0.66, 0.54, 0.28, 0, 0.42, 0, 10), C.stone, 1.15],
    [cy(0.42, 0.4, top - 0.7 - (stub ? 0 : 0.9), 0, 0.7, 0, 10), S],
  ];
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4, sh = stub ? top - 0.7 - range(rng, 0, 0.5) : h - 1.6;
    parts.push([cy(0.13, 0.13, sh, Math.cos(a) * 0.44, 0.7, Math.sin(a) * 0.44, 6), C.stoneLit, 1.05]);
  }
  if (!stub) {
    parts.push([cy(0.46, 0.7, 0.62, 0, h - 0.9, 0, 10), C.stoneLit, 1.15], [bx(1.5, 0.28, 1.5, 0, h - 0.28, 0), ashlar(C.stone, 1.12)]);
    // (the capital's carved leaves: four lobes)
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2);
      parts.push([bx(0.36, 0.34, 0.16, Math.sin(a) * 0.62, h - 0.82, Math.cos(a) * 0.62, a), mul(C.moss, 1.4), 1.2]);
    }
  } else {
    // (the break: a few torn blocks on its top)
    for (let k = 0; k < 3; k++) parts.push([bx(range(rng, 0.25, 0.45), range(rng, 0.12, 0.3), range(rng, 0.25, 0.4), range(rng, -0.25, 0.25), top - 0.05, range(rng, -0.25, 0.25), rng() * 3), C.stoneLit, 1.1]);
  }
  return place(ink(parts, h, 0.45), x, z);
}

/**
 * What stands on a pillar (Prostration's runway role: it comes down with the pillar): the springing of the
 * arcade's two half-arches along local z (to the midpoints toward its neighbours, `span` apart) and a broken rib of
 * the fallen vault reaching in toward the nave (`inward`: +1 / -1 along local x).
 */
export function buildVaultHead(rng, x, z, y0, span = 6, inward = 1) {
  const parts = [[bx(1.5, 0.34, 1.5, 0, y0, 0), ashlar(C.stone, 1.12)]];
  const rise = 2.4, n = 6;
  for (const s of [-1, 1]) {
    let pz = 0, py = y0 + 0.34;
    for (let i = 1; i <= n; i++) {
      const f = (i / n) * (Math.PI / 2);
      const qz = s * (span / 2) * (1 - Math.cos(f)), qy = y0 + 0.34 + rise * Math.sin(f);
      parts.push([rod([0, py, pz], [0, qy, qz], 0.3, 4), ashlar(C.stone, 1.05)]);
      pz = qz;
      py = qy;
    }
    // (the spandrel's wall over it, to the arch's crown)
    parts.push([bx(0.5, rise * 0.55, span / 2 - 0.5, 0, y0 + 0.34 + rise * 0.45, s * (span / 4 + 0.25)), ashlar(C.stoneDark, 1.2)]);
  }
  // the rib: up and in, then broken off (the vault fell long ago)
  const len = range(rng, 2.0, 2.8);
  let px = 0, py = y0 + 0.34;
  for (let i = 1; i <= 4; i++) {
    const f = (i / 4) * 0.9;
    const qx = inward * len * Math.sin(f), qy = y0 + 0.34 + 2.8 * (1 - Math.cos(f)) + i * 0.15;
    parts.push([rod([px, py, 0], [qx, qy, 0], 0.22, 4), C.stoneLit, 1.1]);
    px = qx;
    py = qy;
  }
  return place(ink(parts, y0 + 3, 0.85), x, z);
}

/**
 * A lancet of stained glass, `w` wide, its sides `hs` tall from y0, a pointed (equilateral) arch on top, in local
 * x-y (its faces toward +z and -z). The glass in leaded panes: a figure down the middle (gold and pale) on a field of
 * blue and crimson bands; a dark backing so the leads read. `frame`: only the leads and the stone tracery (what is
 * left once it breaks). Returns parts (not yet inked).
 */
function lancetParts(rng, w, hs, y0, { frame = false, hue = 0 } = {}) {
  const a = w / 2, R = 2 * a, apex = a * Math.sqrt(3);
  const hx = (y) => (y <= 0 ? a : Math.max(0, Math.sqrt(Math.max(0, R * R - y * y)) - (R - a)));
  const parts = [];
  const cols = 6, cw = w / cols, ch = 0.42, H = hs + apex;
  // the tracery: the mullion down the middle, a transom at two thirds, the leads' backing
  parts.push([bx(0.09, hs + apex * 0.8, 0.1, 0, y0, 0), C.stoneDark, 1.15], [bx(w, 0.09, 0.1, 0, y0 + hs * 0.66, 0), C.stoneDark, 1.15]);
  if (frame) {
    for (let k = 0; k < 5; k++) parts.push([bx(range(rng, 0.2, 0.5), range(rng, 0.2, 0.5), 0.05, range(rng, -a * 0.7, a * 0.7), y0 + range(rng, 0, hs * 0.5), 0.02), NV_GLASS[(k + hue) % 6], 1.8]);
    return parts;
  }
  parts.push([bx(w * 0.98, hs, 0.03, 0, y0, -0.03), C.iron, 0.6]);
  const rows = Math.ceil(H / ch);
  for (let j = 0; j < rows; j++) {
    const py = j * ch + ch / 2, half = hx(py - hs);
    for (let i = 0; i < cols; i++) {
      const px = -a + (i + 0.5) * cw;
      if (Math.abs(px) + cw * 0.35 > half) continue;
      const mid = Math.abs(px) < cw && py > hs * 0.18 && py < hs * 0.92;
      const head = Math.abs(px) < cw && py >= hs * 0.92 && py < hs + 0.6;
      let c;
      if (head) c = NV_GLASS[2];
      else if (mid) c = (j % 4 === 1 ? NV_GLASS[5] : NV_GLASS[2]);
      else c = NV_GLASS[[0, 1, 0, 3, 0, 1, 4][(j + i + hue) % 7]];
      const k = 2.0 + 0.6 * hash2(i * 3.1 + hue, j * 1.7 + y0);
      parts.push([bx(cw - 0.06, ch - 0.06, 0.05, px, y0 + j * ch + 0.03, 0.01), c, k]);
    }
  }
  return parts;
}
/** A window piece (the glass in a wall's opening): world geos, and its frame left once it breaks. */
export function buildLancet(rng, x, z, yaw, w, hs, y0, hue = 0) {
  return {
    geos: place(ink(lancetParts(rng, w, hs, y0, { hue }), y0 + hs, 0.85), x, z, yaw),
    frame: place(ink(lancetParts(rng, w, hs, y0, { frame: true, hue }), y0 + hs, 0.85), x, z, yaw),
  };
}

/**
 * A bay of the nave's wall along local x, `len` long, `h` tall: the footing, the sill wall, two piers, the pointed
 * head over the opening (a lancet fits it: `window` { w, hs, y0 }), a buttress outside (local -z). `low`: knocked
 * down to a stub. Returns { geos, ruin, window }.
 */
export function buildNaveWall(rng, x, z, yaw, len = 5.6, h = 8.6, low = false) {
  const S = ashlar(C.stone), D = ashlar(C.stoneDark, 1.1);
  const ow = len - 2.1, y0 = 1.5, hs = h - 1.3 - y0 - (ow / 2) * Math.sqrt(3);
  const parts = [[bx(len + 0.3, 0.4, 1.0), D]];
  if (low) {
    const n = 4;
    for (let k = 0; k < n; k++) parts.push([bx(len / n + 0.02, range(rng, 0.6, 2.2), 0.72, -len / 2 + (k + 0.5) * (len / n), 0.4, 0), S]);
  } else {
    parts.push([bx(len, y0 - 0.4, 0.72, 0, 0.4, 0), S], [bx(len, 0.16, 0.86, 0, y0 - 0.1, 0.04), C.stoneLit, 1.15]);
    for (const s of [-1, 1]) parts.push([bx(1.05, h - 0.4, 0.72, s * (len / 2 - 0.525), 0.4, 0), S]);
    // the head: the stone over the arch, stepped in to its point
    const a = ow / 2, top = y0 + hs;
    for (let k = 0; k < 5; k++) {
      const yk = top + (k / 5) * a * Math.sqrt(3), half = Math.max(0, Math.sqrt(4 * a * a - ((k / 5) * a * Math.sqrt(3)) ** 2) - a);
      const wing = a - half;
      if (wing > 0.02) for (const s of [-1, 1]) parts.push([bx(wing, (a * Math.sqrt(3)) / 5 + 0.02, 0.72, s * (a - wing / 2), yk, 0), S]);
    }
    parts.push([bx(len, h - (top + a * Math.sqrt(3)) - 0.4, 0.72, 0, top + a * Math.sqrt(3), 0), S], [bx(len + 0.2, 0.4, 0.9, 0, h - 0.4, 0), D]);
    // the buttress outside, stepped
    parts.push([bx(0.9, h * 0.62, 1.4, -len / 2, 0, -1.05), D], [bx(0.8, h * 0.28, 0.9, -len / 2, h * 0.62, -0.8), D]);
  }
  const ruin = [[bx(len, 0.7, 0.8), mul(C.stoneDark, 0.9)]];
  for (let k = 0; k < 3; k++) ruin.push([bx(range(rng, 0.4, 0.9), range(rng, 0.2, 0.5), range(rng, 0.4, 0.8), range(rng, -len / 2, len / 2), 0.7, range(rng, -0.3, 0.3), rng() * 3), C.stone]);
  return { geos: place(ink(parts, h, 0.5), x, z, yaw), ruin: place(ink(ruin, 1.2), x, z, yaw), window: low ? null : { w: ow, hs, y0 } };
}

// ---------------------------------------------------------------- what hangs and what burns
/**
 * A great chandelier (Crucible's role: the ladle he shoots down): an iron corona on three chains from `top`, its
 * ring at `h`, a bowl of lamp oil in its middle (full: the oil's skin dark gold), twelve candle cups on the ring, a
 * finial below. Every part HANGS (hang.js 'rope'). Returns { geos, stub } (the stub: the chain's top end, cut).
 */
export function buildChandelier(rng, x, z, h, top) {
  const R = 1.15, parts = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU, g = bx(0.44, 0.13, 0.09, 0, h - 0.06, R);
    g.rotateY(a);
    parts.push([g, C.iron, 1.15]);
    if (k % 3 === 0) {
      const gb = bx(0.12, 0.2, 0.12, 0, h - 0.24, R);
      gb.rotateY(a);
      parts.push([gb, C.gilt, 1.25]);
    }
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + 0.13, cx = Math.sin(a) * R, cz = Math.cos(a) * R;
    parts.push([cy(0.07, 0.07, 0.1, cx, h + 0.07, cz, 6), C.iron, 1.2], [bx(0.06, 0.26, 0.06, cx, h + 0.17, cz), C.wax, 1.6]);
  }
  for (let k = 0; k < 6; k++) parts.push([rod([0, h - 0.2, 0], [Math.sin((k / 6) * TAU) * R, h - 0.04, Math.cos((k / 6) * TAU) * R], 0.035, 4), C.iron, 1.1]);
  parts.push(
    [cy(0.3, 0.52, 0.36, 0, h - 0.42, 0, 10), C.bronze, 1.1], [cy(0.5, 0.5, 0.04, 0, h - 0.07, 0, 10), C.oil, 1.2],
    [cy(0.12, 0.02, 0.55, 0, h - 0.97, 0, 6), C.gilt, 1.2],
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.4;
    parts.push([rod([Math.sin(a) * R, h + 0.02, Math.cos(a) * R], [0, h + 1.7, 0], 0.025, 4), C.iron, 1.2]);
  }
  parts.push([bx(0.26, 0.2, 0.26, 0, h + 1.65, 0), C.iron]);
  for (const g of chain(h + 1.85, top)) parts.push([g, C.iron, 1.3]);
  const geos = ink(parts, 3, 0.75);
  const merged = mergeGeometries(geos);
  hangFrom(merged, top, 'rope');
  const sParts = chain(top - range(rng, 0.8, 1.3), top).map((g) => [g, C.iron, 1.3]);
  const sg = mergeGeometries(ink(sParts, 3, 0.8));
  hangFrom(sg, top, 'rope');
  return { geos: place([merged], x, z), stub: place([sg], x, z) };
}
/** Where a chandelier's candles burn (local: the ring at h; the set's ambience prints the flames). */
export const CHANDELIER_FLAMES = Object.freeze(Array.from({ length: 12 }, (_, k) => [Math.sin((k / 12) * TAU + 0.13) * 1.15, 0.36, Math.cos((k / 12) * TAU + 0.13) * 1.15]));

/** A bronze oil urn on a stone base (Offertory's role: the tank he kicks; it bursts in fire). Returns geos. */
export function buildOilUrn(rng, x, z, yaw = 0) {
  const B = (px, py, pz, nx, ny, nz) => mul(C.bronze, (0.75 + 0.35 * fbm2(px * 3, py * 2.4 + pz * 3, 2)) * lit(nx, ny, nz) * (Math.abs(py - 1.32) < 0.07 ? 1.6 : 1));
  const parts = [
    [bx(1.15, 0.34, 1.15), ashlar(C.stoneDark, 1.1)],
    [cy(0.34, 0.26, 0.2, 0, 0.34, 0, 10), C.bronze, 0.9],
    [cy(0.26, 0.58, 0.55, 0, 0.54, 0, 12), B],
    [cy(0.58, 0.6, 0.35, 0, 1.09, 0, 12), B],
    [cy(0.6, 0.3, 0.42, 0, 1.44, 0, 12), B],
    [cy(0.24, 0.26, 0.26, 0, 1.86, 0, 10), C.bronze, 1.05],
    [cy(0.38, 0.34, 0.1, 0, 2.12, 0, 10), C.gilt, 1.2],
    [cy(0.3, 0.06, 0.18, 0, 2.22, 0, 8), C.bronze, 1.1],
  ];
  for (const s of [-1, 1]) parts.push([rod([s * 0.3, 1.95, 0], [s * 0.72, 1.7, 0], 0.045, 5), C.bronze, 1.15], [rod([s * 0.72, 1.7, 0], [s * 0.56, 1.25, 0], 0.045, 5), C.bronze, 1.15]);
  void rng;
  return place(ink(parts, 2.3, 0.6), x, z, yaw);
}
/** What is left of an urn: its base and the torn foot, scorched. */
export function buildUrnWreck(rng, x, z, yaw = 0) {
  const parts = [[bx(1.15, 0.34, 1.15), mul(C.stoneDark, 0.7)], [cy(0.34, 0.3, range(rng, 0.2, 0.45), 0, 0.34, 0, 8), C.burnt]];
  for (let k = 0; k < 3; k++) parts.push([bx(range(rng, 0.2, 0.4), 0.05, range(rng, 0.15, 0.3), range(rng, -0.8, 0.8), 0.01, range(rng, -0.8, 0.8), rng() * 3), C.burnt]);
  return place(ink(parts, 1, 0.6), x, z, yaw);
}

/**
 * The organ (Dies Irae's role: the press he shoots; each shot a chord that sends the shock out): the case and its
 * console (the base) and the pipes (the head, standing on the case from `headY`): three towers of tin pipes, the
 * tallest in the middle, gilt mouths and a carved crown. Faces local +z. Returns { base, head, ruin }.
 */
export function buildOrgan(rng, x, z, { headY = 2.9, yaw = 0 } = {}) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.woodDark, (0.75 + 0.35 * fbm2(px * 2, py * 3, 2)) * lit(nx, ny, nz));
  const base = [
    [bx(4.8, 0.4, 3.0), ashlar(C.stoneDark, 1.1)],
    [bx(4.6, headY - 0.4, 2.6, 0, 0.4, -0.1), W],
    [bx(1.9, 1.05, 1.0, 0, 0.4, 1.6), C.wood, 1.05], [bx(1.7, 0.08, 0.5, 0, 1.25, 1.7), C.wax, 1.4], [bx(1.7, 0.42, 0.1, 0, 1.33, 1.42), C.wood, 1.1],
    [bx(4.8, 0.2, 2.8, 0, headY - 0.2, -0.1), C.gilt, 0.9],
  ];
  for (let k = 0; k < 4; k++) base.push([bx(0.7, headY - 1.0, 0.06, -1.65 + k * 1.1, 0.7, 1.21), C.wood, 1.15]);
  const head = [[bx(4.6, 0.5, 2.2, 0, headY, -0.2), W]];
  const tower = (cx, n, hMax, hMin) => {
    for (let i = 0; i < n; i++) {
      const f = n > 1 ? i / (n - 1) : 0.5, hh = hMin + (hMax - hMin) * (1 - Math.abs(f - 0.5) * 2) ** 0.7;
      const px = cx + (i - (n - 1) / 2) * 0.3;
      head.push([cy(0.13, 0.13, hh, px, headY + 0.5, 0.6, 6), C.tin, 1.25 + 0.15 * (i % 2)], [bx(0.16, 0.12, 0.05, px, headY + 0.5 + hh * 0.18, 0.73), C.iron, 0.8]);
      head.push([cy(0.135, 0.135, 0.06, px, headY + 0.5 + hh, 0.6, 6), C.gilt, 1.3]);
    }
  };
  tower(0, 7, 6.4, 4.4);
  tower(-1.65, 5, 4.2, 3.0);
  tower(1.65, 5, 4.2, 3.0);
  // the rank of smaller pipes behind, the crown and its pinnacles
  for (let i = 0; i < 12; i++) head.push([cy(0.08, 0.08, range(rng, 1.4, 2.6), -2 + i * 0.36, headY + 0.5, -0.5, 5), C.tin, 1.05]);
  head.push([bx(1.4, 0.5, 0.4, 0, headY + 7.0, 0.5), C.gilt, 1.2], [cy(0.2, 0.02, 1.2, 0, headY + 7.5, 0.5, 6), C.gilt, 1.25]);
  for (const s of [-1, 1]) head.push([bx(0.5, 0.35, 0.35, s * 1.65, headY + 4.8, 0.55), C.gilt, 1.2], [cy(0.14, 0.02, 0.9, s * 1.65, headY + 5.15, 0.55, 6), C.gilt, 1.2]);
  const ruin = [[bx(4.8, 0.4, 3.0), mul(C.stoneDark, 0.8)], [bx(4.4, range(rng, 0.8, 1.4), 2.4, 0, 0.4, -0.1), mul(C.woodDark, 0.7)]];
  for (let k = 0; k < 5; k++) ruin.push([cy(0.13, 0.13, range(rng, 0.3, 1.4), range(rng, -1.8, 1.8), 0.3, range(rng, 0.8, 1.6), 6), C.tin]);
  return { base: place(ink(base, headY, 0.5), x, z, yaw), head: place(ink(head, headY + 8, 0.75), x, z, yaw), ruin: place(ink(ruin, 2), x, z, yaw) };
}

/** A saint on a plinth (a throwable: Relic's), robed, hands together, a gilt halo; `lie`: fallen on its back. */
export function buildStatue(rng, x, z, yaw, { lie = 0, tone = C.stone } = {}) {
  const s = range(rng, 0.96, 1.06), T = ashlar(tone, 1.05);
  const parts = [
    [bx(0.8, 0.5, 0.8), ashlar(C.stoneDark, 1.1)],
    [cy(0.4, 0.24, 1.25 * s, 0, 0.5, 0, 8), T],
    [bx(0.56, 0.32, 0.3, 0, 0.5 + 1.15 * s, 0), T, 1.1],
    [bx(0.16, 0.34, 0.2, 0, 0.5 + 0.95 * s, 0.2), tone, 1.25],
    [cy(0.12, 0.11, 0.28, 0, 0.5 + 1.47 * s, 0.02, 7), tone, 1.3],
    [cy(0.16, 0.12, 0.2, 0, 0.5 + 1.62 * s, -0.02, 7), mul(tone, 0.85), 1.15],
    [disc(0.26, 0.03, 0, 0.5 + 1.62 * s, -0.14, 12), C.gilt, 1.5],
  ];
  const geos = ink(parts, 2.3, 0.5);
  for (const g of geos) {
    if (lie) {
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.4, 1.1);
    }
    g.rotateY(yaw);
    g.translate(x, 0, z);
  }
  return geos;
}

/** A tall iron candle stand: a tripod, a shaft, a crown of five candles. */
export function buildCandleStand(rng, x, z) {
  const parts = [[cy(0.05, 0.05, 1.9, 0, 0.2, 0, 5), C.iron, 1.15], [cy(0.3, 0.3, 0.05, 0, 2.05, 0, 8), C.iron, 1.2]];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    parts.push([rod([0, 0.45, 0], [Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45], 0.035, 4), C.iron, 1.1]);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU, r = k ? 0.24 : 0;
    parts.push([bx(0.06, 0.28 + (k ? 0 : 0.1), 0.06, Math.sin(a) * r, 2.1, Math.cos(a) * r), C.wax, 1.6]);
  }
  void rng;
  return place(ink(parts, 2.4, 0.6), x, z);
}
/** The flames of a candle stand (local). */
export const STAND_FLAMES = Object.freeze([[0, 2.52, 0], ...Array.from({ length: 4 }, (_, k) => [Math.sin(((k + 1) / 5) * TAU) * 0.24, 2.42, Math.cos(((k + 1) / 5) * TAU) * 0.24])]);

// ---------------------------------------------------------------- the chancel (left whole: the steps)
/**
 * The chancel steps across x0..x1, z0..z1 (the foundry's pour: nobody walks it): three steps rising north, iron
 * racks of votive candles on each. Returns { geos, flames } (flames: [x, y, z] in world, the ambience prints them).
 */
export function buildChancelSteps(rng, x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
  const S = ashlar(C.marble, 1.1);
  const parts = [], flames = [];
  for (let k = 0; k < 3; k++) {
    const dz = d * (1 - k / 3), zc = z0 + dz / 2, y = k * 0.24;
    parts.push([bx(w + 1.2 - k * 0.6, 0.24, dz, cx, y, zc), S], [bx(w + 1.2 - k * 0.6, 0.05, 0.12, cx, y + 0.2, z0 + dz - 0.06), C.stoneLit, 1.25]);
    // the rack on this step: a long iron tray of candles near its front edge
    const rz = z0 + dz - 0.5, ry = y + 0.24;
    parts.push([bx(w - 0.6 - k * 0.6, 0.05, 0.36, cx, ry + 0.34, rz), C.iron, 1.1]);
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) parts.push([bx(0.05, 0.34, 0.05, cx - (w / 2 - 0.5 - k * 0.3) + j * ((w - 1 - k * 0.6) / 3), ry, rz + s * 0.15), C.iron]);
    const n = Math.round((w - 1 - k * 0.6) / 0.55);
    for (let j = 0; j < n; j++) {
      const px = cx - (w - 1 - k * 0.6) / 2 + (j + 0.5) * ((w - 1 - k * 0.6) / n) + range(rng, -0.08, 0.08), pz = rz + range(rng, -0.1, 0.1), hh = range(rng, 0.1, 0.3);
      parts.push([bx(0.07, hh, 0.07, px, ry + 0.39, pz), C.wax, 1.5 + rng() * 0.4]);
      if (hash2(j * 1.7, k * 3.1) < 0.78) flames.push([px, ry + 0.39 + hh + 0.08, pz]);
    }
  }
  return { geos: ink(parts, 0.9, 0.6), flames };
}

/** A run of the rood loft along local x (the foundry's catwalk: over the chancel), its deck at `y`. */
export function buildRoodLoft(rng, x, z, len, y = 3.2) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.75 + 0.35 * fbm2(px * 2.5, py * 3, 2)) * lit(nx, ny, nz));
  const parts = [[bx(len, 0.3, 1.5, 0, y, 0), W], [bx(len, 0.9, 0.1, 0, y + 0.3, 0.72), W], [bx(len, 0.1, 0.18, 0, y + 1.2, 0.72), C.gilt, 1.05]];
  const n = Math.max(2, Math.floor(len / 0.6));
  for (let k = 0; k < n; k++) {
    const px = -len / 2 + (k + 0.5) * (len / n);
    parts.push([bx(0.36, 0.55, 0.04, px, y + 0.45, 0.78), C.woodDark, 0.8], [disc(0.07, 0.03, px, y + 0.98, 0.79, 6), C.gilt, 1.3]);
  }
  for (const lx of [-len / 2 + 0.4, len / 2 - 0.4]) parts.push([cy(0.15, 0.15, y, lx, 0, 0.4, 8), ashlar(C.stone)], [cy(0.15, 0.15, y, lx, 0, -0.4, 8), ashlar(C.stone)]);
  void rng;
  return place(ink(parts, y + 1.3, 0.55), x, z);
}

/**
 * The reredos (the foundry's furnace: left whole on purpose, it chips): a carved stone screen behind the altar, two
 * rows of niches, a gable, a rose window of glass at its top, the altar before it (local +z). Returns { geos, flames }.
 */
export function buildReredos(rng, x, z, { w = 13, h = 9 } = {}) {
  const S = ashlar(C.stone, 1.05), parts = [];
  parts.push([bx(w + 1, 0.6, 2.4), ashlar(C.stoneDark, 1.1)], [bx(w, h, 1.4, 0, 0.6, -0.2), S]);
  // the niches: dark recesses framed in gilt, a saint in each
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 5; k++) {
      const px = -w / 2 + 1.3 + k * ((w - 2.6) / 4), py = 1.4 + r * 3.6;
      parts.push([bx(1.4, 2.9, 0.1, px, py, 0.52), C.stoneDark, 0.45], [bx(1.6, 0.14, 0.14, px, py + 2.9, 0.56), C.gilt, 1.15], [cy(0.32, 0.18, 1.6, px, py + 0.2, 0.42, 7), C.stoneLit, 1.1], [cy(0.12, 0.11, 0.26, px, py + 1.9, 0.44, 6), C.stoneLit, 1.2], [disc(0.22, 0.03, px, py + 2.0, 0.3, 10), C.gilt, 1.4]);
    }
  }
  // the gable, stepped, and its finials
  for (let k = 0; k < 6; k++) parts.push([bx(w * (1 - k / 6), 0.85, 1.2, 0, h + 0.6 + k * 0.85, -0.2), S]);
  for (const s of [-1, 0, 1]) parts.push([cy(0.25, 0.02, 1.8, s * (w / 2 - 0.4) * (s ? 1 : 0), s ? h + 0.6 : h + 0.6 + 6 * 0.85, -0.2, 6), C.stoneLit, 1.1]);
  // the rose: rings of glass round a gilt boss, stone spokes
  const ry = h + 2.6, R = 2.3;
  parts.push([disc(R + 0.25, 0.12, 0, ry, 0.48, 18), C.stoneDark, 0.9], [disc(0.35, 0.16, 0, ry, 0.56, 10), C.gilt, 1.5]);
  for (let ring = 0; ring < 3; ring++) {
    const n = 8 + ring * 6, rr = 0.6 + ring * 0.6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ring * 0.2, g = bx(rr * 0.9 * (TAU / n), 0.5, 0.05, 0, 0, 0);
      g.rotateZ(a);
      g.translate(Math.sin(a) * rr, ry + Math.cos(a) * rr, 0.6);
      parts.push([g, NV_GLASS[(k + ring * 2) % 5], 2.2 + 0.4 * hash2(k, ring)]);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, g = bx(0.08, R * 2, 0.08, 0, -R, 0);
    g.rotateZ(a);
    g.translate(0, ry, 0.66);
    parts.push([g, C.stoneDark, 1.0]);
  }
  // the altar before it: its table, its cloth, the gilt frontal, six candles
  const flames = [];
  parts.push([bx(4.2, 1.0, 1.4, 0, 0.6, 2.6), ashlar(C.marble, 1.1)], [bx(4.4, 0.08, 1.6, 0, 1.6, 2.6), C.cloth, 1.3], [bx(2.2, 0.7, 0.05, 0, 0.75, 3.33), C.gilt, 1.3]);
  for (let k = 0; k < 6; k++) {
    const px = -1.8 + k * 0.72;
    parts.push([cy(0.08, 0.05, 0.5, px, 1.68, 2.3, 6), C.gilt, 1.25], [bx(0.07, 0.4, 0.07, px, 2.18, 2.3), C.wax, 1.6]);
    flames.push([x + px, 2.68, z + 2.3]);
  }
  void rng;
  return { geos: place(ink(parts, h + 5, 0.5), x, z), flames };
}

// ---------------------------------------------------------------- the graveyard past the walls (static scenery)
/** A headstone, a little sunk and leaning. */
export function buildHeadstone(rng, x, z, yaw) {
  const h = range(rng, 0.7, 1.2), w = range(rng, 0.5, 0.75);
  const parts = [[bx(w, h, 0.16), ashlar(C.stone, 0.9)], [disc(w / 2, 0.16, 0, h, 0, 8), C.stone, 0.95], [bx(w + 0.2, 0.1, 0.5, 0, 0, 0.1), C.stoneDark]];
  const geos = ink(parts, 1.4, 0.55);
  const lean = range(rng, -0.25, 0.25);
  for (const g of geos) g.rotateX(lean);
  return place(geos, x, z, yaw);
}
/** A mausoleum: a stone house with a pointed roof and a dark door (the graveyard's big shapes). */
export function buildMausoleum(rng, x, z, yaw, s = 1) {
  const parts = [[bx(3.4 * s, 0.4, 4.2 * s), ashlar(C.stoneDark)], [bx(3 * s, 2.6 * s, 3.8 * s, 0, 0.4, 0), ashlar(C.stone, 0.9)], [bx(1.0 * s, 1.9 * s, 0.08, 0, 0.4, 1.92 * s), C.iron, 0.4]];
  for (let k = 0; k < 4; k++) parts.push([bx(3.2 * s * (1 - k / 4), 0.42 * s, 4.0 * s, 0, 0.4 + 2.6 * s + k * 0.42 * s, 0), ashlar(C.stoneDark, 1.05)]);
  parts.push([cy(0.16 * s, 0.02, 1.2 * s, 0, 0.4 + 4.3 * s, 0, 6), C.stoneLit]);
  void rng;
  return place(ink(parts, 5 * s, 0.5), x, z, yaw);
}
/** A heap of fallen masonry (a breakable heap: a stone's rubble when it goes). */
export function buildMasonryHeap(rng, x, z, r) {
  const parts = [];
  const mound = prep(new THREE.IcosahedronGeometry(r, 1));
  mound.scale(1, 0.3, 1);
  lumpy(mound, r * 0.22, 1.4 / r, rng() * 99);
  parts.push([mound, mul(C.stoneDark, 1.2), 1]);
  for (let k = 0; k < 6; k++) {
    const a = rng() * TAU, d = r * range(rng, 0.1, 0.75);
    parts.push([bx(range(rng, 0.4, 0.9), range(rng, 0.3, 0.45), range(rng, 0.4, 0.7), Math.cos(a) * d, r * 0.15, Math.sin(a) * d, rng() * 3), ashlar(C.stone, 0.95)]);
  }
  return place(ink(parts, r * 0.6, 0.6), x, z);
}
/** A low mound of the fallen walls (static, past the fight). */
export function buildNaveMound(rng, x, z, r) {
  return buildRubble(rng, x, z, r, { col: mul(C.stone, 0.75), h: r * 0.45 });
}

/** A floor stone's tone (a carve `col`): the nave's checker of pale and dark marble, plain stone in the aisles, a
 *  tomb slab here and there (darker, an inscribed border), the chancel warmer by its candles. */
export function naveTone(i, j, x, z, kind) {
  const h = hash2(i * 1.7 + 3, j * 2.3 - 1);
  const nave = Math.abs(x) < 10.2 && z > -14.5;
  const base = kind === 'tomb' ? mul(C.marbleDark, 1.25) : nave ? ((i + j) % 2 ? C.marble : C.marbleDark) : mul(C.stone, 0.62);
  const k = 0.86 + 0.24 * h;
  const warm = z < -11 ? [1.25, 1.0, 0.82] : [1, 1, 1];
  return (px, py, pz) => {
    const n = 0.74 + 0.3 * fbm2(px * 0.9 + i, pz * 0.9 - j, 2);
    const vein = nave && kind !== 'tomb' ? 1 + 0.12 * Math.sin(px * 3.1 + pz * 1.7 + fbm2(px * 2, pz * 2, 2) * 4) : 1;
    return [base[0] * k * n * vein * warm[0], base[1] * k * n * vein * warm[1], base[2] * k * n * vein * warm[2]];
  };
}
