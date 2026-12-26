import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { mergeGeometries, limb, place, sub, swordFingers } from '../../player/heroGeo.js';

// HIS HANDS AS THEY ARE DRAWN (`?anatomy=poses`). His right hand was one fist on the engine's sword joint: it pushed, pointed, cast
// and hung as a fist, and turned with a blade he does not carry. Each hand has a wrist now and closes as what it does wants it:
//
//   hang   loose, the fingers a little bent       open   flat, the fingers a little apart (a palm, a push, a beam)
//   half   half closed, as round a ball           two    two fingers out (the Draw, the sign)        fist
//
// A key of a drawn clip says so (drawnKeys.js): `rS`, `lS` the shape from there on; `rW`, `lW` the wrist, [turn, back, side] rad:
// the forearm's own turn (+ the palm down and out), the hand bent back (+; - toward the palm), toward the little finger (+).
// They are built the first time they are wanted, on a stream of their own (three names every object off Math.random, and the
// seeded fights roll on that), and only change what is seen: nothing in the fight reads a hand's shape.

const QUIET = { s: 0x77a11e };
function quietly(fn) {
  const mr = Math.random;
  Math.random = () => (QUIET.s = (Math.imul(QUIET.s, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = mr;
  }
}

/** The four fingers (index first): where each leaves the palm along the hand's breadth, how long it is, how far it spreads. */
const FINGER = [[0.03, 0.06, -0.09], [0.0105, 0.068, -0.02], [-0.009, 0.063, 0.06], [-0.0275, 0.049, 0.15]];
/** How far each shape bends the first and the second joint (rad), how far the fingers spread, and the thumb [forward, across]. */
const SHAPE = {
  hang: { a: 0.3, b: 0.75, spread: 0.3, thumb: [-0.35, 0.3] },
  open: { a: 0.05, b: 0.12, spread: 1, thumb: [-0.8, 0.2] },
  half: { a: 0.6, b: 1.35, spread: 0.7, thumb: [-0.55, 0.85] },
  fist: { a: 1.5, b: 3.05, spread: 0, thumb: [-0.1, 1.15] },
};
/** One finger of two pieces, bent `a` then `b` toward the palm (inX: the side that is on). */
function finger(k, base, L, a, b, spread, inX, r) {
  const l1 = L * 0.54, l2 = L - l1, x = base[0] + inX * Math.sin(a) * l1, y = base[1] - Math.cos(a) * Math.cos(spread) * l1, z = base[2] - Math.cos(a) * Math.sin(spread) * l1;
  const piece = (len, r0, r1, at, bend) => place(limb({ length: len, r0, r1, radial: 6, rings: 1, capSegs: 2 }), at[0], at[1], at[2], spread * Math.cos(bend), 0, inX * bend);
  return [piece(l1, r * k, r * 0.94 * k, base, a), piece(l2, r * 0.94 * k, r * 0.78 * k, [x, y, z], b)];
}
/** A hand in its wrist's space: the hand down -Y, the palm toward `inX`, the thumb +Z. */
function handGeometry(name, side, k) {
  const inX = -side;
  if (name === 'two') {
    const F = swordFingers(side, k, 1.02);
    return mergeGeometries([sub(F.palm, 0), F.fingers, F.curled, F.thumb]);
  }
  const S = SHAPE[name], parts = [sub(ellipsoidGeometry(0.018 * k, 0.045 * k, 0.04 * k, { widthSegs: 10, heightSegs: 6 }).translate(0, -0.037 * k, 0.001 * k), 0)];
  FINGER.forEach(([z, L, sp], i) => {
    const y = (-0.074 + (i === 3 ? 0.007 : i === 0 ? 0.002 : 0)) * k;
    parts.push(...finger(k, [0, y, z * k], L * k, S.a, S.b, sp * S.spread, inX, i === 3 ? 0.0088 : 0.0102).map((g) => sub(g, i & 1)));
  });
  parts.push(sub(place(ellipsoidGeometry(0.0145 * k, 0.027 * k, 0.017 * k, { widthSegs: 7, heightSegs: 5 }), inX * 0.007 * k, -0.031 * k, 0.027 * k, -0.35, 0, inX * 0.2), 1));
  parts.push(sub(place(limb({ length: 0.05 * k, r0: 0.0122 * k, r1: 0.0095 * k, radial: 6, rings: 1, capSegs: 2 }), inX * 0.01 * k, -0.034 * k, 0.037 * k, S.thumb[0], 0, inX * S.thumb[1]), 1));
  return mergeGeometries(parts);
}

const REST = Object.freeze([0.3, -0.05, 0]); // (hanging: the palm half way to his thigh)
const PAST = 0.16; // s: longer than a hand takes to go past a pocket
const TAU = 0.035; // s: the hand comes after its forearm
/** Where the fingers of each shape end, from the wrist: [toward the palm, out] m. */
const TIP = { hang: [0.032, 0.14], open: [0.008, 0.15], half: [0.05, 0.11], two: [0, 0.15], fist: [0.03, 0.095] };
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);
/** How high over the floor the fingers' ends are, the hand bent back by `f` more (`T`: TIP; `h`: its wrist's height; `out`: the side of its
 *  back; `E`: its matrix, E[1] and E[5] how far up that side and its length go). */
function low(f, T, h, out, E) {
  const c = Math.cos(f), n = Math.sin(f);
  return h + out * (T[1] * n - T[0] * c) * E[1] - (T[1] * c + T[0] * n) * E[5];
}
const NAMES = ['hang', 'open', 'half', 'two', 'fist'];

export class DrawnHands {
  constructor(d) {
    this.d = d;
    this.built = null;
    this.S = [{ w: [...REST], v: 'hang', t: 0, p: false }, { w: [...REST], v: 'hang', t: 0, p: false }]; // R, L
    this.means = [1, 1]; // how far each is meant to be in its pocket (drawnKeys.js `pockets`)
  }

  _build(D) {
    const r = this.d.rig, [fist] = D.handR, k = D.handK;
    this.built = quietly(() => [r.arms.R, r.arms.L].map((arm, i) => {
      let w = i ? arm.wrist : null;
      if (!w) {
        w = new THREE.Object3D();
        w.position.set(0, -(DIM.foreArm - 0.03), 0);
        arm.fore.add(w);
      }
      const M = {};
      for (const n of NAMES) {
        const m = (M[n] = new THREE.Mesh(handGeometry(n, i ? 1 : -1, k), fist.material));
        m.castShadow = fist.castShadow;
        m.receiveShadow = fist.receiveShadow;
        m.frustumCulled = fist.frustumCulled;
        m.renderOrder = fist.renderOrder;
        m.layers.mask = fist.layers.mask;
        m.visible = false;
        w.add(m);
      }
      return { w, M };
    }));
  }

  /** After the animator, on the drawn body: how each wrist lies and each hand closes (`own`: the clip's tracks, `t` its clock). */
  pose(own, t, dt) {
    if (!this.built) return;
    const k = 1 - Math.exp(-Math.max(0, dt) / TAU);
    for (let i = 0; i < 2; i++) {
      const s = this.S[i], W = own?.[i ? 'lW' : 'rW'], N = own?.[i ? 'lS' : 'rS'];
      s.v = 'hang';
      if (N) for (const n of N) if (n[0] <= t + 0.02) s.v = n[1];
      let a = REST, b = REST, u = 0;
      if (W) {
        a = b = W[0][1];
        for (let j = 1; j < W.length && t > W[j - 1][0]; j++) {
          a = W[j - 1][1];
          b = W[j][1];
          u = Math.min(1, (t - W[j - 1][0]) / Math.max(1e-6, W[j][0] - W[j - 1][0]));
        }
        u = u * u * (3 - 2 * u);
      }
      for (let j = 0; j < 3; j++) {
        const v = a[j] + (b[j] - a[j]) * u;
        s.w[j] += (v - s.w[j]) * k;
        if (!Number.isFinite(s.w[j])) s.w[j] = REST[j];
      }
      // (about the forearm first, then the hand on it: his left is the mirror of his right)
      const g = i ? -1 : 1;
      this.built[i].w.quaternion.setFromEuler(_e.set(s.w[2], g * s.w[0], -g * s.w[1], 'YZX'));
    }
  }

  /** Once he is posed: a hand that would go into the floor lies down on it, bent back at the wrist as far as it takes; one that is all
   *  but there (he leans on it) is let down onto it. */
  floor(y) {
    if (!this.built || !this.was) return;
    for (let i = 0; i < 2; i++) {
      const s = this.S[i], w = this.built[i].w;
      if (w.matrixWorld.elements[13] > y + 0.5) continue; // (where it was drawn last: nowhere near)
      w.updateWorldMatrix(true, false);
      const E = w.matrixWorld.elements, h = E[13] - y - 0.008, out = i ? 1 : -1;
      const up = low(0, TIP[s.v], h, out, E) >= 0, near = up ? Math.min(1, (0.16 - h) / 0.04) : 1;
      if (near <= 0) continue;
      if (s.v === 'hang' || s.v === 'half') s.v = 'open';
      // (the bend at which the fingers just touch it)
      const T = TIP[s.v], by = up ? -0.1 : 0.1;
      let f = 0, g = low(0, T, h, out, E);
      for (let n = 0; n < (up ? 9 : 15) && g > 0 === up; n++) {
        const q = low(f + by, T, h, out, E);
        f += by * (q > 0 === up ? 1 : g / (g - q));
        g = q;
      }
      f *= near;
      w.quaternion.multiply(_q.setFromAxisAngle(Z, out * f));
    }
  }

  /** Is that hand (0 his right) in its pocket as he is drawn? `box`: it is where the pocket is; `near`: all but. One that goes up past
   *  it from his side to his ribs is not (it was gone for the frames that took), and one that is in stays in as he bends. */
  pocketed(i, box, near, dt) {
    const s = this.S[i];
    s.t = box ? s.t + dt : 0;
    return (s.p = this.means[i] >= 0.5 ? box || (s.p && near) : s.t > PAST);
  }

  /** Which of them is seen (look.js dressUntouched, after it chose for the hands before these). `D`: his dressing. */
  show(D, on, sign) {
    if (!this.built) {
      if (!on || !D.handR || !D.handK) return;
      this._build(D);
    }
    for (let i = 0; i < 2; i++) {
      const s = this.S[i], M = this.built[i].M, seen = on && !D.pocket[i], v = i && sign ? 'two' : s.v;
      for (const n of NAMES) M[n].visible = seen && n === v;
    }
    if (this.was && !on) {
      D.handR[0].visible = !D.pocket[0];
      this.built[1].w.quaternion.identity();
    }
    this.was = on;
    this.alone(D);
  }

  /** The hands before these stay out of the picture (the fight's body, posed once more within the frame, shows its own). */
  alone(D) {
    if (!this.was) return;
    const oh = this.d.rig.offHand;
    D.handR[0].visible = false;
    oh.open.visible = false;
    if (oh.fingers) oh.fingers.visible = false;
    if (oh.grip) oh.grip.visible = false;
  }
}
