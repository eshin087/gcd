import { TUNING } from './tuning.js';
import { HANDS } from './hands.js';
import { chin, chest, hips, toward, long, SET, STEP, LUNGE, WIDE, HORSE, WAIT, mark, handOf, pose, still, between, stretch, legR, legL, signed, homeward, rise, blow } from './drawnFrame.js';
import { PUNCH, HIP_L, OVERHEAD, heel, home } from './drawnBlows.js';

// WHAT TIAN LEI THROWS, CALLS DOWN AND HOLDS LIT, AS HE IS DRAWN (drawnFrame.js says how a key is written); his stances, his
// ascensions, the floor he tears up.
//
//   a blast, a beam   the light gathers in a palm turned up beside the ribs, the other hand open at the hero; the palm goes out flat,
//                     bent back at the wrist, and stays there as long as there is light in it, the shove of it in his body
//   a bolt            the hand by his ear, flung out, the fingers down the line
//   in the air        he crouches and springs before he flies, one knee up and the other leg long under him, and lands on both
//   what he calls     he calls it: a hand for each

const S = TUNING.shots, HIP_R = { R: chest(-0.23, -0.24, 0.0), Rp: [-0.5, -0.1, -1], hr: HANDS.cup };
const SIGHT = { L: chin(0.05, -0.13, 0.49), Lp: [0.45, -1, -0.05], hl: HANDS.palm }, SIGHT_R = { R: chin(-0.05, -0.13, 0.49), Rp: [-0.45, -1, -0.05], hr: HANDS.palm };
const PLANT = { lF: [0.2, 0.5], rF: [-0.25, -0.42], lFy: 0.05, rFy: -0.45 };

// ---------------------------------------------------------------- a palm, both, a bolt
/** The left palm off the same lead foot, thrown like the jab. */
function leftPalm(c, { load = HANDS.load, stay = 0.12, back = 0.34 } = {}) {
  const G = heel(mark(c, 'hand', 1)), hit = stretch({ yaw: -0.62, hip: -0.16, spY: -0.3, spX: 0.08, pitch: 0.1, bY: -0.17, ...LUNGE }, 1, G, 158);
  // (out of a palm his front foot is still far out: he winds up over the two of them, not back off it)
  const on = c.b4?.def.ki ? 0.12 : 0;
  const drawn = { yaw: 0.18, hip: 0.06, spY: 0.12, bY: -0.19, bZ: on - 0.07, pitch: 0.05, L: chest(0.29, -0.11, 0.02), Lp: [0.5, -0.2, -1], hl: load, ...SIGHT_R, ...SET };
  return blow(c, {
    held: c.held ? drawn : null, coil: { ...drawn, yaw: 0.26, bZ: on - 0.09 }, kh: 0.62, kc: 0.42,
    via: { L: toward(chest(0.25, -0.05, 0.13), G, 0.42), Lp: [0.6, -0.8, -0.6], hl: load, R: chest(-0.2, -0.05, 0.24), Rp: [-0.6, -0.8, -0.5], hr: HANDS.fist },
    hit: { ...hit, L: G, Lp: [0.5, -1, -0.1], hl: HANDS.palm, ...HIP_R },
    after: { L: long(G, 0.012), bZ: hit.bZ + 0.015 }, stay, back, home: home(c),
  });
}
const palm = (c, o = {}) => PUNCH.palm(c, { load: HANDS.lift, stay: 0.16, back: 0.38, ...o });

/** The bolt: the hand by his ear, then the arm flung out and left there, two fingers down the line. */
function bolt(c) {
  const left = c.b.def.part === 'fistL', s = left ? 1 : -1, X = mark(c, 'hand', s), W = long(X, 0.02), arm = (R, Rp, h) => (left ? { L: R, Lp: Rp, hl: h } : { R, Rp, hr: h });
  const E = [s, 0.1, -0.45], ear = chin(s * 0.23, 0.14, 0.05), rest = left ? c.w.r : c.w.l, aim = left ? SIGHT_R : SIGHT;
  const hit = stretch({ yaw: left ? -0.62 : 0.34, hip: left ? -0.14 : 0.16, spY: left ? -0.3 : 0.3, spX: 0.05, pitch: 0.06, bY: -0.12, ...STEP, rFy: left ? -0.5 : -0.25 }, s, W, 161);
  const up = { yaw: left ? 0.12 : -0.56, hip: left ? 0.04 : -0.1, spY: left ? 0.12 : -0.12, bY: -0.14, bZ: -0.07, pitch: 0, spX: -0.06, ...arm(ear, E, HANDS.point), ...aim, ...SET };
  const tight = { ...up, bZ: -0.09, bY: -0.16, spX: -0.1, yaw: up.yaw * 1.12, ...arm(chin(s * 0.25, 0.17, 0.0), E, HANDS.point) };
  const keys = blow(c, {
    held: c.held ? up : null, coil: tight, kh: 0.62, kc: 0.45,
    via: { ...arm(toward(chin(s * 0.2, 0.08, 0.2), W, 0.4), [s, -0.4, -0.2], HANDS.point), ...rest },
    hit: { ...hit, ...arm(W, [s * 0.4, -1, -0.1], HANDS.point), ...rest },
    after: { ...arm(long(W, 0.012), [s * 0.4, -1, -0.1], HANDS.point), bZ: hit.bZ + 0.015 }, stay: 0.15, back: 0.36, home: home(c),
  });
  if (!c.b.def.travel) return keys;
  // (a counter: off the floor at once, back out of reach, down on the rear leg with the hand already up)
  const t = c.T.start, air = { yaw: -0.3, pitch: 0.1, spX: 0.06, ...arm(chest(-0.28, 0.12, 0.16), E, HANDS.point), ...aim };
  return [
    [t + 0.04, pose({ ...air, bY: -0.06, Ra: [-0.17, 0.12, -0.24], Rk: [-0.2, 0, 1], La: [0.17, 0.1, 0.22], Lk: [0.2, 0, 1], flat: 0.2 })],
    [t + 0.12, pose({ ...air, bY: -0.02, Ra: [-0.18, 0.12, -0.3], Rk: [-0.2, 0, 1], La: [0.18, 0.24, 0.26], Lk: [0.2, 0.2, 1], flat: 0.2 })],
    [t + 0.21, pose({ ...up, bY: -0.24, bZ: -0.13, pitch: 0.12, rF: [-0.2, -0.36], lF: [0.18, 0.28] })],
    ...rise([[t, 0], [t + 0.05, 0.1], [t + 0.1, 0.16], [t + 0.15, 0.1], [t + 0.2, 0]]), ...keys.filter(([s0]) => s0 > t + 0.25),
  ];
}

