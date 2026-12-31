// The pen the blade-against-shots effects draw with (ADR-shot-cut). Two inks:
//   heat   what a boss threw: strokes and halves of heat in the fire field, laid cell by cell of the art print
//          (the recipe of enemies/duelist/fx.js `_ink`), the hottest winning each cell
//   jade   what the hero does to it: a thin line of light, white at its heart and green at its edge, the flame
//          on his sword (player/swordMystic.js)
//   black  a drawing's: over either of them (black.js)
// Everything is either held for one drawn frame and drawn again the next (`ink`, `half`, `line`) or let go with
// a life of its own (`dash`, `spark`, `blob`). Called once a drawn frame (main.js simulateWorld, before the
// particles and the field update), never by a simulation step.
import { FIRE_KIND } from '../../render/firePalettes.js';
import { Black } from './black.js';

export const K_STEEL = FIRE_KIND.steel, K_VOID = FIRE_KIND.void, K_FIRE = FIRE_KIND.fire, K_SMOKE = FIRE_KIND.smoke;
// The wyrm's red orb: its colour is a warning, and the fire field has no kind for that. So it is drawn in letters (pieces.js `_orb`, fx.js
// INKS), and what is asked of the field in this one is not drawn at all.
export const K_RED = 64;
export const TAU = Math.PI * 2;
export const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The hero's light: the sword's own flame (swordMystic.js GREEN), white-hot where it cuts. */
export const JADE = { core: [2.5, 4.3, 2.8], veil: [0.1, 1.3, 0.24], mid: [0.6, 2.7, 0.85], end: [0.02, 0.4, 0.06], hot: [3.9, 4.8, 4.1] };
const CELLS = 2600; // letters of heat held in one frame at most
const BAR = { tall: 0.744, up: 0.031 }; // of its cell in the atlas (render/glyphs.js): how much a '|' fills, and how far over the middle it sits

/** A random stream of its own (never Math.random: the sims replay the fights' rolls from that). */
export class Dice {
  constructor(seed) {
    this._seed = seed >>> 0;
  }
  r() {
    this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
    return this._seed / 4294967296;
  }
  rand(a, b) {
    return a + (b - a) * this.r();
  }
  /** Stirs the moment `t` in (s): what is rolled next is another each time, and the same if the same fight is fought again. */
  stir(t) {
    this._seed = (this._seed ^ Math.imul(Math.round(t * 1e4) | 0, 0x9e3779b1)) >>> 0;
    this.r();
  }
}

