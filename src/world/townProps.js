import * as THREE from 'three';
import { range, hash2, fbm2 } from '../core/rng.js';
import { prep, carve, mul, lumpy } from './forest.js';
import { facetCol } from './landmarks.js';
import { bx, cy, rod, place } from './foundryProps.js';

// THE TOWN round the False Saint's cathedral (world/cathedralSet.js places it; `?fsStage=cathedral`, ADR-saint-cathedral):
// a residential quarter by day round the cathedral where the False Saint serves: tall narrow houses of stone and
// timber, shops on their ground floors, gas lamps, a market, a bell tower, a park. Every builder works in the
// prop's own frame (its base on the origin, its face toward +z: the square), carves its parts for the prop art path
// (the house style: a dark body, brighter facets where the light catches, the chamfer band; STYLE.md "The house
// style") and places them in WORLD space last. Non-indexed triangles only (`prep`, through foundryProps'
// primitives). No Math.random: every builder takes the set's stream.

// ---------------------------------------------------------------- palette (linear albedo)
export const CT_COL = Object.freeze({
  stone: [0.15, 0.14, 0.126],
  stoneLit: [0.2, 0.185, 0.16],
  stoneDark: [0.075, 0.072, 0.074],
  plaster: [0.21, 0.18, 0.13],
  plasterRed: [0.2, 0.1, 0.07],
  plasterBlue: [0.1, 0.12, 0.15],
  timber: [0.07, 0.042, 0.026],
  wood: [0.16, 0.09, 0.046],
  woodDark: [0.075, 0.044, 0.026],
  slate: [0.06, 0.065, 0.08],
  tile: [0.14, 0.06, 0.04],
  iron: [0.06, 0.058, 0.064],
  brass: [0.36, 0.25, 0.08],
  gilt: [0.52, 0.37, 0.1],
  bronze: [0.3, 0.18, 0.075],
  wax: [0.46, 0.42, 0.33],
  oil: [0.14, 0.09, 0.03],
  burnt: [0.04, 0.036, 0.034],
  room: [0.05, 0.032, 0.022], // a room seen through a fallen front: dark, warm
  shutter: Object.freeze([[0.05, 0.12, 0.08], [0.16, 0.04, 0.035], [0.05, 0.08, 0.15], [0.12, 0.1, 0.05]]),
  cloth: Object.freeze([[0.24, 0.04, 0.035], [0.05, 0.15, 0.08], [0.26, 0.19, 0.05], [0.06, 0.07, 0.19]]),
  produce: Object.freeze([[0.45, 0.08, 0.04], [0.42, 0.26, 0.04], [0.12, 0.26, 0.05], [0.32, 0.16, 0.06], [0.4, 0.36, 0.2]]),
});
const C = CT_COL;
/** The glass a lit window shows (warm lamplight, pale), and the cathedral's rose (its stained glass). */
export const CT_LIT = Object.freeze([[0.62, 0.42, 0.16], [0.58, 0.36, 0.12], [0.5, 0.4, 0.24]]);

const edgeBand = (px, py, pz, nx, ny) => (ny > 0.5 && ny < 0.95 ? 1 : 0);
/** Carve parts [[geo, col | fn, k?]] for prop art (foundryProps' `ink`). */
function ink(parts, H = 3, ao0 = 0.55) {
  for (const [g, col, k = 1] of parts) {
    carve(g, { col: typeof col === 'function' ? col : facetCol(col, k), ao: (px, py) => ao0 + (1 - ao0) * Math.min(1, Math.max(0, py) / H), edge: edgeBand });
  }
  return parts.map((p) => p[0]);
}
const lit = (nx, ny, nz) => 0.8 + 0.22 * (Math.abs(nx) * 0.9 + ny * 1.1 + Math.abs(nz) * 0.75);
/** Dressed stone: courses 0.38 m high, blocks offset row by row, a slow weathering. */
const ashlar = (col, k = 1) => (px, py, pz, nx, ny, nz) => {
  const row = Math.floor(py / 0.38), blk = Math.floor((px + pz) / 0.8 + (row % 2) * 0.5);
  const v = 0.8 + 0.28 * hash2(blk * 1.3 + row * 7.1, row);
  return mul(col, k * v * (0.78 + 0.26 * fbm2(px * 0.5 + pz * 0.3, py * 0.5, 2)) * lit(nx, ny, nz));
};
/** Lime plaster: a slow blotch and streaks run down from the sills. */
const plaster = (col, k = 1) => (px, py, pz, nx, ny, nz) => {
  const v = 0.74 + 0.3 * fbm2(px * 0.7 + pz * 0.5, py * 0.35, 3);
  const streak = 0.92 + 0.08 * Math.sin(px * 9.1 + pz * 7.3 + fbm2(px * 3, py * 0.3, 2) * 3);
  return mul(col, k * v * streak * lit(nx, ny, nz));
};
/** Slate or tile: courses down the slope. */
const roofing = (col) => (px, py, pz, nx, ny, nz) => {
  const row = Math.floor(py / 0.22), v = 0.75 + 0.3 * hash2(Math.floor((px + pz) / 0.35 + row * 0.5), row);
  return mul(col, v * lit(nx, ny, nz));
};
/** A disc standing on its edge (its axis along local z), centred on (x, y, z). */
function disc(r, t, x, y, z, sides = 10) {
  const g = prep(new THREE.CylinderGeometry(r, r, t, sides, 1));
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
/** A chain from y0 up to y1 at (x, z): links every 0.21 m, a quarter turn each. */
function chain(y0, y1, x = 0, z = 0) {
  const out = [];
  for (let y = y0, i = 0; y < y1 - 0.12; y += 0.21, i++) out.push(bx(0.07, 0.2, 0.024, x, y, z, i % 2 ? Math.PI / 2 : 0));
  return out;
}
/** A pitched roof along local x: `w` wide (x), `d` deep (z), its eaves at y0, its ridge `rise` above; both slopes
 *  (four triangles each way, as boxes thin enough to read as slates). */
function roofParts(w, d, y0, rise, col, overhang = 0.35) {
  const parts = [], half = d / 2 + overhang, len = Math.hypot(half, rise), a = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    const g = bx(w + overhang * 2, 0.16, len);
    g.translate(0, 0, -len / 2);
    g.rotateX(-a);
    if (s > 0) g.rotateY(Math.PI);
    g.translate(0, y0 + rise, 0);
    parts.push([g, roofing(col)]);
  }
  // the gable ends (filled triangles of plaster, as stepped boxes: no blank cell)
  for (let k = 0; k < 3; k++) {
    const f = (k + 0.5) / 3;
    parts.push([bx(w - 0.1, rise / 3 + 0.02, d * (1 - f) + 0.1, 0, y0 + (k / 3) * rise, 0), mul(C.stoneDark, 1.1), 0.9]);
  }
  return parts;
}

