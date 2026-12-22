import { floor, sin, rand, gate, wave, sat, out } from './pen.js';
import { GOLD, PEARL, STEEL, IVORY, IRON, EDGE, RUSH, CHIP, SHINE, MIST, FLAME, CONTACT } from './strokes.js';
import { spall, follow } from './motion.js';

// The Sign draws towards the hand. Every subsequent displacement is an
// observed blink. Never use the initial distance or the player's position
// to guess where the vanishing point will be.
function clasp(s, c) {
  const a = c.pose.hand,
    v = sat(c.u / (c.b.blink.signAt ?? 0.5));
  const h = gate(v, 0.1, 0.72),
    w = 1.08 - 0.86 * h;
  if (!h) return;
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? 1 : -1;
    const toe = s.at(a, side * 0.23 * w, j ? 0.06 : -0.06);
    const k = s.at(a, side * 1.14 * w, 0.57 + 0.26 * w, -0.33 * side);
    const b = s.at(a, side * (0.22 + 0.27 * w), 0.69 + 0.52 * w, -0.29 * side);
    s.bend(toe, k, b, j ? IVORY : GOLD, EDGE, 0.224, h * 1.62, s.count(5, 3), 0.18, 0.13, j);
  }
  if (s.left && v > 0.54) s.dot(a, GOLD, 0.159 + 0.105 * h, 1.73 * h, CONTACT);
  if (s.left && v > 0.74) s.line(s.at(a, -0.15, 0, -0.12), s.at(a, 0.61, 0.27, 0.29), STEEL, SHINE, 0.14, 1.79 * h);
}

// The old contour folds shut. At the new location the same line tears
// open from the tiles upwards. Keep the in-between air as negative space
// except for his existing trail. No new hit can originate in the gap.
function rip(s, c, q) {
  const t = q.age,
    u = out(t / 0.29),
    f = gate(t, 0.04, 0.286);
  const h = 1 - gate(t, 0.049, 0.351),
    fake = c.feint;
  const storm = c.name === 'stormWaltz',
    cool = fake || storm;
  const sign = c.i & 1 ? 1 : -1;
  s.axis(q.to.x - q.p.x, q.to.z - q.p.z);
  for (let j = 0; j < 2 && s.left; j++) {
    const side = sign * (j ? 1 : -1),
      w = 1.14 - 0.93 * u,
      soft = fake ? 0.73 : 1;
    const a = s.at(q.p, side * 0.44 * w, 0.13, 0.59 * u);
    const knee = s.at(q.p, side * (1.32 * w + 0.08), 1.41, -0.53 + 0.79 * u);
    const top = s.at(q.p, -side * 0.23 * w, 2.43 - 0.42 * u, 0.21 + 0.72 * u);
    s.ribbon(
      a,
      knee,
      top,
      0.12 + f * 0.64,
      0.98,
      cool ? PEARL : j ? IVORY : IRON,
      fake ? MIST : EDGE,
      0.22,
      h * 1.17 * soft,
      s.count(4, 2),
      0.31,
      j
    );
  }
  s.face(q.yaw);
  for (let j = 0; j < 2 && s.left; j++) {
    const side = sign * (j ? 1 : -1),
      e = j ? 1 : 0.77;
    const toe = s.at(q.to, side * (0.29 + 0.69 * u), 0.12, 0.26 - 0.24 * u);
    const flare = s.at(q.to, side * (1.61 + 2.18 * u) * e, 0.65 + u * 1.24, -0.53 - 0.47 * u);
    const crown = s.at(q.to, side * (0.67 + 0.34 * u), 1.95 + u * e, j ? 0.47 : -0.57);
    if (fake) {
      // The copies shed a hollow, ice-cold outline. No knuckle light,
      // impact flash or ground rupture until the true palm.
      s.ribbon(toe, flare, crown, 0.24 + f * 0.72, 0.985, PEARL, EDGE, 0.226, h * 1.43, s.count(6, 3), 0.36, j);
    } else {
      s.ribbon(
        toe,
        flare,
        crown,
        f * 0.86,
        1,
        j ? (storm ? PEARL : IVORY) : GOLD,
        EDGE,
        0.265,
        h * 1.75,
        s.count(5, 3),
        0.23,
        j
      );
      if (!s.low && s.left) {
        const quill = s.at(q.to, side * (1.14 + 1.06 * u), 0.65 + u * (j ? 1.26 : 0.68), -0.69 * u);
        s.fork(
          s.mix(toe, quill, f * 0.83),
          quill,
          storm ? STEEL : IRON,
          0.147,
          1.43 * h,
          4,
          0.31,
          floor(t * 17) + j * 7
        );
      }
    }
    if (s.bits && u < 0.8) s.bit(toe, side * 2.8 * s.z, 2.55, -side * 2.8 * s.x, cool ? PEARL : IRON, "'", 0.24, -11);
  }
}

