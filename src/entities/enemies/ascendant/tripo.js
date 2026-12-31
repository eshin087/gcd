import * as THREE from 'three';
import { registerItem } from '../../player/gear/index.js';
import { DIM } from '../../player/heroDims.js';
import { TRIPO_ASC, TRIPO_ASC_CLIPS, TRIPO_ASC_CLIP_JOINTS } from './tripoModel.js';
import { TRIPO_TEX } from './tripoTex.js';
import { ascModelOn } from './moves/tripo.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { gaitMarks, mixStep, clipPhase, clipLift, clipDir, clipWay, reachAnkle } from '../duelist/clipGait.js';
import { soleOf } from '../duelist/soles.js';
import { Hands, HANDS, REST } from './hands.js';

// TIAN LEI FROM THE TRIPO MODEL (`?ascModel=tripo`; ADR-tripo-tian-lei). The owner, 2026-12-05: new Tripo AI models for
// six bosses, one session each, "use the new rigging and animation, make the existing attacks and moveset look good on
// the new model, and turn the boxing and kick clips into new attacks". Off by default (today's code-built Tian Lei);
// the headless suites never ask for it.
//
// The model (docs/art/tripo/Tian Lei.glb, not committed: a red sleeveless tunic to the knees, a black sash with long
// tails, grey baggy trousers, wrapped forearms and shins, soft boots, a topknot and a long tail of hair) was re-posed
// onto the duelist rig at rest by scripts/blender/tripo_ascendant.py and its skin weights summed onto the rig's joints
// (tripoModel.js). The glyph shaders do not skin, so it is skinned HERE on the CPU, once a frame after the pose and the
// hit reaction: one mesh per ink (the boss's own materials: his colours, his print), every vertex a blend of up to four
// joints, so nothing opens at a bend (the rigid per-joint cuts of the hero's first Tripo try parted at every one). The
// right fist rides the `sword` joint (his "blade": the engine's fist), the left hand the free wrist, drawn open or closed
// as the animator shows the free hand (rig.offHand). Everything the duelist reads (his hurt spheres, his fists' and
// feet's points, the ki's hands) still comes from the rig's joints, which the drawn body now follows.
//
// His own clips (tripoModel.js TRIPO_ASC_CLIPS, turned onto the rig's joints at bake time) play over the game's pose:
//   walk / run   while he is on his feet and moving along his facing (forward, or the walk backwards), paced to his
//                ground speed; sideways (his circling) the game's own footwork stays
//   box_* / front_kick_*   his new blows (moves/tripo.js): a beat marked `clip: { name, from, hit, to }` plays that clip
//                from `from` to its contact `hit` over the windup and on to `to` over the follow-through
// Each fades in and out over FADE s over the game's pose, so an attack always starts from and returns to his guard.

/** Is the Tripo model asked for (`?ascModel=tripo`; read once, when his rig is built). */
export { ascModelOn };

/**
 * Lighter letters (`?ascView=a|b`; the owner, 2026-12-05: "the current ascii look is hiding all the 3d model detail", as
 * on the Hauler's Tripo model, hauler/tripoPlain.js): his letters are printed from the model's
 * own texture (tripoTex.js) under a matcap, through the creatures' letter pass (FLAG.ART, in place of his inks' flat
 * fills and the human bosses' print), and the model shows between them (pipeline uArtUnder: [how bright the model shows
 * between the letters, how much the letters dim]). `gain`: the picture's brightness into the letter pass. `letters` (or
 * none): his inks' print.
 */
// (his coat is dark red and black, so the gain is twice the Hauler's 1.9 grey metal's: at 1.9 he sank into the floor)
export const TRIPO_VIEW = {
  a: { gain: 4.2, under: [0.2, 0.1] }, // more letters: the coat and legs print as letters in their own colours
  b: { gain: 3.0, under: [0.4, 0.15] }, // more of the model: letters on the bright parts, the picture between
};

/** The clips' blend: s to fade a clip in or out over the game's pose. */
const FADE = 0.2;
/** The walk below WALK_RUN[0] m/s, the run above [1], mixed between. */
const WALK_RUN = [2.4, 4.0];
/** The clip walks only while his ground velocity is this close to his facing (cos): his circling keeps the game's. */
const ALONG = 0.75;
// The body he is drawn with: he goes on walking until his way is this far off or he is this slow (a way that wavers round ALONG took the
// walk on and off him), and his hands leave his guard only when he has walked `after` s (run: `run` s), in `in` s, back in `out` s. He is
// down into his dash in `dash` s, not in one frame.
const GOES = Object.freeze({ along: 0.5, slow: 0.2, after: 0.4, run: 0.28, in: 0.32, out: 0.26, dash: 0.13 });
const ARMS = TRIPO_ASC_CLIP_JOINTS.map((j) => /^(upper|fore|wrist)/.test(j));
/** A kick's foot: up (m above the floor) once it has left it, down again under FOOT_DOWN (its stamp). */
const FOOT_UP = 0.45, FOOT_DOWN = 0.16;
/** His model's own punches were struck on the toes of both feet with his chin on his chest. The body he is drawn with keeps this much
 *  of either heel's lift (R, L), looks no further down than this (rad), `fist`: his left hand arrives where the clip has it,
 *  as far as he has come down on to his feet; `wrist`: straight behind the knuckles; `toes`: his front foot is turned in no further. */
const PUNCHED = Object.freeze({ box_01: { heel: [0.75, 0.15], down: 0.16, fist: true, wrist: true, toes: -1.15 }, box_03: { heel: [0.45, 0.5], down: 0.16, fist: true, toes: -1.15 }, box_02: { heel: [0.9, 0.4], down: 0.16 } });
const SOLE = soleOf('ascendant'), BALL = [0.11, 0.068]; // (… and how far ahead of its ankle each of his boots stands on its ball, R and L)
/** Round the edge of either sole in its foot's own space (R, L; x, y, z in m): his model stood with its toes turned out by 20 and 30
 *  degrees as it was built, so on the edge of a boot its tip lies lower than a line from heel to toe says. */
const EDGE = Object.freeze([
  [[-0.077, -0.066, 0.114], [-0.048, -0.064, 0.139], [-0.014, -0.066, 0.133], [0.017, -0.065, 0.097], [0.043, -0.072, -0.015], [0.044, -0.068, -0.07], [0.026, -0.058, -0.083]],
  [[0.081, -0.05, 0.072], [0.09, -0.056, 0.055], [0.098, -0.054, 0.029], [0.083, -0.059, -0.021], [0.047, -0.064, -0.062], [-0.008, -0.066, -0.117], [-0.052, -0.056, -0.078], [-0.013, -0.057, 0.022]],
]);
/** In these blows a foot is drawn over the floor by up to 40 cm in a tenth of a second, most of all on the way into the clip and out of
 *  it. On the body he is drawn with it steps: `up` m off the floor from `slow` .. `fast` m/s, there in `ease` [0] s and down in [1]. */
const STEP = Object.freeze({ up: 0.055, slow: 0.6, fast: 2.2, ease: [0.03, 0.02] });
/** The walk and the run each hold two strides; the run's right foot passes a quarter cycle after the walk's. */
const RUN_PHASE = 0.25;
/** s to ease the walk / run mix toward his speed. */
const MIX_EASE = 0.25;
/** The walk / run never plays faster than this x its own speed. */
const CADENCE_MAX = 1.6;

