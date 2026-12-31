// Pieces of the world, thrown at him: the Ash Disciple's kicked lantern and flagstones, Halcyon's cars and his statue's
// arm, Bai Wuji's wreckage, the False Saint's relics and gas tanks. All four carry and throw them by the same code
// (world/destructibles.js `throwTo`) and keep a record of each in the air: { live, piece, tell, attack, dx, dz, h }.
// The piece itself is what goes back: it is the world's own, flown by the world, and this only says where to.
import { BREAK } from '../../../world/breakTuning.js';
import { STATE } from '../../../world/destructibles.js';
import { TELL } from '../../rules.js';
import { Source, fin } from './source.js';

const NONE = [], BREAK_G = BREAK.thrown.gravity;

export class Wreckage extends Source {
  constructor(list, src) {
    super(list, src);
    this.pool = Array.from({ length: 8 }, () => ({ alive: false, sent: false, b: null, half: 0.5, attack: '' }));
    this._c = { x: 0, y: 0, z: 0 };
    this.fuse = { at: Infinity, x: 0, z: 0 }; // (a car cut in two: its halves are past him when they go up)
  }

  get W() {
    return this.game.world?.destructibles;
  }

  /** Where the middle of it is: it turns end over end about its foot. */
  middle(b, o) {
    const m = 0.5 * fin(b.h, 1), s = Math.sin(fin(b.ang)), c = Math.cos(fin(b.ang));
    o.x = b.px + fin(b.dx) * s * m;
    o.y = fin(b.y0) + b.py + c * m;
    o.z = b.pz + fin(b.dz) * s * m;
    return o;
  }

  read(d) {
    const f = this.fuse;
    if (this.game.time >= f.at) {
      f.at = Infinity;
      this._boom(f.x, f.z);
    }
    const T = d.terrain ?? d.parts?.terrain;
    if (!T) return;
    if (T.shot) this._one(d, T.shot);
    for (const R of T.kicks ?? T.fly ?? NONE) this._one(d, R);
  }

  _one(d, R) {
    const b = R.piece;
    if (!R.live || !b || b.state !== STATE.FLYING || R.quiet) return;
    const o = this.middle(b, this._c), v = Math.hypot(b.vx, b.vz) || 1e-3, r = Math.min(1.5, 0.5 * Math.max(fin(b.h, 1), 2 * fin(b.r, 0.5)));
    const h = this.L.put('chunk', R, this.src, o.x, o.y, o.z, b.vx / v, b.vz / v, v, r, R.tell === TELL.RED, false, BREAK_G, b.vy, Math.min(1.9, Math.max(0.75, r / 0.55)));
    if (!h) return;
    h.till = Math.max(0, b.T - b.t);
    h.tx = b.tx;
    h.tz = b.tz;
    h.near = (R.burst > 0 ? R.burst : fin(R.hit, 1.3)) + 0.3;
    h.of = b;
  }

  nudge(h, dx, dy, dz) {
    const b = h.of;
    b.px += dx;
    b.py += dy;
    b.pz += dz;
    b.tx += dx;
    b.tz += dz;
    h.x += dx;
    h.y += dy;
    h.z += dz;
  }

  /** His no longer: he has no more to do with where it comes down. */
  _free(R) {
    const b = R.piece;
    R.live = false;
    R.h?.cancel?.();
    R.h = null;
    R.piece = null;
    b.onLand = null;
    b.by = 'player';
    return b;
  }

  take(h) {
    const f = this.fuse;
    this._gone(this._free(h.ref), h.dx, h.dz, 5);
    if (h.ref.kind !== 'tank' && !h.ref.car) return;
    f.at = this.game.time + 0.2;
    f.x = h.x + h.dx * 5;
    f.z = h.z + h.dz * 5;
  }

  /** Out of the world: a few crumbs of it only (its halves are drawn: pieces.js); struck home, all of it. */
  _gone(b, dx, dz, crumbs) {
    const W = this.W, had = W._debris;
    if (Number.isFinite(crumbs)) W._debris = Math.min(had, crumbs);
    W._crumble(b, dx, dz, false);
    if (Number.isFinite(crumbs)) W._debris = Math.max(0, had - crumbs);
    b.state = STATE.GONE;
    W.stateVersion++;
  }

  /** (a car, a tank of gas: it goes up, and not in the face of who cut it) */
  _boom(x, z) {
    this.game.world?.forest?.boom?.(x, z, 'cut');
  }

  turn(h) {
    const s = this.pool.find((q) => !q.alive) ?? this.pool[0], b = this._free(h.ref);
    s.alive = s.sent = true;
    s.b = b;
    s.boom = h.ref.kind === 'tank' || !!h.ref.car;
    s.attack = h.ref.attack ?? '';
    s.size = h.size;
    b.t = 0;
    b.T = 99;
    b.vx = b.vy = b.vz = 0;
    return s;
  }

  at(s, o) {
    return s.b?.state === STATE.FLYING ? this.middle(s.b, o) : null;
  }

  put(s, x, y, z) {
    const b = s.b, o = this.middle(b, this._c);
    b.px += x - o.x;
    b.py += y - o.y;
    b.pz += z - o.z;
  }

  steer(s, vx, vy, vz, speed, dt) {
    const b = s.b, l = Math.hypot(vx, vz) || 1;
    b.t = 0;
    b.vx = vx * speed;
    b.vz = vz * speed;
    b.vy = vy * speed + BREAK_G * dt; // (its own fall, taken out of the step about to be made)
    b.dx = vx / l;
    b.dz = vz / l;
    b.tx = b.px;
    b.tz = b.pz;
  }

  drop(s) {
    const b = s.b;
    s.alive = s.sent = false;
    s.b = null;
    if (b?.state !== STATE.FLYING) return;
    const o = this.middle(b, this._c);
    this._gone(b, fin(b.dx), fin(b.dz));
    if (s.boom) this._boom(o.x, o.z);
  }
}
