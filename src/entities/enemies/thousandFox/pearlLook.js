import { K_STEEL, K_FIRE } from '../duelist/fx.js';

// The Pearl's drawing options (?foxPearl=a|b|c; look.js pearlLook; '0' is FoxFx's own drawing, as
// shipped). FoxFx routes its Pearl surface here when an option is on (fx.js: pearlCharge, pearlThread,
// pearlFly, pearlBurst, greatPearl; pearlFizzle adds `ash` for b). The Pearl's size, timing, hit and
// cue are pearl.js's and do not change: only what is drawn. All of it is heat in the fire field and
// one-cell glyph particles (paper), in the house style; nothing turns, winds or orbits.
//
//   a  FOX-FIRE   a ball of his own flame (FoxFx turns the foxfire slot to jade): a body, a hot heart,
//                 a rim that flickers in place and tongues licking up off its top
//   b  CHARM      a folded paper charm (one-cell paper glyphs, a crisp outline with a folded corner, a
//                 line of script down it) that catches at its foot and burns up it through the charge;
//                 in flight it burns whole and sheds ash; it bursts into flame and torn paper. Its fire
//                 is the wyrm's kind (K_FIRE)
//   c  MOON       today's ball without its spiral arms and wind, its surface still, the motes drawn
//                 straight in; a warm moon-white (FoxFx turns the slot to `moonWarm`)
//
// A self's hands never hold it (clones.js): a self that fed it today by a thread from its hand feeds it
// here from its chest (beads of heat for a / c, paper slips for b; `feed`).
//
// COST: the charge ~60 blobs + (b) ~30 paper glyphs; a pearl in flight ~20 blobs + (b) ~12 glyphs; the
// great charm (b) ~90 glyphs at its largest.

const TAU = Math.PI * 2;
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// paper (as fx.js's selves), lit paper, charred paper, cinnabar script
const PAPER = [1.05, 1.0, 0.86], PAPER_END = [0.34, 0.32, 0.28];
const CHAR = [0.2, 0.18, 0.16], CHAR_END = [0.06, 0.05, 0.05];
const SCRIPT = [0.95, 0.12, 0.06];
const FILL = '=-:'; // the paper's face (one char per cell, fixed by its place: nothing re-rolls)
const SLIPS = "--=~'";

/** A colour between a and b (k 0..1), into out. */
function mix(out, a, b, k) {
  out[0] = a[0] + (b[0] - a[0]) * k;
  out[1] = a[1] + (b[1] - a[1]) * k;
  out[2] = a[2] + (b[2] - a[2]) * k;
  return out;
}

/** A light per pearl in the air this frame (keyed by its order), as FoxFx.pearlFly keeps them. */
function flyLight(fx, x, y, z) {
  const now = fx._now();
  if (now !== fx._flyF) {
    fx._flyF = now;
    fx._flyN = 0;
  }
  fx._keep(fx._flyN === 0 ? 'fly0' : fx._flyN === 1 ? 'fly1' : 'fly2', x, Math.max(0.9, y), z, 1.2, 3.5, 0.3, fx.PLL.light);
  fx._flyN++;
}

/** Sparks in the Pearl's own colours. */
function sparks(fx, x, y, z, n, s0, s1) {
  const L = fx.PLL;
  for (let i = 0; i < n; i++) {
    const a = fx.kr() * TAU, sp = fx.krand(s0, s1);
    const o = fx._rec(x + Math.cos(a) * 0.2, y + fx.krand(-0.2, 0.3), z + Math.sin(a) * 0.2, fx.krand(0.3, 0.7), fx.krand(0.14, 0.22), 0.04, "*'.", L.spark, L.sparkEnd);
    o.vx = Math.cos(a) * sp;
    o.vy = fx.krand(0.5, 4);
    o.vz = Math.sin(a) * sp;
    o.drag = 2.4;
    o.gravity = -3;
    o.flicker = 0.4;
    fx._spawn(fx.add, o);
  }
}

