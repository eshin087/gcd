import * as THREE from 'three';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { batchRigid } from '../../../render/rigidBatch.js';
import { BODY, DIM, REST } from '../../player/heroDims.js';
import { foldLines, gridGeometry, lerp, limb, mergeGeometries, place, shellGeometry, sub, swordFingers } from '../../player/heroGeo.js';
import { HAT_RINGS } from './gear.js';
import { CLIP } from './moves.js';

// HIS SKIN WHERE IT WAS TORN (`?anatomy=`, ADR-boss-anatomy): the same clothes, the same sizes and colours, whole. Seen close by:
//
//   hat, robe, sleeve   a slit of 8 mm ran down the front of each (a shell is left open by a hair where it closes): sewn
//   knees, right elbow  two balls of one size in one place, their faces through each other: a star of spikes. One lies inside now
//   left elbow          the sleeve began in the air beside the joint: it begins inside the elbow
//   feet                a lens the shin's cut end stood on: a cloth shoe with a sole, a heel, a toe and an instep, the ankle in it
//   free wrist          its end stood out through the back of the hand when that is bent: round, on its joint
//   free hand           a paddle, five fingers of one length: the sword fingers his guard is built round (jian jue); shut when it takes
//                       the hilt; hanging open when he is hurt, sits or salutes
//
// He is printed from one batch that copied every mesh's points when it was built (render/rigidBatch.js): it is built again as the
// switch is thrown, and the hand's three shapes are three meshes in it, one of them shown. The draw calls stay as they are.

const TAU = Math.PI * 2, HK = BODY.hand;
const [, ua1] = BODY.upperArm, [fa0, fa1] = BODY.foreArm, [, th1] = BODY.thigh, [sh0, sh1] = BODY.shin;

/** Everything three.js makes draws a name from Math.random, and the fight rolls on it: made on a stream of its own. */
function quietly(fn) {
  const r = Math.random;
  let s = 0x5e77a1;
  Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = r;
  }
}

/** A shell closed all the way round, its two edges at his front one edge (their normals one, so no seam is shaded). */
function closed(rings, o) {
  const g = shellGeometry(rings, { ...o, arc: [0, TAU] }), n = g.attributes.normal, w = o.cols + 1;
  for (let i = 0; i < n.count; i += w) {
    const j = i + o.cols, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
    n.setXYZ(j, x / l, y / l, z / l);
  }
  return g;
}

// ---- gear.js's own pieces, whole
const hat = () => foldLines(closed(HAT_RINGS.map((r) => ({ ...r, gap: 0, cz: -0.01 })), { sub: 2, cols: 32 }), (x, y) => 0.5 + 0.55 * Math.sin((y - 0.19) * 170));
function robe() {
  const y = (h) => h - REST.spine, S = BODY.shell, top = S[S.length - 1];
  const rings = [...S, { y: top.y + 0.02, rx: 0.06, rz: 0.058 }].map((r) => ({ ...r, rx: r.rx + 0.006, rz: r.rz + 0.006, gap: 0, y: y(r.y) }));
  return foldLines(closed(rings, { sub: 3, cols: 28 }), (px, py, pz) => (pz > 0 ? 0.5 + 10 * (px - 0.03 + (y(1.5) - py) * 0.6) : 0));
}
const elbow = () => sub(limb({ length: 0.09, r0: ua1 - 0.006, r1: fa0 + 0.01 }), 1);
const sleeve = () => foldLines(closed([
  { y: -DIM.foreArm + 0.06, rx: fa0 + 0.034, rz: fa0 + 0.03 },
  { y: -0.16, rx: fa0 + 0.026, rz: fa0 + 0.023 },
  { y: -0.1, rx: fa0 + 0.016, rz: fa0 + 0.015 },
  { y: -0.045, rx: fa0 + 0.009, rz: fa0 + 0.009 },
  { y: 0.012, rx: ua1 - 0.012, rz: ua1 - 0.012 },
], { sub: 2, cols: 14 }), (x, y, z) => 0.5 + 0.6 * Math.sin(Math.atan2(x, z) * 4 + y * 6));
const knee = () => sub(limb({ length: 0.12, r0: th1 + 0.001, r1: sh0 + 0.012 }), 1);
/** The wraps, the last of them drawn in to the ankle, and the ankle: a ball on its joint, so no turn of the foot opens it. */
function wraps() {
  const n = 6, y0 = -0.11, y1 = -DIM.shin + 0.05, h = (y0 - y1) / (n - 1), out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = lerp(y0, y1, t), r = lerp(sh0, sh1, t) + 0.004, last = i === n - 1;
    out.push(sub(limb({ length: last ? 0.05 : h + 0.014, r0: r + 0.003, r1: last ? 0.045 : r, radial: 10, rings: 2, capSegs: last ? 2 : 1 }).translate(0, y + 0.007, 0), i & 1));
  }
  out.push(sub(ellipsoidGeometry(0.045, 0.045, 0.047, { widthSegs: 10, heightSegs: 6 }).translate(0, -DIM.shin, 0), 1));
  return mergeGeometries(out);
}

