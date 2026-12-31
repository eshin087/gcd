// THE BLADE AGAINST SHOTS (ADR-shot-cut). A swing whose blade meets a shot answers it:
//   a light cuts it in two: the halves go on past him, nothing of it lands on him (pieces.js)
//   a heavy sends it back: the very shot, faster and harder
//   a charged heavy sends it back far faster and harder still
//   a beam: duel.js (a small one is one hit as well; his ultimate, and his giant orb, start the clash)
// Every one of them feeds the green on his sword (power.js); the next light or heavy that lands on the boss lets
// it all go into him (green.js).
// Numbers: tuning.js. The shots read: shots.js. What it looks like: fx.js, ink.js. Lab: dev/shotCutRange.js.
// On, for every boss; `?shotcut=0` turns it off. The Lab's practice turns it on for itself.
//
// Order in a step (main.js): the hero has moved (his swing's clock and his blade are this step's), then
// `update(dt)` here, then the boss, his shots and beams move and look for the hero: what the blade met is already
// answered. Drawing is `draw(fxDt)`, once a drawn frame, before the fire field ages.
//
// Events: `player:shotcut` (ARCHITECTURE.md → the event catalogue).
import { SHOTCUT, SHOT_KINDS } from './tuning.js';
import { ShotList } from './shots.js';
import { ShotCutFx } from './fx.js';
import { Pieces } from './pieces.js';
import { Power } from './power.js';
import { Duel, SQUARE } from './duel.js';
import { GREAT, SMALL, bar, bite, blade, drains, comet, glint, pressed, shaft, slash, slug } from './beamFx.js';
import { Blow, forks, rush, star, strike } from './manga.js';
import { Smash } from './smash.js';
import { GREEN_DEFAULT, GREEN_HITS } from './green.js';
import { K_SMOKE, clamp01, fin } from './ink.js';
import { BODY, own, paint } from './tone.js';
import { bladeAt, makeBlade, sweepOf } from './way.js';
import { BAT, CALL, CLEAVE, HEAVY, INTO, INTO_FULL, LIGHT, MEET, POURED, SEND, SWAT, SWAT_FULL, SWAT_HOLD } from '../../entities/player/combat.js';
import { DIM } from '../../entities/player/heroDims.js';
import { HERO_INK } from '../../entities/player/model.js';

const lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DOWN = new Set(['dying', 'dead']);
const TAKES = [0.38, 0.27, 0.18, 0.11, 0.06]; // (`_takes`: of the way he is knocked, picture by picture)
// The steel goes home in him with the green (`_homes`): [m from the hero's middle to his; m to the hero's right that the blade is
// drawn there; s of his reaction he is bent by as it goes in: hardly, for a thrust, or it would stand over his back and not in his
// chest; s after its windup that the swing is held at, when its steel is level through his middle (null: as it landed; the second
// light lands when it is through him already: that one goes on)], by the swing. Its point stands out of his back.
const HOME = { poured: [2.05, 0, 0.05, 0.06], fallingCut: [1.72, 0, 0.1, 0.028], risingCut: [1.55, 0, 0.1, Infinity], whirl: [1.72, -0.1, 0.1, 0.025], stab: [1.38, 0.24, 0.05, 0.018], slam: [1.6, -0.26, 0.12, 0.028], heavy: [1.74, 0.16, 0.03, null], charged: [1.64, 0.2, 0.03, null] };
const RUNS = 0.22; // x: how fast that one goes on while he hangs there
const DRIVE = 2.2; // m at most he goes in with it
const HIGH = 0.8; // m his feet are off the floor at most, for a blow to let the green into him
const PUSH = 0.2; // m the boss gives before it
const CREEP = 0.07; // x: what stands still round it creeps on, both of them pressed against the blade
const GRIPS = 0.75; // x of that: how much of it the swing itself is held back by, or a fast cut would be out of him again before it is over
const HANGS = 0.12; // x: (look b) how fast his reaction goes on while the cuts hold him up
const KNOCK = 0.05; // m each of them sets him back
const FOLLOWS = 0.88; // x of the hero's own time taken off him meanwhile: he stays bent out of his swing until the last of them
const SPRING = 0.5; // m a struck shot is off the steel at once
const CRUSH = 0.1; // s the orb is held flat against him before it goes through him
const KNEE = 0.42; // s into his fall that he is down on one knee (`_kneels`)
const GIVES = [0.4, 0.27, 0.17, 0.1, 0.06]; // of the ground he gives to a shot held on his blade, by the picture (`_gives`)
const charged = (def) => def === CLEAVE || def === SWAT_FULL || def === SWAT_HOLD || def === INTO_FULL;

/** `?shotcut=1|0` (default 1, the owner's pick 2026-12-30: every boss's shots). */
export function shotcutFromSearch(search = '') {
  return new URLSearchParams(search).get('shotcut') !== '0';
}

/** `?greenHit=a|b|c|d`: what the green does in the boss (green.js). */
export function greenHitFromSearch(search = '') {
  const v = new URLSearchParams(search).get('greenHit');
  return v && GREEN_HITS[v] ? v : GREEN_DEFAULT;
}

// the levels whose boss keeps his own fire in the field's void slot (tone.js); elsewhere what little is drawn in it is gold
const HIS = new Set(['starless', 'fox', 'code', 'city', 'veil', 'foundry']);
/** x its kind's own size. */
const sized = (h) => (h.kind === 'disc' ? 1 : fin(h.size, 1));
const GREEN_LIGHT = [0.3, 1.2, 0.42], L_GOLD = own([1.0, 0.74, 0.34], BODY);
const STILL = [0, 0, 0];
const SHOVED = 0.4; // m the steel takes a great one along while he heaves
/** The gauntlets while a great one is on his steel: x the brightness of their letters, how much of that is kept from afar, x their outline. (Brighter, they bloom.) */
const GAUNTLETS = ['armor', 'spike'], ARMS = { gain: 1.35, far: 1.15, rim: 1.1 };
/** How far of `far` m a beam has got, `t` s after he has begun to heave: with the steel for as long as that takes (`h` s), and off it the instant the blade goes
 *  through, at full speed at once: `T` s after that it is there. It goes WITH the swing, never after it. */
const flung = (t, h, T, far) => (t <= 0 ? 0 : t < h ? SHOVED * (t / h) ** 2 : t >= h + T ? far : SHOVED + (far - SHOVED) * ((t - h) / T) ** 1.12);

export class ShotCut {
  constructor(game, on = shotcutFromSearch(globalThis.location?.search ?? '')) {
    this.game = game;
    this.T = SHOTCUT;
    this.on = !!on;
    this.time = 0;
    this.shots = new ShotList(game);
    this.fx = new ShotCutFx(game);
    this.pieces = new Pieces(this);
    this.power = new Power(this);
    this.duel = new Duel(this);
    this.blow = new Blow();
    this.smash = new Smash(); // (the floor behind him it lands on)
    this.aimed = { on: false, x: 0, y: 1, z: 0 }; // where a beam goes home to, if that is not his chest
    this.tint = { pal: null, t: 0 }; // the palette of the beam on his steel, where it is not the void slot's (held.js `tone`)
    this.crush = { t: -1, R: 1, press: null }; // s the orb has been held against him, -1: not // (the star behind him, and what comes out of his back)
    this.bore = { x: 0, y: 0, z: 1 };
    this.T.power.look = greenHitFromSearch(globalThis.location?.search ?? '');
    this.fx.green.say = (name, x, z, k) => this.sound(name, x, z, k);
    // the green in him, until he is thrown by it: `n` shots' worth, level `lv`, let go by a blow worth x `m`, at (x, y, z) along (dx, dz)
    this.loose = { on: false, t: 0, n: 0, lv: 1, m: 1, x: 0, y: 1, z: 0, dx: 0, dz: 1, cuts: 0, last: false, atk: null, by: null, at: null };
    this.streak = 0; // swings in a row that answered a shot, since he was last hurt
    this.best = 0;
    // the swing under way: its kind and charge, whether its blade has crossed (and since when), what it has met.
    // `rel`: s since the crossing (before it: less than 0, s still to go)
    this.sw = { atk: null, kind: 'light', charge: 0, k: 1, open: false, crossed: false, cutNow: false, at: 0, met: 0, led: false, foe: false, rel: 0, t: 0, was: 0, hurried: null, way: { x: 1, y: 0, z: 0, of: null, seen: false } };
    // the steel: its point this step and where it came from
    this.blade = { ok: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phi: 0, was: 0, t: 0 };
    // ... and as the last picture drew it, from his feet: hilt and point (`see`); `steel` gives it where he is now
    this.seen = { ok: false, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, turn: 0, ra: 0, rb: 0, ya: 0, yb: 0, at: NaN };
    // (how far off its measured way it was then, sweeps.js: his own frame; and how far behind the swing's clock, s)
    this.drift = [0, 0, 0];
    this.lag = 0;
    this.lean = { x: 0, z: 0 }; // m he is drawn off his feet for each m of height (`_leans`)
    // (the cut being made: `foretell`)
    this.fresh = { on: false, seen: false, whole: true, x: 0, y: 0, z: 0, vx: 1, vy: 0, vz: 0, alt: 0, long: 0, size: 1, hot: 1, h: { kind: 'blast', size: 1, dx: 0, dz: 1, speed: 14, ref: { attack: '', form: 1, age: 1, seed: 0 } } };
    this.haste = 1; // x the speed of the swing he is in, for the shot it is to meet (`hurry`)
    this._got = [];
    this._goal = null; // the shot the swing under way is going for (`_hurry`)
    this.aim = null; // ... and its own record: the list is read anew each step
    this._sure = false; // ... and the blade will be there for it
    this.thin = null; // ... its own record, if it is no broader than the way to the blade till then (`_draws`)
    this._then = { position: { x: 0, y: 0, z: 0 }, yaw: 0, atk: null, lean: null };
    this._o = { x: 0, y: 0, z: 0 };
    this.bared = { on: false, k: 0, t: -1 }; // (what of the steel is drawn over all the rest: `bares`)
    this.hilt = { x: 0, y: 0, z: 0 };
    this.point = { x: 0, y: 0, z: 0 };
    this.via = { x: 1, y: 0, z: 0, seen: false }; // the way the steel goes through what it met last (`_contact`); m/s
    this._b = makeBlade();
    this._g = makeBlade();
    this._by = { t: 0, d: 0 };
    this._path = Array.from({ length: 20 }, () => ({ s: 0, ax: 0, ay: 0, az: 0, vx: 0, vy: 0, vz: 0 }));
    this._oa = [0, 0, 0];
    this._ob = [0, 0, 0];
    this.arms = { k: 0, was: [] }; // how far his gauntlets are lit (`_lit`), and what they are without it
    this.gleam = { on: false, t: 0 }; // (`gleams`)
    this.dryT = -Infinity; // when a swing last met nothing
    this.cutT = -Infinity; // when a blade last crossed (the Lab's timing readout)
    this.sends = Array.from({ length: 12 }, () => ({ on: false, src: '', ref: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 1, speed: 0, damage: 0, posture: 0, size: 1, k: 0, kind: 'blast', path: 0, last: 0, age: 0, sky: false, orb: false, R: 1, r: 0.3, reel: 1, n: 0, charge: -1 }));
    this._id = 0;
    // the beam going home: from the blade (x, y, z) along (dx, dy, dz), `l` m to him; its head (mx..), its tail (tx..)
    // a beam on its way out of the contest: from the blade (x, y, z) `l` m along (dx, dy, dz); f, g: how far its head and
    // its tail have come; (hx, hy, hz) the hands it came from, (px, pz) where the hero stood; r m, half its thickness; m0 m of the way he had forced it already as he let go;
    // rt s of real time since it landed
    this.back = { on: false, how: 'back', t: 0, at: 0, s: 0, q: 0, rt: 0, left: 0, v: 40, big: false, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, dx: 0, dy: 0, dz: 1, l: 1, hx: 0, hy: 0, hz: 0, r: 0.15, R: 0.4, dmg: 0, pos: 0, kind: 2, hit: false, host: null };
    this.aside = { atk: null, m: 0, x: 0, z: 0, dx: 0, dz: 1 }; // (`_sidles`)
    this._by = { x: 0, z: 0 };
    this.strides = { on: false, off: false, t: 0, m: 0, big: false, dx: 0, dz: 1, atk: null }; // (`_heaves`)
    this.nears = { on: false, hx: 0, hy: 0, hz: 0, x: 0, y: 0, z: 0 }; // a small one on its way to his blade (`runs`)
    this._h2 = { x: 0, y: 1.3, z: 0 };
    this.spent = null; // the swing a beam of his has taken up (`busy`)
    this.stats = { cuts: 0, returns: 0, charged: 0, carved: 0, won: 0, missed: 0, thrown: 0, swings: 0, dry: 0, released: 0 };
    // (a boss driven back by his own: s left of it, where his feet were, m since they last left their mark)
    this.slid = { t: 0, x: 0, z: 0, m: 0, far: 0, u: 1, dx: 0, dz: 0 };
    this.taken = { n: 0, d: null, far: 0, dx: 0, dz: 0, free: false, hx: 0, hz: 0, bend: 0.12 }; // (`_takes`; hx, hz: the hero's way in, `_homes`)
    this.fallT = 0; // s until the one thrown goes down on a knee (`_falls`)
    this.knelt = { d: null, wait: 0, left: 0 }; // ... and until the one beaten does, and is up again (`_kneels`)
    this.given = { n: 0, s: null, id: 0, x: 0, z: 0 }; // (`_gives`)
    this._t = { x: 0, y: 1.2, z: 0 };
    this._p = { x: 0, y: 1.3, z: 0 };
    this._q = { x: 0, y: 0, z: 0 };
    this._at = { x: 0, y: 0, z: 0 };
    this._n = { x: 0, y: 0, z: 0 };

    this._say = { kind: '', streak: 0, power: 0, n: 0 };
    this._blow = { kind: 'blast', by: 'player', dx: 0, dz: 1, y: 1.2, src: -1, marked: true }; // (the floor has its own mark of it, `_mark`: no blast goes off there)
    this._mark = { kind: 'cut', power: 1, dx: 0, dz: 1, len: 6, by: 'player' };
    this.scars = []; // (`_scars`)
    const on_ = (n, f) => game.events?.on?.(n, f);
    on_('player:hurt', () => this._hurt());
    on_('player:died', () => this.reset());
    on_('player:hitDragon', (e) => {
      if (!this.on) return;
      this.sw.foe = true;
      if (!e?.guarded && this.sw.atk && this.power.n > 0 && this._stands(game.dragon)) this._release(e);
    });
  }

  /** Its own shader's mesh, for the loading screen (render/precompile.js): first drawn in the fight, the first shot of it cost a frame of 40 to 200 ms. */
  warm() {
    return this.fx.pen._inks();
  }

  /** Everything let go: a respawn, the Lab, the switch. */
  reset() {
    if (this.duel.on) this.duel.drop();
    this.duel.clear();
    for (const s of this.sends) {
      if (s.on) this.shots.drop(s.src, s.ref);
      s.on = false;
      s.ref = null;
    }
    this.hail = 0;
    this.nears.on = this.back.on = this.strides.on = this.gleam.on = false;
    this.aside.atk = null;
    this.back.host = this.strides.atk = null;
    this.blow.clear();
    this.smash.clear();
    this.crush.t = -1;
    this.leads = 0;
    this.slid.t = 0;
    this.loose.on = false;
    this.taken.n = this.fallT = this.given.n = this.knelt.left = 0;
    if (this.thin) this.thin.slim = 0;
    this.thin = null;
    if (this.game.dragon) this.game.dragon.auraOut = 0;
    if (this.game.player) this.game.player.gale = null;
    this.scars.length = 0;
    this.power.clear();
    this.pieces.clear();
    this.fx.clear();
    this.streak = 0;
    this.sw.atk = null;
    this.sw.open = this.sw.crossed = this.sw.cutNow = false;
    this.sw.hurried = this.spent = null;
    this.blade.ok = this.seen.ok = this.fresh.on = this.bared.on = false;
    this.dryT = -Infinity;
  }

