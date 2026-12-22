import { min, max, rand, out, gate, sat } from './pen.js';
import { JADE, IVORY, RUBY, BLUE, RED, STEEL, EDGE, RIFT, THREAD, SHINE, RUSH } from './strokes.js';
import { follow, splitGround } from './motion.js';
import { bevel, footfall, whisk } from './trace.js';
import { wick } from './ceremony.js';

// A blink is an exchange of places. Trace two separate folds, one
// closing at the old shoes, the other catching on the new shoulder.
// Do not join them or leave a false strike on a spared beat.
export function gap(s, c, q, still, lean) {
  if (!q.live || q.name !== c.name || q.age > (still ? 0.49 : 0.317)) return;
  const u = sat(q.age / (still ? 0.49 : 0.317)),
    h = 1 - gate(u, 0.27, 1);
  if (h < 0.065) return;
  s.face(q.yaw);
  const sign = lean < 0 ? -1 : 1;
  const edge = out(u),
    m = c.d,
    amount = 0.11 + 0.88 * (1 - edge);
  for (let j = 0; j < 2 && s.left; j++) {
    const flip = (j ? -1 : 1) * sign;
    const radius = (0.24 + 0.65 * edge) * (j ? 0.74 : 1);
    // Solve against the draw transform, even on the slanted crossing.
    // Apply the same lean at the two positions, independent of a run
    // starting after the blink.
    const a = m.drawnPoint(s.at(m.position, flip * radius * 0.84 + 0.12 * lean, 0.12 + 0.47 * u, 0.14));
    const top = m.drawnPoint(s.at(m.position, flip * radius * 0.71 + 0.11 * lean, 1.9 - 0.26 * j - 0.27 * u, -0.21));
    const b = m.drawnPoint(s.at(m.position, flip * (radius + 0.34), 0.88 + 0.25 * j, 0.18));
    a.sub(m.position).add(q.to);
    b.sub(m.position).add(q.to);
    top.sub(m.position).add(q.to);
    const tone = j ? STEEL : JADE;
    s.bend(a, b, top, tone, RIFT, j ? 0.186 : 0.229, h * (j ? 1.38 : 1.63), s.count(5, 2), 0.39, 0.37, j);
    if (!s.low) {
      const head = s.q(a, b, top, 0.27 + 0.69 * edge),
        tail = s.q(a, b, top, 0.13 + 0.42 * edge);
      if (s.left) s.line(head, tail, STEEL, SHINE, 0.149, h * 1.74);
      if (u < 0.61) s.bit(head, flip * s.z * 0.76, 1.14, -flip * s.x * 0.76, tone, "'", 0.165, -6);
    }
    const shoe = s.at(q.p, flip * 0.15, 0.09 + 0.7 * u, 0.12);
    const crown = s.at(q.p, flip * amount, 1.94 - 0.46 * u, -0.19);
    const waist = s.at(q.p, flip * amount * 1.33, 1.37 - 0.3 * j, 0.31);
    s.bend(crown, waist, shoe, BLUE, THREAD, 0.193, h * 1.54, s.count(4, 1), 0.44, 0.27, j);
    if (!s.low && s.left) {
      const toe = s.at(shoe, flip * 0.59 * (1 - edge), -0.08, 0.04);
      wick(s, crown, toe, u, STEEL, 0.155, h * 1.56, 0.56);
    }
  }
  s.face(c.yaw);
}

// The combat clock almost stops on a hit. Set the edge on frame zero,
// let the pressure fold turn during that hold, then release the tip.
// This age never drives combat, tells, the step itself or a projectile.
export function recoilAge(s, c) {
  if (c.trigger) c.veilPress = s.now;
  return c.hasPin ? max(c.after, min(0.19, 0.62 * (s.now - (c.veilPress ?? s.now)))) : c.after;
}

