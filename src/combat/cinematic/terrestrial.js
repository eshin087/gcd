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
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
import { whiteHeart, wingfall } from './cinderwood.js';
import { catchHide, comb, glint, quarry } from './scute.js';

// The Wyrm's body is long enough for the parts of one action to be on
// opposite sides of the player. Score the chosen hit, not an assumed
// sequence number. Chance branches, holds and parries all move that clock.
function knuckles(s, c, d, b, heat, hammer) {
  const t = c.after,
    j = c.act?.hits?.[b.hit]?.wi ?? b.wi ?? 0,
    key = j ? 'hand' : 'off',
    p = c.pose[key];
  const limb = d.rig.pt.arms[j],
    k = gate(t, -0.228, -0.046) * (1 - gate(t, 0.041, 0.262));
  const tone = heat > 0 ? IRON : IVORY,
    fire = heat > 1 ? FIRE : tone;
  const sign = j ? -1 : 1;
  if (t < -0.064) {
    const draw = wave(gate(c.u, 0.19, 0.86));
    if (t < -0.182) catchHide(d, limb.elbow, limb.wrist, 0.86 * draw, heat * 0.39, 2.1, draw, 1.87);
    wick(s, limb.elbow, limb.wrist, gate(c.u, 0.18, 0.77), tone, 0.341, 1.91, 0.39, heat > 1 ? FLAME : SHINE);
    wick(s, limb.wrist, p, gate(c.u, 0.46, 0.91), tone, 0.293, 1.31, 0.42);
  }
  if (k < 0.03) return;
  // Three long grooves and two glints follow the sampled paw. Let the
  // contact stay local, even when the elbow finishes behind the wing.
  catchHide(
    d,
    p,
    limb.wrist,
    k * (hammer ? 1.79 : 1.48),
    heat === 2 ? 0.9 : heat === 1 ? 0.51 : 0.13,
    2.36,
    k * 0.76,
    1.97
  );
  comb(s, c, key, k, heat > 0, hammer ? 1.52 : heat === 2 ? 1.28 : 1.07);
  if (hammer && t >= 0 && c.hasPin) quarry(s, s.flat(c.pin[key]), t, c.yaw2, 3.66, heat, 1.11, c.i);
  if (heat > 1 && s.left) s.heat(p, 0.49, 1.17 * k, 'fire');
  whisk(s, c, key, fire, k, heat > 1 ? '*' : "'", -8, 0.19);
  if (t >= 0 && c.hasPin && s.left) {
    if (hammer && c.pin[key].y < 1.29 && s.left) heelDust(s, c.pin[key], t, tone, 2.13, 1.27);
    if (s.left) {
      s.face(c.yaw2 + sign * (hammer ? 0.16 : 1.21));
      spall(s, c.pin[key], t, fire, CHIP, s.count(10, 3), 8.82, 3.19, 1.11, 15, 0.261, 1.21, c.i * 3);
    }
  }
}
function crest(s, c, d, index, wide, hot) {
  const key = index ? 'wing' : 'left',
    w = d.rig.pt.wings[index];
  const t = c.after,
    scale = wide ? 1.28 : 1;
  const v = gate(t, -0.31, -0.046) * (1 - gate(t, 0.07, 0.31));
  if (t < -0.11 && c.act) {
    wick(s, w.elbow, w.wrist, gate(c.u, 0.21, 0.67), hot ? IRON : IVORY, 0.287, 1.27, 0.49);
    for (let i = 0; i < 4 && s.left; i++)
      wick(
        s,
        w.wrist,
        w.knuckles[i],
        gate(c.u, 0.39 + i * 0.051, 0.83 + i * 0.04),
        hot ? FIRE : STEEL,
        0.22,
        1.01,
        0.41,
        THREAD
      );
  }
  if (t < -0.29 || t > 0.33 || !s.left) return;
  const edge = w.knuckles[1],
    elbow = w.elbow;
  catchHide(d, w.wrist, edge, 1.99 * v, hot ? 0.77 : 0.14, 3.79, 1.27 * v, 3.22);
  // The first rib cuts the air before the membrane pushes through.
  // A copper rim separates the crest from the Wyrm's grey scales.
  const rise = gate(t, -0.252, 0.067),
    loss = 1 - gate(t, 0.074, 0.262);
  if (rise > 0 && loss > 0) {
    const side = index ? -1 : 1,
      edge = s.mix(w.wrist, w.knuckles[0], 0.35 + 0.48 * rise);
    const fore = s.at(edge, side * 0.34, 0.75, 1.07);
    const arch = s.at(w.wrist, side * (1.93 - 0.97 * rise), 3.41 * scale, 5.42 * rise + 0.64);
    const shoulder = s.at(elbow, -side * 0.57, 0.84, 1.33);
    const weight = gate(t, -0.202, -0.026) * loss;
    s.ribbon(
      fore,
      arch,
      shoulder,
      0.46 * gate(rise, 0.72, 1),
      0.52 + 0.48 * rise,
      hot ? FIRE : IRON,
      EDGE,
      0.562 * scale,
      2.48 * weight,
      s.count(6, 3),
      0.14,
      4
    );
    if (s.left) glint(s, edge, 0.36 * side, 0.95, 1.04, hot ? FIRE : IRON, weight);
    if (!s.low && s.left) {
      const a = s.at(fore, side * 0.52, 0.32, 0.63);
      s.ribbon(
        a,
        s.at(arch, side * 0.58, 0.44, 0.29),
        shoulder,
        0.26 + 0.39 * rise,
        0.66 + 0.18 * rise,
        IVORY,
        RUSH,
        0.283 * scale,
        1.69 * weight,
        4,
        0.22,
        3
      );
    }
  }
  // Pressure curling off the leading edge, between the wrist and
  // metacarpals. The outer tips can leave the game camera mid-sweep.
  for (let i = 0; i < s.count(3, 1) && s.left; i++) {
    const u = (t + 0.182 - i * 0.033) / 0.445;
    if (u <= 0 || u >= 1) continue;
    const side = index ? -1 : 1,
      p = s.mix(elbow, w.wrist, 0.5 + 0.18 * i);
    const q = s.at(w.knuckles[i], side * (0.58 + 0.42 * u), 0.58 + 0.41 * i, 1.36 * wave(u));
    const mid = s.at(w.wrist, side * 0.63, 1.29 + 0.56 * i, 2.41 * wave(u));
    s.ribbon(
      s.off(p, 0, 0.48),
      mid,
      q,
      gate(u, 0.44, 1),
      out(u * 1.53),
      hot ? IRON : i ? STEEL : IVORY,
      i ? RUSH : EDGE,
      0.33 * scale,
      wave(u) * (i ? 1.64 : 2.19),
      s.count(6, 2),
      0.19,
      i
    );
  }
  follow(s, c, key, hot ? IRON : IVORY, THREAD, 0.311 * scale, 1.37 * v, 0.18, 0.12, s.count(7, 2), 0, 7.71);
  const count = s.count(4, 2);
  for (let i = 0; i < count && s.left; i++) {
    const j = s.low ? i * 2 : i;
    const pin = w.knuckles[j],
      end = w.tips[j],
      tint = hot ? (j % 2 ? IRON : FIRE) : j % 2 ? STEEL : IVORY;
    const pressure = s.at(w.mids[j], 0, 0.21, -0.94 * v);
    s.bend(pin, pressure, end, tint, hot ? FLAME : THREAD, 0.26 * scale, v * 1.19, s.count(4, 1), 0.31, 0.28, j);
    if (!s.low && v > 0.54 && i % 2 === 0) shed(s, end, tint, "'", 2.16, 4.21, i + c.i, -11);
  }
}
function bite(s, c, d, heat, long) {
  const mouth = c.pose.tip,
    t = c.after,
    snout = d.rig.pt.snout;
  if (c.form) {
    const u = gate(c.u, 0.18, 0.91),
      p = d.rig.pt.neckBase ?? c.pose.spine;
    if (heat === 2) wick(s, p, mouth, u, IRON, 0.319, 1.28, 0.46, FLAME);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const side = s.at(mouth, i * 0.66, 0.24, -0.23);
      wick(s, side, mouth, gate(c.u, 0.39, 0.86), heat ? IRON : IVORY, 0.243, 1.17, 0.42, EDGE);
    }
  }
  const h = gate(t, -0.17, -0.027) * (1 - gate(t, 0.023, 0.209));
  if (h < 0.06) return;
  const pt = d.rig.pt,
    jaw = pt.jawTip,
    tone = heat ? IRON : IVORY;
  catchHide(d, snout, jaw, (long ? 1.94 : 1.53) * h, heat * 0.42, 2.12, h * 1.43, 1.66);
  // The two rows of teeth approach each other before the short kick
  // back from the snout. Scale runs with the opening, never a fixed X.
  const shut = gate(t, -0.09, 0.026),
    release = gate(t, 0.016, 0.188);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const above = s.at(snout, j * (1.11 - 0.39 * shut), 0.53, 0.27);
    const below = s.at(jaw, j * (1.04 - 0.36 * shut), 0.16, 0.19);
    const tooth = s
      .pt()
      .copy(mouth)
      .addScaledVector(pt.headFwd, 0.56 + 0.39 * shut);
    const pinch = s.at(tooth, j * (0.27 + 0.34 * release), 0.26 + 0.18 * release, 0.18);
    const y = s.at(s.mix(above, pinch, 0.51), j * 0.41, 0.32, 0.27);
    const z = s.at(s.mix(below, pinch, 0.61), j * 0.32, -0.23, 0.31);
    s.bend(above, y, pinch, tone, EDGE, 0.353, h * 2.38, s.count(3, 1), 0.35, 0.42, j);
    if (s.left) s.bend(below, z, pinch, heat ? FIRE : STEEL, SHINE, 0.323, h * 2.18, s.count(3, 1), 0.36, 0.47, j);
    if (s.left && t > -0.024) {
      const tip = s.at(pinch, j * (0.35 + 2.44 * release), 1.01 * release, 0.34 - 0.77 * release);
      s.line(tip, pinch, tone, CHIP, 0.224, h * 1.81, 0.294, h * 0.56, j);
    }
    const p = s.at(snout, 0.46 * j, 0.28, -0.11),
      q = s.at(mouth, 0.32 * j, -0.23, 0.41);
    if (s.left) s.line(p, q, heat ? IRON : IVORY, EDGE, 0.234, h * 1.21, 0.087, h * 0.56);
    if (s.left && long) s.line(p, s.at(p, j * 0.72, 0.34, -2.09 * h), heat ? FIRE : STEEL, RUSH, 0.196, h);
  }
  if (s.left) follow(s, c, 'tip', heat ? FIRE : STEEL, heat ? FLAME : THREAD, 0.34, h * 1.27, 0.146);
  if (t >= 0 && c.hasPin && s.left)
    spall(s, c.pin.tip, t, heat ? FIRE : IVORY, CHIP, s.count(long ? 14 : 9, 3), 8.74, 4.06, 2.24, 15, 0.34, 1.79);
}
function down(s, c, d, wing, hop, hot) {
  const t = c.after,
    p = c.pose;
  if (t > 0.91) return;
  if (t < 0) {
    if (wing) {
      for (let j = 0; j < 2 && s.left; j++) crest(s, c, d, j, true, hot);
    } else {
      const h = wave(gate(c.u, 0.11, 1));
      for (let i = 0; i < 2 && s.left; i++) {
        const part = i ? 'hand' : 'off',
          hind = i ? 'foot' : 'other',
          tone = hot ? IRON : STEEL;
        if (hop && c.u > 0.43) follow(s, c, hind, IVORY, THREAD, 0.291, h * 1.08, 0.19);
        else wick(s, d.rig.pt.legs[i].knee, p[hind], gate(c.u, 0.18, 0.83), tone, 0.241, 1.21);
        if (s.left) follow(s, c, part, tone, hot ? FLAME : EDGE, 0.36, h * 1.34, 0.17, 0.23, s.count(5, 2), 0, 6.82);
      }
    }
    return;
  }
  if (hop) return; // The event above also covers landing between two samples.
  if (c.hasPin) {
    const centre = s.flat(s.mix(c.pin.off, c.pin.hand, 0.5));
    quarry(s, centre, t, c.yaw2, 6.77, hot ? 2 : 1, 1.43, 52);
    catchHide(d, p.hand, p.off, tent(t / 0.41, 0.15) * 2.21, 0.91, 3.17, 1.81 * wave(t / 0.41), 3.17);
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const key = wing ? (j ? 'wing' : 'left') : j ? 'hand' : 'off';
    const a = s.flat(c.pin[key]),
      sign = j ? -1 : 1;
    s.face(c.yaw2 + sign * 0.79);
    if (wing && t < 0.19 && s.left) follow(s, c, key, IRON, RUSH, 0.31, 1.04 * (1 - t / 0.19), 0.206);
    splitGround(s, a, t / 0.71, wing ? 3.77 : 2.61, s.count(4, 1), hot ? IRON : DUSK, 1.03, j, 0.24, GRAIN, 0.75);
    if (s.left)
      spall(
        s,
        a,
        t,
        hot ? IRON : STEEL,
        CHIP,
        s.count(8, 2),
        wing ? 10.18 : 7.23,
        wing ? 6.14 : 4.21,
        1.12,
        18,
        0.58,
        1.21,
        j + 14
      );
  }
  if (t > 0.16 && s.left)
    flakes(s, s.flat(c.pin.spine), gate(t, 0.16, 0.86), IVORY, GRAIN, s.count(9, 3), 4.73, 0.93, 1.14, 0.84);
}
const temperatures = { pounce: 0, frenzy: 2, stormFlurry: 0, cinderFlurry: 2, wingRend: 1, skyHammer: 1 };
function sequence(s, c, d, e) {
  const b = c.beat,
    kind = c.act?.hits?.[b?.hit]?.spec?.kind;
  if (!b || !kind) return;
  const heat = temperatures[c.name],
    t = c.after;
  // A hop's endActive emits the landing on the very tick that the
  // bite begins. Test the real signal, even after the beat has changed.
  if (c.name === 'pounce') {
    const q = e.leaps.latest();
    if (q.live && q.located && q.move === c.name && q.age < 0.67 && c.act.hits[0].landed) {
      const age = q.age;
      quarry(s, s.flat(q.p), age, q.yaw, c.act.hits[0].spec.radius * 0.946, 0, 1.27, 28);
      if (s.left && age < 0.25) catchHide(d, c.pose.hand, c.pose.off, tent(age / 0.24, 0.23) * 1.5, 0.24, 2.35);
      if (!s.left) return;
    }
  }
  switch (kind) {
    case 'overhead':
    case 'claw':
      knuckles(s, c, d, b, heat, kind === 'overhead');
      // A separate ignition at the paw, then the barrage owns all live embers.
      if (c.name === 'cinderFlurry' && c.last && t > 0.09 && t < 0.76 && s.left)
        corona(s, c.pose[b.wi ? 'hand' : 'off'], (t - 0.09) / 0.67, FIRE, 1.46, 1.24);
      break;
    case 'wingSweep':
      crest(s, c, d, c.act?.hits?.[b.hit]?.wi ?? b.wi ?? 0, c.name === 'wingRend', heat === 2);
      break;
    case 'bite':
    case 'lungeBite':
      bite(s, c, d, heat, kind === 'lungeBite');
      break;
    case 'wingSlam':
      wingfall(s, c, d, e);
      break;
    case 'stomp':
    case 'hop':
      down(s, c, d, false, kind === 'hop', heat !== 0);
      break;
  }
}

