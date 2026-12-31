// WHOSE SHOTS (ADR-shot-cut): one reader for each way a boss has of throwing something, all of one shape, so the list
// (shots.js) and the blade's rules know nothing of who threw it.
//   read(d)                  every one of them in the air: `L.put(...)` each
//   thrown(d)                the fast one his hand is about to let go (`L.next(...)`); null: none
//   nudge(h, dx, dy, dz)     moves the real one a little
//   slim(h, r)               a broad one, `r` m round to him from now; its record, or null
//   take(h)                  puts the real one out (no burst, no hit)
//   turn(h)                  turns the real one round; the record that flies home from now on: { alive, sent, ... }
//   at(s, o)                 where that is (null: it is gone), put(s, x, y, z), steer(s, vx, vy, vz, speed, dt)
//   drop(s, home)            ... put out; `home`: it got there
//   draw(s, dt)              ... drawn, if nothing of the boss's own does that any more
// `solid`: it cannot be cut in two (a blade of his: a light knocks it out of its way, and home).

export const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class Source {
  constructor(list, src) {
    this.L = list;
    this.game = list.game;
    this.src = src;
    this.solid = false;
  }

  thrown() {
    return null;
  }

  slim() {
    return null;
  }

  nudge(h, dx, dy, dz) {
    const s = h.ref;
    h.x = s.x += dx;
    h.y = s.y += dy;
    h.z = s.z += dz;
  }

  take(h) {
    h.ref.alive = false;
  }

  at(s, o) {
    o.x = s.x;
    o.y = s.y;
    o.z = s.z;
    return o;
  }

  put(s, x, y, z) {
    s.x = x;
    s.y = y;
    s.z = z;
  }

  drop(s) {
    s.alive = s.sent = false;
  }
}

/** Those that fly by a clock of their own (from there to here in so many seconds): struck back, the shot is carried on by
 *  this, and drawn by the hand that drew it (`draw`). A source gives `out(h)`: the real one, out of his hands. */
export class Carried extends Source {
  constructor(list, src) {
    super(list, src);
    this.pool = Array.from({ length: 12 }, () => ({ alive: false, sent: false, mute: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 1, speed: 0, age: 0, seed: 0, size: 1, kind: '', attack: '', of: null }));
  }

  out() {}

  take(h) {
    this.out(h);
  }

  turn(h) {
    const s = this.pool.find((q) => !q.alive) ?? this.pool[0];
    s.alive = s.sent = true;
    s.x = h.x;
    s.y = h.y;
    s.z = h.z;
    s.vx = -h.dx;
    s.vy = 0;
    s.vz = -h.dz;
    s.speed = s.age = 0;
    s.size = h.size;
    s.kind = h.kind;
    s.attack = h.ref?.attack ?? '';
    s.of = null;
    this.out(h, s);
    return s;
  }

  steer(s, vx, vy, vz, speed, dt) {
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.speed = speed;
    s.age += dt;
    s.x += vx * speed * dt;
    s.y += vy * speed * dt;
    s.z += vz * speed * dt;
  }
}
