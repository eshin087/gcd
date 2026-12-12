import * as THREE from 'three';
import { clamp, smoothstep } from '../../core/math.js';
import { SCALE } from './tuning.js';
import { WYRM_CLAW } from './tuningMotion.js';
import { WYRM_REACH } from './tuningReach.js';
import { clawsShaped, clawsSwat } from './pawTells.js';
import { clawWristMark } from './polish/clawwrist.js';

// THE KEYED CLAW BLOWS (`?wyrmPaws=d`, ADR-wyrm-claws). A claw blow is a timeline of keys (tuningMotion.js WYRM_CLAW)
// played on a spline, instead of a target the paw eases toward and holds: the paw moves in arcs, slows into each
// extreme and out of it, passes the contact at full speed and follows through; the body has its own keys a little
// ahead of the paw. Each frame the attack (attacks.js swipeWindup / swipeActive / swipeRecover) asks for the frame
// at its phase and progress; this writes the pose: the paw's target (pawOv), its shape (pawAim: the claws' direction
// and the elbow's side, which the GLB model follows) and the body's pitch, roll, twist and crouch.
//
// The spline: a monotone cubic (Fritsch-Carlson) per channel through the keys at their real times (the phases'
// durations as this blow plays them), so nothing overshoots its keys, every extreme is eased into and out of, and the
// speed is continuous across the phases. The paw's channels run in the CHEST's frame (the body carries the paw); the
// first key is where the paw, the body and the elbow are as the blow starts, so it never jumps.

const S = SCALE;
// the rake inside a string (`rakeChain`, tuningMotion.js): the rake's keys without the recovery's paw keys (the body's
// stay); the paw falls straight down from where the strike left it (`drop`, DROP)
const CHAIN = Object.freeze({
  ...WYRM_CLAW.rake,
  plant: 0.2,
  plantAt: null,
  drop: true,
  keys: Object.freeze(WYRM_CLAW.rake.keys.map((K) => (K.ph !== 'r' ? K : { ph: 'r', k: K.k, pitch: K.pitch, roll: K.roll, twist: K.twist, lower: K.lower }))),
});
// (`?wyrmPaws=f`: the swat in the rake's place. In a string the next windup sits the body back and lifts the shoulders
// straight after the strike, and a paw planted out front in the recovery ran out of reach (it hung in the air, then
// jumped 0.6 - 1.8 m onto its clamped spot; drawn back home in a keyed step, the home itself left the reach): there it
// slaps nearer its home (`chainAt`), its drag ends inside the strike (`chainDragT`) while the body is still down on
// it, it is not held, and the gait steps it home at once (`restep` 0))
const SWAT_CHAIN = Object.freeze({
  ...WYRM_CLAW.swat,
  plantAt: WYRM_CLAW.swat.chainAt ?? WYRM_CLAW.swat.plantAt,
  restep: 0,
  slap: Object.freeze({ ...WYRM_CLAW.swat.slap, hold: 0, dragT: WYRM_CLAW.swat.slap.chainDragT ?? 0.05, drag: WYRM_CLAW.swat.slap.chainDrag ?? 0.2 }),
});
const clawOf = (kind, w) => {
  if (clawsSwat() && (kind === 'rake' || kind === 'rakeChain')) return kind === 'rakeChain' || w?.inString ? SWAT_CHAIN : WYRM_CLAW.swat;
  return kind === 'rakeChain' ? CHAIN : WYRM_CLAW[kind] ?? WYRM_CLAW.rake;
};
/** The rake's spec as played (the swat's on `?wyrmPaws=f`): its turn, lunge and restep. */
export const rakeSpec = (w) => clawOf('rake', w);
const PH = { w: 0, a: 1, r: 2 };
const NOMINAL = [0.8, 0.25, 0.7]; // (s) a phase not seen yet
const DROP = 0.14; // (s) a string's rake: the paw's fall from where the strike left it to the ground
const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _t = new Float64Array(16), _y = new Float64Array(16);

