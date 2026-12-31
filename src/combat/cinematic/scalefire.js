// Four moments of the same fire. The rig supplies all world anchors and the
// existing crack / membrane shader receives the light. No decals, skeleton
// changes, charge-channel writes or additional draws. Each dragon tick
// restores the native values before the director paints this frame.
import { sin, cos, max, rand, out, gate, wave, spin, tent } from './pen.js';
import { FIRE, IRON, IVORY, SAINT, FLAME, SHINE, CHIP, MIST, GRAIN, DUSK } from './strokes.js';
import { wick, flakes, heelDust } from './ceremony.js';
import { shed, spall } from './motion.js';

function light(m, k, v) {
  const u = m[k]?.uniforms.uGlow;
  if (u && v > u.value) u.value = v;
}
function kindle(d, body, head, wing, radius, width = 2.21, white = false) {
  const gl = d.glb?.ready ? d.glb.look : null;
  if (gl) {
    const p = d.rig.pt,
      b = p.chestC,
      a = p.mouth;
    gl.uCinderChest.value.set(b.x, b.y, b.z, body);
    gl.uCinderSnout.value.set(a.x, a.y, a.z, head);
    gl.uCinderFold.value.set(radius, wing, width, white ? 2 : max(body, head, wing) > 0.001 ? 1 : 0);
    gl.uGlow.value = max(gl.uGlow.value, body * 1.77);
    return;
  }
  const m = d.model.mats;
  if (body > 0.04) {
    light(m, 'limbs', 1.8 * body);
    light(m, 'scales', 2.05 * body);
    light(m, 'belly', 2.3 * body);
    light(m, 'lava', 3.35 * body);
    light(m, 'spine', 2.2 * body);
  }
  if (head > 0.04) {
    light(m, 'neck', 2.09 * head);
    light(m, 'head', 1.85 * head);
    light(m, 'throat', 2.84 * head);
    light(m, 'maw', 2.65 * head);
    light(m, 'horn', 1.17 * head);
  }
  if (wing > 0.04) {
    light(m, 'membrane', 2.73 * wing);
    light(m, 'wingBone', 2.19 * wing);
  }
}

