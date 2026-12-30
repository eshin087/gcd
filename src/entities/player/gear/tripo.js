import * as THREE from 'three';
import { partGeometry, mergeGeometries } from '../heroGeo.js';
import { vertexNormals } from '../points.js';
import * as FIXED from '../tripoParts.js';
import * as RAW from '../tripoPartsRaw.js';
import { buildFreeHand } from './hands.js';
import { tripoGripRoll, TRIPO_WRIST, TRIPO_ARM_SEG } from '../tripoClip.js';
import { REF11_ITEMS, REF11_TINT, gripHand } from './ref11.js';
import { TRIPO_HAND_PARTS, TRIPO_HAND_FIST, TRIPO_HAND_FORE, TRIPO_HAND_WRIST, TRIPO_ARM_PARTS, TRIPO_ARM_OVER } from '../tripoHand.js';
import { TRIPO_MODEL, TRIPO_MODEL_PARTS } from '../tripoModel.js';
import { TRIPO_SKIN, TRIPO_SKIN_BARE, skinBody } from './tripoBodySkin.js';
import { TRIPO_HOOD_PARTS } from '../tripoHoodParts.js';
import { DIM } from '../heroDims.js';

// OUTFIT OPTION "Tripo segmented" (was "Tripo assassin"; renamed by the owner 2026-12-06) (gear/looks.js `tripo`, ADR-tripo-hero; the owner, 2026-12-05: "lets try this new
// gcd.glb ... put the ascii design on the new model"). Not built in code: a rigged Tripo AI model (docs/art/tripo/gcd.glb,
// not committed: a hooded figure, a torn cowl and a cloak to below the knees, a crystal on the chest, a belt, baggy
// trousers, metal gauntlets and strapped boots, a crystal sword) cut into rigid parts on the hero's joints by its own skin
// weights (scripts/blender/tripo_hero.py, `node scripts/blender/build-tripo-hero.mjs`): tripoParts.js, keyed
// `<joint>.<material>`. Every part is already in its joint's rest space, turned from the model's pose onto the rig's
// bones, so the animator moves it like any other piece of gear (the model's own walk / run clips are not used). Its
// sword is cut away: the game's own blade (`wanderer.sword`) is drawn on the `sword` joint, and the model's right fist
// hangs there, round its grip. Its texture is gone (the art pass prints shape, not paint): the material per part comes
// from the texture's colour and from where the part is, and the texture's tone is the ink-line field (aPart) that draws
// its seams, straps and torn edges.
//   head   tripo.hood    the hood (no hair, the face in shadow), lifted and tipped back (TRIPO_HOOD)
//   chest  tripo.body    the crystal and the belt's top (the cloth above the belt: tripo.coat, below)
//   arms   tripo.arms    the sleeves, the gauntlets, the right fist on the grip, the left hand
//   legs   tripo.legs    the trousers, the boots
//   waist  tripo.coat    ALL the body's cloth: the cowl, the torso, the cloak and the skirts, on costume 11's own cloth
//                        joints (borrowCloth, below): the cloak and its skirts move as costume 11's do
// His build is thicker than the model's (tripo_hero.py WIDE: the model is slim, and at the game camera he read thin beside
// costume 11), and every bend (knee, elbow, hip, wrist) is drawn on both sides, a hair inside, so no seam opens there.
// The cloth is drawn inside too (the `lining` ink, back faces): the model's cloak is one thin sheet, and through its
// openings the culled inside showed as holes.

/** The adjustments made for the model (the hood lifted, the cloth on costume 11's cloth joints, drawn inside too, the
 *  segmented right arm and hand). ON in the game (the owner, 2026-12-06: the Tripo hero is the game's, ADR-tripo-default;
 *  before it was `?tripoFix=1`, off by default after "don't do any of the code fixes yet. i want to first see how the
 *  default new model does in game before we adjust it", 2026-12-05). `?tripoFix=0` the model as it is, its cloth rigid.
 *  Off in the headless suites (no `location`): they build the base rig. Off with another model (`?tripoModel=`,
 *  tripoModel.js): the fixes were made for gcd.glb. */
export const TRIPO_FIX = !TRIPO_MODEL && (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoFix') !== '0';
  } catch {
    return false;
  }
})();

// the two cuts of the model: with the fixes (thickened, drawn across each bend, the cloth below the hips on three skirt
// panels: tripoParts.js) and as it is (`build-tripo-hero.mjs --raw`: tripoPartsRaw.js); or another model's own cut, as it
// is (`?tripoModel=`, tripoModel.js)
const { TRIPO_PARTS, TRIPO_PIVOTS } = TRIPO_MODEL_PARTS ?? (TRIPO_FIX ? FIXED : RAW);

/** A MODEL'S OPEN SWORD HAND CLOSED INTO A FIST (ADR-tripo-model-fist). The owner, 2026-12-07, of gcd2 in the guard: "the
 *  right hand is having the same issue where theres another hand attached to it", then "make it so this doesn't happen in
 *  the future". A model made in an A pose holds no sword: its right hand is open (tripo_hero.py `--no-sword`), and in every
 *  two-handed hold the game closes the free hand into its stock fist on the grip (hands.js), right under it: an open hand
 *  with a second hand stuck to it. gcd.glb never showed it because its sword hand is a fist (TRIPO_HAND 'seg'). So any model
 *  whose cut says its sword hand is open (TRIPO_SWORD_HAND.open, written by the cutter) wears the segmented model's gloved
 *  fist round the grip instead (tripoHand.js 'sword.glove', in the free hand's material, so both gloves match), and every
 *  frame it turns round the grip until its wrist faces this rig's forearm (ModelFist): with none of gcd.glb's arm fixes the
 *  rig's wrist bends freely, so no fixed turn meets the arm in every pose. Nothing changes for gcd.glb.
 *  `?tripoModelFist=0`: the model's open hand, as cut. */
export const TRIPO_MODEL_FIST = !!TRIPO_MODEL_PARTS?.TRIPO_SWORD_HAND?.open && (() => {
  try {
    return new URLSearchParams(location.search).get('tripoModelFist') !== '0';
  } catch {
    return true;
  }
})();
// the share of the way to the forearm's side the fist turns each frame (~a tenth of a second to settle), and the least the
// forearm's line may stand off the grip's to be read (in line with the grip, its side round it is noise: the fist holds)
const MODEL_FIST_K = 0.35;
const MODEL_FIST_XY = 0.15;
const _mfF = new THREE.Quaternion(), _mfS = new THREE.Quaternion(), _mfD = new THREE.Vector3();
const FIST_FORE_A = Math.atan2(TRIPO_HAND_FORE[1], TRIPO_HAND_FORE[0]);
/** The fist on the grip turned round it toward the forearm (rig.skins: run after the joints are posed). */
class ModelFist {
  // (`foreA`: the side of the fist its forearm leaves from, round the grip: the right glove's, or the mirrored left's)
  constructor(mesh, fore, foreA = FIST_FORE_A) {
    this.mesh = mesh;
    this.fore = fore;
    this.foreA = foreA;
    this.a = null;
    this.shown = false;
  }
  update() {
    const sword = this.mesh.parent;
    if (!sword) return;
    // (a hand that has just closed on the grip turns to its forearm at once, not over a tenth of a second)
    const fresh = this.mesh.visible && !this.shown;
    this.shown = this.mesh.visible;
    // the forearm's line from the wrist toward the elbow (the arm joints run down -Y) in sword space
    _mfD.set(0, 1, 0).applyQuaternion(this.fore.getWorldQuaternion(_mfF)).applyQuaternion(sword.getWorldQuaternion(_mfS).invert());
    if (Math.hypot(_mfD.x, _mfD.y) > MODEL_FIST_XY) {
      const want = Math.atan2(_mfD.y, _mfD.x) - this.foreA;
      if (this.a === null || fresh) this.a = want;
      else {
        const d = want - this.a;
        this.a += Math.atan2(Math.sin(d), Math.cos(d)) * MODEL_FIST_K;
        this.a = Math.atan2(Math.sin(this.a), Math.cos(this.a));
      }
    }
    if (this.a === null || !Number.isFinite(this.a)) return;
    this.mesh.rotation.z = this.a;
    this.mesh.updateMatrixWorld();
  }
}

/** THE LEFT HAND ON THE GRIP AS HIS OWN GLOVE (ADR-tripo-guard-run; the owner, 2026-12-07, of the guard and the charge: "the
 *  right hand is having the bug where its replacing the hand with another close fist", the fault ADR-tripo-model-fist
 *  fixed for open-handed models). In every two-handed hold the game hides the free hand and closes the game's stock fist
 *  round the grip below the sword hand (hands.js buildFreeHand): a small bare fist of another make, in plate, pressed
 *  against the segmented model's gloved right fist (their middles 9 - 10 cm apart, the left forearm's end 4 cm from the
 *  stock fist's middle: the arm does reach it, the hand is simply not his). So that fist is drawn as his right glove
 *  mirrored into a left one (tripoHand.js 'sword.glove'), `dz` m down the grip (the right glove's fingers span ~10 cm of
 *  it), and turned round the grip every frame until its wrist faces the left forearm (ModelFist, as the model fist).
 *  The owner, 2026-12-07, of the stock fist on the grip: "Yes, that one". Since ADR-tripo-no-stock-hands the stock fist
 *  is never built for a Tripo hero (no `?tripoOffFist=0` any more): buildFreeHand gets this glove as the hand's own. */
export const TRIPO_OFF_FIST = Object.freeze({ dz: -0.098 });
// (mirrored across the grip's plane: the forearm leaves the left glove on the other side of the grip)
const OFF_FIST_FORE_A = Math.atan2(TRIPO_HAND_FORE[1], -TRIPO_HAND_FORE[0]);
/** The right glove mirrored into a left one, `offGripAt()` m down the grip (sword space). */
function offFistGeometry() {
  return mirrorX(gripGlove(seamless(gloveMesh()))).translate(0, 0, -offGripAt());
}

/** THE LEFT GLOVE ON THE GRIP AS THE FREE HAND ON ITS ARM (ADR-tripo-guard-run, round 5; the owner, 2026-12-07: "the guard
 *  heavy has double fist", then of round 4's guard "Still a double fist" and of the charge "it looks like theres 2 left
 *  hands holding the sword", "fix the bugginess of the charge attack first"). Measured in the charge's hold (the hands
 *  camera, both gloves, each alone, each forearm alone; a frame-by-frame log of the hand on the grip):
 *  - the left arm aims its forearm's END at the grip's line (anim.js: the stock fist's middle, DIM.offGrip down the grip),
 *    so gcd.glb's broad left cuff closed round the grip right under the sword hand like a second fist, the mirrored glove
 *    round it; on the free wrist (TRIPO_FREE_GLOVE) the same glove's wrist sits 1.5 cm above the forearm's end, ~10 cm
 *    out from the grip;
 *  - the glove's fingers ran 2 cm into the sword hand's (TRIPO_OFF_FIST.dz: the gloves' bands -16 .. -4 and -6 .. +6 cm);
 *  - the arm cannot reach the grip early in the hold (a straight arm, 0.55 m, up to 8 cm short over frames 22 - 26):
 *    the glove left the grip and the open free hand showed beside it for 4 frames, then the glove came back;
 *  - the glove spun round the grip with the forearm's side of it: ~140° in 0.15 s in the cleave, where the forearm passes
 *    within a few degrees of the grip's line (its side round the grip is then noise).
 *  So with the switch on (OffGlove): the glove sits `down` m lower (its fingers against the sword hand's, not in them);
 *  the arm aims its forearm's end where the free glove's would be (the glove's own wrist, mirrored, `below` m above it:
 *  offHand.gripOff, read by anim.js), so the cuff meets the glove's wrist and the same hand, at the same size, closes
 *  on the grip; while the arm falls short (up to `follow` m) the glove slides off the grip with the forearm instead of
 *  vanishing (offHand.snap: the fist kept that far; the open hand only past it); and it turns round the grip only as
 *  far as the forearm stands clear of the grip's line (none under `line[0]` of its length off it, the full rate from
 *  `line[1]`). `?tripoGripPair=0`: round 4's glove on the grip. */
export const TRIPO_GRIP_PAIR = Object.freeze({ down: 0.025, follow: 0.1, snap: [0.035, 0.09, 0.1], line: [0.12, 0.3] });
const GRIP_PAIR = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoGripPair') === '0');
  } catch {
    return true;
  }
})();
/** How far down the grip from the sword hand the left glove's middle sits (m). */
function offGripAt() {
  return SWAP ? 0 : swapDown();
}
/** How far down the grip the left glove sat under the sword hand before the swap (m): the glove's own band plus the gap. */
function swapDown() {
  return -TRIPO_OFF_FIST.dz + (GRIP_PAIR ? TRIPO_GRIP_PAIR.down : 0);
}
const _ogE = new THREE.Vector3(), _ogQ = new THREE.Quaternion(), _ogS = new THREE.Quaternion(), _ogD = new THREE.Vector3();
/** The left glove on the grip turned to its forearm and met by it (TRIPO_GRIP_PAIR; rig.skins: run after the joints). */
class OffGlove {
  constructor(mesh, fore, hand, wristY) {
    this.mesh = mesh;
    this.fore = fore;
    this.hand = hand;
    this.a = null;
    this.shown = false;
    // the right glove's forearm line and wrist in its own frame (tripoHand.js, before the grip's turn), mirrored with it:
    // the forearm's end `gap` m short of the free glove's wrist (the rig's wrist joint `wristY` m down the forearm, the
    // glove's wrist `below` m under that, the forearm's end DIM.foreArm down it)
    const F = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(...TRIPO_WRIST).normalize().invert()).normalize();
    F.x = -F.x;
    const gap = DIM.foreArm - wristY - TRIPO_FREE_GLOVE.below;
    this.end = new THREE.Vector3(-TRIPO_HAND_WRIST[0], TRIPO_HAND_WRIST[1], TRIPO_HAND_WRIST[2]).addScaledVector(F, -gap);
    this.foreA = Math.atan2(F.y, F.x);
    this.at = offGripAt();
    // for the arm (anim.js): the glove's middle `gripAt` m down the grip; the forearm's end `r` m off the grip's line, in
    // the forearm's own side of it turned `turn` rad round the blade, and `z` m along it (so the sword's own roll round
    // its blade, set after the arm, moves none of it); the fist kept on the grip as far as `snap`
    hand.gripAt = this.at;
    hand.gripReach = Object.freeze({ r: Math.hypot(this.end.x, this.end.y), z: this.end.z, turn: wrapA(Math.atan2(this.end.y, this.end.x) - this.foreA) });
    hand.snap = TRIPO_GRIP_PAIR.snap;
  }
  update() {
    const sword = this.mesh.parent;
    if (!sword) return;
    const fresh = this.mesh.visible && !this.shown;
    this.shown = this.mesh.visible;
    sword.getWorldQuaternion(_ogS).invert();
    // the forearm's line toward the elbow, in sword space: its side round the grip, and how clear of the grip's line it is;
    // the glove turned to it (held while the line runs along the grip, where its side is noise)
    _ogD.set(0, 1, 0).applyQuaternion(this.fore.getWorldQuaternion(_ogQ)).applyQuaternion(_ogS);
    const side = Math.hypot(_ogD.x, _ogD.y), [l0, l1] = TRIPO_GRIP_PAIR.line;
    if (side > l0) {
      const want = Math.atan2(_ogD.y, _ogD.x) - this.foreA;
      this.a = this.a === null || fresh ? want : wrapA(this.a + wrapA(want - this.a) * Math.min(1, (side - l0) / (l1 - l0)));
    }
    if (this.a === null || !Number.isFinite(this.a)) return;
    this.mesh.rotation.z = this.a;
    // how far the arm fell short of the glove's wrist (anim.js: gripMiss, its gripGap; a straight arm), the glove slid that
    // way with it
    if (this.hand.gripMiss) _ogE.copy(this.hand.gripMiss).applyQuaternion(_ogS);
    else _ogE.set(0, 0, 0);
    const l = _ogE.length(), max = TRIPO_GRIP_PAIR.follow;
    if (Number.isFinite(l)) this.mesh.position.copy(_ogE).multiplyScalar(l > max ? max / l : 1);
    // (SWAP: the sword hand is below this glove now, so a glove that slides with a short arm may leave the grip sideways or
    // up but never down onto the sword hand: 3 cm into it in the cleave's first frames, a second fist; TRIPO_GRIP_ORDER)
    if (SWAP && this.mesh.position.z < -TRIPO_GRIP_ORDER.apart) this.mesh.position.z = -TRIPO_GRIP_ORDER.apart;
    this.mesh.updateMatrixWorld();
  }
}
const _zAxis = new THREE.Vector3(0, 0, 1);

/** THE WRIST CLOSED (ADR-tripo-model-clean, round 3; the owner, 2026-12-08, of the guard: "the hands arm pose is much better
 *  but theres still a hole at the end of the wrist where the hand connects and doesn't look natural. this also happens
 *  during the heavy swing"). The sword glove rides the grip and the bracer rides the forearm: two rigid pieces, and the
 *  bracer's end is an open flared tube (its rim ~5 cm round, the glove's cuff 3.5), so wherever the wrist bends, or the
 *  glove slides down the grip in a two-handed hold (TRIPO_GRIP_ORDER), the eye sees into the empty bracer beside the
 *  glove (rendered plain from four sides: the guard and the release). So a wrist: a tube bent each frame from `inA` m up
 *  inside the bracer's end (`kA` of its rim's radius) to `inB` m into the glove's cuff (`kB` of its radius), leaving each
 *  along its own line (a cubic, its handles `bend` of the gap), in the glove's plate. `?wristFill=0`: as before. */
