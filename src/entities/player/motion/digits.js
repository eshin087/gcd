// A CPU palette for the segmented glove. The rigid colour and shadow
// batches share the cut, but Three bones or new drawables would change
// the scene graph and consume the simulation's random stream.
import { Matrix4, Vector3 } from 'three';
import { put, take } from '../points.js';
import { ease } from './phrases.js';
import { tips } from './relax.js';

// Stations along each *uncompressed* finger section. The glove's thumb
// runs down Y (mm), the other four sweep different arcs (degrees). The
// rings stay attached to their original facets when palm or pads move.
const names = ['thumb', 'index', 'middle', 'ring', 'little'];
const stations = [
  [-6, 10, 23, 34],
  [-4, 45, 91, 130],
  [-5, 29, 61, 85],
  [-5, 31, 66, 96],
  [-5, 44, 96, 143],
];
const v = () => new Vector3();
const a = v(),
  b = v(),
  axis = v(),
  current = v(),
  next = v();
const local = new Matrix4(),
  rotation = new Matrix4();

// A fist shut on nothing (`fist`) bends at the main knuckles too. The cut has
// no joint there, it was made round a hilt: one hinge for the four fingers,
// 3 cm behind their first joints. In the cut's own plane the hand points
// along -(cos, sin); `from`..`to` is the stretch of the back that bends,
// `at` the hinge [ahead, to the palm], `palm` where the palm begins (m).
const FIST = { cos: 0.808, sin: 0.589, from: -0.0206, to: 0.0074, at: [-0.0066, -0.0267], palm: -0.0027, turn: 1.5, bend: [0.3, 0.1] };

// The centre of a section is the length-weighted mean of its contour.
// Precompute its barycentric coordinates once, so UV splits, long facets
// and asymmetric triangulation cannot move the pivot between draws.
function ring(points, ids, group, n, param, station) {
  const weights = new Map();
  let length = 0;
  function add(i, w) {
    weights.set(i, (weights.get(i) || 0) + w);
  }
  for (let j = 0; j < ids.length; j += 3) {
    const cuts = [];
    for (let e = 0; e < 3; e++) {
      const i = ids[j + e],
        k = ids[j + ((e + 1) % 3)];
      if (group[i] !== n || group[k] !== n || param[i] < station === param[k] < station) continue;
      const t = (station - param[i]) / (param[k] - param[i]);
      const point = v()
        .fromArray(points, 3 * i)
        .lerp(a.fromArray(points, 3 * k), t);
      cuts.push({ i, k, t, point });
    }
    if (cuts.length !== 2) continue;
    const d = cuts[0].point.distanceTo(cuts[1].point);
    length += d;
    for (const { i, k, t } of cuts) {
      add(i, 0.5 * d * (1 - t));
      add(k, 0.5 * d * t);
    }
  }
  if (length < 0.001) return null;
  return [...weights].map(([i, w]) => ({ offset: 3 * i, w: w / length }));
}

// All four copies have identical vertex ordering. Read connectivity on
// the original right hand, before mirroring or pressing the free glove.
export function digitLayout(mesh) {
  const geo = mesh?.geometry,
    attr = geo?.attributes.position;
  if (attr?.count !== 1098 || geo.index?.count !== 1470) return null;
  const points = attr.array,
    ids = geo.index.array;
  const { count, root, fingers } = tips(points, ids);
  const roots = new Map();
  let thumb;
  for (let i = 0; i < count; i++) {
    const id = root(i),
      k = 3 * i;
    if (fingers[id]) roots.set(id, Math.max(roots.get(id) ?? -1, points[k + 2]));
    else if (points[k] > 0.02 && points[k + 1] < -0.03 && points[k + 2] > 0.03) thumb = id;
  }
  if (roots.size !== 4 || thumb == null) return null;
  const order = [thumb, ...[...roots.keys()].sort((i, j) => roots.get(j) - roots.get(i))];
  const group = new Int8Array(count),
    param = new Float64Array(count);
  const layout = names.map((name) => ({ name, skin: [] }));
  for (let i = 0; i < count; i++) {
    const n = (group[i] = order.indexOf(root(i)));
    if (n < 0) continue;
    const k = 3 * i,
      x = points[k],
      y = points[k + 1],
      z = points[k + 2];
    // The back of the palm shares the thumb's connected component.
    if (!n && z < 0.012) {
      group[i] = -1;
      continue;
    }
    const t = (param[i] = n ? (Math.atan2(-y, -x) * 180) / Math.PI : -1000 * y);
    const [base, mid, distal] = stations[n];
    const radius = n ? 13 : 5;
    const j = t < (base + mid) / 2 ? 0 : t < (mid + distal) / 2 ? 1 : 2;
    const blend = ease(0.5 + (0.5 * (t - stations[n][j])) / radius);
    const mask = n ? ease((0.02 - y) / 0.016) : ease((z - 0.012) / 0.014) * ease((0.016 - y) / 0.021);
    if (mask) layout[n].skin.push({ k, j, blend, mask });
  }
  for (let n = 0; n < layout.length; n++) {
    layout[n].rings = stations[n].map((t) => ring(points, ids, group, n, param, t));
    if (layout[n].rings.some((r) => !r)) return null;
  }
  layout.hinge = hinge(points, group);
  return layout;
}

