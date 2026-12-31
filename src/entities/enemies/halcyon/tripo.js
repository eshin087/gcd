import * as THREE from 'three';
import { lookOf } from '../duelist/lookSwitch.js';
import { anatomy } from '../duelist/anatomy.js';
import { STORE_BUILD } from '../../../core/build.js';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { registerItem } from '../../player/gear/index.js';
import { buildFreeHand } from '../../player/gear/hands.js';
import { mergeGeometries, gripFist } from '../../player/heroGeo.js';
import { halGoldOf } from './look.js';
import { REF_CAPE } from './refGear.js';
import { palms } from './palms.js';

// HALCYON FROM THE TRIPO MODEL (`?halModel=tripo`; ADR-hal-tripo). The owner, 2026-12-05: new Tripo AI models for the
// bosses, "use the new rigging and animation, make the existing attacks and moveset look good on the new model". The
// game's default since the owner picked it the same day (HAL_MODEL_DEFAULT); `?halModel=0` today's anchor body
// (refGear.js); the headless suites keep today's body.
//
// The model (docs/art/tripo/halycyon.glb, not committed: a navy suit edged in gold, a gold belt, a gold mantle over the
// shoulders and a cape to the ankles, blond hair, bare hands) is ONE SKINNED BODY on the hero's skeleton, baked by
// scripts/blender/tripo_halcyon.py into tripoParts.js: every vertex keeps the model's own skin weights, given to the rig's
// joints, and is drawn each frame at the blend of those joints' moves (HalSkin, on the CPU: the glyph shaders do not
// skin). The hero's Tripo trial cut its model into rigid pieces per joint, and a skinned mesh cut so opens at every bend
// and parts wherever two joints swing apart (the model is ~1,850 loose pieces held together only by its skin); blended,
// the pieces move as one, as they do in the model's own clips.
//   THE CAPE: the autorig hung it on the arms (it would fly up with every punch). Its vertices (the bake's `c`, a share
//   rising with the distance from the bones the weights name) hang instead on his own cape's spring (the anchor's: one
//   sheet of two segments on the chest, REF_CAPE's spring, bend and ripple; anim.js _streamers moves it), blended along
//   the sheet from the chest at its top to the lower segment at its hem, so the whole cape bends as one surface.
//   THE HANDS are cut from the model: his own bare fist on the sword joint and his free hand, as the anchor's (the
//   engine poses those for every blow).
//   THE EYES: the eyes' light (the `flask` part) and the beams' point (glare.js eyePoint) at the model's own pupils.
// His colours are the anchor's (look.js tintHalcyon, `?halSuit=c` as picked: the navy suit, the gold, the gold cape, the
// blond): the model's texture only says which part is which, and its tone is the ink-line field that draws its seams.

/**
 * `?halModel=tripo` (read when the module loads: his rig is built once a level; never in the store build). The game's
 * default since the owner picked it (2026-12-05, from the decision page): a page with no `?halModel=` draws the model,
 * `?halModel=0` today's body. The headless suites (no `location`) keep today's body, as the hero's suites keep the
 * Wanderer (gear/looks.js DEFAULT_LOOK): another rig would move every seeded fight. Not in lookSwitch's PICKED for that
 * reason: PICKED is read headless too.
 */
export const HAL_MODEL_DEFAULT = globalThis.location ? 'tripo' : '0';
export const halTripoOn = () => !STORE_BUILD && lookOf('halModel', HAL_MODEL_DEFAULT) === 'tripo';
/**
 * The baked model (tripoParts.js, ~0.5 MB), loaded only with the switch on. Its path is a variable so the release
 * bundle (scripts/build.mjs inlines every literal import()) does not carry it to every player and to the build that is
 * sold: it is a trial on the dev server (the LAN preview). On the built page the load fails and he keeps today's body.
 */
const PARTS = './tripoParts.js';
export async function halTripoParts() {
  try {
    return await import(/* not bundled */ new URL(PARTS, import.meta.url).href);
  } catch {
    return null;
  }
}
let DATA = halTripoOn() ? await halTripoParts() : null;
/** The model is loaded and his rig will wear it. */
export const halTripoNow = () => !!DATA && halTripoOn();
/** `?halLand=a`: he lands between moves and walks (flight.js land, tripoClip.js); only on the model (today's body has
 *  no legs for the floor: his poses hang them). On by default with the model (the owner's pick, 2026-12-05: "Land him");
 *  `?halLand=0` he always hovers. */