// ---------------------------------------------------------------- decoding
const bytes = (s) => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const i16 = (s, k) => {
  const a = new Int16Array(bytes(s).buffer), f = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) f[i] = a[i] * k;
  return f;
};

let CLIPS = null;
/** The clips, decoded on first use: name -> { n, dur, speed, loop, q: Float32Array (frame, joint, xyzw), hip }. */
export function tripoClips() {
  if (CLIPS) return CLIPS;
  CLIPS = {};
  for (const [name, C] of Object.entries(TRIPO_ASC_CLIPS)) {
    CLIPS[name] = { name, n: C.n, dur: C.dur, speed: C.speed, loop: C.loop, q: i16(C.q, 1 / 32767), hip: i16(C.hip, 1 / 8192) };
  }
  return CLIPS;
}

// ---------------------------------------------------------------- the skinned body
const INK_MAT = { coat: 'coat', leather: 'leather', pants: 'pants', hem: 'hem', skin: 'skin', hair: 'shirt', collar: 'collar' };

/** One ink's mesh, skinned on the CPU onto the rig's joints. */
class Skinned {
  constructor(geo, rest, restN, ji, jw) {
    Object.assign(this, { geo, rest, restN, ji, jw });
  }
}

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NAMES = TRIPO_ASC.joints, SIDE = NAMES.map((n) => NAMES.indexOf(n === 'wristL' ? 'sword' : n.replace(/L$/, 'R')));
/**
 * The cloth's weights without his arms (`?anatomy=poses`): the bake hung a hundred corners of his skirt on the hand that rests beside
 * it, a spike from his hip to his fist in every punch, and half his ribs on the upper arms. What is left takes their share.
 */
function offArms(sk) {
  const n = sk.rest.length / 3, W = sk.jw.slice();
  for (let i = 0; i < n; i++) {
    const x = Math.abs(sk.rest[i * 3]), y = sk.rest[i * 3 + 1], up = step(1.18, 1.32, y) * step(0.07, 0.16, x);
    let own = 0, sum = 0;
    for (let k = i * 4; k < i * 4 + 4; k++) {
      const j = NAMES[sk.ji[k]];
      W[k] *= /^(fore|sword|wrist)/.test(j) ? 0 : j.startsWith('upper') ? up : 1;
      own += sk.jw[k];
      sum += W[k];
    }
    if (sum > 1e-3) for (let k = i * 4; k < i * 4 + 4; k++) W[k] *= own / sum;
    else for (let k = i * 4; k < i * 4 + 4; k++) W[k] = sk.jw[k];
  }
  return W;
}
/** Where two parts meet: the corners of both at each place ([a's, b's] in turn). They are weighted apart, and come apart there. */
function seam(a, b) {
  const key = (s, i) => s.rest[i * 3] + ' ' + s.rest[i * 3 + 1] + ' ' + s.rest[i * 3 + 2], at = new Map(), out = new Map();
  for (let i = 0; i < b.rest.length / 3; i++) at.set(key(b, i), [...(at.get(key(b, i)) ?? []), i]);
  for (let i = 0; i < a.rest.length / 3; i++) {
    const k = key(a, i);
    if (at.has(k)) out.set(k, [[...(out.get(k)?.[0] ?? []), i], at.get(k)]);
  }
  return [...out.values()].flat();
}
/** Part `sk` once more, for a hand he is only drawn with: `flip`, over on his right (the left one's bones for the right one's). */
function again(sk, name, flip) {
  const rest = sk.rest.slice(), restN = sk.restN.slice(), ji = sk.ji.slice(), idx = sk.geo.index.array.slice();
  if (flip) {
    for (let i = 0; i < rest.length; i += 3) (rest[i] = -rest[i]), (restN[i] = -restN[i]);
    for (let i = 0; i < ji.length; i++) ji[i] = SIDE[ji[i]];
    for (let i = 0; i < idx.length; i += 3) (idx[i + 1] = sk.geo.index.array[i + 2]), (idx[i + 2] = sk.geo.index.array[i + 1]);
  }
  const geo = new THREE.BufferGeometry(), m = new THREE.Mesh(geo, sk.mesh.material), o = new Skinned(geo, rest, restN, ji, sk.jw);
  geo.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(restN.slice(), 3).setUsage(THREE.DynamicDrawUsage));
  for (const a of ['aGUV', 'aPart', 'uv']) if (sk.geo.attributes[a]) geo.setAttribute(a, sk.geo.attributes[a].clone());
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  Object.assign(m, { frustumCulled: false, name: `tripo.${name}`, renderOrder: sk.mesh.renderOrder, visible: false });
  Object.assign(m.userData, sk.mesh.userData, { followers: undefined });
  m.layers.mask = sk.mesh.layers.mask;
  sk.mesh.parent.add(m);
  return Object.assign(o, { mesh: m, like: sk });
}

/** The body's skins: one joint matrix table, every ink's mesh written from it. */
class AscSkin {
  constructor(rig, joints, binv) {
    this.rig = rig;
    this.joints = joints;
    this.binv = binv;
    this.S = new Float32Array(joints.length * 12);
    this.parts = [];
    this._ri = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
    this.own = null; // what he is drawn with where the model has nothing: a right palm, and the left hand's two for himself
    this.drawn = false;
  }

  part(name) {
    return this.parts.find((s) => s.mesh.name === `tripo.${name}`);
  }

  /** Made as the switch first goes on. (three's ids come off Math.random: the fight's own draws are not to be shifted by them.) */
  makeOwn() {
    if (this.own) return;
    const rnd = Math.random;
    let k = 7;
    Math.random = () => (k = (k * 16807) % 2147483647) / 2147483647;
    try {
      const skin = this.part('skin'), I = skin.geo.index, fist = NAMES.indexOf('sword'), arm = [], hand = [];
      const isHand = (v) => {
        let w = 0;
        for (let c = v * 4; c < v * 4 + 4; c++) if (skin.ji[c] === fist) w += skin.jw[c];
        return w > 0.5;
      };
      for (let t = 0; t < I.count; t += 3) {
        const T = [I.array[t], I.array[t + 1], I.array[t + 2]];
        (T.every(isHand) ? hand : arm).push(...T);
      }
      I.array.set([...arm, ...hand]); // (the right fist last: left out of what is drawn when that hand is open)
      I.needsUpdate = true;
      const [open, grip] = [this.part('skin.open'), this.part('skin.grip')];
      this.own = { skin, fistAt: arm.length, open, grip, palmR: again(open, 'palmR', true), palmL: again(open, 'palmL', false), fistL: again(grip, 'fistL', false) };
      this.parts.push(this.own.palmR, this.own.palmL, this.own.fistL);
      for (const n of ['coat', 'leather']) this.part(n).cloth = offArms(this.part(n));
      this.own.coat = this.part('coat');
      this.own.sewn = seam(skin, this.own.coat);
    } finally {
      Math.random = rnd;
    }
  }

