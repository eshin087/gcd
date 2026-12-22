import { v3, sin, cos, min, max, abs, atan2, out, gate, sat, wave, rand } from './pen.js';
import { GOLD, JADE, IVORY, IRON, STEEL, EDGE, CHIP, THREAD, SHINE, GRAIN, RUSH, CONTACT } from './strokes.js';
import { spall, follow } from './motion.js';
import { bevel, footfall, whisk } from './trace.js';
import { wick } from './ceremony.js';
import { folio } from './canopy.js';

// Lu keeps the blade in its case. Separate lacquer and dull brass from
// the much longer, brighter release that accompanies an actual draw.
// Only short reflections travel on the wood. Nothing joins the unused
// scabbard mouth at his left hip to the piece he carries in the right.
function varnish(s, c, h, tone, r = 0.25) {
  if (h <= 0.059 || !s.left) return;
  const { tip, inner } = c.pose;
  s.line(tip, s.mix(tip, inner, 0.69), tone, EDGE, r, h, r * 0.49, h * 0.39, c.i);
  if (!s.low && s.left) {
    const cap = s.mix(tip, inner, 0.087);
    s.line(s.at(cap, -0.139, 0.021), s.at(cap, 0.143, -0.022), IVORY, SHINE, 0.181, h * 0.96, 0.131, h * 0.52);
  }
}

// When the long thrust runs past the upper body, the visible strike is
// nearer the hand. Sample the closest point on the real piece once, at
// impact. Never draw an extension to the target, or chase its knockback.
function print(s, c) {
  if (c.trigger || c.woodCast !== c.cast || c.woodIndex !== c.i) {
    c.woodCast = c.cast;
    c.woodIndex = c.i;
    c.woodRead = c.knocked = false;
  }
  // The target can still step into a zone after its first frame.
  // The result on this particular beat excludes whiffs, rolls and blocks.
  if (!c.woodRead && c.beat?.landed) {
    c.woodRead = true;
    const { inner, tip } = c.trigger ? c.pin : c.pose;
    const p = s.hero.now.body;
    const x = tip.x - inner.x,
      y = tip.y - inner.y,
      z = tip.z - inner.z;
    const f = sat(
      ((p.x - inner.x) * x + (p.y + 1 - inner.y) * y + (p.z - inner.z) * z) / max(0.001, x * x + y * y + z * z)
    );
    const a = s.mix(inner, tip, f);
    c.knocked = (p.x - a.x) ** 2 + (p.z - a.z) ** 2 < 0.75 && abs(p.y + 1 - a.y) < 1.08;
    if (c.knocked) {
      (c.woodContact ??= v3()).copy(a);
      c.woodAt = c.trigger ? 0 : c.after;
    }
  }
  return c.knocked ? c.woodContact : c.pin.tip;
}

