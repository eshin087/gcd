// The small stuff of the blade against shots (ADR-shot-cut), in the house letter: sparks, grit, cracks, lightning.
// One letter a cell whatever its distance, laid along the way it goes on the picture (- / | \), a tick then a dot as
// it slows, coloured under the bloom threshold: crisp, no glow. As the perfect parry's spit of sparks
// (combat/parrySparks.js) and the deathblow's cuts (combat/deathblowFx.js) are printed.
//   spark   one thrown: it flies, slows, falls, may bounce once off the floor, cools along its ramp and goes out;
//           `len` letters long while it is fast
//   seg     a line of them a -> b, held for this frame only (a crack, a bolt)
// Drawn once a frame between `begin(dt)` and `end()` (ink.js Pen). Noise from the pen's own stream, never Math.random.
import { LetterBatch } from '../../world/life/letterBatch.js';
import { HOT, own } from './tone.js';

/** Glyphs this module prints (tests/glyphcheck.mjs reads every *_GLYPHS list). */
export const SHOTCUT_GLYPHS = ['-', '/', '\\', '|', "'", '.'];
const CHARS = SHOTCUT_GLYPHS.join('');
const MAX = 1100, HELD = 700, F = 18;
// 0 x 1 y 2 z 3 vx 4 vy 5 vz 6 age 7 life 8 drag 9 gravity 10 wait 11 bounces left 12 ramp 13 alpha 14 fade 15 len
// 16 glyph (-1: by its motion) 17 (unused)

/** Colour by life: stops [t, r, g, b], linear, at most 0.55 a channel (nothing blooms). */
export const RAMP = { gold: 0, fire: 1, white: 2, green: 3, dust: 4, steel: 5, red: 6 };
const RAMPS = [
  [[0, 0.55, 0.5, 0.24], [0.25, 0.55, 0.38, 0.07], [0.65, 0.4, 0.2, 0.02], [1, 0.14, 0.05, 0.005]].map((c, i) => own(c, HOT - i, 1)), // (his)
  [[0, 0.55, 0.4, 0.14], [0.25, 0.55, 0.23, 0.035], [0.65, 0.34, 0.07, 0.012], [1, 0.13, 0.02, 0.005]],
  [[0, 0.55, 0.55, 0.53], [0.4, 0.42, 0.47, 0.5], [1, 0.1, 0.13, 0.17]],
  [[0, 0.42, 0.55, 0.43], [0.22, 0.14, 0.55, 0.2], [0.65, 0.04, 0.36, 0.09], [1, 0.01, 0.12, 0.03]],
  [[0, 0.2, 0.2, 0.19], [1, 0.06, 0.06, 0.06]],
  [[0, 0.5, 0.55, 0.55], [0.35, 0.28, 0.42, 0.52], [1, 0.05, 0.1, 0.18]],
  [[0, 0.55, 0.3, 0.27], [0.2, 0.55, 0.09, 0.08], [0.65, 0.34, 0.03, 0.03], [1, 0.12, 0.006, 0.006]],
];
const C = [0, 0, 0];
/** The colour of `ramp` at `t` 0..1, into a shared triple. */
export function rampAt(ramp, t) {
  const A = RAMPS[ramp] ?? RAMPS[0], q = t < 0 ? 0 : t > 1 ? 1 : t;
  let i = 1;
  while (i < A.length - 1 && A[i][0] < q) i++;
  const a = A[i - 1], b = A[i], u = (q - a[0]) / (b[0] - a[0] || 1);
  C[0] = a[1] + (b[1] - a[1]) * u;
  C[1] = a[2] + (b[2] - a[2]) * u;
  C[2] = a[3] + (b[3] - a[3]) * u;
  return C;
}

/** The stroke that runs along an angle of the picture: its index in SHOTCUT_GLYPHS. */
export function strokeAt(a) {
  const e = Math.PI / 8, q = ((a % Math.PI) + Math.PI) % Math.PI;
  return q < e || q >= 7 * e ? 0 : q < 3 * e ? 1 : q < 5 * e ? 3 : 2;
}

export class Letters {
  constructor(pen) {
    this.pen = pen;
    this.game = pen.game;
    this.d = new Float32Array(MAX * F);
    this.n = 0;
    this.h = new Float32Array(HELD * 8); // held this frame: x y z glyph r g b a
    this.hn = 0;
    this.batch = null;
    this.failed = false;
    this.cols = new Float32Array(SHOTCUT_GLYPHS.length);
    this.peak = 0;
  }

  clear() {
    this.n = this.hn = 0;
    this.batch?.empty();
  }

  /** `o`: { drag, g, wait, bounce, alpha, fade (share of its life it goes out in), len, glyph }. */
  spark(x, y, z, vx, vy, vz, life, ramp, o) {
    if (!Number.isFinite(x + y + z + vx + vy + vz + life) || !(life > 0)) return;
    let k = this.n;
    if (k < MAX) this.n++;
    else k = Math.floor(this.pen.r() * MAX);
    const D = this.d, i = k * F;
    D[i] = x;
    D[i + 1] = y;
    D[i + 2] = z;
    D[i + 3] = vx;
    D[i + 4] = vy;
    D[i + 5] = vz;
    D[i + 6] = 0;
    D[i + 7] = life;
    D[i + 8] = o?.drag ?? 3;
    D[i + 9] = o?.g ?? -9.8;
    D[i + 10] = o?.wait ?? 0;
    D[i + 11] = o?.bounce ?? 0;
    D[i + 12] = ramp;
    D[i + 13] = o?.alpha ?? 1;
    D[i + 14] = o?.fade ?? 0.3;
    D[i + 15] = o?.len ?? 1;
    D[i + 16] = o?.glyph ?? -1;
  }