// A pulse travels over two articulated links. The second leg of each pulse
// eats the first, so the whole leading edge never reads as a rigid V.
function vein(s, a, b, c, u, tone, r, h) {
  if (!s.left || u <= 0 || u >= 1) return;
  const start = u / 0.62,
    end = (u - 0.38) / 0.62;
  // Each short crest rides the joint. Long stiff rods across a folded
  // membrane read as a line through the body at the side angles.
  for (let j = 0; j < 2 && s.left; j++) {
    const v = j ? end : start;
    if (v <= 0 || v >= 1) continue;
    const p = j ? b : a,
      q = j ? c : b,
      k = wave(v);
    const head = s.mix(p, q, gate(v, 0.04, 0.97));
    head.y += 0.13 + 0.22 * k;
    const tail = s.mix(p, q, gate(v, 0.18, 1));
    tail.y += 0.09;
    s.line(head, tail, tone, j ? SHINE : FLAME, r * 0.91, h * k, r * 0.41, h * 0.33 * k, j);
    if (!s.low && k > 0.3 && s.left) {
      const y = s.polar(head, 2.6 + spin(j) + 2.31 * v, 0.18 + 0.13 * k, 0.23 + 0.71 * k);
      s.line(head, y, FIRE, FLAME, r * 0.72, 1.65 * k, 0.09, 0.18 * k, j);
    }
  }
}
function flare(s, p, k, lift, tone, seed) {
  if (!s.left || k < 0.075) return;
  const th = spin(seed) + 0.61 * sin(s.now * 7.7 + seed);
  const q = s.polar(p, th, 0.27 * lift, lift * (0.82 + 0.16 * cos(seed + s.now * 12)));
  const b = s.polar(p, th + 1.91, 0.31 * lift, lift * 0.51);
  s.bend(p, b, q, tone, FLAME, 0.276 + 0.071 * lift, 2.08 * k, s.count(2, 1), 0.17, 0.105, seed);
}
// Run a hot edge from the fold to the outermost finger. Then stagger
// the veins across the exposed web, from the leading to trailing edge.
function web(s, pt, t, hot, reverse = false) {
  if (t <= 0 || t > 1.17) return;
  const tone = hot ? SAINT : IRON;
  for (let i = 0; i < 2 && s.left; i++) {
    const w = pt.wings[i],
      u = t - i * 0.033;
    if (reverse) vein(s, w.wrist, w.elbow, w.root, (u - 0.32) / 0.67, tone, 0.48, 2.64);
    else vein(s, w.root, w.elbow, w.wrist, u / 0.57, tone, 0.48, 2.64);
  }
  for (let j = 0; j < s.count(4, 2) && s.left; j++) {
    const f = s.low ? j * 2 : j;
    for (let i = 0; i < 2 && s.left; i++) {
      const w = pt.wings[i],
        v = (t - 0.033 * i - 0.071 * f - (reverse ? 0 : 0.292)) / 0.59;
      const wrist = w.wrist,
        knuckle = w.knuckles[f],
        tip = w.tips[f];
      if (v <= 0 || v >= 1) continue;
      if (reverse) vein(s, tip, knuckle, wrist, v, j ? FIRE : tone, 0.385, 2.33);
      else vein(s, wrist, knuckle, tip, v, j ? IRON : tone, 0.415, 2.52);
    }
  }
  for (let j = 0; j < s.count(4, 1) && s.left; j++) {
    for (let i = 0; i < 2 && s.left; i++) {
      const w = pt.wings[i],
        u = (t - 0.061 * i - 0.082 * j - (reverse ? 0.005 : 0.49)) / 0.44;
      if (u <= 0 || u >= 1) continue;
      const p = reverse ? w.knuckles[j] : s.mix(w.knuckles[j], w.tips[j], 0.43 + 0.36 * out(u));
      flare(s, p, wave(u), 0.8 + 0.68 * rand(j + 6), j ? FIRE : tone, j + 7 * i);
    }
  }
}
function whiskers(s, p, u, heat, tone, side, seed) {
  const k = wave(u) * heat;
  if (k < 0.06 || !s.left) return;
  const a = s.at(p, 0.51 * side, 0.115, 0.32),
    c = s.at(p, side * (0.83 + 0.5 * sin(seed + u * 3)), 0.22 + 0.91 * u, 1.19 + 1.44 * out(u));
  s.ribbon(p, a, c, 0.69 * gate(u, 0.43, 1), out(u * 1.38), tone, FLAME, 0.43, 2.31 * k, s.count(3, 1), 0.22, seed);
}
function collar(s, d, u, hot, down = false) {
  if (u <= 0 || u >= 1) return;
  const chain = d.glb?.body?.worn ? d.glb.body.fires.chain : d.rig.neck.p, // (the drawn neck's own joints: ?anatomy=wyrm)
    p = d.rig.pt;
  const m = chain.length - 1;
  for (let j = 0; j < s.count(7, 3) && s.left; j++) {
    const t = j / (s.low ? 2 : 6);
    const v = (u - (down ? 1 - t : t) * 0.53) / 0.47;
    if (v <= 0 || v >= 1) continue;
    const a = chain[Math.round(t * m)] ?? p.neckBase;
    const w = 1.47 - 0.83 * t;
    const q = s.at(a, (j % 2 ? 1 : -1) * w * 0.83, w * 0.64);
    flare(s, q, wave(v), 1.54 - 0.47 * t, hot && !(j % 2) ? IVORY : IRON, j * 2 + 11);
    if (s.left && !s.low) wick(s, s.at(a, 0, w), q, v, FIRE, 0.329, 1.98, 0.61, FLAME);
  }
}

