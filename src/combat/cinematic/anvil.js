import { sin, cos, max, rand, out, gate, sat, tent, lerp } from './pen.js';
import {
  FIRE,
  PEARL,
  BLUE,
  GOLD,
  MOON,
  IVORY,
  IRON,
  STEEL,
  EDGE,
  FLAME,
  CHIP,
  GRAIN,
  THREAD,
  SHINE,
  RUSH,
  CONTACT,
} from './strokes.js';
import { catchHide } from './scute.js';

// Follow the point where the edge actually met the Wyrm. During hit-stop
// that point is still high above the arena. Then the head moves almost
// eight metres in three frames. The entry and the pressure cut stay on it,
// the ejected flakes move freely and the steel never becomes a pillar.
export function drive(s, q) {
  const t = q.age,
    heavy = q.crit,
    pt = s.d.rig.pt,
    head = pt.head;
  if (t > (heavy ? 1.15 : 0.79)) return;
  const p = s.pt().subVectors(head, q.trough).add(q.p);
  const k = 1 - gate(t, 0.037, heavy ? 0.278 : 0.203);
  const tone = heavy ? IRON : PEARL,
    high = heavy ? IVORY : MOON;
  if (k > 0.02) {
    const lift = (heavy ? 3.37 : 1.77) * k;
    const tip = s.at(p, 0, lift + 0.16);
    s.line(p, tip, high, RUSH, heavy ? 0.322 : 0.25, k * 2.14, 0.072, 0.51 * k);
    if (s.left) s.dot(p, high, heavy ? 0.43 : 0.32, k * 2.37, CONTACT);
  }
  // Scale splinters leave an uneven hole around the blade. Chisel the
  // long points into two facets with one cooler returning edge. They
  // turn with the head and break up at different times.
  s.face(s.d.yaw);
  for (let i = 0; i < s.count(heavy ? 13 : 11, 6) && s.left; i++) {
    const side = i % 2 ? -1 : 1,
      dist = rand(22 + i),
      roll = rand(19 + i),
      r = rand(i + 2);
    const v = t / (heavy ? 0.25 + 0.23 * r : 0.203 + 0.16 * r);
    if (v >= 1) continue;
    const angle = i === 0 ? -0.24 : i === 1 ? 0.61 : i === 2 ? 0.93 : i === 3 ? -0.54 : lerp(-1.21, 1.42, rand(i + 3));
    const fire = 1 - gate(v, 0.07, 1),
      u = out(v);
    const rise = i === 0 ? 0.87 : i === 1 ? 0.51 : i === 2 ? 1.71 : i === 3 ? 1.32 : 0.26 + roll * 2.77;
    const d = (i < 2 ? 3.13 : i < 4 ? 2.31 : 1.33 + 1.13 * dist) * (heavy ? 1.22 : 1) * (1 + u * 0.44);
    const slope = sin(angle) * d,
      sideway = cos(angle) * d * side;
    const fall = v * v * (0.34 + 1.92 * roll);
    const intensity = (i < 2 ? 2.12 : 1.57 + 0.57 * roll) * fire;
    const l = 0.096 + 0.67 * gate(v, 0.02, 0.92);
    const a = s.at(p, sideway * l, 0.27 + rise * l - fall * 0.5, slope * l);
    const b = s.at(p, sideway, rise - fall + 0.65 * u, slope);
    const w = i < 2 ? 0.383 : i < 5 ? 0.301 : 0.158 + 0.094 * r;
    const m = s.mix(a, b, 0.31 + 0.35 * dist);
    m.y += 0.18 * fire;
    if (i < 4 && s.left) {
      s.line(m, b, tone, SHINE, w, intensity, 0.038, 0.21 * intensity, i + 1);
      if (s.left) s.line(m, a, heavy ? IVORY : STEEL, RUSH, 0.81 * w, 0.87 * intensity, 0.087, 0.46 * intensity);
      if (s.left && !s.low) {
        const c = s.at(m, -side * 0.11, 0.21, 0.061);
        s.line(c, b, heavy ? FIRE : BLUE, THREAD, 0.17, 1.68 * fire, 0.075, 0.5 * fire, i + 7);
        if (s.left)
          s.line(s.at(b, 0.27 * side, 0.18, 0.07), s.at(b, 0.37 * side, 0.34, 0.21), tone, CHIP, 0.19, fire * 1.66);
      }
    } else {
      s.line(
        m,
        b,
        i % 4 === 0 ? high : tone,
        i % 4 === 1 ? CHIP : THREAD,
        w * 1.26,
        intensity,
        0.058,
        0.33 * intensity,
        i + 1
      );
    }
  }
  const left = pt.arms[0].shoulder,
    right = pt.arms[1].shoulder;
  const gl = s.d.glb?.look;
  if (heavy && gl && gl.uCinderFold.value.w === 0 && t < 0.89) {
    // Sweep across the textured silhouette itself. The density and shape
    // of the pattern still come entirely from its scales and membranes.
    const v = gate(t, 0.045, 0.916),
      g = tent(v, 0.36);
    gl.uCinderChest.value.set(head.x, head.y, head.z, 0.76 * (1 - v));
    gl.uCinderSnout.value.set(p.x, p.y, p.z, 1.05 * (1 - v));
    gl.uCinderFold.value.set(0.62 + 12.47 * v, 2.91 * g, 1.64 - 0.73 * v, 2);
  } else if (!heavy) {
    const v = gate(t, 0, 0.44),
      g = 1 - gate(t, 0.085, 0.396);
    catchHide(s.d, s.mix(p, left, v), s.mix(p, right, v), 1.21 * g, 0.04, 1.98, 0.98 * g, 2.09);
  }
  if (heavy && t > 0.097 && s.left) {
    const j = gate(t, 0.097, 0.79),
      fire = tent(j, 0.36);
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const sh = side < 0 ? left : right;
      const wing = pt.wings[side < 0 ? 0 : 1].elbow;
      const from = s.at(head, 0, 0.99, 0.22),
        middle = s.mix(head, sh, 0.63);
      middle.y += 2.36;
      const end = s.mix(sh, wing, 0.56);
      end.y += 1.36;
      s.ribbon(from, middle, end, j, max(0, j - 0.54), IRON, FLAME, 0.337, fire * 1.76, s.count(6, 2), 0.47, side);
      if (s.left && !s.low) {
        const tip = s.q(from, middle, end, j);
        s.line(tip, s.at(tip, side * 0.36, 0.63 + 0.93 * fire, -0.42), GOLD, SHINE, 0.263, fire * 1.55);
      }
    }
  }
  // The game stamps a heavy step at the skull as it hits the floor.
  // Catch that exact sample, including in an airborne knockdown. A short
  // load of dark clay rolls out beneath the cold scales. No synthetic hit
  // on a kill or a posture break that does not use the slam sequence.
  const steps = s.app.sig.feet;
  for (let i = 0; i < steps.n && s.left; i++) {
    const hit = steps.latest(i);
    if (!hit.live || hit.at < q.at || hit.tag !== 'crash') continue;
    if (hit.age < 0.58) shale(s, hit, heavy);
    break;
  }
  const amount = s.count(heavy ? 14 : 10, 4);
  for (let i = 0; i < amount && s.left; i++) {
    const age = t - 0.14 * rand(3 + i);
    if (age < 0) continue;
    const side = i % 2 ? 1 : -1,
      e = rand(28 + i),
      r = rand(41 + i);
    const h = age / (heavy ? 0.59 + 0.32 * r : 0.43 + 0.14 * e);
    if (h > 1) continue;
    // Ballistic debris stays in the air after the neck has fallen.
    const v = side * (2.44 + e * (heavy ? 5.33 : 3.48)),
      w = (r - 0.5) * 8.59;
    const up = 1.63 + 3.71 * rand(i + 18),
      source = s.at(q.p, side * 0.51, 0.27, 0.061);
    s.kick(
      source,
      v * s.z + w * s.x,
      up,
      -v * s.x + w * s.z,
      age,
      17.23,
      i % 4 ? tone : IVORY,
      0.135 + 0.129 * e,
      (1 - h * h) * 1.88,
      0.047 + 0.061 * r,
      i % 3 ? CHIP : SHINE
    );
  }
}

