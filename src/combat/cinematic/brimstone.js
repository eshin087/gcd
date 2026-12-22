import {
  sin,
  cos,
  min,
  max,
  abs,
  hypot,
  rand,
  out,
  gate,
  sat,
  wave,
  spin,
  fract,
  empty,
  tent,
  validNumber,
} from './pen.js';
import {
  FIRE,
  GOLD,
  IVORY,
  IRON,
  STEEL,
  DUSK,
  EDGE,
  FLAME,
  CHIP,
  MIST,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
  CONTACT,
} from './strokes.js';
import { spall, shed } from './motion.js';
import { wick, heelDust } from './ceremony.js';
import { barb } from './lash.js';
import { catchHide } from './scute.js';
import { BREAK } from '../../world/breakTuning.js';

function hurl(s, c, d) {
  const move = c.act,
    p = c.pose;
  if (!move || move.aborted || move.none) return;
  const b = move.piece;
  if (!b) return;
  const grip = d.terrain.hold;
  const v = sat(move.k),
    f = move.phase;
  if (grip.piece === b) {
    const m = p.tip,
      h = b.h;
    const a = s.pt(grip.bx, grip.by, grip.bz);
    const end = s.off(a, grip.ax * h, grip.ay * h, grip.az * h);
    const wood = b.mat === 'wood',
      tone = wood ? IRON : IVORY;
    const glow = grip.rooted ? 0.71 + 0.21 * sin(grip.sh) : f === 'active' ? 1.62 : 0.96;
    const size = min(1.36, max(0.44, b.r));
    catchHide(d, m, d.rig.pt.jawTip, glow, 0.52, 1.75, glow * 0.91, 1.86);
    // A fracture opens in the object from the bite outwards. On a
    // rooted tree the hot cracks stop where the bark meets the earth.
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const root = s.at(a, side * 0.67 * size, 0.24);
      const edge = s.at(end, side * 0.37 * size, 0.23);
      const knot = s.at(m, side * 0.93 * size, 0.19);
      const nick = s.at(knot, side * 0.34, 0.38, -0.07);
      s.line(knot, nick, IVORY, CHIP, 0.279, glow * 1.92, 0.142, glow * 0.91, side);
      if (s.left)
        s.bend(knot, s.mix(knot, root, 0.61), root, tone, THREAD, 0.257, glow * 1.78, s.count(3, 1), 0.57, 0.33);
      if (s.left) s.line(knot, edge, wood ? IRON : STEEL, GRAIN, 0.217, glow * 1.46, 0.092, 0.41, side);
    }
    if (grip.rooted) heelDust(s, a, v * 0.41, IRON, 1.47, 1.19);
    else if (f === 'lift' && s.left) {
      const w = gate(v, 0.18, 1);
      for (let j = 0; j < s.count(8, 3) && s.left; j++) {
        const k = w - 0.21 * rand(j);
        if (k < 0) continue;
        const u = spin(j),
          low = s.pt(b.x, 0.136, b.z);
        const q = s.polar(low, u, size * 1.26 + 0.87 * k, 0.63 * wave(k));
        const l = s.polar(low, u, size * 0.96, 0.27 * wave(k));
        s.line(q, l, j % 3 ? IRON : DUSK, GRAIN, 0.291, wave(k) * 1.78, 0.12, 0.26, j);
      }
    }
    for (let j = 0; j < s.count(8, 3) && s.left; j++) {
      const a = spin(j),
        q = fract(s.now * 1.87 + j * 0.31);
      const tip = s.polar(m, a, 0.33 + 0.45 * q, 0.256 + 0.7 * q);
      const edge = s.off(tip, 0.22 * cos(a), 0.37 * wave(q), 0);
      s.line(tip, edge, j % 2 ? IRON : IVORY, CHIP, 0.213, 1.56 * wave(q), 0.08, 0.26, j);
    }
  } else if (b.state === 0 && f !== 'recovery') {
    const base = s.pt(b.x, 0.16, b.z),
      r = b.r * 1.06;
    for (let j = 0; j < s.count(6, 3) && s.left; j++) {
      const ang = spin(j) + 0.12 * sin(j + s.now * 1.5);
      const q = s.polar(base, ang, r),
        t = fract(s.now * 2.36 + 0.23 * j);
      s.line(q, s.off(q, 0.14 * sin(ang), 0.86 * t, 0.16 * cos(ang)), IVORY, GRAIN, 0.18, 1.27 * wave(t));
    }
  }
  // A dragon:spell announcement begins the throw but is at the body
  // centre. The true release is later and belongs at the jaw.
  if (move.thrown) {
    for (const shot of d.terrain.shots)
      if (shot.on && shot.action === move && shot.t < 0.31 && s.left) {
        const root = s.pt(shot.x0, shot.y0, shot.z0);
        s.axis(shot.dx, shot.dz);
        spall(s, root, shot.t, IRON, CHIP, s.count(12, 4), 8.61, 3.46, 0.68, 14, 0.39, 1.59);
        if (s.left) catchHide(d, p.tip, p.head, 1.32 * (1 - gate(shot.t, 0.031, 0.26)), 0.43, 2.19);
      }
  }
}
function tailBat(s, c, d) {
  const a = c.act,
    t = d.rig?.tail,
    b = a?.piece;
  if (!t || !b || a.aborted || a.none) return;
  const k = sat(a.k),
    act = a.phase === 'active';
  if (a.phase === 'windup' || (act && !a.batted)) {
    const w = act ? 1 : gate(k, 0.12, 0.91);
    const p = s.pt(b.x, 0.17, b.z),
      r = b.r;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const q = s.at(p, j * r * 0.93, 0.12);
      const m = s.at(q, j * 0.19, b.h * 0.61);
      const end = s.at(p, j * r * 0.35, b.h * 0.93);
      s.bend(q, m, end, IVORY, CHIP, 0.293, w * 1.42, s.count(4, 1), 0.61, 0.33);
    }
    if (!act && s.left) {
      for (let i = 4; i < t.n && s.left; i += 2) {
        const u = (w - i / t.n + 0.25) * 2;
        if (u > 0 && u < 1) wick(s, s.off(t.p[i - 1], 0, 0.49), s.off(t.p[i + 1], 0, 0.39), u, GOLD, 0.31, 1.46, 0.77);
      }
    }
  }
  const q = s.sig.notes.latest();
  const hit = q.live && q.located && q.name === 'tailBat' && q.tag === 'dragon:spell' && q.age < 0.54;
  if (hit) {
    const p = s.flat(q.p);
    s.axis(a.ux, a.uz);
    const hot = tent(q.age / 0.361, 0.11);
    // The boulder sends two low, asymmetric fans in the actual launch plane.
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const rim = s.at(p, j * b.r, 0.31, 0.07);
      const edge = s.at(p, j * (b.r + 1.86), 0.45, j < 0 ? 3.46 : 2.77);
      const bow = s.at(p, j * (b.r + 1.17), 1.86, 0.8);
      s.ribbon(
        rim,
        bow,
        edge,
        gate(q.age, 0.062, 0.36),
        out(q.age / 0.23),
        IRON,
        CHIP,
        0.392,
        hot * 2.19,
        s.count(5, 1)
      );
    }
    if (s.left) spall(s, p, q.age, IVORY, CHIP, s.count(10, 2), 10.37, 4.47, 1.79, 14, 0.47, 1.79);
    s.face(d.yaw);
  }
  if (s.left && act) barb(s, c, d, wave(0.08 + 0.89 * k), IRON, true);
}