// ---------------------------------------------------------------- the houses round the square
/**
 * A house's front along local x (its face toward +z, the square), `w` wide, `h` tall to its eaves: the plinth, the
 * shop on the ground floor (pilasters, a fascia board and its sign; the shop window's opening is `window`), the
 * upper storeys (windows in their frames with shutters, some lit, a balcony on the first floor), timber framing
 * (`style` 'timber') or ashlar ('stone') or plaster ('plaster'), a cornice. `low`: already half fallen. Returns
 * { geos, ruin, window: { w, h, y0 } | null, lit: [[x, y, z] local of a lit pane] }.
 */
export function buildHouseFront(rng, x, z, yaw, { w = 5.6, h = 9.4, storeys = 3, style = 'timber', tint = 0, low = false } = {}) {
  const T = 0.5, G = 3.2; // the front's thickness, the ground floor's height
  const wall = style === 'stone' ? ashlar(C.stone) : plaster([C.plaster, C.plasterRed, C.plasterBlue][tint % 3]);
  const parts = [[bx(w + 0.12, 0.35, T + 0.2, 0, 0, 0.05), ashlar(C.stoneDark, 1.1)]];
  const ruin = [[bx(w, 0.9, T + 0.1), mul(C.stoneDark, 0.9)]];
  for (let k = 0; k < 4; k++) ruin.push([bx(range(rng, 0.4, 0.9), range(rng, 0.2, 0.6), range(rng, 0.4, 0.8), range(rng, -w / 2, w / 2), 0.9, range(rng, -0.3, 0.6), rng() * 3), style === 'stone' ? C.stone : C.plaster]);
  const out = { geos: null, ruin: place(ink(ruin, 1.4), x, z, yaw), window: null, lit: [] };
  if (low) {
    const n = 4;
    for (let k = 0; k < n; k++) parts.push([bx(w / n + 0.02, range(rng, 1.2, 3.4), T, -w / 2 + (k + 0.5) * (w / n), 0.35, 0), ashlar(C.stone)]);
    out.geos = place(ink(parts, 4, 0.5), x, z, yaw);
    return out;
  }
  // the ground floor: two pilasters, the fascia, the sign, the door beside the shop window
  const sw = w - 2.4, sh = 1.9, sy = 0.55;
  parts.push([bx(w - 0.9, G - 0.9, 0.1, 0, 0.35, -0.2), C.stoneDark, 0.8]);
  parts.push([bx(0.5, G - 0.35, T + 0.1, -w / 2 + 0.25, 0.35, 0.03), ashlar(C.stone, 1.05)], [bx(0.5, G - 0.35, T + 0.1, w / 2 - 0.25, 0.35, 0.03), ashlar(C.stone, 1.05)]);
  parts.push([bx(w - 1.0, 0.2, T, -0.2 + 0.2, 0.35, 0), ashlar(C.stoneDark)], [bx(sw, sy - 0.35, T, -0.6 + 0.6, 0.35, -0.02), ashlar(C.stone)]);
  parts.push([bx(w, 0.55, T + 0.18, 0, G - 0.55, 0.06), C.woodDark, 1.05], [bx(w * 0.6, 0.38, 0.06, 0, G - 0.48, T / 2 + 0.16), C.gilt, 1.3 + 0.3 * rng()]);
  parts.push([bx(0.9, 2.3, 0.08, w / 2 - 1.05, 0.35, -0.12), C.woodDark, 0.7], [bx(0.12, 2.3, T, w / 2 - 1.55, 0.35, 0), C.timber, 1.0]);
  parts.push([bx(sw, G - 0.55 - (sy + sh), T, -0.6, sy + sh, 0), wall]);
  out.window = { w: sw, h: sh, y0: sy, x: -0.6 };
  // the upper storeys
  const up = (h - G - 0.6) / storeys, nw = w > 5 ? 3 : 2, ww = 0.95, wh = up * 0.58;
  for (let s = 0; s < storeys; s++) {
    const y = G + s * up;
    // the wall between the windows, as piers (no blank cell: they fill the storey round the openings)
    const gap = (w - nw * ww) / (nw + 1);
    for (let i = 0; i <= nw; i++) parts.push([bx(gap, up, T, -w / 2 + gap / 2 + i * (gap + ww), y, 0), wall]);
    for (let i = 0; i < nw; i++) {
      const px = -w / 2 + gap + ww / 2 + i * (gap + ww), oy = y + up * 0.24;
      parts.push([bx(ww, up * 0.24, T, px, y, 0), wall], [bx(ww, up - up * 0.24 - wh, T, px, oy + wh, 0), wall]);
      // the opening: a recess (dark, or lit), its sill, its lintel, the shutters folded back
      const on = hash2(x * 0.37 + i * 1.3 + s, z * 0.53 + s * 2.1) < 0.42;
      parts.push([bx(ww, wh, 0.06, px, oy, -0.1), on ? CT_LIT[(i + s) % 3] : C.stoneDark, on ? 2.2 + rng() * 0.5 : 0.5]);
      parts.push([bx(0.06, wh, 0.06, px, oy, -0.06), C.timber, 1.0], [bx(ww, 0.06, 0.06, px, oy + wh * 0.55, -0.06), C.timber, 1.0]);
      parts.push([bx(ww + 0.24, 0.1, 0.3, px, oy - 0.08, 0.2), ashlar(C.stoneLit, 1.1)], [bx(ww + 0.2, 0.16, 0.12, px, oy + wh, 0.26), ashlar(C.stone, 1.05)]);
      const sc = C.shutter[Math.floor(hash2(x + i, z + s * 3) * 4)];
      for (const d of [-1, 1]) parts.push([bx(0.46, wh, 0.05, px + d * (ww / 2 + 0.25), oy, 0.28), sc, 1.1]);
      if (on) out.lit.push([px, oy + wh * 0.5, 0.1]);
    }
    // the floor's beam / string course
    parts.push([bx(w + 0.1, 0.2, 0.18, 0, y - 0.1, T / 2 + 0.05), style === 'timber' ? C.timber : ashlar(C.stoneLit, 1.05), 1.05]);
    if (style === 'timber') {
      // the frame: posts at the piers, braces in the outer bays
      for (let i = 0; i <= nw; i++) parts.push([bx(0.16, up, 0.08, -w / 2 + gap / 2 + i * (gap + ww) + (i === 0 ? -gap / 2 + 0.08 : i === nw ? gap / 2 - 0.08 : 0), y, T / 2 + 0.03), C.timber, 1.0]);
      for (const d of [-1, 1]) parts.push([rod([d * (w / 2 - 0.1), y + 0.1, T / 2 + 0.04], [d * (w / 2 - gap + 0.05), y + up - 0.1, T / 2 + 0.04], 0.07, 4), C.timber, 1.0]);
    }
    if (s === 0) {
      // the balcony: a stone slab on brackets, an iron railing
      parts.push([bx(w * 0.55, 0.14, 0.8, -0.2, y + 0.02, T / 2 + 0.38), ashlar(C.stoneLit, 1.1)]);
      for (let k = 0; k < 9; k++) parts.push([bx(0.04, 0.9, 0.04, -0.2 - w * 0.27 + (k / 8) * w * 0.54, y + 0.16, T / 2 + 0.74), C.iron, 1.1]);
      parts.push([bx(w * 0.55, 0.05, 0.06, -0.2, y + 1.04, T / 2 + 0.74), C.iron, 1.2]);
    }
  }
  // the cornice
  parts.push([bx(w + 0.4, 0.3, T + 0.5, 0, h - 0.6, 0.1), ashlar(C.stoneLit, 1.15)], [bx(w + 0.2, 0.3, T, 0, h - 0.3, 0), wall]);
  out.geos = place(ink(parts, h, 0.5), x, z, yaw);
  return out;
}

