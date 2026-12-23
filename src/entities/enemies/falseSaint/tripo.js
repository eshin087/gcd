import * as THREE from 'three';
import { lookOf } from '../duelist/lookSwitch.js';
import { LAYER_CASTER } from '../../../render/shaderLib.js';
import { formsOn } from './forms.js';
import { TripoLoco, TripoAct } from './tripoClip.js';
import { TUNING_TRIPO } from './tuningTripo.js';
import { STORE_BUILD } from '../../../core/build.js';

// THE TRIPO MODELS (`?saintModel=tripo`; ADR-tripo-saint). The owner, 2026-12-05, gave two rigged Tripo AI models for
// Anselm: the calm man (docs/art/tripo/False Saint.glb) and the machine under him (falsesaintcyborg.glb), each with
// Tripo's own clips (walk, run, boxing, front kicks), and asked to try them on him, "use the new rigging and animation".
// Off by default: today's look stays until the owner picks (no switch = his body as it ships; the headless suites never
// set it).
//
// HOW HE IS DRAWN with it. scripts/blender/tripo_saint.py bakes both models (tripoParts.js, loaded only when the switch
// is on): every vertex with up to four of the rig's joints from the model's own skin weights, and per joint a bind map
// from the model's bind pose into that joint's rest space (the model's long legs and short body fitted to the rig's fixed
// lengths there). Here each model is ONE mesh per material on his root, bent on the CPU every frame (TripoBody.skin: the
// glyph shaders do not skin; the hero's Tripo cape bends the same way): no seam opens at a bend. The rig, the animator,
// every move, hitbox and timing are his own and unchanged; only the drawing is swapped.
//
// THE SHELL GIVING WAY. His disguise is cut into shards that go as the blows land (look.js reveal; shell.js). Every
// triangle of both models is tied to the shard nearest it (on the same joint, at rest): the man's triangle shows while
// its shard is on him, the machine's once it is gone, so the calm man tears open onto the machine exactly where the
// disguise tears today, and the pieces that fall off him (look.js fallStart) are today's shards, flying. His hands go by
// the hands' skin (D.hands: bare), and hide where a gun form replaces the right one (D.formHideR); the sleeve a weapon
// tears open (look.js tear) shows the machine's forearm. The weapons, the forms, the boosters, the thrusters and their
// effects stay today's, on the same joints. Today's body meshes are kept in the graph (the reveal reads them: where a
// hit tears) and drawn at no size (scale 0).
//
// THE HANDS. The rig's right hand is the `sword` joint (fingers +Z, palm +X, thumb +Y: gear.js openHandR's frame), the
// left hangs on the free wrist. Each model carries a fist (the fingers curled in Blender, a morph of the hand's
// vertices): the hand shapes the poses ask for (d.fsHandR / d.fsHandL: open, guard, clench) bend toward it.

/** `?saintModel=tripo` (a reload): the Tripo models; anything else, today's body. */
export function saintModelOn() {
  return lookOf('saintModel', '0') === 'tripo';
}

/** The materials of the bake (tripo_saint.py mat_human / mat_cyborg) as his inks (FS_ART). */
export const TRIPO_MATS = Object.freeze({
  human: Object.freeze({ skin: 'skin', hair: 'hair', coat: 'coat', pants: 'pants', welt: 'welt', piping: 'piping', armor: 'armor', shirt: 'shirt' }),
  cyborg: Object.freeze({ armor: 'armor', spike: 'spike', lining: 'lining', piping: 'piping', eye: 'eye', eyeL: 'flask' }),
});
/** How far each hand shape curls toward the fist (0 the model's open hand, 1 its fist) and how fast it moves (1/s). */
export const TRIPO_FIST = Object.freeze({ open: 0, guard: 0.55, clench: 1, rate: 14 });

/**
 * The lighter print per model. No `?tripoView`: the owner's picks (TUNING_TRIPO.viewDefault, 2026-12-06: the man in
 * `c`, his own letters carrying the texture; the machine in its letters); `?tripoView=a|b` both models in that view (the comparisons); `?tripoView=0` neither.
 * `?tripoView=a|b` (the owner's note on the first page, 2026-12-05: "a little light ascii to show his new details", as
 * the Hauler's Tripo body does it: hauler/tripoPlain.js): the models print their letters from their OWN texture (the
 * creatures' letter pass, FLAG.ART, in place of his flat inks) and the model itself shows faintly between the letters
 * (the pipeline's uArtUnder): `a` faint, `b` stronger with the letters dimmed. The textures are written by the bake
 * beside the GLBs (docs/art/tripo/saint-<kind>.png, not committed): without them his print stays as it is. Never in
 * the sold build. Anything else: his print. Numbers in TUNING_TRIPO.view.
 */
