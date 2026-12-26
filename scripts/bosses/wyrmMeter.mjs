// Vaelgrim's meter: what his DRAWN body does (the sculpture, not the hidden drake the fight is played on), take by take, today's
// (`anatomy=0`) beside the drawn body's (`anatomy=a`), out of node (wyrmStage.mjs). A number never says that a picture is right:
// it says which frames to open (scripts/bosses/wyrmSheet.mjs for the bare body, film.mjs for the game's own picture).
//
//   node scripts/bosses/wyrmMeter.mjs --moves=bite,swipe --phase=1,2   (all | ground | air; --states=stand,walk,...|all)
//   --looks=0,a  --seed=1  --out=<file.json>  --trace=<columns>  (a line a frame of the first take: `--trace=help` lists them;
//   `wristR.x`, `.y`, `.z`: a joint in the world, `wristR.d`: its way in this frame, m)
//   --worst=8    the worst takes of each bar (default), --table every take on its own line, --bars=jump,hinge only these bars
//   --jumps, --pops   every frame in which a joint goes over that bar, and which
//
// The bars (docs: ADR-boss-anatomy), lengths in metres, one frame = 1/60 s, hit-stop off:
//   air0    frames of a ground move with no paw down (a paw is down under .16 m)        bar 0
//   fore0   … with both forepaws up while he does not rear                              bar 0
//   supp    at a blow of a forepaw: the other one down                                  bar 100 %
//   flat    ... and how far its sole is off level then (degrees)                        bar 12
//   hip     frames in a row with a hip lower than its own knee (longest run, s)         bar .15
//   knee    the least angle in a knee, a hock, an elbow (degrees)
//   jump    the most a joint of his moves in one frame, in the world, in his root's     bar .35
//           frame and over his trunk, whichever is least (where his root goes is the fight's)
//   pop     the most a joint's step of a frame differs from the one before it: a fast step or a leap has none, a joint
//           that springs has (the same three ways to look at it)                         bar .25
//   blow    ... of the part that strikes, while it does: as fast as the fight has it (no bar)
//   turn    the most the skull, the chest or the pelvis turns in one frame, no bite     bar 14
//   hinge   the bend between the neck's end and the head's own axis, no bite            bar 80
//   neck    its length over the length it has standing: least, most                     bar .85-1.35
//   under   the most of him under the floor, and which part                             bar .08
//   tail    the most of the tail under the floor
//   shins   how deep the tail lies in a shin or a metatarsus of his (its half width and theirs, less the way between)  bar .1
//   paws    how deep two paws of his stand in one another (theirs is 1.3 m between their middles, side by side)  bar .15
//   kink    the most two links of the neck bend against each other (degrees)            bar 75
//   skate   how far paws slide over the floor in all (what of each touches it and moves least), and the fastest (m/s)
//   hover   how high a planted paw's lowest point stands (mean); tip: its sole off level (mean, degrees)
//   head    frames with the skull upside down (its top more than 7 degrees under level: straight down is a nod)
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { makeStage, Skin } from './wyrmStage.mjs';

export const GROUND = 'bite swipe snapSwipe clawCombo rendingFlurry stormFlurry cinderFlurry frenzy hesitantMaw blackMaw roar fireball breath wingBuffet wingRend furnaceMaw cataclysm cinderRake tail tailLash pivotLash rearGuard tailBat stomp leap pounce charge hurl'.split(' ');
export const AIR = 'skyHammer skyStrafe diveBomb hoverBarrage skyHunt skyFurnace skyCataclysm meteorRain eruptions flameRing flameWall nova emberStorm fanVolley cinderSpit emberRain fireWheel fireLanes fireBrand drakelings wisps fireSerpent firestorm'.split(' ');
export const STATES = 'stand walk circle behind stagger break phase2 phase3 death weave'.split(' ');
const DEG = 180 / Math.PI, DOWN = 0.16, TOUCH = 0.05, SIDES = ['L', 'R'];
const BITES = /bite|Maw|maw/i;
/** m: half the tail's width, root to tip, and that of a shin and of a metatarsus. */
const WIDE = [0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.62, 0.55, 0.45, 0.38, 0.32, 0.28, 0.25], BONE = [0.55, 0.42];