// A blunt stop bends a crescent back towards the shoulder and splits it.
// On the snap only the two palest chips remain. No ground strike or
// floating impact mark at the far end of a miss.
function check(s, p, t, weight, tone, quick = false) {
  if (t < 0 || t > 0.236 || !s.left) return;
  const u = sat(t / (quick ? 0.163 : 0.222)),
    g = out(u),
    k = 1 - gate(u, 0.098, 0.97);
  const h = k * (2.09 + 0.29 * weight),
    reach = (0.47 + g * 0.58) * weight;
  s.dot(p, IVORY, 0.226 + 0.116 * weight, h, CONTACT);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = s.at(p, 0.064 * j, 0.064 * j, 0.076);
    const b = s.at(p, j * 0.61 * reach, 0.17 * j + 0.27 * reach, 0.21 * reach);
    const end = s.at(p, j * reach, (j === 1 ? 0.91 : -0.77) * reach, -0.46 * reach);
    const root = s.mix(a, b, 0.71 * g);
    s.bend(root, b, end, j === 1 ? tone : IVORY, CONTACT, 0.234, h, s.count(quick ? 2 : 3, 1), 0.29, 0.24, j + 2);
    if (!s.low && s.left && u < 0.68) {
      const rim = s.at(end, -j * 0.087, 0.19 * j, -0.17);
      s.line(rim, s.mix(rim, p, 0.59), j > 0 ? JADE : tone, SHINE, 0.17, h * 0.78, 0.07, h * 0.37);
    }
  }
}
function leaf(s, p, t, dir, n, weight = 1, low = false) {
  if (!s.left || t <= 0 || t > 0.6) return;
  const yaw = atan2(s.x, s.z);
  for (let j = 0; j < n && s.left; j++) {
    const r = rand(j + 3),
      v = rand(j + 72),
      u = sat((t - 0.039 * j) / (0.334 + 0.21 * r));
    if (!u || u >= 1) continue;
    const side = j === 1 ? -dir : dir,
      k = wave(u),
      f = out(u);
    const across = side * (0.51 + 1.03 * v) * weight;
    const y = (low ? 0.32 + 0.46 * r : 0.57 + 0.62 * r) * k * weight;
    const a = s.at(
      p,
      across * f + side * 0.21 * k * sin(6.31 * u + j),
      y - min(0.87, max(0.064, p.y - 0.099)) * u * u,
      (0.42 + 0.48 * r) * f + 0.26 * k * cos(j + u * 7)
    );
    const heat = (1 - gate(u, 0.43, 0.96)) * gate(u, -0.09, 0.18) * (1.48 + 0.46 * r);
    folio(
      s,
      a,
      yaw + side * (0.31 + 2.91 * u),
      1.73 * j + 5.43 * u,
      (0.793 + 0.147 * r) * weight,
      j === 1 ? IVORY : JADE,
      heat,
      j,
      j === 0
    );
  }
}
function knock(s, c, d, peril = false, quick = false) {
  const t = c.after;
  if (t > 0.596 || c.feint) return;
  const reply = c.name === 'answer',
    long = peril || c.name === 'fordSteps';
  const { inner, tip } = c.pose;
  const h = gate(t, quick ? -0.074 : peril ? -0.126 : -0.158, -0.019) * (1 - gate(t, 0.029, quick ? 0.116 : 0.158));
  const tone = quick ? STEEL : peril ? IRON : GOLD;
  if (c.form && !quick) {
    wick(s, inner, tip, gate(c.u, peril ? 0.77 : reply ? 0.624 : 0.54, 0.99), tone, 0.215, 1.6, 0.62, SHINE);
  }
  if (h > 0.059) varnish(s, c, h * (peril ? 2.09 : 1.82), tone, quick ? 0.212 : 0.263);
  if (c.hasPin) {
    const p = print(s, c);
    if (c.knocked) check(s, p, t - c.woodAt, quick ? 0.81 : peril ? 1.22 : reply ? 1.06 : 0.92, tone, quick);
    if (t > 0.013 && s.left) {
      s.face(c.yaw2);
      if ((peril || reply) && c.knocked)
        spall(s, p, t - c.woodAt, tone, CHIP, s.count(5, 1), 5.92, 2.68, 1.42, 14, 0.263, 1.73, 4);
      leaf(s, p, t, reply || peril ? -1 : 1, s.count(quick ? 1 : 3, quick ? 1 : 2), quick ? 0.73 : long ? 1.05 : 0.91);
      if (long && s.left) footfall(s, c.pin.foot, t, JADE, 1.36, -1, 1.23, GRAIN);
    }
  }
  if (h > 0.069 && s.left) {
    follow(s, c, 'tip', quick ? IVORY : JADE, THREAD, quick ? 0.183 : 0.226, h * 1.61, quick ? 0.094 : 0.131, 0.19, 6);
    if (!quick) {
      // The shoulders of the wake fold around the last length travelled.
      const f = c.past[min(c.n, 3) - 1];
      if (f && f.strike === c.i) {
        const trail = min(1.1, f.tip.distanceTo(tip));
        if (trail > 0.103)
          for (let j = -1; j <= 1 && s.left; j += 2) {
            const b = s.at(s.mix(tip, f.tip, 0.41), j * trail * 0.46, 0.21 * j * trail, -0.13 * trail);
            s.bend(tip, b, f.tip, j > 0 ? IVORY : tone, THREAD, 0.18, 1.54 * h, s.count(3, 1), 0.33, 0.16, j + 4);
          }
      }
    }
    whisk(s, c, 'tip', tone, h, "'", -6, 0.23);
  }
}

