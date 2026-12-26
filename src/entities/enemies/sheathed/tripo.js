import * as THREE from 'three';
import { DIM } from '../../player/model.js';
import { P } from '../../player/anim.js';
import { partGeometry, sub } from '../../player/heroGeo.js';
import { limbGeometry } from '../../../render/glyphGeometry.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { copyState } from '../duelist/copyState.js';
import { gaitMarks, mixStep, clipPhase, clipLift, clipDir, clipWay } from '../duelist/clipGait.js';

// LU WUSHENG ON HIS TRIPO MODEL (`?wsModel=tripo`; ADR-sheath-tripo). The owner, 2026-12-07: his body from a rigged Tripo AI
// model and his sword from a second one (docs/art/tripo/Wusheng.glb, wushengsword.glb; neither committed). The owner picked
// it, 2026-12-08: his body in the game (lookSwitch PICKED; `?wsModel=0` the Wanderer before), its hit reactions kept, his
// kneel kept for his death. The headless suites never see it (they keep the Wanderer: their budgets are of that figure).
//
// THE BODY is Wen Yao's way (thousandFox/tripo.js, ADR-fox-tripo, copied: the two fold together later): he is the hero's
// skeleton dressed in gear and drawn by the rigid batch (one bone per mesh), so scripts/blender/tripo_sheath.py cuts the
// model's mesh into rigid parts on the rig's joints by its skin weights (tripoParts.js, generated: `node
// scripts/blender/build-tripo-sheath.mjs`), each bend spread over TWEEN joints (a share of the child's turn each) so it
// folds instead of parting, in his own materials (gear.js's names: coat the robe, collar its pale undershirt, lining the
// frayed rust edges, leather the scarf, pants, hem the shin wraps, shirt the hair, the rope belt and the shoes, skin),
// filled from the model's own colours (TRIPO_TONE). The rig's shoulders and head joint come down to the model (TRIPO_RIG).
//
// THE SWORD (tripoSword.js, generated: `node scripts/blender/build-sheath-sword.mjs`): a straight double-edged blade, a
// brass guard and pommel, a corded black grip, scaled so its point meets his drawn point. The model has no scabbard: a
// flat one is fitted to the blade (black lacquer, a pale throat and cap: today's colours), and the sheath's three states
// keep their pieces' names (gear.js / sheathed.js: `sheathCarry` the scabbard in the hand with the hilt behind it,
// `sheathDrawn` the hilt in the hand, `sheathBlade` the bare blade; the left-wrist piece the scabbard with or without
// the hilt), so the draw, the click and every move run as they did. The gameplay spans (BLADE_SPAN) are today's.
//
// THE CLIPS (TripoMotion): the model's walk and run replace the animator's gait while he walks or runs forward or back
// (by ground speed, the cycle at his pace); its hit clips play over his flinch and his stagger (picked by where the blow
// landed, trimmed to the reaction's own time: TRIPO_REACT), and `?wsDeath=a` plays its defeat over his death. Every other
// pose is the animator's, on this body. The sword stays where the animator's hand holds it: when a clip moves the arm,
// the sword joint moves with the forearm (it is the body's child, posed by the hand's IK before the clip).

const HEADLESS = typeof location === 'undefined';
/** True on his Tripo model (the game's default, the owner's pick; `?wsModel=0` the Wanderer; read when a rig is built and
 *  when the module loads). */
export const wsTripo = () => !HEADLESS && lookOf('wsModel', '0', 'tripo') === 'tripo';
// (the parts, ~0.9 MB, loaded only when asked for)
const T = wsTripo() ? await import('./tripoParts.js') : null;
const SW = wsTripo() ? await import('./tripoSword.js') : null;
/** The generated tables (null without the switch). */
export const TRIPO = T;

// ---------------------------------------------------------------- his print and his colours
/**
 * His letters on the model (`?wsPrint=0|a`): a, one step finer along the hero's cell sizes and following his size on
 * screen (Wen Yao's pick, ADR-fox-tripo `?foxPrint=a`: more, smaller letters over the model's shapes); 0, the bosses'
 * fixed cell, as he prints today. Read when the level is built.
 */