// A turning kick and a backfist unwind in opposite directions. The
// afterimage passes the point of extension and breaks off to the side.
function scythe(s, c, a, kind, k, storm) {
  const t = c.after,
    v = out((t + 0.009) * 6.44),
    cut = gate(t, 0.015, 0.192);
  const back = kind === 'backfist',
    leg = kind === 'round',
    side = back ? -1 : 1;
  // The leading edge touches the actual hand or foot. Curl the fading
  // part down his flank rather than stamping a straight line beside him.
  const span = leg ? 1.94 : 1.53;
  const root = s.at(a, -side * span * (0.9 - 0.44 * cut), leg ? -0.44 : 0.12, -1.15 - 0.93 * cut);
  const pivot = s.at(a, -side * span * (1.21 - 0.52 * cut), leg ? 0.23 : 0.12, 0.51);
  const end = s.at(a, side * span * (0.18 + 0.79 * v), leg ? 0.26 : -0.24, -0.73 * v);
  const bend = s.at(a, side * span * 0.86 * v, leg ? 0.36 : -0.19, 0.33 * v);
  const tone = storm && leg ? PEARL : GOLD;
  s.ribbon(a, pivot, root, 0, 1 - 0.74 * cut, tone, EDGE, leg ? 0.316 : 0.279, 1.88 * k, s.count(6, 3), 0.26, c.i);
  if (s.left) s.bend(a, bend, end, tone, SHINE, 0.229, 1.43 * k, s.count(4, 2), 0.39, 0.35, c.i);
  if (s.left) {
    const begin = s.at(root, 0.29 * side, back ? 0.35 : -0.32, 0.14);
    const elbow = s.at(pivot, 0.36 * side, back ? 0.35 : -0.37, -0.27);
    s.ribbon(
      a,
      elbow,
      begin,
      0.19,
      0.93 - 0.57 * cut,
      storm ? STEEL : IRON,
      RUSH,
      0.182,
      1.37 * k,
      s.count(4, 2),
      0.14,
      7
    );
  }
  if (s.left && !s.low) {
    const q = s.at(end, -0.72 * side, -0.23, 0.25);
    s.fork(q, end, IVORY, 0.152, k * v * 1.37, 4, 0.27, c.i + 11);
  }
}

