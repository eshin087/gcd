// THE WAY ROUND (ADR-roam-whole-map): a boss following the hero anywhere on the map must find its way round what
// stands in it (the cathedral's walls, a colossus wedged between two pillars, a ring of spikes), which a steer
// straight at him never does. A grid over the walk edge's ground (`cell` m), its cells blocked where a collider
// (inflated by a boss's body, `pad` m) stands or past the ground's end; a breadth-first field of steps from the
// hero's cell, worked out again when he moves to another cell (at most every `every` s) or the colliders change.
// A boss asks `steer`: straight at him while he is near (`near` m) or nothing big (a collider of `big` m or more)
// stands on the line (an open arena: nothing changes; small things he slides round), else toward the farthest cell
// down the field it can see. Built by world.js on a set with a walk edge; no Math.random, no event.
//
//   nav.steer(x, z, tx, tz, out)   out.x / out.z: the unit way from (x, z) toward the hero at (tx, tz); returns
//                                  false (out untouched: steer straight) when the way is open or there is no field
//   nav.open(ax, az, bx, bz)       true if nothing big stands on the segment
//   nav.clear(ax, az, bx, bz)      true if the segment crosses no blocked cell

const NAV = Object.freeze({ cell: 1, pad: 0.75, every: 0.35, look: 14, near: 8, big: 0.9, linePad: 0.45 });
const INF = 0x3fffffff;

export class NavField {
  /** `world`: its `colliders` and `edge` (walk mode); `game` (optional): its clock. */
  constructor(world, game = null) {
    this.world = world;
    this.game = game;
    const E = world.edge, R = Math.ceil((E?.reach ?? 40) + 2);
    this.c = NAV.cell;
    this.n = Math.ceil((2 * R) / this.c);
    this.x0 = -R;
    this.z0 = -R;
    const N = this.n * this.n;
    this.block = new Uint8Array(N);
    // the ground's end (a walk edge never moves: worked out once)
    this.ground = new Uint8Array(N);
    for (let j = 0; j < this.n; j++) {
      const z = this.z0 + (j + 0.5) * this.c;
      for (let i = 0; i < this.n; i++) {
        const x = this.x0 + (i + 0.5) * this.c;
        this.ground[j * this.n + i] = E && Math.hypot(x, z) > E.heroAt(x, z) - NAV.pad ? 1 : 0;
      }
    }
    this.dist = new Int32Array(N).fill(INF);
    this.queue = new Int32Array(N);
    this._cv = -1;
    this._goal = -1;
    this._t = -Infinity;
  }

  _cell(x, z) {
    const i = Math.floor((x - this.x0) / this.c), j = Math.floor((z - this.z0) / this.c);
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? -1 : j * this.n + i;
  }

