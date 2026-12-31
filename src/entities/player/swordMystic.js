// THE SWORD'S MYSTICAL LAYER: A GREEN FLAME ON THE STEEL (ADR-182; on by default, `?mystic=0` turns it
// off: exactly today's blade). The owner: "i also want his sword to look a bit more mystical in a subtle
// way. maybe make the sword animation change as you get streaks"; then, over a day of picks (green wisps
// first): "i want the sword effect to not be wisps but like a fiery subtle flame cool ascii effect on the
// sword", "make the sword color matrix green color", "more cooler flame enveloping the sword ascii
// looking", "the glow is way too big, make the ascii characters much more smaller", and of two: "A: tight".
//
// What it is: a tight envelope of burning marks round the steel, in Matrix green. The cells touching the
// steel on the screen (never the steel's own: it is never covered) each burn on their own beat, their mark
// re-rolling a few times a second (the fire boils); short tongues climb off the top and break away, and
// strokes lick up off the steel and climb cell by cell. With the streak (combat/streak.js streakTier
// 0..5, the hero's own streak, so `?streakfx=off` does not turn it off) it burns denser and hotter,
// tongues climb higher, the licks come faster, and toward the point the marks pale to green-white (the
// lit head). Already there with no streak. What the blade has stored by answering shots makes the whole flame
// bigger (`_blaze`, combat/shotcut/power.js; ADR-shot-cut), until the hit that lets it out.
//
// How it is drawn. In the HERO'S OWN MICRO LETTERS (render/glyphs.js PIXEL_3X3: 3 x 3 marks in his 4 x 4
// px cells at 720p, half the world letter's height), printed through a LetterBatch (world/life/
// letterBatch.js) that takes the pipeline's own hero atlas and cell and snaps to his grid: the flame is at
// his scale, not the world's. Heat picks the mark as the fire field picks its letter: a stroke at a cool
// tip, a tiny letter shape in the body, a dense mark at the hot heart. Not the fire field itself: the
// field prints only its three hues (red fire, the Lord's violet, steel) in world-sized letters, and its
// dye slots belong to the bosses' timing tells (ADR-182 says why).
//
// The house rules it keeps: the steel itself stays dark until it cuts (nothing here writes a uniform);
// its own random stream and hashes (never Math.random); a capped count a frame (`cells`, `budget`);
// nothing over his body (his torso's column below his head); nothing on a dead, hidden or unarmed hero.
// Through the flurry it rests; through the Ghostep's cold cast after a perfect dodge it goes on.

import { TAU, lerp, smoothstep } from '../../core/math.js';
import { streakTier } from '../../combat/streak.js';
import { LetterBatch } from '../../world/life/letterBatch.js';
import { pixelArtOrder } from '../../render/glyphs.js';
import { DIM, HERO_INK } from './model.js';
import { bladeInk } from './bladeLook.js';

const IDS = ['0', 'c'];
export const MYSTIC_IDS = Object.freeze(IDS.slice());
export const MYSTIC_NAMES = Object.freeze({ 0: 'off (today)', c: 'flame' });

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
// on by default; `?mystic=0` is today's blade
const PICK = { mode: q('mystic') === '0' ? '0' : 'c' };

/** The layer drawn now ('c' = the flame, '0' = off). */
export const mysticMode = () => PICK.mode;
/** Lab / tests: switch it live ('c' on, anything else off). Returns the id now set. */
export function setMystic(id) {
  PICK.mode = String(id) === 'c' ? 'c' : '0';
  return PICK.mode;
}