// Pressure vents at the sides, away from the head and the hands. The
// rising knee tears a slit upwards. The palm leaves wider, curling wakes.
function push(s, c, a, kind, k, storm) {
  const t = c.after,
    palm = kind === 'palm',
    knee = kind === 'knee',
    front = kind === 'front';
  const v = out((t + 0.019) * 6.49),
    peel = gate(t, 0.039, palm ? 0.26 : 0.196);
  if (knee) {
    // The big stroke comes up on the outside of the bent right leg.
    // A short pressure crease takes the lower opposite corner.
    const bend = s.at(a, -1.92 - 0.43 * v, 0.36, -0.02);
    const edge = s.at(a, -0.69 - 0.47 * v, 0.84 + 1.34 * v, 0.93 + v * 0.41);
    s.ribbon(a, bend, edge, 0.73 * peel, 1, GOLD, EDGE, 0.284, k * 1.89, s.count(6, 4), 0.28, 4);
    if (s.left) {
      const small = s.at(a, 1.34 + 0.24 * v, -0.21, 0.04);
      const short = s.at(a, 1.02, 0.34 + 0.48 * v, 0.76);
      s.ribbon(a, small, short, 0.83 * peel, 1, IVORY, RUSH, 0.235, k * 1.63, s.count(4, 3), 0.21, 7);
    }
    if (s.left && !s.low)
      s.fork(s.q(a, bend, edge, 0.38 + 0.33 * peel), s.at(edge, -0.39, 0.21, 0.12), STEEL, 0.13, k * 1.28, 5, 0.19, 7);
    return;
  }
  const mirage = c.name === 'mirage',
    signed = c.name === 'signStep';
  if (mirage) {
    // The last copy drives a hard, low thrust. One lash rolls from
    // the upper right to the opposite tile. The far bank fragments
    // later so the two sides never look like a pair of wings.
    const fall = out((t - 0.017) * 6.1);
    const right = s.at(a, -1.57 - 0.59 * v, 0.94, 0.07 - 0.46 * v);
    const left = s.flat(a, 1.13 + v * 0.78, 0.157, 0.41 + fall * 1.57);
    const lead = s.at(a, -1.33, 0.47 - v * 0.39, 0.61 + 1.22 * v);
    const curl = s.at(a, 0.66, -0.23, 0.36 + 1.63 * fall);
    s.ribbon(a, right, lead, peel * 0.79, 1, GOLD, EDGE, 0.341, 2.03 * k, s.count(6, 3), 0.21, 3);
    if (s.left)
      s.ribbon(a, curl, left, peel * 0.84, 0.52 + 0.48 * fall, IRON, SHINE, 0.232, 1.72 * k, s.count(5, 3), 0.36, 5);
    if (s.left) {
      const nick = s.q(a, right, lead, 0.39 + peel * 0.41);
      const lip = s.at(nick, -0.49, 0.24, 0.41 + 0.13 * v);
      s.fork(nick, lip, IVORY, 0.158, 1.42 * k, s.count(4, 2), 0.29, 7);
    }
    if (s.left && v > 0.23)
      s.fork(s.mix(a, left, 0.28 + peel * 0.47), left, GOLD, 0.192, 1.45 * k, s.count(5, 2), 0.31, 4);
    if (!s.low && s.left) {
      const flick = s.at(a, -0.65, 0.63, 0.12);
      s.ribbon(
        flick,
        s.at(right, -0.24, 0.61, -0.11),
        s.at(lead, 0.66, 0.36, 0.02),
        peel,
        0.96,
        IRON,
        RUSH,
        0.221,
        1.52 * k,
        5,
        0.33,
        2
      );
      if (s.left && fall > 0.35) spall(s, left, t - 0.057, IRON, CHIP, 7, 4.62, 2.53, 2.66, 14, 0.264, k * 1.64, 8);
    }
    return;
  }
  const span = front ? 1.38 : palm ? 1.67 : 1.27;
  // Put the thrust down the axis of the arm. The compressed shell bends
  // over and curls back into wakes, one higher than the other.
  const invert = storm || signed ? -1 : 1;
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? 1 : -1,
      w = side * span * (0.79 + 0.34 * v) * (j && signed ? 0.74 : 1);
    const drift = (j ? 0.81 : -0.39) * invert;
    const start = s.at(a, 0.13 * side, 0.032 * side, 0.02);
    const fold = j && palm && !storm && !signed;
    const rise = s.at(a, w * (fold ? 1.06 : 1.29), 0.047 + drift * 0.66, fold ? -0.63 : 0.18 + v * 0.27);
    const tip = s.at(
      a,
      w * (palm ? 0.59 : 0.84),
      drift * (0.71 + 0.52 * v),
      fold ? -0.61 - 0.65 * v : (0.27 + v) * (palm ? 1.62 : 1.09)
    );
    const tone = storm && j ? PEARL : j ? IVORY : GOLD;
    const roll = s.q(start, rise, tip, 0.32 + peel * 0.51);
    s.ribbon(
      start,
      rise,
      tip,
      peel * 0.83,
      1,
      tone,
      EDGE,
      palm ? 0.334 : 0.27,
      (palm ? 1.96 : 1.71) * k,
      s.count(5, 3),
      0.32,
      j
    );
    if (!s.left) break;
    // Rip short lightning from the outside of the pressure ridge. Keep
    // its root on the moving ridge when it lifts from the hand.
    const outer = s.at(roll, w * (j ? 0.57 : 0.48), drift * 0.41, 0.34 + 0.47 * v);
    if (palm && storm) {
      s.fork(roll, outer, STEEL, 0.157, 1.51 * k, s.count(4, 1), 0.32, j + c.i);
    } else {
      s.line(roll, outer, j ? IRON : IVORY, SHINE, 0.162, 1.26 * k, 0.06, 0.36 * k, j);
    }
    if (!s.low && palm && s.left) {
      const sail = s.at(a, w * (j ? 0.81 : 1.12), drift * 1.09, -0.24 + 0.89 * v);
      const lip = s.at(tip, w * 0.47, 0.37 * drift, -0.37);
      s.ribbon(
        s.at(a, 0.16 * side, drift * 0.28, -0.08),
        sail,
        lip,
        0.15 + 0.73 * peel,
        0.96,
        j ? GOLD : IRON,
        FLAME,
        0.202,
        1.55 * k,
        4,
        0.29,
        j + 2
      );
      if (s.left && s.bits && t > 0.027 && v < 0.84)
        s.bit(roll, side * s.z * 3 + s.x * 4, 1.84, -side * s.x * 3 + s.z * 4, tone, "'", 0.174, -13);
    }
  }
  if (!s.low && s.left && palm) {
    const side = signed ? 1 : -1;
    const kink = s.at(a, 1.46 * side, 0.74 * invert, 0.52 + v * 0.62);
    const end = s.at(a, 1.63 * side, 0.55 * invert, 0.37 + v * 1.5);
    s.ribbon(a, kink, end, 0.16 + 0.74 * peel, 0.92, storm ? PEARL : IVORY, CHIP, 0.169, k * 1.41, 4, 0.24, 2);
  }
}