/** Golden Rain: on two planted feet, a palm out every sixteen hundredths, the other drawn back for its turn; the hips go with them. */
function rain(c) {
  const T = c.T, n = S.rain.count, gap = S.rain.dur / n, base = { bY: -0.2, pitch: 0.1, spX: 0.07, ...PLANT };
  const back = (s) => (s < 0 ? { R: chest(-0.27, -0.08, 0.06), Rp: [-0.5, -0.3, -1], hr: HANDS.load } : { L: chest(0.27, -0.08, 0.06), Lp: [0.5, -0.3, -1], hl: HANDS.load });
  const out = (s, G) => (s < 0 ? { R: G, Rp: [-0.5, -1, -0.1], hr: HANDS.palm } : { L: G, Lp: [0.5, -1, -0.1], hl: HANDS.palm });
  const at = [], turn = (s) => ({ yaw: s < 0 ? 0.22 : -0.3, hip: s < 0 ? 0.1 : -0.1, spY: s < 0 ? 0.3 : -0.3 });
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, G = heel(mark(c, 'hand', s, i * gap));
    at.push({ s, k: stretch({ ...base, ...turn(s), ...out(s, G), ...back(-s) }, s, G, 156) });
  }
  const mid = at.reduce((a, x) => a + x.k.bZ, 0) / n; // (one place for his hips: they turn, they do not run to and fro)
  const drawn = pose({ ...base, yaw: -0.46, hip: -0.1, spY: -0.16, bZ: mid - 0.12, ...back(-1), R: chest(-0.29, -0.1, 0.01), ...SIGHT, ...SET });
  const keys = [
    [T.at(0.34), pose({ ...base, yaw: -0.2, bY: -0.16, bZ: mid - 0.1, ...back(-1), ...back(1), ...SET })],
    [T.go, drawn], [T.go * 0.5, { ...between(drawn, pose(at[0].k), 0.6, 0.45), R: toward(chest(-0.25, -0.05, 0.12), at[0].k.R, 0.45), Rp: [-0.6, -0.8, -0.5], hr: HANDS.load }],
  ];
  at.forEach(({ s, k }, i) => keys.push([i * gap, pose({ ...k, bZ: mid, bY: base.bY - (i % 4 === 0 ? 0.015 : 0) })], ...(i < n - 1 ? [[(i + 0.5) * gap, { bY: base.bY + 0.012 }]] : [])));
  keys.push([(n - 1) * gap + 0.12, pose({ ...at[n - 1].k, bZ: mid + 0.01 })], ...homeward(c, n * gap + 0.12, home(c)));
  return keys;
}

/** The disc: wound across him flat on the hand, flung out back-handed; and the hand up again for it coming home. */
function wheel(c) {
  const X = mark(c, 'hand', -1);
  const wound = { yaw: 0.56, hip: 0.12, spY: 0.34, bY: -0.17, bZ: -0.03, pitch: 0.05, R: chest(0.15, 0.06, 0.25), Rp: [-0.6, 0, 1], hr: HANDS.point, L: chest(0.22, -0.2, 0.1), Lp: [0.6, -0.4, -1], hl: HANDS.loose, ...SET, rFy: -0.4 };
  return blow(c, {
    held: wound, coil: { ...wound, yaw: 0.72, bY: -0.21, bZ: -0.05, R: chest(0.18, 0.05, 0.23) }, kh: 0.7, kc: 0.5,
    via: { R: chest(-0.14, 0.08, 0.46), Rp: [-1, -0.2, 0.4], hr: HANDS.point, L: chest(0.27, -0.12, 0.14), Lp: [0.7, -0.4, -0.8], hl: HANDS.palm },
    hit: { yaw: -0.4, hip: -0.12, spY: -0.22, spX: 0.02, pitch: 0.04, bX: 0.02, bY: -0.15, bZ: 0.07, R: X, Rp: [-0.4, -1, -0.2], hr: HANDS.point, L: chest(0.32, 0.0, 0.2), Lp: [0.8, -0.8, -0.2], hl: HANDS.palm, ...STEP },
    after: { yaw: -0.52, R: [X[0] + 0.01, X[1] - 0.04, X[2] - 0.17] }, stay: 0.12, back: 9, home: null,
  });
}
/** … home through the hero to that hand. */
function wheelHome(old) {
  const at = (k) => handOf(k, -1), C = at(old[1][1]), up = { yaw: -0.36, hip: -0.05, spY: -0.06, bY: -0.1, bZ: 0.02, L: chest(0.24, -0.1, 0.24), Lp: [0.6, -1, -0.2], hl: HANDS.palm, ...SET };
  // (caught at the end of a long arm, his side turned to it and his weight behind him, not beside his ear)
  const c1 = { ...stretch({ ...up, yaw: -0.52, spY: -0.14, bZ: 0 }, -1, C, 146, -0.24, 0.04), R: C, Rp: [-1, -0.7, 0], hr: HANDS.high, look: [0.1, 1.6, 3] };
  return [
    [0.14, still({ ...up, yaw: -0.5, bY: -0.13, bZ: 0.05, R: [-0.52, 1.07, 0.02], Rp: [-0.7, -0.6, -0.6], hr: HANDS.point, look: [0.4, 1.4, 5], ...STEP })],
    [0.32, still({ ...up, yaw: -0.4, R: [-0.42, 1.0, 0.14], Rp: [-0.9, -0.6, -0.6], hr: HANDS.easy, look: [0.5, 1.5, 5] })],
    [0.5, still(c1)], [0.7, still({ ...c1, bY: -0.12 })],
    [0.88, still({ ...c1, bY: -0.14, bZ: c1.bZ - 0.03, yaw: -0.6, R: [C[0] - 0.02, C[1] - 0.02, C[2] - 0.07] })], // (it is there: the arm gives)
    [1, still({ ...up, bY: -0.11, yaw: -0.4, R: chest(-0.34, 0.0, 0.26), Rp: [-1, -0.6, -0.2], hr: HANDS.easy, look: [0, 1.4, 4] })],
  ];
}

