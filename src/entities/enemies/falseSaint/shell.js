// THE SHELL (CORE'S file; BRIEF section 4): how much of the False Saint's skin and clothes is gone, part by
// part. LOOK ONLY: no armour, no hitbox, no damage rule reads it. A sword cut that lands chips the shell
// where it lands (saint.js takeHit → chip); a phase's transition raises the floor and the limit
// (setPhase, at the transition's impact); molten steel and a transition's burn strip it (strip); a
// bonfire reset restores him whole (reset). Old damage stays. Deterministic: no random anywhere (the
// order the pieces of a part go in is a fixed hash: `order`).
//
// THE SURFACE (the body agent's look reads it; the fx agent's flakes ride its `last`):
//   exposure          0..1 the whole body (the parts' weighted mean)
//   part(name)        0..1 one part (0 whole skin and cloth ... 1 bare frame)
//   order(name, i)    0..1 a fixed hash: piece i of a part is bare when order(name, i) < part(name)
//   chip(point, k)    a cut landed at world `point` ({x, y, z}; null: the chest): the nearest part loses
//                     k of its shell, the next nearest k x spill; never past the phase's limit. Returns the
//                     exposure taken (0: nothing left to take)
//   strip(k, point?)  every part (or, with a point, the parts near it, weighted) loses k x what it has
//                     left; never past the limit. Returns the exposure taken
//   setPhase(n)       phase n: its floor (FLOORS[n]) is the least each part shows, its limit TUNING
//                     .fsShell.limit[n - 1] the most the body may; never lowers a part
//   reset()           whole again: every part 0, phase 1
//   progress(f)       the story (APPROACH below; ADR-320): f the share of this phase's bar gone; each part's
//                     floor moves f / 0.9 of the way from FLOORS[phase] to APPROACH[phase] (saint.js, every frame)
//   cap(name)         the most a part may show in this phase (APPROACH; 1 without the story)
//   story, setStory(on)  the story on (the default, `?fsReveal=a`) or off (the shell as it shipped)
//   version           bumps whenever anything changed (the look redraws only then)
//   phase, limit      the phase it was set to, the whole body's limit now
//   last              { part, x, y, z, k, version }: where the last chip / strip landed (k the exposure it
//                     took; the fx's shell flakes)
//   force(k)          (debug) every part to at least k, past the limit (the Lab's look at a bare frame)
//   state()           { exposure, phase, limit, parts: { name: v } } (the Lab, the tests)
//
// Body frame (`anchor`): x his LEFT, y up (a share of TUNING.fsShell.height), z forward; the part names
// are the BRIEF's: headR, headL, chestR, chestL, armR, foreR, handR, armL, foreL, handL, hip, legR, shinR,
// legL, shinL ("R" his right).

import { TUNING } from './tuning.js';

/** The parts: their weight in the whole body (sums to 1) and their anchor (x m, y share of his height, z m). */
export const PARTS = Object.freeze([
  { name: 'headR', w: 0.04, at: [-0.05, 0.93, 0.04] },
  { name: 'headL', w: 0.04, at: [0.05, 0.93, 0.04] },
  { name: 'chestR', w: 0.1, at: [-0.1, 0.72, 0.06] },
  { name: 'chestL', w: 0.1, at: [0.1, 0.72, 0.06] },
  { name: 'armR', w: 0.05, at: [-0.24, 0.72, 0] },
  { name: 'foreR', w: 0.04, at: [-0.3, 0.55, 0.06] },
  { name: 'handR', w: 0.02, at: [-0.32, 0.44, 0.1] },
  { name: 'armL', w: 0.05, at: [0.24, 0.72, 0] },
  { name: 'foreL', w: 0.04, at: [0.3, 0.55, 0.06] },
  { name: 'handL', w: 0.02, at: [0.32, 0.44, 0.1] },
  { name: 'hip', w: 0.14, at: [0, 0.5, 0.02] },
  { name: 'legR', w: 0.1, at: [-0.1, 0.36, 0.02] },
  { name: 'shinR', w: 0.08, at: [-0.1, 0.14, 0.02] },
  { name: 'legL', w: 0.1, at: [0.1, 0.36, 0.02] },
  { name: 'shinL', w: 0.08, at: [0.1, 0.14, 0.02] },
]);
export const PART_NAMES = Object.freeze(PARTS.map((p) => p.name));
const INDEX = Object.freeze(Object.fromEntries(PARTS.map((p, i) => [p.name, i])));