  set(on) {
    if (this.on === !!on) return;
    this.on = !!on;
    this.reset();
    this._poses(this.game.player);
  }

  /** His body is the beam's to pose while he holds a great one off (hold.js; anim.js `recast`), and his own again after. */
  _poses(p) {
    const A = p?.anim, H = this.duel.stance;
    if (!A?.poses) return;
    if (!this.on) {
      if (A.recast) A.recast = null;
      return;
    }
    if (A.poses.clash !== H.pose) A.poses = { ...A.poses, clash: H.pose };
    if (this._cast !== A || !A.recast) {
      this._cast = A;
      A.recast = (key) => H.takes(key, p);
    }
    if (A.key === 'clash' && !this.duel.on && !p.atk?.def.clash) A.play(p.state === 'block' ? 'block' : 'loco', 0.12);
  }

  /** The hero is holding a beam on his blade, or throwing one back. */
  get holding() {
    return this.duel.on || this.back.on;
  }

  // ---------------------------------------------------------------- what the hero asks (player.js)
  /** The yaw a swing turns to for a shot or a beam about to arrive, or null: his own aim. `swing`: one starts now. */
  aimYaw(p, swing = false) {
    if (!this.on) return null;
    if (this.duel.on) return Math.atan2(-this.duel.dx, -this.duel.dz);
    if (!swing && p.state !== 'attack' && p.state !== 'heavy' && p.state !== 'charge') return null;
    const A = this.T.aim, q = p.position, out = p.atk && this.lunges(p.atk.def) ? 1.7 : 1;
    let best = A.lead * out, hit = null;
    for (let i = 0; i < this.shots.n; i++) {
      const h = this.shots.list[i];
      if (h.gone || h.eta >= best) continue;
      const dx = h.x - q.x, dz = h.z - q.z;
      if (dx * dx + dz * dz > (A.near * out) ** 2) continue;
      best = h.eta;
      hit = h;
    }
    // (one about to leave his hand, for a swing that goes out to meet it)
    if (!hit && out > 1) {
      const n = this.shots.thrown();
      if (n && n.eta < best) hit = n;
    }
    // (a beam: to the one who is about to pour it; the green: into the boss, or he would drive it in past him)
    if (!hit && (this.shots.beamDue() < A.lead || p.atk?.def === POURED)) hit = this.game.dragon?.position;
    return hit ? Math.atan2(hit.x - q.x, hit.z - q.z) : null;
  }

  /** The way the sword is seen to go in `def` (sweeps.js). Null: a thrust, or the hero that is drawn is the one that hits. */
  sweep(def) {
    const g = this.game;
    return g.heroMotion?.accepts?.(g.player?.rig) ? sweepOf(def, g.heroAction?.take) : null;
  }

  /** When on a swing's clock its blade crosses straight ahead of him: the one that is seen, if one is. */
  crossAt(def) {
    const C = this.T.cross, W = this.sweep(def);
    return def.windup + (W ? W.at : def === CLEAVE ? C.charged : def.kind === 'slam' ? C.slam : def.button === 'heavy' ? C.heavy : C.light);
  }

  /** How much faster (or slower) a swing already begun comes round, so that the steel is there as the shot is: a
   *  press a little late still cuts, one a little early waits a breath. 1: as ever. */
  hurry(p) {
    return (this.haste = this.on ? this._hurry(p) : 1);
  }

  _hurry(p) {
    const a = p.atk, S = this.sw;
    this._goal = null;
    this._sure = false;
    if (S.atk !== a) this.aim = null;
    if (!a || a.pending || a.exec || (p.state !== 'attack' && p.state !== 'heavy')) return 1;
    if (S.atk === a && (S.k < 1 || S.crossed)) return 1; // (pressing on and on gets no help)
    const left = this.crossAt(a.def) - a.t, was = this.aim;
    if (!(left > 0)) return 1; // (asked again on the very step it crosses: what it goes for stays what it was)
    this.aim = null;
    if (this.duel.on) {
      // (the last of a clash: any attack, once it is on its way, is there as it is)
      if (this.duel.phase === 'last') return a.def === SEND ? Math.min(3, Math.max(0.3, left / Math.max(0.012, this.duel.due - 1 / 60))) : 1;
      return this._pace(left, this.duel.due, a.def);
    }
    // (what he still goes before the blade is there, all of his lunge)
    const share = this.lunges(a.def) ? this._share(a.def, this.crossAt(a.def)) - this._share(a.def, a.t) : 0, go = (a.whole ??= fin(a.travel)) * share;
    let eta = this.shots.beamDue(), hit = null;
    for (let i = 0; i < this.shots.n; i++) {
      const h = this.shots.list[i];
      // (the one he is already swinging at stays his to the end, though it is bent out of its own way)
      if (h.gone || (h.ref !== was && (!(h.eta < Infinity) || h.along < 0.6))) continue;
      const m = this.meets(a.def, h), t = this.shots.due(h, m + this._room(h, m, go));
      if (t >= eta) continue;
      eta = t;
      hit = h;
    }
    this._goal = hit;
    // (one that is still in his hand)
    const n = this.lunges(a.def) ? this.shots.thrown() : null, m = n ? this.meets(a.def, n) : 0, soon = n ? this.shots.due(n, m + this._room(n, m, go)) : Infinity;
    if (soon < eta) {
      eta = soon;
      hit = n;
    }
    this._sure = !!hit && eta < left + 0.12;
    this.aim = hit?.ref ?? null;
    if (hit && !hit.huge && go > 0.02) return this._steps(a, left, hit, eta, go, share);
    // (a beam comes to him: a step into it, no more)
    if (share > 0 && eta < 1) a.travel = Math.min(a.travel, this.T.swat.beam / share);
    return this._pace(left, eta - 1 / 60, a.def);
  }

  /** m he can go out to the shot `h` (`go` at most) and still have it before him: one that comes down on him is over the
   *  blade till it is near, and he would run in under it; one that is still in the boss's hand starts from there. */
  _room(h, m, go) {
    return h.g > 0 ? Math.min(go, Math.max(0, h.along - this.shots.low(h, m) * Math.max(1, h.speed) - m)) : h.wait > 0 ? Math.min(go, Math.max(0, h.along - m)) : go;
  }

  /** The swing that goes out to meet its shot: as far as there is time for. `eta`: s until it is there with all of the
   *  lunge (`go` m, `share` of what he travels). Too late for that: he hurries, then he steps in less. x its speed. */
  _steps(a, left, h, eta, go, share) {
    const v = Math.max(1, h.speed), m = this.meets(a.def, h), way = h.along + h.wait * v - m, room = this._room(h, m, go); // (`way`: m between where they are and where they meet)
    let k = 1, step = room;
    if (eta <= left) {
      k = Math.min(this.T.swat.k, left / Math.max(0.012, eta - 1 / 60));
      step = Math.min(room, Math.max(0, way - (v * left) / k));
      if (step <= 0) k = Math.min(this.T.hurry.heavy, left / Math.max(0.012, Math.max(way / v, this.shots.low(h, m)) - 1 / 60));
    } else k = this._pace(left, eta - 1 / 60, a.def);
    a.travel = step / share;
    return k;
  }

  /** What the swing under way is going for comes to the very place its blade will be at: the last of its way bends there, a
   *  little each step (it flies on by its own code between two of them). One the swing will not be there for flies on. */
  _draws(p, dt) {
    const S = this.sw, a = S.atk;
    if (!a || S.crossed || S.k < 1 || this.duel.on) return;
    const left = (this.crossAt(a.def) - a.t) / Math.max(0.1, fin(p._attackSpeed?.(), 1)), h = this._goal, n = Math.max(1, Math.ceil(left / dt - 1e-3));
    if (!h || h.gone || h.huge || !(left > 0) || n * dt > this.T.draw.from) return;
    const P = this._then, q = p.position, V = p.vel, lunge = this.lunges(a.def), v = h.speed * dt * n;
    // (where he will be by then)
    const go = lunge ? fin(a.travel) * (this._share(a.def, this.crossAt(a.def)) - this._share(a.def, a.t)) : 0;
    P.yaw = p.yaw;
    P.atk = a;
    P.lean = p.lean;
    P.position.x = q.x + (lunge ? Math.sin(p.yaw) * go : fin(V?.x) * left * 0.7);
    P.position.z = q.z + (lunge ? Math.cos(p.yaw) * go : fin(V?.z) * left * 0.7);
    // (and where it would be)
    const x = h.x + h.dx * v, z = h.z + h.dz * v, y = h.y + (h.vy - 0.5 * h.g * n * dt) * n * dt, W = this.sweep(a.def), at = W ? W.at : undefined;
    this._o.x = x;
    this._o.y = y;
    this._o.z = z;
    const c = S.kind === 'light' ? this._contact(P, this._o, true, at) : this._tip(P, this._o, this.round(h), at);
    if (Math.hypot(c.x - x, c.y - y, c.z - z) > this.T.draw.far + (h.g > 0 ? 1 : 0)) return;
    this.shots.nudge(h, (c.x - x) / n, (c.y - y) / n, (c.z - z) / n);
    // (the broadest of them touch him further out than a light has its shot, to that side of him the camera is on)
    this.thin = this.shots.slim(h, Math.hypot(c.x - P.position.x, c.z - P.position.z) - (p.radius ?? 0.45) - 2 * dt * h.speed) ?? this.thin;
  }

  /** A heavy at one of his smaller beams: as he swings he steps off its line, to the side his sword does not come from, as far as puts the middle of
   *  the steel right on it by the time that lies square across. The beam goes dead straight all along: it never bends to him. `aside`: that
   *  line (a point of it, the way it comes), and how far off it he has stepped. */
  _sidles(p, d, dt) {
    const S = this.sw, a = S.atk, A = this.aside, q = p.position;
    if (a.def !== BAT && a.def !== SWAT_HOLD) return;
    if (A.atk !== a) {
      const t = this.target(d, this._t), L = this._leans(p), x = q.x + 1.2 * L.x - t.x, z = q.z + 1.2 * L.z - t.z, l = Math.hypot(x, z) || 1;
      A.atk = a;
      A.m = 0;
      A.x = t.x;
      A.z = t.z;
      A.dx = x / l;
      A.dz = z / l;
    }
    const W = S.crossed ? null : this.sweep(a.def), left = (this.crossAt(a.def) - a.t) / Math.max(0.1, fin(p._attackSpeed?.(), 1));
    if (!W || !this._swept(p, W.at)) return;
    const H = this.hilt, B = this.point, x = lerp(H.x, B.x, SQUARE) - A.x, z = lerp(H.z, B.z, SQUARE) - A.z, most = this.T.swat.aside, to = Math.min(most, Math.max(-most, A.m - (x * A.dz - z * A.dx))) - A.m, m = left > 1.5 * dt ? to * Math.min(1, (1.6 * dt) / left) : to;
    A.m += m;
    q.x += A.dz * m;
    q.z -= A.dx * m;
    p._collide?.();
  }

  /** m he has stepped off that line for the swing he is in (null: he has not). */
  beside(p) {
    const A = this.aside, o = this._by;
    if (!this.on || !A.atk || A.atk !== p.atk) return null;
    o.x = A.dz * A.m;
    o.z = -A.dx * A.m;
    return o;
  }

  /** What flies by him close enough is bent, a little each step, to where the blade will go past it: a swing into the thick of them goes
   *  through one after the other, each of them on the steel. */
  _gathers(p, dt) {
    const S = this.sw, a = S.atk, W = S.k < 1 ? null : this.sweep(a.def), D = this.T.draw, G = this._path;
    if (!W) return;
    const w = a.def.windup, v = Math.max(0.1, fin(p._attackSpeed?.(), 1)), t0 = W.way[0][0], end = W.way[W.way.length - 1][0], q = p.position, V = p.vel, P = this._then, A = this.hilt, B = this.point;
    let n = 0;
    P.yaw = p.yaw;
    P.atk = a;
    P.lean = p.lean;
    // (the blade from here on, as it will be seen)
    for (let i = 0; i < G.length; i++) {
      const t = t0 + ((end - t0) * i) / (G.length - 1), s = (t + w - a.t) / v;
      if (s < dt * 0.5) continue;
      if (s > D.from) break;
      P.position.x = q.x + fin(V?.x) * s * 0.7;
      P.position.z = q.z + fin(V?.z) * s * 0.7;
      this._swept(P, t);
      const o = G[n++];
      o.s = s;
      o.ax = A.x;
      o.ay = A.y;
      o.az = A.z;
      o.vx = B.x - A.x;
      o.vy = B.y - A.y;
      o.vz = B.z - A.z;
    }
    for (let i = 0; n && i < this.shots.n; i++) {
      const h = this.shots.list[i];
      if (h.gone || h.huge || h.ref === this.aim || Math.hypot(h.x - q.x, h.z - q.z) > 6.5) continue;
      let best = D.by, s = 0, ex = 0, ey = 0, ez = 0;
      for (let j = 0; j < n; j++) {
        const o = G[j], x = h.x + h.dx * h.speed * o.s, y = h.y + (h.vy - 0.5 * h.g * o.s) * o.s, z = h.z + h.dz * h.speed * o.s;
        const u = Math.min(0.95, Math.max(0.6, ((x - o.ax) * o.vx + (y - o.ay) * o.vy + (z - o.az) * o.vz) / (o.vx * o.vx + o.vy * o.vy + o.vz * o.vz || 1)));
        const dx = o.ax + o.vx * u - x, dy = o.ay + o.vy * u - y, dz = o.az + o.vz * u - z, d = Math.hypot(dx, dy, dz);
        if (d >= best) continue;
        best = d;
        s = o.s;
        ex = dx;
        ey = dy;
        ez = dz;
      }
      if (!(s > 0)) continue;
      const k = 1 / Math.max(1, Math.round(s / dt));
      ex *= k;
      ez *= k;
      if (!(h.eta < Infinity)) {
        // (one that would miss him still does, with room for a step of his)
        const was = (q.z - h.z) * h.dx - (q.x - h.x) * h.dz, side = was < 0 ? -1 : 1, clear = Math.min(Math.abs(was), h.r + fin(p.radius, 0.45) + 0.5), lack = clear - (was - ez * h.dx + ex * h.dz) * side;
        if (lack > 0) {
          ex += lack * side * h.dz;
          ez -= lack * side * h.dx;
        }
      }
      this.shots.nudge(h, ex, ey * k, ez);
    }
  }

  /** Does this swing carry him out to a shot? (the swats, the charged cleave; not into a beam that is too big to be sent back) */
  lunges(def) {
    return !!def && (def === SWAT || def === BAT || (charged(def) && def !== INTO_FULL));
  }

  /** How much of its travel a swing has made at `t` on its clock (player.js _tickAttack). */
  _share(def, t) {
    const u = clamp01(def.dash ? (t - def.windup) / def.active : t / (def.windup + def.active));
    return def.dash ? 1.5 * u - 0.5 * u * u : 1.4 * u - 0.4 * u * u;
  }

  /** m from him, the way the shot `h` comes, that it and the blade of `def` come together: a light takes it on the edge; the
   *  lunging swings on the very point, the shot itself just past it. (he is drawn leaning away from the camera: the sword
   *  that is seen is further out to that side of him than to the other) */
  meets(def, h) {
    const go = this.lunges(def), W = h.huge ? null : this.sweep(def) ?? (go ? sweepOf(def) : null);
    if (!W) return this.T.meet[charged(def) ? 'charged' : def.button === 'heavy' ? 'heavy' : 'light'];
    const P = bladeAt(W, W.at, (this._m ??= makeBlade())), L = this._leans(this.game.player), l = Math.hypot(h.dx, h.dz) || 1, u = go ? 1 : this.T.meet.edge;
    const y = P.a[1] + (P.b[1] - P.a[1]) * u, z = P.a[2] + (P.b[2] - P.a[2]) * u;
    return Math.max(1, z - ((L.x * h.dx + L.z * h.dz) / l) * y) + (go ? this.round(h) : 0);
  }

  /** How he is drawn off his feet, m to x and z for each m of height (player/model.js: away from the camera). */
  _leans(p) {
    const o = this.lean, L = p?.lean;
    o.x = L ? fin(L.k) * fin(L.dx) : 0;
    o.z = L ? fin(L.k) * fin(L.dz) : 0;
    return o;
  }

