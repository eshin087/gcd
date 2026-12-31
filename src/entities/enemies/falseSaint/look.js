import { FrontSide, Object3D, Quaternion, Vector3 } from 'three';
import { lookOf } from '../duelist/lookSwitch.js';
import { setFill } from '../ashDisciple/bodyArt.js';
import { DIM } from '../../player/model.js';
import { FS_ART } from './bodyArt.js';
import { setFormsSwitch, setGunsSwitch, formsOn, formsFrame, formPoint, formsReset } from './forms.js';
import { PART_NAMES, HIT_CURVE, HIT_RING } from './shell.js';
import { tripoDress, tripoPose } from './tripo.js';
import { fitModel } from './drawnModel.js';

const PART_IDX = Object.freeze(Object.fromEntries(PART_NAMES.map((n, i) => [n, i])));
/** How much broader his frame is drawn once a part's skin is all gone (`?fsBody=ref`; ADR-saint-forms-v2). */
export const FRAME_BULK = 0.16;
const HAND_FORE = Object.freeze([['handR', 'foreR'], ['handL', 'foreL']]);

// The False Saint's look (the BODY AGENT's file; the body contract: gear.js header; ADR-286). His rig is
// the hero's skeleton carrying the disguise over the frame (gear.js); this file colours it once (tintSaint)
// and dresses it every frame (dressSaint): the shards of the disguise by the shell (d.shell: a shard is
// gone while its part's exposure >= its threshold), the frame under every part that has started to go,
// the metal hands, the weapons by the moves' values, the sensors by phase and at his death.
//
// His look switches (`?fs...=`, duelist/lookSwitch.js lookOf; default a):
//   ?fsLook=a|b     how much of the legs the third milestone bares (a reload): a the second sheet's 03
//                   (both legs plated in phase 3), b the first sheet's 03 (the right leg plated, the left
//                   trouser whole until phase 4)
//   ?fsLetters=a|0  his letters follow his size on screen by the hero's rule (live; core's)
//
// dressSaint(d, dt), once a frame (kit.dress, after the animator). It does real work only when the
// shell's version moved (the shards, the frame, the hands' skin) or a weapon's value moved (its pivots);
// every frame it writes his part inks (a few Vector4 sets: the tables are shared by every boss rig on the
// page), the sensors' glow, and mirrors the free hand the animator picked. No allocation.

//   ?fsMetal=d|c|b|a|0  his frame in polished chrome (ADR-320; a reload): d (the default, ADR-saint-forms-v2) broad dark
//                   bands, silver midtones, narrow highlights, quiet outlines (FS_ART.mirrorD / chromeD / inkD); c a mirror of hard
//                   black and near-white bands in cool steel, b the same in neutral silver, a the first pass (one
//                   dark band, silver, a narrow streak), 0 the matte titanium he shipped with
//   ?fsReveal=b|a|0 b (the default, ADR-saint-forms-v2): the skin torn off WHERE the blows land, as much as his
//                   health allows, never at a change (shell.js HIT_CURVE, look.js revealHits); a: the reveal by
//                   the reference's order (shell.js APPROACH, the pieces falling at a change); 0 the shell as it
//                   shipped (a cut chips where it lands; live)
//   ?fsForms=b|a|0  the weapon forms (forms.js, the owner's v04 weapon sheets): b (the default, ADR-saint-forms-v2)
//                   MACHINED after the transformer prototype (cut-corner chamfered plates, dark gunmetal bodies, green
//                   lamps lit at the lock, parts that overshoot and settle, a rock at the lock, recoil on a shot; the
//                   geometry a reload), a the forms before, 0 the small weapons he shipped with (the iris, the forearm
//                   barrel, the petals, the mortar tubes; live)
//   ?fsHead=b|a     the frame's head (with ?fsBody=ref): b (the default, the owner's head pass of 2026-12-01) one
//                   faceted helmet after the sheet (gear.js HELM: a keel, a crown ridge swept back, cheek planes, a
//                   pointed chin, the thin slit), grown from inside the face to full size as the face's skin goes; a
//                   the faceplate, cranium and jaw plates before (a reload)
export const FS_LOOKS = Object.freeze({ fsLetters: 'a', fsLook: 'a', fsMetal: 'd', fsReveal: 'b', fsForms: 'b', fsBody: 'ref', fsHead: 'b' });
export const fsLook = (name) => lookOf(name, FS_LOOKS[name] ?? 'a');

/** His letters follow his size on screen by the hero's rule (`?fsLetters=a`; live). */
export function fsLettersOn() {
  return fsLook('fsLetters') === 'a';
}
/** The damage-driven reveal (`?fsReveal=a`; live). */
export function fsRevealOn() {
  return fsLook('fsReveal') !== '0';
}
/** The skin torn off where the blows land, as much as his health allows (`?fsReveal=b`, the default since
 *  ADR-saint-forms-v2; `a` the story by phase, `0` the shell as it shipped; live). */
