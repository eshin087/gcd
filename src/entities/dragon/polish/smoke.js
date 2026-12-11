import { LetterBatch } from '../../../world/life/letterBatch.js';
import { mulberry32 } from '../../../core/rng.js';
import { SCALE } from '../tuning.js';
import { FIRE_WARN } from '../fireWarn.js';

// The fire warning's smoke as billows of tiny letters (`?wyrmSmoke=a`; `0`, the default: the smoke as before,
// fx.fireSmoke's glyph particles over the fire field's soot; wyrm polish pass, 2026-12-10).
//
// The owner: "warning smoke from the nostrils and mouth is barely visible, and FIRE_WARN.letters throws oversized
// billboard glyph particles ... whose ASCII detail/size looks too big and different from the dragon and fire effects".
// Today each puff throws 6 - 11 glyph particles of 0.42 - 0.6 m that grow 1.6x (a metre-wide letter at the end) over a
// body of the fire field's smoke kind (soot: near black, unseen on the night forest). Here each puff is a CLUMP of
// many tiny letters in the house letter (LetterBatch: one cell of the wyrm's pixel font, the size the wyrm and the fire
// field print at, whatever the distance), written every frame round the puff's centre: it leaves the nostril or the
// jaws as a narrow jet, slows, swells and rolls over itself as it rises, rides the level's air and thins out.
// Every clump is two tones: dark soot letters (they read over the pale snout and horns; more of them while it is
// fresh) among pale grey ones (they read on the night forest), the side of a billow facing up lit a little paler
// (STYLE.md "The living world":
// many tiny faint letters in a clump; a shape that does not read gets more letters, never bigger or brighter ones).
// Visual only: nothing here touches a hit, a timing, the AI or Math.random (its own stream). When it puffs, how often
// and which moves get it stay as before (fireWarn.js `fireWarnStep`, FIRE_WARN.rate, FIRE_WARN.moves); the jaws'
// embers are kept as they were.
//
//   smokeOn()                      is the switch on (`?wyrmSmoke=a`)?
//   smokeWarn(fx, dt, nostrils, mouth, fwd, k)   one frame of the warning (from fx.fireSmoke): new puffs
//   smokeFlow(fx, dt)              every frame (fx.update): the puffs move, the letters are written
//   smokeReset(fx)                 nothing stays (fx.reset)
//   smokeStats(fx)                 { puffs, letters } now (tests, the capture rig)
//   setWyrmSmoke(v)                tests: '0' | 'a'

const S = SCALE;

export const WYRM_SMOKE = {
  max: 2400, // letters at most (one draw call)
  puffs: 80, // puffs alive at most (each a clump)
  per: 64, // letter slots a puff
  // letters a puff, start -> cue (a nostril's; the jaws' puff is `jaws` x this)
  n: [40, 56],
  jaws: 1.25,
  life: [1.4, 2.1], // s a puff lives
  out: [1.1, 2.6], // m/s it leaves along the head's facing, start -> cue (x S: the head's size)
  drag: 2.0, // 1/s: the jet slows to a hanging billow
  rise: [0.45, 0.8], // m/s^2 it lifts (warm), start -> cue; capped at `riseMax` m/s
  riseMax: 0.9,
  flare: 0.35, // a nostril's jet leans out to its side, x its speed
  // the jaws' smoke leaves from the two corners of the lips (m x S off the jaws' middle, across the head), leaning
  // out to its side and up, so the open mouth and the fire gathering in it (`?fireMouth=a`) stay clear in front
  lip: 0.2,
  lipFlare: 1.0,
  lipLift: 0.35,
  dip: 0.12, // and down a little (a snort), x its speed
  r: [0.05, 0.3], // m (x S) a puff's radius: leaving -> spread out
  swell: 2.0, // 1/s how fast it swells toward r[1]
  jet: 1.6, // a fast puff is drawn this much longer along its way (a jet), round as it slows
  roll: [1.0, 2.4], // rad/s its letters roll over its top (a billow), each its own
  wind: 0.7, // share of the level's air it rides
  // the letters: one cell each; `~ : -` the body, `. , ' \`` the thin edge
  core: '(){}O8So',
  mid: 'oces~%=',
  edge: ".,'`-:~",
  // two tones in every clump: dark soot letters (they read over the pale snout and horns) among pale grey ones
  // (they read on the night forest); the dark share falls from dark[0] to dark[1] as the puff spreads (paleAt: the
  // share of its life by then), and the side of a billow facing up is lit this much more
  soot: [0.05, 0.045, 0.04],
  pale: [0.62, 0.62, 0.6],
  dark: [0.55, 0.25],
  paleAt: 0.6,
  lit: 0.18,
  alpha: [0.45, 0.5], // a letter's alpha, start -> cue (the clump is what reads: STYLE.md at most 0.5)
  fadeIn: 0.08, // s
  soft: 0.18, // m: the soft depth test (the batch's default 0.6 hid the smoke the first half metre off the snout)
  phone: 0.6, // share of the letters on a phone (settings.quality 0)
};

