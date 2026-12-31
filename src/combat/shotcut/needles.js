// Needles of light (ADR-shot-cut): thin straight lines that fly, each as long as it is fast, its tail never further back than
// where it came from (`one`, `sheaf`); or that shoot out and stand there a moment (`spike`). `C`: { hot: as it is born, lit, deep: as it goes, glow } (linear rgb).
export class Needles {
  constructor(pen, n, C) {
    this.pen = pen;
    this.C = C;
    this.a = Array.from({ length: n }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, T: 0.3, w: 0.05, drag: 4, g: 0, L: 0, still: false }));
  }

  clear() {
    for (const s of this.a) s.on = false;
  }

  get busy() {
    return this.a.some((s) => s.on);
  }

  /** One, from (x, y, z) at (vx, vy, vz) m/s, for `T` s, `w` m thick; `drag` 1/s, `g` m/s². */
  one(x, y, z, vx, vy, vz, T, w, drag, g) {
    const s = (this._last = this.a.find((q) => !q.on));
    if (!s) return;
    s.on = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.T = T;
    s.w = w;
    s.drag = drag;
    s.g = g;
    s.t = s.L = 0;
    s.still = false;
  }

  /** One that shoots out to `L` m from (x, y, z) along (ux, uy, uz) unit in three or four pictures and stands there; then its
   *  tail runs up after its head: gone in `T` s. */
  spike(x, y, z, ux, uy, uz, L, T, w) {
    this.one(x, y, z, ux, uy, uz, T, w, 0, 0);
    const s = this._last;
    if (!s) return;
    s.L = L;
    s.still = true;
  }

  /** All at once, as from a gun: `n` of them of every length and speed along (dx, dz), most of them straight on; `at(out)`:
   *  where the next comes from. `k`: how hard. */
  sheaf(at, dx, dz, n, k) {
    const P = this.pen, o = (this._o ??= { x: 0, y: 0, z: 0 });
    for (let i = 0; i < n; i++) {
      // (thick in the middle, thin at the sides: two draws, not one; all of them well ahead of it at once)
      const a = (P.rand(-1, 1) + P.rand(-1, 1)) * 0.4, c = Math.cos(a), s = Math.sin(a), sp = P.rand(24, 66) * (0.65 + 0.45 * k) * (1 - 0.75 * Math.abs(a)), side = 0.45 * a + P.rand(-0.2, 0.2), out = P.rand(0.1, 0.65);
      at(o);
      this.one(o.x + (dx * c - dz * s) * out - dz * side, o.y, o.z + (dz * c + dx * s) * out + dx * side, (dx * c - dz * s) * sp, P.rand(0, 5), (dz * c + dx * s) * sp, P.rand(0.2, 0.55) * (0.8 + 0.4 * k), P.rand(0.035, 0.075), P.rand(6, 9), -11);
    }
  }

  /** `balls`: the body they come out of, if it is one they would be lost in (a wyrm's hurt spheres; ink.js `clear`). `from`: where
   *  the back they shot out of is now: none that stands reaches behind that. */
  draw(dt, balls = null, from = null) {
    // (what stands in his back goes with him)
    const R = (this._root ??= { x: NaN, y: 0, z: 0 }), near = !!from && Number.isFinite(R.x), gx = near ? from.x - R.x : 0, gy = near ? from.y - R.y : 0, gz = near ? from.z - R.z : 0;
    R.x = from ? from.x : NaN;
    if (from) {
      R.y = from.y;
      R.z = from.z;
    }
    for (const s of this.a) {
      if (!s.on) continue;
      if (s.still) {
        s.x += gx;
        s.y += gy;
        s.z += gz;
      }
      const u = s.t / s.T;
      s.t += dt;
      if (u >= 1) {
        s.on = false;
        continue;
      }
      if (s.still) {
        const b = s.L * (1 - (1 - Math.min(1, s.t / 0.055)) ** 3), r = Math.max(0, (u - 0.38) / 0.62);
        let a = b * r ** 1.7;
        if (from) a = Math.max(a, (from.x - s.x) * s.vx + (from.y - s.y) * s.vy + (from.z - s.z) * s.vz);
        if (b - a > 0.12) this._lay(s.x + s.vx * a, s.y + s.vy * a, s.z + s.vz * a, s.x + s.vx * b, s.y + s.vy * b, s.z + s.vz * b, s.w * (1 - 0.5 * r), 1 - 0.5 * r * r, s.t < 0.06, r < 0.5, balls, r < 0.12);
        continue;
      }
      const q = Math.exp(-s.drag * dt);
      s.vx *= q;
      s.vz *= q;
      s.vy = s.vy * q + s.g * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.12, s.y + s.vy * dt);
      s.z += s.vz * dt;
      const v = Math.hypot(s.vx, s.vy, s.vz) || 1;
      s.L += v * dt;
      const l = Math.min(s.L, 0.14 + 0.055 * v) / v, young = s.t < 0.035;
      this._lay(s.x - s.vx * l, s.y - s.vy * l, s.z - s.vz * l, s.x, s.y, s.z, s.w * (1 - 0.5 * u), 1 - 0.5 * u * u, young, u < 0.65, balls);
    }
  }

  /** One line of it, tail to head; `foot`: it still stands on what it shot out of, thick there. */
  _lay(X, Y, Z, x, y, z, w, k, young, lit, balls, foot = false) {
    const P = this.pen, C = this.C, shape = foot ? 1 : 3;
    if (balls) {
      let q = P.cam(x, y, z, P.clear(balls, x, y, z));
      x = q.x;
      y = q.y;
      z = q.z;
      q = P.cam(X, Y, Z, P.clear(balls, X, Y, Z));
      X = q.x;
      Y = q.y;
      Z = q.z;
    }
    if (foot) P.line(x, y, z, X, Y, Z, w, k, shape, young ? 0.22 : 0.4, young ? C.hot : lit ? C.lit : C.deep, C.glow);
    else P.line(X, Y, Z, x, y, z, w, k, shape, young ? 0.3 : 0.45, young ? C.hot : lit ? C.lit : C.deep, C.glow);
  }
}