export const TRIPO_WRIST_FILL = Object.freeze({ inA: 0.01, kA: 0.95, inB: 0.012, kB: 0.95, bend: 0.4, seg: 20, rings: 7 });
const WRIST_FILL = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wristFill') === '0');
  } catch {
    return true;
  }
})();
/** The open rims of a geometry (its boundary loops of 8 points or more), `M` applied: each one's middle, mean radius and
 *  point count; the widest first. */
function rims(geo, M) {
  const P = geo.attributes.position, I = geo.index, W = [], rep = new Map(), id = [];
  for (let i = 0; i < P.count; i++) {
    const w = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(M);
    const k = `${Math.round(w.x * 2000)},${Math.round(w.y * 2000)},${Math.round(w.z * 2000)}`;
    if (!rep.has(k)) rep.set(k, i);
    id.push(rep.get(k));
    W.push(w);
  }
  const n = I ? I.count : P.count, E = new Map(), at = (t) => id[I ? I.getX(t) : t];
  for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) {
    const a = at(t + e), b = at(t + ((e + 1) % 3)), k = a < b ? a * 1e6 + b : b * 1e6 + a;
    E.set(k, (E.get(k) || 0) + 1);
  }
  const adj = new Map();
  for (const [k, c] of E) {
    if (c !== 1) continue;
    const a = Math.floor(k / 1e6), b = k % 1e6;
    (adj.get(a) || adj.set(a, []).get(a)).push(b);
    (adj.get(b) || adj.set(b, []).get(b)).push(a);
  }
  const seen = new Set(), out = [];
  for (const s of adj.keys()) {
    if (seen.has(s)) continue;
    const comp = [], st = [s];
    seen.add(s);
    while (st.length) {
      const x = st.pop();
      comp.push(x);
      for (const y of adj.get(x)) if (!seen.has(y)) seen.add(y), st.push(y);
    }
    if (comp.length < 8) continue;
    const c = new THREE.Vector3();
    for (const i of comp) c.add(W[i]);
    c.multiplyScalar(1 / comp.length);
    let r = 0;
    for (const i of comp) r += W[i].distanceTo(c);
    out.push({ c, r: r / comp.length, n: comp.length, pts: comp.map((i) => W[i]) });
  }
  return out.sort((a, b) => b.n * b.r - a.n * a.r);
}
const RIM_BINS = 64;
/** A rim's radius round its middle `c` in the plane of `u`, `v` (`RIM_BINS` angles from `u` toward `v`), `k` x, gaps
 *  filled from their neighbours, lightly smoothed: the ring a tube's end fits to. */
function rimTable(pts, c, u, v, k) {
  const T = new Float32Array(RIM_BINS).fill(-1), d = new THREE.Vector3();
  for (const p of pts) {
    d.copy(p).sub(c);
    const x = d.dot(u), y = d.dot(v), b = Math.round(((Math.atan2(y, x) / (2 * Math.PI)) * RIM_BINS + RIM_BINS) % RIM_BINS) % RIM_BINS;
    T[b] = Math.max(T[b], Math.hypot(x, y));
  }
  for (let pass = 0; pass < RIM_BINS && T.some((x) => x < 0); pass++) {
    const S = T.slice();
    for (let i = 0; i < RIM_BINS; i++) if (S[i] < 0) {
      const a = S[(i + RIM_BINS - 1) % RIM_BINS], b = S[(i + 1) % RIM_BINS];
      if (a >= 0 || b >= 0) T[i] = a >= 0 && b >= 0 ? (a + b) / 2 : Math.max(a, b);
    }
  }
  const S = T.slice();
  for (let i = 0; i < RIM_BINS; i++) T[i] = k * (S[(i + RIM_BINS - 1) % RIM_BINS] + 2 * S[i] + S[(i + 1) % RIM_BINS]) / 4;
  return T;
}
/** The table's radius at angle `a` (rad from its `u`). */
function rimAt(T, a) {
  const f = ((((a / (2 * Math.PI)) * RIM_BINS) % RIM_BINS) + RIM_BINS) % RIM_BINS, i = Math.floor(f), t = f - i;
  return T[i % RIM_BINS] * (1 - t) + T[(i + 1) % RIM_BINS] * t;
}
const _wfM = new THREE.Matrix4(), _wfB = new THREE.Vector3(), _wfN = new THREE.Vector3(), _wfU = new THREE.Vector3(), _wfV = new THREE.Vector3(),
  _wfT = new THREE.Vector3(), _wfP = new THREE.Vector3(), _wfQ = new THREE.Vector3();
/** The wrist between the bracer (on `fore`) and the sword glove (rig.skins: run after the joints and the grip's turn). */
class WristFill {
  constructor(mesh, fore, glove, a, b) {
    const F = TRIPO_WRIST_FILL;
    Object.assign(this, { mesh, fore, glove });
    // the bracer's end in the forearm's space: the ring `inA` up inside it, its line down the arm (`a.dir`), its radius
    // round the line fitted to the rim's own shape (the bracer's end is not round)
    this.dA = a.dir.clone();
    this.cA = a.c.clone().addScaledVector(this.dA, -F.inA);
    this.uA = new THREE.Vector3(1, 0, 0).addScaledVector(this.dA, -this.dA.x).normalize();
    this.vA = new THREE.Vector3().crossVectors(this.dA, this.uA);
    this.TA = rimTable(a.pts, a.c, this.uA, this.vA, F.kA);
    // the glove's cuff in the glove's space: the ring `inB` inside it, its way out of the glove toward the arm (`b.out`), the
    // radius fitted the same way, round the line the tube arrives along (into the glove)
    this.nB = b.out.clone();
    this.cB = b.c.clone().addScaledVector(this.nB, -F.inB);
    const inB = this.nB.clone().negate();
    this.uB = new THREE.Vector3(1, 0, 0).addScaledVector(inB, -inB.x);
    if (this.uB.lengthSq() < 1e-6) this.uB.set(0, 1, 0).addScaledVector(inB, -inB.y);
    this.uB.normalize();
    this.vB = new THREE.Vector3().crossVectors(inB, this.uB);
    this.TB = rimTable(b.pts, b.c, this.uB, this.vB, F.kB);
    this.n = F.rings;
    this.s = F.seg;
  }
  update() {
    const { mesh, fore, glove, n, s } = this;
    if (!mesh.parent) return;
    mesh.visible = glove.visible && glove.parent?.visible !== false;
    if (!mesh.visible) return;
    // the glove's cuff in the forearm's space
    _wfM.copy(fore.matrixWorld).invert().multiply(glove.matrixWorld);
    _wfB.copy(this.cB).applyMatrix4(_wfM);
    _wfN.copy(this.nB).transformDirection(_wfM);
    const k = Math.cbrt(Math.abs(_wfM.determinant())) || 1;
    const gap = _wfB.distanceTo(this.cA);
    if (!(Number.isFinite(gap) && gap < 0.4)) return void (mesh.visible = false);
    const h = gap * TRIPO_WRIST_FILL.bend;
    // where the glove's own across-line has turned to, against the bracer's carried to the glove's end (the tube arrives
    // along -nB, so its frame there is uA made square to that): the glove ring's angle `phi` off it
    _wfT.copy(_wfN).negate();
    _wfU.copy(this.uA).addScaledVector(_wfT, -this.uA.dot(_wfT));
    if (_wfU.lengthSq() < 1e-8) _wfU.copy(this.vA).addScaledVector(_wfT, -this.vA.dot(_wfT));
    _wfU.normalize();
    _wfV.crossVectors(_wfT, _wfU);
    _wfQ.copy(this.uB).transformDirection(_wfM);
    const phi = Math.atan2(_wfQ.dot(_wfV), _wfQ.dot(_wfU));
    // (the sword's scale is mirrored: then the glove's angles run the other way round)
    const sg = _wfQ.copy(this.vB).transformDirection(_wfM).dot(_wfV) < 0 ? -1 : 1;
    const P = mesh.geometry.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      // the ring's middle on the cubic (out of the bracer down the arm, into the glove against its way out), and its line
      _wfP.copy(this.cA).multiplyScalar(h00).addScaledVector(this.dA, h * h10).addScaledVector(_wfB, h01).addScaledVector(_wfN, -h * h11);
      const d00 = 6 * t2 - 6 * t, d10 = 3 * t2 - 4 * t + 1, d01 = -6 * t2 + 6 * t, d11 = 3 * t2 - 2 * t;
      _wfT.copy(this.cA).multiplyScalar(d00).addScaledVector(this.dA, h * d10).addScaledVector(_wfB, d01).addScaledVector(_wfN, -h * d11);
      if (_wfT.lengthSq() < 1e-10) _wfT.copy(this.dA);
      _wfT.normalize();
      // its frame: the bracer's own across-line carried along (no twist about the tube)
      _wfU.copy(this.uA).addScaledVector(_wfT, -this.uA.dot(_wfT));
      if (_wfU.lengthSq() < 1e-8) _wfU.copy(this.vA).addScaledVector(_wfT, -this.vA.dot(_wfT));
      _wfU.normalize();
      _wfV.crossVectors(_wfT, _wfU);
      const e = 3 * t2 - 2 * t3;
      for (let j = 0; j <= s; j++) {
        // (the angle from the carried frame: the bracer's ring at `a`, the glove's at `a - phi` in its own)
        const a = (j / s) * Math.PI * 2, o = (i * (s + 1) + j) * 3;
        const r = rimAt(this.TA, a) * (1 - e) + rimAt(this.TB, sg * (a - phi)) * k * e;
        _wfQ.copy(_wfP).addScaledVector(_wfU, Math.cos(a) * r).addScaledVector(_wfV, Math.sin(a) * r);
        P[o] = _wfQ.x; P[o + 1] = _wfQ.y; P[o + 2] = _wfQ.z;
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    vertexNormals(mesh.geometry);
  }
}
/** The wrist's tube: `rings` x (`seg` + 1) points (the last column the first again, its letters a full turn on), indexed. */
function wristFillGeometry() {
  const { seg: s, rings: n } = TRIPO_WRIST_FILL, R = TRIPO_GUV_R, g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * (s + 1) * 3), uv = new Float32Array(n * (s + 1) * 2), idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j <= s; j++) {
    const o = i * (s + 1) + j;
    uv[o * 2] = (j / s) * Math.PI * 2 * R;
    uv[o * 2 + 1] = (i / (n - 1)) * 0.06;
    if (i < n - 1 && j < s) {
      const a = o, b = o + 1, c = o + s + 1, d = o + s + 2;
      idx.push(a, b, c, b, d, c); // (outward: round the tube, then along it)
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  g.setAttribute('aGUV', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n * (s + 1)), 1));
  g.setIndex(idx);
  return g;
}
/** The wrist built on the sword arm (TRIPO_WRIST_FILL), or null: the bracer's end read off the forearm's metal parts (their
 *  rim lowest down the arm, and its line from the same part's other rim), the cuff off the glove (its widest rim, its way
 *  out from the glove's middle). */
function wristFill(ctx, fore, glove, mat) {
  if (!WRIST_FILL || !fore || !glove?.geometry) return null;
  let a = null;
  for (const o of fore.children) {
    if (!o.isMesh || o.material !== mat) continue;
    const L = rims(o.geometry, o.matrix);
    if (L.length < 2) continue;
    L.sort((p, q) => p.c.y - q.c.y);
    if (!a || L[0].c.y < a.c.y) a = { c: L[0].c, r: L[0].r, pts: L[0].pts, dir: L[0].c.clone().sub(L[L.length - 1].c).normalize() };
  }
  const gl = rims(glove.geometry, new THREE.Matrix4())[0];
  if (!a || !gl) return null;
  const P = glove.geometry.attributes.position, mid = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) mid.x += P.getX(i), mid.y += P.getY(i), mid.z += P.getZ(i);
  mid.multiplyScalar(1 / P.count);
  const b = { c: gl.c, r: gl.r, pts: gl.pts, out: gl.c.clone().sub(mid).normalize() };
  const g = wristFillGeometry();
  g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  const m = ctx.mesh(fore, g, mat);
  m.frustumCulled = false;
  m.userData.noBatch = true; // (its points move each frame: never merged into the rigid batch, rigidBatch.js)
  m.userData.wristFill = true;
  return new WristFill(m, fore, glove, a, b);
}

/** The model's materials (tripo_hero.py mat_of) as the hero's inks (model.js HERO_INK). */
export const TRIPO_MATS = Object.freeze({ cloth: 'coat', pants: 'pants', metal: 'armor', belt: 'trim', gem: 'bladeTip' });

/** THE HOLES SEALED (ADR-tripo-guard-run; the owner, 2026-12-07, of the guard: "the upper leg torso area of gcd model starts
 *  clipping and looks like holes ... this happens during the heavy charge pose as well"). Two kinds, measured on a bright
 *  backdrop: (1) the model's coat stops ~8 cm above the trousers at both sides of the waist (the cloth has no points at
 *  his sides from 0.92 to 1.10 m, rest): standing, the arms hang over it; the moment the hands go up to the grip (the
 *  guard, the charge, two-handed cuts) the background shows straight through his waist. (2) The trousers are drawn from
 *  the outside only, so wherever the rigid pieces part at a bent knee or hip the leg is see-through. So: a core inside
 *  the coat, an elliptic tube from the trousers' top to the chest (`y` m, rest; half-width `a`, half-depth `b`, centre
 *  `z`; 1.5 - 3 cm inside the coat everywhere, so it shows only where the coat is open), bent with the body (pelvis ->
 *  spine -> chest by height, the cloth's own skin), in the coat's ink at the coat's mean fold tone `part`; and the
 *  trousers drawn inside too, in the lining, as the cloth already is. `?tripoSeal=0`: as before. */
export const TRIPO_CORE = Object.freeze({ y: [0.9, 1.24], a: 0.125, b: 0.1, z: -0.01, seg: 20, rows: 6, part: 0.19 });
/** The core carried up into the chest and a NECK inside the hood (the owner, 2026-12-07, of a close look: "there are so
 *  many holes and random stuff clipping and floating ... make sure the model doesnt have random holes or clipping or
 *  gaps"). Found on a bright backdrop from six sides in seven poses (idle, guard, charge, the release, the run, a cut, the
 *  dodge): the commonest hole was a slit of background under the hood, standing too: the hood rides 3.5 cm up
 *  (TRIPO_HOOD.lift) over a collar that reaches only 1.25 - 1.30 m behind the neck, and nothing is inside, so from the side
 *  the eye passes under the rim, through the empty hood and out the other side. And small holes at the back of the
 *  shoulders, through the chest. `chest`: rings [y, half-width, half-depth, centre z] (m, rest) lofted on from the waist's
 *  core (1.24), 1 - 3 cm inside the chest's shell (measured by height and side); `neck`: rings up from inside the collar
 *  into the hood, closed with a dome at `top`, on the chest then the head (`head`: [from, to] y of the blend), in a darker
 *  tone `part` (the face's shadow). Not a neck's width: a plug that fills the hood's lower inside, behind the neck too (a
 *  7 cm neck changed nothing: the sightline passed behind it, through the hood's empty back). `crotch`: the waist's core
 *  carried down to 0.84 m, closing the slit between the legs under the coat. All in the cloth's own skin, as the waist's.
 *  The hood is lined inside too (the lining, as the coat; with the seal). Measured, seven poses x 36 sides on a bright
 *  backdrop, holes the background shows through: 1124 (883k px) before, 563 (333k px) after; what is left is open by design
 *  (between the arm and the body, the hands at the head in the guard, between the legs under the split coat, the cloak's
 *  tatters, the fingers). */
export const TRIPO_CORE_UP = Object.freeze({
  crotch: Object.freeze([0.84, 0.1, 0.08, -0.01]),
  chest: Object.freeze([[1.3, 0.118, 0.094, -0.008], [1.38, 0.112, 0.09, -0.004], [1.44, 0.1, 0.085, 0]]),
  neck: Object.freeze([[1.34, 0.07, 0.07, 0], [1.42, 0.095, 0.115, -0.005], [1.5, 0.11, 0.125, -0.005], [1.6, 0.11, 0.115, 0], [1.7, 0.09, 0.095, 0.01]]),
  top: 1.8, head: Object.freeze([1.38, 1.5]), part: 0.7,
});
/** THE JOINTS FILLED (same audit): every limb is rigid pieces, one per joint, so wherever a joint bends the pieces part
 *  and the background shows through the seam (the back of the shoulder, the hip as the leg swings, the knee, the ankle
 *  into the boot). A ball at each joint, on the lower piece, its radius `r` m 0.85 of the thinnest of the two pieces'
 *  cross-sections within 4 cm of the joint (measured on the model: hip 8.1, knee 8.5, ankle 4.9, shoulder 7.8, elbow
 *  5.6 - 6.6 cm), in that piece's cloth: hidden inside the limb until a seam opens, then it is what shows. */
