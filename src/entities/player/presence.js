// AN OUTFIT'S PRESENCE (2026-11-28, ADR-291's fourth pass; the owner, of costume 11: "somehow make him feel mystique
// and powerful as well"; shown three, they picked the sway, and one wisp: "lets also have the wisp just be 1 not too
// big but not too small wisp that interacts and stays around the player"). For a look that asks for one
// (HERO_LOOKS[...].presence: a list of these, today costume 11's ['sway', 'wisp']); `?presence=` (the Lab's row)
// shows another: `look` (the default: the look's own), `off`, or one of
//   sway   the cloak heavy and alive: a slow swell of its flare while he stands and gusts of the wind on its hem, so it
//          is always moving and stands off his back enough to be seen from the side (anim.js reads a streamer's
//          `breeze` and `windPush`, set here)
//   wisp   ONE wisp at his side: a small clump of bright lavender letters with a short fading tail, circling him
//          slowly at shoulder height, falling behind when he runs, swirling in close and brightening as he strikes
//   wisps  tiny faint lavender letters drifting off the cloak's torn hem like smoke, more of them while he moves
//   aura   on a heavy attack and on the light chain's finisher, a short dark-violet pulse of tiny letters: a ring
//          that runs out from his feet and a few rising round him
// The letters are the living world's tiny letters (world/life/letterBatch.js, the house font), drifting on the
// world's one wind (STYLE.md "The living world"); never Math.random (a seeded stream). Nothing is built or drawn
// while it is off or the look does not ask for it; no allocation a frame.
import { LetterBatch } from '../../world/life/letterBatch.js';
import { HERO_LOOKS } from './gear/looks.js';
import { DIM } from './heroDims.js';

// THE FAIRY'S WAYS (2026-11-29; the owner: "make gcd have way more dynamic cool fun idle poses and actions, same with
// the fairy. have it done fun cute cool cool stuff"; asked, they ticked every one offered). `?fairy=0` none (the
// circle as before), `all`, or a comma list of:
//   loops    now and then a loop-the-loop, a figure-eight on its way round, or a dart away and back
//   perch    standing still a while, he gets a visitor: it lands on his left shoulder or the top of his head and sits
//            there twinkling slowly, and flies off when he moves, strikes or it has sat long enough
//   explore  it wanders off a few metres to look at the grass, hovers there turning, and comes back
//   burst    a little burst of its sparkle letters when it lands, takes off, ends a loop or is startled
//   startle  when he strikes or is hit it zips away behind his back and hides there, then comes back
// The hero's antics that call it (antics.js perch, palm, shoo: `anim.antic`) always take it where they say: onto the
// blade's point, onto his palm, buzzing round his face. No `location` (the headless suites): none.
export const FAIRY_WAYS = Object.freeze(['loops', 'perch', 'explore', 'burst', 'startle']);
export const FAIRY_IDS = Object.freeze(['0', 'all', ...FAIRY_WAYS]);
function fairyParse(v) {
  if (v == null) return [];
  const s = String(v).trim();
  if (s === '' || s === '0' || s === 'off') return [];
  if (s === 'all' || s === '1' || s === 'on') return FAIRY_WAYS.slice();
  const want = s.split(',').map((x) => x.trim());
  return FAIRY_WAYS.filter((n) => want.includes(n));
}
// (the owner's picks, 2026-11-29: every way but the bursts (`burst`, shown on film: turned down))
export const FAIRY_DEFAULT = 'loops,perch,explore,startle';
// (`hide`: hidden behind his body, `?fairyHide=1`; built when the owner asked, then left out of the defaults on
// 2026-11-30: drawn over him as before)
const FAIRY = { on: [], hide: false };
try {
  FAIRY.on = fairyParse(typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fairy') ?? FAIRY_DEFAULT : '0');
  FAIRY.hide = typeof location !== 'undefined' && new URLSearchParams(location.search).get('fairyHide') === '1';
} catch {
  FAIRY.on = [];
}
/** The fairy's ways on now (a list). */
export const fairyWays = () => FAIRY.on;
/** Lab / tests: '0', 'all', a way or a comma list. Returns the ways now on, joined ('' none). */
export function setFairy(v) {
  FAIRY.on = fairyParse(v);
  return FAIRY.on.join(',');
}
const fairyHas = (w) => FAIRY.on.includes(w);
/** Lab / tests: the fairy hidden behind his body (true) or drawn over him (false, the default). */
export function setFairyHide(on) {
  FAIRY.hide = !!on;
  return FAIRY.hide;
}
export const fairyHide = () => FAIRY.hide;
/** Its numbers: the gaps between its own moves (s), each move's length (s) and size (m), the springs (rad/s) it
 *  follows with, the perch's places (his left shoulder's top in the chest's axes, his crown in the head's: m), the
 *  calls' places (the circle round his head [r, rad/s, up], his face, the buzz's zigzag, where it sulks), the burst. */
export const FAIRY_TUNING = {
  gap: [3.5, 8],
  loop: { dur: 1.0, r: 0.3, k: 24 },
  eight: { dur: 1.5, r: 0.32, k: 22 },
  dart: { out: 0.3, hold: 0.4, dist: [1.6, 2.4], up: 0.35, k: 20 },
  perch: { after: 2.5, sit: [5, 8], k: [12, 45], shoulder: [0.02, 0.09, -0.01], crown: [0, 0.27, -0.01] },
  explore: { dist: [2.4, 3.8], y: [0.3, 0.75], hover: [1.6, 2.6], r: 0.13, k: 4.5, far: 6.5 },
  startle: { dur: 1.0, back: 1.5, side: 0.45, up: 0.45, k: 20 },
  // (the calls glide: in (onto the point / the palm / to his face), off (round his head), away (the shoo): s; the arc's
  // rise (m), the circle round his head [r, rad/s, up])
  call: { k: [13, 45], glide: [1.1, 1.0, 1.3], arc: 0.12, circle: [0.4, 2.6, 0.14], face: [0, 0.15, 0.3], zig: [0.12, 8, 0.05, 6], away: [1.0, 1.8, 0.9], vmax: 2.4, home: 0.7 },
  burst: { n: 14, speed: [0.5, 1.2], life: [0.3, 0.6] },
  sitTwinkle: 0.35, // (the twinkle's rate while it sits: of its own)
  // his body as the camera sees it, for hiding the fairy behind him (_seen): m from his feet [from, to], the radius of
  // his body and of his head (above `neck`), the soft edge, and how far before the letter the body must stand
  body: { y: [0.05, 1.86], r: 0.24, head: 0.13, neck: 1.6, soft: 0.05, gap: 0.08 },
};
const STARTLE_ON = new Set(['attack', 'heavy', 'charge', 'plunge', 'flurry', 'iai', 'stagger', 'knockdown', 'guardBreak']);
const STRIKES = new Set(['attack', 'heavy']);

export const PRESENCE_IDS = Object.freeze(['look', 'off', 'sway', 'wisp', 'wisps', 'aura']);
/** `?wispLook=old`: the wisp as the clump it was (PRESENCE.wisp). */
function WISP_OLD() {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('wispLook') === 'old';
  } catch {
    return false;
  }
}
/** Its numbers. wisps: letters a second standing / at a run, life (s), rise (m/s), the wind's share, the colour
 *  and its end, alpha. sway: the flare's swell [extra out, rate] and the wind's push on the hem. aura: letters in
 *  the ring and rising, the ring's speed (m/s), life, colours, alpha. */