/**
 * The house behind a front (local -z of it): its side walls, its back, its floors and rooms (seen once the front
 * falls: dark warm rooms, a table, a cupboard), its pitched roof and chimneys. `d` deep, `h` to the eaves. Returns
 * { geos, ruin } (the ruin unused while the house only chips).
 */
export function buildHouseBody(rng, x, z, yaw, { w = 5.6, d = 7, h = 9.4, storeys = 3, roof = 'slate' } = {}) {
  const S = ashlar(C.stoneDark, 1.15), z0 = -0.3, zc = z0 - d / 2;
  const parts = [
    [bx(0.4, h, d, -w / 2 + 0.2, 0, zc), S], [bx(0.4, h, d, w / 2 - 0.2, 0, zc), S], [bx(w, h, 0.4, 0, 0, z0 - d + 0.2), S],
  ];
  const up = (h - 3.2 - 0.6) / storeys;
  for (let s = 0; s <= storeys; s++) {
    const y = s === 0 ? 0 : 3.2 + (s - 1) * up;
    parts.push([bx(w - 0.8, 0.22, d - 0.4, 0, y, zc), C.woodDark, 0.9]);
    // a room: its back wall's paper, a lamp's glow on it now and then, a table and a cupboard
    const yy = y + 0.22, hh = s === 0 ? 3.0 : up - 0.22;
    if (hh > 0.5) {
      const on = hash2(x * 0.71 + s, z * 0.29 + s) < 0.35;
      parts.push([bx(w - 0.9, hh, 0.05, 0, yy, z0 - d + 0.45), on ? CT_LIT[s % 3] : C.room, on ? 0.9 : 1.2]);
      parts.push([bx(1.1, 0.75, 0.7, range(rng, -1.4, 1.4), yy, zc + range(rng, -1, 1)), C.wood, 1.0], [bx(0.9, 1.8, 0.45, range(rng, -1.6, 1.6), yy, z0 - d + 0.75), C.woodDark, 1.0]);
    }
  }
  const rise = Math.min(4.2, w * 0.7);
  parts.push(...roofParts(w, d, h, rise, roof === 'tile' ? C.tile : C.slate).map(([g, c, k]) => {
    g.translate(0, 0, zc);
    return [g, c, k];
  }));
  for (const s of [-1, 1]) if (hash2(x + s, z) < 0.7) parts.push([bx(0.7, rise + 1.4, 0.6, s * (w / 2 - 0.6), h, zc - d * 0.25 * s), ashlar(C.stoneDark, 1.05)], [bx(0.82, 0.14, 0.72, s * (w / 2 - 0.6), h + rise + 1.4, zc - d * 0.25 * s), C.stone, 1.1]);
  const ruin = [[bx(w, 2.2, 0.4, 0, 0, z0 - d + 0.2), mul(C.burnt, 1.4)], [bx(0.4, 2.8, d, -w / 2 + 0.2, 0, zc), mul(C.stoneDark, 0.8)], [bx(0.4, 1.6, d, w / 2 - 0.2, 0, zc), mul(C.stoneDark, 0.8)]];
  for (let k = 0; k < 4; k++) ruin.push([bx(range(rng, 0.5, 1.2), range(rng, 0.2, 0.5), range(rng, 0.4, 1), range(rng, -w / 3, w / 3), 0, zc + range(rng, -d / 3, d / 3), rng() * 3), C.burnt]);
  return { geos: place(ink(parts, h + rise, 0.45), x, z, yaw), ruin: place(ink(ruin, 2.5), x, z, yaw) };
}

