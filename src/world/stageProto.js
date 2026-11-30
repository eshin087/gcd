import * as THREE from 'three';
import { range, hash2 } from '../core/rng.js';
import { prep, carve, mul, buildRubble } from './forest.js';
import { facetCol } from './landmarks.js';
import { bx, cy, rod, place } from './foundryProps.js';

// PROTOTYPE, NOT A LEVEL: three block-out stages for the False Saint's fight, to show the owner how his
// missiles, beams and blasts would wreck each one before any of them is built (`?fsStage=nave|saints|script`;
// no parameter: the Last Foundry as it ships). world/lastFoundry.js calls `buildStageProto` in place of what
// stands ON its casting floor (the cranes and ladles, the tanks, the ingots, the girders, the fallen frames);
// the floor's plates, the hall round it and every system of the fight are the foundry's. Shapes and layout
// only: boxes and cylinders through the prop art path, every piece a breakable (bites, topples, fire on wood).
//   nave     THE NAVE OF GLASS: pews in rows either side of an aisle, two rows of stone pillars, tall
//            stained-glass windows along the sides and behind the altar, an organ's pipes
//   saints   THE HALL OF TEN THOUSAND SAINTS: ranks of clay saints over the whole floor, a colossus at its head
//   script   THE BURNING SCRIPTORIUM: long rows of bookshelves (wood: they burn and pass the fire on), desks
// No Math.random: the set's streams.

const COL = Object.freeze({
  stone: [0.2, 0.19, 0.175],
  stoneDark: [0.1, 0.098, 0.1],
  wood: [0.17, 0.095, 0.05],
  woodDark: [0.085, 0.05, 0.03],
  brass: [0.34, 0.25, 0.08],
  gilt: [0.5, 0.36, 0.1],
  clay: [0.26, 0.13, 0.075],
  clayPale: [0.3, 0.2, 0.14],
  plinth: [0.11, 0.1, 0.1],
  paper: [0.42, 0.37, 0.27],
  cloth: [0.3, 0.05, 0.05],
});
const GLASS = [[0.1, 0.22, 0.55], [0.5, 0.07, 0.08], [0.5, 0.36, 0.06], [0.08, 0.36, 0.2], [0.3, 0.1, 0.42], [0.45, 0.45, 0.5]];
const BOOKS = [[0.3, 0.07, 0.05], [0.07, 0.14, 0.26], [0.2, 0.15, 0.06], [0.07, 0.2, 0.11], [0.26, 0.22, 0.16], [0.13, 0.07, 0.17]];