// its own stream (ADR-122): a look must never move the seeded sims
let mseed = 0x3c6ef372;
const rnd = () => (mseed = (Math.imul(mseed, 1664525) + 1013904223) >>> 0) / 4294967296;
const R = (a, b) => a + rnd() * (b - a);
/** Tests: put the stream at `v`. */
export const setMysticSeed = (v) => (mseed = v >>> 0);
/** 0..1 from three integers (the flame's own hash: no random stream read). */
const hash3 = (a, b, c) => {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * The marks it prints: the hero's micro letters (render/glyphs.js PIXEL_3X3), by their index in that list.
 * The flame's cool tips are strokes, its body tiny letter shapes, its hot heart dense marks.
 */
const MICRO = { ':': 2, '|': 6, '/': 7, '\\': 8, r: 9, '+': 12, x: 13, T: 14, v: 16, n: 17, A: 18, s: 20, z: 23, o: 25, B: 26 };
const TIP = '|||/\\:'; // (mostly upright, as the fire field's tips)
const BODY = '+xvnAszrT';
const HOT = 'oBA';
export const MYSTIC_GLYPHS = Object.freeze({ c: TIP + BODY + HOT });

/** Shared: what a frame may draw, how fast a new tier comes up (it drops at once). */
export const MYSTIC = {
  budget: 6, // licks a frame at most
  cells: 110, // flame marks a frame at most (the envelope and its tongues)
  lift: 0.15, // m everything is drawn toward the camera (with the batch's own soft depth, `soft`)
  soft: 0.12, // m: the batch's soft depth test (a mark fades this close in front of what is behind it)
  rise: 3,
};

/**
 * The flame, one entry per tier (index = streakTier 0..5).
 *   heat     a burning cell's heat (its mark's band: under GREEN.tip a stroke, above a tiny letter,
 *            from GREEN.hot0 a dense mark paling to green-white); `below` x for a cell under the steel
 *   tip      extra heat toward the point (x u², u 0 at the forte, 1 at the point)
 *   cover    share of the cells lit at once (each its own beat)
 *   tongue   cells a tongue climbs off a top cell at most; tongueP the chance it has one
 *   lick     rising strokes a second off the steel (snapped to his grid: they climb cell by cell), their
 *            life s and speed m/s
 */
export const FLAME = {
  heat: [0.36, 0.38, 0.4, 0.42, 0.45, 0.48],
  below: 0.7,
  tip: [0.02, 0.04, 0.06, 0.09, 0.13, 0.18],
  cover: [0.62, 0.67, 0.72, 0.78, 0.84, 0.9],
  tongue: [1, 1, 2, 2, 2, 3],
  tongueP: [0.2, 0.24, 0.3, 0.36, 0.42, 0.5],
  lick: { rate: [6, 7, 8.5, 10, 12, 14], life: [0.28, 0.42], rise: [0.9, 1.4] },
  from: 0.04, // share of the steel (forte → point) the flame starts at
  beat: 6, // a cell re-rolls whether it is lit this many times a second
  boil: 8, // a lit cell re-rolls its mark this many times a second (the fire boils)
  tongueRate: 3, // tongues a second per top cell slot
  body: 0.24, // m: half his torso's width on the screen (no flame over him there)
  head: 1.55, // m: below this height the torso column is his (above it, beside his head, the flame may burn)
};

/**
 * The spells (ADR-186: idle actions of the hero's, idles.js SPELLS; the animator publishes the one playing as
 * `anim.spell` = { kind, u, w }). Each swells the flame (to tier `surge` at full weight) and writes a few of
 * the same marks:
 *   rite    embers off the point as his sword fingers leave it (`rite.rate` a second, while u is in `at`)
 *   sigil   a ring of marks on the ground round him (`r` m, `n` of them), written over `at`, all fading together
 *   breath  a thread circling him at chest height (`r` m, `turns`), back into the steel at the end
 */
export const SPELL = {
  surge: 5,
  rite: { at: [0.62, 0.86], rate: 60, life: [0.8, 1.3], rise: [0.3, 0.65] },
  // (at knee height: written on the ground, or at the shin, it hid under the grass; a mark every ~3.5 cm
  // reads as a line of his tiny letters at the game camera, 52 of them read as specks)
  sigil: { at: [0.22, 0.6], r: 0.85, n: 150, life: [1.9, 2.6], y: 0.55 },
  breath: { at: [0.28, 0.8], r: 0.75, turns: 1.5, y: 1.2, rate: 150, life: 0.7 },
  // the put-away and the draw (idles.js STOW; the animator's `stow` 0..1: how far the sword is gone): the
  // steel burns away in its flame as it goes and burns back out of it, `n` marks over a whole fade, along the
  // steel that is going (or coming), rising; their life and rise
  stow: { n: 90, life: [0.35, 0.75], rise: [0.25, 0.6] },
  // the flame through a spell: every cell lit, hotter by `heat`, tongues `tongue` cells longer; the rite's
  // flame burns only below the fingers' front (above it dim by `dim`)
  heat: 0.16,
  tongue: 2,
  dim: 0.45,
};

/**
 * The flame grown (ADR-shot-cut): what he keeps of every shot he cuts or sends back burns on the steel (combat/
 * shotcut/power.js: `k` 0..1 how much, `flare` 1 as it is fed) until a blow of his lands. The same marks, hugging the
 * steel from the guard to the point and never past it (the owner: a flame that ran on past the point made "the sword look
 * twice as long"): what grows is how thick it burns, how hot, and how fast.
 *   wide   m it stands off the steel, its tongues half as much again (barely fed, full)
 *   step   m of steel to a tongue; `pace` tongues a second at each (barely fed, full or in a swing)
 *   cells  marks a frame at most (nearer the camera the fire is thinned, never cut off)
 *   licks  x more strokes climbing off it; `ink` the blade's own lines, full (they pale to it, linear), `lit` x as bright
 */
export const BLAZE = { wide: [0.08, 0.3], step: 0.17, pace: [3.2, 6.5], cells: 900, licks: 4, ink: [0.75, 1.75, 1.15], lit: 0.7 };

/** Matrix green (linear: the grade and the tone map lean a green toward mint, so the blue is kept low). */
export const GREEN = {
  cool: [0.0, 0.5, 0.04], // a tongue's tip, a dying lick
  body: [0.06, 1.0, 0.06],
  hot: [0.62, 1.0, 0.6], // the lit head: the hottest cells, pale
  tip: 0.31, // heat under which a cell prints a stroke
  hot0: 0.5, // heat from which a cell prints a dense mark and pales toward `hot` (fully at hot0 + 0.25)
  alpha: [0.5, 0.9], // a cell's alpha from the coolest to the hottest
};

/** How far a spell lifts the flame (0..1) at its u: the rite as the fingers climb, the sigil while the ring
 *  is written, the breath through the breath. */
function spellSurge(kind, u) {
  if (kind === 'rite') return smoothstep(0.3, 0.72, u) * (1 - smoothstep(0.8, 0.92, u));
  if (kind === 'sigil') return 0.6 * smoothstep(0.18, 0.3, u) * (1 - smoothstep(0.66, 0.8, u));
  if (kind === 'breath') return smoothstep(0.22, 0.36, u) * (1 - smoothstep(0.72, 0.84, u));
  return 0;
}

// reused records (no allocation per frame)
const L = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, col: 0, color: [0, 0, 0], colorEnd: [0, 0, 0], alpha: 1, alphaEnd: 0, drag: 0, gravity: 0, flicker: 0 };
const C0 = [0, 0, 0];
const WIND = { x: 0, z: 0 };
const PRJ = { px: 0, py: 0, mpp: 0.025 };
const CI = new Int32Array(32), CJ = new Int32Array(32), CU = new Float32Array(32); // the steel's cells this frame
const NI = new Int32Array(128), NJ = new Int32Array(128), NU = new Float32Array(128), NB = new Uint8Array(128); // the flame's cells
/** The index of cell (ci, cj) among the first n of I / J, or -1. */
const cellAt = (I, J, n, ci, cj) => {
  for (let k = 0; k < n; k++) if (I[k] === ci && J[k] === cj) return k;
  return -1;
};