// ---------------------------------------------------------------- off the floor
/** How he hangs: one knee up, the other leg long and a little behind; `k` how far the knee is up. */
const HANG = (k = 1) => ({ flat: 0.12, ...legR([-0.16, -0.75 + 0.55 * k, 1], [0, -1, -0.45]), ...legL([0.14, -1, 0.16], [0.02, -0.9, -0.42]) });
const LOW_LAND = { bY: -0.42, bZ: 0.0, pitch: 0.34, spX: 0.24, R: chest(-0.36, -0.3, 0.2), Rp: [-1, -0.2, -0.4], hr: HANDS.easy, L: chest(0.36, -0.28, 0.22), Lp: [1, -0.2, -0.4], hl: HANDS.easy, ...WIDE };
/** Down out of the air on both legs, and up out of it. */
const landed = () => [[0.13, still(LOW_LAND)], [0.3, still({ ...LOW_LAND, bY: -0.38, pitch: 0.28, spX: 0.18 })], [0.62, still({ bY: -0.14, pitch: 0.06, yaw: -0.2, R: chest(-0.3, -0.16, 0.2), Rp: [-0.9, -0.5, -0.5], hr: HANDS.easy, L: chest(0.28, -0.12, 0.26), Lp: [0.9, -0.5, -0.4], hl: HANDS.easy, ...SET })]];
/** The crouch and the spring before he flies: his keys, and how high he is drawn (`to`: the fight's height from `when` on). */
function spring(c, T0, high, arms = {}) {
  const down = { bY: -0.27, bZ: 0.02, pitch: 0.26, spX: 0.16, yaw: -0.12, R: hips(-0.32, 0.04, -0.16), Rp: [-0.6, 0, -1], hr: HANDS.easy, L: hips(0.32, 0.04, -0.14), Lp: [0.6, 0, -1], hl: HANDS.easy, look: [0, 1.5, 1.9], ...WIDE };
  return [
    [T0 + 0.1, pose(down)], [T0 + 0.135, pose({ ...down, bY: -0.29, rFy: -0.45 })],
    [T0 + 0.215, pose({ bY: -0.0, pitch: 0.02, spX: -0.06, R: chest(-0.34, 0.2, 0.22), Rp: [-1, -0.6, 0], hr: HANDS.easy, L: chest(0.34, 0.22, 0.24), Lp: [1, -0.6, 0], hl: HANDS.easy, flat: 0.1, Ra: [-0.14, 0.0, -0.08], Rk: [-0.1, 0, 1], La: [0.14, 0.0, 0.02], Lk: [0.1, 0, 1], ...arms })],
    ...rise([[T0, 0], [T0 + 0.14, 0], ...high]),
  ];
}

/** Heaven's Volley: up four metres, the arms out over the ring, and a hand brought down for each strike he calls; then the dive. */
function calls(c) {
  const T = c.T, n = S.volley.count, gap = S.volley.gap, H = S.volley.rise, far = [0, -1.9, 6.4], sky = { bY: -0.05, pitch: 0.03, spX: -0.04, look: far };
  const up = (s, k = 0) => (s < 0 ? { R: chest(-0.34 - k * 0.06, 0.62 - k * 0.05, 0.12), Rp: [-1, 0.1, -0.1], hr: HANDS.sky } : { L: chest(0.34 + k * 0.06, 0.62 - k * 0.05, 0.12), Lp: [1, 0.1, -0.1], hl: HANDS.sky });
  const wide = pose({ ...sky, ...HANG(1), ...up(-1), ...up(1) }), t0 = T.start;
  const keys = [...spring(c, t0, [[t0 + 0.24, 0.42], [t0 + 0.33, 0.98], [t0 + 0.45, 1.6], [t0 + 0.6, 2.42], [t0 + 0.74, 3.28], [0, H], [0.1, H]]), [t0 + 0.5, pose({ ...sky, ...HANG(1.15), ...up(-1, 1), ...up(1, 1), spX: 0 })], [T.at(0.86), wide]];
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, t = i * gap, down = s < 0 ? { R: chest(-0.12, -0.2, 0.46), Rp: [-0.8, -0.6, -0.3], hr: HANDS.press } : { L: chest(0.12, -0.2, 0.46), Lp: [0.8, -0.6, -0.3], hl: HANDS.press };
    keys.push([t - 0.12, pose({ ...sky, ...HANG(1), ...up(-1, s < 0 ? -0.6 : 0), ...up(1, s > 0 ? -0.6 : 0), spX: 0.04, spY: s * 0.1, bY: -0.04 })]);
    keys.push([t, pose({ ...sky, ...HANG(0.75), ...up(-s), ...down, spX: 0.16, pitch: 0.12, spY: -s * 0.24, bY: -0.08 })]);
  }
  return keys;
}
function dive(c) {
  const T = c.T, H = S.volley.rise, hit = PUNCH.hammer(c, { down: true });
  // (drawn like a bow at the top: the fists high, his heels up behind him, his eyes down on the hero; then he folds over the blow as he falls)
  const arch = { bY: -0.03, pitch: 0.08, spX: 0.06, look: [0, -2.6, 4.4], flat: 0.1, ...OVERHEAD(0.72, 0.1) };
  return [
    [T.at(0.18), pose({ ...arch, ...OVERHEAD(0.6, 0.2), R: chest(-0.18, 0.56, 0.16), L: chest(0.18, 0.56, 0.16), ...HANG(0.9) })],
    [T.at(0.5), pose({ ...arch, ...legR([-0.1, -0.7, 0.75], [0, -0.35, -1]), ...legL([0.14, -0.85, 0.6], [0, -0.3, -1]) })],
    [-0.13, pose({ ...arch, pitch: 0.2, spX: 0.02, ...OVERHEAD(0.7, 0.16), ...legR([-0.2, -0.8, 0.7], [0, -1, -0.3]), ...legL([0.2, -0.8, 0.75], [0, -1, -0.25]) })],
    ...hit.filter(([s]) => s > -0.065),
    ...rise([[T.start, H], [T.at(0.5), H + 0.6], [-0.3, H + 0.3], [-0.2, 3.1], [-0.12, 1.85], [-0.05, 0.62], [0, 0]]),
  ];
}

/** Heaven's Lantern: sprung up under it, both palms to the sky and the light growing over them, then the whole of him folds and it
 *  goes. */