/** Monotone cubic Hermite through (t[i], y[i]), i < n, at time x. `endFree`: the last key keeps its incoming speed. */
function mono(t, y, n, x, endFree = false) {
  if (n === 1 || x <= t[0]) return y[0];
  if (x >= t[n - 1]) return y[n - 1];
  let i = 0;
  while (i < n - 2 && x > t[i + 1]) i++;
  const h = t[i + 1] - t[i];
  if (!(h > 1e-6)) return y[i + 1];
  const slope = (j) => {
    // the tangent at key j (Fritsch-Carlson: zero at an extreme, the secants' mean elsewhere, limited)
    if (j === 0) return 0;
    const dPrev = (y[j] - y[j - 1]) / Math.max(1e-6, t[j] - t[j - 1]);
    if (j === n - 1) return endFree ? dPrev : 0;
    const dNext = (y[j + 1] - y[j]) / Math.max(1e-6, t[j + 1] - t[j]);
    if (dPrev * dNext <= 0) return 0;
    const m = (dPrev + dNext) / 2;
    const lim = 3 * Math.min(Math.abs(dPrev), Math.abs(dNext));
    return Math.sign(m) * Math.min(Math.abs(m), lim);
  };
  const m0 = slope(i), m1 = slope(i + 1);
  const s = (x - t[i]) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m1;
}

/** The chest's frame (model units, x mirrored by side): world -> chest and back. */
function chestM(d) {
  const c = d.model?.chest;
  if (!c) return null;
  c.updateWorldMatrix(true, false);
  _m.copy(c.matrixWorld);
  _mi.copy(_m).invert();
  return c;
}

/** The blow's clock: a key's time (s from the windup's start) with the phases' durations as played. */
const keyTime = (C, ph, k) => {
  const p = PH[ph] ?? 0;
  let t = 0;
  for (let i = 0; i < p; i++) t += C.durs[i];
  return t + k * C.durs[p];
};

/** Start a blow on `w` (the rake's state object: side, wi): the first key is the paw, elbow and body as they are. */
function begin(d, w, spec) {
  const pt = d.rig.pt.arms[w.wi], s = d.rig.s, side = w.side;
  const ch = chestM(d);
  const C = (w.ck = { spec, durs: NOMINAL.slice(), first: {}, plant: null, planted: false, aimW: null, aimed: false, to: null });
  const toe = _v.copy(pt.toe).applyMatrix4(_mi);
  C.first.toe = [toe.x * side, toe.y, toe.z];
  ch.getWorldQuaternion(_q).invert(); // (the matrix carries the rig's scale: not a rotation matrix)
  const dir = _v.subVectors(pt.toe, pt.wrist).normalize().applyQuaternion(_q);
  C.first.dir = [dir.x * side, dir.y, dir.z];
  const mid = _v2.addVectors(pt.shoulder, pt.wrist).multiplyScalar(0.5);
  const pole = _v.subVectors(pt.elbow, mid).normalize().applyQuaternion(_q);
  C.first.pole = [pole.x * side, pole.y, pole.z];
  C.first.pitch = s.pitch ?? 0;
  C.first.roll = (s.roll ?? 0) * side;
  C.first.twist = (s.twist ?? 0) * side;
  C.first.lower = s.lower ?? 0;
  C.first.curl = s.pawCurl?.[w.wi] ?? 0;
  C.first.sole = s.pawSole?.[w.wi] ?? 0;
  return C;
}

/** One channel's value at time x: the first key, then every key that has it (component c of an array, or a number). */
function channel(C, keys, name, c, x, endFree = false, extra = null) {
  let n = 0;
  const f = C.first[name];
  _t[n] = 0;
  _y[n++] = c < 0 ? f : f[c];
  for (const K of keys) {
    const v = K[name];
    if (v === undefined) continue;
    if (n >= 15) break;
    _t[n] = keyTime(C, K.ph, K.k);
    _y[n++] = c < 0 ? v : v[c];
  }
  if (extra) {
    _t[n] = extra.t;
    _y[n++] = c < 0 ? extra.v : extra.v[c];
  }
  return mono(_t, _y, n, x, endFree);
}