  /** Mark the cells a body cannot stand on: past the ground's end, or within a collider (+ pad). */
  _stamp() {
    const { block, n, c, x0, z0 } = this, P = NAV.pad;
    block.set(this.ground);
    for (const k of this.world.colliders.circles) {
      const r = k.r + P, i0 = Math.max(0, Math.floor((k.x - r - x0) / c)), i1 = Math.min(n - 1, Math.floor((k.x + r - x0) / c));
      const j0 = Math.max(0, Math.floor((k.z - r - z0) / c)), j1 = Math.min(n - 1, Math.floor((k.z + r - z0) / c));
      for (let j = j0; j <= j1; j++) {
        const z = z0 + (j + 0.5) * c;
        for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * c;
          if ((x - k.x) * (x - k.x) + (z - k.z) * (z - k.z) < r * r) block[j * n + i] = 1;
        }
      }
    }
  }

  /** The nearest open cell to (x, z) within two rings (a body pressed on a collider stands in its padding). */
  _near(x, z) {
    const at = this._cell(x, z);
    if (at < 0) return -1;
    if (!this.block[at]) return at;
    const n = this.n, i0 = at % n, j0 = (at / n) | 0;
    let best = -1, bd = Infinity;
    for (let dj = -2; dj <= 2; dj++) {
      for (let di = -2; di <= 2; di++) {
        const i = i0 + di, j = j0 + dj;
        if (i < 0 || j < 0 || i >= n || j >= n || this.block[j * n + i]) continue;
        const d = di * di + dj * dj;
        if (d < bd) {
          bd = d;
          best = j * n + i;
        }
      }
    }
    return best;
  }

  /** The steps from the hero's cell to every open cell (8 ways). */
  _field(goal) {
    const { block, dist, queue, n } = this;
    dist.fill(INF);
    let head = 0, tail = 0;
    dist[goal] = 0;
    queue[tail++] = goal;
    while (head < tail) {
      const k = queue[head++], i = k % n, j = (k / n) | 0, d = dist[k] + 1;
      for (let dj = -1; dj <= 1; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= n) continue;
        for (let di = -1; di <= 1; di++) {
          const ii = i + di;
          if ((!di && !dj) || ii < 0 || ii >= n) continue;
          const m = jj * n + ii;
          if (block[m] || dist[m] <= d) continue;
          // (a diagonal step only between two open sides: never through a corner)
          if (di && dj && (block[j * n + ii] || block[jj * n + i])) continue;
          dist[m] = d;
          queue[tail++] = m;
        }
      }
    }
  }

  /** The field is ready for a hero at (tx, tz) (worked out again when he changes cell or the colliders change,
   *  at most every NAV.every s). False when there is none. */
  _fresh(tx, tz) {
    const cv = this.world.colliders.version, now = this.game?.time ?? 0;
    const due = now - this._t >= NAV.every || this._goal < 0;
    let dirty = false;
    if (cv !== this._cv && due) {
      this._stamp();
      this._cv = cv;
      dirty = true;
    }
    const goal = this._near(tx, tz);
    if (goal < 0) return this._goal >= 0;
    if ((goal !== this._goal && due) || dirty) {
      this._field(goal);
      this._goal = goal;
      this._t = now;
    }
    return this._goal >= 0;
  }

  /** True if nothing big (a collider of at least NAV.big m: a wall, a colossus, a stall; not a lamp or a sign, which
   *  a body slides round) stands within NAV.linePad m of the segment a to b. */
  open(ax, az, bx, bz) {
    const abx = bx - ax, abz = bz - az, len2 = abx * abx + abz * abz || 1e-6, P = NAV.linePad;
    for (const k of this.world.colliders.circles) {
      if (k.r < NAV.big) continue;
      const t = Math.max(0, Math.min(1, ((k.x - ax) * abx + (k.z - az) * abz) / len2));
      const px = ax + abx * t - k.x, pz = az + abz * t - k.z, r = k.r + P;
      if (px * px + pz * pz < r * r) return false;
    }
    return true;
  }

  /** True if the segment a to b crosses no blocked cell (sampled every half cell). */
  clear(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), s = Math.max(1, Math.ceil(L / (this.c * 0.5)));
    for (let k = 1; k <= s; k++) {
      const t = k / s, m = this._cell(ax + (bx - ax) * t, az + (bz - az) * t);
      if (m >= 0 && this.block[m]) return false;
    }
    return true;
  }

  steer(x, z, tx, tz, out) {
    if (!Number.isFinite(x + z + tx + tz)) return false;
    // (near him, or an open line: straight at him, as in any arena)
    if (Math.hypot(tx - x, tz - z) < NAV.near || this.open(x, z, tx, tz)) return false;
    if (!this._fresh(tx, tz)) return false;
    let k = this._near(x, z);
    if (k < 0 || this.dist[k] >= INF) return false;
    const { n, c, x0, z0, dist } = this;
    // down the field, as far as he can see from where he stands
    let tgt = k;
    for (let s = 0; s < NAV.look && dist[k] > 0; s++) {
      const i = k % n, j = (k / n) | 0;
      let nk = -1, nd = dist[k];
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if ((!di && !dj) || ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
          const m = jj * n + ii;
          if (dist[m] < nd) {
            nd = dist[m];
            nk = m;
          }
        }
      }
      if (nk < 0) break;
      k = nk;
      const cx = x0 + ((k % n) + 0.5) * c, cz = z0 + (((k / n) | 0) + 0.5) * c;
      if (s < 2 || this.clear(x, z, cx, cz)) tgt = k;
    }
    const gx = x0 + ((tgt % n) + 0.5) * c, gz = z0 + (((tgt / n) | 0) + 0.5) * c, l = Math.hypot(gx - x, gz - z);
    if (!(l > 1e-3)) return false;
    out.x = (gx - x) / l;
    out.z = (gz - z) / l;
    return true;
  }
}
