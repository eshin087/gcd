import * as THREE from 'three';

// ANSELM'S LEFT HAND, DRAWN (`?anatomy=poses`; ADR-boss-anatomy). It is fixed on the end of its forearm: the animator turns only the
// right one, which hangs on the sword's joint. So whatever he did with an open left hand he did with his finger tips: a palm at the
// breast went in like a spear. Here its wrist bends as the hand opens (d.fsHandL 'reach'): the fingers up and back, the heel of it
// on what it meets. Where both hands do it, it lies as the right one lies, the other way round.
//
// After the joints, drawn only. Angles in radians, in his root's own space.

const BEND = 1.1; // the fingers back off the forearm's line
const OPENS = 0.055, SHUTS = 0.16; // s it takes

const V = () => new THREE.Vector3();
const _f = V(), _n = V(), _F = V(), _N = V(), _T = V(), _r = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

export class LeftHand {
  /** `D`: the drawn body (duelist/drawnBody.js); `guns`: its guns (drawnGuns.js), which read where his arms are. */
  constructor(D, guns) {
    this.D = D;
    this.guns = guns;
    this.w = 0;
    this.q0 = new THREE.Quaternion();
    this.turned = false;
    this.e = BEND;
    this.n = V().set(0, 1, 0);
    const own = D.body.before;
    D.body.before = (dt) => {
      own.call(D.body, dt);
      const w = D.d.rig?.arms?.L?.wrist;
      if (this.turned && w) w.quaternion.copy(this.q0);
      this.turned = false;
    };
  }

  late(dt) {
    const { d, B } = this.D, r = d.rig, w = r?.arms?.L?.wrist, on = !!B.pieces?.poses && d.mode === 'act' && (d.fsHandL === 'reach' || (d.fsHandR === 'reach' && d.brain.act?.name === 'revelation')); // (its twin beams leave both palms)
    if (dt > 0) this.w = on ? Math.min(1, this.w + dt / OPENS) : Math.max(0, this.w - dt / SHUTS);
    if (!w || !(this.w > 0) || !this.D.byNode.has(w)) return;
    const G = this.guns;
    G._read(r);
    const [R, L] = G.m;
    _f.subVectors(L.W, L.E).normalize();
    if (on) {
      let e = BEND;
      _n.set(0, 1, 0);
      if (d.fsHandR === 'reach' && r.sword) {
        // (the right one's: how far its fingers are off its own forearm, and which way)
        _r.subVectors(R.W, R.E).normalize();
        _F.set(0, 0, 1).applyQuaternion(r.sword.quaternion).applyQuaternion(G.Bq);
        const c = _F.dot(_r);
        _F.addScaledVector(_r, -c);
        if (_F.lengthSq() > 0.04) {
          e = Math.atan2(_F.length(), c);
          _n.copy(_F).normalize().applyQuaternion(_q.copy(G.Cq).invert());
          _n.x = -_n.x;
          _n.applyQuaternion(G.Cq);
        }
      }
      this.e = e;
      this.n.copy(_n);
    }
    _n.copy(this.n).addScaledVector(_f, -this.n.dot(_f));
    if (_n.lengthSq() < 1e-3) return;
    _n.normalize();
    const c = Math.cos(this.e), s = Math.sin(this.e), k = this.w * this.w * (3 - 2 * this.w);
    _F.copy(_f).multiplyScalar(c).addScaledVector(_n, s); // the fingers
    _N.copy(_f).multiplyScalar(s).addScaledVector(_n, -c); // the palm's way
    _T.crossVectors(_N, _F); // the thumb's side
    _q.setFromRotationMatrix(_m.makeBasis(_N.negate(), _F.negate(), _T));
    this.q0.copy(w.quaternion);
    this.turned = true;
    w.quaternion.slerp(_q2.copy(L.Qf).invert().multiply(_q), k);
    w.updateMatrixWorld(true);
  }
}