export function fsRevealHits() {
  return fsLook('fsReveal') === 'b';
}
/** The weapon forms (`?fsForms=a`; live). */
export function fsFormsOn() {
  return fsLook('fsForms') !== '0';
}
/** The polished chrome frame (`?fsMetal=a`; read when his rig is coloured). */
export function fsChromeOn() {
  return fsLook('fsMetal') !== '0';
}
setFormsSwitch(fsFormsOn);
/** The helmet after the sheet (`?fsHead=b`, the default, with `?fsBody=ref`; at the build, a reload). */
export function fsHelmet() {
  return fsBodyRef() && fsLook('fsHead') !== 'a';
}
/** The machined guns (`?fsForms=b`, the default; the geometry and the gunmetal at the build, a reload). */
export function fsGunsMachined() {
  return fsLook('fsForms') === 'b';
}
setGunsSwitch(fsGunsMachined);
/** The reading of the milestones his rig is built with: 'a' | 'b'. */
/** His frame after the owner's cyborg sheet (`?fsBody=ref`, the default since ADR-saint-forms-v2: a horizontal visor
 *  across both eyes with the green sensors in it, gold trim on the shoulder caps, knee caps); `0` the frame before.
 *  Read at the build (a reload). */
export function fsBodyRef() {
  return fsLook('fsBody') !== '0';
}
export function fsLookNow() {
  return fsLook('fsLook') === 'b' ? 'b' : 'a';
}

/** His colours (the kit's _tint), once after his rig is built. */
export function tintSaint(M) {
  if (!M) return;
  const A = FS_ART;
  for (const k in A.fill) if (M[k]) setFill(M[k], A.fill[k][0], A.fill[k][1], A.fill[k][2]);
  for (const k in A.rim) {
    const u = M[k]?.uniforms?.uArtRim;
    if (u) u.value *= A.rim[k];
  }
  for (const k in A.spec) M[k]?.uniforms?.uArtSpec?.value.set(A.spec[k][0], A.spec[k][1]);
  // (his `lining` is the woven frame, seen from outside; the skirt's inside is `collarIn`: gear.js)
  if (M.lining) M.lining.side = FrontSide;
  for (const k in A.glow) {
    const u = M[k]?.uniforms;
    if (!u) continue;
    if (u.uGlowMask) u.uGlowMask.value = 1;
    const G = k === 'gem' && fsFormsOn() ? A.amber : A.glow[k];
    u.uInk?.value.setRGB(...G[0]);
    u.uEmissive?.value.setRGB(...G[1]);
  }
  // the frame's polished chrome (ADR-320): [k, brightness, tilt, highlight width] per material
  if (fsChromeOn()) {
    const opt = fsLook('fsMetal'), mirror = opt === 'b' || opt === 'c' || opt === 'd', D = opt === 'd';
    const MR = D ? A.mirrorD : A.mirror, CH = D ? A.chromeD : A.chrome;
    for (const k in A.chrome) {
      const U = M[k]?.uniforms;
      if (U?.uArtChrome) U.uArtChrome.value.set(...(k === 'trim' && fsGunsMachined() ? A.gunD.chrome : CH[k]));
      // (b: the mirror's hard bands; c: the same in cool steel; d: broad dark bands, narrow highlights)
      if (U?.uArtChromeB && mirror) U.uArtChromeB.value.set(MR.bands, MR.hard, opt === 'b' ? 0 : 1, 0);
      if (U?.uArtChromeTint) U.uArtChromeTint.value.setRGB(...MR.tint);
      // (his metal on parts of its own: a boss printed the hero's way reads parts 12 - 16 from the PLAYER's
      // tables (pipeline.js selfTab), the hero's dim plates with lavender dotted rims, which flattened any
      // chrome; parts 10 / 8 are unused on his level, and their tables are his (FS_ART.ink, writeInk). No pale
      // hem below the knee: uArtOwn 0.5)
      const part = A.chromePart[k];
      if (U?.uArtPart && part !== undefined) {
        U.uArtPart.value = part * 2;
        if (U.uArtOwn) U.uArtOwn.value = 0.5;
      }
    }
  }
}

const INK_ALL = Object.freeze(Object.entries(FS_ART.ink).map(([p, t]) => [Number(p), t]));
const INK_D = Object.freeze(INK_ALL.map(([p, t]) => [p, FS_ART.inkD[p] ?? t]));
// (the machined guns, `?fsForms=b`: the weapons' metal, part 8, a dark gunmetal)
const INK_G = Object.freeze(INK_D.map(([p, t]) => [p, p === 8 ? FS_ART.gunD.ink : t]));
let INK = INK_ALL;
/** His part inks into the tables every boss rig shares (rewritten every frame: a rig built later writes
 *  the hero's into them). */
function writeInk(U) {
  INK = fsChromeOn() && fsLook('fsMetal') === 'd' ? (fsGunsMachined() ? INK_G : INK_D) : INK_ALL;
  const I = U?.uHeroPartInk?.value, R = U?.uHeroPartRim?.value, F = U?.uHeroPartFill?.value;
  if (!I || !R || !F) return;
  for (let i = 0; i < INK.length; i++) {
    const p = INK[i][0], t = INK[i][1];
    I[p]?.set(t.ink[0], t.ink[1], t.ink[2], t.ink[3]);
    R[p]?.set(t.rim[0], t.rim[1], t.rim[2], t.rim[3]);
    F[p]?.set(t.fill[0], t.fill[1], t.fill[2], t.fill[3]);
  }
}

// ---------------------------------------------------------------- the reveal
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
const k01 = (x) => (x > 0 ? (x < 1 ? x : 1) : 0);
/** The weapon values the moves drive (fields on d; 0 when unset). */
export const FS_WEAPON_KEYS = Object.freeze(['fsJetK', 'fsJetR', 'fsJetL', 'fsPalmK', 'fsGunK', 'fsPetalK', 'fsThrustK', 'fsCoreK', 'fsTubeK', 'eyesK', 'fsFistR']);