const cmax = (c) => Math.max(c[0], c[1], c[2]);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** The flame's colour at heat h → C0. */
const heatCol = (h) => {
  const G = GREEN;
  if (h < G.hot0) {
    const s = clamp01((h - 0.15) / (G.hot0 - 0.15));
    for (let i = 0; i < 3; i++) C0[i] = G.cool[i] + (G.body[i] - G.cool[i]) * s;
  } else {
    const s = clamp01((h - G.hot0) / 0.25);
    for (let i = 0; i < 3; i++) C0[i] = G.body[i] + (G.hot[i] - G.body[i]) * s;
  }
  return C0;
};

export class SwordMystic {
  constructor(player) {
    this.player = player;
    this.game = player?.game ?? null;
    this.t = 0; // its own clock (fx time)
    this.vis = 0; // 0..1: how much of the tier is up
    this.tier = 0;
    this.n = 0; // licks spawned this frame (tests)
    this.w = 0; // flame marks written this frame (tests)
    this.heat = 0; // the flame's heat written this frame (tests)
    this.total = 0; // everything drawn so far (tests)
    /** Tests: called for every mark, (kind 'spawn' | 'flame', glyph, alpha, life, size, colour max x alpha). */
    this.onEmit = null;
    this.lb = null; // the marks' batch (built the first time the layer is on)
    this._lbTried = false;
    this._mcol = null; // mark → the hero atlas's column
    this.acc = 0; // licks owed
    this._cx = this._cy = this._cz = 0;
    this.sp = { k: '', n: 0, acc: 0, a0: 0 }; // the spell being written (its marks so far)
    this.surge = 0; // 0..1: how far a spell lifts the flame now (tests)
    this.pow = 0; // 0..1: how far the green he keeps has grown the flame (shotCut.power)
    this.flare = 0; // 1 as it is fed
    this.lit = 1; // x the steel's own lines, by what it holds
    this.lag = { x: 0, y: 0, on: false, tx: 0, ty: 0, tz: 0 }; // the point's way on the screen (cells), for its stream
    this._cap = MYSTIC.cells;
    this.front = -1; // the rite: the share of the blade below his fingers (-1: no rite)
    this.stowWas = 0; // the sword's put-away last frame (the burst follows its change)
    this.stowAcc = 0;
  }

  /** Back to its first frame (a level reset; the film rig stages every row alike). */
  reset() {
    this.t = this.vis = this.tier = this.acc = 0;
    if (this.lb) this._lbClear();
  }

  /** Per frame (player._updateFx). With the layer off it returns at once: nothing drawn. */
  update(dt) {
    this.n = this.w = 0;
    this.heat = 0;
    if (PICK.mode === '0') {
      if (this.lb?.count) this._lbClear(); // (switched off live: its marks go)
      return;
    }
    const P = this.player, g = this.game;
    const fdt = Math.max(Number.isFinite(g?.fxDt) ? g.fxDt : 0, Number.isFinite(dt) ? dt : 0);
    if (!(fdt > 0) || !P) return;
    const blade = (P.rig?.blade ?? P.rig?.sword)?.matrixWorld;
    const e = blade?.elements;
    const armed = !!P.rig?.loadout?.weapon;
    const hidden = P.state === 'flurry' || (P.state === 'plunge' && P.pl?.phase === 0) || P.object3d?.visible === false;
    const lb = this._letters();
    if (lb) lb.begin();
    if (!lb || !e || !armed || !P.alive || P.state === 'dead' || hidden) {
      if (lb) {
        lb.np = 0;
        lb.end();
      }
      return;
    }
    // Contact may already have moved the sword by the time the draw
    // starts. Keep the transform that actually emitted the loose sparks.
    if (P.anim?.tripoClip?.sw?.carry) (this.emitter ??= blade.clone()).copy(blade);
    this.t += fdt;
    // the tier (the hero's own streak; it comes up in ~1/rise s and drops at once)
    const t = Math.min(5, Math.max(0, streakTier(P.streak | 0)));
    if (t < this.tier) this.vis = 0;
    this.tier = t;
    this.vis = Math.min(1, this.vis + fdt * MYSTIC.rise);
    const cam = g.camera?.matrixWorld?.elements;
    this._cx = cam ? cam[8] * MYSTIC.lift : 0;
    this._cy = cam ? cam[9] * MYSTIC.lift : 0;
    this._cz = cam ? cam[10] * MYSTIC.lift : 0;
    // a spell (idles.js) lifts the flame toward the top tier while it plays
    const S = P.anim?.spell;
    this.surge = S && S.w > 0.01 ? S.w * spellSurge(S.kind, S.u) : 0;
    // the rite's front: the share of the blade below the fingers (they climb it over u 0.34 .. 0.72)
    this.front = S && S.w > 0.01 && S.kind === 'rite' && S.u > 0.3 && S.u < 0.84 ? smoothstep(0.34, 0.72, S.u) : -1;
    const W = g.shotCut?.on ? g.shotCut.power : null;
    this.pow = W?.k ?? 0;
    this.flare = W?.flare ?? 0;
    this._cap = this.pow > 0.02 ? BLAZE.cells : MYSTIC.cells;
    this._fdt = fdt;
    if (W) this._steel(Math.min(1, this.pow + 0.35 * this.flare * (this.pow > 0 ? 1 : 0)));
    const tt = Math.max(t, Math.min(5, Math.round(SPELL.surge * this.surge)));
    // the put-away: the flame envelopes only the steel still there; the burst writes the steel going
    const st = Number.isFinite(P.anim?.stow) ? Math.min(1, Math.max(0, P.anim.stow)) : 0;
    try {
      if (st < 0.97) this._flame(e, tt, 1 - st);
      if (st < 0.3) this._licks(e, tt, fdt);
      this._spell(e, fdt, S);
      this._stow(e, st);
    } catch (err) {
      console.error('[swordMystic]', err);
    }
    lb.flow(fdt, this.t);
    lb.end();
  }