/** How near two links (a-b, c-d) come to each other. */
function near(a, b, c, d) {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z, wx = a.x - c.x, wy = a.y - c.y, wz = a.z - c.z;
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, F = A * C - B * B;
  let s = F > 1e-8 ? Math.min(1, Math.max(0, (B * E - C * D) / F)) : 0, t = C > 1e-8 ? (B * s + E) / C : 0;
  if (t < 0 || t > 1) {
    t = t < 0 ? 0 : 1;
    s = Math.min(1, Math.max(0, (t * B - D) / A));
  }
  return Math.hypot(wx + s * ux - t * vx, wy + s * uy - t * vy, wz + s * uz - t * vz);
}

/** Every frame's look at him. One instance a fight. */
export class Meter {
  constructor(S, st) {
    const { THREE } = S, d = st.d;
    this.S = S;
    this.st = st;
    this.d = d;
    this.skin = new Skin(d);
    this.V = () => new THREE.Vector3();
    this.rest = null; // the neck's length standing
    this.paws = this._paws();
    this.few = this._few();
    this.q = new THREE.Quaternion();
    this.q2 = new THREE.Quaternion();
    this.v = this.V();
    this.v2 = this.V();
    this.m = new THREE.Matrix4();
  }

  bone(name) {
    return this.skin.skel.bones.find((b) => b.name === name || b.name === 'tripo' + name) ?? null;
  }

  /** Each paw: its vertices, its sole (what lies within .1 m of its lowest point as sculpted) and which way the sole faces. */
  _paws() {
    const { THREE } = this.S, sk = this.skin, K = 23.857, out = {};
    for (const s of SIDES) {
      for (const [k, part, bone] of [['f' + s, 'paw' + s, `0_${s === 'L' ? 'Left' : 'Right'}_Limb_3`], ['h' + s, 'toe' + s, `1_${s === 'L' ? 'Left' : 'Right'}_Limb_4`]]) {
        const list = sk.of[part], b = this.bone(bone), ib = sk.skel.boneInverses[sk.skel.bones.indexOf(b)];
        let lo = 9;
        for (const i of list) lo = Math.min(lo, sk.P[i * 3 + 1]);
        const sole = list.filter((i) => sk.P[i * 3 + 1] < lo + 0.1 / K);
        out[k] = { list, sole, b, up: new THREE.Vector3(0, 1, 0).transformDirection(ib), low: 0, tip: 0, was: false };
      }
    }
    return out;
  }

  /** The vertices looked at every frame: all of the paws and the tail, one in three of the rest. */
  _few() {
    const sk = this.skin, out = [];
    for (let i = 0; i < sk.n; i++) if (/^(paw|toe|tail|meta)/.test(sk.part[i]) || i % 3 === 0) out.push(i);
    return out;
  }

  /** The neck from the chest to the skull: today's three bones, or the drawn body's own (drawn/skin.js: wyrmNeck_1 …). */
  neckChain() {
    const b6 = this.bone('bone_6'), out = [];
    if (this.bone('wyrmNeck_1')) {
      out.push(this.bone('bone_4'));
      for (let i = 1, b; (b = this.bone(`wyrmNeck_${i}`)); i++) out.push(b);
      out.push(b6);
      return out;
    }
    for (let b = b6; b; b = b.parent) {
      out.unshift(b);
      if (b.name === 'bone_4') break;
    }
    return out;
  }

  /** The joints that strike now (from .26 s before a blow lands until .06 s after it; a tail from its cock on), or null. */
  _blow(d) {
    const a = d.brain.action;
    for (const b of a?.beats ?? []) {
      const t = b.at + b.impactIn - a.T;
      if (b.part === 'tailTip' && t < 0.75 && t > -0.1) return /^tail/;
      if (t > 0.26 || t < -0.06) continue;
      if (b.part === 'snout') return /^(skull|neck\d)$/;
      if (b.part === 'claw' && t < 0.18) return b.wi ? /^(elbow|wrist)R$/ : /^(elbow|wrist)L$/;
      if (b.part === 'forefeet' && t < 0.18) return /^(elbow|wrist)[LR]$/;
    }
    return null;
  }

