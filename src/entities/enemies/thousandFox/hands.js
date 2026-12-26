import * as THREE from 'three';

// WEN YAO'S HANDS (`?anatomy=poses`; ADR-boss-anatomy). His model's hands were two flat boards: its clips never close a finger, a
// forearm's part ends with its hand on it, and the ends of the fingers had been left at his hips. Here each is a piece of its own on a
// WRIST at the end of the forearm, in four shapes made from the model's own finger bones (tripoMend.js, generated:
// scripts/blender/tripo_fox_mend.py), one of them drawn at a time, and turned as a wrist turns.
//
// Nothing the fight reads moves: the fist's joint (`sword`), the forearm's end and the limb a blow is measured on (fox.js _limbSeg)
// are where they were. The parts are only built with the switch on as the page loads; `show` changes them over live.
//
// WHAT THEY DO (tracks, below): loose paws while he waits, the lead hand open with the palm up; a fist, a claw or a driven palm is only
// made as the blow goes; open again on the way home.

const OPEN = 0, PAW = 1, FIST = 2, CLAW = 3, SHAPES = ['open', 'paw', 'fist', 'claw'];
/** The hand closes through the loose paw: a shape a step, STEP s each. */
const STEP = 0.033;
/** How far a wrist goes (rad): the palm turned [up, down] about the forearm, the hand bent [in, back], to [the thumb, the little finger]. */
const LIM = { tw: [-1.45, 1.55], bk: [-1.2, 1.3], ul: [-0.35, 0.5] };

// ---------------------------------------------------------------- the pieces on a rig
const GEO = new Map(); // (decoded once, shared by his six rigs)
const once = (k, make) => {
  if (!GEO.has(k)) GEO.set(k, make());
  return GEO.get(k);
};

/** `g` without the triangles numbered in `drop`; null when none is left. */
function without(g, drop) {
  const I = g.index.array, gone = new Uint8Array(I.length / 3), at = new Map(), idx = [];
  for (const t of drop) gone[t] = 1;
  for (let i = 0; i < I.length; i++) {
    if (gone[(i / 3) | 0]) continue;
    if (!at.has(I[i])) at.set(I[i], at.size);
    idx.push(at.get(I[i]));
  }
  if (!idx.length) return null;
  const o = new THREE.BufferGeometry();
  for (const n in g.attributes) {
    const A = g.attributes[n], k = A.itemSize, a = new Float32Array(at.size * k);
    for (const [from, to] of at) for (let c = 0; c < k; c++) a[to * k + c] = A.array[from * k + c];
    o.setAttribute(n, new THREE.BufferAttribute(a, k));
  }
  o.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  o.computeBoundingSphere();
  return o;
}

/** His trunk under the jacket, up from the chest's joint: [height, half as wide, its middle fore and aft, half as deep] (m). */
const TRUNK = [[-0.04, 0.1, 0, 0.076], [0.02, 0.118, -0.018, 0.09], [0.08, 0.124, -0.026, 0.085], [0.14, 0.116, -0.034, 0.08], [0.18, 0.1, -0.039, 0.085], [0.21, 0.085, -0.036, 0.071], [0.228, 0.05, -0.034, 0.045]];
/**
 * The model is a jacket with nothing in it, and the sides of the jacket went with the arms as it was cut: past a raised arm one looked in
 * at the armhole and out through him. This is a barrel a finger inside it, in his shirt's cloth; the scarf closes over it.
 */