/** A row of plain houses for the streets past the square (static scenery: no blow reaches them): `n` fronts along
 *  local x, each its own height and roof, a few lit windows. */
export function buildFarRow(rng, x, z, yaw, n = 4, w = 5.4) {
  const parts = [];
  for (let k = 0; k < n; k++) {
    const px = (k - (n - 1) / 2) * w, h = range(rng, 7.5, 11), d = 6;
    const wall = k % 3 === 2 ? ashlar(C.stone, 0.85) : plaster([C.plaster, C.plasterRed, C.plasterBlue][k % 3], 0.8);
    parts.push([bx(w - 0.1, h, d, px, 0, -d / 2), wall]);
    for (let s = 0; s < 3; s++) {
      for (let i = 0; i < 2; i++) {
        const on = hash2(x + k * 2.1 + i, z + s * 1.7) < 0.3;
        parts.push([bx(0.9, 1.3, 0.06, px - 1.2 + i * 2.4, 3.4 + s * 2.4, 0.02), on ? CT_LIT[(k + s) % 3] : C.stoneDark, on ? 2.1 : 0.6]);
      }
    }
    parts.push(...roofParts(w - 0.1, d, h, range(rng, 2.6, 3.8), k % 2 ? C.tile : C.slate, 0.25).map(([g, c, kk]) => {
      g.translate(px, 0, -d / 2);
      return [g, c, kk];
    }));
  }
  return place(ink(parts, 12, 0.4), x, z, yaw);
}

// ---------------------------------------------------------------- what hangs, what burns, what is thrown

/** A market stall (a throwable: Relic's; wood and cloth, it burns): a table of goods in crates, four poles, a striped
 *  awning sloping toward the square (+z). */
export function buildStall(rng, x, z, yaw, hue = 0) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.72 + 0.35 * fbm2(px * 3.3, py * 2 + pz * 4, 2)) * lit(nx, ny, nz));
  const cl = C.cloth[hue % 4];
  const stripe = (px, py, pz, nx, ny, nz) => mul(Math.floor((px + 3) * 2.5) % 2 ? cl : [0.15, 0.135, 0.11], 0.85 * lit(nx, ny, nz));
  const parts = [[bx(2.2, 0.08, 1.0, 0, 0.82, 0), W, 1.1], [bx(2.2, 0.8, 0.05, 0, 0.02, 0.48), C.woodDark, 1.0]];
  for (const sx of [-1.05, 1.05]) for (const sz of [-0.45, 0.45]) parts.push([bx(0.08, sz > 0 ? 2.0 : 2.4, 0.08, sx, 0, sz), C.woodDark, 1.05]);
  const aw = bx(2.5, 0.05, 1.5, 0, 0, 0);
  aw.rotateX(0.32);
  aw.translate(0, 2.28, 0.05);
  parts.push([aw, stripe], [bx(2.5, 0.22, 0.03, 0, 1.86, 0.78), stripe]);
  for (let k = 0; k < 4; k++) {
    const px = -0.8 + k * 0.53;
    parts.push([bx(0.46, 0.18, 0.4, px, 0.9, 0.1 * (k % 2)), C.woodDark, 0.95]);
    for (let j = 0; j < 3; j++) parts.push([bx(0.12, 0.1, 0.12, px - 0.12 + j * 0.12, 1.08, 0.1 * (k % 2) + range(rng, -0.08, 0.08)), C.produce[(k + j + hue) % 5], 1.5]);
  }
  return place(ink(parts, 2.4, 0.55), x, z, yaw);
}

