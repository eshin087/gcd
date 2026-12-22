import {
  sin,
  cos,
  min,
  max,
  hypot,
  abs,
  floor,
  sqrt,
  PI,
  tau,
  atan2,
  rand,
  out,
  gate,
  soft,
  sat,
  wave,
  spin,
  fract,
  empty,
  ok,
  tent,
  lerp,
  v3,
  validNumber,
} from './pen.js';
import {
  FIRE,
  VOID,
  GOLD,
  JADE,
  MOON,
  CODE,
  PEARL,
  IVORY,
  GLARE,
  RUBY,
  BLUE,
  RED,
  SAINT,
  IRON,
  STEEL,
  DUSK,
  EDGE,
  FLAME,
  DIGITS,
  CHIP,
  MIST,
  BEAD,
  RAY,
  RIFT,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
  CONTACT,
  CARRY,
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

import { slip, edge, inhale, grove } from './grove.js';

// The sheath and the exposed blade have different contours. When the
// shoulder settles on a feint, a fleck returns to the mouth and stays put.
// Each scabbard knock has its own edge. A single line goes toward
// the hand in the feint, with no point flash and no slash.
function lacquer(s, c, d, reply) {
  const tip = c.pose.tip,
    a = ok(d._hilt) ? d._hilt : c.pose.hand;
  const t = c.after;
  if (reply && t > -0.085 && t < 0.237 && s.left) {
    const k = gate(t, -0.085, -0.006) * (1 - gate(t, 0.067, 0.237));
    const at = s.mix(tip, a, 0.12);
    for (let i = -1; i < 2 && s.left; i += 2) {
      const p = s.at(at, 0.125 * i, 0.18 * i);
      s.line(p, s.at(a, 0.062 * i, 0.42 * i, -0.14), i < 0 ? IVORY : JADE, EDGE, 0.206, 1.53 * k, 0.044, 0.12 * k);
    }
  }
  const v = pressure(s, c, 'tip', reply ? IVORY : STEEL, reply ? SHINE : EDGE, t, reply ? 0.19 : 0.159, 0.138, 1.08);
  if (v > 0.072 && s.left) {
    const b = s.mix(a, tip, gate(t, -0.119, 0.006));
    s.line(b, a, JADE, EDGE, 0.164, 1.33 * v, 0.047, 0.38 * v);
    if (reply && s.left) s.line(tip, b, IVORY, EDGE, 0.186, 1.56 * v, 0.08, 0.36 * v);
  }
  if (!c.hasPin || t >= 0.44 || !s.left) return;
  s.face(c.yaw2);
  const p = c.pin.tip,
    u = gate(t, 0.014, 0.408),
    k = wave(u);
  if (reply) {
    // Two patches of polished lacquer tip away above and below the
    // contact as the attacker checks his advance.
    for (let j = -1; j < 2 && s.left; j += 2) {
      const q = s.at(p, j * (0.19 + 0.74 * out(u)), 0.43 * k, -0.56 * u);
      const m = s.at(q, 0.165 * j, 0.34 - 0.66 * u, 0.17);
      s.bend(
        q,
        s.at(q, 0.45 * j, 0.18 - 0.33 * u, 0.032),
        m,
        j < 0 ? IVORY : JADE,
        EDGE,
        0.267,
        1.73 * k,
        s.count(3, 2),
        0.43,
        0.53
      );
    }
    if (!s.low && s.left) slip(s, p, 1, 7, t / 0.427, 1.03, STEEL, 0.91);
  } else {
    const side = c.i === 1 ? 1 : -1;
    for (let j = 0; j < 2 && s.left; j++) {
      const a = s.at(p, side * 0.24 * u, j * 0.19 * u, (c.i === 2 ? 0.43 : -0.33) * u);
      slip(
        s,
        a,
        j === 0 ? side : -side,
        19 + 3 * c.i + j,
        (t - 0.032 * j) / 0.394,
        1.34,
        j ? JADE : IVORY,
        j === 0 ? 1.41 : 0.95
      );
    }
  }
}

function rising(s, c, d) {
  const t = c.after;
  if (!c.hasPin || t > 0.61 || !s.left) return;
  s.face(c.yaw2);
  const a = c.pin.hand,
    b = c.pin.tip,
    u = out(t / 0.55);
  // Three ribs open like the grain of a split cane. Each is taken
  // from a different point between his knuckles and the tip.
  for (let j = 0; j < 3 && s.left; j++) {
    const v = gate(t, 0.011 + j * 0.024, 0.347 + 0.066 * j),
      w = out(v);
    const k = wave(v),
      h = gate(t, 0.013 + j * 0.017, 0.116 + j * 0.019) * (1 - gate(v, 0.23, 0.94));
    const p = s.mix(a, b, 0.96 - j * 0.28);
    const q = s.at(p, (0.93 - 1.34 * j) * u, (0.72 - 0.37 * j) * u - v * v * 1.19, -u * (1.1 + 0.71 * sin(j * 1.78)));
    const mid = s.at(p, (0.48 - 0.31 * j) * u, 0.73 * u, -1.63 * u);
    s.ribbon(
      p,
      mid,
      q,
      w,
      sat(v * v - 0.12),
      j === 0 ? IVORY : j === 1 ? JADE : GOLD,
      EDGE,
      0.266,
      h * 1.83,
      s.count(5, 1),
      0.24,
      j * 2
    );
    if (s.left && (!s.low || j === 1)) {
      const r = s.at(q, -0.44 * k, -0.41 * v, 0.29 * k);
      s.line(
        r,
        s.at(r, 0.25, 0.21 - 0.46 * v, -0.18),
        j === 0 ? JADE : STEEL,
        GRAIN,
        0.159,
        1.54 * k,
        0.069,
        0.46 * k,
        j + 1
      );
    }
  }
}
function refusal(s, c, d, e) {
  if (c.b.draw) {
    const fourth = c.name === 'refusalDraw';
    if (fourth && c.u < 0.72 && c.after < 0) {
      const p = d._mouth;
      if (ok(p))
        for (let j = 0; j < s.count(3, 2) && s.left; j++) {
          const v = gate(c.u, 0.021 + j * 0.124, 0.526 + 0.063 * j);
          wick(s, s.at(p, 1.14, -0.31 + 0.37 * j, 0.62), p, v, j === 1 ? JADE : IVORY, 0.186, 1.29, 0.42, EDGE);
        }
    }
    grove.oneBreath(s, c, d, e);
    if (fourth) rising(s, c, d);
    if (c.name === 'answerDraw' && c.hasPin && c.after >= 0 && c.after < 0.566) {
      s.face(c.yaw2);
      const t = c.after;
      for (let j = 0; j < s.count(5, 3) && s.left; j++) {
        const v = (t - 0.009 * j) / 0.495;
        const a = s.mix(c.pin.hand, c.pin.tip, 0.19 + 0.197 * j);
        const q = s.at(a, -0.32 * wave(sat(v)), (0.32 - 0.11 * j) * wave(sat(v)), 0.18 * sat(v));
        slip(s, q, j === 1 ? -1 : 1, j + 57, v, 1.72, j === 0 ? IVORY : j === 3 ? IRON : GOLD, 1.42);
      }
    }
    return;
  }
  if (c.b.settle) {
    const a = ok(d._mouth) ? d._mouth : c.pose.hand;
    const u = c.u,
      v = gate(u, 0.14, 0.778),
      h = wave(v);
    // A glint slides *in*. Keep a full, still beat at the empty mouth.
    const p = s.at(a, 0.19 + 0.67 * (1 - v), 0.37 * h, -0.38);
    wick(s, p, a, v, JADE, 0.193, 1.12, 0.39, EDGE);
    if (v < 1 && s.left) s.bend(p, s.at(a, 0.27, 0.16, 0.26), a, JADE, THREAD, 0.122, 0.89 * h, 3);
    return;
  }
  if (c.feint) return;
  if (!c.b.bare) {
    lacquer(s, c, d, c.name === 'falseSettle');
    return;
  }
  // The second cut only plays past a dodge. The return is made of the
  // true swept edge; give the turning point a brief lit underside.
  const t = c.after;
  edge(s, c, d, true);
  const k = gate(t, -0.143, -0.016) * (1 - gate(t, 0.071, 0.241));
  // Pin the short lip of the moving bevel to both ends of the last
  // actual swing. Once he begins lowering the hilt the lip closes.
  if (t < 0.137 && k > 0.05 && s.left) {
    const q = c.pose.tip;
    const h = k * (1 - gate(t, 0.062, 0.134));
    s.line(q, c.pose.hand, IVORY, EDGE, 0.233, 1.66 * h, 0.092, 0.46 * h);
    if (s.left) s.line(q, s.at(q, 0.37, 0.28, 0.09), JADE, SHINE, 0.263, 1.87 * h, 0.04, 0.26 * h);
    if (s.left && t > 0) {
      const p = c.pin.tip;
      s.bend(
        p,
        s.at(p, 0.26, 0.53, 0.06),
        s.at(p, 0.83, 0.31, -0.31),
        IVORY,
        EDGE,
        0.233,
        1.57 * h,
        s.count(4, 1),
        0.23,
        0.52
      );
    }
  }
  if (t < 0.152) bevel(s, c, 'tip', 'hand', IVORY, JADE, EDGE, k * 1.71, 0.247, 0.157, 0.79);
  if (!c.hasPin || t > 0.588 || !s.left) return;
  s.face(c.yaw2);
  const a = c.pin.tip,
    b = c.pin.hand;
  const u = out(t / 0.34),
    h = wave(gate(t, 0.009, 0.394));
  const m = s.at(a, 0.47 * u, 0.63 * h, 0.35 * u);
  if (s.left)
    s.bend(a, m, s.at(a, 1.15 * u, 0.11, -0.46 * u), JADE, EDGE, 0.247, 1.53 * h, s.count(4, 2), 0.26, 0.41, 1);
  for (let j = 0; j < s.count(6, 3) && s.left; j++) {
    const v = (t - 0.018 * j) / 0.448,
      p = s.mix(a, b, 0.149 * j);
    slip(s, p, -1, j + 8, v, 1.41, j === 1 || j === 4 ? IVORY : JADE, j === 1 ? 1.57 : 1.18);
  }
}
function home(s, c, d, e) {
  // After a recoil he may switch straight to carry. Read the actual
  // surface under the light at each instant. No invented flare or hit.
  const tip = c.pose.tip,
    heel = ok(d._hilt) ? d._hilt : c.pose.hand;
  const t = c.age,
    back = gate(t, 0.037, 0.52),
    h = wave(gate(t, 0.025, 0.748));
  if (t >= 0.934 || !d._tipOk) return;
  const steel = d.sheath === 'drawn';
  if (steel) {
    s.line(tip, heel, STEEL, EDGE, 0.164, 1.37, 0.067, 0.54);
  }
  const at = s.mix(tip, heel, 0.12 + 0.78 * back);
  s.line(at, s.mix(tip, heel, 0.32 + 0.68 * back), steel ? STEEL : JADE, EDGE, 0.182, 1.18 * h);
  const light = s.mix(tip, heel, 0.11 + 0.89 * back);
  if (h > 0.03 && s.left) {
    s.line(light, s.off(light, s.viewX * 0.36, 0.118, s.viewZ * 0.36), IVORY, SHINE, 0.213, h * 1.39, 0.052, 0.27 * h);
    if (s.left) s.line(light, s.off(light, -s.viewX * 0.27, -0.094, -s.viewZ * 0.27), STEEL, EDGE, 0.154, 0.88 * h);
  }
  // One leaf slides along the turning lacquer, then drops free of it.
  // The dark face turns toward the floor as the hand closes.
  if (t < 0.114 || !s.left) return;
  const u = gate(t, 0.114, 0.928),
    tilt = cos(6.27 * u),
    v = wave(u);
  const base = s.mix(c.enter.base, c.pose.base, 0.5);
  const foot = s.flat(base, -0.83 + 0.27 * sin(u * PI), 0.064, 0.35);
  const p = s.mix(light, foot, gate(t, 0.277, 0.841));
  const spine = s.at(p, -0.51 * v, 0.32 * v, 0.12 * v);
  const end = s.at(spine, -0.74 * tilt, 0.27 * sin(6.27 * u), 0.36);
  s.bend(
    spine,
    s.at(spine, -0.29 * tilt, 0.32, 0.023),
    end,
    tilt < -0.4 ? IVORY : JADE,
    EDGE,
    0.217,
    1.45 * v,
    s.count(4, 2),
    0.2,
    0.37,
    3
  );
  if (!s.low && s.left)
    s.bend(spine, s.at(spine, -0.33 * tilt, -0.108, 0.24), end, JADE, THREAD, 0.14, 0.96 * v, 2, 0.31, 0.18, 4);
}
export function parting(s, c, d, e) {
  const q = e.defense.latest(),
    p = e.hits.latest(),
    r = e.counters.latest();
  if (q.live && q.tag === 'mikiri' && q.name === 'tapStone' && s.app.responds('fx-mikiriSheath')) {
    s.face(q.yaw);
    const t = q.age,
      u = out(t / 0.217),
      k = 1 - gate(t, 0.048, 0.275);
    const p = s.flat(q.p, 0, 0.136 + 0.112 * (1 - gate(t, 0.009, 0.049)));
    if (k > 0.05 && s.left) {
      // A boot pins the lacquer. One short raised white edge catches
      // between the boot and the staff. Paired gold splinters flatten
      // on the earth, leaving the slower lift to the green leaves.
      s.dot(p, IVORY, 0.399, 2.37 * (1 - gate(t, 0.021, 0.134)), CARRY + CONTACT);
      for (let j = 1; j >= -1 && s.left; j -= 2) {
        const m = s.at(p, j * (0.53 + 0.36 * u), 0.112 + 0.176 * wave(u), -0.032);
        const a = s.at(p, j * (0.91 + 0.56 * u), -0.048, -0.19 - 0.61 * u);
        const t0 = s.mix(p, m, u * 0.68);
        s.bend(t0, m, a, j > 0 ? GOLD : IVORY, CARRY + CONTACT, 0.264, k * 2.11, s.count(4, 2), 0.42, 0.31, j + 7);
        if (!s.low && s.left) {
          const b = s.at(p, 0.37 * j * (0.67 + u), 0.16 + 0.37 * u, 0.27 + 0.63 * u);
          s.line(t0, b, JADE, EDGE, 0.192, k * 1.73, 0.081, 0.64 * k, j + 4);
        }
      }
    }
    for (let i = 0; i < s.count(5, 2) && s.left; i++)
      slip(s, p, i % 2 ? 1 : -1, i, (t - i * 0.007) / 0.543, 1.67, i % 2 ? JADE : IVORY, 1.09);
  }
  if (r.live && r.tag === 'player:perfectDodge' && r.name === 'oneBreath' && q.live && s.app.responds('fx-drawRoll')) {
    const v = r.age / 0.44;
    const a = s.mix(q.p, s.p.position, 0.31);
    for (let i = 0; i < s.count(4, 2) && s.left; i++) slip(s, a, i % 2 ? 1 : -1, i, v, 0.94, i ? JADE : IVORY);
  }
  if (!p.live || p.name !== 'oneBreath' || p.age > 0.49) return;
  s.face(p.yaw);
  if (p.tag === 'player:parry' && s.app.responds('fx-drawParry')) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const b = s.at(p.p, j * 0.41, 0.04, -0.18);
      const h = 1 - gate(p.age, 0.013, 0.18);
      s.line(b, s.at(b, 0.48 * j, 0.32, -0.31), IVORY, EDGE, 0.132, 1.12 * h);
      slip(s, b, j, j + 3, p.age / 0.47, 1.13, JADE);
    }
  } else if (p.tag === 'player:guardOpen' && s.app.responds('fx-drawGuard')) {
    const a = s.mix(s.hero.now.base, s.hero.now.tip, 0.42);
    if (!p.saved) {
      p.to.copy(a);
      p.saved = true;
    }
    const h = 1 - gate(p.age, 0.021, 0.23),
      u = out(p.age / 0.3);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const end = s.at(p.to, 0.26 * j + u * 0.62 * j, -u * 0.74, u * 0.37);
      s.line(end, s.at(end, j * 0.16, 0.28), STEEL, CHIP, 0.169, h * 1.43);
      if (!s.low && s.left) slip(s, end, j, j + 8, p.age / 0.42, 0.81, JADE, 0.9);
    }
  }
}
export const settle = {
  refusalDraw: refusal,
  falseSettle: refusal,
  returning: refusal,
  answerDraw: refusal,
  resheathe: home,
};
