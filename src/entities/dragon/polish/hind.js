// THE HIND LEGS THAT CARRY THE WEIGHT (the wyrm polish pass, agent hind; `?wyrmHind=0|a`, default 'a', the owner's
// pick 2026-12-11; `0` = the legs before).
// The owner: the rear legs "stay stiff and motionless in the same splayed stance during idle, turning, Claw combo, and
// Tail sweep (sliding slightly with root rotation while forelegs do the stepping)". Measured on the rig (main 3346c0c8):
// standing, the hind hocks moved 3-4 degrees in 6 s and no hind foot stepped; the pelvis never moved sideways in any
// move (weight transfer 0); in the tail sweep each planted hind foot skated ~4.8 m (model units) round with the spin.
//
// `a`, DRAWN ONLY: laid on the rig's joints just before the GLB reads them (dragon.js, around glb.sync) and taken off
// again straight after, as react.js's drawn hit reactions are. The rig, its gait, its points (rig.pt), the hurt
// spheres, the body's circles, its steps (and their dust's Math.random draws), every hit sphere and so the whole
// fight run exactly as with `0`: a first build moved the gait itself, and its extra hind steps' dust draws, the hurt
// spheres on the moved pelvis and the planted feet's circles changed the course of a seeded fight (pressure seed 7,
// broodbusy). What it draws:
//  - idle: the weight rocks slowly from one hind leg to the other (the hips over the loaded foot, dropped on the
//    resting side, so the resting hock folds); at the far end of each rock the resting hind foot is lifted and set
//    down a little ahead (a drawn step), and back as the weight comes over it again;
//  - every hind step (the gait's or a drawn one): the hips carry over the foot that stays down, the foot lifts higher;
//  - the melee blows (CROUCH_MOVES): the haunches sink in the windup (the hips drop and tip nose-up about the chest,
//    so the hocks fold and the front does not move), the hind feet step in under them, and the hips push back up
//    past standing as the blow goes;
//  - a tail strike's spin: the hind feet hop round with the haunches instead of skating, lifted and tucked while the
//    spin is too fast to step, set down where they are as it slows. The hips are left alone in a tail strike.
// The chest and the tail's root are held exactly where they were (their world matrices kept), so the neck, head,
// forelegs, wings and tail are drawn as before; only the pelvis and the hind legs move.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../../../core/math.js';
import { ANATOMY as A, SCALE as S } from '../tuning.js';
import { aimJoint, aimJointStable } from '../rig/chain.js';
import { solveTwoBone } from '../rig/ik.js';
import { fixOn } from '../motionFix.js';

const OPTS = ['0', 'a'];
let MODE = (() => {
  try {
    // (headless, no page: GCD_WYRM_HIND=0 runs a suite on the legs before)
    const v = globalThis.location ? new URLSearchParams(globalThis.location.search ?? '').get('wyrmHind') : globalThis.process?.env?.GCD_WYRM_HIND;
    return OPTS.includes(v) ? v : 'a';
  } catch {
    return 'a';
  }
})();
export const hindMode = () => MODE;
export const setHindMode = (v) => {
  if (OPTS.includes(v)) MODE = v;
};
export const hindOn = () => MODE === 'a';

/** The numbers (model units, rad, s). */
export const HIND = Object.freeze({
  // standing: the slow rock from one hind leg to the other (period s), the hips' sideways carry over the loaded foot
  // and their drop on the resting side (rad of roll per unit of rock), the resting foot set this far ahead
  idle: { period: 6.8, shift: 0.16, roll: 0.06, sink: 0.05, rest: 0.42, restAt: 0.55, rate: 1.4 },
  // a hind step: the hips carry this far over the foot that stays down, the foot lifts x lift
  step: { shift: 0.13, lift: 1.45 },
  // a drawn step (the rest foot set ahead, the feet gathered in): taken once the foot is `at` from where it should be,
  // in `dur` s (`durFast` in a blow's windup), lifted `height`
  drawn: { at: 0.12, dur: 0.42, durFast: 0.26, height: 0.32 },
  // the melee blows: the haunches' sink (hips drop), the push past standing as the blow goes, the hind feet gathered
  // this far forward in the windup; rates in / out of the windup and into the push
  crouch: { drop: 0.34, push: 0.14, gather: 0.32, rateIn: 5, rateOut: 2.5, ratePush: 9 },
  // a tail strike's spin: the hind feet leave the ground above `rate` rad/s of the body's turn, lifted `lift` (model
  // units) and `back` at the full hop
  hop: { rate: 4.2, full: 7, lift: 0.45, back: 0.25, up: 14, down: 9 },
});
const CROUCH_MOVES = new Set(['bite', 'swipe', 'clawCombo', 'snapSwipe']);
const SHOULDER_Z = A.chest[2] + A.shoulder[2]; // the shoulders ahead of the hips joint (hips frame)

