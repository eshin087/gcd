import * as THREE from 'three';
import { createSurfaceGlyphMaterial, FLAG } from '../../../render/materials.js';
import { cylindricalGUV } from '../../../render/glyphGeometry.js';

// The Hauler's parts (a PROTOTYPE, ADR-hauler-proto): hard-surface pieces for a robot that folds into a
// truck. Every piece is a rigid, flat-faceted prism (a chamfered box, a wedge, an octagon) with the
// `aGUV` attribute the surface-glyph materials read, drawn through the wyrm's art path (FLAG.ART; STYLE.md
// "The house style": a creature or a character). The chamfers are what make it read as machined metal
// in letters: every bevel is a thin face of its own that catches the key light as a bright rim.

/** Per triangle: a planar glyph mapping on the face's dominant axis (metres, glyphs point up / along). */
function faceGUV(g) {
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? a : k === 1 ? b : c;
      let u, v;
      if (ay >= ax && ay >= az) (u = p.x), (v = p.z);
      else if (ax >= az) (u = p.z), (v = p.y);
      else (u = p.x), (v = p.y);
      uv[(i + k) * 2] = u;
      uv[(i + k) * 2 + 1] = v;
    }
  }
  g.setAttribute('aGUV', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Flat facets: one normal per triangle (the house style's tones), no uv. */
export function finish(g) {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.attributes.uv) n.deleteAttribute('uv');
  if (n.attributes.uv2) n.deleteAttribute('uv2');
  n.computeVertexNormals();
  return faceGUV(n);
}

/**
 * A prism: the 2D outline `pts` ([[x, y], ...], counter-clockwise) extruded `depth` along local Z,
 * centred on z = 0, its edges chamfered `bevel` m (the outline is the outer edge).
 */
export function prism(pts, depth, bevel = 0.06) {
  const b = Math.max(0, Math.min(bevel, depth * 0.3));
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - 2 * b), steps: 1, curveSegments: 1,
    bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1,
  });
  g.translate(0, 0, -Math.max(0.01, depth - 2 * b) / 2);
  return g;
}

/** A rectangle w x h with its four corners cut `cut` m (0 = square): an octagon-ish plate outline. */
export function rectPts(w, h, cut = 0, cx = 0, cy = 0) {
  const x = w / 2, y = h / 2, c = Math.min(cut, x * 0.9, y * 0.9);
  if (c <= 0) return [[cx - x, cy - y], [cx + x, cy - y], [cx + x, cy + y], [cx - x, cy + y]];
  return [
    [cx - x + c, cy - y], [cx + x - c, cy - y], [cx + x, cy - y + c], [cx + x, cy + y - c],
    [cx + x - c, cy + y], [cx - x + c, cy + y], [cx - x, cy + y - c], [cx - x, cy - y + c],
  ];
}

/**
 * A chamfered box w (x) x h (y) x d (z). `cut`: the corners of its front outline (x-y) cut;
 * `side`: build the outline in the side plane instead (z-y, extruded along x) with those corners cut.
 * `top`: the top face shrunk to that share of its depth toward the back (a wedge: 1 = a box).
 */
export function box(w, h, d, { bevel = 0.06, cut = 0, side = false, top = 1, at = [0, 0, 0] } = {}) {
  let g;
  if (side) {
    // outline in (z, y): the profile seen from the side; extruded along x
    const z = d / 2, y = h / 2, c = Math.min(cut, z * 0.9, y * 0.9);
    const zt = -z + d * top; // the top's front edge (a wedge leans back)
    const pts = c > 0
      ? [[-z, -y + c], [-z + c, -y], [z - c, -y], [z, -y + c], [zt, y - c], [zt - c, y], [-z + c, y], [-z, y - c]]
      : [[-z, -y], [z, -y], [zt, y], [-z, y]];
    g = prism(pts.map(([pz, py]) => [-pz, py]), w, bevel);
    g.rotateY(Math.PI / 2); // outline x -> -z, extrusion z -> x
  } else {
    g = prism(rectPts(w, h, cut), d, bevel);
  }
  g.translate(at[0], at[1], at[2]);
  return g;
}