  // ------------------------------------------------------------------ drawing
  /** The batch, built once (on this module's stream) and registered with the frame: it prints the
   *  HERO'S micro letters (the pipeline's own hero atlas, never disposed here) on his grid (snapped),
   *  with its own short soft depth. */
  _letters() {
    if (this.lb || this._lbTried) return this.lb;
    this._lbTried = true;
    const g = this.game, mr = Math.random;
    try {
      Math.random = rnd;
      const lb = new LetterBatch(g, 320 + BLAZE.cells, '|', { spawned: 320, snap: 1, rand: rnd });
      const order = pixelArtOrder();
      this._mcol = {};
      for (const k in MICRO) this._mcol[k] = order[MICRO[k]] ?? 0;
      // (in place of the batch's own: the hero's atlas and cell, followed as the frame size changes)
      lb._sync = () => {
        const Pl = g?.pipeline, art = Pl?.heroArt, c = Pl?.heroCell, U = lb.uniforms;
        if (c?.x > 0 && c?.y > 0) U.uCell.value.set(c.x, c.y);
        if (art?.texture && U.tArt.value !== art.texture) {
          U.tArt.value = art.texture;
          U.uCols.value = art.cols;
        }
      };
      if (lb.uniforms?.uSoft) lb.uniforms.uSoft.value = MYSTIC.soft;
      this.lb = lb;
      g?.pipeline?.registerParticles?.(this.lb);
    } catch (err) {
      console.error('[swordMystic] letters', err);
      this.lb = null;
    } finally {
      Math.random = mr;
    }
    return this.lb;
  }

  _lbClear() {
    this.lb.empty();
    this.lb.end();
  }

  /** Tier value from a table, blended toward the tier below while it comes up. */
  _k(arr, t) {
    const lo = arr[Math.max(0, t - 1)], hi = arr[t];
    return t > 0 ? lo + (hi - lo) * this.vis : hi;
  }

  _wind() {
    const W = this.game?.world?.life?.wind;
    WIND.x = 0;
    WIND.z = 0;
    if (W && typeof W.at === 'function') {
      const P = this.player.position;
      const o = W.at(P.x, P.z, WIND);
      if (o && Number.isFinite(o.x + o.z)) {
        WIND.x = o.x;
        WIND.z = o.z;
      }
    }
    return WIND;
  }

  // ------------------------------------------------------------------ licks: strokes climbing off the steel
  /** Strokes that leave the upper steel and climb (the batch snaps them to his grid: cell by cell),
   *  green cooling as they go: the flame's tongues tearing off. */
  _licks(e, t, fdt) {
    const K = FLAME.lick, z0 = DIM.forte + 0.1, z1 = (DIM.drawnTip ?? DIM.steelTip) - 0.02;
    this.acc = Math.min(MYSTIC.budget, this.acc + fdt * this._k(K.rate, t) * (1 + BLAZE.licks * this.pow * (1 + 2 * this.flare)));
    if (this.acc < 1) return;
    const w = this._wind(), lb = this.lb;
    while (this.acc >= 1 && this.n < MYSTIC.budget) {
      this.acc -= 1;
      const f = Math.sqrt(rnd()); // the upper steel more than the forte
      // (the more he holds the more of them, off the whole width of the flame; never from past the point)
      const pw = this.pow, xx = (rnd() < 0.5 ? -1 : 1) * (R(0.03, 0.09) + pw * R(0, 0.1)), zz = z0 + (z1 - z0) * f * (1 - 0.15 * pw);
      L.x = e[0] * xx + e[8] * zz + e[12] + this._cx;
      L.y = e[1] * xx + e[9] * zz + e[13] + this._cy;
      L.z = e[2] * xx + e[10] * zz + e[14] + this._cz;
      L.life = R(K.life[0], K.life[1]);
      L.vx = w.x * 0.2 + R(-0.05, 0.05);
      L.vy = R(K.rise[0], K.rise[1]);
      L.vz = w.z * 0.2 + R(-0.05, 0.05);
      L.color = GREEN.body;
      L.colorEnd = GREEN.cool;
      L.alpha = 0.8;
      L.alphaEnd = 0.1;
      L.drag = 0.5;
      L.gravity = 0;
      L.flicker = 0.3;
      if (!Number.isFinite(L.x + L.y + L.z) || L.y < 0.03) continue;
      const ch = TIP[Math.floor(rnd() * TIP.length)];
      L.col = this._mcol?.[ch] ?? 0;
      if (!lb.spawn(L)) break;
      this.n++;
      this.total++;
      this.onEmit?.('spawn', ch, L.alpha, L.life, 1, cmax(L.color) * L.alpha);
    }
  }

