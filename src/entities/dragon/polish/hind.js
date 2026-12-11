// THE HIND LEGS THAT CARRY THE WEIGHT (the wyrm polish pass, agent hind; `?wyrmHind=0|a`, default '0' = as before).
// The owner: the rear legs "stay stiff and motionless in the same splayed stance during idle, turning, Claw combo, and
// Tail sweep (sliding slightly with root rotation while forelegs do the stepping)". Measured on the rig (main 3346c0c8):
// standing, the hind hocks moved 3-4 degrees in 6 s and no hind foot stepped; the pelvis never moved sideways in any
// move (weight transfer 0); in the tail sweep each planted hind foot skated ~4.8 m (model units) round with the spin.
//
// `a` (every part only on the legs and the hips' DRAWN carriage; the blows' hit spheres ride the chest, the head's and
// the paws' world targets and the tail, which these leave where they were):
//  - idle: the weight rocks slowly from one hind leg to the other (the hips over the loaded foot, dropped on the
//    resting side, so the resting hock folds); at the far end of each rock the resting hind foot is set down again a
//    little ahead (the gait's own settle step), and steps back as the weight comes over it again;
//  - every hind step: the hips carry over the foot that stays down (weight transfer) and the foot lifts higher;
//  - the melee blows (CROUCH_MOVES): the haunches sink in the windup (the hips drop, the chest held where it was by a
//    nose-up pitch about the hips, so the hocks fold and the front does not move), the hind feet gather in under them,
//    hold planted and push as the blow goes (the hips rise back past standing), and step home in the recovery;
//  - a tail strike's spin (the tail sweep, the lash): the hind feet hop round with the haunches instead of skating,
//    lifted and tucked while the spin is too fast to step, set down where they are drawn as it slows. The hips are
//    left alone in a tail strike: they drive its tail and so its hit spheres and timing.
import * as THREE from 'three';
import { clamp, damp } from '../../../core/math.js';
import { ANATOMY as A, SCALE as S } from '../tuning.js';