export const TRIPO_JOINT_FILL = Object.freeze({
  hip: Object.freeze({ r: 0.068, mat: 'legs' }), shin: Object.freeze({ r: [0.062, 0.05], mat: 'legs' }), knee: Object.freeze({ r: 0.072, mat: 'legs' }), ankle: Object.freeze({ r: 0.055, mat: 'boot' }),
  shoulder: Object.freeze({ r: 0.066, mat: 'sleeve' }), elbow: Object.freeze({ r: 0.05, mat: 'sleeve' }), seg: 12, rings: 8, part: 0.19,
});
/** A ball of radius `r` at the joint's origin, with the attributes the glyph materials read (aGUV, aPart). */
function fillBall(r) {
  const F = TRIPO_JOINT_FILL, g = new THREE.SphereGeometry(r, F.seg, F.rings).toNonIndexed();
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), k = new Float32Array(n).fill(F.part);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = Math.atan2(p.getX(i), p.getZ(i)) * r;
    uv[i * 2 + 1] = p.getY(i);
  }
  g.setAttribute('aGUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(k, 1));
  g.deleteAttribute('uv');
  return seamless(g, 2 * Math.PI * r);
}
/** The ball of joint `j` (TRIPO_JOINT_FILL) on `at`, in its piece's material. */
function fill({ M, mesh }, at, j, to = null) {
  const J = TRIPO_JOINT_FILL[j];
  if (!J || !at) return;
  const mat = J.mat === 'boot' ? (STATURE ? 'spike' : 'armor') : J.mat === 'legs' && !PANTS_COAT ? 'pants' : 'coat';
  mesh(at, to ? fillTube(J.r, to) : fillBall(J.r), M[mat]);
}
/** A tube from the joint's origin to `to` (the next joint, in its space), radius `r[0]` there tapering to `r[1]`. */
function fillTube(r, to) {
  const F = TRIPO_JOINT_FILL, len = to.length();
  const g = new THREE.CylinderGeometry(r[1], r[0], len, F.seg, 3, true).translate(0, len / 2, 0).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().normalize()));
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), k = new Float32Array(n).fill(F.part);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = Math.atan2(p.getX(i), p.getZ(i)) * r[0];
    uv[i * 2 + 1] = p.getY(i);
  }
  g.setAttribute('aGUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(k, 1));
  g.deleteAttribute('uv');
  return seamless(g, 2 * Math.PI * r[0]);
}
/** THE TROUSERS LINED (ADR-tripo-guard-run, round 8; the owner, 2026-12-07, of the 360° audit: "i'm still seeing a lot of
 *  clipping, is that fixable?"). The model's trousers are not closed: the generator fused the coat's torn teeth onto them
 *  and left no cloth under the teeth, so each thigh piece's top edge is one zigzag 2.4 m long running 43 cm down the
 *  thigh (the shins' tops the same, smaller), and through every gap the eye sees the far inside of the trouser leg (the
 *  lining). Standing as much as moving (the raw model too), and the art pass inks every tooth: the jagged lines across
 *  his legs. Here a lining fitted inside each thigh and shin: rings along the piece's axis (`from` .. `to` of its
 *  length, `rings`), on each ring `seg` rays out from the axis to the trousers, the lining `inset` m inside the nearest
 *  cloth; where a ray finds none (a gap) its radius is carried round from the rays either side. A ring where fewer than
 *  `min` of the rays find cloth is left out. In the trousers' cloth and tone: hidden inside the leg where it is whole,
 *  what shows through a gap. `?tripoSleeve=0`: the trousers open as before. */
export const TRIPO_SLEEVE = Object.freeze({ seg: 28, rings: 16, from: -0.1, to: 1.0, inset: 0.008, min: 0.35, reach: 0.22, part: 0.19 });
const SLEEVE = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoSleeve') === '0');
  } catch {
    return true;
  }
})();
/** The trousers' surface round part `g` (its joint's space) along the axis from the joint's origin to `to`
 *  (TRIPO_SLEEVE): `rings` [{ k (along, 0 the joint .. 1 the child), r[seg] (m from the axis; a gap's carried round) }],
 *  the axis `ax`, the ring's frame `u`, `w`, the length `len`. Read by the lining and by the coat's push (TRIPO_PUSH). */
export function legGrid(g, to) {
  const S = TRIPO_SLEEVE, P = g.attributes.position, I = g.index, tc = I ? I.count / 3 : P.count / 3;
  const len = to.length(), ax = to.clone().normalize();
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(u.dot(ax)) > 0.9) u.set(0, 0, 1);
  u.sub(ax.clone().multiplyScalar(u.dot(ax))).normalize();
  const w = ax.clone().cross(u);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const h = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const at = (t, k) => (I ? I.getX(t * 3 + k) : t * 3 + k);
  // the nearest cloth along a ray (Möller - Trumbore, both faces), or Infinity
  const cast = () => {
    let best = Infinity;
    for (let t = 0; t < tc; t++) {
      A.fromBufferAttribute(P, at(t, 0)); B.fromBufferAttribute(P, at(t, 1)); C.fromBufferAttribute(P, at(t, 2));
      e1.subVectors(B, A); e2.subVectors(C, A); h.crossVectors(d, e2);
      const det = e1.dot(h);
      if (Math.abs(det) < 1e-9) continue;
      const f = 1 / det;
      s.subVectors(o, A);
      const uu = f * s.dot(h);
      if (uu < 0 || uu > 1) continue;
      q.crossVectors(s, e1);
      const vv = f * d.dot(q);
      if (vv < 0 || uu + vv > 1) continue;
      const tt = f * e2.dot(q);
      if (tt > 0.005 && tt < best) best = tt;
    }
    return best;
  };
  const rings = [];
  for (let i = 0; i < S.rings; i++) {
    const k = S.from + ((S.to - S.from) * i) / (S.rings - 1);
    const r = new Array(S.seg);
    let hit = 0;
    for (let j = 0; j < S.seg; j++) {
      const a = (j / S.seg) * Math.PI * 2;
      o.copy(ax).multiplyScalar(k * len);
      d.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      const c = cast();
      r[j] = c < S.reach ? c : null;
      if (r[j] != null) hit++;
    }
    if (hit < S.min * S.seg) continue;
    // a gap's radius carried round from the cloth either side (linear in the angle; from the rays that found cloth)
    const cast0 = r.slice();
    for (let j = 0; j < S.seg; j++) {
      if (cast0[j] != null) continue;
      let a = 1, b = 1;
      while (cast0[(j - a + S.seg) % S.seg] == null) a++;
      while (cast0[(j + b) % S.seg] == null) b++;
      const ra = cast0[(j - a + S.seg) % S.seg], rb = cast0[(j + b) % S.seg];
      r[j] = ra + ((rb - ra) * a) / (a + b);
    }
    rings.push({ k, r });
  }
  return rings.length < 2 ? null : { ax, u, w, len, rings };
}
/** The lining inside part `g` (its joint's space) along the axis from the joint's origin to `to` (TRIPO_SLEEVE), or null. */
export function sleeveGeometry(g, to) {
  const S = TRIPO_SLEEVE, G = legGrid(g, to);
  if (!G) return null;
  const { ax, u, w, len } = G, rings = G.rings.map((R) => ({ k: R.k, r: R.r.map((x) => Math.max(0.02, x - S.inset)) }));
  const rMean = rings.reduce((m, R) => m + R.r.reduce((a, b) => a + b, 0) / S.seg, 0) / rings.length;
  const pos = [], uv = [];
  const pt = (R, j) => {
    const a = (j / S.seg) * Math.PI * 2;
    return ax.clone().multiplyScalar(R.k * len).addScaledVector(u, Math.cos(a) * R.r[j % S.seg]).addScaledVector(w, Math.sin(a) * R.r[j % S.seg]);
  };
  const push = (R, j) => {
    const p = pt(R, j);
    pos.push(p.x, p.y, p.z);
    const a = (j / S.seg) * Math.PI * 2;
    uv.push((a > Math.PI ? a - 2 * Math.PI : a) * rMean, R.k * len);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < S.seg; j++) {
      // outward-facing (the cloth's front faces out)
      push(rings[i], j); push(rings[i], j + 1); push(rings[i + 1], j + 1);
      push(rings[i], j); push(rings[i + 1], j + 1); push(rings[i + 1], j);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('aGUV', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(S.part), 1));
  out.computeVertexNormals();
  // (the winding outward: flip if the first face's normal points to the axis)
  const n0 = new THREE.Vector3().fromBufferAttribute(out.attributes.normal, 0), p0 = new THREE.Vector3().fromBufferAttribute(out.attributes.position, 0);
  const radial = p0.clone().sub(ax.clone().multiplyScalar(p0.dot(ax)));
  if (n0.dot(radial) < 0) {
    for (let t = 0; t < pos.length / 9; t++) {
      for (const name of ['position', 'aGUV']) {
        const at2 = out.attributes[name], k2 = at2.itemSize, arr = at2.array;
        for (let c = 0; c < k2; c++) { const x = arr[(t * 3 + 1) * k2 + c]; arr[(t * 3 + 1) * k2 + c] = arr[(t * 3 + 2) * k2 + c]; arr[(t * 3 + 2) * k2 + c] = x; }
      }
    }
    out.computeVertexNormals();
  }
  return seamless(out, 2 * Math.PI * rMean);
}
/** The lining (TRIPO_SLEEVE) inside joint `j`'s trousers ('thighR', 'shinL', ...) on `at`, to its child at `to`. */
function sleeve({ M, mesh }, at, j, to) {
  if (!at || !to || !TRIPO_PARTS[`${j}.pants`]) return;
  const g = sleeveGeometry(partGeometry(`${j}.pants`, TRIPO_PARTS), to);
  if (g) mesh(at, g, M[PANTS_COAT ? 'coat' : 'pants']);
}
const SEAL = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoSeal') === '0');
  } catch {
    return true;
  }
})();

/** The cut without its copies (ADR-tripo-guard-run, round 6; the owner, 2026-12-07: "theres still a lot of clipping, holes,
 *  and random floating pieces around the model. why is the model so messy? did something cause this?"; "the mess of the
 *  model is apparent everywhere regardless of the pose"). The fixed cut (tripo_hero.py 4c) draws a face near a bend on
 *  both joints, the copy 6 mm inside, and the faces along the skirt panels' seams and the hip line on both sides: 884
 *  copied triangles (564 at a limb's bend, 115 held on the hips or chest, 205 along the seams), which left the cut in 448
 *  loose pieces, 385 of them under 20 triangles (the raw model: 126 and 65). Hidden at rest, wherever a joint or the
 *  bending cloak moves a copy off its original it pokes through as a loose shard with its own ink line. Measured on the
 *  posed hero (every piece in world space, welded at 1 mm): 359 loose pieces, 277 of them small, with the copies; 124
 *  and 44 without (40 of those within 5 mm of the body, the rest a strap that hangs from the belt); the shards seen in
 *  six poses from six sides, 4x fewer; the holes seen through him, the same. The joints are filled since round 3
 *  (`TRIPO_JOINT_FILL`), so the copies are left out: `c`, two bits a triangle in tripoParts.js, the copy's kind
 *  (`TRIPO_COPY`). `?tripoClean=0`: every copy drawn, as before; `?tripoClean=all`: every copy left out; a comma list
 *  of kinds: those left out. */
export const TRIPO_COPY = Object.freeze({ bend: 1, hold: 2, seam: 3 });
const CLEAN_DEFAULT = 'all';
const CLEAN_KINDS = (() => {
  let v = CLEAN_DEFAULT;
  try {
    if (typeof location !== 'undefined') v = new URLSearchParams(location.search).get('tripoClean') ?? CLEAN_DEFAULT;
  } catch { /* the default */ }
  if (!TRIPO_FIX || v === '0') return 0;
  const names = v === 'all' ? Object.keys(TRIPO_COPY) : v.split(',');
  return names.reduce((m, n) => m | (TRIPO_COPY[n] ? 1 << TRIPO_COPY[n] : 0), 0);
})();
export const TRIPO_CLEAN = CLEAN_KINDS !== 0;
/** A part of the cut (heroGeo.js partGeometry), the copies of the kinds `?tripoClean` names left out (`c`'s two bits). */
function tripoPart(key, table) {
  const g = partGeometry(key, table), c = CLEAN_KINDS ? table[key]?.c : null;
  if (!c) return seamless(g);
  const b = atob(c), I = g.index.array, keep = [];
  for (let t = 0; t < I.length / 3; t++) {
    const kind = (b.charCodeAt(t >> 2) >> ((t & 3) * 2)) & 3;
    if (!kind || !(CLEAN_KINDS & (1 << kind))) keep.push(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]);
  }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1));
  return seamless(g);
}

/** THE LETTERS' SEAM (ADR-tripo-guard-run, round 7; the owner, 2026-12-07: "the cape still looks like 2 separate parts",
 *  and 2026-12-05: "the cape looks like its cut in 2 for some reason in the middle"). The cutter (tripo_hero.py,
 *  tripo_hand.py) lays the letters' x (aGUV) round each joint's axis, atan2(x, z) x `r` m: from -0.44 to +0.44, the two
 *  ends meeting straight behind the joint. A triangle across that line had one corner at +0.44 and another at -0.44, the
 *  whole grid squeezed into it (measured on the cape's back: the grid 5 - 9 times as dense as on the triangles beside
 *  them), so the letters printed as one solid black stripe: down the middle of the cloak's back from the cape to the hem,
 *  over the hood's crown and up the back of each limb. Here such a triangle's corners on the minus side are carried on
 *  round by a full turn (2 pi r; an indexed part's vertices copied for it), so the letters run on across the line.
 *  `?tripoSeam=0`: the stripe as before. */
export const TRIPO_GUV_R = 0.14;
const SEAM = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoSeam') === '0');
  } catch {
    return true;
  }
})();
/** THE GLOVES SMOOTH (ADR-tripo-glove-smooth; the owner, 2026-12-07: "make the gloves texture smooth instead of the multiple
 *  bands ... it looks like fingers from far away"). The glove part carries a 0 .. 0.84 field in aPart (the ink pass draws
 *  a line wherever the sub-id changes), so its contours printed as rows of lines across the knuckles: fingers. Flat 0: the
 *  outline and the lit relief only. `?gloveSmooth=0`: the bands as before. */
