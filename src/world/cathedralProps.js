import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prep, carve, mul } from './forest.js';
import { facetCol } from './landmarks.js';
import { bx, cy as cyl, rod, place } from './foundryProps.js';
import { NV_COL } from './naveProps.js';
import { leadedAt } from './glassArt.js';

// THE CATHEDRAL's own builders (world/cathedralSet.js places them, with the Nave of Glass's; `?fsStage=cathedral`,
// ADR-saint-cathedral): a great window of stained glass (its panes drawn from glassArt.js, the same figure the sun
// throws on the floor) and the vault's ribs over the aisles. Prop art (the house style), non-indexed triangles, placed
// in WORLD space last. No Math.random.

const C = NV_COL;
const edgeBand = (px, py, pz, nx, ny) => (ny > 0.5 && ny < 0.95 ? 1 : 0);
function ink(parts, H = 3, ao0 = 0.55) {
  for (const [g, col, k = 1] of parts) carve(g, { col: typeof col === 'function' ? col : facetCol(col, k), ao: (px, py) => ao0 + (1 - ao0) * Math.min(1, Math.max(0, py) / H), edge: edgeBand });
  return parts.map((p) => p[0]);
}

/**
 * A great window's glass in a wall's opening (local x across, its faces toward +z and -z): panes `pane` m, each the
 * colour of the figure at its middle (glassArt `leadedAt`: a lead's dark where regions meet), lit (the glass glows:
 * prop art's brightness), the gaps between them the leads; the stone mullion and transoms. `frame`: what is
 * left once it breaks (the mullion, the transoms, a few shards). Returns { geos, frame }.
 */
export function buildGlassWindow(rng, x, z, yaw, { w, hs, y0 }, fig, { pane = 0.3, glow = 2.3 } = {}) {
  const a = w / 2, H = hs + a * Math.sqrt(3);
  const cols = Math.max(4, Math.round(w / pane)), cw = w / cols, rows = Math.ceil(H / pane), ch = H / rows;
  const g0 = 0.025;
  const quads = [];
  const c = [0, 0, 0];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const px = -a + (i + 0.5) * cw, py = (j + 0.5) * ch;
      // (local x runs to the right of one looking at it from inside, on either wall: glassLight.js samples alike)
      if (leadedAt(px, py, w, hs, fig, c) < 0) continue;
      const q = prep(new THREE.PlaneGeometry(cw - g0, ch - g0));
      q.translate(px, y0 + py, 0.01);
      quads.push(q);
    }
  }
  const art = (px, py) => {
    // (the pane's middle: its corners are inset from the leads, so the cell they fall in is its own)
    const i = Math.floor((px + a) / cw), j = Math.floor((py - y0) / ch);
    const id = leadedAt(-a + (i + 0.5) * cw, (j + 0.5) * ch, w, hs, fig, c);
    return id < 0 ? [0.02, 0.02, 0.02] : [c[0], c[1], c[2]];
  };
  const glass = quads.length ? mergeGeometries(quads) : null;
  const parts = [];
  if (glass) parts.push([glass, (px, py) => mul(art(px, py), glow)]);
  // (no backing: the dark between the panes is the leads; a backing as big as the window was cut to 0.8 m bricks)
  const stone = [];
  for (const t of [0.34, 0.67]) stone.push([bx(w, 0.09, 0.12, 0, y0 + hs * t, 0), C.stoneDark, 1.1]);
  stone.push([bx(0.1, hs + a * 0.8, 0.12, 0, y0, 0), C.stoneDark, 1.1]);
  const frame = stone.map(([g, col, k]) => [g.clone(), col, k]);
  for (let k = 0; k < 6; k++) frame.push([bx(0.2 + rng() * 0.3, 0.2 + rng() * 0.4, 0.04, (rng() - 0.5) * w * 0.8, y0 + rng() * hs * 0.4, 0.02), mul([0.1, 0.22, 0.78], 1.6), 1.0]);
  return { geos: place(ink([...parts, ...stone], y0 + H, 0.9), x, z, yaw), frame: place(ink(frame, y0 + H, 0.9), x, z, yaw) };
}

/** The vault over a side aisle at a pier (static: it rises out of reach): a pointed transverse arch from the pier's
 *  head (x, z at `y0`) across to the wall `span` m away along `out` (+1 / -1 in x), and two diagonal ribs to the bays
 *  either side. */
export function buildAisleVault(x, z, y0, span, out, bay) {
  const parts = [], rise = span * 0.55, n = 6;
  const arch = (dx1, dz1) => {
    let px = 0, py = y0, pz = 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, qx = dx1 * t, qz = dz1 * t, qy = y0 + rise * Math.sin(t * Math.PI) * 0.9 + (t > 0.5 ? (t - 0.5) * 0.6 : 0);
      parts.push([rod([px, py, pz], [qx, qy, qz], 0.2, 4), C.stoneLit, 1.05]);
      px = qx;
      py = qy;
      pz = qz;
    }
  };
  arch(out * span, 0);
  arch(out * span, bay / 2);
  arch(out * span, -bay / 2);
  // the springer's block on the pier's head
  parts.push([bx(1.4, 0.5, 1.4, 0, y0 - 0.5, 0), C.stone, 1.1]);
  return place(ink(parts, y0 + rise, 0.8), x, z);
}

