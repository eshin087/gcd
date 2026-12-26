import * as THREE from 'three';
import { SCALE } from '../tuning.js';
import { anatomy } from '../../enemies/duelist/anatomy.js';
import { apart, buildSkin } from './skin.js';
import { Ease, Part, Soft } from './pose.js';
import { Trunk } from './trunk.js';
import { Leg } from './legs.js';
import { Feet } from './feet.js';
import { Head } from './head.js';
import { Neck } from './neck.js';
import { Tail } from './tail.js';
import { Wings } from './wings.js';
import { Fires } from './fires.js';

// VAELGRIM'S DRAWN BODY (`?anatomy=a` or `wyrm`; ADR-boss-anatomy). Three bodies stand in one place:
//
//   the drake      hidden (rig/anim.js): it plays the fight. Its claws, jaws, hit spheres, the place a fire leaves from, its feet:
//                  everything the fight reads. Nothing here writes to it
//   the retarget   glbModel.js `sync`: the owner's sculpture aimed at the drake's joints, bone for bone (the body before this one)
//   this           after it, on the same skeleton: a body laid the way one stands: the trunk (trunk.js), the feet on the floor
//                  (feet.js), the legs between the two (legs.js), the neck out to the drake's jaws (neck.js, head.js), the wings
//                  on the shoulders and their beat (wings.js), the tail (tail.js) out of the pelvis and along the floor, and what
//                  burns on him (fires.js). What it does not touch (how the wings are held, the jaw, the eyes) stays the retarget's
//
// With the piece off nothing of this is built and the sculpture is the shipped one to the last digit: the second skin
// (skin.js) is a second geometry and skeleton, put on when the piece goes on and taken off with it, and the retarget always finds
// the bones where it left them (`back`). Everything is worked out in his root's frame, in metres (pose.js).

/** The mouth's front as sculpted, GLB units: it sits on the drake's mouth (glbModel.js MOUTH_MESH). */
const MOUTH = new THREE.Vector3(0, 0.234, 0.488);
const GIVE = 0.7; // m: as far as the hips or the shoulders come toward feet that stand out of their reach
const LIE = [0.9, 0.6]; // m: elbows (their spikes) and knees of one that lies are this far over the floor
const FAR = [3, 90]; // m, m/s: no move of his takes him further in a frame: he has been put somewhere else
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();

