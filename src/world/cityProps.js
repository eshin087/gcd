import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { range, hash2, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { prep, carve, mul, lumpy } from './forest.js';
import { facetCol } from './landmarks.js';
import { hangFrom } from './hang.js';
import { bx, cy, rod, place } from './foundryProps.js';

// THE CATHEDRAL SQUARE's builders (world/citySet.js places them; `?fsStage=city`, ADR-saint-city). An old town round
// the cathedral where the False Saint serves: tall narrow houses of stone and timber, shops on their ground floors,
// gas lamps, a market, the cathedral's west front under scaffolding, its bell tower. Every builder works in the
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
export const CT_GLASS = Object.freeze([[0.08, 0.2, 0.62], [0.58, 0.05, 0.07], [0.6, 0.42, 0.06], [0.06, 0.38, 0.18], [0.3, 0.08, 0.48], [0.55, 0.56, 0.62]]);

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

/** The shop window (a front's `window`): small panes, the goods behind lit warm, a dark backing; `frame`: what is
 *  left once it breaks (the mullions). Returns { geos, frame }. */
export function buildShopWindow(rng, x, z, yaw, { w, h, y0, x: ox = 0 }, hue = 0) {
  const parts = [[bx(w, h, 0.05, ox, y0, -0.12), C.room, 1.1]];
  const cols = Math.max(3, Math.round(w / 0.7)), cw = w / cols, rows = 3, rh = h / rows;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const px = ox - w / 2 + (i + 0.5) * cw;
      parts.push([bx(cw - 0.06, rh - 0.06, 0.03, px, y0 + j * rh + 0.03, 0.02), CT_LIT[(i + j + hue) % 3], 1.5 + 0.7 * hash2(i * 1.7 + hue, j)]);
      // the goods on the shelf behind (bottles, loaves, bolts of cloth): darker shapes against the light
      if (j < 2 && hash2(i + hue * 3, j * 5) < 0.6) parts.push([bx(cw * 0.5, rh * 0.45, 0.08, px, y0 + j * rh + 0.05, -0.05), C.produce[(i + j + hue) % 5], 1.0]);
    }
  }
  const frame = [[bx(w, 0.08, 0.1, ox, y0, 0), C.woodDark, 1.1], [bx(w, 0.08, 0.1, ox, y0 + h - 0.08, 0), C.woodDark, 1.1]];
  for (let i = 0; i <= cols; i++) frame.push([bx(0.06, h, 0.08, ox - w / 2 + i * cw, y0, 0.02), C.woodDark, 1.1]);
  for (let k = 0; k < 3; k++) frame.push([bx(range(rng, 0.15, 0.4), range(rng, 0.15, 0.4), 0.04, ox + range(rng, -w * 0.4, w * 0.4), y0 + range(rng, 0, h * 0.4), 0.02), CT_LIT[k % 3], 1.8]);
  const fr = frame.map((p) => [p[0].clone(), p[1], p[2]]);
  return { geos: place(ink([...parts, ...frame], y0 + h, 0.85), x, z, yaw), frame: place(ink(fr, y0 + h, 0.85), x, z, yaw) };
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
/**
 * A great oil lantern hung over the square for the feast (Crucible's role: the ladle he shoots down): an iron cage
 * with amber panes round a bowl of lamp oil, its burner lit, a crown and a ring, on a chain from `top` (the cable
 * strung between the houses). Every part HANGS (hang.js 'rope'). Returns { geos, stub }.
 */