export function tripoView(kind = 'human') {
  if (STORE_BUILD) return null;
  const v = lookOf('tripoView', 'pick');
  const w = v === 'pick' ? TUNING_TRIPO.viewDefault[kind] : v;
  return TUNING_TRIPO.view[w] ? w : null;
}
const BARE = !STORE_BUILD && lookOf('tripoBare', '0') === '1';
/** `?tripoFine=1|2` (the owner, 2026-12-06: "more detailed letters"): his letters that many sizes FINER while the models
 *  are on (his kit's letterBold, negative: pipeline _updateBossLetters, HERO_CELLS); 0 = his size. Bends the one letter
 *  size of the house style: an option to judge. */
export function tripoLetterBold() {
  if (STORE_BUILD || !saintModelOn()) return 0;
  const n = Math.round(Number(lookOf('tripoFine', '0')));
  return Number.isFinite(n) && n > 0 ? -Math.min(2, n) : 0;
}
/** The machine's green left eye (the owner, 2026-12-06); `?tripoEye=0` the visor as before (comparisons). */
export const tripoEyeOn = () => lookOf('tripoEye', 'a') !== '0';
let MATCAP = null;
function matcap() {
  // a soft studio ball (the Hauler's): a key light up and to the left, a cool fill, a dark rim; the game has no lights
  if (MATCAP || typeof document === 'undefined') return MATCAP;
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
  MATCAP = new THREE.CanvasTexture(c);
  MATCAP.colorSpace = THREE.SRGBColorSpace;
  return MATCAP;
}
/** The creatures' pass's box round the printed models (pipeline _updateActorBoxes reads its geometry's bounds on his
 *  root): a body's reach either way, his height and a kick above it. Never drawn (no layer). */
function printBox(root) {
  const R = TUNING_TRIPO.printBox;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-R[0], R[1], -R[0], R[0], R[2], R[0]], 3));
  const m = new THREE.Mesh(g);
  m.name = 'tripo.printBox';
  m.layers.mask = 0;
  m.frustumCulled = false;
  m.userData.noBatch = true;
  root.add(m);
  return m;
}
/** The lighter print on the built bodies: the texture points on every part, then (once the texture has loaded) one
 *  texture material per model, written as FLAG.ART (alpha 0.5) so the creatures' pass prints it, and his set marked
 *  for that pass's box (pipeline _updateActorBoxes, `userData.artBox`). */
function tripoPrint(T, d) {
  if (typeof document === 'undefined') return;
  for (const B of Object.values(T.bodies)) {
    const view = tripoView(B.kind), o = TUNING_TRIPO.view[view];
    if (!o) continue;
    const src = DATA[`TRIPO_${B.kind.toUpperCase()}`];
    if (!src?.tuv) continue;
    const q = new Uint16Array(bytes(src.tuv).buffer), uv = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) uv[i] = q[i] / 65535;
    const aT = new THREE.Float32BufferAttribute(uv, 2);
    for (const P of B.parts) P.g.setAttribute('uv', aT);
    const tex = TEX[B.kind];
    if (!tex) continue;
    if (o.ink) {
      tripoInk(B, tex, uv);
      continue;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshMatcapMaterial({ map: tex, matcap: matcap() });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, `  gl_FragColor.rgb = pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(${o.lift.toFixed(3)})) * ${o.gain.toFixed(3)};\n  gl_FragColor.a = 0.5;\n}`);
    };
    m.customProgramCacheKey = () => `saintTripoPrint:${view}`;
    m.name = `tripo.${B.kind}.print`;
    for (const P of B.parts) if (P.mat !== 'eyeL') P.m.material = m; // (the green eye keeps its glow)
    if (d.object3d && !d.object3d.userData.artBox) d.object3d.userData.artBox = [printBox(d.object3d)];
    const U = d.game?.U;
    if (U) (U.uArtUnder ??= { value: new THREE.Vector2() }).value.set(o.under[0], o.under[1]);
  }
}

