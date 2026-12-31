// Every shot of the boss in the air, in one shape (ADR-shot-cut), so the blade's rules know nothing of who
// threw it: { kind (tuning.js SHOT_KINDS), x, y, z, dx, dz (its way, unit), speed, r, size, red, huge, eta (s to
// the hero's body; Infinity: it will not reach him), along (m from him along its way), low (s till a falling one
// is down where a blade is), ref, src }. Read each step, in a pool.
//   due(h, m)             s until a blade that reaches `m` ahead of him can have it
//   thrown()              the straight shot his hand is about to let go, as one of these (`wait`: s till it does)
//   nudge(h, dx, dy, dz)  moves the real one a little: the last of its way bends to where the blade will be
//   slim(h, r)            and a broad one is `r` m round to him till then: it cannot touch him before the blade is there
//   take(h)               puts the real one out (no burst, no hit: the pieces carry on, pieces.js)
//   turn(h)               turns the real one round: it stays the boss's own shot, moved and drawn by the code that
//                         always did (its `sent` mark: it can hurt nobody of his choosing any more), and from then on
//   steer(src, ref, ...)  says which way it goes, each step
//   at(src, ref, out)     where it is; null once it is out
//
// Who throws what, and how each is read, moved and put out: sources/ (`src` names the one it came from). A new boss's
// shots: a reader there, and its row in BY. His beams are not here: they ask the blade themselves (ShotCut.meetBeam).
import { SHOT_KINDS } from './tuning.js';
import { AscShots } from './sources/ascendant.js';
import { Crescents, Stones, ThrownSword } from './sources/duelist.js';
import { HaulerShots, SaintBolts } from './sources/machines.js';
import { Wreckage } from './sources/pieces.js';
import { FoxPearls, WujiCast } from './sources/spells.js';
import { WyrmBullets, WyrmShells } from './sources/wyrm.js';

const MAX = 96;
const CHEST = 1.4; // m up: where a falling one lands on him
const HIGH = 2.6; // m up: from here down the blade can have it
const OUT = 3.7; // m up: ... and a long blade, if it is well out in front of him yet

/** The readers of each level's boss (none: he throws nothing a sword can answer). */
const BY = {
  cinderwood: (L) => [new WyrmBullets(L, 'bullet'), new WyrmShells(L, 'shell')],
  ring: (L) => [new AscShots(L, 'asc')],
  ash: (L) => [new Crescents(L, 'qi'), new Wreckage(L, 'piece')],
  starless: (L) => [new Crescents(L, 'qi'), new Stones(L, 'stone'), new ThrownSword(L, 'sword')],
  fox: (L) => [new FoxPearls(L, 'pearl')],
  code: (L) => [new AscShots(L, 'asc', true), new Stones(L, 'stone')],
  city: (L) => [new Wreckage(L, 'piece')],
  veil: (L) => [new Wreckage(L, 'piece'), new WujiCast(L, 'cast')],
  foundry: (L) => [new Wreckage(L, 'piece'), new SaintBolts(L, 'bolt')],
  interchange: (L) => [new HaulerShots(L, 'gun')],
};

/** The beam that a beat lets out, if the blade can meet it: 'great' | 'small' | null. (Tian Lei; Bai Wuji's Null; the Fox's Howl; the False Saint's core and palm;
 *  Halcyon's stare.) */
const beamOf = (D) => (!D ? null : D.beam ? (D.beam.kind === 'great' ? 'great' : 'small') : D.wjNull || D.verdict === 'beam' || D.fsCannon?.kind === 'core' ? 'great'
  : D.fsCannon?.kind === 'palm' || D.halGlare === 'stare' ? 'small' : null);

export class ShotList {
  constructor(game) {
    this.game = game;
    this.n = 0;
    this.great = false;
    this.list = Array.from({ length: MAX }, () => ({ kind: 'blast', x: 0, y: 0, z: 0, dx: 0, dz: 1, speed: 0, r: 0.5, wide: 0, red: false, huge: false, size: 1, eta: Infinity, along: 0, ref: null, src: '', gone: false, g: 0, low: 0, out: 0, vy: 0, wait: 0, till: NaN, tx: 0, tz: 0, near: 0, of: null }));
    this._next = { ...this.list[0] };
    this.sources = [];
    this.by = {};
    this._of = undefined;
  }