/** The smoothing's passes and its two steps (Taubin: lambda shrinks, mu < -lambda inflates back). */
export const TRIPO_GLOVE_SMOOTH = Object.freeze({ passes: 6, lambda: 0.5, mu: -0.53 });
const GLOVE_SMOOTH = !(() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('gloveSmooth') === '0';
  } catch {
    return false;
  }
})();
function gloveMesh() {
  const g = partGeometry('sword.glove', TRIPO_HAND_PARTS);
  return GLOVE_SMOOTH ? smoothPart(g) : g;
}
// THE WRIST WRAPS SMOOTH TOO (ADR-tripo-glove-smooth; the owner, 2026-12-08: "make the gloves wrist area also smooth instead of
// having the multi rectangle design"). The forearms' cuffs (each `fore*.metal` part: the model's bandage wraps, 774 triangles
// on the sword arm) printed the same rows of lines and wrap ridges the gloves did. `?wrapSmooth=0`: as before.
const WRAP_SMOOTH = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wrapSmooth') === '0');
  } catch {
    return true;
  }
})();
/** A part made smooth (in place, returned): its `aPart` sub-id flat 0 and its welded vertices Taubin-smoothed. */
function smoothPart(g) {
  if (!g.index) return g;
  g.attributes.aPart?.array.fill(0);
  if (g.attributes.aPart) g.attributes.aPart.needsUpdate = true;
  // the knuckle grooves are in the mesh too: Taubin smoothing (a shrink step, then an inflate one) of the welded
  // vertices, so the glove keeps its size and loses the fingers' ridges
  const P = g.attributes.position, I = g.index.array, key = new Map(), id = new Int32Array(P.count);
  const pts = [];
  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 4e4)},${Math.round(P.getY(i) * 4e4)},${Math.round(P.getZ(i) * 4e4)}`;
    let j = key.get(k);
    if (j === undefined) key.set(k, (j = pts.length)), pts.push([P.getX(i), P.getY(i), P.getZ(i)]);
    id[i] = j;
  }
  const nb = pts.map(() => new Set());
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = id[I[t + e]], b = id[I[t + ((e + 1) % 3)]];
    if (a !== b) nb[a].add(b), nb[b].add(a);
  }
  const step = (k) => {
    const out = pts.map((p, i) => {
      const n = nb[i];
      if (!n.size) return p;
      let x = 0, y = 0, z = 0;
      for (const j of n) x += pts[j][0], y += pts[j][1], z += pts[j][2];
      return [p[0] + k * (x / n.size - p[0]), p[1] + k * (y / n.size - p[1]), p[2] + k * (z / n.size - p[2])];
    });
    for (let i = 0; i < pts.length; i++) pts[i] = out[i];
  };
  for (let it = 0; it < TRIPO_GLOVE_SMOOTH.passes; it++) step(TRIPO_GLOVE_SMOOTH.lambda), step(TRIPO_GLOVE_SMOOTH.mu);
  for (let i = 0; i < P.count; i++) P.setXYZ(i, pts[id[i]][0], pts[id[i]][1], pts[id[i]][2]);
  P.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
/** `g` with no triangle across its letters' seam (`period` = a full turn of aGUV x); in place, returned. */
function seamless(g, period = 2 * Math.PI * TRIPO_GUV_R) {
  const U = g?.attributes.aGUV;
  if (!SEAM || !U) return g;
  const half = period / 2, n0 = U.count;
  const span = (a, b, c) => Math.max(a, b, c) - Math.min(a, b, c) > half;
  if (!g.index) {
    for (let t = 0; t + 2 < n0; t += 3) {
      if (!span(U.getX(t), U.getX(t + 1), U.getX(t + 2))) continue;
      for (let e = 0; e < 3; e++) if (U.getX(t + e) < 0) U.setX(t + e, U.getX(t + e) + period);
    }
    U.needsUpdate = true;
    return g;
  }
  const I = new Uint32Array(g.index.array), dup = new Map(), extra = [];
  for (let t = 0; t < I.length; t += 3) {
    if (!span(U.getX(I[t]), U.getX(I[t + 1]), U.getX(I[t + 2]))) continue;
    for (let e = 0; e < 3; e++) {
      const i = I[t + e];
      if (U.getX(i) >= 0) continue;
      let d = dup.get(i);
      if (d === undefined) dup.set(i, (d = n0 + extra.push(i) - 1));
      I[t + e] = d;
    }
  }
  if (!extra.length) return g;
  for (const name of Object.keys(g.attributes)) {
    const A = g.attributes[name], k = A.itemSize, arr = new A.array.constructor((n0 + extra.length) * k);
    arr.set(A.array.subarray(0, n0 * k));
    extra.forEach((i, m) => arr.set(A.array.subarray(i * k, i * k + k), (n0 + m) * k));
    if (name === 'aGUV') for (let m = 0; m < extra.length; m++) arr[(n0 + m) * k] += period;
    g.setAttribute(name, new THREE.BufferAttribute(arr, k, A.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(n0 + extra.length > 65535 ? I : new Uint16Array(I), 1));
  return g;
}

/** The hood on the head joint (the owner, 2026-12-05: "when the character runs it looks like his neck is hunched too
 *  much"). The rig leans him exactly as costume 11 in the run, but costume 11's hood is tall, its peak standing up and
 *  back, and the model's is a low dome sunk in the cowl: the same lean read as a hunch. Lifted `lift` m and tipped back
 *  `tilt` rad about the neck. */
export const TRIPO_HOOD = Object.freeze({ lift: 0.035, back: -0.01, tilt: 0.16 });
/** THE CLEAN HOOD (the owner, 2026-12-08, of the close-up: "the front hood looks like theres a ton of clipping. and the
 *  opening of the hood is way too big on the bottom part ... i put gcdlatest.glb ... for you to use as reference on what
 *  a clean model should look like"). gcd.glb's hood is open from the brow to the collar, with nothing inside: the neck
 *  plug (TRIPO_CORE_UP.neck) filled it, a dark oval that stood out past the rim in front and ran down onto the chest.
 *  gcdlatest.glb's hood is closed below the eyes by a wrapped face mask. `?hood=latest` wears its hood and mask
 *  (tripoHoodParts.js, its head.cloth cut) on the head joint in place of gcd.glb's, without the lift and tip back
 *  TRIPO_HOOD gave the low one; `?hood=0`: gcd.glb's hood as before. */
/** With the closed hood, the neck plug (TRIPO_CORE_UP.neck) `k` x its size, `z` m back and its dome `top` m lower: it
 *  fills the hood's back behind the mask (the sightline under the rim at the nape) and never reaches the face. */
export const TRIPO_HOOD_PLUG = Object.freeze({ k: 0.7, z: -0.04, top: 0.06 });
const HOOD_LOOK = TRIPO_FIX && !TRIPO_MODEL && (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hood') : null;
    return v === '0' ? null : 'latest';
  } catch {
    return 'latest';
  }
})();

// The trousers in the cloak's cloth (the owner, 2026-12-06: "gcd's pants are too black, especially from the back angle.
// have his pants be similar to the cloak grayish color and also texture. the pure blackness is very distracting and
// doesn't flow with the rest of his outfit"; costume 11's twelfth pass did the same, REF11_TINT): the model's trouser
// pieces drawn in `coat`, the cloak's grey letters and fold shade. `?tripoPants=0`: the near-black `pants` before.
const PANTS_COAT = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoPants') === '0');
  } catch {
    return true;
  }
})();
/** Every part of the table on joint key `j` ('chest', 'upperR', ...), hung on `parent` in its material; the cloth (but
 *  the hood's: its inside is the face's shadow) drawn inside too, in the lining. `skip(mat)`: parts left to another. */
// THE BOOTS ON THE GROUND (ADR-tripo-model-clean; the owner, 2026-12-08: "the feet are clipping into the ground as well"). The
// model's boot hangs on the rig's ankle as the model has it (the boot stays flat: tripo_hero.py bone_map), and the model's
// sole sat 3.4 cm under the sole the game plants (the foot joint's `DIM.ankle` above the ground): measured, the boots sank
// 3.5 - 4.4 cm into the floor standing and in the guard, 10 - 12 cm in the lunge and the run. Each boot is lifted so its
// lowest point is the game's sole. `?bootSole=0`: as before.
const BOOT_SOLE = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('bootSole') === '0');
  } catch {
    return true;
  }
})();
function soleOnGround(meshes) {
  let lo = Infinity;
  for (const o of meshes) {
    if (!o.isMesh) continue;
    o.geometry.computeBoundingBox();
    lo = Math.min(lo, o.geometry.boundingBox.min.y + o.position.y);
  }
  const up = -DIM.ankle - lo;
  if (!(up > 0 && up < 0.1)) return;
  // and the sole rocks like the game's own foot (DIM.foot, an ellipsoid the foot planner plants): the boot's flat sole, toe
  // and heel bent up onto an ellipsoid of the boot's own size, so a foot the planner tips on its toe or its edge does not
  // dig its flat corners into the floor (the toe: 4 cm under the game's foot at the tip)
  const bb = new THREE.Box3();
  for (const o of meshes) if (o.isMesh) bb.union(o.geometry.boundingBox);
  const rx = Math.max(-bb.min.x, bb.max.x), cz = (bb.min.z + bb.max.z) / 2, rz = (bb.max.z - bb.min.z) / 2, sole = -DIM.ankle, ry = 0.05;
  const done = new Set();
  for (const o of meshes) {
    if (!o.isMesh) continue;
    o.position.y += up;
    const P = o.geometry.attributes.position;
    if (done.has(P)) continue;
    done.add(P);
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i) + up;
      if (y > sole + ry) continue;
      const q = 1 - (P.getX(i) / rx) ** 2 * 0.5 - ((P.getZ(i) - cz) / rz) ** 2;
      const floor = sole + ry - ry * Math.sqrt(Math.max(0, q));
      if (y < floor) P.setY(i, floor - up);
    }
    P.needsUpdate = true;
    o.geometry.computeBoundingBox();
  }
}

/** The boot's shaft hung on the shin (the model weighted the boot's top and back to the shin) kept above the sole: a
 *  shin piece reaching the ground dug in as the leg leant (ADR-tripo-model-clean). */
function shaftOffSole(meshes, shinLen) {
  const lim = -(shinLen + DIM.ankle) + 0.04;
  const done = new Set();
  for (const o of meshes) {
    if (!o.isMesh) continue;
    const P = o.geometry.attributes.position;
    if (done.has(P)) continue;
    done.add(P);
    let n = 0;
    for (let i = 0; i < P.count; i++) if (P.getY(i) < lim) { P.setY(i, lim); n++; }
    if (n) { P.needsUpdate = true; o.geometry.computeBoundingBox(); }
  }
}

function hang({ M, mesh }, parent, j, skip = null, turn = 0) {
  // (the right arm's sleeve and bracer from the segmented model, `?tripoArm=`: TRIPO_ARM_SEG, tripoHand.js)
  const segArm = TRIPO_ARM_SEG && (j === 'upperR' || j === 'foreR');
  const table = segArm ? TRIPO_ARM_PARTS : HOOD_LOOK && j === 'head' ? TRIPO_HOOD_PARTS : TRIPO_PARTS;
  for (const key of Object.keys(table)) {
    const [joint, mat] = key.split('.');
    if (joint !== j || key === 'handL.metal' || skip?.(mat)) continue;
    // (TRIPO_MODEL_FIST: another model's open sword hand left out, a fist round the grip turned to the forearm instead)
    if (TRIPO_MODEL_FIST && j === 'sword' && mat === 'metal') {
      const fist = mesh(parent, gripGlove(seamless(gloveMesh())), M[STATURE && TRIM ? 'spike' : 'armor']);
      (parent.userData.modelFists ??= []).push(fist);
      continue;
    }
    const g = tripoPart(key, table);
    // the sword hand centred on the grip, then a quarter round it (tripoClip.js GRIP_ROLL, TripoGrip): the model's sword ran
    // along the bottom of its fingers, so the game's grip passed ~5 cm beside the fist (the owner, 2026-12-06: "the right
    // hand is floating on its own"). Its middle (the centre of its cross-section across the grip) goes onto the grip line;
    // `userData.gripAnchor` keeps where the cut's origin (the wrist, where the forearm ends) went, for TripoGrip to set the
    // sword so the wrist stays on the forearm.
    if (turn) {
      const c = gripCentre(g);
      g.translate(-c.x, -c.y, 0).rotateZ(turn);
      parent.userData.gripAnchor = new THREE.Vector3(-c.x, -c.y, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), turn);
    }
    // (TRIPO_HAND: the model's torn glove on the grip left out, the segmented model's own hand round it instead; or
    // costume 11's fist, `?tripoHand=fist`)
    if (HAND !== '0' && j === 'sword' && mat === 'metal') {
      g.dispose();
      if (HAND === 'seg') {
        const { geo, anchor } = tripoSegHand(turn);
        parent.userData.gripAnchor = anchor;
        const glove = mesh(parent, gripGlove(geo), M[STATURE && TRIM ? 'spike' : 'armor']);
        parent.userData.swordGlove = glove; // (TRIPO_WRIST_FILL: the wrist runs into it)
        // (SWAP: in a two-handed hold this glove slides down the grip to the pommel end, tripoClip.js TripoGrip)
        if (SWAP) parent.userData.gripSwap = { s: swapDown(), a: TRIPO_GRIP_ORDER.from, b: TRIPO_GRIP_ORDER.to, glove };
      } else mesh(parent, tripoFist(turn), M[STATURE ? 'spike' : 'armor']);
      continue;
    }
    // (TRIPO_TUCK: the sleeves' two ragged tails, rigid on the upper arm, cut at the elbow)
    if (TUCK && !segArm && mat === 'cloth' && /^upper/.test(joint)) dropBelow(g, -TRIPO_TUCK.sleeve);
    if (WRAP_SMOOTH && mat === 'metal' && /^fore/.test(joint)) smoothPart(g);
    if (STATURE && key === 'pelvis.belt') {
      if (TRIM) dropSide(g, TRIPO_BELT_SIDE);
      g.translate(0, TRIPO_BELT_UP, 0);
    }
    // the boots and the gloves (the forearms' cuffs and the sword hand: the model's metal there) in the silver plate
    const plate = STATURE && mat === 'metal' && /^(foot|shin|fore|sword)/.test(joint) && (TRIM || !/^(fore|sword)/.test(joint));
    mesh(parent, g, M[plate ? 'spike' : mat === 'pants' && PANTS_COAT ? 'coat' : TRIPO_MATS[mat] ?? 'coat']);
    if (TRIPO_FIX && M.lining && ((mat === 'cloth' && (j !== 'head' || SEAL)) || (SEAL && mat === 'pants'))) mesh(parent, g, M.lining);
  }
}

/** The sword hand as costume 11's (the owner, 2026-12-06, of the very close photos: "i see a lot of the cloak clipping
 *  through the hands and the hand seems to be like clipping out and not showing its full hand"). The model's glove on
 *  the grip is one stiff block: its fingers never close round the grip, so close up the hilt ran into the side of it.
 *  Costume 11's hand round the grip (ref11.js gripHand: four fingers, the knuckle row, the back of the hand, the palm,
 *  the thumb over the front) takes its place, in the glove's silver plate, laid out along this rig's forearm: the
 *  model's wrist (tripoClip.js TRIPO_WRIST) with the grip's turn, so the back of the hand runs into the gauntlet.
 *  The grip's anchor (where the wrist meets the grip, TripoGrip) is kept, so the arm meets the hand where it did.
 *  `?tripoHand=fist` (the segmented model's own hand, below, is the default). */
export const TRIPO_FIST = Object.freeze({ k: 1.12 });
/** THE SEGMENTED MODEL'S OWN SWORD HAND (the owner, 2026-12-06, with a picture of gcdsegmentApose.glb's hands: "the right
 *  hand should look like this. its completely broken. are you sure you're using the right hand"). The body is cut from
 *  gcd.glb, whose sword is one mesh with the right hand: cutting the sword out (tripo_hero.py 2) left the glove in shards
 *  round where the blade had been, and costume 11's fist in its place was not his hand. The segmented model's right hand
 *  holds no sword: a gloved fist curled round an empty grip, with its fingers and its thumb. tripo_hand.py lays it in
 *  sword space, the grip through the middle of its curl (tripoHand.js); here it turns round the grip until its forearm
 *  side lies along this rig's forearm (TRIPO_WRIST with the grip's turn, as the fist below), and its fist's middle is the
 *  grip's anchor (where the forearm ends: TripoGrip), as the glove's was, less `up` m along the forearm: standing, the
 *  forearm's cuff ended 2.4 cm short of the hand's wrist; `up` puts the wrist ~1 cm inside it. In the free hand's material, so both gloves
 *  match. `?tripoHand=` 'seg' (default) | 'fist' costume 11's fist (this round's first fix) | '0' the torn glove
 *  (`?tripoFist=0`, the switch before, still reads as '0'). */
export const TRIPO_SEG_HAND = Object.freeze({ up: 0.035 });
const HAND = !TRIPO_FIX ? '0' : (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    const v = q?.get('tripoHand');
    if (v === '0' || v === 'fist' || v === 'seg') return v;
    return q?.get('tripoFist') === '0' ? '0' : 'seg';
  } catch {
    return 'seg';
  }
})();
/** THE RIGHT HAND AT THE BOTTOM OF THE GRIP, THE LEFT ON TOP (the owner, 2026-12-07, of the guard and the heavy: "the right
 *  hand needs to be at the bottom of the sword and the left hand on top ... the right arm is completely missing and its 2
 *  left hands"). Measured on the sword (sword space, blade +z): the sword hand's glove was at the top of the grip, under the
 *  crossguard (middle +0.5 cm, band -5.5 .. +6.2), the left glove under it at the pommel (-11.8, band -17.8 .. -6.0), so from
 *  the front the upper fist was the right and the lower the left. Now, in a two-handed hold, the sword hand slides down the
 *  grip by `swapDown()` (12.3 cm: the glove's band and the gap between the two) to the pommel end, and the left glove takes
 *  the place it left (offGripAt 0); the blade, the joint and every hit stay where the pose keys them (anim.js moves the
 *  wrist target back along the blade by the same amount, TripoGrip draws the glove there). One-handed the hand stays at the
 *  guard. The slide is weighted by the pose's `twoHand`, from `from` to `to` (smoothstep), so the right hand is at the
 *  bottom before the left glove shows on the grip. `?gripOrder=0`: the right hand on top as before. */
export const TRIPO_GRIP_ORDER = Object.freeze({ from: 0, to: 0.7, apart: 0.003 });
const SWAP = HAND === 'seg' && GRIP_PAIR && !TRIPO_MODEL_FIST && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('gripOrder') === '0');
  } catch {
    return true;
  }
})();
/** This rig's forearm direction in sword space (the model's wrist, TRIPO_WRIST, with the grip's turn `turn`). */
function foreInSword(turn) {
  return new THREE.Vector3(0, 1, 0)
    .applyQuaternion(new THREE.Quaternion(...TRIPO_WRIST).normalize().invert())
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), turn)
    .normalize();
}
/** Costume 11's hand round the grip, along this rig's forearm (sword space, the grip's turn `turn` applied). */
function tripoFist(turn) {
  const F = gripHand(TRIPO_FIST.k, foreInSword(turn));
  return mergeGeometries([...F.fingers, F.palm, F.thumb, F.back, ...F.knuckles]);
}
/** The segmented model's hand on the grip, turned round it to this rig's forearm; its anchor (the fist's middle) and the
 *  turn round the grip it was given (`rot`, rad). */
function tripoSegHand(turn) {
  const D = foreInSword(turn);
  // (on the segmented model's own arm the hand's rest turn is the model's (TRIPO_WRIST): it needs only the grip's turn, and
  // it sits where the cut forearm ends, TRIPO_ARM_OVER past the rig's forearm end)
  if (TRIPO_ARM_SEG) {
    return { geo: seamless(gloveMesh()).rotateZ(turn), anchor: D.clone().multiplyScalar(TRIPO_ARM_OVER), rot: turn };
  }
  const a = Math.atan2(D.y, D.x) - Math.atan2(TRIPO_HAND_FORE[1], TRIPO_HAND_FORE[0]);
  const geo = seamless(gloveMesh()).rotateZ(a);
  const anchor = new THREE.Vector3(...TRIPO_HAND_FIST).applyAxisAngle(new THREE.Vector3(0, 0, 1), a).addScaledVector(D, -TRIPO_SEG_HAND.up);
  return { geo, anchor, rot: a };
}

/** A geometry mirrored across its x = 0 plane (a right hand into a left one), its triangles wound back (a mirror turns
 *  each one inside out). */
function mirrorX(g) {
  g.scale(-1, 1, 1);
  const I = g.index;
  if (I) for (let i = 0; i + 2 < I.count; i += 3) { const b = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, b); }
  return g;
}

/** THE GLOVE SHUT ROUND THE GRIP (ADR-tripo-guard-run, round 5; the owner, 2026-12-07, of the heavy charge: "the right
 *  hand clips and it looks like theres 2 left hands holding the sword"). The segmented model's glove (tripoHand.js
 *  'sword.glove') is not a fist: it is a C round an empty grip, the fingers wrapping 225° of it and stopping 135° short of
 *  the heel of the hand (measured on its triangles 1 - 4 cm down the grip, within 3.5 cm of it). From the open side the
 *  grip runs across the palm in front of the hand, and in the charge and the guard that side faces the camera (in the
 *  charge's hold the hands camera looks 8° off the middle of the gap): the grip read as passing through the hand, and the
 *  hand, seen from its open side, as the back of a left one beside the real left glove. So every glove on a grip (the
 *  sword hand, the free hand's fist on the grip, another model's fist: TRIPO_MODEL_FIST) is shut: each point within
 *  `near` m of the grip turns round it away from the back of the hand (the middle of the C), the C's two ends (the
 *  fingertips, the thumb and the heel) carried round until they meet `over` rad past each other; less with distance, none
 *  past `far` (the wrist and the cuff stay where the forearm meets them). Nothing moves along the grip. The gap is found
 *  on the glove's own triangles (gloveGap), so a glove cut again is shut the same way. `?tripoGloveShut=0`: the open C. */
export const TRIPO_GLOVE_SHUT = Object.freeze({ band: [-0.04, -0.01], reach: 0.035, near: 0.035, far: 0.06, over: 16 * (Math.PI / 180) });
const GLOVE_SHUT = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoGloveShut') === '0');
  } catch {
    return true;
  }
})();
const _gv = new THREE.Vector3();
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The widest arc round the grip (the Z axis through the origin) with none of a glove's triangles near it, in its band
 *  down the grip: its middle and its width (rad). (tests/integration/tripohands.mjs measures the drawn gloves with it) */
export function gloveGap(geo) {
  const S = TRIPO_GLOVE_SHUT, P = geo.attributes.position, I = geo.index, N = 72, hit = new Uint8Array(N), a = [0, 0, 0];
  const n = (I ? I.count : P.count) / 3;
  for (let t = 0; t < n; t++) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) {
      _gv.fromBufferAttribute(P, I ? I.getX(3 * t + k) : 3 * t + k);
      cx += _gv.x / 3;
      cy += _gv.y / 3;
      cz += _gv.z / 3;
      a[k] = Math.atan2(_gv.y, _gv.x);
    }
    if (cz < S.band[0] || cz > S.band[1] || Math.hypot(cx, cy) > S.reach) continue;
    const c = Math.atan2(cy, cx);
    let lo = 0, hi = 0;
    for (const ak of a) {
      const d = wrapA(ak - c);
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    if (hi - lo > 2) continue; // (a triangle across the grip: no side of it is known)
    for (let s = Math.floor(((c + lo) / (2 * Math.PI)) * N); s <= Math.ceil(((c + hi) / (2 * Math.PI)) * N); s++) hit[((s % N) + N) % N] = 1;
  }
  let best = 0, at = 0, run = 0;
  for (let i = 0; i < 2 * N; i++) {
    if (hit[i % N]) run = 0;
    else if (++run > best && run <= N) {
      best = run;
      at = i - run + 1;
    }
  }
  return { at: ((at + best / 2) / N) * 2 * Math.PI, wide: (best / N) * 2 * Math.PI };
}
/** A glove round the grip (the Z axis) shut (TRIPO_GLOVE_SHUT), in place; its normals made again. */
function shutGlove(geo) {
  const S = TRIPO_GLOVE_SHUT, { at, wide } = gloveGap(geo);
  if (!(wide > 0.2) || wide >= 2 * Math.PI - 0.2) return geo;
  const spine = at + Math.PI, h = Math.PI - wide / 2, H = Math.PI + S.over / 2, P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    _gv.fromBufferAttribute(P, i);
    const r = Math.hypot(_gv.x, _gv.y), w = 1 - Math.min(1, Math.max(0, (r - S.near) / (S.far - S.near)));
    if (r < 1e-6 || w <= 0) continue;
    const d = wrapA(Math.atan2(_gv.y, _gv.x) - spine), A = Math.abs(d);
    const A2 = A <= h ? (A * H) / h : H + ((A - h) * (Math.PI - H)) / (Math.PI - h);
    const b = spine + Math.sign(d) * (A + (A2 - A) * w);
    P.setXYZ(i, Math.cos(b) * r, Math.sin(b) * r, _gv.z);
  }
  P.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
/** A glove on the grip as the model cut it, shut unless `?tripoGloveShut=0`. */
const gripGlove = (geo) => (GLOVE_SHUT ? shutGlove(geo) : geo);

/** THE FREE HAND A CLOSED FIST (ADR-tripo-guard-run, round 5; the owner, 2026-12-07, of the free hand as round 4's
 *  glove: "its better but make it a closed fist"). The glove holds no grip off it, so its curl round the empty grip read
 *  as a hand round something missing: a 3.8 cm hollow through the middle of the fist. Shut (TRIPO_GLOVE_SHUT) and then
 *  pressed shut: every point within `reach` m of the grip's line drawn in toward it, the hollow (`hollow` m: the
 *  fingers' inner faces) to nothing, so the fingers close into the palm; the knuckles, the back of the hand and the wrist
 *  are left as they are. `?tripoFreeFist=0`: the glove curled round the empty grip (round 4). */
export const TRIPO_FREE_FIST = Object.freeze({ hollow: 0.024, reach: 0.05 });
const FREE_FIST = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoFreeFist') === '0');
  } catch {
    return true;
  }
})();
/** A glove's hollow round the grip (the Z axis) pressed shut, in place; its normals made again. */
function pressFist(geo) {
  const { hollow, reach } = TRIPO_FREE_FIST, P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    _gv.fromBufferAttribute(P, i);
    const r = Math.hypot(_gv.x, _gv.y);
    if (r < 1e-6 || r >= reach) continue;
    const k = Math.max(0, r - hollow) * (reach / (reach - hollow)) / r;
    P.setXYZ(i, _gv.x * k, _gv.y * k, _gv.z);
  }
  P.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** THE FREE HAND AS HIS OWN GLOVE (ADR-tripo-guard-run; the owner, 2026-12-07: "in neutral the hand looks all bugged").
 *  The free (left) hand was each model's own open hand (`handL.metal`, swapped into the shared free hand's open shape): on
 *  gcd.glb a torn glove, measured in the standing idle as 316 triangles of flat plates, 7 loose shards floating at the
 *  cuff (10 triangles, ~6 cm each, joined to nothing) and 6 % sliver triangles at the torn fingertips (the sword hand's
 *  glove: 1 %), a make unlike the glove on the sword. And when the pose asks for the sword fingers (hs) the shared bare
 *  stock hand showed instead. Now every Tripo model's free hand is the segmented model's gloved hand (tripoHand.js
 *  'sword.glove', the sword hand's own, as on the grip: TRIPO_OFF_FIST) mirrored into a left one, laid on the left wrist as
 *  the right glove lies on the right forearm at rest (TRIPO_WRIST with the grip's turn undone), its own wrist (the glove's
 *  bone head, TRIPO_HAND_WRIST) on the forearm's line `below` m under the rig's wrist joint, so it bends where a wrist
 *  bends and ~15 cm of it shows below gcd.glb's cuff (the sword hand: 15.7 cm). The open and the sword-finger shapes both
 *  wear it: a loose fist, curled as round a grip. Since ADR-tripo-no-stock-hands it is the only free hand a Tripo hero
 *  has (no `?tripoFreeHand=0` any more: that switch brought back the torn plates and, in the sword fingers, the stock
 *  bare hand). */
export const TRIPO_FREE_GLOVE = Object.freeze({ below: 0.015 });
/** The free hand's glove in sword space (the grip's line on +Z through the origin): shut round that line and pressed shut
 *  (TRIPO_FREE_FIST), as freeGloveGeometry lays it on the wrist. (tests/integration/tripohands.mjs measures it here.) */
export function freeGloveFist(turn = tripoGripRoll()) {
  const S = tripoSegHand(turn);
  if (FREE_FIST) pressFist(shutGlove(S.geo));
  return S;
}
/** The free hand's glove in the left wrist's space (origin: the wrist joint; the forearm runs up +Y). */
function freeGloveGeometry() {
  const turn = tripoGripRoll();
  const { geo, anchor, rot } = freeGloveFist(turn);
  // sword space → the forearm's, at rest (TripoGrip: the sword at TRIPO_WRIST · Rz(-turn) in the forearm)
  const Q = new THREE.Quaternion(...TRIPO_WRIST).normalize().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -turn));
  geo.translate(-anchor.x, -anchor.y, -anchor.z).applyQuaternion(Q);
  const W = new THREE.Vector3(...TRIPO_HAND_WRIST).applyAxisAngle(new THREE.Vector3(0, 0, 1), rot).sub(anchor).applyQuaternion(Q);
  mirrorX(geo);
  return geo.translate(W.x, -TRIPO_FREE_GLOVE.below - W.y, -W.z);
}

/** The belt, raised `TRIPO_BELT_UP` m (the owner, 2026-12-05: "make the belt a little bit more up to match the old model
 *  look"), and the boots in costume 11's silver plate (`spike`, its colour in TRIPO_TINT: "make the new model boots have
 *  the same white color"); both with `?tripoFix=1`. */
export const TRIPO_BELT_UP = 0.045;
/** The belt's pouch at his right hip, left out (the owner, 2026-12-05, of the run to the right: "it looks like the belt
 *  or something is distracting and off during the run. have it not show"): 44 triangles of the belt more than this far
 *  (m) from the middle, rigid on the pelvis while the cape round it bends, so it stuck out of the cape in the run. */
export const TRIPO_BELT_SIDE = 0.25;
/** The centre of a sword hand's cross-section across the grip (its vertices within 5 cm of the grip centre along the
 *  blade, sword space: blade +Z), {x, y}. */
function gripCentre(g) {
  const P = g.attributes.position;
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < P.count; i++) {
    if (Math.abs(P.getZ(i)) > 0.05) continue;
    x += P.getX(i);
    y += P.getY(i);
    n++;
  }
  return n ? { x: x / n, y: y / n } : { x: 0, y: 0 };
}
/** Leaves out every triangle of indexed geometry `g` whose centre is lower than `y` (its joint's space). */
function dropBelow(g, y) {
  const P = g.attributes.position.array, I = g.index.array, keep = [];
  for (let t = 0; t < I.length; t += 3) {
    if ((P[I[t] * 3 + 1] + P[I[t + 1] * 3 + 1] + P[I[t + 2] * 3 + 1]) / 3 >= y) keep.push(I[t], I[t + 1], I[t + 2]);
  }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1));
  g.computeBoundingSphere();
}
/** Leaves out every triangle of indexed geometry `g` whose centre is more than `x` m from the middle (|x|). */
function dropSide(g, x) {
  const P = g.attributes.position.array, I = g.index.array, keep = [];
  for (let t = 0; t < I.length; t += 3) {
    const cx = (P[I[t] * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3;
    if (Math.abs(cx) <= x) keep.push(I[t], I[t + 1], I[t + 2]);
  }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1));
  g.computeBoundingSphere();
}
// (`?tripoStature=0`: the belt and the boots as before; the thicker build is in the cut, tripo_hero.py WIDE)
const STATURE = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoStature') === '0');
  } catch {
    return true;
  }
})();
// (`?tripoTrim=0`: the pouch shown and the gloves dark again, as before the owner's note of 2026-12-05)
const TRIM = STATURE && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoTrim') === '0');
  } catch {
    return true;
  }
})();
// The cloak's fold shade softer (the same note as the trousers, PANTS_COAT: "too black, especially from the back
// angle"): the model's painted texture is darkest down the middle of the cloak's back, and that tone is its fold field
// (aPart), so the coat's fold shade (`sub`, 0.72) printed the crease as a black band from the shoulders to the hem, read
// from behind as black trousers between the cloak's halves. At TRIPO_COAT_SUB the crease is a shadow, not a hole; the
// drawn fold lines are unchanged. `?tripoCrease=0`: the shade as before.
export const TRIPO_COAT_SUB = 0.3;
const CREASE_SOFT = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoCrease') === '0');
  } catch {
    return true;
  }
})();
/** Its colours (model.js tintHero): the boots' plate and its lines as costume 11's; the cloak's softer fold shade. */
export const TRIPO_TINT = STATURE || CREASE_SOFT ? Object.freeze({
  ...(STATURE ? { spike: REF11_TINT.spike, bevel: REF11_TINT.bevel } : {}),
  ...(CREASE_SOFT ? { coat: { sub: TRIPO_COAT_SUB } } : {}),
}) : null;

/** How the skirt panels follow the thighs (anim.js), for the skirt cloth that no joint of costume 11's is near (below):
 *  the front halves all of their thigh's forward swing and half of a backward one; the back panel all of the
 *  furthest-back thigh's swing and 0.6 of a forward one. */
const SKIRTS = {
  skirtR: { legs: ['R'], fwd: 1.0, back: 0.5, side: 0.8 },
  skirtL: { legs: ['L'], fwd: 1.0, back: 0.5, side: 0.8 },
  skirtB: { legs: ['R', 'L'], fwd: 0.6, back: 1.0, side: 0.5 },
};

// ---------------------------------------------------------------- the cloth on costume 11's joints
// The owner, 2026-12-05: "the cloak at the bottom is stuck ... try to get the same animation from the original to the
// new model for the cloak". Costume 11's cloak (hangSheet sheets on the chest, their torn points, the sections under
// them, the shoulder cape that follows the arms) and its skirts (panelSkirt, the coat springs) are built on this
// skeleton as they are, their joints kept (the animator springs them exactly as costume 11's), their own meshes not
// hung. Each triangle of the model's cloth goes to the joint of the nearest piece of costume 11's moving cloth of its
// kind: its weights, taken from the original. The kind by where it is (the model's mesh is ~1,400 loose pieces, so not by
// piece): behind his back and legs, the long cloak (all of it, to the hem: nearest to a skirt panel, the cloak's lower
// half had stayed hanging while its top flew); over the shoulders, the shoulder cape (within `reach`); in front below
// the hips, the skirts (within `reach`). Where two joints of a kind meet (the second nearest within `seam` of the
// nearest) it is drawn on both, the copy `inset` inside, so the cloth overlaps where they part instead of opening. What
// none is near (the torso's front, the cowl's top) stays on its own joint.
const BORROW = Object.freeze({
  items: ['ref11.skirt', 'ref11.cloak'], reach: 0.16, seam: 0.025, inset: 0.004, stride: 2,
  backZ: 0.02, // behind this (m, root space: + = forward) the cloak's
  capeY: 1.3, capeX: 0.12, // above this and this far out to a side, the shoulder cape's
  hipY: 0.98, // below this in front, the skirts'
  sheetSeam: 0.06, // (the cloak's sheets part wider in a run than the skirts: their overlap wider)
  underY: 1.15, // a sheet of costume 11's that hangs from below this (root space) is a section under the cloak
});
/** The kind of costume 11's cloth a triangle of the model's at (x, y, z) (root space, rest) takes its joint from. */
/** `?tripoCape=0`: the cloak as it was hung before (on the sections under it and the torn tips too, the narrow overlap):
 *  the cut down the middle, kept to compare. */
const CAPE_BEFORE = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoCape') === '0';
  } catch {
    return false;
  }
})();
/** The shoulder cape on less of the arm's lift (ADR-tripo-guard-run, round 9). The owner, 2026-12-07: "during the guard
 *  or heavy charge pose, the upper part of the cloak bends a bit and makes the cloak look a bit weird and makes it kinda
 *  look like 2 pieces subtly". Costume 11's shoulder cape follows 0.8 of each arm's swing (ref11.js CAPE_ARMS.k), and the
 *  model's cloak over the shoulders took those joints while its back hung on the cloak's sheets: with the arms raised
 *  (the guard's blade across his face, the heavy's two-handed lift) the shoulders rose off the back and the cloth
 *  stretched along one line across his shoulder blades. Here the cape's joints follow `k` of what costume 11's did.
 *  `?tripoCapeArm=0`: as before (all of it); `=<k>` (0 .. 1) to tune. */
export const TRIPO_CAPE_ARM = Object.freeze({ k: 0.4 });
const CAPE_ARM = TRIPO_FIX ? (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tripoCapeArm') : null;
    if (v === '0') return 1;
    const x = Number(v);
    return v !== null && x > 0 && x <= 1 ? x : TRIPO_CAPE_ARM.k;
  } catch {
    return TRIPO_CAPE_ARM.k;
  }
})() : 1;
const kindAt = (x, y, z) => (y > BORROW.capeY && Math.abs(x) > BORROW.capeX ? 'cape' : z < BORROW.backZ && y < 1.5 ? 'sheet' : y < BORROW.hipY ? 'coat' : null);

function borrowCloth(ctx, homes) {
  const { root, mesh, M } = ctx;
  // 1. costume 11's cloth on this skeleton: its joints hung, its meshes only read (where each joint's cloth is)
  const seen = [];
  const read = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    seen.push({ parent, m });
    return m;
  };
  const out = { coat: [], streamers: [], follows: [] };
  for (const id of BORROW.items) {
    const it = REF11_ITEMS.find((i) => i.id === id);
    const h = it?.build({ ...ctx, mesh: read });
    if (h?.coat) out.coat.push(...h.coat);
    if (h?.streamers) out.streamers.push(...h.streamers);
    if (h?.follows) out.follows.push(...h.follows);
  }
  // (its clasp joint: player.js finds the clasp by name for a glint, and this cloak has no clasp)
  root.traverse((o) => {
    if (o.name === 'clasp') o.name = '';
  });
  // the joints that move on their own, by kind: under a coat panel's anchor, a sheet's root, a joint that follows an arm
  const tops = new Map();
  for (const c of out.coat) tops.set(c.anchor, 'coat');
  for (const f of out.follows) {
    tops.set(f.joint, 'cape');
    if (CAPE_ARM !== 1 && typeof f.k === 'number') f.k *= CAPE_ARM; // (TRIPO_CAPE_ARM; costume 11's own objects are new each build)
  }
  // (the outer sheets only: costume 11's sections under them hang from the waist, one just either side of his spine, and
  // the model's cloak is one layer: on them its back opened down the middle as the two swung apart; the owner,
  // 2026-12-05: "the cape looks like its cut in 2 for some reason in the middle". They still swing, unseen.)
  root.updateMatrixWorld(true);
  const _top = new THREE.Vector3(), _rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  // (each sheet's chain: its two segments and their bends, never its torn points: costume 11's cloak ends in ten loose
  // tips across its hem, each swinging on its own, and the model's cloak is one sheet to below the knees; hung on the
  // tips, its lower half parted wherever two tips swung apart: the same cut down the middle)
  const chain = new Set();
  for (const st of out.streamers) {
    if (_top.setFromMatrixPosition(st.segs[0].matrixWorld).applyMatrix4(_rootInv).y < BORROW.underY && !CAPE_BEFORE) continue;
    // (TRIPO_RUN: the cloak's lower half trails and lifts less in a run; new arrays, costume 11's own are shared)
    if (RUN_LOW) {
      const R = RUN_LOW === 'a' ? TRIPO_RUN_A : TRIPO_RUN;
      if (st.lagS) st.lagS = [st.lagS[0] * R.lag0, st.lagS[1] * R.lagS];
      if (st.runFlap) st.runFlap = [st.runFlap[0] * R.flap, st.runFlap[1]];
      if (st.wave) st.wave = { ...st.wave, lift: [st.wave.lift[0], st.wave.lift[1] * R.air] };
      if (st.capeBend) st.capeBend = { ...st.capeBend, air: [st.capeBend.air[0], st.capeBend.air[1] * R.air] };
      if (R.wob && WAVE_ON) st.wob = (st.wob ?? 1) * R.wob;
    }
    tops.set(st.segs[0].parent ?? st.segs[0], 'sheet');
    for (const j of [...st.segs, ...(st.mids ?? [])]) chain.add(j);
  }
  const onChain = (j) => {
    for (let q = j; q && q !== root; q = q.parent) if (chain.has(q)) return q;
    return j;
  };
  const kindOf = (j) => {
    for (let q = j; q && q !== root; q = q.parent) if (tops.has(q)) return tops.get(q);
    return null;
  };
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = (o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  // their vertices in the root's space at rest, each with its joint
  const SP = [], SJ = [], joints = [];
  const BY = { sheet: [], cape: [], coat: [] }; // each kind's points
  const jIndex = new Map();
  const v = new THREE.Vector3();
  for (const { parent, m } of seen) {
    const kd = kindOf(parent);
    if (!kd) continue;
    m.updateMatrix();
    const W = rel(parent).multiply(m.matrix);
    const jt = kd === 'sheet' && !CAPE_BEFORE ? onChain(parent) : parent;
    let k = jIndex.get(jt);
    if (k === undefined) jIndex.set(jt, (k = joints.push(jt) - 1));
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i += BORROW.stride) {
      v.fromBufferAttribute(a, i).applyMatrix4(W);
      BY[kd].push(SJ.length);
      SP.push(v.x, v.y, v.z);
      SJ.push(k);
    }
    m.geometry.dispose();
  }
  if (BEND) return bendCloth(ctx, homes, { SP, SJ, joints, BY, rel, out });
  // 2. the model's cloth, triangle by triangle, to a joint of costume 11's (or its own home)
  const bins = new Map(); // joint -> { parent, mats: Map(mat -> {p, n, uv, k}) }
  const binOf = (parent, mat) => {
    let b = bins.get(parent);
    if (!b) bins.set(parent, (b = new Map()));
    let s = b.get(mat);
    if (!s) b.set(mat, (s = { p: [], n: [], uv: [], k: [] }));
    return s;
  };
  const c = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  for (const [j, home] of Object.entries(homes)) {
    for (const key of Object.keys(TRIPO_PARTS)) {
      const [pj, mat] = key.split('.');
      if (pj !== j || mat !== 'cloth') continue;
      const g = tripoPart(key, TRIPO_PARTS);
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.aGUV, K = g.attributes.aPart, I = g.index.array;
      const W = rel(home);
      const inv2 = new Map(); // target joint -> its rest matrix inverse (root -> joint)
      const toJ = (t) => {
        let m = inv2.get(t);
        if (!m) inv2.set(t, (m = rel(t).invert()));
        return m;
      };
      for (let t = 0; t < I.length; t += 3) {
        c.set(0, 0, 0);
        for (let e = 0; e < 3; e++) c.add(v.fromBufferAttribute(P, I[t + e]).applyMatrix4(W));
        c.multiplyScalar(1 / 3);
        // the nearest of costume 11's moving cloth of its kind, and the nearest on another joint
        const kd = kindAt(c.x, c.y, c.z);
        const pts = kd ? BY[kd] : [];
        let d1 = Infinity, j1 = -1, d2 = Infinity, j2 = -1;
        for (const s of pts) {
          const dx = SP[s * 3] - c.x, dy = SP[s * 3 + 1] - c.y, dz = SP[s * 3 + 2] - c.z;
          const d = dx * dx + dy * dy + dz * dz;
          if (d >= d2) continue;
          const js = SJ[s];
          if (d < d1) {
            if (js !== j1) (d2 = d1), (j2 = j1);
            (d1 = d), (j1 = js);
          } else if (js !== j1) (d2 = d), (j2 = js);
        }
        d1 = Math.sqrt(d1);
        d2 = Math.sqrt(d2);
        const targets = [];
        if (j1 >= 0 && (kd === 'sheet' || d1 < BORROW.reach)) {
          targets.push([joints[j1], 0]);
          if (j2 >= 0 && d2 - d1 < (kd === 'sheet' && !CAPE_BEFORE ? BORROW.sheetSeam : BORROW.seam)) targets.push([joints[j2], BORROW.inset]);
        } else targets.push([home, 0]);
        for (const [tj, inset] of targets) {
          const Mt = tj === home ? null : toJ(tj).clone().multiply(W);
          nm.getNormalMatrix(Mt ?? new THREE.Matrix4());
          const s = binOf(tj, mat);
          for (let e = 0; e < 3; e++) {
            const i = I[t + e];
            q.fromBufferAttribute(P, i);
            nn.fromBufferAttribute(N, i);
            if (inset) q.addScaledVector(nn, -inset);
            if (Mt) {
              q.applyMatrix4(Mt);
              nn.applyMatrix3(nm).normalize();
            }
            s.p.push(q.x, q.y, q.z);
            s.n.push(nn.x, nn.y, nn.z);
            s.uv.push(U.getX(i), U.getY(i));
            s.k.push(K.getX(i));
          }
        }
      }
      g.dispose();
    }
  }
  // 3. one mesh per joint and material (and its lining)
  for (const [parent, b] of bins) {
    for (const [mat, s] of b) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3));
      g.setAttribute('aGUV', new THREE.Float32BufferAttribute(s.uv, 2));
      g.setAttribute('aPart', new THREE.Float32BufferAttribute(s.k, 1));
      g.computeBoundingSphere();
      mesh(parent, g, M[TRIPO_MATS[mat] ?? 'coat']);
      if (M.lining) mesh(parent, g, M.lining);
    }
  }
  return out;
}

/** `?tripoBend=0`: the cloth cut into rigid pieces, one per joint (before the owner's "theres still like a hole in the
 *  cape", 2026-12-05): wherever two neighbours swung apart, a hole opened. */
const BEND = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoBend') === '0');
  } catch {
    return true;
  }
})();

/** The cloth at his hips drawn back behind the arms (the owner, 2026-12-06, of the very close photos: "i see a lot of
 *  the cloak clipping through the hands and the hand seems to be like clipping out and not showing its full hand"). The
 *  model's coat flares out at the hips to 0.40 m either side, and the arms hang at 0.26: standing, its side hung outside
 *  the forearm and over the fist, so from the side the hand showed through it in pieces. Here, beside the arms (out
 *  past `x` m, fading in over `xIn`), between `y` m (root space, rest; faded over `fade`), the cloth in front of the
 *  forearm's back (`back`: z at the hand's height y[0] and the elbow's y[1], m, + = forward) is drawn back behind it,
 *  its depth squeezed into the `room` m from `from` to that line, so its layers keep their order. A cloak thrown back
 *  off the sword arm. And the sleeves' two ragged tails (rigid on the upper arm, they hung ~35 cm past the elbow, across
 *  the forearm and the fist whatever the arm did) cut `sleeve` m below the shoulder, 5 cm past the elbow: 3 of 314
 *  triangles. `?tripoTuck=0`: the coat and the sleeves as the model has them. */
export const TRIPO_TUCK = Object.freeze({ x: 0.17, xIn: 0.07, y: [0.68, 1.22], fade: 0.08, back: [-0.01, -0.12], from: -0.24, sleeve: 0.33 });
const TUCK = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoTuck') === '0');
  } catch {
    return true;
  }
})();
/** The tucked cloth weighted where it is drawn (the owner, 2026-12-08, on the heavy: "parts of the cloak is hanging mid
 *  air on the right side during the attack"). TRIPO_TUCK draws the coat beside the arms back behind them, but each point
 *  kept the weights of where it was: in front of the hip, past every joint of costume 11's within reach, so the skirt
 *  hinge that follows the thigh. Drawn behind the arm, inside the cloak's side, those scraps went with the thigh: in the
 *  charge's wide stance the cloak's side swung back and they hung alone in the air beside his right hip. Weighted where
 *  they are drawn, they are the cloak's side and move with it. `?tuckWeights=0`: the weights from before the tuck. */
const TUCK_WEIGHTS = TUCK && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tuckWeights') === '0');
  } catch {
    return true;
  }
})();
const smooth01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** `out` = rest point `v` tucked behind the arms (TRIPO_TUCK). */
function tuck(v, out) {
  const T = TRIPO_TUCK;
  out.copy(v);
  const w = smooth01(T.x, T.x + T.xIn, Math.abs(v.x)) * smooth01(T.y[0] - T.fade, T.y[0], v.y) * (1 - smooth01(T.y[1], T.y[1] + T.fade, v.y));
  if (w <= 0 || v.z <= T.from) return out;
  // the forearm's back at this height: from the hand's (low) to the elbow's (high)
  const zb = T.back[0] + (T.back[1] - T.back[0]) * smooth01(0.94, 1.18, v.y);
  if (zb <= T.from) return out;
  // its depth from `from` forward (the deepest a hip's cloth reaches, ~0.16) squeezed in behind zb
  const z = T.from + ((v.z - T.from) / (0.16 - T.from)) * (zb - T.from);
  out.z = v.z + (Math.min(v.z, z) - v.z) * w;
  return out;
}

/** How the bending cloth blends: each point on its `k` nearest of costume 11's cloth joints of its kind, weighted
 *  1 / (d² + soft²) (d: from the point to the nearest of that joint's cloth, m); where its nearest is farther than
 *  BORROW.reach (the cape's and the skirts' kinds: the sheet's reaches everywhere behind him) it fades over `fade` of
 *  the reach onto the body (chest, spine, pelvis, blended by height) or its skirt hinge. */
const BEND_W = Object.freeze({ k: 3, soft: 0.04, fade: 0.4 });

/** The cloak shorter (the owner, 2026-12-06: "make the coat a little shorter so the character's feet isn't completely
 *  hidden from the back view"): the model's cloth hung to the grass behind him (its hem ~4 cm up, the torn tips to the
 *  ground), over his boots from the game camera. Below `from` m (root space, rest; above the knee, 0.47) the cloth is
 *  drawn up to `k` of its length, so the hem keeps its torn shape and ends ~23 cm up, the tips ~10 cm: the boots show
 *  under it. `?tripoHem=0`: the length before. */
export const TRIPO_HEM = Object.freeze({ from: 0.6, k: 0.66 });
const HEM = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoHem') === '0');
  } catch {
    return true;
  }
})();

/** The cloak's trail in a run (the owner, 2026-12-06: "the bottom half of the cloak floats too high during a run. lower
 *  the angle a bit so its not so floaty"; then, of the straight run up the screen, "Yes, but lower still", twice, the
 *  second time "and more natural realistic like cloak waving movement"). Costume 11's springs (REF11_RUN `fit`: the
 *  halves' trail `lagS` [0.22, 0.85], the hem's lift and drop `runFlap` 0.25 rad, the run's air on the bends
 *  `capeBend.air` and the lift `wave.lift`) carried the model's long cloak out behind him near level. Here the upper
 *  half trails `lag0` x as far, the lower `lagS` x, the hem lifts `flap` x as much and the run's air is `air` x
 *  (standing the same), and the sheets sway sideways `wob` x (the stride's swing, anim.js `wob`: the hem waves from side
 *  to side instead of standing out). Measured in a straight run at 4.6 m/s (`life=off`), the back hem's lift above its
 *  standing drape: costume 11's springs ~40°, the first cut ~28°, the second (`?tripoRun=a`) ~9°, this ~2-5°, its side
 *  sway ±12 cm → ±26 cm (`?tripoWave=0`: without it). The sections under the cloak (unseen) keep theirs.
 *  `?tripoRun=0`: costume 11's. */
export const TRIPO_RUN = Object.freeze({ lag0: 0.15, lagS: 0.12, flap: 0.15, air: 0.3, wob: 1.25 });
/** `?tripoRun=a`: the second cut, shown 2026-12-06 ("lower still"). */
export const TRIPO_RUN_A = Object.freeze({ lag0: 0.4, lagS: 0.35, flap: 0.25, air: 0.5, wob: 0 });
const RUN_LOW = (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tripoRun') : null;
    return v === '0' ? false : v === 'a' ? 'a' : true;
  } catch {
    return true;
  }
})();
const WAVE_ON = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoWave') === '0');
  } catch {
    return true;
  }
})();

// The unindexed coat repeats thousands of identical corners. Share just the
// skinning calculation, before leg contact and the individual seam corrections.
// Compare all four inputs exactly. A crease can share a point but have two normals.
function skinCorners(rest, restN, idx, wts) {
  const count = rest.length / 3;
  const source = new Uint32Array(count);
  const byPoint = new Map();
  const same = (a, i, j, width) => {
    for (let k = 0; k < width; k++) if (!Object.is(a[i * width + k], a[j * width + k])) return false;
    return true;
  };
  const bits = new Uint32Array(rest.buffer, rest.byteOffset, rest.length);
  for (let i = 0; i < count; i++) {
    const k = i * 3;
    // Use a numeric bucket only to find a candidate. A collision costs an
    // extra transform and can never make two different inputs share one.
    const key = Math.imul(bits[k], 73856093) ^ Math.imul(bits[k + 1], 19349663) ^ bits[k + 2];
    const j = byPoint.get(key);
    if (j !== undefined && same(rest, i, j, 3) && same(restN, i, j, 3) && same(idx, i, j, 4) && same(wts, i, j, 4)) {
      source[i] = j;
    } else {
      byPoint.set(key, i);
      source[i] = i;
    }
  }
  return { rest, restN, idx, wts, source };
}

/** THE CLOTH THAT BENDS (the owner, 2026-12-05: "theres still like a hole in the cape. i dont understand since the new
 *  tripo 3d model is 1 full cape"; "build it"). The model's mesh is ~1,300 loose pieces that only stay together because
 *  its rig bends every point smoothly between bones; cut into rigid pieces, one per joint, they parted wherever two
 *  joints swung apart. So the cloth is skinned instead, on the CPU (the glyph shaders do not skin): one mesh on the root,
 *  every point a blend of up to `k` joints' moves by where it is (never by which piece it is in, so two pieces' corners
 *  that meet at rest move as one), recomputed each frame after the cloth's springs (anim.js update: rig.skins). */
class TripoSkin {
  constructor(root, geo, rest, restN, idx, wts, joints, binv) {
    Object.assign(this, { root, geo, rest, restN, idx, wts, joints, binv });
    this.S = new Float32Array(joints.length * 12);
    this._ri = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
  }

  update() {
    const { root, joints, binv, S, rest, restN, idx, wts } = this;
    // The displayed coat inherits this skin, then fits its own ties and
    // weights. Build a separate map on first use of those new bind arrays.
    const plan = this.corners;
    if (!plan || plan.rest !== rest || plan.restN !== restN || plan.idx !== idx || plan.wts !== wts)
      this.corners = skinCorners(rest, restN, idx, wts);
    const source = this.corners.source;
    this._ri.copy(root.matrixWorld).invert();
    for (let j = 0; j < joints.length; j++) {
      const e = this._m.multiplyMatrices(this._ri, joints[j].matrixWorld).multiply(binv[j]).elements;
      const o = j * 12;
      // (row-major 3x4: x' = S0 x + S1 y + S2 z + S3)
      S[o] = e[0]; S[o + 1] = e[4]; S[o + 2] = e[8]; S[o + 3] = e[12];
      S[o + 4] = e[1]; S[o + 5] = e[5]; S[o + 6] = e[9]; S[o + 7] = e[13];
      S[o + 8] = e[2]; S[o + 9] = e[6]; S[o + 10] = e[10]; S[o + 11] = e[14];
    }
    const P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array;
    for (let i = 0, n = rest.length / 3; i < n; i++) {
      const j = source[i];
      if (j !== i) {
        const a = i * 3, b = j * 3;
        P[a] = P[b]; P[a + 1] = P[b + 1]; P[a + 2] = P[b + 2];
        N[a] = N[b]; N[a + 1] = N[b + 1]; N[a + 2] = N[b + 2];
        continue;
      }
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      const nx = restN[i * 3], ny = restN[i * 3 + 1], nz = restN[i * 3 + 2];
      let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
      for (let k = 0; k < 4; k++) {
        const w = wts[i * 4 + k];
        if (w === 0) continue;
        const o = idx[i * 4 + k] * 12;
        px += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]);
        py += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]);
        pz += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
        qx += w * (S[o] * nx + S[o + 1] * ny + S[o + 2] * nz);
        qy += w * (S[o + 4] * nx + S[o + 5] * ny + S[o + 6] * nz);
        qz += w * (S[o + 8] * nx + S[o + 9] * ny + S[o + 10] * nz);
      }
      if (!(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz))) continue; // (never a NaN on screen)
      P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz;
      // (not Math.hypot: with three numbers it makes garbage on every call, and this runs for every point, every frame)
      const l = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
      N[i * 3] = qx / l; N[i * 3 + 1] = qy / l; N[i * 3 + 2] = qz / l;
    }
    this.cloth?.lay(P, N, S); // (the drawn cloak as cloth: motion/cloak.js)
    if (this.push) this._push(P);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }

  /** TRIPO_PUSH: every point no nearer a leg's cloth than its floor, pushed straight out from the leg's axis. Each
   *  place once (the cloth's corners stand three to a place, moved alike), only those that can reach the leg, then the
   *  pushed ones once more (one pushed out of a thigh may land in the other where the thighs meet), then copied to the
   *  corners that share their place. */
  _push(P) {
    const { legs, rep, hit, list } = this.push;
    let n = 0;
    for (const leg of legs) n = this._out(leg, P, leg.ids, leg.ids.length, list, n, hit);
    const m = n;
    for (const leg of legs) this._out(leg, P, list, m, null, 0, null);
    for (let k = 0; k < m; k++) hit[list[k]] = 0;
    if (!m) return;
    for (let i = 0, c = rep.length; i < c; i++) {
      const r = rep[i];
      if (r === i) continue;
      P[i * 3] = P[r * 3]; P[i * 3 + 1] = P[r * 3 + 1]; P[i * 3 + 2] = P[r * 3 + 2];
    }
  }

  /** One leg against the points `ids[0..count)`; a pushed one is listed once in `list` from `n` (when given). */
  _out(leg, P, ids, count, list, n, hit) {
    const L = this._m.multiplyMatrices(this._ri, leg.joint.matrixWorld), e = L.elements;
    // (the joint's frame is rigid: its inverse is the transpose of its turn)
    const tx = e[12], ty = e[13], tz = e[14], F = leg.floor, q = _q3;
    // (the cheap tests first: along the leg, then how far from its axis, in root space)
    const ax = e[0] * leg.ax.x + e[4] * leg.ax.y + e[8] * leg.ax.z;
    const ay = e[1] * leg.ax.x + e[5] * leg.ax.y + e[9] * leg.ax.z;
    const az = e[2] * leg.ax.x + e[6] * leg.ax.y + e[10] * leg.ax.z;
    const lo = leg.k0 * leg.len, hi = leg.k1 * leg.len, far = (leg.rMax + TRIPO_PUSH.reach) ** 2;
    for (let t = 0; t < count; t++) {
      const i = ids[t];
      const dx = P[i * 3] - tx, dy = P[i * 3 + 1] - ty, dz = P[i * 3 + 2] - tz;
      const al = dx * ax + dy * ay + dz * az;
      if (al < lo || al > hi || dx * dx + dy * dy + dz * dz - al * al > far) continue;
      q.x = e[0] * dx + e[1] * dy + e[2] * dz;
      q.y = e[4] * dx + e[5] * dy + e[6] * dz;
      q.z = e[8] * dx + e[9] * dy + e[10] * dz;
      if (!clearance(leg, q) || leg._c >= F[i] - 1e-4) continue;
      // out along the radial by the shortfall, back into the root's space
      const k = (F[i] - leg._c) / leg._d;
      q.x += leg._rx * k; q.y += leg._ry * k; q.z += leg._rz * k;
      P[i * 3] = e[0] * q.x + e[4] * q.y + e[8] * q.z + tx;
      P[i * 3 + 1] = e[1] * q.x + e[5] * q.y + e[9] * q.z + ty;
      P[i * 3 + 2] = e[2] * q.x + e[6] * q.y + e[10] * q.z + tz;
      if (list && !hit[i]) { hit[i] = 1; list[n++] = i; }
    }
    return n;
  }
}
const _q3 = new THREE.Vector3();

/** THE CLOTH KEPT OUT OF THE LEGS (ADR-tripo-guard-run, round 8; the owner, 2026-12-07: "i'm still seeing a lot of
 *  clipping, is that fixable?"). The coat bends on costume 11's skirt and cloak joints and the legs are rigid pieces, so
 *  as a thigh swings forward or out (the charge, a lunge, the guard's step) the skirt panels and the coat's torn teeth
 *  stay behind and the thigh passes through them: the cloth's teeth show in pieces on the trousers and their curled tips
 *  hang beside the leg as if loose. Here, each frame after the cloth bends, every point of it is kept from coming nearer
 *  the cloth of a thigh or a shin (the trousers' surface: legGrid, the lining's rays, in the joint's space) than it was
 *  at rest, and never nearer than `margin` (m) unless it was at rest: pushed straight out from the leg's axis. Standing
 *  as it was; only a bend moves it. The surface as a table of `rows` rings by the lining's rays; `slack` (m) how much
 *  further than its own reach a place may stray from its rest towards a leg and still be looked at. `?tripoPush=0`: the
 *  cloth through the legs as before. */
export const TRIPO_PUSH = Object.freeze({ margin: 0.012, rows: 24, reach: 0.06, slack: 0.1 });
const PUSH = TRIPO_FIX && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoPush') === '0');
  } catch {
    return true;
  }
})();
/** Point `q` (the leg joint's space) against `leg`'s surface: false off the leg, else true with its clearance (m, < 0
 *  inside) in `leg._c`, the radial (`leg._rx/_ry/_rz`) and its length (`leg._d`) for the push. (The clearance is not
 *  what it returns: that made an object of every point near a leg, every frame; points.js.) */
function clearance(leg, q) {
  const { ax, u, w, len, k0, k1, rows, seg, tab, rMax } = leg;
  const along = q.x * ax.x + q.y * ax.y + q.z * ax.z, k = along / len;
  if (k < k0 || k > k1) return false;
  const rx = q.x - ax.x * along, ry = q.y - ax.y * along, rz = q.z - ax.z * along;
  const d2 = rx * rx + ry * ry + rz * rz;
  if (d2 > (rMax + TRIPO_PUSH.reach) ** 2 || d2 < 1e-10) return false;
  const d = Math.sqrt(d2);
  let a = Math.atan2(rx * w.x + ry * w.y + rz * w.z, rx * u.x + ry * u.y + rz * u.z);
  if (a < 0) a += Math.PI * 2;
  const fj = (a / (Math.PI * 2)) * seg, j0 = Math.floor(fj) % seg, j1 = (j0 + 1) % seg, tj = fj - Math.floor(fj);
  const fi = ((k - k0) / (k1 - k0)) * (rows - 1), i0 = Math.min(rows - 2, Math.floor(fi)), ti = fi - i0;
  const r0 = tab[i0 * seg + j0] + (tab[i0 * seg + j1] - tab[i0 * seg + j0]) * tj;
  const r1 = tab[(i0 + 1) * seg + j0] + (tab[(i0 + 1) * seg + j1] - tab[(i0 + 1) * seg + j0]) * tj;
  leg._rx = rx; leg._ry = ry; leg._rz = rz; leg._d = d;
  leg._c = d - (r0 + (r1 - r0) * ti);
  return true;
}
/** The legs' surfaces for the coat's push (TRIPO_PUSH), each point's floor read at rest (`P`, root space; `rel`). A
 *  leg looks only at the places that can reach it: within its length and girth of its joint, however it turns. */
function legPush(legs, P, rel) {
  const T = TRIPO_PUSH, seg = TRIPO_SLEEVE.seg, out = [], n = P.length / 3;
  // (one point per place: the cloth's corners are unshared, three or more to a place, and move alike)
  const at0 = new Map(), rep = new Int32Array(n), reps = [];
  for (let i = 0; i < n; i++) {
    const key = `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]}`;
    let r = at0.get(key);
    if (r === undefined) { at0.set(key, i); r = i; reps.push(i); }
    rep[i] = r;
  }
  for (const s of ['R', 'L']) {
    for (const [j, at, to] of [[`thigh${s}`, legs[s]?.thigh, legs[s]?.shin], [`shin${s}`, legs[s]?.shin, legs[s]?.foot]]) {
      if (!at || !to || !TRIPO_PARTS[`${j}.pants`]) continue;
      const G = legGrid(partGeometry(`${j}.pants`, TRIPO_PARTS), to.position.clone());
      if (!G) continue;
      const k0 = G.rings[0].k, k1 = G.rings[G.rings.length - 1].k, rows = T.rows, tab = new Float32Array(rows * seg);
      for (let i = 0; i < rows; i++) {
        const k = k0 + ((k1 - k0) * i) / (rows - 1);
        let b = 1;
        while (b < G.rings.length - 1 && G.rings[b].k < k) b++;
        const A = G.rings[b - 1], B = G.rings[b], f = Math.min(1, Math.max(0, (k - A.k) / (B.k - A.k)));
        for (let jj = 0; jj < seg; jj++) tab[i * seg + jj] = A.r[jj] + (B.r[jj] - A.r[jj]) * f;
      }
      const leg = { joint: at, ax: G.ax, u: G.u, w: G.w, len: G.len, k0, k1, rows, seg, tab, rMax: Math.max(...tab), floor: new Float32Array(n), ids: null };
      // (clearance's scratch, from the start and as fractions, so that every leg is one shape to the browser)
      leg._rx = leg._ry = leg._rz = leg._d = leg._c = NaN;
      const inv = rel(at).invert(), q = new THREE.Vector3(), ids = [];
      const R = Math.max(Math.abs(k0), Math.abs(k1)) * G.len + leg.rMax + T.reach + T.slack;
      for (const i of reps) {
        q.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(inv);
        leg.floor[i] = clearance(leg, q) ? Math.min(leg._c, T.margin) : T.margin;
        if (q.length() < R) ids.push(i);
      }
      leg.ids = Uint32Array.from(ids);
      out.push(leg);
    }
  }
  return out.length ? { legs: out, rep, hit: new Uint8Array(n), list: new Uint32Array(n) } : null;
}

/** THE CLOAK IN ONE PIECE (ADR-tripo-guard-run, round 8; the owner, 2026-12-07, on the heavy's release seen from his
 *  right: "the cloak here looks all messed up and looks like its 2 separate pieces and about to fall apart"). Each point
 *  of the cloth takes the nearest joints of its kind (the cape's, the skirt's, the sheet's), so where two kinds meet the
 *  weights jump from one row of triangles to the next, and two corners at one place, from two parts with different
 *  homes, could even disagree. In a lunge the cape's joints swing back while the skirt's follow the legs, and that row
 *  stretched up to 40-50 times its length: thin bands across the shoulder blades and over the front thigh that print as
 *  streaks, the cloak hanging in two pieces held by threads. Here, at build time, every place takes the mean of its
 *  corners' weights and then `passes` times eases towards its neighbours' (by `k`), the four largest kept: the change
 *  from one kind to the next spread over a hand's width of cloth. Nothing per frame. `?tripoBlend=0`: the weights as
 *  before; `=<n>` n passes. */
export const TRIPO_BLEND = Object.freeze({ passes: 32, k: 0.5 });
// (`?tripoBlend=<n>`: n passes instead, to tune)
const BLEND = TRIPO_FIX && (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tripoBlend') : null;
    return v === '0' ? 0 : Number(v) > 0 ? Math.min(64, Number(v)) : TRIPO_BLEND.passes;
  } catch {
    return TRIPO_BLEND.passes;
  }
})();
/** TRIPO_BLEND: the cloth's weights (`IDX` / `WTS`, four a corner; `P` its corners, three to a triangle) eased. */
function blendWeights(P, IDX, WTS, nAll) {
  const passes = BLEND, k = TRIPO_BLEND.k, n = P.length / 3;
  // (only the joints some corner uses: column c is joint used[c])
  const col = new Int32Array(nAll).fill(-1), used = [];
  for (let i = 0; i < n * 4; i++) if (WTS[i] > 0 && col[IDX[i]] < 0) col[IDX[i]] = used.push(IDX[i]) - 1;
  const nJ = used.length;
  const at = new Map(), place = new Int32Array(n);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const key = `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]}`;
    let p = at.get(key);
    if (p === undefined) at.set(key, (p = m++));
    place[i] = p;
  }
  const nb = Array.from({ length: m }, () => new Set());
  for (let t = 0; t + 2 < n; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = place[t + e], b = place[t + ((e + 1) % 3)];
      if (a !== b) { nb[a].add(b); nb[b].add(a); }
    }
  }
  let w = new Float32Array(m * nJ), nw = new Float32Array(m * nJ);
  const cnt = new Float32Array(m);
  for (let i = 0; i < n; i++) {
    const p = place[i];
    cnt[p]++;
    for (let q = 0; q < 4; q++) if (WTS[i * 4 + q] > 0) w[p * nJ + col[IDX[i * 4 + q]]] += WTS[i * 4 + q];
  }
  for (let p = 0; p < m; p++) for (let j = 0; j < nJ; j++) w[p * nJ + j] /= cnt[p];
  const nbs = nb.map((s) => [...s]);
  for (let r = 0; r < passes; r++) {
    for (let p = 0; p < m; p++) {
      const L = nbs[p], o = p * nJ;
      if (!L.length) { for (let j = 0; j < nJ; j++) nw[o + j] = w[o + j]; continue; }
      for (let j = 0; j < nJ; j++) {
        let s = 0;
        for (const q of L) s += w[q * nJ + j];
        nw[o + j] = w[o + j] * (1 - k) + (s / L.length) * k;
      }
    }
    [w, nw] = [nw, w];
  }
  // (the four largest, summing to one)
  const top = [], best = new Array(m);
  for (let p = 0; p < m; p++) {
    const o = p * nJ;
    top.length = 0;
    for (let j = 0; j < nJ; j++) if (w[o + j] > 1e-4) top.push(j);
    top.sort((a, b) => w[o + b] - w[o + a]);
    let s = 0;
    for (let q = 0; q < 4 && q < top.length; q++) s += w[o + top[q]];
    best[p] = [0, 1, 2, 3].map((q) => (q < top.length && s > 0 ? [used[top[q]], w[o + top[q]] / s] : [0, 0]));
  }
  for (let i = 0; i < n; i++) {
    const b = best[place[i]];
    for (let q = 0; q < 4; q++) { IDX[i * 4 + q] = b[q][0]; WTS[i * 4 + q] = b[q][1]; }
  }
}

/** The model's cloth as one bending mesh (TripoSkin) on costume 11's cloth joints (read by borrowCloth). */
function bendCloth(ctx, homes, { SP, SJ, joints, BY, rel, out }) {
  const { root, mesh, M, chest, spine, pelvis } = ctx;
  // the joints a point may take: costume 11's, then the body's and the skirt hinges
  const all = [...joints];
  const idxOf = (j) => {
    let i = all.indexOf(j);
    if (i < 0) i = all.push(j) - 1;
    return i;
  };
  const yOf = (j) => new THREE.Vector3().setFromMatrixPosition(rel(j)).y;
  const body = [[pelvis, yOf(pelvis)], [spine, yOf(spine)], [chest, yOf(chest)]].sort((a, b) => a[1] - b[1]);
  // the body's share at height y: two of its joints, by height
  const bodyAt = (y, out2) => {
    if (y <= body[0][1]) return out2.push([idxOf(body[0][0]), 1]);
    for (let b = 0; b < body.length - 1; b++) {
      const [j0, y0] = body[b], [j1, y1] = body[b + 1];
      if (y <= y1) {
        const t = (y - y0) / (y1 - y0);
        out2.push([idxOf(j0), 1 - t], [idxOf(j1), t]);
        return;
      }
    }
    out2.push([idxOf(body[body.length - 1][0]), 1]);
  };
  const isBody = new Set([chest, spine, pelvis]);
  const P = [], N = [], U = [], K = [], IDX = [], WTS = [];
  const v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3(), tv = new THREE.Vector3();
  const dj = new Float32Array(joints.length);
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (const [j, home] of Object.entries(homes)) {
    for (const key of Object.keys(TRIPO_PARTS)) {
      const [pj, mat] = key.split('.');
      if (pj !== j || mat !== 'cloth') continue;
      const g = tripoPart(key, TRIPO_PARTS);
      const gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.aGUV, gk = g.attributes.aPart, I = g.index.array;
      const W = rel(home);
      nm.getNormalMatrix(W);
      for (let t = 0; t < I.length; t++) {
        const i = I[t];
        v.fromBufferAttribute(gp, i).applyMatrix4(W);
        nv.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize();
        // (TRIPO_HEM: the cloth below `from` drawn up; its normals tilted to match the shorter slope)
        if (HEM && v.y < TRIPO_HEM.from) {
          v.y = TRIPO_HEM.from + (v.y - TRIPO_HEM.from) * TRIPO_HEM.k;
          nv.y /= TRIPO_HEM.k;
          nv.normalize();
        }
        // (TRIPO_TUCK: the cloth beside the arms drawn back behind them; its weights still from where it was)
        if (TUCK) tuck(v, tv);
        else tv.copy(v);
        // (TUCK_WEIGHTS: weighted where it is drawn, behind the arm)
        if (TUCK_WEIGHTS) v.copy(tv);
        P.push(tv.x, tv.y, tv.z);
        N.push(nv.x, nv.y, nv.z);
        U.push(gu.getX(i), gu.getY(i));
        K.push(gk.getX(i));
        // its weights: the nearest joints of its kind (each joint's distance: to the nearest of its cloth)
        const kd = kindAt(v.x, v.y, v.z);
        const ws = [];
        let d1 = Infinity;
        if (kd) {
          dj.fill(Infinity);
          for (const s of BY[kd]) {
            const dx = SP[s * 3] - v.x, dy = SP[s * 3 + 1] - v.y, dz = SP[s * 3 + 2] - v.z;
            const d = dx * dx + dy * dy + dz * dz;
            if (d < dj[SJ[s]]) dj[SJ[s]] = d;
          }
          const near = [];
          for (let q = 0; q < dj.length; q++) if (dj[q] < Infinity) near.push(q);
          near.sort((a, b) => dj[a] - dj[b]);
          d1 = near.length ? Math.sqrt(dj[near[0]]) : Infinity;
          for (const q of near.slice(0, BEND_W.k)) ws.push([q, 1 / (dj[q] + BEND_W.soft * BEND_W.soft)]);
        }
        const homeK = kd === 'sheet' && ws.length ? 0 : ws.length ? smooth(BORROW.reach * (1 - BEND_W.fade), BORROW.reach, d1) : 1;
        let sum = 0;
        for (const w of ws) sum += w[1];
        const fin = ws.map(([q, w]) => [q, (w / sum) * (1 - homeK)]);
        if (homeK > 0) {
          const hb = [];
          if (isBody.has(home)) bodyAt(v.y, hb);
          else hb.push([idxOf(home), 1]);
          for (const [q, w] of hb) fin.push([q, w * homeK]);
        }
        fin.sort((a, b) => b[1] - a[1]);
        const top = fin.slice(0, 4);
        let tw = 0;
        for (const w of top) tw += w[1];
        for (let k = 0; k < 4; k++) {
          IDX.push(top[k] ? top[k][0] : 0);
          WTS.push(top[k] ? top[k][1] / tw : 0);
        }
      }
      g.dispose();
    }
  }
  // (TRIPO_BLEND: the weights eased across the cloth, so no line between two kinds of joint tears open in a lunge)
  if (BLEND) blendWeights(P, IDX, WTS, all.length);
  // (TRIPO_CORE: the torso's core inside the coat, on the body's joints by height)
  if (SEAL) {
    const C = TRIPO_CORE, n = C.seg, rows = C.rows;
    const ring = (y, k, out3) => {
      const t = (k / n) * Math.PI * 2;
      out3.x = Math.sin(t) * C.a; out3.y = y; out3.z = C.z + Math.cos(t) * C.b;
      out3.nx = Math.sin(t) / C.a; out3.nz = Math.cos(t) / C.b;
      out3.u = Math.atan2(Math.sin(t), Math.cos(t)) * (C.a + C.b) * 0.5;
      return out3;
    };
    const put = (q, ny = 0) => {
      const l = Math.hypot(q.nx, ny, q.nz) || 1;
      P.push(q.x, q.y, q.z);
      N.push(q.nx / l, ny / l, q.nz / l);
      U.push(q.u, q.y);
      K.push(C.part);
      const hb = [];
      bodyAt(q.y, hb);
      for (let k = 0; k < 4; k++) {
        IDX.push(hb[k] ? hb[k][0] : 0);
        WTS.push(hb[k] ? hb[k][1] : 0);
      }
    };
    const a = {}, b = {}, c = {}, d = {};
    for (let r = 0; r < rows; r++) {
      const y0 = C.y[0] + ((C.y[1] - C.y[0]) * r) / rows, y1 = C.y[0] + ((C.y[1] - C.y[0]) * (r + 1)) / rows;
      for (let k = 0; k < n; k++) {
        ring(y0, k, a); ring(y0, k + 1, b); ring(y1, k + 1, c); ring(y1, k, d);
        // (outward: counter-clockwise seen from outside)
        put(a); put(b); put(c);
        put(a); put(c); put(d);
      }
    }
    // the bottom closed (seen from between the legs)
    for (let k = 0; k < n; k++) {
      ring(C.y[0], k, a); ring(C.y[0], k + 1, b);
      const m = { x: 0, y: C.y[0], z: C.z, nx: 0, nz: 0, u: 0 };
      put({ ...m }, -1); put({ ...b, nx: 0, nz: 0 }, -1); put({ ...a, nx: 0, nz: 0 }, -1);
    }
    // (TRIPO_CORE_UP: the core on up into the chest, and the neck into the hood: rings lofted, weights by height)
    const U2 = TRIPO_CORE_UP, head = ctx.head;
    const loft = (rings, wAt, part, top, bottom = false) => {
      const at = (R, k, o) => {
        const t = (k / n) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
        o.x = s * R[1]; o.y = R[0]; o.z = R[3] + c * R[2]; o.nx = s / R[1]; o.nz = c / R[2]; o.u = Math.atan2(s, c) * (R[1] + R[2]) * 0.5;
        return o;
      };
      const put2 = (q, ny = 0) => {
        const l = Math.hypot(q.nx, ny, q.nz) || 1;
        P.push(q.x, q.y, q.z);
        N.push(q.nx / l, ny / l, q.nz / l);
        U.push(q.u, q.y);
        K.push(part);
        const hb = wAt(q.y);
        for (let k = 0; k < 4; k++) {
          IDX.push(hb[k] ? hb[k][0] : 0);
          WTS.push(hb[k] ? hb[k][1] : 0);
        }
      };
      for (let r = 0; r + 1 < rings.length; r++) {
        for (let k = 0; k < n; k++) {
          at(rings[r], k, a); at(rings[r], k + 1, b); at(rings[r + 1], k + 1, c); at(rings[r + 1], k, d);
          put2(a); put2(b); put2(c);
          put2(a); put2(c); put2(d);
        }
      }
      if (bottom) {
        const R = rings[0];
        for (let k = 0; k < n; k++) {
          at(R, k, a); at(R, k + 1, b);
          put2({ x: 0, y: R[0], z: R[3], nx: 0, nz: 0, u: 0 }, -1); put2(b, -0.6); put2(a, -0.6);
        }
      }
      if (top != null) {
        const R = rings[rings.length - 1];
        for (let k = 0; k < n; k++) {
          at(R, k, a); at(R, k + 1, b);
          put2(a, 0.6); put2(b, 0.6); put2({ x: 0, y: top, z: R[3], nx: 0, nz: 0, u: 0 }, 1);
        }
      }
    };
    const body2 = (y) => {
      const hb = [];
      bodyAt(y, hb);
      return hb;
    };
    loft([[C.y[1], C.a, C.b, C.z], ...U2.chest], body2, C.part, null);
    loft([U2.crotch, [C.y[0], C.a, C.b, C.z]], body2, C.part, null, true);
    if (head) {
      const hi = idxOf(head), ci = idxOf(chest);
      const neckW = (y) => {
        const t = smooth(U2.head[0], U2.head[1], y);
        return t >= 1 ? [[hi, 1]] : t <= 0 ? [[ci, 1]] : [[ci, 1 - t], [hi, t]];
      };
      // (HOOD_LOOK: the closed hood's mask fills the front; the plug only behind it, smaller: TRIPO_HOOD_PLUG)
      const HP = TRIPO_HOOD_PLUG;
      const rings = HOOD_LOOK ? U2.neck.map(([y, a, b, z]) => [y, a * HP.k, b * HP.k, z + HP.z]) : U2.neck;
      loft(rings, neckW, U2.part, HOOD_LOOK ? U2.top - HP.top : U2.top);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aGUV', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(K, 1));
  geo.computeBoundingSphere();
  const binv = all.map((j) => rel(j).invert());
  const skin = new TripoSkin(root, geo, new Float32Array(P), new Float32Array(N), new Uint16Array(IDX), new Float32Array(WTS), all, binv);
  // (TRIPO_PUSH: the cloth kept out of the legs)
  if (PUSH && ctx.legs) skin.push = legPush(ctx.legs, P, rel);
  const keep = [mesh(root, geo, M.coat)];
  if (M.lining) keep.push(mesh(root, geo, M.lining));
  for (const m of keep) if (m) m.frustumCulled = false;
  return { ...out, skins: [skin], keep: keep.filter(Boolean) };
}

export const TRIPO_ITEMS = [
  {
    id: 'tripo.hood', slot: 'head', name: 'Tripo Hood', hidesHair: true, shadowsFace: true, headScale: 1.0,
    build(ctx) {
      if (!TRIPO_FIX) return hang(ctx, ctx.head, 'head');
      const h = HOOD_LOOK ? ctx.head : ctx.joint(ctx.head, 0, TRIPO_HOOD.lift, TRIPO_HOOD.back);
      if (!HOOD_LOOK) h.rotation.x = -TRIPO_HOOD.tilt; // (chin up: the peak back)
      hang(ctx, h, 'head');
    },
  },
  {
    id: 'tripo.body', slot: 'chest', name: 'Tripo Coat',
    build(ctx) {
      // (its cloth: tripo.coat, on costume 11's cloth joints)
      const notCloth = TRIPO_FIX ? (mat) => mat === 'cloth' : null;
      hang(ctx, ctx.chest, 'chest', notCloth);
      hang(ctx, ctx.spine, 'spine', notCloth);
    },
  },
  {
    id: 'tripo.arms', slot: 'arms', name: 'Tripo Sleeves',
    build(ctx) {
      const { arms, sword } = ctx;
      for (const s of ['R', 'L']) {
        hang(ctx, arms[s].upper, `upper${s}`);
        hang(ctx, arms[s].fore, `fore${s}`);
        // (TRIPO_JOINT_FILL: the shoulder and the elbow filled)
        // (under the skin, `?tripoSkin=b`, the elbow's seam no longer opens: its ball left out; the shoulder meets the cloak,
        // which the body's skin does not hold, and keeps its own)
        if (SEAL) for (const [j, at] of [['shoulder', arms[s].upper], ['elbow', arms[s].fore]]) if (!(TRIPO_SKIN_BARE && j === 'elbow')) fill(ctx, at, j);
      }
      hang(ctx, sword, 'sword', null, tripoGripRoll());
      // the free hand (the animator shows one of open / grip / fingers: gear/README.md), in the gauntlet's material, all
      // three his own glove (ADR-tripo-no-stock-hands): the stock hand is never built, so no pose can show a second hand
      // - open and the sword fingers: his right glove mirrored on the left wrist (TRIPO_FREE_GLOVE)
      // - on the grip: the same glove mirrored, turned to the left forearm each frame (TRIPO_OFF_FIST; the stock fist is no
      //   model's), met by the forearm and slid with it when the arm falls short (TRIPO_GRIP_PAIR; `?tripoGripPair=0` round 4's)
      const glove = freeGloveGeometry();
      const free = buildFreeHand(ctx, STATURE && TRIM ? ctx.M.spike : ctx.M.armor, { open: glove, fingers: glove.clone(), grip: offFistGeometry() });
      const skins = [];
      if (GRIP_PAIR) skins.push(new OffGlove(free.offHand.grip, arms.L.fore, free.offHand, -(arms.L.wrist?.position.y ?? -0.24)));
      else skins.push(new ModelFist(free.offHand.grip, arms.L.fore, OFF_FIST_FORE_A));
      // (TRIPO_MODEL_FIST: the fist on the grip turns to the forearm each frame)
      const fists = sword.userData.modelFists;
      if (fists?.length) {
        delete sword.userData.modelFists;
        skins.push(...fists.map((m) => new ModelFist(m, arms.R.fore)));
      }
      // (TRIPO_WRIST_FILL: the wrist from the bracer into the sword glove, bent after everything above has moved)
      const SG = sword.userData.swordGlove, wf = SG && wristFill(ctx, arms.R.fore, SG, SG.material);
      if (wf) skins.push(wf);
      // (kept out of the joint's merged mesh, model.js mergeStatic: its points move)
      const keep = wf ? [...(free.keep ?? []), wf.mesh] : free.keep;
      return skins.length ? { ...free, skins, ...(keep ? { keep } : {}) } : free;
    },
  },
  {
    id: 'tripo.legs', slot: 'legs', name: 'Tripo Trousers',
    build(ctx) {
      const { legs } = ctx;
      for (const s of ['R', 'L']) {
        hang(ctx, legs[s].thigh, `thigh${s}`);
        const m0 = legs[s].shin.children.length;
        hang(ctx, legs[s].shin, `shin${s}`);
        if (BOOT_SOLE) shaftOffSole(legs[s].shin.children.slice(m0), legs[s].foot.position.length());
        const n0 = legs[s].foot.children.length;
        hang(ctx, legs[s].foot, `foot${s}`);
        if (BOOT_SOLE) soleOnGround(legs[s].foot.children.slice(n0));
        // (TRIPO_JOINT_FILL: the hip, the knee and the ankle filled; under the skin, `?tripoSkin=b`, only the hip, which meets
        // the coat: the knee's and the ankle's seams no longer open)
        if (SEAL) {
          fill(ctx, legs[s].thigh, 'hip');
          if (!TRIPO_SKIN_BARE) {
            for (const [j, at] of [['knee', legs[s].shin], ['ankle', legs[s].foot]]) fill(ctx, at, j);
            fill(ctx, legs[s].shin, 'shin', legs[s].foot.position.clone());
          }
        }
        // (TRIPO_SLEEVE: the trousers lined, under the coat's teeth)
        if (SLEEVE) {
          sleeve(ctx, legs[s].thigh, `thigh${s}`, legs[s].shin.position.clone());
          sleeve(ctx, legs[s].shin, `shin${s}`, legs[s].foot.position.clone());
        }
      }
    },
  },
  {
    id: 'tripo.coat', slot: 'waist', name: 'Tripo Skirts',
    build(ctx) {
      if (!TRIPO_FIX) return hang(ctx, ctx.pelvis, 'pelvis');
      const notCloth = (mat) => mat === 'cloth';
      hang(ctx, ctx.pelvis, 'pelvis', notCloth);
      // the leftover skirts' hinges (what no joint of costume 11's is near hangs on them)
      const homes = { chest: ctx.chest, spine: ctx.spine, pelvis: ctx.pelvis };
      const follows = [];
      for (const [k, F] of Object.entries(SKIRTS)) {
        const at = TRIPO_PIVOTS[k];
        if (!at) continue;
        const j = ctx.joint(ctx.pelvis, at[0], at[1], at[2]);
        homes[k] = j;
        follows.push({ joint: j, ...F });
      }
      const h = borrowCloth(ctx, homes);
      // (TRIPO_SKIN, `?tripoSkin=1`: the body's rigid pieces lifted into one skinned mesh, after everything above is built)
      const b = TRIPO_SKIN ? skinBody(ctx) : null;
      return {
        coat: h.coat, streamers: h.streamers, follows: [...h.follows, ...follows],
        skins: [...(b?.skins ?? []), ...(h.skins ?? [])], keep: [...(h.keep ?? []), ...(b?.keep ?? [])],
      };
    },
  },
];

export const TRIPO_LOADOUT = Object.freeze({
  head: 'tripo.hood', chest: 'tripo.body', shoulders: null, arms: 'tripo.arms',
  // (the owner's knight sword, gear/knightSword.js at size e, ADR-knight-sword, ADR-sword-106, ADR-sword-100; the owner, 2026-12-07: "lets replace the
  // current sword with the new sword model". `?sword=today`: the crystal blade before)
  legs: 'tripo.legs', waist: 'tripo.coat', back: null, weapon: 'knight.sword',
});

// Its ink lines (model.js partsHero, the player's tables only). The cut model is full of edges (the cowl's rags, the
// cloak's torn hem, every facet), and at today's line strength it printed near-white up close; by default its
// cloth and leather lines are dimmed to costume 11's tone (REF11_PARTS, ADR-309), so he reads as a dark figure.
// `?tripoInk=raw`: today's lines, the bright print (and with another model, `?tripoModel=`, a fix made for gcd.glb).
const TRIPO_INK = (() => {
  try {
    if (TRIPO_MODEL) return 'raw';
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoInk') === 'raw' ? 'raw' : 'dim';
  } catch {
    return 'dim';
  }
})();
export const TRIPO_PARTS_INK = TRIPO_INK === 'raw' ? null : Object.freeze({
  coat: { line: [0.85, 0.85, 1.0, 0.2], rimLine: [0.6, 0.64, 1.0, 0.6], farFill: 0.85 },
  pants: { line: [0.9, 0.9, 1.0, 0.2], rimLine: [0.6, 0.64, 1.0, 0.55] },
  armor: { line: [1, 1, 1, 0.35], rimLine: [0.6, 0.64, 1.0, 0.7] },
});