/** Tongues of flame licking UP off the top of a ball (world up; they rise, shrink and go). */
function tongues(fx, px, py, pz, r, n, A, kind, heat) {
  for (let i = 0; i < n; i++) {
    const a = fx.krand(0.12, 0.88) * Math.PI, ca = Math.cos(a) * r * 0.85, sa = Math.sin(a) * r * 0.75;
    fx._blob(px + A.rx * ca + A.ux * sa, py + A.ry * ca + A.uy * sa, pz + A.rz * ca + A.uz * sa, fx.krand(-0.25, 0.25), fx.krand(1.6, 2.8) * (0.6 + r), fx.krand(-0.25, 0.25), fx.krand(0.14, 0.24), 0.2 + r * 0.25, 0.05, heat, 0, kind, 1.5, 0);
  }
}

/**
 * The paper charm, upright on the screen's plane at (px, py, pz): half-width hw, half-height hh. `burn`
 * 0..1: how far up it the fire has eaten (the foot chars, the flame line climbs). `tilt`: a lean of its
 * long axis (radians; a flutter in flight). `life`: the one-copy clock. `dark` 0..1: the whole face
 * toward char (the great charm going dark). Returns the burn line's height in its own frame.
 */
function charm(fx, px, py, pz, hw, hh, burn, tilt, life, dark = 0, cell = 1) {
  const A = fx._axes(), pool = fx.alpha, C = fx._col;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  // its own axes on the screen plane: across (cx..) and up (ux..), leaned by tilt
  const cx = A.rx * ct + A.ux * st, cy = A.ry * ct + A.uy * st, cz = A.rz * ct + A.uz * st;
  const ux = -A.rx * st + A.ux * ct, uy = -A.ry * st + A.uy * ct, uz = -A.rz * st + A.uz * ct;
  const at = (a, b, o) => {
    o.x = px + cx * a + ux * b;
    o.y = py + cy * a + uy * b;
    o.z = pz + cz * a + uz * b;
    return o;
  };
  const line = -hh + 2 * hh * Math.max(0, Math.min(1, burn)); // below it: ash, gone
  const sx = 0.12 * cell, sy = 0.18 * cell, nx = Math.max(2, Math.round((2 * hw) / sx)), ny = Math.max(3, Math.round((2 * hh) / sy));
  if (pool) {
    const o = fx._rec(px, py, pz, life, 0.2 * cell, 0.2 * cell, '=', C, C);
    o.alpha = o.alphaEnd = 0.95;
    for (let j = 0; j < ny; j++) {
      const b = -hh + ((j + 0.5) / ny) * 2 * hh;
      if (b < line) continue;
      const nearFire = Math.max(0, 1 - (b - line) / (0.25 * cell));
      for (let i = 0; i < nx; i++) {
        const a = -hw + ((i + 0.5) / nx) * 2 * hw;
        // (the folded corner, top right: the paper turned over there, one cell less)
        if (i === nx - 1 && j === ny - 1) continue;
        const h = hash(i * 3.1 + 0.7, j * 1.7 + 0.3);
        const mid = i === (nx >> 1) && j > 0 && j < ny - 1;
        if (mid && dark < 0.5) {
          mix(C, SCRIPT, CHAR, Math.max(nearFire, dark));
          o.glyph = h < 0.5 ? '|' : '+';
        } else {
          mix(C, PAPER, CHAR, Math.max(nearFire * 0.9, dark));
          o.glyph = FILL[(h * FILL.length) | 0];
        }
        at(a, b, o);
        pool.spawn(o);
      }
    }
  }
  // its outline (crisp strokes on the letter grid), the folded corner and its crease
  const f = 0.11 * cell, k = 0.45 - 0.25 * dark, e = fx._q;
  const P = [[-hw, Math.max(line, -hh)], [hw, Math.max(line, -hh)], [hw, hh - f], [hw - f, hh], [-hw, hh], [-hw, Math.max(line, -hh)]];
  for (let q = 1; q < P.length; q++) {
    const a0 = P[q - 1], a1 = P[q];
    if (a0[1] < line && a1[1] < line) continue;
    at(a0[0], Math.max(a0[1], line), e);
    const x0 = e.x, y0 = e.y, z0 = e.z;
    at(a1[0], Math.max(a1[1], line), e);
    fx._ink(x0, y0, z0, e.x, e.y, e.z, 0, k, 0, k, 1);
  }
  at(hw - f, hh - f, e);
  const x1 = e.x, y1 = e.y, z1 = e.z;
  at(hw - f, hh, e);
  fx._ink(x1, y1, z1, e.x, e.y, e.z, 0, k * 0.8, 0, k * 0.8, 1);
  at(hw, hh - f, e);
  fx._ink(x1, y1, z1, e.x, e.y, e.z, 0, k * 0.8, 0, k * 0.8, 1);
  return { line, at, cx, cy, cz, ux, uy, uz };
}

