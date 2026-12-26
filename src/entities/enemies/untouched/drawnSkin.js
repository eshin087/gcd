import * as THREE from 'three';
import { batchRigid } from '../../../render/rigidBatch.js';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { BODY, DIM } from '../../player/heroDims.js';
import { foldLines, gridGeometry, limb, mergeGeometries, shellGeometry, sub } from '../../player/heroGeo.js';
import { coatFold, coatRings } from './gear.js';

// HIS CLOTHES WHERE THEY WERE TORN (`?anatomy=`, ADR-boss-anatomy): the same coat, trousers and shoes, the same sizes and colours,
// whole. Seen close by:
//
//   coat            a slit of 8 mm ran down its closed front, and one saw through him: sewn
//   shoulders       the sleeve's cut end stood out through the shoulder's round: it begins inside it
//   elbows, knees   two balls of one size in one place, their faces through each other: a ring of thorns. One lies inside now
//   cuffs           the sleeve ran on over the wrist as a ball round the hand: it ends in a cuff, a wrist comes out of it
//   waist           nothing between the coat's hem and the hips: a hole once a panel swings aside
//   trouser legs    their end was a cone that stood on the shoe: a hem, the ankle in it (a ball on its joint: no turn opens it)
//   shoes           an egg each, heel and toe off the floor: a sole that lies flat, a heel, an instep, a round toe
//
// Only the geometry of the meshes he has changes hands, and his batch (render/rigidBatch.js, which copied them when he was built) is
// built again with it: no draw call more. The soles' row in duelist/soles.js is these shoes'.

const TAU = Math.PI * 2;