export function buildLantern(rng, x, z, h, top) {
  const parts = [], R = 0.62;
  // the bowl of oil under the cage, its drip ring, the finial
  parts.push([cy(0.2, 0.7, 0.42, 0, h - 0.7, 0, 8), C.bronze, 1.1], [cy(0.68, 0.68, 0.06, 0, h - 0.3, 0, 8), C.oil, 1.2], [cy(0.12, 0.02, 0.5, 0, h - 1.2, 0, 6), C.brass, 1.2]);
  // the cage: eight iron ribs, amber panes between them, the burner's flame inside
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, a2 = a + TAU / 16;
    parts.push([rod([Math.sin(a) * R, h - 0.3, Math.cos(a) * R], [Math.sin(a) * R * 0.8, h + 0.9, Math.cos(a) * R * 0.8], 0.04, 4), C.iron, 1.2]);
    const g = bx(0.42, 1.1, 0.03, 0, 0, 0);
    g.rotateY(a2);
    g.translate(Math.sin(a2) * R * 0.88, h - 0.25, Math.cos(a2) * R * 0.88);
    parts.push([g, CT_LIT[k % 3], 2.0 + 0.4 * hash2(k, x)]);
  }
  parts.push([cy(0.6, 0.5, 0.12, 0, h - 0.32, 0, 8), C.iron, 1.15], [cy(0.52, 0.2, 0.5, 0, h + 0.88, 0, 8), C.iron, 1.1], [cy(0.12, 0.06, 0.3, 0, h + 1.38, 0, 6), C.brass, 1.25]);
  parts.push([disc(0.2, 0.04, 0, h + 1.85, 0, 8), C.iron, 1.2]);
  for (const g of chain(h + 2.05, top)) parts.push([g, C.iron, 1.3]);
  const geos = ink(parts, 3, 0.75);
  const merged = mergeGeometries(geos);
  hangFrom(merged, top, 'rope');
  const sParts = chain(top - range(rng, 0.8, 1.3), top).map((g) => [g, C.iron, 1.3]);
  const sg = mergeGeometries(ink(sParts, 3, 0.8));
  hangFrom(sg, top, 'rope');
  return { geos: place([merged], x, z), stub: place([sg], x, z) };
}
/** Where a lantern's burner burns (local: its middle; the set's ambience prints the flames). */
export const LANTERN_FLAMES = Object.freeze([[0, 0.12, 0], [0.16, 0.0, 0.1], [-0.15, 0.02, -0.1]]);

/** A handcart of lamp-oil barrels (Offertory's role: the tank he kicks; broken, it burns and bursts). Local x the
 *  axle. Returns geos. */
export function buildOilCart(rng, x, z, yaw = 0) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.75 + 0.35 * fbm2(px * 3, py * 2 + pz * 3, 2)) * lit(nx, ny, nz));
  const parts = [[bx(1.5, 0.1, 1.2, 0, 0.55, 0), W], [bx(1.5, 0.35, 0.06, 0, 0.65, 0.57), W], [bx(1.5, 0.35, 0.06, 0, 0.65, -0.57), W]];
  for (const s of [-1, 1]) {
    const wh = disc(0.5, 0.08, 0, 0.5, 0, 12);
    wh.rotateY(Math.PI / 2);
    wh.translate(s * 0.8, 0, 0);
    parts.push([wh, C.woodDark, 1.1], [cy(0.08, 0.08, 0.1, s * 0.8, 0.45, 0, 6), C.iron, 1.2]);
  }
  parts.push([rod([0, 0.6, 0.6], [0, 0.85, 1.7], 0.04, 4), C.wood, 1.1], [rod([0.3, 0.6, 0.6], [0.3, 0.85, 1.7], 0.04, 4), C.wood, 1.1]);
  // three barrels standing, their hoops, a red warning daub (lamp oil)
  for (const [bx0, bz0] of [[-0.38, -0.25], [0.38, -0.25], [0, 0.3]]) {
    parts.push([cy(0.25, 0.28, 0.4, bx0, 0.65, bz0, 8), C.wood, 1.05], [cy(0.28, 0.25, 0.4, bx0, 1.05, bz0, 8), C.wood, 1.05]);
    parts.push([cy(0.29, 0.29, 0.05, bx0, 0.8, bz0, 8), C.iron, 1.15], [cy(0.29, 0.29, 0.05, bx0, 1.25, bz0, 8), C.iron, 1.15], [cy(0.25, 0.25, 0.03, bx0, 1.45, bz0, 8), C.oil, 1.2]);
    parts.push([bx(0.18, 0.18, 0.02, bx0, 0.95, bz0 + 0.28), [0.5, 0.06, 0.04], 1.6]);
  }
  void rng;
  return place(ink(parts, 1.5, 0.6), x, z, yaw);
}
/** What is left of a cart: the bed's charred planks and a wheel. */
export function buildCartWreck(rng, x, z, yaw = 0) {
  const parts = [[bx(1.4, 0.08, 1.1, 0, 0.02, 0), C.burnt], [cy(0.5, 0.5, 0.08, 0.2, 0, 0.2, 10), C.burnt]];
  for (let k = 0; k < 3; k++) parts.push([bx(range(rng, 0.2, 0.5), 0.05, range(rng, 0.15, 0.3), range(rng, -0.9, 0.9), 0.01, range(rng, -0.9, 0.9), rng() * 3), C.burnt]);
  return place(ink(parts, 1, 0.6), x, z, yaw);
}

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
/** Where a gas lamp's flame burns (local). */
export const LAMP_FLAMES = Object.freeze([[0, 3.95, 0]]);