function rush(s, c, d) {
  const a = c.act;
  if (!a) return;
  const t = a.t,
    u = a.k,
    p = c.pose;
  if (a.phase === 'windup') {
    const claw = a.pawSide ? 'hand' : 'off';
    const drag = fract(2 * sat((u - 0.12) / 0.7)),
      edge = d.rig.pt.arms[a.pawSide];
    if (edge && u > 0.12 && u < 0.82) {
      const rub = wave(gate(drag, 0.29, 0.99));
      catchHide(d, edge.toe, edge.wrist, 1.15 * rub, 0.71, 2.1);
      const src = s.flat(edge.toe);
      if (rub > 0.03) spall(s, src, drag * 0.25, IRON, GRAIN, s.count(9, 3), 8.2, 3.2, 2.6, 12, 0.32, 1.97, 21);
    }
    if (p[claw].y < 0.97) {
      follow(s, c, claw, IRON, CHIP, 0.271, 1.1 * wave(u), 0.15);
      if (s.left) footfall(s, p[claw], fract(t * 3.4) * 0.37, IRON, 1.24, a.pawSide ? 1 : -1, 0.91);
    }
    if (s.left) wick(s, p.spine, p.head, gate(u, 0.21, 0.91), IRON, 0.36, 1.24, 0.39, FLAME);
    return;
  }
  if (a.phase === 'active') {
    const force = gate(u, 0, 0.151) * (1 - gate(u, 0.89, 1));
    const pt = d.rig.pt;
    catchHide(d, pt.head, pt.neckBase, 1.56 * force, 0.54, 3.32, 0.94 * force, 3.03);
    for (let i = 0; i < s.count(3, 1) && s.left; i++)
      for (let sign = -1; sign <= 1 && s.left; sign += 2) {
        const seed = i + 3 * sign,
          k = 0.5 - 0.5 * cos(t * 15.61 + 1.84 * i + 0.39 * sign);
        const snout = s.at(pt.snout, sign * (0.47 + 0.34 * i), 1.25 - i * 0.31, 0.11);
        const elbow = s.at(pt.head, sign * (3.17 + 0.65 * i), 2.72 - i * 0.93 + 0.23 * k, -0.276);
        const tail = s.at(pt.neckBase, sign * (2.86 + 0.64 * i), 0.52 - 0.68 * i, -1.14 + sin(t * 12 + seed));
        const v = 0.61 + 0.36 * k;
        s.ribbon(
          snout,
          elbow,
          tail,
          0.29 * k,
          v,
          i === 1 ? IRON : IVORY,
          i === 0 ? EDGE : RUSH,
          0.383,
          force * (1.42 + 1.01 * wave(k)),
          s.count(5, 2),
          0.19,
          seed
        );
        if (!s.low && i < 2 && s.left) {
          const side = s.at(pt.arms[sign < 0 ? 1 : 0].toe, sign * 0.92, 0.39);
          const end = s.at(side, sign * (1.52 + 0.46 * k), 0.37 + 0.47 * k, -4.86 * force);
          const bow = s.at(side, sign * 1.46, 0.82 + 1.12 * k, -0.78);
          s.bend(side, bow, end, IRON, CHIP, 0.311, 2.13 * force, 2, 0.29, 0.17, seed);
        }
      }
    for (let j = 0; j < 2 && s.left; j++) {
      const part = j ? 'foot' : 'other',
        sign = j ? 1 : -1;
      const p0 = s.at(p.head, sign * 1.01, 0.37, 0.62),
        p1 = s.at(p0, sign * 1.13, 0.61, -4.12 * force);
      s.bend(p0, s.at(p0, sign * 0.84, 0.49, -0.73), p1, IVORY, RUSH, 0.324, 1.3 * force, s.count(4, 1));
      if (s.left) follow(s, c, part, IRON, CHIP, 0.391, 1.06 * force, 0.12, 0.39, 5, 0, 4.9);
      if (s.left && p[part].y < 0.74) {
        const back = s.at(p[part], 0, 0.34, -3.63 * force);
        s.line(p[part], back, DUSK, MIST, 0.481, force * 1.41);
        if (s.bits && force > 0.69) shed(s, p[part], IRON, ':', 2.13, 2.17, j + s.now * 13, -15);
      }
    }
    if (s.left) follow(s, c, 'tip', IRON, THREAD, 0.221, 0.95 * force, 0.11);
  } else if (t < 0.67) {
    const pt = d.rig.pt;
    catchHide(d, p.off, p.hand, tent(t / 0.61, 0.16) * 1.27, 0.82, 2.4);
    const hit = s.flat(s.mix(p.off, p.hand, 0.5));
    if (a.bonk) quarry(s, s.flat(pt.snout), t, c.yaw, 4.1, 1, 1.05, 58);
    else quarry(s, hit, t, c.yaw + PI, 4.5, 1, 0.61, 19);
    for (let i = 0; i < 2 && s.left; i++) {
      const toe = i ? p.hand : p.off,
        ground = s.flat(toe);
      s.line(ground, s.at(ground, 0, 0, -2.84), IRON, CHIP, 0.26, 1.18 * (1 - gate(t, 0.11, 0.63)));
      if (s.left) footfall(s, toe, t, IRON, 2.38, i ? 1 : -1, 1.32);
    }
  }
}
function challenge(s, c, d) {
  if (!c.act) return;
  const t = c.after,
    p = c.pose;
  if (t < 0) {
    const front = s.mix(d.rig.pt.neckBase, p.head, gate(c.u, 0.17, 0.96));
    catchHide(d, front, p.head, 1.23 * wave(c.u), 0.94, 2.68, 0.78 * c.u);
    whiteHeart(s, c, d, c.u, 0.86);
    return;
  }
  // Keep the three native pressure rings. A timed fringe over the
  // lips and a scatter from the toes supply the source of those rings.
  if (t < 1.44) {
    const amp = gate(t, 0, 0.09) * (1 - gate(t, 0.87, 1.43));
    const pulse = fract(t * 2.43);
    const g = amp * wave(pulse);
    catchHide(d, p.tip, p.head, 2.02 * g, 0.86, 2.65, 1.15 * g, 3.19);
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const lip = s.at(p.tip, side * 0.31, 0.18, 0.15);
      const sideburn = s.at(lip, side * (1.38 + 0.52 * pulse), 1.07, 1.94);
      const outer = s.at(lip, side * (2.71 + 0.41 * pulse), 0.27 + 0.63 * pulse, 1.21 + 2.12 * pulse);
      s.ribbon(
        lip,
        sideburn,
        outer,
        gate(pulse, 0.25, 1),
        out(1.22 * pulse),
        FIRE,
        FLAME,
        0.49,
        2.56 * g,
        s.count(5, 1),
        0.29,
        side
      );
      if (s.left) s.line(outer, s.at(outer, 0.22 * side, 0.71, -0.29), IRON, CHIP, 0.331, 2.11 * g);
    }
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const x = s.at(p.tip, 0.47 * side, 0.021),
        tip = s.at(x, side * (0.49 + pulse), 0.38 * pulse, 1.27 * pulse);
      const ctrl = s.at(x, side * 0.91, 0.14, 0.47);
      s.bend(x, ctrl, tip, IRON, FLAME, 0.434, 1.52 * amp * wave(pulse), s.count(5, 1));
      if (s.left) heelDust(s, side === 1 ? p.hand : p.off, t, IRON, 2.36, 1.22);
    }
    if (s.left && amp > 0.05)
      spall(s, p.tip, pulse * 0.41, FIRE, CHIP, s.count(12, 4), 6.41, 2.88, 1.12, 14, 0.37, amp * 1.21);
  }
  if (t > 0.63 && s.left)
    flakes(s, s.flat(p.spine), gate(t, 0.63, 1.72), IRON, GRAIN, s.count(13, 4), 4.06, 0.83, 0.52, 0.91);
}
function plunge(s, c, d) {
  const a = c.act;
  if (!a) return;
  const hot = c.name === 'diveBomb',
    t = a.t,
    v = a.k,
    p = c.pose,
    f = a.phase;
  if (f === 'windup') {
    for (let j = 0; j < 2 && s.left; j++) {
      const foot = j ? p.foot : p.other;
      wick(s, s.flat(foot), d.rig.pt.legs[j].knee, gate(v, 0.16, 0.81), hot ? IRON : STEEL, 0.28, 1.19, 0.61);
      if (v > 0.61 && s.left) footfall(s, foot, (v - 0.61) * 0.91, IRON, 1.39, j ? 1 : -1);
    }
    return;
  }
  if (f === 'recovery') {
    if (t > 1.13) return;
    const center = ok(a.target) ? s.flat(a.target) : s.flat(p.base);
    const tone = hot ? IRON : STEEL;
    const k = tent(t / 0.53, 0.13);
    catchHide(d, p.hand, p.off, 2.11 * k, hot ? 0.94 : 0.11, 3.43, 2.11 * k, 3.43);
    quarry(s, center, t, c.yaw, hot ? 6.86 : 6.2, hot ? 2 : 0, hot ? 1.81 : 1.49, 10);
    // The target already has an authoritative red boundary. Only
    // throw matter from its inside after touchdown.
    if (t < 0.63) {
      splitGround(s, center, t / 0.68, hot ? 5.19 : 4.61, s.count(7, 2), tone, 1.16, c.yaw, 0.19, GRAIN, 0.84);
      if (s.left) spall(s, center, t, tone, CHIP, s.count(16, 4), 10.21, 5.71, 3.12, 21, 0.59, 1.26);
    }
    if (t > 0.086 && s.left)
      flakes(
        s,
        center,
        (t - 0.086) / 1.04,
        hot ? FIRE : IVORY,
        hot ? FLAME : GRAIN,
        s.count(19, 4),
        5.61,
        0.88,
        1.73,
        1.13
      );
    if (hot && t > 0.37 && s.left) vapor(s, p, 1 - gate(t, 0.37, 1.11));
    return;
  }
  if (f === 'hover') {
    whiteHeart(s, c, d, 0.44 + 0.46 * v, 0.69);
    if (s.left) vapor(s, p, wave(v));
    return;
  }
  const drop = f === 'dive' || (f === 'air' && v > 0.53);
  if (f === 'air' || f === 'climb' || f === 'dive') {
    const force = drop ? gate(v, 0, 0.37) : 1 - gate(v, 0.22, 0.68);
    const pt = d.rig.pt;
    catchHide(
      d,
      drop ? p.hand : p.foot,
      drop ? p.off : p.other,
      force * 1.45,
      hot ? 0.94 : 0.13,
      3.51,
      force * 1.45,
      3.51
    );
    for (let j = 0; j < 2 && s.left; j++) {
      const side = j ? -1 : 1,
        foot = drop ? pt.arms[j].toe : pt.legs[j].toe;
      const part = drop ? pt.arms[j].elbow : pt.legs[j].knee;
      const width = drop ? 0.512 : 0.396;
      const core = hot ? FIRE : IVORY;
      const mid = s.at(part, side * 1.6, 0.84, 0.49);
      const b = s.at(part, side * (1.38 + 0.55 * sin(s.now * 11 + j)), drop ? 3.67 : -2.34, -2.71);
      const root = s.at(foot, side * 0.41, 0.56, 0.37);
      s.bend(root, mid, b, core, hot ? FLAME : RUSH, width, force * 2.17, s.count(5, 2), 0.18, 0.12, j);
      if (s.left) glint(s, foot, side * 0.83, 0.46, 0.24, hot ? IRON : IVORY, force);
    }
    for (let j = 0; j < 2 && s.left; j++) {
      const wing = j ? 'wing' : 'left',
        part = drop ? (j ? 'hand' : 'off') : j ? 'foot' : 'other';
      follow(
        s,
        c,
        part,
        hot ? FIRE : IVORY,
        hot ? FLAME : RUSH,
        drop ? 0.483 : 0.34,
        force * 1.37,
        0.19,
        0.27,
        s.count(6, 2),
        0,
        7.2
      );
      if (s.left)
        follow(s, c, wing, hot ? IRON : STEEL, THREAD, 0.283, force * 1.27, 0.22, 0.15, s.count(7, 2), 0, 7.2);
      if (drop && s.left) {
        const b = s.at(p[wing], j ? 0.61 : -0.61, 2.27 * force, -0.43);
        s.line(p[wing], b, hot ? IRON : STEEL, RUSH, 0.281, 1.31 * force);
      }
    }
    if (drop && s.left && hot) s.heat(p.tip, 0.79, force * 1.36, 'fire');
  }
}
function vapor(s, p, v) {
  if (v < 0.06) return;
  for (let j = 0; j < s.count(6, 2) && s.left; j++) {
    const rise = fract(j * 0.31 + s.now * 1.48);
    const a = spin(j),
      b = s.polar(p.tip, a, 0.7, 1.1 * rise);
    s.line(b, s.polar(b, a - 0.51, 0.39, 0.61 * rise), IRON, CHIP, 0.234, wave(rise) * v * 1.21);
  }
}
export const terrestrial = {
  pounce: sequence,
  frenzy: sequence,
  stormFlurry: sequence,
  cinderFlurry: sequence,
  wingRend: sequence,
  skyHammer: sequence,
  charge: rush,
  leap: plunge,
  diveBomb: plunge,
  roar: challenge,
};

export { knuckles, crest, bite };