export function molt(s, c, d, n, u, t) {
  const pt = d.rig.pt,
    hot = n === 3,
    tone = hot ? SAINT : IRON;
  if (t < 0) {
    const draw = gate(u, 0.03, 0.68),
      crown = gate(u, 0.39, 0.93);
    kindle(d, draw * (hot ? 1.13 : 0.91), crown, draw * (hot ? 0.94 : 0.39), 11.63 - 10.98 * gate(u, 0.08, 0.98));
    for (let i = 0; i < 2 && s.left; i++) {
      const hind = pt.legs[i],
        arm = pt.arms[i],
        k = u - 0.034 * i;
      vein(s, hind.toe, hind.ankle, hind.knee, k / 0.5, FIRE, 0.43, 2.68);
      vein(s, arm.toe, arm.wrist, arm.elbow, (k - 0.21) / 0.49, tone, 0.43, 2.75);
      wick(s, arm.elbow, arm.shoulder, (k - 0.53) / 0.36, FIRE, 0.44, 2.34, 0.53, FLAME);
    }
    collar(s, d, (u - 0.316) / 0.732, hot);
    for (let i = 0; i < 2 && s.left; i++) {
      const w = pt.wings[i];
      if (hot) vein(s, w.knuckles[0], w.wrist, w.elbow, (u - 0.075 - i * 0.047) / 0.87, IRON, 0.385, 2.52);
      flare(s, pt.nostrils[i], wave(gate(u, 0.667, 1)), 1.34, FIRE, i);
    }
    return;
  }
  const blast = 1 - gate(t, 0.046, 0.51),
    burst = wave(gate(t, 0.01, 1.49));
  const bloom = hot ? 1 - gate(t, 0.62, 1.47) : burst * 0.68;
  kindle(
    d,
    (hot ? 1.3 : 1.08) * (1 - gate(t, 0.17, 1.1)),
    blast * 1.32,
    bloom * (hot ? 1.41 : 0.87),
    0.23 + 13.6 * gate(t, 0.02, hot ? 1.18 : 1.52),
    hot ? 2.47 : 1.78,
    hot
  );
  for (let i = 0; i < 2 && s.left; i++) {
    const a = pt.arms[i],
      k = tent(t / 0.51, 0.19);
    if (k > 0) flare(s, a.toe, k, hot ? 2.61 : 1.92, tone, i + 1);
    whiskers(s, pt.mouth, (t - 0.02 * i) / 0.46, 1, tone, i ? 1 : -1, i);
  }
  if (hot) {
    // One white compression at the sternum, then the shoulders throw
    // off curling red rags. Leave the impact ring and the face open.
    for (let i = 0; i < 2 && s.left; i++) {
      const side = i ? -1 : 1,
        wing = pt.wings[i],
        arm = pt.arms[i];
      const k = tent(t / 0.59, 0.24);
      if (k <= 0) continue;
      const base = s.at(arm.shoulder, 0.76 * side, 1.26, -0.43);
      const tip = s.at(s.mix(wing.root, wing.elbow, 0.44), 0.27 * side, 1 + 1.36 * k, -0.84);
      const control = s.at(base, 1.41 * side, 1.86, -1.45);
      s.ribbon(
        base,
        control,
        tip,
        gate(t, 0.09, 0.59),
        out(t * 3.71),
        IVORY,
        FLAME,
        0.63,
        k * 2.75,
        s.count(4, 1),
        0.35,
        i
      );
      if (s.left && t < 0.34) s.dot(base, FIRE, 0.81, 1.96 * k, FLAME, i);
      if (s.bits && t < 0.33) shed(s, base, IRON, "'", 1.85, 2.95, spin(i) + t * 19, -5.25);
    }
    web(s, pt, t / 1.22, true);
    if (t > 0.48) collar(s, d, (t - 0.48) / 0.91, true, true);
  } else {
    // The forefeet throw fire around the shoulder. It races *backwards*
    // along the two flanks, shedding a little line of coals at the hips.
    for (let i = 0; i < 2 && s.left; i++) {
      const arm = pt.arms[i],
        leg = pt.legs[i],
        side = i ? -1 : 1;
      const a = s.at(arm.shoulder, 0.47 * side, 0.23);
      const k = (t - 0.031 * i) / 0.95;
      vein(s, arm.toe, a, leg.hip, k, IRON, 0.58, 2.63);
      const b = s.at(leg.hip, 0.67 * side, 0.48);
      for (let j = 0; j < s.count(5, 1) && s.left; j++) {
        const v = (k - 0.17 - j * 0.107) / 0.52;
        if (v <= 0 || v >= 1) continue;
        const p = s.mix(a, b, 0.236 * j);
        flare(s, p, wave(v), 1.05 + 0.89 * rand(j), j % 2 ? FIRE : IRON, j + i * 11);
        if (s.bits && v < 0.17) shed(s, p, IRON, "'", 2.1, 3.46, spin(i * 4 + j), -5.3);
      }
    }
    web(s, pt, (t - 0.28) / 1.08, false);
  }
  for (let i = 0; i < 2 && s.left; i++) heelDust(s, pt.arms[i].toe, t, IRON, 2.49, 1.69);
  if (s.left)
    flakes(
      s,
      s.flat(pt.chestC),
      t / 1.57,
      hot ? IVORY : FIRE,
      GRAIN,
      s.count(19, 4),
      hot ? 4.66 : 3.58,
      0.82,
      hot ? 3.41 : 2.22,
      1.52,
      false,
      5
    );
}