function lantern(c) {
  const T = c.T, t0 = T.start, H = S.lantern.lift, over = (x, y, z) => ({ R: chest(-x, y, z), Rp: [-1, 0.1, 0.2], hr: HANDS.sky, L: chest(x, y, z), Lp: [1, 0.1, 0.2], hl: HANDS.sky });
  // (hung upright under it and holding it up: a little lower and wider as it grows heavy. Leaned a little into it here: the body's own
  //  weight, bossBody.js, draws his chest some twenty degrees back for a blow that goes down)
  const hold = (lean, x = 0.2, y = 0.66, z = 0.1, o) => pose({ bY: -0.04, pitch: 0.08, spX: lean, look: [0, 2.3, 1.7], ...HANG(0.8), ...over(x, y, z), ...o });
  const r = mark(c, 'hand', -1), l = mark(c, 'hand', 1), mid = (r[0] + l[0]) / 2, G = [Math.min(r[0], mid - 0.09), r[1], r[2]], K = [Math.max(l[0], mid + 0.09), l[1], l[2]];
  const thrown = { bY: -0.12, pitch: 0.4, spX: 0.36, bZ: -0.02, R: G, Rp: [-1, -0.4, 0], hr: HANDS.palm, L: K, Lp: [1, -0.4, 0], hl: HANDS.palm, look: [0, 0.2, 4], flat: 0.15, ...legR([-0.18, -0.25, 1], [0, -1, -0.1]), ...legL([0.18, -0.4, 1], [0, -1, -0.2]) };
  return [
    ...spring(c, t0, [[t0 + 0.22, 0.32], [t0 + 0.32, 0.98], [t0 + 0.42, 1.66], [t0 + 0.52, 2.18], [t0 + 0.64, H], [0.045, H], [0.13, 2.17], [0.22, 1.33], [0.32, 0.45], [0.4, 0.06], [0.45, 0]]),
    [T.at(0.36), hold(0.2, 0.17, 0.68)], [T.at(0.52), hold(0.24, 0.2, 0.67, 0.12, HANG(1))], [T.at(0.68), hold(0.22, 0.24, 0.65, 0.12, { bY: -0.02 })],
    [T.at(0.88), hold(0.12, 0.23, 0.62, 0.06, { look: [0, 1.9, 2] })],
    [-0.075, { ...between(hold(0.1), pose(thrown), 0.4, 0.55), R: chest(-0.2, 0.48, 0.34), Rp: [-1, -0.1, 0.2], hr: HANDS.high, L: chest(0.2, 0.48, 0.34), Lp: [1, -0.1, 0.2], hl: HANDS.high }],
    [0, { ...pose(thrown), e: 'l' }], [0.09, { ...pose({ ...thrown, spX: 0.42 }), e: 'o' }],
    // (both feet under him for the floor)
    [0.34, pose({ bY: -0.08, pitch: 0.2, spX: 0.14, R: chest(-0.34, -0.08, 0.2), Rp: [-1, -0.4, -0.2], hr: HANDS.easy, L: chest(0.34, -0.06, 0.22), Lp: [1, -0.4, -0.2], hl: HANDS.easy, ...legR([-0.24, -1, 0.42], [0, -1, -0.1]), ...legL([0.24, -1, 0.55], [0, -1, -0.12]), flat: 0.3 })],
    [0.45, pose({ ...LOW_LAND, bY: -0.24, pitch: 0.26, spX: 0.16 })],
  ];
}

/** Raining Suns: up three metres and hung there, a palm thrust down past his ear at the hero, then the other, sixteen times. */
function suns(c) {
  const T = c.T, B = S.barrage, n = B.count, gap = B.dur / n, H = B.lift, t0 = T.start, far = [0, -1.0, 4.6];
  const ear = (s) => (s < 0 ? { R: chin(-0.25, 0.06, 0.1), Rp: [-1, -0.1, -0.3], hr: HANDS.load } : { L: chin(0.25, 0.06, 0.1), Lp: [1, -0.1, -0.3], hl: HANDS.load });
  const shot = (i) => {
    const s = i % 2 ? 1 : -1, G = heel(mark(c, 'hand', s, i * gap));
    return pose({ bY: -0.05 - 0.012 * Math.sin(i * 0.8), pitch: 0.24, spX: 0.14, yaw: -s * 0.2, spY: -s * 0.3, hip: -s * 0.06, look: far, ...HANG(0.95 + 0.2 * Math.sin(i * 0.55)), ...ear(-s), ...(s < 0 ? { R: G, Rp: [-0.7, -0.8, 0], hr: HANDS.palm } : { L: G, Lp: [0.7, -0.8, 0], hl: HANDS.palm }) });
  };
  const keys = [
    ...spring(c, t0, [[t0 + 0.22, 0.45], [t0 + 0.3, 1.3], [t0 + 0.37, 2.15], [t0 + 0.45, 2.78], [t0 + 0.54, H]]),
    [T.at(0.78), pose({ bY: -0.04, pitch: 0.06, spX: -0.12, yaw: -0.24, spY: -0.2, look: far, ...HANG(1.1), ...ear(-1), ...ear(1), R: chin(-0.27, 0.1, 0.02) })],
  ];
  for (let i = 0; i < n; i++) keys.push([i * gap, shot(i)]);
  return keys;
}
/** … and the last one with both, thrown so hard that he folds over it; and down. */
function sunsEnd(c) {
  const T = c.T, r = heel(mark(c, 'hand', -1)), l = heel(mark(c, 'hand', 1)), G = [r[0] - 0.02, r[1], r[2]], K = [l[0] + 0.02, l[1], l[2]], far = [0, -1.0, 4.6], H = S.barrage.lift;
  const back = { bY: -0.03, pitch: 0.0, spX: -0.13, look: far, ...HANG(1.2), R: chin(-0.25, 0.08, -0.02), Rp: [-1, 0, -0.4], hr: HANDS.load, L: chin(0.25, 0.08, -0.02), Lp: [1, 0, -0.4], hl: HANDS.load };
  const hit = { bY: -0.1, pitch: 0.36, spX: 0.26, look: far, flat: 0.15, ...legR([-0.18, -0.35, 1], [0, -1, -0.5]), ...legL([0.18, -0.6, 0.8], [0, -0.8, -0.7]), R: G, Rp: [-0.8, -0.7, 0], hr: HANDS.palm, L: K, Lp: [0.8, -0.7, 0], hl: HANDS.palm };
  return [
    [T.held, { ...pose(back), e: 'o' }], [T.go, pose({ ...back, spX: -0.18, pitch: -0.03 })],
    [T.go * 0.5, { ...between(pose(back), pose(hit), 0.5, 0.5), R: toward(back.R, G, 0.45), Rp: [-1, -0.4, 0], hr: HANDS.load, L: toward(back.L, K, 0.45), Lp: [1, -0.4, 0], hl: HANDS.load }],
    [0, { ...pose(hit), e: 'l' }], [0.09, { ...pose({ ...hit, spX: 0.3, R: long(G, 0.012), L: long(K, 0.012) }), e: 'o' }],
    [0.3, pose({ bY: -0.08, pitch: 0.2, spX: 0.14, R: chest(-0.34, -0.08, 0.2), Rp: [-1, -0.4, -0.2], hr: HANDS.easy, L: chest(0.34, -0.06, 0.22), Lp: [1, -0.4, -0.2], hl: HANDS.easy, ...legR([-0.24, -1, 0.42], [0, -1, -0.1]), ...legL([0.24, -1, 0.55], [0, -1, -0.12]), flat: 0.3 })],
    [0.4, pose({ ...LOW_LAND, bY: -0.24, pitch: 0.26, spX: 0.16 })],
    ...rise([[T.start, H], [0.08, H], [0.16, 2.35], [0.24, 1.3], [0.31, 0.45], [0.37, 0.06], [0.4, 0]]),
  ];
}