// Catch the air peeling off the actual fist or foot. At full reach a
// lateral bend keeps the foreground coat clear in a head-on exchange.
// The working joint switches back to fistR as soon as his attack ends.
function along(s, c, slide, front, ghost, five, hand, down) {
  const t = c.after,
    contact = c.hasPin,
    heavy = c.b.wjWeight === 'huge',
    push = heavy || front;
  const h = gate(t, slide ? -0.29 : down ? -0.22 : -0.156, -0.019) * (1 - gate(t, 0.024, 0.157));
  if (h < 0.057 || !s.left || c.d._part !== c.part) return;
  const a = c.pose.tip;
  const side = hand ? (c.part === 'fistL' ? 1 : -1) : ghost && c.i === 1 ? 1 : -1;
  const punch = push || down;
  const tone = punch ? RED : ghost ? JADE : BLUE;
  if (slide) {
    // The rush accelerates while the right arm is held to the side.
    // Cut two velocity lines, one from the braced arm and a shorter
    // one from the shoulder. Both stop when his shoulder stops.
    // The brief glare can hide motion along its axis. Trace a wake
    // back along the measured advance, wider near his upper arm.
    const history = c.past[min(c.n, 6) - 1];
    if (history && history.strike === c.i && s.left) {
      const slideDist = min(2.18, history.base.distanceTo(c.pose.base));
      if (slideDist > 0.074) {
        const q = s.at(a, 0.72, -0.04, -0.1),
          tail = s.at(a, 0.84, 0.2, -slideDist);
        s.bend(a, q, tail, JADE, EDGE, 0.231, h * 1.91, s.count(5, 2), 0.36, 0.41);
        if (s.left && !s.low) wick(s, a, tail, gate(t, -0.23, 0.062), STEEL, 0.196, h * 1.7, 0.63);
      }
    }
    if (s.left) follow(s, c, 'tip', BLUE, RUSH, 0.269, h * 1.96, 0.194, 0.18, 9, -0.19, 1.7);
    if (s.left) follow(s, c, 'wing', STEEL, EDGE, 0.192, h * 1.51, 0.139, 0.19, 5, 0.12, 1.7);
    if (s.left && t < 0.03) follow(s, c, 'foot', JADE, EDGE, 0.264, h * 1.92, 0.203, 0.4, 7, 0.43);
    if (s.left && history && history.strike === c.i && t < 0) {
      const a = s.at(c.pose.foot, 0.21, 0.104, -0.13),
        b = s.at(history.foot, 0.66, 0.08, -0.26);
      if (a.distanceToSquared(b) > 0.67) s.line(a, b, JADE, RUSH, 0.225, h * 1.59, 0.128, h * 0.6);
    }
  } else {
    const lift = down ? 0.78 : hand ? -0.25 : front ? -0.12 : ghost && c.i === 1 ? 0.44 : 0.18;
    const width = push ? 1.06 : five && hand ? 0.57 : 0.8;
    const mid = s.at(a, side * width * 0.56, lift * 0.24 - 0.23, -0.08);
    const end = s.at(a, side * (width + 0.21 * h), lift, -0.54);
    const q = s.mix(a, c.pose.inner, 0.06);
    s.bend(q, mid, end, tone, RIFT, push ? 0.322 : 0.267, h * 2.06, s.count(4, 2), 0.57, 0.66, c.i);
    if (!s.low && s.left) wick(s, mid, end, gate(t, -0.12, 0.13), STEEL, 0.158, 1.76, 0.71);
    if (s.left && (!s.low || !contact))
      bevel(s, c, 'tip', 'inner', tone, STEEL, RUSH, h * 1.94, push ? 0.287 : 0.227, 0.154, 0.71);
  }
  whisk(s, c, 'tip', tone, h, hand ? '/' : "'", -4, 0.24);
}