  /** The readers for the level that is up (it is known before the boss is). */
  _who() {
    const id = this.game.level?.id;
    if (this._of === id) return this.sources;
    this._of = id;
    // (a test's boss with no level of its own: by what he has)
    const d = this.game.dragon;
    this.sources = (BY[id] ?? (d?.ki ? BY.ring : d?.bullets ? BY.cinderwood : () => []))(this);
    this.by = {};
    for (const q of this.sources) this.by[q.src] = q;
    return this.sources;
  }

  /** The shot his hand is about to let go: read off his windup, so that a swing which goes out to a fast one may be begun
   *  before it is in the air, as a player who reads him does. Null: none (or none that flies straight from his hand). */
  thrown() {
    const d = this.game.dragon, p = this.game.player;
    if (!d || !p || !(d.mode === 'act' && d.brain?.act?.beats) && !d.move) return null;
    for (const q of this._who()) {
      const h = q.thrown(d);
      if (h) return h;
    }
    return null;
  }

  /** ... in this shape: `wait` s till it is let go, at `speed`, `r` m round, straight at him from the hand of `d`. */
  next(d, wait, speed, r, size) {
    const h = this._next, p = this.game.player, q = p.position, dx = q.x - d.position.x, dz = q.z - d.position.z, l = Math.hypot(dx, dz) || 1;
    h.size = size;
    h.speed = speed;
    h.r = r;
    h.dx = dx / l;
    h.dz = dz / l;
    // (his palm is some 0.55 m out as it leaves it, and it takes its first step on the next)
    h.x = d.position.x + h.dx * 0.55;
    h.y = 1.15;
    h.z = d.position.z + h.dz * 0.55;
    h.along = Math.max(0, l - 0.55);
    h.wait = wait;
    h.eta = h.wait + Math.max(0, h.along - h.r - (p.radius ?? 0.45)) / h.speed;
    return h;
  }

  /** s until the head of a beam he is about to let out is on the hero; Infinity: none is coming. `great`: it is his ultimate. */
  beamDue() {
    const d = this.game.dragon, a = d?.brain?.act;
    if (!a?.beats || d.mode !== 'act') return Infinity;
    for (const b of a.beats) {
      const kind = b.feint ? null : beamOf(b.def);
      if (!kind) continue;
      const t = b.impact - a.t + 0.02;
      if (t <= -0.05) continue;
      this.great = kind === 'great';
      return Math.max(0, t);
    }
    return Infinity;
  }

  /** Read them all; the count. `aim`: the one he is swinging at (its own record): it is on its way to his blade, so by its own arc a
   *  falling one would come down short of him, and it is still coming. */
  collect(aim = null) {
    this.n = 0;
    const d = this.game.dragon, p = this.game.player?.position;
    if (!d || !p) return 0;
    for (const q of this._who()) q.read(d);
    const pr = this.game.player.radius ?? 0.45;
    for (let i = 0; i < this.n; i++) {
      const h = this.list[i], down = (y) => (h.y <= y && h.vy <= 0 ? 0 : (h.vy + Math.sqrt(Math.max(0, h.vy * h.vy + 2 * h.g * (h.y - y)))) / h.g);
      if (h.till === h.till) {
        // (one that has a place to come down at, and a time: is he there?)
        const lx = h.tx - p.x, lz = h.tz - p.z, R = h.near + pr;
        h.along = (p.x - h.x) * h.dx + (p.z - h.z) * h.dz;
        h.eta = h.till < Infinity && (lx * lx + lz * lz < R * R || (aim && h.ref === aim)) ? h.till : Infinity;
        h.low = h.g > 0 ? down(HIGH) : 0;
        h.out = h.g > 0 ? down(OUT) : 0;
        continue;
      }
      if (h.g > 0) {
        // (lobbed: s until it is down at his chest, if that is where he stands)
        const t = (h.vy + Math.sqrt(Math.max(0, h.vy * h.vy + 2 * h.g * (h.y - CHEST)))) / h.g;
        const lx = h.x + h.dx * h.speed * t - p.x, lz = h.z + h.dz * h.speed * t - p.z, R = h.r + pr + 0.5;
        h.eta = t > 0 && (lx * lx + lz * lz < R * R || (aim && h.ref === aim)) ? t : Infinity;
        h.along = t * Math.max(4, h.speed);
        // (close in it drops from almost overhead: near enough long before it is low enough)
        h.low = down(HIGH);
        h.out = down(OUT);
        continue;
      }
      const rx = p.x - h.x, rz = p.z - h.z, along = rx * h.dx + rz * h.dz, across = Math.abs(rz * h.dx - rx * h.dz);
      h.along = along;
      h.eta = across > Math.max(h.r, h.wide) + pr + 0.3 || along < -h.r || !(h.speed > 0.5) ? Infinity : Math.max(0, along - h.r - pr) / h.speed;
    }
    return this.n;
  }