export const halLandOn = () => halTripoNow() && lookOf('halLand', 'a') === 'a';
/** (`?halClips=a`, with the model) Tian Lei's model's boxing and kicks as his own blows, thrown on the floor (moves.js
 *  clipMoves; tripoClip.js plays them). On by default with the model (the owner's pick, 2026-12-05: "Yes, give him the
 *  five", on the street); `?halClips=0` none; `keys`: the same blows on the shared builders' poses, no clip (for comparing). */
export const halClipsOn = () => halTripoNow() && ['a', 'keys'].includes(lookOf('halClips', 'a'));
export const halClipsPlay = () => halTripoNow() && lookOf('halClips', 'a') === 'a';
/** Loads the model after the module did (the headless suite: `setLook('halModel', 'tripo')`, then this, then the build). */
export async function halTripoLoad() {
  DATA ??= await halTripoParts();
}

/** Each baked material as his material instance (gear.js names them; look.js colours them). */
const MATS = { suit: (M) => [M.pants], boot: (M) => [M.collar], gold: (M) => [halGoldOf(M)], cape: (M) => [M.coat, M.lining], skin: (M) => [M.skin], hair: (M) => [M.hairTip] };

/**
 * How the cape hangs on his cape's sheet (the joints a cape vertex blends): `top` m down the sheet it rides the chest
 * fully, fading onto the sheet's first segment by `top[1]`; the second segment takes over across `knee` m round the
 * seam between the two (L0 down). `out`: the sheet's flare at rest that the model's cape is bound at (the spring's own
 * rest, -atan(out) on the first segment: bound there, the cape hangs as modelled when he is still). `limbs`: as a
 * vertex's cape share rises over these, its own body share leaves the arms for the chest and the legs for the pelvis
 * (tied to an elbow or a knee, the cape's edge stretched into long threads whenever a punch or a kick pulled it).
 */
const CAPE_HANG = Object.freeze({ top: [0.04, 0.2], knee: 0.16, limbs: [0.05, 0.4] });
/** His cape's spring (REF_CAPE's, the anchor's): the model's cape is wider than the anchor's sheet and wraps further
 *  round his sides, so its sideways swing is held a little tighter (`side`). */
const CAPE = Object.freeze({ ...REF_CAPE, side: 0.32, sheet: REF_CAPE.sheets[0] });

const bytes = (s) => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const NI = 9; // influences a vertex may have (four of the body's, the cape's three, then the chest and the pelvis a cape
// vertex's arm and leg shares move to)

/**
 * The skinned body: per frame, each joint's move from rest (root space) times its map from the model's rest, blended
 * per vertex by its weights; the parts' vertices (split where their ink fields differ) copy their skin vertex's
 * position and turn their own normals by its blend.
 */
export class HalSkin {
  constructor(root, joints, maps, rest, idx, wts, parts) {
    Object.assign(this, { root, joints, maps, rest, idx, wts, parts });
    this.S = new Float32Array(joints.length * 12);
    this.B = new Float32Array((rest.length / 3) * 12); // each skin vertex's blended 3x4
    this.pack();
    this._ri = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
    this.frames = 0;
  }