const tailWeapon = (pose) => !!(pose?.tailLegacy || pose?.tailStraight);
const smooth = (u) => u * u * (3 - 2 * u);

/** The blow's stage now (melee moves only): 1 windup (gather and sink), 2 the blow (push), 0 otherwise. */
function stage(d) {
  const a = d?.brain?.action;
  if (!a || !CROUCH_MOVES.has(a.name)) return 0;
  const p = a.phase ?? '';
  if (p.startsWith('windup') || p === 'turn') return 1;
  if (p.startsWith('active')) return 2;
  return 0;
}

function state(rig) {
  if (rig._hind) return rig._hind;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
  const leg = () => ({ ox: 0, oz: 0, mv: false, u: 0, fx: 0, fz: 0, tx: 0, tz: 0, dur: 0.42, arc: 0, rest: 0, hop: 0, bend: V(), hip: V(), knee: V(), ankle: V(), toe: V() });
  return (rig._hind = {
    init: false, w: 0, rock: 0, crouch: 0, push: 0, applied: false,
    legs: [leg(), leg()],
    // saved for the undo (the rig's own joints, exactly)
    save: {
      hipsP: V(), hipsQ: Q(), chestP: V(), chestQ: Q(), tbP: V(), tbQ: Q(), chestM: M(), tbM: M(),
      legQ: [[Q(), Q(), Q(), Q()], [Q(), Q(), Q(), Q()]],
      pt: { hips: V(), legs: [[V(), V(), V(), V()], [V(), V(), V(), V()]] },
    },
    T: { mi: M(), sc: V(), q: Q(), p: V(), qa: Q(), qb: Q(), qc: Q(), qd: Q(), m: M(), fwd: V(), up: V(), left: V(), fwdFlat: V(), toeT: V(), ankleT: V(), pole: V(), md: V(), dir: V(), ankleOff: V(), tuck: V() },
    // the drawn hind legs of the last draw (rig.pt is the rig's own; for measuring: tests, the probe)
    drawn: { on: false, hips: V(), legs: [{ hip: V(), knee: V(), ankle: V(), toe: V(), miss: 0 }, { hip: V(), knee: V(), ankle: V(), toe: V(), miss: 0 }] },
  });
}

/** The drawn hind legs of the last frame (world points), or null when nothing was drawn over the rig's. */
export function hindDrawn(rig) {
  const D = rig?._hind?.drawn;
  return D?.on ? D : null;
}

const _ax = new THREE.Vector3(), _ay = new THREE.Vector3(), _az = new THREE.Vector3(), _aQ = new THREE.Quaternion(), _aQi = new THREE.Quaternion(), _aM = new THREE.Matrix4();
/** anim.js's aimJointUp (the toes splay flat: no roll), here for the drawn legs. */
function aimJointUp(joint, dir, upHint, parentWorldQ, outWorld) {
  _az.copy(dir);
  const l = _az.length();
  if (!(l > 1e-6) || !Number.isFinite(l)) return aimJoint(joint, dir, parentWorldQ, outWorld);
  _az.multiplyScalar(1 / l);
  _ay.copy(upHint).addScaledVector(_az, -upHint.dot(_az));
  const ly = _ay.length();
  if (!(ly > 1e-4)) return aimJoint(joint, dir, parentWorldQ, outWorld);
  _ay.multiplyScalar(1 / ly);
  _ax.crossVectors(_ay, _az);
  _aQ.setFromRotationMatrix(_aM.makeBasis(_ax, _ay, _az));
  joint.quaternion.copy(_aQi.copy(parentWorldQ).invert()).multiply(_aQ);
  return outWorld.copy(_aQ);
}