/**
 * Where each phase starts the shell (the reference's milestones; parts not named stay as they are):
 *   2 FRACTURE (~20 %): the right cheek and temple to titanium, the right forearm's skin and sleeve gone,
 *     a crack at the left collarbone
 *   3 EXPOSURE (~60 %): the right half of the head and jaw, the right chest and arm, a metal shin; a skin
 *     island on the left cheek, fabric on the left shoulder
 *   4 TRUE FRAME (~94 %): nearly all; a scrap of jacket at the left hip, skin flakes at one shoulder
 */
export const FLOORS = Object.freeze({
  1: Object.freeze({}),
  2: Object.freeze({ headR: 0.8, headL: 0.1, chestR: 0.3, chestL: 0.25, armR: 0.4, foreR: 1, handR: 0.8, legR: 0.1, shinR: 0.2 }),
  3: Object.freeze({ headR: 1, headL: 0.35, chestR: 1, chestL: 0.5, armR: 1, foreR: 1, handR: 1, armL: 0.2, foreL: 0.4, handL: 0.4, hip: 0.45, legR: 0.7, shinR: 1, legL: 0.3, shinL: 0.45 }),
  4: Object.freeze({ headR: 1, headL: 0.85, chestR: 1, chestL: 0.95, armR: 1, foreR: 1, handR: 1, armL: 0.7, foreL: 1, handL: 1, hip: 0.75, legR: 1, shinR: 1, legL: 1, shinL: 1 }),
});

/**
 * THE STORY (ADR-320; `?fsReveal=a`, the default; `?fsReveal=0` the shell as it shipped: a cut chips any
 * part up to the phase's limit). Damage drives the reveal: through phase n each part's floor rises from
 * where the phase starts it (FLOORS[n]) toward APPROACH[n] as the phase's share of his bar goes
 * (progress(f), f 0 at the phase's start ... 1 at its gate), and nothing (a cut, molten steel, a blast)
 * may take a part past APPROACH[n] in that phase. So the fight opens fully human; phase 1's damage opens
 * only the right cheek and the right forearm (and a crack at the left collarbone near its end); phase 2's
 * grows those and opens the right shoulder, the chest and the right shin; phase 3's the rest; phase 4 ends
 * on the bare frame. Each change (setPhase) is the big step between them: the larger pieces fall
 * (look.js: falling shards). A cut still chooses WHERE inside what is open (the nearest open part).
 * Every APPROACH[n] lies between FLOORS[n] and FLOORS[n + 1] (saint.mjs `chromeStory`).
 */
export const APPROACH = Object.freeze({
  1: Object.freeze({ headR: 0.42, foreR: 0.36, chestL: 0.12 }),
  2: Object.freeze({ headR: 0.92, headL: 0.18, chestR: 0.6, chestL: 0.38, armR: 0.8, foreR: 1, handR: 0.9, legR: 0.25, shinR: 0.65 }),
  3: Object.freeze({ headR: 1, headL: 0.7, chestR: 1, chestL: 0.85, armR: 1, foreR: 1, handR: 1, armL: 0.55, foreL: 0.8, handL: 0.8, hip: 0.65, legR: 0.95, shinR: 1, legL: 0.75, shinL: 0.9 }),
  4: Object.freeze({ headR: 1, headL: 1, chestR: 1, chestL: 1, armR: 1, foreR: 1, handR: 1, armL: 1, foreL: 1, handL: 1, hip: 1, legR: 1, shinR: 1, legL: 1, shinL: 1 }),
});

/** THE HITS (ADR-saint-forms-v2): the hits kept for look.js; the disguise his health allows: (share of the bar
 *  gone / full) ^ pow (all of it gone by `full` of the bar); a hit tears off at least `min` pieces (when his
 *  health allows any more) and at most `perHit` x its weight (a heavy blow 1.6, molten steel 1.5); `slack`: how
 *  far the pieces gone may run ahead of his health (a share of all), so a hit always shows. */