/** A few barrels (a throwable: Relic's): two standing, one on its side. */
export function buildBarrels(rng, x, z, yaw = 0) {
  const parts = [];
  for (const [bx0, bz0] of [[-0.3, 0], [0.32, 0.1]]) {
    parts.push([cy(0.3, 0.34, 0.45, bx0, 0, bz0, 8), C.wood, 1.05], [cy(0.34, 0.3, 0.45, bx0, 0.45, bz0, 8), C.wood, 1.05], [cy(0.35, 0.35, 0.05, bx0, 0.2, bz0, 8), C.iron, 1.15], [cy(0.35, 0.35, 0.05, bx0, 0.66, bz0, 8), C.iron, 1.15]);
  }
  const lie = cy(0.3, 0.3, 0.85, 0, 0, 0, 8);
  lie.translate(0, -0.42, 0);
  lie.rotateX(Math.PI / 2);
  lie.translate(0, 0.3, -0.55);
  parts.push([lie, C.woodDark, 1.05]);
  void rng;
  return place(ink(parts, 1, 0.6), x, z, yaw);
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
/**
 * A scaffold tower `h` tall (Prostration's column: its foot cut, it comes down across the square): four timber
 * poles lashed with ledgers and braces, a ladder, two low decks. Faces +z. `stub`: what is left (the poles' feet).
 */
export function buildScaffold(rng, x, z, yaw, h = 9, { stub = 0 } = {}) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.7 + 0.35 * fbm2(px * 4, py * 1.5 + pz * 4, 2)) * lit(nx, ny, nz));
  const top = stub > 0 ? stub : h, sx = 0.8, sz = 0.7, parts = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push([cy(0.07, 0.065, top - (stub ? range(rng, 0, 0.5) : 0), a * sx, 0, b * sz, 5), W, 1.05], [bx(0.3, 0.06, 0.3, a * sx, 0, b * sz), C.woodDark, 1.0]);
  if (!stub) {
    for (let y = 1.5; y < h - 0.5; y += 1.9) {
      for (const b of [-1, 1]) parts.push([bx(sx * 2 + 0.2, 0.08, 0.08, 0, y, b * sz), W, 1.0]);
      for (const a of [-1, 1]) parts.push([bx(0.08, 0.08, sz * 2 + 0.2, a * sx, y, 0), W, 1.0]);
      parts.push([rod([-sx, y, sz + 0.06], [sx, y + 1.8, sz + 0.06], 0.04, 4), C.woodDark, 1.0]);
    }
    for (const y of [3.4, 6.2]) {
      parts.push([bx(sx * 2 + 0.3, 0.06, sz * 2 + 0.3, 0, y, 0), W, 1.15]);
      parts.push([bx(sx * 2 + 0.3, 0.06, 0.06, 0, y + 0.9, sz + 0.1), C.woodDark, 1.0]);
    }
    // the ladder up the front
    for (const d of [-0.22, 0.22]) parts.push([bx(0.05, h - 0.6, 0.05, d, 0, sz + 0.2), C.woodDark, 1.05]);
    for (let y = 0.3; y < h - 0.8; y += 0.32) parts.push([bx(0.44, 0.035, 0.04, 0, y, sz + 0.2), C.woodDark, 1.1]);
  }
  return place(ink(parts, h, 0.5), x, z, yaw);
}
/** What stands on a scaffold tower (Prostration's runway role: it comes down with it): the top deck of planks, its
 *  rail, a hoist beam with a pulley, its rope and a bucket of mortar, and stacked bricks. */