  // ------------------------------------------------------------------ spells: marks a spell writes (SPELL)
  _spell(e, fdt, S) {
    const sp = this.sp, lb = this.lb;
    if (!S || !(S.w > 0.02) || !S.kind || !lb) {
      sp.k = '';
      return;
    }
    const P = this.player, q = P.position, u = S.u, w = S.w;
    const tipZ = (DIM.drawnTip ?? DIM.steelTip) - 0.03;
    const tx = e[8] * tipZ + e[12], ty = e[9] * tipZ + e[13], tz = e[10] * tipZ + e[14];
    if (sp.k !== S.kind) {
      sp.k = S.kind;
      sp.n = 0;
      sp.acc = 0;
      sp.a0 = Math.atan2(tx - q.x, tz - q.z); // (the ring and the thread start where the point is)
    }
    if (!Number.isFinite(q.x + q.z + tx + ty + tz)) return;
    if (S.kind === 'rite') {
      const K = SPELL.rite;
      if (u < K.at[0] || u > K.at[1]) return;
      sp.acc = Math.min(8, sp.acc + fdt * K.rate * w);
      while (sp.acc >= 1) {
        sp.acc -= 1;
        this._mark(tx + R(-0.04, 0.04), ty + R(-0.02, 0.06), tz + R(-0.04, 0.04), R(-0.08, 0.08), R(K.rise[0], K.rise[1]), R(-0.08, 0.08), R(K.life[0], K.life[1]), 0.9, 0.3, 1);
      }
    } else if (S.kind === 'sigil') {
      const K = SPELL.sigil;
      const want = Math.floor(K.n * smoothstep(K.at[0], K.at[1], u) * Math.min(1, w * 1.5));
      while (sp.n < want) {
        const a = sp.a0 - (TAU * sp.n) / K.n; // (round from the point, his right to his front to his left)
        // all fade near together: the first written lives the longest
        const life = lerp(K.life[1], K.life[0], sp.n / K.n);
        sp.n++;
        this._mark(q.x + Math.sin(a) * K.r, K.y, q.z + Math.cos(a) * K.r, 0, 0.05, 0, life, 0.9, 0.5, 1);
      }
    } else if (S.kind === 'breath') {
      const K = SPELL.breath;
      if (u < K.at[0] || u > K.at[1]) return;
      const f = (u - K.at[0]) / (K.at[1] - K.at[0]);
      const a = sp.a0 - TAU * K.turns * f;
      // the last fifth: the thread closes in on the blade's middle
      const c = smoothstep(0.8, 1, f), mz = tipZ * 0.5;
      const mx = e[8] * mz + e[12], my = e[9] * mz + e[13], mzz = e[10] * mz + e[14];
      const x = lerp(q.x + Math.sin(a) * K.r, mx, c), y = lerp(K.y, my, c), z = lerp(q.z + Math.cos(a) * K.r, mzz, c);
      sp.acc = Math.min(6, sp.acc + fdt * K.rate * w);
      while (sp.acc >= 1) {
        sp.acc -= 1;
        this._mark(x + R(-0.03, 0.03), y + R(-0.03, 0.03), z + R(-0.03, 0.03), 0, R(0.02, 0.1), 0, K.life * R(0.8, 1.2), 0.9, 0.4, 1);
      }
    }
  }

  /** The put-away (idles.js STOW): as the sword goes (st rising) or comes back (falling), marks along the
   *  steel between the hilt and where its point is now, born hot and rising: it burns away into its flame
   *  and is drawn back out of it. A cut moment (st back to 0 at once) bursts the whole steel. */
  _stow(e, st) {
    const d = Math.abs(st - this.stowWas);
    this.stowWas = st;
    if (!(d > 1e-4) || !this.lb) return;
    const K = SPELL.stow, zt = (DIM.drawnTip ?? DIM.steelTip) - 0.02, z0 = DIM.forte * 0.5;
    this.stowAcc = Math.min(40, this.stowAcc + d * K.n);
    while (this.stowAcc >= 1) {
      this.stowAcc -= 1;
      // where the steel ends now (going: the part that just went; coming: the part just drawn)
      const z = z0 + (zt - z0) * Math.min(1, (1 - st) + rnd() * Math.max(0.15, d * 4));
      const xx = R(-0.035, 0.035);
      const x = e[0] * xx + e[8] * z + e[12], y = e[1] * xx + e[9] * z + e[13], zz = e[2] * xx + e[10] * z + e[14];
      if (!this._mark(x, y, zz, R(-0.06, 0.06), R(K.rise[0], K.rise[1]), R(-0.06, 0.06), R(K.life[0], K.life[1]), 0.9, 0.4, 1)) break;
    }
  }