export const HIT_RING = 16;
/**
 * THE ORDER (the owner's pick, 2026-12-01, "both": the brief's reference order says WHICH regions may be open, the
 * blows say WHERE inside them): each part's most share gone by the share of his bar gone (s), interpolated between
 * these milestones (docs/art/character-packs-v04/the-false-saint: 01 human, 02 fracture ~70 %, 03 exposure ~40 %,
 * 04 the bare frame). Parts not named stay whole. No step at a phase change: health only.
 */
export const HIT_ORDER = Object.freeze([
  [0, Object.freeze({})],
  [0.3, Object.freeze({ headR: 0.3, foreR: 0.45 })],
  [0.6, Object.freeze({ headR: 0.6, foreR: 1, armR: 0.9, chestR: 0.6, chestL: 0.15, shinR: 0.65, legR: 0.2 })],
  [0.8, Object.freeze({ headR: 1, headL: 0.4, chestR: 1, chestL: 0.7, armR: 1, foreR: 1, armL: 0.6, foreL: 0.6, hip: 0.55, legR: 0.8, shinR: 1, legL: 0.55, shinL: 0.7 })],
  [0.92, Object.freeze(Object.fromEntries(['headR', 'headL', 'chestR', 'chestL', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'hip', 'legR', 'shinR', 'legL', 'shinL'].map((n) => [n, 1])))],
]);
export const HIT_CURVE = Object.freeze({ full: 0.92, pow: 1, min: 1, perHit: 4, slack: 0.04, reach: 0.55 });