// What turns at the knuckles and how far with them, and the hinge as weights on
// the skin behind it: a mirrored or a turned copy of the cut has it in its place.
// That skin is what no copy bends: the loose glove is open from y 0.049 on
// (relax.js), and the wrist moves what lies 5 cm behind the first joints.
function hinge(points, group) {
  const F = FIST,
    skin = [],
    near = [];
  const mean = v();
  for (let i = 0; i < group.length; i++) {
    const k = 3 * i,
      ahead = -F.cos * points[k] - F.sin * points[k + 1],
      palm = F.sin * points[k] - F.cos * points[k + 1];
    if (!group[i]) continue; // (the thumb)
    const w = ease((ahead - F.from) / (F.to - F.from)) * (group[i] > 0 ? 1 : ease((F.palm - palm) / 0.012));
    if (w > 0) skin.push({ k, w });
    if (group[i] < 0 && points[k + 1] > 0.049 && ahead > -0.031) {
      near.push(k);
      mean.add(a.fromArray(points, k));
    }
  }
  mean.divideScalar(near.length);
  const s = [0, 0, 0, 0, 0, 0]; // (how the near skin is spread: xx, xy, xz, yy, yz, zz)
  for (const k of near) {
    a.fromArray(points, k).sub(mean);
    [a.x * a.x, a.x * a.y, a.x * a.z, a.y * a.y, a.y * a.z, a.z * a.z].forEach((q, j) => (s[j] += q));
  }
  local.set(s[0], s[1], s[2], 0, s[1], s[3], s[4], 0, s[2], s[4], s[5], 0, 0, 0, 0, 1).invert();
  const [ahead, palm] = F.at;
  b.set(-F.cos * ahead + F.sin * palm, -F.sin * ahead - F.cos * palm, mean.z)
    .sub(mean)
    .applyMatrix4(local);
  return { skin, ring: near.map((k) => ({ offset: k, w: 1 / near.length + a.fromArray(points, k).sub(mean).dot(b) })) };
}

class Joint {
  bind = v();
  position = v();
  world = new Matrix4();
  skin = new Matrix4();
  constructor(parent, ring) {
    this.parent = parent;
    this.ring = ring;
  }
  measure(points) {
    const bind = this.bind.set(0, 0, 0);
    for (const { offset, w } of this.ring) {
      bind.x += points[offset] * w;
      bind.y += points[offset + 1] * w;
      bind.z += points[offset + 2] * w;
    }
  }
  solve(angle) {
    // Local translation from the parent, then rotation at this pivot.
    // The final node is a tip socket and has no independent rotation.
    local.makeRotationAxis(axis, angle);
    if (this.parent) {
      local.setPosition(a.subVectors(this.bind, this.parent.bind));
      this.world.multiplyMatrices(this.parent.world, local);
    } else this.world.copy(local).setPosition(this.bind);
    this.position.setFromMatrixPosition(this.world);
    this.skin.multiplyMatrices(this.world, rotation.makeTranslation(-this.bind.x, -this.bind.y, -this.bind.z));
  }
}

// Between the two joints of a skin entry (`current`, `next`) by its blend,
// then `a` that way by its mask. The entry goes over whole, so that neither
// number becomes an object on the way (points.js).
function settle(s) {
  const { blend, mask } = s;
  current.x += (next.x - current.x) * blend;
  current.y += (next.y - current.y) * blend;
  current.z += (next.z - current.z) * blend;
  a.x += (current.x - a.x) * mask;
  a.y += (current.y - a.y) * mask;
  a.z += (current.z - a.z) * mask;
}

