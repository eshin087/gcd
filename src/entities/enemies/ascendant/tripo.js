import * as THREE from 'three';
import { registerItem } from '../../player/gear/index.js';
import { DIM } from '../../player/heroDims.js';
import { TRIPO_ASC, TRIPO_ASC_CLIPS, TRIPO_ASC_CLIP_JOINTS } from './tripoModel.js';
import { TRIPO_TEX } from './tripoTex.js';
import { ascModelOn } from './moves/tripo.js';
import { lookOf } from '../duelist/lookSwitch.js';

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
/** A kick's foot: up (m above the floor) once it has left it, down again under FOOT_DOWN (its stamp). */
const FOOT_UP = 0.45, FOOT_DOWN = 0.16;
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
      if (!sk.mesh.visible) continue;
      const { rest, restN, ji, jw } = sk;
      const P = sk.geo.attributes.position.array, N = sk.geo.attributes.normal.array;
      for (let i = 0, n = rest.length / 3; i < n; i++) {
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
        const l = Math.hypot(qx, qy, qz) || 1;
        N[i * 3] = qx / l; N[i * 3 + 1] = qy / l; N[i * 3 + 2] = qz / l;
      }
      sk.geo.attributes.position.needsUpdate = true;
      sk.geo.attributes.normal.needsUpdate = true;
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

// ---------------------------------------------------------------- the clips on the rig
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _h = new THREE.Vector3(), _h2 = new THREE.Vector3();
const _id = new THREE.Quaternion();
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
    this.atk = null; // { C, x (frame), hipY, ... } the attack clip this frame
    this.on = true; // (the Lab / a film: false = the game's animation only, the model still drawn)
    const r = d.rig;
    this.joints = TRIPO_ASC_CLIP_JOINTS.map((j) =>
      j === 'pelvis' || j === 'spine' || j === 'chest' || j === 'head' || j === 'sword' ? r[j]
        : j === 'wristL' ? r.arms.L.wrist
          : j.startsWith('upper') || j.startsWith('fore') ? r.arms[j.slice(-1)][j.slice(0, -1)]
            : r.legs[j.slice(-1)][j.slice(0, -1)]);
    this.iSword = TRIPO_ASC_CLIP_JOINTS.indexOf('sword');
    this.iWrist = TRIPO_ASC_CLIP_JOINTS.indexOf('wristL');
    this.qa = TRIPO_ASC_CLIP_JOINTS.map(() => new THREE.Quaternion());
    this.qb = TRIPO_ASC_CLIP_JOINTS.map(() => new THREE.Quaternion());
    // the lighter letters, printed from the model's texture (`?ascView=a|b`; read once, with his rig)
    this.view = lookOf('ascView', 'letters', 'letters');
    if (TRIPO_VIEW[this.view] && typeof document !== 'undefined') this._printTexture(TRIPO_VIEW[this.view]);
    // the clips go over the pose right after the animator's every pose (and the CONTACT re-pose), before the duelist
    // reads the joints for his gameplay points
    const anim = d.anim, up = anim.update.bind(anim);
    // (the frame's time once, with the live pose: held at a contact under `?limbs=a` that pose is handed none of it, and says so in `clothDt`)
    anim.update = (dt, live, visual, clothDt = dt) => {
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
    const moving = anim.key === 'loco' && d.mode === 'foot' && sp > 0.35 && Math.abs(along) > ALONG && !A;
    if (moving) this.dirLoco = along > 0 ? 1 : -1;
    if (dt > 0) this.pLoco = Math.min(1, Math.max(0, this.pLoco + (moving ? dt : -dt) / FADE));
    this.wLoco = ease(this.pLoco);
    if (this.wLoco > 0.002 && this.wAtk < 0.998) this._loco(dt, sp, this.wLoco * (1 - this.wAtk));
    if (this.wAtk > 0.002 && this.atk) this._attack(this.atk, this.wAtk);
    else this.atk = null;
    if (dt > 0) this._footfall(A);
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
    if (dt > 0 && stride > 0.05) this.u = (this.u + (this.dirLoco * dt * pace) / stride + 1) % 1;
    // (the run sampled RUN_PHASE of a cycle on: its right foot comes through where the walk's does)
    const xw = this.u * W.n, xr = ((this.u + RUN_PHASE) % 1) * R.n;
    for (let j = 0; j < this.joints.length; j++) {
      sampleQ(W, xw, j, this.qa[j]);
      if (k > 0) sampleQ(R, xr, j, _q).normalize(), this.qa[j].slerp(_q, k);
    }
    sampleHip(W, xw, _h);
    if (k > 0) _h.lerp(sampleHip(R, xr, _h2), k);
    this._lay(this.qa, _h, w, false);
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
  }

  /** Lay the clip's turns qs (and the hips' offset h) over the rig's pose at weight w. */
  _lay(qs, h, w, travel, yaw = 0) {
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
      } else jt.quaternion.slerp(qs[j], w);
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
    r.root.updateMatrixWorld(true);
    // the sword joint (the right fist; posed in body space): at the right forearm's end, turned as the clip's hand
    const qS = qs[this.iSword];
    if (Y) _q2.copy(Y).multiply(qS);
    else _q2.copy(qS);
    r.arms.R.fore.localToWorld(_v.set(0, -DIM.foreArm, 0));
    r.body.worldToLocal(_v);
    r.sword.position.lerp(_v, w);
    r.sword.quaternion.slerp(_q2, w);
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
