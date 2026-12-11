import { LetterBatch } from '../../../world/life/letterBatch.js';
import { mulberry32 } from '../../../core/rng.js';
import { SCALE } from '../tuning.js';
import { FIRE_WARN } from '../fireWarn.js';

// The fire warning's smoke as billows of tiny letters (`?wyrmSmoke=a`, the default since the owner kept it on
// 2026-12-11; `0`: the smoke as before, fx.fireSmoke's glyph particles over the fire field's soot; `b`: a rising stream,
// below; wyrm polish pass, 2026-12-10).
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
//
// `?wyrmSmoke=b` (round 2; the owner: "the smoke needs to clearly come from the nose and mouth moving upwards in a
// smoky manner and a bit more volume to show a clear warning"): the same letters, as a steady STREAM that leaves the
// two nostrils and the two corners of the lips slowly and mostly UP (no jet ahead of the jaws, nothing gathering in
// front of them: the open mouth and its fire stay clear), dense at the source, then climbs on its warmth (it speeds
// up as it goes), sways and curls, rolls over its own top like a rising mushroom (each clump turns about a ring),
// swells and thins as it climbs and leans with the one wind. More puffs (WYRM_SMOKE_B.rate, its own pace, from the
// warning's first frame), more letters each, longer lives; the jaws' embers keep their pace (FIRE_WARN.rate).
//   smokeStats(fx)                 { puffs, letters } now (tests, the capture rig)
//   setWyrmSmoke(v)                tests: '0' | 'a' | 'b' | 'c' | 'd'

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

// `?wyrmSmoke=b`: a stream that rises from the nostrils and the lip corners (what differs from `a`)
export const WYRM_SMOKE_B = {
  ...WYRM_SMOKE,
  max: 6000, // letters at most (one draw call)
  puffs: 160,
  per: 64,
  rate: [7, 12], // emissions a second, start -> cue (each: a puff from both nostrils and both lip corners)
  n: [52, 64], // letters a nostril's puff, start -> cue
  jaws: 0.9, // a lip corner's puff, x a nostril's
  life: [2.6, 3.4],
  out: [0.6, 0.9], // m/s (x S) it leaves its source: up, the warmth carries it on
  // its way out: `up` up to one of the head's facing (a nostril's), `lipFwd` for a lip corner's; leaning out to its
  // side (off the head's outline, where the ground behind is dark)
  up: 2.4,
  lipUp: 0.8, // a lip corner's: out to its side first, then up (a wisp curling off each corner of the mouth)
  lipFwd: 0.1,
  lipOut: 1.3, // a lip corner's speed, x `out`
  flare: 0.8,
  lipFlare: 2.0,
  lip: 0.24,
  // where it leaves: the nostrils take this share of the jaws' shift back into the head (fx.mouthShift; a: all of it),
  // the lip corners sit this share of the way from between the jaws out to the lip line (a: 0), so the stream
  // starts on the face's surface, not inside the head where it is hidden until it clears the skull
  nosShift: 0,
  lipFront: 0.8,
  drag: 1.0,
  rise: [1.8, 2.6], // m/s^2 it climbs, start -> cue, up to riseMax m/s (start -> cue)
  riseMax: [2.2, 3.0],
  r: [0.1, 0.7], // m (x S): a tight knot at the source -> a wide thin billow up high
  swell: 0.9,
  jet: 0.8, // young, it is drawn longer along its way (a column)
  roll: [0.8, 1.7], // rad/s its letters turn about the clump's ring (over the top and out)
  ring: 0.55, // the ring's radius, a share of the clump's
  curl: [0.4, 0.8], // m/s it sways across, growing over its first second
  curlW: [1.2, 2.4], // rad/s
  wind: 0.6,
  windIn: 1.0, // s: the air takes it as it climbs (near the face it keeps to both sides of the head)
  die: [0.3, 1], // a letter's death share of its puff's life: it thins as it climbs
  born: 0.2, // s: its letters come in over this
  thin: 0.45, // its alpha falls by this share over its life
  // a little more soot than a: from the game camera the rising smoke lies over the wyrm's own pale head and neck
  // (the soot reads there), the lip corners' wisps on the dark ground beside it (the pale reads there)
  dark: [0.6, 0.4],
  paleAt: 0.7,
  alpha: [0.45, 0.5],
  phone: 0.5,
};