/** Its outline from the heel to the toes (foot space, m): [z, half its width, the sole, the top]. */
const SHOE = [
  [-0.0867, 0, -0.038, -0.038], [-0.08, 0.021, -0.055, -0.012], [-0.066, 0.034, -0.062, 0.008], [-0.045, 0.042, -0.063, 0.02], [-0.01, 0.046, -0.063, 0.028], [0.03, 0.046, -0.063, 0.02],
  [0.065, 0.048, -0.063, -0.001], [0.1, 0.0515, -0.063, -0.017], [0.13, 0.048, -0.062, -0.026], [0.158, 0.037, -0.056, -0.032], [0.178, 0.023, -0.049, -0.035], [0.1907, 0, -0.04, -0.04],
];
/** A cloth shoe: a flat sole, widest low down and at the ball, a round heel, the toes a little up. */
function shoe() {
  const N = SHOE.length - 1, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  return sub(gridGeometry(14, N, (s, t, o) => {
    const [z, w, lo, hi] = SHOE[Math.round(t * N)], a = s * TAU, c = Math.cos(a), k = Math.sin(a), mid = lo + 0.36 * (hi - lo);
    o[0] = w * (k < 0 ? pw(c, 0.55) : pw(c, 0.92));
    o[1] = k < 0 ? mid + (mid - lo) * pw(k, 0.6) : mid + (hi - mid) * k;
    o[2] = z;
    o[3] = (a - Math.PI) * 0.05;
    o[4] = z;
  }), 0);
}

/** The bare wrist: round on its joint (it ended in a point 6 cm on, out through the back of a bent hand). */
const wrist = () => mergeGeometries([
  limb({ length: 0.055, r0: fa1 - 0.006, r1: fa1 - 0.012, radial: 8, rings: 2, capSegs: 1 }).translate(0, -DIM.foreArm + 0.085, 0),
  ellipsoidGeometry(0.029, 0.036, 0.034, { widthSegs: 8, heightSegs: 6 }).translate(0, -DIM.foreArm + 0.03, 0),
]);
/** The jian jue in the wrist's space, and the same hand shut on the hilt. */
function fingers() {
  const H = swordFingers(1, HK, BODY.fingerEx);
  return mergeGeometries([H.palm, H.fingers, H.curled, H.thumb]);
}
function fist() {
  const k = HK, out = [ellipsoidGeometry(0.026 * k, 0.045 * k, 0.041 * k, { widthSegs: 10, heightSegs: 6 }).translate(0.002 * k, -0.038 * k, 0)];
  [0.03, 0.0105, -0.0095, -0.028].forEach((z, i) => {
    out.push(sub(ellipsoidGeometry(0.023 * k, 0.018 * k, 0.0112 * k, { widthSegs: 8, heightSegs: 5 }).translate(-0.005 * k, -0.074 * k, z * k), i & 1));
    out.push(sub(ellipsoidGeometry(0.0125 * k, 0.021 * k, 0.0106 * k, { widthSegs: 6, heightSegs: 5 }).translate(-0.027 * k, -0.057 * k, z * k), i & 1));
  });
  out.push(sub(place(ellipsoidGeometry(0.0125 * k, 0.026 * k, 0.013 * k, { widthSegs: 6, heightSegs: 5 }), -0.024 * k, -0.046 * k, 0.034 * k, 0.8, 0, -0.35), 1));
  return mergeGeometries(out);
}

