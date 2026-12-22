import { sin, cos, min, max, abs, rand, out, gate, sat, wave, spin } from './pen.js';
import { STEEL, IVORY, EDGE, CHIP, SHINE, THREAD, CONTACT, GRAIN, RUSH, CARRY } from './strokes.js';
import { follow } from './motion.js';
import { bevel, whisk } from './trace.js';
import { metal } from './sunstrike.js';

// A split second of shutter drag. The entry point is always a solved
// knuckle, instep or palm. White and gold leave space for the blue and
// red warning. A distinct optical response only on a witnessed strike.
const JAB = 1,
  FLICK = 2,
  HOOK = 3,
  CROSS = 4,
  BACK = 5,
  SIDE = 6,
  SPIN = 7,
  PALM = 8,
  UP = 9;
function print(s, c, origin, w, style, tone, side) {
  const e = s.sig,
    b = e.hits.latest(),
    a = e.injury.latest();
  if (!b.live || b.tag !== 'player:hurt' || b.move !== c.name || !a.live || a.at !== b.at) return;
  const t = b.age;
  if (abs(c.after - t) > 0.091 || t > 0.267 || !s.left) return;
  const dest = a.p,
    span = dest.distanceTo(origin);
  if (span > 4.24) return;
  const sweep = style === FLICK || style === HOOK || style === BACK || style === SPIN;
  const front = style === PALM || style === SIDE;
  const u = out(t / 0.226),
    fall = 1 - gate(t, 0.029, 0.169),
    lift = 1 - gate(t, 0.042, 0.266);
  const x = style === UP ? -0.213 : sweep ? side * (0.429 + 0.152 * span) : -0.106 * side;
  const bend = s.at(s.mix(origin, dest, 0.5), x, style === UP ? -0.619 : sweep ? 0.14 : 0.05);
  // Compress air into the near surface of the victim. Never drag the
  // contact through subsequent knockback, a dodge or the next pose.
  const target = s.mix(dest, origin, min(0.37, 0.174 / max(0.01, span)));
  if (span > 0.19 && fall > 0.02) {
    s.ribbon(
      target,
      bend,
      origin,
      0,
      1 - gate(t, 0.019, 0.15),
      tone,
      CARRY + SHINE,
      0.247 * w,
      2.05 * fall,
      s.count(sweep ? 4 : 3, sweep ? 2 : 1),
      0.37,
      style
    );
    if (!s.low && s.left) {
      const lip = s.at(bend, -x * 0.74, -0.299 * w);
      s.ribbon(
        target,
        lip,
        origin,
        0.026,
        1 - gate(t, 0.018, 0.133),
        STEEL,
        CARRY + THREAD,
        0.203 * w,
        1.65 * fall,
        3,
        0.27,
        side
      );
    }
  }
  if (s.left && fall > 0.05) s.dot(target, IVORY, 0.248 * w, 2.16 * fall, CARRY + CONTACT);
  // Break the line in the direction of force. An uppercut rises,
  // a backhand bends through the shoulders, the travelling side kick
  // parts the air in a much flatter and wider fan.
  const upper = style === UP;
  const punch = style === JAB || style === CROSS;
  if (punch && fall > 0.037) {
    // A travelling spike at an oblique angle, visible past the shoulder
    // even if the entire short stroke is hidden by a fighter's back.
    const jab = style === JAB,
      v = gate(t, -0.03, 0.102),
      main = jab ? 0.94 : 1.176;
    const a = s.at(target, side * 0.178, 0.091, -0.091);
    const end = s.at(target, side * (main + v * 0.41), jab ? 0.242 : -0.349, -0.62);
    const fine = s.at(target, -side * main * 0.75, jab ? -0.386 : 0.551, -0.52);
    if (s.left)
      s.line(s.mix(a, end, v), end, tone, CARRY + EDGE, jab ? 0.242 : 0.266, 2.13 * fall, 0.057, 0.284 * fall, style);
    if (s.left && !s.low)
      s.line(s.mix(target, fine, v), fine, STEEL, CARRY + SHINE, 0.198, 1.893 * fall, 0.047, 0.142 * fall, style);
  }
  const turn = style === SPIN ? 2.31 : style === BACK ? 1.94 : style === HOOK ? 1.54 : 1.186;
  const bendY = style === SPIN ? -0.47 : style === FLICK ? 0.413 : style === HOOK ? 0.274 : 0.09;
  const n = sweep ? 1 : 2;
  for (let i = 0; i < n && s.left; i++) {
    const dir = sweep ? side : i ? -1 : 1;
    const delta = style === CROSS ? 0.6 : front ? 0.04 : 0.283;
    const reach = w * ((punch ? 1.031 : 0.87) + (punch ? 0.293 : 0.399) * u);
    const x = sweep ? turn * dir : upper ? 0.66 * dir : reach * dir * (front ? 1.37 : 1);
    const y = upper ? 2.19 : sweep ? bendY : delta * dir + 0.23 * u;
    const back = sweep ? -1.36 : upper ? -0.46 : front ? -0.67 : 0.39;
    const end = s.at(target, x, y, back);
    const arch = s.at(
      target,
      x * (sweep ? 0.891 : 0.429),
      y * 0.63 + (sweep ? 0.29 : upper ? 0.48 : 0.212) * w,
      sweep ? 0.56 : front ? 0.762 : -0.133
    );
    const h = lift * (sweep ? 2.29 : i === 0 ? 2.136 : 1.79);
    const start = gate(t, sweep ? 0.035 : 0.006, 0.231),
      head = min(0.94, (sweep ? 0.588 : 0.721) + 0.417 * u);
    const ink = sweep ? tone : i ? STEEL : tone;
    s.ribbon(
      target,
      arch,
      end,
      start,
      head,
      ink,
      CARRY + EDGE,
      0.296 * w,
      h,
      s.count(sweep ? 6 : 4, sweep ? 3 : 2),
      0.186,
      i
    );
    if (!s.low && s.left && (sweep || w > 1.08)) {
      const k = s.at(arch, -0.19 * dir, -0.39, -0.22);
      const e = s.at(end, -0.317 * dir, -0.183, -0.22);
      s.ribbon(target, k, e, start, 0.918 * head, STEEL, CARRY + THREAD, 0.187 * w, h * 0.726, 3, 0.14, i);
    }
  }
  if (!s.left) return;
  const sparks = s.count(style === JAB ? 5 : front ? 9 : 8, 2);
  for (let i = 0; i < sparks && s.left; i++) {
    const k = rand(i + style * 5),
      a = spin(i) + side * 0.362;
    const v = sat((t + 0.038 - 0.043 * k) / (0.146 + 0.106 * k));
    if (v <= 0 || v >= 1) continue;
    const r = (0.244 + (0.73 * w + 0.71 * k) * out(v)) * (style === JAB ? 0.839 : 1);
    const sideward = cos(a) * (sweep ? 0.92 : 1) + (sweep ? 0.512 * side : 0);
    const rise = sin(a) * (front ? 0.73 : 0.581) + (upper ? 0.72 : 0.14);
    const p = s.at(target, r * sideward, r * rise - 0.37 * v * v, (0.51 * k - 0.311) * r);
    const tail = s.mix(p, target, (0.38 + 0.15 * k) * (1 - 0.66 * v));
    const heat = (0.269 + 0.72 * wave(v)) * (1 - gate(v, 0.457, 0.926));
    s.line(p, tail, i % 3 ? tone : IVORY, CARRY + CHIP, 0.148 + 0.061 * k, 2.07 * heat, 0.081, 0.321 * heat, i);
    if (i < 2 && s.tick && t < 0.09) s.bit(p, sideward * 3.7, rise * 3.7, 0.48, STEEL, i ? '/' : '.', 0.241, -13);
  }
}

