import { between, ANK } from './drawnPose.js';

// ANSELM AND THE FOUNDRY, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the drawn twins of moves/terrain.js. The old keys hopped to a
// piece with bent knees and his arms akimbo, sat down on his right knee to stop, and had two tons overhead three frames later by the
// arms alone. Here the hop is a dash (laid out behind his chest, the legs forward again to land), and what he lifts he lifts: the
// hips under it first, then the back, the arms last; he gives under it as it comes to rest; he throws it from the rear leg.
//
// Where the piece is belongs to the fight: it rides between the hands of the body the fight is played on (terrain.js afterPose). So
// the drawn hands are on either side of THAT place, all the way from the grip to the throw (`HELD`: where it is, second by second).

/** Between the fight's hands as it lifts and throws, `t` s after the fetch is over (0.05 s before its next beat): height and depth. */
const HELD = [[0.063, 0.56, 0.41], [0.096, 0.82, 0.42], [0.129, 1.23, 0.35], [0.163, 1.58, 0.2], [0.196, 1.72, 0.06], [0.26, 1.7, -0.11], [0.33, 1.65, -0.28], [0.396, 1.59, -0.4], [0.44, 1.57, -0.44], [0.63, 1.57, -0.44], [0.662, 1.57, -0.39], [0.695, 1.51, -0.14], [0.729, 1.31, 0.3], [0.76, 0.89, 0.75]];