export function buildScaffoldTop(rng, x, z, yaw, y0) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.7 + 0.35 * fbm2(px * 4, py * 1.5 + pz * 4, 2)) * lit(nx, ny, nz));
  const parts = [[bx(2.5, 0.08, 2.3, 0, y0, 0), W, 1.2]];
  for (let k = 0; k < 5; k++) parts.push([bx(0.48, 0.03, 2.3, -1.0 + k * 0.5, y0 + 0.08, 0), W, 1.05 + 0.1 * (k % 2)]);
  for (const b of [-1, 1]) parts.push([bx(2.5, 0.06, 0.06, 0, y0 + 0.95, b * 1.1), C.woodDark, 1.0], [bx(0.06, 0.95, 0.06, -1.2, y0, b * 1.1), C.woodDark], [bx(0.06, 0.95, 0.06, 1.2, y0, b * 1.1), C.woodDark]);
  parts.push([bx(0.12, 1.6, 0.12, 0.9, y0, -0.9), C.woodDark, 1.0], [bx(0.12, 0.12, 2.4, 0.9, y0 + 1.6, 0.2), C.woodDark, 1.05], [disc(0.12, 0.05, 0.9, y0 + 1.5, 1.35, 8), C.iron, 1.2]);
  parts.push([bx(0.02, 1.4, 0.02, 0.9, y0 + 0.1, 1.38), C.wax, 0.9], [cy(0.18, 0.22, 0.3, 0.9, y0 - 0.2, 1.38, 7), C.iron, 1.1]);
  for (let k = 0; k < 6; k++) parts.push([bx(0.42, 0.14, 0.2, range(rng, -0.9, 0.2), y0 + 0.11 + Math.floor(k / 2) * 0.14, range(rng, -0.8, 0.4)), C.tile, 1.2]);
  return place(ink(parts, y0 + 1.8, 0.85), x, z, yaw);
}
/** A run of scaffold planking across the cathedral's front (the foundry's catwalk: over the steps), its deck at y. */
export function buildScaffoldDeck(rng, x, z, len, y = 3.6) {
  const W = (px, py, pz, nx, ny, nz) => mul(C.wood, (0.72 + 0.35 * fbm2(px * 2.5, py * 3, 2)) * lit(nx, ny, nz));
  const parts = [[bx(len, 0.1, 1.5, 0, y, 0), W, 1.1], [bx(len, 0.06, 0.06, 0, y + 1.0, 0.72), C.woodDark, 1.05], [bx(len, 0.06, 0.06, 0, y + 0.5, 0.72), C.woodDark, 1.0]];
  for (const lx of [-len / 2 + 0.3, len / 2 - 0.3]) for (const lz of [-0.65, 0.65]) parts.push([cy(0.07, 0.07, y + 1.1, lx, 0, lz, 5), W]);
  parts.push([rod([-len / 2 + 0.3, 0.3, 0.7], [len / 2 - 0.3, y - 0.1, 0.7], 0.045, 4), C.woodDark]);
  // a canvas sheet hung on the rail, a bucket, a few slates
  parts.push([bx(len * 0.4, 1.3, 0.03, range(rng, -len * 0.2, len * 0.2), y - 1.2, 0.78), [0.26, 0.24, 0.2], 0.9]);
  parts.push([cy(0.16, 0.2, 0.3, len * 0.25, y + 0.1, -0.2, 7), C.iron, 1.1]);
  return place(ink(parts, y + 1.2, 0.55), x, z);
}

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
/**
 * The cathedral's central portal (the foundry's furnace: hp Infinity, it chips): the great door in a deep pointed
 * arch (ajar, the nave's candlelight behind it), the tympanum, a gallery of saints in niches, the rose window, the
 * gable and its pinnacles. Faces +z, `w` wide. Returns { geos, flames } (the candles at the door, world).
 */