const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** A fixed hash of (part, piece) → [0, 1). */
function hashOrder(p, i) {
  let h = Math.imul((p + 1) * 0x9e3779b1, 0x85ebca6b) ^ Math.imul((i + 7) * 0xc2b2ae35, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

export class FsShell {
  /** `d` the boss (his position and yaw place a cut on his body); `T` TUNING.fsShell. */
  constructor(d, T = TUNING.fsShell) {
    this.d = d;
    this.T = T;
    this.v = new Float32Array(PARTS.length);
    this.version = 0;
    this.phase = 1;
    this.exposure = 0;
    this.last = { part: '', x: 0, y: 0, z: 0, k: 0, version: 0 };
    this._dist = new Float32Array(PARTS.length);
    this._add = new Float32Array(PARTS.length);
    /** the story (APPROACH: the part caps and the damage-driven floors); false: the shell as it shipped */
    this.story = true;
    this._cap = new Float32Array(PARTS.length).fill(1);
    this._f = -1;
    /** THE HITS (ADR-saint-forms-v2, `?fsReveal=b`, the default): the skin goes WHERE the hero's blows land and
     *  as much as his health says, never at a change. The shell only keeps the hits (world points, a ring of
     *  HIT_RING) and the share of his disguise his health allows (`want`); look.js tears the pieces nearest
     *  each hit off and writes each part's share back (setGone). */
    this.hitMode = false;
    this.want = 0;
    this.hcap = new Float32Array(PARTS.length);
    this._hs = -1;
    this.hitSeq = 0;
    this.hits = Array.from({ length: HIT_RING }, () => ({ x: 0, y: 0, z: 0, w: 0, seq: 0 }));
    this._caps();
  }

  /** The hit mode on (the default) or off (the story / the shell as it shipped). */
  setHitMode(on) {
    if (this.hitMode === !!on) return;
    this.hitMode = !!on;
    this._caps();
    this.version++;
  }

  /** The share of his bar gone (0..1) → the share of the disguise his health allows (HIT_CURVE). */
  health(f) {
    if (!this.hitMode) return false;
    const sh = clamp01(fin(f, 0));
    if (Math.abs(sh - this._hs) < 0.002) return false;
    this._hs = sh;
    // each part's cap from the order's milestones (never lowered while the fight goes on)
    const O = HIT_ORDER;
    let j = 1;
    while (j < O.length - 1 && sh > O[j][0]) j++;
    const [s0, A] = O[j - 1], [s1, B] = O[j], u = clamp01((sh - s0) / Math.max(1e-6, s1 - s0));
    let w = 0;
    for (let i = 0; i < PARTS.length; i++) {
      const n = PARTS[i].name, c = fin(A[n], 0) + (fin(B[n], 0) - fin(A[n], 0)) * u;
      if (c > this.hcap[i]) this.hcap[i] = c;
      w += this.hcap[i] * PARTS[i].w;
    }
    this.want = clamp01(w);
    this.version++;
    return true;
  }

  /** The most part `name` may show now by the order (the hits; 0..1). */
  hitCap(name) {
    const i = INDEX[name];
    return i === undefined ? 0 : this.hcap[i];
  }

  /** A hit to tear at (world point; w: how many pieces it may take at most, x HIT_CURVE.perHit). */
  _hit(point, w) {
    const d = this.d, p = d?.position;
    const ok = point && Number.isFinite(point.x + point.y + point.z);
    const seq = ++this.hitSeq;
    const h = this.hits[seq % HIT_RING];
    h.x = ok ? point.x : fin(p?.x, 0);
    h.y = ok ? point.y : fin(p?.y, 0) + 0.7 * fin(this.T.height, 2);
    h.z = ok ? point.z : fin(p?.z, 0);
    h.w = Math.max(0, fin(w, 1));
    h.seq = seq;
    const L = this.last;
    L.part = '';
    L.x = h.x;
    L.y = h.y;
    L.z = h.z;
    L.k = 0.02 * h.w;
    this.version++;
    L.version = this.version;
    return L.k;
  }

  /** look.js: each part's share of its pieces gone (by PARTS order), written back (no version bump). */
  setGone(arr) {
    for (let i = 0; i < PARTS.length; i++) this.v[i] = clamp01(fin(arr[i], this.v[i]));
    this._sum();
  }

  /** The most part i may show in this phase (the story's APPROACH; 1 without the story). */
  cap(name) {
    const i = INDEX[name];
    return i === undefined ? 0 : this._cap[i];
  }

  _caps() {
    const A = APPROACH[this.phase] ?? {};
    for (let i = 0; i < PARTS.length; i++) this._cap[i] = this.story && !this.hitMode ? fin(A[PARTS[i].name], 0) : 1;
  }

  /** The story's floors at `f` (0..1: the share of this phase's bar gone): every part at least its phase's
   *  start (FLOORS) moved f of the way to APPROACH. Never lowers a part. Returns true when it changed one. */
  progress(f) {
    if (!this.story || this.hitMode) return false;
    // (the approach is reached at 90 % of the phase's share: phase 4 ends on the bare frame before his last hit)
    const k = clamp01(fin(f, 0) / 0.9);
    if (Math.abs(k - this._f) < 0.002) return false;
    this._f = k;
    const F = FLOORS[this.phase] ?? {}, A = APPROACH[this.phase] ?? {};
    let moved = false;
    for (let i = 0; i < PARTS.length; i++) {
      const n = PARTS[i].name, a = fin(A[n], 0), f0 = Math.min(a, fin(F[n], 0));
      const want = f0 + (a - f0) * k;
      if (this.v[i] < want - 1e-5) {
        this.v[i] = want;
        moved = true;
      }
    }
    if (moved) {
      this._sum();
      this.version++;
    }
    return moved;
  }

  get limit() {
    const L = this.T.limit;
    return fin(L[Math.min(L.length, Math.max(1, this.phase)) - 1], 1);
  }

  part(name) {
    const i = INDEX[name];
    return i === undefined ? 0 : this.v[i];
  }

  order(name, i) {
    const p = INDEX[name];
    return p === undefined ? 1 : hashOrder(p, i | 0);
  }

  reset() {
    this.v.fill(0);
    this.phase = 1;
    this.exposure = 0;
    this.last.k = 0;
    this.last.part = '';
    this._f = -1;
    this.want = 0;
    this.hcap.fill(0);
    this._hs = -1;
    this.hitSeq = 0;
    for (const h of this.hits) h.seq = 0;
    this._caps();
    this.version++;
  }

  /** The story on (true) or off (the shell as it shipped: every part open up to the phase's limit). */
  setStory(on) {
    this.story = !!on;
    this._f = -1;
    this._caps();
  }

  setPhase(n) {
    const ph = Math.max(1, Math.min(4, Math.round(fin(n, 1))));
    this.phase = ph;
    this._f = -1;
    this._caps();
    // (the hits: a change bares nothing; the owner, 2026-11-30: "i dont want the phase change to be the one revealing")
    if (this.hitMode) {
      this.version++;
      return this.exposure;
    }
    const F = FLOORS[ph] ?? {};
    for (const [name, f] of Object.entries(F)) {
      const i = INDEX[name];
      if (i !== undefined && this.v[i] < f) this.v[i] = f;
    }
    this._sum();
    this.version++;
    return this.exposure;
  }

  chip(point, k = this.T.perCut) {
    const amt = fin(k, 0);
    if (!(amt > 0)) return 0;
    if (this.hitMode) return this._hit(point, amt / fin(this.T.perCut, 0.12));
    this._near(point);
    // the nearest two parts (with the story: the nearest two still open in this phase)
    let a = -1, b = -1;
    for (let i = 0; i < PARTS.length; i++) {
      if (this.v[i] >= this._cap[i] - 1e-4) continue;
      if (a < 0 || this._dist[i] < this._dist[a]) {
        b = a;
        a = i;
      } else if (b < 0 || this._dist[i] < this._dist[b]) b = i;
    }
    if (a < 0) return 0;
    this._add.fill(0);
    this._add[a] = amt;
    if (b >= 0) this._add[b] = amt * fin(this.T.spill, 0.35);
    return this._apply(a, point);
  }

  strip(k, point = null) {
    const amt = clamp01(fin(k, 0));
    if (!(amt > 0)) return 0;
    if (this.hitMode) return point ? this._hit(point, 1.5) : 0;
    let near = -1;
    if (point) {
      this._near(point);
      for (let i = 0; i < PARTS.length; i++) if (near < 0 || this._dist[i] < this._dist[near]) near = i;
    }
    for (let i = 0; i < PARTS.length; i++) {
      // (with a point: the parts within ~0.6 m take it all, farther ones less)
      const w = point ? 1 / (1 + (this._dist[i] / 0.6) ** 2) : 1;
      this._add[i] = (1 - this.v[i]) * amt * w;
    }
    return this._apply(near, point);
  }

  force(k) {
    const f = clamp01(fin(k, 0));
    for (let i = 0; i < PARTS.length; i++) if (this.v[i] < f) this.v[i] = f;
    this._sum();
    this.version++;
    return this.exposure;
  }

  state() {
    const parts = {};
    for (let i = 0; i < PARTS.length; i++) parts[PARTS[i].name] = this.v[i];
    return { exposure: this.exposure, phase: this.phase, limit: this.limit, parts };
  }

  // ---------------------------------------------------------------- inside
  /** this._add (per part) applied, scaled down to stay inside the limit. */
  _apply(at, point) {
    let gain = 0;
    for (let i = 0; i < PARTS.length; i++) {
      this._add[i] = Math.max(0, Math.min(this._add[i], this._cap[i] - this.v[i]));
      gain += this._add[i] * PARTS[i].w;
    }
    const room = this.limit - this.exposure;
    if (!(gain > 1e-6) || !(room > 1e-6)) return 0;
    const s = gain > room ? room / gain : 1;
    for (let i = 0; i < PARTS.length; i++) this.v[i] = clamp01(this.v[i] + this._add[i] * s);
    const before = this.exposure;
    this._sum();
    const took = this.exposure - before;
    this.version++;
    const L = this.last;
    L.part = at >= 0 ? PARTS[at].name : '';
    L.x = fin(point?.x, this.d?.position?.x ?? 0);
    L.y = fin(point?.y, 1.4);
    L.z = fin(point?.z, this.d?.position?.z ?? 0);
    L.k = took;
    L.version = this.version;
    return took;
  }

  _sum() {
    let s = 0;
    for (let i = 0; i < PARTS.length; i++) s += this.v[i] * PARTS[i].w;
    this.exposure = clamp01(s);
  }

  /** Each part's distance (m) from `point` in his body frame (no point: the chest's). */
  _near(point) {
    const d = this.d, H = fin(this.T.height, 2);
    let lx = 0, ly = 0.72 * H, lz = 0.06;
    const p = d?.position;
    if (point && p && Number.isFinite(point.x + point.y + point.z)) {
      const dx = point.x - p.x, dz = point.z - p.z, yaw = fin(d.yaw, 0);
      // (his left = (cos yaw, -sin yaw), his forward = (sin yaw, cos yaw))
      lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      ly = point.y - fin(p.y, 0);
    }
    for (let i = 0; i < PARTS.length; i++) {
      const a = PARTS[i].at;
      this._dist[i] = Math.hypot(lx - a[0], ly - a[1] * H, lz - a[2]);
    }
  }
}