// `?wyrmSmoke=c` (round 3; the owner on b: "doesn't look like natural smoke puffing out from its nose/mouth and
// animation doesn't look good as it just scatters instead of it like coming out in a natural smoky animation rising
// up"): EXHALED PUFFS, each one body. The wyrm breathes out every `period` s (0.5 s at the warning's start, 0.3 s at its
// cue), each breath a short exhale (`sub` puffs over `exhale` s, the second a little weaker: a body with a tail) from both
// nostrils (twin jets, out along the snout and a little down) and both corners of the mouth. A puff leaves fast, slows
// hard (drag), then lifts on its warmth, swells and leans with the one wind; successive puffs climb into one column.
// Its letters never move on their own: the whole clump turns as ONE body (one roll speed, no letter its own), bends
// through one smooth wobble shared by all its letters, is dense and dark at its heart and pale and thin at its rim, and
// thins from the rim inward as it swells (the rim's letters go first).
export const WYRM_SMOKE_C = {
  ...WYRM_SMOKE,
  max: 24000, // letters at most (one draw call; the copies up close included)
  puffs: 120,
  per: 128,
  fill: 1.4, // letters for each screen cell of a puff's disc (its heart denser, its rim thinner) ...
  copies: 8, // ... with up to this many letters for each of its own when it is near
  low: -0.15, // the steepest a puff leaves downward (y of its way)
  inherit: 0.85, // the share of the head's own velocity a puff leaves with (then the drag takes it)
  period: [0.5, 0.3], // s from one breath to the next, start -> cue
  sub: 2, // puffs an exhale (from each source) ...
  exhale: 0.12, // ... over this long
  lips: true, // the corners of the mouth breathe out too
  n: [80, 120], // letters a nostril's puff, start -> cue (at the game camera's distance)
  jaws: 0.7, // a mouth corner's, x a nostril's
  life: [1.9, 2.6],
  out: [0.7, 1.1], // m/s (x S) a nostril's puff leaves at, start -> cue
  nUp: 0.35, // a nostril's way: the head's facing, `nUp` up, `dip` down, `flare` out to its side
  dip: 0,
  flare: 0.3,
  lip: 0.24,
  lipFlare: 1.0,
  lipFwd: 0.3,
  lipUp: 0.6,
  lipOut: 0.6,
  nosShift: 0, // (the sources on the face's surface: see WYRM_SMOKE_B)
  lipFront: 0.8,
  drag: 3.8, // 1/s: it leaves fast and stops within a metre (across) ...
  dragY: 1.0, // ... and up (its warmth lifts it to `rise` / `dragY` m/s, at most riseMax)
  rise: [2.0, 2.6],
  riseMax: [2.2, 2.8],
  r: [0.1, 0.55], // m (x S): leaving -> swollen
  swell: 1.4,
  jet: 1.2,
  roll: [0.6, 1.2], // rad/s the whole clump turns (one speed for all its letters)
  rigid: true,
  wobble: 0.22, // the clump's one smooth bend, a share of its radius
  heart: 1.0, // its letters' spread: radius = rnd^heart (1: a dense heart)
  curl: [0.15, 0.3], // m/s the clump sways across
  curlW: [1.0, 1.6],
  coherent: false, // (d: every puff sways on the column's one wave)
  wind: 0.7,
  windIn: 0.8,
  edgeDie: 0.55, // a letter at the rim leaves this share of its puff's life early
  edgeFade: 0.6, // a letter at the rim is this much fainter
  born: 0.03,
  toneByCore: true, // dark at the heart, pale at the rim
  dark: [0.5, 0.25],
  paleAt: 0.8,
  alpha: [0.3, 0.38], // fainter letters, more of them: the heart a body, the rim a few
  thin: 0.3,
  phone: 0.55,
};
// `?wyrmSmoke=d`: one slow lazy column curling up from the two nostrils (the same bodies, breathed continuously)
export const WYRM_SMOKE_D = {
  ...WYRM_SMOKE_C,
  period: [0.075, 0.06],
  sub: 1,
  exhale: 0,
  lips: false,
  n: [70, 110],
  life: [2.8, 3.6],
  out: [0.25, 0.4],
  nUp: 1.6,
  dip: 0,
  flare: 0.25,
  drag: 1.6,
  dragY: 0.8,
  rise: [0.6, 0.9],
  riseMax: [0.8, 1.2],
  r: [0.1, 0.6],
  swell: 0.7,
  jet: 0.4,
  roll: [0.3, 0.6],
  wobble: 0.18,
  curl: [0.25, 0.4],
  curlW: [0.9, 1.3],
  coherent: true,
  wind: 0.6,
  windIn: 1.2,
  dark: [0.55, 0.3],
};