// A focused pressure fracture. Partial arcs have different curvature,
// timing and strength on either side of the blow. Kept tight to the
// body. Only an actual extension can leave this small discontinuity.
function shear(s, c, t, slide, front, ghost, five, hand, down) {
  if (!c.hasPin || !s.left || t < 0 || t > 0.364) return;
  s.face(c.yaw2);
  const p = c.pin.tip,
    final = c.last && c.b.wjWeight === 'huge';
  const red = final || front || down,
    slim = five && !c.last;
  const h = 1 - gate(t, slim ? 0.029 : 0.073, slim ? 0.204 : 0.33);
  if (h < 0.06) return;
  const r = 0.53 + 0.47 * out(t / (final ? 0.237 : 0.173));
  const turn = c.i === 1 && (ghost || five);
  const tilt = slide ? 0.05 : down ? -0.67 : turn ? -0.42 : front ? 0.13 : hand ? 0.51 : 0.29;
  const back = c.name === 'behindYou' && !down;
  const dir = turn || (five && c.i === 3) ? -1 : 1;
  const arm = final && hand ? 1.63 : final ? 1.49 : slide ? 1.36 : front ? 1.28 : slim ? 0.85 : 1.09;
  const tone = red ? RED : ghost ? JADE : BLUE;
  for (let j = 0; j < 2 && s.left; j++) {
    const k = (j ? -1 : 1) * dir,
      L = arm * (j ? (back ? 0.49 : slide ? 0.42 : 0.71) : back ? 1.19 : 1) * r;
    const head = s.at(p, k * (0.17 + 0.38 * t), down ? 0.11 : 0.07 * k, -0.03);
    const mid = s.at(p, k * L * 0.72, k * tilt * L * 0.64 + (hand ? 0.27 : 0.19), slide ? 0.29 : -0.026);
    const end = s.at(
      p,
      k * L,
      k * tilt * L - (front ? 0.41 : back && !j ? -0.23 : 0.1),
      down ? 0.18 : -0.33 - 0.42 * r
    );
    const sharp = s.at(end, k * 0.19, -0.16 + 0.27 * k, -0.29);
    const width = (slim ? 0.239 : final ? 0.334 : 0.281) * (j ? 0.86 : 1);
    s.bend(head, mid, end, tone, RIFT, width, h * (j ? 1.75 : 2.07), s.count(5, 2), 0.47, 0.61, c.i + j);
    if (!s.low && s.left) {
      wick(s, mid, sharp, sat((t + 0.028) / 0.259), STEEL, 0.174, h * 1.67, 0.68);
      const start = s.q(head, mid, end, 0.38 + 0.27 * r);
      if (s.left)
        s.line(start, s.at(start, k * 0.44, tilt * 0.51 * k + (j ? -0.31 : 0.26), -0.21), tone, EDGE, 0.177, h * 1.48);
      if (s.bits && t < 0.104)
        s.bit(end, s.z * k * 1.84, 1.09 + 0.35 * k, -s.x * k * 1.84, tone, k < 0 ? '/' : "'", 0.197, -7);
    }
  }
  if ((down || (final && !hand)) && s.left) {
    splitGround(s, s.flat(p), sat(t / 0.343), 1.57, 3, RUBY, h * 1.6, 0.23, 0.18, RIFT, 0.58);
    if (s.left) footfall(s, s.flat(p), t, STEEL, 1.24, dir, 1.23);
  }
  if (final && hand && s.left) {
    // The third ghost has both hands free. A new edge opens on a
    // different plane when the red palm forces the other two apart.
    const g = s.at(p, 0.22 * r, 1.23 * r, -0.54);
    const a = s.at(p, -0.47 * r, 0.46 * r, 0.14);
    s.bend(p, a, g, RED, EDGE, 0.232, h * 1.75, s.count(5, 2), 0.48, 0.42);
    if (s.left) wick(s, a, g, t / 0.28, IVORY, 0.153, h * 1.56, 0.7);
  }
}
function crossing(s, c, d, e) {
  const t = recoilAge(s, c),
    q = e.displaced.latest();
  if (t > 0.47) return;
  const lazy = c.name === 'lazyStep',
    vigil = c.name === 'everywhere',
    five = c.name === 'fiveSides';
  const slide = c.name === 'passThrough',
    front = c.name === 'longStep',
    down = !!c.b.wjQuake;
  const hand = c.part === 'fistL' || c.part === 'fistR';
  if (t < -0.139 || lazy) gap(s, c, q, lazy, c.b.wjBlink?.side ?? (vigil && c.i === 1 ? -1 : 0.42));
  if (lazy || c.feint) return;
  if (t < -0.081 && t > -0.396 && s.left) {
    const u = gate(t, -0.396, -0.081),
      a = c.pose.tip;
    const n = s.count(vigil ? 4 : 2, 1);
    for (let j = 0; j < n && s.left; j++) {
      const sign = j & 1 ? -1 : 1;
      const v = 0.38 + rand(j + 7) * 0.72;
      const b = s.at(a, sign * v, slide ? 0.13 : v * (0.58 - rand(j + 8)), 0.17 - 0.49 * j);
      wick(s, b, a, u, j ? STEEL : JADE, 0.192, 1.54, 0.72, RIFT);
    }
  }
  shear(s, c, t, slide, front, vigil, five, hand, down);
  s.face(c.yaw);
  along(s, c, slide, front, vigil, five, hand, down);
}
export const crease = {
  behindYou: crossing,
  lazyStep: crossing,
  longStep: crossing,
  passThrough: crossing,
  everywhere: crossing,
  fiveSides: crossing,
};
