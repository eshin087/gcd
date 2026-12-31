// What a blow does to the floor behind him it went through (ADR-shot-cut, round 12): the owner found the small beam sent home "just sparks", and the green
// hit "boring", with no power in it. What tells of power is what gives way: he is thrown, and behind him the floor breaks open from his heels out, slab after
// slab of it heaved up on edge, lit from the blow's side, torn loose and flung on; dust rolls off to either side of that. It lies low and it lies behind him: nothing of
// it stands before him or the hero. It is seen as a fan, never as a line along the floor, and all of it is over in two thirds of a second.
// Drawn only (the pen's own dice, no Math.random): the fight hangs on none of it.
import { CARRY, CHIP, IVORY } from '../cinematic/strokes.js';
import { K_SMOKE, TAU, clamp01, hash } from './ink.js';
import { INKS } from './manga.js';

const MOST = 18;
const G = 19; // m/s2
const STANDS = 0.11; // s a slab stands on edge before it is torn loose

export class Smash {
  constructor() {
    this.all = Array.from({ length: MOST }, () => ({ on: false, at: 0, x: 0, z: 0, ux: 0, uz: 1, h: 0.5, w: 0.1, lean: 0.4, v: 5, up: 4, spin: 0, T: 0.4, a: 0, ex: 0, ez: 0, y: 0, dust: false }));
    this.clear();
  }

  clear() {
    this.on = false;
    this.t = 0;
    this.n = 0;
  }

  /** From (x, z), the way (ux, uz) he is thrown: `reach` m, `k` how hard (1: the green one), `wide` rad to either side of that; `after` s from now. */
  go(P, tone, x, z, ux, uz, reach, k, wide = 0.85, after = 0) {
    this.on = true;
    this.t = -after;
    this.tone = tone;
    this.k = k;
    const rows = 3 + Math.round(Math.min(1, k)), n = Math.min(MOST, Math.round(9 + 6 * k));
    this.n = n;
    for (let i = 0; i < n; i++) {
      const s = this.all[i], row = i % rows, far = (row + P.rand(0.15, 0.85)) / rows, a = wide * (P.rand(-1, 1) * (0.55 + 0.45 * far)), c = Math.cos(a), e = Math.sin(a), d = 0.35 + (reach - 0.35) * far, big = 1 - 0.45 * far;
      s.on = true;
      s.dust = false;
      s.at = 0.012 + 0.16 * far + P.rand(0, 0.02); // (it runs out from him, quicker than he goes himself)
      s.ux = ux * c - uz * e;
      s.uz = uz * c + ux * e;
      s.x = s.ex = x + s.ux * d;
      s.z = s.ez = z + s.uz * d;
      s.h = (0.7 + 0.45 * k) * big * P.rand(0.55, 1.3);
      s.w = Math.min(0.19, s.h * P.rand(0.16, 0.26));
      s.lean = P.rand(0.25, 0.8);
      s.v = P.rand(6, 13) * (0.6 + 0.6 * k);
      s.up = P.rand(2.4, 5.6) * (0.7 + 0.5 * k);
      s.spin = P.rand(4, 11) * (P.r() < 0.5 ? -1 : 1);
      s.T = P.rand(0.24, 0.4);
      s.a = P.rand(0, TAU);
    }
  }

  draw(F, rt) {
    if (!this.on) return;
    const P = F.pen, T = INKS[this.tone], A = P.axes(), t = this.t;
    let left = t < 0;
    for (let i = 0; i < this.n && t >= 0; i++) {
      const s = this.all[i], q = t - s.at;
      if (!s.on) continue;
      left = true;
      if (q < 0) continue;
      if (!s.dust) {
        s.dust = true;
        const sd = i & 1 ? 1 : -1, v = P.rand(1.2, 3.4) * (0.6 + 0.7 * this.k);
        P.blob(s.x, 0.22, s.z, s.ux * v * 1.5 - s.uz * sd * v, P.rand(0.5, 1.7), s.uz * v * 1.5 + s.ux * sd * v, P.rand(0.45, 0.8), 0.3, 1.1 + 0.6 * this.k, 0.4, 0, K_SMOKE, 2.4, 0.4);
        for (let j = 0; j < 2; j++) F.bit(s.x, 0.15, s.z, s.ux * P.rand(2, 8) - s.uz * P.rand(-2, 2), P.rand(2, 6.5), s.uz * P.rand(2, 8) + s.ux * P.rand(-2, 2), P.rand(0.3, 0.6), T.dust ?? T.ramp, 1.2, -17, 1, 1);
      }
      const loose = q - STANDS, hot = clamp01(1 - q / 0.16);
      let ax, ay, az, bx, by, bz, w = s.w;
      if (loose < 0) {
        // up on edge out of the floor, leaning away from the blow: there in two pictures
        const h = s.h * (1 - (1 - Math.min(1, (q + 1 / 60) / 0.04)) ** 2), l = h * s.lean;
        ax = s.x;
        ay = 0.02;
        az = s.z;
        bx = s.x + s.ux * l;
        by = 0.02 + h;
        bz = s.z + s.uz * l;
      } else {
        // torn loose: it turns over as it flies, and is gone as it comes down
        const u = loose / s.T, y = 0.5 * s.h + s.up * loose - 0.5 * G * loose * loose;
        if (u >= 1 || y < 0.04) {
          s.on = false;
          continue;
        }
        const x = s.x + s.ux * (0.5 * s.h * s.lean + s.v * loose), z = s.z + s.uz * (0.5 * s.h * s.lean + s.v * loose), a = s.a + s.spin * loose, c = Math.cos(a), e = Math.sin(a), l = 0.34 * s.h * (1 - 0.8 * u);
        w *= 1 - 0.7 * u;
        ax = x - (A.rx * c + A.ux * e) * l;
        ay = y - (A.ry * c + A.uy * e) * l;
        az = z - (A.rz * c + A.uz * e) * l;
        bx = x + (A.rx * c + A.ux * e) * l;
        by = y + (A.ry * c + A.uy * e) * l;
        bz = z + (A.rz * c + A.uz * e) * l;
      }
      const k = 0.42 + 0.9 * hot, // (stone: it is only bright while the blow lights it)
        N = P.side(bx - ax, by - ay, bz - az), nx = N.x, ny = N.y, nz = N.z, sd = i & 1 ? 1 : -1;
      P.stroke(ax, ay, az, bx, by, bz, w, 0.5 * w, 0.8 * k, 1.1 * k, IVORY, CHIP + CARRY, 0.2 + 0.6 * hash(i * 1.7));
      // the light of the blow down the one edge of it, and its dark side: it has a thickness
      if (hot > 0.05) P.line(bx + nx * w * 0.5 * sd, by + ny * w * 0.5 * sd, bz + nz * w * 0.5 * sd, ax + nx * w * 0.9 * sd, ay + ny * w * 0.9 * sd, az + nz * w * 0.9 * sd, 0.07, hot, 1, 0.35, T.hot, T.veil);
      P.black(ax - nx * w * 0.55 * sd, ay - ny * w * 0.55 * sd, az - nz * w * 0.55 * sd, bx - nx * w * 0.3 * sd, by - ny * w * 0.3 * sd, bz - nz * w * 0.3 * sd, 0.7 * w, 0.9, 0);
    }
    this.t += rt;
    this.on = left;
  }
}