const edgeBand = (px, py, pz, nx, ny) => (ny > 0.5 && ny < 0.95 ? 1 : 0);
/** Carve parts [[geo, col | fn, k?]] for prop art (foundryProps.js `ink`). */
function ink(parts, H = 3, ao0 = 0.55) {
  for (const [g, col, k = 1] of parts) {
    carve(g, { col: typeof col === 'function' ? col : facetCol(col, k), ao: (px, py) => ao0 + (1 - ao0) * Math.min(1, Math.max(0, py) / H), edge: edgeBand });
  }
  return parts.map((p) => p[0]);
}
const lit = (nx, ny, nz) => 0.8 + 0.2 * (Math.abs(nx) * 0.9 + ny * 1.1 + Math.abs(nz) * 0.75);
/** A disc standing on its edge (its axis along local z), centred on (x, y, z). */
function disc(r, t, x, y, z, sides = 10) {
  const g = prep(new THREE.CylinderGeometry(r, r, t, sides, 1));
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
const rubble = (br, x, z, r, col, h = 0.3) => ({ geos: buildRubble(br, x, z, r, { col, h }), r: 0 });

// ---------------------------------------------------------------- THE NAVE OF GLASS
function pew(x, z, len) {
  const parts = [
    [bx(len, 0.07, 0.4, 0, 0.42, 0), COL.wood, 1.15],
    [bx(len, 0.55, 0.06, 0, 0.44, 0.2), COL.wood],
    [bx(0.07, 0.98, 0.5, -len / 2 + 0.035, 0, 0), COL.woodDark, 1.1],
    [bx(0.07, 0.98, 0.5, len / 2 - 0.035, 0, 0), COL.woodDark, 1.1],
    [bx(len - 0.14, 0.3, 0.05, 0, 0.1, -0.18), COL.woodDark],
  ];
  return place(ink(parts, 1, 0.6), x, z);
}
function pillar(x, z, h) {
  const parts = [
    [bx(1.1, 0.35, 1.1), COL.stoneDark, 1.1], [cy(0.44, 0.4, 0.3, 0, 0.35, 0, 8), COL.stone, 1.1], [cy(0.36, 0.32, h - 1.3, 0, 0.65, 0, 8), COL.stone],
    [cy(0.34, 0.54, 0.4, 0, h - 0.65, 0, 8), COL.stone, 1.15], [bx(1.15, 0.25, 1.15, 0, h - 0.25, 0), COL.stoneDark, 1.15],
  ];
  return place(ink(parts, h, 0.45), x, z);
}
/** A lancet window w wide, h tall: a stone frame, panes of coloured glass (bright: lit from behind). */
function glassWindow(rng, x, z, yaw, w = 2.6, h = 7.6) {
  const parts = [
    [bx(0.24, h, 0.32, -w / 2 - 0.12, 0, 0), COL.stoneDark, 1.1], [bx(0.24, h, 0.32, w / 2 + 0.12, 0, 0), COL.stoneDark, 1.1],
    [bx(w + 0.48, 1.0, 0.36, 0, 0, 0), COL.stoneDark], [bx(w + 0.48, 0.3, 0.32, 0, h, 0), COL.stoneDark, 1.1],
  ];
  const cols = 5, cw = w / cols, y0 = 1.0, rows = 12, ch = (h - y0) / rows, shift = Math.floor(rng() * 6);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const top = rows - 1 - j, edge = Math.min(i, cols - 1 - i);
      const px = -w / 2 + (i + 0.5) * cw, py = y0 + j * ch;
      if ((top === 0 && edge < 2) || (top === 1 && edge < 1)) {
        parts.push([bx(cw, ch, 0.3, px, py, 0), COL.stoneDark]);
        continue;
      }
      // a figure down the middle (gold and white), the field round it in bands of blue, red and green
      const c = edge === 2 && j > 2 && j < 9 ? GLASS[j % 3 === 0 ? 5 : 2] : GLASS[(i * 2 + j + shift + (hash2(i + x, j + z) < 0.2 ? 3 : 0)) % 5];
      parts.push([bx(cw - 0.05, ch - 0.05, 0.05, px, py + 0.025, 0), c, 2.1 + 0.5 * hash2(i * 3.1 + z, j * 1.7 + x)]);
    }
  }
  return place(ink(parts, h, 0.8), x, z, yaw);
}
function organRank(x, z, k, n) {
  // (the pipes rise toward the middle of the organ)
  const mid = 1 - Math.abs(k - (n - 1) / 2) / ((n - 1) / 2);
  const parts = [[bx(1.5, 1.7, 0.9), COL.woodDark, 1.1], [bx(1.56, 0.12, 0.96, 0, 1.7, 0), COL.wood, 1.2]];
  for (let i = 0; i < 5; i++) {
    const h = 2.4 + 3.8 * mid + 0.9 * Math.sin(i * 1.3 + k);
    parts.push([cy(0.11, 0.11, h, -0.56 + i * 0.28, 1.82, 0.1, 7), COL.brass, 1.2 + 0.3 * (i % 2)], [bx(0.16, 0.1, 0.06, -0.56 + i * 0.28, 2.3, 0.2), COL.woodDark]);
  }
  return place(ink(parts, 4, 0.55), x, z);
}