export function rouse(s, d, t) {
  const p = d.rig.pt,
    r = t - 2.3;
  const snort = wave(gate(t, 0.19, 0.8)),
    breath = wave(gate(t, 0.76, 2.92));
  const roar = gate(t, 1.72, 2.31) * (1 - gate(t, 2.56, 3.66));
  kindle(
    d,
    0.83 * breath + 0.4 * roar,
    0.85 * snort + 1.17 * roar,
    0.92 * wave(gate(t, 0.82, 2.54)),
    0.15 + 12.71 * gate(t, 0.89, 2.42)
  );
  for (let i = 0; i < 2 && s.left; i++) {
    const nose = p.nostrils[i],
      v = (t - 0.21 - i * 0.026) / 0.49;
    if (v > 0 && v < 1) {
      const b = s
        .pt()
        .copy(nose)
        .addScaledVector(p.headFwd, 0.47 + 1.05 * out(v));
      const aim = s.at(b, (i ? -1 : 1) * 0.43, -0.53 + wave(v) * 0.12);
      s.line(nose, aim, IRON, FLAME, 0.38, snort * 2.17, 0.16, snort * 0.46);
      flare(s, aim, wave(v), 0.86, FIRE, 4 + i);
    }
  }
  collar(s, d, (t - 0.87) / 1.62, false);
  web(s, p, (t - 1.02) / 1.23, false);
  if (r < 0 || r > 1.38) return;
  // Two billows with a dark gap. The open jaw exhales sparks, never
  // growing into the long cone that telegraphs the damaging breath.
  for (let i = 0; i < 2 && s.left; i++) {
    const side = i ? -1 : 1;
    const v = (r - 0.038 * i) / 0.93;
    if (v <= 0 || v >= 1) continue;
    const a = s.pt().copy(p.jawTip).addScaledVector(p.headFwd, 0.39);
    const b = s.at(a, side * (0.57 + 0.82 * out(v)), 0.09 + 1.06 * v, 1.22 + 1.38 * out(v));
    const m = s.at(a, side * 1.31, -0.63, 0.85);
    s.ribbon(a, m, b, gate(v, 0.41, 1), out(v * 1.44), FIRE, FLAME, 0.52, 2.49 * wave(v), s.count(4, 2), 0.21, i);
    if (s.left) flare(s, b, wave(v), 1.56, IRON, i);
  }
  for (let j = 0; j < s.count(6, 2) && s.left; j++) {
    const v = (r - j * 0.133) / (0.48 + 0.125 * rand(j));
    whiskers(s, p.mouth, v, 1 - j * 0.067, j % 3 ? FIRE : IRON, j % 2 ? 1 : -1, j + 3);
    if (s.bits && v > 0 && v < 0.37) shed(s, p.mouth, IRON, '*', 1.17, 3.46, s.now * 8 + j, -5);
  }
  for (let i = 0; i < 2 && s.left; i++) {
    const w = p.wings[i];
    flare(s, w.wrist, wave(gate(r, 0, 0.771)), 1.31, FIRE, i);
    heelDust(s, p.arms[i].toe, r + 0.073, IRON, 1.83, 1.28);
  }
  flakes(s, p.mouth, r / 1.21, FIRE, GRAIN, s.count(12, 3), 2.24, 0.64, 1.23, 1.29);
  flakes(s, s.flat(p.chest), r / 1.36, DUSK, CHIP, s.count(8, 3), 5.46, 1.12, 1.32, 1.43);
}

