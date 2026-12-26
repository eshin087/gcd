import * as THREE from 'three';
import { smoothstep } from '../../../core/math.js';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { gridGeometry, mergeGeometries, sub } from '../../player/heroGeo.js';
import { BODY } from '../../player/heroDims.js';
import { anatomy } from '../duelist/anatomy.js';

// HIS SKIN AS HE IS DRAWN (`?anatomy=`; ADR-boss-anatomy). Three things of his were not whole, whatever he did with them: each foot
// was one lens, pointed at both ends, with the boot's shaft stuck in the back of it (no heel, no sole; the shaft came out behind as
// soon as the foot was pointed); and at each knee and elbow two domes of one size lay in each other, so that their facets cut
// through each other and a star of teeth stood on the joint. He has a boot now, as long, as wide and as high as that foot, with a
// sole, a heel and an ankle that closes round the shaft; and the shin and the forearm go in under the thigh and the upper arm.
//
// Second meshes on the same joints, in the same materials: his rig is drawn as one mesh a material (render/rigidBatch.js), which keeps
// the points it was built with, so the old piece is hidden and the new one shown, never the points changed. Built with him
// (wokenOne.js `_setup`, before that) when he is drawn anew, and on the first step it is switched on otherwise.

/** The boot from the heel to the toes (foot space, m): [z, half its width, its sole, its top]. */
const BOOT = [
  [-0.0905, 0, -0.04, -0.04], [-0.083, 0.021, -0.057, -0.014], [-0.068, 0.036, -0.0635, 0.01], [-0.045, 0.046, -0.065, 0.027], [-0.01, 0.051, -0.065, 0.036],
  [0.028, 0.052, -0.065, 0.031], [0.066, 0.0535, -0.065, 0.011], [0.1, 0.055, -0.065, -0.004], [0.133, 0.052, -0.0645, -0.014], [0.16, 0.042, -0.06, -0.022],
  [0.182, 0.027, -0.052, -0.029], [0.195, 0, -0.041, -0.041],
];
const SHAFT = BODY.shin[1] + 0.008; // (how thick the boot's shaft is where it ends: gear.js buildLegs)
const TAU = Math.PI * 2, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/** Its sole flat and its sides steep, the instep round; and the ankle: a ball as thick as the shaft that ends in it, on the joint. */
function boot() {
  const N = BOOT.length - 1;
  const g = gridGeometry(12, N, (s, t, o) => {
    const [z, w, lo, hi] = BOOT[Math.round(t * N)], a = s * TAU, c = Math.cos(a), k = Math.sin(a), mid = lo + 0.36 * (hi - lo);
    o[0] = w * (k < 0 ? pw(c, 0.55) : pw(c, 0.9));
    o[1] = k < 0 ? mid + (mid - lo) * pw(k, 0.55) : mid + (hi - mid) * k;
    o[2] = z;
    o[3] = (a - Math.PI) * 0.055;
    o[4] = z;
  });
  return mergeGeometries([sub(g, 0), sub(ellipsoidGeometry(SHAFT, SHAFT, SHAFT, { widthSegs: 10, heightSegs: 6 }), 0)]);
}

/** A limb whose upper end goes in under the piece over it: an eighth of its thickness less at the joint, none `reach` m further down. */
function tucked(g, reach = 0.075, deep = 0.125) {
  const o = g.clone(), P = o.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), k = 1 - deep * smoothstep(-reach, 0, y);
    P.setXYZ(i, P.getX(i) * k, y > 0 ? y * k : y, P.getZ(i) * k);
  }
  o.computeVertexNormals();
  return o;
}

// (three names every object off Math.random, and the seeded fights roll on that: a stream of their own)
let QS = 0x31b0075;
function quietly(fn) {
  const mr = Math.random;
  Math.random = () => (QS = (Math.imul(QS, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = mr;
  }
}

const own = (joint, mat) => joint?.children.find((m) => m.isMesh && m.material === mat && m.geometry && !m.userData.dress);
function build({ rig }) {
  const M = rig.materials, pairs = [];
  const add = (was, geometry) => {
    const now = new THREE.Mesh(geometry, was.material);
    for (const f of ['castShadow', 'receiveShadow', 'frustumCulled', 'renderOrder']) now[f] = was[f];
    now.position.copy(was.position);
    now.quaternion.copy(was.quaternion);
    now.scale.copy(was.scale);
    now.layers.mask = was.layers.mask;
    now.userData.slot = was.userData.slot;
    now.visible = false;
    was.parent.add(now);
    pairs.push({ was, now });
  };
  return quietly(() => {
    for (const s of ['R', 'L']) {
      const { shin, foot } = rig.legs[s], knee = own(shin, M.pants), sole = own(foot, M.armor), elbow = own(rig.arms[s].fore, M.coat);
      if (knee) add(knee, tucked(knee.geometry));
      if (elbow) add(elbow, tucked(elbow.geometry));
      if (sole) add(sole, boot());
    }
    return { on: false, pairs };
  });
}
/** Whether he wears it: any piece of the body he is drawn with is on (`twin`, the check that nothing is changed, has none). */
export function drawnSkin(d) {
  const p = anatomy(), on = p.body && p.any;
  let S = d._skin;
  if (!S) {
    if (!on || !d.rig) return;
    S = d._skin = build(d);
  }
  if (S.on === on) return;
  S.on = on;
  for (const { was, now } of S.pairs) {
    was.visible = !on;
    now.visible = on;
  }
}