/** The shards, the frame and the hands' skin by the shell (only when its version moved, or a form bared a
 *  piece). A shard that goes (not on the first draw) falls off him (fallStart): the bigger pieces of a
 *  change fly farther and longer. `forced` shards (a form bared them: the launcher's patch) stay gone. */
/** The helmet (`?fsHead=b`, gear.js HELM) grows from inside the face (its node's `s0`) to its full size over the last
 *  HELM_GROW of the face's skin: by the share of each side's pieces gone, the less bare side. */
export const HELM_GROW = Object.freeze([0.7, 1]);
function helmGrow(D) {
  const n = D.helm;
  if (!n || D.tripo) return; // (the Tripo models: today's body is drawn at no size, tripo.js)
  let tR = 0, gR = 0, tL = 0, gL = 0;
  for (const e of D.shards) {
    if (e.part === 'headR') (tR++, (gR += e.gone ? 1 : 0));
    else if (e.part === 'headL') (tL++, (gL += e.gone ? 1 : 0));
  }
  const m = Math.min(tR ? gR / tR : 1, tL ? gL / tL : 1);
  let k = k01((m - HELM_GROW[0]) / (HELM_GROW[1] - HELM_GROW[0]));
  k = k * k * (3 - 2 * k);
  const s0 = n.userData.s0 ?? 1;
  n.scale.setScalar(s0 + (1 - s0) * k);
}

function reveal(d, D, sh, all) {
  if (sh?.hitMode) {
    revealHits(d, D, sh, all);
    helmGrow(D);
    return;
  }
  revealStory(d, D, sh, all);
  helmGrow(D);
}
function revealStory(d, D, sh, all) {
  const part = (n) => (sh ? sh.part(n) : 0);
  const big = !!sh && sh.phase !== D.phaseSeen && !all;
  D.phaseSeen = sh ? sh.phase : 1;
  const falls = fsRevealOn() && !all;
  for (const e of D.shards) {
    const gone = part(e.part) >= e.t || !!e.forced;
    if (gone === e.gone && !all) continue;
    e.gone = gone;
    if (gone && falls && fallStart(d, D, e, big)) continue;
    for (const m of e.meshes) m.visible = !gone;
  }
  for (const f of D.frame) {
    let on = false;
    for (const p of f.parts) if (part(p) > 1e-4 || (D.forcedParts && D.forcedParts.has(p))) on = true;
    if (on === f.on && !all) continue;
    f.on = on;
    for (const m of f.meshes) m.visible = on;
  }
  for (const h of D.hands) h.bare = part(h.part) >= h.t || (h.side === 'R' && !!D.bareR);
  D.handsDirty = true;
}

// ---------------------------------------------------------------- the hits (ADR-saint-forms-v2)
/** Where each piece of the disguise is now (world), into e.cw (the centre of its first mesh's bounds). */
function shardAt(e) {
  const m0 = e.meshes[0];
  if (!m0) return null;
  // (the Tripo models draw today's shards at no size: their centre from the parent's frame, tripo.js build)
  if (e.lc && m0.parent && (!m0.userData.fsRest || m0.parent === m0.userData.fsRest.parent)) {
    m0.parent.updateWorldMatrix(true, false);
    return (e.cw ??= new Vector3()).copy(e.lc).applyMatrix4(m0.parent.matrixWorld);
  }
  const g = m0.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  m0.updateWorldMatrix(true, false);
  return (e.cw ??= new Vector3()).copy(g.boundingSphere.center).applyMatrix4(m0.matrixWorld);
}

/**
 * `?fsReveal=b` (ADR-saint-forms-v2; the owner's pick of 2026-12-01, "both"): the shell's ORDER (shell.js HIT_ORDER,
 * by his health) says how much of each part may be gone; every new hit (sh.hits since D.hitSeen) tears the live
 * pieces NEAREST it among the parts still under their cap (at least HIT_CURVE.min, at most perHit x its weight); what
 * the order still asks for after the hits (a burst of damage, a burn) goes in the part's own order (the shards'
 * thresholds `t`: from the part's wound out), so a patch grows from where it opened. Pieces fall (fallStart); once
 * gone a piece stays gone (stances, weapon forms, retraction). Each part's share is written back (sh.setGone).
 */