const MODES = ['0', 'a', 'b', 'c', 'd'];
let MODE = 'a';
try {
  const v = new URLSearchParams(globalThis.location?.search ?? '').get('wyrmSmoke');
  if (MODES.includes(v)) MODE = v;
} catch {
  /* headless */
}
/** Is the smoke drawn as billows of tiny letters (`?wyrmSmoke=a|b|c|d`)? */
export const smokeOn = () => MODE !== '0';
/** Tests: '0' (as before) | 'a' | 'b' | 'c' | 'd'. */
export const setWyrmSmoke = (v) => {
  if (MODES.includes(String(v))) MODE = String(v);
};

const ALL_T = [WYRM_SMOKE, WYRM_SMOKE_B, WYRM_SMOKE_C, WYRM_SMOKE_D];
const CHARS = [...new Set(ALL_T.map((T) => T.core + T.mid + T.edge).join(''))].join('');
const tune = () => (MODE === 'b' ? WYRM_SMOKE_B : MODE === 'c' ? WYRM_SMOKE_C : MODE === 'd' ? WYRM_SMOKE_D : WYRM_SMOKE);
// the arrays hold any mode's (a puff's letters at slot * PER)
const PUFFS = Math.max(...ALL_T.map((T) => T.puffs));
const PER = Math.max(...ALL_T.map((T) => T.per));
const MAX = Math.max(...ALL_T.map((T) => T.max));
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
    const P = PUFFS, L = P * PER;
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
    this.cph = new Float32Array(P); this.cw = new Float32Array(P); this.ca = new Float32Array(P); // its sway (b)
    this.rm = new Float32Array(P); // its top speed up (b)
    // letters (per puff slot): offset (unit ball), roll speed, phase, its death share of the puff's life, birth delay, column
    this.ox = new Float32Array(L); this.oy = new Float32Array(L); this.oz = new Float32Array(L);
    this.lw = new Float32Array(L); this.lph = new Float32Array(L); this.ld = new Float32Array(L); this.lb = new Float32Array(L);
    this.lc = new Uint8Array(L);
    this.ls = new Float32Array(L); // its tone: dark below the puff's dark share, pale above
    this.lr = new Float32Array(L); // its distance from the heart, 0 .. 1 (c, d: the rim fainter)
    this.bt = 0; // c, d: s since the last breath ...
    this.ex = 0; // ... into this exhale ...
    this.exN = 0; // ... puffs of it out
    this._ph = null; // c, d: the next puff's sway phase (the column's wave), else its own
    this._ivx = 0; this._ivy = 0; this._ivz = 0; // c, d: the head's own velocity, carried by the next puff
    this._hx = 0; this._hy = 0; this._hz = 0; this._ht = -1; // (the nostrils' middle last frame, its clock)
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
    this.clock = 0; // s (flow)
    this.lastWarn = -1; // the clock at the last warning frame (b: a new warning starts at once)
    this.acc = 0; // b's own pace
    this.mode = MODE;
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
      // (sized for the mode it is built in: the switch is read once at load; a test that changes it later is capped)
      const b = new LetterBatch(g, Math.min(MAX, tune().max), CHARS, { additive: false, spawned: 0, rand: this.rnd });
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
    const W = tune(), i = this.next % W.puffs;
    this.next = (i + 1) % W.puffs;
    this.alive[i] = 1;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = dx * sp + this._ivx; this.vy[i] = dy * sp + this._ivy; this.vz[i] = dz * sp + this._ivz;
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
    if (W.curl) {
      this.cph[i] = this._ph ?? this.rand(0, Math.PI * 2);
      this.cw[i] = this.rand(W.curlW[0], W.curlW[1]) * (this.rnd() < 0.5 ? -1 : 1);
      this.ca[i] = W.curl[0] + (W.curl[1] - W.curl[0]) * this.rnd();
      this.rm[i] = W.riseMax[0] + (W.riseMax[1] - W.riseMax[0]) * k;
    }
    const m = Math.max(1, Math.min(W.per, Math.round(n)));
    this.nl[i] = m;
    const die = W.die ?? [0.5, 1], born = W.born ?? 0.12;
    const base = i * PER, cl = this._coreCols, el = this._edgeCols;
    // (c, d: the whole clump turns at one speed, from one phase: a body, not letters each on its own)
    const pw = W.rigid ? this.rand(W.roll[0], W.roll[1]) * (this.rnd() < 0.5 ? -1 : 1) : 0;
    for (let j = 0; j < m; j++) {
      const q = base + j;
      // a point in the ball, denser at the heart
      const u = this.rand(-1, 1), t = this.rand(0, Math.PI * 2), s = Math.sqrt(1 - u * u);
      const rr = Math.pow(this.rnd(), W.heart ?? 0.7);
      this.ox[q] = s * Math.cos(t) * rr;
      this.oy[q] = u * rr;
      this.oz[q] = s * Math.sin(t) * rr;
      this.lr[q] = rr;
      if (W.rigid) {
        this.lw[q] = pw;
        this.lph[q] = 0;
        this.ld[q] = Math.max(0.3, 1 - W.edgeDie * rr * this.rand(0.8, 1.1));
        this.ls[q] = rr * this.rand(0.85, 1.15);
      } else {
        this.lw[q] = this.rand(W.roll[0], W.roll[1]);
        this.lph[q] = this.rand(0, Math.PI * 2);
        this.ld[q] = this.rand(die[0], die[1]);
        this.ls[q] = this.rnd();
      }
      this.lb[q] = this.rand(0, born);
      // the heart in letters with body, the rim thin
      const e = rr + this.rand(-0.15, 0.15);
      const list = e < 0.45 ? cl : e < 0.75 ? this._midCols : el;
      this.lc[q] = list ? list[Math.floor(this.rnd() * list.length) % list.length] : 0;
    }
  }

  /** One frame of the warning: puffs out of both nostrils and the jaws (FIRE_WARN.rate, as before). */
  warn(dt, nostrils, mouth, fwd, k) {
    this._mode();
    if (MODE === 'b') return this.warnB(dt, nostrils, mouth, fwd, k);
    if (MODE === 'c' || MODE === 'd') return this.warnC(dt, nostrils, mouth, fwd, k);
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

  /** The mode changed (tests): nothing of the other mode's stays. */
  _mode() {
    if (this.mode === MODE) return;
    this.mode = MODE;
    this.alive.fill(0);
    this.next = 0;
  }

  /** `b`: one frame of the warning, a stream rising from both nostrils and both lip corners, from its first frame. */
  warnB(dt, nostrils, mouth, fwd, k) {
    const fx = this.fx, F = FIRE_WARN, W = WYRM_SMOKE_B;
    const lerp = (r) => r[0] + (r[1] - r[0]) * k;
    const jaws = fx._jaws?.(mouth) ?? mouth, sh = fx.mouthShift;
    if (!jaws || !fin(jaws.x + jaws.y + jaws.z + k + dt)) return;
    // a new warning (none in the last 0.2 s) puffs on its first frame
    if (!(this.lastWarn >= 0) || this.clock - this.lastWarn > 0.2) {
      this.acc = 1;
      fx.warnAcc = 0;
    }
    this.lastWarn = this.clock;
    this._batch();
    let hx = fwd?.x ?? 0, hz = fwd?.z ?? 1;
    const hl = Math.hypot(hx, hz) || 1;
    hx /= hl; hz /= hl; // the head's facing, level: the stream leans off it, it never jets along it
    const sx = -hz, sz = hx;
    const share = this.game.settings?.quality === 0 ? W.phone : 1;
    const out = lerp(W.out) * S, n = lerp(W.n) * share;
    const jet = (x, y, z, side, nn, fw, flare, up = W.up, sp = out) => {
      let dx = hx * fw + sx * side * flare + this.rand(-0.15, 0.15);
      let dy = up + this.rand(-0.2, 0.2);
      let dz = hz * fw + sz * side * flare + this.rand(-0.15, 0.15);
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      this.puff(x, y, z, dx, dy, dz, sp * this.rand(0.8, 1.2), nn * this.rand(0.85, 1.15), k);
    };
    this.acc += dt * lerp(W.rate);
    for (let guard = 0; this.acc >= 1 && guard < 3; guard++) {
      this.acc -= 1;
      // each nostril (moved with the jaws, fx._jaws), up and out to its side
      let side = -1;
      const ns = W.nosShift, lf = -W.lipFront;
      for (const p of nostrils ?? []) {
        if (p && fin(p.x + p.y + p.z)) jet(p.x + (sh?.x ?? 0) * ns, p.y + (sh?.y ?? 0) * ns, p.z + (sh?.z ?? 0) * ns, side, n, 1, W.flare);
        side = -side;
      }
      // each corner of the lips, up and out to its side (the gap between the jaws left clear)
      const lw = W.lip * S, jx = jaws.x + (sh?.x ?? 0) * lf, jy = jaws.y + (sh?.y ?? 0) * lf, jz = jaws.z + (sh?.z ?? 0) * lf;
      for (let c = -1; c <= 1; c += 2) jet(jx + sx * c * lw, jy, jz + sz * c * lw, c, n * W.jaws, W.lipFwd, W.lipFlare, W.lipUp, out * W.lipOut);
    }
    this.acc = Math.min(this.acc, 1);
    // the jaws' embers at their own pace (as before)
    fx.warnAcc = (fx.warnAcc ?? 0) + dt * lerp(F.rate);
    if (fx.warnAcc < 1) return;
    fx.warnAcc = Math.min(fx.warnAcc - 1, 1);
    const ne = Math.round(lerp(F.embers));
    for (let i = 0; i < ne; i++) this.ember(jaws, hx, hz, out * 2);
  }

  /** `c` / `d`: one frame of the warning: the wyrm breathes out (c: puffs in a quickening rhythm; d: a steady column). */
  warnC(dt, nostrils, mouth, fwd, k) {
    const fx = this.fx, F = FIRE_WARN, W = tune();
    const lerp = (r) => r[0] + (r[1] - r[0]) * k;
    const jaws = fx._jaws?.(mouth) ?? mouth, sh = fx.mouthShift;
    if (!jaws || !fin(jaws.x + jaws.y + jaws.z + k + dt)) return;
    const period = lerp(W.period);
    // a new warning (none in the last 0.2 s) breathes out on its first frame
    if (!(this.lastWarn >= 0) || this.clock - this.lastWarn > 0.2) {
      this.bt = period;
      this.exN = W.sub;
      fx.warnAcc = 0;
    }
    // the head's own velocity (the nostrils' middle, frame to frame): breath leaves a moving head moving with it
    let vok = false;
    const n0 = nostrils?.[0], n1 = nostrils?.[1] ?? n0;
    if (n0 && n1 && fin(n0.x + n0.y + n0.z + n1.x + n1.y + n1.z)) {
      const mx = (n0.x + n1.x) / 2, my = (n0.y + n1.y) / 2, mz = (n0.z + n1.z) / 2, gap = this.clock - this._ht;
      let vx = 0, vy = 0, vz = 0;
      vok = this._ht >= 0 && gap > 1e-4 && gap < 0.1 && this.clock - this.lastWarn <= 0.2;
      if (vok) {
        vx = (mx - this._hx) / gap; vy = (my - this._hy) / gap; vz = (mz - this._hz) / gap;
        const vl = Math.hypot(vx, vy, vz), cap = 10;
        if (vl > cap) { vx *= cap / vl; vy *= cap / vl; vz *= cap / vl; }
      }
      const kk = W.inherit ?? 0;
      this._ivx = fin(vx) ? vx * kk : 0; this._ivy = fin(vy) ? vy * kk : 0; this._ivz = fin(vz) ? vz * kk : 0;
      this._hx = mx; this._hy = my; this._hz = mz; this._ht = this.clock;
    }
    this.lastWarn = this.clock;
    this._batch();
    let hx = fwd?.x ?? 0, hy = fwd?.y ?? 0, hz = fwd?.z ?? 1;
    const hl = Math.hypot(hx, hy, hz) || 1;
    hx /= hl; hy /= hl; hz /= hl;
    let sx = -hz, sz = hx;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const share = this.game.settings?.quality === 0 ? W.phone : 1;
    const out = lerp(W.out) * S, n = lerp(W.n) * share;
    const jet = (x, y, z, dx, dy, dz, sp, nn) => {
      const l = Math.hypot(dx, dy, dz) || 1;
      // (never steeper down than `low`: a lowered head still breathes out ahead, not into the ground)
      this.puff(x, y, z, dx / l, Math.max(W.low ?? -1, dy / l), dz / l, sp, nn, k);
    };
    this.bt += dt;
    if (this.bt >= period) {
      this.bt = 0;
      this.ex = 0;
      this.exN = 0;
    }
    // the exhale: `sub` puffs from each source over `exhale` s, each a little weaker (the body, then its tail)
    // (the first breath waits the one frame it takes to know how the head moves)
    for (let guard = W.inherit && !vok ? 4 : 0; this.exN < W.sub && this.ex >= (this.exN * W.exhale) / W.sub && guard < 4; guard++) {
      const w = 1 - (0.35 * this.exN) / Math.max(1, W.sub - 1 || 1);
      const ns = W.nosShift, lf = -W.lipFront;
      let side = -1;
      for (const p of nostrils ?? []) {
        if (p && fin(p.x + p.y + p.z)) {
          this._ph = W.coherent ? this.clock * 2.6 + side : null;
          jet(p.x + (sh?.x ?? 0) * ns, p.y + (sh?.y ?? 0) * ns, p.z + (sh?.z ?? 0) * ns,
            hx + sx * side * W.flare, hy - W.dip + W.nUp, hz + sz * side * W.flare, out * w * this.rand(0.92, 1.08), n * w);
        }
        side = -side;
      }
      if (W.lips) {
        const lw = W.lip * S, jx = jaws.x + (sh?.x ?? 0) * lf, jy = jaws.y + (sh?.y ?? 0) * lf, jz = jaws.z + (sh?.z ?? 0) * lf;
        for (let c = -1; c <= 1; c += 2) {
          this._ph = null;
          jet(jx + sx * c * lw, jy, jz + sz * c * lw, hx * W.lipFwd + sx * c * W.lipFlare, W.lipUp, hz * W.lipFwd + sz * c * W.lipFlare,
            out * W.lipOut * w * this.rand(0.9, 1.1), n * W.jaws * w);
        }
      }
      this._ph = null;
      this.exN++;
    }
    this._ivx = this._ivy = this._ivz = 0;
    this.ex += dt;
    // the jaws' embers at their own pace (as before)
    fx.warnAcc = (fx.warnAcc ?? 0) + dt * lerp(F.rate);
    if (fx.warnAcc < 1) return;
    fx.warnAcc = Math.min(fx.warnAcc - 1, 1);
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
    this.clock += dt;
    this._mode();
    const W = tune(), b = this.batch, isB = MODE === 'b', isC = MODE === 'c' || MODE === 'd';
    const wob = W.wobble ?? 0, ef = W.edgeFade ?? 0;
    // c, d: the screen's scale here, so a puff keeps one density of letters whatever its distance (a near one gets more)
    const cam = this.game.camera, cp = cam?.position, res = b?.uniforms?.uRes?.value, cell = b?.uniforms?.uCell?.value;
    const pxm = isC && cp && res?.y > 0 && cam.fov > 0 ? res.y / (2 * Math.tan((cam.fov * Math.PI) / 360)) : 0;
    const cellA = cell ? Math.max(1, cell.x * cell.y) : 40;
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
      if (W.inherit) {
        // c, d: it lifts toward its own top speed; a faster climb carried from the head's own move fades with the drag
        const rm = this.rm[i], dy = Math.exp(-W.dragY * dt), v1 = this.vy[i] * dy + (W.rise[0] + (W.rise[1] - W.rise[0]) * k) * dt;
        this.vy[i] = v1 > rm ? Math.max(rm, this.vy[i] * dy) : v1;
      } else
      this.vy[i] = Math.min(Array.isArray(W.riseMax) ? this.rm[i] : W.riseMax, this.vy[i] * drag + (W.rise[0] + (W.rise[1] - W.rise[0]) * k) * dt);
      let wx = 0, wz = 0;
      if (W.curl) {
        // it sways across as it climbs (along a horizontal of its own)
        const sw = this.ca[i] * Math.min(1, age) * Math.sin(this.cph[i] + this.cw[i] * age);
        wx += this.az[i] * sw; wz -= this.ax[i] * sw;
      }
      if (wind?.at) {
        wind.at(this.px[i], this.pz[i], w);
        const ws = W.wind * (W.windIn ? Math.min(1, age / W.windIn) : 1);
        if (fin(w.x + w.z)) { wx += w.x * ws; wz += w.z * ws; }
      }
      this.px[i] += (this.vx[i] + wx) * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += (this.vz[i] + wz) * dt;
      const t = age / life;
      const R = this.r0[i] + (this.r1[i] - this.r0[i]) * (1 - Math.exp(-W.swell * age));
      // a fast puff is a jet: drawn longer along its way
      const sp = Math.hypot(this.vx[i], this.vy[i], this.vz[i]);
      const st = 1 + W.jet * (isB ? Math.exp(-1.5 * age) : clamp01(sp / this.v0[i])); // (b: a column while young)
      // the dark share falls as it spreads
      const pk = clamp01(t / W.paleAt), dk = W.dark[0] + (W.dark[1] - W.dark[0]) * pk;
      const a0 = (W.alpha[0] + (W.alpha[1] - W.alpha[0]) * k) * (1 - (W.thin ?? 0) * t);
      const ring = W.ring ?? 0.55;
      // c, d: the clump's one smooth bend (every letter of it on the same field, its phases the puff's)
      const p0 = this.cph[i], w1 = age * 1.3 + p0, w2 = age * 1.1 + p0 * 1.7, w3 = age * 1.7 + p0 * 2.3;
      const ax = this.ax[i], az = this.az[i], ddx = this.dx[i], ddy = this.dy[i], ddz = this.dz[i];
      const base = i * PER, m = this.nl[i], cx = this.px[i], cy = this.py[i], cz = this.pz[i];
      if (isC) {
        drawn = this.body(i, b, W, drawn, age, t, R, st, dk, a0, w1, w2, w3, wob, ef, pxm, cellA, cp);
        continue;
      }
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
        if (isB) {
          // b: it turns about the clump's ring (up through the middle, out over the top, down the outside)
          const rho = Math.hypot(ox, oz), d = rho - ring;
          const d2 = d * co + oy * si, y2 = oy * co - d * si;
          const f = rho > 1e-4 ? (ring + d2) / rho : 0;
          ox *= f; oz *= f; oy = y2;
        } else {
        const dot = ox * ax + oz * az;
        const rx = ox * co + (-az * oy) * si + ax * dot * (1 - co); // cross(axis, o) = (ay*oz - az*oy, az*ox - ax*oz, ax*oy - ay*ox), ay = 0
        const ry = oy * co + (az * ox - ax * oz) * si;
        const rz = oz * co + (ax * oy) * si + az * dot * (1 - co);
        ox = rx; oy = ry; oz = rz;
        }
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

  /** c, d: one puff's letters, written as ONE body: the clump turns at one speed, bends through one smooth field, and
   *  when it is large on the screen each letter also writes up to `copies - 1` fixed copies of itself (its offset turned
   *  to another place in the same ball), so a near puff keeps the density of a far one (never a bigger letter). */
  body(i, b, W, drawn, age, t, R, st, dk, a0, w1, w2, w3, wob, ef, pxm, cellA, cp) {
    const base = i * PER, m = this.nl[i], cx = this.px[i], cy = this.py[i], cz = this.pz[i], c = this._c;
    const ax = this.ax[i], az = this.az[i], ddx = this.dx[i], ddy = this.dy[i], ddz = this.dz[i];
    const ang = this.lw[base] * age, co = Math.cos(ang), si = Math.sin(ang);
    let want = m;
    if (pxm > 0 && W.fill) {
      const ex = cx - cp.x, ey = cy - cp.y, ez = cz - cp.z;
      const D = Math.max(1, Math.sqrt(ex * ex + ey * ey + ez * ez));
      const rpx = (R * pxm) / D;
      want = Math.min(m * (W.copies ?? 1), Math.max(m, (W.fill * Math.PI * rpx * rpx) / cellA));
    }
    const nc = Math.ceil(want / m);
    for (let j = 0; j < m; j++) {
      const q = base + j;
      const la = age - this.lb[q];
      if (la <= 0) continue;
      const end = this.ld[q];
      if (t >= end) continue;
      const lr = this.lr[q];
      // in over fadeIn, out over the last third of its share (the rim's share is the shorter), the rim fainter
      const a = a0 * Math.min(1, la / W.fadeIn) * clamp01((end - t) / (end * 0.35)) * (1 - ef * lr * lr);
      if (!(a > 0.01)) continue;
      // its tone: the heart dark (soot), the rim pale
      if (this.ls[q] < dk) { c[0] = W.soot[0]; c[1] = W.soot[1]; c[2] = W.soot[2]; }
      const qx = this.ox[q], qy = this.oy[q], qz = this.oz[q];
      for (let k = 0; k < nc; k++) {
        if (k * m + j >= want) break;
        // the offset, or a fixed copy of it elsewhere in the same ball (the same distance from the heart)
        let ox = qx, oy = qy, oz = qz;
        if (k === 1) { ox = qz; oy = -qx; oz = qy; } else if (k === 2) { ox = -qy; oy = qz; oz = -qx; } else if (k === 3) { ox = -qx; oy = -qz; oz = -qy; }
        // the clump's one turn (Rodrigues about the horizontal (ax, 0, az))
        const dot = ox * ax + oz * az;
        const rx = ox * co + -az * oy * si + ax * dot * (1 - co);
        const ry = oy * co + (az * ox - ax * oz) * si;
        const rz = oz * co + ax * oy * si + az * dot * (1 - co);
        // its one smooth bend
        ox = rx + wob * Math.sin(2.1 * ry + w1);
        oy = ry + wob * 0.6 * Math.sin(2.3 * rz + w2);
        oz = rz + wob * Math.sin(1.9 * rx + w3);
        // stretched along its way while it is fast (a jet out of the nostril)
        const along = (ox * ddx + oy * ddy + oz * ddz) * (st - 1);
        const x = cx + (ox + ddx * along) * R, y = cy + (oy + ddy * along) * R, z = cz + (oz + ddz * along) * R;
        if (!fin(x + y + z)) continue;
        if (!(this.ls[q] < dk)) {
          const lit = W.lit * clamp01(oy * 0.5 + 0.5);
          for (let e = 0; e < 3; e++) c[e] = W.pale[e] + lit;
        }
        drawn++;
        b?.put(x, y, z, 0, k ? this.lc[base + ((j + k * 17) % m)] : this.lc[q], 0, c, a);
      }
    }
    return drawn;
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

/** One frame of the warning (fx.fireSmoke with `?wyrmSmoke=a|b|c|d`). */
export function smokeWarn(fx, dt, nostrils, mouth, fwd, k) {
  if (!fx || !(dt > 0) || !fin(k)) return;
  smokeOf(fx).warn(dt, nostrils, mouth, fwd, clamp01(k));
}

/** Every frame (fx.update): the puffs move, the letters are written. Nothing when the switch is off. */
export function smokeFlow(fx, dt) {
  if (MODE === '0' || !fx) return; // (a, b, c, d)
  const s = ALL.get(fx);
  if (s) s.flow(dt);
}

/** Nothing stays (fx.reset). */
export function smokeReset(fx) {
  const s = fx && ALL.get(fx);
  if (s) s.reset();
}

/** { mode, puffs, letters, vy } now (tests, the capture rig): vy the live puffs' mean climb, m/s. */
export function smokeStats(fx) {
  const s = fx && ALL.get(fx);
  let vy = 0, n = 0;
  if (s) for (let i = 0; i < s.alive.length; i++) if (s.alive[i]) { vy += s.vy[i]; n++; }
  return { mode: MODE, puffs: s?.live ?? 0, letters: s?.drawn ?? 0, vy: n ? vy / n : 0 };
}

/** The smoke's state (the capture rig's checks; read only). */
export const smokeDebug = (fx) => (fx && ALL.get(fx)) || null;