// Turn the forearm and shin history into reflections, with each end
// rooted at an actual frame. The little outer lip gives a fast strike
// a shape at fighting distance without drawing an invented attack arc.
function edge(s, c, tone, side, w, style, gain) {
  if (gain < 0.034 || !s.left) return;
  const v = c.pose,
    tip = v.tip;
  const upper = style === UP;
  const turn = style === BACK || style === HOOK || style === SPIN || style === FLICK;
  const leg = style === SIDE || style === SPIN;
  const length = turn || leg ? 0.189 : 0.128;
  const h = 2.05 * gain;
  const width = 0.262 * w;
  const base = v.inner;
  const rim = s.mix(base, tip, 1.076);
  s.line(rim, base, tone, CONTACT, width, h, 0.091, 0.32 * h, style);
  if (s.left) s.dot(tip, IVORY, width * 1.23, 2 * gain, CONTACT);
  if (turn || upper || leg) {
    let lead = tip,
      lip = s.mix(base, tip, 0.79),
      a = h;
    const n = s.count(7, 3);
    for (let i = 0; i < c.n && i < n && s.left; i++) {
      const frame = c.past[i],
        u = (s.now - frame.at) / length;
      if (u > 1 || frame.strike !== c.i) break;
      const p = frame.tip,
        d = p.distanceToSquared(lead);
      if (d > 4.6) break;
      if (d < 0.00084) continue;
      const f = 0.13 + 0.87 * (1 - u);
      const reach = leg ? 0.67 : style === FLICK ? 0.28 : 0.47;
      const tail = s.mix(frame.inner, p, 1 + reach * f);
      const hot = h * f;
      s.line(lead, tail, tone, EDGE, (width * a) / h, a, width * f, hot, i);
      if (s.left && !s.low) {
        const pivot = s.mix(frame.inner, p, 0.739);
        s.line(lip, pivot, STEEL, THREAD, 0.144 * w, a * 0.721, 0.083, hot * 0.47, i);
        lip = pivot;
      }
      a = hot;
      lead = tail;
    }
  } else {
    bevel(s, c, 'tip', 'inner', tone, STEEL, SHINE, h, width, length, 0.67);
  }
  // Lift off the outer edge of a turn. The guard and recovery are
  // deliberately bare. The edge is still curved if the fist stalls.
  const release = gate(c.after, -0.084, 0.006) * (1 - gate(c.after, 0.009, 0.093));
  if (s.left && release > 0.035) {
    const span = w * (turn ? 1.16 : upper ? 0.52 : 0.684);
    const root = s.mix(rim, base, 0.141);
    const end = s.at(base, side * span, (upper ? -0.66 : turn ? 0.184 : -0.079) * w, -span * 0.53);
    const via = s.at(root, side * 0.77 * span, upper ? -0.29 : turn ? 0.16 : 0.21, -0.167);
    s.bend(root, via, end, STEEL, RUSH, 0.208 * w, 1.82 * release, s.count(4, 2), 0.311, 0.227, side);
  }
  whisk(s, c, 'tip', tone, gain, turn ? '/' : '-', -8, 0.25);
}