// Both fists land together after Thousand Hands. In Three Signs the
// footprint is narrower, fed by one descending heel. The foot is the
// strike point, never his root or the centre of the ring.
function split(s, c, double) {
  const t = c.after;
  if (t > 0.55) return;
  const hands = double ? 2 : 1;
  if (c.form) {
    const h = gate(c.open, 0.46, 0.96);
    if (!h) return;
    for (let j = 0; j < hands && s.left; j++) {
      const limb = double ? (j ? 'off' : 'hand') : 'foot',
        a = c.pose[limb],
        side = j ? 1 : -1;
      const bend = s.at(a, side * (double ? 1.49 : 1.81), 0.23 + 1.32 * h, -1.19 * h);
      const tip = s.at(a, side * (0.49 + 0.31 * h), 1.81 * h, -0.91 - 1.46 * h);
      s.bend(a, bend, tip, j ? IVORY : GOLD, EDGE, 0.291, 1.69 * h, s.count(5, 2), 0.17, 0.25, j);
      follow(s, c, limb, STEEL, SHINE, 0.21, 1.47 * h, 0.148, 0.19, 5);
      if (s.left && !s.low) s.fork(s.mix(a, bend, 0.2), tip, PEARL, 0.142, 1.19 * h, 5, 0.32, floor(c.t * 18) + j * 7);
    }
    return;
  }
  if (!c.hasPin) return;
  s.face(c.yaw2);
  const floorPt = s.flat(double ? s.mix(c.pin.hand, c.pin.off, 0.5) : c.pin.foot);
  const slam = 1 - gate(t, 0.04, 0.218),
    v = out((t + 0.014) * 6.01),
    h = 1 - gate(t, 0.103, 0.51);
  if (slam > 0.04) {
    if (s.left && !s.low) s.dot(floorPt, IVORY, double ? 0.49 : 0.39, 2.04 * slam, CONTACT);
    for (let j = 0; j < hands && s.left; j++) {
      const a = double ? (j ? c.pin.off : c.pin.hand) : c.pin.foot,
        side = j ? 1 : -1;
      const base = s.flat(a, side * 0.077);
      const elbow = s.at(a, side * (double ? 1.48 : 1.09), 1.89, 0.62 + 0.51 * v);
      const tip = s.at(a, side * (double ? 0.56 : 0.21), 3.26, -1.82);
      s.ribbon(
        base,
        elbow,
        tip,
        0,
        1 - 0.53 * v,
        j ? PEARL : GOLD,
        EDGE,
        0.368,
        2.1 * slam,
        s.count(6, double && s.low ? 1 : 2),
        0.24,
        j
      );
      if (!s.low && s.left) s.fork(base, s.mix(elbow, tip, 0.77), STEEL, 0.17, 1.69 * slam, 4, 0.25, 7 * j);
    }
  }
  const expansion = gate(t, 0.094, 0.471);
  for (let i = 0; i < s.count(double ? 6 : 5, 2) && s.left; i++) {
    const side = i % 2 ? 1 : -1;
    const wobble = rand(i + (double ? 9 : 5));
    const turn = out((t + 0.011 - i * 0.009) * (double ? 5.7 : 7.11));
    const v = ((double ? 0.41 : 0.29) + wobble * 0.55) * (i === 1 ? -0.28 : i >= 2 ? -1 : 1);
    const span = (double ? 2.73 : 2.28) * (0.73 + 0.27 * wobble) * (i > 2 ? 0.76 : 1);
    const start = s.at(floorPt, 0.19 * side, 0.021, 0.036);
    const mid = s.at(
      start,
      side * (0.61 + turn * 0.33),
      0.08,
      (i === 0 ? -0.41 : i === 1 ? (double ? 0.69 : 0.57) : -0.53 * v) * turn
    );
    const edge = s.at(start, side * span * (0.17 + 0.82 * turn), 0.07 + 0.34 * wave(turn), v * turn * 2.49);
    if (i < 2) {
      const heat = h * 1.66;
      const hot = s.mix(start, mid, expansion);
      s.line(hot, mid, GOLD, EDGE, 0.283, heat * (1 - expansion), 0.214, heat, i);
      if (s.left) {
        const startBolt = s.mix(mid, edge, expansion * 0.82);
        if (double) {
          // The two bright cracks shear back at a joint in the tile.
          // Stay inside the ground radius and let the crack cool behind.
          const elbow = s.mix(startBolt, edge, 0.56);
          elbow.x += s.x * side * 0.43 * (1 - expansion);
          elbow.z += s.z * side * 0.43 * (1 - expansion);
          s.line(startBolt, elbow, GOLD, EDGE, 0.162, heat * 0.87, 0.232, heat, i);
          if (s.left) s.fork(elbow, edge, i ? IRON : GOLD, 0.17, heat * 0.94, s.count(3, 1), 0.29, i + 7);
        } else s.fork(startBolt, edge, i ? IRON : GOLD, 0.192, heat, s.count(4, 2), 0.49, i * 4);
      }
    } else {
      s.ribbon(start, mid, edge, expansion * 0.94, 1, i === 2 ? PEARL : IRON, RUSH, 0.24, h * 1.35, 3, 0.36, 2 * i + 1);
    }
    if (s.left && i < 2 && turn > 0.31 && (!s.low || slam < 0.04)) {
      const low = s.flat(edge, -0.29 * side, 0.13, 0.25);
      const spur = s.at(low, 0.58 * side, 0.74 * (1 - expansion), v * 0.32);
      s.line(low, spur, i ? IVORY : IRON, CHIP, 0.222, h * 1.47, 0.075, 0.47 * h);
      if (s.bits && t < 0.16) s.bit(low, s.z * side * 3.2, 3.46, -s.x * side * 3.2, GOLD, '+', 0.25, -16);
    }
    if (s.left && i < 2 && !s.low)
      s.fork(
        s.mix(start, edge, 0.31 + expansion * 0.59),
        s.at(edge, side * 0.26, 0.21 + 0.77 * slam, 0.43),
        IVORY,
        0.161,
        1.56 * h,
        3,
        0.29,
        i + 7
      );
  }
  if (s.left) spall(s, floorPt, t, IRON, CHIP, s.count(18, 4), 6.48, 5.06, 2.86, 17, 0.536, h * 1.57, 7);
}