  /** The hands and the cloth's weights: his as he is drawn (`open` [right, left]), or the model's as ever (null). */
  wear(open) {
    const O = this.own;
    this.drawn = !!(open && O);
    if (!O) return;
    const on = this.drawn;
    O.skin.geo.setDrawRange(0, on && open[0] ? O.fistAt : Infinity);
    O.palmR.mesh.visible = on && !!open[0];
    O.palmL.mesh.visible = on && !!open[1];
    O.fistL.mesh.visible = on && !open[1];
    // (what the engine shows of the free hand is read by the fight, contactPose.js: left as it is, only not drawn)
    for (const s of [O.open, O.grip]) {
      s.off = on;
      s.geo.setDrawRange(0, on ? 0 : Infinity);
    }
    for (const s of [O.palmR, O.palmL, O.fistL]) s.mesh.material = s.like.mesh.material;
  }

  update() {
    const { rig, joints, binv, S } = this;
    rig.root.updateMatrixWorld(true);
    this._ri.copy(rig.root.matrixWorld).invert();
    for (let j = 0; j < joints.length; j++) {
      const e = this._m.multiplyMatrices(this._ri, joints[j].matrixWorld).multiply(binv[j]).elements;
      const o = j * 12;
      S[o] = e[0]; S[o + 1] = e[4]; S[o + 2] = e[8]; S[o + 3] = e[12];
      S[o + 4] = e[1]; S[o + 5] = e[5]; S[o + 6] = e[9]; S[o + 7] = e[13];
      S[o + 8] = e[2]; S[o + 9] = e[6]; S[o + 10] = e[10]; S[o + 11] = e[14];
    }
    for (const sk of this.parts) {
      if (!sk.mesh.visible || sk.off) continue;
      // (`over`: the drawn body's cloth lies on him with weights and joints of its own, `ownSkin` in duelist/clothBody.js)
      const { rest, restN, ji, skip } = sk, jw = !this.over && this.drawn && sk.cloth ? sk.cloth : sk.jw;
      const P = sk.geo.attributes.position.array, N = sk.geo.attributes.normal.array;
      for (let i = 0, n = rest.length / 3; i < n; i++) {
        if (skip && skip[i]) continue; // (duelist/drawnCloth.js hangs it)
        const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
        const nx = restN[i * 3], ny = restN[i * 3 + 1], nz = restN[i * 3 + 2];
        let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
        for (let k = 0; k < 4; k++) {
          const w = jw[i * 4 + k];
          if (w === 0) continue;
          const o = ji[i * 4 + k] * 12;
          px += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]);
          py += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]);
          pz += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
          qx += w * (S[o] * nx + S[o + 1] * ny + S[o + 2] * nz);
          qy += w * (S[o + 4] * nx + S[o + 5] * ny + S[o + 6] * nz);
          qz += w * (S[o + 8] * nx + S[o + 9] * ny + S[o + 10] * nz);
        }
        if (!(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz))) continue; // (never a NaN on screen)
        P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz;
        // (Math.hypot makes garbage of every point of him in every frame; the body before keeps it, to the last bit)
        const l = (this.drawn ? Math.sqrt(qx * qx + qy * qy + qz * qz) : Math.hypot(qx, qy, qz)) || 1;
        N[i * 3] = qx / l; N[i * 3 + 1] = qy / l; N[i * 3 + 2] = qz / l;
      }
      sk.geo.attributes.position.needsUpdate = true;
      sk.geo.attributes.normal.needsUpdate = true;
    }
    if (this.drawn) this._sew();
    this.over?.lay();
  }

  /** His arms come out of the robe's armholes, however high they go: halfway between where the arm has an edge and the robe has it. */
  _sew() {
    const { skin, coat, sewn } = this.own, A = skin.geo.attributes.position.array, B = coat.geo.attributes.position.array;
    for (let s = 0; s < sewn.length; s += 2) {
      const a = sewn[s], b = sewn[s + 1];
      for (let c = 0; c < 3; c++) {
        const p = (A[a[0] * 3 + c] + B[b[0] * 3 + c]) / 2;
        for (let i = 0; i < a.length; i++) A[a[i] * 3 + c] = p;
        for (let i = 0; i < b.length; i++) B[b[i] * 3 + c] = p;
      }
    }
  }
}