  /** The row of this frame. */
  row() {
    const { d, skin } = this, g = this.skin.mesh.geometry;
    if (this.geo !== g) {
      skin.bend([]);
      this.geo = g;
      this.paws = this._paws();
      this.few = this._few();
      this.neck = this.neckChain();
      this.names = this._f = null;
    }
    const V = skin.bend(this.few), P = (b, o) => o.setFromMatrixPosition(b.matrixWorld), pt = d.rig.pt, s = d.rig.s, r = { a: d.brain.action?.name ?? '', ph: d.brain.action?.phase ?? '' };
    // his joints
    if (!this.names) {
      const L = (n) => this.bone(n);
      this.J = { pelvis: L('Spine_0'), loin: L('Spine_1'), chest: L('Spine_2'), neck0: L('bone_4'), skull: L('bone_6') };
      for (const [k, s2] of [['L', 'Left'], ['R', 'Right']]) {
        Object.assign(this.J, { ['shoulder' + k]: L(`0_${s2}_Limb_1`), ['elbow' + k]: L(`0_${s2}_Limb_2`), ['wrist' + k]: L(`0_${s2}_Limb_3`), ['hip' + k]: L(`1_${s2}_Limb_1`), ['knee' + k]: L(`1_${s2}_Limb_2`), ['hock' + k]: L(`1_${s2}_Limb_3`), ['toe' + k]: L(`1_${s2}_Limb_4`) });
      }
      this.neck.slice(1, -1).forEach((b, i) => (this.J['neck' + (i + 1)] = b));
      for (const i of [3, 6, 9, 12]) this.J['tail' + i] = L('wyrmTail_' + i);
      this.tailB = Array.from({ length: 13 }, (_, i) => L('wyrmTail_' + i));
      this.tailP = this.tailB.map(() => this.V());
      this.names = Object.keys(this.J);
      this.at = Object.fromEntries(this.names.map((k) => [k, { p: this.V(), w: this.V(), o: this.V(), ow: this.V(), v: [this.V(), this.V(), this.V()], ok: 0, jump: 0 }]));
    }
    const root = d.model.root;
    this.m.copy(root.matrixWorld).invert();
    r.jump = 0;
    r.jumpAt = '';
    r.pop = 0;
    r.popAt = '';
    r.blow = 0;
    r.blowAt = '';
    r.over = r.pops = null;
    const own = this._blow(d); // (the part that strikes now goes as fast as the fight has it)
    for (const k of this.names) {
      const A = this.at[k];
      P(this.J[k], A.w);
      A.p.copy(A.w).applyMatrix4(this.m).multiplyScalar(this.S.SCALE);
    }
    // (over what his body does: in the world, in his root's frame, and over his hips and chest, whichever is least)
    const hp = this.at.pelvis, cp = this.at.chest, by = (k) => (hp.ok ? (hp.p[k] - hp.o[k] + cp.p[k] - cp.o[k]) / 2 : 0), dx = by('x'), dy = by('y'), dz = by('z');
    for (const k of this.names) {
      const A = this.at[k];
      A.jump = 0;
      let pop = 9;
      if (A.ok) {
        const n = this._d ??= [this.V(), this.V(), this.V()];
        n[0].subVectors(A.p, A.o);
        n[1].subVectors(A.w, A.ow);
        n[2].set(n[0].x - dx, n[0].y - dy, n[0].z - dz);
        A.jump = Math.min(...n.map((x) => x.length()));
        n.forEach((x, i) => {
          pop = Math.min(pop, x.distanceTo(A.v[i]));
          A.v[i].copy(x);
        });
      }
      if (A.ok < 2) pop = 0;
      A.o.copy(A.p);
      A.ow.copy(A.w);
      A.ok++;
      if (own && own.test(k)) {
        if (A.jump > r.blow) {
          r.blow = A.jump;
          r.blowAt = k;
        }
        continue;
      }
      if (pop > 0.25) (r.pops ??= []).push(`${k} ${pop.toFixed(2)}`);
      if (pop > r.pop) {
        r.pop = pop;
        r.popAt = k;
      }
      if (A.jump > 0.35) (r.over ??= []).push(`${k} ${A.jump.toFixed(2)}`);
      if (A.jump > r.jump) {
        r.jump = A.jump;
        r.jumpAt = k;
      }
    }
    if (this.places) {
      r.d = {};
      for (const k of this.names) r.d[k] = { x: this.at[k].w.x, y: this.at[k].w.y, z: this.at[k].w.z, d: this.at[k].v[1].length() };
    }
    // the paws
    r.down = 0;
    r.skate = 0;
    r.skateV = 0;
    r.hover = 0;
    r.tip = 0;
    for (const k of ['fL', 'fR', 'hL', 'hR']) {
      const w = this.paws[k];
      let lo = 9, slip = 9;
      const o = (w.o ??= new Float32Array(w.list.length * 3)), n = w.list.length;
      for (let q = 0; q < n; q++) {
        const i = w.list[q] * 3, x = V[i], y = V[i + 1], z = V[i + 2];
        lo = Math.min(lo, y);
        if (w.was && y < TOUCH && o[q * 3 + 1] < TOUCH) slip = Math.min(slip, Math.hypot(x - o[q * 3], z - o[q * 3 + 2]));
        o[q * 3] = x;
        o[q * 3 + 1] = y;
        o[q * 3 + 2] = z;
      }
      w.b.getWorldQuaternion(this.q);
      w.low = lo;
      w.tip = Math.acos(Math.min(1, Math.max(-1, this.v.copy(w.up).applyQuaternion(this.q).y))) * DEG;
      const down = lo < DOWN;
      w.slip = slip < 9 ? slip : 0; // (what of it stands stillest: a paw that turns on its toes does not slide)
      w.was = true;
      r[k] = lo;
      r['t' + k] = w.tip;
      r.skate += w.slip;
      if (w.slip * 60 > r.skateV) {
        r.skateV = w.slip * 60;
        r.skateAt = k;
      }
      if (down) {
        r.down++;
        r.hover += lo;
        r.tip += w.tip;
      }
    }
    r.nd = r.down;
    if (r.down) {
      r.hover /= r.down;
      r.tip /= r.down;
    }
    // two paws in one place (their middles: a little ahead of the joint)
    r.paws = 0;
    r.pawsAt = '';
    const mid = ['wristL', 'wristR', 'toeL', 'toeR'].map((k, i) => {
      const b = this.J[k], m = (this._m ??= [this.V(), this.V(), this.V(), this.V()])[i], f = (this._f ??= {})[k] ??= new this.S.THREE.Vector3(0, 0, 1).transformDirection(skin.skel.boneInverses[skin.skel.bones.indexOf(b)]);
      b.getWorldQuaternion(this.q);
      return m.copy(f).applyQuaternion(this.q).multiplyScalar(0.5).add(this.at[k].w);
    });
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) {
      const x = 1.3 - mid[i].distanceTo(mid[j]);
      if (x > r.paws) {
        r.paws = x;
        r.pawsAt = ['fL', 'fR', 'hL', 'hR'][j] + ['fL', 'fR', 'hL', 'hR'][i];
      }
    }
    // the angles
    const ang = (a, b, c) => {
      const u = this.v.copy(this.at[a].w).sub(this.at[b].w), w = this.v2.copy(this.at[c].w).sub(this.at[b].w);
      return u.angleTo(w) * DEG;
    };
    for (const k of SIDES) {
      r['knee' + k] = ang('hip' + k, 'knee' + k, 'hock' + k);
      r['hock' + k] = ang('knee' + k, 'hock' + k, 'toe' + k);
      r['elbow' + k] = ang('shoulder' + k, 'elbow' + k, 'wrist' + k);
      r['hk' + k] = this.at['hip' + k].w.y - this.at['knee' + k].w.y;
    }
    // the tail against the hind legs
    this.tailB.forEach((b, i) => P(b, this.tailP[i]));
    r.shins = 0;
    r.shinsAt = '';
    for (const k of SIDES) for (let a = 0; a < 2; a++) {
      const p = this.at[(a ? 'hock' : 'knee') + k].w, q = this.at[(a ? 'toe' : 'hock') + k].w;
      for (let i = 2; i < 12; i++) {
        const x = BONE[a] + (WIDE[i] + WIDE[i + 1]) / 2 - near(p, q, this.tailP[i], this.tailP[i + 1]);
        if (x > r.shins) {
          r.shins = x;
          r.shinsAt = `${a ? 'meta' : 'shin'}${k}/tail${i}`;
        }
      }
    }
    // how far his big parts turn in a frame (in the world, or in his root's frame if that is less)
    r.turn = 0;
    r.turnAt = '';
    root.getWorldQuaternion(this.qr ??= new this.S.THREE.Quaternion()).invert();
    for (const k of ['skull', 'chest', 'pelvis']) {
      const T = (this.turns ??= {})[k] ??= { w: new this.S.THREE.Quaternion(), l: new this.S.THREE.Quaternion(), ok: false };
      (k === 'pelvis' ? this.bone('Root') : this.J[k]).getWorldQuaternion(this.q);
      this.q2.copy(this.qr).multiply(this.q);
      const a = T.ok ? Math.min(T.w.angleTo(this.q), T.l.angleTo(this.q2)) * DEG : 0;
      T.w.copy(this.q);
      T.l.copy(this.q2);
      T.ok = true;
      if (a > r.turn && !(own && k === 'skull' && own.test(k))) {
        r.turn = a;
        r.turnAt = k;
      }
    }
    // the trunk: the chest's turn against the pelvis, and how high both are
    this.J.chest.getWorldQuaternion(this.q);
    this.bone('Root').getWorldQuaternion(this.q2);
    const F = this.v.set(0, 0, 1).applyQuaternion(this.q), F2 = this.v2.set(0, 0, 1).applyQuaternion(this.q2);
    r.chestP = Math.asin(F.y) * DEG;
    r.pelvisP = Math.asin(F2.y) * DEG;
    r.bend = r.chestP - r.pelvisP;
    let ty = (Math.atan2(F.x, F.z) - Math.atan2(F2.x, F2.z)) * DEG;
    r.twist = ((((ty + 180) % 360) + 360) % 360) - 180;
    r.hipY = (this.at.hipL.w.y + this.at.hipR.w.y) / 2;
    r.shY = (this.at.shoulderL.w.y + this.at.shoulderR.w.y) / 2;
    // the neck: its length, its bend against the head's own axis (the drake's head: +Z the snout)
    const N = this.neck, n = N.length;
    let len = 0;
    P(N[0], this.v);
    const pts = (this._n ??= Array.from({ length: 16 }, () => this.V()));
    for (let i = 0; i < n; i++) P(N[i], pts[i]);
    for (let i = 1; i < n; i++) len += pts[i].distanceTo(pts[i - 1]);
    r.neck = len;
    this.J.skull.getWorldQuaternion(this.q);
    this.r6 ??= (() => { // the skull's own snout axis: the drake's head joint turns the skull whole (glbModel.js R5)
      const ib = skin.skel.boneInverses[skin.skel.bones.indexOf(this.J.skull)];
      return new this.S.THREE.Vector3(0, 0, 1).transformDirection(ib);
    })();
    this.r6u ??= new this.S.THREE.Vector3(0, 1, 0).transformDirection(skin.skel.boneInverses[skin.skel.bones.indexOf(this.J.skull)]);
    const H = this.v.copy(this.r6).applyQuaternion(this.q);
    // (today's neck ends at the skull's back, bone_5, a bone that turns with the skull; the drawn body's at bone_6)
    const e = n > 3 ? n - 1 : 1;
    r.hinge = this.v2.copy(pts[e]).sub(pts[e - 1]).angleTo(H) * DEG;
    r.headP = Math.asin(Math.max(-1, Math.min(1, H.y))) * DEG;
    r.headUp = this.v2.copy(this.r6u).applyQuaternion(this.q).y;
    let kink = 0;
    for (let i = 1; i < n - 1; i++) kink = Math.max(kink, this.v.copy(pts[i]).sub(pts[i - 1]).angleTo(this.v2.copy(pts[i + 1]).sub(pts[i])) * DEG);
    r.kink = kink;
    // what is under the floor
    r.under = 0;
    r.underAt = '';
    r.tail = 9;
    for (const i of this.few) {
      const y = V[i * 3 + 1], p = skin.part[i];
      if (p === 'tail') r.tail = Math.min(r.tail, y);
      else if (/^(sail|wing)/.test(p)) continue;
      if (y < r.under) {
        r.under = y;
        r.underAt = p;
      }
    }
    r.under = -r.under;
    r.feet = d.glb.body?.worn ? d.glb.body.feet.feet.map((f) => (f.on === 'step' ? 'S' : f.on[0])).join('') : '';
    r.air = Math.max(s.airborne, s.alt > 0.6 ? 1 : 0);
    const nb = d.glb.body?.worn ? d.glb.body.neck : null;
    // (the drawn neck: how far it is in its arch; the way it spans, and from where to where: his root's frame, m)
    r.arch = nb ? nb.lean.x : 0;
    r.way = nb ? nb.J[0].distanceTo(nb.J[nb.J.length - 1]) : 0;
    r.nz = nb ? nb.J[0].z : 0;
    r.ny = nb ? nb.J[0].y : 0;
    r.sz = nb ? nb.J[nb.J.length - 1].z : 0;
    r.sy = nb ? nb.J[nb.J.length - 1].y : 0;
    r.sx = nb ? nb.J[nb.J.length - 1].x : 0;
    r.rear = s.rear;
    r.alt = s.alt;
    r.mouth = this.at.skull.w.distanceTo(pt.mouth);
    r.nan = Number.isFinite(r.neck + r.hipY + r.shY + r.under + r.kneeL + r.kneeR + r.elbowL + r.elbowR + r.fL + r.fR + r.hL + r.hR) ? 0 : 1;
    return r;
  }
}