  _hold(x, y, z, g, c, a) {
    if (this.hn >= HELD || !(a > 0.02) || !Number.isFinite(x + y + z)) return;
    const H = this.h, i = this.hn++ * 8;
    H[i] = x;
    H[i + 1] = y;
    H[i + 2] = z;
    H[i + 3] = g;
    H[i + 4] = c[0];
    H[i + 5] = c[1];
    H[i + 6] = c[2];
    H[i + 7] = a;
  }

  begin(dt) {
    this.hn = 0;
    this._go(dt);
  }

  /** The thrown ones: a step on. */
  _go(dt) {
    const D = this.d;
    let w = 0;
    for (let k = 0; k < this.n; k++) {
      const i = k * F;
      if (D[i + 10] > 0) D[i + 10] -= dt;
      else {
        D[i + 6] += dt;
        if (D[i + 6] >= D[i + 7]) continue;
        const q = Math.exp(-D[i + 8] * dt);
        D[i + 3] *= q;
        D[i + 5] *= q;
        D[i + 4] = D[i + 4] * q + D[i + 9] * dt;
        D[i] += D[i + 3] * dt;
        D[i + 1] += D[i + 4] * dt;
        D[i + 2] += D[i + 5] * dt;
        if (D[i + 1] < 0.05) {
          D[i + 1] = 0.05;
          if (D[i + 11] > 0 && D[i + 4] < -1) {
            D[i + 11]--;
            D[i + 4] *= -0.42;
            D[i + 3] *= 0.6;
            D[i + 5] *= 0.6;
          } else {
            // (it lies where it fell, and goes out there)
            D[i + 3] = D[i + 4] = D[i + 5] = D[i + 9] = 0;
          }
        }
      }
      if (w !== k) D.copyWithin(w * F, i, i + F);
      w++;
    }
    this.n = w;
    if (w > this.peak) this.peak = w;
  }

  _make() {
    if (this.batch || this.failed) return this.batch;
    const g = this.game, pl = g?.pipeline;
    if (typeof pl?.registerParticles !== 'function' || !g.U?.uResolution) return null;
    const mr = Math.random, own = () => this.pen.r();
    Math.random = own; // (three.js's uuids: never the sims' stream)
    try {
      const b = new LetterBatch(g, MAX * 2 + HELD, CHARS, { additive: false, spawned: 0, rand: own });
      b.uniforms.uSoft.value = 0.12;
      pl.registerParticles(b);
      this.batch = b;
    } catch {
      this.failed = true;
    } finally {
      Math.random = mr;
    }
    return this.batch;
  }

  end() {
    if (!this.batch && !this.n && !this.hn) return;
    const b = this._make();
    if (!b) return;
    b.begin();
    for (let i = 0; i < this.cols.length; i++) this.cols[i] = b.col(SHOTCUT_GLYPHS[i]);
    const D = this.d, P = this.pen, A = P.axes(), cw = P._scr.cw || 5;
    for (let k = 0; k < this.n; k++) {
      const i = k * F;
      if (D[i + 10] > 0) continue;
      const x = D[i], y = D[i + 1], z = D[i + 2], vx = D[i + 3], vy = D[i + 4], vz = D[i + 5], S = P._screen(P._s0, x, y, z);
      if (!S.ok) continue;
      const t = D[i + 6] / D[i + 7], fade = D[i + 14], a = D[i + 13] * (t > 1 - fade ? (1 - t) / fade : 1), sx = vx * A.rx + vy * A.ry + vz * A.rz, sy = vx * A.ux + vy * A.uy + vz * A.uz;
      const cells = Math.hypot(sx, sy) / S.mpp / 60 / cw, g = D[i + 16] >= 0 ? D[i + 16] : cells > 0.32 ? strokeAt(Math.atan2(sy, sx)) : cells > 0.12 ? 4 : 5, c = rampAt(D[i + 12], t);
      const C0 = P.cam(x, y, z, 0.2);
      b.put(C0.x, C0.y, C0.z, 0, this.cols[g], 0, c, a);
      // (a fast one is a stroke more than a letter long: what is behind it dimmer)
      const m = Math.min(D[i + 15] - 1, Math.floor(cells * 1.6));
      if (m < 1) continue;
      const l = Math.hypot(sx, sy) || 1, st = Math.max(Math.abs(sx) / l / cw, Math.abs(sy) / l / (P._scr.ch || 8)), d = S.mpp / (st || 1) / l;
      for (let j = 1; j <= m; j++) b.put(C0.x - (A.rx * sx + A.ux * sy) * d * j, C0.y - (A.ry * sx + A.uy * sy) * d * j, C0.z - (A.rz * sx + A.uz * sy) * d * j, 0, this.cols[g], 0, c, a * (1 - 0.75 * (j / (m + 1))));
    }
    const H = this.h;
    for (let k = 0; k < this.hn; k++) {
      const i = k * 8, C0 = P.cam(H[i], H[i + 1], H[i + 2], 0.25);
      C[0] = H[i + 4];
      C[1] = H[i + 5];
      C[2] = H[i + 6];
      b.put(C0.x, C0.y, C0.z, 0, this.cols[H[i + 3]], 0, C, H[i + 7]);
    }
    b.end();
  }
}