  /** The weights packed: per vertex only its joints that carry weight, a joint named twice summed; a vertex on one joint
   *  alone reads that joint's matrix straight, with no blend (about half the frame's work was empty slots). */
  pack() {
    const { rest, idx, wts } = this;
    const n = rest.length / 3, off = new Uint32Array(n + 1), jj = [], ww = [], acc = new Map();
    this.one = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      acc.clear();
      for (let k = 0; k < NI; k++) {
        const w = wts[i * NI + k];
        if (w > 1e-4) acc.set(idx[i * NI + k], (acc.get(idx[i * NI + k]) ?? 0) + w);
      }
      let sum = 0;
      for (const w of acc.values()) sum += w;
      off[i] = jj.length;
      for (const [j, w] of acc) {
        jj.push(j);
        ww.push(w / (sum || 1));
      }
      if (acc.size === 1) this.one[i] = jj[jj.length - 1];
    }
    off[n] = jj.length;
    this.off = off;
    this.jj = Uint8Array.from(jj);
    this.ww = Float32Array.from(ww);
  }

  update() {
    const { root, joints, maps, S, B, rest, off, jj, ww, one } = this;
    this._ri.copy(root.matrixWorld).invert();
    for (let j = 0; j < joints.length; j++) {
      const e = this._m.multiplyMatrices(this._ri, joints[j].matrixWorld).multiply(maps[j]).elements;
      const o = j * 12;
      // (row-major 3x4: x' = S0 x + S1 y + S2 z + S3)
      S[o] = e[0]; S[o + 1] = e[4]; S[o + 2] = e[8]; S[o + 3] = e[12];
      S[o + 4] = e[1]; S[o + 5] = e[5]; S[o + 6] = e[9]; S[o + 7] = e[13];
      S[o + 8] = e[2]; S[o + 9] = e[6]; S[o + 10] = e[10]; S[o + 11] = e[14];
    }
    if (!Number.isFinite(S[0] + S[5] + S[10] + S[3])) return; // (never a NaN on screen: keep the last pose)
    const n = rest.length / 3;
    for (let i = 0; i < n; i++) {
      if (one[i] >= 0) continue;
      const b = i * 12;
      let o = jj[off[i]] * 12, w = ww[off[i]];
      for (let c = 0; c < 12; c++) B[b + c] = w * S[o + c];
      for (let k = off[i] + 1; k < off[i + 1]; k++) {
        o = jj[k] * 12;
        w = ww[k];
        for (let c = 0; c < 12; c++) B[b + c] += w * S[o + c];
      }
    }
    for (const p of this.parts) {
      const P = p.geo.attributes.position.array, N = p.geo.attributes.normal.array, src = p.src, rn = p.restN, skip = p.skip;
      for (let v = 0, v3 = 0; v < src.length; v++, v3 += 3) {
        if (skip && skip[v]) continue; // (duelist/drawnCloth.js hangs it)
        const i = src[v], x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
        const M = one[i] >= 0 ? S : B, b = one[i] >= 0 ? one[i] * 12 : i * 12;
        P[v3] = M[b] * x + M[b + 1] * y + M[b + 2] * z + M[b + 3];
        P[v3 + 1] = M[b + 4] * x + M[b + 5] * y + M[b + 6] * z + M[b + 7];
        P[v3 + 2] = M[b + 8] * x + M[b + 9] * y + M[b + 10] * z + M[b + 11];
        const nx = rn[v3], ny = rn[v3 + 1], nz = rn[v3 + 2];
        const qx = M[b] * nx + M[b + 1] * ny + M[b + 2] * nz, qy = M[b + 4] * nx + M[b + 5] * ny + M[b + 6] * nz, qz = M[b + 8] * nx + M[b + 9] * ny + M[b + 10] * nz;
        const l = 1 / (Math.sqrt(qx * qx + qy * qy + qz * qz) || 1);
        N[v3] = qx * l; N[v3 + 1] = qy * l; N[v3 + 2] = qz * l;
      }
      p.geo.attributes.position.needsUpdate = true;
      p.geo.attributes.normal.needsUpdate = true;
    }
    this.over?.lay();
    this.frames++;
  }
}

/** The rig joint a baked joint name names. */
function jointOf(ctx, j) {
  if (j === 'pelvis' || j === 'spine' || j === 'chest' || j === 'head') return ctx[j];
  const s = j.slice(-1);
  if (j.startsWith('upper')) return ctx.arms[s].upper;
  if (j.startsWith('fore')) return ctx.arms[s].fore;
  return ctx.legs[s][j.slice(0, -1)];
}

/** The affine map local = M (p - a) as a Matrix4. */
function mapOf(v) {
  const m = new THREE.Matrix4().set(v[0], v[1], v[2], 0, v[3], v[4], v[5], 0, v[6], v[7], v[8], 0, 0, 0, 0, 1);
  const a = new THREE.Vector3(v[9], v[10], v[11]).applyMatrix4(m);
  m.elements[12] = -a.x;
  m.elements[13] = -a.y;
  m.elements[14] = -a.z;
  return m;
}

/** His cape's spring joints on the chest (one sheet, two segments, as the anchor's) and their streamer. */
function capeJoints(ctx) {
  const { chest, joint } = ctx;
  const d = CAPE.sheet;
  const base = joint(chest, ...d.at);
  base.rotation.y = d.ry;
  const s0 = joint(base);
  const s1 = joint(s0, 0, -d.len[0], 0);
  const S = { segs: [s0, s1], len: d.len, out: d.out, lag: CAPE.lag, max: CAPE.max, w: d.w, arm: 0, breeze: CAPE.breeze, inMax: CAPE.inMax, side: CAPE.side, wob: CAPE.wob, spring: CAPE.spring, bend: CAPE.bend, ripple: CAPE.ripple };
  return { s0, s1, S, L0: d.len[0], out: d.out };
}