/** A gas street lamp (a throwable: Relic's): a fluted iron post on a stepped base, a crossbar, the lantern. */
export function buildGasLamp(rng, x, z) {
  const parts = [[cy(0.24, 0.2, 0.4, 0, 0, 0, 8), C.iron, 1.05], [cy(0.08, 0.06, 3.2, 0, 0.4, 0, 6), C.iron, 1.1], [bx(0.7, 0.06, 0.06, 0, 3.0, 0), C.iron, 1.2]];
  parts.push([cy(0.12, 0.2, 0.12, 0, 3.6, 0, 6), C.iron, 1.15], [cy(0.17, 0.12, 0.5, 0, 3.72, 0, 6), CT_LIT[0], 2.4], [cy(0.22, 0.04, 0.3, 0, 4.22, 0, 6), C.iron, 1.2]);
  void rng;
  return place(ink(parts, 4.4, 0.6), x, z);
}

/** The square's fountain (cover: a round stone basin, a column, a bronze saint pouring water). */
export function buildFountain(rng, x, z) {
  const parts = [[cy(1.7, 1.75, 0.2, 0, 0, 0, 14), ashlar(C.stoneDark, 1.1)], [cy(1.6, 1.62, 0.7, 0, 0.2, 0, 14), ashlar(C.stone, 0.7)], [cy(1.42, 1.42, 0.06, 0, 0.82, 0, 14), [0.05, 0.08, 0.12], 1.6]];
  parts.push([cy(0.35, 0.3, 1.6, 0, 0.8, 0, 8), ashlar(C.stone, 0.8)], [cy(0.8, 0.6, 0.2, 0, 2.4, 0, 10), C.stone, 0.9], [cy(0.32, 0.22, 1.2, 0, 2.6, 0, 8), C.bronze, 1.1], [cy(0.13, 0.12, 0.26, 0, 3.8, 0, 7), C.bronze, 1.2]);
  parts.push([rod([0.2, 3.4, 0.15], [0.55, 3.55, 0.45], 0.06, 4), C.bronze, 1.2], [cy(0.12, 0.08, 0.18, 0.58, 3.5, 0.48, 6), C.bronze, 1.25]);
  void rng;
  return place(ink(parts, 4, 0.55), x, z);
}

// ---------------------------------------------------------------- the scaffolding (the cathedral under repair)

// ---------------------------------------------------------------- the bell tower
/**
 * The campanile (Dies Irae's role: the press he shoots: each shot tolls the great bell and the shock runs out from
 * it): the shaft (the base) with its door, slit windows and clock, and the belfry (the head, standing from `headY`:
 * arched openings on every side, the great bell in the middle, a pyramid spire and its cross). Faces +z. Returns
 * { base, head, ruin }.
 */
export function buildCampanile(rng, x, z, yaw = 0, { w = 4.2, headY = 12, headH = 10 } = {}) {
  const S = ashlar(C.stone, 0.95), D = ashlar(C.stoneDark, 1.1);
  const base = [[bx(w + 0.6, 0.6, w + 0.6), D], [bx(w, headY - 0.6, w, 0, 0.6, 0), S]];
  base.push([bx(1.3, 2.6, 0.1, 0, 0.6, w / 2 + 0.02), C.woodDark, 0.8], [bx(1.6, 0.3, 0.2, 0, 3.2, w / 2 + 0.05), C.stoneLit, 1.15]);
  for (let k = 0; k < 3; k++) for (const s of [0, 1, 2, 3]) {
    const a = s * (Math.PI / 2), g = bx(0.25, 1.1, 0.06, 0, 4.6 + k * 2.2, w / 2 + 0.01);
    g.rotateY(a);
    base.push([g, C.stoneDark, 0.4]);
  }
  // the clock (the square's side): its dial, the hands at ten to nine
  base.push([disc(1.05, 0.12, 0, headY - 2.2, w / 2 + 0.05, 16), [0.3, 0.27, 0.2], 1.5], [disc(1.15, 0.08, 0, headY - 2.2, w / 2 + 0.02, 16), C.gilt, 1.1]);
  base.push([bx(0.07, 0.75, 0.04, 0, headY - 2.2, w / 2 + 0.13, 0), C.iron, 1.0], [bx(0.05, 0.55, 0.04, -0.27, headY - 2.4, w / 2 + 0.14), C.iron, 1.0]);
  for (let k = 0; k < 4; k++) base.push([bx(w + 0.3, 0.25, w + 0.3, 0, 3.6 + k * 2.4, 0), D, 1.05]);
  const head = [[bx(w + 0.4, 0.4, w + 0.4, 0, headY, 0), ashlar(C.stoneLit, 1.1)]];
  const bh = 3.6;
  // the belfry's corner piers and the arches between them (an arched opening on each face)
  for (const a of [-1, 1]) for (const b of [-1, 1]) head.push([bx(0.9, bh, 0.9, a * (w / 2 - 0.45), headY + 0.4, b * (w / 2 - 0.45)), S]);
  for (let s = 0; s < 4; s++) {
    const a = s * (Math.PI / 2);
    for (let k = 0; k < 4; k++) {
      const f = (k + 0.5) / 4, half = (w / 2 - 0.9) * Math.sqrt(Math.max(0, 1 - f * f));
      for (const d of [-1, 1]) {
        const g = bx(w / 2 - 0.9 - half + 0.02, 0.32, 0.6, d * (half + (w / 2 - 0.9 - half) / 2), headY + 0.4 + bh - 1.3 + k * 0.32, w / 2 - 0.3);
        g.rotateY(a);
        head.push([g, S]);
      }
    }
  }
  head.push([bx(w + 0.5, 0.4, w + 0.5, 0, headY + 0.4 + bh, 0), ashlar(C.stoneLit, 1.1)]);
  // the great bell, its yoke and wheel
  head.push([cy(1.05, 0.55, 1.4, 0, headY + 1.0, 0, 12), C.bronze, 1.25], [cy(0.55, 0.42, 0.3, 0, headY + 2.4, 0, 10), C.bronze, 1.2], [bx(w - 1.6, 0.25, 0.3, 0, headY + 2.75, 0), C.woodDark, 1.0], [cy(0.12, 0.05, 0.45, 0, headY + 0.6, 0, 6), C.iron, 1.0]);
  // the spire: stepped pyramid, the cross
  const sp = headH - bh - 0.8;
  for (let k = 0; k < 6; k++) head.push([bx((w + 0.2) * (1 - k / 6), sp / 6 + 0.02, (w + 0.2) * (1 - k / 6), 0, headY + 0.8 + bh + (k * sp) / 6, 0), roofing(C.slate)]);
  head.push([bx(0.12, 1.1, 0.12, 0, headY + headH, 0), C.gilt, 1.3], [bx(0.6, 0.1, 0.12, 0, headY + headH + 0.7, 0), C.gilt, 1.3]);
  const ruin = [[bx(w + 0.6, 0.6, w + 0.6), mul(C.stoneDark, 0.8)]];
  for (let k = 0; k < 4; k++) ruin.push([bx(range(rng, 1, 2.2), range(rng, 1.5, 4.5), range(rng, 0.5, 1.2), range(rng, -w / 3, w / 3), 0.6, range(rng, -w / 3, w / 3), rng() * 3), S]);
  return { base: place(ink(base, headY, 0.5), x, z, yaw), head: place(ink(head, headY + headH, 0.75), x, z, yaw), ruin: place(ink(ruin, 4), x, z, yaw) };
}