export const PRESENCE = {
  wisps: { rate: [16, 44], life: [1.2, 2.4], rise: [0.18, 0.42], wind: 0.55, spread: 0.14, color: [0.66, 0.56, 0.95], end: [0.2, 0.15, 0.34], alpha: 0.8 },
  sway: { breeze: [0.2, 0.6], push: 0.14, gust: [0.09, 0.8, 2.1] },
  // the wisp: its circle (radius, height, rad/s idle / striking), its spring (rad/s), how far behind his travel it
  // falls (s), its bob (m, rad/s), the core's letters and size (m), the tail's letters (one a frame), colours
  // (the owner, 2026-11-29: "make the wisp following around much smaller and look like a ascii dot/fairy": the
  // FAIRY, the default: one bright twinkling star with a dot at its side and a short sparkle trail, flitting (`flit`:
  // m and rad/s of three small wanders on its circle) and twinkling (`twinkle`: the share of its light that pulses,
  // rad/s); `?wispLook=old` the clump of 11 letters with a 14-letter tail as before)
  wisp: WISP_OLD() ? { r: 0.8, y: 1.5, spin: [0.65, 2.6], k: 7, behind: 0.28, bob: [0.07, 1.7], core: 11, size: 0.07, tail: 14, hot: [0.86, 0.76, 1.22], color: [0.6, 0.5, 0.94], end: [0.18, 0.12, 0.34], alpha: 0.9, flit: null, twinkle: null }
    : { r: 0.75, y: 1.55, spin: [0.7, 2.4], k: 9, behind: 0.24, bob: [0.05, 1.9], core: 2, size: 0.028, tail: 6, hot: [1.0, 0.92, 1.3], color: [0.7, 0.6, 1.0], end: [0.24, 0.18, 0.4], alpha: 0.95, flit: [0.07, 3.3, 0.05, 4.1, 0.07, 2.7], twinkle: [0.3, 9] },
  aura: { ring: 56, rise: 22, speed: [2.2, 3.4], life: [0.42, 0.7], color: [0.62, 0.32, 1.05], end: [0.12, 0.04, 0.26], alpha: 0.8 },
};
const CHARS = ".,'`~:*-|o/\\+";
const MAX = 520;
// The round wisp (ADR-wisp-circle, 2026-12-10; the owner: "the wisp needs to look like a perfect circle but made in
// ascii ... with some very subtle halo/aura around it", the fairy's star and trail read as a leaf; then, of a first
// try at 2-3 times its size in stroke letters: "i dont want to increase its size ... its too blocky"). `?wispLook=`:
// `ring` a ring of single dots, `orb` the ring with a bright dot in its middle; none: today's fairy. Then (2026-12-11:
// "i want the wisp to be the size of #1 but just a perfect circle"): the fairy's own size, about 6 px across at
// 720p, as measured on film (the 8 px ring before: r 3.6, 12 dots). The owner picked the orb, "but make it smaller"
// (2026-12-11), then "still too big ... the faint halo around it isn't visible": the default, a bright core of
// 3 px (four dots at r 0.6 round one), smaller than the fairy's star, and its halo out at 3.6 px, brighter; `?wispLook=fairy` the
// fairy's star and trail before, `ring` the hollow ring (r 2.0). Its letters sit on true circles facing the camera
// (radii in 720p pixels; the letter cell is 5 x 8 of them, LetterBatch, but a '.' lights one pixel, so a dozen of them make a smooth ring); `rings`:
// each its radius, letters and letter (`edge`: stroke letters along the curve, - | / \), `core` the bright one.
// Its halo: `n` faint dots round it at `r` times its radius, `a` their alpha, turning `spin` rad/s.
const WISP_CIRCLES = {
  ring: { rings: [{ r: 2.0, n: 8, ch: '.' }], halo: { n: 12, r: 2.1, a: 0.2, spin: 0.6 } },
  orb: { rings: [{ r: 0, n: 1, ch: '.', core: true }], halo: { n: 9, r: 2.8, a: 0.55, spin: 0.35, abs: true } },
};
// How it moves (ADR-wisp-circle, 2026-12-11; the owner: "the wisp movement looks too fast and like its stuck on him
// instead of being natural and seeming like its own being"). `?wispMove=old`: the circle round him at his heels on a
// stiff spring, flitting 3-4 times a second, spinning fast while he strikes. The default `drift`: it keeps a place of
// its own near him that wanders slowly round him and in and out (`turn` rad/s [base, swing, swing's rate], `r` m
// [near, far, rate]), the place itself following him lazily (`follow` /s, `catch` /s past `far` m), on a soft spring
// (`k` rad/s, `zeta`); its own small wander (`wander` m, rad/s, two slow rates a side) and float (`bob` m, rad/s, a
// second slower swell), the wind's push (`wind`); its own moves (loops, darts, the startle...) at `pace` of their
// speed, their springs no stiffer than `kMax`.
export const WISP_DRIFT = { turn: [0.2, 0.22, 0.11], r: [0.6, 1.05, 0.17], follow: 2, catch: 4, far: 1.8, k: 3.4, zeta: 0.85, wander: [0.11, 0.83, 1.27, 0.61, 1.09], bob: [0.08, 0.9, 0.05, 0.33], wind: 0.18, pace: 0.6, kMax: 4.5 };
// Out of his way (2026-12-11; the owner: "make it so the gcd can never clip through the wisp. the wisp needs to get
// out of its way if gcd is going to run through it"): it is never inside his body (`r` m round his axis, up to `top`
// m over his feet), and when his path for the next `ahead` s passes within `path` m of it, it slips aside off that
// path to `room` m, at up to `flee` m/s. Not while it sits on him or flies to his call (the shoulder, the sword, the
// palm: there it is meant to touch him). `?wispClear=0` turns it off.
export const WISP_CLEAR = { r: 0.45, top: 2.05, ahead: 0.55, path: 0.6, room: 0.75, flee: 5 };
const CLEAR = { on: true };
try {
  CLEAR.on = typeof location === 'undefined' || new URLSearchParams(location.search).get('wispClear') !== '0';
} catch {
  CLEAR.on = true;
}
/** Lab / tests: the wisp keeps out of his way (true, the default) or not. */
export function setWispClear(on) {
  CLEAR.on = !!on;
  return CLEAR.on;
}
function WISP_MOVE() {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('wispMove') === 'old' ? 'old' : 'drift';
  } catch {
    return 'drift';
  }
}
const WISP_MOV = { id: WISP_MOVE() };
/** Lab / tests: how the wisp moves ('drift' the default, 'old' the circle before); returns the id now set. */
export function setWispMove(v) {
  WISP_MOV.id = v === 'old' ? 'old' : 'drift';
  return WISP_MOV.id;
}
function WISP_LOOK() {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wispLook') : null;
    return v === 'fairy' ? '' : v && (v === 'old' || WISP_CIRCLES[v]) ? v : 'orb';
  } catch {
    return 'orb';
  }
}
const WISP_PICK = { id: WISP_LOOK() };
/** Lab / tests: the wisp's look ('' the fairy's star before, 'old', or a key of WISP_CIRCLES); returns the id now set. */
export function setWispLook(v) {
  WISP_PICK.id = v === 'old' || WISP_CIRCLES[v] ? v : '';
  return WISP_PICK.id;
}
export const WISP_LOOKS = Object.freeze(Object.keys(WISP_CIRCLES));
const read = () => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('presence') : null;
    return PRESENCE_IDS.includes(v) ? v : 'look';
  } catch {
    return 'look';
  }
};
const PICK = { id: read() };
export const presenceMode = () => PICK.id;
/** Lab / tests: pick one (anything unknown: the look's own). Returns the id now set. */
export function setPresence(id) {
  PICK.id = PRESENCE_IDS.includes(id) ? id : 'look';
  return PICK.id;
}