function revealHits(d, D, sh, all) {
  const S = D.shards, N = S.length;
  if (!N) return;
  // whole again (a reset): every piece back
  if (!(sh.want > 0) && sh.hitSeq === 0) {
    for (const e of S) {
      if (!e.forced) e.gone = false;
      for (const m of e.meshes) m.visible = !e.gone;
    }
    D.hitSeen = 0;
  }
  if (all) for (const e of S) for (const m of e.meshes) m.visible = !e.gone;
  // each part's pieces, gone and allowed (the order's cap)
  const nP = PART_NAMES.length;
  const tot = (D.partTot ??= new Float32Array(nP)), gn = (D.partGn ??= new Float32Array(nP)), allow = (D.partAllow ??= new Float32Array(nP));
  tot.fill(0);
  gn.fill(0);
  for (const e of S) {
    const i = PART_IDX[e.part];
    if (i === undefined) continue;
    tot[i]++;
    if (e.gone) gn[i]++;
  }
  let room = 0;
  for (let i = 0; i < nP; i++) {
    allow[i] = Math.round(sh.hitCap(PART_NAMES[i]) * tot[i]);
    room += Math.max(0, allow[i] - gn[i]);
  }
  const C = HIT_CURVE;
  const from = Math.max(D.hitSeen ?? 0, sh.hitSeq - HIT_RING);
  let placed = false;
  const open = (e) => {
    const i = PART_IDX[e.part];
    return i !== undefined && gn[i] < allow[i];
  };
  const take = (e) => {
    e.gone = true;
    gn[PART_IDX[e.part]]++;
    room--;
    if (!(fsRevealOn() && fallStart(d, D, e, false))) for (const m of e.meshes) m.visible = false;
  };
  /** the n live pieces nearest the hit, in parts still open */
  const tear = (h, n) => {
    if (!placed) {
      placed = true;
      for (const e of S) if (!e.gone) shardAt(e);
    }
    for (let k = 0; k < n && room > 0; k++) {
      let best = null, bd = Infinity;
      for (const e of S) {
        if (e.gone || !e.cw || !open(e)) continue;
        const c = e.cw, dd = (c.x - h.x) ** 2 + (c.y - h.y) ** 2 + (c.z - h.z) ** 2;
        if (dd < bd) {
          bd = dd;
          best = e;
        }
      }
      if (!best) return;
      take(best);
    }
  };
  for (let q = from + 1; q <= sh.hitSeq; q++) {
    const h = sh.hits[q % HIT_RING];
    if (h.seq !== q) continue;
    if (room > 0) tear(h, Math.max(C.min, Math.round(C.perHit * h.w)));
  }
  D.hitSeen = sh.hitSeq;
  // what the order still asks for, part by part, in the part's own order (from its wound out): a patch grows
  // from where it opened (at most 12 pieces a frame: a big burst spreads over a few frames)
  let spare = 12;
  while (room > 0 && spare > 0) {
    let best = null;
    for (const e of S) if (!e.gone && open(e) && (!best || e.t < best.t)) best = e;
    if (!best) break;
    take(best);
    spare--;
  }
  // each part's share gone, back to the shell; the frame under a part shows from its first piece gone
  const by = (D.partGone ??= new Float32Array(PART_NAMES.length));
  for (let i = 0; i < nP; i++) by[i] = gn[i];
  for (let i = 0; i < by.length; i++) by[i] = tot[i] > 0 ? by[i] / tot[i] : 0;
  // (a hand has no pieces of its own: it goes metal with its forearm)
  for (const [h, f] of HAND_FORE) if (!(tot[PART_IDX[h]] > 0)) by[PART_IDX[h]] = by[PART_IDX[f]];
  sh.setGone(by);
  const bulk = fsBodyRef() ? FRAME_BULK : 0;
  for (const f of D.frame) {
    let on = false, fr = 0;
    for (const p of f.parts) {
      const v = by[PART_IDX[p]] ?? 0;
      if (v > 1e-4 || (D.forcedParts && D.forcedParts.has(p))) on = true;
      if (v > fr) fr = v;
    }
    // (`?fsBody=ref`: the frame swells as its part's skin goes: inside the disguise while it is on, as broad as
    // the owner's sheet once it is gone; the head a little, uniformly, the limbs and the torso across their axis)
    if (bulk) {
      const k = 1 + bulk * fr, head = f.parts[0] === 'headR' || f.parts[0] === 'headL';
      for (const m of f.meshes) {
        if (head) continue; // (the head never swells: it would show through the face's skin)
        // (the torso hardly: it read as a box once it broadened; the limbs the full swell)
        else if (f.parts[0] === 'chestR' || f.parts[0] === 'chestL' || f.parts[0] === 'hip') m.scale.set(1 + 0.3 * (k - 1), 1, 1 + 0.3 * (k - 1));
        else m.scale.set(k, 1 + 0.25 * (k - 1), k);
      }
    }
    if (on === f.on && !all) continue;
    f.on = on;
    for (const m of f.meshes) m.visible = on;
  }
  for (const h of D.hands) h.bare = (by[PART_IDX[h.part]] ?? 0) >= h.t || (h.side === 'R' && !!D.bareR);
  D.handsDirty = true;
}

// ---------------------------------------------------------------- the falling pieces (ADR-320)
/** A piece of the disguise that goes falls off him: out from his body and up, spinning, down under gravity,
 *  shrinking out at its end (the house's letters: it keeps his materials). A change's pieces (`big`) go
 *  farther and longer. At most `max` at once (the rest simply go). No Math.random (a fixed hash per shard). */
export const FALL = Object.freeze({ small: 0.5, big: 1.0, g: 9.8, out: [0.7, 1.6], up: [0.6, 1.5], spin: 6, max: 36, shrink: 0.2 });
const _c = new Vector3(), _ax = new Vector3(), _fq = new Quaternion();