// Paired palms bow the pressure front outwards at the instant the
// hands drive forward. They are not Applause's circular area attack.
function push(s, c, tone, w, heat) {
  if (heat < 0.045 || !s.left) return;
  const v = c.pose;
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = j < 0 ? v.hand : v.off;
    const head = s.at(a, 0.071 * j, 0.037, 0.168);
    const shoulder = j < 0 ? v.wing : v.left;
    const end = s.at(shoulder, j * 0.32 * w, 0.18);
    const arch = s.at(a, j * 0.656 * w, 0.042, -0.65);
    s.bend(head, arch, end, j > 0 ? STEEL : tone, SHINE, 0.222 * w, 1.97 * heat, s.count(4, 2), 0.29, 0.176, j);
    if (!s.low && s.left) follow(s, c, j < 0 ? 'hand' : 'off', IVORY, THREAD, 0.181, 1.45 * heat, 0.141, 0.21, 4);
  }
}
function ground(s, c, tone, style, w) {
  if (!s.left || !c.hasPin) return;
  const t = c.after,
    shift = out(t / 0.274),
    h = 1 - gate(t, 0.019, 0.347);
  if (t < 0 || h < 0.03) return;
  const spin = style === SPIN;
  const q = s.flat(c.pin.other, 0, 0.089);
  for (let i = 0; i < s.count(3, 1) && s.left; i++) {
    const v = 1.172 + 0.23 * i;
    const r = spin ? 0.67 : 1.07;
    const start = s.at(q, -0.21, 0.012, -0.24);
    const end = s.at(q, (spin ? -1 : 0.128) * v * r, 0.037, -0.93 * v);
    const joint = s.at(q, (spin ? 1.451 : 0.511) * r, 0.091 + 0.34 * i, -0.78);
    s.ribbon(
      start,
      joint,
      end,
      0.092 + 0.908 * shift,
      gate(t, 0.042, 0.349),
      i ? STEEL : tone,
      i ? CHIP : SHINE,
      0.18 * w,
      h * (i ? 0.84 : 1.43),
      s.count(3, 1),
      0.274,
      i
    );
  }
}
function strike(s, c, style, w, side) {
  const t = c.after;
  if (t > 0.36 || c.feint || !s.left) return;
  const hue = metal(c.d),
    arc = style === SPIN || style === BACK;
  const palm = style === PALM;
  if (c.hasPin && t >= 0 && t < 0.281) {
    s.face(c.yaw2);
    const origin = palm ? s.mix(c.pin.hand, c.pin.off, 0.5) : c.pin.tip;
    print(s, c, origin, w, style, hue, side);
    s.face(c.d.yaw);
  }
  if (!s.left) return;
  const at = c.pose.tip;
  const alpha =
    gate(t, arc ? -0.281 : style === SIDE ? -0.24 : -0.167, -0.022) * (1 - gate(t, 0.014, arc ? 0.171 : 0.124));
  const hot = gate(t, -0.101, -0.008);
  const h = alpha * (0.731 + 0.269 * hot);
  if (palm) push(s, c, hue, w, h);
  else edge(s, c, hue, side, w, style, h);
  if (t < -0.105 && w >= 1.031 && s.left) {
    const f = gate(t, -0.391, -0.149) * (1 - hot);
    if (f > 0.058) {
      const reach = s.mix(c.pose.inner, at, f);
      s.line(reach, c.pose.inner, STEEL, EDGE, 0.132, f * 0.932, 0.063, 0.37);
    }
  }
  if (style === SPIN || style === SIDE) ground(s, c, hue, style, w);
}

