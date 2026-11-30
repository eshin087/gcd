// Static circle colliders on the XZ plane (stones, trunks, bonfire) + circular arena bounds.
// Backed by a CSR 2D spatial grid rebuilt only when `version` changes (ADR-317): resolve() checks
// only nearby cells and sorts candidate indices ascending so push order is bitwise identical to a
// linear scan. Zero per-query allocation.
const CELL = 8;
const MAX_DIM = 64;

export class Colliders {
  constructor() {
    this.circles = [];
    /** Counts every change of the set (a breakable going, the reset): what bakes the circles (the minimap) re-bakes on it. */
    this.version = 0;
    this._gridV = -1;
    this._gridN = -1;
    this._minX = 0;
    this._minZ = 0;
    this._cols = 0;
    this._rows = 0;
    this._cell = CELL;
    this._start = null;
    this._idx = null;
    this._seen = new Uint32Array(0);
    this._stamp = 0;
    this._cand = new Int32Array(64);
  }

  add(x, z, r, tag = 'static') {
    const c = { x, z, r, tag };
    this.circles.push(c);
    this.version++;
    return c;
  }

  /** Take a circle out (a breakable that fell: world/destructibles.js). True if it was in. */
  remove(c) {
    const i = this.circles.indexOf(c);
    if (i < 0) return false;
    this.circles.splice(i, 1);
    this.version++;
    return true;
  }

  /** Put a removed circle back (the fight's reset). No duplicate. */
  restore(c) {
    if (c && !this.circles.includes(c)) {
      this.circles.push(c);
      this.version++;
    }
    return c;
  }

