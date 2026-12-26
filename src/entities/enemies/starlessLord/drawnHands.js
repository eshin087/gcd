import * as THREE from 'three';
import { P } from '../../player/anim.js';
import { BODY, DIM } from '../../player/heroDims.js';
import { limb, mergeGeometries, place, sub } from '../../player/heroGeo.js';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { SABER } from './gear.js';

// HIS LEFT HAND AS IT IS DRAWN (`?anatomy=poses`, ADR-boss-anatomy). The Void leaves that hand, and it never did anything: the same
// loose hand hung on the forearm's line whether it pushed, called a bolt or crushed. A key now says which way its fingers point and its
// palm looks (drawnSet.js `lD`, `lN`, `lw`) and what shape it has (`hand`), and this turns the wrist there once the arm is where it is
// drawn (lord.js _drawnPoints), as far as a wrist goes.
//
//   'loose'  as built      'palm'  flat, the fingers spread, the thumb out      'claw'  the fingers spread and hooked
//   'fist'   shut
//
// Form 2's left hand is the fist on the second blade's hilt (gear.js buildOffSaber): the open one is put away, and the hilt goes to
// where the arm has come to (it was put there before the arm was finished, and stood up to 40 cm out of its fist while a blow held).
// Its blade points where the pose has it, at once: eased after the pose, it was still a radian short of him as its blow landed.

const HK = BODY.hand * 1.1;
/** The joints' bend (rad, toward the palm: knuckle, middle), how far the fingers fan, the thumb's way out, the size. */
const SHAPES = {
  palm: { bend: [0.03, 0.08], fan: [0.3, 0.09, -0.12, -0.36], thumb: 0.95, k: 1.1 },
  claw: { bend: [0.2, 1.15], fan: [0.42, 0.13, -0.17, -0.48], thumb: 1.05, k: 1.12 },
  fist: null,
};
/** A left wrist's range (rad): sideways, about the forearm, toward the palm (-) and back (+); anim.js WRIST_L. */
const RANGE = { x: [-0.35, 0.52], y: [-1.48, 1.48], z: [-1.22, 1.05] };
const EASE = 26; // 1/s: how fast the hand follows what a key asks (a clip's change must not snap it)
const SETTLE = 16; // 1/s: how fast what a clip's change leaves of the second sabre's way runs out

/** What it builds is built off its own stream (every object three makes draws a name from Math.random, and the fight rolls on it). */
function quietly(fn) {
  const r = Math.random;
  let s = 0x51f0;
  Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = r;
  }
}