/** The envelopes and the drawn steps, one visual frame (dt s). */
function advance(rig, H, dt, snap) {
  const d = rig.d, s = rig.s, G = rig.gait?.limbs, pose = d?.pose;
  const lying = Math.max(s.sleep ?? 0, s.dead ?? 0);
  const ok = (1 - clamp((s.airborne ?? 0) * 3, 0, 1)) * (1 - lying) * (tailWeapon(pose) ? 0 : 1);
  H.w = snap ? ok : damp(H.w, ok, ok < H.w && tailWeapon(pose) ? 14 : 6, dt);
  // the weight rock (standing and watching: the rig's stalk weight)
  const still = clamp(rig._stalk ?? 0, 0, 1);
  const ph = (rig.time * Math.PI * 2) / HIND.idle.period;
  const rockT = (Math.sin(ph) * 0.8 + Math.sin(ph * 0.5 + 0.7) * 0.2) * still;
  H.rock = snap ? rockT : damp(H.rock, rockT, HIND.idle.rate, dt);
  // the haunches: sink in the windup, push in the blow
  const sg = stage(d);
  const cT = sg === 1 ? 1 : 0, pT = sg === 2 ? 1 : 0;
  H.crouch = snap ? cT : damp(H.crouch, cT, cT > H.crouch ? HIND.crouch.rateIn : HIND.crouch.rateOut, dt);
  H.push = snap ? pT : damp(H.push, pT, pT > H.push ? HIND.crouch.ratePush : HIND.crouch.rateOut, dt);
  // the tail spin's hop
  const spinning = tailWeapon(pose) && (s.airborne ?? 0) < 0.05 && (s.dead ?? 0) < 0.01;
  const r = Math.abs(rig.yawRate || 0);
  const hT = spinning ? clamp((r - HIND.hop.rate) / (HIND.hop.full - HIND.hop.rate), 0, 1) : 0;
  const D = HIND.drawn;
  const yaw = d?.yaw ?? 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (let k = 0; k < 2; k++) {
    const L = H.legs[k], l = G[k], side = k === 0 ? 1 : -1;
    L.hop = snap ? hT : damp(L.hop, hT, hT > L.hop ? HIND.hop.up : HIND.hop.down, dt);
    // standing: the resting foot (the side the weight left) set a little ahead
    const restAmt = clamp(-side * H.rock, 0, 1);
    if (restAmt > HIND.idle.restAt) L.rest = 1;
    else if (restAmt < HIND.idle.restAt * 0.4) L.rest = 0;
    // where it should stand off its own contact (world, m): ahead along the body by T (model units)
    const T = (HIND.idle.rest * L.rest + HIND.crouch.gather * H.crouch) * H.w;
    const tx = fx * T * S, tz = fz * T * S;
    L.arc = 0;
    if (snap) {
      L.ox = tx;
      L.oz = tz;
      L.mv = false;
    } else if (l.free || l.stepping) {
      // the rig's own step (or the air) carries it there
      L.mv = false;
      const f = 1 - Math.exp(-10 * dt);
      L.ox += (tx - L.ox) * f;
      L.oz += (tz - L.oz) * f;
    } else if (L.mv) {
      L.u = Math.min(1, L.u + dt / L.dur);
      const e = smooth(L.u);
      L.ox = lerp(L.fx, L.tx, e);
      L.oz = lerp(L.fz, L.tz, e);
      L.arc = Math.sin(Math.PI * L.u);
      if (L.u >= 1) L.mv = false;
    } else if (Math.hypot(tx - L.ox, tz - L.oz) > D.at * S) {
      L.mv = true;
      L.u = 0;
      L.fx = L.ox;
      L.fz = L.oz;
      L.tx = tx;
      L.tz = tz;
      L.dur = H.crouch > 0.3 ? D.durFast : D.dur;
    } // (else it stays where it was set down, in the world: a planted foot never creeps, nor turns with the body)
  }
}