/**
 * View `c` (the owner, 2026-12-06: "more detailed letters so the ascii fuzzy look doesn't hide too much of the 3d model
 * detail"): the model stays in HIS OWN fine letters (the human bosses' print, FLAG.ART_HERO: the creatures' pass prints
 * bigger digits, which read as fewer letters), each letter's fill tone taken from the texture. Per part, a twin of his
 * material that shares its uniform objects (every per-frame write still lands) and reads its fill as
 * uArtFill x texture / the texture's mean over that part: today's palette per part, the model's detail inside it.
 */
function tripoInk(B, tex, uv) {
  const img = tex.image, W = img?.width, H = img?.height;
  if (!W || !H) return;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const px = cx.getImageData(0, 0, W, H).data;
  const raw = tex.clone();
  raw.colorSpace = THREE.NoColorSpace; // (his fills are written as plain values: the texture's own, undecoded)
  raw.flipY = tex.flipY;
  raw.needsUpdate = true;
  const twins = new Map();
  for (const P of B.parts) {
    const base = P.m.material;
    if (P.mat === 'eyeL' || !base?.uniforms?.uArtFill || !base.fragmentShader) continue;
    // the texture's mean over this part's triangles (as the shader reads it: v flipped with flipY)
    let r = 0, g = 0, b = 0, n = 0;
    for (let k = 0; k < P.src.length; k += 7) {
      const v = P.src[k], u = uv[v * 2], w = uv[v * 2 + 1];
      const x = Math.min(W - 1, Math.max(0, Math.floor(u * W))), y = Math.min(H - 1, Math.max(0, Math.floor((raw.flipY ? 1 - w : w) * H)));
      const i = (y * W + x) * 4;
      r += px[i];
      g += px[i + 1];
      b += px[i + 2];
      n++;
    }
    const mean = n ? [r / n / 255, g / n / 255, b / n / 255].map((c) => Math.max(0.02, c)) : [1, 1, 1];
    const m = base.clone();
    m.uniforms = Object.assign({}, base.uniforms, { uTripoTex: { value: raw }, uTripoMean: { value: new THREE.Vector3(...mean) } });
    m.vertexShader = base.vertexShader.replace('void main() {', `varying vec2 vTripoUv;
void main() {
  vTripoUv = uv;`);
    m.fragmentShader = base.fragmentShader.replace(
      'uniform vec3 uArtFill;',
      `uniform vec3 uArtFill;
uniform sampler2D uTripoTex;
uniform vec3 uTripoMean;
varying vec2 vTripoUv;
vec3 tripoFill() { return uArtFill * clamp(texture2D(uTripoTex, vTripoUv).rgb / uTripoMean, 0.0, ${TUNING_TRIPO.view.c.most.toFixed(2)}); }
#define uArtFill tripoFill()`,
    );
    if (m.fragmentShader === base.fragmentShader) continue;
    m.name = `${base.name || P.mat}.tripoInk`;
    m.customProgramCacheKey = () => `saintTripoInk:${base.name || P.mat}`;
    m.needsUpdate = true;
    twins.set(P, m);
  }
  for (const [P, m] of twins) P.m.material = m;
}

let DATA = null, LOADING = null;
const TEX = {}; // kind -> the lighter print's texture (tripoLoad)
/** The baked models (1 MB: only fetched with the switch on). */
export function tripoLoad() {
  if (DATA || LOADING) return LOADING;
  // (with the lighter print, its textures come with the data: the bodies are built printed from their first frame)
  const page = typeof document !== 'undefined';
  const tex = (kind) => new THREE.TextureLoader().loadAsync(`docs/art/tripo/saint-${kind}.png`).then((t) => (TEX[kind] = t), (err) => {
    console.warn(`[saint] no texture for the lighter print (docs/art/tripo/saint-${kind}.png): his print stays`, err?.message ?? err);
  });
  LOADING = Promise.all([import('./tripoParts.js'), page && tripoView('human') && tex('human'), page && tripoView('cyborg') && tex('cyborg')])
    .then(([m]) => (DATA = m))
    .catch((err) => console.error('[saint] tripoParts.js', err));
  return LOADING;
}
export const tripoData = () => DATA;
try {
  if (typeof location !== 'undefined' && saintModelOn()) tripoLoad();
} catch {
  /* (no page) */
}

const bytes = (s) => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const i16 = (s) => new Int16Array(bytes(s).buffer);