export const WS_PRINT = Object.freeze({ a: Object.freeze({ fine: 1 }) });
export const wsPrint = () => (wsTripo() ? WS_PRINT[lookOf('wsPrint', 'a')] ?? null : null);

/** The model's colours as his fills (linear; the texture's medians, tripoParts TRIPO_INK, lifted to print on the grove's
 *  floor as the Wanderer's palette does: about twice the paint, look.js SHEATH_TONE). */
export const TRIPO_TONE = Object.freeze({
  coat: [0.3, 0.29, 0.29], // the dark grey robe
  collar: [0.62, 0.55, 0.5], // its pale undershirt
  lining: [0.62, 0.36, 0.2], // the frayed rust edges
  leather: [0.6, 0.59, 0.58], // the pale grey scarf
  pants: [0.22, 0.215, 0.21], // the trousers
  hem: [0.36, 0.33, 0.3], // the shin wraps
  shirt: [0.07, 0.06, 0.055], // the hair, the rope belt, the shoes
  skin: [0.9, 0.62, 0.48],
});
/** The fills on his rig's materials (sheathed.js _tint, after the Wanderer's lift). */
export function tintTripo(M) {
  if (!M) return;
  for (const k in TRIPO_TONE) M[k]?.uniforms?.uArtFill?.value.setRGB(...TRIPO_TONE[k]);
}

// ---------------------------------------------------------------- the parts
const GEO = new Map();
const bytes = (s) => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const scaled = (a, k) => {
  const f = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) f[i] = a[i] * k;
  return f;
};
/** Part `key` as a geometry with the hero's attributes, decoded once. */
function geo(key) {
  let g = GEO.get(key);
  if (g) return g;
  const P = T.TRIPO_PARTS[key];
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(scaled(new Int16Array(bytes(P.p).buffer), 1 / 8192), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(scaled(new Int8Array(bytes(P.nrm).buffer), 1 / 127), 3));
  g.setAttribute('aGUV', new THREE.BufferAttribute(scaled(new Int16Array(bytes(P.uv).buffer), 1 / 8192), 2));
  g.setAttribute('aPart', new THREE.BufferAttribute(scaled(bytes(P.k), 1 / 200), 1));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(P.i).buffer), 1));
  g.computeBoundingSphere();
  GEO.set(key, g);
  return g;
}

const QI = new THREE.Quaternion();
const V1 = new THREE.Vector3(1, 1, 1);
/** A joint between `src`'s parent and `src`: at src's place, turned `t` of src's own turn (and scale); self-posing. */
class Tween extends THREE.Object3D {
  constructor(src, t) {
    super();
    this.src = src;
    this.t = t;
  }

  updateMatrix() {
    const s = this.src;
    this.position.copy(s.position);
    this.quaternion.slerpQuaternions(QI, s.quaternion, this.t);
    this.scale.copy(V1).lerp(s.scale, this.t);
    super.updateMatrix();
  }
}

/** The rig joint named `j` ('pelvis', 'upperR', 'shinL' ...) on skeleton `k`. */
function jointOf(k, j) {
  if (k[j]?.isObject3D) return k[j];
  const s = j.slice(-1), n = j.slice(0, -1);
  if (n === 'upper' || n === 'fore') return k.arms[s][n];
  return k.legs[s]?.[n] ?? null;
}

/**
 * The model on a rig (gear.js `opted`, every body slot): the head slot clears the base head and moves the head joint down
 * to the model's neck; the chest slot moves the shoulders and hangs every part, each on its joint or a tween of its bend;
 * the others hang nothing (no stock hands: the model's own fists are on its forearms).
 */