// Echoes spring from the shoulder on the actual striking side. Only the
// main line reaches the fist. Stagger the outer knuckles and open the fan
// a little farther each time he alternates hands.
function flurry(s, c, a, left, k) {
  const t = c.after,
    side = left ? 1 : -1,
    pin = c.hasPin ? c.pin : c.pose;
  const anchor = left ? pin.left : pin.wing;
  const vigor = 1.08 + 0.034 * c.i;
  const n = s.count(c.i > 4 ? 4 : 3, 2);
  for (let j = 0; j < n && s.left; j++) {
    const odd = j % 2,
      delay = 0.014 * j;
    const v = out((t + 0.096 - delay) * 6.79),
      lift = (odd ? -1 : 1) * (j < 2 ? 0.69 : 1.32);
    const u = gate(t, 0.008 + delay, 0.145 + delay),
      w = side * vigor * (j < 2 ? 1.18 : 1.77);
    const root = s.at(anchor, w * 0.29, 0.02, -0.39);
    const elbow = s.at(anchor, w * (0.86 + 0.59 * v), lift * 1.33, -0.43 + 0.56 * v);
    const lead = s.at(a, w * (1.05 - 0.37 * v), lift * (0.22 + 0.56 * v), -0.49 + 1.15 * v);
    const hot = k * (j < 2 ? 1.87 : 1.54) * (0.53 + 0.47 * v);
    const tone = left ? (odd ? STEEL : GOLD) : odd ? IRON : PEARL;
    const head = s.q(root, elbow, lead, 0.41 + 0.59 * v);
    s.ribbon(
      lead,
      elbow,
      root,
      0.59 * (1 - v),
      1 - 0.81 * u,
      tone,
      j < 2 ? EDGE : RUSH,
      j < 2 ? 0.254 : 0.207,
      hot,
      s.count(5, 3),
      0.31,
      j
    );
    if (s.left && j < 2 && v > 0.56)
      s.line(
        head,
        s.at(head, -side * 0.37, -lift * 0.52, 0.24),
        j ? GOLD : STEEL,
        SHINE,
        0.184,
        hot,
        0.067,
        0.61 * hot
      );
    if (!s.low && s.left && j < 2)
      s.bend(
        head,
        s.at(elbow, 0.34 * side, -0.23, -0.25),
        root,
        j ? IRON : IVORY,
        CHIP,
        0.159,
        0.78 * hot,
        3,
        0.26,
        0.23,
        j
      );
  }
}