  /** One mark of a spell: the flame's green, a stroke or a tiny letter (hot = 1: a tiny letter shape). */
  _mark(x, y, z, vx, vy, vz, life, alpha, flicker, hot) {
    L.x = x + this._cx;
    L.y = y + this._cy;
    L.z = z + this._cz;
    L.vx = vx;
    L.vy = vy;
    L.vz = vz;
    L.life = life;
    // (born at the flame's lit head, cooling to its tips: the spell's marks are the flame's hottest)
    L.color = GREEN.hot;
    L.colorEnd = GREEN.cool;
    L.alpha = Math.min(0.9, alpha);
    L.alphaEnd = 0;
    L.drag = 0.4;
    L.gravity = 0;
    L.flicker = flicker;
    if (!Number.isFinite(L.x + L.y + L.z)) return false;
    const set = hot ? HOT + BODY : BODY, ch = set[Math.floor(rnd() * set.length)];
    L.col = this._mcol?.[ch] ?? 0;
    if (!this.lb.spawn(L)) return false;
    this.n++;
    this.total++;
    this.onEmit?.('spawn', ch, L.alpha, L.life, 1, cmax(L.color) * L.alpha);
    return true;
  }

  // ------------------------------------------------------------------ the flame: marks enveloping the steel
  /** The steel's own lines (his part of the hero's table), as far toward the green-white of what it holds as `k` 0..1, and
   *  `lit` x as bright (player.js writes that). */
  _steel(k) {
    if (!(k > 0) && this.lit === 1) return;
    this.lit = 1 + BLAZE.lit * k;
    const U = this.game.U, ink = U?.uSelfPartInk?.value, rim = U?.uSelfPartRim?.value, I = HERO_INK.bladeTip, P = I.part;
    if (!ink?.[P] || !rim?.[P]) return;
    const B = (this._ink ??= bladeInk('bladeTip', I)), a = B.line, b = B.rimLine ?? B.line, c = BLAZE.ink;
    ink[P].x = a[0] + (c[0] - a[0]) * k;
    ink[P].y = a[1] + (c[1] - a[1]) * k;
    ink[P].z = a[2] + (c[2] - a[2]) * k;
    rim[P].x = b[0] + (c[0] - b[0]) * k;
    rim[P].y = b[1] + (c[1] - b[1]) * k;
    rim[P].z = b[2] + (c[2] - b[2]) * k;
  }

  /** The flame grown (BLAZE): thicker, hotter and faster round the steel, guard to point and never past it. Pointed tongues of it
   *  stand off the side it streams to (up, and back off the way the blade goes), a low fringe burns on the other; as it is
   *  fed, a hotter wave of it runs up the steel to the point. False: nowhere to draw it. */
  _blaze(n, e, z0, z1, proj, put, cw, chh, bx0, bx1, byTop) {
    const B = BLAZE, k = this.pow, fl = this.flare, q = this.player.position, lag = this.lag, r = chh / cw, t = this.t;
    if (!proj(e[8] * z0 + e[12], e[9] * z0 + e[13], e[10] * z0 + e[14])) return false;
    const hx = PRJ.px / cw, hy = PRJ.py / chh, X = e[8] * z1 + e[12], Y = e[9] * z1 + e[13], Z = e[10] * z1 + e[14];
    if (!proj(X, Y, Z)) return false;
    const tx = PRJ.px / cw, ty = PRJ.py / chh, cell = PRJ.mpp * cw, W = Math.min(26, (B.wide[0] + (B.wide[1] - B.wide[0]) * k) / cell);
    // the stream: up, and back off the way the point goes (round him: walking is no swing)
    const rx = X - q.x, ry = Y - q.y, rz = Z - q.z;
    let vx = 0, vy = 0;
    if (lag.on) {
      const s = Math.min(2, 0.05 / Math.max(1e-3, this._fdt));
      if (proj(X - (rx - lag.tx) * s, Y - (ry - lag.ty) * s, Z - (rz - lag.tz) * s)) {
        vx = PRJ.px / cw - tx;
        vy = (PRJ.py / chh - ty) * r;
      }
    } else lag.x = lag.y = 0;
    lag.on = true;
    lag.tx = rx;
    lag.ty = ry;
    lag.tz = rz;
    const f = 1 - Math.exp(-this._fdt * 24);
    lag.x += (vx - lag.x) * f;
    lag.y += (vy - lag.y) * f;
    const str = Math.min(1, Math.hypot(lag.x, lag.y) / 9), sx0 = lag.x * 0.3, sy0 = 1.4 + lag.y * 0.3, sl = Math.hypot(sx0, sy0) || 1, sx = sx0 / sl, sy = sy0 / sl;
    // the steel (cells; round at the eye), its side the stream goes to, and the way a tongue stands off it: never along it
    const ax = tx - hx, ay = (ty - hy) * r, L = Math.hypot(ax, ay);
    if (!(L > 1)) return true;
    const ux = ax / L, uy = ay / L, side = sy * ux - sx * uy, lee = side < 0 ? -1 : 1, nx = -uy * lee, ny = ux * lee;
    let tp = Math.max(0.6, Math.abs(side)), ta = 0.8 * (sx * ux + sy * uy);
    const tl = Math.hypot(tp, ta);
    tp /= tl;
    ta /= tl;
    const step = Math.max(1.7, B.step / cell), top = W * 1.45 * (1 + 0.45 * fl) + 1, far = top + 1.5, band = 1 - fl;
    const x0 = Math.max(0, Math.floor(Math.min(hx, tx) - far)), x1 = Math.ceil(Math.max(hx, tx) + far), y0 = Math.max(0, Math.floor(Math.min(hy, ty) - far / r)), y1 = Math.ceil(Math.max(hy, ty) + far / r);
    const cover = Math.min(1, B.cells / (L * W * 1.5 + 60)), pace = B.pace[0] + (B.pace[1] - B.pace[0]) * Math.max(k, str);
    for (let cj = y0; cj <= y1; cj++) {
      const cy = (cj + 0.5 - hy) * r, py = (cj + 0.5) * chh;
      for (let ci = x0; ci <= x1; ci++) {
        const cx = ci + 0.5 - hx, v = cx * ux + cy * uy, u = v / L, o = cx * nx + cy * ny;
        if (u <= 0.02 || u >= 0.985 || o > far || o < -far * 0.5) continue;
        const px = (ci + 0.5) * cw;
        if (px > bx0 && px < bx1 && py < byTop) continue;
        // where on the steel this cell's fire stands, and how thick it burns there: nothing at the point
        const m = o > 0 ? o / tp : -o, w0 = o > 0 ? v - m * ta : v, u0 = w0 / L;
        if (u0 <= 0 || u0 >= 1) continue;
        const thick = smoothstep(0, 0.2, u0) * (1 - 0.9 * smoothstep(0.45, 1, u0)), wave1 = fl > 0.02 ? Math.max(0, 1 - Math.abs(u0 - band) / 0.2) * Math.min(1, fl * 2) : 0;
        let h;
        if (o <= 0) {
          const R = 0.75 + W * 0.34 * thick * (1 + 0.6 * wave1);
          h = 1 - m / R;
        } else {
          // the tongues: a root of `step` cells each, to a point; each at its own height on its own clock
          const g = w0 / step + t * 0.9, i = Math.floor(g), c = Math.abs(g - i - 0.5) * 2, clock = t * pace * (0.75 + 0.5 * hash3(i, 1, 21)) + 9 * hash3(i, 2, 22), b = Math.floor(clock), a = clock - b;
          const tall = (0.45 + 0.75 * hash3(i, b, 23)) * (1 - 0.45 * Math.abs(2 * a - 1)), R = 0.8 + W * thick * (0.3 + 1.1 * tall * (1 - c)) * (1 + 0.35 * str) * (1 + 0.7 * wave1);
          h = 1 - m / R;
        }
        if (h < 0.04 || (cover < 1 && hash3(ci, cj, 3) >= cover) || (Math.abs(o) < 1.6 && cellAt(CI, CJ, n, ci, cj) >= 0)) continue;
        // (dark at the tips of it, green through it; pale on the steel, the more he holds)
        const hot = clamp01(1.35 - Math.abs(o) / (1.1 + 0.3 * W * k));
        put(ci, cj, 0.17 + 0.26 * h + (0.1 + 0.26 * k + 0.3 * wave1) * hot);
      }
    }
    return true;
  }

