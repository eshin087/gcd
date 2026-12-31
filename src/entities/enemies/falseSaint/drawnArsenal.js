import { elbowOut, lineIn, handOn, between, putHand, onThigh, ANK } from './drawnPose.js';

// ANSELM'S ARSENAL, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the drawn twins of moves/arsenal.js. The keys say how he stands to
// fire: the feet apart along the line of fire, the hips low between them, the shoulder behind the gun. Which way the barrel points to
// a hair, what a shot does to him, how he goes with a beam and where the left hand takes the gun are drawnGuns.js's, after the pose.
//
// Model metres; `out` (the upper arm) and `line` (the forearm, and the barrel on it) are ways in the room, +z at the hero.
// A stance to fire from has its rear leg for a strut (`strut`, drawnPose.js): straight, that heel down. Hips lower than about bY -0.15
// would lift the heel over it, and the knee would sink to the plates (duelist/joints.js).

/** @param G the drawn guard  @param T what drawnMelee.js throws a blow with  @param O the boosters' poses in the air (drawnBoost.js) */
export function arsenalKeys(G, T, O) {
  const { W, GUARD, PALM } = T, { mix, hang, three, risen, crouch, push, rise } = O;
  /** The gun arm laid: the upper arm along `out`, the forearm along `line`. */
  const gun = (k, out, line, how = 'fist') => handOn(elbowOut(k, 'R', lineIn(k, out), lineIn(k, line)), how);
  /** On the way home: the gun down off its line, the weight up off the brace. */
  const lowered = (k, u = 0.42) => [[u, { ...between(k, GUARD, 0.45), bY: k.bY * 0.75 - 0.03, e: 'o' }], [1, GUARD]];
  const FLAT = [0, -0.05, 1];

  // ---------------------------------------------------------------- poured from the arm (Pentecost, Absolution)
  /** The hand drawn back past the hip, the nozzle at the hero already, the left hand out before him, the weight on the rear leg. */
  const draw = (k, how) => gun(W({
    bX: -0.03, bZ: -0.12 - 0.05 * k, bY: -0.115 - 0.02 * k, pitch: 0.03, yaw: -0.5 - 0.1 * k, hip: -0.13, spY: -0.13 - 0.09 * k,
    atL: [0.05, 1.2, 0.5], lP: [0.5, -0.86, 0], rF: [-0.28, -0.35], rFy: -0.75, lF: [0.22, 0.27], lFy: 0.12,
  }), [-0.5, -0.62, -0.6], [0.04, -0.02, 1], how);
  /** The arm driven out along the beam off that leg, the left hand under it. */
  const pour = (k, how, p = {}) => gun(W({
    bX: 0.03, bZ: 0.09 + 0.015 * k, bY: -0.12 - 0.006 * k, pitch: 0.15, spX: 0.05, yaw: -0.02, hip: 0.08, spY: 0.05, atL: [-0.06, 1.02, 0.62], lP: [0.7, -0.7, 0],
    strut: 'R', rF: [-0.25, 0], rFy: -0.45, lF: [0.2, 0.42], lFy: 0.15, ...p,
  }), [0.2, -0.42, 0.88], [0.02, -0.06, 1], how);
  const beam = (palm) => (old, b, beats, phase) => {
    const how = palm && phase >= 4 ? { palm: 1.25 } : 'fist', c = b.def.cock, d0 = draw(0.3, how), d1 = draw(1, how), h = pour(0, how), o = pour(1, how), at = (x) => c + (1 - c) * x;
    // (Absolution walks through its beam: shorter steps, higher on his legs)
    if (palm) Object.assign(o, pour(1, how, { strut: '', bZ: 0.04, bY: -0.045, pitch: 0.12, rF: [-0.21, -0.23], lF: [0.17, 0.26] }));
    return [[c * 0.22, { ...mix(GUARD, d0, 0.5), gather: true }], [c * 0.55, d0], [c, d1], [at(0.35), { ...mix(d1, h, 0.32), bY: h.bY + 0.02 }], [at(0.72), mix(d1, h, 0.8)], [1, { ...h, e: 'l' }], [1.12, { ...h, bZ: h.bZ - 0.02, e: 'o' }], [palm ? 1.32 : 1.6, o], [2, { ...o, bZ: o.bZ + 0.01 }]];
  };

  // ---------------------------------------------------------------- the bolter at the hip (Triptych)
  const bolter = (p = {}) => gun(W({
    bX: 0.02, bZ: 0.02, bY: -0.15, pitch: 0.1, spX: 0.05, yaw: -0.46, hip: -0.08, spY: -0.1, atL: [-0.13, 0.98, 0.3], lP: [0.7, -0.7, 0.1],
    strut: 'R', rF: [-0.27, 0], rFy: -0.8, lF: [0.2, 0.34], lFy: 0.1, ...p,
  }), [-0.38, -0.8, -0.46], FLAT);
  /** … as it unfolds: the forearm up across him, the weight back. */
  const port = gun(W({ bX: -0.02, bZ: -0.05, bY: -0.14, pitch: 0.03, yaw: -0.42, hip: -0.08, spY: -0.1, hdX: 0.16, atL: [0.04, 1.02, 0.34], lP: [0.7, -0.7, 0], rF: [-0.27, -0.3], rFy: -0.7, lF: [0.2, 0.26], lFy: 0.15 }), [-0.5, -0.82, -0.1], [0.42, 0.6, 0.68]);
  const bolt = (old, b) => {
    const k = b.index, a = bolter({ bZ: 0.02 + 0.012 * k, bY: -0.145 - 0.004 * k }), n = bolter({ bZ: 0.034 + 0.012 * k, bY: -0.15 - 0.004 * k, pitch: 0.12 });
    return k === 0 ? [[0.14, { ...mix(GUARD, port, 0.5), gather: true }], [0.3, port], [0.5, a], [1, n], [2, n]] : [[0.3, a], [0.7, n], [2, n]];
  };

  // ---------------------------------------------------------------- lobbed off the forearm (Aspergill)
  const SIDE = [0, 1, -1]; // (the first on the hero, then one to either side of him: arsenal.js _grenade)
  /** The elbow out ahead of his ribs and the tube up from it, the left hand under the drum. `k`: how far he sinks into the shot, `s`: the
   *  side it goes to (+ his left): his chest goes there first. */
  const lob = (k, s = 0) => gun(W({
    bX: 0.02 * s, bZ: -0.02 - 0.03 * k, bY: -0.12 - 0.08 * k, pitch: 0.02 + 0.07 * k, spX: -0.02 + 0.05 * k, yaw: -0.36 + 0.13 * s, hip: -0.08 + 0.05 * s, spY: -0.1 + 0.1 * s, atL: [-0.08 + 0.05 * s, 1.04, 0.36], lP: [0.6, -0.8, 0],
    rF: [-0.27, -0.27], rFy: -0.7, lF: [0.21, 0.26], lFy: 0.15,
  }), [-0.38 + 0.14 * s, -0.74, 0.56], [0.33 * s, 0.72, 0.69 - 0.05 * Math.abs(s)]);
  /** The sleeve tears: the arm before him, his eyes down on it for a moment. */
  const bared = gun(W({ bZ: -0.02, bY: -0.13, pitch: 0.03, yaw: -0.36, hip: -0.06, spY: -0.06, hdX: 0.34, hdY: 0.22, atL: [0.06, 1.0, 0.36], lP: [0.6, -0.8, 0], rF: [-0.27, -0.24], rFy: -0.65, lF: [0.21, 0.24], lFy: 0.15 }), [-0.5, -0.84, 0.05], [0.3, 0.34, 0.86]);
  const grenade = (old, b) => {
    // (he gives at the knees before each and comes up with it)
    const c = b.def.cock, s = SIDE[b.index] ?? 0, up = lob(0.1, s);
    return [...(b.index === 0 ? [[0.12, { ...mix(GUARD, bared, 0.55), gather: true }], [0.3, bared], [0.52, up]] : [[0.4, up]]), [c + 0.07, lob(1, s)], [1, { ...lob(0.6, s), e: 'l' }], [1.5, { ...lob(-0.15, s), e: 'o' }], [2, up]];
  };

  // ---------------------------------------------------------------- the rifle (Verdict)
  /** The arm out along the barrel and down at the mark, the chest turned off it, the left hand under the receiver. */
  const rifle = (k, p = {}) => gun(W({
    bX: 0.02, bZ: -0.02 + 0.03 * k, bY: -0.13 - 0.02 * k, pitch: 0.08 + 0.03 * k, spX: 0.05, yaw: -0.44, hip: -0.1, spY: -0.12, hdX: 0.14, atL: [-0.1, 0.98, 0.5], lP: [0.6, -0.8, 0.1],
    strut: 'R', rF: [-0.28, 0], rFy: -0.8, lF: [0.2, 0.36], lFy: 0.05, ...p,
  }), [0.0, -0.5, 0.86], [0.02, -0.32, 0.95]);
  const long = gun(W({ bX: -0.03, bZ: -0.07, bY: -0.15, pitch: 0.03, yaw: -0.46, hip: -0.1, spY: -0.12, hdX: 0.1, atL: [0.06, 1.06, 0.42], lP: [0.6, -0.8, 0], rF: [-0.28, -0.32], rFy: -0.75, lF: [0.21, 0.28], lFy: 0.1 }), [-0.5, -0.7, -0.35], [0.1, 0.3, 0.95]);
  const verdict = () => [[0.08, { ...mix(GUARD, long, 0.5), gather: true }], [0.17, long], [0.3, rifle(0)], [0.85, rifle(0.8)], [1, rifle(1)], [2, rifle(0.9)]];
  const sentenced = () => [[0.42, rifle(0.8)], [0.62, { ...rifle(0.5), e: 's' }], [0.84, { ...between(rifle(0), GUARD, 0.6), bY: -0.17 }], [1, GUARD]];

  // ---------------------------------------------------------------- his eye (Vigil)
  /** Square on both feet with the hands low and open at his sides: nothing of him strikes but his face. */
  const eye = (k, p = {}) => W({
    bZ: 0.02 * k, bY: -0.13 - 0.05 * k, pitch: 0.05 + 0.05 * k, spX: 0.03 + 0.03 * k, yaw: -0.16, hip: -0.04, spY: 0, hdX: 0.12 + 0.12 * k,
    rHc: [-0.16 - 0.03 * k, -0.42, 0.12], rPc: [-0.6, -0.1, -0.8], lHc: [0.17 + 0.03 * k, -0.4, 0.18], lPc: [0.6, -0.1, -0.8], hand: { palm: 0.35 }, thumb: [-0.9, 0.1, 0.4],
    rF: [-0.28, -0.24], rFy: -0.5, lF: [0.25, 0.26], lFy: 0.25, ...p,
  });
  const vigil = () => [[0.14, { ...mix(GUARD, eye(0), 0.5), gather: true }], [0.4, eye(0.2)], [0.8, eye(0.8)], [1, { ...eye(1), e: 'l' }], [1.8, eye(1.1)], [2, eye(1)]];

  // ---------------------------------------------------------------- off the shoulder (Choir, Kyrie)
  const rack = (k, p = {}) => W({
    bX: -0.01, bZ: 0.0, bY: -0.115 - 0.015 * k, pitch: -0.02, spX: -0.05, yaw: 0.12, hip: 0.04, spY: 0.06, hdX: 0.1, rH: [-0.24, -0.38, 0.06], rP: [-0.7, -0.1, -0.7], lH: [0.2, -0.38, 0.14], lP: [0.75, -0.2, -0.6],
    strut: 'R', rF: [-0.29, 0], rFy: -0.45, lF: [0.27, 0.3], lFy: 0.3, ...p,
  });
  /** The barrage's stand (the owner's: leant back so that the cannon on him points up along the shells' arc, the right hand set on the
   *  thigh): the rear leg is the strut of it, long behind him, where the old one sat over a chair; the left hand is at the cannon's side.
   *  `bare`: the forearm is a gun by then, a barrel longer than his hand was: it hangs out beside that leg, or it went through it. */
  const mortar = (k, p = {}, bare = false) => {
    const o = W({
      bX: -0.01, bZ: 0.03 - 0.02 * k, bY: -0.125 - 0.02 * k, pitch: -0.15, spX: -0.22 - 0.03 * k, yaw: 0.2, hip: 0.02, spY: 0.05, hdX: 0.26, lHc: [0.17, 0.13, 0.05], lPc: [0.8, -0.5, -0.1],
      strut: 'R', rF: [-0.31, 0], rFy: -0.5, lF: [0.29, 0.34], lFy: 0.3, ...p,
    });
    if (bare) return { ...o, rH: [-0.21, -0.45, 0.02], rP: [-0.3, 0, -1] };
    return handOn({ ...putHand(o, 'R', onThigh(o, 'R')), rP: [-0.85, 0.1, -0.5] }, { palm: 0.5 });
  };
  const shelled = (old, b, beats, phase) => {
    const c = b.def.cock, bare = phase > 3, stand = (k) => mortar(k, {}, bare);
    // (the rows go through him as recoil, drawnGuns.js; the great one drives him down on that leg)
    if (b.index === 0) return [[0.16, { ...mix(GUARD, stand(0), 0.5), gather: true }], [0.42, stand(0)], [c, stand(0.6)], [1, { ...stand(0.7), e: 'l' }], [2, stand(0.6)]];
    return [[0.3, stand(0.5)], [0.6, stand(0.7)], [0.86, stand(0.6)], [0.94, stand(1)], [1, { ...stand(1), e: 'l' }], [1.35, { ...stand(1.9), e: 'o' }], [2, stand(0.8)]];
  };
  const choir = (old, b) => [[0.18, { ...mix(GUARD, rack(0), 0.5), gather: true }], [0.42, rack(0.3)], [b.def.cock, rack(1)], [1, { ...rack(1), e: 'l' }], [2, rack(1.05)]];

  // ---------------------------------------------------------------- the pass (Passing Bell)
  /** Hung on his back's jets: pitched along the line, one leg behind the other, the arms along his sides. */
  const hung = (k) => W({
    bY: -0.02, pitch: 0.24 + 0.14 * k, yaw: 0, hip: 0, spX: 0.04, spY: 0, hdX: 0.3 + 0.12 * k, rHc: [-0.16, -0.46, -0.12 - 0.06 * k], rPc: [-0.5, 0, -0.85], lHc: [0.16, -0.46, -0.12 - 0.06 * k], lPc: [0.5, 0, -0.85],
    rF: [-0.1, 0.06, -0.2 - 0.1 * k], rFy: 0, rK: [-0.1, -0.1, 1], lF: [0.1, 0.15 + 0.03 * k, -0.08 - 0.06 * k], lFy: 0, lK: [0.12, 0.1, 1], flat: 0.05,
  });
  /** Laid out along it, his eyes down on the cut, the legs long behind him. */
  const laid = W({
    bY: -0.05, bZ: 0.04, pitch: 1.0, yaw: 0, hip: 0, spX: 0.02, spY: 0, hdX: 0.1, rHc: [-0.14, -0.47, -0.16], rPc: [-0.5, 0, -0.85], lHc: [0.14, -0.47, -0.16], lPc: [0.5, 0, -0.85],
    rF: [-0.08, 0.5, -0.81], rFy: 0, rK: [-0.05, -0.8, 0.6], lF: [0.09, 0.42, -0.7], lFy: 0, lK: [0.08, -0.6, 0.8], flat: 0,
  });
  /** The legs brought under him to land. */
  const open = W({
    bY: -0.1, pitch: 0.5, spX: 0.08, yaw: -0.06, hip: 0, spY: 0, hdX: -0.26, rHc: [-0.22, -0.3, 0.06], rPc: [-0.8, 0, -0.6], lHc: [0.26, -0.26, 0.04], lPc: [0.8, 0.1, -0.6],
    rF: [-0.16, 0.24, -0.44], rFy: -0.1, rK: [-0.12, -0.4, 0.9], lF: [0.18, 0.12, 0.26], lFy: 0.12, lK: [0.2, 0.25, 1], flat: 0.5,
  });
  const bell = (old, b) => {
    const r = old[1][0]; // (up by there, moves/arsenal.js `rise`)
    return [[0.04, crouch], [0.1, { ...push, e: 'o' }], [r * 0.7, rise], [r + 0.06, hung(0.2)], [0.76, hung(1)], [0.84, between(hung(1), laid, 0.5)], [0.95, laid], [1.5, laid], [1.7, between(laid, open, 0.55)], [1.86, open], [2, { ...three(0.5), e: 'l' }]];
  };
  // (he comes down in the last frame of it: the rest of the give, and the hand on the plates, belong to the way up)
  const rung = () => [[0.12, { ...three(1), e: 'o' }], [0.3, three(0.95)], ...risen(0.3, 1)().slice(1)];

  // ---------------------------------------------------------------- everything he has (Revelation)
  /** Both hands drawn back to the hips, the chest lifted off the core. */
  const gathered = (k) => W({
    bZ: -0.09 - 0.03 * k, bY: -0.115 - 0.03 * k, pitch: 0.02, spX: -0.06 - 0.06 * k, yaw: -0.05, hip: 0, spY: 0, hdX: 0.08 + 0.06 * k,
    rHc: [-0.14, -0.27, -0.04 - 0.04 * k], rPc: [-0.4, 0, -0.95], lHc: [0.14, -0.27, -0.04 - 0.04 * k], lPc: [0.4, 0, -0.95], hand: PALM, rF: [-0.27, -0.33], rFy: -0.45, lF: [0.25, 0.28], lFy: 0.3,
  });
  /** The arms out, `w` m either side: each palm at the end of its own beam. */
  const both = (w, k = 0) => W({
    bZ: 0.08 - 0.05 * (w > 0.2), bY: -0.12, pitch: 0.14 - 0.06 * (w > 0.2), spX: 0.05, yaw: -0.03, hip: 0, spY: 0, atR: [-w, 1.05 + 0.1 * w, 0.72 - 0.42 * w + 0.01 * k], atL: [w, 1.05 + 0.1 * w, 0.72 - 0.42 * w + 0.01 * k],
    rP: [-0.75, -0.65, 0], lP: [0.75, -0.65, 0], hand: { palm: 1.25 }, strut: 'R', rF: [-0.25, 0], rFy: -0.45, lF: [0.21, 0.4], lFy: 0.15,
  });
  const twin = (old, b) => {
    // (the beams light at the cue, spread, and close on the hero by the blow: his arms are out by then, and close with them)
    const lit = (b.flash - b.start) / Math.max(0.1, b.impact - b.start), g0 = gathered(0.2), g = gathered(1), o = both(0.4), h = both(0.1);
    return [[0.14, { ...mix(GUARD, g0, 0.5), gather: true }], [0.3, g0], [lit - 0.24, g], [lit - 0.13, mix(g, o, 0.4)], [lit - 0.02, o], [1, { ...h, e: 'l' }], [1.5, both(0.1, 1)], [2, both(0.1, 1)]];
  };
  /** The arms thrown wide and back, the breast at the hero: what fires is behind it. */
  const bare = (k) => W({
    bZ: 0.05 + 0.02 * k, bY: -0.115 - 0.01 * k, pitch: 0.0, spX: -0.16 - 0.05 * k, yaw: -0.04, hip: 0, spY: 0, hdX: 0.2 + 0.05 * k,
    rHc: [-0.4, -0.2 - 0.03 * k, -0.22], rPc: [-0.3, -0.7, -0.65], lHc: [0.4, -0.2 - 0.03 * k, -0.22], lPc: [0.3, -0.7, -0.65], hand: { palm: 0.15 }, thumb: [0, 0.54, -0.84], strut: 'R', rF: [-0.26, 0], rFy: -0.45, lF: [0.23, 0.38], lFy: 0.2,
  });
  const core = (old, b) => {
    const c = b.def.cock, g = { ...gathered(1), bY: -0.165 }, o = bare(0);
    return [[0.42, g], [c, mix(g, o, 0.7)], [1, { ...o, e: 'l' }], [1.3, bare(0.5)], [2, bare(1)]];
  };

  return {
    moves: {
      pentecost: { beats: { 0: beam(false) }, recovery: () => lowered(pour(1, 'fist')) },
      absolution: { beats: { 0: beam(true) }, recovery: (old, def, phase) => lowered(pour(1, phase >= 4 ? { palm: 1.25 } : 'fist')) },
      triptych: { each: bolt, recovery: () => lowered(bolter({ bZ: 0.04 })) },
      aspergill: { each: grenade, recovery: () => lowered(lob(0)) },
      verdict: { beats: { 0: verdict }, recovery: sentenced },
      vigil: { beats: { 0: vigil }, recovery: () => lowered(eye(1), 0.45) },
      choir: { beats: { 0: choir }, recovery: () => lowered(rack(1), 0.5) },
      kyrie: { each: shelled, recovery: (old, m, phase) => lowered(mortar(0.6, {}, phase > 3), 0.5) },
      passingBell: { beats: { 0: bell }, recovery: rung },
      revelation: { beats: { 0: twin, 1: core }, recovery: () => lowered(bare(1), 0.45) },
    },
    tools: { gun, lowered, bolter, rifle },
  };
}