function buildBody(ctx) {
  const { root, chest, mesh, M } = ctx;
  const { HAL_TRIPO_JOINTS, HAL_TRIPO_MAPS, HAL_TRIPO_SKIN, HAL_TRIPO_PARTS } = DATA;
  const cape = capeJoints(ctx);
  // the joints: the body's (their maps from the bake), then the chest again and the sheet's two segments (their maps
  // the inverse of where each is at the bind: the sheet at its resting flare)
  const joints = HAL_TRIPO_JOINTS.map((j) => jointOf(ctx, j));
  const maps = HAL_TRIPO_JOINTS.map((j) => mapOf(HAL_TRIPO_MAPS[j]));
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = (o) => new THREE.Matrix4().multiplyMatrices(rootInv, o.matrixWorld);
  cape.s0.rotation.x = -Math.atan(cape.out);
  root.updateMatrixWorld(true);
  const iChest = joints.push(chest) - 1, iS0 = joints.push(cape.s0) - 1, iS1 = joints.push(cape.s1) - 1;
  maps.push(rel(chest).invert(), rel(cape.s0).invert(), rel(cape.s1).invert());
  // the sheet's line at the bind: its root and the way down it
  const top = new THREE.Vector3().setFromMatrixPosition(rel(cape.s0));
  const down = new THREE.Vector3(0, -1, 0).transformDirection(rel(cape.s0));
  cape.s0.rotation.x = 0;
  root.updateMatrixWorld(true);
  // the skin: the model's weights, the cape's share moved onto the sheet
  const n = HAL_TRIPO_SKIN.n;
  const P16 = new Int16Array(bytes(HAL_TRIPO_SKIN.p).buffer), J8 = bytes(HAL_TRIPO_SKIN.j), W8 = bytes(HAL_TRIPO_SKIN.w), C8 = bytes(HAL_TRIPO_SKIN.c);
  const rest = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) rest[i] = P16[i] / 8192;
  const idx = new Uint8Array(n * NI), wts = new Float32Array(n * NI);
  const v = new THREE.Vector3();
  // (a cape vertex's own body share moves off the limbs: CAPE_HANG.limbs)
  const J = HAL_TRIPO_JOINTS, iPelvis = J.indexOf('pelvis'), iChestBody = J.indexOf('chest');
  const isLeg = J.map((j) => /^(thigh|shin|foot)/.test(j)), isArm = J.map((j) => /^(upper|fore)/.test(j));
  const weigh = (i, c) => {
    const move = smooth(CAPE_HANG.limbs[0], CAPE_HANG.limbs[1], c);
    for (let k = 0; k < NI; k++) idx[i * NI + k] = wts[i * NI + k] = 0;
    idx[i * NI + 7] = iChestBody;
    idx[i * NI + 8] = iPelvis;
    for (let k = 0; k < 4; k++) {
      const j = J8[i * 4 + k], w = (W8[i * 4 + k] / 255) * (1 - c), m = isLeg[j] || isArm[j] ? move : 0;
      idx[i * NI + k] = j;
      wts[i * NI + k] = w * (1 - m);
      if (m > 0) wts[i * NI + (isArm[j] ? 7 : 8)] += w * m;
    }
    if (c > 0) {
      const t = v.set(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]).sub(top).dot(down);
      const a = 1 - smooth(CAPE_HANG.top[0], CAPE_HANG.top[1], t), b = smooth(cape.L0 - CAPE_HANG.knee, cape.L0 + CAPE_HANG.knee, t);
      const cw = [[iChest, a], [iS0, (1 - a) * (1 - b)], [iS1, (1 - a) * b]];
      cw.forEach(([j, w], k) => {
        idx[i * NI + 4 + k] = j;
        wts[i * NI + 4 + k] = w * c;
      });
    }
  };
  for (let i = 0; i < n; i++) weigh(i, C8[i] / 255);
  // the parts
  const parts = [], keep = [];
  for (const [mat, Q] of Object.entries(HAL_TRIPO_PARTS)) {
    const src = new Uint16Array(bytes(Q.src).buffer), N8 = new Int8Array(bytes(Q.nrm).buffer), K8 = bytes(Q.k);
    const pos = new Float32Array(Q.n * 3), nrm = new Float32Array(Q.n * 3), uv = new Float32Array(Q.n * 2), kk = new Float32Array(Q.n);
    for (let q = 0; q < Q.n; q++) {
      const i = src[q], x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      pos.set([x, y, z], q * 3);
      nrm.set([N8[q * 3] / 127, N8[q * 3 + 1] / 127, N8[q * 3 + 2] / 127], q * 3);
      uv[q * 2] = Math.atan2(x, z) * 0.14; // aGUV: roughly metric, round his body's axis and up it
      uv[q * 2 + 1] = y;
      kk[q] = K8[q] / 200;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aGUV', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aPart', new THREE.BufferAttribute(kk, 1));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(Q.i).buffer), 1));
    geo.computeBoundingSphere();
    parts.push({ geo, src, restN: nrm.slice(), mat });
    for (const m of (MATS[mat] ?? MATS.suit)(M)) {
      const me = m && mesh(root, geo, m);
      if (!me) continue;
      me.frustumCulled = false; // (drawn where the joints put it: its rest bounds say nothing)
      keep.push(me);
    }
  }
  keep.push(...reachMarks(ctx, joints, maps, rest, idx, wts));
  const skin = new HalSkin(root, joints, maps, rest, idx, wts, parts);
  // (ADR-hal-touch) two faults of the bake that show once he moves more: the boots' loose pieces, some of whose vertices
  // hang on the cape, and the inner cloth that lies straight across the seam the cape bends at
  const boots = bootPieces(parts, rest, J8, W8, C8, isLeg), cloth = parts.find((q) => q.mat === 'cape')?.geo.index;
  const across = cloth ? acrossSeam(cloth.array, parts.find((q) => q.mat === 'cape').src, rest, top.y + down.y * cape.L0) : [];
  skin.mended = false;
  skin.mend = (on) => {
    for (const i of boots) weigh(i, on ? 0 : C8[i] / 255);
    skin.pack();
    for (const [t, b, c] of across) {
      cloth.array[t + 1] = on ? cloth.array[t] : b;
      cloth.array[t + 2] = on ? cloth.array[t] : c;
    }
    if (across.length) cloth.needsUpdate = true;
    skin.mended = on;
  };
  // (`?anatomy=poses`) and the cape's strips off his elbows
  let strips = null;
  skin.free = false;
  skin.loose = (on) => {
    strips ??= capeStrips(parts, rest, J8, W8, C8, isArm);
    for (const [i, c] of strips) weigh(i, on ? c : C8[i] / 255);
    if (skin.mended) for (const i of boots) weigh(i, 0);
    skin.pack();
    skin.free = on;
  };
  skin.update();
  root.userData.halSkin = skin;
  return { streamers: [cape.S], keep };
}