function nave({ piece, pr, br }) {
  // the pews: two blocks either side of the aisle (7 m wide), a cross aisle at the middle
  for (let z = -8; z <= 12.01; z += 2) {
    if (Math.abs(z - 2) < 0.5) continue;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const x = side * (4.4 + k * 1.7);
        piece('pew', x, z, 0.8, pew(x, z, 1.55), { cr: 0.5, ctag: 'trunk', mat: 'wood', hp: 0.5, weight: 0.5, topples: false, cover: false, wreck: false, broken: rubble(br, x, z, 0.5, COL.woodDark, 0.16) });
      }
    }
  }
  for (const x of [-11.6, 11.6]) {
    for (const z of [-12, -6, 0, 6, 12]) {
      piece('pillar', x, z, 0.55, pillar(x, z, 9), { cr: 0.5, mat: 'stone', hp: 2.6, weight: 2.2, topples: true, cover: true, fallT: 1.3, broken: { geos: pillar(x, z, range(br, 1.1, 1.8)), r: 0.45 } });
    }
  }
  for (const x of [-14.5, 14.5]) {
    for (const z of [-9, -3, 3, 9]) {
      piece('window', x, z, 1.5, glassWindow(pr, x, z, Math.PI / 2), { cr: 0, mat: 'stone', hp: 0.45, weight: 0.6, topples: false, cover: false, wreck: false, broken: rubble(br, x, z, 1.0, COL.stoneDark, 0.5) });
    }
  }
  for (const x of [-9.2, -5.6, 5.6, 9.2]) {
    piece('window', x, -14.6, 1.5, glassWindow(pr, x, -14.6, 0), { cr: 0, mat: 'stone', hp: 0.45, weight: 0.6, topples: false, cover: false, wreck: false, broken: rubble(br, x, -14.6, 1.0, COL.stoneDark, 0.5) });
  }
  const n = 5;
  for (let k = 0; k < n; k++) {
    const x = -3.2 + k * 1.6;
    piece('organ', x, -14.2, 0.85, organRank(x, -14.2, k, n), { cr: 0.7, mat: 'metal', hp: 1.1, weight: 1.4, topples: true, cover: true, fallT: 0.9, broken: rubble(br, x, -14.2, 0.7, COL.woodDark, 0.5) });
  }
  // the altar he kneels before, two candle stands
  piece('altar', 0, -12.7, 1.3, place(ink([[bx(2.6, 0.95, 0.9), COL.stone, 1.1], [bx(2.8, 0.1, 1.0, 0, 0.95, 0), COL.cloth, 1.3], [bx(0.5, 0.5, 0.06, 0, 1.05, -0.2), COL.gilt, 1.5]], 1.2, 0.6), 0, -12.7), { cr: 1.0, mat: 'stone', hp: 1.6, weight: 1.6, topples: false, cover: true, wreck: false, broken: rubble(br, 0, -12.7, 1.0, COL.stone, 0.35) });
  for (const x of [-2.4, 2.4]) {
    piece('candles', x, -12.4, 0.35, place(ink([[cy(0.2, 0.06, 0.16), COL.brass], [cy(0.035, 0.035, 1.4, 0, 0.16, 0, 6), COL.brass, 1.2], [bx(0.5, 0.05, 0.08, 0, 1.5, 0), COL.brass, 1.3], [bx(0.05, 0.22, 0.05, -0.2, 1.55, 0), COL.paper, 2.4], [bx(0.05, 0.3, 0.05, 0, 1.55, 0), COL.paper, 2.4], [bx(0.05, 0.22, 0.05, 0.2, 1.55, 0), COL.paper, 2.4]], 1.8, 0.6), x, -12.4), { cr: 0, mat: 'metal', hp: 0.3, weight: 0.4, topples: true, cover: false, fallT: 0.5, stub: false, wreck: false });
  }
}

// ---------------------------------------------------------------- THE HALL OF TEN THOUSAND SAINTS
function saint(rng, x, z, yaw, tone, headless) {
  const s = range(rng, 0.94, 1.08), y1 = 0.26 + 1.15 * s;
  const parts = [
    [bx(0.62, 0.26, 0.62), COL.plinth, 1.1], [cy(0.3, 0.19, 1.15 * s, 0, 0.26, 0, 7), tone],
    [bx(0.54, 0.3, 0.27, 0, y1 - 0.1, 0), tone, 1.12], [bx(0.15, 0.3, 0.18, 0, y1 - 0.26, 0.2), tone, 1.2],
  ];
  if (!headless) parts.push([cy(0.11, 0.1, 0.26, 0, y1 + 0.2, 0, 6), tone, 1.25], [disc(0.23, 0.03, 0, y1 + 0.36, -0.1), COL.gilt, 1.5]);
  return place(ink(parts, 2, 0.5), x, z, yaw);
}
function colossus(x, z) {
  const parts = [
    [bx(3.2, 0.9, 3.2), COL.plinth, 1.15], [cy(1.35, 0.85, 4.6, 0, 0.9, 0, 9), COL.clay, 0.95], [bx(2.5, 1.5, 1.25, 0, 5.3, 0), COL.clay, 1.05],
    [cy(0.5, 0.46, 1.15, 0, 6.85, 0, 8), COL.clayPale, 1.15], [disc(1.15, 0.1, 0, 7.5, -0.42, 14), COL.gilt, 1.5],
    // the arms raised and open (the benediction)
    [rod([-1.15, 6.4, 0.1], [-2.2, 7.7, 0.6], 0.24, 7), COL.clay, 1.05], [rod([1.15, 6.4, 0.1], [2.2, 7.7, 0.6], 0.24, 7), COL.clay, 1.05],
    [bx(0.4, 0.55, 0.14, -2.3, 7.6, 0.66), COL.clayPale, 1.2], [bx(0.4, 0.55, 0.14, 2.3, 7.6, 0.66), COL.clayPale, 1.2],
  ];
  return place(ink(parts, 8, 0.4), x, z);
}