const MODES = ['0', 'a'];
let MODE = '0';
try {
  const v = new URLSearchParams(globalThis.location?.search ?? '').get('wyrmSmoke');
  if (MODES.includes(v)) MODE = v;
} catch {
  /* headless */
}
/** Is the smoke drawn as billows of tiny letters (`?wyrmSmoke=a`)? */
export const smokeOn = () => MODE === 'a';
/** Tests: '0' (as before) | 'a'. */
export const setWyrmSmoke = (v) => {
  if (MODES.includes(String(v))) MODE = String(v);
};

const CHARS = [...new Set(WYRM_SMOKE.core + WYRM_SMOKE.mid + WYRM_SMOKE.edge)].join('');
// the jaws' embers (as fx.js's EMBER, EMBER_COL, DARK)
const EMBER = ".'`*";
const EMBER_COL = [3.0, 1.0, 0.18];
const EMBER_END = [0.8, 0.08, 0.012];
const fin = Number.isFinite;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

class Smoke {
  constructor(fx) {
    this.fx = fx;
    this.game = fx.game;
    this.rnd = mulberry32(0x5a0c3e);
    const W = WYRM_SMOKE, P = W.puffs, L = P * W.per;
    // puffs: centre, velocity, age, life, radius start / end, roll axis (x, z: horizontal), jet dir, n letters, shade k
    this.px = new Float32Array(P); this.py = new Float32Array(P); this.pz = new Float32Array(P);
    this.vx = new Float32Array(P); this.vy = new Float32Array(P); this.vz = new Float32Array(P);
    this.age = new Float32Array(P); this.life = new Float32Array(P);
    this.r0 = new Float32Array(P); this.r1 = new Float32Array(P);
    this.ax = new Float32Array(P); this.az = new Float32Array(P);
    this.dx = new Float32Array(P); this.dy = new Float32Array(P); this.dz = new Float32Array(P);
    this.v0 = new Float32Array(P);
    this.nl = new Uint8Array(P);
    this.ak = new Float32Array(P);
    this.alive = new Uint8Array(P);
    // letters (per puff slot): offset (unit ball), roll speed, phase, its death share of the puff's life, birth delay, column
    this.ox = new Float32Array(L); this.oy = new Float32Array(L); this.oz = new Float32Array(L);
    this.lw = new Float32Array(L); this.lph = new Float32Array(L); this.ld = new Float32Array(L); this.lb = new Float32Array(L);
    this.lc = new Uint8Array(L);
    this.ls = new Float32Array(L); // its tone: dark below the puff's dark share, pale above
    this.next = 0;
    this.live = 0;
    this.batch = null;
    this.fail = false;
    this.drawn = 0;
    this._w = { x: 0, z: 0, k: 0, alarm: 0 };
    this._c = [0, 0, 0];
    this._coreCols = null;
    this._edgeCols = null;
    this._midCols = null;
  }

  rand(a, b) {
    return a + this.rnd() * (b - a);
  }