// ---------------------------------------------------------------- the cage
/** Both arms wide round what he has called up, and shut on it. */
function cage(c) {
  const r = mark(c, 'hand', -1), l = mark(c, 'hand', 1), G = [Math.min(r[0], -0.08), r[1], r[2]], K = [Math.max(l[0], 0.08), l[1], l[2]];
  const open = (x, z, o = {}) => ({ bY: -0.13, pitch: -0.02, spX: -0.12, yaw: -0.08, R: [-x, 1.36, z], Rp: [-0.6, -1, -0.3], hr: HANDS.around, L: [x, 1.38, z + 0.02], Lp: [0.6, -1, -0.3], hl: HANDS.around, ...WIDE, ...o });
  const hit = stretch({ yaw: 0, spX: 0.1, pitch: 0.12, bY: -0.22, ...LUNGE }, -1, G, 154);
  return blow(c, {
    held: open(0.62, 0.12), coil: open(0.5, 0.3, { bY: -0.19, spX: -0.08 }), kh: 0.55, kc: 0.5,
    via: { R: [-0.34, 1.22, 0.56], Rp: [-1, -0.8, 0], hr: HANDS.around, L: [0.34, 1.23, 0.57], Lp: [1, -0.8, 0], hl: HANDS.around },
    hit: { ...hit, R: G, Rp: [-0.9, -0.9, 0], hr: HANDS.shut, L: K, Lp: [0.9, -0.9, 0], hl: HANDS.shut },
    after: { bY: -0.24 }, stay: 0.2, back: 0.5, home: home(c, { yaw: -0.16, bY: -0.14 }),
  });
}