/**
 * Lay the drawn pelvis and hind legs on the rig's joints (dragon.js, just before the GLB reads them). Returns true
 * when something was laid on: hindUndraw(rig) must follow, after the read.
 */
export function hindDraw(rig, dt) {
  try {
    return draw(rig, dt);
  } catch (e) {
    // (never the frame: whatever was laid on comes off again)
    hindUndraw(rig);
    if (!rig._hindErr) console.error('[wyrmHind] draw failed', e);
    rig._hindErr = true;
    return false;
  }
}

function draw(rig, dt) {
  if (rig?._hind) rig._hind.drawn.on = false;
  if (!hindOn() || !rig?.m?.hips || !rig.m.chest || !rig.gait?.limbs || !rig.pt?.legs) return false;
  const H = state(rig), m = rig.m, s = rig.s, G = rig.gait.limbs, pt = rig.pt;
  // (a frame with no time, a hit-stop, holds everything where it is; a long gap, a page back from the background, snaps)
  const snap = !H.init || dt > 0.25;
  H.init = true;
  advance(rig, H, Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0, snap);
  const w = H.w, L0 = H.legs[0], L1 = H.legs[1];
  const any = w > 1e-4 || Math.abs(L0.ox) + Math.abs(L0.oz) + Math.abs(L1.ox) + Math.abs(L1.oz) + L0.hop + L1.hop > 1e-4 || G[0].stepping || G[1].stepping;
  if (!any) return false;

  // --- the rig's own, saved exactly
  const SV = H.save, tb = m.tailBase;
  SV.hipsP.copy(m.hips.position);
  SV.hipsQ.copy(m.hips.quaternion);
  SV.chestP.copy(m.chest.position);
  SV.chestQ.copy(m.chest.quaternion);
  // (the chest's and the tail root's world: the GLB's sync recomputes every matrix from the joints, so the rig's
  // are made fresh first)
  m.root.updateWorldMatrix(true, false);
  m.hips.updateMatrixWorld(true);
  SV.chestM.copy(m.chest.matrixWorld);
  if (tb) {
    SV.tbP.copy(tb.position);
    SV.tbQ.copy(tb.quaternion);
    SV.tbM.copy(tb.matrixWorld);
  }
  for (let k = 0; k < 2; k++) {
    const leg = m.legs[k], q = SV.legQ[k], P = SV.pt.legs[k], o = pt.legs[k];
    q[0].copy(leg.thigh.quaternion);
    q[1].copy(leg.shin.quaternion);
    q[2].copy(leg.meta.quaternion);
    q[3].copy(leg.toe.quaternion);
    P[0].copy(o.hip);
    P[1].copy(o.knee);
    P[2].copy(o.ankle);
    P[3].copy(o.toe);
  }
  SV.pt.hips.copy(pt.hips);
  H.applied = true;

  // --- the pelvis (the chest and the tail's root held where they are)
  const I = HIND.idle;
  // the step's carry: over the hind foot that stays down (the lift squared: it starts and ends at rest)
  const lift0 = Math.max(G[0].lift || 0, L0.arc), lift1 = Math.max(G[1].lift || 0, L1.arc);
  const carry = (lift1 * lift1 - lift0 * lift0) * (G[0].free || G[1].free ? 0 : 1);
  const drop = (HIND.crouch.drop * H.crouch - HIND.crouch.push * H.push + I.sink * Math.abs(H.rock)) * w;
  const x = (I.shift * H.rock + HIND.step.shift * carry) * w;
  const roll = I.roll * H.rock * w; // (a +x rock loads the left foot: the right hip sinks)
  const pitch = -Math.asin(clamp(drop / SHOULDER_Z, -0.5, 0.5)); // (the rump down, the haunches under it)
  const T = H.T;
  if (w > 1e-4 && Number.isFinite(x + drop + roll + pitch)) {
    m.hips.position.x += x;
    m.hips.position.y -= drop;
    m.hips.rotation.x += pitch;
    m.hips.rotation.z += roll;
    rig._upd(m.hips);
    // the chest's local transform under the moved hips = hips^-1 x its world (so nothing under it moves)
    T.mi.copy(m.hips.matrixWorld).invert().multiply(SV.chestM);
    T.mi.decompose(T.p, T.q, T.sc);
    if (Number.isFinite(T.p.x + T.p.y + T.p.z + T.q.x + T.q.y + T.q.z + T.q.w)) {
      m.chest.position.copy(T.p);
      m.chest.quaternion.copy(T.q);
    }
    if (tb) {
      T.mi.copy(m.hips.matrixWorld).invert().multiply(SV.tbM);
      T.mi.decompose(T.p, T.q, T.sc);
      if (Number.isFinite(T.p.x + T.p.y + T.p.z + T.q.x + T.q.y + T.q.z + T.q.w)) {
        tb.position.copy(T.p);
        tb.quaternion.copy(T.q);
      }
    }
  }
  rig._wp(m.hips, pt.hips);

  // --- the hind legs, solved again on the drawn pelvis (anim.js _updateLegs' hind loop, with the drawn steps)
  const lying = Math.max(s.sleep ?? 0, s.dead ?? 0);
  rig._wq(m.hips, T.qa);
  const fwd = T.fwd.set(0, 0, 1).applyQuaternion(T.qa);
  const up = T.up.set(0, 1, 0).applyQuaternion(T.qa);
  const left = T.left.set(1, 0, 0).applyQuaternion(T.qa);
  const yaw = rig.d?.yaw ?? 0;
  const fwdFlat = T.fwdFlat.set(Math.sin(yaw), 0, Math.cos(yaw));
  const ankleOff = T.ankleOff.set(0, lerp(A.ankleOff[1], 0.22, lying) * S, lerp(A.ankleOff[2], -0.72, lying) * S);
  const D = H.drawn;
  for (let k = 0; k < 2; k++) {
    const leg = m.legs[k], side = leg.side, out = pt.legs[k], limb = G[k], L = H.legs[k];
    rig._upd(leg.hip);
    rig._wp(leg.hip, out.hip);
    const toeT = T.toeT.copy(limb.pos);
    if (s.airborne > 0.001) {
      const hv = s.hover, rch = s.airReach;
      const bx = lerp(1.0, 1.15, hv), by = lerp(-1.6, -2.45, hv), bz = lerp(-1.9, -0.55, hv) + 0.12 * hv * Math.sin(rig.time * 2.3 + side);
      const tuck = T.tuck.set(side * lerp(bx, 1.2, rch), lerp(by, -2.55, rch), lerp(bz, 0.1, rch)).applyMatrix4(m.hips.matrixWorld);
      if (fixOn() && limb.landed) toeT.y = lerp(toeT.y, tuck.y, s.airborne);
      else toeT.lerp(tuck, s.airborne);
    }
    // the hind step lifts higher
    if (limb.stepping && toeT.y > 0) toeT.y *= HIND.step.lift;
    // the drawn step: set ahead (rest, gather), lifted on its arc
    toeT.x += L.ox;
    toeT.z += L.oz;
    if (L.arc > 0) toeT.y += HIND.drawn.height * S * L.arc;
    // the hop: up and a little back under the haunches (the hock folds), eased
    if (L.hop > 1e-3) {
      const e = Math.sin((Math.PI / 2) * clamp(L.hop, 0, 1));
      toeT.y += HIND.hop.lift * S * e;
      toeT.x -= fwdFlat.x * HIND.hop.back * S * e;
      toeT.z -= fwdFlat.z * HIND.hop.back * S * e;
    }
    let ao = 1;
    if (fixOn()) {
      const len = Math.hypot(ankleOff.y, ankleOff.z);
      if (len > 1e-4) ao = lerp((A.meta * S) / len, 1, s.airborne);
    }
    const ankleT = T.ankleT.copy(toeT);
    ankleT.x += ankleOff.z * ao * fwdFlat.x;
    ankleT.z += ankleOff.z * ao * fwdFlat.z;
    ankleT.y += ankleOff.y * ao;
    const pole = T.pole.copy(fwd).addScaledVector(left, side * 0.35).addScaledVector(up, 0.15);
    const bend = L.bend.copy(rig._bend?.legs?.[k] ?? L.bend);
    solveTwoBone(out.hip, ankleT, A.thigh * S, A.shin * S, pole, out.knee, out.ankle, bend);
    rig._wq(leg.hip, T.qa);
    aimJointStable(leg.thigh, T.dir.subVectors(out.knee, out.hip), T.qa, T.qb, false);
    aimJointStable(leg.shin, T.dir.subVectors(out.ankle, out.knee), T.qb, T.qc, false);
    const md = T.md.subVectors(toeT, out.ankle);
    if (md.lengthSq() < 1e-6) md.set(0, -1, 0);
    md.normalize();
    out.toe.copy(out.ankle).addScaledVector(md, A.meta * S);
    if (out.toe.y < -0.03 && out.ankle.y > -0.03) {
      const Lm = A.meta * S, dy = out.ankle.y + 0.03;
      const h = Math.sqrt(Math.max(0, Lm * Lm - dy * dy)) / Lm, hl = Math.hypot(md.x, md.z);
      if (hl > 1e-4) md.set((md.x / hl) * h, -dy / Lm, (md.z / hl) * h);
      else md.set(0, -1, 0);
      out.toe.copy(out.ankle).addScaledVector(md, Lm);
    }
    aimJointStable(leg.meta, md, T.qc, T.qd, false);
    const toeDir = T.dir.copy(fwdFlat).addScaledVector(up, -0.15 - s.airborne * 0.8).normalize();
    aimJointUp(leg.toe, toeDir, up, T.qd, T.qa);
    rig._upd(leg.thigh);
    rig._upd(leg.shin);
    rig._upd(leg.meta);
    rig._upd(leg.toe);
    const dl = D.legs[k];
    dl.hip.copy(out.hip);
    dl.knee.copy(out.knee);
    dl.ankle.copy(out.ankle);
    dl.toe.copy(out.toe);
    dl.miss = out.toe.distanceTo(toeT); // (how far the drawn toe fell short of its target: the leg's reach)
  }
  D.hips.copy(pt.hips);
  D.on = true;
  return true;
}