  _batch() {
    if (this.batch || this.fail) return this.batch;
    const g = this.game, pl = g?.pipeline;
    if (typeof pl?.registerParticles !== 'function' || !g.U?.uResolution) {
      this.fail = true;
      return null;
    }
    const mr = Math.random;
    Math.random = this.rnd;
    try {
      const b = new LetterBatch(g, WYRM_SMOKE.max, CHARS, { additive: false, spawned: 0, rand: this.rnd });
      b.uniforms.uSoft.value = WYRM_SMOKE.soft;
      pl.registerParticles(b);
      this._coreCols = [...WYRM_SMOKE.core].map((c) => b.col(c));
      this._midCols = [...WYRM_SMOKE.mid].map((c) => b.col(c));
      this._edgeCols = [...WYRM_SMOKE.edge].map((c) => b.col(c));
      this.batch = b;
    } catch {
      this.fail = true;
    } finally {
      Math.random = mr;
    }
    return this.batch;
  }

  /** A puff from (x, y, z) along (dx, dy, dz) (unit) at `sp` m/s, `n` letters, warning share k. */
  puff(x, y, z, dx, dy, dz, sp, n, k) {
    if (!fin(x + y + z + dx + dy + dz + sp + n + k)) return;
    const W = WYRM_SMOKE, i = this.next;
    this.next = (i + 1) % W.puffs;
    this.alive[i] = 1;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = dx * sp; this.vy[i] = dy * sp; this.vz[i] = dz * sp;
    this.v0[i] = Math.max(0.01, sp);
    this.dx[i] = dx; this.dy[i] = dy; this.dz[i] = dz;
    // it rolls over its top about the horizontal across its way
    let ax = -dz, az = dx;
    const al = Math.hypot(ax, az);
    if (al > 1e-4) { ax /= al; az /= al; } else { ax = 1; az = 0; }
    this.ax[i] = ax; this.az[i] = az;
    this.age[i] = 0;
    this.life[i] = this.rand(W.life[0], W.life[1]);
    this.r0[i] = W.r[0] * S * this.rand(0.8, 1.2);
    this.r1[i] = W.r[1] * S * this.rand(0.8, 1.2) * (n > W.n[1] ? 1.2 : 1);
    this.ak[i] = k;
    const m = Math.max(1, Math.min(W.per, Math.round(n)));
    this.nl[i] = m;
    const base = i * W.per, cl = this._coreCols, el = this._edgeCols;
    for (let j = 0; j < m; j++) {
      const q = base + j;
      // a point in the ball, denser at the heart
      const u = this.rand(-1, 1), t = this.rand(0, Math.PI * 2), s = Math.sqrt(1 - u * u);
      const rr = Math.pow(this.rnd(), 0.7);
      this.ox[q] = s * Math.cos(t) * rr;
      this.oy[q] = u * rr;
      this.oz[q] = s * Math.sin(t) * rr;
      this.lw[q] = this.rand(W.roll[0], W.roll[1]);
      this.lph[q] = this.rand(0, Math.PI * 2);
      this.ld[q] = this.rand(0.5, 1);
      this.lb[q] = this.rand(0, 0.12);
      this.ls[q] = this.rnd();
      // the heart in letters with body, the rim thin
      const e = rr + this.rand(-0.15, 0.15);
      const list = e < 0.45 ? cl : e < 0.75 ? this._midCols : el;
      this.lc[q] = list ? list[Math.floor(this.rnd() * list.length) % list.length] : 0;
    }
  }