export function buildPortal(rng, x, z, { w = 14, h = 22 } = {}) {
  const S = ashlar(C.stone, 1.0), D = ashlar(C.stoneDark, 1.1), parts = [];
  parts.push([bx(w + 1, 0.6, 3.0), D], [bx(w, h, 2.2, 0, 0.6, -0.6), S]);
  // the portal: stepped orders of the arch (dark recesses going in), the doors (one ajar: lit inside)
  for (let k = 0; k < 4; k++) {
    const ow = 5.6 - k * 0.8, oh = 7.2 - k * 0.6;
    parts.push([bx(ow, oh, 0.05, 0, 0.6, 0.52 + k * 0.05), k ? mul(C.stoneDark, 1 - k * 0.18) : ashlar(C.stoneLit, 1.1), 1.0]);
  }
  parts.push([bx(1.4, 4.2, 0.08, -0.72, 0.6, 0.76), C.woodDark, 0.8], [bx(1.0, 4.2, 0.06, 0.6, 0.6, 0.74), CT_LIT[1], 2.4], [bx(0.4, 4.2, 0.08, 1.4, 0.6, 0.76), C.woodDark, 0.8]);
  parts.push([bx(3.4, 2.0, 0.12, 0, 4.9, 0.74), C.stoneLit, 1.15], [cy(0.32, 0.22, 1.5, 0, 5.0, 0.9, 7), C.stoneLit, 1.2]);
  // the gallery of saints: a row of niches over the portal
  for (let k = 0; k < 9; k++) {
    const px = -w / 2 + 1.0 + k * ((w - 2) / 8);
    parts.push([bx(1.0, 2.2, 0.1, px, 8.6, 0.52), C.stoneDark, 0.45], [cy(0.25, 0.16, 1.4, px, 8.7, 0.45, 6), C.stoneLit, 1.1], [cy(0.11, 0.1, 0.24, px, 10.1, 0.47, 6), C.stoneLit, 1.2], [bx(1.2, 0.14, 0.18, px, 10.8, 0.56), C.stone, 1.15]);
  }
  // the rose: rings of glass round a gilt boss, stone spokes
  const ry = 14.6, R = 3.2;
  parts.push([disc(R + 0.35, 0.14, 0, ry, 0.56, 20), C.stoneDark, 0.9], [disc(0.45, 0.18, 0, ry, 0.66, 10), C.gilt, 1.5]);
  for (let ring = 0; ring < 3; ring++) {
    const n = 8 + ring * 6, rr = 0.85 + ring * 0.85;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ring * 0.2, g = bx(rr * 0.9 * (TAU / n), 0.7, 0.05, 0, 0, 0);
      g.rotateZ(a);
      g.translate(Math.sin(a) * rr, ry + Math.cos(a) * rr, 0.66);
      parts.push([g, CT_GLASS[(k + ring * 2) % 5], 2.2 + 0.4 * hash2(k, ring)]);
    }
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU, g = bx(0.1, R * 2, 0.1, 0, -R, 0);
    g.rotateZ(a);
    g.translate(0, ry, 0.74);
    parts.push([g, C.stoneDark, 1.0]);
  }
  // the gable over it, stepped, its pinnacles
  for (let k = 0; k < 6; k++) parts.push([bx(w * (1 - k / 6), 1.0, 1.4, 0, h + 0.6 + k * 1.0, -0.6), S]);
  for (const s of [-1, 1]) parts.push([cy(0.35, 0.03, 3.4, s * (w / 2 - 0.4), h + 0.6, -0.4, 6), C.stoneLit, 1.1]);
  parts.push([bx(0.2, 1.6, 0.2, 0, h + 6.6, -0.6), C.stoneLit, 1.2], [bx(0.9, 0.2, 0.2, 0, h + 7.6, -0.6), C.stoneLit, 1.2]);
  // the vigil at the door: candles in a row on the threshold, and a heap of them, left by the mass-goers
  const flames = [];
  for (let k = 0; k < 14; k++) {
    const px = range(rng, -2.6, 2.6), pz = range(rng, 1.0, 1.4), hh = range(rng, 0.12, 0.34);
    parts.push([bx(0.07, hh, 0.07, px, 0.6, pz), C.wax, 1.5 + rng() * 0.4]);
    flames.push([x + px, 0.6 + hh + 0.08, z + pz]);
  }
  return { geos: place(ink(parts, h + 8, 0.5), x, z), flames };
}
/** One of the west front's towers (left whole: it chips): a square stone tower with buttresses and tall louvred
 *  openings, a slate spire; `w` across, `h` to the spire's foot. */