/** The model's meshes on the rig (the item's build): { skin, keep, offHand }. */
function buildTripo(ctx) {
  const { root, head, arms, legs, M, mesh } = ctx;
  const T = TRIPO_ASC;
  // (no face of his own under the model's: buildHero drew the default head before the gear)
  for (const c of [...head.children]) if (c.isMesh) head.remove(c);
  const P = i16(T.p, 1 / 8192);
  const N = (() => {
    const a = new Int8Array(bytes(T.nrm).buffer), f = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) f[i] = a[i] / 127;
    return f;
  })();
  const UV = i16(T.uv, 1 / 8192);
  // (each vertex's place in the model's texture, for the lighter letters: TRIPO_VIEW)
  const TX = T.tex ? (() => {
    const a = new Uint16Array(bytes(T.tex).buffer), f = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) f[i] = a[i] / 65535;
    return f;
  })() : null;
  const K = (() => {
    const a = bytes(T.k), f = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) f[i] = a[i] / 200;
    return f;
  })();
  const JI = bytes(T.ji);
  const JW = (() => {
    const a = bytes(T.jw), f = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) f[i] = a[i] / 255;
    return f;
  })();
  const J = {
    pelvis: ctx.pelvis, spine: ctx.spine, chest: ctx.chest, head, sword: ctx.sword,
    upperR: arms.R.upper, foreR: arms.R.fore, upperL: arms.L.upper, foreL: arms.L.fore, wristL: arms.L.wrist ?? arms.L.fore,
    thighR: legs.R.thigh, shinR: legs.R.shin, footR: legs.R.foot, thighL: legs.L.thigh, shinL: legs.L.shin, footL: legs.L.foot,
  };
  const joints = T.joints.map((n) => J[n]);
  // each joint's rest (root space, every joint at identity); the sword joint's is the fist's frame (it is posed in
  // body space, the fist's middle on its origin)
  root.updateMatrixWorld(true);
  const ri = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const fist = new THREE.Matrix4().compose(new THREE.Vector3(...T.fist.p), new THREE.Quaternion(...T.fist.q), new THREE.Vector3(1, 1, 1));
  const binv = joints.map((j, k) => (T.joints[k] === 'sword' ? fist.clone() : new THREE.Matrix4().multiplyMatrices(ri, j.matrixWorld)).invert());
  const skin = new AscSkin(ctx, joints, binv);
  const keep = [];
  const handL = {};
  for (const [key, idx64] of Object.entries(T.groups)) {
    const [ink, variant] = key.split('.');
    const I = new Uint16Array(bytes(idx64).buffer);
    // this group's own vertices (compact: each mesh skins only what it draws)
    const remap = new Map();
    const order = [];
    const idx = new Uint16Array(I.length);
    for (let t = 0; t < I.length; t++) {
      let r = remap.get(I[t]);
      if (r === undefined) {
        r = order.length;
        remap.set(I[t], r);
        order.push(I[t]);
      }
      idx[t] = r;
    }
    const n = order.length;
    const rest = new Float32Array(n * 3), restN = new Float32Array(n * 3), uv = new Float32Array(n * 2), kk = new Float32Array(n);
    const tx = TX ? new Float32Array(n * 2) : null;
    const ji = new Uint8Array(n * 4), jw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const v = order[i];
      for (let c = 0; c < 3; c++) {
        rest[i * 3 + c] = P[v * 3 + c];
        restN[i * 3 + c] = N[v * 3 + c];
      }
      uv[i * 2] = UV[v * 2];
      uv[i * 2 + 1] = UV[v * 2 + 1];
      if (tx) (tx[i * 2] = TX[v * 2]), (tx[i * 2 + 1] = TX[v * 2 + 1]);
      kk[i] = K[v];
      for (let c = 0; c < 4; c++) {
        ji[i * 4 + c] = JI[v * 4 + c];
        jw[i * 4 + c] = JW[v * 4 + c];
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(restN.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aGUV', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aPart', new THREE.BufferAttribute(kk, 1));
    if (tx) geo.setAttribute('uv', new THREE.BufferAttribute(tx, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const m = mesh(root, geo, M[INK_MAT[ink]] ?? M.coat);
    m.frustumCulled = false; // (the skinned body moves out of its rest bounds)
    m.name = `tripo.${key}`;
    const sk = new Skinned(geo, rest, restN, ji, jw);
    sk.mesh = m;
    skin.parts.push(sk);
    keep.push(m);
    if (variant) (handL[variant] ??= []).push(m);
  }
  // the free hand open or closed (the animator flips offHand.open / .grip): each its meshes (the skin and the wraps)
  const group = (list) => {
    if (!list?.length) return null;
    if (list.length === 1) return list[0];
    // (one object the animator can flip: the first mesh, the others follow its `visible` each frame: AscSkin)
    const lead = list[0];
    lead.userData.followers = list.slice(1);
    return lead;
  };
  const open = group(handL.open), grip = group(handL.grip);
  if (grip) grip.visible = false;
  skin.followers = [open, grip].filter(Boolean);
  return { skin, keep, offHand: open && grip ? { open, grip } : null };
}

/** The set: one item that wears the whole model (the head slot: it hides the code-built head and hair). */
export const TRIPO_ITEMS = [
  {
    id: 'asc.tripo', slot: 'head', name: 'Tripo Tian Lei', hidesHair: true,
    build(ctx) {
      const h = buildTripo(ctx);
      ctx.root.userData.tripoSkin = h.skin;
      return { keep: h.keep, offHand: h.offHand };
    },
  },
];
for (const item of TRIPO_ITEMS) registerItem(item);

/** What he wears with the model on. */
export const TRIPO_LOADOUT = Object.freeze({
  head: 'asc.tripo', chest: null, shoulders: null, arms: null, legs: null, waist: null, back: null, weapon: null,
});

/** Hands through a clip of the model's own: both shut. */
const CLIP_HANDS = Object.freeze({ R: [{ t: 0, s: HANDS.fist }], L: [{ t: 0, s: HANDS.fist }] }), CLIP_JAB = Object.freeze({ R: CLIP_HANDS.R, L: [{ t: 0, s: HANDS.flat }] });

// ---------------------------------------------------------------- the clips on the rig
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _h = new THREE.Vector3(), _h2 = new THREE.Vector3();
const _id = new THREE.Quaternion(), _ax = new THREE.Vector3();
const _ft = [0, 1].map(() => ({ at: new THREE.Vector3(), q: new THREE.Quaternion(), down: false }));
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const ease = (p) => p * p * (3 - 2 * p);

/** Clip C's joint j at fractional frame x into q (frames clamped, or wrapped for a loop). */
function sampleQ(C, x, j, q) {
  const nj = TRIPO_ASC_CLIP_JOINTS.length;
  let f0 = Math.floor(x), t = x - f0, f1 = f0 + 1;
  if (C.loop) {
    f0 = ((f0 % C.n) + C.n) % C.n;
    f1 = (f0 + 1) % C.n;
  } else {
    if (f0 < 0) (f0 = 0), (f1 = 0), (t = 0);
    if (f1 > C.n - 1) (f1 = C.n - 1), (f0 = Math.min(f0, C.n - 1));
  }
  const a = (f0 * nj + j) * 4, b = (f1 * nj + j) * 4, Q = C.q;
  _q2.set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]);
  return q.set(Q[a], Q[a + 1], Q[a + 2], Q[a + 3]).slerp(_q2, t);
}
function sampleHip(C, x, out) {
  let f0 = Math.floor(x), t = x - f0, f1 = f0 + 1;
  if (C.loop) {
    f0 = ((f0 % C.n) + C.n) % C.n;
    f1 = (f0 + 1) % C.n;
  } else {
    if (f0 < 0) (f0 = 0), (f1 = 0), (t = 0);
    if (f1 > C.n - 1) (f1 = C.n - 1), (f0 = Math.min(f0, C.n - 1));
  }
  const H = C.hip;
  return out.set(H[f0 * 3] + (H[f1 * 3] - H[f0 * 3]) * t, H[f0 * 3 + 1] + (H[f1 * 3 + 1] - H[f0 * 3 + 1]) * t, H[f0 * 3 + 2] + (H[f1 * 3 + 2] - H[f0 * 3 + 2]) * t);
}

/**
 * Tian Lei's Tripo model in play: the skin (written after every pose) and the clips (laid over the animator's pose
 * right after it, before the duelist reads his joints: d.anim.update is wrapped). One per duelist with the model on.
 */
export class AscTripo {
  /** For an Ascendant whose rig wears the model, else null. */
  static attach(d) {
    const skin = d?.rig?.root?.userData?.tripoSkin;
    return skin ? new AscTripo(d, skin) : null;
  }

  constructor(d, skin) {
    this.d = d;
    this.skin = skin;
    this.clips = tripoClips();
    this.u = 0; // the walk / run cycle's phase 0..1
    this.wLoco = 0;
    this.pLoco = 0; // (the ramps under the weights)
    this.pAtk = 0;
    this.dirLoco = 1; // 1 forward, -1 the walk backwards
    this.k = 0; // the walk / run mix (0 the walk, 1 the run), eased
    this.wAtk = 0;
    this.going = false; // (GOES: he walks; how long; his arms' own ramp and weight)
    this.gone = 0;
    this.pArms = 0;
    this.wArms = 0;
    this.pDash = 0;
    this.ran = 0;
    this.atk = null; // { C, x (frame), hipY, ... } the attack clip this frame
    this.fist = new THREE.Vector3();
    this.free = false; // (`_free`: his planner's feet let go; which of them stood)
    this.locks = [false, false];
    this.on = true; // (the Lab / a film: false = the game's animation only, the model still drawn)
    const r = d.rig;
    this.joints = TRIPO_ASC_CLIP_JOINTS.map((j) =>
      j === 'pelvis' || j === 'spine' || j === 'chest' || j === 'head' || j === 'sword' ? r[j]
        : j === 'wristL' ? r.arms.L.wrist
          : j.startsWith('upper') || j.startsWith('fore') ? r.arms[j.slice(-1)][j.slice(0, -1)]
            : r.legs[j.slice(-1)][j.slice(0, -1)]);
    this.armL = { thigh: r.arms.L.upper, shin: r.arms.L.fore, foot: r.arms.L.wrist };
    this.iSword = TRIPO_ASC_CLIP_JOINTS.indexOf('sword');
    this.iWrist = TRIPO_ASC_CLIP_JOINTS.indexOf('wristL');
    this.qa = TRIPO_ASC_CLIP_JOINTS.map(() => new THREE.Quaternion());
    this.qb = TRIPO_ASC_CLIP_JOINTS.map(() => new THREE.Quaternion());
    // the lighter letters, printed from the model's texture (`?ascView=a|b`; read once, with his rig)
    this.view = lookOf('ascView', 'letters', 'letters');
    if (TRIPO_VIEW[this.view] && typeof document !== 'undefined') this._printTexture(TRIPO_VIEW[this.view]);
    this._over(d.anim);
  }