/** Everything three.js makes draws a name from Math.random, and the seeded fights roll on that: made on a stream of its own. */
const QUIET = { s: 0x3ac5d7 };
function quietly(fn) {
  const mr = Math.random;
  Math.random = () => (QUIET.s = (Math.imul(QUIET.s, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = mr;
  }
}

/** The two edges of a sheet that goes all the way round are one edge: their normals one, so no seam is shaded. */
function sewn(g, cols) {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i += cols + 1) {
    const j = i + cols, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
    n.setXYZ(j, x / l, y / l, z / l);
  }
  return g;
}
/** A round tube down his limb through [y, r] (`deep`: its depth against its breadth), from its lower end up. */
const tube = (rings, part, cols = 12, deep = 1) => sub(sewn(gridGeometry(cols, rings.length - 1, (s, t, o) => {
  const [y, r] = rings[Math.round(t * (rings.length - 1))], a = s * TAU;
  o[0] = Math.sin(a) * r;
  o[1] = y;
  o[2] = Math.cos(a) * r * deep;
  o[3] = (a - Math.PI) * 0.06;
  o[4] = y;
}), cols), part);

const [ua0, ua1] = BODY.upperArm, [fa0, fa1] = BODY.foreArm, [, th1] = BODY.thigh, [, sh1] = BODY.shin;
const coat = (look) => foldLines(sewn(shellGeometry(coatRings(), { sub: 3, cols: 28, arc: [0, TAU] }), 28), coatFold(look));
const upperArm = (side) => mergeGeometries([
  sub(limb({ length: DIM.upperArm - 0.06, r0: ua0, r1: ua1 + 0.002, bulge: 0.003 }).translate(0, -0.06, 0), 1),
  sub(ellipsoidGeometry(BODY.deltoid[0] - 0.002, BODY.deltoid[1], BODY.deltoid[2] - 0.002, { widthSegs: 12, heightSegs: 8 }).translate(side * 0.006, -0.018, 0), 0),
]);
function foreArm(look) {
  const y = -DIM.foreArm + 0.06, wide = look === 'b' ? 0.014 : 0, r = fa1 + 0.012 + wide;
  return mergeGeometries([
    tube([[y + 0.012, 0.033], [y - 0.002, r - 0.012], [y - 0.003, r - 0.004], [y + 0.003, r - 0.0005], [y + 0.028, r], [y + 0.031, r - 0.006]], 1),
    tube([[y + 0.02, fa1 + 0.0085 + wide], [y + 0.06, fa1 + 0.0105 + wide * 0.8], [-0.1, fa0 + 0.003 + wide * 0.4], [-0.06, fa0 + 0.0025], [-0.03, ua1 - 0.0005], [-0.005, ua1 - 0.007], [0.02, ua1 - 0.022]], 0),
    sub(limb({ length: 0.045, r0: 0.033, r1: 0.028, radial: 8, rings: 1, capSegs: 2 }).translate(0, y + 0.015, 0), 0),
  ]);
}
/** What is seen of a hand in its pocket: the round of it under the cloth, out of the cuff's mouth. */
const pocketed = () => tube([[-0.299, 0.004], [-0.294, 0.02], [-0.28, 0.034], [-0.26, 0.043], [-0.235, 0.048], [-0.2, 0.05], [-0.19, 0.03]], 0, 10);
/** The hips, and the trousers up into the coat: they turn with the hips, the coat with the back, so they reach well past its hem. */
const hips = () => tube([[-0.092, 0.01], [-0.08, 0.062], [-0.055, 0.103], [-0.02, 0.129], [0.02, 0.134], [0.06, 0.131], [0.1, 0.126], [0.135, 0.118], [0.16, 0.098], [0.172, 0.05], [0.174, 0.01]], 0, 16, 0.75);
function lowerLeg() {
  const y = -DIM.shin + 0.031, r = sh1 + 0.007;
  return mergeGeometries([
    tube([[y + 0.012, 0.036], [y - 0.006, r - 0.013], [y - 0.007, r - 0.003], [y - 0.001, r], [y + 0.034, r - 0.0005], [y + 0.037, r - 0.006]], 1),
    tube([[y + 0.02, sh1 + 0.0035], [-0.28, sh1 + 0.0065], [-0.2, th1 - 0.003], [-0.13, th1 - 0.0018], [-0.07, th1 - 0.0035], [-0.03, th1 - 0.0065], [0, th1 - 0.012], [0.025, th1 - 0.03]], 0),
    sub(limb({ length: 0.045, r0: 0.036, r1: 0.034, radial: 8, rings: 1, capSegs: 2 }).translate(0, y + 0.012, 0), 0),
    sub(ellipsoidGeometry(0.035, 0.036, 0.038, { widthSegs: 10, heightSegs: 6 }).translate(0, -DIM.shin, 0), 0),
  ]);
}

/** His shoe from the heel to the toe (its joint's space, m): [z, half its width, the sole, the top]. duelist/soles.js has the same sole. */
const SHOE = [
  [-0.086, 0, -0.04, -0.04], [-0.081, 0.018, -0.055, -0.013], [-0.069, 0.0305, -0.0605, 0.011], [-0.046, 0.0385, -0.061, 0.025], [-0.012, 0.0425, -0.061, 0.03], [0.026, 0.043, -0.0575, 0.02],
  [0.066, 0.0455, -0.0605, 0], [0.104, 0.0505, -0.061, -0.0145], [0.138, 0.049, -0.0605, -0.023], [0.168, 0.041, -0.056, -0.029], [0.19, 0.027, -0.0495, -0.033], [0.204, 0, -0.0405, -0.0405],
];
function shoe() {
  const N = SHOE.length - 1, cols = 14, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  return sub(sewn(gridGeometry(cols, N, (s, t, o) => {
    const [z, w, lo, hi] = SHOE[Math.round(t * N)], a = s * TAU, c = Math.cos(a), k = Math.sin(a), mid = lo + 0.36 * (hi - lo);
    o[0] = w * (k < 0 ? pw(c, 0.55) : pw(c, 0.9));
    o[1] = k < 0 ? mid + (mid - lo) * pw(k, 0.6) : mid + (hi - mid) * k;
    o[2] = z;
    o[3] = (a - Math.PI) * 0.05;
    o[4] = z;
  }), cols), 0);
}

export class DrawnSkin {
  constructor(d) {
    this.d = d;
    this.on = false;
    this.pairs = this.gone = this.bags = null; // [{ mesh, was, now }], the mesh that is not seen with them, his hands in the pockets
  }

  _build() {
    const r = this.d.rig, M = r.materials, look = r.root.userData.dress?.look, of = (joint, mat) => joint?.children.find((m) => m.isMesh && m.material === mat);
    const fore = foreArm(look), leg = lowerLeg(), foot = shoe(), list = [[of(r.spine, M.coat), coat(look)], [of(r.pelvis, M.pants), hips()]];
    for (const [k, side] of [['R', -1], ['L', 1]]) {
      const A = r.arms[k], G = r.legs[k];
      list.push([of(A.upper, M.coat), upperArm(side)], [of(A.fore, M.coat), fore], [of(G.shin, M.pants), leg], [of(G.foot, M.armor), foot]);
    }
    // (a mesh that hangs off its joint: its new points are the joint's)
    this.pairs = list.filter(([m]) => m).map(([mesh, now]) => ({ mesh, was: mesh.geometry, now: mesh.position.lengthSq() > 0 ? now.translate(-mesh.position.x, -mesh.position.y, -mesh.position.z) : now }));
    // (the bare stump of the left wrist, which the sleeve ran over: his hands have a wrist of their own, drawnHands.js)
    this.gone = of(r.arms.L.fore, M.skin) ?? null;
    const bag = pocketed();
    this.bags = ['R', 'L'].map((k) => {
      const as = of(r.arms[k].fore, M.coat), m = new THREE.Mesh(bag, M.coat);
      m.castShadow = as.castShadow;
      m.receiveShadow = as.receiveShadow;
      m.renderOrder = as.renderOrder;
      m.layers.mask = as.layers.mask;
      m.visible = false;
      r.arms[k].fore.add(m);
      return m;
    });
  }

  /** Once a frame (look.js dressUntouched): whole on the drawn body, as he was built on the other. `pocket`: which hand is in its. */
  show(on, pocket) {
    if (this.bags) for (let i = 0; i < 2; i++) this.bags[i].visible = on && !!pocket?.[i];
    if (on === this.on) return;
    this.on = on;
    const d = this.d;
    quietly(() => {
      if (!this.pairs) this._build();
      for (const p of this.pairs) p.mesh.geometry = on ? p.now : p.was;
      if (this.gone) this.gone.visible = !on;
      d.batch?.dispose();
      d.batch = batchRigid(d.game.U, d.object3d);
    });
  }
}