export function buildTripoSlot(ctx) {
  if (!T) return undefined;
  const R = T.TRIPO_RIG;
  if (ctx.slot === 'head') {
    for (const m of [...ctx.head.children]) if (m.isMesh) ctx.head.remove(m);
    ctx.head.position.set(R.neck[0], R.neck[1], R.neck[2]);
    return undefined;
  }
  if (ctx.slot !== 'chest') return undefined;
  const sh = R.shoulder;
  ctx.arms.R.upper.position.set(-sh[0], sh[1], sh[2]);
  ctx.arms.L.upper.position.set(sh[0], sh[1], sh[2]);
  const tw = new Map();
  const at = (j) => {
    if (!j.startsWith('tw')) return jointOf(ctx, j);
    let o = tw.get(j);
    if (o) return o;
    const [k, a, b] = j.slice(2).split('_');
    o = new Tween(jointOf(ctx, b), Number(k) / T.TRIPO_NB);
    o.rotation.order = 'YXZ';
    if (ctx.slot) o.userData.slot = ctx.slot;
    jointOf(ctx, a).add(o);
    tw.set(j, o);
    return o;
  };
  for (const key of Object.keys(T.TRIPO_PARTS)) {
    const [j, mat] = key.split('.');
    const parent = at(j);
    if (parent) ctx.mesh(parent, geo(key), ctx.M[mat] ?? ctx.M.coat);
  }
  return undefined;
}

// ---------------------------------------------------------------- the sword
/** The sword's size and the scabbard fitted to it (m, sword space: the grip's centre at the hand, the blade along +Z).
 *  `tip`: where its point is drawn (today's blade ends at 1.13; the gameplay span, BLADE_SPAN, is unchanged). `wide` /
 *  `thick`: the scabbard's cross-section; `over`: how far it runs past the blade's point. */
export const TRIPO_SWORD = Object.freeze({ tip: 1.1, wide: 0.084, thick: 0.036, over: 0.03, mouth: -0.06 });
const SWORD_MAT = Object.freeze({ blade: 'armor', edge: 'bevel', grip: 'shirt', guard: 'facing' });
let SWORD_GEO = null;
/** The sword's parts at game size (decoded once, shared): { blade, edge, grip, guard, k, guardTop }. */
function swordGeos() {
  if (SWORD_GEO || !SW) return SWORD_GEO;
  const S = SW.SHEATH_SWORD, k = TRIPO_SWORD.tip / S.tip;
  const out = { k, guardTop: S.blade * k, len: (S.tip - S.blade) * k };
  for (const key of Object.keys(SW.SHEATH_SWORD_PARTS)) {
    const g = partGeometry(key, SW.SHEATH_SWORD_PARTS);
    g.scale(k, k, k);
    g.computeBoundingSphere();
    out[key] = g;
  }
  return (SWORD_GEO = out);
}
/** The scabbard from z0 along +Z, `len` long: flat to the blade's width, black lacquer with a pale throat and butt cap
 *  (gear.js scabbardGeos' pieces, pressed flat). */
function flatScabbard(z0, len) {
  const W = TRIPO_SWORD.wide, Th = TRIPO_SWORD.thick, r = Th / 2, kx = W / Th;
  const flat = (g) => g.scale(kx, 1, 1);
  const body = flat(limbGeometry({ length: len, r0: r, r1: r * 0.94, radial: 10, rings: 4 })).translate(0, 0, z0);
  const throat = flat(limbGeometry({ length: 0.05, r0: r + 0.004, r1: r + 0.004, radial: 10, rings: 1 })).translate(0, 0, z0);
  const cap = flat(limbGeometry({ length: 0.05, r0: r * 0.96 + 0.003, r1: r * 0.7, radial: 10, rings: 1 })).translate(0, 0, z0 + len - 0.05);
  return { body: sub(body, 0), throat: sub(throat, 0), cap: sub(cap, 1) };
}
/** The hilt's meshes (guard + pommel, grip) on `at`, its guard's blade side at z = `top`. */
function hiltOn(at, top, M, mk, name) {
  const G = swordGeos(), dz = top - G.guardTop, out = [];
  for (const key of ['guard', 'grip']) {
    const m = mk(at, G[key], M[SWORD_MAT[key]] ?? M.trim);
    m.position.z += dz;
    m.name = name;
    out.push(m);
  }
  return out;
}

/** His sword on the sword joint (gear.js `buildSword` on the model): carried, the scabbard in the hand just below its mouth
 *  and the hilt behind it; drawn, the hilt in the hand and the bare blade. */