  /** How far off the steel the heart of a shot is that lies against it, m. */
  round(h) {
    return Math.min(0.75, 0.34 * (SHOT_KINDS[h.kind]?.size ?? 1) * sized(h));
  }

  /** s from now that a swing of `def`, begun when it should be, meets the shot `h` with all of its lunge. */
  due(def, h) {
    const m = this.meets(def, h);
    return this.shots.due(h, m + (this.lunges(def) ? this._room(h, m, fin(charged(def) ? def.travel?.[0] : def.travel, 2) * this._share(def, this.crossAt(def))) : 0));
  }

  /** The heavy he is about to make. In a clash: the one that calls for the last of it, or meets that. With a shot or a small beam on its
   *  way to him: a lunging swing at it, not the thrust. With one too big for that: his point into it. */
  nextHeavy(def) {
    if (this.on && this.duel.on) return this.duel.phase === 'last' ? SEND : CALL;
    if (def !== HEAVY[0]) return def;
    const big = this._bigNear();
    return big ? (big === 'great' ? INTO : BAT) : this._shotNear() ? SWAT : def;
  }

  /** ... and the charge he is about to let go. */
  nextCharge(def) {
    if (this.on && this.duel.on) return this.duel.phase === 'last' ? SEND : CALL;
    const big = this._bigNear();
    return big ? (big === 'great' ? INTO_FULL : SWAT_HOLD) : this._shotNear() ? SWAT_FULL : def;
  }

  /** Is a beam or the great orb all but on him? '' | 'small' | 'great' (too big for one hit). */
  _bigNear() {
    if (!this.on || this.holding) return '';
    if (this.shots.beamDue() < 1) return this.shots.great ? 'great' : 'small';
    for (let i = 0; i < this.shots.n; i++) {
      const h = this.shots.list[i];
      if (!h.gone && h.huge && h.eta < this.T.swat.lead && h.along > 0.6) return 'great';
    }
    return '';
  }

  /** Is a shot (no beam, no great orb) all but on him? */
  _shotNear() {
    if (!this.on || this.holding || this.shots.beamDue() < 1) return false;
    for (let i = 0; i < this.shots.n; i++) {
      const h = this.shots.list[i];
      if (!h.gone && !h.huge && h.eta < this.T.swat.lead && h.along > 0.6) return true;
    }
    // (or about to leave his hand, with room for a swing between them)
    const n = this.shots.thrown();
    return !!n && n.eta < this.T.swat.lead && n.along > this.T.swat.room;
  }

  /** A blade `left` s from its crossing, and what it is to meet `eta` s away: x its speed. */
  _pace(left, eta, def) {
    const T = this.T, W = T.window, H = T.hurry[charged(def) ? 'charged' : def.button === 'heavy' ? 'heavy' : 'light'] * Math.sqrt(W / 0.16);
    if (eta < left) return Math.min(H, left / Math.max(0.012, eta));
    return eta <= left + T.after * W ? Math.max(T.tarry, left / eta) : 1;
  }

  /** (greenHit d) The light that will let the green go into the boss: his thrust, whatever light it would have been, so that the steel is seen to stand in him as
   *  it goes. Not while something is on its way to him; none stored, or the boss too far for it (or the wyrm, whose head is over the way of it): `def`. */
  spends(def) {
    const d = this.game.dragon, p = this.game.player?.position, look = this.T.power.look;
    if (!this.on || !this.power.level || look !== 'd' || !d || d.bullets || !p || this.duel.on || this._bigNear() || this._shotNear()) return def;
    return Math.hypot(d.position.x - p.x, d.position.z - p.z) < POURED.reach + 1.4 ? POURED : def;
  }

  /** The light after `def`: while shots keep coming the chain leaves its slow last blow out, so the beat holds. */
  nextLight(def, next) {
    if (!this.on) return next;
    // (in a clash: up the beam, each out of the guard the last one left him in)
    if (this.duel.on) return this.duel.phase === 'last' ? SEND : this.duel.climb;
    if (this._bigNear() === 'great') return MEET;
    next = this.spends(next);
    if (next !== LIGHT[LIGHT.length - 1]) return next;
    for (let i = 0; i < this.shots.n; i++) if (!this.shots.list[i].gone && this.shots.list[i].eta < 1.1) return LIGHT[0];
    return next;
  }

  /** How much of its recovery a light waits before the next may follow it (player.js). One that has just cut a shot, with more of
   *  them close behind it, waits `flow` s at most: a steady stream can be answered to its last shot, press by press. */
  chains(a) {
    const d = a?.def, c = fin(d?.chain, 0);
    if (!this.on || d?.kind !== 'light' || !(d.recovery > 0) || this.sw.atk !== a || !this.sw.met) return c;
    for (let i = 0; i < this.shots.n; i++) if (!this.shots.list[i].gone && this.shots.list[i].eta < 0.6) return Math.min(c, this.T.flow / d.recovery);
    return c;
  }

  /** A small flame of the wyrm's that any swing of his puts out (dragon/bullets.js): it comes apart as the big ones
   *  do. False: the switch is off, it goes as it always did. */
  scatter(b) {
    if (!this.on) return false;
    this._passes(this.game.player, b.x, b.y, b.z);
    const l = Math.hypot(fin(b.vx), fin(b.vz)) || 1, V = this.via, w = this.fx.way(V.x, V.y, V.z, this.time * 7);
    this.pieces.tear(b.x, b.y, b.z, fin(b.vx) / l, fin(b.vz) / l, Math.min(16, l), w.phi, 0.6);
    this.pieces.gobs(b.x, b.y, b.z, fin(b.vx) / l, fin(b.vz) / l, Math.min(16, l), 2, 0.8, w.phi);
    return true;
  }

  /** Is this swing's blow taken up by a beam of his? (cut or held: nothing of it gets past that to him) */
  busy(a) {
    return this.on && (this.duel.on || (!!a && this.spent === a) || this.shots.beamDue() < 0.03);
  }

  /** Does this swing carry the green into him? (then no guard of his turns it. up in the air he is out of the steel's reach, whatever
   *  the blow's own is: it keeps, for one that goes into him) */
  crushes(a) {
    return this.on && this.power.n > 0 && !this.holding && !a.exec && this.sw.atk === a && this._stands(this.game.dragon);
  }

  /** Are his feet near enough to the floor for a sword to go into him? */
  _stands(d) {
    return !!d.bullets || !(fin(d.position?.y) > HIGH);
  }

  /** Is this swing the shots', or the green's? Then the glints of a swing at nothing (player.js) and the line at its end (slashFx.js) are
   *  left out: they are laid by the sword of the rules, a hand's breadth beside the one that is seen, and hang there for as long as the
   *  world stands still. */
  quiets(a) {
    const S = this.sw;
    return this.on && !!a && (this.holding || this._sure || (this.lunges(a.def) && a.def !== CLEAVE) || (S.atk === a && S.met) || this.loose.by === a || this.crushes(a));
  }

  // ---------------------------------------------------------------- a step
  update(dt) {
    if (!(dt > 0)) return;
    this.time += dt;
    const p = this.game.player, d = this.game.dragon;
    if (!p || !d || !this.on) return;
    this._poses(p);
    if (DOWN.has(d.mode) || DOWN.has(d.state)) {
      if (this.power.n) this.power.take();
      if (this.duel.on) this.duel.drop();
    }
    this._steel(p);
    this._swing(p);
    if (this.thin && (!this.sw.atk || this.sw.crossed || this.thin !== this._goal?.ref)) {
      this.thin.slim = 0;
      this.thin = null;
    }
    this.shots.collect(this.aim);
    if (this.duel.on) this.duel.update(dt, p);
    else if (p.alive && this.sw.atk && !this.back.on) {
      this._sidles(p, d, dt);
      this._meet(p, d, dt);
      this._draws(p, dt);
      this._gathers(p, dt);
    }
    if (p.gale && !this.duel.on) {
      // (the wind of it dies down)
      const k = Math.exp(-dt * 7), G = p.gale;
      G.x *= k;
      G.z *= k;
      if (Math.abs(G.x) + Math.abs(G.z) < 0.02) p.gale = null;
    }
    this._heaves(dt, p);
    this._sends(dt, p, d);
    this._back(dt, p, d);
    if (this.slid.t > 0) this._slides(dt, d);
    if (this.taken.n > 0) this._taking();
    if (this.given.n > 0) this._given(p);
    if (this.fallT > 0) this._falls(dt, d);
    if (this.knelt.left > 0) this._kneels(dt, d);
    // (the thrust that lets it go: his arm straight out behind the point as it goes in, not a dozen pictures later)
    if (p.atk?.def === POURED && p.atk.t > p.atk.def.windup - 0.034) this.game.heroMotion?.arrive?.();
    if (this.loose.on) {
      if (this.game.hitstopTimer > 0) {
        this.game.hitstopScale = CREEP;
        this._grips(p, dt);
      }
      else this._held(dt, d);
      // (its clock is the picture's; if nothing is drawn he goes all the same)
      this.loose.t += this.game.realDt || dt;
      if (this.fx.green.due || this.loose.t > this.fx.green.at + 0.3) this._letGo();
    }
    if (this.scars.length) this._scars(dt);
    this.pieces.update(dt);
    this.duel.loose(dt);
    this.power.update(dt);
  }

  /** The marks still to come where the floor breaks behind him (green.js c), each as the crack has passed there. */
  _scars(dt) {
    const M = this._mark;
    for (const c of this.scars) {
      if ((c.t -= dt) > 0) continue;
      M.kind = 'cut';
      M.dx = c.dx;
      M.dz = c.dz;
      M.power = c.power;
      M.len = c.len;
      // (`still`: its own light and stones are drawn already: only the mark of it)
      if (c.still) this.game.world?.scars?.mark?.(c.x, c.z, M);
      else this.game.world?.groundBlow?.(c.x, c.z, M);
    }
    this.scars = this.scars.filter((c) => c.t > 0);
  }

  /** Does he stand on guard whatever is held (player.js)? In a clash there is no other way to stand. */
  get wards() {
    return this.on && this.duel.on && this.duel.big;
  }

  /** ... and does an attack wait (it stays asked for)? At the end of a clash: the clash begins that swing, when it is time. */
  get waits() {
    return this.on && this.duel.on && this.duel.phase === 'last';
  }

  /** The steel's point this step, and the way it came (the hero's own sweep has already moved on to the next). */
  _steel(p) {
    const B = this.blade, W = p.sweep, q = p.position;
    if (!W?.valid || !Number.isFinite(W.b.x + W.b.y + W.b.z)) {
      B.ok = false;
      return;
    }
    const phi = Math.atan2(W.b.x - q.x, W.b.z - q.z);
    if (B.ok) {
      B.vx = W.b.x - B.x;
      B.vy = W.b.y - B.y;
      B.vz = W.b.z - B.z;
      B.was = B.phi;
    } else {
      B.vx = B.vy = B.vz = 0;
      B.was = phi;
    }
    B.x = W.b.x;
    B.y = W.b.y;
    B.z = W.b.z;
    B.phi = phi;
    B.ok = true;
  }

  /** Right after the hero is posed for the picture (main.js): where his blade is DRAWN. That pose is not the one his
   *  hits are read from (player/motion), and what breaks on the steel must break on the steel that is seen. */
  see() {
    const p = this.game.player, q = p?.position, m = (p?.rig?.blade ?? p?.rig?.sword)?.matrixWorld?.elements, a = DIM.bladeBase, b = DIM.drawnTip;
    if (m && q) this._sees(p, m[8] * a + m[12] - q.x, m[9] * a + m[13], m[10] * a + m[14] - q.z, m[8] * b + m[12] - q.x, m[9] * b + m[13], m[10] * b + m[14] - q.z);
    else this.seen.ok = false;
    if (this.bared.on || this.fx.pen.inks?.geometry.instanceCount) this.bares(p);
  }

  /** The steel over all that is drawn of a clash, wherever it is in something; and the gleam up it of a hit that was timed. On the sword as this very picture
   *  has it: laid with the rest of the drawing (`draw`: before he is posed) it was a picture behind, beside it in a fast swing. */
  bares(p) {
    const F = this.fx, B = this.bared, G = this.gleam, I = F.pen._inks();
    if (!I) return;
    I.over();
    if (B.on && this.seen.ok && this.steel(p)) {
      blade(F, this.hilt, this.point, B.k);
      if (F.green.lit.k > 0.02) drains(F, this.hilt, this.point, F.green.lit.s0, F.green.lit.k, F.clock);
      if (B.t >= 0) G.on = glint(F, this.hilt, this.point, B.t) && G.on;
    }
    I.end();
  }

  /** ... with the steel from a to b, m off his feet. */
  _sees(p, ax, ay, az, bx, by, bz) {
    const S = this.seen, was = S.ok;
    // (and how it came since the picture before, round him, out and up: a cut is asked for before the next is posed)
    const on = was && Math.hypot(bx - S.bx, by - S.by, bz - S.bz) < 1.6 ? 1 : 0;
    S.turn = wrap(Math.atan2(bx, bz) - Math.atan2(S.bx, S.bz)) * on;
    S.ra = (Math.hypot(ax, az) - Math.hypot(S.ax, S.az)) * on;
    S.rb = (Math.hypot(bx, bz) - Math.hypot(S.bx, S.bz)) * on;
    S.ya = (ay - S.ay) * on;
    S.yb = (by - S.by) * on;
    S.ax = ax;
    S.ay = ay;
    S.az = az;
    S.bx = bx;
    S.by = by;
    S.bz = bz;
    S.ok = Number.isFinite(ax + ay + az + bx + by + bz);
    this._drifts(p, S);
  }