class WyrmBody {
  constructor(d) {
    const { mesh, g } = d.glb.parts;
    this.d = d;
    this.mesh = mesh;
    this.K = g * SCALE; // metres in one GLB unit
    this.worn = false;
    this.was = { geometry: mesh.geometry, skeleton: mesh.skeleton };
    this.skin = buildSkin(mesh);
    // (every bone's own place and turn under its parent, as the retarget left them at its start: it writes most turns every
    // frame and few places, so what is moved here is put back before it runs again)
    this.rest = mesh.skeleton.bones.map((b) => ({ b, p: b.position.clone(), q: b.quaternion.clone() }));
    // (the bones the sculpture had not, where they hang from its own)
    this.more = [...this.skin.neck, ...this.skin.ribs].filter((b) => mesh.skeleton.bones.includes(b.parent) && !mesh.skeleton.bones.includes(b)).map((b) => ({ b, up: b.parent }));
    const sk = this.skin.skeleton, parts = new Map();
    const part = (this.part = (n) => {
      if (parts.has(n)) return parts.get(n);
      const i = sk.bones.findIndex((b) => b.name === n || b.name === 'tripo' + n);
      const p = i < 0 ? null : new Part(sk.bones[i], sk.boneInverses[i], this.K);
      parts.set(n, p);
      return p;
    });
    this.trunk = new Trunk(part, this.skin, this.K);
    const { chest, pelvis } = this.trunk;
    this.chest = chest;
    this.legs = [new Leg(part, true, 1), new Leg(part, true, -1), new Leg(part, false, 1), new Leg(part, false, -1)];
    for (const l of this.legs) l.hang.up = l.hind ? pelvis : chest;
    this.hind = this.legs.filter((l) => l.hind);
    this.feet = new Feet(this.legs);
    this.J = this.legs.map((l) => l.a.P); // (the last frame's until the trunk is laid)
    this.poles = this.legs.map(V);
    this.gave = [new Soft(), new Soft()]; // how far the hips and the shoulders have come toward the feet
    this.skull = part('bone_5');
    this.neckP = this.skin.neck.map((b) => part(b.name));
    this.neckP.forEach((p, i) => (p.up = i ? this.neckP[i - 1] : chest));
    this.skull.up = this.neckP[0]; // (the export's own tree: the skull hangs from the neck's first bone)
    this.neck = new Neck(this.skin.line, this.K);
    this.head = new Head(this.skin, part('wyrmJaw').b, this.K);
    this.aim = new Ease(); // the skull on the neck's end
    this.wings = new Wings(part, chest, this.skin, this.K);
    this.tail = new Tail(part, pelvis, this.K);
    this.mouthB = MOUTH.clone().multiplyScalar(this.K);
    this.fires = new Fires(d, this);
    this.seat = V();
    this.mouth = V();
    this.rootInv = new THREE.Matrix4();
    this.rootQ = Q();
    this._s = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE);
    this.px = this.pz = 0; // where he was in the last frame
    this._from = Q();
    this._v = V();
    this._w = V();
    this._d = V();
  }

  wear(on) {
    if (this.worn === on) return;
    this.worn = on;
    const s = on ? this.skin : this.was;
    this.mesh.geometry = s.geometry;
    this.mesh.skeleton = s.skeleton;
    for (const m of this.more) on ? m.up.add(m.b) : m.up.remove(m.b);
    if (on) this.reset();
    else for (const r of this.rest) {
      r.b.position.copy(r.p);
      r.b.quaternion.copy(r.q);
    }
  }

  /** The bones' places as the retarget knows them (before it runs: glb.sync). */
  back() {
    if (this.worn) for (const r of this.rest) r.b.position.copy(r.p);
  }

  /** He is somewhere else, or someone else: nothing eases over from the last frame. */
  reset() {
    this.trunk.reset();
    this.feet.reset();
    this.head.reset();
    this.aim.reset();
    this.neck.reset();
    this.tail.reset();
    this.wings.reset();
    for (const l of this.legs) l.live = false;
    for (const g of this.gave) g.live = false;
  }

  apply(dt) {
    const d = this.d, root = d.model.root, T = this.trunk, { x, z } = d.position;
    if (d.rig.snapped || Math.hypot(x - this.px, z - this.pz) > FAR[0] + FAR[1] * dt) this.reset();
    this.px = x;
    this.pz = z;
    this.rootInv.copy(root.matrixWorld).invert().premultiply(this._s);
    root.getWorldQuaternion(this.rootQ).invert();
    // the retarget's own pose, before anything is moved
    T.pelvis.bone.updateMatrixWorld(true);
    for (const F of this.feet.feet) {
      F.leg.paw.read(this.rootInv, this.rootQ);
      F.rP.copy(F.leg.paw.P);
      F.rQ.copy(F.leg.paw.Q);
      F.rJ.setFromMatrixPosition(F.leg.a.bone.matrixWorld).applyMatrix4(this.rootInv);
      F.rE.setFromMatrixPosition(F.leg.b.bone.matrixWorld).applyMatrix4(this.rootInv);
    }
    this.wings.read(this.rootInv, this.rootQ);
    this.tail.read(this.rootInv, this.rootQ);
    // the trunk, the feet, and what the one gives for the other
    this.feet.see(dt, d);
    T.back.drive(dt, d, this.feet, this.J);
    T.follow(dt, d, this.rootInv, this.rootQ, this.feet.rears(d.rig.s));
    T.lay();
    this._joints();
    this.feet.plan(dt, d, this.J);
    this._give(dt);
    T.lay();
    this._joints();
    for (const p of [T.pelvis, T.loin, T.ribs, T.chest]) p.put(this.K);
    for (const b of this.skin.ribs) b.scale.copy(T.back.ribs);
    this._legs(dt);
    const ends = this.wings.lay(dt, d, this.rootInv, this._wingBlow());
    this.wings.put(this.K);
    this.tail.lay(dt, this.feet.near('tailTip', 0.17, 0.1) ? 2 : this.feet.near('tailTip', 0.75, 0) ? 1 : 0, this.hind, Math.max(T.limp, d.rig.s.stagger));
    this.tail.put(this.K);
    this._neck(dt);
    T.pelvis.bone.updateMatrixWorld(true);
    d.glb.parts.sails(ends);
    T.pelvis.bone.updateMatrixWorld(true);
    d.glb.parts.face();
    if (T.limp > 0.01) this.wings.settle(this.mesh, this.rootInv);
    this.fires.lay(this.rootInv);
  }

  /** The joints the legs hang from, on the trunk. */
  _joints() {
    for (const l of this.legs) {
      const u = l.hang.up;
      u.carry(l.hang.b, l.hang.P);
      l.hang.Q.copy(u.Q);
      u.carry(l.a.b, l.a.P);
      if (l.hind) continue;
      const v = this._v.copy(this.trunk.back.blade[l.side > 0 ? 0 : 1]).applyQuaternion(u.Q);
      l.hang.P.add(v);
      l.a.P.add(v);
    }
  }

  /** The hips and the shoulders come toward feet that stand further off than their legs reach (or nearer than they fold). */
  _give(dt) {
    const f = this.feet.feet, T = this.trunk, up = 1 - T.limp; // (nothing holds up one that lies)
    for (let g = 0; g < 2; g++) {
      const s = this._v.set(0, 0, 0);
      for (let k = 0; k < 2; k++) {
        const F = f[g * 2 + k], w = this._w.subVectors(F.P, this.J[g * 2 + k]), l = w.length(), { most, low: least } = F.leg;
        const over = l > most ? l - most : l < least ? l - least : 0;
        if (over && l > 1e-3) s.addScaledVector(w, (over / l) * F.own * up);
      }
      const n = s.length();
      if (n > GIVE) s.multiplyScalar(GIVE / n);
      (g ? T.S : T.H).add(this.gave[g].step(s, 24, 0.4, dt));
    }
  }

  _legs(dt) {
    const T = this.trunk;
    for (const F of this.feet.feet) {
      const l = F.leg, p = this.poles[F.i], s = l.side;
      // (a knee turns about the line across the hips, the toes a little out: ahead of him under a leg that stands, under it when the
      // leg trails behind; an elbow the other way about)
      const h = this._w.set(l.hind ? 1 : -1, 0, -0.22 * s).applyQuaternion(l.hind ? T.pelvis.Q : T.chest.Q), D = this._d.subVectors(F.P, l.a.P).normalize();
      p.crossVectors(D, h);
      const c = p.length(); // (a foreleg held straight out to the side has no such line: back and out, as ever)
      if (!l.hind && c < 0.5) p.addScaledVector(this._v.set(0.22 * s, -0.12, -1).applyQuaternion(T.chest.Q), 1 - 2 * c);
      p.normalize();
      // (a forepaw that is the drake's: its elbow on the side the retarget has it)
      if (!l.hind && F.own < 0.999) {
        const d = this._d.subVectors(F.rP, F.rJ).normalize(), e = this._v.subVectors(F.rE, F.rJ);
        e.addScaledVector(d, -e.dot(d));
        if (e.lengthSq() > 1e-4) p.lerp(e.normalize(), 1 - F.own);
      }
      l.floor = T.limp > 0.01 ? LIE[l.hind ? 1 : 0] : -Infinity;
      l.lay(F.P, F.Q, p, dt);
      l.put(this.K);
    }
  }

  /** Does he strike with a wing (on the ground: in this move at all; the beat's clock is the blow's then)? */
  _wingBlow() {
    const d = this.d, f = this.feet;
    if (f.near('wing', 0.7, 0.5) || f.near('wings', 0.7, 0.5)) return true;
    return d.rig.s.airborne <= 0.3 && (f.moves('wing') || f.moves('wings'));
  }

  _neck(dt) {
    const { rig, pose, model: m } = this.d, B = this.neckP[0], S = this.skull;
    this.chest.carry(B.b, B.P);
    B.Q.copy(this.chest.Q);
    // the skull: turned as the drake's head is, its mouth on the drake's mouth
    m.head.getWorldQuaternion(S.Q).premultiply(this.rootQ);
    this.mouth.setFromMatrixPosition(m.mouth.matrixWorld).applyMatrix4(this.rootInv);
    // (a head brought back in front of him turns on the neck's end; one that only rolls, about its mouth: what leaves it, stays)
    const from = this._from.copy(S.Q);
    this.head.turn(dt, rig, pose, S.Q, this.chest.Q, this.seat.subVectors(this.neck.seat, this.mouthB).applyQuaternion(S.Q).add(this.mouth), this._v.copy(rig.lookPos).applyMatrix4(this.rootInv), this.feet.moves('snout'));
    const k = Math.min(1, Math.abs(this.head.swung) / 0.5);
    this.seat.subVectors(this.neck.seat, this.mouthB).applyQuaternion(from.slerp(S.Q, 1 - k)).add(this.mouth);
    // what the drake's head does in one frame takes the drawn one a few, but for a bite; hard on it while a fire leaves it
    this.seat.sub(B.P);
    this.aim.step(this.seat, S.Q, dt, pose.headExact ? 0 : 1, this.feet.near('snout', 0.26, 0.05));
    this.seat.add(B.P);
    this.seat.y += this.head.up(S.Q, this.neck.seat, this.seat, this.d.glb.parts.gape());
    const { back, line } = this.trunk;
    back.near = this._v.set(0, 0, back.draw).applyQuaternion(line).add(B.P).distanceTo(this.seat);
    S.P.subVectors(S.b, this.neck.seat).applyQuaternion(S.Q).add(this.seat);
    if (!this.neck.lay(B, S.Q, this.seat, this.neckP, dt, this.feet.near('snout', 0.26, 0.2))) return;
    for (const p of this.neckP) p.put(this.K);
    S.put(this.K);
  }
}

/** Dragon._step, before glb.sync: the retarget finds its bones where it left them. */
export function undrawnWyrm(d) {
  d.glb.body?.back();
}

/** Dragon._step, after glb.sync: the drawn body of this frame. Builds it the first time the piece is on. */
export function drawnWyrm(d, dt) {
  const on = anatomy().wyrm, B = d.glb.body;
  if (!on) {
    if (B?.worn) B.wear(false);
    return;
  }
  if (d.glb.bodyErr) return;
  try {
    const b = B ?? (d.glb.body = apart(() => new WyrmBody(d)));
    b.wear(true);
    b.apply(dt);
  } catch (e) {
    // (never the frame: he is drawn as the retarget has him)
    d.glb.bodyErr = true;
    d.glb.body?.back();
    d.glb.body?.wear(false);
    console.error('[wyrm] the drawn body failed', e);
  }
}