function saints({ piece, pr, br }) {
  for (let iz = -6; iz <= 6; iz++) {
    for (let ix = -6; ix <= 6; ix++) {
      const x = ix * 2, z = iz * 2;
      if (Math.abs(ix) <= 1 || iz === 0) continue; // the aisle down the middle, the cross aisle
      if (z < -9 && Math.abs(x) < 5) continue; // his place before the colossus
      const tone = mul(pr() < 0.3 ? COL.clayPale : COL.clay, range(pr, 0.8, 1.2));
      const headless = pr() < 0.1;
      const jx = x + range(pr, -0.12, 0.12), jz = z + range(pr, -0.12, 0.12);
      piece('saint', jx, jz, 0.36, saint(pr, jx, jz, range(pr, -0.12, 0.12), tone, headless), { cr: 0.3, mat: 'stone', hp: 0.6, weight: 0.8, topples: true, cover: true, fallT: 0.6, wreck: true, broken: rubble(br, jx, jz, 0.34, mul(tone, 0.9), range(br, 0.2, 0.34)) });
    }
  }
  piece('colossus', 0, -14.0, 1.7, colossus(0, -14.0), { cr: 1.6, mat: 'stone', hp: 4.5, weight: 3, topples: true, cover: true, fallT: 1.6, fallOff: 0.4, blocks: 3, wreck: true, broken: rubble(br, 0, -14.0, 1.6, COL.clay, 1.1) });
  for (const [x, z] of [[-13.6, 13.6], [13.6, 13.6], [-13.6, -13.6], [13.6, -13.6]]) {
    piece('brazier', x, z, 0.5, place(ink([[cy(0.12, 0.3, 0.9, 0, 0, 0, 6), COL.brass], [cy(0.5, 0.34, 0.3, 0, 0.9, 0, 8), COL.brass, 1.3], [cy(0.3, 0.1, 0.14, 0, 1.2, 0, 6), COL.gilt, 2.6]], 1.4, 0.6), x, z), { cr: 0.4, mat: 'metal', hp: 0.6, weight: 0.8, topples: true, cover: false, fallT: 0.6, stub: false, wreck: false });
  }
}

// ---------------------------------------------------------------- THE BURNING SCRIPTORIUM
function shelf(rng, x, z, yaw, len = 2.0, h = 3.4) {
  const d = 0.48;
  const parts = [
    [bx(0.07, h, d, -len / 2 + 0.035, 0, 0), COL.woodDark, 1.1], [bx(0.07, h, d, len / 2 - 0.035, 0, 0), COL.woodDark, 1.1],
    [bx(len, 0.09, d + 0.06, 0, h - 0.09, 0), COL.wood, 1.2], [bx(len, 0.14, d, 0, 0, 0), COL.woodDark], [bx(len - 0.1, h - 0.24, 0.04, 0, 0.14, 0), COL.woodDark, 0.8],
  ];
  const levels = 5, lh = (h - 0.3) / levels;
  for (let l = 0; l < levels; l++) {
    const y = 0.14 + l * lh, seed = Math.floor(rng() * 97);
    parts.push([bx(len - 0.14, 0.04, d - 0.04, 0, y + lh - 0.05, 0), COL.wood]);
    // the books: one run each face, striped along the shelf into spines of their own colour and height
    const spines = (px, py, pz, nx, ny, nz) => {
      const k = Math.floor(px * 11 + 40) + seed;
      return mul(BOOKS[k % BOOKS.length], (0.8 + 0.7 * hash2(k * 1.3, seed)) * lit(nx, ny, nz));
    };
    const bh = lh * range(rng, 0.62, 0.8);
    parts.push([bx(len - 0.18, bh, 0.17, 0, y, 0.14), spines], [bx(len - 0.18, bh * range(rng, 0.8, 1), 0.17, 0, y, -0.14), spines]);
  }
  return place(ink(parts, h, 0.5), x, z, yaw);
}
function desk(rng, x, z, yaw) {
  const parts = [
    [bx(1.3, 0.07, 0.7, 0, 0.78, 0), COL.wood, 1.2], [bx(0.08, 0.78, 0.6, -0.56, 0, 0), COL.woodDark], [bx(0.08, 0.78, 0.6, 0.56, 0, 0), COL.woodDark],
    [bx(0.5, 0.05, 0.36, -0.2, 0.85, 0), COL.paper, 2.0], [bx(0.3, 0.2, 0.24, 0.36, 0.85, 0.1), BOOKS[Math.floor(rng() * BOOKS.length)], 1.3], [cy(0.04, 0.04, 0.26, 0.3, 0.85, -0.2, 5), COL.paper, 2.4],
  ];
  return place(ink(parts, 1, 0.6), x, z, yaw);
}
function scrollPile(rng, x, z) {
  const parts = [];
  for (let k = 0; k < 7; k++) parts.push([bx(0.5 + 0.3 * rng(), 0.1, 0.12, range(rng, -0.25, 0.25), 0.02 + (k >> 1) * 0.11, range(rng, -0.25, 0.25), rng() * 3), COL.paper, 1.5 + rng()]);
  return place(ink(parts, 0.6, 0.7), x, z);
}