  /** One frame of the warning: puffs out of both nostrils and the jaws (FIRE_WARN.rate, as before). */
  warn(dt, nostrils, mouth, fwd, k) {
    const fx = this.fx, F = FIRE_WARN, W = WYRM_SMOKE;
    const lerp = (r) => r[0] + (r[1] - r[0]) * k;
    const jaws = fx._jaws?.(mouth) ?? mouth, sh = fx.mouthShift;
    if (!jaws || !fin(jaws.x + jaws.y + jaws.z + k + dt)) return;
    fx.warnAcc = (fx.warnAcc ?? 0) + dt * lerp(F.rate);
    if (fx.warnAcc < 1) return;
    fx.warnAcc = Math.min(fx.warnAcc - 1, 1);
    // (no batch headless, or a pipeline without the FX pass: the puffs still move and count, nothing is drawn)
    this._batch();
    let hx = fwd?.x ?? 0, hy = fwd?.y ?? 0, hz = fwd?.z ?? 1;
    const hl = Math.hypot(hx, hy, hz) || 1;
    hx /= hl; hy /= hl; hz /= hl;
    const share = this.game.settings?.quality === 0 ? W.phone : 1;
    const out = lerp(W.out) * S, n = lerp(W.n) * share;
    // the side across the head (horizontal), for the nostrils' flare
    let sx = -hz, sz = hx;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const jet = (x, y, z, side, nn, sp, flare = W.flare, lift = -W.dip) => {
      let dx = hx + sx * side * flare + this.rand(-0.12, 0.12);
      let dy = hy + lift + this.rand(-0.06, 0.06);
      let dz = hz + sz * side * flare + this.rand(-0.12, 0.12);
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      this.puff(x, y, z, dx, dy, dz, sp * this.rand(0.85, 1.15), nn * this.rand(0.85, 1.15), k);
    };
    // each nostril (the drake's nostril moved with the jaws, fx._jaws), a jet leaning out to its side
    let side = -1;
    for (const p of nostrils ?? []) {
      if (p && fin(p.x + p.y + p.z)) jet(p.x + (sh?.x ?? 0), p.y + (sh?.y ?? 0), p.z + (sh?.z ?? 0), side, n, out);
      side = -side;
    }
    // the jaws: from each corner of the lips, out to the side and up (the gap between the jaws left clear)
    const lw = W.lip * S;
    for (let c = -1; c <= 1; c += 2) jet(jaws.x + sx * c * lw, jaws.y, jaws.z + sz * c * lw, c, n * W.jaws * 0.6, out * 0.8, W.lipFlare, W.lipLift);
    // the embers from the jaws as the fire nears (as before: fx.fireSmoke's)
    const ne = Math.round(lerp(F.embers));
    for (let i = 0; i < ne; i++) this.ember(jaws, hx, hz, out);
  }

  /** An ember from the jaws, as fx.fireSmoke throws them (a glyph particle a letter cell big). */
  ember(jaws, hx, hz, out) {
    const fx = this.fx;
    if (typeof fx._rec !== 'function' || typeof fx._col !== 'function') return;
    const o = fx._rec(jaws.x, jaws.y, jaws.z, this.rand(0.4, 0.8), this.rand(0.11, 0.16) * S, 0.04 * S, EMBER);
    o.vx = hx * out * 1.2 + this.rand(-0.5, 0.5);
    o.vy = this.rand(0.4, 1.4);
    o.vz = hz * out * 1.2 + this.rand(-0.5, 0.5);
    o.drag = 1.4;
    o.gravity = 0.8;
    o.flicker = 0.6;
    fx._col(EMBER_COL, 0.8, EMBER_END, 0.7);
    fx._spawn?.(fx.add, o);
  }