// Only the low, batted piece uses x/y/z. A lob has a separate centre of
// mass and an angular velocity. The other fields may still refer to an
// earlier shot that occupied that slot. Never mix those frames.
export function fleck(s, c, d, e) {
  const shots = d.terrain?.shots;
  if (!shots || !e.scree) return;
  for (const b of shots) {
    const q = e.scree.list[b.i];
    if (!b.on) {
      if (q.live && q.tag === 'arc') {
        q.live = false;
        if (b.t >= b.T && b.attack === 'hurl' && q.move === d.phase && s.app.allows(b.attack)) {
          q.tag = 'land';
          q.at = s.now;
          q.age = 0;
          q.life = 0.66;
          q.live = true;
          q.p.set(b.tx, 0.103, b.tz);
          q.yaw = b.yaw;
        }
      }
      continue;
    }
    q.live = false;
    if (!b.piece || (b.attack !== 'hurl' && b.attack !== 'tailBat') || !s.app.allows(b.attack)) continue;
    if (b.mode === 1) {
      if (!s.left) continue;
      s.axis(b.dx, b.dz);
      // A short crescent rides the used face. Keep the player's outline
      // open as the rock reaches the actual collision test.
      const p = s.pt(b.x, b.y + b.piece.h * 0.5, b.z),
        r = b.r;
      const edge = s.at(p, 0.57 * r, 0.22 * r, 0.76 * r);
      s.line(edge, s.at(p, -0.63 * r, 0.59 * r, 0.68 * r), IVORY, CONTACT, 0.367, 2.29, 0.242, 1.65, 1);
      // A pair of steel facets pick up the game's existing cue tint,
      // including while the broader amber wake yields to a live flash.
      // The angular shimmer rides the rock. No screen-space hint.
      if (s.left) {
        const glint = s.at(p, 0.36 * r, 0.82 * r, 0.43 * r);
        s.heat(glint, min(1.24, 0.62 + 0.49 * r), 2.54 + 0.24 * cos(b.ang * 3), 'steel');
        if (s.left && !s.low) s.heat(s.at(glint, -0.51 * r, 0.11 * r, -0.14 * r), 0.78, 1.96, 'steel');
      }
      // The base skips over the ground, the visible mass rotates about
      // that base. Keep this amber streak at the turning crest of the rock.
      if (s.left) {
        const h = b.piece.h * 0.51;
        const crest = s.at(p, 0, (cos(b.ang) - 1) * h + 0.88 * r, sin(b.ang) * h);
        s.line(crest, s.at(crest, 0.43 * r, 0.32, -min(2.04, b.s)), IRON, EDGE, 0.394, 2.4, 0.167, 0.38, 2);
      }
    } else {
      q.live = true;
      q.tag = 'arc';
      q.at = s.now;
      q.age = 0;
      q.life = 0.78;
      q.move = d.phase;
      q.wood = b.piece.mat === 'wood';
      q.weight = b.piece.weight ?? 1;
      if (!s.left) continue;
      const t = min(b.t, b.T),
        angle = b.ang + b.w * t;
      const u = sin(angle),
        v = cos(angle);
      const p = s.pt(b.cx, b.cy, b.cz);
      s.axis(b.dx, b.dz);
      const a = s.at(p, 0, -b.hc * v, -b.hc * u);
      const z = s.at(a, 0, v * b.piece.h, u * b.piece.h);
      s.line(z, a, IVORY, CONTACT, 0.35, 2.14, 0.281, 1.81, b.i);
      if (s.left) {
        const bark = s.at(a, min(0.36, b.piece.r * 0.67), 0.19, 0.27);
        s.line(bark, s.at(a, min(0.84, b.piece.r), 0.6, -0.11), IRON, CHIP, 0.413, 2.23, 0.177, 0.94, 2);
      }
    }
  }
  s.face(d.yaw);
}
export function shingle(s, c, d, e) {
  if (!d.terrain?.shots || !e.scree) return;
  for (const b of d.terrain.shots) {
    if (!b.on || !b.piece || !s.left || (b.attack !== 'hurl' && b.attack !== 'tailBat') || !s.app.allows(b.attack))
      continue;
    s.axis(b.dx, b.dz);
    if (b.mode === 1) {
      const h = b.piece.h * 0.5,
        r = b.r;
      const p = s.pt(b.x + sin(b.ang) * h * b.dx, b.y + cos(b.ang) * h, b.z + sin(b.ang) * h * b.dz);
      for (let j = 1; j >= -1 && s.left; j -= 2) {
        const a = s.at(p, r * 0.92 * j, 0.34, 0.22 * r);
        const spit = s.at(a, (0.38 + 0.19 * sin(b.ang)) * j, 0.66, -1.07);
        const tail = s.at(a, j * 0.57, 0.184, -min(3.46, b.s));
        s.bend(a, spit, tail, IRON, RUSH, 0.391, 2.23, s.count(4, 2), 0.26, 0.24, j);
        const tip = s.flat(p, r * 0.73 * j, 0.146, -0.15);
        if (s.left) s.line(tip, s.at(tip, 0.47 * j, 0.14, -min(b.s, 2.42)), IVORY, GRAIN, 0.386, 1.42);
        if (s.left && !s.low) s.heat(s.at(tip, 0.16 * j, 0.239, -0.81), 0.57, 0.53, 'smoke');
      }
      for (let i = 0; i < s.count(6, 2) && s.left; i++) {
        const q = fract(b.t * 4.38 + rand(i)),
          j = i % 2 ? 1 : -1;
        const x = s.flat(p, j * (0.39 + 1.6 * q), 0.18 + 0.84 * wave(q), -min(b.s, 5.37 * q));
        s.line(x, s.at(x, j * 0.23, 0.19, -0.61), i % 3 ? IRON : STEEL, CHIP, 0.179, wave(q) * 1.82);
      }
    } else {
      // The root and crown follow their own parabolic and rotating paths.
      // Reconstruct prior positions, including during a time-stopped parry.
      const t = min(b.t, b.T),
        r = min(b.piece.r, 0.81);
      const vy = b.vy - BREAK.thrown.gravity * t,
        v = hypot(b.vx, b.vz);
      const p = s.pt(b.cx, b.cy, b.cz),
        angle = b.ang + b.w * t;
      for (let z = 0; z < s.count(5, 2) && s.left; z++) {
        const k = z === 0 ? -b.hc : z === 1 ? b.piece.h - b.hc : (z - 1) * 0.25 * b.piece.h - b.hc;
        const width = z < 2 ? 0.397 : r * 0.37;
        const d = z === 1 ? 0.61 : z === 0 ? -0.58 : 0;
        let a = s.at(p, d * r, 0.19 + k * cos(angle), k * sin(angle));
        const n = s.count(5, 2);
        for (let i = 1; i <= n && s.left; i++) {
          const dt = min(t, ((0.119 + 0.012 * z) * i) / n);
          if (dt <= 0) break;
          const prev = angle - b.w * dt;
          const q = s.at(
            p,
            d * (r + 0.31 * i),
            0.19 + k * cos(prev) - dt * (vy + 0.5 * BREAK.thrown.gravity * dt),
            k * sin(prev) - dt * v
          );
          const tone = z === 1 ? IRON : z < 2 ? IVORY : DUSK;
          const u = i / n,
            l = (i - 1) / n;
          s.line(
            a,
            q,
            tone,
            z === 1 ? EDGE : z === 0 ? RUSH : MIST,
            width * (1 - 0.62 * l),
            2.18 * (1 - 0.75 * l),
            width * (1 - 0.62 * u),
            2.18 * (1 - 0.75 * u),
            z + 1
          );
          a = q;
          if (t <= dt) break;
        }
      }
    }
  }
  for (const q of e.scree.list)
    if (q.live && q.tag === 'land' && q.move === d.phase && s.left && s.app.allows('hurl')) {
      // Follow the skid forward. Tall trunks split into long strips of
      // bark, a stone kicks up a shorter shower of chips. Leave the centre
      // open for GCD even on a direct hit.
      const wood = q.wood,
        n = s.count(8, 4),
        t = q.age;
      s.face(q.yaw);
      for (let i = 0; i < n && s.left; i++) {
        const v = (t - 0.045 * rand(i + 7)) / (0.36 + 0.243 * rand(i + 28));
        if (v < 0 || v >= 1) continue;
        const side = i % 2 ? 1 : -1,
          dx = 1.26 + rand(i + 4) * 2.4;
        const z = (wood ? 5.32 : 3.63) * (0.74 + rand(i) * 0.39);
        const y = (0.66 + rand(i + 2) * 1.93) * min(1.26, 0.68 + 0.21 * q.weight);
        const k = tent(v, 0.19),
          u = max(0, v - (wood ? 0.213 : 0.108));
        const end = s.at(q.p, side * (0.51 + dx * v), y * wave(v), z * out(v) - 1.21);
        const root = s.at(q.p, side * (0.51 + dx * u), y * wave(u), z * out(u) - 1.21);
        s.line(
          end,
          root,
          i % 3 ? (wood ? IRON : STEEL) : IVORY,
          wood ? THREAD : CHIP,
          wood ? 0.341 : 0.473,
          k * 2.32,
          0.129,
          k * 0.47,
          7 + i
        );
        if (!s.low && s.left) {
          const lo = s.flat(end, side * 0.15, 0.12, 0);
          const turn = s.at(lo, side * 0.71, 0.49 * k, -0.51);
          s.bend(lo, turn, s.at(q.p, side * 0.33, 0.16, -0.81), DUSK, GRAIN, 0.516, k * 1.41, 2, 0.29, 0.31);
        }
      }
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = s.at(q.p, j * 0.87, 0.19, -0.96),
          b = s.at(q.p, j * 2.41, 0.41, 1.76);
        s.ribbon(
          a,
          b,
          s.at(q.p, j * 1.24, 0.13, 5.11),
          gate(t, 0.103, 0.575),
          gate(t, 0, 0.174),
          wood ? IRON : STEEL,
          CHIP,
          0.327,
          1.66,
          s.count(4, 2)
        );
      }
    }
}
export const brimstone = { hurl, tailBat };