function script({ piece, pr, br }) {
  // six rows of shelves running north-south: corridors seen down their length from the south camera, a wide lane in the middle
  for (const x of [-12.2, -8.6, -5, 5, 8.6, 12.2]) {
    for (let z = -11; z <= 11.01; z += 2.05) {
      if (Math.abs(z - 0.3) < 1.0) continue; // the cross lane
      piece('shelf', x, z, 1.02, shelf(pr, x, z, Math.PI / 2), { cr: 0.55, ctag: 'trunk', mat: 'wood', hp: 0.9, weight: 1.3, topples: true, cover: true, fallT: 0.9, wreck: true, broken: rubble(br, x, z, 0.7, COL.woodDark, 0.3) });
    }
  }
  // the end wall of shelves behind his place
  for (let x = -9.2; x <= 9.21; x += 2.05) {
    if (Math.abs(x) < 1.5) continue;
    piece('shelf', x, -14.3, 1.02, shelf(pr, x, -14.3, 0, 2.0, 4.4), { cr: 0.55, ctag: 'trunk', mat: 'wood', hp: 0.9, weight: 1.4, topples: true, cover: true, fallT: 1.0, wreck: true, broken: rubble(br, x, -14.3, 0.7, COL.woodDark, 0.3) });
  }
  [[-1.9, -6, 0.2], [1.9, -3, -0.15], [-1.9, 3.5, 0.1], [1.9, 6.5, -0.2], [-1.9, 10, 0.05]].forEach(([x, z, yaw]) => {
    piece('desk', x, z, 0.72, desk(pr, x, z, yaw + Math.PI / 2), { cr: 0.5, ctag: 'trunk', mat: 'wood', hp: 0.4, weight: 0.5, topples: false, cover: false, wreck: false, broken: rubble(br, x, z, 0.5, COL.woodDark, 0.15) });
  });
  for (const [x, z] of [[-6.8, -9], [6.9, -4.6], [-10.4, 4], [10.3, 9.2], [-3.4, 12], [3.2, -11], [6.7, 6.2], [-6.9, -1.4]]) {
    piece('scrolls', x, z, 0.45, scrollPile(pr, x, z), { cr: 0, mat: 'wood', hp: 0.15, weight: 0.2, topples: false, cover: false, stub: false, wreck: false });
  }
  // the great lectern he kneels before
  piece('lectern', 0, -12.9, 0.8, place(ink([[bx(1.3, 0.3, 1.0), COL.woodDark, 1.1], [cy(0.2, 0.14, 1.1, 0, 0.3, 0, 6), COL.wood], [bx(1.5, 0.08, 0.9, 0, 1.4, 0), COL.wood, 1.2], [bx(1.2, 0.07, 0.7, 0, 1.48, 0), COL.paper, 2.2]], 1.6, 0.6), 0, -12.9), { cr: 0.6, ctag: 'trunk', mat: 'wood', hp: 0.6, weight: 0.8, topples: true, cover: false, fallT: 0.6, wreck: false, broken: rubble(br, 0, -12.9, 0.6, COL.woodDark, 0.25) });
}

const STAGES = { nave, saints, script };
export const STAGE_PROTOS = Object.freeze(Object.keys(STAGES));
/** The switch (`?fsStage=`), '' when off or unknown. */
export function stageProtoOf() {
  let v = '';
  try {
    v = new URLSearchParams(globalThis.location?.search ?? '').get('fsStage') ?? '';
  } catch { /* headless */ }
  return STAGES[v] ? v : '';
}
/** Dress the casting floor as stage `kind` (lastFoundry.js's `piece`, its prop and rubble streams). */
export function buildStageProto(kind, ctx) {
  STAGES[kind]?.(ctx);
}