/** The rig's joint for each of TRIPO_JOINTS. */
export function tripoJoints(rig) {
  const A = rig.arms, L = rig.legs;
  return {
    pelvis: rig.pelvis, spine: rig.spine, chest: rig.chest, head: rig.head,
    upperR: A.R.upper, foreR: A.R.fore, handR: rig.sword, upperL: A.L.upper, foreL: A.L.fore, handL: A.L.wrist ?? A.L.fore,
    thighR: L.R.thigh, shinR: L.R.shin, footR: L.R.foot, thighL: L.L.thigh, shinL: L.L.shin, footL: L.L.foot,
  };
}

/** The weapons' meshes (everything the dress record keeps that is not the body): look.js leaves them as they are. */
function weaponMeshes(D, skeleton) {
  const out = new Set(), seen = new Set();
  const SKIP = new Set(['cover', 'shards', 'frame', 'hands', 'sensors', 'eyes', 'pts', 'helm', 'falls', 'tripo', 'handR', 'handL']);
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 6 || seen.has(v)) return;
    seen.add(v);
    if (v.isObject3D) {
      if (skeleton.has(v)) return;
      v.traverse((o) => {
        if (o.isMesh) out.add(o);
      });
      return;
    }
    if (Array.isArray(v)) {
      for (const x of v) walk(x, depth + 1);
      return;
    }
    if (v.isVector3 || v.isQuaternion || v.isMatrix4) return;
    for (const k of Object.keys(v)) if (!SKIP.has(k)) walk(v[k], depth + 1);
  };
  walk(D.weapons, 0);
  walk(D.forms, 0);
  return out;
}

const _m = new THREE.Matrix4(), _ri = new THREE.Matrix4(), _v = new THREE.Vector3(), _c = new THREE.Vector3();