  /** How far the drawn blade is off its measured way (a charge walked to the side puts it off by a hand), and how far
   *  behind on it (a swing hurried to a shot is eased into over a picture or two): so it will be when it meets the shot. */
  _drifts(p, S) {
    const D = this.drift, a = p.atk, W = S.ok && a && !a.pending ? this.sweep(a.def) : null;
    D[0] = D[1] = D[2] = this.lag = 0;
    S.at = NaN;
    // (still being eased into the swing: that is no drift of it, and he is there as his blade crosses: `_crossed`)
    if (!W || a.t - a.def.windup < W.way[0][0] || this.game.heroMotion?.entering) return;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), t = a.t - a.def.windup, P = this._b, A = this._oa, B = this._ob, L = this._leans(p);
    const ax = S.ax - L.x * S.ay, az = S.az - L.z * S.ay, bx = S.bx - L.x * S.by, bz = S.bz - L.z * S.by;
    A[0] = ax * c - az * s;
    A[1] = S.ay;
    A[2] = ax * s + az * c;
    B[0] = bx * c - bz * s;
    B[1] = S.by;
    B[2] = bx * s + bz * c;
    let best = Infinity, at = t - 0.02;
    for (let i = 0, step = 0.02; i < 7; i++, step /= 2) {
      const mid = at;
      for (let j = -1; j <= 1; j++) {
        bladeAt(W, mid + j * step, P);
        let d = 0;
        for (let k = 0; k < 3; k++) d += (A[k] - P.a[k]) ** 2 + (B[k] - P.b[k]) ** 2;
        if (d >= best) continue;
        best = d;
        at = mid + j * step;
        for (let k = 0; k < 3; k++) D[k] = (A[k] - P.a[k] + B[k] - P.b[k]) / 2;
      }
    }
    S.at = at;
    if (Math.hypot(D[0], D[1], D[2]) > 0.7) D[0] = D[1] = D[2] = 0;
    else this.lag = Math.min(0.03, Math.max(0, t - at));
  }

  /** The seen sword of the swing he is in, at `t` s after its windup (now, if none is given; never far past his
   *  front: what is met late is met where it went by), where he stands: into `hilt` and `point`, `_b` how each of
   *  them goes. False: no sweep. `def`: of that swing, not begun yet (with a `t`). */
  _swept(p, t, def = p.atk?.def) {
    const a = p.atk, W = def ? this.sweep(def) : null;
    if (!W) return false;
    // (it catches up on its clock by about half a picture)
    const P = bladeAt(W, t ?? Math.min(a.t - a.def.windup - 0.6 * this.lag, W.at + 0.035), this._b), D = a?.def === def ? this.drift : STILL, c = Math.cos(p.yaw), s = Math.sin(p.yaw), q = p.position, L = this._leans(p);
    for (let i = 0; i < 2; i++) {
      const v = i ? P.b : P.a, o = i ? this.point : this.hilt, x = v[0] + D[0], z = v[2] + D[2];
      o.y = v[1] + D[1];
      o.x = q.x + x * c + z * s + L.x * o.y;
      o.z = q.z - x * s + z * c + L.z * o.y;
    }
    return true;
  }

  /** The way that sword goes, `u` of the way from hilt to point: into `via`. (none: as the steel his hits are read from) */
  _via(p, u, swept) {
    const V = this.via, B = this.blade;
    V.seen = swept;
    if (!swept) {
      V.x = B.vx;
      V.y = B.vy;
      V.z = B.vz;
      return V;
    }
    const P = this._b, c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = P.va[0] + (P.vb[0] - P.va[0]) * u, z = P.va[2] + (P.vb[2] - P.va[2]) * u, L = this._leans(p);
    V.y = P.va[1] + (P.vb[1] - P.va[1]) * u;
    V.x = x * c + z * s + L.x * V.y;
    V.z = z * c - x * s + L.z * V.y;
    return V;
  }

  /** How it goes straight ahead of him, at its point (the green goes into him the way the blow does). */
  _front(p) {
    const W = p.atk ? this.sweep(p.atk.def) : null;
    return this._via(p, 1, !!W && this._swept(p, W.at));
  }

  /** Where on the blade (hilt .. point) it is nearest to (x, y, z): the share of it. */
  _along(x, y, z) {
    const A = this.hilt, B = this.point, vx = B.x - A.x, vy = B.y - A.y, vz = B.z - A.z;
    return Math.min(1, Math.max(0.55, ((x - A.x) * vx + (y - A.y) * vy + (z - A.z) * vz) / (vx * vx + vy * vy + vz * vz || 1)));
  }

  /** The nearest the swing's blade comes to (x, y, z) on its whole way past his front: the place into `_n`, the way it
   *  goes there into `via`; the distance (no sweep: Infinity). */
  _passes(p, x, y, z) {
    const W = p.atk ? this.sweep(p.atk.def) : null, N = this._n, t0 = W?.way[0][0], t1 = W?.way[W.way.length - 1][0];
    let best = Infinity, at = 0;
    for (let i = 0; W && i <= 24; i++) {
      const t = t0 + ((t1 - t0) * i) / 24;
      this._swept(p, t);
      const u = this._along(x, y, z), A = this.hilt, B = this.point, nx = A.x + (B.x - A.x) * u, ny = A.y + (B.y - A.y) * u, nz = A.z + (B.z - A.z) * u, d = Math.hypot(nx - x, ny - y, nz - z);
      if (d >= best) continue;
      best = d;
      at = t;
      N.x = nx;
      N.y = ny;
      N.z = nz;
    }
    if (W) this._swept(p, at);
    this._via(p, W ? this._along(x, y, z) : 1, !!W);
    return best;
  }

  /** The drawn blade, into `hilt` and `point` (nothing drawn yet: the one his hits are read from); false: none.
   *  `lead`: pictures ahead of the last one. */
  steel(p, lead = 0) {
    const S = this.seen, W = p.sweep, q = p.position, A = this.hilt, B = this.point;
    if (S.ok) {
      const c = Math.cos(S.turn * lead), s = Math.sin(S.turn * lead), a = 1 + (S.ra * lead) / (Math.hypot(S.ax, S.az) || 1), b = 1 + (S.rb * lead) / (Math.hypot(S.bx, S.bz) || 1);
      A.x = q.x + (S.ax * c + S.az * s) * a;
      A.y = S.ay + S.ya * lead;
      A.z = q.z + (S.az * c - S.ax * s) * a;
      B.x = q.x + (S.bx * c + S.bz * s) * b;
      B.y = S.by + S.yb * lead;
      B.z = q.z + (S.bz * c - S.bx * s) * b;
      return true;
    }
    if (!W?.valid || !Number.isFinite(W.a.x + W.b.x + W.b.y)) return false;
    // (that one reaches on past the steel)
    const k = 0.45;
    A.x = W.a.x;
    A.y = W.a.y;
    A.z = W.a.z;
    B.x = W.a.x + (W.b.x - W.a.x) * k;
    B.y = W.a.y + (W.b.y - W.a.y) * k;
    B.z = W.a.z + (W.b.z - W.a.z) * k;
    return true;
  }

  /** The swing's clock: whether its blade has crossed, how long ago, whether it met anything. */
  _swing(p) {
    const S = this.sw, T = this.T, a = p.atk, live = !!a && (p.state === 'attack' || p.state === 'heavy') && !a.pending && !a.exec;
    S.cutNow = false;
    if (S.atk && (!live || S.atk !== a)) {
      if (S.crossed && !S.met && !S.foe) {
        this.dryT = this.time;
        this.stats.dry++;
      }
      S.atk = null;
      S.open = S.crossed = false;
    }
    if (!live) return;
    // (his picture is eased into a swing over the game's time, player/motion: it is told how far this one runs ahead of that)
    if (this.haste > 1.02) S.hurried = a;
    if (S.atk === a && this.haste > 1 && a.t > S.t) this.game.heroMotion?.hurry?.((a.t - S.t) * (1 - 1 / this.haste));
    S.was = S.atk === a ? S.t : -Infinity;
    S.t = a.t;
    if (S.atk !== a) {
      S.atk = a;
      S.kind = charged(a.def) ? 'charged' : a.def.button === 'heavy' ? 'heavy' : 'light';
      S.charge = S.kind === 'charged' ? clamp01(fin(a.charge)) : 0;
      S.k = this.time - this.dryT < T.mash.gap ? T.mash.k : 1;
      S.crossed = S.foe = S.led = false;
      S.met = 0;
      this.stats.swings++;
    }
    if (!S.crossed) {
      S.rel = -(this.crossAt(a.def) - a.t) / Math.max(0.1, fin(p._attackSpeed?.(), 1));
      if (this._crosses(p, a)) this._crossed();
    } else S.rel = this.time - S.at;
    S.open = S.crossed && S.rel <= T.after * T.window * S.k + (S.led ? T.carry : 0);
  }

  /** Does the steel pass straight ahead of him this step? (a thrust: it is driven out) */
  _crosses(p, a) {
    const def = a.def, w = def.windup, B = this.blade, W = this.sweep(def);
    if (W) return a.t >= w + W.at;
    if (a.t < w - 0.02) return false;
    if (def.name === 'stab' || def.kind === 'thrust' || def.name === 'piercingGale') return a.t >= w + (def.button === 'heavy' ? 0.03 : 0);
    if (a.t >= w + 0.9 * fin(def.active, 0.1)) return true;
    if (!B.ok) return false;
    const u = wrap(B.was - p.yaw), v = wrap(B.phi - p.yaw);
    return u * v <= 0 && Math.abs(u) + Math.abs(v) < 2.6 && Math.abs(u - v) > 1e-4;
  }

  _crossed() {
    const S = this.sw;
    S.crossed = S.cutNow = true;
    S.at = this.cutT = this.time;
    S.rel = 0;
    // (a swing hurried to a shot crosses while his picture is still on its way there: it is there now, `arrive`)
    if (S.hurried !== S.atk) return;
    this.game.heroMotion?.arrive?.();
    this.drift.fill(0);
    this.lag = 0;
  }

  /** Is (x, z), a thing `r` m round, in the blade's reach? (`h`: the shot it is. A swing that goes out to its shot has it on
   *  its point: nothing is pulled in to it from further off) */
  _reaches(p, x, z, r, h = null) {
    const q = p.position, dx = x - q.x, dz = z - q.z, l = Math.hypot(dx, dz), R = this.T.reach, a = this.sw.atk;
    if (h && !h.huge && a && this.lunges(a.def) && this.sweep(a.def)) {
      if (l > this.meets(a.def, h) + R.slack) return false;
    } else if (l > R[this.sw.kind] + Math.min(r, 0.75) + (this.streak >= 5 ? 0.4 : 0)) return false;
    return l < 0.8 || Math.abs(wrap(Math.atan2(dx, dz) - p.yaw)) <= this.T.arc;
  }

  /** Is the shot `h` met on this very step? What the steel goes through is, as it goes through it, on its way round to his front and on
   *  from there: nothing comes apart that no blade is near. One on its way into him is met for as long as the window is open
   *  (tuning.js), though the blade has gone by; one that would miss him flies on. */
  _now(p, h, W, near, dt) {
    const S = this.sw, own = h.ref === this.aim, open = near && S.open;
    if (!W || h.huge || (own && (S.cutNow || !S.crossed)) || h.eta < dt * 1.6) return open;
    const B = this._goesBy(p, W, h), w = S.atk.def.windup;
    if (B.t > S.t - w) return own && open; // (it is on its way to it)
    if (B.t > S.was - w && B.d <= h.r + this.T.graze) return S.k === 1 || S.open;
    return open && h.eta < Infinity;
  }

  /** Is the shot he swings at still to come? */
  _comes() {
    if (!this.sw.crossed) return this._sure;
    for (let i = 0; i < this.shots.n; i++) {
      const h = this.shots.list[i];
      if (h.ref === this.aim) return !h.gone && h.eta < 0.12;
    }
    return false;
  }

  /** When the blade of `W` goes by the shot `h`, s after the windup, and how near it comes to it, m: into `_by`. */
  _goesBy(p, W, h) {
    const o = this._by, D = this.drift, L = this._leans(p), q = p.position, c = Math.cos(p.yaw), s = Math.sin(p.yaw), lx = L.x * c - L.z * s, lz = L.x * s + L.z * c, R = W.way, end = R[R.length - 1][0];
    const dx = h.x - q.x, dz = h.z - q.z, y = h.y - D[1], x = dx * c - dz * s - D[0] - lx * D[1], z = dx * s + dz * c - D[2] - lz * D[1];
    o.t = o.d = Infinity;
    for (let t = R[0][0]; t <= end; t += 1 / 240) {
      const { a, b } = bladeAt(W, t, this._g), ax = a[0] + lx * a[1], az = a[2] + lz * a[1], vx = b[0] + lx * b[1] - ax, vy = b[1] - a[1], vz = b[2] + lz * b[1] - az;
      const u = Math.min(1, Math.max(0.25, ((x - ax) * vx + (y - a[1]) * vy + (z - az) * vz) / (vx * vx + vy * vy + vz * vz || 1))), d = Math.hypot(ax + vx * u - x, a[1] + vy * u - y, az + vz * u - z);
      if (d >= o.d) continue;
      o.d = d;
      o.t = t;
    }
    return o;
  }

  _meet(p, d, dt) {
    const S = this.sw, L = this.shots, q = p.position, got = this._got, W = this.sweep(S.atk.def);
    // (the one about to touch him while the steel is a hair short of it: it is met all the same)
    const brink = !S.open && !S.crossed && S.k === 1 && S.rel > -0.07;
    let short = false;
    const hail = S.kind === 'light' && this.time < this.hail; // (a gun's rounds: too many for a swing each. Once he is cutting them he goes on through what comes, as long as he swings on)
    if (!S.open && !brink && !hail && (S.crossed || !W)) return;
    got.length = 0;
    for (let i = 0; i < L.n; i++) {
      const h = L.list[i];
      if (h.gone || h.y > this.T.reach.top) continue;
      const near = this._reaches(p, h.x, h.z, h.r, h), late = near && brink && h.eta < dt * 1.6;
      if (!late && !(hail && near && h.kind === 'round') && (hail && !S.open && (S.crossed || !W) || !this._now(p, h, W, near, dt))) continue;
      // (one already past him is past; one coming down on him is not, till it is at his knees)
      if (!(h.g > 0 && h.vy < 0 && h.y > 0.6) && (q.x - h.x) * h.dx + (q.z - h.z) * h.dz < -h.r - 0.2) continue;
      got.push(h);
      short ||= late;
    }
    if (!got.length) return;
    if (short) {
      // (it was a hair short of it: it is there now)
      const at = this.sweep(S.atk.def) ? this.crossAt(S.atk.def) : 0;
      if (S.atk.t < at) {
        this.game.heroMotion?.hurry?.(at - S.atk.t);
        S.atk.t = S.t = at;
        S.hurried = S.atk;
      }
      this._crossed();
    }
    // the one he swung at has the stop, the sound and the count of it: what the blade goes through on its way to that has none of
    // them, nor what it takes after
    const own = S.led ? null : got.find((h) => h.ref === this.aim), lead = !S.led && (own || !this._comes());
    if (lead && S.crossed && (S.cutNow || S.rel < 0.06) && S.kind !== 'light' && W) this._stops(S);
    if (got.length > 1 && (this._swept(p) || this.steel(p, 1))) {
      const at = Math.atan2(this.point.x - q.x, this.point.z - q.z), off = (h) => Math.abs(wrap(Math.atan2(h.x - q.x, h.z - q.z) - at));
      got.sort((a, b) => (b === own) - (a === own) || off(a) - off(b));
    }
    for (const h of got) {
      if (h.gone) continue;
      if (h.huge) {
        if (this._meetOrb(p, d, h)) return;
        continue;
      }
      const n = lead && !S.led ? 0 : Math.max(1, S.met);
      S.led ||= n === 0;
      S.met++;
      this._answer(p, d, h, n);
    }
  }

  /** A heavy that has just crossed is stopped by what it meets: right there, not the step or two past it that its clock has run
   *  on; and so it is seen on this very picture. */
  _stops(S) {
    const a = S.atk;
    a.t = S.t = Math.min(a.t, this.crossAt(a.def));
    this.game.heroMotion?.arrive?.();
    this.drift.fill(0);
    this.lag = 0;
  }

  /** One shot met: cut in two, or sent back. `n`: 0 the one he swung at, else how many this swing has met before it. */
  _answer(p, d, h, n) {
    const S = this.sw, T = this.T, K = SHOT_KINDS[h.kind], g = this.game, q = p.position, V = this.via;
    const { x, y, z } = S.kind === 'light' || n ? this._contact(p, h, n === 0) : this._tip(p, h, this.round(h));
    if (n === 0) {
      d.fx?.quench?.(x, z);
      this.flow();
      this.gleams();
    }
    if (S.kind === 'light') {
      if (h.kind === 'round') this.hail = this.time + T.light.hail;
      this.shots.take(h);
      // (each along the way the blade goes through it)
      const M = S.way;
      if (V.seen || M.of !== S.atk) {
        M.of = S.atk;
        M.x = V.x;
        M.y = V.y;
        M.z = V.z;
        M.seen = V.seen;
      }
      const w = this.fx.way(M.x, M.y, M.z, this.streak);
      if (n && !M.seen) this.fx._along(w.phi + (n & 1 ? 0.5 : -0.4) * (0.6 + 0.2 * n), w); // (none is seen: each after the first has its own)
      const size = K.size * sized(h), hot = 0.7 + 0.06 * Math.min(8, this.streak);
      const whole = !this.shots.solid(h);
      if (n === 0 && V.seen) this.foretell(x, y, z, h, size, hot, this.streak, whole);
      else {
        if (whole) this.pieces.split(x, y, z, h, w, q.x, q.z, 1, n > 0); // (his own sword is knocked away, not cut)
        this.fx.slash(x, y, z, w, h, size, n === 0, hot);
      }
      this.stats.cuts++;
      if (n < T.light.gain) this.feed(1);
      if (n === 0) {
        p._guardGain?.(T.light.guard);
        g.hitstop?.(T.light.stop, 0.04);
        g.shake?.(0.11 + 0.06 * K.size);
        g.kick?.(w.x, w.y, w.z, 0.05);
        g.cameraRig?.punch?.(0.25);
        this.sound('cut', x, z, K.size);
        this.say('cut', 1);
      } else this.sound('cutMore', x, z, K.size);
      return;
    }
    // sent back: the shot itself, caught where it is and turned round on the steel
    const ch = S.kind === 'charged', C = ch ? T.charged : T.heavy, k = S.charge, m = K.weight * (n ? T.extra : 1);
    const dmg = ch ? lerp(C.damage[0], C.damage[1], k) : C.damage, pos = ch ? lerp(C.posture[0], C.posture[1], k) : C.posture, min = ch ? lerp(C.min[0], C.min[1], k) : C.min;
    const ref = this.shots.turn(h);
    const o = this._send(x, h.y, z, { src: h.src, ref, speed: Math.max(min, h.speed * C.speedK) * (1 - 0.05 * n), damage: dmg * m, posture: pos * Math.min(1, m), size: K.size * sized(h), k: ch ? 0.4 + 0.6 * k : 0, kind: h.kind, reel: ch ? 2 : 1 });
    if (ch) this.stats.charged++;
    else this.stats.returns++;
    this.feed(1);
    if (n === 0) p._guardGain?.(C.guard);
    if (!o) {
      this.shots.drop(h.src, ref);
      return;
    }
    o.n = n;
    o.r = this.round(h);
    o.charge = ch ? k : -1;
    this._drives(p, d, o);
  }

  /** A cut the blade is making on this very step, at (x, y, z) where it is to be: the picture it is seen in is not posed
   *  yet. That picture still shows the shot whole, on the steel (`whole`; else what is cut goes on being
   *  drawn by its own code: a beam); the next opens it where the steel was seen to be. */
  foretell(x, y, z, h, size, hot, alt, whole, long = 0) {
    const F = this.fresh, c = F.h;
    if (F.on) this._open(F.x, F.y, F.z);
    F.on = true;
    F.seen = false;
    F.x = x;
    F.y = y;
    F.z = z;
    F.size = size;
    F.hot = hot;
    F.alt = alt;
    F.long = long;
    F.whole = whole;
    F.vx = this.via.x;
    F.vy = this.via.y;
    F.vz = this.via.z;
    c.kind = h.kind;
    c.size = h.size;
    c.dx = h.dx;
    c.dz = h.dz;
    c.speed = h.speed;
    c.ref.attack = h.ref?.attack ?? '';
    c.ref.form = fin(h.ref?.form, 1);
    c.ref.age = fin(h.ref?.age, 1);
    c.ref.seed = fin(h.ref?.seed, 0);
    if (whole) this.pieces.hold(x, y, z, c); // (on the blade already: not where it flew, up to a stride above it)
  }

  /** What was foretold, on the steel as the picture before had it. */
  _lay(p) {
    const F = this.fresh, S = this.seen, A = this.hilt, B = this.point;
    if (!F.seen) {
      F.seen = true;
      return;
    }
    let { x, y, z } = F;
    if (S.ok && this.steel(p)) {
      const u = this._along(x, y, z), nx = A.x + (B.x - A.x) * u, ny = Math.max(0.5, A.y + (B.y - A.y) * u), nz = A.z + (B.z - A.z) * u;
      // (further off than a swing may lean, that is no aim of his: it stays where the blade goes by)
      if (Math.hypot(nx - x, ny - y, nz - z) < this.T.lean) {
        x = nx;
        y = ny;
        z = nz;
        if (Number.isFinite(S.at) && this._swept(p, S.at)) {
          const V = this._via(p, u, true);
          F.vx = V.x;
          F.vy = V.y;
          F.vz = V.z;
        }
      }
    }
    this._open(x, y, z);
  }

  _open(x, y, z) {
    const F = this.fresh, q = this.game.player.position, w = this.fx.way(F.vx, F.vy, F.vz, F.alt);
    F.on = false;
    if (F.whole) this.pieces.split(x, y, z, F.h, w, q.x, q.z);
    this.fx.slash(x, y, z, w, F.h, F.size, true, F.hot, F.long);
  }

  /** Where the blade meets a shot at (h.x, h.y, h.z): on the steel that is seen, or on the fire it carries past its
   *  point; and the way it goes through it (`via`). A shot comes in high, low or right up to him: it is drawn to the
   *  blade, and the flash hides that (a sword that is not where it should be draws it `lean` m at most). One met in
   *  passing (not `main`) goes to where the blade went by, if that is near, else it is cut where it is. */
  _contact(p, h, main, at) {
    const q = p.position, dx = h.x - q.x, dz = h.z - q.z, l = Math.hypot(dx, dz) || 1, r = Math.min(main ? 2.8 : 3.4, Math.max(1.15, l)), c = this._at;
    c.x = q.x + (dx / l) * r;
    c.y = Math.min(2.2, Math.max(0.6, h.y));
    c.z = q.z + (dz / l) * r;
    const swept = this._swept(p, at), lean = this.T.lean;
    if (!swept && !this.steel(p, 1)) {
      this._via(p, 1, false);
      return c;
    }
    if (!main && swept) {
      if (this._passes(p, c.x, c.y, c.z) <= this.T.near) {
        c.x = this._n.x;
        c.y = Math.max(0.5, this._n.y);
        c.z = this._n.z;
      }
      return c;
    }
    const A = this.hilt, B = this.point, u = this._along(c.x, c.y, c.z);
    const ex = A.x + (B.x - A.x) * u - c.x, ey = A.y + (B.y - A.y) * u - c.y, ez = A.z + (B.z - A.z) * u - c.z, e = Math.hypot(ex, ey, ez), m = swept || e <= lean ? 1 : main ? lean / e : 0;
    this._via(p, u, swept);
    c.x += ex * m;
    c.y = Math.max(0.5, c.y + ey * m);
    c.z += ez * m;
    return c;
  }

  /** Where a heavy has a shot at (h.x, h.z): on the very point of the sword that is seen, its heart just past it; one that is
   *  nearer him already, on the edge where it is. `via` as in `_contact`. (`at`: s after the windup, not now) */
  _tip(p, h, r, at) {
    const q = p.position, c = this._at, A = this.hilt, B = this.point, swept = this._swept(p, at);
    const hx = h.x - q.x, hz = h.z - q.z, l = Math.hypot(hx, hz) || 1;
    if (!swept && !this.steel(p, 1)) {
      this._via(p, 1, false);
      c.x = q.x + (hx / l) * Math.min(2.8, Math.max(1.15, l));
      c.y = Math.min(2.2, Math.max(0.6, h.y));
      c.z = q.z + (hz / l) * Math.min(2.8, Math.max(1.15, l));
      return c;
    }
    const bx = B.x - q.x, bz = B.z - q.z, b = Math.hypot(bx, bz) || 1, a = Math.hypot(A.x - q.x, A.z - q.z), R = Math.min(b + r, Math.max(1.15, l)), u = Math.min(1, Math.max(0.2, (R - r - a) / (b - a || 1)));
    c.x = q.x + (bx / b) * R;
    c.y = Math.min(2, Math.max(0.7, A.y + (B.y - A.y) * u));
    c.z = q.z + (bz / b) * R;
    // (a sword that is not where it should be draws it so far at most)
    const ex = c.x - h.x, ez = c.z - h.z, e = Math.hypot(ex, ez), lean = this.T.lean;
    if (!swept && e > lean) {
      c.x = h.x + (ex * lean) / e;
      c.z = h.z + (ez * lean) / e;
    }
    this._via(p, u, swept);
    return c;
  }

  /** The steel drives a caught shot home: the flash where they meet, and all that is felt of it. */
  _drives(p, d, s) {
    const g = this.game, q = p.position, ch = s.charge >= 0, k = Math.max(0, s.charge), C = ch ? this.T.charged : this.T.heavy, t = this.target(d, this._t), { x, y, z } = s.n ? this._contact(p, s, false) : this._tip(p, s, s.r);
    const tl = Math.hypot(t.x - x, t.y - y, t.z - z) || 1, tx = (t.x - x) / tl, ty = (t.y - y) / tl, tz = (t.z - z) / tl;
    s.vx = tx;
    s.vy = ty;
    s.vz = tz;
    s.x = x;
    s.y = y;
    s.z = z;
    if (s.ref) this.shots.place(s.src, s.ref, x, y, z);
    // (the steel is on the side of it he stands on, wherever it goes from there)
    const K = SHOT_KINDS[s.kind], own = this.fx.ownKind(s.kind), pow = ch ? 0.5 + 0.5 * k : 0.2, V = this.via, hl = s.r / (Math.hypot(x - q.x, z - q.z) || 1);
    const stop = ch ? lerp(C.stop[0], C.stop[1], k) : C.stop;
    s.free = 0.6 * stop; // (the picture's clock, in the hit-stop)
    s.held = true;
    this.fx.clash(x - (x - q.x) * hl, y, z - (z - q.z) * hl, tx, ty, tz, pow * (s.n ? 0.5 : 1), own, K.size, this.fx.way(V.x, V.y, V.z, 0), stop, s);
    this.fx.launch(s, s.n || !ch ? 1 : 3, pow, K.size, own);
    if (s.n > 0) return;
    g.hitstop?.(stop, 0.03);
    g.shake?.(ch ? 0.36 + 0.22 * k : 0.22);
    g.kick?.(tx, 0, tz, ch ? 0.26 : 0.13);
    this.sound(ch ? 'reflect' : 'deflect', x, z, k);
    if (ch) this._gives(s, tx, tz, lerp(C.slide[0], C.slide[1], k));
    this.say(ch ? 'reflect' : 'deflect', 1);
  }

  /** The shot `s` drives him back `far` m before he has the better of it, against (tx, tz): the sword and what is on it with him, in
   *  as many pictures as GIVES has, whatever stands still (`_given`). */
  _gives(s, tx, tz, far) {
    const G = this.given, l = Math.hypot(tx, tz) || 1;
    G.n = GIVES.length;
    G.s = s;
    G.id = s.id;
    G.x = (-tx / l) * far;
    G.z = (-tz / l) * far;
  }

  _given(p) {
    const G = this.given, u = GIVES[GIVES.length - G.n--], x = G.x * u, z = G.z * u, q = p.position, P = this.fx.pen;
    q.x += x;
    q.z += z;
    p._collide?.();
    for (const s of this.sends) {
      if (!s.on || !s.held) continue;
      s.x += x;
      s.z += z;
      if (s.ref) this.shots.place(s.src, s.ref, s.x, s.y, s.z);
    }
    for (let i = 0; i < 2; i++) P.blob(q.x + P.rand(-0.25, 0.25), 0.14, q.z + P.rand(-0.25, 0.25), G.x * P.rand(5, 11) + P.rand(-0.8, 0.8), P.rand(0.3, 1), G.z * P.rand(5, 11) + P.rand(-0.8, 0.8), P.rand(0.3, 0.55), 0.26, 0.8, 0.4, 0, K_SMOKE, 2.6, 0.2);
  }

  /** Does the world stand still with his blade in something: a shot held on the steel, the boss with the green at work in him? (his
   *  swing leaves nothing of itself hanging in the air meanwhile: player/motion) */
  get stands() {
    return this.game.hitstopTimer > 0 && (this.loose.on || (this.duel.on && this.duel.phase === 'pile') || (this.back.on && this.back.how === 'cut') || this.sends.some((s) => s.on && s.held));
  }

  _meetOrb(p, d, h) {
    const host = d.ki?.shots;
    if (typeof host?.cutBegin !== 'function') return false;
    const S = this.sw, ok = this.duel.begin(host, p, this._orbs(h.ref, h.dx, h.dz, S.kind));
    if (ok) S.met++;
    return ok;
  }

  /** The great orb, as the clash asks for it. */
  _orbs(s, dx, dz, how) {
    const o = (this._oo ??= { kind: 'orb', big: true, w: 3, fire: 2, damage: 0, kb: 0, dx: 0, dz: 1, x: 0, y: 0, z: 0, how: '' });
    o.x = s.x;
    o.y = s.y;
    o.z = s.z;
    o.w = fin(s.radius, 2) * 1.6;
    o.damage = fin(s.damage, 40);
    o.kb = fin(s.kb, 8);
    o.dx = dx;
    o.dz = dz;
    o.how = how;
    return o;
  }

  /** The great beam's head, or the orb (`s`, going (dx, dz)), met by a perfect guard (kiBeam.js, kiShots.js): the clash, as with any
   *  attack of his. False: it cannot be held now. */
  meetGuard(host, p, o) {
    if (!this.on || this.holding || !p?.alive || !o.big) return false;
    o.how = 'guard';
    return this.duel.begin(host, p, o);
  }

  /** The blade asked by a beam as its head reaches the hero (kiBeam.js): true = it is held on the blade (or
   *  already done with); 'wait' = his swing is on its way, ask again. `o`: { big, w, fire, damage, kb, dx, dz }. */
  meetBeam(host, p, o) {
    const S = this.sw;
    if (!this.on || this.duel.on || this.back.on || !S.atk || !p?.alive) return false;
    const face = Math.abs(wrap(Math.atan2(-o.dx, -o.dz) - p.yaw));
    if (face > this.T.arc) return false;
    // (a swing already on its way: the beam grinds at his feet that long, and no longer: a light spell's
    // cue leaves no time for a swing's windup otherwise)
    if (!S.open) return !S.crossed && S.rel >= -this.T.duel.wait * S.k ? 'wait' : false;
    o.kind = 'beam';
    o.how = S.kind;
    if (!this.duel.begin(host, p, o)) return false;
    S.met++;
    return true;
  }

  /** A beam waits on the swing he is in (`meetBeam` said so): how much of its way to the steel its head has come, to the eye, and where on
   *  that it will be met, into `out`. */
  comes(p, out) {
    const S = this.sw, W = S.atk ? this.sweep(S.atk.def) : null;
    if (!W || !this._swept(p, W.at)) return 0;
    const H = this.hilt, B = this.point;
    out.x = H.x + (B.x - H.x) * 0.6;
    out.y = H.y + (B.y - H.y) * 0.6;
    out.z = H.z + (B.z - H.z) * 0.6;
    return clamp01(1 + S.rel / this.T.duel.comes);
  }

  /** A small one has come as far as (x, y, z) from the hand at (hx, hy, hz), the blade on its way to it: drawn as it is once it is cut
   *  (one beam to the eye, whichever of his forms lets it go). */
  runs(hx, hy, hz, x, y, z, big = false) {
    const n = this.nears;
    n.on = true;
    n.r = (big ? GREAT : SMALL) * 0.8;
    n.hx = hx;
    n.hy = hy;
    n.hz = hz;
    n.x = x;
    n.y = y;
    n.z = z;
  }

  /** The duel is over (duel.js), before its host hears of it: 'cut' (a small one, cut off) | 'back' (all of it lies on the steel: home
   *  with it) | 'miss' (it broke over him) | 'left' (he rolled out of it). */
  duelEnded(how, D, p) {
    const T = this.T.duel, g = this.game, d = g.dragon, q = p.position, t = (how === 'back' && D.host?.cutAim?.(this._t)) || this.target(d, this._t);
    if (how === 'cut') {
      this.stats.carved++;
      this.say('carved', 1);
      this._home(D, t, 'cut');
    } else if (how === 'back') {
      const H = D.big ? T.home.great : T.home.small, k = D.charge, at = (r) => lerp(r[0], r[1], k);
      D.reel = at(H.reel);
      D.back = at(H.back);
      if (D.big) this.stats.won++;
      this.stats.charged++;
      this.flow();
      this.feed(3);
      this.say('reflect', D.big ? D.cuts : 1);
      if (D.kind === 'orb') this._orbHome(D, p, t, 0.85 * at(H.speed), at(H.damage), at(H.posture), 1);
      else this._home(D, t, 'back', at(H.damage), at(H.posture), at(H.speed));
      const S = this.strides;
      S.on = true;
      S.off = false;
      S.t = S.m = 0;
      S.big = D.big;
      S.dx = D.dx;
      S.dz = D.dz;
      S.atk = p.atk;
    } else if (how === 'miss') {
      this.stats.missed++;
      // (whatever he was in the middle of: it gets to his guard, and that bursts open)
      if (D.kind !== 'orb' && p.state !== 'block' && p.state !== 'roll') p._startBlock?.(0);
      else if (D.kind === 'orb' && p.state === 'block') p._toLoco?.(0);
      const m = T.missK * (D.phase === 'last' ? 1 : 1 - (0.5 * D.cuts) / D.need);
      d.hitPlayer?.({
        damage: D.damage * m, knockback: Math.min(8, D.kb), knockdown: true, kind: 'beam', tell: 'red', attack: d.brain?.act?.name ?? 'beam',
        from: { x: q.x - D.dx * 3, z: q.z - D.dz * 3 }, projectile: true, parryable: false, blockable: false, extra: { perfect: false },
      });
      g.shake?.(0.5);
      this.say('miss', D.left);
    } else this.say('left', D.left);
  }

  /** He heaves at what lies on his sword, and it goes: a long step in behind it (`strides`). */
  _heaves(dt, p) {
    const S = this.strides, H = this.T.duel.home, i = S.big ? 1 : 0;
    if (!S.on) return;
    S.t += dt;
    if (p.atk === S.atk && p.atk && p.alive) {
      const u = clamp01(S.t / H.steps), m = H.step[i] * u * u * (3 - 2 * u), q = p.position;
      p.atk.travel = p.atk.lunge = 0;
      q.x -= S.dx * (m - S.m);
      q.z -= S.dz * (m - S.m);
      S.m = m;
      p._collide?.();
    }
    if (!S.off && S.t >= H.heave[i]) {
      // (off his sword, all at once)
      const g = this.game;
      S.off = true;
      if (this.duel.kind === 'orb') {
        this._parts(this.duel.hits, p, this.duel);
        this.duel.springs(1.2, this._midst(p));
      }
      g.shake?.(i ? 0.8 : 0.5);
      g.kick?.(-S.dx, 0, -S.dz, i ? 0.4 : 0.22);
      this.sound('reflect', p.position.x, p.position.z, i ? 1 : 0.6);
    }
    if (S.t > H.steps && S.off) S.on = false;
  }

  /** The orb itself, going the other way, from where it stands now and as big as it is now, up the line it came by. */
  _orbHome(D, p, t, speed, damage, posture, size) {
    const o = this._send(D.bx, D.by, D.bz, { speed, damage, posture, size: 2.6 * size, k: 1, kind: 'blast', reel: D.reel, back: D.back });
    if (!o) return;
    const H = this.T.duel.home;
    o.orb = true;
    o.R = D.R; // (the very one he threw)
    // (with the blade, as the great beam goes. Along the line it came by, to where it touches him)
    o.x0 = o.x;
    o.y0 = o.y;
    o.z0 = o.z;
    o.vx = -D.dx;
    o.vy = 0;
    o.vz = -D.dz;
    o.ride = lerp(H.rides[0], H.rides[1], D.charge) * 0.9;
  }

  /** The middle of the steel as it is about to be seen (as it was measured, where nothing is drawn): `_m`, or null. */
  _midst(p) {
    if (!(this.seen.ok ? this.steel(p, 1) : this._swept(p))) return null;
    const H = this.hilt, B = this.point, o = (this._m ??= { x: 0, y: 0, z: 0 }), k = 0.55;
    o.x = lerp(H.x, B.x, k);
    o.y = lerp(H.y, B.y, k);
    o.z = lerp(H.z, B.z, k);
    return o;
  }

  /** What is left of a beam on its way, from the blade: 'back' (turned round on the steel: all of it to `t`, over what still comes) |
   *  'cut' (a small one, cut off: what his hands had let go of already runs out on the cut). */
  _home(D, t, how, dmg = 0, pos = 0, speed = 0) {
    // (it goes back by the very line it came by: that never bends)
    const b = this.back, l = Math.max(1, (D.x - t.x) * D.dx + (D.z - t.z) * D.dz), h = D.host?.cutPalm?.(this._h2) ?? t;
    b.on = true;
    b.hit = false;
    b.t = b.at = b.s = b.q = b.rt = 0;
    b.off = false; // (its end has left the blade: `loose` s ago)
    b.loose = b.gone = 0;
    b.how = how;
    b.big = D.big;
    b.x = b.nx = D.x;
    b.y = b.ny = D.y;
    b.z = b.nz = D.z;
    b.dx = -D.dx;
    b.dy = D.big ? 0 : (h.y - D.y) / Math.max(1, (D.x - h.x) * D.dx + (D.z - h.z) * D.dz);
    b.dz = -D.dz;
    b.k = D.charge ?? 0;
    b.l = b.left = l;
    b.hx = h.x;
    b.hy = h.y;
    b.hz = h.z;
    b.r = D.r;
    b.R = D.lump;
    b.v = speed;
    b.dmg = dmg;
    b.pos = pos;
    b.kind = D.fire;
    b.host = how === 'back' ? D.host : null;
    // (thrown back to where it leaves him, not at his chest: held.js `home`)
    const m = how === 'back' ? D.host?.cutAim?.(this._h2) : null, A = this.aimed;
    A.on = !!m;
    if (m) {
      A.x = m.x;
      A.y = m.y;
      A.z = m.z;
    }
  }

  // ---------------------------------------------------------------- shots sent back
  _send(x, y, z, o) {
    const s = this.sends.find((a) => !a.on);
    if (!s) return null;
    s.on = true;
    s.src = o.src ?? '';
    s.ref = o.ref ?? null;
    s.x = x;
    s.y = y;
    s.z = z;
    s.speed = o.speed;
    s.damage = o.damage;
    s.posture = o.posture;
    s.size = o.size;
    s.k = o.k;
    s.kind = o.kind;
    s.reel = o.reel;
    s.back = o.back ?? 0;
    s.path = s.last = s.age = s.seen = 0;
    s.free = 0.05;
    s.id = ++this._id;
    s.sky = s.orb = s.held = false;
    return s;
  }

  _sends(dt, p, d) {
    const t = this.target(d, this._t);
    for (const s of this.sends) {
      if (!s.on) continue;
      // (on the steel for as long as the world stands still, then off it at full speed)
      if (s.held && this.game.hitstopTimer > 0) continue;
      s.age += dt;
      // (it springs off the blade: clear of him in the very picture it is let go in)
      const off = s.held ? SPRING : 0, step = s.speed * dt + off;
      s.held = false;
      if (s.sky) {
        s.x += s.vx * step;
        s.y += s.vy * step;
        s.z += s.vz * step;
        s.path += step;
        if (s.age > 1.1) {
          s.on = false;
          this.fx.burst(s.x, s.y, s.z, s.vx, s.vz, 1, this.fx.ownKind(s.kind));
        }
        continue;
      }
      if (s.ref) {
        // (his own shot: where it is now, by the code that moves it; it may have broken on something in its way)
        const q = this.shots.at(s.src, s.ref, this._q);
        if (!q) {
          s.on = false;
          s.ref = null;
          continue;
        }
        s.x = q.x;
        s.y = q.y;
        s.z = q.z;
      }
      if (s.orb) {
        const far = Math.max(0.5, (t.x - s.x0) * s.vx + (t.z - s.z0) * s.vz - 0.55 * s.R), m = flung(s.age, this.T.duel.home.heave[1], s.ride, far), u = m / far;
        s.path = m;
        s.x = s.x0 + s.vx * m;
        s.y = lerp(s.y0, Math.max(0.8 * s.R, t.y), u * u);
        s.z = s.z0 + s.vz * m;
        this._bows(d, 0.35 * clamp01(1.6 * u - 0.4));
        if (u < 1) continue;
        s.on = false;
        this._bows(d, 0);
        this._lands(s, d, t, 1);
        continue;
      }
      const dx = t.x - s.x, dy = t.y - s.y, dz = t.z - s.z, l = Math.hypot(dx, dy, dz) || 1;
      s.vx = dx / l;
      s.vy = dy / l;
      s.vz = dz / l;
      const near = 0.55 + (d.bullets ? 0.5 : 0);
      if (l <= step + near || s.age > 2.5) {
        s.on = false;
        this._lands(s, d, t, l);
        continue;
      }
      if (s.ref) {
        if (off > 0) this.shots.place(s.src, s.ref, s.x + s.vx * off, s.y + s.vy * off, s.z + s.vz * off);
        this.shots.steer(s.src, s.ref, s.vx, s.vy, s.vz, s.speed, dt);
      } else {
        s.x += s.vx * step;
        s.y += s.vy * step;
        s.z += s.vz * step;
      }
      s.path += step;
    }
  }

  /** A struck shot is home: it breaks on him, and goes on through him and out of the far side. (no burst of his own there:
   *  that is a ball of light, and it hides what happens to him) */
  _lands(s, d, t, l) {
    const px = t.x - s.vx * 0.5, py = t.y - s.vy * 0.5, pz = t.z - s.vz * 0.5, k = s.orb ? 1.5 : 0.35 + 0.7 * s.k, kind = this.fx.ownKind(s.kind), ref = s.ref;
    s.ref = null;
    if (ref) this.shots.drop(s.src, ref);
    if (l > 6) return; // (it never got there)
    const hurt = !DOWN.has(d.mode) && !DOWN.has(d.state);
    this.hurt(d, { damage: s.damage, posture: s.posture, x: px, y: py, z: pz, dx: s.vx, dz: s.vz, reel: s.reel, back: s.back, slam: s.orb ? 0 : s.k, shove: this.T.heavy.shove, heavy: s.k > 0 });
    if (hurt && s.k > 0.4 + 0.6 * this.T.charged.falls && !s.orb && !d.bullets) this.fallT = 0.14;
    // (on his chest where that is now: he is bent back under it already)
    const c = hurt ? this.target(d, this._q) : null, near = 0.3 + (s.orb ? 0.2 : 0), bx = c ? c.x - s.vx * near : px, by = c ? c.y - s.vy * near : py, bz = c ? c.z - s.vz * near : pz;
    if (s.k > 0) this.fx.settle();
    if (s.orb) {
      const B = this.bore, m = Math.hypot(s.vx, s.vz) || 1;
      B.x = s.vx / m;
      B.y = 0;
      B.z = s.vz / m;
      // (it is driven flat against him, as it was on the blade, and then all of it out of his back)
      this.crush.t = 0;
      this.crush.R = s.R;
      this._bursts(B.x, 0, B.z, 1.15, CRUSH);
      this._splits(d.position.x, d.position.z, B.x, B.z, 4.5, 0.9);
    }
    else {
      this.fx.burst(bx, by, bz, s.vx, s.vz, k, kind);
      this.fx.blast(bx, by, bz, s.vx, s.vz, 0.12 + 0.6 * s.k, kind);
    }
    this.game.hitstop?.(s.orb ? 0.17 : s.k > 0 ? 0.1 : 0.06, 0.04);
    this.game.shake?.(s.orb ? 0.95 : 0.26 + 0.34 * s.k);
    if (s.orb) this.game.kick?.(this.bore.x, 0, this.bore.z, 0.38);
    this.sound(s.k > 0 ? 'returnBig' : 'returnHit', px, pz, s.k);
    if (s.k > 0) this.moment(s.orb ? 'home' : 'back', px, pz);
    if (s.k > 0) this.breakBehind(d.position.x, d.position.z, s.vx, s.vz, s.orb ? 2 : 0.9 + 0.6 * s.k);
  }

  /** It is on its way (`_home`): heaved off the steel, its head up the line it came by, `s` m on; its end leaves the blade as that is past
   *  it, and runs after (`q` m on, as it is drawn: `_drawHome`). All of it goes into him, and he with it. */
  _back(dt, p, d) {
    const b = this.back, T = this.T.duel;
    if (!b.on) return;
    const rt = this.game.realDt || dt;
    b.t += dt;
    b.rt += rt; // (the two halves of a cut one go on while the world stands still)
    if (p.atk && b.how === 'cut') p.atk.travel = p.atk.lunge = 0;
    if (b.how === 'cut') {
      if (b.rt < T.out) return;
      b.on = false;
      this.duel.streams.cut();
      return;
    }
    // (where the two of them meet goes back up the line with the blade)
    const H = T.home, i = b.big ? 1 : 0, o = this.target(d, this._t), far = Math.max(1, (o.x - b.x) * b.dx + (o.z - b.z) * b.dz), E = b.big ? lerp(H.rides[0], H.rides[1], b.k) : far / b.v;
    if (b.hit) b.q += H.goes * rt;
    else {
      b.s = flung(b.t, H.heave[i], E, far);
      b.left = far - b.s;
      b.q = flung(b.t - H.after, H.heave[i], E, far);
      if (b.t > H.heave[i]) b.off = true;
      if (b.off) b.loose += rt;
      this._bows(d, 0.45 * clamp01((1.6 * b.s) / far - 0.3));
      if (b.left > 0) return;
      b.hit = b.off = true;
      b.at = b.rt;
      this._strikes(b, d);
      return;
    }
    // (he is bent back over it as it goes in, and out of his back, and shakes with it)
    const u = clamp01((b.rt - b.at) / H.pins);
    this._bows(d, 0.8 * (1 - u));
    if (u < 1) return;
    b.on = false;
    this._bows(d, 0);
    this.game.shake?.(0.25);
  }

  _strikes(b, d) {
    const t = this.target(d, this._t), l = Math.hypot(b.dx, b.dz) || 1, dx = b.dx / l, dz = b.dz / l, big = b.big;
    this.fx.settle();
    this.hurt(d, { damage: b.dmg, posture: b.pos, x: t.x, y: t.y, z: t.z, dx, dz, reel: 0, heavy: true });
    b.host?.cutEnd?.(this.duel, 'home');
    b.host = null;
    this._beaten(d, this.duel.back, dx, dz, 0.9, this.duel.reel);
    this._bursts(b.dx, b.dy, b.dz, big ? 1 : 0); // (on by the way it came in)
    this.game.hitstop?.(big ? 0.15 : 0.06, 0.04);
    this.game.shake?.(big ? 0.85 : 0.55);
    this.game.kick?.(dx, 0, dz, big ? 0.35 : 0.2);
    this.sound('returnBig', t.x, t.z, 1);
    const hx = this.aimed.on ? t.x : d.position.x, hz = this.aimed.on ? t.z : d.position.z;
    this.breakBehind(hx, hz, dx, dz, big ? 2.4 : 1.4);
    // (it leaves no line along the floor, the owner: it went through him a man's height over that. What gives way is the floor under him, and behind a small one's, from his heels out)
    this.game.world?.scars?.ground?.(hx + dx * 0.9, hz + dz * 0.9, big ? 1.4 : 0.8, dx, dz);
    if (!big) this.smash.go(this.fx.pen, 'gold', d.position.x, d.position.z, dx, dz, lerp(3.8, 4.8, b.k), lerp(1.15, 1.4, b.k), 1.45);
    // (the way there is at full speed: time slows where it lands)
    this.moment(big ? 'home' : 'back', t.x, t.z);
  }

  // ---------------------------------------------------------------- the green
  /** `n` more shots' worth of green on the sword. */
  feed(n) {
    if (this.power.add(n)) this.sound('grow', this.game.player.position.x, this.game.player.position.z, this.power.level / 5);
  }

  /** All of it, into the boss: the blow `e` (player:hitDragon) has just landed on him. It goes right through him, the hero in after
   *  it (`_homes`), he is bent over it (`_takes`), and all but stands there while the green does its work in him (green.js); he is
   *  thrown when that is done (`_letGo`). */
  _release(e) {
    const S = this.sw, g = this.game, p = g.player, d = g.dragon, q = p.position, lv = this.power.level, n = this.power.take(), V = this._front(p), G = this.fx.green, L = this.loose;
    const ex = d.position.x - q.x, ez = d.position.z - q.z, el = Math.hypot(ex, ez), vl = Math.hypot(V.x, V.y, V.z) || 1;
    if (L.on) this._letGo();
    L.on = true;
    L.last = false;
    L.atk = L.by = p.atk ?? null;
    L.t = L.cuts = 0;
    L.n = n;
    L.lv = lv;
    L.m = this.T.power.kind[S.kind] ?? 1;
    L.x = fin(e.point?.x, d.position.x);
    L.y = Math.max(0.7, fin(e.point?.y, 1.2));
    L.z = fin(e.point?.z, d.position.z);
    L.dx = el > 0.4 ? ex / el : Math.sin(p.yaw);
    L.dz = el > 0.4 ? ez / el : Math.cos(p.yaw);
    this.stats.released++;
    G.start(this.T.power.look, d, L.x, L.y, L.z, L.dx, L.dz, V.x / vl, V.y / vl, V.z / vl, lv, n);
    if (G.hold > 0) g.hitstop?.(G.hold, 0.03);
    // (a thrust that has run him through to the hilt already: he is carried back on it, to where its point is just out of him)
    this._takes(d, PUSH + (L.atk?.def === POURED ? Math.min(1, Math.max(0, HOME.poured[0] - PUSH - el)) : 0), L.dx, L.dz, d.brain?.C?.trampled ? 'trampled' : 'stagger');
    this._homes(p, d);
    this.say('unleash', n);
    if (G.due) this._letGo();
  }

  /** The hero goes in with his blade until it stands through the middle of the boss, from wherever it had landed on him: a step or a
   *  lunge, in the pictures the boss takes it in (`_taking`). */
  _homes(p, d) {
    const s = this.taken, a = p.atk?.def, q = p.position, L = this.loose, w = !!d.bullets, [far, off, bend, at] = HOME[a === POURED ? 'poured' : charged(a) ? 'charged' : a?.name] ?? HOME[a?.kind === 'light' ? 'risingCut' : 'heavy'];
    // (the wyrm: into where it was cut)
    const x = (w ? L.x : d.position.x + L.dx * PUSH) - q.x, z = (w ? L.z : d.position.z + L.dz * PUSH) - q.z;
    const on = Math.min(DRIVE, Math.max(w && a === POURED ? -0.9 : 0, x * L.dx + z * L.dz - far)), by = w ? 0 : Math.min(0.5, Math.max(-0.5, z * L.dx - x * L.dz - off));
    s.hx = L.dx * on - L.dz * by;
    s.hz = L.dz * on + L.dx * by;
    s.bend = bend;
    L.at = at;
    if (w) s.n = TAKES.length;
    // (and there he stays: what is left of his lunge would take him along after the one he throws)
    if (p.atk) p.atk.lunge = p.atk.travel = 0;
  }

  /** The swing he let it go with, while the world stands still: brought to where its steel is through him and held there, or (the
   *  one that is through him already) followed out, slowly. */
  _grips(p, dt) {
    const a = p.atk, L = this.loose;
    if (!a || a !== L.atk) return;
    if (L.at === Infinity) a.t += Math.max(0, (this.game.realDt || dt) * RUNS - dt);
    else {
      const go = L.at == null ? 0 : fin(a.def.windup) + L.at - a.t;
      a.t += Math.sign(go) * Math.min(Math.abs(go), 0.008) - GRIPS * dt;
    }
  }

  /** (look b) The hero's swing is over, he stays as it left him, and the cuts hold the boss up where he is, bent, each of them setting
   *  him back a hand's breadth; the last of them stops the world as it lands. */
  _held(dt, d) {
    const G = this.fx.green, L = this.loose, R = d.mode === 'react' ? d.brain?.react : null, a = this.game.player.atk;
    if (a && a === L.atk && !G.final && a.t > fin(a.def.windup) + fin(a.def.active) + 0.03) a.t -= FOLLOWS * dt;
    if (R && R.t > 0.05) {
      const back = (1 - HANGS) * dt;
      R.t = Math.max(0.05, R.t - back);
      d.brain.clipT = Math.max(0, fin(d.brain.clipT) - back);
    }
    for (; L.cuts < G.struck; L.cuts++) if (R && !d.bullets) d.moveBy?.(L.dx * KNOCK, L.dz * KNOCK);
    if (G.final && !L.last) {
      L.last = true;
      this.game.hitstop?.(0.06, 0.03);
    }
  }

  /** ... and he is thrown by it: what it costs him, all at once. */
  _letGo() {
    const T = this.T.power, L = this.loose, g = this.game, d = g.dragon, G = this.fx.green, lv = L.lv, k = lv / 5;
    L.on = false;
    L.atk = null;
    if (G.style !== 'd') this.sound('release', L.x, L.z, k); // (d: as it landed)
    G.go();
    this.hurt(d, { damage: (T.damage[0] + T.damage[1] * L.n) * L.m, posture: (T.posture[0] + T.posture[1] * L.n) * L.m, x: L.x, y: L.y, z: L.z, dx: L.dx, dz: L.dz, reel: lv >= 3 ? 2 : 1, slam: lv >= 3 ? 0.35 * (lv - 2) : 0, shove: 0.8 + 0.4 * lv, heavy: true });
    if (lv >= 3 && !d.bullets) this.fallT = 0.16;
    // (the blow has stood still long enough: he goes at once)
    if (G.hold > 0 && g.hitstopTimer > 0.02) g.hitstopTimer = 0.02;
    g.shake?.(0.2 + 0.4 * k);
    g.kick?.(L.dx, 0, L.dz, 0.1 + 0.18 * k);
    if (lv >= 2) this.breakBehind(L.x, L.z, L.dx, L.dz, 0.5 + 1.6 * k);
    // (the floor keeps the way it broke)
    const lay = (x, z, dx, dz, len) => this.scars.push({ t: 0, x, z, dx, dz, len, power: 0.45 + 0.4 * k });
    if (G.style === 'c' && !G.body.spheres) G.scars(lay);
  }

  _hurt() {
    if (!this.on) return;
    this.streak = 0;
    const n = this.power.take();
    if (!n) return;
    this.sound('lost', this.game.player.position.x, this.game.player.position.z, 0);
    this.say('lost', n);
  }

  // ---------------------------------------------------------------- the boss
  /** Where his things fly to: the boss's chest where it is drawn (a duelist leans away from the camera as the hero does); the
   *  wyrm's head. */
  target(d, out) {
    const A = this.aimed;
    if (A.on && (A.on = this.back.on || this.blow.on)) {
      out.x = A.x;
      out.y = A.y;
      out.z = A.z;
      return out;
    }
    const h = d.rig?.pt?.head;
    if (d.bullets && h && Number.isFinite(h.x + h.y + h.z)) {
      out.x = h.x;
      out.y = h.y;
      out.z = h.z;
      return out;
    }
    const c = d._hs?.[1] ?? d.hurtSpheres?.[0], L = d.lean;
    out.y = c && Number.isFinite(c.y) ? c.y : 1.25;
    out.x = (c && Number.isFinite(c.x) ? c.x : d.position.x) + (L ? fin(L.k) * fin(L.dx) * out.y : 0);
    out.z = (c && Number.isFinite(c.z) ? c.z : d.position.z) + (L ? fin(L.k) * fin(L.dz) * out.y : 0);
    return out;
  }

  /** The boss struck by something of his. */
  hurt(d, o) {
    if (!(o.damage > 0) || DOWN.has(d.mode) || DOWN.has(d.state)) return;
    const wyrm = !!d.bullets, reel = o.reel ?? 0, dmg = o.damage * this.T.dmgK;
    this.stats.thrown += dmg;
    d.takeHit({
      damage: dmg, exact: true, heavy: !!o.heavy, posture: o.posture, part: wyrm ? 'head' : 'body', spark: false,
      point: { x: o.x, y: o.y, z: o.z }, dir: { x: o.dx, z: o.dz }, ...(wyrm || !reel ? null : { reel: Math.min(2, reel), slam: o.slam || 0, shove: o.shove || 0 }),
    });
    if (wyrm) d.flinchHead = true;
    else if (d.rocked) d.rocked(reel);
    else if (reel > 2) {
      d.ki?.shots?.cutReel?.(reel, o.back > 0);
      this._beaten(d, o.back, o.dx, o.dz, 0.7, reel);
    } else if (reel) {
      this._bends(d, reel > 1 ? 0.11 : 0.08);
      this._folds(d, o.dx, o.dz, 1.7);
    }
  }

  /** What was his, back in him, along (ux, uy, uz) (manga.js `Blow`). `k` 0..1: a small beam .. the great one, or the orb. */
  _bursts(ux, uy, uz, k, after = 0) {
    const B = this.bore, l = Math.hypot(ux, uz) || 1, H = this.T.duel.home;
    B.x = ux / l;
    B.y = Math.min(0.1, Math.max(-0.05, uy / l)); // (as good as level: not into the floor)
    B.z = uz / l;
    this.blow.go(this.fx.pen, 'gold', lerp(H.star[0], H.star[1], k), lerp(H.blades[0], H.blades[1], k), lerp(H.broad[0], H.broad[1], k), 5, 0.66, 0.05, after);
  }

  /** The floor behind him keeps the way it broke: three marks in it, `len` m the longest. */
  _splits(x, z, dx, dz, len, power) {
    for (let i = -1; i <= 1; i++) {
      const a = 0.42 * i, c = Math.cos(a), s = Math.sin(a), ux = dx * c - dz * s, uz = dz * c + dx * s, l = len * (i ? 0.62 : 1);
      this.scars.push({ t: 0, x: x + ux * 0.8, z: z + uz * 0.8, dx: ux, dz: uz, len: l, power, still: true });
    }
  }

  /** The orb against him, for as long as it is held there: driven flatter and flatter into him, by the picture. */
  _crushes(F, d, t, rt) {
    const C = this.crush, B = this.bore, u = clamp01(C.t / CRUSH), W = (C.press ??= { dx: 0, dz: 1, q: 1 });
    if (C.t < 0) return;
    W.dx = B.x;
    W.dz = B.z;
    W.q = lerp(0.95, 0.4, Math.sqrt(u));
    const R = C.R, o = 0.8 * R * W.q, x = t.x - B.x * o, y = Math.max(0.7 * R, t.y), z = t.z - B.z * o;
    d.fx?.lanternOrb?.(x, y, z, R, 1, this.time, 3.3, 0, W);
    if ((C.t += rt) >= CRUSH) C.t = -1;
  }

  /** He is bent back over what goes through him, `k` 0..1, and shakes; his reactions go on however slowly the world does (drawn only:
   *  duelist/react.js). */
  _bows(d, k) {
    const H = d.hitReact;
    if (!H) return;
    H.quick = k > 0 ? 1 : 0;
    H.strain = k;
  }

  /** ... or folded over what has gone into him, `k` x a light cut's worth (drawn only). */
  _folds(d, dx, dz, k) {
    const l = Math.hypot(dx, dz) || 1, way = { x: dx / l, z: dz / l };
    d.hitReact?.hit?.({ k, part: 'body', point: null, cut: way, dir: way, thrust: 1, heavy: true, crit: false, reel: 0, skid: 0, moved: { x: 0, z: 0 }, limb: null });
  }

  /** The greatest thing he has, come home to him: he takes it before the world stands still round him (bent under it, `off` m
   *  off his feet at once), is carried `far` m back by it, and the light he fights in is knocked out of him while he reels. */
  _beaten(d, far, dx, dz, off, reel) {
    this._driven(d, far, dx, dz);
    this._takes(d, off, dx, dz, null);
    d.auraOut = reel < 2 ? 0.6 * reel : reel - 0.25; // (it kindles again as he gets up)
    if (reel < 2) return;
    this.knelt.d = d;
    this.knelt.wait = 0.5;
    this.knelt.left = reel;
  }

  /** What beat him is spent: he drops out of it onto one knee, and stays down till he has reeled for as long as it was worth. */
  _kneels(dt, d) {
    const s = this.knelt, B = d.brain, R = d.mode === 'react' ? B?.react : null;
    if (!R || d !== s.d || (R.kind !== 'reeling' && R.kind !== 'executed')) {
      s.left = d.auraOut = 0;
      return;
    }
    s.left -= dt;
    if (R.kind === 'reeling') {
      if ((s.wait -= dt) > 0) return;
      if (B.startReact('executed')) B.react.travel = B.react.side = 0;
      else s.left = 0;
      return;
    }
    if (s.left > R.clip.dur - KNEE) {
      if (R.t > KNEE) R.t = KNEE;
      if (B.clipT > KNEE) B.clipT = KNEE;
    }
  }

  /** The blow that lets the green go has landed: he is knocked `far` m off the steel along (dx, dz), and bent under it, in as many
   *  pictures as TAKES has, whatever stands still round him (`_taking`); then he hangs there until it throws him. `kind`: the
   *  reaction he takes it with; null: the one he is in already (`_beaten`: nothing holds him there after it). */
  _takes(d, far, dx, dz, kind = 'stagger') {
    const s = this.taken, l = Math.hypot(dx, dz) || 1;
    s.n = s.hx = s.hz = 0;
    s.bend = 0.12;
    s.d = d;
    if (d.bullets || typeof d.brain?.startReact !== 'function') return;
    if (kind) {
      if (!d.brain.startReact(kind)) return;
      if (d.brain.react) d.brain.react.travel = d.brain.react.side = 0;
    }
    s.free = !kind;
    s.n = TAKES.length;
    s.far = far;
    s.dx = dx / l;
    s.dz = dz / l;
  }

  _taking() {
    const s = this.taken, d = s.d, u = TAKES[TAKES.length - s.n--], go = u * s.far, p = this.game.player, q = p.position;
    if (!s.free && !this.loose.on) {
      s.n = 0;
      return;
    }
    if (s.hx || s.hz) {
      q.x += s.hx * u;
      q.z += s.hz * u;
      p._collide?.();
    }
    if (d.bullets) return;
    if (this._bends(d, s.bend / TAKES.length, true)) d.moveBy?.(s.dx * go, s.dz * go);
    else if (!s.hx && !s.hz) s.n = 0;
  }

  /** Thrown hard, he comes down on one knee out of the same throw, and is a while getting up from there. */
  _falls(dt, d) {
    const R = d.mode === 'react' ? d.brain?.react : null;
    if (R?.kind !== 'stagger') {
      this.fallT = 0;
      return;
    }
    if ((this.fallT -= dt) > 0) return;
    const T = R.throw;
    if (!d.brain.startReact('executed') || !T) return;
    d.brain.react.travel = d.brain.react.side = 0;
    d.brain.react.throw = T;
  }

  /** He has just been struck and is about to be held there by a hit-stop: that holds him as he takes it, bent under the
   *  blow, not as he stood when it came. `s` s of his reaction at once, where he stands (what throws him comes after); `on`: on
   *  from where it is, not only as it begins. */
  _bends(d, s, on = false) {
    const B = d.brain, R = d.mode === 'react' ? B?.react : null;
    if (typeof B?._react !== 'function' || typeof d._animate !== 'function') return false;
    if (!R) {
      // (his guard broken by it: he goes down the same way)
      if (d.mode !== 'broken' || !on) return false;
      B.clipT = fin(B.clipT) + s;
      d._animate(s);
      return true;
    }
    if (R.t > 0 && !on) return false;
    const throwing = R.throw, far = R.travel;
    R.throw = null;
    R.travel = 0;
    for (let t = 0; t < s - 1e-6; t += 1 / 60) {
      const step = Math.min(1 / 60, s - t);
      B.clipT = fin(B.clipT) + step;
      B._react(step);
      d._animate(step);
    }
    R.moved = 0;
    R.travel = far;
    if (throwing) R.throw = throwing;
    return true;
  }

  /** What he threw has come home and carries him `far` m back with it, along (dx, dz), whatever it has done to him
   *  (his guard broken: no reaction of his own would move him); his heels raise dust as far as he goes. */
  _driven(d, far = 0, dx = 0, dz = 0) {
    const s = this.slid, l = Math.hypot(dx, dz);
    s.far = l > 1e-4 && typeof d.moveBy === 'function' ? fin(far) : 0;
    s.dx = dx / (l || 1);
    s.dz = dz / (l || 1);
    s.u = 0;
    s.t = 0.6;
    s.x = d.position.x;
    s.z = d.position.z;
  }

  _slides(dt, d) {
    const s = this.slid, q = d.position;
    if (s.far > 0 && s.u < 1 && (d.mode === 'react' || d.mode === 'broken')) {
      const was = (1 - s.u) ** 3;
      s.u = Math.min(1, s.u + dt / 0.45);
      const go = s.far * (was - (1 - s.u) ** 3);
      d.moveBy(s.dx * go, s.dz * go);
    }
    const dx = q.x - s.x, dz = q.z - s.z, l = Math.hypot(dx, dz), P = this.fx.pen;
    s.t -= dt;
    s.x = q.x;
    s.z = q.z;
    if (!(l > 0.004) || l > 1.5) return;
    const ux = dx / l, uz = dz / l;
    // (dust off his heels, and no groove behind them: two of those were one more line along the floor)
    for (let i = -1; i <= 1; i += 2) {
      const x = q.x - uz * 0.24 * i, z = q.z + ux * 0.24 * i;
      P.blob(x, 0.22, z, -ux * 1.2 - uz * i * 1.6, P.rand(0.4, 1.4), -uz * 1.2 + ux * i * 1.6, P.rand(0.4, 0.7), 0.3, 1, 0.4, 0, K_SMOKE, 2.4, 0.3);
    }
  }

  /** What stands behind him takes the rest of a big one. It goes through what stands there, over the floor (no crater: the
   *  stones thrown up would hide him, and it). */
  breakBehind(x, z, dx, dz, power) {
    const o = this._blow, D = this.game.world?.destructibles, r = 1.05;
    if (!D?.strike) return;
    o.dx = dx;
    o.dz = dz;
    o.y = 1.35;
    o.src = D.swing?.() ?? -1;
    for (let i = 0; i < 1 + Math.round(power); i++) D.strike(x + dx * (1 + 1.7 * i), z + dz * (1 + 1.7 * i), r, power, o);
  }

  // ---------------------------------------------------------------- told
  /** One more swing in the run. */
  flow() {
    this.streak++;
    this.best = Math.max(this.best, this.streak);
  }

  say(kind, n = 0) {
    const e = this._say;
    e.kind = kind;
    e.n = n;
    e.streak = this.streak;
    e.power = this.power.n;
    this.game.events?.emit?.('player:shotcut', e);
  }

  sound(name, x, z, k = 0) {
    this.game.audio?.play?.('shot_' + name, { x, z, k });
  }

  /** The big ones: a breath of slow motion. */
  moment(kind, x, z, dur = 0) {
    const M = this.T.moment[kind], f = this.game.flow;
    if (!M || !f?.cinematic) return;
    f.cinematic({ x, z, slowmo: M.slowmo, dur: dur || M.dur, zoom: M.zoom, weight: M.weight, ease: M.ease ?? [0.06, 0.45], back: 0.4, kind: 'shotcut', quiet: !!M.quiet });
  }

  // ---------------------------------------------------------------- drawn, once a frame
  draw(dt) {
    // (paused: nothing ages, so what the last frame drew is still there)
    if (!this.on || !this.game.fx?.fire || !(dt > 0)) return;
    const F = this.fx, p = this.game.player, d = this.game.dragon;
    const own = ((this.duel.on && this.duel.host) || (this.back.on && this.back.host))?.tone?.(), I = this.tint;
    if (own) {
      I.pal = own;
      I.t = 1.5;
    } else if ((I.t -= dt) <= 0) I.pal = null; // (what it leaves behind burns out in its own colour)
    paint(I.pal ?? (HIS.has(this.game.level?.id) ? this.game.fx.fire.paletteOf?.('void') : null));
    F.begin(dt);
    if (this.fresh.on) this._lay(p);
    this.pieces.draw(dt);
    F.draw(dt);
    this.duel.draw(dt, p);
    const n = this.nears;
    if (n.on && Math.hypot(n.x - n.hx, n.z - n.hz) > 0.3) bar(F, n.hx, n.hy, n.hz, n.x, n.y, n.z, n.r, 1, 1.25 / 0.8, 0.97);
    n.on = false;
    if (this.back.on) this._drawHome(F, this.back, d, dt);
    if (this.blow.on || this.smash.on || this.crush.t >= 0) {
      // (while the hit stands still it is what moves)
      const g = this.game, B = this.bore, t = this.target(d, this._t), rt = g.hitstopTimer > 0 ? Math.max(dt, fin(g.realDt, dt) * fin(g.debugTimeScale, 1)) : dt;
      this._crushes(F, d, t, rt);
      this.blow.draw(F, rt, t.x, t.y, t.z, B.x, B.y, B.z);
      this.smash.draw(F, rt);
    }
    // (while a beam is fought over the camera eases in on the two of them, and as slowly out again)
    // (... and over towards the one it goes home to, as it does)
    // (`leads`: s more of that; and there is room left in the picture for what comes out of the back of him)
    const cam = this.game.cameraRig, D = this.duel, last = D.on && D.phase !== 'hold';
    if ((this.back.on && this.back.how === 'back' && this.back.big) || this.sends.some((s) => s.on && s.orb)) this.leads = 0.75;
    else if (this.leads > 0) this.leads -= dt;
    const home = this.leads > 0, on = home ? 0.75 : last ? 0.62 : 0.5;
    if (home || (D.on && D.big && D.kind === 'beam')) cam?.near?.(home ? 1.5 : this.T.duel.near, lerp(p.position.x, d.position.x, on), lerp(p.position.z, d.position.z, on), home ? 0.65 : last ? 0.5 : 0.4);
    if (home || (D.on && D.big && last)) {
      const dx = d.position.x - p.position.x, dz = d.position.z - p.position.z, m = Math.hypot(dx, dz) || 1;
      cam?.keep?.(d.position.x + (2.6 * dx) / m, 1.2, d.position.z + (2.6 * dz) / m, 1.6, false);
    }
    if (this.holding || (this.slid.t > 0 && this.slid.far > 0)) {
      cam?.keep?.(d.position.x, 1.2, d.position.z, 1.5, true);
      cam?.keep?.(p.position.x, 1, p.position.z, 1.5, true);
    }
    for (const s of this.sends) {
      if (!s.on) continue;
      if (s.orb) {
        // (the same one, as large as it came)
        d.fx?.lanternOrb?.(s.x, s.y, s.z, s.R, 1, this.time, 3.3, 0);
        comet(F, s.x, s.y, s.z, s.vx, s.vy, s.vz, s.R, s.path, dt);
        const u = clamp01(s.age / s.ride);
        rush(F, s.x, s.y, s.z, s.vx, 0, s.vz, 12, s.path, 0.7 * s.R, F.clock, Math.min(1, 0.3 + 2 * u));
        // (where the steel was as it let it go)
        if (!s.last) {
          const M = this._midst(p), a = (s.off ??= { x: 0, y: 0, z: 0 });
          a.x = M ? M.x : s.x0 - s.vx * 0.85 * s.R;
          a.y = M ? M.y : D.y;
          a.z = M ? M.z : s.z0 - s.vz * 0.85 * s.R;
        }
        if (s.age < 0.3 && this.seen.ok) strike(F, s.off.x + 0.8 * s.vx, s.off.y, s.off.z + 0.8 * s.vz, 2.2, -s.vx, 0, -s.vz, s.age, 7.7, 1, 11, 1, 'gold', 0.05);
        s.last = s.path;
        continue;
      }
      if (s.ref?.mute) this.pieces.struck(s, dt);
      else if (s.ref) this.shots.draw(s.src, s.ref, dt);
      F.wake(s.x, s.y, s.z, s.vx, s.vy, s.vz, s.size, Math.max(s.k, 0.28), F.ownKind(s.kind), s.path, s.path - s.last, dt);
      s.last = s.path;
    }
    // the sword lights what is round it, more the more it holds
    const W = this.power, V = this.point;
    if (W.k > 0.02 && this.steel(p)) F.pen.light(p.position.x + (V.x - p.position.x) * 0.45, 0.4 + V.y * 0.6, p.position.z + (V.z - p.position.z) * 0.45, GREEN_LIGHT, (0.08 + 1.4 * W.k * W.k) * (1 + 0.35 * W.flare), 2 + 1.8 * W.k, 0.03, 0.02);
    // (his steel, and the gleam up it by the eye's clock: `bares`, once he is posed)
    const G = this.gleam, B = this.bared, rt = this.game.realDt || dt;
    B.k = Math.min(1, F.bare);
    B.t = G.on ? G.t : -1;
    B.on = B.k > 0.02 || B.t >= 0 || F.green.lit.k > 0.02;
    G.t += rt;
    F.bare = Math.max(0, F.bare - rt / 0.14);
    F.end();
    this._lit(rt);
  }

  /** What he holds off lights his arms: seen from behind they are dark before a dark floor, and the sword hung there with nobody holding it. The letters of his gauntlets
   *  (their own part of the player's print, as the drawn blade's is: model.js HERO_INK) come up while a great one is on his steel, and go back after it. */
  _lit(rt) {
    const D = this.duel, L = this.arms, fill = this.game.U?.uSelfPartFill?.value, rim = this.game.U?.uSelfPartRim?.value;
    if (!fill || !rim) return;
    const to = D.on && D.big ? 1 : 0, A = ARMS;
    if (!to && !L.k) return;
    if (!L.k) L.was = GAUNTLETS.map((g) => ((n) => ({ n, gain: fill[n].x, far: fill[n].w, rim: rim[n].w }))(HERO_INK[g].part));
    L.k = to ? Math.min(1, L.k + rt / 0.12) : Math.max(0, L.k - rt / 0.3);
    for (const w of L.was) {
      fill[w.n].x = w.gain * lerp(1, A.gain, L.k);
      fill[w.n].w = lerp(w.far, A.far, L.k);
      rim[w.n].w = w.rim * lerp(1, A.rim, L.k);
    }
  }

  /** Met to the instant, whatever it was: the one sign for it (beamFx.js `glint`), `wait` s from now: out of the light of a great one it would not be seen in. */
  gleams(wait = 0) {
    this.gleam.on = true;
    this.gleam.t = -wait;
  }

  /** The steel is through what lay on it: the way it goes there (`W`), and what flies off it (`V`), that way and up the line that goes. */
  _parts(b, p, D) {
    const W = (b.W ??= { x: 0, y: 0, z: 0 }), U = (b.V ??= { x: 0, y: 0, z: 0 }), A = this.hilt, B = this.point, k = 0.7;
    // (as it is seen to go, from this picture to the next. It was held there: the swing as it was measured is on its way in still)
    if (this.steel(p, 0.2)) {
      const x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k), z = lerp(A.z, B.z, k);
      this.steel(p, 1.2);
      W.x = lerp(A.x, B.x, k) - x;
      W.y = lerp(A.y, B.y, k) - y;
      W.z = lerp(A.z, B.z, k) - z;
    }
    const l = Math.hypot(W.x, W.y, W.z);
    if (l > 0.02) {
      W.x /= l;
      W.y /= l;
      W.z /= l;
    } else {
      W.x = D.dz;
      W.y = 0;
      W.z = -D.dx;
    }
    const x = 0.8 * W.x - 0.75 * D.dx, y = 0.8 * W.y + 0.15, z = 0.8 * W.z - 0.75 * D.dz, m = Math.hypot(x, y, z) || 1;
    U.x = x / m;
    U.y = y / m;
    U.z = z / m;
  }

  /** What is left of a beam on its way (`_home`). */
  _drawHome(F, b, d, dt) {
    const D = this.duel, T = this.T.duel, l = Math.hypot(b.dx, b.dz) || 1, lx = -b.dz / l, lz = b.dx / l;
    if (b.how === 'cut') {
      // for as long as the sword stands in it the end of it runs in from his hands, and is parted on the edge: as that goes on through there is
      // none left of it to part
      const u = clamp01(b.rt / T.out), r = b.r, p = this.game.player, on = b.rt > 0.025 && this.steel(p); // (stopped where the last picture has it: there is none of it in the first)
      if (u < 0.94) bar(F, b.hx + (b.x - b.hx) * u, b.hy + (b.y - b.hy) * u, b.hz + (b.z - b.hz) * u, b.x, b.y, b.z, r * (0.8 + 0.45 * u), 1, 1.25 / (0.8 + 0.45 * u), 0.97, b.l * u);
      for (let sd = -1; sd <= 1; sd += 2) D.streams.feed(sd, b.x + lx * sd * 0.4 * r, b.y, b.z + lz * sd * 0.4 * r, D._way(p, sd, b.x, b.z), lx * sd, lz * sd, 0.4 * r, dt, 0.55, T.off, true);
      bite(F, on ? this.hilt : null, this.point, b.x, b.y, b.z, D.dx, D.dz, -D.dz, D.dx, 0.7, dt, 1, r, F.clock + b.rt, D.hits.on ? D.hits.V : null);
      return;
    }
    this._drawReturn(F, b, d, dt);
  }

  /** It goes back, a great one or a small. Where the two of them meet is driven up the line it came by, with the blade and on to him: a star on the front of it, his own
   *  beam eaten ahead of that, all that was heaped up on the steel behind it, in one piece, till the end of that runs after. */
  _drawReturn(F, b, d, dt) {
    const D = this.duel, T = this.T.duel, p = this.game.player, t = this.target(d, this._t), P = F.pen, big = b.big, ux = b.dx, uy = b.dy, uz = b.dz, R = big ? b.R : 1.7 * b.r, z1 = big ? 1 : 0.5, clock = F.clock + b.rt, C = D.seen, w = b.k, S = this.seen.ok && this.steel(p, 1);
    // (from where the steel was seen to hold it)
    const x0 = Number.isFinite(C.x) ? C.x : b.x, z0 = Number.isFinite(C.z) ? C.z : b.z, y = big || !Number.isFinite(C.y) ? b.y : C.y, at0 = (x0 - b.x) * ux + (z0 - b.z) * uz, far = Math.max(1, (t.x - x0) * ux + (t.z - z0) * uz), full = Math.max(1, b.s + b.left);
    const u = clamp01(b.s / full), head = b.hit ? far : Math.min(far, Math.max(0.3, lerp(0.3, b.s - at0, clamp01(3 * u)))), q = Math.min(head - 0.2, Math.max(0, b.q)), x = x0 + ux * head, y1 = y + uy * head, z = z0 + uz * head;
    if (b.off && !b.gone) {
      b.gone = 1;
      this._parts(b, p, D);
      b.seed = 5.1 + b.l;
      if (big) D.rubble.blow(P, x0, z0, ux, uz, 9);
    }
    if (!b.hit) {
      const h = b.host?.cutPalm?.(this._h2);
      if (h) {
        // (what still comes, from his hands down to where it is met, fatter and fatter there)
        const far = (h.x - x0) * ux + (h.z - z0) * uz, r0 = b.r * T.last.thick;
        if (!big) slug(F, x, y1, z, ux, uy, uz, 0, far - head, b.r, b.R, 1, clock);
        else if (far - head > 0.3) shaft(F, x0 + ux * far, y, z0 + uz * far, -ux, 0, -uz, 0, far - head, r0, lerp(r0, 1.1 * R, clamp01((far - head) / 5)), 0.94, 0, 0, clock);
      }
      star(F, x, y1, z, z1 * (1.9 + 1.5 * u + 0.3 * w), 0, 0, 0, clock, 1, 1, big ? 12 : 9, big ? 3 : 2, 1.25);
      forks(F, x, y1, z, -ux, -uz, big ? 4 : 2, z1 * (2 + 1.2 * u), clock);
      if (b.off) rush(F, x, y1, z, ux, uy, uz, big ? 12 : 7, Math.max(0, head - 0.2), R, clock, Math.min(1, 0.4 + 2 * u));
      if (dt > 0 && big) D.rubble.feed(P, x, z, ux, uz, 1.6, dt);
      P.light(x, 1.2, z, L_GOLD, 7 * z1, 8, 0.05, 0.04);
    }
    shaft(F, x0, y, z0, ux, uy, uz, b.off ? q : 0.25, head, R * 0.8, R * (b.hit ? 1.05 : 1.3), 1.06, b.off && q > 0.05 ? Math.min(2.8, 0.6 * (head - q)) : 0, b.hit ? 0 : 0.6, clock);
    // the steel behind it as he heaves; and it goes
    if (!b.off && S) pressed(F, this.hilt, this.point, x0, y, z0, -ux, 0, -uz, 0.8 * b.R, 1);
    if (!(b.gone > 0 && b.gone < 9)) return;
    slash(F, x0, y, z0, b.W, b.gone - 1, 1.5);
    if (!strike(F, x0 + 0.8 * ux, y, z0 + 0.8 * uz, (big ? 1.2 : 0.95) + 0.4 * w, -ux, 0, -uz, 1.6 * (b.gone - 1), b.seed, 1, 8, 1, 'gold', 0.05)) b.gone = 9;
    else b.gone = 1 + b.loose;
  }
}