/**
 * Take the drawn pelvis and hind legs off the rig's joints again (after the GLB has read them): the joints get their
 * own transforms back and every world matrix from the hips down is recomputed from them, as the GLB's sync itself
 * does first (so the rig's matrices are exactly those of a frame drawn with `0`).
 */
export function hindUndraw(rig) {
  const H = rig?._hind;
  if (!H?.applied) return;
  H.applied = false;
  const m = rig.m, SV = H.save, tb = m.tailBase, pt = rig.pt;
  m.hips.position.copy(SV.hipsP);
  m.hips.quaternion.copy(SV.hipsQ);
  m.chest.position.copy(SV.chestP);
  m.chest.quaternion.copy(SV.chestQ);
  if (tb) {
    tb.position.copy(SV.tbP);
    tb.quaternion.copy(SV.tbQ);
  }
  for (let k = 0; k < 2; k++) {
    const leg = m.legs[k], q = SV.legQ[k], P = SV.pt.legs[k], o = pt.legs[k];
    leg.thigh.quaternion.copy(q[0]);
    leg.shin.quaternion.copy(q[1]);
    leg.meta.quaternion.copy(q[2]);
    leg.toe.quaternion.copy(q[3]);
    o.hip.copy(P[0]);
    o.knee.copy(P[1]);
    o.ankle.copy(P[2]);
    o.toe.copy(P[3]);
  }
  pt.hips.copy(SV.pt.hips);
  m.hips.updateMatrixWorld(true);
}