export function buildTripoSword({ sword, M, mesh }) {
  const G = swordGeos();
  if (!G) return undefined;
  const D = TRIPO_SWORD, L = G.len + D.over;
  const sc = flatScabbard(D.mouth, L);
  const carry = [mesh(sword, sc.body, M.trim), mesh(sword, sc.throat, M.facing), mesh(sword, sc.cap, M.facing)];
  for (const m of carry) m.name = 'sheathCarry';
  carry.push(...hiltOn(sword, D.mouth, M, mesh, 'sheathCarry'));
  const drawnHilt = hiltOn(sword, G.guardTop, M, mesh, 'sheathDrawn');
  const blade = mesh(sword, G.blade, M[SWORD_MAT.blade]);
  blade.name = 'sheathBlade';
  const edge = mesh(sword, G.edge, M[SWORD_MAT.edge]);
  edge.name = 'sheathEdge';
  for (const m of [...drawnHilt, blade, edge]) m.visible = false;
  return { keep: [...carry, ...drawnHilt, blade, edge] };
}

/** The left-wrist piece on the model (gear.js buildOffSheath's twin): the scabbard from the hand back (+Z), the hilt in its
 *  mouth (`hilt`, shown while the blade is in); no fist of its own (the model's left hand holds it). */
export function buildTripoOffSheath(M) {
  const G = swordGeos();
  if (!G) return null;
  const root = new THREE.Object3D();
  root.name = 'sheathOff';
  root.rotation.order = 'YXZ';
  const add = (p, g, mat) => {
    const m = new THREE.Mesh(g, mat);
    p.add(m);
    return m;
  };
  const sc = flatScabbard(0, G.len + TRIPO_SWORD.over);
  for (const [g, mat] of [[sc.body, M.trim], [sc.throat, M.facing], [sc.cap, M.facing]]) add(root, g, mat).name = 'sheathOffScabbard';
  const hilt = hiltOn(root, 0, M, add, 'sheathOffHilt');
  return { root, hilt, streamers: [] };
}

// ---------------------------------------------------------------- the clips
const CLIPS = new Map();
/** Clip `name` decoded once: { n, dur, speed, q: Float32Array (frames x joints x 4), hip: Float32Array (frames x 3) }. */
export function clipOf(name) {
  if (!T) return null;
  let C = CLIPS.get(name);
  if (C !== undefined) return C;
  const D = T.TRIPO_CLIPS[name];
  if (!D) {
    CLIPS.set(name, null);
    return null;
  }
  const q = new Int16Array(bytes(D.q).buffer), h = new Int16Array(bytes(D.hip).buffer);
  C = { name, n: D.n, dur: D.dur, speed: D.speed, q: scaled(q, 1 / 32767), hip: scaled(h, 1 / 8192), nj: T.TRIPO_CLIP_JOINTS.length };
  for (let f = 0; f < C.n; f++) {
    for (let j = 0; j < C.nj; j++) {
      const o = (f * C.nj + j) * 4, Q = C.q;
      const l = Math.hypot(Q[o], Q[o + 1], Q[o + 2], Q[o + 3]) || 1;
      for (let i = 0; i < 4; i++) Q[o + i] /= l;
    }
  }
  CLIPS.set(name, C);
  return C;
}

const frameAt = (C, s, loop) => {
  const x = (s / C.dur) * (loop ? C.n : C.n - 1);
  if (loop) return ((x % C.n) + C.n) % C.n;
  return Math.min(C.n - 1, Math.max(0, x));
};

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _uq0 = new THREE.Quaternion(), _uq1 = new THREE.Quaternion(), _uqp = new THREE.Quaternion();
const _h = new THREE.Vector3(), _h0 = new THREE.Vector3(), _h2 = new THREE.Vector3(), _e = new THREE.Euler();
const _bi = new THREE.Matrix4(), _f0 = new THREE.Matrix4(), _f1 = new THREE.Matrix4(), _sm = new THREE.Matrix4(), _sv = new THREE.Vector3();
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function sampleQ(C, x, j, loop, out) {
  const f0 = Math.floor(x), f1 = loop ? (f0 + 1) % C.n : Math.min(C.n - 1, f0 + 1), t = x - f0;
  const a = (f0 * C.nj + j) * 4, b = (f1 * C.nj + j) * 4, Q = C.q;
  _qa.set(Q[a], Q[a + 1], Q[a + 2], Q[a + 3]);
  _qb.set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]);
  return out.slerpQuaternions(_qa, _qb, t);
}
function sampleHip(C, x, loop, out) {
  const f0 = Math.floor(x), f1 = loop ? (f0 + 1) % C.n : Math.min(C.n - 1, f0 + 1), t = x - f0, H = C.hip;
  return out.set(H[f0 * 3] + (H[f1 * 3] - H[f0 * 3]) * t, H[f0 * 3 + 1] + (H[f1 * 3 + 1] - H[f0 * 3 + 1]) * t, H[f0 * 3 + 2] + (H[f1 * 3 + 2] - H[f0 * 3 + 2]) * t);
}