  /** The same clips over the animator he is drawn with (duelist/drawnBody.js), from where these are: posed only, no skin, no
   *  letters, no stamp on the floor (`d`: him, with that animator). */
  over(d) {
    const T = Object.assign(Object.create(AscTripo.prototype), this, { d, _foot: null, _footfall: () => {} });
    T.qa = this.qa.map((q) => q.clone());
    T.qb = this.qb.map((q) => q.clone());
    T.fist = this.fist.clone();
    T.locks = [false, false];
    T.steps = [0, 1].map(() => ({ x: 0, z: 0, v: 0, k: 0, seen: false }));
    T._over(d.anim);
    this.skin.makeOwn();
    this.hands = T._handsOver(d.anim);
    return T;
  }

  /** His hands, last of all, on the forearms as they have come to lie (hands.js). */
  _handsOver(anim) {
    const H = new Hands(this.d.rig, TRIPO_ASC.fist), end = anim.finish.bind(anim);
    anim.finish = (dt) => {
      this._free(false);
      end(dt);
      H.on = !!anim.pieces?.poses;
      if (!H.on) return;
      if (this.atk) this._soles(this.atk.spec.name, this.wAtk);
      this._step(fin(dt), this.atk ? this.wAtk : 0);
      const c = anim.key === 'loco' ? null : anim.def, form = Math.min(REST.length, Math.max(1, this.d.phase | 0)) - 1;
      // (a blow or a run of the model's own has its hands from that clip; which are shut it does not say)
      // (but for the jab's, which hung from its wrist as it landed)
      const own = Math.max(this.wAtk, this.wArms * this.k), jab = this.atk && PUNCHED[this.atk.spec.name]?.wrist ? this._near(0.24, 0.1, 0.14, 0.34) : 0;
      H.pose(own > 0.5 ? (jab ? CLIP_JAB : CLIP_HANDS) : c?.hands ?? null, anim.t, REST[form], fin(dt), 1 - own, 1 - own * (1 - jab));
    };
    return H;
  }

  /** The clips go over the pose right after the animator's every pose (and the CONTACT re-pose), before the duelist reads the
   *  joints for his gameplay points. */
  _over(anim) {
    const up = anim.update.bind(anim);
    // (the frame's time once, with the live pose: held at a contact under `?limbs=a` that pose is handed none of it, and says so in `clothDt`)
    anim.update = (dt, live, visual, clothDt = dt) => {
      this._free(false);
      const out = up(dt, live, visual, clothDt);
      try {
        this._overPose(live ? fin(clothDt) : 0);
      } catch (e) {
        if (!this._warned) console.warn('tripo clip', e), (this._warned = true);
      }
      return out;
    };
  }