  /**
   * The steel's cells on his grid (forte → point) are found; the flame burns in the cells touching them
   * (never the steel's own, so its letters are never covered; at most one cell below it: a flame climbs).
   * A cell over his body (his torso's column below his head) is left out. One mark a lit cell, at the
   * steel's depth drawn a little toward the camera; each cell breathes on its own beat and re-rolls its
   * mark (the fire boils); from the top cells tongues climb and break off.
   */
  _flame(e, t, len = 1, lockCells = false) {
    const S = FLAME, P = this.player, lb = this.lb;
    const g = this.game, cam = g.camera, pl = g.pipeline;
    const m = cam?.matrixWorldInverse?.elements, pe = cam?.projectionMatrix?.elements, cp = cam?.matrixWorld?.elements;
    const W = pl?.width, H = pl?.height;
    if (!m || !pe || !cp || !(W > 8) || !(H > 8) || !(pe[5] > 0)) return;
    const cw = pl?.heroCell?.x > 0 ? pl.heroCell.x : 4, chh = pl?.heroCell?.y > 0 ? pl.heroCell.y : 4; // (his own grid)
    const proj = (x, y, z) => {
      const vx = m[0] * x + m[4] * y + m[8] * z + m[12], vy = m[1] * x + m[5] * y + m[9] * z + m[13], vz = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
      if (!(vz > 0.2)) return false;
      const px = (((vx * pe[0]) / vz) * 0.5 + 0.5) * W, py = (((vy * pe[5]) / vz) * 0.5 + 0.5) * H;
      if (!Number.isFinite(px + py)) return false;
      PRJ.px = px;
      PRJ.py = py;
      PRJ.mpp = (2 * vz) / (H * pe[5]);
      return true;
    };
    // his torso's column on the screen (below his head): no flame there
    const q = P.position;
    let bx0 = 1e9, bx1 = -1e9, byTop = -1e9;
    if (q && proj(q.x, q.y + 1.0, q.z)) {
      const half = S.body / PRJ.mpp;
      bx0 = PRJ.px - half;
      bx1 = PRJ.px + half;
      if (proj(q.x, q.y + S.head, q.z)) byTop = PRJ.py;
    }
    // the steel's cells, forte → point (each once)
    const zt = DIM.drawnTip ?? DIM.steelTip, z1 = DIM.forte + (zt - DIM.forte) * len, z0 = DIM.forte + (z1 - DIM.forte) * S.from;
    let n = 0;
    for (let s = 0; s <= 24 && n < CI.length; s++) {
      const u = s / 24, zz = z0 + (z1 - z0) * u;
      if (!proj(e[8] * zz + e[12], e[9] * zz + e[13], e[10] * zz + e[14])) continue;
      const ci = Math.floor(PRJ.px / cw), cj = Math.floor(PRJ.py / chh);
      if (cellAt(CI, CJ, n, ci, cj) >= 0) continue;
      CI[n] = ci;
      CJ[n] = cj;
      CU[n] = u;
      n++;
    }
    if (n === 0) return;
    // the envelope: the cells touching them (not the steel's own), each once
    let nn = 0, topJ = -1e9;
    for (let k = 0; k < n; k++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const ci = CI[k] + dx, cj = CJ[k] + dy;
          if (cellAt(CI, CJ, n, ci, cj) >= 0) continue;
          const o = cellAt(NI, NJ, nn, ci, cj);
          if (o >= 0) {
            if (CU[k] > NU[o]) NU[o] = CU[k];
            if (dy >= 0) NB[o] = 0;
            continue;
          }
          if (nn >= NI.length) continue;
          // not on him: his torso's column below his head
          const cx = (ci + 0.5) * cw, cy = (cj + 0.5) * chh;
          if (cx > bx0 && cx < bx1 && cy < byTop) continue;
          NI[nn] = ci;
          NJ[nn] = cj;
          NU[nn] = CU[k];
          NB[nn] = dy < 0 ? 1 : 0;
          if (cj > topJ) topJ = cj;
          nn++;
        }
      }
    }
    // the anchor: the blade's middle at its depth (cell centres are placed round it)
    const zm = (z0 + z1) * 0.5, ax0 = e[8] * zm + e[12], ay0 = e[9] * zm + e[13], az0 = e[10] * zm + e[14];
    if (!proj(ax0, ay0, az0)) return;
    const ax = PRJ.px, ay = PRJ.py, mpp = PRJ.mpp;
    // With a close perspective camera, lifting the whole flame parallel
    // to the lens axis pushes the outer letters several cells sideways.
    // Scale their offsets from screen centre onto the nearer depth plane.
    const bias = lockCells && cam.isPerspectiveCamera ? 2 * MYSTIC.lift / (H * pe[5]) : 0;
    const sg = this.surge, fr = this.front;
    const heat0 = this._k(S.heat, t) + SPELL.heat * sg, tip = this._k(S.tip, t), cover = Math.max(this._k(S.cover, t), sg);
    const tongue = S.tongue[t] + Math.round(SPELL.tongue * sg), tp = Math.max(this._k(S.tongueP, t), 0.7 * sg), clock = this.t;
    const G = GREEN, col = this._mcol;
    const put = (ci, cj, h) => {
      if (this.w >= this._cap) return;
      const px = (ci + 0.5) * cw, py = (cj + 0.5) * chh;
      const ox = (px - ax) * mpp - (px - W * 0.5) * bias, oy = (py - ay) * mpp - (py - H * 0.5) * bias;
      // the cell's centre at the steel's depth (the camera's right / up axes), drawn toward the camera
      const x = ax0 + cp[0] * ox + cp[4] * oy + this._cx, y = ay0 + cp[1] * ox + cp[5] * oy + this._cy, z = az0 + cp[2] * ox + cp[6] * oy + this._cz;
      if (!(y > 0.05) || !Number.isFinite(x + y + z)) return;
      // the mark: a stroke at a cool tip, a tiny letter in the body, a dense mark at the hot heart; it
      // re-rolls `boil` times a second on its own beat
      const roll = hash3(ci, cj, Math.floor(clock * S.boil + hash3(cj, ci, 5) * 3));
      const set = h < G.tip ? TIP : h >= G.hot0 ? HOT : BODY;
      const ch = set[Math.floor(roll * set.length)];
      const c = heatCol(h), a = G.alpha[0] + (G.alpha[1] - G.alpha[0]) * clamp01((h - 0.15) / 0.4);
      lb.put(x, y, z, 0, col?.[ch] ?? 0, 0, c, a);
      this.w++;
      this.heat += h;
      this.total++;
      this.onEmit?.('flame', ch, a, 0, 1, cmax(c) * a);
    };
    if (this.pow > 0.02 && this._blaze(n, e, z0, z1, proj, put, cw, chh, bx0, bx1, byTop)) return;
    this.lag.on = false;
    for (let k = 0; k < nn; k++) {
      const ci = NI[k], cj = NJ[k], u = NU[k];
      // its own beat: lit while its hash is under the coverage
      const beat = Math.floor(clock * S.beat + hash3(ci, cj, 7) * 4);
      if (hash3(ci, cj, beat) >= cover) continue;
      let h = heat0 + tip * u * u;
      if (fr >= 0 && u > fr) h *= SPELL.dim; // (the rite: above the fingers the flame waits)
      if (NB[k]) h *= S.below;
      put(ci, cj, h);
      // a tongue off the top: nothing of the steel or the flame above it
      if (!(tongue > 0) || cellAt(CI, CJ, n, ci, cj + 1) >= 0 || cellAt(NI, NJ, nn, ci, cj + 1) >= 0) continue;
      const slot = Math.floor(clock * S.tongueRate + hash3(ci, 3, 11) * 3);
      if (hash3(ci, slot, 13) >= tp * (cj === topJ ? 1.5 : 1)) continue;
      const Lt = 1 + Math.floor(hash3(ci, slot, 17) * tongue);
      const ph = clock * S.tongueRate + hash3(ci, 3, 11) * 3 - slot; // 0..1 through the slot
      const lift = Math.floor(ph * 2.2); // the tongue climbs as it goes, and breaks off the flame late
      for (let kk = 1; kk <= Lt; kk++) put(ci, cj + kk + lift, Math.min(h, 0.3) * (1 - (0.25 * kk) / Lt));
    }
  }
}