function fallStart(d, D, e, big) {
  const scene = d.game?.scene;
  if (!scene || !e.meshes.length) return false;
  const P = (D.falls ??= []);
  let f = null;
  for (const x of P) if (!x.on) f = x;
  if (!f) {
    if (P.length >= FALL.max) return false;
    // (three draws an object's uuid from Math.random: on a stream of its own, so a seeded fight is never
    // shifted by a piece falling: memory note seeded-rng-shifts-with-new-objects)
    const mr = Math.random;
    let s = (D.fallSeed = ((D.fallSeed ?? 0x6a09e667) + 0x9e3779b1) >>> 0);
    Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    let o;
    try {
      o = new Object3D();
    } finally {
      Math.random = mr;
    }
    f = { on: false, g: o, meshes: [], v: new Vector3(), w: new Vector3(), t: 0, dur: 1 };
    f.g.name = 'fs.fall';
    scene.add(f.g);
    P.push(f);
  }
  const m0 = e.meshes[0];
  const bs = m0.geometry?.boundingSphere ?? (m0.geometry?.computeBoundingSphere(), m0.geometry?.boundingSphere);
  if (!bs || !m0.parent) return false;
  m0.updateWorldMatrix(true, false);
  _c.copy(bs.center).applyMatrix4(m0.matrixWorld);
  if (!Number.isFinite(_c.x + _c.y + _c.z)) return false;
  f.on = true;
  f.t = 0;
  f.dur = big ? FALL.big : FALL.small;
  f.g.position.copy(_c);
  f.g.quaternion.identity();
  f.g.scale.setScalar(1);
  f.g.updateMatrixWorld(true);
  f.meshes.length = 0;
  for (const m of e.meshes) {
    const r = (m.userData.fsRest ??= { parent: m.parent, p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() });
    if (m.parent !== r.parent) continue; // (already falling)
    m.updateWorldMatrix(true, false);
    f.g.attach(m);
    m.visible = true;
    // (the Tripo models: today's shards are drawn at no size on him, and fly at their own: tripo.js)
    if (D.tripo && m.userData.tripoScale) m.scale.copy(m.userData.tripoScale);
    f.meshes.push(m);
  }
  // out from his middle, up; a fixed spin by the shard's threshold
  const p = d.position, h = (e.t * 97.13) % 1;
  let ox = _c.x - p.x, oz = _c.z - p.z;
  const l = Math.sqrt(ox * ox + oz * oz) || 1;
  ox /= l;
  oz /= l;
  const k = big ? 1 : 0;
  const out = FALL.out[0] + (FALL.out[1] - FALL.out[0]) * (0.5 * k + 0.5 * h);
  f.v.set(ox * out, FALL.up[0] + (FALL.up[1] - FALL.up[0]) * (0.4 * k + 0.6 * (1 - h)), oz * out);
  f.w.set(Math.sin(h * 40), Math.cos(h * 23), Math.sin(h * 61)).normalize().multiplyScalar(FALL.spin * (0.6 + 0.8 * h));
  return true;
}

function fallEnd(f) {
  for (const m of f.meshes) {
    const r = m.userData.fsRest;
    m.visible = false;
    if (!r?.parent) continue;
    r.parent.add(m);
    m.position.copy(r.p);
    m.quaternion.copy(r.q);
    m.scale.copy(r.s);
  }
  f.meshes.length = 0;
  f.on = false;
}

function falls(D, dt) {
  const P = D.falls;
  if (!P) return;
  const s = Math.max(0, Math.min(0.1, fin(dt)));
  for (const f of P) {
    if (!f.on) continue;
    f.t += s;
    f.v.y -= FALL.g * s;
    f.g.position.addScaledVector(f.v, s);
    const wl = f.w.length();
    if (wl > 1e-6) {
      _ax.copy(f.w).multiplyScalar(1 / wl);
      _fq.setFromAxisAngle(_ax, wl * s);
      f.g.quaternion.premultiply(_fq);
    }
    const left = f.dur - f.t;
    f.g.scale.setScalar(left < FALL.shrink ? Math.max(0.01, left / FALL.shrink) : 1);
    if (f.t >= f.dur || (f.g.position.y < 0.03 && f.v.y < 0)) fallEnd(f);
  }
}

/** Every piece still falling back where it hangs, hidden (a reset, a switch). */
function fallsStop(D) {
  for (const f of D.falls ?? []) if (f.on) fallEnd(f);
}

const coverGone = (W) => {
  if (!W?.cover?.length) return true;
  for (const e of W.cover) if (e && !e.gone) return false;
  return true;
};

const _q = new Quaternion(), _x = new Vector3(1, 0, 0);
/** A pivot turned `a` rad about its own X from its rest. */
function turnX(p, rest, a) {
  _q.setFromAxisAngle(_x, a);
  p.quaternion.copy(rest).multiply(_q);
}
function nozzle(W, k) {
  if (!W) return;
  const on = coverGone(W);
  for (const m of W.meshes) m.visible = on;
  const s = 0.62 + 0.6 * k;
  W.pivot.scale.set(s, 0.4 + 0.8 * k, s);
}

/** The weapons by the moves' values (only when one moved, or the shell did). */
function weapons(d, D, force) {
  const wk = D.wk;
  let moved = force;
  for (let i = 0; i < FS_WEAPON_KEYS.length; i++) {
    const key = FS_WEAPON_KEYS[i];
    const v = k01(fin(d[key]));
    if (v !== wk[key]) {
      wk[key] = v;
      moved = true;
    }
  }
  // (the forms switched live: the small weapons are redrawn)
  const fo = formsOn();
  if (fo !== D.formsWas) {
    D.formsWas = fo;
    moved = true;
  }
  if (!moved) return;
  const W = D.weapons;
  nozzle(W.elbowR, Math.max(wk.fsJetK, wk.fsJetR));
  nozzle(W.elbowL, Math.max(wk.fsJetK, wk.fsJetL));
  nozzle(W.backR, wk.fsThrustK);
  nozzle(W.backL, wk.fsThrustK);
  nozzle(W.calfR, wk.fsThrustK);
  nozzle(W.calfL, wk.fsThrustK);
  // (with the weapon forms the petals, the forearm barrel and the mortar tubes are not drawn: the launcher,
  // the gun arm and the cannon take their moves; the back stays slim)
  for (const side of ['R', 'L']) {
    const P = W[`petals${side}`];
    if (!P) continue;
    const on = coverGone(P) && !fo, k = wk.fsPetalK;
    for (const p of P.petals) {
      p.m.visible = on;
      turnX(p.p, p.rest, k * 1.1);
    }
    P.cells.visible = on && k > 0.04;
  }
  if (W.gun) {
    const on = coverGone(W.gun) && !fo, k = wk.fsGunK;
    W.gun.barrel.visible = on && k > 0.02;
    W.gun.meshes[1].visible = on;
    W.gun.barrel.position.y = -0.02 + 0.07 * k;
    W.gun.housing.position.z = 0.002 + 0.014 * k;
  }
  if (W.core) {
    const on = coverGone(W.core);
    for (const m of W.core.meshes) m.visible = on;
    W.core.slit.scale.set(1, 0.6 + 1.4 * wk.fsCoreK, 1);
  }
  if (W.mortar) {
    const on = coverGone(W.mortar) && !fo;
    for (const m of W.mortar.meshes) m.visible = on;
    turnX(W.mortar.pivot, W.mortar.rest, wk.fsTubeK * 2.35);
  }
  gemGlow(d, D);
  D.handsDirty = true;
}