/** A gauntlet in wrist space (heroGeo.js looseHand's: the fingers down -Y, the palm to -X, the thumb to +Z). */
function openHand({ bend, fan, thumb, k: size }) {
  const k = HK * size, parts = [
    ellipsoidGeometry(0.02 * k, 0.04 * k, 0.045 * k, { widthSegs: 10, heightSegs: 6 }).translate(-0.002 * k, -0.034 * k, 0.001),
    ellipsoidGeometry(0.018 * k, 0.026 * k, 0.049 * k, { widthSegs: 10, heightSegs: 5 }).translate(-0.003 * k, -0.062 * k, 0),
  ];
  const Z = [0.035, 0.012, -0.012, -0.034], L = [[0.036, 0.031], [0.041, 0.034], [0.038, 0.032], [0.03, 0.026]];
  Z.forEach((z, i) => {
    const r = (0.0108 - 0.0009 * Math.abs(i - 1)) * k, [a, b] = L[i], f = fan[i], y0 = -0.08 * k;
    const g = sub(limb({ length: a * k, r0: r, r1: r * 0.93, radial: 7, rings: 2, capSegs: 2 }), i & 1);
    place(g, 0, 0, 0, -f, 0, -bend[0]);
    parts.push(g.translate(-0.004 * k, y0, z * k));
    // (its end: down -Y by a, bent to -X, fanned to +Z)
    const ex = -Math.sin(bend[0]) * Math.cos(f) * a * k, ey = -Math.cos(bend[0]) * Math.cos(f) * a * k, ez = Math.sin(f) * a * k;
    const h = sub(limb({ length: b * k, r0: r * 0.93, r1: r * 0.68, radial: 7, rings: 2, capSegs: 2 }), 1 - (i & 1));
    place(h, 0, 0, 0, -f, 0, -(bend[0] + bend[1]));
    parts.push(h.translate(-0.004 * k + ex, y0 + ey, z * k + ez));
  });
  const t = sub(limb({ length: 0.052 * k, r0: 0.0132 * k, r1: 0.0092 * k, radial: 7, rings: 2, capSegs: 2 }), 1);
  place(t, 0, 0, 0, -thumb, 0, -0.25 - 0.35 * bend[1]);
  parts.push(t.translate(-0.006 * k, -0.026 * k, 0.034 * k));
  return mergeGeometries(parts);
}
/** … shut: the back of the hand, two rows of finger, the thumb across them. */
function shutHand() {
  const k = HK * 1.02, parts = [ellipsoidGeometry(0.031 * k, 0.05 * k, 0.047 * k, { widthSegs: 12, heightSegs: 7 }).translate(0.003 * k, -0.044 * k, 0)];
  [0.034, 0.012, -0.011, -0.032].forEach((z, i) => {
    parts.push(sub(ellipsoidGeometry(0.026 * k, 0.021 * k, 0.0132 * k, { widthSegs: 8, heightSegs: 5 }).translate(-0.004 * k, -0.082 * k, z * k), i & 1));
    parts.push(ellipsoidGeometry(0.0145 * k, 0.025 * k, 0.0125 * k, { widthSegs: 7, heightSegs: 5 }).translate(-0.027 * k, -0.062 * k, z * k));
  });
  parts.push(sub(place(ellipsoidGeometry(0.015 * k, 0.03 * k, 0.016 * k, { widthSegs: 7, heightSegs: 5 }), -0.03 * k, -0.05 * k, 0.034 * k, 0.9, 0, -0.35), 1));
  return mergeGeometries(parts);
}