/**
 * The frame of a keyed claw blow. `ph` 'w' | 'a' | 'r', `k` 0..1 of it, `dur` its duration as played (s), `kind` a
 * WYRM_CLAW entry's name. Writes the pose; returns true on the frame the paw plants (the recovery's `plant` key).
 */
export function clawFrame(d, w, kind, ph, k, dur, dt) {
  const P = clawOf(kind, w);
  if (!chestM(d) || !d.rig?.pt?.arms?.[w.wi]) return false; // (no model yet: nothing to key)
  if (P.slap) clawWristMark(d, w.wi); // (`?clawWrist=a`: the swat's paw, for the GLB's wrist: polish/clawwrist.js)
  const C = w.ck ?? begin(d, w, P);
  C.slapNow = false;
  const pose = d.pose, side = w.side, wi = w.wi, ov = pose.pawOv[wi], aim = pose.pawAim[wi];
  const pi = PH[ph] ?? 0;
  if (dur > 0.02) C.durs[pi] = dur;
  const x = keyTime(C, ph, clamp(k, 0, 1));
  const ch = chestM(d);
  ch.getWorldQuaternion(_q);
  const keys = P.keys;

  // the body: its keys played `lead` s ahead of the paw's (the rig smooths the body ~0.05 s behind its targets: played
  // on the paw's clock, the body followed the paw), the lead taken up over the blow's first 2 x lead s (at once, a new
  // blow's body jumped 0.1 s into its keys: the chest turned 285 deg/s as the claw combo's second claw began)
  const lead = P.lead ?? 0, xb = lead > 0 ? x + lead * Math.min(1, x / (2 * lead)) : x;
  pose.pitch = channel(C, keys, 'pitch', -1, xb);
  pose.roll = side * channel(C, keys, 'roll', -1, xb);
  pose.twist = side * channel(C, keys, 'twist', -1, xb);
  pose.lower = channel(C, keys, 'lower', -1, xb);
  // (inside a string the next windup writes the body after this, so its own targets need the soft rate: at 20 the chest
  // bounced 0.44 m up in a frame out of the strike's drop)
  pose.bodyRate = P.drop && pi === 2 ? 6 : 20;
  pose.stanceF = 0.15;
  pose.strideF = -0.3 * smoothstep(0, 0.6, pi === 0 ? k : 1) * (pi === 2 ? 1 - smoothstep(0.3, 1, k) : 1);

  // the aim (once, as the strike starts; a blow with its own end point, `to`, has none)
  if (P.aim !== false && pi >= 1 && !C.aimed) clawAim(d, w, C, P);
  if (C.planted) {
    // the paw lets go over ~0.15 s (pawSoft, anim.js): the toe holds its spot, the wrist eases into the stance
    ov.pos.copy(C.plant);
    ov.w = 0;
    pose.pawOvRate = 14;
    aim.w = 0;
    // (the swat: held there under the weight a moment before the gait may step it home)
    if (P.slap?.hold > 0 && (C.held = (C.held ?? 0) + dt) < P.slap.hold) pose.pawHold[wi] = true;
    return false;
  }

  // the paw: its keys in the chest's frame, then the plant (on the ground: `plantAt` in the root's frame, where the paw
  // comes down beside the body as it is then, or the blow's own end point `to`, world), carried into the chest's frame
  // this frame
  const plantPh = P.plantPh ?? 'r', pp = PH[plantPh];
  const tPlant = keyTime(C, plantPh, P.plant);
  // (`drop`, a rake inside a string: its recovery is squeezed under the next windup, which moves the body (the lunge
  // bite sits back, the shoulders rise 1.5 m): the paw falls from where the strike left it onto its own stance spot
  // (the gait's home), pulled each frame into the reach of the shoulder as it is then (so the landing spot moves with
  // the body and the plant is where the paw already is), over DROP s, faster as it lands, and plants there)
  if (P.drop && pi === 2) {
    const home = d.rig.gait?.limbs?.[2 + wi]?.home;
    if (!C.hover) {
      C.hover = d.rig.pt.arms[wi].toe.clone();
      C.dropTo = new THREE.Vector3();
      C.dropT = 0;
    }
    if (home && Number.isFinite(home.x + home.z)) C.dropTo.set(home.x, 0, home.z);
    else C.dropTo.set(C.hover.x, 0, C.hover.z);
    d.rig.clampPaw(wi, C.dropTo);
    C.dropT += dt;
    const u = clamp(C.dropT / DROP, 0, 1);
    ov.pos.lerpVectors(C.hover, C.dropTo, u * u);
    ov.w = 1;
    pose.pawOvRate = 40;
    if (!clawsShaped()) pose.pawLine[wi] = 1;
    if (u >= 1) {
      C.planted = true;
      C.plant = d.rig.clampPaw(wi, ov.pos.clone().setY(0));
      ov.pos.copy(C.plant);
      pose.pawPlant[wi] = true;
      pose.pawSoft = true;
      return true;
    }
    return false;
  }
  let extra = null;
  if (P.plantAt) {
    // (the swat's slap pulled into the reach: `slapW`, clawAim)
    const sw = C.slapW;
    const p = d.rootPt(_v, side * P.plantAt[0] + (sw?.x ?? 0), 0, P.plantAt[1] + (sw?.z ?? 0)).applyMatrix4(_mi);
    extra = { t: tPlant, v: [p.x * side, p.y, p.z] };
  } else if (C.to) {
    const p = _v.copy(C.to).applyMatrix4(_mi);
    extra = { t: tPlant, v: [p.x * side, p.y, p.z] };
  }
  const tx = channel(C, keys, 'toe', 0, x, !!extra, extra), ty = channel(C, keys, 'toe', 1, x, !!extra, extra), tz = channel(C, keys, 'toe', 2, x, !!extra, extra);
  ov.pos.set(tx * side, ty, tz).applyMatrix4(_m);
  // the aim: the strike bent toward the hero, by at most WYRM_REACH.aim, ramped in over its first half (and kept to
  // the plant)
  if (C.aimW) {
    // (ramped in over the strike's first half, eased down to plantAim by the plant)
    const r = pi === 1 ? smoothstep(0, 0.5, k) : pi === 2 ? 1 - (1 - (P.plantAim ?? 1)) * smoothstep(0, P.plant, k) : 1;
    const c = Math.cos(d.yaw), sn = Math.sin(d.yaw);
    ov.pos.x += (C.aimW.x * c + C.aimW.z * sn) * S * r;
    ov.pos.z += (-C.aimW.x * sn + C.aimW.z * c) * S * r;
  }
  if (P.slap && pi >= 1) {
    // (the swat: the paw kept within the leg's reach of the ground as it comes down to it: the aim and the body's drop
    // put the slap past, and the paw jumped 1.4 m in a frame onto the reach as it touched. The slap key is held to the
    // reach as the aim is taken (clawAim `slapW`); this catches the rest, eased in from half way through the strike
    // (from a third it pulled the high paw back mid-swing, a kink of 0.8 m/frame of change; eased in by the paw's
    // height instead, it bit late and hard as the paw came down fast: 1.3 m in a frame), with the reach at the paw's
    // own height (the arm reaches further out above the ground: the ground's reach pulled a paw still 1 - 2 m up back
    // 1 m in a frame, a hook)
    const shY = d.rig.pt.arms[wi]?.shoulder?.y;
    const q = d.rig.clampPaw(wi, _v2.copy(ov.pos), Number.isFinite(shY) ? shY - Math.max(0, ov.pos.y) : NaN);
    const g = pi === 1 ? smoothstep(0.5, P.plant, k) : 1;
    ov.pos.x += (q.x - ov.pos.x) * g;
    ov.pos.z += (q.z - ov.pos.z) * g;
  }
  const touch = ov.pos.y <= 0.02;
  if (ov.pos.y < 0) ov.pos.y = 0;
  ov.w = 1;
  pose.pawOvRate = 40;
  // the paw's shape (pre-plant: the plant key holds the last strike key's)
  const dx = channel(C, keys, 'dir', 0, x), dy = channel(C, keys, 'dir', 1, x), dz = channel(C, keys, 'dir', 2, x);
  aim.dir.set(dx * side, dy, dz).normalize().applyQuaternion(_q);
  const px = channel(C, keys, 'pole', 0, x), py = channel(C, keys, 'pole', 1, x), pz = channel(C, keys, 'pole', 2, x);
  aim.pole.set(px * side, py, pz).normalize().applyQuaternion(_q);
  // (`e`: the paw and the elbow left to the leg, the hand in line with the forearm)
  aim.w = clawsShaped() ? 1 : 0;
  if (!clawsShaped()) pose.pawLine[wi] = 1;
  // (the swat: the wrist's curl, on the GLB's paw while it is lifted)
  if (P.slap) {
    pose.pawCurl[wi] = channel(C, keys, 'curl', -1, x);
    pose.pawSole[wi] = channel(C, keys, 'sole', -1, x);
  }
  const land = (pi === pp && k >= P.plant) || pi > pp || (pi === pp && touch && k > P.plant * 0.5);
  if (P.slap && (land || C.touch)) {
    // the slap: the claws hit the ground at speed and drag on the way they were going, slowing to a stop (pulled into
    // the shoulder's reach each frame: the arm holds them back), then plant
    const SL = P.slap;
    if (!C.touch) {
      C.touch = d.rig.clampPaw(wi, ov.pos.clone().setY(0));
      const vx = C.prev ? ov.pos.x - C.prev.x : 0, vz = C.prev ? ov.pos.z - C.prev.z : 0, l = Math.hypot(vx, vz);
      // (no motion seen: across the front toward the midline)
      C.dragDir = l > 1e-4 ? new THREE.Vector3(vx / l, 0, vz / l) : new THREE.Vector3(-Math.cos(d.yaw) * side, 0, Math.sin(d.yaw) * side);
      C.touchT = x;
      C.slapNow = true;
    }
    const u = clamp((x - C.touchT) / Math.max(1e-3, SL.dragT), 0, 1), e = 1 - (1 - u) * (1 - u);
    ov.pos.copy(C.touch).addScaledVector(C.dragDir, SL.drag * S * e);
    d.rig.clampPaw(wi, ov.pos);
    pose.pawCurl[wi] = 0;
    pose.pawSole[wi] = 0;
    if (u < 1) {
      (C.prev ??= new THREE.Vector3()).copy(ov.pos);
      return false;
    }
    C.planted = true;
    C.plant = ov.pos.clone().setY(0);
    C.held = 0;
    pose.pawPlant[wi] = true;
    pose.pawSoft = true;
    if (SL.hold > 0) pose.pawHold[wi] = true; // (from this frame: the gait would start its step home on it)
    return true;
  }
  (C.prev ??= new THREE.Vector3()).copy(ov.pos);
  // it lands at its plant key, or where it touches the ground on the way there if that is near (it never slides)
  if (land) {
    C.planted = true;
    ov.pos.y = 0;
    C.plant = d.rig.clampPaw(wi, ov.pos.clone());
    ov.pos.copy(C.plant);
    pose.pawPlant[wi] = true;
    pose.pawSoft = true;
    return true;
  }
  return false;
}