  /**
   * His body printed from the model's own texture (TRIPO_VIEW): one matcap material over every part (the game has no
   * scene lights; a soft studio ball, as the Hauler's), its alpha the creatures' art flag (0.5 = FLAG.ART) so the
   * creatures' letter pass prints it; the duelist's set asks that pass for his box (`userData.artToo`, pipeline.js), and
   * the model shows between the letters (U.uArtUnder).
   */
  _printTexture(view) {
    const d = this.d;
    const map = new THREE.TextureLoader().load(TRIPO_TEX);
    map.colorSpace = THREE.SRGBColorSpace;
    // (no mipmaps: the texture is hundreds of tiny islands, and at the game camera (~80 px tall) its small mip levels
    // averaged the coat's red with the trousers' grey and the skin into grey streaks over his whole outfit)
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(46, 40, 4, 64, 64, 64);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#c9c4bd');
    g.addColorStop(0.75, '#5d5a58');
    g.addColorStop(1, '#141418');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const matcap = new THREE.CanvasTexture(c);
    matcap.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshMatcapMaterial({ map, matcap });
    const tail = `  gl_FragColor.rgb *= ${view.gain.toFixed(3)};\n  gl_FragColor.a = 0.5;\n}`;
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, tail);
    };
    mat.customProgramCacheKey = () => `ascTripo:${this.view}`;
    for (const sk of this.skin.parts) sk.mesh.material = mat;
    this.texMat = mat;
    if (d.object3d) d.object3d.userData.artToo = true;
    const U = d.game?.U;
    if (U) {
      U.uArtUnder ??= { value: new THREE.Vector2() };
      U.uArtUnder.value.set(view.under[0], view.under[1]);
    }
  }

  /** After the pose, the hit reaction and the lean: the drawn body. */
  frame() {
    for (const f of this.skin.followers ?? []) for (const m of f.userData.followers ?? []) m.visible = f.visible;
    this.skin.wear(this.d.drawn?.on && this.hands?.on ? this.hands.open : null);
    // (the rig's own body, under the model: its rigid batch (render/rigidBatch.js) not drawn, `batchUnseen`; its
    // source meshes stay visible, so the letter pass keeps his box and the batch's shadow stays his shadow. Hiding the
    // batch meshes here did nothing: the batch's sync() runs after and showed them again, so his old arms and
    // trousers printed through the model until 2026-12-06)
    this.d.object3d.userData.batchUnseen = true;
    this.skin.update();
  }

  // ---------------------------------------------------------------- the clips over the pose
  _overPose(dt) {
    const d = this.d, anim = d.anim, pl = d.pilot;
    if (!this.on) {
      this.wLoco = this.wAtk = this.pLoco = this.pAtk = 0;
      return;
    }
    // 1. an attack clip: the beat (or the move) this frame marked `clip`
    const A = this._attackNow();
    // (each weight a ramp eased in and out, smoothstep: no kick in the joints' speed as a clip comes in or goes)
    if (dt > 0) this.pAtk = Math.min(1, Math.max(0, this.pAtk + (A ? dt : -dt) / FADE));
    this.wAtk = ease(this.pAtk);
    if (A) this.atk = A;
    // 2. the walk / run
    const v = pl.groundVel, sp = Math.hypot(fin(v?.x), fin(v?.z));
    const fx = Math.sin(d.yaw ?? 0), fz = Math.cos(d.yaw ?? 0);
    const along = sp > 0.05 ? (fin(v.x) * fx + fin(v.z) * fz) / sp : 0;
    const keeps = !!anim.pieces?.poses && this.going;
    // (turning about, forward to back: the clip goes out first and comes in again the other way round. Run backward at once it threw a leg; and
    // forward, for a way that is behind him by then, it swung his hips right round over the foot he stood on)
    const dir = clipDir(anim, along <= 0), over = !!anim.pieces?.walk && ((dir !== this.dirLoco && this.pLoco > 0) || dir * along < 0);
    const moving = !over && anim.key === 'loco' && d.mode === 'foot' && sp > (keeps ? GOES.slow : 0.35) && Math.abs(along) > (keeps ? GOES.along : ALONG) && !A;
    if (moving) this.dirLoco = dir;
    if (dt > 0) this.pLoco = Math.min(1, Math.max(0, this.pLoco + (moving ? dt : -dt) / FADE));
    this.wLoco = this.wArms = ease(this.pLoco);
    if (anim.pieces?.poses) {
      if (dt > 0) {
        this.going = moving;
        this.gone = moving ? this.gone + dt : 0;
        this.pDash = Math.min(1, Math.max(0, this.pDash + (fin(pl.dashK) > 0.5 ? dt : -dt) / GOES.dash));
        anim.dashSeen = ease(this.pDash); // (ascendant.js: his loco pose)
        // (swept back for a dash they are no guard: the run has them as soon as his legs)
        const waits = this.pDash > 0 || (this.pArms > 0 && moving) ? 0 : sp > 4 ? GOES.run : GOES.after;
        this.pArms = Math.min(1, Math.max(0, this.pArms + (this.gone > waits ? dt / GOES.in : -dt / GOES.out)));
        this.ran = this.pDash > 0 ? Math.max(this.ran, this.pArms) : 0;
        anim.dashArms = anim.dashSeen * (1 - ease(this.ran)); // (once they swing they go from there into his guard, not back again)
      }
      this.wArms = Math.min(this.wLoco, ease(this.pArms));
    }
    anim.clipGoes = this.wLoco;
    anim.clipLegs = Math.max(this.wLoco, this.wAtk);
    if (this.wLoco > 0.002 && this.wAtk < 0.998) this._loco(dt, sp, this.wLoco * (1 - this.wAtk));
    if (this.wAtk > 0.002 && this.atk) this._attack(this.atk, this.wAtk);
    else this.atk = null;
    this._free(!!anim.pieces?.poses && this.wAtk > 0.002);
    if (dt > 0) this._footfall(A);
  }

  /** In a blow of the model's own his feet are the clip's. The spots his planner has standing under it are none of theirs: as one
   *  of the clip's passed within 6 cm of its spot (bossBody.js) it was put there for two frames, turned 40 degrees. */
  _free(on) {
    if (on === this.free) return;
    this.free = on;
    this.d.anim.feet.forEach((F, i) => {
      if (on) (this.locks[i] = F.lock), (F.lock = false);
      else F.lock = this.locks[i];
    });
  }

  /**
   * A kick's foot coming back down after its contact: a stamp on the floor where it lands (world.groundBlow, a small
   * slam; no damage), once per beat. The foot is "up" above FOOT_UP m, "down" under FOOT_DOWN m.
   */
  _footfall(A) {
    const part = A?.beat?.def?.part;
    const leg = part === 'footR' ? this.d.rig.legs.R : part === 'footL' ? this.d.rig.legs.L : null;
    if (!leg || A.beat.feint) return void (this._foot = null);
    const st = (this._foot && this._foot.beat === A.beat) ? this._foot : (this._foot = { beat: A.beat, up: false, done: false });
    if (st.done) return;
    leg.foot.getWorldPosition(_v);
    if (_v.y > FOOT_UP) st.up = true;
    else if (st.up && _v.y < FOOT_DOWN && this.d.brain?.act && fin(this.d.pilot.animT) > A.beat.impact) {
      st.done = true;
      const w = this.d.game?.world, D = A.beat.def;
      const fx = Math.sin(this.d.yaw ?? 0), fz = Math.cos(this.d.yaw ?? 0);
      w?.groundBlow?.(_v.x, _v.z, { kind: 'slam', power: ((D.damage ?? 12) / 40) * 0.8, r: 0.45, dx: fx, dz: fz, len: NaN, arc: false, claws: 0, by: 'boss', hot: false });
    }
  }

  /** The walk / run at weight w. */
  _loco(dt, sp, w) {
    const W = this.clips.walk, R = this.clips.run;
    if (!W || !R) return;
    // (the walk / run mix eased, never stepped: his speed can drop from a dash to a circle in one frame)
    const kT = this.dirLoco < 0 ? 0 : Math.min(1, Math.max(0, (sp - WALK_RUN[0]) / (WALK_RUN[1] - WALK_RUN[0])));
    if (dt > 0) this.k += (kT - this.k) * Math.min(1, dt / MIX_EASE);
    const k = this.k;
    const stride = (1 - k) * W.speed * W.dur + k * R.speed * R.dur;
    // (the cadence follows his speed up to CADENCE_MAX x the clip's own: his dash in at ~9 m/s pumps the run at 1.6x, not
    // 2.1x, and lets the feet glide the rest)
    const natural = (1 - k) * W.speed + k * R.speed;
    const pace = Math.min(Math.max(sp, 0.4), natural * CADENCE_MAX);
    // (the body he is drawn with, `?anatomy=walk`: the clip on that animator's own stride, going the way he goes)
    const anim = this.d.anim, own = !!anim.pieces?.walk;
    if (own) {
      this.marks ??= [W, R].map((C) => gaitMarks(anim, (j, u, q) => (sampleQ(C, u * C.n, TRIPO_ASC_CLIP_JOINTS.indexOf(j), q), q), (u) => (sampleHip(C, u * C.n, _h), _h.y)));
      mixStep(anim.clipStep, this.marks[0], this.marks[1], k, Math.max(1, sp / (natural * CADENCE_MAX)));
    }
    if (dt > 0 && stride > 0.05) this.u = (this.u + (this.dirLoco * dt * pace) / stride + 1) % 1;
    // (the run sampled RUN_PHASE of a cycle on: its right foot comes through where the walk's does)
    const xw = (own ? clipPhase(this.marks[0], anim, this.dirLoco) : this.u) * W.n;
    const xr = (own ? clipPhase(this.marks[1], anim, this.dirLoco) : (this.u + RUN_PHASE) % 1) * R.n;
    for (let j = 0; j < this.joints.length; j++) {
      sampleQ(W, xw, j, this.qa[j]);
      if (k > 0) sampleQ(R, xr, j, _q).normalize(), this.qa[j].slerp(_q, k);
    }
    sampleHip(W, xw, _h);
    if (k > 0) _h.lerp(sampleHip(R, xr, _h2), k);
    if (own) _h.y += clipLift(this.marks[0], xw / W.n) * (1 - k) + clipLift(this.marks[1], xr / R.n) * k;
    this._lay(this.qa, _h, w, false, 0, own, this.wLoco > 1e-3 ? (w * this.wArms) / this.wLoco : w);
  }

  /** The attack clip's pose this frame at weight w. */
  _attack(A, w) {
    const C = A.C;
    for (let j = 0; j < this.joints.length; j++) sampleQ(C, A.x, j, this.qa[j]);
    sampleHip(C, A.x, _h);
    // (the hips' travel and turn from the clip's first frame: drawn on the body, its start under his feet)
    sampleHip(C, A.x0 ?? 0, _h2);
    _h.x -= _h2.x;
    _h.z -= _h2.z;
    if (A.yaw) {
      const c = Math.cos(A.yaw), s = Math.sin(A.yaw), x = _h.x, z = _h.z;
      _h.x = c * x + s * z;
      _h.z = -s * x + c * z;
    }
    _h.x *= A.travel ?? 1;
    _h.z *= A.travel ?? 1;
    this._lay(this.qa, _h, w, true, A.yaw ?? 0);
    if (!this.d.anim.pieces?.poses) return;
    if (PUNCHED[A.spec.name]?.fist) this.fist.setFromMatrixPosition(this.d.rig.arms.L.wrist.matrixWorld);
    this._settle(A.spec.name, w);
  }

  /** The body he is drawn with: a blow of the model's own rides a hand's breadth over the floor on him; down on to the lower foot. */
  _settle(name, w) {
    const r = this.d.rig, K = PUNCHED[name];
    let low = Infinity;
    for (let i = 0; i < 4; i++) low = Math.min(low, r.root.worldToLocal(this._under(i >> 1, i & 1, _v)).y);
    if (low > 0 && low < 0.4) {
      r.body.position.y -= low * w;
      r.root.updateMatrixWorld(true);
    }
    if (!K) return;
    _v.set(0, 0, 1).transformDirection(r.head.matrixWorld);
    const down = -Math.asin(Math.min(1, Math.max(-1, _v.y))) - K.down;
    if (down > 0) {
      r.head.quaternion.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -down * w));
      r.head.updateMatrixWorld(true);
    }
  }

  /** The ball (or the heel) of a sole, in the world: his boots bend there, their tips carry nothing (measured at the tip he hung 3-4 cm over the floor). */
  _under(i, toe, out) {
    const t = SOLE.tilt[i], z = toe ? BALL[i] : -0.1, y = -SOLE.feet[i].flat, c = Math.cos(t), k = Math.sin(t);
    return out.set(0, y * c + z * k, z * c - y * k).applyMatrix4((i ? this.d.rig.legs.L : this.d.rig.legs.R).foot.matrixWorld);
  }

  /** 1 round this blow's contact: from `a` .. `b` s before it, `c` .. `d` s after. */
  _near(a, b, c, d) {
    const t = fin(this.d.pilot.animT) - this.atk.beat.impact;
    return ease(Math.min(1, Math.max(0, (t + a) / (a - b)))) * ease(Math.min(1, Math.max(0, (d - t) / (d - c))));
  }

  /** His front leg, turned further in than `most` (rad off the way he faces): it comes round about itself, the foot flat as it was
   *  and the knee over it. */
  _round(leg, most, w) {
    _q.copy(leg.foot.getWorldQuaternion(_ft[1].q));
    _v.set(0, 0, 1).applyQuaternion(_q).applyQuaternion(this.d.rig.root.getWorldQuaternion(_q).invert());
    const by = Math.min(0.85, Math.max(0, most - Math.atan2(_v.x, _v.z))) * w;
    if (!(by > 1e-3)) return;
    _ax.setFromMatrixPosition(leg.thigh.matrixWorld).sub(_v.setFromMatrixPosition(leg.foot.matrixWorld)).normalize();
    leg.thigh.getWorldQuaternion(_q).premultiply(_ft[0].q.setFromAxisAngle(_ax, by));
    leg.thigh.quaternion.copy(leg.thigh.parent.getWorldQuaternion(_ft[0].q).invert()).multiply(_q);
    leg.thigh.updateMatrixWorld(true);
    _ft[1].q.premultiply(_q.setFromAxisAngle(_ax.set(0, 1, 0), by));
    leg.foot.quaternion.copy(leg.shin.getWorldQuaternion(_q).invert()).multiply(_ft[1].q);
    leg.foot.updateMatrixWorld(true);
  }

  /** Last of all (where his feet stay is settled by then): each heel down about the toes it stands on, those on the floor, and he
   *  comes down as far as his straighter leg asks. */
  _soles(name, w) {
    const r = this.d.rig, K = PUNCHED[name], root = r.root;
    if (!K || !(w > 0.002)) return;
    root.updateMatrixWorld(true);
    const S = root.getWorldScale(_h).y, L = 0.99 * (DIM.thigh + DIM.shin) * S;
    let sink = 0;
    const lands = this._near(0.12, 0.04, 0.15, 0.35), most = 0.07 + 0.05 * lands; // (as the blow lands he stands: the freeze showed him off the floor)
    if (K.toes) this._round(r.legs.L, K.toes, w);
    for (let i = 0; i < 2; i++) {
      const leg = i ? r.legs.L : r.legs.R, F = _ft[i], heel = this._under(i, false, _h), toe = this._under(i, true, _h2);
      const over = root.worldToLocal(_v.copy(toe)).y - 0.002, keep = K.heel[i] * (1 - 0.7 * Math.min(1, Math.max(0, over / 0.08))); // (carried, a foot hangs less)
      const a = Math.max(0, Math.asin(Math.min(1, Math.max(-1, (heel.y - toe.y) / (heel.distanceTo(toe) || 1))))) * (1 - keep) * w;
      const down = over > 0 && over < most ? over * Math.min(1, (most - over) / 0.03) * w : 0;
      _ax.subVectors(toe, heel).setY(0).normalize();
      leg.foot.getWorldQuaternion(F.q);
      // (level from side to side as well: the clip stands on the edge of it, and its corner was 4 cm in the floor)
      const edge = Math.asin(Math.min(1, Math.max(-1, _v.set(1, 0, 0).applyQuaternion(F.q).y))) * Math.min(1, Math.max(0, (most - over) / 0.06)) * w;
      _q2.setFromAxisAngle(_ax, -edge);
      _ax.set(-_ax.z, 0, _ax.x); // (the way it points x up)
      _q.setFromAxisAngle(_ax, a).multiply(_q2);
      F.at.setFromMatrixPosition(leg.foot.matrixWorld).sub(toe).applyQuaternion(_q).add(toe);
      F.at.y -= down * S;
      F.q.premultiply(_q);
      F.down = over <= most;
      if (!F.down) continue;
      const H = _h.setFromMatrixPosition(leg.thigh.matrixWorld), far = Math.hypot(H.x - F.at.x, H.z - F.at.z);
      sink = Math.max(sink, Math.min(0.06 + 0.04 * lands, (H.y - F.at.y - Math.sqrt(Math.max(0, L * L - far * far))) / S));
    }
    if (sink > 0) {
      r.body.position.y -= sink * w;
      root.updateMatrixWorld(true);
    }
    for (let i = 0; i < 2; i++) {
      const leg = i ? r.legs.L : r.legs.R, F = _ft[i];
      if (F.down) {
        // (still too far off for his leg: it comes nearer over the floor, on its toes, rather than hang over it)
        const H = _h.setFromMatrixPosition(leg.thigh.matrixWorld), x = F.at.x - H.x, z = F.at.z - H.z, far = Math.hypot(x, z), up = H.y - F.at.y;
        const k = 1 - Math.min(0.12 * S, Math.max(0, far - Math.sqrt(Math.max(0, L * L - up * up)))) * w / (far || 1);
        F.at.x = H.x + x * k;
        F.at.z = H.z + z * k;
      }
      // (and no part of it in the floor: as he takes it up again its tip pressed 3 cm into it)
      let low = Infinity;
      for (const e of EDGE[i]) low = Math.min(low, _v.set(e[0], e[1], e[2]).applyQuaternion(F.q).y);
      F.at.y += Math.max(0, root.getWorldPosition(_v).y - F.at.y - low * S);
      reachAnkle(leg, F.at, F.q);
    }
    if (!K.fist) return;
    const k = w * this._near(0.25, 0.05, 0.15, 0.4);
    if (k > 1e-3) reachAnkle(this.armL, _v.setFromMatrixPosition(this.armL.foot.matrixWorld).lerp(this.fist, k));
  }

  /** A foot that goes over the floor goes above it (STEP), its toes a little down. */
  _step(dt, w) {
    if (!(w > 0.002)) return void (this.steps[0].seen = this.steps[1].seen = false);
    const r = this.d.rig;
    r.root.updateMatrixWorld(true);
    const S = r.root.getWorldScale(_h).y, down = this.atk ? 1 - this._near(0.1, 0.045, 0.06, 0.12) : 1; // (down as the blow lands)
    if (dt > 0) {
      for (let i = 0; i < 2; i++) {
        const G = this.steps[i], toe = this._under(i, true, _h2);
        G.v = G.seen ? Math.hypot(toe.x - G.x, toe.z - G.z) / (dt * S) : 0;
        if (!G.seen) G.k = 0;
        G.x = toe.x;
        G.z = toe.z;
        G.seen = true;
      }
      // (one at a time: the quicker one steps, he is on the other; it only skips after it where it is far quicker than a slide)
      const lead = this.steps[1].v > this.steps[0].v ? 1 : 0;
      for (let i = 0; i < 2; i++) {
        const G = this.steps[i], to = Math.min(1, Math.max(0, (G.v - STEP.slow) / (STEP.fast - STEP.slow))) * (i === lead ? 1 : 1 - this.steps[lead].k * (1 - 0.6 * Math.min(1, Math.max(0, G.v / STEP.fast - 1))));
        G.k += (to - G.k) * (1 - Math.exp(-dt / STEP.ease[to < G.k ? 1 : 0]));
      }
    }
    for (let i = 0; i < 2; i++) {
      const G = this.steps[i], leg = i ? r.legs.L : r.legs.R, toe = this._under(i, true, _h2), heel = this._under(i, false, _h);
      const over = r.root.worldToLocal(_v.copy(toe.y < heel.y ? toe : heel)).y - 0.012;
      const up = G.k * Math.min(1, 4 * w) * down * (STEP.up - Math.max(0, over));
      if (up < 0.002) continue;
      const F = _ft[i];
      _ax.subVectors(toe, heel).setY(0).normalize();
      _ax.set(_ax.z, 0, -_ax.x); // (up x the way it points: the toes down)
      _q.setFromAxisAngle(_ax, up * 3);
      F.at.setFromMatrixPosition(leg.foot.matrixWorld).sub(toe).applyQuaternion(_q).add(toe);
      F.at.y += up * S;
      leg.foot.getWorldQuaternion(F.q).premultiply(_q);
      reachAnkle(leg, F.at, F.q);
    }
  }

  /** Lay the clip's turns qs (and the hips' offset h) over the rig's pose at weight w (his arms at theirs). */
  _lay(qs, h, w, travel, yaw = 0, own = false, arms = w) {
    const r = this.d.rig;
    const Y = yaw ? _q.setFromAxisAngle(_v.set(0, 1, 0), yaw) : null;
    for (let j = 0; j < this.joints.length; j++) {
      if (j === this.iSword) continue;
      const jt = this.joints[j];
      if (!jt) continue;
      if (j === 0 && Y) {
        // (the pelvis: the clip's turn about the vertical, so a kick the clip throws to its side goes at the hero)
        _q2.copy(Y).multiply(qs[0]);
        jt.quaternion.slerp(_q2, w);
      } else jt.quaternion.slerp(qs[j], ARMS[j] ? arms : w);
    }
    // the body: the clip's own lean, turn and bob (the game's pitch, roll and stance twist faded out: the clip's pelvis
    // carries his turn; the heading is the root's)
    r.body.rotation.x *= 1 - w;
    r.body.rotation.y *= 1 - w;
    r.body.rotation.z *= 1 - w;
    const baseY = DIM.pivot; // (the clips' hips offsets are from the rig's rest)
    r.body.position.y += (baseY + h.y - r.body.position.y) * w;
    if (travel) {
      r.body.position.x += (h.x - r.body.position.x) * w;
      r.body.position.z += (h.z - r.body.position.z) * w;
    } else r.body.position.x += (h.x - r.body.position.x) * w;
    if (own) clipWay(r, this.d.anim, w, this.dirLoco);
    r.root.updateMatrixWorld(true);
    // the sword joint (the right fist; posed in body space): at the right forearm's end, turned as the clip's hand
    const qS = qs[this.iSword];
    if (Y) _q2.copy(Y).multiply(qS);
    else _q2.copy(qS);
    r.arms.R.fore.localToWorld(_v.set(0, -DIM.foreArm, 0));
    r.body.worldToLocal(_v);
    r.sword.position.lerp(_v, arms < w ? 1 : w); // (his arm is in his guard on a chest that walks: the fist goes with it)
    r.sword.quaternion.slerp(_q2, arms);
    r.root.updateMatrixWorld(true);
  }

  /** The attack clip this frame: { C, x (frame), x0, yaw, travel } or null. */
  _attackNow() {
    const d = this.d, b = d.brain, a = b?.act;
    if (d.mode !== 'act' || !a) return null;
    const t = fin(d.pilot.animT, a.t);
    // the beat that owns this moment: the last beat started (its follow-through runs on until the next one starts)
    let beat = null;
    for (const x of a.beats) if (t >= x.start - 1e-6) beat = x;
    const spec = beat?.def?.clip ?? beat?.clip ?? a.def?.clip;
    if (!spec) return null;
    const C = this.clips[spec.name];
    if (!C) return null;
    const fps = (C.n - 1) / C.dur;
    const f0 = spec.from ?? 0, fh = spec.hit, f1 = spec.to ?? C.n - 1;
    let x;
    if (t <= beat.impact) {
      const u = (t - beat.start) / Math.max(1e-3, beat.impact - beat.start);
      x = f0 + (fh - f0) * Math.max(0, u);
    } else {
      // after the contact: the clip at its own speed (x `rate`), to its last frame `to`; past it (and a `hold`, s) the
      // clip lets go and fades out over FADE, so the move's own recovery pose brings the limb home (a clip that ends
      // frozen, box_02's held cross, would otherwise hold the arm out through the whole recovery)
      const ff = fh + (t - beat.impact) * fps * (spec.rate ?? 1);
      if (ff >= f1 + (spec.hold ?? 0.1) * fps) return null;
      x = Math.min(f1, ff);
    }
    // (a clip thrown to its side is turned onto the hero: all at once, or ramped in over the frames `yawIn`)
    let yaw = spec.yaw ?? 0;
    if (yaw && spec.yawIn) {
      const [a0, a1] = spec.yawIn, k = Math.min(1, Math.max(0, (x - a0) / Math.max(1e-3, a1 - a0)));
      yaw *= k * k * (3 - 2 * k);
    }
    // (the hips' travel is measured from the first frame this clip was played from in the act: a string of beats on one
    // clip carries on from where the last left him, not back from each beat's own start)
    let x0 = f0;
    for (const o of a.beats) {
      const sp = o.def?.clip ?? o.clip;
      if (sp?.name === spec.name) { x0 = sp.from ?? 0; break; }
    }
    return { C, x, x0, yaw, travel: spec.travel ?? 1, beat, spec };
  }
}