// ---------------------------------------------------------------- the cathedral's west front (left whole: it chips)

// ---------------------------------------------------------------- the park and the street (static scenery)
/** A broad-leaved tree (prop art: a dark trunk, three lumpy crowns lit where the sun catches them), `s` its scale. */
export function buildTree(rng, x, z, s = 1) {
  const bark = (px, py, pz, nx, ny, nz) => mul([0.09, 0.06, 0.04], (0.7 + 0.4 * fbm2(px * 6, py * 2, 2)) * lit(nx, ny, nz));
  const leaf = (k) => (px, py, pz, nx, ny, nz) => mul([0.07 * k, 0.17 * k, 0.05 * k], (0.62 + 0.5 * fbm2(px * 1.6 + pz, py * 1.6, 3)) * (0.7 + 0.45 * Math.max(0, ny)) * lit(nx, ny, nz));
  const parts = [[cy(0.28 * s, 0.2 * s, 3.2 * s, 0, 0, 0, 7), bark]];
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + rng() * 0.6, d = k ? 1.1 * s : 0, r = (k ? 1.7 : 2.2) * s * range(rng, 0.9, 1.1);
    const g = prep(new THREE.IcosahedronGeometry(r, 1));
    g.scale(1, 0.8, 1);
    lumpy(g, r * 0.22, 1.2 / s, rng() * 99);
    g.translate(Math.cos(a) * d, (k ? 4.2 : 5.0) * s, Math.sin(a) * d);
    parts.push([g, leaf(range(rng, 0.85, 1.2))]);
  }
  return place(ink(parts, 6 * s, 0.55), x, z);
}

/** A paved strip x0..x1 by z0..z1 (setts, worn; static: the street, the square), its top at 0.03 m. */
export function buildPaving(x0, z0, x1, z1, tone = C.stone) {
  const g = bx(x1 - x0, 0.05, z1 - z0, (x0 + x1) / 2, -0.02, (z0 + z1) / 2);
  const setts = (px, py, pz, nx, ny, nz) => {
    const rz = Math.floor(pz / 0.3), sx = Math.floor(px / 0.36 + (rz % 2) * 0.5);
    const fx = px / 0.36 + (rz % 2) * 0.5 - sx, fz = pz / 0.3 - rz;
    const joint = fx < 0.1 || fz < 0.12 ? 0.6 : 1;
    return mul(tone, (0.7 + 0.35 * hash2(sx * 1.31, rz * 0.77)) * joint * lit(nx, ny, nz));
  };
  return ink([[g, setts]], 1, 1);
}

/** The sky by day (static, no shadow): a dome `r` round the origin, pale blue overhead, white haze at the horizon, a
 *  few soft clouds (prop art: the letters print it; the fog takes its far rim into the haze). */