/** One model on the rig: its vertices bent on the joints every frame, one mesh per material. */
class TripoBody {
  constructor(kind, T, rig, jointList, J) {
    this.kind = kind;
    const n = (this.n = T.n);
    const P = i16(T.p), N = new Int8Array(bytes(T.nrm).buffer), U = i16(T.uv), K = bytes(T.k);
    this.rest = new Float32Array(n * 3);
    this.cur = new Float32Array(n * 3); // the rest with the fists' morph
    this.restN = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) {
      this.rest[i] = this.cur[i] = P[i] / 8192;
      this.restN[i] = N[i] / 127;
    }
    const uv = new Float32Array(n * 2), kk = new Float32Array(n);
    for (let i = 0; i < n * 2; i++) uv[i] = U[i] / 8192;
    for (let i = 0; i < n; i++) kk[i] = K[i] / 200;
    this.wi = bytes(T.wi);
    const ww = bytes(T.ww);
    this.ww = new Float32Array(ww.length);
    for (let i = 0; i < ww.length; i++) this.ww[i] = ww[i] / 255;
    // the bind maps (the head joint is scaled: its rest space is the bind's over that scale)
    this.joints = jointList.map((name) => J[name]);
    this.bind = jointList.map((name) => {
      const b = T.bind[name];
      const M = new THREE.Matrix4().set(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], 0, 0, 0, 1);
      const s = J[name]?.scale;
      if (s && (s.x !== 1 || s.y !== 1 || s.z !== 1)) M.premultiply(new THREE.Matrix4().makeScale(1 / s.x, 1 / s.y, 1 / s.z));
      return M;
    });
    this.S = new Float32Array(jointList.length * 12);
    // the fists: each hand's vertices and their move (the side by the hand they hang on)
    const fi = new Uint16Array(bytes(T.fist.i).buffer), fd = i16(T.fist.d);
    this.fist = { i: fi, d: new Float32Array(fd.length), side: new Uint8Array(fi.length) };
    for (let k = 0; k < fd.length; k++) this.fist.d[k] = fd[k] / 8192;
    for (let k = 0; k < fi.length; k++) this.fist.side[k] = this.rest[fi[k] * 3] < 0 ? 0 : 1; // (x < 0: his right)
    this.fk = [0, 0];
    // the shared vertex buffers, one index per material
    const geo0 = new THREE.BufferGeometry();
    this.pos = new THREE.Float32BufferAttribute(new Float32Array(this.rest), 3).setUsage(THREE.DynamicDrawUsage);
    this.nrm = new THREE.Float32BufferAttribute(new Float32Array(this.restN), 3).setUsage(THREE.DynamicDrawUsage);
    const aU = new THREE.Float32BufferAttribute(uv, 2), aK = new THREE.Float32BufferAttribute(kk, 1);
    geo0.dispose();
    this.parts = [];
    const M = rig.materials, MAT = TRIPO_MATS[kind];
    const tris = Object.entries(T.tris).map(([mat, b64]) => [mat, new Uint16Array(bytes(b64).buffer)]);
    // the machine's green left eye: the visor slit's triangles on his left (+x at rest) as their own part
    const eye = kind === 'cyborg' && tripoEyeOn() ? tris.find((e) => e[0] === 'eye') : null;
    if (eye) {
      const x0 = TUNING_TRIPO.eyeL.x0, r = this.rest, keep = [], left = [];
      const s = eye[1];
      for (let t = 0; t < s.length; t += 3) (r[s[t] * 3] + r[s[t + 1] * 3] + r[s[t + 2] * 3] > 3 * x0 ? left : keep).push(s[t], s[t + 1], s[t + 2]);
      eye[1] = Uint16Array.from(keep);
      if (left.length) tris.push(['eyeL', Uint16Array.from(left)]);
    }
    for (const [mat, src] of tris) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', this.pos);
      g.setAttribute('normal', this.nrm);
      g.setAttribute('aGUV', aU);
      g.setAttribute('aPart', aK);
      const idx = new THREE.BufferAttribute(new Uint16Array(src.length), 1).setUsage(THREE.DynamicDrawUsage);
      g.setIndex(idx);
      g.setDrawRange(0, 0);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5);
      const m = new THREE.Mesh(g, M[MAT[mat]] ?? M.coat);
      m.name = `tripo.${kind}.${mat}`;
      m.frustumCulled = false;
      m.userData.noBatch = true;
      m.layers.enable(LAYER_CASTER);
      rig.root.add(m);
      this.parts.push({ mat, src, idx, g, m, owner: new Array(src.length / 3).fill(null), shown: 0 });
    }
    this.shown = 0;
  }

  /** Each triangle's owner: the shard (or hand) of the disguise nearest it at rest. */
  assign(owners) {
    const { rest, wi, ww } = this;
    for (const P of this.parts) {
      const s = P.src;
      for (let t = 0; t < s.length / 3; t++) {
        // its joint: the heaviest over its three corners
        let best = -1, bw = 0;
        const acc = new Float32Array(this.joints.length);
        _c.set(0, 0, 0);
        for (let k = 0; k < 3; k++) {
          const v = s[t * 3 + k];
          _c.x += rest[v * 3] / 3;
          _c.y += rest[v * 3 + 1] / 3;
          _c.z += rest[v * 3 + 2] / 3;
          for (let q = 0; q < 4; q++) acc[wi[v * 4 + q]] += ww[v * 4 + q];
        }
        for (let j = 0; j < acc.length; j++) if (acc[j] > bw) ((bw = acc[j]), (best = j));
        P.owner[t] = owners(best, _v.copy(_c).applyMatrix4(this.bind[best]));
      }
    }
  }

  /** Rebuild each material's index: the triangles whose owner says this model shows there. */
  show(visible) {
    let total = 0;
    for (const P of this.parts) {
      const a = P.idx.array, s = P.src;
      let n = 0;
      for (let t = 0; t < P.owner.length; t++) {
        if (!visible(P.owner[t])) continue;
        a[n++] = s[t * 3];
        a[n++] = s[t * 3 + 1];
        a[n++] = s[t * 3 + 2];
      }
      P.g.setDrawRange(0, n);
      P.idx.needsUpdate = true;
      P.idx.clearUpdateRanges?.();
      P.m.visible = n > 0;
      P.shown = n;
      total += n;
    }
    this.shown = total;
  }

  /** The hands toward their fists (k per side, 0 open ... 1 the fist). */
  curl(kR, kL) {
    if (Math.abs(kR - this.fk[0]) < 0.002 && Math.abs(kL - this.fk[1]) < 0.002) return;
    this.fk[0] = kR;
    this.fk[1] = kL;
    const { i, d, side } = this.fist;
    for (let q = 0; q < i.length; q++) {
      const v = i[q] * 3, k = side[q] ? kL : kR;
      this.cur[v] = this.rest[v] + d[q * 3] * k;
      this.cur[v + 1] = this.rest[v + 1] + d[q * 3 + 1] * k;
      this.cur[v + 2] = this.rest[v + 2] + d[q * 3 + 2] * k;
    }
  }

  /** Bend every vertex on its joints as they stand now (root space). */
  skin(root) {
    if (!this.shown) return;
    const { joints, bind, S, cur, restN, wi, ww } = this;
    _ri.copy(root.matrixWorld).invert();
    for (let j = 0; j < joints.length; j++) {
      const e = _m.multiplyMatrices(_ri, joints[j].matrixWorld).multiply(bind[j]).elements;
      const o = j * 12;
      S[o] = e[0]; S[o + 1] = e[4]; S[o + 2] = e[8]; S[o + 3] = e[12];
      S[o + 4] = e[1]; S[o + 5] = e[5]; S[o + 6] = e[9]; S[o + 7] = e[13];
      S[o + 8] = e[2]; S[o + 9] = e[6]; S[o + 10] = e[10]; S[o + 11] = e[14];
    }
    const P = this.pos.array, N = this.nrm.array;
    for (let i = 0, n = this.n; i < n; i++) {
      const x = cur[i * 3], y = cur[i * 3 + 1], z = cur[i * 3 + 2];
      const nx = restN[i * 3], ny = restN[i * 3 + 1], nz = restN[i * 3 + 2];
      let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
      for (let k = 0; k < 4; k++) {
        const w = ww[i * 4 + k];
        if (w === 0) continue;
        const o = wi[i * 4 + k] * 12;
        px += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]);
        py += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]);
        pz += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
        qx += w * (S[o] * nx + S[o + 1] * ny + S[o + 2] * nz);
        qy += w * (S[o + 4] * nx + S[o + 5] * ny + S[o + 6] * nz);
        qz += w * (S[o + 8] * nx + S[o + 9] * ny + S[o + 10] * nz);
      }
      if (!(px === px && py === py && pz === pz)) continue; // (never a NaN on screen)
      P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz;
      const l = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
      N[i * 3] = qx / l; N[i * 3 + 1] = qy / l; N[i * 3 + 2] = qz / l;
    }
    this.pos.needsUpdate = true;
    this.nrm.needsUpdate = true;
  }
}

