// The blade in a beam, or in his giant orb (ADR-shot-cut; the numbers: tuning.js `duel`).
//   A SMALL ONE is done with in one hit. A light cuts it off: what is still on its way runs out on the cut. A heavy, the harder
//   the longer it was charged, sends that very light back up its own line, all in the one swing: nothing stands still for it.
//   THE GREAT ONES (his ultimate, and the orb) are too big for that. Whatever he meets one with as it gets to him, a guard, a
//   light or a heavy, starts THE CLASH: he holds it split on his sword, its two halves torn past him and past whoever looks on.
//     surges   run down it, each brighter in the boss's hands first, and faster and faster one after the other: the cue for
//              the next cut, there is no other. (The orb is one weight, as large at the end as at the start, and it lies on his sword all the while: it
//              drives him back, his heels in the floor, harder and harder from the one cut to the next; the same light runs through it, down to the steel)
//     a light  in time cuts one, and takes him a step up it, the blade wrenched round to the other side (hold.js)
//     a heavy  on any of them calls for the end of it; so does the last cut
//     the end  he holds it still, and the one who pours it puts all he has left into it: that comes down the very same beam, one
//              great front with the beam as thick behind it. As it gets to him he turns the blade flat across it (his own if he called
//              for it; else any attack in the last `drop` s), and it stops there. The world stands still with all of it on the steel,
//              and drives that in against his chest, and him back over the floor; and then he heaves it off him, a long step in, and
//              it goes back up its own line, over what still comes, and into the one who poured it, the harder the more he had cut
//              (shotCut.js `duelEnded`)
//     a miss   one surge that nothing meets, or the last of it: his guard bursts open, and it carries him off on his chest until
//              there is no more of it (`over`)
//   From the first of it to the last there is one beam between the two of them, and it never leaves his sword until he throws it
//   back. A roll lets go of it.
//
// The host is whoever owns the beam (ascendant/kiBeam.js, kiShots.js): `cutBegin(D)` → false if it cannot be held now;
// `cutPalm(out)` → where it comes from; `cutGather(D)`, `cutThrow(D)`: he puts all he has left into it, and that is on its way;
// `cutEnd(D, how)` with 'cut' | 'back' (then 'home', as it lands) | 'miss' | 'left'. While D.on && D.host is itself it holds its boss
// in the pose and draws, each frame, what the blade does not: his hands. An orb's owner draws the orb, and says
// where its middle is and how big it is drawn (D.bx, by, bz, R). One at a time.
import { lerp, smoothstep } from '../../core/math.js';
import { kf } from '../../entities/player/anim.js';
import { CLIMB, SEND } from '../../entities/player/combat.js';
import { GREAT, SMALL, Streams, burst, crest, pour, pours, pressed, shaft, slash, slug, under } from './beamFx.js';
import { K_SMOKE, clamp01 } from './ink.js';
import { Hold } from './hold.js';
import { Rubble, crawls, engulf, forks, gusts, shaves, sparks, star, strike } from './manga.js';
import { RAMP } from './letters.js';
import { BODY, HEART, own } from './tone.js';
import { STRUCK, struckPose, thrownPose } from './struck.js';

const PIN = new Set(['idle', 'run', 'sprint', 'attack', 'heavy', 'block', 'charge', 'parry']);
/** Where a great one breaks on him, by how he holds it (hold.js). It keeps to its own line, whatever he does: it is he who brings the steel onto that. `side`: m to his
 *  left of it that he sets his feet; the edge crosses it `ahead` m before him then, and it ends `gap` m short of that, so that the steel is seen. */