export function buildSkyDome(r = 150) {
  const g = prep(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const sky = (px, py, pz) => {
    const up = Math.max(0, py / r), cloud = Math.max(0, fbm2(px * 0.012 + 3, pz * 0.012 - 1, 3) - 0.55) * 2.2;
    const b = [0.16 + 0.22 * (1 - up), 0.24 + 0.2 * (1 - up), 0.42 + 0.08 * (1 - up)];
    return [b[0] + cloud * 0.3, b[1] + cloud * 0.3, b[2] + cloud * 0.22];
  };
  return ink([[g, sky]], r, 1);
}

// ---------------------------------------------------------------- the town's life (ADR-roam-whole-map: the owner, "the
// outside repeats the same few props: make it varied and alive"). Breakables (cathedralSet.js `town` lists them).

const leafCol = (k = 1) => (px, py, pz, nx, ny, nz) => mul([0.07 * k, 0.16 * k, 0.05 * k], (0.62 + 0.5 * fbm2(px * 2.1 + pz, py * 2.1, 3)) * (0.7 + 0.45 * Math.max(0, ny)) * lit(nx, ny, nz));
const bloomCols = Object.freeze([[0.5, 0.1, 0.12], [0.5, 0.42, 0.12], [0.42, 0.32, 0.5], [0.52, 0.5, 0.46], [0.5, 0.22, 0.05]]);

/** A park bench: wooden slats on two cast-iron ends, a backrest. Faces +z. */
export function buildBench(rng, x, z, yaw) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.75 + 0.3 * fbm2(px * 4, pz * 4 + py, 2)) * lit(nx, ny, nz));
  const parts = [];
  for (const sx of [-0.8, 0.8]) parts.push([bx(0.07, 0.45, 0.5, sx, 0, 0.02), C.iron, 1.1], [bx(0.07, 0.5, 0.07, sx, 0.45, -0.2), C.iron, 1.1]);
  for (let k = 0; k < 3; k++) parts.push([bx(1.8, 0.04, 0.12, 0, 0.45, 0.17 - k * 0.15), W]);
  for (let k = 0; k < 2; k++) parts.push([bx(1.8, 0.11, 0.035, 0, 0.62 + k * 0.17, -0.22), W]);
  void rng;
  return place(ink(parts, 1, 0.55), x, z, yaw);
}

/** A hand cart: a plank bed on two spoked wheels, its shafts down on the ground, sacks and a crate on it. */
export function buildCart(rng, x, z, yaw, hue = 0) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.7 + 0.35 * fbm2(px * 3.3, py * 2 + pz * 4, 2)) * lit(nx, ny, nz));
  const parts = [[bx(1.3, 0.08, 2.0, 0, 0.62, 0), W, 1.05]];
  for (const sx of [-0.65, 0.65]) parts.push([bx(0.06, 0.3, 2.0, sx, 0.7, 0), C.woodDark], [disc(0.48, 0.07, sx * 1.12, 0.48, 0.1, 12), C.woodDark, 1.1], [cy(0.07, 0.07, 0.1, sx * 1.12, 0.43, 0.1, 6), C.iron, 1.2]);
  for (const sx of [-0.45, 0.45]) parts.push([rod([sx, 0.66, -1.0], [sx * 1.1, 0.06, -2.0], 0.04, 5), C.woodDark]);
  const sack = (px, pz, r) => {
    const g = prep(new THREE.IcosahedronGeometry(r, 1));
    g.scale(1, 0.75, 1.25);
    lumpy(g, r * 0.15, 3, rng() * 99);
    g.translate(px, 0.7 + r * 0.7, pz);
    return g;
  };
  parts.push([sack(-0.3, 0.4, 0.32), [0.3, 0.25, 0.16], 0.9], [sack(0.28, 0.5, 0.3), [0.28, 0.24, 0.17], 0.9], [sack(-0.1, -0.3, 0.3), [0.3, 0.26, 0.17], 0.9]);
  parts.push([bx(0.5, 0.4, 0.5, 0.35, 0.7, -0.55, 0.3), W, 1.1]);
  for (let j = 0; j < 4; j++) parts.push([bx(0.12, 0.12, 0.12, 0.25 + (j % 2) * 0.2, 1.1, -0.65 + Math.floor(j / 2) * 0.2), C.produce[(j + hue) % 5], 1.5]);
  return place(ink(parts, 1.6, 0.55), x, z, yaw);
}