function trunk() {
  const N = 16, p = [], uv = [], idx = [];
  const bow = (v) => Math.sign(v) * Math.abs(v) ** 0.77; // (rounder than a box, fuller than an ellipse)
  TRUNK.forEach(([y, w, z, d], r) => {
    for (let i = 0; i <= N; i++) {
      const a = (i / N - 0.5) * 2 * Math.PI, o = r * (N + 1) + i;
      p.push(w * bow(Math.sin(a)), y, z + d * bow(Math.cos(a)));
      uv.push(a * 0.14, y + 1.224); // (as the generator lays the model's)
      if (r && i < N) idx.push(o - N - 1, o - N, o, o - N, o + 1, o);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  g.computeVertexNormals();
  g.setAttribute('aGUV', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(p.length / 3).fill(0.5), 1));
  g.computeBoundingSphere();
  return g;
}

const RIGS = new WeakMap(); // a rig's root → its hands
/** The hands of `rig`, or null (the model is not his, or the page was loaded with the switch off). */
export const handsOf = (rig) => RIGS.get(rig?.root) ?? null;

/** Three.js draws its uuids from Math.random: these on a stream of their own, or every seeded fight would move. */
let QS = 0x3f0c5a17;
function quietly(fn) {
  const mr = Math.random;
  Math.random = () => (QS = (Math.imul(QS, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = mr;
  }
}

/**
 * The mended pieces beside the ones they stand in for (tripo.js buildTripoSlot, once `made` hang: part key → mesh). `at` a joint by its
 * name, `decode` a packed part to a geometry, `bytes` its base64. Returns the item's handles (player/model.js: `keep`, never merged).
 */
export const mendRig = (ctx, MEND, { made, at, decode, bytes }) =>
  quietly(() => {
    const was = [], now = [], hang = (g, key) => {
      const [j, mat] = key.split('.');
      now.push(ctx.mesh(at(j), g, ctx.M[mat] ?? ctx.M.coat));
    };
    for (const key in MEND.TRIPO_DROP) {
      const m = made.get(key);
      if (!m) continue;
      was.push(m);
      const left = once(key, () => without(m.geometry, new Uint16Array(bytes(MEND.TRIPO_DROP[key]).buffer)));
      if (left) hang(left, key);
    }
    hang(once('trunk', trunk), 'chest.shirt');
    const hands = ['R', 'L'].map((k) => {
      const H = MEND.TRIPO_HANDS[k], fore = ctx.arms[k].fore, wrist = ctx.joint(fore, ...H.at);
      wrist.rotation.order = 'YZX';
      return new Hand(k, fore, wrist, SHAPES.map((n) => ctx.mesh(wrist, once(k + n, () => decode({ ...H, ...H.shapes[n] })), ctx.M.skin)));
    });
    RIGS.set(ctx.root, new FoxHands(was, now, hands, ['R', 'L'].flatMap((k) => [at('tw1_chest_upper' + k), at('tw2_chest_upper' + k)])));
    return { keep: [...was, ...now, ...hands.flatMap((h) => h.shapes)] };
  });

/** The charm on the scarf's long tail, a little under the bend of it (`joint`; gear.js backTripo): its meshes, never merged. */
export const mendCharm = (ctx, MEND, joint, decode) =>
  quietly(() => {
    const H = RIGS.get(ctx.root), own = [];
    for (const mat in MEND.TRIPO_CHARM) own.push(ctx.mesh(joint, once('charm.' + mat, () => decode(MEND.TRIPO_CHARM[mat])), ctx.M[mat] ?? ctx.M.coat, 0.052, -0.03, 0.026));
    H?.add(own);
    return own;
  });

// ---------------------------------------------------------------- a wrist
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _f = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YZX');
const within = (v, [a, b]) => (v < a ? a : v > b ? b : v);

class Hand {
  constructor(k, fore, wrist, shapes) {
    this.m = k === 'R' ? 1 : -1; // (the palm looks along +x of the right forearm, -x of the left one; the thumb is on +z)
    this.fore = fore;
    this.wrist = wrist;
    this.shapes = shapes;
    this.s = PAW;
    this.wait = 0;
    this.tw = this.bk = this.ul = 0;
  }

  /** Toward hold `H` (below), `dt` s on; `yaw` his heading, `to` the other hand (a hold that takes a ball between the two). */
  go(H, dt, yaw, to) {
    this.wait -= dt;
    if (this.s !== H.s && this.wait <= 0) {
      this.shapes[this.s].visible = false;
      this.s = this.s === PAW || H.s === PAW ? H.s : PAW;
      this.shapes[this.s].visible = true;
      this.wait = STEP;
    }
    let { tw, bk, ul } = H;
    if (H.palm) {
      this._aim(H, yaw, to);
      tw = this.m * _e.y;
      bk = -this.m * _e.z;
      ul = _e.x;
    }
    const k = 1 - Math.exp(-dt * H.rate);
    this.tw += (within(tw, LIM.tw) - this.tw) * k;
    this.bk += (within(bk, LIM.bk) - this.bk) * k;
    this.ul += (within(ul, LIM.ul) - this.ul) * k;
    this.wrist.rotation.set(this.ul, this.m * this.tw, -this.m * this.bk);
    this.wrist.updateMatrixWorld(true);
  }

  /** The turn on the forearm that looks with the palm along H.palm and points the fingers along H.tip, into _e. */
  _aim(H, yaw, to) {
    const c = Math.cos(yaw), s = Math.sin(yaw), m = this.m, P = H.palm, T = H.tip;
    if (H.ball) _x.setFromMatrixPosition(to.wrist.matrixWorld).sub(_y.setFromMatrixPosition(this.wrist.matrixWorld));
    else _x.set(P[0] * m * c + P[2] * s, P[1], -P[0] * m * s + P[2] * c);
    if (_x.lengthSq() < 1e-6) _x.set(0, 1, 0);
    _x.normalize();
    _y.set(T[0] * m * c + T[2] * s, T[1], -T[0] * m * s + T[2] * c);
    _y.addScaledVector(_x, -_y.dot(_x));
    if (_y.lengthSq() < 1e-6) _y.set(0, 1, 0).addScaledVector(_x, -_x.y);
    _y.normalize().negate();
    _x.multiplyScalar(m);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z.crossVectors(_x, _y)));
    _f.setFromRotationMatrix(_m.extractRotation(this.fore.matrixWorld)).invert();
    _e.setFromQuaternion(_f.multiply(_q), 'YZX');
  }
}

/** The two hands of one rig. */
class FoxHands {
  constructor(was, now, [R, L], caps) {
    this.was = was;
    this.now = now;
    this.caps = caps; // the bands of his sleeves over the shoulder (tripo.js Tween)
    this.R = R;
    this.L = L;
    this.on = null;
    this.show(false);
  }

  /** More of the mended pieces. */
  add(meshes) {
    this.now.push(...meshes);
    for (const m of meshes) m.visible = !!this.on;
  }

  /** The mended pieces on him, or the model's own. */
  show(on) {
    if (on === this.on) return;
    this.on = on;
    for (const m of this.was) m.visible = !on;
    for (const m of this.now) m.visible = on;
    for (const c of this.caps) c.lies = on;
    for (const h of [this.R, this.L]) for (let i = 0; i < h.shapes.length; i++) h.shapes[i].visible = on && i === h.s;
  }

  /** Posed after everything else of his is (the forearms' world matrices are this frame's). */
  pose(hold, dt, yaw) {
    if (!this.on || !Number.isFinite(yaw)) return;
    this.R.go(hold.R, dt, yaw, this.L);
    this.L.go(hold.L, dt, yaw, this.R);
  }
}

// ---------------------------------------------------------------- the holds
// (one for either hand, written for the right one: +x is toward his left, +y up, +z at the hero; the left hand's is its mirror)
/** ... turned so much on its forearm: `tw` the palm down, `bk` bent back, `ul` to the little finger. */
const set = (s, tw, bk, ul = 0, rate = 16) => Object.freeze({ s, tw, bk, ul, rate, palm: null, tip: null, ball: false });
/** ... or where the palm looks and the fingers point, as far as a wrist goes that way. */
const aim = (s, palm, tip, rate = 26, ball = false) => Object.freeze({ s, tw: 0, bk: 0, ul: 0, rate, palm, tip, ball });

const HANG = set(PAW, 0.4, -0.5); // a fox's: the wrist let go
const SOFT = set(PAW, 0.2, -0.12);
const LIMP = set(PAW, 0.1, -0.7, 0, 9);
const UP = aim(OPEN, [0.2, 1, 0.25], [0.1, 0.15, 1], 12); // the lead hand: palm up, come on
const CURL = { ...UP, s: PAW };
const FEEL = aim(OPEN, [0.25, -0.45, 1], [0.2, 1, 0.45], 18); // out in front of a blow, the palm to the hero
const KNUCK = aim(FIST, [0.2, -1, 0.05], [0, 0, 1]); // a straight fist: the knuckles at him, the palm down
const HOOKED = set(FIST, 0.5, 0.05, 0, 26);
const RISING = aim(FIST, [0, 0.1, -1], [0, 1, 0]);
const BRACED = set(FIST, 0.1, 0, 0, 22);
const BITE = aim(CLAW, [0, -0.5, 1], [0.05, 1, 0.5], 30);
const TORN = aim(CLAW, [0, -1, 0.4], [0, 0.3, 1], 26); // drawn down through him
const PALM = aim(OPEN, [0, 0, 1], [0.15, 1, 0], 30);
const HIPPED = aim(PAW, [0.3, 1, -0.1], [0.1, 0, 1], 18); // drawn to the hip, the palm up: it turns over on the way out
const BALL = aim(OPEN, [0, 1, 0], [0.1, 0.25, 1], 20, true);
const FLOOR = aim(OPEN, [0, -1, 0], [0.25, 0, 1], 22);
const LAIN = aim(OPEN, [0, -1, 0.2], [0.25, 0.2, 1], 14), BESIDE = aim(PAW, [0.3, 1, 0], [0.1, 0, -1], 14); // he lies on his front: before his face, along his side
const JAWS = aim(OPEN, [0.1, 0.8, 0.6], [-0.1, 0.6, -0.8], 14);
const WIDE = aim(OPEN, [0.1, 0.35, 1], [-1, 0.35, 0.1], 22);
const TUCKED = aim(PAW, [0.8, 0, -0.6], [0.4, 0.6, 0.5], 16);
const HAMMER = set(FIST, 0.0, 0.0, 0, 24);
const COVER = aim(OPEN, [1, 0, 0.1], [0, 0.9, 0.5], 14); // over the other fist
const LAP = aim(PAW, [0.1, 1, 0.2], [0.8, 0, 0.6], 8);
/** What a paper self's clips ask for by name (selves.js). */
export const HOLDS = Object.freeze({ HANG, SOFT, UP, FEEL, KNUCK, BITE, TORN, FLOOR, WIDE, LAP });

// ---------------------------------------------------------------- the tracks
// [v, right, left]: from v on (0 the wind-up's start, 0.5 its cock, 1 the contact, past it as the keys' u); null: as it was
const PUNCHES = (hit, wait = SOFT) => [[0, wait, UP], [0.2, wait, FEEL], [0.56, hit, SOFT], [1.55, SOFT, SOFT], [2, HANG, UP]];
const KINDS = {
  jab: PUNCHES(KNUCK),
  cross: PUNCHES(KNUCK),
  hook: PUNCHES(HOOKED),
  uppercut: PUNCHES(RISING),
  backfist: PUNCHES(BRACED),
  palm: [[0, HIPPED, UP], [0.25, HIPPED, FEEL], [0.62, PALM, SOFT], [1.7, SOFT, SOFT], [2.1, HANG, UP]],
  hammer: [[0, SOFT, SOFT], [0.3, HAMMER, HAMMER], [1.7, SOFT, SOFT], [2.2, HANG, UP]],
  knee: [[0, SOFT, SOFT], [0.2, TORN, TORN], [1.5, SOFT, SOFT], [2, HANG, UP]],
  sweep: [[0, SOFT, FEEL], [0.7, WIDE, SOFT], [1.5, HANG, SOFT], [2, HANG, UP]],
  scatter: [[0, TUCKED, TUCKED], [0.72, WIDE, WIDE], [2, HANG, UP]],
  call: [[0, SOFT, UP], [0.62, WIDE, UP], [2, HANG, UP]],
  kick: [[0, SOFT, SOFT], [1.6, HANG, UP]],
  drive: [[0, SOFT, UP], [0.06, BALL, BALL], [0.62, PALM, SOFT], [1.7, SOFT, SOFT], [2.1, HANG, UP]],
  charge: [[0, SOFT, UP], [0.06, BALL, BALL], [0.7, WIDE, WIDE], [2, HANG, UP]],
};
/** A move's beat of its own way. */
const OWN = {
  foxBite: { 0: [[0, SOFT, UP], [0.2, SOFT, FEEL], [0.5, BITE, SOFT], [1.35, TORN, SOFT], [2, HANG, UP]] },
  foxPounce: { 0: [[0, FLOOR, FLOOR], [0.24, SOFT, SOFT], [0.4, BITE, BITE], [1.02, TORN, TORN], [1.9, SOFT, SOFT], [2.3, HANG, UP]] },
  greatPearl: { 0: [[0, JAWS, JAWS], [0.6, HAMMER, HAMMER], [1.7, SOFT, SOFT], [2.2, HANG, UP]] },
  foxVerdict: { 0: [[0, SOFT, SOFT], [0.6, FLOOR, FLOOR]], 1: [[0, JAWS, JAWS], [0.03, FLOOR, FLOOR], [0.3, JAWS, JAWS], [0.95, PALM, PALM]] },
  thousandBodies: { 0: [[0, SOFT, SOFT], [0.05, FLOOR, SOFT], [0.33, SOFT, SOFT], [0.8, WIDE, WIDE], [2, HANG, UP]] },
  tripoJab: { 0: [[0, SOFT, SOFT], [0.3, SOFT, KNUCK], [1.6, SOFT, SOFT], [2.4, HANG, UP]] },
  tripoWeave: { 0: [[0, SOFT, SOFT], [0.5, SOFT, HOOKED], [1.5, SOFT, SOFT]], 1: [[0, SOFT, SOFT], [0.4, KNUCK, SOFT], [1.6, SOFT, SOFT], [2.4, HANG, UP]] },
};
OWN.foxMantle = OWN.thousandBodies;
const DOWN = [[0, FLOOR, SOFT], [0.8, HANG, UP]]; // spent, on one knee (foxVerdict's recovery)

/** The track a beat's hands follow (once per realised beat). */
function trackOf(name, b) {
  const D = b.def, own = OWN[name]?.[b.index];
  if (own) return own;
  if (D.pearl === 'drive') return KINDS.drive;
  if (D.pearl === 'charge' || D.cast) return KINDS.charge;
  if (D.pack) return name === 'foxRing' || name === 'allAtOnce' ? KINDS.call : KINDS.scatter;
  const K = KINDS[D.mo?.kind] ?? KINDS.kick;
  if (!D.mo?.left) return K;
  return (K.left ??= K.map(([v, R, L]) => [v, L, R]));
}
/** Where a beat is at clip time `t`: 0 its start, 0.5 its cock, 1 the contact, 2 the follow-through's end. */
function phaseOf(b, t) {
  if (t >= b.impact) return 1 + (t - b.impact) / Math.max(0.05, b.F ?? b.A);
  const c = b.at(b.def.cock ?? 0.8), on = c + (b.H ?? 0);
  return t < c ? (0.5 * Math.max(0, t - b.start)) / Math.max(0.02, c - b.start) : 0.5 + (0.5 * Math.max(0, t - on)) / Math.max(0.02, b.impact - on);
}
/** Track `K` at `v` into `o`. */
export function follow(K, v, o) {
  for (const [at, R, L] of K) {
    if (at > v) break;
    if (R) o.R = R;
    if (L) o.L = L;
  }
  return o;
}

const _o = { R: HANG, L: UP };
/** What his hands do now: `d` himself, in the body he is drawn with. */
export function hisHands(d) {
  const br = d.brain, o = _o, kind = br.react?.kind;
  o.R = HANG;
  o.L = UP;
  if (d.mode === 'act' && br.act) {
    const a = br.act, t = d.pilot.animT;
    let b = a.beats[0];
    for (const x of a.beats) if (t >= x.start) b = x;
    if (a.name === 'foxVerdict' && t > a.recoveryStart) return follow(DOWN, (t - a.recoveryStart) / Math.max(0.1, a.end - a.recoveryStart), o);
    if (b) follow((b._hands ??= trackOf(a.name, b)), phaseOf(b, t), o);
  } else if (d.mode === 'react') {
    if (/ward|clash|parr|lock/i.test(kind ?? '')) o.R = o.L = BRACED;
    else o.R = o.L = /stagger|break|dizz|down|kneel/i.test(kind ?? '') ? LIMP : SOFT;
  } else if (d.mode === 'dying' || d.mode === 'dead') {
    // (a hand let go hangs from its wrist: as he lay there it went through the stones. The one he falls on is flat on them)
    const F = d.drawn?.B?.reacts, lies = F?.g?.lay ? F.T - F.g.lay[0] : -1;
    o.R = lies > 0 ? BESIDE : LIMP;
    o.L = lies > 0.12 ? LAIN : lies > -0.2 ? FLOOR : LIMP;
  } else if (d.mode === 'sleep') o.R = o.L = LAP;
  else if (d.mode === 'intro') {
    const t = d.pilot.animT;
    if (t < 0.6) o.R = o.L = LAP;
    else if (t < 1.5) (o.R = BRACED), (o.L = COVER);
    else if ((t > 1.95 && t < 2.05) || (t > 2.2 && t < 2.3)) o.L = CURL;
  } else {
    const g = d.pilot.groundVel, sp = g ? Math.hypot(g.x, g.z) : 0;
    if (sp > 3) o.R = o.L = SOFT;
    // (standing, now and then: the fingers curl twice)
    else if (sp < 1.2) {
      const c = (d.time * 0.23) % 1;
      if (c < 0.03 || (c > 0.065 && c < 0.095)) o.L = CURL;
    }
  }
  return o;
}