/** Which loose piece of the model a skin vertex is of (the same number for all of one piece). */
function piecesOf(parts, n) {
  const up = new Int32Array(n).map((_, i) => i);
  const top = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (const { geo, src } of parts) {
    const ix = geo.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const a = top(src[ix[t]]);
      up[top(src[ix[t + 1]])] = a;
      up[top(src[ix[t + 2]])] = a;
    }
  }
  return top;
}

/**
 * His cape and his sleeves told apart: the bake gave what lies near an arm to the arm, so a strip of the cape went with his elbow
 * at one end and with the sheet at the other, a web between them whenever he folded an arm or drew it back, and a sleeve's own
 * trim hung a little on the cape. By whole pieces: one that comes down past `low` m and is all cape somewhere is cape from under
 * his mantle down (`top`: m, all .. none); one of a sleeve (under `mantle` m, the arm's for the most part) is the arm's alone.
 * [vertex, its share of the cape]
 */
const STRIP = { low: 1.1, top: [1.3, 1.46], mantle: 1.42 };
function capeStrips(parts, rest, J8, W8, C8, isArm) {
  const n = rest.length / 3, top = piecesOf(parts, n), G = new Map(), out = [], suit = new Uint8Array(n);
  for (const { src, mat } of parts) if (mat === 'suit') for (const i of src) suit[i] = 1;
  for (let i = 0; i < n; i++) {
    const g = top(i), q = G.get(g) ?? G.set(g, { n: 0, lo: 9, hi: -9, most: 0, c: 0, arm: 0, suit: 0 }).get(g), y = rest[i * 3 + 1];
    q.n++;
    q.lo = Math.min(q.lo, y);
    q.hi = Math.max(q.hi, y);
    q.most = Math.max(q.most, C8[i]);
    q.c += C8[i] / 255;
    q.suit |= suit[i];
    for (let k = 0; k < 4; k++) if (isArm[J8[i * 4 + k]]) q.arm += W8[i * 4 + k] / 255;
  }
  for (let i = 0; i < n; i++) {
    const q = G.get(top(i));
    const sleeve = q.arm > 0.5 * q.n && q.hi < STRIP.mantle && q.lo > 0.75;
    if (sleeve && q.most < 140 && (q.suit || q.c < 0.12 * q.n)) {
      if (C8[i]) out.push([i, 0]);
    } else if (sleeve || (q.lo < STRIP.low && q.most > 240)) out.push([i, Math.max(C8[i] / 255, 1 - smooth(STRIP.top[0], STRIP.top[1], rest[i * 3 + 1]))]);
  }
  return out;
}