// ---------------------------------------------------------------- what he holds lit
/** A beam is on: the shove of it, a beat at a time, and slowly back (`H` the pose, from `a` to `z` s). */
function lit(H, a, z, { slide = 0.03, beat = 0.17 } = {}) {
  const keys = [], n = Math.max(1, Math.round((z - a) / beat));
  for (let i = 1; i <= n; i++) {
    const k = i / n, odd = i % 2;
    keys.push([a + (z - a) * k, pose({ ...H, bZ: H.bZ - slide * k - (odd ? 0.014 : 0), bY: H.bY - (odd ? 0.012 : 0), spX: (H.spX ?? 0) + (odd ? 0.03 : 0), spY: (H.spY ?? 0) + (odd ? 0.02 : -0.01) })]);
  }
  return keys;
}
/** One palm: the light gathered beside his ribs, his weight sinking back on to the rear leg, then all of it out down that arm. */
function tide(c) {
  const T = c.T, left = c.b.def.beam.side === 'L', s = left ? 1 : -1, end = T.end - 0.05, G = heel(mark(c, 'hand', s));
  const side = (a, b) => (left ? b : a), arm = (A, p, h) => side({ R: A(-1), Rp: p(-1), hr: h }, { L: A(1), Lp: p(1), hl: h }), sight = side(SIGHT, SIGHT_R);
  const G0 = { hip: side(-0.13, 0.05), spY: side(-0.2, 0.14), pitch: 0.05, ...arm((q) => chest(q * 0.27, -0.17, 0.07), (q) => [q * 0.6, -0.1, -1], HANDS.lift), ...sight };
  const hit = stretch({ yaw: side(0.34, -0.62), hip: side(0.18, -0.16), spY: side(0.34, -0.3), spX: 0.08, pitch: 0.11, bY: -0.2, ...LUNGE }, s, G, 161);
  const H = { ...hit, ...arm(() => G, (q) => [q * 0.5, -1, -0.1], HANDS.palm), ...side(HIP_L, HIP_R) };
  // (out of the other hand's beam his front foot is still far out: he winds up over the two of them, not back off it)
  const first = c.start, y = side([-0.6, -0.82, -0.94], [0.1, 0.24, 0.32]), on = c.b4?.def.beam ? 0.25 : 0;
  const keys = [
    [T.at(first ? 0.34 : 0.4), pose({ ...G0, yaw: y[0], bY: -0.17, bZ: on - 0.07, ...SET })],
    [T.at(0.62), pose({ ...G0, yaw: y[1], bY: -0.21, bZ: on - 0.12, spX: -0.02, ...WIDE, rFy: -0.95 })],
    [T.go, pose({ ...G0, yaw: y[2], bY: -0.26, bZ: on - 0.16, spX: 0.07, ...arm((q) => chest(q * 0.28, -0.18, 0.02), (q) => [q * 0.6, -0.1, -1], HANDS.lift), ...WIDE, rFy: -0.95 })],
  ];
  keys.push([T.go * 0.5, { ...between(keys[2][1], pose(H), 0.6, 0.45), ...arm((q) => toward(chest(q * 0.25, -0.08, 0.14), G, 0.42), (q) => [q * 0.6, -0.8, -0.6], HANDS.load) }]);
  keys.push([0, { ...pose(H), e: 'l' }], [0.06, pose({ ...H, bZ: H.bZ + 0.012 })], ...lit(H, 0.06, end));
  // (it is out: the arm stays a moment, the hand falls open)
  if (c.n) keys.push([Math.max(end + 0.06, Math.min(end + 0.2, T.due - 0.06)), pose(home(c, { bY: -0.19, bZ: 0.12 }))]);
  else keys.push(...homeward(c, end + 0.3, home(c, { bY: -0.13 })));
  return keys;
}
/** Both palms: he holds it between his hands, the one under it and the other over it, and it grows; then he puts it from him. */
function great(c) {
  const T = c.T, r = heel(mark(c, 'hand', -1)), l = heel(mark(c, 'hand', 1)), y = (r[1] + l[1]) / 2, z = (r[2] + l[2]) / 2, G = [Math.min(r[0], -0.085), y, z], K = [Math.max(l[0], 0.085), y, z], end = T.end - 0.05;
  // (`k`: how far the hands are from it)
  const ball = (k, o = {}) => ({ yaw: -0.5, hip: -0.12, spY: -0.14, bY: -0.22, bZ: -0.1, pitch: 0.05, R: chest(-0.12, -0.12 - k, 0.33), Rp: [-1, -0.6, -0.3], hr: HANDS.lift, L: chest(0.04, 0.02 + k, 0.35), Lp: [1, -0.2, 0], hl: HANDS.press, ...WIDE, rFy: -0.95, ...o });
  const hit = stretch({ yaw: 0, spX: 0.1, pitch: 0.12, bY: -0.22, ...LUNGE }, -1, G, 158);
  const H = { ...hit, R: G, Rp: [-0.7, -1, -0.1], hr: HANDS.palm, L: K, Lp: [0.7, -1, -0.1], hl: HANDS.palm };
  const C = pose(ball(0.13, { yaw: -0.68, bY: -0.31, bZ: -0.17, spX: 0.1 }));
  return [
    [T.came + 0.1, pose({ ...SET, yaw: -0.2, bY: -0.09, R: chest(-0.4, 0.02, 0.2), Rp: [-1, -0.7, -0.3], hr: HANDS.around, L: chest(0.4, 0.04, 0.22), Lp: [1, -0.7, -0.3], hl: HANDS.around })],
    [T.at(0.3), pose(ball(0.05, { bY: -0.16, bZ: -0.05, spX: -0.02 }))], [T.at(0.46), pose(ball(0.07, { bY: -0.2, spX: 0.05 }))], [T.at(0.64), pose(ball(0.095, { yaw: -0.58, bY: -0.24, bZ: -0.13, spX: -0.01 }))],
    [T.at(0.8), pose(ball(0.115, { yaw: -0.62, bY: -0.27, bZ: -0.15, spX: 0.06 }))], [T.go, C],
    [T.go * 0.45, { ...between(C, pose(H), 0.55, 0.45), R: chest(-0.17, -0.04, 0.3), Rp: [-0.9, -0.8, -0.4], hr: HANDS.load, L: chest(0.17, -0.02, 0.3), Lp: [0.9, -0.8, -0.4], hl: HANDS.load }],
    [0, { ...pose(H), e: 'l' }], [0.07, pose({ ...H, bZ: H.bZ + 0.012 })], ...lit(H, 0.07, end, { slide: 0.05 }), ...homeward(c, end + 0.34, home(c, { yaw: -0.16, bY: -0.17, spX: 0.08 })),
  ];
}
/** Thousand-Li Tide: out of the sign, both hands closed round it at his right hip, wrists together through the thrust. */
function cupped(c) {
  const T = c.T, r = heel(mark(c, 'hand', -1)), l = heel(mark(c, 'hand', 1)), y = (r[1] + l[1]) / 2, z = (r[2] + l[2]) / 2 - 0.01, G = [-0.06, y, z], K = [0.06, y, z], end = T.end - 0.05, u0 = c.b.def.blink.signAt ?? 0.5;
  const cup = { yaw: -0.86, hip: -0.14, spY: -0.3, bY: -0.24, bZ: -0.1, pitch: 0.08, spX: 0.06, R: hips(-0.17, 0.12, 0.14), Rp: [-0.8, 0, -1], hr: HANDS.cupR, L: hips(-0.09, 0.26, 0.19), Lp: [0.8, -0.5, 0.3], hl: HANDS.cupL, lF: [0.29, 0.32], rF: [-0.31, -0.26], lFy: 0.35, rFy: -0.95 };
  const hit = stretch({ yaw: 0, spX: 0.1, pitch: 0.12, bY: -0.2, ...LUNGE }, -1, G, 158), H = { ...hit, R: G, Rp: [-0.7, -1, -0.1], hr: HANDS.bloom, L: K, Lp: [0.7, -1, -0.1], hl: HANDS.bloom };
  const C = pose({ ...cup, yaw: -0.98, bY: -0.3, bZ: -0.15, spX: 0.1, R: hips(-0.18, 0.1, 0.1), L: hips(-0.1, 0.25, 0.15) });
  return [
    ...signed(T, u0), [T.at(u0) + 0.05, pose({ ...cup, bY: -0.2, bZ: -0.06 })], [T.at(0.62), pose({ ...cup, bY: -0.23, spX: 0.02 })], [T.at(0.76), pose({ ...cup, yaw: -0.92, bY: -0.27, bZ: -0.13 })], [T.go, C],
    [T.go * 0.45, { ...between(C, pose(H), 0.6, 0.5), R: toward(chest(-0.12, -0.12, 0.26), G, 0.35), Rp: [-0.8, -0.8, -0.5], hr: HANDS.bloom, L: toward(chest(0.0, -0.11, 0.28), K, 0.35), Lp: [0.8, -0.8, -0.3], hl: HANDS.bloom }],
    [0, { ...pose(H), e: 'l' }], [0.06, pose({ ...H, bZ: H.bZ + 0.012 })], ...lit(H, 0.06, end), ...homeward(c, end + 0.3, home(c, { yaw: -0.16, bY: -0.15 })),
  ];
}