  /** Every frame: the puffs move and swell, the letters are written. */
  flow(dt) {
    if (!(dt >= 0) || !fin(dt)) return;
    const W = WYRM_SMOKE, b = this.batch;
    let live = 0;
    for (let i = 0; i < W.puffs; i++) if (this.alive[i]) live++;
    if (!live) {
      if (this.live && b) {
        b.begin();
        b.end();
      }
      this.live = 0;
      this.drawn = 0;
      return;
    }
    this.live = live;
    const wind = this.game.world?.life?.wind, w = this._w;
    const drag = Math.exp(-W.drag * dt), c = this._c;
    let drawn = 0;
    b?.begin();
    for (let i = 0; i < W.puffs; i++) {
      if (!this.alive[i]) continue;
      const age = this.age[i] + dt, life = this.life[i];
      if (age >= life) {
        this.alive[i] = 0;
        continue;
      }
      this.age[i] = age;
      // it slows, lifts and rides the air
      const k = this.ak[i];
      this.vx[i] *= drag; this.vz[i] *= drag;
      this.vy[i] = Math.min(W.riseMax, this.vy[i] * drag + (W.rise[0] + (W.rise[1] - W.rise[0]) * k) * dt);
      let wx = 0, wz = 0;
      if (wind?.at) {
        wind.at(this.px[i], this.pz[i], w);
        if (fin(w.x + w.z)) { wx = w.x * W.wind; wz = w.z * W.wind; }
      }
      this.px[i] += (this.vx[i] + wx) * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += (this.vz[i] + wz) * dt;
      const t = age / life;
      const R = this.r0[i] + (this.r1[i] - this.r0[i]) * (1 - Math.exp(-W.swell * age));
      // a fast puff is a jet: drawn longer along its way
      const sp = Math.hypot(this.vx[i], this.vy[i], this.vz[i]);
      const st = 1 + W.jet * clamp01(sp / this.v0[i]);
      // the dark share falls as it spreads
      const pk = clamp01(t / W.paleAt), dk = W.dark[0] + (W.dark[1] - W.dark[0]) * pk;
      const a0 = (W.alpha[0] + (W.alpha[1] - W.alpha[0]) * k);
      const ax = this.ax[i], az = this.az[i], ddx = this.dx[i], ddy = this.dy[i], ddz = this.dz[i];
      const base = i * W.per, m = this.nl[i], cx = this.px[i], cy = this.py[i], cz = this.pz[i];
      for (let j = 0; j < m; j++) {
        const q = base + j;
        const la = age - this.lb[q];
        if (la <= 0) continue;
        const end = this.ld[q];
        if (t >= end) continue;
        // its alpha: in over fadeIn, out over the last third of its own share
        let a = a0 * Math.min(1, la / W.fadeIn) * clamp01((end - t) / (end * 0.35));
        if (!(a > 0.01)) continue;
        // roll its offset over the top, about the horizontal across the puff's way (Rodrigues, axis (ax, 0, az))
        const ang = this.lph[q] + this.lw[q] * age;
        const co = Math.cos(ang), si = Math.sin(ang);
        let ox = this.ox[q], oy = this.oy[q], oz = this.oz[q];
        const dot = ox * ax + oz * az;
        const rx = ox * co + (-az * oy) * si + ax * dot * (1 - co); // cross(axis, o) = (ay*oz - az*oy, az*ox - ax*oz, ax*oy - ay*ox), ay = 0
        const ry = oy * co + (az * ox - ax * oz) * si;
        const rz = oz * co + (ax * oy) * si + az * dot * (1 - co);
        ox = rx; oy = ry; oz = rz;
        // stretched along its way while it is a jet
        const along = (ox * ddx + oy * ddy + oz * ddz) * (st - 1);
        const x = cx + (ox + ddx * along) * R, y = cy + (oy + ddy * along) * R, z = cz + (oz + ddz * along) * R;
        // shade: a dark soot letter or a pale one, the upper side lit
        if (this.ls[q] < dk) { c[0] = W.soot[0]; c[1] = W.soot[1]; c[2] = W.soot[2]; } else {
          const lit = W.lit * clamp01(oy * 0.5 + 0.5);
          for (let e = 0; e < 3; e++) c[e] = W.pale[e] + lit;
        }
        if (!fin(x + y + z)) continue;
        if (drawn < W.max) drawn++;
        b?.put(x, y, z, 0, this.lc[q], 0, c, a);
      }
    }
    b?.end();
    this.drawn = b ? b.count : drawn;
  }

  reset() {
    this.alive.fill(0);
    this.live = 0;
    this.drawn = 0;
    try {
      this.batch?.empty?.();
    } catch {
      /* never freeze the frame */
    }
  }
}

const ALL = new WeakMap();
const smokeOf = (fx) => {
  let s = ALL.get(fx);
  if (!s) {
    s = new Smoke(fx);
    ALL.set(fx, s);
  }
  return s;
};

/** One frame of the warning (fx.fireSmoke with `?wyrmSmoke=a`). */
export function smokeWarn(fx, dt, nostrils, mouth, fwd, k) {
  if (!fx || !(dt > 0) || !fin(k)) return;
  smokeOf(fx).warn(dt, nostrils, mouth, fwd, clamp01(k));
}

/** Every frame (fx.update): the puffs move, the letters are written. Nothing when the switch is off. */
export function smokeFlow(fx, dt) {
  if (MODE !== 'a' || !fx) return;
  const s = ALL.get(fx);
  if (s) s.flow(dt);
}

/** Nothing stays (fx.reset). */
export function smokeReset(fx) {
  const s = fx && ALL.get(fx);
  if (s) s.reset();
}

/** { puffs, letters } drawn now (tests, the capture rig). */
export function smokeStats(fx) {
  const s = fx && ALL.get(fx);
  return { mode: MODE, puffs: s?.live ?? 0, letters: s?.drawn ?? 0 };
}