  _ensureGrid() {
    const C = this.circles, n = C.length;
    if (this._gridV === this.version && this._gridN === n) return;
    this._gridV = this.version;
    this._gridN = n;
    if (n <= 8) {
      this._cols = 0;
      this._rows = 0;
      return;
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const c = C[i], r = c.r > 0 ? c.r : 0;
      if (c.x - r < x0) x0 = c.x - r;
      if (c.x + r > x1) x1 = c.x + r;
      if (c.z - r < z0) z0 = c.z - r;
      if (c.z + r > z1) z1 = c.z + r;
    }
    if (!Number.isFinite(x0 + x1 + z0 + z1)) {
      this._cols = 0;
      this._rows = 0;
      return;
    }
    const spanX = Math.max(1, x1 - x0), spanZ = Math.max(1, z1 - z0);
    const cell = Math.max(CELL, spanX / MAX_DIM, spanZ / MAX_DIM);
    const cols = Math.max(1, Math.min(MAX_DIM, Math.ceil(spanX / cell) + 1));
    const rows = Math.max(1, Math.min(MAX_DIM, Math.ceil(spanZ / cell) + 1));
    const cells = cols * rows;
    if (!this._start || this._start.length !== cells + 1) this._start = new Int32Array(cells + 1);
    else this._start.fill(0);
    const start = this._start, inv = 1 / cell;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const c = C[i], r = c.r > 0 ? c.r : 0;
      const gx0 = Math.max(0, Math.min(cols - 1, Math.floor((c.x - r - x0) * inv)));
      const gx1 = Math.max(0, Math.min(cols - 1, Math.floor((c.x + r - x0) * inv)));
      const gz0 = Math.max(0, Math.min(rows - 1, Math.floor((c.z - r - z0) * inv)));
      const gz1 = Math.max(0, Math.min(rows - 1, Math.floor((c.z + r - z0) * inv)));
      for (let gz = gz0; gz <= gz1; gz++) {
        const row = gz * cols;
        for (let gx = gx0; gx <= gx1; gx++) {
          start[row + gx + 1]++;
          total++;
        }
      }
    }
    for (let k = 0; k < cells; k++) start[k + 1] += start[k];
    if (!this._idx || this._idx.length < total) this._idx = new Int32Array(Math.max(64, total));
    const idx = this._idx;
    if (!this._fill || this._fill.length !== cells) this._fill = new Int32Array(cells);
    const fill = this._fill;
    fill.set(start.subarray(0, cells));
    for (let i = 0; i < n; i++) {
      const c = C[i], r = c.r > 0 ? c.r : 0;
      const gx0 = Math.max(0, Math.min(cols - 1, Math.floor((c.x - r - x0) * inv)));
      const gx1 = Math.max(0, Math.min(cols - 1, Math.floor((c.x + r - x0) * inv)));
      const gz0 = Math.max(0, Math.min(rows - 1, Math.floor((c.z - r - z0) * inv)));
      const gz1 = Math.max(0, Math.min(rows - 1, Math.floor((c.z + r - z0) * inv)));
      for (let gz = gz0; gz <= gz1; gz++) {
        const row = gz * cols;
        for (let gx = gx0; gx <= gx1; gx++) idx[fill[row + gx]++] = i;
      }
    }
    if (this._seen.length < n) {
      this._seen = new Uint32Array(n);
      this._stamp = 0;
    }
    this._minX = x0;
    this._minZ = z0;
    this._cols = cols;
    this._rows = rows;
    this._cell = cell;
  }

  _gatherBox(x, z, r) {
    const cols = this._cols, rows = this._rows, inv = 1 / this._cell;
    const gx0 = Math.floor((x - r - this._minX) * inv);
    const gx1 = Math.floor((x + r - this._minX) * inv);
    const gz0 = Math.floor((z - r - this._minZ) * inv);
    const gz1 = Math.floor((z + r - this._minZ) * inv);
    if (gx1 < 0 || gz1 < 0 || gx0 >= cols || gz0 >= rows) return 0;
    const x0 = gx0 < 0 ? 0 : gx0, x1 = gx1 >= cols ? cols - 1 : gx1;
    const z0 = gz0 < 0 ? 0 : gz0, z1 = gz1 >= rows ? rows - 1 : gz1;
    let stamp = ++this._stamp;
    if (stamp === 0) {
      this._seen.fill(0);
      stamp = this._stamp = 1;
    }
    const start = this._start, idx = this._idx, seen = this._seen;
    let cand = this._cand, cn = 0;
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * cols;
      for (let gx = x0; gx <= x1; gx++) {
        const cell = row + gx;
        for (let p = start[cell], e = start[cell + 1]; p < e; p++) {
          const i = idx[p];
          if (seen[i] === stamp) continue;
          seen[i] = stamp;
          if (cn >= cand.length) {
            const next = new Int32Array(cand.length * 2);
            next.set(cand);
            this._cand = cand = next;
          }
          cand[cn++] = i;
        }
      }
    }
    // Preserve exact ascending circle index order for deterministic multi-circle pushes
    for (let i = 1; i < cn; i++) {
      const v = cand[i];
      let j = i - 1;
      while (j >= 0 && cand[j] > v) {
        cand[j + 1] = cand[j];
        j--;
      }
      cand[j + 1] = v;
    }
    return cn;
  }

  /** True if (x, z) lies inside any collider scaled by `scale` (used by litter._inside). */
  contains(x, z, scale = 1) {
    const C = this.circles;
    this._ensureGrid();
    if (!this._cols || scale > 1) {
      for (let i = 0; i < C.length; i++) {
        const c = C[i], dx = x - c.x, dz = z - c.z, r = c.r * scale;
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    }
    const cols = this._cols, rows = this._rows, inv = 1 / this._cell;
    const gx = Math.floor((x - this._minX) * inv), gz = Math.floor((z - this._minZ) * inv);
    if (gx < 0 || gz < 0 || gx >= cols || gz >= rows) return false;
    const cell = gz * cols + gx, start = this._start, idx = this._idx;
    for (let p = start[cell], e = start[cell + 1]; p < e; p++) {
      const c = C[idx[p]], dx = x - c.x, dz = z - c.z, r = c.r * scale;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  /**
   * Push a moving circle (pos.x/pos.z, radius) out of all colliders and keep it within `bound`
   * (radius around the origin). Mutates pos. Returns true if any correction happened. `soft`: pass
   * through the circles marked `soft` (the trunks and stumps of breakable wood: the wyrm's body
   * ploughs through them and fells them instead of being turned; world/destructibles.js marks them).
   */
  resolve(pos, radius, bound = Infinity, soft = false) {
    let hit = false;
    const C = this.circles;
    this._ensureGrid();
    if (!this._cols) {
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < C.length; i++) {
          const c = C[i];
          if (soft && c.soft) continue;
          const dx = pos.x - c.x, dz = pos.z - c.z;
          const min = radius + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 1e-4;
            const push = min - d;
            pos.x += (dx / d) * push;
            pos.z += (dz / d) * push;
            hit = true;
          }
        }
      }
    } else {
      // Pad the query box so any push within an iteration still sees every later-index circle
      // that the shifted position could overlap (bitwise identical to linear scan).
      const pad = Math.max(4, radius);
      for (let iter = 0; iter < 2; iter++) {
        const ox = pos.x, oz = pos.z;
        const cn = this._gatherBox(ox, oz, radius + pad);
        const cand = this._cand;
        for (let k = 0; k < cn; k++) {
          const ci = cand[k];
          const c = C[ci];
          if (soft && c.soft) continue;
          const dx = pos.x - c.x, dz = pos.z - c.z;
          const min = radius + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 1e-4;
            const push = min - d;
            pos.x += (dx / d) * push;
            pos.z += (dz / d) * push;
            hit = true;
            if (Math.abs(pos.x - ox) > pad || Math.abs(pos.z - oz) > pad) {
              for (let i = ci + 1; i < C.length; i++) {
                const c2 = C[i];
                if (soft && c2.soft) continue;
                const dx2 = pos.x - c2.x, dz2 = pos.z - c2.z;
                const min2 = radius + c2.r;
                const d22 = dx2 * dx2 + dz2 * dz2;
                if (d22 < min2 * min2) {
                  const d2s = Math.sqrt(d22) || 1e-4;
                  const push2 = min2 - d2s;
                  pos.x += (dx2 / d2s) * push2;
                  pos.z += (dz2 / d2s) * push2;
                }
              }
              break;
            }
          }
        }
      }
    }
    if (bound !== Infinity) {
      const d = Math.hypot(pos.x, pos.z);
      const max = bound - radius;
      if (d > max) {
        pos.x *= max / d;
        pos.z *= max / d;
        hit = true;
      }
    }
    return hit;
  }

  /** True if the segment (ax,az)->(bx,bz) passes through a collider of at least minR. */
  blocked(ax, az, bx, bz, minR = 0.5) {
    const abx = bx - ax, abz = bz - az;
    const len2 = abx * abx + abz * abz || 1e-6;
    for (const c of this.circles) {
      if (c.r < minR) continue;
      const t = Math.max(0, Math.min(1, ((c.x - ax) * abx + (c.z - az) * abz) / len2));
      const px = ax + abx * t - c.x, pz = az + abz * t - c.z;
      if (px * px + pz * pz < c.r * c.r) return true;
    }
    return false;
  }
}