/** The walk below walkRun[0] m/s, the run above [1]; how fast the gait comes in and goes; the share shown by how straight
 *  forward (or back) he moves (a strafe stays the animator's). `armL` / `armR`: how much of the clip's swing each arm
 *  takes in the gait (the right hand carries the sheathed sword: it swings less). */
export const TRIPO_MOTION = Object.freeze({ walkRun: [1.7, 3.4], fade: 0.15, mixFade: 0.25, minSpeed: 0.35, straight: [0.55, 0.85], armL: 1, armR: 0.55 });

/**
 * The hit clips over his reactions (`kind`: the brain's reaction): `to` the share of the reaction over which the clip runs
 * from its start to `peak` s (its jolt), `out` the share from which it fades back to the animator's pose. The clip by where
 * the blow landed (pickHit). Trimmed: a flinch is the engine's 0.26 s, a stagger its 0.8 s; the clips' long recoveries
 * (1.3 - 1.8 s) never play, so they do not slow the fight.
 */
export const TRIPO_REACT = Object.freeze({
  flinch: Object.freeze({ to: 0.55, out: 0.55, w: 0.9 }),
  stagger: Object.freeze({ to: 0.6, out: 0.6, w: 1 }),
  peak: Object.freeze({ hitHead: 0.42, hitGut: 0.42, hitSide: 0.38, hitBody1: 0.36, hitBody2: 0.5 }),
  // the sword arm's share of the clip, its upper arm held in the WORLD (the clips are unarmed: at full weight the arm
  // flew out with the sword in it, and the chest's twist alone still swung the sword out flat at his side)
  armR: 0.2,
  in: 0.1, // s: ... and how long it takes to be all there on the body he is drawn with (there in one frame it threw his free hand 40 cm)
});
/** Which clip answers a blow (`R`: the duelist's _reactHit): high on him the head clip, a thrust the stomach clip, a cut
 *  across from his side the side clip, else the two body clips in turn (a heavy blow the bigger one). */
export function pickHit(d, R, n) {
  if (!R) return n & 1 ? 'hitBody2' : 'hitBody1';
  const y = R.point && Number.isFinite(R.point.y) ? R.point.y - (d.position?.y ?? 0) : NaN;
  if (y > 1.38 || R.part === 'head') return 'hitHead';
  if (R.thrust === 1) return 'hitGut';
  if (R.heavy) return 'hitBody2';
  const yw = d.yaw ?? 0, fx = Math.sin(yw), fz = Math.cos(yw);
  const side = Math.abs(-R.dir.x * fz + R.dir.z * fx), front = Math.abs(R.dir.x * fx + R.dir.z * fz);
  if (side > front * 1.4) return 'hitSide';
  return n & 1 ? 'hitBody2' : 'hitBody1';
}
/** `?wsDeath=a`: the model's defeat over his death (0: his kneel, as today). Its span: from `from` s to `to` s of the clip
 *  over the death clip's 2.4 s, then held. */
export const TRIPO_DEATH = Object.freeze({ from: 0, to: 4.4 });
export const wsDeath = () => lookOf('wsDeath', '0') === 'a';

// (his hips and legs among the clips' joints: `under`)
const HIPS = T ? T.TRIPO_CLIP_JOINTS.indexOf('pelvis') : -1, UNDER = T ? T.TRIPO_CLIP_JOINTS.map((j) => /^(pelvis|thigh|shin|foot)/.test(j)) : [];