/** @param G the drawn guard  @param T what drawnMelee.js throws a blow with  @param O the boosters' poses (drawnBoost.js)  @param A the arsenal's (drawnArsenal.js) */
export function terrainKeys(G, T, O, A) {
  const { W, GUARD, S } = T, { mix } = O, { gun, lowered } = A;
  const u = (b) => (t) => (t - b.start) / b.W; // (a moment of the move, s, on the beat's own way to its impact)

  // ---------------------------------------------------------------- the hop
  /** Sunk over the front foot for the jets, the arms back. */
  const load = W({ bZ: 0.04, bY: -0.27, pitch: 0.36, spX: 0.1, yaw: -0.14, hip: -0.04, spY: -0.04, rH: [-0.12, -0.44, -0.14], lH: [0.12, -0.42, -0.1], rP: [-0.4, 0, -0.9], lP: [0.4, 0, -0.9], rF: [-0.25, -0.34], rFy: -0.35, lF: [0.2, 0.16], lFy: 0.15 });
  /** The rear leg has pushed; the front knee leads. */
  const off = W({ bZ: 0.1, bY: -0.1, pitch: 0.56, spX: 0.08, yaw: -0.1, hip: -0.04, spY: -0.02, rH: [-0.12, -0.44, -0.2], lH: [0.12, -0.42, -0.2], rP: [-0.3, 0.1, -1], lP: [0.3, 0.1, -1], rF: [-0.18, ANK + 0.05, -0.58], rFy: -0.1, rK: [-0.1, -0.2, 1], lF: [0.13, 0.32, 0.1], lFy: 0, lK: [0.15, 0.3, 1], flat: 0.2 });
  const fly = W({ bZ: 0, bY: -0.13, pitch: 0.66, spX: 0.08, yaw: -0.06, hip: 0, spY: 0, rH: [-0.1, -0.44, -0.24], lH: [0.1, -0.42, -0.28], rP: [-0.3, 0.1, -1], lP: [0.3, 0.1, -1], rF: [-0.09, 0.3, -0.72], rFy: 0, rK: [-0.1, -0.3, 1], lF: [0.09, 0.38, -0.62], lFy: 0, lK: [0.1, -0.2, 1], flat: 0 });
  /** The jets have him in one frame: both soles are off the floor in it. */
  const gone = { ...mix(load, off, 0.45), rF: [-0.21, ANK + 0.05, -0.44], lF: [0.17, 0.2, 0.13] };
  const DIG = { rP: [-0.8, -0.1, -0.5], lP: [0.8, -0.1, -0.5] };

  // ---------------------------------------------------------------- the piece in his hands (Relic)
  const FEET = { rF: [-0.26, -0.47], rFy: -0.35, lF: [0.22, 0.27], lFy: 0.2 }, WIDE = 0.21, UNDER = 0.07;
  /** Both hands to a piece held at (y, z), one at each end of what he can span. */
  const on = (y, z, p, w = WIDE) => W({ yaw: 0, hip: 0, spY: 0, rP: [-0.9, -0.1, -0.4], lP: [0.9, -0.1, -0.4], hand: { palm: 0.15 }, thumb: [-1, 0, 0], ...FEET, atR: [-w, y - UNDER, z], atL: [w, y - UNDER, z], ...p });
  const place = (t) => {
    let a = HELD[0];
    for (const b of HELD) {
      if (b[0] >= t) return b[0] > a[0] ? [a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]), a[2] + ((b[2] - a[2]) * (t - a[0])) / (b[0] - a[0])] : [b[1], b[2]];
      a = b;
    }
    return [a[1], a[2]];
  };
  /** Legs forward, the front sole reaching for the floor, the chest back over them. */
  const reach = W({ ...DIG, bZ: -0.06, bY: -0.18, pitch: 0.14, spX: 0.06, yaw: -0.12, hip: -0.04, spY: 0, rH: [-0.2, -0.26, 0.1], lH: [0.2, -0.24, 0.2], rF: [-0.21, 0.24, -0.4], rFy: -0.2, rK: [-0.2, -0.1, 1], lF: [0.2, ANK + 0.05, 0.42], lFy: 0.1, lK: [0.25, 0.4, 0.9], flat: 0.7 });
  /** Stopped: down into the hips over the front knee, the hands on their way to it already. */
  const sunk = W({ ...DIG, bZ: -0.03, bY: -0.33, pitch: 0.44, spX: 0.12, yaw: -0.1, hip: -0.04, spY: 0, hdX: -0.34, rH: [-0.1, -0.42, 0.24], lH: [0.1, -0.42, 0.28], ...FEET });
  const grip = on(0.52, 0.52, { bZ: -0.07, bY: -0.36, pitch: 0.82, spX: 0.16, hdX: -0.72 });
  /** He turns about with it to the hero (the root does, in a tenth of a second): the foot that was behind is the front one now, and
   *  neither has far to go. (That is so round to his right; to his left he stops on the other foot to begin with: drawnFeet.js.) */
  const ABOUT = { rF: [-0.22, 0.42], rFy: -0.15, lF: [0.25, -0.42], lFy: 0.4 };
  /** His legs take it: the hips come up under it while the back is still over it and the arms are long. */
  const legs = on(...place(0.063), { ...ABOUT, bZ: -0.04, bY: -0.24, pitch: 0.66, spX: 0.14, hdX: -0.62 });
  const heave = on(...place(0.115), { ...ABOUT, bZ: 0.03, bY: -0.1, pitch: 0.2, spX: 0.04, hdX: -0.16, rP: [-0.9, 0.3, -0.2], lP: [0.9, 0.3, -0.2], hand: { palm: 0.6 }, thumb: [-0.6, 0, -0.8] });
  const UP = { ...ABOUT, rP: [-1, 0.1, 0.35], lP: [1, 0.1, 0.35], hand: { palm: 1 }, thumb: [0, 0, -1] };
  /** Overhead: he gives at the knees as it stops. */
  const caught = on(...place(0.196), { ...UP, bZ: 0.02, bY: -0.2, pitch: -0.04, spX: -0.06, hdX: 0.06 });
  /** Drawn back behind his head: the hips go forward under it, the breast opens, the weight on the rear leg. */
  const wind = (t, k) => on(...place(t), { ...UP, rP: [-0.75, 0.55, 0.5], lP: [0.75, 0.55, 0.5], bZ: -0.03 + 0.01 * k, bY: -0.12 - 0.04 * k, pitch: -0.12 - 0.08 * k, spX: -0.1 - 0.12 * k, hdX: 0.18 + 0.1 * k });
  /** Thrown: the hips first, the chest over them, the arms last. (The body behind a blow, bossBody.js, carries him on through
   *  the release: these keep back by as much, or the rear leg is too short for it.) */
  const hurled = (t, hips, chest, p = {}) => on(...place(t), {
    bZ: -0.02 + 0.17 * hips, bY: -0.16 + 0.03 * hips, pitch: -0.2 + 0.62 * chest, spX: -0.22 + 0.42 * chest, hdX: 0.28 - 0.72 * chest, rP: [-0.8, 0.5 - 0.9 * chest, 0.4 * (1 - chest)], lP: [0.8, 0.5 - 0.9 * chest, 0.4 * (1 - chest)],
    hand: { palm: 0.9 }, thumb: [-0.2, 1 * chest, -1 * (1 - chest)], ...ABOUT, ...p,
  });
  const thrown = (k) => on(0.89 - 0.2 * k, 0.8 - 0.03 * k, { bZ: 0.15 - 0.01 * k, bY: -0.13 - 0.01 * k, pitch: 0.42 + 0.04 * k, spX: 0.2 + 0.05 * k, hdX: -0.46 - 0.08 * k, rP: [-0.8, -0.4, 0], lP: [0.8, -0.4, 0], hand: { palm: 0.7 }, thumb: [-0.2, 1, 0], ...ABOUT }, 0.2);
  const fetch = (old, b) => {
    const [h0, h1] = [old[0][0], old[3][0] - 0.08]; // (tuningTerrain.js fetch.hop: he goes from h0 to h1)
    return [[h0 * 0.5, { ...mix(GUARD, load, 0.6), gather: true }], [h0, load], [h0 + 0.022, gone], [h0 + 0.07, { ...off, e: 'o' }], [h0 + 0.16, fly], [h1 - 0.16, fly], [h1 - 0.05, reach], [h1 + 0.02, { ...sunk, bY: -0.25, pitch: 0.3 }], [h1 + 0.1, sunk], [old[4][0], grip], [1.25, { ...grip, bZ: -0.06 }]];
  };
  const hurl = (old, b) => {
    const at = (t) => (t * 1) / b.W; // (from the beat's own start: HELD's clock)
    return [
      [at(0.063), legs], [at(0.115), heave], [at(0.196), { ...caught, e: 'l' }], [at(0.3), wind(0.3, 0.3)], [at(0.44), wind(0.44, 0.8)], [at(0.6), wind(0.6, 1)],
      [at(0.662), hurled(0.662, 0.4, 0.08)], [at(0.695), hurled(0.695, 0.75, 0.3)], [at(0.729), hurled(0.729, 0.95, 0.66)], [1, { ...thrown(0), e: 'l' }], [1.4, { ...thrown(0.8), e: 'o' }], [2, thrown(1)],
    ];
  };
  /** The rear leg comes through (he goes back in to the floor as he comes up), and he straightens over it. */
  const risen = () => [[0.12, thrown(1)], [0.4, W({ bZ: 0.1, bY: -0.1, pitch: 0.28, spX: 0.1, yaw: -0.02, hip: 0, spY: 0, hdX: -0.2, rH: [-0.02, -0.36, 0.3], lH: [0.02, -0.34, 0.32], rF: [-0.23, 0.3], rFy: -0.15, lF: [0.22, 0.38], lFy: 0.15 })], [0.7, W({ bZ: 0.03, bY: -0.11, pitch: 0.16, spX: 0.08, yaw: -0.16, hip: -0.02, spY: 0, rH: [0.02, -0.34, 0.3], lH: [0.0, -0.3, 0.34], rF: [-0.26, -0.3], rFy: -0.4, lF: [0.22, 0.32], lFy: 0.15 })], [1, GUARD]];

  // ---------------------------------------------------------------- the kick (Offertory)
  const BAL = { rP: [-0.8, -0.3, -0.5], lP: [0.7, -0.6, -0.4] };
  /** Down on both feet and low: he has the tank to turn to, and the hero behind it (the feet step round under him, footwork.js). */
  const ready = W({ ...BAL, bX: 0.02, bZ: 0.0, bY: -0.13, pitch: 0.12, spX: 0.05, yaw: -0.24, hip: -0.06, spY: 0, rH: [-0.02, -0.26, 0.2], lH: [0.03, -0.14, 0.34], rF: [-0.22, -0.2], rFy: -0.4, lF: [0.17, 0.13], lFy: 0.3 });
  /** Up on it, the knee through, the sole at the tank. */
  const knee = W({ ...BAL, bX: 0.09, bZ: 0.04, bY: -0.05, pitch: 0.06, spX: 0.03, yaw: -0.3, hip: -0.12, spY: 0.1, rH: [0, -0.22, 0.24], lH: [0, -0.06, 0.4], rF: [-0.1, 0.5, 0.2], rFy: -0.1, rK: [-0.1, 0.5, 0.9], lF: [0.17, 0.1], lFy: 0.45, flat: 0.45 });
  /** The sole set on it at the height it will go at, his weight behind it: it rocks. */
  const set = (k) => W({ ...BAL, bX: 0.09, bZ: 0.05 + 0.03 * k, bY: -0.05 - 0.01 * k, pitch: 0.08 + 0.04 * k, spX: 0.04, yaw: -0.34, hip: -0.14, spY: 0.12, rH: [0.02, -0.2, 0.26], lH: [-0.02, -0.06, 0.4], rF: [-0.09, 0.52, 0.44], rFy: -0.05, rK: [-0.1, 0.7, 0.8], lF: [0.17, 0.08], lFy: 0.5, flat: 0.25 });
  /** The knee drawn right up to the breast, the trunk going back off it: what the kick is thrown from. */
  const coil = W({ ...BAL, bX: 0.1, bZ: 0.0, bY: -0.09, pitch: -0.06, spX: 0.1, yaw: -0.44, hip: -0.2, spY: 0.18, rH: [0.04, -0.16, 0.26], lH: [0.02, 0, 0.36], rF: [-0.12, 0.6, 0.14], rFy: -0.1, rK: [-0.15, 0.75, 0.75], lF: [0.17, 0.06], lFy: 0.6, flat: 0.2 });
  const kicked = (old) => {
    const F = (old.find(([x]) => x === 1) ?? old[2])[1].rF;
    return W({ ...BAL, bX: 0.07, bZ: 0.08, bY: -0.07, pitch: -0.26, spX: 0.06, yaw: -0.1, hip: 0.16, hipX: -0.16, spY: -0.14, rH: [-0.16, -0.34, -0.1], lH: [0.02, -0.04, 0.38], rF: F, rFy: 0, rK: [-0.1, 0.6, 0.8], lF: [0.17, 0.04], lFy: 0.7, flat: 0.05 });
  };
  const hopped = (old) => {
    const [h0, h1] = [old[0][0], old[3][0] - 0.08];
    return [[h0 * 0.5, { ...mix(GUARD, load, 0.6), gather: true }], [h0, load], [h0 + 0.022, gone], [h0 + 0.07, { ...off, e: 'o' }], [h0 + 0.16, fly], [h1 - 0.16, fly], [h1 - 0.05, reach], [h1 + 0.03, { ...sunk, bY: -0.25, pitch: 0.28 }], [h1 + 0.12, { ...between(sunk, ready, 0.45), bY: -0.27 }], [1.2, ready]];
  };
  const kick = (old, b) => {
    const h = kicked(old), o = { ...h, bZ: h.bZ + 0.03, rF: [h.rF[0] + 0.02, h.rF[1] - 0.02, h.rF[2] + 0.03] };
    // (the thigh drives, the shin follows it out: the foot goes on through where the tank was, then folds before it comes down)
    const mid = { ...mix(coil, h, 0.55), rF: [-0.11, 0.5, 0.4], rK: [-0.12, 0.8, 0.7] };
    const fold = W({ ...BAL, bX: 0.05, bZ: 0.08, bY: -0.1, pitch: 0.06, spX: 0.04, yaw: -0.06, hip: 0.06, spY: 0, rH: [-0.06, -0.28, 0.14], lH: [0.02, -0.12, 0.32], rF: [-0.14, 0.25, 0.5], rFy: -0.1, rK: [-0.1, 0.6, 0.8], lF: [0.17, 0.0], lFy: 0.4, flat: 0.5 });
    return [[0.12, ready], [0.29, knee], [0.46, set(0.2)], [0.62, set(1)], [0.75, mix(set(1), coil, 0.7)], [0.87, coil], [0.94, mid], [1, { ...h, e: 'l' }], [1.33, { ...o, e: 'o' }], [1.72, fold], [2, { ...fold, bZ: 0.1, bY: -0.1, rF: [-0.16, 0.17, 0.46] }]];
  };
  /** Down on the foot that kicked, ahead of him, and over it: he goes back in to the floor (terrain.js `_home`), the other leg comes through. */
  const setDown = () => [
    [0.32, { ...W({ bX: 0.02, bZ: 0.08, bY: -0.12, pitch: 0.17, spX: 0.06, yaw: 0.04, hip: 0.06, spY: 0, rH: [-0.04, -0.3, 0.16], lH: [0.04, -0.2, 0.28], rF: [-0.2, 0.38], rFy: -0.2, lF: [0.2, -0.3], lFy: 0.2 }), e: 'l' }],
    [0.62, W({ bZ: 0.04, bY: -0.13, pitch: 0.14, spX: 0.05, yaw: -0.14, hip: -0.02, spY: 0, rH: [0.02, -0.24, 0.24], lH: [0.0, -0.14, 0.34], rF: [-0.24, -0.26], rFy: -0.3, lF: [0.2, 0.26], lFy: 0.2 })], [1, GUARD],
  ];

  // ---------------------------------------------------------------- the gun up at a chain, at the ram (Crucible, Dies Irae)
  /** The elbow lifted off his ribs, the barrel up at it, the left hand under it, the chest back behind the shoulder; the weight goes on
   *  to the rear leg to take the shot. (How high exactly: drawnGuns.js.) */
  const high = (k, how = 1) => gun(W({
    bX: -0.01, bZ: -0.01 - 0.04 * k, bY: -0.12 - 0.04 * k, pitch: -0.03 - 0.04 * k, spX: -0.08 - 0.04 * k, yaw: -0.42, hip: -0.1, spY: -0.1, hdX: -0.16, atL: [-0.06, 1.3, 0.42], lP: [0.6, -0.8, 0],
    rF: [-0.28, -0.42], rFy: -0.7, lF: [0.21, 0.31], lFy: 0.1,
  }), [-0.34, -0.5 + 0.1 * how, 0.72], [0.02, 0.6, 0.8]);
  const across = gun(W({ bX: -0.02, bZ: -0.05, bY: -0.13, pitch: 0.04, yaw: -0.42, hip: -0.08, spY: -0.1, hdX: 0.06, atL: [0.04, 1.06, 0.36], lP: [0.7, -0.7, 0], rF: [-0.28, -0.34], rFy: -0.7, lF: [0.21, 0.28], lFy: 0.12 }), [-0.5, -0.8, 0.1], [0.36, 0.5, 0.78]);
  const shot = (old, b) => [[0.1, { ...mix(GUARD, across, 0.6), gather: true }], [0.17, across], [0.3, high(0)], [0.82, high(0.8)], [1, { ...high(1), e: 'l' }], [2, high(0.7)]];
  const holstered = () => [[0.36, { ...high(0.4), hdX: 0.02 }], [0.68, { ...between(across, GUARD, 0.35), bY: -0.12 }], [1, GUARD]];

  // ---------------------------------------------------------------- the sign (Prostration)
  /** He stands up out of his guard to give it: the open hand beside his face, (x, y) of the way along the two strokes of it; the left
   *  one on his breast. `k`: his weight going over on to the right leg. */
  const sign = (x, y, k = 0, p = {}) => W({
    bX: -0.03 - 0.03 * k, bZ: 0.01, bY: -0.05 - 0.01 * k, pitch: 0.02, spX: 0.0, yaw: -0.16, hip: -0.04, spY: -0.04, hdX: 0.26, rHc: [-0.02 + x, 0.2 + y, 0.3], rPc: [-0.75, -0.65, 0.1], lHc: [-0.1, -0.12, 0.2], lPc: [0.75, -0.65, 0.05],
    hand: { palm: 0.12 }, thumb: [0, 0.25, -1], rF: [-0.2, -0.12], rFy: -0.4, lF: [0.19, 0.15], lFy: 0.2, ...p,
  });
  /** Given: the hand falls open and out, as the pier goes. */
  const given = sign(0, 0, 1, { bY: -0.09, pitch: 0.06, rHc: [-0.17, -0.24, 0.34], rPc: [-0.7, -0.6, -0.4], hand: { palm: 0.5 }, thumb: [-0.8, 0.5, -0.2] });
  const signs = () => [[0.12, { ...mix(GUARD, sign(0, 0), 0.5), gather: true }], [0.26, sign(0.02, 0.07)], [0.44, sign(0.02, -0.07, 0.3)], [0.56, sign(-0.06, 0.03, 0.5)], [0.72, sign(0.1, 0.03, 0.8)], [0.86, sign(0.01, 0.09, 1)], [1, { ...mix(sign(0.01, 0.09, 1), given, 0.5), e: 'l' }], [1.4, { ...given, e: 'o' }], [2, given]];

  return {
    moves: {
      relic: { beats: { 0: fetch, 1: hurl }, recovery: risen },
      offertory: { beats: { 0: hopped, 1: kick }, recovery: setDown },
      crucible: { beats: { 0: shot }, recovery: holstered },
      diesIrae: { beats: { 0: shot }, recovery: holstered },
      prostration: { beats: { 0: signs }, recovery: () => [[0.3, given], [1, GUARD]] },
    },
    tools: { u, S, lowered, load, off, fly },
  };
}

/** A piece that is thrown with both hands turns him to neither side: what the body behind a blow does (bossBody.js: it winds the
 *  chest away from the hand that strikes) is read off the move's `part`, one fist; and two tons leave his hands without taking him
 *  along as far as a punch into the air does. `D`: the drawn body. */
export function bothHands(D) {
  const read = D.body._read;
  D.body._read = (act, i) => {
    const old = !D.body.sig[i]?.read, g = read.call(D.body, act, i);
    if (g && old && act.beats[i]?.def?.fsRelic === 'throw') {
      g.turn = 0;
      g.right = g.left = true;
      g.size *= 0.6;
    }
    return g;
  };
}