/** The well on the green: a round stone curb, two posts, a little tiled roof, the winch and its bucket. */
export function buildWell(rng, x, z) {
  const parts = [[cy(1.0, 1.0, 0.85, 0, 0, 0, 14), ashlar(C.stone, 0.9)], [cy(1.06, 1.06, 0.1, 0, 0.85, 0, 14), C.stoneLit, 1], [cy(0.86, 0.86, 0.04, 0, 0.82, 0, 14), [0.03, 0.04, 0.05], 1.4]];
  for (const sx of [-0.9, 0.9]) parts.push([bx(0.14, 2.3, 0.14, sx, 0.85, 0), C.woodDark]);
  parts.push([cy(0.09, 0.09, 1.9, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(0.95, 2.4, 0), C.wood, 1.1]);
  parts.push(...roofParts(2.2, 1.4, 3.1, 0.7, C.tile, 0.15));
  parts.push(...chain(1.5, 2.35, 0, 0).map((g) => [g, C.iron, 1.1]), [cy(0.16, 0.2, 0.3, 0, 1.25, 0, 8), C.wood, 1.05]);
  void rng;
  return place(ink(parts, 3.8, 0.55), x, z);
}

/** A stone trough of flowers: geraniums and daisies over its rim, `hue` picks the blooms. Along local x. */
export function buildPlanter(rng, x, z, yaw, hue = 0, len = 1.8) {
  const parts = [[bx(len, 0.5, 0.6, 0, 0, 0), ashlar(C.stone, 0.95)], [bx(len - 0.12, 0.06, 0.48, 0, 0.47, 0), [0.07, 0.05, 0.03], 0.9]];
  const n = Math.max(3, Math.round(len * 3));
  for (let k = 0; k < n; k++) {
    const g = prep(new THREE.IcosahedronGeometry(range(rng, 0.17, 0.24), 0));
    g.translate(-len / 2 + 0.2 + (k / (n - 1)) * (len - 0.4), 0.6 + range(rng, 0, 0.08), range(rng, -0.12, 0.12));
    parts.push([g, k % 2 ? leafCol(1.1) : bloomCols[(hue + k) % bloomCols.length], k % 2 ? 1 : 1.5]);
  }
  return place(ink(parts, 1, 0.6), x, z, yaw);
}

/** A clipped hedge, `len` m along local x, `h` tall: a lumpy green box, darker at its foot. */
export function buildHedge(rng, x, z, yaw, len = 4, h = 1.1) {
  const parts = [];
  const n = Math.max(1, Math.round(len / 1.4));
  for (let k = 0; k < n; k++) {
    const w = len / n + 0.25;
    const g = prep(new THREE.BoxGeometry(w, h, 0.9, 2, 2, 1));
    g.translate(-len / 2 + (k + 0.5) * (len / n), h / 2, 0);
    lumpy(g, 0.12, 2.2, rng() * 99, new THREE.Vector3(-len / 2 + (k + 0.5) * (len / n), h / 2, 0));
    parts.push([g, leafCol(range(rng, 0.85, 1.1))]);
  }
  return place(ink(parts, h, 0.45), x, z, yaw);
}

/** A headstone in the churchyard: a slab, rounded or a cross, leaning a little, moss at its foot. Faces +z. */
export function buildHeadstone(rng, x, z, yaw) {
  const kind = Math.floor(rng() * 3), lean = (rng() - 0.5) * 0.18;
  const col = ashlar(mul(C.stone, range(rng, 0.9, 1.3)), 1);
  const parts = [];
  if (kind === 2) parts.push([bx(0.14, 1.1, 0.12, 0, 0, 0), col], [bx(0.56, 0.13, 0.12, 0, 0.72, 0), col]);
  else {
    parts.push([bx(0.62, 0.82, 0.14, 0, 0, 0), col]);
    if (kind === 1) parts.push([cy(0.31, 0.31, 0.14, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, 0.82, 0), col]);
  }
  parts.push([bx(0.8, 0.08, 1.6, 0, 0, 0.85), [0.06, 0.07, 0.04], 0.8]);
  for (const [g] of parts) g.rotateX(lean);
  return place(ink(parts, 1, 0.55), x, z, yaw);
}

/** Goods by a stall or a door: crates stacked two high, a basket, a barrel. */
export function buildCrates(rng, x, z, yaw, hue = 0) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.7 + 0.35 * fbm2(px * 3.3, py * 2 + pz * 4, 2)) * lit(nx, ny, nz));
  const parts = [[bx(0.6, 0.5, 0.6, -0.35, 0, 0, 0.1), W], [bx(0.55, 0.45, 0.55, 0.35, 0, 0.05, -0.15), W], [bx(0.5, 0.42, 0.5, -0.3, 0.5, 0.02, 0.3), W]];
  parts.push([cy(0.3, 0.33, 0.85, 0.2, 0, 0.75, 10), C.woodDark, 1.05], [cy(0.34, 0.34, 0.05, 0.2, 0.25, 0.75, 10), C.iron, 1.2], [cy(0.34, 0.34, 0.05, 0.2, 0.62, 0.75, 10), C.iron, 1.2]);
  parts.push([cy(0.26, 0.3, 0.28, -0.6, 0, 0.7, 8), [0.24, 0.18, 0.09], 1]);
  for (let j = 0; j < 3; j++) parts.push([bx(0.12, 0.1, 0.12, -0.66 + j * 0.12, 0.28, 0.7), C.produce[(j + hue) % 5], 1.5]);
  void rng;
  return place(ink(parts, 1.4, 0.55), x, z, yaw);
}

/** A worn footpath of fine gravel along `pts` ([[x, z], ...]), `w` m wide, its edges ragged (each stretch its own
 *  width and a little turn): static ground scenery like buildPaving, its top at 0.02 m. */
export function buildTrack(rng, pts, w = 1.8, tone = C.stone) {
  const parts = [];
  const grit = (px, py, pz, nx, ny, nz) => mul(tone, (0.66 + 0.4 * hash2(Math.floor(px / 0.22) * 1.7, Math.floor(pz / 0.22) * 0.9)) * (0.85 + 0.2 * fbm2(px * 0.8, pz * 0.8, 2)) * lit(nx, ny, nz));
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k], [bx2, bz] = pts[k + 1];
    const len = Math.hypot(bx2 - ax, bz - az) + 0.35, yaw = Math.atan2(bx2 - ax, bz - az);
    const g = bx(w * range(rng, 0.8, 1.12), 0.04, len, 0, -0.02, 0);
    g.rotateY(yaw + range(rng, -0.08, 0.08));
    g.translate((ax + bx2) / 2, 0, (az + bz) / 2);
    parts.push([g, grit]);
  }
  return ink(parts, 1, 1);
}