/** The gem's light: the core slit and the palms (with the forms: the palm form's cores, lit after the hands
 *  have opened; without them: the moves' values as shipped). Written only when it moves. */
function gemGlow(d, D) {
  const gem = d.rig.materials?.gem?.uniforms;
  if (!gem) return;
  const wk = D.wk;
  const palm = formsOn() ? fin(D.palmLit) : wk.fsPalmK;
  const g = 0.35 + 1.8 * Math.max(wk.fsCoreK ?? 0, palm);
  if (g === D.gemK) return;
  D.gemK = g;
  if (gem.uGlow) gem.uGlow.value = g;
  if (gem.uInkGlow) gem.uInkGlow.value = g;
}

/** The hand shapes a pose may ask for (d.fsHandR / d.fsHandL); `reach` draws as the open hand. */
export const FS_HAND_SHAPES = Object.freeze(['open', 'reach', 'relax', 'guard', 'clench']);
const shapeOf = (v, def = 'guard') => (v === 'reach' ? 'open' : v === 'relax' ? 'guard' : v === 'open' || v === 'guard' || v === 'clench' ? v : def);

/** The hands: skin, or the metal under it once the part is bare (a wrist, a hand), in the shape the pose
 *  asks for. The left hand's open / grip groups are the animator's to show (their `visible`); what is
 *  inside them is ours. Every frame, but it only writes when the shape or the layer changed. */
function hands(d, D) {
  // (the weapon forms: the palm form opens both hands; a shotgun or the gun arm replaces the right one)
  const fo = formsOn(), fh = fo ? D.formHand : '', hide = fo && !!D.formHideR;
  const sR = fh || (D.wk.fsFistR > 0.5 ? 'clench' : shapeOf(d.fsHandR)), sL = fh || shapeOf(d.fsHandL);
  if (hide !== D.hidR) {
    D.hidR = hide;
    D.handsDirty = true;
  }
  for (let i = 0; i < D.hands.length; i++) {
    const h = D.hands[i];
    const gone = hide && h.side === 'R';
    if (h.wrist) {
      if (!D.handsDirty) continue;
      for (const m of h.skin) m.visible = !h.bare && !gone;
      for (const m of h.metal) m.visible = h.bare && !gone;
      continue;
    }
    const want = h.fixed ?? (h.side === 'R' ? sR : sL);
    if (want === h.shape && h.bare === h.drawnBare && !D.handsDirty) continue;
    h.shape = want;
    h.drawnBare = h.bare;
    for (const name in h.shapes) {
      const S = h.shapes[name], on = name === want && !gone;
      S.skin.visible = on && !h.bare;
      S.metal.visible = on && h.bare;
    }
  }
  // the palm's iris: on the metal right hand, any shape but the fist (with the forms: the full frame's open
  // palms only, the left one too: cyborg-palms-only-v01's dark cores that light)
  const I = D.weapons.iris, H = D.handR;
  if (I && H) {
    const on = H.bare && sR !== 'clench' && !hide && (!fo || (fin(d.dressPhase, 1) >= 4 && sR === 'open'));
    if (I.ring.visible !== on || D.handsDirty) {
      I.ring.visible = I.centre.visible = on;
      const k = fo ? fin(D.palmLit) : D.wk.fsPalmK;
      I.ring.scale.setScalar(0.7 + 0.6 * k);
      I.centre.scale.setScalar(0.5 + 0.8 * k);
    }
  }
  const CL = D.forms?.coreL, HL = D.handL;
  if (CL && HL) {
    const on = fo && HL.bare && sL === 'open' && fin(d.dressPhase, 1) >= 4;
    if (CL.meshes[0].visible !== on || D.handsDirty) for (const m of CL.meshes) m.visible = on;
  }
  D.handsDirty = false;
}

// ---------------------------------------------------------------- the sensors
/** The sensors' size at the game camera (× their close size), from `near` to `far` m: each still lights a
 *  letter cell there. */
export const SENSOR_FAR = Object.freeze({ near: 5, far: 26, k: 5 });
/** His death: the sensors go out one by one, at these seconds into his dying (the knee is down by 0.8 s). */
export const SENSOR_OUT = Object.freeze([1.0, 1.65, 2.3]);