  due(h, m) {
    const v = Math.max(1, h.speed);
    return h.g > 0 ? Math.max(h.eta - m / v, this.low(h, m)) : h.wait + (h.along - m - (h.huge ? 0.8 : 0)) / v;
  }

  /** s until a falling one is down where a blade that reaches `m` can have it. */
  low(h, m) {
    if (!(h.g > 0)) return 0;
    return m > 2.3 && h.along - h.out * Math.max(1, h.speed) > 0.75 * m ? h.out : h.low;
  }

  /** One of them, by its reader (sources/). Its record; null: no room for it, or it is nowhere. */
  put(kind, ref, src, x, y, z, dx, dz, speed, r, red, huge, g = 0, vy = 0, size = 1) {
    if (this.n >= MAX || !Number.isFinite(x + y + z + dx + dz + speed)) return null;
    const h = this.list[this.n++];
    h.kind = SHOT_KINDS[kind] ? kind : 'blast';
    h.ref = ref;
    h.src = src;
    h.x = x;
    h.y = y;
    h.z = z;
    h.dx = dx;
    h.dz = dz;
    h.speed = speed;
    h.r = r;
    h.wide = 0;
    h.red = red;
    h.huge = huge;
    h.gone = false;
    h.g = g;
    h.low = 0;
    h.vy = vy;
    h.size = size;
    h.till = NaN;
    h.of = null;
    return h;
  }

  /** Is it a blade of his, that no cut goes through? */
  solid(h) {
    return this.by[h.src].solid;
  }

  /** The real shot, moved (dx, dy, dz) m; it flies on from there. */
  nudge(h, dx, dy, dz) {
    if (!h.gone && Number.isFinite(dx + dy + dz)) this.by[h.src].nudge(h, dx, dy, dz);
  }

  /** A broad one on its way to a blade that will be there in time. -> its record (its `slim` back to 0: as broad as ever);
   *  null: it is no broader than that. */
  slim(h, r) {
    return h.gone ? null : this.by[h.src].slim(h, r);
  }

  /** The real shot, out of the air. */
  take(h) {
    if (h.gone) return;
    h.gone = true;
    this.by[h.src].take(h);
  }

  /** The real shot, struck back: from now on it goes where `steer` says. Its own record. */
  turn(h) {
    if (h.gone) return null;
    h.gone = true;
    return this.by[h.src].turn(h);
  }

  /** Where a turned one is now, into `o`; null: it is gone (it broke on something, or the air was cleared). */
  at(src, s, o) {
    if (!s?.alive || !s.sent) return null;
    const q = this.by[src]?.at(s, o);
    return q && Number.isFinite(o.x + o.y + o.z) ? o : null;
  }

  /** Put where the blade has it. */
  place(src, s, x, y, z) {
    this.by[src].put(s, x, y, z);
  }

  /** On its way (vx, vy, vz) unit at `speed` m/s, for the step about to be taken (his own code takes it). */
  steer(src, s, vx, vy, vz, speed, dt) {
    this.by[src].steer(s, vx, vy, vz, speed, dt);
  }

  /** A turned one, drawn by us, if its own code has let go of it (sources/source.js `Carried`). */
  draw(src, s, dt) {
    this.by[src]?.draw?.(s, dt);
  }

  /** A turned one, put out. */
  drop(src, s) {
    if (s) this.by[src]?.drop(s);
  }
}