/** The fire along a charm's burn line: blobs of K_FIRE that climb (n of them this frame). */
function burnLine(fx, F, hw, line, n, heat) {
  const e = fx._q;
  for (let i = 0; i < n; i++) {
    F.at(fx.krand(-hw, hw), line + fx.krand(-0.04, 0.06), e);
    fx._blob(e.x, e.y, e.z, fx.krand(-0.2, 0.2), fx.krand(1.2, 2.4), fx.krand(-0.2, 0.2), fx.krand(0.14, 0.26), 0.24, 0.06, heat, 0, K_FIRE, 1.5, 0);
  }
}

/** Ash and charred slips falling off a burning charm. */
function ashOf(fx, x, y, z, n, up = 0.4) {
  for (let i = 0; i < n; i++) {
    const o = fx._rec(x + fx.krand(-0.15, 0.15), y + fx.krand(-0.1, 0.1), z + fx.krand(-0.15, 0.15), fx.krand(0.5, 0.9), fx.krand(0.16, 0.22), 0.12, SLIPS, CHAR, CHAR_END);
    o.vx = fx.krand(-0.6, 0.6);
    o.vy = fx.krand(-0.2, up + 0.6);
    o.vz = fx.krand(-0.6, 0.6);
    o.drag = 2;
    o.gravity = -1.6;
    o.spin = fx.krand(-5, 5);
    o.rot = fx.kr() * TAU;
    o.alpha = 0.9;
    o.alphaEnd = 0;
    fx._spawn(fx.alpha, o);
  }
}