function shale(s, q, heavy) {
  const t = q.age,
    p = q.p;
  const wake = gate(t, 0, 0.074) * (1 - gate(t, 0.085, 0.52));
  s.face(q.yaw);
  const u = out((t + 0.008) / 0.406);
  for (let i = 0; i < s.count(10, 6) && s.left; i++) {
    const j = i % 2 ? -1 : 1;
    const angle = q.yaw + j * (1.34 + 0.34 * sin(i * 7.71) - 0.81 * rand(i + 8));
    const age = t - 0.04 * rand(i + 3),
      v = sat(age / (0.32 + 0.19 * rand(i + 1)));
    if (v === 0 || v >= 1) continue;
    const r = (heavy ? 3.95 : 3.43) + rand(i + 5) * 1.81;
    const h = (0.18 + 0.77 * rand(i + 9)) * v * (1 - v) * 4;
    const a = s.polar(p, angle, r * (0.139 + out(v) * 0.81), h);
    const b = s.polar(p, angle + j * 0.119, r * (0.13 + 0.62 * out(v)), h * 0.67);
    const w = i < 2 ? 0.339 : 0.166 + 0.151 * rand(i + 8);
    s.line(
      a,
      b,
      i < 2 ? (heavy ? IRON : PEARL) : i % 3 ? STEEL : GOLD,
      i < 2 ? SHINE : CHIP,
      w,
      1.86 * tent(v, 0.19),
      w * 0.31,
      0.39 * tent(v, 0.26),
      i
    );
    if (!s.low && s.left) {
      const c = s.polar(p, angle, r * (0.17 + 0.78 * u), 0.096);
      const d = s.polar(p, angle + 0.19 * j, r * (0.133 + 0.48 * u), 0.064);
      s.line(d, c, heavy ? IRON : STEEL, GRAIN, 0.354, 1.53 * wake, 0.212, 0.46 * wake, i);
    }
  }
}

// These strokes are fed by the live spine and blade in the player slot.
// Preserve the existing Skyfall cascade and the landing shared by the arts.
export function plummet(s, h, heavy, f) {
  const pose = h.now,
    p = pose.tip;
  s.face(s.p.yaw);
  const w = heavy ? 0.35 : 0.24,
    span = 0.39 + 0.36 * f;
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const foot = s.at(p, 0.12 * j, 0.17),
      top = s.at(p, j * (0.86 + 0.33 * f), 1.13 + 3.68 * f, -0.38);
    const back = s.at(p, j * (0.44 + span), 0.99 + 1.63 * f, 0.19);
    s.bend(foot, back, top, heavy ? IRON : PEARL, RUSH, w, 1.74, s.count(6, 2), 0.23, 0.34, j);
    if (s.left && heavy) {
      const x = s.at(top, j * 0.24, 0.81, 0.34);
      s.line(x, s.at(back, j * 0.06, 0.26), GOLD, THREAD, w * 0.42, 1.54, 0.094, 0.91);
    }
  }
  if (s.left) h.trail(s, IVORY, EDGE, 0.27, 1.49, 0.12, 5, 1, true);
}