/** The model's clips over the animator's pose, on his rig. */
export class TripoMotion {
  constructor(rig, pilot, host) {
    this.rig = rig;
    this.pilot = pilot;
    this.host = host;
    this.joints = T ? T.TRIPO_CLIP_JOINTS.map((j) => jointOf(rig, j)) : [];
    this.armW = T ? T.TRIPO_CLIP_JOINTS.map((j) => (j.endsWith('L') && /^(upper|fore)/.test(j) ? TRIPO_MOTION.armL : j.endsWith('R') && /^(upper|fore)/.test(j) ? TRIPO_MOTION.armR : 1)) : [];
    this.hitW = T ? T.TRIPO_CLIP_JOINTS.map((j) => (j.endsWith('R') && /^(upper|fore|hand)/.test(j) ? TRIPO_REACT.armR : 1)) : [];
    this.walk = clipOf('walk');
    this.run = clipOf('run');
    this.marks = null; // where its feet land (duelist/clipGait.js; the drawn body's)
    this.u = 0;
    this.wLoco = 0;
    this.dir = 1;
    this.k = 0;
    this.react = null; // the reaction a hit clip plays over: { R (the brain's react object), C }
    this.nHit = 0;
    this.death = wsDeath() ? clipOf('defeat') : null;
  }

  /** The hit clip over a reaction now: { C, s (clip s), s0, w }, or null. */
  _reactNow() {
    const d = this.host, br = d?.brain, R = br?.react;
    if (!R || d.mode !== 'react') {
      this.react = null;
      return null;
    }
    const P = TRIPO_REACT[R.kind];
    if (!P) return null;
    if (this.react?.R !== R) {
      const name = pickHit(d, d._reactHit, this.nHit++);
      this.react = { R, C: clipOf(name), peak: TRIPO_REACT.peak[name] ?? 0.4, st: { C: null, s: 0, s0: 0, w: 0, t: 0 } };
    }
    const H = this.react, C = H.C;
    if (!C) return null;
    const dur = Math.max(0.05, R.clip?.dur ?? 0.3), u = R.t / dur;
    const st = H.st;
    st.C = C;
    st.t = R.t;
    st.s0 = 0;
    st.s = H.peak * smooth(0, P.to, u) ** 0.8;
    st.w = P.w * smooth(0, 0.08, u) * (1 - smooth(P.out, 1, u));
    return st.w > 0.003 ? st : null;
  }

