import * as THREE from 'three';
import { cylindricalGUV } from '../../../render/glyphGeometry.js';
import { ANATOMY as A } from '../tuning.js';

/**
 * The neck's collar (?wyrmNeck=a; ADR-wyrm-neck). The neck is drawn as rigid tubes hung from a pivot inside the
 * ribcage (model.js); nothing joined the first tubes to the chest, so a neck swung down or aside pulled its
 * root out of the body on one side (a gap at the throat) and sank it in on the other (the owner's picture,
 * 2026-12-04: "the neck is not connected with the chest due to the gap and the neck is clipping into the
 * dragon's body"). The collar replaces the first two tubes (and their lava throat) with one bent tube: its root
 * ring stays put in the chest (wide, under the ribcage's surface), its end ring rides the third neck joint, and
 * the rings between follow a smooth curve, square to it, so the root always flows into the chest whatever the
 * neck does. Positions are rewritten every drawn frame in the chest's frame (no allocation); the letters (aGUV)
 * stay where they were laid, so the hide stretches with the bend instead of sliding. Drawn only: no joint, hit
 * sphere or hurt sphere moves.
 */
export const COLLAR = {
  segs: 2, // neck tubes it replaces (it ends on neck[segs])
  rings: 10,
  radial: 16,
  rootIn: 0.15, // the root ring: along the rest axis from the neck's pivot (model units; inside the chest)
  rootR: 0.95, // ... its radius as a share... the root is wider than the neck (the muscle meeting the chest)
  rootFollow: 0.3, // how much the root ring turns with the first neck tube (0 = fixed in the chest)
  endIn: 0.1, // the end ring sits this far into the last tube it meets (model units; its edge hidden)
  endR: 0.97, // ... its radius, a share of that tube's (just inside it)
  flare: 1.45, // the root ring's radius as a multiple of the neck's root radius
  tangent: 0.85, // the curve's end tangents, a share of the chord
};

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _s = new THREE.Vector3();
const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion();
const _t0 = new THREE.Vector3(), _t1 = new THREE.Vector3(), _c = new THREE.Vector3(), _tan = new THREE.Vector3();
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
const _qRest = new THREE.Quaternion(), _e = new THREE.Euler(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

export class NeckCollar {
  /** model: model.js's build (chest, neckBase, neck, mats, build). Its meshes: `meshes` (unbatched, as the
   *  wing membranes: the rigid batch's tests count them). */
  constructor(model) {
    const C = COLLAR, NECK = model.build?.neck ?? 1;
    this.m = model;
    this.n = Math.min(C.segs, model.neck.length - 1);
    const rNeck = (i) => THREE.MathUtils.lerp(0.62, 0.4, i / (A.neckSegs - 1)) * NECK; // model.js's tube radius
    this.r0 = rNeck(0) * C.flare;
    this.r1 = rNeck(this.n) * C.endR;
    // the hide and the lava throat under it, as model.js lays them on every neck tube
    this.parts = [
      { mat: model.mats.neck, k: 1, sx: 1, sy: 0.92, dy: 0 },
      { mat: model.mats.throat, k: 0.8, sx: 0.86, sy: 0.72, dy: -0.4 },
    ].map((p) => ({ ...p, mesh: this._build(p) }));
    this.meshes = this.parts.map((p) => p.mesh);
    // the tubes it replaces, taken out of the graph: each neck joint's first two meshes (the hide, then the
    // throat; model.js). (Built before the rigid batch, dragon.js: they never become bones.)
    for (let i = 0; i < this.n; i++) {
      for (const c of model.neck[i].children.filter((o) => o.isMesh).slice(0, 2)) {
        c.parent.remove(c);
        c.geometry.dispose();
      }
    }
    // the root's rest frame in the chest: the neck's pivot as model.js sets it
    _qRest.setFromEuler(_e.set(model.neckBase.rotation.x, model.neckBase.rotation.y, model.neckBase.rotation.z));
    this.qRest = _qRest.clone();
  }

  _build(p) {
    const C = COLLAR, R = C.radial, K = C.rings;
    const n = (K + 1) * (R + 1);
    const pos = new Float32Array(n * 3);
    // the rest layout: a straight tube along +Z (its seam under the throat), for the letters' coordinates
    for (let k = 0; k <= K; k++) {
      const t = k / K, r = THREE.MathUtils.lerp(this.r0, this.r1, t) * p.k;
      for (let j = 0; j <= R; j++) {
        const a = -Math.PI + (j / R) * 2 * Math.PI, i = (k * (R + 1) + j) * 3;
        pos[i] = r * p.sx * Math.sin(a);
        pos[i + 1] = r * p.sy * Math.cos(a);
        pos[i + 2] = t;
      }
    }
    const idx = [];
    for (let k = 0; k < K; k++) {
      for (let j = 0; j < R; j++) {
        const a = k * (R + 1) + j, b = a + R + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    cylindricalGUV(geo);
    // (a fixed bound round the neck's root: the positions change every frame)
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...A.neckBase), 3.5);
    const mesh = new THREE.Mesh(geo, p.mat);
    mesh.name = 'neckCollar';
    mesh.userData.noBatch = true; // rewritten every frame (render/rigidBatch.js)
    this.m.chest.add(mesh);
    return mesh;
  }

  /** Re-lay the rings (after the root's world matrices are current). */
  update() {
    const C = COLLAR, m = this.m, chest = m.chest;
    _inv.copy(chest.matrixWorld).invert();
    // the end: neck[n]'s frame in the chest's, endIn along its own bone
    _m.multiplyMatrices(_inv, m.neck[this.n].matrixWorld).decompose(_p1, _q1, _s);
    _p1.addScaledVector(_t1.copy(Z).applyQuaternion(_q1), C.endIn);
    // the root: the pivot's rest frame, turned a little with the first tube
    _m.multiplyMatrices(_inv, m.neck[0].matrixWorld).decompose(_p0, _q0, _s);
    _q0.copy(this.qRest).slerp(_q0, C.rootFollow);
    _p0.copy(m.neckBase.position).addScaledVector(_t0.copy(Z).applyQuaternion(this.qRest), C.rootIn);
    if (!Number.isFinite(_p0.x + _p1.x + _p1.y + _p1.z + _q0.w + _q1.w)) return;
    // Hermite tangents
    const L = _c.subVectors(_p1, _p0).length() * C.tangent;
    _t0.copy(Z).applyQuaternion(_q0).multiplyScalar(L);
    _t1.copy(Z).applyQuaternion(_q1).multiplyScalar(L);
    const K = C.rings, R = C.radial;
    for (const p of this.parts) {
      const pos = p.mesh.geometry.attributes.position, nor = p.mesh.geometry.attributes.normal;
      const P = pos.array, N = nor.array;
      for (let k = 0; k <= K; k++) {
        const t = k / K, t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
        _c.set(0, 0, 0).addScaledVector(_p0, h00).addScaledVector(_t0, h10).addScaledVector(_p1, h01).addScaledVector(_t1, h11);
        // the curve's direction, and the ring square to it, its up from the ends' frames
        const d00 = 6 * t2 - 6 * t, d10 = 3 * t2 - 4 * t + 1, d01 = -6 * t2 + 6 * t, d11 = 3 * t2 - 2 * t;
        _tan.set(0, 0, 0).addScaledVector(_p0, d00).addScaledVector(_t0, d10).addScaledVector(_p1, d01).addScaledVector(_t1, d11);
        if (_tan.lengthSq() < 1e-10) _tan.copy(Z).applyQuaternion(_q1);
        _tan.normalize();
        _q.copy(_q0).slerp(_q1, t * t * (3 - 2 * t));
        _up.copy(Y).applyQuaternion(_q);
        _x.crossVectors(_up, _tan);
        if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0);
        _x.normalize();
        _y.crossVectors(_tan, _x);
        const r = (this.r0 + (this.r1 - this.r0) * t) * p.k, oy = p.dy * r / p.k;
        for (let j = 0; j <= R; j++) {
          const a = -Math.PI + (j / R) * 2 * Math.PI, sa = Math.sin(a), ca = Math.cos(a);
          const lx = r * p.sx * sa, ly = r * p.sy * ca + oy, i = (k * (R + 1) + j) * 3;
          P[i] = _c.x + _x.x * lx + _y.x * ly;
          P[i + 1] = _c.y + _x.y * lx + _y.y * ly;
          P[i + 2] = _c.z + _x.z * lx + _y.z * ly;
          // (the ellipse's normal, ignoring the taper)
          let nx = sa / p.sx, ny = ca / p.sy;
          const nl = Math.hypot(nx, ny) || 1;
          nx /= nl;
          ny /= nl;
          N[i] = _x.x * nx + _y.x * ny;
          N[i + 1] = _x.y * nx + _y.y * ny;
          N[i + 2] = _x.z * nx + _y.z * ny;
        }
      }
      pos.needsUpdate = true;
      nor.needsUpdate = true;
    }
  }
}