export const HELD = { ahead: 1.4, side: -0.3, gap: 0.06 };
/** ... what the last of it lands on: the blade flat across him; and that driven in against his chest, by all of it. */
const BRACED = { ahead: 1.42, side: -0.3, gap: 0.2 };
const CRUSHED = { ahead: 1.2, side: -0.3, gap: 0.06 };
export const SQUARE = 0.55; // how far up the steel a small beam is met
const OPEN = 0.95; // m to his side that the halves of it go by him
const TOUCH = 0.6; // m: nearer than this the steel is on it
const SLIDES = 16, FEET = 13, LINE = 12; // 1/s: the place the edge meets it goes from where one guard has it to where the next will; his feet and shoulders; he onto its line as it gets to him
const LEVEL = 1.45; // m over the floor that it runs, from one end of it to the other: as high as his hands are, and the hero's steel
const INTO = 30; // 1/s: a beam that nothing met has him in its line at once
const ROOT = 0.8, NOSE = 1.25; // x its thickness: out of his hands, and on the blade
const CALM = 0.72, SURGE = { r: 0.24, h: 0.75, w: 0.36 }; // while it is held, x its heat: gold, its letters seen, so that a surge is the one white thing on it; and what that adds: a little to its thickness (x), most of it to its heat (x), and how much more of it is white
const BEHIND = 0.08; // m behind the edge that the light of it stands: on it, from any side (the steel is laid over that: beamFx.js `blade`)
const DIMS = 0.15; // s until the light of a cut is down that far that the gleam on the steel is seen
const FRONT = 3.4; // m over which the last of it comes to its full thickness: no step in it
const APART = 0.09; // s after it meets the steel that nothing gets past him
const LANDS = 0.1; // s after the steel is through that the step it went with ends
const FRONTS = own([4.4, 4.1, 3.2], HEART), FRONT_VEIL = own([2.2, 1.5, 0.4], BODY);
const L_BEAM = own([1.0, 0.8, 0.46], BODY);
const ease = (u) => u * u * (3 - 2 * u), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Duel {
  constructor(sc) {
    this.sc = sc;
    this.game = sc.game;
    this.T = sc.T.duel;
    this.on = false;
    this.phase = 'hold'; // 'hold' | 'last' | 'pile'
    this.host = null;
    this.kind = 'beam'; // 'beam' | 'orb'
    this.how = 'light'; // what it was met with: 'guard' | 'light' | 'heavy' | 'charged'
    this.big = false; // too big for one hit
    this.w = 1.6;
    this.r = 0.15; // m, half its width as it is drawn
    this.fire = 2;
    this.k = 1; // what is left of it
    this.cuts = this.need = this.sent = 0; // lights that met a surge; that it takes; surges sent
    this.t = this.t0 = this.beatAt = 0;
    this.cutAt = -9;
    this.wide = 1; // x its own width, now
    this.flare = 0; // 0..1 the next surge swells in his hands
    this.surge = -1; // 0..1 how far down it that has come (-1: not on its way)
    this.called = this.thrown = this.asked = this.swung = false; // the last of it: he called for it; it is on its way; an attack was asked for; the sword is on its way
    this.open = false; // ... it is all but there: an attack from now on meets it
    this.fill = this.slug = 0; // ... 0..1: his hands are full; how far down the beam it has come
    this.piled = this.rt = this.stopT = 0; // pile: 0..1 all of it is on the steel; s of the eye's time; of how many
    this.x = this.y = this.z = 0; // where it breaks: on the blade
    this.jx = this.jy = this.jz = 0; // m it trembles, to the eye
    this.press = { dx: 0, dz: 1, q: 1 }; // ... and how flat it lies against the steel (ascendant/fx.js lanternOrb)
    this.at = { a: 1.9, s: 0, y: 1.25 }; // ... m ahead of him, to his side, up
    this.line = { x: 0, y: 1.2, z: 0 }; // (a great one) a point of the line it keeps to from first to last, that runs along (dx, dz)
    this.feet = { side: 0 }; // ... where he stands to that now (HELD)
    this.side = 0; // which of the holds he is in, or on his way to (hold.js)
    this.hold = { gap: 0.06 }; // ... m short of the steel that it is drawn to
    this.seen = { a: 1.9, x: 0, y: 0, z: 0 }; // ... where the steel that is seen crosses it: `a` m ahead of him
    this.gave = 0; // m that he gives before the surge that is on its way
    this.hits = { on: false, t: 0, k: 1, seed: 0, V: null, W: null }; // the last of its surges to be cut, as it burst off the steel (`V`, `W`: which way that
    // goes, and the steel, units: a blade that goes on through it)
    this.bx = this.by = this.bz = this.R = 0; // the orb: its middle and its size, as its owner has it now
    this.dx = 0;
    this.dz = 1;
    this.push = 0; // m he has yet to be driven back
    this.last = null; // the attack he is in, as it was last seen
    this.go = { atk: null, m: 0, t: 0, el: 0, T: 1 }; // the step a cut takes him up it
    this.damage = this.kb = this.charge = this.reel = this.back = 0;
    this.said = false;
    this.fresh = true; // (it has not been drawn yet)
    this.still = 0; // s he has stood braced
    this.laid = 0; // 0..1 the steel is in it, as drawn
    this.skid = 0;
    this.streams = new Streams();
    this.rubble = new Rubble();
    this.over = { on: false, t: 0, rt: 0, last: false, spent: false, flung: 0, x: 0, y: 1, z: 0, dx: 0, dz: 1, r: 0.2, host: null }; // met by nothing: it is on his chest, and carries him off
    this._a = { x: 0, z: 0 };
    this._p = { x: 0, y: 1.3, z: 0 };
    this._ways = [{ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }];
    this.leans = [0, 0]; // (a great one's halves: rad on the picture's plane that the steel throws them: `_throws`)
    this.boom = { on: false, t: 0, ends: 9, x: 0, y: 1, z: 0, dx: 0, dz: 1, v: 0, k: 1, seed: 0 }; // ... and what goes off on him then
    this.stance = new Hold(this);
  }

  /** s until the next of it is on the blade. */
  get due() {
    return this.phase === 'pile' ? Infinity : this.beatAt - this.t;
  }

  get left() {
    return Math.max(0, this.need - this.cuts);
  }

  /** The light that he has for the next of it: out of the hold he is in, into the other. */
  get climb() {
    return CLIMB[this.side < CLIMB.length ? this.side : CLIMB.length - 2];
  }

  /** Met in time. `o`: { kind, big, w, fire, damage, kb, dx, dz, how: 'guard' | 'light' | 'heavy' | 'charged' }. */
  begin(host, p, o) {
    if (this.on) return false;
    const T = this.T;
    this.host = host;
    this.kind = o.kind;
    this.how = o.how;
    this.big = !!o.big;
    this.w = o.w;
    this.r = this.big ? GREAT : SMALL;
    this.fire = o.fire;
    this.damage = o.damage;
    this.kb = o.kb;
    this.dx = o.dx;
    this.dz = o.dz;
    this.k = this.wide = 1;
    this.need = this.big ? T.cuts[o.kind === 'orb' ? 'orb' : 'great'] : 1;
    this.cuts = this.sent = this.t = this.t0 = this.beatAt = this.push = this.still = this.skid = this.laid = 0;
    this.flare = this.fill = this.slug = this.piled = this.rt = this.charge = this.slid = this.flung = this.gave = 0;
    this.called = this.thrown = this.asked = this.swung = this.open = this.said = false;
    this.fresh = true;
    this.surge = -1;
    this.cutAt = -9;
    this.go.atk = null;
    this.go.m = 0;
    this.side = 0;
    this.phase = 'hold';
    this._a.x = p.position.x;
    this._a.z = p.position.z;
    if (this.big) this._lies(host, p, o);
    this._place(p);
    this.bx = this.x;
    this.by = this.y;
    this.bz = this.z;
    this.R = 0;
    if (!host.cutBegin(this)) return false;
    this.on = true;
    // (nearer than that there is no beam between them: it drives him out to where there is)
    const b = this.big ? 1 : 0;
    this.push = Math.min(T.shoved[b], Math.max(0, T.room[b] - this._off(p)));
    this.clear();
    if (o.how === 'guard') {
      this.stance.sets(0);
      this._ward(p);
    }
    else if (this.big || o.how === 'light') this._cut(p);
    else this._pile(p);
    return true;
  }

  /** m from him to the one who pours it, along its line. */
  _off(p) {
    const b = this.game.dragon.position, q = p.position;
    return -(b.x - q.x) * this.dx - (b.z - q.z) * this.dz;
  }

  /** Let go without a word (a reset, the boss broken out of it). */
  drop() {
    this.on = false;
    this.host = null;
  }

  /** ... and what has come away of it with it. */
  clear() {
    this.streams.clear();
    this.over.on = this.hits.on = this.boom.on = false;
  }

  /** The line that a great one keeps to, from here to the end of it: the one it came by, level, out of his hands (or through the middle of the
   *  orb). Nothing that he does turns it: only its two halves go as he throws them (`_throws`). */
  _lies(host, p, o) {
    const l = this.line, h = o.kind === 'orb' ? o : host.cutPalm(this._p), F = this.feet;
    l.x = h.x;
    l.z = h.z;
    l.y = LEVEL;
    F.side = 0;
    this.leans[0] = this.leans[1] = 0;
  }

  /** m along its line from `line` to the foot of (x, z) on it. */
  _along(x, z) {
    return (x - this.line.x) * this.dx + (z - this.line.z) * this.dz;
  }

  /** How he holds it now, or is about to. */
  _stands(p) {
    return this.phase === 'pile' ? CRUSHED : p.atk?.def === SEND ? BRACED : HELD;
  }

  /** The place of the blade in it. A great one: on its line, wherever the edge crosses it as he holds it (by the rules: HELD;
   *  the picture finds its own on the steel that is seen, `_crosses`). A small one: straight ahead of him. */
  _place(p, dt = 0) {
    const q = p.position, A = this.at, h = this._palm(), L = this.sc._leans(p), l = this.line;
    if (this.big) {
      const to = this._stands(p), e = dt > 0 ? 1 - Math.exp(-dt * SLIDES) : 1, t = this._along(q.x, q.z);
      this.hold.gap += (to.gap - this.hold.gap) * e;
      A.a += (Math.min(to.ahead, Math.max(0.3, t - this._along(h.x, h.z) - 0.35)) - A.a) * e;
      A.s = 0;
      A.y = l.y;
      this.x = l.x + this.dx * (t - A.a);
      this.y = l.y;
      this.z = l.z + this.dz * (t - A.a);
      return;
    }
    const y = 1.25, side = (L.z * this.dx - L.x * this.dz) * y, a = Math.min(this.T.ahead - (L.x * this.dx + L.z * this.dz) * y, Math.max(0.3, -((h.x - q.x) * this.dx + (h.z - q.z) * this.dz) - 0.35)), g = dt > 0 ? 1 - Math.exp(-dt * 22) : 1;
    A.a += (a - A.a) * g;
    A.s += (side - A.s) * g;
    A.y += (y - A.y) * g;
    this.x = q.x - this.dx * A.a - this.dz * A.s;
    this.y = A.y;
    this.z = q.z - this.dz * A.a + this.dx * A.s;
  }

  /** Where the steel that is seen crosses that line, into `seen`: it slides along it and never leaves it. `rt`: s to the eye. */
  _crosses(p, rt, lead) {
    const C = this.seen, q = p.position, l = this.line, t = this._along(q.x, q.z), on = this._onSteel(p, this.x, this.z, lead) && Math.abs(this._on.y - l.y) < 0.45, a = on ? t - this._along(this._on.x, this._on.z) : this.at.a;
    // (a blade that points along it crosses it anywhere: that guard's own number then)
    const to = Math.abs(a - this.at.a) < 0.5 ? a : this.at.a;
    C.a += (to - C.a) * (this.fresh ? 1 : 1 - Math.exp(-rt * 30));
    this.fresh = false;
    C.x = l.x + this.dx * (t - C.a);
    C.y = l.y;
    C.z = l.z + this.dz * (t - C.a);
    return C;
  }

  /** ... on the line of it: that never bends, however he sinks behind his hands. */
  _root() {
    const h = this._palm(), l = this.line;
    if (!this.big) return h;
    const o = (this._r ??= { x: 0, y: 0, z: 0 }), t = this._along(h.x, h.z);
    o.x = l.x + this.dx * t;
    o.y = l.y;
    o.z = l.z + this.dz * t;
    return o;
  }

  /** Where it leaves his hands, now. */
  _palm() {
    return this.host?.cutPalm(this._p) ?? this._p;
  }

  // ---------------------------------------------------------------- a step (after the hero's, before the boss's)
  update(dt, p) {
    if (!this.on) return;
    if (!p.alive || !PIN.has(p.state)) {
      this._end('left', p);
      return;
    }
    this.t += dt;
    if (this.go.m > 0) this.go.el += dt;
    if (p.atk && p.atk !== this.last) {
      this.last = p.atk;
      const to = p.atk.def.clash?.[1];
      if (to >= 0) this.side = to;
    }
    if (this.big && p.hb) {
      // (a button held in here charges nothing, and draws nothing: a guard and then a held heavy is One Breath's)
      p.hb.held = p.hb.guard = false;
      p.hb.t = 0;
    }
    if (this.phase === 'pile') this._piles(dt, p);
    else if (this.phase === 'last') this._ending(p, dt);
    else this._hold(dt, p);
    if (this.on) this._gale(p);
  }

  /** What pours round him blows his cloak out behind him, harder as a surge comes. */
  _gale(p) {
    const g = (p.gale ??= { x: 0, z: 0 }), t = this.t, k = (this.phase === 'pile' ? 2.2 : this.phase === 'last' ? 0.9 + 0.5 * this.fill + 0.8 * this.slug : 0.9 + 0.8 * Math.max(0, this.surge) ** 3) * (1 + 0.16 * Math.sin(t * 23) + 0.1 * Math.sin(t * 37));
    g.x = this.dx * k;
    g.z = this.dz * k;
  }

  /** He stands where the beam lets him: driven back by what it pushes, on by his own cuts (`step` m: back), nothing else moves him. A great
   *  one: on its line, but for the step to the side and the turn of his shoulders that lay the steel of this guard across it. */
  _stand(p, step, dt = 0) {
    const q = p.position, a = this._a, F = this.feet, lx = -this.dz, lz = this.dx;
    a.x += this.dx * step;
    a.z += this.dz * step;
    if (this.big) {
      const to = this._stands(p), e = 1 - Math.exp(-dt * FEET), was = F.side, off = (a.x - this.line.x) * lx + (a.z - this.line.z) * lz - was, on = off * (1 - Math.exp(-dt * LINE));
      F.side += (to.side - F.side) * e;
      a.x += lx * (F.side - was - on);
      a.z += lz * (F.side - was - on);
    }
    const mx = q.x - a.x, mz = q.z - a.z;
    if (mx * mx + mz * mz > 4) {
      a.x = q.x;
      a.z = q.z;
    }
    q.x = a.x;
    q.z = a.z;
    if (step) {
      // (a wall behind him holds him up)
      p._collide?.();
      a.x = q.x;
      a.z = q.z;
    }
    p.yaw = Math.atan2(-this.dx, -this.dz);
    if (p.atk) {
      p.atk.lunge = 0;
      p.atk.travel = 0;
    }
  }

  /** Nothing under way, or no more than the end of a swing: he stands on guard. */
  _wards(p) {
    const a = p.atk;
    if (!p.buf.action && (p.state === 'idle' || p.state === 'run' || p.state === 'sprint' || ((p.state === 'attack' || p.state === 'heavy') && a?.def && !a.pending && a.t > a.def.windup + a.def.active + 0.1))) p._startBlock(0.12);
  }

  /** m that a cut takes him up it: as far as leaves him `close` for the last of them. */
  _step(p) {
    const C = this.T.climb;
    return Math.min(this.kind === 'orb' ? C.orb : C.top, (this._off(p) - C.close) / Math.max(1, this.left));
  }

  /** A cut on its way to this surge carries him up it, his blade there as the step ends. → m this step. */
  _goes(dt, p) {
    const G = this.go, S = this.sc.sw, a = p.atk;
    if (G.atk && G.atk !== a) G.atk = null;
    if (!G.atk && a && S.atk === a && S.kind === 'light' && !S.crossed && S.k === 1) {
      const T = this.T, eta = -S.rel, off = eta - this.due, q = p.position, m = this._step(p);
      if (m > 0.05 && off > -T.early - 0.04 && off < T.lateBy) {
        // (his blade is through as he is in the middle of it, and his foot comes down after)
        G.atk = a;
        G.m = m;
        G.t = G.el = 0;
        G.T = Math.max(0.06, eta) + LANDS;
        this._kickOff(q.x, q.z, m);
      }
    }
    if (!G.atk || G.t >= G.T) return 0;
    const was = ease(G.t / G.T);
    G.t = Math.min(G.T, G.t + dt);
    return G.m * (ease(G.t / G.T) - was);
  }

  /** What his foot tears out of the floor as he drives off it. */
  _kickOff(x, z, m) {
    const F = this.sc.fx, P = F.pen, k = Math.min(1, 0.4 + 0.3 * m), g = (this._g ??= { kind: 'dash', power: 0.3, dx: 0, dz: 1, len: 0.8, by: 'boss' });
    g.dx = this.dx;
    g.dz = this.dz;
    this.game.world?.groundBlow?.(x, z, g);
    for (let i = 0; i < 12; i++) {
      const s = P.rand(-1, 1), v = P.rand(2, 7) * k;
      F.bit(x + this.dx * 0.2, 0.14, z + this.dz * 0.2, this.dx * v - this.dz * s * 2.4, P.rand(1.2, 4.2), this.dz * v + this.dx * s * 2.4, P.rand(0.3, 0.65), RAMP.dust, 1.2, -12, 1, 1);
    }
    for (let i = 0; i < 3; i++) P.blob(x, 0.24, z, this.dx * P.rand(1, 3.5) + P.rand(-0.8, 0.8), P.rand(0.3, 0.9), this.dz * P.rand(1, 3.5) + P.rand(-0.8, 0.8), P.rand(0.35, 0.6), 0.32, 1, 0.32, 0, K_SMOKE, 2.4, 0.3);
  }

  /** The next surge, on its way from now. */
  _beat() {
    const B = this.T.beats;
    this.t0 = this.t;
    this.said = false;
    this.surge = -1;
    this.flare = 0;
    this.beatAt = this.t + B[Math.min(B.length - 1, this.sent)] * this.T.beatK;
    this.sent++;
  }

  _hold(dt, p) {
    const T = this.T, sc = this.sc, S = sc.sw, rel = this.t - this.beatAt;
    const give = this.push * (1 - Math.exp(-dt * 11)), sways = this._gives(dt);
    this.push -= give;
    this._stand(p, give + sways - this._goes(dt, p), dt);
    if (this.kind === 'orb') this._skid(p, sways, dt); // (his heels plough back under it, all the while)
    this._skid(p, give, dt);
    this._wards(p);
    this.still = p.atk ? 0 : this.still + dt;
    // the next surge swells in his hands, and is on its way down
    const v = 1 + rel / T.lead;
    this.surge = v < 0 ? -1 : Math.min(1, v);
    this.flare = v < 0 ? clamp01(1 + (v * T.lead) / T.flare) : 0;
    if (v >= 0 && !this.said) {
      this.said = true;
      const h = this._palm();
      sc.sound('rush', h.x, h.z, this.cuts / this.need);
    }
    // (on the blade and not cut yet: it is about to break over him)
    this.wide = 1 + 0.5 * clamp01(rel / T.lateBy);
    this._place(p, dt);
    if (S.cutNow && !S.met) { // (met: the swing that began it, or its last surge's)
      const m = S.k; // (pressed again after a cut at nothing: the window is narrow)
      if (rel >= -T.early * m && rel <= T.lateBy * m) {
        S.met++;
        if (S.kind === 'light') this._cut(p);
        else this._last(p, true);
        return;
      }
      sc.say('off', this.cuts);
    }
    if (rel > T.lateBy) this._end('miss', p);
  }

  /** A surge leans on him as it gets there: he gives a little before it, his feet where they are, and comes back out of that with the cut. The orb is a weight, and
   *  never off his sword: it leans on him from the one cut to the next, harder and harder, and with each he heaves himself and it back up again.
   *  → m this step. */
  _gives(dt) {
    const orb = this.kind === 'orb', u = clamp01((this.t - this.t0) / Math.max(0.05, this.beatAt - this.t0)), on = orb ? 0.4 * u + 0.6 * u ** 3 : Math.max(0, this.surge) ** 3, to = this.phase === 'hold' ? this.T.gives[orb ? 1 : 0] * on : 0, m = (to - this.gave) * (to > this.gave ? 1 : 1 - Math.exp(-dt * (orb ? 8 : 13)));
    this.gave += m;
    return m;
  }

  /** His two feet dragged through the floor: a groove each, and what they throw up. */
  _skid(p, step, dt) {
    if (!(step > 0.004)) return;
    const q = p.position, F = this.sc.fx, P = F.pen, m = (this._g ??= { kind: 'dash', power: 0.3, dx: 0, dz: 1, len: 0.8, by: 'boss' });
    this.skid += step;
    const lay = this.skid > 0.34;
    if (lay) this.skid = 0;
    m.dx = this.dx;
    m.dz = this.dz;
    for (let s = -1; s <= 1; s += 2) {
      const x = q.x - this.dz * 0.3 * s + this.dx * 0.12 * s, z = q.z + this.dx * 0.3 * s + this.dz * 0.12 * s, v = step / Math.max(1e-3, dt);
      if (lay) this.game.world?.groundBlow?.(x - this.dx * 0.5, z - this.dz * 0.5, m);
      P.blob(x, 0.2, z, this.dx * v * 0.5 - this.dz * s * 1.6, P.rand(0.3, 1.1), this.dz * v * 0.5 + this.dx * s * 1.6, P.rand(0.35, 0.6), 0.26, 0.85, 0.34, 0, K_SMOKE, 2.4, 0.3);
      if (P.r() < dt * 40) F.bit(x, 0.16, z, this.dx * P.rand(1, 5) - this.dz * s * P.rand(0.5, 3), P.rand(1, 3.6), this.dz * P.rand(1, 5) + this.dx * s * P.rand(0.5, 3), P.rand(0.25, 0.5), RAMP.dust, 1.4, -13, 1, 1);
    }
  }

  /** The beam as one of the shots the rest of the rule knows (its place: where it breaks). */
  _shot() {
    const h = (this._h ??= { kind: 'blast', size: 1, dx: 0, dz: 1, speed: 24, x: 0, y: 0, z: 0 });
    h.kind = this.fire === 0 ? 'fireball' : 'blast';
    h.dx = this.dx;
    h.dz = this.dz;
    h.x = this.x;
    h.y = this.y;
    h.z = this.z;
    h.size = 1;
    return h;
  }

  /** What it was held on lets it go: that bursts off the steel. */
  springs(m, c) {
    const B = this.hits;
    if (c) {
      this.x = c.x;
      this.y = c.y;
      this.z = c.z;
    }
    B.on = true;
    B.t = 0;
    B.k = m;
    B.seed = 5.1 + this.t;
  }

  /** The steel goes through it. One of his smaller ones: cut off, on the line that went. A surge of the great ones: that bursts on the edge, and
   *  goes by him in two halves. `m`: x its size. */
  _slash(p, m) {
    const sc = this.sc, B = this.hits;
    this.cutAt = this.t;
    B.on = true;
    B.t = 0;
    B.k = m;
    B.V = B.W = null;
    B.seed = 3.7 * this.cuts + 1.3 * this.t;
    if (!this.big) {
      // (the sword goes on through it, and what flies off that goes with it)
      const c = sc._contact(p, this._shot(), true), V = sc.via, u = (this._u ??= { x: 0, y: 0, z: 0 }), H = sc.hilt, E = sc.point, n = Math.hypot(E.x - H.x, E.y - H.y, E.z - H.z) || 1;
      if (V.seen && -((E.x - H.x) * this.dx + (E.z - H.z) * this.dz) > 0.4 * n) {
        // (pointing up the line it comes by: the point is what goes through it. Any nearer his hands it lies along the steel, and that is gone in it)
        c.x = E.x;
        c.y = E.y;
        c.z = E.z;
        sc._via(p, 1, true);
      }
      const l = Math.hypot(V.x, V.y, V.z) || 1;
      this.x = c.x;
      this.y = c.y;
      this.z = c.z;
      u.x = V.x / l;
      u.y = V.y / l;
      u.z = V.z / l;
      B.V = u;
      this.streams.cut();
      return;
    }
    // (the orb is one orb: nothing comes off it)
    if (this.kind === 'beam') this.streams.halve();
  }

  /** Met on his guard: both hands on it, and nothing of it cut yet. */
  _ward(p) {
    const sc = this.sc;
    // (into it in three pictures of the eye's time: the world stands still)
    p._startBlock(0);
    p.anim?.arrive?.(0.05, 0.25);
    sc.gleams(DIMS);
    p._guardGain?.(this.T.guard);
    this.game.hitstop?.(0.1, 0.04);
    this.game.shake?.(0.45);
    this.game.kick?.(this.dx, 0, this.dz, 0.14);
    sc.sound('lock', this.x, this.z, 1);
    sc.say('lock', this.left);
    this._beat();
  }

  /** A light in time: the surge cut in two, and he is a step up it, in the next of his guards. A small one is done with. */
  _cut(p) {
    const T = this.T, sc = this.sc, first = !this.sent, done = this.cuts + 1 >= this.need, end = done && this.big;
    sc.spent = p.atk;
    sc.gleams(this.big ? DIMS : 0);
    this._slash(p, end ? 1.3 : 1);
    this.cuts++;
    this.k = clamp01(1 - this.cuts / (this.need + 1));
    if (this.big && first) {
      // (met: he drives on into it; every other step he takes with the swing)
      const m = this._step(p), G = this.go, q = p.position;
      if (m > 0.05) {
        G.atk = p.atk;
        G.m = m;
        G.t = G.el = 0;
        G.T = T.climb.first;
        this._kickOff(q.x, q.z, m);
      }
    }
    sc.feed(T.gain);
    sc.flow();
    p._guardGain?.(T.guard);
    this.game.hitstop?.(end ? 0.12 : T.stop, 0.04);
    this.game.shake?.(end ? 0.45 : 0.26);
    this.game.kick?.(-this.dx, 0, -this.dz, end ? 0.16 : 0.1);
    sc.sound(done ? 'carved' : 'carve', this.x, this.z, this.cuts / this.need);
    if (!this.big) {
      this._end('cut', p);
      return;
    }
    sc.say('carve', this.left);
    if (done) this._last(p, false);
    else this._beat();
  }

  /** The last of it: he has cut all that came, or a heavy into a surge asked for the rest (`called`). He holds it, and it swells. */
  _last(p, called) {
    const L = this.T.last, sc = this.sc, h = this._palm();
    if (called) {
      sc.spent = p.atk;
      sc.gleams(DIMS);
      this._slash(p, 1.3);
      p._guardGain?.(this.T.guard);
      this.game.hitstop?.(0.12, 0.04);
      this.game.shake?.(0.45);
      this.game.kick?.(-this.dx, 0, -this.dz, 0.16);
      sc.sound('carved', this.x, this.z, this.cuts / this.need);
      sc.say('last', this.cuts);
    }
    this.phase = 'last';
    this.called = called;
    this.t0 = this.t;
    this.beatAt = this.t + L.pour + L.run;
    this.surge = -1;
    this.flare = this.push = this.fill = this.slug = this.still = this.slid = 0;
    this.wide = 1;
    this.flung = Math.min(L.skid, Math.max(0, L.apart - this._off(p)));
    this.host?.cutGather?.(this);
    sc.sound('gather', h.x, h.z, this.cuts / this.need);
  }

  /** All he has left goes into it, and here it comes, down the very same beam. */
  _ending(p, dt) {
    const L = this.T.last, sc = this.sc, S = sc.sw, u = this.t - this.t0, rel = this.t - this.beatAt;
    if (!this.thrown && u >= L.pour) {
      const h = this._palm();
      this.thrown = true;
      this.host?.cutThrow?.(this);
      sc.sound('throw', h.x, h.z, 1);
      this.game.shake?.(0.35);
    }
    if (!this.open && rel >= -L.drop) {
      this.open = true;
      sc.moment('last', this.x, this.z);
    }
    // (driven back as it swells, down on his heels till they hold)
    const to = this.flung * (1 - (1 - clamp01(u / L.skids)) ** 3), step = to - this.slid;
    this.slid = to;
    this._stand(p, step + this._gives(dt) - this._goes(dt, p), dt);
    this._skid(p, step, dt);
    this.fill = clamp01(u / L.pour);
    this.wide = 1 + (L.swell - 1) * ease(this.fill);
    if (!this.swung) this._wards(p);
    this._place(p, dt);
    // (it is there as the sword is: that comes a breath late at most)
    const left = this.swung && S.atk?.def === SEND && !S.crossed ? -S.rel : -rel;
    if (this.thrown) this.slug += (1 - this.slug) * Math.min(1, dt / Math.max(dt, left));
    if (!this.open) return;
    if (!this.swung) {
      const b = p.buf.action;
      if (this.called || b === 'light' || b === 'heavy') this.asked = true;
      if (this.asked && -rel <= SEND.windup + 0.017) {
        this.swung = true;
        p.buf.action = null;
        p._startAttack(SEND);
        if (p.atk?.def === SEND) p.atk.t = Math.min(0.08, Math.max(0, SEND.windup + rel)); // (a late one: he is quick about it)
        return;
      }
    }
    if (S.cutNow && !S.met && S.atk?.def === SEND) {
      S.met++;
      this._pile(p);
      return;
    }
    if (rel > (this.swung ? 0.3 : L.lateBy)) this._end('miss', p);
  }

  /** All of it on the steel: of a great one, and nothing else moves; a small one is met in the middle of the swing, that never stops. Where, as the rules have it: on the blade as it was measured (sweeps.js), whatever is
   *  drawn; the picture finds its own place on the one that is seen (`_onSteel`). */
  _pile(p) {
    const T = this.T, sc = this.sc, big = this.big, i = big ? 2 : sc.sw.kind === 'charged' ? 1 : 0;
    if (!big) {
      // (the middle of the steel, square across its line: shotCut.js `_sidles`)
      const A = sc.aside, on = A.atk === p.atk && sc._swept(p, 0), H = sc.hilt, B = sc.point, c = on ? null : sc._contact(p, this._shot(), true);
      if (on) {
        this.dx = A.dx;
        this.dz = A.dz;
      }
      this.x = on ? lerp(H.x, B.x, SQUARE) : c.x;
      this.y = on ? lerp(H.y, B.y, SQUARE) : c.y;
      this.z = on ? lerp(H.z, B.z, SQUARE) : c.z;
      this.seen.x = this.x;
      this.seen.y = this.y;
      this.seen.z = this.z;
    }
    sc.spent = p.atk;
    sc.gleams();
    this.phase = 'pile';
    this.t0 = this.t;
    this.rt = this.piled = this.slid = 0;
    this.charge = big ? this.cuts / this.need : sc.sw.charge;
    this.stopT = T.pile.stop[i];
    this.shoved = T.pile.shoves[i];
    this.streams.cut();
    p._guardGain?.(sc.T.charged.guard);
    if (big) this.game.hitstop?.(this.stopT, 0.02);
    this.game.shake?.(big ? 0.7 : 0.35);
    this.game.kick?.(this.dx, 0, this.dz, big ? 0.25 : 0.14);
    sc.sound('pile', this.x, this.z, big ? 1 : 0.5);
    sc.say('pile', this.charge);
  }

  /** It drives the steel in against him, and him back over the floor (under a great one the world stands still: he is posed by the eye's clock). */
  _piles(dt, p) {
    const rt = this.game.realDt || dt;
    this.rt += rt;
    this.piled = clamp01(this.rt / (0.7 * this.stopT));
    const to = this.shoved * (1 - (1 - this.piled) ** 2), step = to - this.slid;
    this.slid = to;
    this._stand(p, step, rt);
    this._skid(p, step, rt);
    if (this.big) this._place(p, rt);
    else {
      this.x += this.dx * step;
      this.z += this.dz * step;
    }
    this.game.heroMotion?.hurry?.(Math.max(0, rt - dt));
    if (this.rt >= this.stopT || (this.big && !(this.game.hitstopTimer > 0))) this._end('back', p);
  }

  _end(how, p) {
    const host = this.host, sc = this.sc, o = this.over;
    this.on = false;
    this.streams.cut();
    if (this.big && this.kind === 'beam' && (how === 'miss' || how === 'left')) {
      o.on = true;
      o.t = o.rt = 0;
      o.hits = how === 'miss';
      o.last = this.phase === 'last';
      o.spent = false;
      o.x = this.x;
      o.y = this.y;
      o.z = this.z;
      o.dx = this.dx;
      o.dz = this.dz;
      o.r = this.r * (o.last ? 0.9 * this.T.last.thick : 1.5);
      o.host = host;
    }
    sc.duelEnded(how, this, p);
    host?.cutEnd?.(this, how);
    this.host = null;
    this.go.m = 0;
    if (p.anim?.key === 'clash') {
      // (his body is his own again: into the swing that throws it back, or whatever he is in)
      this.stance.gone = p.atk;
      if (how === 'back') p.anim.play('attack', 0);
      else if (p.state === 'block') p.anim.play('block', 0.12);
    }
    if (!o.on || !o.hits) return;
    this._goesOff(p, o);
    if (p.state !== 'guardBreak') return;
    // (struck.js: no guard flung open, his body gives way)
    const all = p.anim.poses;
    if (!all.struck) p.anim.poses = { ...all, struck: struckPose, knockdown: thrownPose(all.knockdown) };
    p.anim.play('struck', 0);
  }

  /** It goes off on him, once, and that is all there is of it from now till he is down: it swells for as long as more of it pours in, and goes with him (`_booms`). */
  _goesOff(p, o) {
    const B = this.boom;
    B.on = true;
    B.t = 0;
    B.ends = 9;
    B.k = o.last ? 1.2 : 1;
    B.dx = o.dx;
    B.dz = o.dz;
    B.v = 0;
    B.seed = 2.9 * this.t;
    this.hits.on = false;
    this._onChest(p, o);
  }

  /** Where that is: on his chest, wherever that has got to. */
  _onChest(p, o) {
    const B = this.boom, W = this.sc._leans(p), y = kf(o.rt, STRUCK.y), on = kf(o.rt, STRUCK.ahead) + 0.1;
    B.x = p.position.x + W.x * y - on * o.dx;
    B.y = this.line.y;
    B.z = p.position.z + W.z * y - on * o.dz;
  }

  /** ... and by the eye's clock, a picture on: `rt` s. */
  _booms(F, rt, p) {
    const B = this.boom, o = this.over;
    if (!B.on) return;
    if (o.on) this._onChest(p, o);
    else {
      // (the last of it is spent: it is blown on past him as he falls out of it)
      if (B.ends > 8) {
        B.ends = B.t;
        B.v = this.T.over.to;
      }
      B.x += B.dx * B.v * rt;
      B.z += B.dz * B.v * rt;
      B.v *= Math.exp(-5 * rt);
    }
    B.on = engulf(F, B.x, B.y, B.z, 2.7 * B.k, B.dx, B.dz, B.t, B.ends, B.seed);
    B.t += rt;
  }

  /** Every step, over or not: what has come away of it goes its own way. */
  loose(dt) {
    const o = this.over;
    this.streams.tick(dt, this.game.realDt || dt);
    if (o.on) this._carries(o, dt, this.game.player);
  }

  /** Met by nothing: all of it is on his chest, his guard flung wide, and carries him off, his heels dragged through the floor, for as long as
   *  it pours; then the end of it gets to him, and throws him down. (he got out of it: it goes on over where he stood) */
  _carries(o, dt, p) {
    const T = this.T.over, rt = this.game.realDt || dt;
    o.t += dt;
    o.rt += rt;
    if (!o.hits) {
      if (o.t > T.pours + 30 / T.speed) o.on = false;
      return;
    }
    const h = o.host?.cutPalm?.(this._p), L = h ? Math.hypot(p.position.x - h.x, p.position.z - h.z) : 0;
    if (p.state !== 'guardBreak' && p.state !== 'knockdown') {
      o.on = false;
      return;
    }
    if (this.game.hitstopTimer > 0) this.game.heroMotion?.hurry?.(Math.max(0, rt - dt));
    // (he stood beside its line to hold it across his guard: it takes him square in the chest, and him with it into that)
    const q = p.position, lx = -o.dz, lz = o.dx, off = ((q.x - this.line.x) * lx + (q.z - this.line.z) * lz) * (1 - Math.exp(-rt * INTO));
    if (Math.abs(off) < 1) {
      q.x -= lx * off;
      q.z -= lz * off;
    }
    if (o.t < T.pours + L / T.speed && p.state === 'guardBreak') {
      // (off at once, and slower and slower, all the way down onto his back: one push, no second one at the end of it)
      const v = lerp(T.carries, T.to, clamp01(o.t / (T.pours + L / T.speed)));
      p._setKb(o.dx, o.dz, v / T.decay, T.decay);
      this._skid(p, v * dt, dt);
      return;
    }
    o.on = false;
    o.spent = true;
    if (p.state === 'guardBreak') {
      p.kdProne = false;
      p.kdYaw = p.yaw;
      p._enter('knockdown', 'knockdown', 0.1);
    }
    o.flung = p.enterN; // (or his guard was down that long that he is falling already)
    p._setKb(o.dx, o.dz, T.to / T.throws, T.throws);
    // (what it burnt into the floor under him, all the way: seen as it clears. It strikes him once, not twice)
    const M = (this._m ??= { kind: 'beam', power: 0.8, r: 0.9, dx: 0, dz: 1, len: 3, by: 'boss', hot: 0.8 });
    M.dx = o.dx;
    M.dz = o.dz;
    this.game.world?.groundBlow?.(p.position.x - 0.3 * o.dx, p.position.z - 0.3 * o.dz, M);
  }

  /** m between the steel as it is drawn now (shotCut.js `steel`) and where the clash is seen. */
  _apart(C = this) {
    const H = this.sc.hilt, B = this.sc.point, ex = B.x - H.x, ey = B.y - H.y, ez = B.z - H.z, u = clamp01(((C.x - H.x) * ex + (C.y - H.y) * ey + (C.z - H.z) * ez) / (ex * ex + ey * ey + ez * ez || 1));
    return Math.hypot(H.x + ex * u - C.x, H.y + ey * u - C.y, H.z + ez * u - C.z);
  }

  /** How the steel throws the two halves of a great one, now (`leans`): aslant, it sends the one up and across and the other low and wide; flat across him, both of
   *  them high and wide; on end, one to each side. `dt` s on: they go over with it, as it does. */
  _throws(p, dt) {
    const S = this.sc, H = S.hilt, B = S.point, lx = -this.dz, lz = this.dx, b = (B.x - H.x) * lx + (B.z - H.z) * lz, u = B.y - H.y, n = b * b + u * u, l2 = n + ((B.x - H.x) * this.dx + (B.z - H.z) * this.dz) ** 2 || 1, k = this.laid * Math.min(1, (1.6 * n) / l2), q = this.leans, e = 1 - Math.exp(-dt * 30);
    q[0] += (((2 * b * u) / (n + 0.02)) * k - q[0]) * e;
    q[1] += (((b * b) / (n + 0.02)) ** 1.5 * k - q[1]) * e;
  }

  /** The way a half of a great one goes off the blade, `sd` 1 to his left, -1 to his right: clear of him, up, and on past whoever looks on, as the steel throws it
   *  now (`_throws`). A small one's goes by him where he stands. */
  _way(p, sd, x, z) {
    const w = this._ways[sd > 0 ? 1 : 0];
    if (this.big) {
      const W = this.T.split, [m, flat] = this.leans, L = this.sc._leans(p), lx = -this.dz, lz = this.dx, lean = (L.x * lx + L.z * lz) * 1.5, give = this.gave / this.T.gives[0];
      const side = W.out + W.flat[0] * flat + W.wide * m * sd + Math.max(0, lean * sd), up = Math.min(W.rise[1], Math.max(W.rise[0], W.up + W.flat[1] * flat - W.throws * m * sd + 0.22 * give)), n = Math.hypot(1, side, up);
      w.x = (this.dx + lx * side * sd) / n;
      w.y = up / n;
      w.z = (this.dz + lz * side * sd) / n;
      return w;
    }
    const W = this.T.split, H = this.sc.hilt, B = this.sc.point, lx = -this.dz, lz = this.dx, q = p.position, L = this.sc._leans(p);
    let m = 0;
    if (this.laid > 0) {
      const b = (B.x - H.x) * lx + (B.z - H.z) * lz, u = B.y - H.y;
      m = ((2 * b * u) / (b * b + u * u + 0.02)) * this.laid;
    }
    const lean = (L.x * lx + L.z * lz) * 1.5, on = Math.max(0.7, (q.x - x) * this.dx + (q.z - z) * this.dz), off = (x - q.x) * lx + (z - q.z) * lz;
    const side = Math.min(1.5, Math.max(0.35, (OPEN + Math.max(0, lean * sd) - off * sd) / on)) * sd, up = W.up - W.tilt * m * sd, n = Math.hypot(1, side, up);
    w.x = (this.dx + lx * side) / n;
    w.y = up / n;
    w.z = (this.dz + lz * side) / n;
    return w;
  }

  /** Where on the steel that is seen the beam's own line meets it (that never leaves it: a blade that is turned or driven slides along it),
   *  into `_on` { x, y, z }; false: it does not. `lead`: as in shotCut.js `steel`. */
  _onSteel(p, x, z, lead = 0) {
    const S = this.sc, H = S.hilt, B = S.point, o = (this._on ??= { x: 0, y: 0, z: 0 });
    if (!S.steel(p, lead)) return false;
    const a = (z - H.z) * this.dx - (x - H.x) * this.dz, b = (B.z - H.z) * this.dx - (B.x - H.x) * this.dz, u = Math.abs(b) > 0.02 ? a / b : -1;
    if (u < 0.02 || u > 1) return false;
    o.x = H.x + (B.x - H.x) * u;
    o.y = H.y + (B.y - H.y) * u;
    o.z = H.z + (B.z - H.z) * u;
    return true;
  }

  // ---------------------------------------------------------------- drawn, once a frame (inside the pen's begin / end)
  draw(dt, p) {
    const F = this.sc.fx, g = this.game, B = this.hits, rt = g.hitstopTimer > 0 ? Math.max(dt, (g.realDt || dt) * (g.debugTimeScale || 1)) : dt, lx = -this.dz, lz = this.dx;
    if (this.over.on) this._drawOver(F, dt, p);
    this._booms(F, rt, p);
    this.streams.draw(F, dt);
    if (B.on) {
      // (by the eye's clock: it is what moves while the world stops for the cut)
      if (B.V) {
        B.on = burst(F, this.x, this.y, this.z, this.dx, this.dz, lx, lz, B.t, B.k, B.seed, 1, B.V);
        slash(F, this.x, this.y, this.z, B.W ?? B.V, B.t, 1.35);
      } else this._breaks(F, B);
      B.t += rt;
    }
    this.rubble.draw(F, dt, this.on ? 1 : 0);
    if (!this.on) return;
    F.bare = 1; // (nothing he holds off with it hides his sword)
    if (this.phase === 'pile') {
      this._drawPile(F, dt, p);
      return;
    }
    const a = p.atk, S = this.sc;
    const C = this.big ? this._crosses(p, rt, a ? 0.8 : 0) : this, held = !(a && a.t < a.def.windup && !a.def.held?.wind) && S.steel(p) && this._apart(C) < TOUCH;
    this.laid = held ? this.laid + (1 - this.laid) * (1 - Math.exp(-dt * 26)) : 0;
    const h = this._root(), dx = C.x - h.x, dy = C.y - h.y, dz = C.z - h.z, L = Math.hypot(dx, dy, dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L, gap = this.hold.gap * this.laid;
    const since = this.t - this.cutAt, press = 0.35 + 0.5 * Math.max(0, this.surge) ** 3 + 0.6 * (this.wide - 1) + 0.4 * this.fill + 0.5 * this.slug ** 3 + 0.9 * Math.exp(-Math.max(0, since) * 9), on = this.laid > 0.4;
    if (this.kind === 'orb') {
      // (never off the steel, and fought there all the while)
      if (this.phase === 'last' ? this.thrown : this.surge >= 0) this._runs(F, this.phase === 'last' ? this.slug : this.surge, this.phase === 'last' ? 1.35 : 1);
      if (on) this._fights(F, p, C, 0.35 + press, dt, 1.15);
      return;
    }
    this._throws(p, dt);
    if (on || this.streams.cur) this._fights(F, p, C, press, dt);
    this._drawBeam(F, h.x, h.y, h.z, ux, uy, uz, L, gap);
    crawls(F, C.x, C.y, C.z, -ux, -uy, -uz, L, 1.3 * this.r * this.wide, 2, F.clock);
    // its two halves, off the blade and on past him, from when it is held until the last of it stops on the steel: a surge that he cuts goes
    // down them in two
    if (this.streams.cur || (since > APART && (on || since > 0.3))) this._parted(p, C.x - ux * gap, C.y - uy * gap, C.z - uz * gap, dt);
  }

  /** The next of it, `u` of the way through the orb: a white front, from the side of the one who threw it down to the steel, as broad as the orb is there, its middle
   *  ahead, a fainter one behind it. As it gets to the blade is when to cut: the same sign as the surge that runs down a beam. */
  _runs(F, u, k) {
    const P = F.pen, R = this.R, dx = this.dx, dz = this.dz;
    for (let j = 0; j < 2; j++) {
      const v = u - 0.24 * j;
      if (v <= 0) continue;
      const s = lerp(-0.86, 0.8, v), c = Math.sqrt(1 - s * s) * R * 0.94, C = P.cam(this.bx + dx * R * s, this.by, this.bz + dz * R * s, 0.95 * R), x = C.x, y = C.y, z = C.z, b = 0.17 * R * (1 - 0.5 * v), h = (j ? 0.45 : 1) * Math.min(1, 0.45 + 0.9 * v) * k, w = R * (j ? 0.07 : 0.13) * (0.6 + 0.4 * v) * k;
      for (let i = -1; i <= 1; i += 2) P.line(x - dz * c * i - dx * b, y, z + dx * c * i - dz * b, x + dz * 0.05 * i, y, z - dx * 0.05 * i, w, h, 2, 0.7, FRONTS, FRONT_VEIL);
    }
  }

  /** The steel against all of that at C { x, y, z }: a star of light and ink behind the edge (that is seen before it, whole: beamFx.js `blade`), drawn anew a dozen times a
   *  second, bigger the harder it is pressed (`k`), lightning off it, thick sparks, the wind of it past him, and the floor coming up round his feet. `size`: x how big. */
  _fights(F, p, C, k, dt, size = 1, clock = F.clock) {
    const B = this.hits, dx = this.dx, dz = this.dz, q = p.position, big = this.big, o = F.pen.cam(C.x - BEHIND * dx, C.y, C.z - BEHIND * dz, -0.35), x = o.x, y = o.y, z = o.z;
    if (!B.on || B.t > 0.18) star(F, x, y, z, size * (0.95 + 0.7 * k), dx, 0, dz, clock, 0.72, 1, big ? 12 : 10);
    forks(F, x, y, z, dx, dz, big ? 3 + Math.round(2 * k) : 2, size * (1.5 + 1.1 * k), clock);
    if (big) gusts(F, q.x, q.z, dx, dz, 7, clock, 0.5 + 0.5 * k);
    if (!(dt > 0)) return;
    sparks(F, C.x, C.y, C.z, dx, dz, dt * (55 + 70 * k) * size, 8 + 7 * k, 'gold', this._edge(p));
    if (big) this.rubble.feed(F.pen, q.x, q.z, dx, dz, k, dt);
  }

  /** As much of the steel, to either side of where the beam lies on it, as the sparks are struck from; null: not to be seen. */
  _edge(p) {
    const S = this.sc, e = (this._e ??= { x: 0, y: 0, z: 0 });
    if (!S.seen.ok || !S.steel(p)) return null;
    e.x = 0.28 * (S.point.x - S.hilt.x);
    e.y = 0.28 * (S.point.y - S.hilt.y);
    e.z = 0.28 * (S.point.z - S.hilt.z);
    return e;
  }

  /** A surge cut in two, or what he held let go: one great star behind the edge, ink in it, there at once and gone; what flies off it; and what hung in the air is
   *  blown away. */
  _breaks(F, B) {
    const C = this.big && this.on && this.phase !== 'pile' ? this.seen : this;
    if (!(B.t > 0)) {
      sparks(F, C.x, C.y, C.z, this.dx, this.dz, 34 * B.k, 16, 'gold', this.big ? this._edge(this.game.player) : null);
      this.rubble.blow(F.pen, C.x, C.z, -this.dx, -this.dz, 7 * B.k);
    }
    const o = F.pen.cam(C.x - BEHIND * this.dx, C.y, C.z - BEHIND * this.dz, -0.35);
    B.on = strike(F, o.x, o.y, o.z, 2.3 * B.k, this.dx, 0, this.dz, B.t, B.seed, 1, 12, 1, 'gold', 0.09);
  }

  /** What the steel parts it into at (x, y, z), this frame: on past him, to either side. */
  _parted(p, x, y, z, dt) {
    const r = this.r * this.wide, lx = -this.dz, lz = this.dx;
    for (let sd = -1; sd <= 1; sd += 2) this.streams.feed(sd, x + lx * sd * 0.5 * r, y, z + lz * sd * 0.5 * r, this._way(p, sd, x, z), lx * sd, lz * sd, 0.78 * r, dt, CALM);
  }

  /** 0..1 how far a surge that is there has heaped up on the steel: it lies on it until it is cut, or breaks over him. */
  _heaped() {
    return clamp01((this.t - this.beatAt) / 0.12);
  }

  /** From his hands to where it breaks, all in one piece; the next surge gathers in them, runs down it as light does and lies on the steel. At the end of it all he has
   *  left does: the beam is as thick behind that as it is, and comes to that over a few metres. */
  _drawBeam(F, hx, hy, hz, ux, uy, uz, L, gap) {
    const T = this.T.last, r = this.r * this.wide, l = L - gap, last = this.slug > 0, at = last ? -FRONT + (l + FRONT) * this.slug : this.surge >= 0 ? 0.2 + (l - 0.3) * this.surge : 0.1, k = last ? 0 : this.surge >= 0 ? 1 : this.flare, full = lerp(T.thick * 0.85, T.thick, this.slug), root = 0.55 * ease(this.fill), stays = 1.5 * this._heaped();
    if (l < 0.2) return;
    pour(F, hx, hy, hz, ux, uy, uz, 0, l, (s, o) => {
      const g = k * Math.max(crest(s, at), stays ? Math.exp(-(((l - s) / stays) ** 2)) : 0), big = last ? 1 - smoothstep(at, at + FRONT, s) : 0, own = root * Math.exp(-((s / 2.4) ** 2)) * (1 - big), thin = r * lerp(ROOT, NOSE, s / L) * (1 + SURGE.r * g + own);
      o.r = lerp(thin, this.r * full, big) * pours(F, s);
      o.h = CALM * (1 + SURGE.h * g + 0.5 * own + 0.2 * this.fill) + (1.12 - CALM) * big;
      o.w = Math.min(0.9, 0.5 + SURGE.w * g + 0.2 * own - 0.05 * big);
    }, last ? at + 0.5 * FRONT : k > 0 ? at : NaN);
    // (the floor under it lit all the way along, and brighter where a surge goes over it)
    for (let i = 1; i < 3; i++) F.pen.light(hx + ux * lerp(0, l, i / 3), 0.8, hz + uz * lerp(0, l, i / 3), L_BEAM, 1.5 * Math.min(1.3, r / 0.2), 4.6, 0.05, 0.04);
    if (last || k > 0) under(F, hx + ux * clamp(at + (last ? 1 : 0), 0, l), hz + uz * clamp(at + (last ? 1 : 0), 0, l), last ? 1.2 : k);
  }

  /** All of it on the steel: from his hands to the blade, thicker and thicker against that, and bursting off either end of the edge. */
  _drawPile(F, dt, p) {
    const S = this.sc, big = this.big, T = this.T, k = 1 - (1 - this.piled) ** 2, C = big ? this._crosses(p, this.game.realDt || dt, 0) : null, on = big ? S.steel(p) : this._onSteel(p, this.x, this.z, 1), h = this._palm(), clock = F.clock + this.rt, at = C ?? (on ? this._on : this), x = at.x, y = at.y, z = at.z;
    if (this.kind === 'beam' && !big) {
      // (dead straight up its own line from the steel, whichever hand it left, and out of that still)
      const far = Math.max(1, -(h.x - x) * this.dx - (h.z - z) * this.dz), C = this.seen;
      C.x = x;
      C.y = y;
      C.z = z;
      slug(F, x, y, z, -this.dx, (h.y - y) / far, -this.dz, on ? 0.12 : 0, far, this.r, lerp(this.r, this.lump, k), 1, clock);
      if (on) pressed(F, S.hilt, S.point, x, y, z, this.dx, 0, this.dz, this.lump, k);
    } else if (this.kind === 'beam') {
      const o = this._root(), dx = x - o.x, dy = y - o.y, dz = z - o.z, L = Math.hypot(dx, dy, dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L, R = this.lump;
      // (it stops at the steel, and piles up behind that)
      shaft(F, o.x, o.y, o.z, ux, uy, uz, 0, L - (on ? 0.45 : 0.15), this.r * T.last.thick, R * lerp(0.9, 1.1, k), 0.94, 0, 0, clock);
      if (on) pressed(F, S.hilt, S.point, x, y, z, ux, uy, uz, R, k);
    }
    this._fights(F, p, at, big ? 0.9 + 0.9 * k : 0.15 + 0.6 * k, dt, big ? 1.1 : 1.25, clock);
  }

  /** m over the floor that a great one runs. */
  get level() {
    return LEVEL;
  }

  /** m, half its thickness on the steel. */
  get lump() {
    const w = this.T.pile.wide;
    return this.r * w[this.big ? 2 : this.charge > 0 ? 1 : 0];
  }

  /** Nothing met it. It is on his chest, and bursts off him to every side, until his hands let go of it and the end of it runs in (he got out
   *  of its way: it goes on over where he stood, and the end of it after that). */
  _drawOver(F, dt, p) {
    const o = this.over, T = this.T.over, h = o.host?.cutPalm?.(this._p);
    if (!h) return;
    // (by the line it lay on all along: that ends on his chest, where he has got to, and never turns to find it)
    const q = p.position, l = this.line, W = this.sc._leans(p), r0 = o.last ? o.r : this.r * ROOT, s0 = this._along(h.x, h.z), s1 = o.hits ? this._along(q.x, q.z) + (W.x * o.dx + W.z * o.dz) * kf(o.rt, STRUCK.y) - kf(o.rt, STRUCK.ahead) - 0.15 : s0 + 34, L = Math.max(0.3, s1 - s0), from = Math.max(0, T.speed * (o.t - T.pours)), to = o.hits ? L : Math.min(34, this._along(o.x, o.z) - s0 + T.speed * o.t);
    if (to - from > 0.3) shaft(F, l.x + o.dx * s0, l.y, l.z + o.dz * s0, o.dx, 0, o.dz, from, to, lerp(r0, o.r, clamp01(from / L)), o.r, 1, from > 0 ? 2 : 0, o.hits ? 0 : 1);
    if (!o.hits) return;
    // (what goes off there: `_booms`. Round that, what tears past him for as long as it pours, less and less)
    const x = l.x + o.dx * s1, z = l.z + o.dz * s1, k = 1 - clamp01((from - L * 0.4) / (0.6 * L));
    if (k > 0.05) shaves(F, x, l.y, z, o.dx, o.dz, 1.2 * k, F.clock);
    gusts(F, q.x, q.z, o.dx, o.dz, 7, F.clock, 0.4 + 0.6 * k);
    if (dt > 0) sparks(F, x, l.y, z, o.dx, o.dz, dt * 40 * k, 14);
  }
}
