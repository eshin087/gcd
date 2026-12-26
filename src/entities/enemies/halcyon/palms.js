import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { mergeGeometries } from '../../player/heroGeo.js';
import { shapedHand } from '../../player/gear/handShape.js';
import { clamp } from '../../../core/math.js';

// HIS HANDS, OPEN (`?anatomy=poses`; the body that is drawn). The model he wears has two fists and nothing else (tripo.js buildHands): he
// clapped with them, held one out to take hold of the hero, struck with "the palm" of one, pressed them on his burnt eyes. A second hand
// at each wrist, shown in place of the fist for as long as a move asks for it, and turned the way it is used: a palm to the hero, two
// palms on each other. The fight reads neither.

const SIZE = 1.1, CURL = 0.16; // of the hero's reshaped hand (gear/handLook.js `e`); 0 open .. 1 a loose fist
const EASE = 0.045; // s: … and the wrist to its bend

/** How a hand lies: the way its fingers point (null: on along the forearm) and the way its palm looks, right hand then left, in his own
 *  axes (+x his left, +y up, +z ahead). */
const lie = (fR, nR, fL = fR && [-fR[0], fR[1], fR[2]], nL = [-nR[0], nR[1], nR[2]]) => ({ f: [fR, fL], n: [nR, nL] });
const CLAP = lie([0.1, 0.62, 0.78], [1, 0, 0]);
const WIDE = lie(null, [0.1, 0.45, 0.9]);
const PUSH = lie([0.05, 0.97, 0.22], [0, -0.22, 0.97]);
const TAKE = lie([0, 0.72, 0.69], [0.1, -0.5, 0.85]);
const EYES = lie(null, [0.1, 0, -1]);
const SHOW = lie(null, [0.1, 0.8, 0.6]);
const COME = lie([0.1, 0.45, 0.88], [0.1, 0.85, -0.5]);

/** When: of each move [beat, from, to (s round that beat's contact), hands (1 right, 2 left, 3 both), lie]; `CLIPS`: of a clip, [from, to s, …]. */
const MOVES = {
  applause: [[0, -0.5, 0.3, 3, CLAP]],
  smile: [[0, -0.6, 0.7, 3, WIDE], [2, -0.22, 0.16, 1, PUSH]],
  riposte: [[0, -0.3, 0.3, 1, PUSH]],
  seeTheWorld: [[0, -0.8, 0.02, 2, TAKE]],
};
export const CLIP_PALMS = {
  blinded: [[0.03, 1.3, 3, EYES]],
  intro: [[1.68, 1.9, 2, COME], [1.98, 2.13, 2, COME], [2.21, 2.32, 2, COME]],
};

/** Both of them at his wrists (`fist`: the right one's mesh, `left`: the left one's), hidden. Built only with the switch on, and off the
 *  fight's own count of Math.random (every mesh and geometry draws from it). */
export function palms({ root, arms, M, mesh }, fist, left) {
  const random = Math.random;
  let s = 20261223;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try {
    const hand = (side) => {
      const H = shapedHand(0, side, SIZE, CURL);
      return mergeGeometries([H.palm, H.fingers, H.tips, H.thumb]);
    };
    const R = mesh(arms.R.fore, hand(-1), M.skin, 0, -(DIM.foreArm - 0.03), 0), L = mesh(arms.L.wrist ?? arms.L.fore, hand(1), M.skin);
    if (!arms.L.wrist) L.position.y = -(DIM.foreArm - 0.03);
    R.visible = L.visible = false;
    root.userData.halPalms = [{ open: R, shut: fist }, { open: L, shut: left }];
    return [fist, R, L];
  } finally {
    Math.random = random;
  }
}

const _f = new THREE.Vector3(), _n = new THREE.Vector3(), _z = new THREE.Vector3(), _q = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _m = new THREE.Matrix4(), ID = new THREE.Quaternion();
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class Palms {
  /** `D`: his DrawnBody. */
  constructor(D) {
    this.D = D;
    this.H = D.B.rig.root.userData.halPalms ?? null;
    this.k = [0, 0];
  }

  reset() {
    if (!this.H) return;
    for (let i = 0; i < 2; i++) this._show(i, false);
  }

  _show(i, on) {
    const h = this.H[i];
    h.open.visible = on;
    h.shut.visible = !on;
    if (!on) this.k[i] = 0;
  }

  /** Which of its uses hand `i` is in now (null: a fist). */
  _use(i) {
    const d = this.D.d, pilot = this.D.pilot, C = d.drawnCarry;
    if (C?.has) return !i && C.shows ? SHOW : null; // (carry.js)
    const t = fin(pilot.animT, -1), own = pilot.atk?.def?.palms, act = d.mode === 'act' ? d.brain?.act : null, W = own ?? (act ? MOVES[act.name] : null);
    if (!W) return null;
    for (const w of W) {
      const o = own ? 0 : 1, at = own ? 0 : act.beats[w[0]]?.impact;
      if (w[o + 2] & (i + 1) && t >= at + w[o] && t < at + w[o + 1]) return w[o + 3];
    }
    return null;
  }

  /** On the finished pose, once a frame. */
  step(dt) {
    if (!this.H) return;
    const r = this.D.B.rig;
    let fresh = false;
    for (let i = 0; i < 2; i++) {
      const L = this._use(i), h = this.H[i];
      if (!L) {
        this._show(i, false);
        continue;
      }
      if (!fresh) {
        r.root.updateWorldMatrix(true, true);
        r.root.getWorldQuaternion(_qr);
        fresh = true;
      }
      this._show(i, true);
      this.k[i] += (1 - this.k[i]) * (dt > 0 ? 1 - Math.exp(-dt / EASE) : 0);
      h.open.parent.getWorldQuaternion(_qw);
      const f = L.f[i], n = L.n[i];
      if (f) _f.set(f[0], f[1], f[2]).normalize().applyQuaternion(_qr);
      else _f.set(0, -1, 0).applyQuaternion(_qw);
      _n.set(n[0], n[1], n[2]).applyQuaternion(_qr);
      _n.addScaledVector(_f, -_n.dot(_f));
      if (!(_n.lengthSq() > 1e-4)) continue;
      _n.normalize();
      // (the hand as it is built: fingers down, the thumb ahead, its palm to his body: +x on the right hand, -x on the left)
      if (i) _n.negate();
      _f.negate();
      _z.crossVectors(_n, _f);
      _q.setFromRotationMatrix(_m.makeBasis(_n, _f, _z));
      h.open.quaternion.slerpQuaternions(ID, _q.premultiply(_qw.invert()), clamp(this.k[i], 0, 1));
    }
  }
}