// ---------------------------------------------------------------- his stances
/** A catch, not a guard: he settles into it, breathes, and stands there open to be cut at (each move its own, whatever form he is in). */
const CATCH = [
  // Still Water: sunk, his weight behind him, one palm high and one low
  { yaw: -0.34, hip: -0.06, bY: -0.27, bZ: -0.11, pitch: 0.0, spX: -0.02, R: chest(-0.03, -0.24, 0.36), Rp: [-0.9, -0.7, -0.2], hr: HANDS.palm, L: chin(0.06, 0.0, 0.47), Lp: [0.5, -1, -0.1], hl: HANDS.palm, lF: [0.24, 0.38], rF: [-0.24, -0.28], lFy: 0.2, rFy: -0.9 },
  // Golden Mirror: upright, both palms up before him, the one over the other
  { yaw: -0.28, hip: -0.04, bY: -0.08, bZ: -0.08, pitch: -0.02, spX: -0.05, R: chest(0.0, -0.08, 0.34), Rp: [-1, -0.7, 0], hr: HANDS.palm, L: chin(0.04, -0.02, 0.44), Lp: [0.6, -1, 0], hl: HANDS.palm, ...SET, rFy: -0.85 },
  // Thunder Mirror: wide, one hand up to the sky and the other to the ground, both open at the hero
  { yaw: -0.1, hip: -0.02, bY: -0.13, bZ: -0.04, pitch: 0, spX: -0.08, R: [-0.38, 0.93, 0.3], Rp: [-1, -0.2, -0.5], hr: HANDS.low, L: [0.3, 1.7, 0.3], Lp: [1, -0.6, 0], hl: HANDS.high, ...HORSE, lF: [0.32, 0.14], rF: [-0.32, -0.1] },
];
function stance(c) {
  const T = c.T, K = CATCH[Math.min(c.form, CATCH.length - 1)], first = T.start + 0.2;
  const keys = [[first, pose({ ...K, bY: K.bY - 0.03, spX: (K.spX ?? 0) + 0.06 })]];
  for (let t = first + 0.16, i = 0; t < -0.06; t += 0.2, i++) keys.push([t, pose({ ...K, bY: K.bY + (i % 2 ? -0.018 : 0.006), spX: (K.spX ?? 0) + (i % 2 ? 0.02 : -0.03), bZ: K.bZ - 0.01 * i })]);
  keys.push([0, pose({ ...K, bY: K.bY - 0.012 })]);
  if (!c.n) keys.push([0.1, pose(K)]);
  return keys;
}

// ---------------------------------------------------------------- the floor he tears up
/** Tile Kick: the lead foot stamped down, a tile jumps, and his cross sends it. */
function stamp(c) {
  const T = c.T, at = T.start + (TUNING.terrain.tileKick.stamp * c.b.W), after = PUNCH.cross(c, { big: true }).filter(([s]) => s >= T.go - 1e-4), w = { ...WAIT[0].r, L: chest(0.24, 0.0, 0.3), Lp: [0.7, -1, -0.2], hl: HANDS.palm };
  return [
    [T.start + 0.13, pose({ yaw: -0.3, bX: -0.05, bY: -0.05, bZ: -0.05, pitch: -0.03, spX: 0.08, ...w, rF: [-0.12, -0.1], rFy: -0.5, La: [0.14, 0.5, 0.3], Lk: [0.15, 0.4, 1] })],
    [at - 0.055, pose({ yaw: -0.3, bX: -0.04, bY: -0.04, bZ: -0.03, pitch: 0, ...w, rF: [-0.12, -0.12], rFy: -0.5, La: [0.17, 0.42, 0.34], Lk: [0.15, 0.4, 1] })],
    [at, { ...pose({ yaw: -0.36, bY: -0.2, bZ: 0.03, pitch: 0.1, spX: 0.14, ...w, L: chest(0.28, -0.14, 0.26), ...WIDE, lF: [0.2, 0.34], rF: [-0.17, -0.22] }), e: 'i' }],
    [at + 0.06, pose({ yaw: -0.36, bY: -0.23, bZ: 0.03, pitch: 0.12, spX: 0.16, ...w, L: chest(0.28, -0.16, 0.24), ...WIDE, lF: [0.2, 0.34], rF: [-0.17, -0.22] })],
    ...after,
  ];
}
/** Stone Storm: both open hands lift the tiles out of the floor, are drawn back and thrown; a hand for each of the others; then the
 *  great one, raised slowly over his head on one palm. */
function lifted(c) {
  const T = c.T, low = { bY: -0.3, pitch: 0.2, spX: 0.18, R: [-0.36, 0.72, 0.3], Rp: [-1, -0.2, -0.5], hr: HANDS.lift, L: [0.36, 0.72, 0.32], Lp: [1, -0.2, -0.5], hl: HANDS.lift, look: [0, 1.0, 1.7], ...WIDE };
  return [
    [T.start + 0.1, pose(low)],
    [T.start + 0.34, pose({ bY: -0.16, pitch: 0.04, spX: -0.02, R: [-0.43, 1.16, 0.32], Rp: [-1, -0.8, -0.2], hr: HANDS.lift, L: [0.43, 1.18, 0.34], Lp: [1, -0.8, -0.2], hl: HANDS.lift, ...WIDE })],
    [T.start + 0.56, pose({ bY: -0.08, pitch: -0.04, spX: -0.14, R: [-0.45, 1.5, 0.28], Rp: [-1, -0.9, -0.1], hr: HANDS.lift, L: [0.45, 1.52, 0.3], Lp: [1, -0.9, -0.1], hl: HANDS.lift, look: [0, 1.6, 1.7], ...WIDE })],
    ...PUNCH.double(c).filter(([s]) => s > T.go - 1e-4).map(([s, k]) => [s < 0 ? (s / T.go) * -0.16 : s, k]),
  ];
}
function greatTile(c) {
  const T = c.T, p = T.prev, gap = TUNING.terrain.stoneStorm.gap, feet = { ...SET, lF: [0.2, 0.3] };
  const R = (y, o = {}) => ({ R: [-0.32, y, 0.18], Rp: [-1, -0.5, -0.2], hr: HANDS.lift, ...o });
  const flick = (yaw, L, o = {}) => pose({ yaw, spY: -0.1, bY: -0.14, ...R(0.98), L, Lp: [0.7, -1, -0.1], hl: HANDS.palm, ...feet, ...o });
  const top = { yaw: -0.3, hip: -0.06, spY: -0.06, bY: -0.05, bZ: -0.06, spX: -0.14, pitch: -0.02, R: chin(-0.24, 0.42, 0.02), Rp: [-1, -0.1, 0], hr: HANDS.sky, L: chin(0.06, -0.14, 0.47), Lp: [0.45, -1, 0], hl: HANDS.palm, look: [0, 1.5, 1.7], ...feet, rFy: -0.8 };
  const down = PUNCH.palm(c, { stay: 0.18, back: 0.42 }).filter(([s]) => s > T.go + 1e-4);
  const coil = { ...top, yaw: -0.52, bY: -0.13, bZ: -0.13, spX: -0.22, R: chin(-0.27, 0.33, -0.08) };
  return [
    [p + gap - 0.14, flick(-0.2, chest(0.24, 0.02, 0.2))], [p + gap, flick(-0.52, chin(0.06, -0.16, 0.5), { bY: -0.16, spY: -0.2 })],
    [p + 2 * gap - 0.13, flick(-0.24, chest(0.2, 0.04, 0.24), R(1.16))], [p + 2 * gap, flick(-0.5, chin(0.06, -0.14, 0.5), { bY: -0.13, ...R(1.36) })],
    [(p + 2 * gap) * 0.4 + T.go * 0.6, pose(top)], [T.go, pose(coil)],
    [T.go * 0.62, pose({ ...coil, yaw: -0.66, bY: -0.19, R: chest(-0.31, 0.12, -0.06), Rp: [-1, -0.2, -0.6], hr: HANDS.load, L: chin(0.05, -0.14, 0.49) })],
    ...down,
  ];
}