/**
 * The skin vertices of his boots' loose pieces (the model is ~1,850 pieces joined by nothing but their skin): a piece no part
 * of which is higher than `BOOT` m, with a vertex that is a leg's for the most part (the cape's own hem has none). The bake
 * read some of the cuffs' as cape (they lie far enough from their bone): half on the leg and half on the cape's hem, such a
 * piece stretched into a blade up to 0.9 m long whenever the two parted.
 */
const BOOT = 0.3;
function bootPieces(parts, rest, J8, W8, C8, isLeg) {
  const n = rest.length / 3, top = piecesOf(parts, n);
  const high = new Float32Array(n), leg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const g = top(i);
    high[g] = Math.max(high[g], rest[i * 3 + 1]);
    let w = 0;
    for (let k = 0; k < 4; k++) if (isLeg[J8[i * 4 + k]]) w += W8[i * 4 + k];
    if (w * (1 - C8[i] / 255) > 127) leg[g] = 1;
  }
  const out = [];
  for (let i = 0; i < n; i++) if (leg[top(i)] && high[top(i)] < BOOT) out.push(i);
  return out;
}

/**
 * The cape's inner cloth across its seam (`y`: where its sheet bends): the few triangles longer than `LONG` m that face his
 * body there, as [index, second, third corner]. The folds outside them follow the bend and they cannot, so they cut the
 * corner and came through the back of the cape as a dark hole. Nobody sees them from the front: his hips are before them.
 */
const LONG = 0.3;
function acrossSeam(ix, src, rest, y) {
  const out = [], P = [0, 1, 2].map(() => new THREE.Vector3()), u = new THREE.Vector3(), w = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) {
    P.forEach((q, k) => q.fromArray(rest, src[ix[t + k]] * 3));
    const [a, b, c] = P;
    if (Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) < LONG || Math.min(a.y, b.y, c.y) > y || Math.max(a.y, b.y, c.y) < y) continue;
    if (u.subVectors(b, a).cross(w.subVectors(c, a)).z > 0) out.push([t, ix[t + 1], ix[t + 2]]);
  }
  return out;
}

/**
 * Where the skin reaches, for the letter pass. The pipeline draws a human boss's letters only inside a screen box made
 * from his batched (static) pieces (pipeline._updateActorBoxes); the skinned body is rewritten every frame, so it is not
 * one of them, and without these the box held only the head's eyes and the hands: nothing below his waist printed. One
 * mark per joint: three bounds samples with no drawable faces, from corner to corner of the
 * box, in the joint's own space, round the skin vertices that joint carries most; batched, it moves with its joint.
 */