export function buildWestTower(rng, x, z, { w = 7, h = 30 } = {}) {
  const S = ashlar(C.stone, 0.95), D = ashlar(C.stoneDark, 1.1), parts = [[bx(w + 1, 0.6, w + 1), D], [bx(w, h, w, 0, 0.6, 0), S]];
  for (const s of [-1, 1]) parts.push([bx(1.0, h * 0.7, 1.6, s * (w / 2 + 0.3), 0, w / 2 - 0.2), D], [bx(0.8, h * 0.25, 1.1, s * (w / 2 + 0.2), h * 0.7, w / 2 - 0.4), D]);
  for (let k = 0; k < 3; k++) for (const d of [-1, 1]) parts.push([bx(0.9, 4.2, 0.1, d * 1.4, 7 + k * 7, w / 2 + 0.02), C.stoneDark, 0.4], [bx(1.1, 0.25, 0.2, d * 1.4, 11.2 + k * 7, w / 2 + 0.05), C.stoneLit, 1.15]);
  for (let k = 0; k < 4; k++) parts.push([bx(w + 0.4, 0.4, w + 0.4, 0, 6 + k * 7, 0), D, 1.05]);
  for (let k = 0; k < 7; k++) parts.push([bx(w * (1 - k / 7), 2.2, w * (1 - k / 7), 0, h + 0.6 + k * 2.2, 0), roofing(C.slate)]);
  void rng;
  return place(ink(parts, h + 16, 0.45), x, z);
}

/**
 * The cathedral's steps across x0..x1, z0..z1 (the foundry's pour: nobody walks it): three broad steps rising north,
 * votive candles and flowers left on them after the evening mass. Returns { geos, flames } (world).
 */
export function buildFrontSteps(rng, x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
  const S = ashlar(C.stone, 0.62);
  const parts = [], flames = [];
  // (the landing behind them, up to the portal)
  parts.push([bx(w + 2, 0.72, 5.2, cx, 0, z0 - 2.6), ashlar(C.stoneDark, 1.1)]);
  for (let k = 0; k < 3; k++) {
    const dz = d * (1 - k / 3), zc = z0 + dz / 2, y = k * 0.24;
    parts.push([bx(w + 1.2 - k * 0.6, 0.24, dz, cx, y, zc), S], [bx(w + 1.2 - k * 0.6, 0.05, 0.12, cx, y + 0.2, z0 + dz - 0.06), C.stone, 1.0]);
    // clusters of candles and bunches of flowers along each step's front
    const n = 7 - k;
    for (let j = 0; j < n; j++) {
      const px = cx - (w / 2 - 1) + (j + 0.5) * ((w - 2) / n) + range(rng, -0.6, 0.6), pz = z0 + dz - 0.4 + range(rng, -0.15, 0.1), ry = y + 0.24;
      for (let c = 0; c < 3; c++) {
        const qx = px + range(rng, -0.25, 0.25), qz = pz + range(rng, -0.12, 0.12), hh = range(rng, 0.1, 0.28);
        parts.push([bx(0.07, hh, 0.07, qx, ry, qz), C.wax, 1.5 + rng() * 0.4]);
        if (hash2(j * 1.7 + c, k * 3.1) < 0.8) flames.push([qx, ry + hh + 0.08, qz]);
      }
      if (rng() < 0.5) parts.push([bx(0.4, 0.12, 0.2, px + 0.5, ry, pz), C.produce[j % 5], 1.4]);
    }
  }
  return { geos: ink(parts, 0.9, 0.6), flames };
}