/** The machine's green left eye as a lamp (the owner, 2026-12-06): the visor's left half is far under a letter cell at the
 *  game camera, so, as today's sensors do (look.js SENSOR_FAR), a small ball in the sensors' green (FS_ART flask) sits
 *  on it, on the head joint, and grows with the camera's distance (tripoDress). */
function eyeLamp(B, names, J, rig) {
  const P = B?.parts.find((q) => q.mat === 'eyeL'), hi = names.indexOf('head'), M = rig.materials?.flask;
  if (!P || hi < 0 || !J.head || !M) return null;
  const seen = new Set(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const v of P.src) {
    if (seen.has(v)) continue;
    seen.add(v);
    c.x += B.rest[v * 3]; c.y += B.rest[v * 3 + 1]; c.z += B.rest[v * 3 + 2];
    n.x += B.restN[v * 3]; n.y += B.restN[v * 3 + 1]; n.z += B.restN[v * 3 + 2];
  }
  if (!seen.size) return null;
  c.multiplyScalar(1 / seen.size).applyMatrix4(B.bind[hi]);
  n.transformDirection(B.bind[hi]);
  const E = TUNING_TRIPO.eyeL;
  const m = new THREE.Mesh(new THREE.SphereGeometry(E.r, 10, 6), M);
  m.position.copy(c).addScaledVector(n, E.r * 0.5);
  m.name = 'tripo.cyborg.eyeLamp';
  m.frustumCulled = false;
  m.userData.noBatch = true;
  m.visible = false;
  J.head.add(m);
  return m;
}