// ---------------------------------------------------------------- his ascensions
/** On the knee the deathblow left him on; up through the foot before him; the light comes up through him; he folds over it and it
 *  breaks out. */
export function ascend(kneel) {
  return (old, b) => {
    const W = b.W, at = (u) => u * W - W, horse = { lF: [0.33, 0.04], rF: [-0.33, 0.0], lFy: 0.4, rFy: -0.4 }, bows = (x, y, z, o = {}) => ({ R: [-x, y, z], Rp: [-1, -0.2, -0.7], hr: HANDS.fist, L: [x, y, z], Lp: [1, -0.2, -0.7], hl: HANDS.fist, ...o });
    return [
      [at(0), pose(kneel)],
      [at(0.09), pose({ ...kneel, spX: (kneel.spX ?? 0) - 0.06, look: [0, 1.3, 1.7] })],
      // (his weight over the front foot, the fist on that knee)
      [at(0.19), pose({ ...kneel, bY: -0.44, bZ: 0.16, pitch: 0.36, spX: 0.12, L: [0.17, 0.62, 0.42], look: [0, 1.2, 1.7], rF: [-0.16, 0.13, -0.1], rFy: -0.1, Rk: [-0.1, -0.2, 1] })],
      [at(0.29), pose({ bY: -0.2, bZ: 0.14, pitch: 0.2, spX: 0.06, ...bows(0.3, 0.84, 0.12), lF: [0.17, 0.36], lFy: 0.1, rF: [-0.2, 0.1], rFy: -0.2 })],
      [at(0.39), pose({ bY: -0.2, bZ: 0.02, pitch: 0.08, spX: 0.04, ...bows(0.36, 0.88, 0.04), ...horse })],
      [at(0.52), pose({ bY: -0.27, pitch: 0.06, spX: 0.1, ...bows(0.35, 0.8, 0.08), look: [0, 1.1, 1.7], ...horse })],
      // (upright on both legs, only the chest and the face go up)
      [at(0.66), pose({ bY: -0.17, bZ: -0.02, pitch: 0.16, spX: -0.12, ...bows(0.42, 0.93, -0.06, { hr: HANDS.wide, hl: HANDS.wide }), look: [0, 1.9, 1.7], ...horse })],
      [at(0.8), pose({ bY: -0.12, bZ: -0.02, pitch: 0.18, spX: -0.18, ...bows(0.47, 1.02, -0.06, { hr: HANDS.wide, hl: HANDS.wide }), look: [0, 2.05, 1.7], ...horse })],
      [at(0.93), pose({ bY: -0.4, pitch: 0.26, spX: 0.34, R: chest(0.05, -0.02, 0.29), Rp: [-1, -0.6, 0], hr: HANDS.fist, L: chest(-0.05, 0.08, 0.31), Lp: [1, -0.6, 0], hl: HANDS.fist, look: [0, 0.6, 1.7], ...horse })],
      [at(0.945), pose({ bY: -0.41, pitch: 0.27, spX: 0.36, R: chest(0.05, -0.02, 0.28), Rp: [-1, -0.6, 0], hr: HANDS.fist, L: chest(-0.05, 0.08, 0.3), Lp: [1, -0.6, 0], hl: HANDS.fist, look: [0, 0.6, 1.7], ...horse })],
      // (all of both arms, the chest open between them: he does not give himself up, he takes the ring)
      [0, { ...pose({ bY: -0.04, bZ: 0.06, pitch: 0.02, spX: -0.24, R: [-0.69, 1.55, 0.0], Rp: [-0.5, -1, -0.4], hr: HANDS.wide, L: [0.69, 1.55, 0.0], Lp: [0.5, -1, -0.4], hl: HANDS.wide, look: [0, 2.0, 1.7], ...horse }), e: 'o' }],
      [0.2, pose({ bY: -0.1, bZ: 0.04, pitch: 0.0, spX: -0.16, R: [-0.67, 1.33, 0.04], Rp: [-0.6, -1, -0.5], hr: HANDS.wide, L: [0.67, 1.33, 0.04], Lp: [0.6, -1, -0.5], hl: HANDS.wide, look: [0, 1.6, 1.7], ...horse })],
      [0.42, pose({ bY: -0.09, pitch: -0.02, spX: -0.08, R: [-0.44, 1.02, 0.14], Rp: [-0.8, -0.6, -0.6], hr: HANDS.easy, L: [0.44, 1.02, 0.16], Lp: [0.8, -0.6, -0.6], hl: HANDS.easy, ...horse })],
    ];
  };
}

// ---------------------------------------------------------------- which of his ki beats is what
/** The keys' maker for a beat of ki, a stance or a piece of the floor; null: none of these. */
export function kiMaker(def) {
  if (def.stance) return stance;
  if (def.beam) return def.beam.cup ? cupped : def.beam.side === 'both' ? great : tide;
  if (def.dive) return dive;
  switch (def.cast?.kind) {
    case 'rain': return rain;
    case 'disc': return wheel;
    case 'volley': return calls;
    case 'cage': return cage;
    case 'lantern': return lantern;
    case 'barrage': return suns;
    case 'tileKick': return stamp;
    case 'stormThrow': return lifted;
    case 'stormGreat': return greatTile;
    default:
  }
  if (def.ki === 'bolt') return bolt;
  if (def.ki === 'blast') return def.release?.air ? sunsEnd : def.part === 'palms' ? (c) => PUNCH.double(c, { load: HANDS.lift, stay: 0.16, back: 0.38 }) : def.part === 'fistL' ? leftPalm : palm;
  return null;
}
export const RECOVER = { sunWheel: wheelHome, skyLantern: landed, rainingSuns: landed, stormCage: () => [] };