/** The numbers of one take out of its rows. */
export function sum(rows, beats, name, rest) {
  const o = { frames: rows.length, air0: 0, fore0: 0, supp: null, hip: 0, knee: 180, hock: 180, elbow: 180, jump: 0, jumpAt: '', pop: 0, popAt: '', blow: 0, blowAt: '', turn: 0, turnAt: '', flat: 0, hinge: 0, hingeT: 0, neck: [9, 0], under: 0, underAt: '', tail: 0, shins: 0, shinsT: '', paws: 0, pawsT: '', skate: 0, skateV: 0, hover: 0, tip: 0, head: 0, nan: 0, bend: [90, -90], kink: 0, kinkT: 0, hipLow: 9 };
  let run = [0, 0], nd = 0;
  const bite = (r) => BITES.test(r.a) || /bite|snap/i.test(r.kind ?? '');
  rows.forEach((r, i) => {
    const t = i / 60;
    o.nan += r.nan;
    const ground = r.air < 0.3;
    if (r.a && ground && r.down === 0) o.air0++;
    if (r.a && ground && r.rear < 0.35 && r.fL >= DOWN && r.fR >= DOWN) o.fore0++;
    if (ground) SIDES.forEach((k, j) => { run[j] = r['hk' + k] < 0 ? run[j] + 1 : 0; o.hip = Math.max(o.hip, run[j] / 60); });
    o.knee = Math.min(o.knee, r.kneeL, r.kneeR);
    o.hock = Math.min(o.hock, r.hockL, r.hockR);
    o.elbow = Math.min(o.elbow, r.elbowL, r.elbowR);
    const snap = bite(r) && /^active/.test(r.ph) && /skull|neck/.test(r.jumpAt);
    if (i && !snap && r.jump > o.jump) { o.jump = r.jump; o.jumpAt = `${r.jumpAt} ${t.toFixed(2)}`; }
    if (i > 1 && !(bite(r) && /^active/.test(r.ph) && /skull|neck/.test(r.popAt)) && r.pop > o.pop) { o.pop = r.pop; o.popAt = `${r.popAt} ${t.toFixed(2)}`; }
    if (i && r.blow > o.blow) { o.blow = r.blow; o.blowAt = `${r.blowAt} ${t.toFixed(2)}`; }
    if (i && r.turn > o.turn) { o.turn = r.turn; o.turnAt = `${r.turnAt} ${t.toFixed(2)}`; }
    if (!(bite(r) && /^active/.test(r.ph)) && r.hinge > o.hinge) { o.hinge = r.hinge; o.hingeT = t; }
    if (r.kink > o.kink) { o.kink = r.kink; o.kinkT = t; }
    o.neck[0] = Math.min(o.neck[0], r.neck / rest);
    o.neck[1] = Math.max(o.neck[1], r.neck / rest);
    if (r.under > o.under) { o.under = r.under; o.underAt = `${r.underAt} ${t.toFixed(2)}`; }
    if (-r.tail > o.tail) o.tail = -r.tail;
    if (r.shins > o.shins) { o.shins = r.shins; o.shinsT = `${r.shinsAt} ${t.toFixed(2)}`; }
    if (r.paws > o.paws) { o.paws = r.paws; o.pawsT = `${r.pawsAt} ${t.toFixed(2)}`; }
    o.skate += r.skate;
    o.skateV = Math.max(o.skateV, r.skateV);
    if (r.down) { o.hover += r.hover; o.tip += r.tip; nd++; }
    if (r.headUp < -0.12) o.head++;
    o.bend[0] = Math.min(o.bend[0], r.bend);
    o.bend[1] = Math.max(o.bend[1], r.bend);
    if (ground) o.hipLow = Math.min(o.hipLow, r.hipY);
  });
  if (nd) { o.hover /= nd; o.tip /= nd; }
  const claws = beats.filter((b) => b.part === 'claw' && b.row < rows.length);
  if (claws.length) o.supp = claws.map((b) => { const r = rows[b.row], k = b.wi ? 'L' : 'R'; o.flat = Math.max(o.flat, r['tf' + k]); return +(r['f' + k] < DOWN); });
  return o;
}