function smile(s, c, d, e) {
  if (c.i > 0) {
    if (c.i === 1) {
      // The guard spark at the actual caught blade gets the first
      // exposure. Reflect the break outwards from the hand it met.
      const q = e.contacts.latest();
      if (q.live && q.name === 'bounce' && q.age < 0.206) {
        const a = q.age,
          v = out(a / 0.226),
          h = wave(a / 0.203);
        for (let i = 0; i < s.count(6, 2) && s.left; i++) {
          const j = i & 1 ? -1 : 1;
          const end = s.at(q.p, j * (0.51 + 0.629 * rand(i)) * v, 0.08 + 0.55 * v * rand(i + 20), -0.276 * v);
          s.line(end, s.mix(end, q.p, 0.514), STEEL, CHIP, 0.158, 1.42 * h, 0.064, 0.157, i);
        }
      }
    }
    return c.last ? strike(s, c, PALM, 1.29, 1) : strike(s, c, CROSS, 0.998, -1);
  }
  const k = gate(c.u, 0.031, 0.53) * (1 - gate(c.u, 0.85, 1)) * (1 - gate(c.exit, 0.002, 0.117));
  if (k < 0.032) return;
  // A held, open invitation. Small white-gold camera glints on
  // exposed fingertips. There is no discharge if gcd waits him out.
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const p = j < 0 ? c.pose.hand : c.pose.off;
    const m = metal(d),
      h = k * (1 + 0.214 * sin(c.u * 9.21 + j));
    const tip = s.at(p, j * 0.024, 0.063);
    const a = s.at(p, j * (0.21 + 0.21 * k), 0.069, 0.042);
    const b = s.at(p, -j * 0.273, 0.063, 0.065);
    s.line(tip, a, m, SHINE, 0.194, 2.25 * h, 0.041, 0.062, j);
    if (s.left) s.line(tip, b, IVORY, SHINE, 0.171, 1.84 * h, 0.039, 0.107, j);
    if (s.left) s.line(tip, s.at(p, 0, 0.43, -0.073), STEEL, THREAD, 0.132, 1.75 * h, 0.051, 0.056, j);
    if (s.left && !s.low) s.dot(tip, m, 0.155, 1.569 * h, CONTACT);
  }
}