function sensors(d, D) {
  const S = D.sensors;
  if (!S.length || D.tripo) return; // (the Tripo models: the machine's own visor, tripo.js)
  const ph = Math.min(4, Math.max(1, fin(d.dressPhase, 1) | 0));
  // (the hits: every sensor shows as soon as the skin over it is gone, in any phase: the cover decides)
  const lit = d.shell?.hitMode ? 3 : ph - 1;
  // the death: out one by one
  const dying = d.mode === 'dying', dead = d.mode === 'dead';
  let out = 0;
  if (dead) out = 7;
  else if (dying) {
    const t = fin(d.brain?.modeT);
    for (let i = 0; i < SENSOR_OUT.length; i++) if (t >= SENSOR_OUT[i]) out |= 1 << i;
  }
  if (out !== D.out) {
    const fresh = out & ~D.out;
    D.out = out;
    if (dying && fresh) for (let i = 0; i < 3; i++) if (fresh & (1 << i) && i < lit) d.fx?.sensorOut?.(i);
  }
  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    let on = s.i < lit && !(out & (1 << s.i));
    for (let j = 0; j < s.cover.length; j++) if (s.cover[j] && !s.cover[j].gone) on = false;
    if (s.mesh.visible !== on) s.mesh.visible = on;
  }
  // their light: d.eyesK flares it (a sight line, a charge); written only when it moves
  const fu = d.rig.materials?.flask?.uniforms;
  // (green robot eyes, a bit bright (ADR-saint-forms-v2; v04 had them a restrained cyan): cosmetic, never a tell,
  // still under the white contact glint)
  const k = 0.28 + 0.5 * k01(fin(d.eyesK));
  if (fu && k !== D.glowK) {
    D.glowK = k;
    if (fu.uGlow) fu.uGlow.value = k;
    if (fu.uInkGlow) fu.uInkGlow.value = k;
  }
  // they grow with the camera's distance (no Math.hypot: it allocates)
  const cam = d.game?.camera?.position, hp = d.position;
  if (cam && hp) {
    const dx = cam.x - hp.x, dy = cam.y - hp.y - 1.8, dz = cam.z - hp.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const f = Math.min(1, Math.max(0, (fin(dist, 30) - SENSOR_FAR.near) / (SENSOR_FAR.far - SENSOR_FAR.near)));
    if (Math.abs(f - (D.sensK ?? -1)) > 0.01) {
      D.sensK = f;
      for (const s of S) s.mesh.scale.setScalar(1 + (SENSOR_FAR.k - 1) * f);
    }
  }
}

// ---------------------------------------------------------------- the skirt
/** How far a skirt panel may swing in all (rad, both segments): out, in. A short fitted jacket. */
export const SKIRT_SWING = Object.freeze({ out: 0.55, in: 0.22 });
/** After the animator: hold each panel inside SKIRT_SWING (the spring's state too). Bai Wuji's clamp. */
function clampSkirt(d) {
  const st = d.anim?.coatState, coat = d.rig?.coat;
  if (!st || !coat) return;
  for (let i = 0; i < coat.length; i++) {
    const s = st[i], C = coat[i];
    if (!s || !C?.segs) continue;
    const a = s[0], b = s[1], tot = a.x + b.x;
    const want = tot < -SKIRT_SWING.out ? -SKIRT_SWING.out : tot > SKIRT_SWING.in ? SKIRT_SWING.in : tot;
    if (want === tot || !Number.isFinite(tot) || Math.abs(tot) < 1e-6) continue;
    const k = want / tot;
    a.x *= k;
    b.x *= k;
    if (tot < 0) {
      if (a.vx < 0) a.vx = 0;
      if (b.vx < 0) b.vx = 0;
    } else {
      if (a.vx > 0) a.vx = 0;
      if (b.vx > 0) b.vx = 0;
    }
    C.segs[0].rotation.x = a.x;
    C.segs[1].rotation.x = b.x;
    C.segs[0].updateMatrixWorld(true);
  }
}

/**
 * Once a frame (kit.dress): the reveal by the shell, the weapons by the moves' values, the hands, the
 * sensors by phase (dark in phase 1; 1, 2, 3 lit in phases 2, 3, 4; out one by one at his death).
 */
export function dressSaint(d, dt) {
  const D = d?.rig?.root?.userData?.fsDress;
  if (!D || D.kind !== 'fs') return;
  if (!D.init) {
    D.init = true;
    D.out = 0;
    for (const k of FS_WEAPON_KEYS) if (d[k] === undefined) d[k] = 0;
  }
  const step = Number.isFinite(dt) ? dt : fin(d.game?.dt, 1 / 60);
  fitModel(d, D.fit);
  // the Tripo models' own clips on the pose (`?saintModel=tripo`; tripo.js), before anything reads the joints
  if (D.tripo) tripoPose(d, D, step);
  // (his inks: on his first frame, then twice a second, against a rig built later writing the hero's
  // into the shared tables; a write stores fresh numbers, so not every frame)
  if (!(D.inkN-- > 0)) {
    D.inkN = 30;
    writeInk(d.game?.U);
  }
  const sh = d.shell;
  const v = sh ? sh.version : 0;
  const all = D.ver === -1;
  let shellMoved = false;
  // whole again (a reset, the bonfire): the pieces in the air back, the forms in, what they bared covered
  if (sh && v !== D.ver && !(sh.exposure > 0) && sh.phase === 1 && !all) {
    fallsStop(D);
    formsReset(D);
    for (const e of D.shards) e.forced = false;
    D.forcedParts?.clear();
  }
  // the forms (forms.js): what the move asks, each form's stage; a form that bares a piece of him
  formsFrame(d, D, step);
  const bared = bareForms(D);
  if (v !== D.ver || bared) {
    D.ver = v;
    reveal(d, D, sh, all);
    shellMoved = true;
  }
  tear(D, shellMoved);
  falls(D, step);
  weapons(d, D, shellMoved);
  if (D.palmLit !== D.palmLitWas) {
    D.palmLitWas = D.palmLit;
    D.handsDirty = true;
    gemGlow(d, D);
  }
  hands(d, D);
  sensors(d, D);
  clampSkirt(d);
  // the Tripo models (`?saintModel=tripo`): drawn over the same reveal, today's body put away (tripo.js)
  tripoDress(d, D, step);
}