/** The hand's three shapes on its wrist, one of them shown. */
function shapes(open) {
  const H = { as: 'open', open, fingers: new THREE.Mesh(fingers(), open.material), fist: new THREE.Mesh(fist(), open.material) };
  for (const m of [H.fingers, H.fist]) {
    m.position.copy(open.position);
    m.quaternion.copy(open.quaternion);
    m.scale.copy(open.scale);
    m.castShadow = open.castShadow;
    m.receiveShadow = open.receiveShadow;
    m.renderOrder = open.renderOrder;
    m.layers.mask = open.layers.mask;
    m.visible = false;
    open.parent.add(m);
  }
  return H;
}

// ---------------------------------------------------------------- on him
const own = (joint, mat) => joint?.children.find((m) => m.isMesh && m.material === mat && m.geometry && !m.userData.dress);
function build(d) {
  const { rig } = d, M = rig.materials, { arms: { L, R }, legs } = rig;
  return quietly(() => {
    const h = hat(), s = sleeve(), pairs = [
      [own(rig.head, M.leather), h], [own(rig.head, M.lining), h], [own(rig.spine, M.coat), robe()],
      [own(R.fore, M.coat), elbow()], [own(L.fore, M.coat), s], [own(L.fore, M.lining), s], [own(L.fore, M.skin), wrist()],
    ];
    const k = knee(), w = wraps(), f = shoe();
    for (const g of [legs.R, legs.L]) pairs.push([own(g.shin, M.pants), k], [own(g.shin, M.hem), w], [own(g.foot, M.shirt), f]);
    const hand = own(L.wrist ?? L.fore, M.skin);
    return {
      on: false,
      pairs: pairs.filter(([m]) => m).map(([mesh, now]) => ({ mesh, was: mesh.geometry, now })),
      hand: hand && L.wrist ? shapes(hand) : null,
    };
  });
}

const OPEN = new Set(['stagger', 'recoil', 'reeling', 'trampled', 'broken', 'executed', 'death', 'meditate', 'intro'].map((k) => CLIP[k]).filter(Boolean));
/** What his free hand does, by where it is: on the hilt it is shut (it lets go a little later than it takes it). */
function shape(d, H) {
  const w = d.rig.arms.L.wrist.matrixWorld.elements, b = d.rig.sword.matrixWorld.elements, S = Math.hypot(b[8], b[9], b[10]) || 1;
  // (the hand's middle, 7 cm down the wrist's -Y, against the hilt: the sword's Z from the pommel to the guard)
  const r = 0.07 * HK, x = w[12] - w[4] * r - b[12], y = w[13] - w[5] * r - b[13], z = w[14] - w[6] * r - b[14];
  const at = (x * b[8] + y * b[9] + z * b[10]) / (S * S), on = at < -0.16 ? -0.16 : at > 0.06 ? 0.06 : at;
  const off = Math.hypot(x - on * b[8], y - on * b[9], z - on * b[10]) / S;
  if (off < (H.as === 'fist' ? 0.085 : 0.055)) return 'fist';
  return OPEN.has(d.brain?.clip) ? 'open' : 'fingers';
}

/** He is drawn (disciple.js _drawnPoints, stepBegin): `on`, his mended skin is on him; else what he was built with. */
export function drawnSkin(d, on) {
  const S = (d._skin ??= on ? build(d) : null);
  if (!S) return;
  if (S.on !== on) {
    S.on = on;
    quietly(() => {
      for (const p of S.pairs) p.mesh.geometry = on ? p.now : p.was;
      d.batch?.dispose();
      d.batch = batchRigid(d.game.U, d.object3d);
    });
  }
  const H = S.hand;
  if (!H) return;
  const as = on ? shape(d, H) : 'open';
  if (as === H.as) return;
  H[H.as].visible = false;
  H[(H.as = as)].visible = true;
}