const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-');
const HEAD = 'take'.padEnd(20) + 'look  frm air0 fore0 supp   hip  knee hock elb  jump  at               pop  at               blow  turn at            hinge  t    neck       kink  t    under at             tail  shins at               paws at           skate  v    hover tip head bend       hipLow';
const line = (n, l, o) => `${n.padEnd(20)}${l.padEnd(5)}${String(o.frames).padStart(4)} ${String(o.air0).padStart(4)} ${String(o.fore0).padStart(5)} ${(o.supp ? o.supp.join('') : '-').padEnd(5)}${f2(o.hip).padStart(5)} ${o.knee.toFixed(0).padStart(4)} ${o.hock.toFixed(0).padStart(4)} ${o.elbow.toFixed(0).padStart(4)} ${f2(o.jump).padStart(5)} ${o.jumpAt.padEnd(16)} ${f2(o.pop).padStart(4)} ${o.popAt.padEnd(16)} ${f2(o.blow).padStart(4)} ${o.turn.toFixed(0).padStart(4)} ${o.turnAt.padEnd(12)} ${o.hinge.toFixed(0).padStart(4)} ${f2(o.hingeT).padStart(5)} ${(f2(o.neck[0]) + '-' + f2(o.neck[1])).padEnd(10)} ${o.kink.toFixed(0).padStart(3)} ${f2(o.kinkT).padStart(5)} ${f2(o.under).padStart(5)} ${o.underAt.padEnd(14)} ${f2(o.tail).padStart(5)} ${f2(o.shins).padStart(5)} ${o.shinsT.padEnd(16)} ${f2(o.paws).padStart(5)} ${o.pawsT.padEnd(10)} ${o.skate.toFixed(1).padStart(5)} ${o.skateV.toFixed(1).padStart(5)} ${f2(o.hover).padStart(5)} ${o.tip.toFixed(1).padStart(4)} ${String(o.head).padStart(4)} ${(o.bend[0].toFixed(0) + '..' + o.bend[1].toFixed(0)).padEnd(9)} ${f2(o.hipLow)}${o.nan ? '  NaN ' + o.nan : ''}`;