/** The sleeve a weapon of his disguise tears open (forms.js D.tearR, ADR-saint-forms-v2; the owner: "weapons tear
 *  through the disguise"): while it is out the right forearm's skin and sleeve are hidden and the frame under them
 *  shown; once it is gone the skin closes back (only what the hits tore stays gone). Look only. */
export const TEAR_AT = 0.12;
function tear(D, moved) {
  const on = fin(D.tearR) > TEAR_AT;
  if (on === !!D._tearOn && !(on && moved)) return;
  D._tearOn = on;
  for (const e of D.shards) {
    if (e.part !== 'foreR' || e.falling) continue;
    for (const m of e.meshes) m.visible = on ? false : !e.gone;
  }
  for (const f of D.frame) {
    if (!f.parts.includes('foreR')) continue;
    for (const m of f.meshes) m.visible = on ? true : !!f.on;
  }
}

/** What the forms bare and keep bared (look only; the shell's numbers are not touched): the right hand's
 *  chrome after a hand replacement (D.bareR: reveal reads it), the patch of his left shoulder the launcher
 *  peels its plates off (that shard forced gone, the frame under it on). True when it just changed. */
function bareForms(D) {
  let changed = false;
  if (!!D.bareR !== !!D.bareRWas) {
    D.bareRWas = !!D.bareR;
    changed = true;
  }
  if (D.bareShoulderL && !D.shoulderPatch) {
    const e = D.cover?.armL?.(0.06, 0.03, 0);
    if (e) {
      e.forced = true;
      D.shoulderPatch = e;
      (D.forcedParts ??= new Set()).add('armL');
      changed = true;
    }
  } else if (!D.bareShoulderL && D.shoulderPatch) {
    D.shoulderPatch = null;
    changed = true;
  }
  return changed;
}

// ---------------------------------------------------------------- his points
const _a = new Vector3();
const pt = (d, name) => d?.rig?.root?.userData?.fsDress?.pts?.[name] ?? null;
/** A marker's world position into out (finite or false). */
function at(o, out) {
  if (!o?.matrixWorld) return false;
  out.setFromMatrixPosition(o.matrixWorld);
  return Number.isFinite(out.x + out.y + out.z);
}

/** His (right) eye as drawn (world): the human eye in phase 1, the first sensor from phase 2; out a
 *  Vector3, finite even before the rig has a matrix. */
export function eyePoint(d, out) {
  const o = pt(d, fin(d?.dressPhase, 1) >= 2 ? 'sensor0' : 'eyeHuman');
  if (at(o, out)) return out;
  const p = d.position, y = fin(d.yaw);
  return out.set(p.x + Math.sin(y) * 0.2, p.y + 2.0, p.z + Math.cos(y) * 0.2);
}

/** His right ('R') or left ('L') hand as drawn (world). */
export function handPoint(d, side, out) {
  const A = d?.rig?.arms?.[side === 'L' ? 'L' : 'R'];
  if (A?.fore?.matrixWorld) {
    out.set(0, -DIM.foreArm, 0).applyMatrix4(A.fore.matrixWorld);
    if (Number.isFinite(out.x + out.y + out.z)) return out;
  }
  const p = d.position, s = side === 'L' ? 1 : -1, y = fin(d.yaw);
  return out.set(p.x + Math.cos(y) * 0.3 * s, p.y + 1.0, p.z - Math.sin(y) * 0.3 * s);
}

/** Where a shot or an effect leaves from (ADR-320): a weapon form's muzzle while it is out (the shotgun's bores,
 *  the palm cores, the gun arm's or the module's muzzle, the launcher's or the cannon's mouth: forms.js formPoint),
 *  else partPoint. */
export function drawPoint(d, name, out) {
  const fp = formPoint(d?.rig?.root?.userData?.fsDress, name);
  if (fp && at(fp, out)) return out;
  return partPoint(d, name, out);
}

/** Where a weapon of his frame is, as drawn (world): out a Vector3; finite whatever the rig (gear.js
 *  header lists the names). */
export function partPoint(d, name, out) {
  if (name === 'handR') return handPoint(d, 'R', out);
  if (name === 'handL') return handPoint(d, 'L', out);
  if (name === 'eye') return eyePoint(d, out);
  // (the owner's review, 2026-11-29: "make sure every attack has some logic ... on where its coming from": with a
  // form out, the missiles leave the launcher / the cannon, the shells the cannon, the gun's shots its muzzle)
  if (name === 'mortar' || name === 'shoulderR' || name === 'shoulderL' || name === 'gunR') {
    const fp = formPoint(d?.rig?.root?.userData?.fsDress, name);
    if (fp && at(fp, out)) return out;
  }
  if (at(pt(d, name), out)) return out;
  if (name === 'palmR') return handPoint(d, 'R', out);
  if (name === 'palmL') return handPoint(d, 'L', out);
  const p = d.position;
  _a.set(p.x, p.y + 1.4, p.z);
  return out.copy(_a);
}
