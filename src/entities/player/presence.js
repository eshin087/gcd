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
const CHARS = ".,'`~:*";
const MAX = 520;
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
    this.tail = new Float32Array(PRESENCE.wisp.tail * 3);
    this.tn = 0;
    this.wispFrames = 0; // (tests)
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
    const tx = tx0 + fx, tz = tz0 + fz;
    if (!w.on) {
      w.x = tx;
      w.y = ty;
      w.z = tz;
      w.vx = w.vy = w.vz = 0;
      for (let i = 0; i < W.tail; i++) {
        this.tail[i * 3] = tx;
        this.tail[i * 3 + 1] = ty;
        this.tail[i * 3 + 2] = tz;
      }
      w.on = true;
    }
    const k = W.k, c = 2 * 0.7 * k;
    w.vx += (k * k * (tx - w.x) - c * w.vx) * dt;
    w.vy += (k * k * (ty - w.y) - c * w.vy) * dt;
    w.vz += (k * k * (tz - w.z) - c * w.vz) * dt;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    w.z += w.vz * dt;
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
    // the core: a small clump of letters round its centre, turning, the brightest in the middle
    const sz = W.size * (1 + 0.4 * w.lit), al = W.alpha * (W.twinkle ? 1 - W.twinkle[0] * (0.5 + 0.5 * Math.sin(this.t * W.twinkle[1])) : 1);
    for (let i = 0; i < W.core; i++) {
      const u = i / W.core, ang = u * TAU * 2.3 + this.t * (1.3 + 0.9 * (i & 1)), rr = sz * (i === 0 ? 0 : 0.35 + 0.65 * ((i * 0.618) % 1));
      const x = w.x + Math.cos(ang) * rr, y = w.y + Math.sin(ang * 1.3) * rr * 0.8, z = w.z + Math.sin(ang) * rr;
      const hot = i < 3 ? 1 : 0;
      lb.put(x, y, z, 1, lb.col(hot ? '*' : CHARS[(i * 3) % 6]), 0, hot ? W.hot : W.color, al * (hot ? 1 : 0.75 + 0.25 * w.lit));
    }
    // the tail, fading, the newest nearest
    for (let j = 1; j < nT; j++) {
      const q = ((this.tn - j) % nT + nT) % nT, f = 1 - j / nT;
      const c3 = f > 0.5 ? W.color : W.end;
      lb.put(T[q * 3], T[q * 3 + 1], T[q * 3 + 2], 1, lb.col(j & 1 ? '.' : "'"), 0, c3, al * 0.7 * f * f);
    }
    this.wispFrames++;
  }

  /** The heavy cloak: the streamers' `breeze` (a slow swell of their flare while near still) and `windPush` (the
   *  wind on the hem, anim.js); cleared when off. */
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
    const W = PRESENCE.sway, wd = this._wind(), P = this.player;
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
      S.windPush[0] = wd.x * W.push + gx * g;
      S.windPush[1] = wd.z * W.push + gz * g;
    }
    this._swayOn = true;
  }
}