let seed = 0x5e11a7;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const WIND = { x: 0, z: 0 };
const NONE = Object.freeze([]);
const ONE = Object.freeze({ sway: ['sway'], wisp: ['wisp'], wisps: ['wisps'], aura: ['aura'] });
const TAU = Math.PI * 2;
const _q = { x: 0, y: 0, z: 0 }, _q2 = { x: 0, y: 0, z: 0 };
const smooth01 = (v) => { const s = v < 0 ? 0 : v > 1 ? 1 : v; return s * s * (3 - 2 * s); };
const _can = [];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const _o = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, col: 1, color: [1, 1, 1], colorEnd: [0, 0, 0], alpha: 1, alphaEnd: 0, drag: 0.6, gravity: 0, flicker: 0 };

export class Presence {
  constructor(player) {
    this.player = player;
    this.game = player.game;
    this.lb = null;
    this._tried = false;
    this.t = 0;
    this.acc = 0; // wisps owed
    this.auraRec = null; // the attack whose pulse has fired
    this.pulses = 0; // (tests)
    this.spawned = 0; // (tests)
    this._swayOn = false;
    // the wisp: where it is, its speed, its angle round him, its tail (a ring of past places), how lit it is
    this.wp = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, th: 0, lit: 0, on: false };
    this.wc = { x: 0, z: 0, th: 0, on: false }; // (drifting: the centre it keeps near him, its angle round it)
    this.tail = new Float32Array(PRESENCE.wisp.tail * 3);
    this.tn = 0;
    this.wispFrames = 0; // (tests)
    // the fairy's mind (FAIRY_WAYS): what it is doing, for how long, where it is going; its target this frame
    this.fm = { mode: 'orbit', t: 0, dur: 0, wait: FAIRY_TUNING.gap[0], ax: 0, ay: 0, az: 0, sat: false, still: 0, lastState: '', lastAtk: null, call: '', leg: '', gt: 0, gd: 0, gx: 0, gy: 0, gz: 0, side: 1, which: 0, done: false, landed: false, off: false, away: false };
    this.ft = { x: 0, y: 0, z: 0, k: 9 };
    this.twp = 0;
    this.fairyMoves = 0; // (tests: its own moves started)
    this.bursts = 0; // (tests)
    this.sitFrames = 0; // (tests: frames it sat on him, on the blade or on the palm)
  }

  /** The modes in force for this hero now (a list): none unless his look asks for a presence; `look` its own. */
  modes() {
    const L = HERO_LOOKS[this.player?.look], own = L?.presence;
    if (!own) return NONE;
    if (PICK.id === 'look') return Array.isArray(own) ? own : NONE;
    return PICK.id === 'off' ? NONE : ONE[PICK.id] ?? NONE;
  }

  /** (one word for the tests and the Lab: the modes joined, or 'off') */
  mode() {
    const m = this.modes();
    return m.length ? m.join('+') : 'off';
  }

  update(dt) {
    const P = this.player, g = this.game;
    const ms = this.modes();
    const fdt = Math.max(Number.isFinite(g?.fxDt) ? g.fxDt : 0, Number.isFinite(dt) ? dt : 0);
    if (fdt > 0) this.t += fdt;
    this._sway(ms.includes('sway'));
    const wisp = ms.includes('wisp'), wisps = ms.includes('wisps'), aura = ms.includes('aura');
    if (!wisp) this.wp.on = false;
    if (!wisp && !wisps && !aura) {
      if (this.lb && this.lb.np) {
        this.lb.begin();
        this.lb.np = 0;
        this.lb.end();
      }
      return;
    }
    if (!(fdt > 0) || !P) return;
    const lb = this._letters();
    if (!lb) return;
    lb.begin();
    try {
      if (P.alive && P.state !== 'dead' && P.object3d?.visible !== false) {
        if (wisps) this._wisps(fdt);
        if (aura) this._aura();
        if (wisp) this._wisp(fdt);
      } else this.wp.on = false;
    } catch (err) {
      console.error('[presence]', err);
    }
    lb.flow(fdt, this.t);
    lb.end();
  }

  _letters() {
    if (this.lb || this._tried) return this.lb;
    this._tried = true;
    const g = this.game, mr = Math.random;
    try {
      Math.random = rnd;
      this.lb = new LetterBatch(g, MAX, CHARS, { additive: false, spawned: MAX, rand: rnd });
      g?.pipeline?.registerParticles?.(this.lb);
    } catch (err) {
      console.error('[presence] letters', err);
      this.lb = null;
    } finally {
      Math.random = mr;
    }
    return this.lb;
  }

  _wind() {
    const W = this.game?.world?.life?.wind, P = this.player.position;
    WIND.x = 0;
    WIND.z = 0;
    if (W && typeof W.at === 'function') {
      const o = W.at(P.x, P.z, WIND);
      if (o && Number.isFinite(o.x + o.z)) {
        WIND.x = o.x;
        WIND.z = o.z;
      }
    }
    return WIND;
  }

  /** The cloak's hem: a point on a streamer's lower edge, in the world (into _o.x/y/z). */
  _hem(S) {
    const j = S?.segs?.[1], e = j?.matrixWorld?.elements;
    if (!e) return false;
    const w = S.w?.[2] ?? 0.3, L = S.len?.[1] ?? 0.4;
    const x = (rnd() - 0.5) * w, y = -L * (0.85 + 0.2 * rnd());
    _o.x = e[0] * x + e[4] * y + e[12];
    _o.y = e[1] * x + e[5] * y + e[13];
    _o.z = e[2] * x + e[6] * y + e[14];
    return Number.isFinite(_o.x + _o.y + _o.z);
  }

  _wisps(dt) {
    const W = PRESENCE.wisps, P = this.player, lb = this.lb, st = P.rig?.streamers;
    if (!st?.length) return;
    const v = P.vel, sp = v ? Math.hypot(v.x, v.z) : 0, run = Math.min(1, sp / 5);
    this.acc += dt * (W.rate[0] + (W.rate[1] - W.rate[0]) * run);
    const wd = this._wind();
    while (this.acc >= 1) {
      this.acc -= 1;
      if (!this._hem(st[(rnd() * st.length) | 0])) continue;
      _o.vx = wd.x * W.wind + (rnd() - 0.5) * W.spread - (v?.x ?? 0) * 0.15;
      _o.vz = wd.z * W.wind + (rnd() - 0.5) * W.spread - (v?.z ?? 0) * 0.15;
      _o.vy = W.rise[0] + (W.rise[1] - W.rise[0]) * rnd();
      _o.life = W.life[0] + (W.life[1] - W.life[0]) * rnd();
      _o.col = lb.col(CHARS[(rnd() * CHARS.length) | 0]);
      _o.color = W.color;
      _o.colorEnd = W.end;
      _o.alpha = W.alpha * (0.5 + 0.5 * rnd());
      _o.alphaEnd = 0;
      _o.drag = 0.9;
      _o.gravity = 0;
      _o.flicker = 0.25;
      if (!lb.spawn(_o)) break;
      this.spawned++;
    }
  }

  _aura() {
    const P = this.player, a = P.atk, d = a?.def;
    if (!a || !d || a.pending || this.auraRec === a) return;
    const big = (P.state === 'heavy' || d.heavy || (d.kind === 'light' && d.combo === 5)) && a.t >= d.windup;
    if (!big) return;
    this.auraRec = a;
    this.pulses++;
    const A = PRESENCE.aura, lb = this.lb, p = P.position;
    for (let k = 0; k < A.ring + A.rise; k++) {
      const ring = k < A.ring, an = ring ? (k / A.ring) * Math.PI * 2 + rnd() * 0.1 : rnd() * Math.PI * 2;
      const s = A.speed[0] + (A.speed[1] - A.speed[0]) * rnd(), r = ring ? 0.25 : 0.2 + 0.35 * rnd();
      _o.x = p.x + Math.sin(an) * r;
      _o.z = p.z + Math.cos(an) * r;
      _o.y = ring ? 0.06 + 0.05 * rnd() : 0.2 + 1.3 * rnd();
      _o.vx = Math.sin(an) * (ring ? s : 0.3);
      _o.vz = Math.cos(an) * (ring ? s : 0.3);
      _o.vy = ring ? 0.1 : 0.9 + 0.8 * rnd();
      _o.life = A.life[0] + (A.life[1] - A.life[0]) * rnd();
      _o.col = lb.col(CHARS[(rnd() * CHARS.length) | 0]);
      _o.color = A.color;
      _o.colorEnd = A.end;
      _o.alpha = A.alpha;
      _o.alphaEnd = 0;
      _o.drag = ring ? 2.2 : 1.2;
      _o.gravity = 0;
      _o.flicker = 0.1;
      if (!lb.spawn(_o)) break;
      this.spawned++;
    }
  }

  /** The wisp: a damped spring toward a point circling him (faster while he strikes, closer in), set back along his
   *  travel and pushed by the wind, bobbing; drawn each frame as a small clump of letters (WRITTEN: put) with a tail
   *  of its last places fading out behind it, brighter while he strikes. */
  _wisp(dt) {
    const W = PRESENCE.wisp, P = this.player, w = this.wp, lb = this.lb, p = P.position;
    const a = P.atk, d = a?.def, striking = !!(a && d && !a.pending && (P.state === 'attack' || P.state === 'heavy'));
    w.lit += ((striking ? 1 : 0) - w.lit) * Math.min(1, dt * (striking ? 10 : 2.5));
    w.th = (w.th + dt * (W.spin[0] + (W.spin[1] - W.spin[0]) * w.lit)) % TAU;
    const v = P.vel ?? { x: 0, z: 0 }, wd = this._wind(), r = W.r * (1 - 0.35 * w.lit);
    const tx0 = p.x + Math.sin(w.th) * r - v.x * W.behind + wd.x * 0.08;
    const tz0 = p.z + Math.cos(w.th) * r - v.z * W.behind + wd.z * 0.08;
    let ty = p.y + W.y + W.bob[0] * Math.sin(this.t * W.bob[1]) + 0.12 * w.lit;
    // (the fairy flits: three small wanders on its circle, at rates that never line up)
    let fx = 0, fz = 0;
    if (W.flit) {
      const F = W.flit, t = this.t;
      fx = F[0] * Math.sin(t * F[1]);
      ty += F[2] * Math.sin(t * F[3] + 1.1);
      fz = F[4] * Math.cos(t * F[5] + 0.4);
    }
    let tx = tx0 + fx, tz = tz0 + fz;
    const drift = W.flit && WISP_MOV.id === 'drift';
    if (drift) {
      // (its own place near him: the centre follows him lazily, the place wanders round it slowly)
      const D = WISP_DRIFT, t = this.t, c = this.wc;
      if (!c.on) {
        c.x = p.x;
        c.z = p.z;
        c.on = true;
      }
      const gap = Math.hypot(p.x - c.x, p.z - c.z), fr = 1 - Math.exp(-dt * (gap > D.far ? D.catch : D.follow));
      c.x += (p.x - c.x) * fr;
      c.z += (p.z - c.z) * fr;
      c.th = (c.th + dt * (D.turn[0] + D.turn[1] * Math.sin(t * D.turn[2]))) % TAU;
      w.th = c.th;
      const rr = D.r[0] + (D.r[1] - D.r[0]) * (0.5 + 0.5 * Math.sin(t * D.r[2] + 0.7));
      const A = D.wander;
      tx = c.x + Math.sin(c.th) * rr + A[0] * (Math.sin(t * A[1]) + 0.6 * Math.sin(t * A[3] + 2.1)) + wd.x * D.wind;
      tz = c.z + Math.cos(c.th) * rr + A[0] * (Math.cos(t * A[2] + 0.4) + 0.6 * Math.sin(t * A[4] + 1.3)) + wd.z * D.wind;
      ty = p.y + W.y + D.bob[0] * Math.sin(t * D.bob[1]) + D.bob[2] * Math.sin(t * D.bob[3] + 1.9) + 0.06 * w.lit;
    }
    if (!w.on) {
      this.wc.on = false;
      w.x = tx;
      w.y = ty;
      w.z = tz;
      w.vx = w.vy = w.vz = 0;
      this.fm.mode = 'orbit';
      this.fm.sat = false;
      for (let i = 0; i < W.tail; i++) {
        this.tail[i * 3] = tx;
        this.tail[i * 3 + 1] = ty;
        this.tail[i * 3 + 2] = tz;
      }
      w.on = true;
    }
    // the fairy's own ways and the hero's calls may send it elsewhere (this.ft: its target and its spring)
    const FT = this.ft;
    FT.x = tx;
    FT.y = ty;
    FT.z = tz;
    FT.k = drift ? WISP_DRIFT.k : W.k;
    if (W.flit) this._mind(dt, FT);
    // (drifting, its own moves go at its own unhurried pace: only a perch it sits on and the hero's calls hold tight)
    if (drift && !this.fm.sat && this.fm.mode !== 'call') FT.k = Math.min(FT.k, WISP_DRIFT.kMax);
    const free = CLEAR.on && !this.fm.sat && this.fm.mode !== 'call' && this.fm.mode !== 'perch';
    if (free) this._clearPath(FT);
    // (in steps short enough for its stiffest spring: a frame's hitch never throws it)
    const k = FT.k, c = 2 * (drift ? WISP_DRIFT.zeta : 0.7) * k, n = Math.min(8, Math.max(1, Math.ceil((dt * k) / 0.25))), h = dt / n;
    for (let s = 0; s < n; s++) {
      w.vx += (k * k * (FT.x - w.x) - c * w.vx) * h;
      w.vy += (k * k * (FT.y - w.y) - c * w.vy) * h;
      w.vz += (k * k * (FT.z - w.z) - c * w.vz) * h;
      w.x += w.vx * h;
      w.y += w.vy * h;
      w.z += w.vz * h;
    }
    if (free) this._clearBody();
    if (!Number.isFinite(w.x + w.y + w.z)) {
      w.on = false;
      return;
    }
    // the tail: its last places, one a frame
    const T = this.tail, nT = W.tail;
    this.tn = (this.tn + 1) % nT;
    T[this.tn * 3] = w.x;
    T[this.tn * 3 + 1] = w.y;
    T[this.tn * 3 + 2] = w.z;
    // the round wisp: a circle of letters facing the camera and its faint halo, no tail
    const circ = WISP_CIRCLES[WISP_PICK.id];
    if (circ && this._circle(circ, w, W, dt)) {
      this.wispFrames++;
      return;
    }
    // the core: a small clump of letters round its centre, turning, the brightest in the middle
    const sz = W.size * (1 + 0.4 * w.lit), al = W.alpha * (W.twinkle ? 1 - W.twinkle[0] * (0.5 + 0.5 * Math.sin(this._twk(dt, W.twinkle[1]))) : 1);
    for (let i = 0; i < W.core; i++) {
      const u = i / W.core, ang = u * TAU * 2.3 + this.t * (1.3 + 0.9 * (i & 1)), rr = sz * (i === 0 ? 0 : 0.35 + 0.65 * ((i * 0.618) % 1));
      const x = w.x + Math.cos(ang) * rr, y = w.y + Math.sin(ang * 1.3) * rr * 0.8, z = w.z + Math.sin(ang) * rr;
      const hot = i < 3 ? 1 : 0;
      const seen = this._seen(x, y, z);
      if (seen > 0.01) lb.put(x, y, z, 1, lb.col(hot ? '*' : CHARS[(i * 3) % 6]), 0, hot ? W.hot : W.color, seen * al * (hot ? 1 : 0.75 + 0.25 * w.lit));
    }
    // the tail, fading, the newest nearest
    for (let j = 1; j < nT; j++) {
      const q = ((this.tn - j) % nT + nT) % nT, f = 1 - j / nT;
      const c3 = f > 0.5 ? W.color : W.end;
      const seen = this._seen(T[q * 3], T[q * 3 + 1], T[q * 3 + 2]);
      if (seen > 0.01) lb.put(T[q * 3], T[q * 3 + 1], T[q * 3 + 2], 1, lb.col(j & 1 ? '.' : "'"), 0, c3, seen * al * 0.7 * f * f);
    }
    this.wispFrames++;
  }

  /** Out of his way (WISP_CLEAR), before its spring: where his path for the next moment passes near it, its target
   *  moves aside off that path, to the side it is already on, and it starts aside at once (its spring alone is too
   *  slow for a run). */
  _clearPath(T) {
    const C = WISP_CLEAR, P = this.player, p = P.position, w = this.wp, v = P.vel;
    if (w.y > p.y + C.top) return;
    const vx = Number.isFinite(v?.x) ? v.x : 0, vz = Number.isFinite(v?.z) ? v.z : 0, sp = Math.hypot(vx, vz);
    // (the nearest point to it on his path: from where he stands to where he will be)
    const dx = vx * C.ahead, dz = vz * C.ahead, L2 = dx * dx + dz * dz;
    const u = L2 > 1e-6 ? clamp01(((w.x - p.x) * dx + (w.z - p.z) * dz) / L2) : 0;
    const qx = p.x + dx * u, qz = p.z + dz * u, need = u > 0 ? C.path : C.r;
    let ox = w.x - qx, oz = w.z - qz, d = Math.hypot(ox, oz);
    // its target, too, is kept off his path (it would only fly back in)
    const tu = L2 > 1e-6 ? clamp01(((T.x - p.x) * dx + (T.z - p.z) * dz) / L2) : 0;
    const tqx = p.x + dx * tu, tqz = p.z + dz * tu, td = Math.hypot(T.x - tqx, T.z - tqz);
    if (d >= need && td >= need) return;
    // (aside: across his way, to the side it is on; standing, straight out from him)
    let nx, nz;
    if (sp > 0.3) {
      const sx = -vz / sp, sz = vx / sp, side = ox * sx + oz * sz >= 0 ? 1 : -1;
      nx = sx * side;
      nz = sz * side;
    } else if (d > 1e-4) {
      nx = ox / d;
      nz = oz / d;
    } else {
      nx = 1;
      nz = 0;
    }
    if (td < need) {
      // (the target set aside of the path, as far along it as it was)
      T.x = tqx + nx * C.room;
      T.z = tqz + nz * C.room;
    }
    if (d < need) {
      // (it starts aside now: its speed off the path at least what the danger calls for)
      const want = C.flee * (1 - d / need) + sp * 0.5, have = w.vx * nx + w.vz * nz;
      if (have < want) {
        w.vx += (want - have) * nx;
        w.vz += (want - have) * nz;
      }
    }
  }

  /** Out of his way, after its spring: never inside his body (WISP_CLEAR.r round his axis), its speed into him gone. */
  _clearBody() {
    const C = WISP_CLEAR, p = this.player.position, w = this.wp;
    if (w.y > p.y + C.top) return;
    const ox = w.x - p.x, oz = w.z - p.z, d = Math.hypot(ox, oz);
    if (d >= C.r) return;
    let nx = 1, nz = 0;
    if (d > 1e-4) {
      nx = ox / d;
      nz = oz / d;
    } else {
      const yw = Number.isFinite(this.player.yaw) ? this.player.yaw : 0;
      nx = Math.cos(yw);
      nz = -Math.sin(yw);
    }
    w.x = p.x + nx * C.r;
    w.z = p.z + nz * C.r;
    const vin = w.vx * nx + w.vz * nz;
    if (vin < 0) {
      w.vx -= vin * nx;
      w.vz -= vin * nz;
    }
  }

  /** The round wisp (WISP_CIRCLES): its cells laid out on the camera's plane round the wisp's centre, at the size a
   *  letter cell has at that depth, and its halo of faint dots. False when there is no camera to lay it out on. */
  _circle(C, w, W, dt) {
    const cam = this.game?.camera, e = cam?.matrixWorld?.elements, m = cam?.matrixWorldInverse?.elements, lb = this.lb;
    if (!e || !m || !lb) return false;
    const dep = -(m[2] * w.x + m[6] * w.y + m[10] * w.z + m[14]);
    if (!(dep > 0.05)) return true;
    // (metres per 720p pixel at that depth)
    const px = (2 * dep * Math.tan(((Number.isFinite(cam.fov) ? cam.fov : 60) * Math.PI) / 180 / 2)) / 720;
    const rx = e[0] * px, ry = e[1] * px, rz = e[2] * px, ux = e[4] * px, uy = e[5] * px, uz = e[6] * px;
    const seen = this._seen(w.x, w.y, w.z);
    if (seen <= 0.01) return true;
    const tw = W.twinkle ? 1 - W.twinkle[0] * 0.6 * (0.5 + 0.5 * Math.sin(this._twk(dt, W.twinkle[1]))) : 1;
    const al = W.alpha * tw * seen;
    let R = 0;
    C.rings.forEach((ring, ri) => {
      R = Math.max(R, ring.r);
      const edge = ring.ch === 'edge', col = edge ? 0 : lb.col(ring.ch);
      // (the inner rings turn a little against each other: it shimmers, the outline stays still)
      const turn = edge || ri === 0 ? 0 : this.t * (ri & 1 ? -0.8 : 0.6);
      for (let k = 0; k < ring.n; k++) {
        const th = (k / ring.n) * TAU + Math.PI / 2 + turn, ox = Math.cos(th) * ring.r, oy = Math.sin(th) * ring.r;
        let c = col;
        if (edge) {
          // the tangent's slope, 0..180 degrees: - / | \
          const sl = ((Math.atan2(Math.cos(th), -Math.sin(th)) * 180) / Math.PI + 360) % 180;
          c = lb.col(sl < 22.5 || sl >= 157.5 ? '-' : sl < 67.5 ? '/' : sl < 112.5 ? '|' : '\\');
        }
        const c3 = ring.core || ri === 0 ? W.hot : W.color, a = ring.core || ri === 0 ? 1 : 0.5 + 0.3 * w.lit;
        lb.put(w.x + rx * ox + ux * oy, w.y + ry * ox + uy * oy, w.z + rz * ox + uz * oy, 1, c, 0, c3, al * a);
      }
    });
    // the halo: faint dots on a wider circle, turning slowly, each breathing a little on its own
    const H = C.halo, RH = H.abs ? H.r : R * H.r, dot = lb.col('.');
    for (let k = 0; k < H.n; k++) {
      const ang = (k / H.n) * TAU + this.t * H.spin, ox = Math.cos(ang) * RH, oy = Math.sin(ang) * RH;
      const br = 0.6 + 0.4 * Math.sin(this.t * 2.3 + k * 1.7);
      lb.put(w.x + rx * ox + ux * oy, w.y + ry * ox + uy * oy, w.z + rz * ox + uz * oy, 1, dot, 0, W.color, al * H.a * br * (1 + w.lit));
    }
    return true;
  }

  /** How much of a letter at (x, y, z) shows (0..1): none where the hero's body stands between it and the camera (the
   *  owner, 2026-11-29: "it seems like the fairy still shows when its behind the player, it should not show". The
   *  letters' soft depth test does not see the hero's printed figure, so his body is a soft-edged column here: the
   *  segment from the camera to the letter, its nearest approach to his axis; within FAIRY_TUNING.body's radius at a
   *  height his body has, with the body nearer the camera than the letter, hidden). No allocation. */
  _seen(x, y, z) {
    const cam = this.game?.camera, P = this.player?.position, m = cam?.matrixWorldInverse?.elements;
    if (!m || !P || !FAIRY.hide) return 1;
    const B = FAIRY_TUNING.body;
    // (view space: x right, y up, the depth -z; the projection is (x, y) / depth)
    const lz = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
    if (!(lz > 0.05)) return 1;
    const lx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / lz, ly = (m[1] * x + m[5] * y + m[9] * z + m[13]) / lz;
    // his body's column: from his feet to the top of his head, on his axis
    const fx = P.x, fz = P.z, y0 = P.y + B.y[0], y1 = P.y + B.y[1];
    const az = -(m[2] * fx + m[6] * y0 + m[10] * fz + m[14]), bz = -(m[2] * fx + m[6] * y1 + m[10] * fz + m[14]);
    if (!(az > 0.05 && bz > 0.05)) return 1;
    const ax = (m[0] * fx + m[4] * y0 + m[8] * fz + m[12]) / az, ay = (m[1] * fx + m[5] * y0 + m[9] * fz + m[13]) / az;
    const bx = (m[0] * fx + m[4] * y1 + m[8] * fz + m[12]) / bz, by = (m[1] * fx + m[5] * y1 + m[9] * fz + m[13]) / bz;
    const sx = bx - ax, sy = by - ay, ss = sx * sx + sy * sy;
    const t = ss > 1e-12 ? Math.min(1, Math.max(0, ((lx - ax) * sx + (ly - ay) * sy) / ss)) : 0;
    const dx = lx - (ax + sx * t), dy = ly - (ay + sy * t), dep = az + (bz - az) * t;
    // (the letter must lie beyond his body there)
    const ahead = lz - dep;
    if (ahead < B.gap) return 1;
    const R = (P.y + B.y[0] + (B.y[1] - B.y[0]) * t > P.y + B.neck ? B.head : B.r) / dep, soft = B.soft / dep;
    const d = Math.sqrt(dx * dx + dy * dy);
    const cover = 1 - Math.min(1, Math.max(0, (d - (R - soft)) / (2 * soft)));
    const v = 1 - cover * Math.min(1, (ahead - B.gap) / B.soft);
    return Number.isFinite(v) ? v : 1;
  }

  /** The twinkle's phase: its rate, slower while it sits. */
  _twk(dt, rate) {
    this.twp = (this.twp + dt * rate * (this.fm.sat ? FAIRY_TUNING.sitTwinkle : 1)) % (TAU * 1000);
    return this.twp;
  }

  /** A point on the hero's rig (x, y, z in `joint`'s axes) in the world, into _q; false when it is not there. */
  _rigAt(joint, x, y, z) {
    const e = joint?.matrixWorld?.elements;
    if (!e) return false;
    _q.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    _q.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    _q.z = e[2] * x + e[6] * y + e[10] * z + e[14];
    return Number.isFinite(_q.x + _q.y + _q.z);
  }

  /** A little burst of sparkle letters at (x, y, z) (the `burst` way). */
  _burst(x, y, z) {
    if (!fairyHas('burst') || !this.lb) return;
    const B = FAIRY_TUNING.burst, W = PRESENCE.wisp, lb = this.lb;
    this.bursts++;
    for (let i = 0; i < B.n; i++) {
      const a = (i / B.n) * TAU + rnd() * 0.4, el = (rnd() - 0.35) * 1.6, sp = B.speed[0] + (B.speed[1] - B.speed[0]) * rnd();
      _o.x = x;
      _o.y = y;
      _o.z = z;
      _o.vx = Math.cos(a) * Math.cos(el) * sp;
      _o.vy = Math.sin(el) * sp;
      _o.vz = Math.sin(a) * Math.cos(el) * sp;
      _o.life = B.life[0] + (B.life[1] - B.life[0]) * rnd();
      _o.col = lb.col(i % 3 === 0 ? '*' : i % 3 === 1 ? '.' : "'");
      _o.color = W.hot;
      _o.colorEnd = W.end;
      _o.alpha = W.alpha;
      _o.alphaEnd = 0;
      _o.drag = 2.6;
      _o.gravity = 0;
      _o.flicker = 0.3;
      if (!lb.spawn(_o)) break;
      this.spawned++;
    }
  }

  /** The fairy's mind (FAIRY_WAYS and the hero's calls): may move its target T (x, y, z) and its spring T.k. */
  _mind(dt, T) {
    const F = this.fm, FT = FAIRY_TUNING, P = this.player, p = P.position, w = this.wp, r = P.rig;
    const v = P.vel, sp = v ? Math.hypot(v.x ?? 0, v.z ?? 0) : 0;
    const yw = Number.isFinite(P.yaw) ? P.yaw : 0, fx = Math.sin(yw), fz = Math.cos(yw);
    F.still = sp < 0.2 && P.state === 'idle' ? F.still + dt : 0;
    F.t += dt * (WISP_MOV.id === 'drift' ? WISP_DRIFT.pace : 1);
    // the hero's call (antics.js: the blade, the palm, his face): before anything of its own
    const AN = P.anim?.antic, call = AN && AN.kind && AN.w > 0.05 ? AN.kind : '';
    if (call) {
      if (F.call !== call) {
        F.call = call;
        F.side = rnd() < 0.5 ? -1 : 1;
        F.landed = F.off = F.away = F.sat = false;
        F.leg = '';
        F.mode = 'call';
      }
      if (this._call(call, AN.u, T, dt)) {
        F.mode = 'call';
        return;
      }
      // (a leg just ended: home from where it is, a glide)
      if (F.leg) {
        F.leg = '';
        this._home();
      }
    } else if (F.call) {
      F.call = '';
      F.leg = '';
      F.wait = FT.gap[0];
    }
    if (F.mode === 'call') this._home();
    // startled: he strikes or is hit
    const st = P.state, atk = P.atk ?? null;
    const fresh = (st !== F.lastState && STARTLE_ON.has(st)) || (STRIKES.has(st) && atk && atk !== F.lastAtk);
    F.lastState = st;
    F.lastAtk = atk;
    if (fresh && fairyHas('startle')) {
      if (F.mode !== 'startle' || F.sat) this._burst(w.x, w.y, w.z);
      if (F.mode !== 'startle') this.fairyMoves++;
      F.mode = 'startle';
      F.t = 0;
      F.sat = false;
      F.side = rnd() < 0.5 ? -1 : 1;
    }
    if (F.mode === 'startle') {
      const S = FT.startle;
      if (F.t > S.dur && !STARTLE_ON.has(st)) {
        this._home();
        F.wait = FT.gap[0] * 0.6;
      } else {
        T.x = p.x - fx * S.back + fz * S.side * F.side;
        T.z = p.z - fz * S.back - fx * S.side * F.side;
        T.y = p.y + PRESENCE.wisp.y + S.up + 0.05 * Math.sin(this.t * 13);
        T.k = S.k;
        return;
      }
    }
    if (F.mode === 'home') {
      F.gt += dt;
      if (this._glide(T, T.x, T.y, T.z, FT.call.home, 0.06) >= 1) F.mode = 'orbit';
      else return;
    }
    // its own moves, one every FT.gap s
    if (F.mode === 'orbit') {
      F.sat = false;
      F.wait -= dt;
      if (F.wait > 0) return;
      F.wait = FT.gap[0] + (FT.gap[1] - FT.gap[0]) * rnd();
      const can = _can;
      can.length = 0;
      // (drifting, it plays only while he stands or walks: running, it keeps up with him)
      if (fairyHas('loops') && (WISP_MOV.id !== 'drift' || sp < 2.5)) can.push('loop', 'eight', 'dart');
      if (fairyHas('perch') && F.still > FT.perch.after) can.push('perch', 'perch');
      if (fairyHas('explore') && sp < 2.5) can.push('explore');
      if (!can.length) return;
      F.mode = can[(rnd() * can.length) | 0];
      F.t = 0;
      F.sat = F.done = false;
      this.fairyMoves++;
      if (F.mode === 'dart') {
        const a = rnd() * TAU, d = FT.dart.dist[0] + (FT.dart.dist[1] - FT.dart.dist[0]) * rnd();
        F.ax = w.x + Math.sin(a) * d;
        F.az = w.z + Math.cos(a) * d;
        F.ay = w.y + FT.dart.up;
      } else if (F.mode === 'explore') {
        const E = FT.explore, a = rnd() * TAU, d = E.dist[0] + (E.dist[1] - E.dist[0]) * rnd();
        F.ax = p.x + Math.sin(a) * d;
        F.az = p.z + Math.cos(a) * d;
        F.ay = p.y + E.y[0] + (E.y[1] - E.y[0]) * rnd();
        F.dur = E.hover[0] + (E.hover[1] - E.hover[0]) * rnd();
      } else if (F.mode === 'perch') {
        F.which = rnd() < 0.55 ? 0 : 1;
        F.dur = FT.perch.sit[0] + (FT.perch.sit[1] - FT.perch.sit[0]) * rnd();
      }
    }
    if (F.mode === 'loop' || F.mode === 'eight') {
      // (drawn in the plane of its way round him: the circle's tangent)
      const L = F.mode === 'loop' ? FT.loop : FT.eight, s = clamp01(F.t / L.dur), ph = TAU * s;
      const tgx = Math.cos(w.th), tgz = -Math.sin(w.th);
      const a = L.r * Math.sin(ph), b = F.mode === 'loop' ? L.r * (1 - Math.cos(ph)) : L.r * 0.6 * Math.sin(2 * ph);
      T.x += tgx * a;
      T.z += tgz * a;
      T.y += b;
      T.k = L.k;
      if (s >= 1) {
        F.mode = 'orbit';
        this._burst(w.x, w.y, w.z);
      }
      return;
    }
    if (F.mode === 'dart') {
      const D = FT.dart;
      if (F.t >= D.out + D.hold) {
        this._home();
        return;
      }
      T.x = F.ax;
      T.y = F.ay + 0.04 * Math.sin(this.t * 9);
      T.z = F.az;
      T.k = D.k;
      if (!F.done && F.t >= D.out) {
        F.done = true;
        this._burst(w.x, w.y, w.z);
      }
      return;
    }
    if (F.mode === 'explore') {
      const E = FT.explore, far = Math.hypot(F.ax - p.x, F.az - p.z);
      if (!F.done && Math.hypot(w.x - F.ax, w.z - F.az) < 0.4) {
        F.done = true;
        F.t = 0;
      }
      if (far > E.far || STARTLE_ON.has(st) || (F.done && F.t > F.dur) || (!F.done && F.t > 6)) {
        this._home();
        return;
      }
      const a = this.t * 3, rr = F.done ? E.r : 0;
      T.x = F.ax + Math.cos(a) * rr;
      T.z = F.az + Math.sin(a) * rr;
      T.y = F.ay + 0.05 * Math.sin(this.t * 2.3);
      T.k = E.k;
      return;
    }
    if (F.mode === 'perch') {
      const Pe = FT.perch, U = r?.arms?.L?.upper?.position;
      const at = F.which === 0 ? this._rigAt(r?.chest, (U?.x ?? DIM.shoulder[0]) + Pe.shoulder[0], (U?.y ?? DIM.shoulder[1]) + Pe.shoulder[1], Pe.shoulder[2]) : this._rigAt(r?.head, Pe.crown[0], Pe.crown[1], Pe.crown[2]);
      if (!at || sp > 0.6 || st !== 'idle' || F.t > F.dur + 2) {
        if (F.sat) {
          this._burst(w.x, w.y, w.z);
          w.vy += 1.4; // (a hop off)
        }
        F.sat = false;
        F.mode = 'orbit';
        return;
      }
      T.x = _q.x;
      T.y = _q.y;
      T.z = _q.z;
      if (!F.sat && Math.hypot(w.x - _q.x, w.y - _q.y, w.z - _q.z) < 0.06) {
        F.sat = true;
        this._burst(w.x, w.y, w.z);
      }
      T.k = F.sat ? Pe.k[1] : Pe.k[0];
      if (F.sat) this.sitFrames++;
    }
  }

  /** Glide (the calls: the owner, 2026-11-29, of the first films: "the fairy speed is too fast going onto the point of
   *  the sword ... it goes in and out of the palm too fast ... it jumps away from gcd too fast"): from where it was when
   *  this leg began (F.gx/gy/gz) to (x, y, z), eased over `dur` s on a little arc `arc` m up, followed tightly. T set;
   *  returns how far along (0..1). */
  _glide(T, x, y, z, dur, arc) {
    const F = this.fm;
    // (the leg's length, set on its first frame: long enough that its fastest moment stays under call.vmax m/s, the
    // smootherstep peaking at 1.875 x the mean)
    if (!(F.gd > 0)) F.gd = Math.max(dur, (1.875 * Math.hypot(x - F.gx, y - F.gy, z - F.gz)) / FAIRY_TUNING.call.vmax);
    const s = clamp01(F.gt / F.gd), e = s * s * s * (s * (s * 6 - 15) + 10);
    T.x = F.gx + (x - F.gx) * e;
    T.y = F.gy + (y - F.gy) * e + arc * Math.sin(Math.PI * s);
    T.z = F.gz + (z - F.gz) * e;
    T.k = FAIRY_TUNING.call.k[1];
    return s;
  }

  /** Back to its circle round him (after a call, a look round the grass, a dart, a fright): a glide, not the spring's
   *  pull (from 2-3 m off the spring threw it at 8-10 m/s). */
  _home() {
    const F = this.fm, w = this.wp;
    F.mode = 'home';
    F.gt = 0;
    F.gd = 0;
    F.gx = w.x;
    F.gy = w.y;
    F.gz = w.z;
    F.sat = false;
  }

  /** Round his head (the calls' take-off), slowly: into _q2 (false when his head is not there). */
  _circleAt() {
    const C = FAIRY_TUNING.call;
    if (!this._rigAt(this.player.rig?.head, 0, DIM.skull?.[1] ?? 0.14, 0)) return false;
    const a = this.t * C.circle[1];
    _q2.x = _q.x + Math.cos(a) * C.circle[0];
    _q2.z = _q.z + Math.sin(a) * C.circle[0];
    _q2.y = _q.y + C.circle[2];
    return true;
  }

  /** The hero's call (antics.js, `anim.antic`): onto the blade's point ('blade'), his palm ('palm'), round his face
   *  ('buzz'), at u of his action: each leg a glide (in, then off). Sets T and returns true while it says where;
   *  false: its own way again. */
  _call(kind, u, T, dt) {
    const F = this.fm, C = FAIRY_TUNING.call, P = this.player, r = P.rig, w = this.wp;
    const u0 = kind === 'blade' ? 0.16 : kind === 'palm' ? 0.14 : 0.06, u1 = kind === 'blade' ? 0.68 : kind === 'palm' ? 0.74 : 0.5;
    if (u < u0) return false;
    const leg = u < u1 ? 'in' : 'off';
    if (F.leg !== leg) {
      F.leg = leg;
      F.gt = 0;
      F.gd = 0;
      F.gx = w.x;
      F.gy = w.y;
      F.gz = w.z;
    }
    F.gt += Number.isFinite(dt) ? dt : 0;
    if (leg === 'off') {
      if (!F.off) {
        F.off = true;
        F.sat = false;
        this._burst(w.x, w.y, w.z);
      }
      if (kind !== 'buzz') {
        // up off it and round his head, unhurried
        if (u >= 0.95 || !this._circleAt()) return false;
        this._glide(T, _q2.x, _q2.y, _q2.z, C.glide[1], C.arc);
        return true;
      }
      // off it goes (a glide away, not a jump), sulks there a while, and comes back of its own
      if (u >= 0.84) return false;
      if (!F.away) {
        F.away = true;
        const yw = Number.isFinite(P.yaw) ? P.yaw : 0, fx = Math.sin(yw), fz = Math.cos(yw), p = P.position;
        F.ax = p.x + fx * C.away[0] + fz * C.away[1] * F.side;
        F.az = p.z + fz * C.away[0] - fx * C.away[1] * F.side;
        F.ay = p.y + PRESENCE.wisp.y + C.away[2];
      }
      this._glide(T, F.ax + 0.05 * Math.sin(this.t * 2.1), F.ay + 0.04 * Math.sin(this.t * 3.3), F.az, C.glide[2], C.arc * 1.5);
      return true;
    }
    let ok = false;
    if (kind === 'blade') ok = this._rigAt(r?.sword, 0, 0, DIM.drawnTip ?? DIM.steelTip ?? 0.93);
    else if (kind === 'palm') {
      const L = r?.arms?.L, a = L?.wrist ?? L?.fore, b = L?.point;
      if (a && this._rigAt(a, 0, 0, 0)) {
        const ax = _q.x, ay = _q.y, az = _q.z;
        if (b && this._rigAt(b, 0, 0, 0)) {
          _q.x = ax + (_q.x - ax) * 0.45;
          _q.y = ay + (_q.y - ay) * 0.45;
          _q.z = az + (_q.z - az) * 0.45;
        } else {
          _q.x = ax;
          _q.y = ay;
          _q.z = az;
        }
        ok = true;
      }
    } else ok = this._rigAt(r?.head, C.face[0], C.face[1], C.face[2]);
    if (!ok) return false;
    if (kind === 'buzz') {
      // (glides up to his face, then the zigzag grows in)
      const Z = C.zig, yw = Number.isFinite(P.yaw) ? P.yaw : 0, g = smooth01(F.gt / C.glide[0]), o = g * Z[0] * Math.sin(this.t * Z[1]);
      this._glide(T, _q.x + Math.cos(yw) * o, _q.y + g * Z[2] * Math.sin(this.t * Z[3]), _q.z - Math.sin(yw) * o, C.glide[0], C.arc);
      return true;
    }
    const s = this._glide(T, _q.x, _q.y + 0.03, _q.z, C.glide[0], C.arc);
    if (!F.landed && s >= 1 && Math.hypot(w.x - T.x, w.y - T.y, w.z - T.z) < 0.06) {
      F.landed = true;
      this._burst(w.x, w.y, w.z);
    }
    F.sat = F.landed;
    if (F.sat) this.sitFrames++;
    return true;
  }

  /** The heavy cloak: the streamers' `breeze` (a slow swell of their flare while near still) and `windPush` (the
   *  wind on the hem, anim.js; and `player.gale` { x, z }, what a boss's beam on his blade blows at him:
   *  combat/shotcut/duel.js); cleared when off. */
  _sway(on) {
    const st = this.player?.rig?.streamers;
    if (!st) return;
    if (!on) {
      if (this._swayOn) for (const S of st) {
        if (S._presenceBreeze) S.breeze = S._presenceBreeze[0];
        S._presenceBreeze = null;
        S.windPush = null;
      }
      this._swayOn = false;
      return;
    }
    const W = PRESENCE.sway, wd = this._wind(), P = this.player, B = P.gale;
    // (the gusts: along the wind, or, when it is still, behind him; swelling and easing at two rates)
    let gx = wd.x, gz = wd.z;
    const gl = Math.hypot(gx, gz);
    if (gl > 1e-3) {
      gx /= gl;
      gz /= gl;
    } else {
      const yw = P.yaw ?? 0;
      gx = -Math.sin(yw);
      gz = -Math.cos(yw);
    }
    const t = this.t, G = W.gust, g = G[0] * (0.55 + 0.3 * Math.sin(t * G[1]) + 0.15 * Math.sin(t * G[2] + 1.1));
    for (const S of st) {
      if (!S._presenceBreeze) {
        S._presenceBreeze = [S.breeze ?? null];
        S.breeze = W.breeze;
      }
      S.windPush ??= [0, 0];
      S.windPush[0] = wd.x * W.push + gx * g + (B ? B.x : 0);
      S.windPush[1] = wd.z * W.push + gz * g + (B ? B.z : 0);
    }
    this._swayOn = true;
  }
}