async function main() {
  const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
  const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  const say = (s) => process.stdout.write(s + '\n');
  const pick = (v, all) => (v === undefined ? [] : v === 'all' || v === true ? all : v === 'ground' ? GROUND : v === 'air' ? AIR : v.split(',').filter(Boolean));
  const S = await makeStage({ root: path.resolve(opt.root ?? REPO), query: typeof opt.query === 'string' ? opt.query : '' });
  const looks = String(opt.looks ?? '0,a').split(','), phases = String(opt.phase ?? '1').split(',').map(Number), seed = Number(opt.seed ?? 1);
  const jobs = [...pick(opt.states, STATES).map((state) => ({ state })), ...pick(opt.moves, [...GROUND, ...AIR]).map((name) => ({ name }))];
  const all = {}, t0 = Date.now(), few = opt.bars ? String(opt.bars).split(',') : null;
  if (opt.table || jobs.length * phases.length <= 6) say(HEAD);
  for (const look of looks) {
    S.look('anatomy', look);
    for (const phase of phases) {
      let st = null, M = null, rest = 0;
      for (const j of jobs) {
        if (!st || st.d.state === 'dying' || st.d.state === 'dead') {
          st = await S.open({ seed: seed * 100 + phase });
          M = new Meter(S, st);
          M.places = /\./.test(opt.trace ?? '');
          const announce = st.d.announceTell.bind(st.d);
          st.d.announceTell = (a, b) => { announce(a, b); st.told?.(a, b); };
          let n = 0, len = 0;
          st.play({ state: 'stand', phase, each: (i, l) => { const r = M.row(); if (l === 'take') { len += r.neck; n++; } } });
          rest = len / n;
        }
        if (j.name && !st.S.ATTACKS[j.name]) { say(`no such move: ${j.name}`); continue; }
        const nm = `${j.name ?? '=' + j.state}-P${phase}`, rows = [], beats = [];
        // (its own random stream: the same take in both looks whatever was played before it)
        Math.random = S.mulberry32((seed * 7919 + [...nm].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) >>> 0);
        st.told = (a, b) => beats.push({ part: b.part, wi: b.wi ?? 0, row: rows.length + Math.round(b.impactIn * 60) });
        const r = st.play({ ...j, phase, each: (i, l) => { const q = M.row(); q.kind = st.d.brain.action?.list?.[st.d.brain.action.i]?.[2]?.spec?.kind; if (l !== 'pre') rows.push(q); } });
        st.told = null;
        if (!r.ok) { say(`${nm} would not start`); continue; }
        const o = sum(rows, beats, j.name ?? j.state, rest);
        (all[nm] ??= {})[look] = o;
        if (opt.table || jobs.length * phases.length <= 6) say(line(nm, look, o));
        if (opt.jumps || opt.pops) {
          // (every frame with a joint over the bar; what each drawn foot is doing: s(tands) S(teps) c(arried), hind L R, fore L R)
          const list = (q) => (opt.pops ? q.pops : q.over);
          rows.forEach((q, i) => { if (i && list(q)) say(`   ${nm} ${(i / 60).toFixed(2)} ${q.ph.padEnd(10)}${q.feet ?? ''}  ${list(q).join('  ')}`); });
        }
        if (opt.trace && opt.trace !== 'help') {
          const cols = String(opt.trace).split(',');
          say('   t ' + cols.map((c) => c.padStart(8)).join(''));
          const step = Number(opt.every ?? 3);
          rows.forEach((q, i) => { if (i % step === 0 && i / 60 >= Number(opt.from ?? 0) && i / 60 <= Number(opt.to ?? 99)) say((i / 60).toFixed(2).padStart(5) + cols.map((c) => { const [k, x] = c.split('.'), v = x ? q.d[k][x] : q[c]; return (typeof v === 'number' ? v.toFixed(2) : String(v ?? '')).padStart(8); }).join('')); });
        } else if (opt.trace === 'help') say(Object.keys(rows[0]).join(' '));
      }
    }
  }
  // the worst of each bar
  const names = Object.keys(all), W = Number(opt.worst ?? 8);
  const bars = {
    'air0  (frames, no paw down)': [(o) => o.air0, 0], 'fore0 (frames, both forepaws up, no rear)': [(o) => o.fore0, 0], 'supp  (blows of a paw without the other down)': [(o) => (o.supp ? o.supp.filter((x) => !x).length : 0), 0],
    'hip   (s under its knee)': [(o) => o.hip, 0.15], 'knee  (180 - least angle)': [(o) => 180 - o.knee, 145], 'flat  (degrees, the paw that carries a claw blow)': [(o) => o.flat, 12], 'jump  (m a frame)': [(o) => o.jump, 0.35], 'pop   (m a frame more or less than the frame before)': [(o) => o.pop, 0.25], 'blow  (m a frame, the part that strikes)': [(o) => o.blow, 9], 'turn  (degrees a frame, skull chest pelvis)': [(o) => o.turn, 14], 'hinge (degrees)': [(o) => o.hinge, 80], 'neck short (1 - x)': [(o) => 1 - o.neck[0], 0.15], 'neck long (x)': [(o) => o.neck[1], 1.35],
    'under (m)': [(o) => o.under, 0.08], 'tail  (m under)': [(o) => o.tail, 0.02], 'shins (m, the tail in a hind leg)': [(o) => o.shins, 0.1], 'paws  (m, one paw in another)': [(o) => o.paws, 0.15], 'kink  (degrees, link against link of the neck)': [(o) => o.kink, 75], 'skate (m a second of take)': [(o) => o.skate / (o.frames / 60), 0.3], 'head upside down (frames)': [(o) => o.head, 0], 'NaN': [(o) => o.nan, 0],
  };
  say(`\n${names.length} takes, ${((Date.now() - t0) / 1000).toFixed(0)} s, seed ${seed}`);
  for (const [k, [f, bar]] of Object.entries(bars)) {
    if (few && !few.some((b) => k.startsWith(b))) continue;
    const cells = looks.map((l) => {
      const v = names.filter((n) => all[n][l]).map((n) => [n, f(all[n][l])]);
      if (!v.length) return '';
      const bad = v.filter((x) => x[1] > bar + 1e-6).length, mean = v.reduce((a, x) => a + x[1], 0) / v.length;
      v.sort((a, b) => b[1] - a[1]);
      return `   ${l.padEnd(3)} over the bar in ${String(bad).padStart(3)} of ${v.length}, mean ${f2(mean)}; ${v.slice(0, W).map((x) => `${x[0]} ${f2(x[1])}`).join(', ')}`;
    });
    say(`${k}, bar ${bar}\n${cells.join('\n')}`);
  }
  if (opt.out) fs.writeFileSync(path.resolve(opt.out), JSON.stringify(all));
  if (S.errors.length) say('errors: ' + [...new Set(S.errors)].slice(0, 6).join('\n'));
}
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) await main();