export const PEARL_OPT = {
  /** The charge in the palm (fx.js pearlCharge's surface). */
  charge(fx, x, y, z, u, dt) {
    u = Math.max(0, Math.min(1, u));
    const P = fx._toCamera(x, y, z), px = P.x, py = P.y, pz = P.z, A = fx._axes(), F = fx.PK, PL = fx.PL;
    const t = fx.game.time ?? 0, r = 0.2 + 0.42 * u;
    const life = fx._frame();
    fx._chargeAcc2 += dt * (PL === 'a' ? 30 + 50 * u : PL === 'b' ? 20 + 50 * u : 24 + 44 * u);
    const n = Math.min(8, Math.floor(fx._chargeAcc2));
    fx._chargeAcc2 = n >= 8 ? 0 : fx._chargeAcc2 - n;
    if (PL === 'b') {
      // the charm: it grows to the Pearl's size, catches at its foot a third of the way in, burns up it
      const hw = 0.1 + 0.16 * u, hh = 0.2 + 0.32 * u, burn = Math.max(0, (u - 0.3) / 0.7) * 0.45;
      if (life > 0) {
        const C = charm(fx, px, py, pz, hw, hh, burn, 0, life);
        if (u > 0.3) {
          burnLine(fx, C, hw, C.line, 2 + ((u * 4) | 0), 0.55 + 0.2 * u);
          // the heat round it as it takes: a low glow of fire behind the paper
          fx._blob(px, py - hh * 0.4, pz, 0, 0, 0, life, hw * 3, hw * 3, 0.25 + 0.25 * u, 0.25 + 0.25 * u, K_FIRE);
        }
      }
      if (u > 0.3 && n > 0) ashOf(fx, px, py - hh + 2 * hh * Math.max(0, (u - 0.3) / 0.7) * 0.45, pz, Math.min(2, n));
      fx._keep('pearl', px, Math.max(0.9, py), pz, 0.2 + 0.9 * Math.max(0, u - 0.3), 2.5 + 2 * u, 0.35, fx.PLL.light);
      return;
    }
    if (life > 0) {
      // the body: as shipped (cool and wide, a rim), its heart
      fx._blob(px, py, pz, 0, 0, 0, life, r * 2.2, r * 2.2, 0.5 + 0.12 * u, 0.5 + 0.12 * u, F);
      if (PL === 'a') fx._blob(px, py - r * 0.1, pz, 0, 0, 0, life, r * 1.1, r * 1.1, 0.85 + 0.25 * u, 0.85 + 0.25 * u, F);
      fx._blob(px, py, pz, 0, 0, 0, life, r * 0.45, r * 0.45, 0.7 + 0.2 * u, 0.7 + 0.2 * u, K_STEEL);
      // its edge: a still ring of crisp strokes on the letter grid (the shipped arms' weight, nothing turning)
      const R = r * 1.15, hk = 0.6 + 0.35 * u;
      let lx = R, ly = 0;
      for (let j = 1; j <= 12; j++) {
        const a = (j / 12) * TAU, ex = Math.cos(a) * R, ey = Math.sin(a) * R * (PL === 'a' ? 1 + 0.25 * Math.max(0, Math.sin(a)) : 1);
        fx._ink(px + A.rx * lx + A.ux * ly, py + A.ry * lx + A.uy * ly, pz + A.rz * lx + A.uz * ly, px + A.rx * ex + A.ux * ey, py + A.ry * ex + A.uy * ey, pz + A.rz * ex + A.uz * ey, 0, hk, 0, hk, 1, F);
        lx = ex;
        ly = ey;
      }
      // its rim: points in fixed places that flicker (a: flame; c: the moon's still face)
      const m = PL === 'a' ? 12 : 14, fl = Math.floor(t * (PL === 'a' ? 14 : 6));
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU + 0.26, h = hash(i, fl), rr = r * (PL === 'a' ? 0.95 + 0.25 * h * Math.max(0, Math.sin(a)) : 0.8);
        const ca = Math.cos(a) * rr, sa = Math.sin(a) * rr;
        fx._dot(px + A.rx * ca + A.ux * sa, py + A.ry * ca + A.uy * sa, pz + A.rz * ca + A.uz * sa, 0.14 + 0.06 * u, (0.26 + 0.2 * u) * (0.6 + 0.4 * h), F);
      }
    }
    if (PL === 'a') tongues(fx, px, py, pz, r, n, A, F, 0.5 + 0.15 * u);
    else {
      // motes drawn STRAIGHT in from the air round it (no curl)
      for (let i = 0; i < n; i++) {
        const a = fx.kr() * TAU, R = fx.krand(0.7, 1.2) * (0.9 + 0.8 * u), lf = fx.krand(0.2, 0.3);
        const ca = Math.cos(a), sa = Math.sin(a);
        const dx = A.rx * ca + A.ux * sa, dy = A.ry * ca + A.uy * sa, dz = A.rz * ca + A.uz * sa;
        fx._blob(px + dx * R, py + dy * R, pz + dz * R, (-dx * R) / lf, (-dy * R) / lf, (-dz * R) / lf, lf, 0.18, 0.1, 0.32, 0.55, F);
      }
    }
    fx._keep('pearl', px, Math.max(0.9, py), pz, 0.45 + 0.6 * u, 2.5 + 2 * u, PL === 'a' ? 0.35 : 0.15, fx.PLL.light);
  },

  /** A self feeds it (fx.js pearlThread's surface): from its CHEST (a), no line from a hand: beads of
   *  heat (a / c) or paper slips (b) running to the Pearl. */
  feed(fx, ax, ay, az, bx, by, bz, dt) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    if (!(l > 0.6)) return;
    const t = fx.game.time ?? 0, ph = hash(Math.round(ax * 4), Math.round(az * 4)), e = 1 - 0.42 / l;
    if (fx.PL === 'b') {
      const life = fx._frame(), pool = fx.alpha;
      if (!(life > 0) || !pool) return;
      const o = fx._rec(ax, ay, az, life, 0.2, 0.2, '-', PAPER, PAPER);
      o.alpha = o.alphaEnd = 0.9;
      for (let q = 0; q < 3; q++) {
        const s = ((t * 1.1 + ph + q / 3) % 1) * e;
        o.x = ax + dx * s;
        o.y = ay + dy * s + 0.08 * Math.sin((s + ph) * 9);
        o.z = az + dz * s;
        o.glyph = SLIPS[(hash(q, ph) * SLIPS.length) | 0];
        pool.spawn(o);
      }
      return;
    }
    for (let q = 0; q < 3; q++) {
      const s = ((t * 1.3 + ph + q / 3) % 1) * e;
      fx._dot(ax + dx * s, ay + dy * s, az + dz * s, 0.22, 0.3 + 0.2 * s, fx.PK);
    }
  },

  /** A pearl in flight (fx.js pearlFly's surface). */
  fly(fx, x, y, z, dt) {
    const F = fx.PK, A = fx._axes(), t = fx.game.time ?? 0, PL = fx.PL;
    const P = fx._toCamera(x, y, z), px = P.x, py = P.y, pz = P.z;
    const life = fx._frame();
    fx._flyAcc += dt * 70;
    const n = Math.min(4, Math.floor(fx._flyAcc));
    fx._flyAcc = n >= 4 ? 0 : fx._flyAcc - n;
    if (PL === 'b') {
      // the charm burning whole as it flies, fluttering (a lean back and forth, never a turn)
      if (life > 0) {
        charm(fx, px, py, pz, 0.15, 0.28, 0.25, 0.35 * Math.sin(t * 8 + x), life);
        fx._blob(px, py, pz, 0, 0, 0, life, 0.36, 0.36, 0.5, 0.5, K_FIRE);
      }
      tongues(fx, px, py, pz, 0.22, n, A, K_FIRE, 0.55);
      if (n > 0) ashOf(fx, x, y, z, 1, 0.2);
      flyLight(fx, x, y, z);
      return;
    }
    if (life > 0) {
      fx._blob(px, py, pz, 0, 0, 0, life, 0.32, 0.32, 0.72, 0.72, F);
      if (PL === 'c') fx._dot(px, py, pz, 0.1, 0.6, K_STEEL);
    }
    if (PL === 'a') tongues(fx, px, py, pz, 0.16, Math.min(2, n), A, F, 0.5);
    // the tail: blobs left where it was (the pearl flies on)
    for (let i = 0; i < n; i++) {
      fx._blob(x + fx.krand(-0.08, 0.08), Math.max(0.75, y + fx.krand(-0.08, 0.08)), z + fx.krand(-0.08, 0.08), fx.krand(-0.3, 0.3), fx.krand(-0.15, 0.2), fx.krand(-0.3, 0.3), fx.krand(0.18, 0.28), 0.3, 0.14, 0.5, 0.06, F, 1.5, 0);
    }
    flyLight(fx, x, y, z);
  },

  /** It bursts (fx.js pearlBurst's surface): a ragged front out to its radius, thrown STRAIGHT out (no
   *  swirl, no arms): cracks run straight from it; b throws torn paper and ash with its flame. */
  burst(fx, x, z, r) {
    const F = fx.PK, Pd = fx.d?.pearl, PL = fx.PL, L = fx.PLL;
    const drive = Pd?.kind === 'drive' && !Pd.flying;
    if (drive) PEARL_OPT.drive(fx, x, z, r);
    fx.shock(x, z, Math.max(1, r * 1.05), fx._opt(1.05, 0.9, PL === 'b' ? 'fire' : fx._front, drive ? 0.07 : 0, false));
    for (let i = 0, m = drive ? 14 : 22; i < m; i++) {
      const a = fx.kr() * TAU, sp = fx.krand(2, 5), up = fx.krand(-0.5, 2.5), ca = Math.cos(a), sa = Math.sin(a);
      fx._blob(x + ca * 0.15, fx.krand(0.85, 1.2), z + sa * 0.15, ca * sp, up, sa * sp, fx.krand(0.25, 0.4), 0.36, 0.7, 0.5, 0, F, 3.5, 1);
    }
    if (PL === 'b') {
      // the charm torn apart: paper slips flung out, ash
      for (let i = 0; i < 16; i++) {
        const a = fx.kr() * TAU, sp = fx.krand(2, 4.5), lit = i & 1;
        const o = fx._rec(x, fx.krand(0.9, 1.3), z, fx.krand(0.5, 0.9), fx.krand(0.2, 0.26), 0.16, SLIPS, lit ? PAPER : CHAR, lit ? CHAR : CHAR_END);
        o.vx = Math.cos(a) * sp;
        o.vy = fx.krand(0.5, 2.5);
        o.vz = Math.sin(a) * sp;
        o.drag = 2.6;
        o.gravity = -2.4;
        o.spin = fx.krand(-7, 7);
        o.rot = fx.kr() * TAU;
        o.alpha = 1;
        o.alphaEnd = 0;
        fx._spawn(fx.alpha, o);
      }
      ashOf(fx, x, 1.1, z, 6, 1.2);
    } else {
      const a0 = fx.kr() * TAU;
      for (let q = 0; q < 5; q++) {
        const a = a0 + (q / 5) * TAU + fx.krand(-0.3, 0.3), rr = r * fx.krand(0.6, 0.95);
        fx._ink(x, 0.12, z, x + Math.cos(a) * rr, 0.12, z + Math.sin(a) * rr, 0.35, 0.9, 0, 0.4);
      }
    }
    if (!drive) for (let i = 0; i < 6; i++) fx._blob(x + fx.krand(-0.2, 0.2), fx.krand(0.9, 1.2), z + fx.krand(-0.2, 0.2), 0, fx.krand(0.5, 1.5), 0, fx.krand(0.14, 0.22), 0.45, 1.0, 0.45, 0, F, 2);
    sparks(fx, x, 1.0, z, 10, 2.5, 6);
    fx._light({ x, y: 1.3, z, color: L.light, intensity: 3.5, radius: r + 4, life: 0.35, fade: 0.3 });
  },

  /** The drive's blast along his line (straight streaks, no helix). */
  drive(fx, x, z, r) {
    const d = fx.d, F = fx.PK, yaw = Number.isFinite(d?.yaw) ? d.yaw : 0, fx_ = Math.sin(yaw), fz = Math.cos(yaw), sx = -fz, sz = fx_;
    const x0 = x - fx_ * 0.5, z0 = z - fz * 0.5, L = r + 0.6;
    for (let i = 0; i < 28; i++) {
      const sp = fx.krand(5, 11), lat = fx.krand(-1.6, 1.6), along = fx.krand(-0.2, 0.9);
      fx._blob(x0 + fx_ * along + sx * fx.krand(-0.2, 0.2), fx.krand(0.9, 1.4), z0 + fz * along + sz * fx.krand(-0.2, 0.2), fx_ * sp + sx * lat, fx.krand(-0.3, 1.0), fz * sp + sz * lat, fx.krand(0.2, 0.32), 0.34, 0.62, 0.42, 0, F, 4, 0.5);
    }
    for (let q = -1; q <= 1; q++) {
      const w = q * 0.22, y = 1.15 + q * 0.08;
      fx._ink(x0 + sx * w, y, z0 + sz * w, x0 + fx_ * L + sx * w * 1.4, y, z0 + fz * L + sz * w * 1.4, 0.16, 0.3, 0, 0.9);
    }
    sparks(fx, x0, 1.15, z0, 6, 3, 8);
  },

  /** b: a charm comes apart (with fx.js pearlFizzle's flame): ash and charred slips. */
  ash(fx, x, y, z) {
    ashOf(fx, x, Math.max(0.8, y), z, 8, 1);
  },

  /** The Moon-Swallowing Pearl held up over his head going dark (fx.js greatPearl's surface). */
  great(fx, x, y, z, u, dt) {
    u = Math.max(0, Math.min(1, u));
    const P = fx._toCamera(x, y, z), px = P.x, py = P.y, pz = P.z, A = fx._axes(), F = fx.PK, PL = fx.PL;
    const kn = 0.6 + 1.7 * u, t = fx.game.time ?? 0;
    const life = fx._frame();
    fx._greatAcc += dt * (16 + 28 * u);
    const n = Math.min(6, Math.floor(fx._greatAcc));
    fx._greatAcc = n >= 6 ? 0 : fx._greatAcc - n;
    if (PL === 'b') {
      // a great charm, charring dark from its edges in, its rim burning
      const hw = 0.25 + 0.45 * u, hh = 0.5 + 0.85 * u;
      if (life > 0) {
        const C = charm(fx, px, py, pz, hw, hh, 0, 0, life, Math.min(1, u * 1.15), 1.6);
        const m = 10 + ((u * 10) | 0), e = fx._q;
        for (let i = 0; i < m; i++) {
          const s = hash(i, Math.floor(t * 10)), side = i % 4;
          const a = side < 2 ? (side ? hw : -hw) : (s * 2 - 1) * hw, b = side < 2 ? (s * 2 - 1) * hh : side === 2 ? hh : -hh;
          C.at(a, b, e);
          fx._blob(e.x, e.y, e.z, 0, 0, 0, life, 0.26, 0.26, (0.3 + 0.3 * u) * (0.7 + 0.3 * s), (0.3 + 0.3 * u) * (0.7 + 0.3 * s), K_FIRE);
        }
        tongues(fx, px, py + hh * 0.7, pz, hw, Math.min(3, n), A, K_FIRE, 0.5);
      }
      fx._keep('great', px, Math.max(1, py), pz, 1.0 + 1.4 * u, 4 + 2 * u, 0.35, fx.PLL.light);
      return;
    }
    if (life > 0) {
      // the disc: a moon going dark (as shipped)
      fx._blob(px, py, pz, 0, 0, 0, life, kn, kn, 1.05 - 0.45 * u, 1.05 - 0.45 * u, K_STEEL);
      const rr = kn * 0.5, m = Math.max(12, Math.round(14 + 16 * u));
      // its corona: in fixed places, flickering (as shipped it went round)
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU, fl = 0.7 + 0.3 * hash(i, Math.floor(t * 12));
        const ca = Math.cos(a) * rr, sa = Math.sin(a) * rr;
        fx._dot(px + A.rx * ca + A.ux * sa, py + A.ry * ca + A.uy * sa, pz + A.rz * ca + A.uz * sa, 0.26, (0.32 + 0.3 * u) * fl, F);
      }
    }
    if (PL === 'a') tongues(fx, px, py, pz, kn * 0.5, Math.min(4, n), A, F, 0.5);
    for (let i = 0; i < n; i++) {
      const a = fx.kr() * TAU, R = fx.krand(1.0, 1.9) * (0.7 + 0.4 * u), lf = fx.krand(0.24, 0.36);
      const ca = Math.cos(a), sa = Math.sin(a);
      const dx = A.rx * ca + A.ux * sa, dy = A.ry * ca + A.uy * sa, dz = A.rz * ca + A.uz * sa;
      fx._blob(px + dx * R, py + dy * R, pz + dz * R, (-dx * R) / lf, (-dy * R) / lf, (-dz * R) / lf, lf, 0.26, 0.14, 0.34, 0.45, F);
    }
    fx._keep('great', px, Math.max(1, py), pz, 1.2 + 1.6 * u, 4 + 2 * u, 0.25, fx.PLL.light);
  },
};