/** His hands' shapes, hung on the wrist the first time he is drawn with them. */
function build(d) {
  const open = d.rig.offHand?.open, W = d.rig.arms.L.wrist;
  if (!open || !W) return null;
  return quietly(() => {
    const S = { k: 0, D: new THREE.Vector3(0, -1, 0), N: new THREE.Vector3(1, 0, 0), on: null, shapes: {} };
    // (a clone writes what hangs on a mesh out as text and reads it back: there is a picture among it, which three.js warns of)
    const hangs = open.userData;
    for (const name in SHAPES) {
      open.userData = {};
      const m = open.clone();
      open.userData = hangs;
      m.userData = { ...hangs };
      m.geometry = SHAPES[name] ? openHand(SHAPES[name]) : shutHand();
      m.name = `lordHand-${name}`;
      m.visible = false;
      W.add(m);
      S.shapes[name] = m;
    }
    return S;
  });
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _v = new THREE.Vector3();
const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const clamp = (v, [a, b]) => (v < a ? a : v > b ? b : v);

/** The second sabre's way: the pose's; what a change of clip leaves between the two runs out in a few frames. */
function saber(d, A, off) {
  const S = (d._saber ??= { clip: null, rest: new THREE.Vector3(), at: new THREE.Vector3(0, 0, 1) }), c = Math.cos(A.off.el);
  _z.set(c * Math.sin(A.off.az), Math.sin(A.off.el), c * Math.cos(A.off.az));
  if (!Number.isFinite(_z.x + _z.y + _z.z)) return;
  if (S.clip !== A.def) {
    S.clip = A.def;
    S.rest.copy(S.at).sub(_z);
  } else S.rest.multiplyScalar(Math.exp(-SETTLE * Math.min(0.05, A.frameDt || 0)));
  _v.copy(_z).add(S.rest);
  if (_v.lengthSq() < 0.05) S.rest.set(0, 0, 0);
  else _z.copy(_v).normalize();
  S.at.copy(_z);
  _y.set(0, 1, 0).addScaledVector(_z, -_z.y);
  if (_y.lengthSq() < 1e-6) _y.set(1, 0, 0);
  _y.normalize();
  _x.crossVectors(_y, _z);
  off.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** A pole lies across the hand, so the wrist behind it does not run out as one behind a sword's hilt does: where his chest turns on
 *  under it, the staff of the body he is drawn with stays where his keys have it (bossBody.js would turn it toward the forearm). */
export function poleAcross(d, { body, B }) {
  const wrist = body._wrist;
  body._wrist = (...a) => {
    if (!(d.phase >= 3 && B.pieces?.poses)) wrist.apply(body, a);
  };
  // (steel driven into the floor goes into it: the rule that keeps a blade's point out laid it over by 25 degrees)
  const floor = B._tipFloor;
  B._tipFloor = function (...a) {
    if (!(this.pieces?.poses && this.leftHand?.pl > 0.5)) floor.apply(this, a);
  };
  // (… and his shoulder does not lift it out again: straight down under it, that rule cannot tell which way, and threw both hands about)
  const arm = body._swordArm;
  body._swordArm = function (...a) {
    const pl = B.pieces?.poses ? clamp(B.leftHand?.pl || 0, [0, 1]) : 0, low = this.low;
    this.low = low - 3 * pl;
    arm.apply(this, a);
    this.low = low;
  };
}

/** Steel in the floor stays where it went in (a key's `pl`): the hilt goes with his hands, and the blade from them to that place, however far
 *  he folds over it or comes up beside it. */
function planted(d, r, L) {
  const S = (d._plant ??= { on: false, at: new THREE.Vector3() }), s = r.sword;
  if (!(L.pl > 0.02) || (S.on && L.pl < 0.5 && L.pl > S.pl)) S.on = false;
  S.pl = L.pl;
  if (L.pl < 0.02) return;
  _v.setFromMatrixPosition(s.matrixWorld);
  _z.set(0, 0, 1).transformDirection(s.matrixWorld);
  if (!S.on) {
    if (L.pl < 0.5 || _z.y > -0.7 || _x.set(0, 0, d.phase === 4 ? SABER.tip4 : SABER.tip).applyMatrix4(s.matrixWorld).y > -0.02) return;
    S.on = true;
    S.at.copy(_v).addScaledVector(_z, -_v.y / _z.y);
    return;
  }
  _x.subVectors(S.at, _v);
  if (_x.lengthSq() < 0.04 || _x.y > -0.5 * _x.length()) return void (S.on = false);
  _q.setFromUnitVectors(_z, _x.normalize());
  _q2.identity().slerp(_q, clamp((L.pl - 0.05) / 0.6, [0, 1]));
  r.body.getWorldQuaternion(_q);
  s.quaternion.premultiply(_q).premultiply(_q2).premultiply(_q.invert());
  s.updateMatrixWorld(true);
}

const LOW = -0.03, DIP = 0.35, STAY = 2; // m, rad, rad/s
/** … and steel he does not drive into the floor skims it: the end of `s` that is `at` from his fist comes no lower than LOW. (The body goes on
 *  down over a blow that has landed, and took the point a hand deep into the floor with it.) A blow that dips deep keeps its line but for DIP;
 *  a blade that stays down (`S`: the second sabre, while he kneels broken) is turned on at its own pace until its point lies on the stones. */
function skim(r, s, at, S = null, dt = 0) {
  _v.setFromMatrixPosition(s.matrixWorld);
  _x.set(0, 0, at).applyMatrix4(s.matrixWorld);
  let by = 0;
  if (_x.y < LOW && _v.y > 0.1) {
    // (the turn is reckoned on the upright body: the lean toward the camera leaves every height as it is and slides the rest, model.js installLean)
    _q.copy(r.body.quaternion);
    for (let n = r.body.parent; n; n = n.parent) _q.premultiply(n.quaternion);
    _z.set(0, 0, Math.sign(at)).applyQuaternion(s.quaternion).applyQuaternion(_q);
    const l = (_x.y - _v.y) / _z.y;
    if (l > 0) by = Math.asin(clamp((LOW - _v.y) / l, [-1, 1])) - Math.asin(clamp(_z.y, [-1, 1]));
  }
  if (S) S.on = Math.min(Math.max(0, by - DIP), (S.on || 0) + STAY * dt);
  if (!(by > 0)) return;
  _y.crossVectors(_z, _x.set(0, 1, 0)).normalize();
  _q2.setFromAxisAngle(_y, Math.min(by, DIP + (S?.on || 0)));
  s.quaternion.premultiply(_q).premultiply(_q2).premultiply(_q.invert());
  s.updateMatrixWorld(true);
}

/** Called with his body posed and its matrices made (lord.js _drawnPoints), for either of his bodies. */
export function drawnHands(d) {
  const A = d.anim, r = d.rig, L = A.pieces?.poses ? A.leftHand : null, H = r.offHand;
  // (the shut hand on the grip, where the pose has the left fist)
  if (H?.grip) {
    d._grip0 ??= H.grip.position.z;
    H.grip.position.z = d._grip0 + (L ? A.cur?.[P.offAt] || 0 : 0);
  }
  if (!L) {
    // (the body the fight is read from: as it was built)
    if (d._hands?.on) d._hands.shapes[d._hands.on].visible = false;
    if (d._hands) d._hands.on = null;
    return;
  }
  if (d.phase > 2) planted(d, r, L);
  if (!(L.pl > 0.02) && !d.glaiveOut) {
    skim(r, r.sword, d.phase === 4 ? SABER.tip4 : SABER.tip);
    if (d.phase === 3) skim(r, r.sword, -SABER.tipB);
  }
  if (d.phase === 2) {
    if (H?.open) H.open.visible = false;
    if (H?.grip) H.grip.visible = false;
    if (d._hands?.on) {
      d._hands.shapes[d._hands.on].visible = false;
      d._hands.on = null;
    }
    const off = d.blades?.off;
    if (!off) return;
    r.body.worldToLocal(_v.set(0, -DIM.foreArm, 0).applyMatrix4(r.arms.L.fore.matrixWorld));
    if (!Number.isFinite(_v.x + _v.y + _v.z)) return;
    off.position.copy(_v);
    if (A.off) saber(d, A, off);
    off.updateMatrixWorld(true);
    skim(r, off, SABER.tip, (d._skim ??= { on: 0 }), Math.min(0.05, A.frameDt || 0));
    return;
  }
  const S = (d._hands ??= build(d));
  if (!S) return;
  const dt = Math.min(0.05, A.frameDt || 0), k = 1 - Math.exp(-EASE * dt), free = H.open.visible || !H.grip?.visible;
  S.k += ((free ? L.k : 0) - S.k) * k;
  const name = free && S.k > 0.25 && S.shapes[L.hand] ? L.hand : null;
  if (S.on && S.on !== name) S.shapes[S.on].visible = false;
  if (name) {
    H.open.visible = false;
    S.shapes[name].visible = true;
  }
  S.on = name;
  // (which way, eased; from nothing it is taken at once)
  const e = S.k < 0.05 ? 1 : k;
  if (L.k > 0.02) {
    _x.set(L.D[0], L.D[1], L.D[2]);
    _y.set(L.N[0], L.N[1], L.N[2]);
    if (_x.lengthSq() > 1e-6) S.D.lerp(_x.normalize(), e);
    if (_y.lengthSq() > 1e-6) S.N.lerp(_y.normalize(), e);
  }
  if (S.k < 0.01 || S.D.lengthSq() < 1e-6 || S.N.lengthSq() < 1e-6) return;
  // the hand's own axes in his body's: the fingers -Y, the palm -X
  _y.copy(S.D).normalize().negate();
  _x.copy(S.N).negate();
  _x.addScaledVector(_y, -_x.dot(_y));
  if (_x.lengthSq() < 1e-6) return;
  _x.normalize();
  _z.crossVectors(_x, _y);
  const W = r.arms.L.wrist;
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).premultiply(r.body.getWorldQuaternion(_q2)).premultiply(r.arms.L.fore.getWorldQuaternion(_q2).invert());
  _e.setFromQuaternion(_q);
  _e.x = clamp(_e.x, RANGE.x);
  _e.y = clamp(_e.y, RANGE.y);
  _e.z = clamp(_e.z, RANGE.z);
  _q.setFromEuler(_e);
  if (!Number.isFinite(_q.x + _q.y + _q.z + _q.w)) return;
  W.quaternion.slerp(_q, Math.min(1, S.k));
  W.updateMatrixWorld(true);
}