  /** The body he is drawn with (`?anatomy=react`): the hips of the hit clip that plays, into the pose `p` before his legs are laid
   *  (duelist/drawnReact.js `under`). The clip's own legs stood where the model's guard has them: his feet were half a metre off
   *  their spots in one frame, and back in another as it let go. They stand and step like any man's; all over them is the clip's.
   *  → how much of the clip there is. */
  under(p) {
    const st = this._reactNow();
    if (!st) return 0;
    const C = st.C, x = frameAt(C, st.s, false);
    _q2.setFromEuler(_e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ]));
    _e.setFromQuaternion(_q2.slerp(sampleQ(C, x, HIPS, false, _q1), st.w));
    p[P.pelvX] = _e.x;
    p[P.pelvY] = _e.y;
    p[P.pelvZ] = _e.z;
    sampleHip(C, x, false, _h);
    sampleHip(C, frameAt(C, st.s0, false), false, _h0);
    p[P.bodyX] += (_h.x - _h0.x) * st.w;
    p[P.bodyY] += (_h.y - _h0.y) * st.w;
    p[P.bodyZ] += (_h.z - _h0.z) * st.w;
    return st.w;
  }

  _deathNow() {
    const d = this.host, C = this.death;
    if (!C || (d.mode !== 'dying' && d.mode !== 'dead')) return null;
    const t = d.brain?.clipT ?? 0, dur = d.brain?.clip?.dur ?? 2.4;
    const st = (this._dst ??= { C, s: 0, s0: TRIPO_DEATH.from, w: 1 });
    st.s = TRIPO_DEATH.from + (TRIPO_DEATH.to - TRIPO_DEATH.from) * Math.min(1, t / dur);
    st.w = smooth(0, 0.15, t);
    return st;
  }

  step(anim, dt, updateWorld) {
    if (!T) return;
    const r = this.rig, pl = this.pilot;
    const mv = this._deathNow() ?? this._reactNow();
    const g = pl?.groundVel, sp = g ? Math.hypot(g.x || 0, g.z || 0) : 0;
    const yaw = Number.isFinite(pl?.yaw) ? pl.yaw : r.root.rotation.y;
    const fwd = sp > 1e-3 ? ((g.x || 0) * Math.sin(yaw) + (g.z || 0) * Math.cos(yaw)) / sp : 0;
    const M = TRIPO_MOTION;
    // (turning about, forward to back: the clip goes out first and comes in again the other way round. Run backward at once it threw a leg; and
    // forward, for a way that is behind him by then, it swung his hips right round over the foot he stood on)
    const dir = clipDir(anim, fwd < 0), over = !!anim.pieces?.walk && ((dir !== this.dir && this.wLoco > 0.05) || dir * fwd < 0);
    const loco = !over && !mv && anim.key === 'loco' && sp > M.minSpeed ? smooth(M.straight[0], M.straight[1], Math.abs(fwd)) : 0;
    if (dt > 0) this.wLoco += (loco - this.wLoco) * Math.min(1, dt / (over ? 0.04 : M.fade));
    if (loco > 0.01) this.dir = dir;
    const wm = mv ? mv.w : 0;
    anim.clipGoes = this.wLoco;
    if (this.wLoco < 0.003 && wm < 0.003) {
      this.wLoco = Math.max(0, this.wLoco);
      return;
    }
    // (the sword joint is the body's child, posed at the hand by the animator: where the forearm is now, in the body)
    r.body.updateMatrixWorld(true);
    const fore = r.arms.R.fore;
    _bi.copy(r.body.matrixWorld).invert();
    _f0.multiplyMatrices(_bi, fore.matrixWorld);
    const W = this.walk, Rn = this.run;
    const kT = smooth(M.walkRun[0], M.walkRun[1], sp);
    if (dt > 0) this.k += (kT - this.k) * Math.min(1, dt / M.mixFade);
    const k = this.k;
    // (the body he is drawn with, `?anatomy=walk`: the clip on that animator's own stride, going the way he goes)
    const own = !!anim.pieces?.walk && !!W && !!Rn;
    if (own) {
      this.marks ??= [W, Rn].map((C) => gaitMarks(anim, (j, u, q) => sampleQ(C, frameAt(C, u * C.dur, true), T.TRIPO_CLIP_JOINTS.indexOf(j), true, q), (u) => sampleHip(C, frameAt(C, u * C.dur, true), true, _h).y));
      mixStep(anim.clipStep, this.marks[0], this.marks[1], k);
    }
    if (W && Rn && dt > 0 && loco > 0) {
      const stride = (1 - k) * W.speed * W.dur + k * Rn.speed * Rn.dur;
      if (stride > 0.05) this.u = (((this.u + (this.dir * dt * Math.max(sp, 0.4)) / stride) % 1) + 1) % 1;
    }
    const wl = this.wLoco * (1 - wm), stands = wm > 0.003 && mv !== this._dst && !!anim.pieces?.react && !!anim.reacts?.on; // (`under`)
    if (wl > 0.003 && W && Rn) {
      const uw = own ? clipPhase(this.marks[0], anim, this.dir) : this.u, ur = own ? clipPhase(this.marks[1], anim, this.dir) : this.u;
      const xw = frameAt(W, uw * W.dur, true), xr = frameAt(Rn, ur * Rn.dur, true);
      for (let j = 0; j < this.joints.length; j++) {
        const J = this.joints[j];
        if (!J) continue;
        sampleQ(W, xw, j, true, _q1);
        sampleQ(Rn, xr, j, true, _q2);
        J.quaternion.slerp(_q1.slerp(_q2, k), wl * this.armW[j]);
      }
      sampleHip(W, xw, true, _h);
      sampleHip(Rn, xr, true, _h2);
      _h.lerp(_h2, k);
      r.body.rotation.x *= 1 - wl;
      r.body.rotation.z *= 1 - wl;
      r.body.position.y += (DIM.pivot + _h.y - r.body.position.y) * wl;
      r.body.position.x += (_h.x - r.body.position.x) * wl;
      if (own) {
        r.body.position.y += (clipLift(this.marks[0], uw) * (1 - k) + clipLift(this.marks[1], ur) * k) * wl;
        clipWay(r, anim, wl, this.dir);
      }
    }
    anim.clipLegs = Math.max(wl, stands ? 0 : wm);
    if (wm > 0.003) {
      const C = mv.C, x = frameAt(C, mv.s, false), hit = mv !== this._dst, w = stands ? wm * smooth(0, TRIPO_REACT.in, mv.t) : wm;
      // (a hit clip: the sword arm keeps most of its turn IN THE WORLD, not on the chest: the clips are unarmed and
      // their chest twist alone swung the sword out flat at his side. Its turn before the clip, then put back below)
      const up = r.arms.R.upper;
      if (hit && up) up.getWorldQuaternion(_uq0);
      for (let j = 0; j < this.joints.length; j++) {
        const J = this.joints[j];
        if (J && !(stands && UNDER[j])) J.quaternion.slerp(sampleQ(C, x, j, false, _q1), hit ? w * this.hitW[j] : wm);
      }
      if (hit && up?.parent) {
        up.parent.updateMatrixWorld(true);
        up.getWorldQuaternion(_uq1);
        _uq0.slerp(_uq1, TRIPO_REACT.armR);
        up.parent.getWorldQuaternion(_uqp);
        up.quaternion.copy(_uqp.invert().multiply(_uq0));
      }
      // the body: the clip's hips from where they stood at its start (its sway and its sink), over the animator's
      sampleHip(C, x, false, _h);
      sampleHip(C, frameAt(C, mv.s0, false), false, _h0);
      if (!stands) {
        r.body.position.x += (_h.x - _h0.x) * wm;
        r.body.position.z += (_h.z - _h0.z) * wm;
      }
      if (hit) r.body.position.y += stands ? 0 : (_h.y - _h0.y) * wm;
      else {
        // (the fall: its hips' height as it is, not from his: the animator's death pose sinks and tilts him already,
        // and the clip's drop over it left him half a metre under the floor)
        r.body.position.y += (DIM.pivot + _h.y - r.body.position.y) * wm;
        r.body.rotation.x *= 1 - wm;
        r.body.rotation.z *= 1 - wm;
      }
    }
    // ---- the sword with the hand: the forearm's move in the body, applied to the sword joint
    r.body.updateMatrixWorld(true);
    _f1.multiplyMatrices(_bi.copy(r.body.matrixWorld).invert(), fore.matrixWorld);
    _sm.compose(r.sword.position, r.sword.quaternion, _sv.copy(r.sword.scale));
    _sm.premultiply(_f0.invert()).premultiply(_f1);
    _sm.decompose(r.sword.position, r.sword.quaternion, _sv);
    if (updateWorld) r.root.updateMatrixWorld(true);
    else r.body.updateMatrixWorld(true);
  }
}