function sonic(s, c, d, e) {
  const q = e.displaced.latest();
  if (c.i && q.live && q.name === c.name && q.age < 0.315) {
    const t = q.age,
      u = out(t / 0.247),
      h = 1 - gate(t, 0.027, 0.308),
      tone = metal(d);
    const side = c.i % 2 ? -1 : 1;
    // Old position contracts into a broken print. A thin, offset comb
    // appears at the new shoulder. No glowing path across the player.
    s.face(q.yaw);
    for (let i = 0; i < s.count(4, 2) && s.left; i++) {
      const j = (i & 1 ? -1 : 1) * side;
      const y = 0.438 + 0.471 * i;
      const end = s.at(q.to, j * (0.547 + 0.423 * (1 - u)), y, 0.182);
      const tip = s.at(end, -0.212 * j, 0.07, -0.726 * (1 - u) - 0.149);
      s.line(tip, end, i === 1 ? tone : STEEL, SHINE, 0.178, h * 1.652, 0.093, 0.13, i);
      if (!s.low && s.left) {
        const a = s.at(q.p, j * 0.336, y, -0.131);
        s.line(a, s.at(a, -0.33 * j, -0.432 * u, -0.095), tone, GRAIN, 0.158, 0.934 * h, 0.076, 0.07, i);
      }
    }
    s.face(d.yaw);
  }
  const i = c.i;
  strike(
    s,
    c,
    i === 0 ? CROSS : i === 1 ? SPIN : i === 2 ? HOOK : UP,
    i === 3 ? 1.33 : i === 1 ? 1.012 : 0.974,
    i === 1 ? -1 : 1
  );
}
export const shutter = {
  meetAndGreet: (s, c) =>
    strike(s, c, c.i === 0 ? JAB : c.i === 1 ? BACK : CROSS, c.last ? 1.24 : c.i ? 0.982 : 0.88, c.i === 0 ? -1 : 1),
  backhand: (s, c) => strike(s, c, BACK, 1.281, 1),
  smile,
  flick: (s, c) => strike(s, c, FLICK, 0.849, 1),
  tap: (s, c) => strike(s, c, JAB, 0.762, -1),
  riposte: (s, c) => strike(s, c, PALM, 1.19, 1),
  streakFlurry: sonic,
  clipJab: (s, c) => strike(s, c, JAB, 0.947, -1),
  clipHook: (s, c) => strike(s, c, HOOK, 1.06, 1),
  clipCross: (s, c) => strike(s, c, CROSS, c.last ? 1.192 : 0.929, -1),
  clipSideKick: (s, c) => strike(s, c, SIDE, 1.144, -1),
  clipSpinKick: (s, c) => strike(s, c, SPIN, 1.256, -1),
};