export function thousand(s, c) {
  if (c.last) return split(s, c, true);
  const t = c.after,
    left = c.part === 'fistL',
    limb = left ? 'off' : 'hand';
  const k = gate(t, -0.194, -0.022) * (1 - gate(t, 0.061, 0.202));
  if (!k) return;
  if (c.hasPin) s.face(c.yaw2);
  const p = (c.hasPin ? c.pin : c.pose)[limb];
  if (t >= 0 && t < 0.09 && s.left) s.dot(p, GOLD, 0.252, 1.93 * k, CONTACT);
  flurry(s, c, p, left, k);
  if (s.left) follow(s, c, limb, IVORY, SHINE, 0.231, 1.73 * k, 0.131, 0.21, 5);
  if (s.left && t >= 0)
    spall(s, p, t, left ? GOLD : STEEL, CHIP, s.count(9, 2), 6.2, 2.2, 1.67, 14, 0.246, 1.61 * k, 11 * c.i);
}

export function vanish(s, c, d, e) {
  const q = e.displaced.latest(),
    blink = c.b.blink;
  const t = c.after,
    kind = c.b.mo?.kind,
    storm = c.name === 'stormWaltz';
  if (blink) {
    if (!c.beat._blinked) {
      if (blink.sign) clasp(s, c);
      return;
    }
    if (q.live && q.name === c.name && q.age <= c.lead * c.u + 0.053 && q.age < 0.35 && (c.feint || t < -0.12))
      rip(s, c, q);
    s.face(d.yaw);
  }
  if (c.feint || !s.left) return;
  if (kind === 'axe') return split(s, c, false);
  const leg = kind === 'round' || kind === 'front',
    knee = kind === 'knee';
  const turning = kind === 'round' || kind === 'hook' || kind === 'backfist';
  const palm = kind === 'palm',
    limb = leg ? 'foot' : knee ? 'tip' : 'hand';
  const k = gate(t, palm ? -0.35 : -0.196, -0.013) * (1 - gate(t, 0.048, palm ? 0.32 : 0.207));
  if (!k) return;
  if (c.form) {
    const a = c.pose[limb],
      side = kind === 'backfist' ? 1 : -1;
    const stretch = palm ? 1.29 : leg ? 1.07 : 0.73;
    for (let j = 0; j < (palm ? 2 : 1) && s.left; j++) {
      const x = (j ? -1 : 1) * side;
      const mid = s.at(a, x * stretch * (0.63 + 0.9 * k), 0.22 + 0.48 * sin(c.u * 4), -0.2);
      const back = s.at(
        a,
        x * stretch * (turning ? 1.3 : 0.47),
        palm ? 0.61 : knee ? -0.67 : 0.02,
        -stretch * (0.51 + k)
      );
      s.bend(a, mid, back, j ? IRON : GOLD, palm ? FLAME : EDGE, palm ? 0.256 : 0.218, 1.61 * k, s.count(5, 2));
      if (s.left && !s.low && (palm || storm))
        s.fork(a, back, storm ? PEARL : STEEL, 0.143, 1.18 * k, 4, 0.28, j * 7 + floor(c.t * 17));
    }
    if (s.left) follow(s, c, limb, IVORY, SHINE, 0.216, 1.54 * k, 0.133, 0.16, 5);
    return;
  }
  if (!c.hasPin) return;
  s.face(c.yaw2);
  const a = c.pin[limb];
  if (t < 0.09 && s.left) s.dot(a, IVORY, palm ? 0.302 : 0.231, 1.92 * k, CONTACT);
  if (turning) scythe(s, c, a, kind, k, storm);
  else push(s, c, a, kind, k, storm);
  if (s.left) follow(s, c, limb, storm ? GOLD : IVORY, SHINE, 0.225, 1.47 * k, 0.135, 0.15, 5);
  if (s.left)
    spall(
      s,
      a,
      t,
      storm ? PEARL : IRON,
      CHIP,
      s.count(11, 2),
      6.62,
      knee ? 4.36 : 2.54,
      2.21,
      13,
      0.278,
      1.54 * k,
      c.i * 7
    );
}

export { clasp, rip, scythe, push, split };