const OPTS = ['0', 'a'];
let MODE = (() => {
  try {
    // (headless, no page: GCD_WYRM_HIND=a runs a suite on it, as GCD_TAIL_STRIKE)
    const v = globalThis.location ? new URLSearchParams(globalThis.location.search ?? '').get('wyrmHind') : globalThis.process?.env?.GCD_WYRM_HIND;
    return OPTS.includes(v) ? v : '0';
  } catch {
    return '0';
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
  // the melee blows: the haunches' sink (hips drop), the push past standing as the blow goes, the hind feet gathered
  // this far forward in the windup; rates in / out of the windup and into the push
  crouch: { drop: 0.34, push: 0.14, gather: 0.32, rateIn: 5, rateOut: 2.5, ratePush: 9 },
  // a tail strike's spin: the hind feet leave the ground above `rate` rad/s of the body's turn, lifted `lift` (model
  // units) at the full hop
  hop: { rate: 4.2, full: 7, lift: 0.45, back: 0.25, up: 14, down: 9, off: 0.12, ease: 12 },
});
const CROUCH_MOVES = new Set(['bite', 'swipe', 'clawCombo', 'snapSwipe']);
const SHOULDER_Z = A.chest[2] + A.shoulder[2]; // the shoulders ahead of the hips joint (hips frame)

function st(rig) {
  return (rig._hind ??= { w: 0, rock: 0, crouch: 0, push: 0, hop: [0, 0], rest: [0, 0], restS: [0, 0], hopFree: [0, 0], lastPhase: '', gather: 0, lock: false });
}
const tailWeapon = (pose) => !!(pose?.tailLegacy || pose?.tailStraight);

/** The blow's stage now (melee moves only): 1 windup (gather and sink), 2 the blow (push), 0 otherwise. */
function stage(rig) {
  const a = rig.d?.brain?.action;
  if (!a || !CROUCH_MOVES.has(a.name)) return 0;
  const p = a.phase ?? '';
  if (p.startsWith('windup') || p === 'turn') return 1;
  if (p.startsWith('active')) return 2;
  return 0;
}

/**
 * The pelvis's carriage (anim.js, once the hips and the chest are set, before the anchors): the weight rock, the
 * step's carry and the haunches' sink and push. The hips move; the chest is then put back exactly where it was in the
 * world (its local transform under the moved hips), so the neck, the head, the shoulders, the forelegs, the wings and
 * every blow keyed in the chest's frame do not move; the tail's root likewise. Only the pelvis and the hind legs do. Nothing in a
 * tail strike (the hips drive its tail), in the air, asleep or dead.
 */
export function hindBody(rig, pose, dt, snap, lying) {
  if (!hindOn()) return;
  rig._hindDt = dt;
  const H = st(rig), s = rig.s, m = rig.m, G = rig.gait?.limbs;
  H.comp = false;
  if (!G || !m?.hips || !m.chest) return;
  // (the chest's place under the hips is set once at the build: put it back every frame before it is held again)
  m.chest.position.set(A.chest[0], A.chest[1], A.chest[2]);
  // (the tail's root too: its turn under the hips is the build's, kept from the first frame)
  const tb = m.tailBase;
  if (tb) {
    rig._hindTbQ ??= tb.quaternion.clone();
    tb.position.set(A.tailBase[0], A.tailBase[1], A.tailBase[2]);
    tb.quaternion.copy(rig._hindTbQ);
  }
  const ok = (1 - clamp(s.airborne * 3, 0, 1)) * (1 - lying) * (tailWeapon(pose) ? 0 : 1);
  // (out of a tail strike fast: its hips drive the tail and its hit spheres)
  H.w = snap ? ok : damp(H.w, ok, ok < H.w && tailWeapon(pose) ? 14 : 6, dt);
  // the weight rock (standing and watching: the rig's stalk weight)
  const still = clamp(rig._stalk ?? 0, 0, 1);
  const ph = (rig.time * Math.PI * 2) / HIND.idle.period;
  const rockT = (Math.sin(ph) * 0.8 + Math.sin(ph * 0.5 + 0.7) * 0.2) * still;
  H.rock = snap ? rockT : damp(H.rock, rockT, HIND.idle.rate, dt);
  // the step's carry: over the hind foot that stays down
  // (the lift squared: sin^2 starts and ends at rest, where sin's own start jolted the pelvis)
  const carry = (G[1].lift * G[1].lift - G[0].lift * G[0].lift) * (G[0].free || G[1].free ? 0 : 1);
  // the haunches: sink in the windup, push in the blow
  const sg = stage(rig);
  const cT = sg === 1 ? 1 : 0, pT = sg === 2 ? 1 : 0;
  H.crouch = snap ? cT : damp(H.crouch, cT, cT > H.crouch ? HIND.crouch.rateIn : HIND.crouch.rateOut, dt);
  H.push = snap ? pT : damp(H.push, pT, pT > H.push ? HIND.crouch.ratePush : HIND.crouch.rateOut, dt);
  const w = H.w;
  if (!(w > 1e-4)) return;
  const I = HIND.idle;
  const drop = (HIND.crouch.drop * H.crouch - HIND.crouch.push * H.push + I.sink * Math.abs(H.rock)) * w;
  const x = (I.shift * H.rock + HIND.step.shift * carry) * w;
  // the resting side drops (a +x rock loads the left foot: the right hip sinks, a + roll raises the left)
  const roll = I.roll * H.rock * w;
  // the pelvis tips with the sink (the rump down, the haunches folding under it)
  const pitch = -Math.asin(clamp(drop / SHOULDER_Z, -0.5, 0.5));
  if (!Number.isFinite(x + drop + roll + pitch)) return;
  // the chest's world transform before the pelvis moves
  m.root.updateWorldMatrix(true, false);
  rig._upd(m.hips);
  rig._upd(m.chest);
  const T = (rig._hindT ??= { m0: new THREE.Matrix4(), mi: new THREE.Matrix4(), sc: new THREE.Vector3(), qBase: new THREE.Quaternion(), qMine: new THREE.Quaternion(), q: new THREE.Quaternion() });
  T.m0.copy(m.chest.matrixWorld);
  if (tb) {
    rig._upd(tb);
    (T.t0 ??= new THREE.Matrix4()).copy(tb.matrixWorld);
  }
  T.qBase.copy(m.chest.quaternion);
  m.hips.position.x += x;
  m.hips.position.y -= drop;
  m.hips.rotation.x += pitch;
  m.hips.rotation.z += roll;
  rig._upd(m.hips);
  // the chest put back: its local transform under the moved hips = hips^-1 x its old world
  T.mi.copy(m.hips.matrixWorld).invert().multiply(T.m0);
  T.mi.decompose(m.chest.position, T.q, T.sc);
  if (!Number.isFinite(m.chest.position.x + m.chest.position.y + m.chest.position.z + T.q.x + T.q.y + T.q.z + T.q.w)) {
    m.chest.position.set(A.chest[0], A.chest[1], A.chest[2]);
    return;
  }
  m.chest.quaternion.copy(T.q);
  T.qMine.copy(T.q);
  // the tail's root held as well: the tail (a weapon in its strikes, its spring driven from here) starts every move
  // where it would have; only the short span from the pelvis to it turns
  if (tb) {
    T.mi.copy(m.hips.matrixWorld).invert().multiply(T.t0);
    T.mi.decompose(T.p ??= new THREE.Vector3(), T.q, T.sc);
    if (Number.isFinite(T.p.x + T.p.y + T.p.z + T.q.x + T.q.y + T.q.z + T.q.w)) {
      tb.position.copy(T.p);
      tb.quaternion.copy(T.q);
    }
  }
  H.comp = true;
}

/** After the neck's carry turned the drawn chest (anim.js): the carry's turn kept, on the chest held as above. */
export function hindChest(rig) {
  const H = rig._hind, T = rig._hindT, m = rig.m;
  if (!H?.comp || !T || !m?.chest) return;
  const q = m.chest.quaternion;
  if (Math.abs(q.dot(T.qMine)) > 1 - 1e-12) return; // (no carry this frame)
  // the carry's own turn on the chest's local frame: qBase^-1 x q, laid on the held chest
  T.q.copy(T.qBase).invert().multiply(q);
  m.chest.quaternion.copy(T.qMine).multiply(T.q);
  rig._updateAnchors();
}

/**
 * A hind foot's home, lock and hop (anim.js _updateLegs, after its home, free and lock are set; k 0 left, 1 right).
 * Adds to l.home (world), may hold the foot planted (the push) or lift it off the ground (the tail spin's hop).
 */
export function hindFoot(rig, k, l, pose, fwdFlat) {
  if (!hindOn() || !l) return;
  const H = st(rig), s = rig.s;
  const side = k === 0 ? 1 : -1;
  const awake = H.w;
  // standing: the resting foot (the side the weight left) set a little ahead, stepped there by the gait's settle
  const restAmt = clamp(-side * H.rock, 0, 1);
  if (restAmt > HIND.idle.restAt) H.rest[k] = 1;
  else if (restAmt < HIND.idle.restAt * 0.4) H.rest[k] = 0;
  const dt0 = rig._hindDt ?? 1 / 60;
  H.restS[k] = damp(H.restS[k], H.rest[k], 2.5, dt0);
  let fz = HIND.idle.rest * H.restS[k] * awake;
  // the blows: the hind feet gathered in under the haunches through the windup
  fz += HIND.crouch.gather * H.crouch * awake;
  if (Math.abs(fz) > 1e-5 && fwdFlat) {
    l.home.x += fwdFlat.x * fz * S;
    l.home.z += fwdFlat.z * fz * S;
  }
  // the push: planted while the blow goes (within the leg's reach)
  if (H.push > 0.5 && stage(rig) === 2 && !l.free && l.reach < 0.95) l.lock = true;
  // the tail spin's hop
  const spinning = tailWeapon(pose) && s.airborne < 0.05 && s.dead < 0.01;
  const r = Math.abs(rig.yawRate || 0);
  const hT = spinning ? clamp((r - HIND.hop.rate) / (HIND.hop.full - HIND.hop.rate), 0, 1) : 0;
  const dt = rig._hindDt ?? 1 / 60;
  H.hop[k] = damp(H.hop[k], hT, hT > H.hop[k] ? HIND.hop.up : HIND.hop.down, dt);
  // off the ground from the first of the spin until it has nearly stopped (the lift eases in and out: hindToe)
  // (a foot mid-step lands first: the gait drops a contact that goes free to the ground on that frame)
  if ((hT > 0 || H.hop[k] > HIND.hop.off) && !l.free && !l.stepping) {
    l.free = true;
    l.lock = false;
    H.hopAct = rig.d?.brain?.action ?? null;
  }
  // between the spins of a strike that already hopped, a landed hind foot stays down for the next hop: a step
  // started there held the gait's one free step slot through the next spin, and a forefoot skidded round
  // instead of stepping (tailLash)
  if (spinning && !l.free && !l.stepping && H.hopAct && H.hopAct === rig.d?.brain?.action) l.lock = true;
  // the lift eases in from where the foot left the ground (a foot that went free on the frame its step landed jumped)
  H.hopFree[k] = damp(H.hopFree[k], l.free && H.hop[k] > 0 ? H.hop[k] : 0, HIND.hop.ease, dt);
}

/** The hopping hind foot's lift (anim.js, the hind leg's toe target before its IK). */
export function hindToe(rig, k, toeT) {
  if (!hindOn()) return;
  const h = rig._hind?.hopFree?.[k] ?? 0;
  if (h > 1e-3) {
    // up and a little back under the haunches (the hock folds), eased
    const e = Math.sin((Math.PI / 2) * clamp(h, 0, 1));
    const y = HIND.hop.lift * S * e, b = HIND.hop.back * S * e;
    const yaw = rig.d?.yaw ?? 0;
    if (Number.isFinite(y + b + yaw)) {
      toeT.y += y;
      toeT.x -= Math.sin(yaw) * b;
      toeT.z -= Math.cos(yaw) * b;
    }
  }
}

/** A hind step's lift (gait.js _start). */
export const hindLift = () => (hindOn() ? HIND.step.lift : 1);