/** A wheel: a tire (radius r, width w) round local X, its hub and five lugs (separate geometries). */
export function wheelParts(r, w) {
  const tire = new THREE.CylinderGeometry(r, r, w, 14, 1, false);
  tire.rotateZ(Math.PI / 2);
  // tread: twelve blocks round the tire (the turn shows in letters only if something on it is uneven)
  const tread = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const t = box(w * 0.92, 0.09, r * 0.34, { bevel: 0.02 });
    t.translate(0, r + 0.02, 0);
    t.rotateX(a);
    tread.push(t);
  }
  const hub = new THREE.CylinderGeometry(r * 0.52, r * 0.6, w * 0.24, 10, 1, false);
  hub.rotateZ(Math.PI / 2);
  const lugs = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const l = box(0.08, r * 0.42, 0.13, { bevel: 0.02 });
    l.translate(0, r * 0.25, 0);
    l.rotateX(a);
    lugs.push(l);
  }
  return { tire, tread, hub, lugs };
}

export function cylinder(r0, r1, h, seg = 10) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false);
  g.rotateX(Math.PI / 2);
  cylindricalGUV(g);
  g.rotateX(-Math.PI / 2);
  return g;
}

// ---- the art sources (render/materials.js wyrmFeatures): a dark machine, light only where it catches
const LIT = { key: [-0.5, 0.9, 1.0], envSat: 0.3, gap: [0.12, 3.5], strokes: 'axis', strokeEdge: 0.32 };
export const HAULER_ART = {
  // gunmetal: the frame, the limbs (dim plates, pale chamfers)
  armor: { ...LIT, ink: [0.13, 0.135, 0.15], light: [1.0, 0.55, 1.5, 0.025] },
  // the hauler's paint: oxide amber, the cab, the shoulders, the shins (its colour, kept low)
  paint: { ...LIT, ink: [0.4, 0.25, 0.055], light: [1.0, 0.55, 1.4, 0.025] },
  // the joints, the frame between the plates, the soles
  dark: { ...LIT, ink: [0.055, 0.055, 0.062], light: [1.0, 0.5, 1.2, 0.018] },
  // steel: the grille, the stacks, the hubs, the bumper (bright only along its edges)
  chrome: { ...LIT, ink: [0.3, 0.3, 0.32], light: [1.0, 0.6, 2.0, 0.03] },
  // the windows: smoked, a bright edge where the light runs along them
  glass: { ...LIT, ink: [0.05, 0.06, 0.07], light: [1.2, 0.9, 2.6, 0.02] },
  tire: { ...LIT, ink: [0.04, 0.04, 0.045], light: [1.0, 0.45, 0.9, 0.015], strokeEdge: 0.4 },
  // the eyes, the visor, the headlamps: a warm white that burns
  lamp: { ink: [1.0, 0.86, 0.58], light: [0.3, 0, 0, 0.12], glow: [0, 1.3], emit: [1.0, 0.74, 0.38] },
  tail: { ink: [0.9, 0.14, 0.05], light: [0.3, 0, 0, 0.1], glow: [0, 1.0], emit: [1.0, 0.16, 0.04] },
  // the jet's nozzles: dark until the engines light, then white-orange
  burn: { ink: [0.95, 0.5, 0.16], light: [0.3, 0, 0, 0.06], glow: [0, 1.4], emit: [1.0, 0.48, 0.12] },
};

/**
 * Its paint (`?haulerPaint=`): the colour of the plates that carry it (cab, shoulders, shins, nose) and of
 * the frame. amber: a work truck's oxide yellow on gunmetal (the first look); crimson: deep red on near-black;
 * steel: pale weathered steel on gunmetal with the lamps the only warm colour.
 */
export const HAULER_PAINTS = {
  amber: {},
  crimson: { paint: { ink: [0.34, 0.035, 0.03] }, armor: { ink: [0.075, 0.075, 0.085] } },
  steel: { paint: { ink: [0.3, 0.31, 0.33] }, armor: { ink: [0.1, 0.1, 0.11] } },
};

/** The materials (one draw call each through the rigid batch). `U`: the shared uniforms. */
export function createHaulerMaterials(U, paint = 'amber') {
  let seed = 91.7;
  const out = {};
  const P = HAULER_PAINTS[paint] ?? HAULER_PAINTS.amber;
  for (const [k, base] of Object.entries(HAULER_ART)) {
    const spec = P[k] ? { ...base, ...P[k] } : base;
    const m = createSurfaceGlyphMaterial(U, { flag: FLAG.ART, wyrm: spec, seed: (seed += 5.3), glowMask: 1, ink: spec.ink, emissive: spec.emit ?? [1, 0.6, 0.3] });
    m.name = `hauler:${k}`;
    out[k] = m;
  }
  return out;
}