// The last breath dies twice. On the first fall the fire runs inwards,
// crossing the carpal fold. The last heave pulls it from the snout back
// to the ribs. Each coal released from the fading body cools independently.
export function cinders(s, a, d, q, age, f) {
  const m = d.brain?.action ?? d.move;
  const t = m?.name === 'death' ? (m.phase === 'dissolve' ? 2.5 : 0) + m.t : age;
  const pt = d.rig.pt,
    b = pt.chestC,
    land = t - 1.1,
    jaw = t - 1.22;
  const fade = 1 - gate(t, 0.32, 1.31),
    sigh = wave(gate(t, 1.63, 2.94));
  const pulse = wave(gate(t, 1.92, 3.29));
  kindle(
    d,
    0.92 * fade + 0.84 * pulse,
    fade + 0.74 * sigh,
    1.19 * fade + 0.91 * pulse + 0.77 * wave(land / 0.59),
    land < 0
      ? 12.88 - 12.74 * gate(t, 0.02, 1.1)
      : land < 0.59
        ? 6.65 * out(land / 0.59)
        : 0.23 + 10.1 * gate(t, 2.07, 3.53)
  );
  if (land < 0) {
    const k = gate(t, 0.009, 0.32) * (1 - gate(t, 0.59, 1.1));
    for (let i = 0; i < 2 && s.left; i++) {
      const src = s.mix(pt.jawTip, pt.mouth, 0.67);
      const tip = s
        .pt()
        .copy(src)
        .addScaledVector(pt.headFwd, (1.74 + 0.48 * i) * k);
      const elbow = s.at(s.mix(src, tip, 0.46), 0.36 * (i ? 1 : -1), 0.29);
      tip.y += 0.32 * k + 0.29 * sin(t * 17 + i);
      s.bend(src, elbow, tip, i ? IRON : FIRE, FLAME, i ? 0.36 : 0.66, 2.42 * k, s.count(3, 1), 0.24, 0.24, i);
    }
    web(s, pt, t / 1.01, false, true);
    collar(s, d, (t - 0.135) / 0.91, false, true);
  } else if (t < 3.14) {
    // The impact is occluded under the body. Squash the discharge out
    // sideways from the actual keel, then skip grit past the chin.
    for (let j = 0; j < s.count(10, 4) && s.left; j++) {
      const v = j >> 1,
        side = j % 2 ? -1 : 1;
      const pause = v % 2 ? 0.12 : 0;
      const u = (land - pause - 0.043 * rand(j + 6)) / 0.78;
      if (u <= 0 || u >= 1) continue;
      const src = pause ? pt.mouth : b,
        reach = pause ? 4.81 : 6.17;
      const far = side * reach * (0.87 + 0.26 * rand(j));
      const face = pause ? 1.89 : (rand(j + 17) - 0.5) * 5.6;
      const h = wave(u) * (1.64 + 1.39 * rand(j + 15));
      const q = s.flat(src, far * out(u), 0.089 + h, face * out(u));
      const a = s.flat(src, far * out(u * 0.64), 0.111 + h * 0.71, face * out(u * 0.64));
      const k = tent(u, 0.28);
      s.line(q, a, v % 2 ? IRON : FIRE, v % 3 ? SHINE : FLAME, 0.394, 2.74 * k, 0.181, 1.17 * k, j);
      if (s.bits && u > 0.19 && u < 0.28) shed(s, q, IRON, "'", 2.36, 2.17, spin(j), -6.47);
    }
    if (jaw >= 0 && jaw < 0.92) {
      const start = s.flat(pt.head);
      spall(s, start, jaw, IRON, CHIP, s.count(9, 2), 7.55, 4.7, 2.17, 15, 0.81, 1.85);
      heelDust(s, start, jaw, IRON, 3.27, 1.63);
    }
    // Grounded splashes at each loaded wrist instead of a ring centred
    // in mid-air. The two hits use the native thud and chin times.
    for (let i = 0; i < 2 && s.left; i++)
      spall(s, s.flat(pt.arms[i].wrist), land, FIRE, GRAIN, s.count(6, 2), 8.27, 3.94, 2.76, 13, 0.76, 1.99, 7 + i * 9);
    collar(s, d, (t - 1.66) / 1.23, false, true);
    if (sigh > 0.02) {
      for (let i = 0; i < 2 && s.left; i++) {
        const v = s.mix(pt.arms[i].shoulder, pt.wings[i].root, 0.72);
        flare(s, s.off(v, 0, 0.63), sigh, 1.2 + 0.51 * sigh, i ? IRON : FIRE, i + 4);
        if (s.left) wick(s, pt.wings[i].wrist, v, (t - 1.88 - 0.14 * i) / 0.93, IRON, 0.46, 1.74, 0.33, FLAME);
      }
    }
    flakes(s, s.flat(b), land / 1.45, DUSK, MIST, s.count(12, 3), 6.16, 2.31, 1.49, 1.5);
  }
  if (f <= 0 || f >= 0.97) return;
  const n = s.count(22, 6);
  for (let j = 0; j < n && s.left; j++) {
    // Alternating near and far. Both sides, including the silhouette on
    // low. Free the longest sparks early, then let the last two drift up.
    const side = j % 2,
      w = pt.wings[side],
      seed = rand(j + 7);
    const u = (f - 0.49 * seed) / (0.45 + 0.18 * (1 - seed));
    if (u <= 0 || u >= 1) continue;
    const p =
      j % 6 < 2 ? s.mix(b, pt.head, 0.83 * rand(j * 4)) : s.mix(w.root, w.knuckles[j % 4], 0.11 + 0.73 * rand(j + 27));
    const theta = spin(j) + 3.41 * u;
    const reach = (0.35 + 1.61 * seed) * out(u);
    const height = 0.26 + (4.15 + 2.35 * rand(41 + j)) * u;
    const a0 = s.polar(p, theta, reach, height),
      tail = s.polar(p, theta - 0.31, reach * 0.914, height - 0.76 + 0.48 * u);
    const k = wave(u) * (1 - gate(f, 0.71, 0.971));
    s.line(a0, tail, j % 3 ? IRON : IVORY, j % 4 ? GRAIN : SHINE, 0.287 + 0.16 * (1 - u), 2.53 * k, 0.129, k * 0.69, j);
    if (!s.low && j % 3 === 0 && s.left) s.dot(a0, FIRE, 0.41, 1.09 * k, FLAME, j);
    if (s.bits && u < 0.139) shed(s, a0, IRON, "'", 0.84, 1.53, theta, -0.36);
  }
}