/** Build both models on his rig and put today's body away (null when the bake is not loaded yet). */
function build(d, D) {
  if (!DATA) return null;
  const rig = d.rig, J = tripoJoints(rig), names = DATA.TRIPO_JOINTS;
  const skeleton = new Set([rig.root, rig.body, rig.pelvis, rig.spine, rig.chest, rig.head, rig.sword, rig.pauldron, ...Object.values(J)]);
  const keepW = weaponMeshes(D, skeleton);
  // the shards: each one's centre in the space of the skeleton joint it hangs under (and for look.js shardAt, in its
  // parent's, so the hits still find it once it is drawn at no size)
  const jointOf = new Map(names.map((n, i) => [J[n], i]));
  const byJoint = names.map(() => []);
  for (const e of D.shards) {
    const m0 = e.meshes[0];
    if (!m0?.geometry) continue;
    const g = m0.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    m0.updateMatrix();
    e.lc = g.boundingSphere.center.clone().applyMatrix4(m0.matrix);
    const c = g.boundingSphere.center.clone();
    let o = m0;
    while (o && !jointOf.has(o)) {
      o.updateMatrix();
      c.applyMatrix4(o.matrix);
      o = o.parent;
    }
    if (o) byJoint[jointOf.get(o)].push({ e, c });
  }
  // the hands' skin (the palm's entry of each side)
  const hand = {
    R: D.hands.find((h) => h.side === 'R' && !h.wrist) ?? null,
    L: D.hands.find((h) => h.side === 'L' && !h.wrist) ?? null,
  };
  const parentOf = { foot: 'shin', shin: 'thigh', thigh: 'pelvis', fore: 'upper', upper: 'chest', spine: 'pelvis', chest: 'spine', head: 'chest' };
  const owners = (ji, c) => {
    const name = names[ji];
    if (name === 'handR') return { hand: hand.R, side: 'R' };
    if (name === 'handL') return { hand: hand.L, side: 'L' };
    let j = ji;
    const p = c.clone();
    for (let hop = 0; hop < 4; hop++) {
      const L = byJoint[j];
      if (L.length) {
        let best = null, bd = Infinity;
        for (const s of L) {
          const dd = s.c.distanceToSquared(p);
          if (dd < bd) ((bd = dd), (best = s.e));
        }
        return { e: best };
      }
      // up to the parent joint (a limb's joints stand straight at rest: its offset is its position)
      const nm = names[j], base = nm.replace(/[RL]$/, ''), side = nm.slice(-1);
      const up = parentOf[base];
      if (!up) break;
      const pn = names.includes(up) ? up : `${up}${side}`;
      p.add(J[nm].position);
      j = names.indexOf(pn);
      if (j < 0) break;
    }
    return { e: null };
  };
  const T = { bodies: {}, sig: -1, kR: TRIPO_FIST.guard, kL: TRIPO_FIST.guard, J };
  for (const kind of ['human', 'cyborg']) {
    const src = DATA[`TRIPO_${kind.toUpperCase()}`];
    if (!src) continue;
    const B = new TripoBody(kind, src, rig, names, J);
    B.assign(owners);
    T.bodies[kind] = B;
  }
  if (tripoView('human') || tripoView('cyborg')) tripoPrint(T, d);
  T.lamp = eyeLamp(T.bodies.cyborg, names, J, rig);
  const mine = new Set(T.lamp ? [T.lamp] : []);
  for (const B of Object.values(T.bodies)) for (const P of B.parts) mine.add(P.m);
  for (const m of d.object3d?.userData.artBox ?? []) mine.add(m); // (the print's box: kept at size)
  // today's body at no size (kept: the reveal and the hits read it)
  T.hidden = [];
  rig.root.traverse((o) => {
    if (!o.isMesh || keepW.has(o) || mine.has(o)) return;
    o.userData.tripoScale ??= o.scale.clone();
    o.scale.setScalar(0);
    T.hidden.push(o);
  });
  for (const s of D.sensors) s.mesh.visible = false;
  return T;
}

const KEEP_GUN = new Set(['upperR', 'foreR', 'handR']);

/**
 * Once a frame at the START of look.js dressSaint (before anything reads the joints): the models' own walk and run laid
 * on the pose while he moves (tripoClip.js TripoLoco). The right arm keeps the game's pose while a gun form holds it.
 */
export function tripoPose(d, D, dt) {
  const T = D.tripo;
  if (!T || !DATA) return;
  T.loco ??= new TripoLoco(DATA);
  const kind = (T.bodies.cyborg?.shown || 0) > (T.bodies.human?.shown || 0) ? 'cyborg' : 'human';
  T.act ??= new TripoAct(DATA);
  T.actW = T.act.step(d, T.J, kind, dt, FADE);
  // (the walk only where no blow's clip is drawn)
  T.locoW = T.actW > 0.5 ? 0 : T.loco.step(d, T.J, kind, dt, formsOn() && D.formHideR ? KEEP_GUN : null);
  d.bodyQuiet = Math.max(T.actW || 0, T.locoW || 0); // (duelist/bossBody.js: the hips are the clip's)
}
const FADE = Object.freeze({ in: TUNING_TRIPO.fadeIn, out: TUNING_TRIPO.fadeOut });