function reachMarks(ctx, joints, maps, rest, idx, wts) {
  const { mesh, M } = ctx;
  const mat = MATS.suit(M)[0], nj = joints.length, PAD = 0.04;
  const lo = Array.from({ length: nj }, () => new THREE.Vector3(Infinity, Infinity, Infinity));
  const hi = Array.from({ length: nj }, () => new THREE.Vector3(-Infinity, -Infinity, -Infinity));
  const v = new THREE.Vector3(), n = rest.length / 3;
  for (let i = 0; i < n; i++) {
    let best = -1, bw = 0;
    for (let k = 0; k < NI; k++) if (wts[i * NI + k] > bw) (bw = wts[i * NI + k]), (best = idx[i * NI + k]);
    if (best < 0) continue;
    v.set(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]).applyMatrix4(maps[best]);
    lo[best].min(v);
    hi[best].max(v);
  }
  const out = [];
  for (let j = 0; j < nj; j++) {
    if (!(lo[j].x <= hi[j].x) || !mat) continue;
    const a = lo[j].subScalar(PAD), b = hi[j].addScalar(PAD), c = a.clone().add(b).multiplyScalar(0.5);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z]), 3));
    // The ASCII pass reads each source's bounding sphere. Retain all three
    // positions but submit no indices to either the world or shadow pass.
    // Even a nominally collinear triangle can touch a sample after projection.
    // These bounds have no surface normals and must never enter HDR lighting.
    geo.setIndex([]);
    const me = mesh(joints[j], geo, mat);
    if (me) out.push(me);
  }
  return out;
}

/** The head: the rig's own face gone (the model's is in the skin), the eyes' light at the model's pupils. */
function buildHead(ctx) {
  const { head, M, mesh } = ctx;
  for (const c of head.children.filter((c) => c.isMesh)) head.remove(c);
  const E = DATA.HAL_TRIPO_EYES;
  head.userData.halEye = [0, E.y, E.z];
  const eyes = mergeGeometries([E.x, -E.x].map((ex) => ellipsoidGeometry(0.009, 0.0045, 0.004, { widthSegs: 8, heightSegs: 4 }).translate(ex, E.y, E.z + 0.002)));
  const e = mesh(head, eyes, M.flask);
  return { keep: [e] };
}

/** His bare hands (the anchor's: refGear.js), the model's cut away: the right fist on the sword joint, the left free. */
function buildHands(ctx) {
  const { arms, sword, M, mesh, BODY, DIM } = ctx;
  const HK = BODY.hand * 0.9;
  const F = gripFist(HK);
  const fist = mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), M.skin);
  mesh(arms.R.fore, ellipsoidGeometry(0.036 * HK, 0.04 * HK, 0.04 * HK, { widthSegs: 10, heightSegs: 6 }), M.skin, 0, -DIM.foreArm + 0.02, 0.004);
  const free = buildFreeHand(ctx, M.skin);
  // (`?anatomy=`: a hand that opens, for the body that is drawn: palms.js)
  return { offHand: free.offHand, keep: anatomy().any ? [...free.keep, ...palms(ctx, fist, free.offHand.open)] : [...free.keep] };
}

export const HAL_TRIPO_ITEMS = [
  { id: 'hal.tripo.head', slot: 'head', name: 'Tripo Head', hidesHair: true, headScale: 1.0, build: buildHead },
  { id: 'hal.tripo.body', slot: 'chest', name: 'Tripo Body', build: buildBody },
  { id: 'hal.tripo.hands', slot: 'arms', name: 'Tripo Hands', build: buildHands },
  { id: 'hal.tripo.legs', slot: 'legs', name: 'Tripo Legs', build: () => ({}) }, // (in the skin: an empty slot would get the undersuit)
];
for (const item of HAL_TRIPO_ITEMS) registerItem(item);

/** What he wears under `?halModel=tripo` (everything else is in the skin). */
export const HAL_TRIPO_LOADOUT = Object.freeze({
  head: 'hal.tripo.head', chest: 'hal.tripo.body', shoulders: null, arms: 'hal.tripo.hands', legs: 'hal.tripo.legs', waist: null, back: null, weapon: null,
});

/** Once a frame, after his pose and his cape's spring (look.js dressHalcyon): the skin follows the joints. */
export function skinHalcyon(d) {
  const sk = d?.rig?.root?.userData?.halSkin;
  if (!sk) return;
  // (`?halTouch=a|b`, `?halBackhand=a|b`: his boots and his cape whole; ADR-hal-touch)
  const mend = !!sk.over || lookOf('halTouch', '0') !== '0' || lookOf('halBackhand', '0') !== '0';
  if (mend !== sk.mended) sk.mend(mend), (sk.free = false);
  const free = !!sk.over || !!(d.drawn?.on && d.drawn.B.pieces?.poses);
  if (free !== sk.free) sk.loose(free);
  sk.root.updateMatrixWorld(true);
  sk.update();
}