/** (its rolls are the drawing's, and the drawing leaves out what the camera cannot see: nothing the fight hangs on is rolled here) */
export class Pen extends Dice {
  constructor(game) {
    super(0x51ed27);
    this.game = game;
    this._ax = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 0.8, uz: -0.6 };
    this._s0 = { ok: false, mpp: 0.025, px: 0, py: 0 };
    this._s1 = { ok: false, mpp: 0.025, px: 0, py: 0 };
    this._b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0, sizeEnd: 0, heat: 0, heatEnd: 0, kind: 0, drag: 0, gravity: 0, oneFrame: false, priority: undefined };
    this._g = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0, sizeEnd: 0, glyph: '*', color: null, colorEnd: null, alpha: 1, alphaEnd: 0, drag: 0, gravity: 0, rot: 0, spin: 0, stretch: 0 };
    this._n = { x: 0, y: 0, z: 0 };
    this._c = { x: 0, y: 0, z: 0 };
    this._l = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, oneFrame: true, size: 0.1, sizeEnd: 0.1, stretch: 1, glyph: '|', rot: 0, color: JADE.core, colorEnd: JADE.core, alpha: 1, alphaEnd: 1 };
    this._scr = { ok: false, W: 0, H: 0, cw: 5, ch: 8, cols: 1 };
    this.cells = new Float32Array(CELLS * 6);
    this.cn = 0;
    this.stamp = 0;
    this.grid = this.mark = null;
    this.inks = null; // (its black: `black`)
  }

  /** The camera's right and up in the world, this frame. */
  axes() {
    const U = this.game.U, R = U?.uCamRight?.value, P = U?.uCamUp?.value, A = this._ax;
    if (R && P && Number.isFinite(R.x + R.y + R.z + P.x + P.y + P.z) && R.x * R.x + R.y * R.y + R.z * R.z > 0.5) {
      A.rx = R.x;
      A.ry = R.y;
      A.rz = R.z;
      A.ux = P.x;
      A.uy = P.y;
      A.uz = P.z;
    }
    return A;
  }

  /** (x, y, z) moved `push` m toward the camera (negative: behind). A shared point: copy it to keep it. */
  cam(x, y, z, push = 1) {
    const C = this._c, cam = this.game.camera?.position;
    C.x = x;
    C.y = y;
    C.z = z;
    if (cam) {
      const dx = cam.x - x, dy = cam.y - y, dz = cam.z - z, l = Math.hypot(dx, dy, dz);
      if (l > 1.5 && Number.isFinite(l)) {
        const m = Math.min(push, l - 1.5) / l;
        C.x += dx * m;
        C.y += dy * m;
        C.z += dz * m;
      }
    }
    return C;
  }

  /** m from (x, y, z) toward the camera until it stands clear of `balls` ({x, y, z, r}: a wyrm's hurt spheres), for `cam`:
   *  a thing moved so stays where it is on the picture, and the body no longer hides it. */
  clear(balls, x, y, z) {
    const c = this.game.camera?.position;
    if (!c || !balls) return 0;
    const X = c.x - x, Y = c.y - y, Z = c.z - z, l = Math.hypot(X, Y, Z) || 1;
    let m = 0;
    for (const b of balls) {
      const qx = b.x - x, qy = b.y - y, qz = b.z - z, t = (qx * X + qy * Y + qz * Z) / l, r = b.r * 1.2, d = r * r - (qx * qx + qy * qy + qz * qz - t * t);
      if (d > 0) m = Math.max(m, t + Math.sqrt(d));
    }
    return m > 0 ? m + 0.4 : 0;
  }

  /** The way square to (dx, dy, dz) as the camera sees it: a unit vector of the picture's plane. Shared. */
  side(dx, dy, dz) {
    const A = this.axes(), N = this._n;
    let sx = dx * A.rx + dy * A.ry + dz * A.rz, sy = dx * A.ux + dy * A.uy + dz * A.uz;
    const l = Math.hypot(sx, sy);
    if (l < 1e-4) {
      sx = 1;
      sy = 0;
    } else {
      sx /= l;
      sy /= l;
    }
    N.x = -sy * A.rx + sx * A.ux;
    N.y = -sy * A.ry + sx * A.uy;
    N.z = -sy * A.rz + sx * A.uz;
    return N;
  }

  /** One blob of heat let go with a life of its own (what is held for one frame goes in cells: `_put`). */
  blob(x, y, z, vx, vy, vz, life, size, sizeEnd, heat, heatEnd, kind = K_STEEL, drag = 0, gravity = 0) {
    const f = this.game.fx?.fire;
    if (!f || kind === K_RED || !Number.isFinite(x + y + z + vx + vy + vz + life + size + sizeEnd + heat + heatEnd)) return;
    const b = this._b;
    b.x = x;
    b.y = y;
    b.z = z;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
    b.oneFrame = !(life > 0);
    b.priority = b.oneFrame ? true : undefined;
    b.life = b.oneFrame ? 0 : life;
    b.size = size;
    b.sizeEnd = sizeEnd;
    b.heat = heat;
    b.heatEnd = heatEnd;
    b.kind = kind;
    b.drag = drag;
    b.gravity = gravity;
    f.spawn(b);
  }

  // ---------------------------------------------------------------- the frame's cells (heat)
  /** A new drawn frame. Heat held for it goes in cells of the art print and the hottest of its kind wins the
   *  cell: strokes that cross never pile up into a white lamp, every letter stays a letter. */
  begin() {
    const P = this.game.pipeline, W = P?.width, H = P?.height, S = this._scr;
    this.stamp = (this.stamp + 1) % 1e6;
    this.cn = 0;
    S.ok = W > 8 && H > 8;
    if (!S.ok) return;
    S.W = W;
    S.H = H;
    S.cw = P.artCell?.x > 0 ? P.artCell.x : 5;
    S.ch = P.artCell?.y > 0 ? P.artCell.y : 8;
    S.cols = Math.ceil(W / S.cw) + 1;
    const need = S.cols * (Math.ceil(H / S.ch) + 1) * 4;
    if (!this.grid || this.grid.length < need) {
      this.grid = new Int32Array(need);
      this.mark = new Int32Array(need).fill(-1);
    }
  }

  _put(ci, cj, kind, h, x, y, z, mpp) {
    const S = this._scr, k = (cj * S.cols + ci) * 4 + kind;
    if (ci < 0 || cj < 0 || ci >= S.cols || !(k < this.grid.length) || !(h > 0.03)) return;
    let i = this.grid[k];
    if (this.mark[k] === this.stamp) {
      if (this.cells[i * 6 + 3] >= h) return;
    } else {
      if (this.cn >= CELLS) return;
      i = this.cn++;
      this.mark[k] = this.stamp;
      this.grid[k] = i;
    }
    const C = this.cells, o = i * 6;
    C[o] = x;
    C[o + 1] = y;
    C[o + 2] = z;
    C[o + 3] = h;
    C[o + 4] = kind;
    C[o + 5] = mpp;
  }

  /** The frame's cells into the field, and its ink on the picture. */
  end() {
    this.inks?.flush();
    const C = this.cells, D = this._scr.cw * 2.4;
    for (let i = 0; i < this.cn; i++) {
      const o = i * 6, s = D * C[o + 5];
      this.blob(C[o], C[o + 1], C[o + 2], 0, 0, 0, 0, s, s, C[o + 3], C[o + 3], C[o + 4]);
    }
    this.cn = 0;
  }

  _screen(S, x, y, z) {
    const g = this.game, cam = g.camera, R = this._scr, W = R.W, H = R.H;
    const m = cam?.matrixWorldInverse?.elements, e = cam?.projectionMatrix?.elements;
    S.ok = false;
    if (!R.ok || !m || !e) return S;
    const vx = m[0] * x + m[4] * y + m[8] * z + m[12], vy = m[1] * x + m[5] * y + m[9] * z + m[13], vz = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
    if (!(vz > 0.2) || !Number.isFinite(vx + vy + vz) || !(e[5] > 0)) return S;
    S.mpp = (2 * vz) / (H * e[5]);
    S.px = (((vx * e[0]) / vz) * 0.5 + 0.5) * W;
    S.py = (((vy * e[5]) / vz) * 0.5 + 0.5) * H;
    S.ok = Number.isFinite(S.mpp + S.px + S.py) && S.mpp > 1e-5;
    return S;
  }

  /** A stroke of heat a → b, one letter wide, h0 → h1 along it, held for this frame. `gap` 0..1: the share of
   *  its letters missing (it breaks up). */
  ink(ax, ay, az, bx, by, bz, h0, h1 = h0, kind = K_STEEL, gap = 0) {
    if (kind === K_RED || !Number.isFinite(ax + ay + az + bx + by + bz + h0 + h1)) return;
    const S0 = this._screen(this._s0, ax, ay, az), S1 = this._screen(this._s1, bx, by, bz);
    if (!S0.ok || !S1.ok) return;
    const { cw, ch, W, H } = this._scr, A = this.axes();
    const x0 = S0.px, y0 = S0.py, x1 = S1.px, y1 = S1.py;
    const n = Math.min(260, Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0) / cw, Math.abs(y1 - y0) / ch))));
    let li = NaN, lj = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      if (px < 0 || py < 0 || px > W || py > H) continue;
      const ci = Math.floor(px / cw), cj = Math.floor(py / ch);
      if (ci === li && cj === lj) continue;
      li = ci;
      lj = cj;
      if (gap > 0 && hash(ci * 31 + cj * 17) < gap) continue;
      const mpp = S0.mpp + (S1.mpp - S0.mpp) * t, ox = ((ci + 0.5) * cw - px) * mpp, oy = ((cj + 0.5) * ch - py) * mpp;
      this._put(ci, cj, kind, h0 + (h1 - h0) * t, ax + (bx - ax) * t + A.rx * ox + A.ux * oy, ay + (by - ay) * t + A.ry * ox + A.uy * oy, az + (bz - az) * t + A.rz * ox + A.uz * oy, mpp);
    }
  }

  /** Half a disc of heat, cut along (ax, ay, az): what lies on the (bx, by, bz) side of (x, y, z), `R` m. Hot on
   *  the cut, cool at its rim; `gone` 0..1 of its letters missing. Unit vectors of the picture's plane. */
  half(x, y, z, R, ax, ay, az, bx, by, bz, heat, kind, gone = 0, seed = 0) {
    const S = this._screen(this._s0, x, y, z);
    if (!S.ok || !(R > 0.02)) return;
    const { cw, ch } = this._scr, A = this.axes(), rp = R / S.mpp, fire = kind === K_FIRE;
    const ex = ax * A.rx + ay * A.ry + az * A.rz, ey = ax * A.ux + ay * A.uy + az * A.uz, fx = bx * A.rx + by * A.ry + bz * A.rz, fy = bx * A.ux + by * A.uy + bz * A.uz;
    for (let cj = Math.floor((S.py - rp) / ch); cj <= Math.floor((S.py + rp) / ch); cj++) {
      for (let ci = Math.floor((S.px - rp) / cw); ci <= Math.floor((S.px + rp) / cw); ci++) {
        const dx = (ci + 0.5) * cw - S.px, dy = (cj + 0.5) * ch - S.py, u = (dx * ex + dy * ey) / rp, v = (dx * fx + dy * fy) / rp, q = u * u + v * v;
        if (v < -0.08 || q > 1) continue;
        if (gone > 0 && hash(seed + ci * 7.3 + cj * 3.1) < gone) continue;
        let k = (1 - 0.62 * Math.max(0, v)) * (1 - 0.45 * q * q);
        if (fire) {
          // (a flame has no edge: its round side frays into tongues, never the same twice)
          const a = Math.atan2(v, u), lim = 0.6 + 0.4 * Math.sin(a * 6 + seed * 2.1) * Math.sin(a * 2.7 - seed * 1.3);
          if (q > lim) continue;
          k = (1 - 0.3 * Math.max(0, v)) * (1 - 0.6 * (q / lim) ** 2);
        }
        const ox = dx * S.mpp, oy = dy * S.mpp;
        this._put(ci, cj, kind, heat * k, x + A.rx * ox + A.ux * oy, y + A.ry * ox + A.uy * oy, z + A.rz * ox + A.uz * oy, S.mpp);
      }
    }
  }

  // ---------------------------------------------------------------- the hero's light
  /** The turn of a '|' laid along (dx, dy, dz) in the picture. */
  rot(dx, dy, dz) {
    const A = this.axes();
    return Math.atan2(dx * A.ux + dy * A.uy + dz * A.uz, dx * A.rx + dy * A.ry + dz * A.rz) - Math.PI / 2;
  }

  /** A line of light a → b, `size` m thick, held for this frame: a white-green core in a green veil (the build
   *  of the perfect dodge's hanging cuts, flurryFx.js `lines`). `shape` 0: a point at both ends; 1: thin at a,
   *  full at b; 2: even; 3: a razor, thin nearly to its middle. `k` its strength, `veil` the veil's. Each piece of it is laid as long as it looks from here, so
   *  a line that runs away from the camera stays a line. */
  line(ax, ay, az, bx, by, bz, size, k = 1, shape = 0, veil = 1, core = JADE.core, glow = JADE.veil) {
    const pool = this.game.fx?.add, dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    if (!pool || !(len > 0.03) || !(k > 0.02) || !Number.isFinite(len + ax + ay + az)) return;
    const o = this._l, m = Math.max(shape === 2 ? 1 : 3, Math.min(shape === 3 ? 20 : 14, Math.ceil(len / (shape === 2 ? 1.6 : shape === 3 ? 0.2 : 0.6)))), flat = this.rot(dx, dy, dz);
    let S = this._screen(this._s0, ax, ay, az), ok = S.ok, px = S.px, py = S.py, mpp = S.mpp;
    for (let j = 0; j < m; j++) {
      const g = (j + 1) / m;
      S = this._screen(this._s0, ax + dx * g, ay + dy * g, az + dz * g);
      const seen = ok && S.ok, seg = seen ? Math.hypot(S.px - px, S.py - py) * 0.5 * (mpp + S.mpp) : len / m;
      o.rot = seen && seg > 0.02 ? Math.atan2(S.py - py, S.px - px) - Math.PI / 2 : flat;
      ok = S.ok;
      px = S.px;
      py = S.py;
      mpp = S.mpp;
      const f = (j + 0.5) / m, w = shape === 0 ? Math.sqrt(Math.max(0.03, Math.sin(Math.PI * f))) : shape === 1 ? 0.18 + 0.82 * f : shape === 3 ? Math.sin(Math.PI * f) ** 1.25 : 1;
      const s = Math.max(0.012, size * w), al = k * (shape === 1 ? 0.12 + 0.88 * f * f : 1);
      o.x = ax + dx * f;
      o.y = ay + dy * f;
      o.z = az + dz * f;
      o.size = o.sizeEnd = s;
      const c = (seg / s) * (shape === 2 ? 1.04 : 1.25); // (an even one: end to end. Where two of them lay over each other it was a string of beads)
      o.stretch = Math.max(1, c);
      o.color = o.colorEnd = core;
      o.alpha = o.alphaEnd = Math.min(1, al * Math.min(1, 0.15 + c)); // (seen end on its pieces lie over each other)
      pool.spawn(o);
      if (veil <= 0) continue;
      const v = s * 2.3, h = (seg / v) * 1.15;
      o.size = o.sizeEnd = v;
      o.stretch = Math.max(1, h);
      o.color = o.colorEnd = glow;
      o.alpha = o.alphaEnd = Math.min(1, 0.18 * al * veil * Math.min(1, 0.3 + h));
      pool.spawn(o);
    }
  }

  /** A stroke of ink a → b, over all the light there is, `wide` m at its broadest: drawn to a point at both ends (`shape` 0), broad at b (1), or a blade (2: black.js).
   *  Black, or of the colour `c`. */
  black(ax, ay, az, bx, by, bz, wide, k = 1, shape = 0, c = undefined) {
    if (!(wide > 0.004) || !Number.isFinite(ax + ay + az + bx + by + bz + wide)) return;
    const N = this.side(bx - ax, by - ay, bz - az);
    this._inks()?.put(ax, ay, az, bx, by, bz, N.x, N.y, N.z, 0.5 * wide, shape, k, c);
  }

  _inks() {
    const g = this.game;
    if (this.inks || typeof g.pipeline?.registerParticles !== 'function' || !g.U?.uResolution) return this.inks;
    const mr = Math.random;
    Math.random = () => this.r(); // (three.js's uuids: never the sims' stream)
    try {
      const P = new Black(g.U);
      g.pipeline.registerParticles(P);
      P.uniforms.uScene.value = g.pipeline.sceneRT?.texture ?? null;
      P.uniforms.uPix = g.pipeline.asciiMat?.uniforms?.uSelfPx ?? P.uniforms.uPix;
      const G = g.pipeline.finalMat?.uniforms;
      if (G) (P.uniforms.uGlowA = G.tBloomA), (P.uniforms.uGlowB = G.tBloomB), (P.uniforms.uGlow = G.uBloom);
      P.uniforms.uCap.value = g.shotCut?.duel?.phase === 'hold' && g.shotCut.duel.on ? 1.2 : 0.45;
      this.inks = P;
    } finally {
      Math.random = mr;
    }
    return this.inks;
  }

  /** How much of a → b lies before the camera, 0..1 from a (1: all of it): a line that goes by the camera is drawn to where it does. */
  ahead(ax, ay, az, bx, by, bz) {
    const m = this.game.camera?.matrixWorldInverse?.elements, NEAR = 1.6;
    if (!m) return 1;
    const a = -(m[2] * ax + m[6] * ay + m[10] * az + m[14]), b = -(m[2] * bx + m[6] * by + m[10] * bz + m[14]);
    return b >= NEAR ? 1 : a <= NEAR ? 0 : (a - NEAR) / (a - b);
  }

  /** m to a pixel of the picture at (x, y, z); 0 where it is not seen. */
  per(x, y, z) {
    const S = this._screen(this._s0, x, y, z);
    return S.ok ? S.mpp : 0;
  }

  /** One even line a → b in a single piece, however long it is: pieces laid end to end show where they meet. `sa`, `sb`: its size (as in
   *  `line`) at either end; it is drawn as thick as it looks between the two, before whatever it passes over. */
  rod(ax, ay, az, bx, by, bz, sa, sb, k = 1, core = JADE.core) {
    const pool = this.game.fx?.add, cam = this.game.camera?.position;
    if (!pool || !(k > 0.02) || !Number.isFinite(ax + ay + az + bx + by + bz + sa + sb)) return;
    const A = this._screen(this._s0, ax, ay, az), B = this._screen(this._s1, bx, by, bz), l = A.ok && B.ok ? Math.hypot(B.px - A.px, B.py - A.py) : 0;
    const t = A.mpp / (A.mpp + B.mpp), m = 2 * t * B.mpp, size = 0.5 * m * (sa / A.mpp + sb / B.mpp); // (the point of it that is seen midway between its ends, and m a pixel there)
    if (!cam || !(l * m > size)) {
      this.line(ax, ay, az, bx, by, bz, sa, k, 2, 0, core);
      return;
    }
    const o = this._l, X = this.axes(), f = (0.97 * Math.min(A.mpp, B.mpp)) / m, h = (l * m * f) / BAR.tall, s = size * f, d = -BAR.up * h, u = (B.px - A.px) / l, v = (B.py - A.py) / l;
    o.x = cam.x + (ax + (bx - ax) * t - cam.x) * f + (X.rx * u + X.ux * v) * d;
    o.y = cam.y + (ay + (by - ay) * t - cam.y) * f + (X.ry * u + X.uy * v) * d;
    o.z = cam.z + (az + (bz - az) * t - cam.z) * f + (X.rz * u + X.uz * v) * d;
    o.rot = Math.atan2(v, u) - Math.PI / 2;
    o.size = o.sizeEnd = s;
    o.stretch = h / s - 1;
    o.color = o.colorEnd = core;
    o.alpha = o.alphaEnd = Math.min(1, k);
    pool.spawn(o);
  }

  /** A stroke thrown: a short line that flies along (vx, vy, vz) m/s and dies in `life` s. `stretch` its length
   *  over its size. */
  dash(x, y, z, vx, vy, vz, life, size, stretch, color = JADE.core, end = JADE.end, drag = 5, gravity = 0) {
    const pool = this.game.fx?.add, o = this._g;
    if (!pool || !Number.isFinite(x + y + z + vx + vy + vz)) return;
    this._throw(o, x, y, z, vx, vy, vz, life, size, '|', color, end, drag, gravity);
    o.rot = this.rot(vx, vy, vz);
    o.stretch = stretch;
    pool.spawn(o);
  }

  /** One letter thrown (game.fx.add): `color` → `end` over `life`. */
  spark(x, y, z, vx, vy, vz, life, size, glyph, color, end, drag = 3, gravity = -6) {
    const pool = this.game.fx?.add, o = this._g;
    if (!pool || !Number.isFinite(x + y + z + vx + vy + vz)) return;
    this._throw(o, x, y, z, vx, vy, vz, life, size, glyph, color, end, drag, gravity);
    o.rot = 0;
    o.stretch = 0;
    pool.spawn(o);
  }

  _throw(o, x, y, z, vx, vy, vz, life, size, glyph, color, end, drag, gravity) {
    o.x = x;
    o.y = y;
    o.z = z;
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    o.life = life;
    o.size = size;
    o.sizeEnd = size * 0.3;
    o.glyph = glyph;
    o.color = color;
    o.colorEnd = end;
    o.drag = drag;
    o.gravity = gravity;
  }

  /** A stroke of the cinematic pen (combat/cinematic/strokes.js), a → b, this frame: radius and heat at each end, a
   *  tone and a shape of its tables. Prints only where no fire burns. */
  stroke(ax, ay, az, bx, by, bz, ra, rb, ha, hb, tone, shape, seed = 0) {
    const l = this.game.fx?.astra?.pen?.layer;
    if (!l?.put || !(l.count < 184) || !Number.isFinite(ax + ay + az + bx + by + bz + ra + rb + ha + hb)) return;
    l.put(ax, ay, az, bx, by, bz, ra, rb, ha, hb, tone, shape, seed);
    l.flush?.();
  }

  light(x, y, z, color, intensity, radius, life, fade = life * 0.8) {
    if (Number.isFinite(x + y + z)) return this.game.lights?.add?.({ x, y, z, color, intensity, radius, life, fade }) ?? null;
    return null;
  }
}

/** A steady 0..1 number for n. */
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