// Two swipes of the case shed their curls on opposite sides. In the
// fourth beat the fall should read from high above the grip all the way
// to the gravel. Only lift grit when the end has reached the ground.
function timber(s, c, heavy = false) {
  const t = c.after,
    p = c.pose.tip;
  if (t > 0.57 || c.feint) return;
  const h = gate(t, heavy ? -0.202 : -0.146, -0.021) * (1 - gate(t, 0.037, heavy ? 0.203 : 0.139));
  const side = c.i % 2 ? -1 : 1,
    returning = c.i === 1;
  const col = returning ? GOLD : JADE,
    face = returning ? IVORY : GOLD;
  if (heavy && t < 0) {
    wick(s, c.pose.inner, p, gate(c.u, 0.48, 0.976), GOLD, 0.208, 1.53, 0.59, SHINE);
    if (s.left && s.bits && h > 0.38) whisk(s, c, 'tip', IVORY, h, '/', -8, 0.088);
  }
  if (h > 0.058) {
    varnish(s, c, (heavy ? 2.03 : 1.72) * h, heavy ? GOLD : col, heavy ? 0.294 : 0.234);
    bevel(
      s,
      c,
      'tip',
      'inner',
      heavy ? IVORY : col,
      heavy ? JADE : face,
      EDGE,
      h * (heavy ? 2.02 : 1.84),
      heavy ? 0.304 : 0.248,
      heavy ? 0.178 : 0.133,
      0.57
    );
    whisk(s, c, 'tip', heavy ? GOLD : face, h, "'", -7, 0.182);
  }
  if (c.hasPin) {
    const pc = print(s, c);
    s.face(c.yaw2);
    if (heavy && c.pin.tip.y < 0.64) {
      const foot = s.flat(c.pin.tip, 0, 0.103);
      const power = 1 - gate(t, 0.018, 0.27);
      if (s.left && t < 0.27) {
        s.line(foot, c.pin.tip, IVORY, SHINE, 0.311, 2.14 * power, 0.159, 1.55 * power);
        // Two sprays roll out from underneath, never ahead of the drop.
        for (let j = 1; j >= -1 && s.left; j -= 2) {
          const v = out(t / 0.243),
            r = s.at(foot, j * v * 1.27, 0.01, 0.74 * v);
          s.bend(
            r,
            s.at(foot, j * 0.31 * v, 0.291 * v, 0.71 * v),
            foot,
            j > 0 ? GOLD : JADE,
            CHIP,
            0.202,
            1.76 * power,
            s.count(3, 1),
            0.52,
            0.43
          );
        }
      }
      leaf(s, foot, t, -side, s.count(5, 2), 1.26, false);
      if (s.left) spall(s, foot, t, IVORY, CHIP, s.count(7, 1), 5.03, 3.44, 2.13, 16, 0.38, 1.82, 6);
    } else {
      if (c.knocked && s.left) s.dot(pc, IVORY, 0.258, 1.93 * (1 - gate(t - c.woodAt, 0.009, 0.094)), CONTACT);
      leaf(s, pc, t, side, s.count(3, 2), returning ? 0.98 : 1.02);
    }
  }
  if (s.left && h > 0.094 && !s.low) {
    follow(s, c, 'tip', returning ? JADE : GOLD, GRAIN, 0.209, h * 1.51, 0.173, 0.34, 6, side * 0.23);
  }
}
function sweep(s, c) {
  const t = c.after,
    h = gate(t, -0.137, -0.011) * (1 - gate(t, 0.181, 0.328));
  if (h > 0.06) {
    varnish(s, c, 1.72 * h, IVORY, 0.239);
    bevel(s, c, 'tip', 'inner', JADE, GOLD, EDGE, h * 1.87, 0.293, 0.138, 0.626);
    // A row of separate reeds unseated at ankle height. Pick from
    // actual positions under the last turn, not an invented full ring.
    const n = min(c.n, s.count(12, 6)),
      step = s.low ? 2 : 1;
    for (let i = 0; i < n && s.left; i += step) {
      const f = c.past[i],
        age = s.now - f.at;
      if (f.strike !== c.i || age > 0.19) break;
      if (f.tip.y > 0.54) continue;
      const v = sat(age / 0.19),
        rise = wave(v);
      const a = s.flat(f.tip, 0, 0.097),
        yaw = atan2(a.x - f.base.x, a.z - f.base.z);
      const air = s.polar(a, yaw, out(v) * 0.49, 0.49 * rise);
      folio(
        s,
        air,
        yaw + 0.96 + 1.16 * v,
        6.63 * v,
        0.82 + 0.18 * rise,
        i % 3 ? JADE : IVORY,
        1.66 * h * (1 - v * 0.84),
        i,
        false
      );
      if (s.bits && i % 3 === 0 && h > 0.46) {
        s.bit(a, 1.93 * sin(yaw), 1.71, 1.93 * cos(yaw), i ? JADE : GOLD, "'", 0.31, -9);
      }
    }
  }
  if (c.hasPin && s.left) {
    s.face(c.yaw2);
    leaf(s, s.flat(c.pin.tip), t, -1, s.count(4, 2), 1.21, true);
  }
}
function shoulder(s, c) {
  const t = c.after,
    k = gate(t, -0.169, -0.028) * (1 - gate(t, 0.031, 0.186));
  const p = c.pose,
    part = (p.wing.x - p.left.x) * s.x + (p.wing.z - p.left.z) * s.z > 0 ? 'wing' : 'left';
  const a = p[part],
    side = part === 'wing' ? -1 : 1;
  if (c.trigger) c.checkPart = part;
  if (k > 0.063) {
    s.line(a, s.mix(a, p.spine, 0.73), IVORY, RUSH, 0.309, k * 1.96, 0.178, 0.76 * k);
    follow(s, c, part, JADE, EDGE, 0.263, k * 1.74, 0.134, 0.39, 6, side * 0.11);
    // His weight leads. White on cloth, two bent strips of displaced air
    // at the trailing sleeve. The scabbard stays unlit behind him.
    for (let j = 0; j < s.count(3, 2) && s.left; j++) {
      const tail = s.at(a, side * (0.74 + 0.19 * j), 0.29 - j * 0.39, -1.23 - 0.18 * j);
      const m = s.at(a, side * 0.82, 0.21 - j * 0.188, -0.068);
      s.bend(a, m, tail, j ? JADE : IVORY, THREAD, 0.237, k * 1.73, s.count(4, 1), 0.32, 0.14, j);
    }
  }
  if (c.hasPin) {
    const joint = c.checkPart || part,
      root = c.pin[joint];
    s.face(c.yaw2);
    if (s.left) footfall(s, c.pin.other, t, GOLD, 1.57, 1, 1.51, GRAIN);
    if (s.left) leaf(s, root, t, joint === 'wing' ? -1 : 1, s.count(3, 2), 1.06);
  }
}
function walk(s, c, d) {
  const t = c.after;
  if (c.i === 0) {
    timber(s, c);
    if (s.left && c.form) {
      const f = c.pose.foot,
        k = wave(c.u);
      follow(s, c, 'foot', JADE, THREAD, 0.198, 1.62 * k, 0.184, 0.27, 5);
      if (s.left && f.y < 0.44 && k > 0.2) wick(s, c.enter.foot, f, c.u, IVORY, 0.167, 1.14, 0.71, GRAIN);
    }
  } else if (c.i === 1) {
    const k = gate(t, -0.109, -0.014) * (1 - gate(t, 0.049, 0.154)),
      p = c.pose.foot;
    if (k > 0.053) {
      s.dot(p, IVORY, 0.275, k * 2.01, CONTACT);
      follow(s, c, 'foot', GOLD, EDGE, 0.243, k * 1.68, 0.151, 0.23, 6);
      whisk(s, c, 'foot', IVORY, k, "'", -5, 0.18);
    }
    if (c.hasPin) {
      s.face(c.yaw2);
      if (s.left && c.beat?.landed) check(s, c.pin.foot, t, 0.89, JADE);
      if (s.left) leaf(s, c.pin.foot, t, -1, s.count(3, 1), 0.94);
    }
  } else knock(s, c, d);
}
function refusals(s, c, d) {
  if (c.i === 2) return knock(s, c, d);
  timber(s, c, c.i === 3);
}
export const willow = {
  knock: (s, c, d) => knock(s, c, d),
  snapKnock: (s, c, d) => knock(s, c, d, false, true),
  lintel: (s, c) => timber(s, c, true),
  refusals,
  refusals2: refusals,
  reedCutter: sweep,
  shutDoor: shoulder,
  fordSteps: walk,
  tapStone: (s, c, d) => knock(s, c, d, true),
  answer: (s, c, d) => (c.i ? knock(s, c, d) : timber(s, c)),
};