/** The hold of a delayed claw (h.holdK): the cocked paw a little higher, a tremble. */
export function clawHold(d, w, holdK, kind = 'rake') {
  const P = WYRM_CLAW[kind] ?? WYRM_CLAW.rake, e = smoothstep(0, 0.35, holdK), ov = d.pose.pawOv[w.wi];
  ov.pos.y += (P.hold * e + Math.sin(d.time * 29) * 0.04 * e) * S;
}

/** The strike bent toward the hero: its path through the active sampled as it starts, the nearest point brought onto him
 *  (root frame, model units, at most WYRM_REACH.aim), kept on the paw's own side. */
function clawAim(d, w, C, P) {
  C.aimed = true;
  const p = d.game?.player?.position;
  if (!p) return;
  const side = w.side, c = Math.cos(d.yaw), sn = Math.sin(d.yaw);
  const lead = P.lead ?? 0;
  const tw0 = channel(C, P.keys, 'twist', -1, keyTime(C, 'a', 0) + lead);
  let best = Infinity, bx = 0, bz = 0;
  for (let i = 4; i <= 10; i++) {
    // (the root's turn and lunge are on the early bell 12u(1-u)^2, attacks.js swipeActive: this is how far they have gone)
    const u = i / 10, x = keyTime(C, 'a', u), e = u * u * (6 - 8 * u + 3 * u * u);
    const v = _v.set(channel(C, P.keys, 'toe', 0, x) * side, channel(C, P.keys, 'toe', 1, x), channel(C, P.keys, 'toe', 2, x)).applyMatrix4(_m);
    // ahead: the chest turning on its twist and the root on its turn (about the root, a rotation about up), the lunge
    const th = side * (channel(C, P.keys, 'twist', -1, x + lead) - tw0) - side * P.turn * e;
    const rx = v.x - d.position.x, rz = v.z - d.position.z, ct = Math.cos(th), st = Math.sin(th);
    v.x = d.position.x + rx * ct + rz * st;
    v.z = d.position.z - rx * st + rz * ct;
    v.x += d.fwd.x * P.lunge * S * e;
    v.z += d.fwd.z * P.lunge * S * e;
    const dd = Math.hypot(p.x - v.x, p.z - v.z);
    if (dd < best) {
      best = dd;
      bx = p.x - v.x;
      bz = p.z - v.z;
    }
  }
  let ax = (bx * c - bz * sn) / S, az = (bx * sn + bz * c) / S;
  const l = Math.hypot(ax, az), M = WYRM_REACH.aim;
  if (l > M) {
    ax *= M / l;
    az *= M / l;
  }
  // no nearer the midline than 0.5 at the strike's end, no wider than 2.6 at its widest
  const last = P.keys.filter((K) => K.ph === 'a' && K.toe).at(-1);
  const endX = last?.toe[0] ?? 0.6;
  ax = side * clamp(side * ax, Math.min(0, 0.5 - endX), 0.6);
  C.aimW = { x: ax, z: az };
  C.slapW = null;
  if (P.slap && P.plantAt) {
    // (the swat) the aim may not carry the slap past the leg's reach of the ground: the slap point with the aim, pulled
    // into the reach of the shoulder as it will be at the slap, dropped to `slap.shY` (the plant point and the shoulder
    // both ride on the root's lunge and turn). Only the slap key moves (`slapW`, root frame, model units): the sweep
    // still crosses the front where it is aimed and curves down onto ground it reaches. (Moving the whole sweep back
    // with it, the second blow of the claw combo crossed 2.9 m from a hero the first had knocked back: today's rake
    // 1.5, a hit; and with the shoulder as it is in the cock, raised past the arm's length, the reach was nil: the slap
    // was pulled 4.5 m short and the swipe missed at seven of eight spots)
    const slapAt = () => {
      const sp = d.rootPt(_v, side * P.plantAt[0] + ax, 0, P.plantAt[1] + az);
      const q = d.rig.clampPaw(w.wi, _v2.copy(sp), (P.slap.shY ?? NaN) * S);
      return { dx: q.x - sp.x, dz: q.z - sp.z };
    };
    const { dx, dz } = slapAt();
    // what the reach takes off ahead, the body makes up by throwing itself after the paw: the root's lunge carries the
    // shoulder and the slap on together, by at most `lungeFar` more (`lungeX`, metres over the strike: attacks.js
    // swipeActive; it has gone `eP` of it by the slap). (Taking that much off the aim ahead as well cost the combo's
    // second blow its hit again and did not cure the hook below)
    const u = clamp(P.plant ?? 1, 0, 1), eP = u * u * (6 - 8 * u + 3 * u * u);
    const short = -(dx * d.fwd.x + dz * d.fwd.z);
    C.lungeX = P.lungeFar > 0 && short > 0 && eP > 0.05 ? Math.min(short / eP, P.lungeFar * S) : 0;
    if (dx * dx + dz * dz > 1e-6) C.slapW = { x: (dx * c - dz * sn) / S, z: (dx * sn + dz * c) / S };
  }
}