// Additive bends in radians in the local rest frame of the three parented
// links. The contact morph is upstream of this palette. This lets the same
// rig work over the narrow and flared shapes without flattening the pads.
export class Digits {
  constructor(layout, hand) {
    this.points = hand.points.slice();
    this.normals = hand.normals.slice();
    this.fist = 0;
    this.hinge = new Joint(null, layout.hinge.ring);
    this.back = layout.hinge.skin;
    this.chains = layout.map(({ name, skin, rings }) => {
      const joints = [];
      for (const ring of rings) joints.push(new Joint(joints.at(-1), ring));
      return { name, skin, joints, bend: [0, 0, 0] };
    });
  }
  set(name, base, mid, end) {
    const angles = this.chains.find((c) => c.name === name).bend;
    angles[0] = base;
    angles[1] = mid;
    angles[2] = end;
  }
  // Separate opening on the free hand and the brief transfer. The index
  // extends further than the little finger. The thumb opposes the others
  // and keeps a slight bend at the tip to clear the creased thumb panel.
  pose(open, load) {
    this.set('thumb', 0.1 * open + 0.024 * load, 0.03 * open + 0.019 * load, -0.02 * open + 0.012 * load);
    this.set('index', -0.14 * open - 0.004 * load, -0.16 * open - 0.006 * load, -0.092 * open - 0.005 * load);
    this.set('middle', -0.12 * open - 0.005 * load, -0.13 * open - 0.005 * load, -0.084 * open - 0.003 * load);
    this.set('ring', -0.093 * open - 0.003 * load, -0.1 * open - 0.005 * load, -0.065 * open - 0.004 * load);
    this.set('little', -0.07 * open - 0.003 * load, -0.09 * open - 0.003 * load, -0.052 * open - 0.005 * load);
    // (`fist`, 0..1: the fingers close a little further, and all four turn at the knuckles: solve)
    const k = this.fist;
    if (!k) return;
    for (const { name, bend } of this.chains) {
      if (name === 'thumb') continue;
      bend[0] += FIST.bend[0] * k;
      bend[1] += FIST.bend[1] * k;
    }
  }
  solve(points, normals) {
    const chains = this.chains;
    for (const c of chains) for (const j of c.joints) j.measure(points);
    // Derive the signed flex axis from the local palm. This also covers
    // the mirrored free meshes baked into the wrist coordinate system.
    const base = chains[2].joints[0].bind;
    a.subVectors(chains[2].joints[1].bind, base);
    b.subVectors(chains[2].joints[2].bind, base);
    axis.crossVectors(a, b).normalize();
    let active = false;
    for (const c of chains) {
      const { joints, bend } = c;
      for (let i = 0; i < joints.length; i++) joints[i].solve(bend[i] || 0);
      if (!bend[0] && !bend[1] && !bend[2]) continue;
      if (!active) {
        this.points.set(points);
        this.normals.set(normals);
        active = true;
      }
      for (const s of c.skin) {
        const bone = joints[s.j],
          parent = bone.parent;
        take(a, points, s.k);
        current.copy(a);
        if (parent) current.applyMatrix4(parent.skin);
        next.copy(a).applyMatrix4(bone.skin);
        settle(s);
        put(a, this.points, s.k);
        take(a, normals, s.k);
        current.copy(a);
        if (parent) current.transformDirection(parent.skin);
        next.copy(a).transformDirection(bone.skin);
        settle(s);
        put(a.normalize(), this.normals, s.k);
      }
    }
    if (this.fist && active) this.turn(points);
    return active;
  }
  // The four fingers over the knuckles, as they are bent already.
  turn(points) {
    const { hinge } = this;
    hinge.measure(points);
    hinge.solve(FIST.turn * this.fist);
    for (const { k, w } of this.back) {
      take(a, this.points, k);
      current.copy(a).applyMatrix4(hinge.skin);
      put(a.lerp(current, w), this.points, k);
      take(a, this.normals, k);
      current.copy(a).transformDirection(hinge.skin);
      put(a.lerp(current, w).normalize(), this.normals, k);
    }
    for (let n = 1; n < this.chains.length; n++) for (const j of this.chains[n].joints) j.position.applyMatrix4(hinge.skin);
  }
}

// A draw-private binding. Export a snapshot, never live mutable vectors.
// The inspector sees only chains belonging to the submitted glove slots.
const submitted = new WeakMap();
export function presentDigits(hand) {
  if (hand.digits) submitted.set(hand.mesh, hand);
}
export function clearDigits(hand) {
  submitted.delete(hand.mesh);
}
function sample(mesh) {
  const hand = submitted.get(mesh),
    digits = hand?.digits;
  if (!digits) return null;
  for (let o = mesh; o; o = o.parent) if (!o.visible) return null;
  // Contact fitting, the cuff and the transfer can move skin relative to
  // its drive pivots. Read the same contour weights on the submitted cut.
  const result = {},
    points = mesh.geometry.attributes.position.array;
  for (const { name, joints } of digits.chains) {
    result[name] = joints.map((j) => {
      b.set(0, 0, 0);
      for (const { offset, w } of j.ring) b.addScaledVector(a.fromArray(points, offset), w);
      return b.applyMatrix4(mesh.matrixWorld).toArray();
    });
  }
  return result;
}
export function digitJoints(rig) {
  const off = rig.offHand;
  return {
    R: sample(rig.sword?.userData.swordGlove),
    L: sample(off?.grip) || sample(off?.open) || sample(off?.fingers),
  };
}