const shapeOf = (v) => (v === 'reach' || v === 'open' ? 'open' : v === 'clench' ? 'clench' : 'guard');

/**
 * Once a frame at the end of look.js dressSaint: the models built (once the bake has loaded), each triangle shown on
 * the man or the machine by the disguise's shards, the hands' shapes, both models bent on the joints. True while it
 * draws him.
 */
export function tripoDress(d, D, dt) {
  if (!DATA) {
    if (saintModelOn()) tripoLoad();
    return false;
  }
  const T = (D.tripo ??= build(d, D));
  if (!T) return false;
  // (films only, never in the sold build: `?tripoBare=1` with `?fsReveal=a` holds his shell off, the machine bared)
  if (BARE && d.shell && !(d.shell.exposure > 0.99)) d.shell.force(1);
  // the machine's green left eye: the sensors' light (look.js sensors() stands aside for the models; d.eyesK flares it),
  // and out a second into his dying as the first sensor went
  const fu = d.rig.materials?.flask?.uniforms, ek = Number.isFinite(d.eyesK) ? Math.min(1, Math.max(0, d.eyesK)) : 0;
  const gk = TUNING_TRIPO.eyeL.glow[0] + TUNING_TRIPO.eyeL.glow[1] * ek;
  if (fu && gk !== T.glowK) {
    T.glowK = gk;
    if (fu.uGlow) fu.uGlow.value = gk;
    if (fu.uInkGlow) fu.uInkGlow.value = gk;
  }
  // which triangles show: a signature of every shard, the torn sleeve, the gun hand, the hands' skin
  const tear = !!D._tearOn, hide = formsOn() && !!D.formHideR;
  const hR = T.bodies.human?.parts && D.hands.find((h) => h.side === 'R' && !h.wrist), hL = D.hands.find((h) => h.side === 'L' && !h.wrist);
  let sig = (tear ? 1 : 0) + (hide ? 2 : 0) + (hR?.bare ? 4 : 0) + (hL?.bare ? 8 : 0);
  for (let i = 0; i < D.shards.length; i++) if (D.shards[i].gone) sig += (i + 1) * 16 * ((i % 7) + 1);
  if (sig !== T.sig) {
    T.sig = sig;
    const goneAt = (o) => {
      if (o.hand !== undefined) return o.side === 'R' && hide ? null : !!o.hand?.bare;
      if (!o.e) return false;
      return !!o.e.gone || (tear && o.e.part === 'foreR');
    };
    T.bodies.human?.show((o) => goneAt(o) === false);
    T.bodies.cyborg?.show((o) => goneAt(o) === true);
  }
  const out = d.mode === 'dead' || (d.mode === 'dying' && (d.brain?.modeT ?? 0) >= TUNING_TRIPO.eyeL.out);
  let lit = false;
  for (const P of T.bodies.cyborg?.parts ?? []) if (P.mat === 'eyeL') lit = P.m.visible = !out && P.shown > 0;
  if (T.lamp) {
    T.lamp.visible = lit;
    const cam = d.game?.camera?.position, hp = d.position, E = TUNING_TRIPO.eyeL;
    if (lit && cam && hp) {
      const dx = cam.x - hp.x, dy = cam.y - hp.y - 1.8, dz = cam.z - hp.z;
      const f = Math.min(1, Math.max(0, (Math.sqrt(dx * dx + dy * dy + dz * dz) - E.near) / (E.far - E.near)));
      T.lamp.scale.setScalar(1 + (E.k - 1) * (Number.isFinite(f) ? f : 1));
    }
  }
  // the hands' shapes (look.js hands: the forms' open palm, the booster's fist, the pose's ask)
  const fh = formsOn() ? D.formHand : '';
  const sR = fh || (D.wk?.fsFistR > 0.5 ? 'clench' : shapeOf(d.fsHandR)), sL = fh || shapeOf(d.fsHandL);
  const k = Math.min(1, (Number.isFinite(dt) ? dt : 1 / 60) * TRIPO_FIST.rate);
  T.kR += ((TRIPO_FIST[shapeOf(sR)] ?? TRIPO_FIST.guard) - T.kR) * k;
  T.kL += ((TRIPO_FIST[shapeOf(sL)] ?? TRIPO_FIST.guard) - T.kL) * k;
  const root = d.rig.root;
  root.updateMatrixWorld(true);
  for (const B of Object.values(T.bodies)) {
    B.curl(T.kR, T.kL);
    B.skin(root);
  }
  return true;
}