/**
 * The vault over the nave and its aisles (static: it rises out of every blow's reach, and the fight's cutaway takes
 * it out of the fight's frame): bays `bay` m long from z0 to z1, each span (x0..x1 pairs) a quadripartite vault: four
 * webs from its corners at `ys` to its boss `rise` higher, the diagonal ribs, the transverse arch, a gilt boss. The
 * nave's webs deep blue with gold stars, the aisles' pale. Returns geos.
 */
export function buildVault(spans, z0, z1, bay, ys) {
  const parts = [];
  const star = (px, py, pz, nx, ny, nz) => {
    const sx = Math.floor(px / 0.9 + Math.floor(pz / 0.9) * 0.5), sz = Math.floor(pz / 0.9);
    const gold = ((sx * 7 + sz * 13) % 5 === 0);
    return gold ? [0.5, 0.36, 0.1] : mul([0.05, 0.08, 0.24], 0.9 + 0.2 * Math.sin(px * 1.3 + pz * 0.7));
  };
  const pale = (px, py, pz) => mul([0.24, 0.22, 0.19], 0.85 + 0.2 * Math.sin(px * 0.9 + pz * 1.7));
  for (const [x0, x1, blue] of spans) {
    const rise = (x1 - x0) * 0.32;
    for (let z = z0; z < z1 - 0.1; z += bay) {
      const za = z, zb = Math.min(z1, z + bay), cx = (x0 + x1) / 2, cz = (za + zb) / 2;
      const C4 = [[x0, za], [x1, za], [x1, zb], [x0, zb]];
      const top = [cx, ys + rise, cz];
      for (let k = 0; k < 4; k++) {
        const [ax, az] = C4[k], [bx0, bz0] = C4[(k + 1) % 4];
        const g = new THREE.BufferGeometry();
        // (a web sags a little between its ribs: a mid point on its edge, raised)
        const mx = (ax + bx0) / 2, mz = (az + bz0) / 2;
        const tri = [ax, ys, az, mx, ys + rise * 0.55, mz, ...top, mx, ys + rise * 0.55, mz, bx0, ys, bz0, ...top];
        g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
        parts.push([g, blue ? star : pale]);
        parts.push([rod([ax, ys, az], top, 0.16, 4), [0.3, 0.28, 0.24], 1.1]);
      }
      parts.push([rod([x0, ys, za], [cx, ys + rise * 0.8, za], 0.2, 4), [0.3, 0.28, 0.24], 1.1], [rod([cx, ys + rise * 0.8, za], [x1, ys, za], 0.2, 4), [0.3, 0.28, 0.24], 1.1]);
      parts.push([disc0(0.45, top[0], top[1] - 0.1, top[2]), C.gilt, 1.4]);
    }
  }
  return ink(parts, ys + 6, 1);
}
/** A flat disc facing down at (x, y, z) (a vault's boss). */
function disc0(r, x, y, z) {
  const g = prep(new THREE.CylinderGeometry(r, r * 0.6, 0.3, 8, 1));
  g.translate(x, y, z);
  return g;
}

/** A pier's shaft above its arcade's capital, from y0 to the ceiling at y1 (a core and four shafts, rings every 8 m,
 *  the vault's capital at the top), `scale` x the nave pillar's section. Returns geos. */
export function buildPierShaft(x, z, y0, y1, scale = 1) {
  const parts = [[cyl(0.42 * scale, 0.4 * scale, y1 - y0 - 0.9, 0, y0, 0, 6), [0.15, 0.14, 0.126], 1.0]];
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4;
    parts.push([cyl(0.13 * scale, 0.13 * scale, y1 - y0 - 0.9, Math.cos(a) * 0.44 * scale, y0, Math.sin(a) * 0.44 * scale, 4), C.stoneLit, 1.05]);
  }
  for (let y = y0 + 8; y < y1 - 4; y += 8) parts.push([cyl(0.62 * scale, 0.62 * scale, 0.3, 0, y, 0, 8), C.stone, 1.1]);
  parts.push([cyl(0.46 * scale, 0.7 * scale, 0.9, 0, y1 - 0.9, 0, 8), C.stoneLit, 1.15]);
  return place(ink(parts, y1, 0.6), x, z);
}
/** A plain wall of dressed stone along local x (a bay's upper storey up to the ceiling), from y0 to y1, `len` long, with
 *  a string course at its foot and blind arcading (dark recesses) every `len / 2`. Static scenery. Returns geos. */
export function buildUpperWall(x, z, yaw, len, y0, y1) {
  const parts = [[bx(len, y1 - y0, 0.9, 0, y0, -0.1), [0.15, 0.14, 0.126], 1.0], [bx(len + 0.2, 0.35, 1.1, 0, y0, 0), C.stoneLit, 1.1]];
  for (let y = y0 + 3; y < y1 - 6; y += 9) for (const d of [-len / 4, len / 4]) parts.push([bx(len * 0.3, 6, 0.08, d, y, 0.36), C.stoneDark, 0.5]);
  return place(ink(parts, y1, 0.6), x, z, yaw);
}