/** The clips on his animator: its update, then the clip's (sheathed.js). */
export function installTripo(anim, rig, pilot, host) {
  if (!T || !anim || anim._tripo) return null;
  const motion = new TripoMotion(rig, pilot, host);
  const orig = anim.update;
  // (the animator resets the body, pelvis, spine and head each frame, never the chest: its rest is put back first)
  const chestRest = rig.chest ? rig.chest.quaternion.clone() : null;
  anim.update = function update(dt, updateWorld = true, ...rest) {
    if (chestRest) rig.chest.quaternion.copy(chestRest);
    const res = orig.call(this, dt, updateWorld, ...rest);
    motion.step(this, dt, updateWorld);
    return res;
  };
  anim._tripo = motion;
  motion.chestRest = chestRest;
  return motion;
}

const OWN = new Set(['rig', 'pilot', 'host', 'chestRest']);
/** The same clips over the animator he is drawn with (duelist/drawnBody.js `D`), from where `d`'s own are. */
export function overTripo(D, d) {
  const from = d.anim._tripo;
  if (!from) return;
  if (from.chestRest) d.rig.chest.quaternion.copy(from.chestRest);
  const own = installTripo(D.B, d.rig, D.pilot, D.view);
  copyState(own, from, OWN);
  if (D.B.reacts) D.B.reacts.under = (p) => own.under(p);
}