/** The cable a lantern hangs from, strung from one side of the square to the other at y (static). */
export function buildCable(x0, x1, z, y) {
  const parts = [];
  const n = 12;
  for (let k = 0; k < n; k++) {
    const a = k / n, b = (k + 1) / n, sag = (t) => -0.9 * 4 * t * (1 - t);
    parts.push([rod([x0 + (x1 - x0) * a, y + sag(a), z], [x0 + (x1 - x0) * b, y + sag(b), z], 0.03, 4), C.iron, 1.0]);
  }
  return ink(parts, y, 1);
}

/** A cobbled tone for a floor cell (a carve `col`): setts in rows, darker joints, worn paler down the middle of the
 *  square; a gas line's cells carry an iron cover (`gas`), the steps' foot is warmer by the candles. */
export function cityTone(i, j, x, z, kind = 'cobble') {
  const h = hash2(i * 1.7 + 3, j * 2.3 - 1), k = 0.86 + 0.24 * h;
  const worn = 1 + 0.18 * Math.max(0, 1 - Math.hypot(x, z * 0.8) / 12);
  const warm = z < -12 ? [1.18, 1.0, 0.84] : [1, 1, 1];
  if (kind === 'gas') {
    return (px, py, pz) => {
      const ring = Math.abs(Math.hypot(px - x, pz - z) - 0.5) < 0.06 ? 1.6 : 1;
      const v = (0.7 + 0.3 * fbm2(px * 3 + i, pz * 3 - j, 2)) * ring * k;
      return [C.iron[0] * 1.6 * v, C.iron[1] * 1.6 * v, C.iron[2] * 1.6 * v];
    };
  }
  const base = mul(C.stone, 0.72);
  return (px, py, pz) => {
    const rz = Math.floor(pz / 0.26), sx = Math.floor(px / 0.3 + (rz % 2) * 0.5);
    const fx = px / 0.3 + (rz % 2) * 0.5 - sx, fz = pz / 0.26 - rz;
    const joint = fx < 0.12 || fz < 0.14 ? 0.55 : 1;
    const n = (0.74 + 0.3 * hash2(sx * 1.31, rz * 0.77)) * joint * worn * k;
    return [base[0] * n * warm[0], base[1] * n * warm[1], base[2] * n * warm[2]];
  };
}

/** A heap of fallen masonry (rubble already in the street: a breakable heap). */
export function buildMasonryHeap(rng, x, z, r) {
  const parts = [];
  const mound = prep(new THREE.IcosahedronGeometry(r, 1));
  mound.scale(1, 0.3, 1);
  lumpy(mound, r * 0.22, 1.4 / r, rng() * 99);
  parts.push([mound, mul(C.stoneDark, 1.2), 1]);
  for (let k = 0; k < 5; k++) {
    const a = rng() * TAU, d = r * range(rng, 0.1, 0.75);
    parts.push([bx(range(rng, 0.4, 0.9), range(rng, 0.3, 0.45), range(rng, 0.4, 0.7), Math.cos(a) * d, r * 0.15, Math.sin(a) * d, rng() * 3), ashlar(C.stone, 0.95)]);
  }
  return place(ink(parts, r * 0.6, 0.6), x, z);
}
