import { DIM } from '../../player/heroDims.js';
import { P } from '../../player/anim.js';

// HALCYON'S CLIPS AS THEY ARE DRAWN (moves.js CLIPS, `?anatomy=poses`; duelist/twin.js hangTwins): [t seconds, pose]. Each is as long as
// the fight's own and does each thing when that one does it.
//
//   his guards    both fists stood over his brow and his thighs were level: it read as giving up. He takes a sword on ONE forearm,
//                 across before his chin, that shoulder behind it and his eyes past it; the other fist stays at his belt (in the first
//                 phase it does not even come out of the fold: `tucked`)
//   the lock      the forearm across, the other fist behind its wrist, his weight leaned into it from the toes up
//   struck        thrown back, then folded over the blow with his hips behind his feet (he sat down on nothing)
//   the wreck     on his hands and his knees, an elbow that gives, a foot under him, a hand on that knee
//   the eyes      the heels of both hands on them, his elbows close, bent over
//
// Off the floor his legs hang by themselves (airLegs.js): what stands here is how he stands.

const ANK = DIM.ankle;
const EVEN = { roll: 0, hip: 0, hipX: 0, hipZ: 0, spZ: 0, hdZ: 0, bX: 0 };

/** On the street under a blow: over both feet, a knee giving. */
const SET = { ...EVEN, rF: [-0.13, ANK, -0.06], lF: [0.14, ANK, 0.1], rK: [-0.25, 0, 1], lK: [0.3, 0, 1], rFy: -0.3, lFy: 0.24, flat: 1 };
/** A fist at his belt, the elbow behind it. */
const BELT = { rH: [-0.07, -0.36, 0.02], rP: [-0.7, -0.1, -0.7] }, BELT_L = { lH: [0.07, -0.36, 0.02], lP: [0.7, -0.1, -0.7] };
const WARD_L = { ...SET, ...BELT, bY: -0.03, bZ: 0.01, yaw: -0.26, spY: -0.14, pitch: 0.03, spX: 0.03, hdX: 0.02, hdY: 0.36, lH: [-0.05, 0.16, 0.31], lP: [0.9, -0.42, 0.1] };
const WARD_R = { ...SET, ...BELT_L, bY: -0.03, bZ: 0.01, yaw: 0.22, spY: 0.16, pitch: 0.03, spX: 0.03, hdX: 0.02, hdY: -0.32, rH: [0.05, 0.16, 0.31], rP: [-0.9, -0.42, 0.1] };
/** From over him: the forearm above his brow, and both knees. */
const WARD_HIGH = { ...SET, ...BELT, bY: -0.07, bZ: 0, yaw: -0.16, spY: -0.1, pitch: 0, spX: -0.04, hdX: -0.04, hdY: 0.22, lH: [-0.15, 0.37, 0.28], lP: [1, -0.25, 0.1] };
/** The contact is the first frame (a hit-stop holds it); the arm, the chest and a knee give, and stand again. */
const met = (W, end) => [
  [0, W],
  [0.07, { ...W, e: 'o', bY: W.bY - 0.045, bZ: W.bZ - 0.05, pitch: W.pitch - 0.05, spX: W.spX - 0.05, ...soft(W, 0.82) }],
  [0.2, { ...W, bZ: W.bZ - 0.02 }],
  [end, { ...W, bY: W.bY + 0.02, bZ: 0, ...soft(W, 0.94) }],
];
/** The arm that took it, bent to `k` of its reach. */
function soft(W, k) {
  const f = W === WARD_R ? 'rH' : 'lH', h = W[f];
  return { [f]: [h[0], h[1] - 0.02 * (1 - k), h[2] * k] };
}
/** The back of his forearm beats it aside and across him; his other shoulder is behind him then, for what comes next. */
const BEAT = { ...SET, ...BELT, bY: -0.05, bZ: 0.05, yaw: -0.46, spY: -0.22, pitch: 0.08, spX: 0.03, hdX: 0, hdY: 0.62, lH: [-0.27, 0.03, 0.37], lP: [0.5, -0.72, 0.2], rH: [-0.11, -0.24, -0.08], rP: [-0.7, 0, -0.75] };
const PRESS = {
  ...EVEN, bY: -0.05, bZ: 0.02, yaw: -0.12, spY: -0.08, pitch: 0.32, spX: 0.06, hdX: -0.2, hdY: 0.16, flat: 0,
  lH: [-0.21, 0.08, 0.37], lP: [0.92, -0.35, 0.1], rH: [0.07, 0.02, 0.35], rP: [-0.75, -0.62, -0.1],
  rF: [-0.11, ANK + 0.16, -0.02], lF: [0.12, ANK + 0.02, -0.42], rK: [-0.12, 0.2, 1], lK: [0.12, 0, 1], rFy: -0.12, lFy: 0.12,
};

// ---------------------------------------------------------------- struck
const BACK = { rF: [-0.15, ANK, -0.3], lF: [0.15, ANK, 0.12], rK: [-0.25, 0, 1], lK: [0.25, 0, 1], rFy: -0.35, lFy: 0.15, flat: 1 };
const FLUNG = { ...EVEN, ...BACK, bY: -0.07, bZ: -0.09, yaw: -0.12, spY: 0, pitch: -0.13, spX: -0.12, hdX: -0.1, hdY: 0.1, rH: [-0.25, -0.24, 0.13], rP: [-0.7, -0.2, -0.65], lH: [0.27, -0.2, 0.16], lP: [0.7, -0.2, -0.65] };
const FOLD = { ...EVEN, ...BACK, bY: -0.07, bZ: -0.05, yaw: -0.14, spY: 0, pitch: 0.28, spX: 0.34, hdX: 0.04, hdY: 0.12, rH: [-0.04, -0.33, 0.2], rP: [-0.75, -0.25, -0.6], lH: [0.0, -0.24, 0.24], lP: [0.75, -0.4, -0.5] };

// ---------------------------------------------------------------- in the wreck
const DOWN = { ...EVEN, yaw: 0, spY: 0, hdY: 0, flat: 0, rFy: -0.05, lFy: 0.05 };
/** On his way into it: the arms out before him, the legs behind. */
const THROWN = {
  ...DOWN, bY: -0.12, bZ: 0, pitch: 1.12, spX: -0.12, hdX: -0.4, rH: [-0.08, 0.3, 0.42], rP: [-0.8, -0.3, -0.3], lH: [0.12, 0.18, 0.46], lP: [0.8, -0.4, -0.3],
  rF: [-0.13, 0.62, -0.72], lF: [0.14, 0.46, -0.8], rK: [-0.15, -0.6, 0.6], lK: [0.15, -0.6, 0.6],
};
const LOW = {
  ...DOWN, bY: -0.735, bZ: 0, pitch: 1.43, spX: -0.1, hdX: 0, hdY: 0.35, rH: [-0.15, -0.1, 0.26], rP: [-0.7, 0.7, -0.3], lH: [0.17, -0.17, 0.24], lP: [0.7, 0.7, -0.3],
  rF: [-0.13, 0.12, -0.86], lF: [0.16, 0.12, -0.78], rK: [-0.3, -0.8, 0.4], lK: [0.36, -0.8, 0.4],
};
/** On his hands and knees, the arms long under his shoulders. */
const FOURS = {
  ...DOWN, bY: -0.5, bZ: 0, pitch: 1.24, spX: 0.08, hdX: 0.34, rH: [-0.05, -0.13, 0.53], rP: [-0.9, 0.1, -0.4], lH: [0.06, -0.165, 0.52], lP: [0.9, 0.1, -0.4],
  rF: [-0.12, 0.13, -0.56], lF: [0.14, 0.13, -0.6], rK: [-0.1, -0.8, 0.5], lK: [0.1, -0.8, 0.5],
};
/** … and his left elbow gives. */
const GIVES = { ...FOURS, bY: -0.54, bX: 0.02, spY: -0.2, hdX: 0.42, hdZ: -0.08, lH: [0.1, -0.14, 0.41], lP: [0.95, 0.25, -0.2] };

// ---------------------------------------------------------------- his own light in his eyes
const EYES = { rP: [-0.45, -0.88, 0.15], lP: [0.45, -0.88, 0.15] };
const SEARED = { ...EVEN, ...BACK, ...EYES, bY: -0.09, bZ: -0.07, yaw: 0, spY: 0, pitch: -0.12, spX: -0.12, hdX: -0.1, hdY: 0, rH: [0.128, 0.225, 0.055], lH: [-0.128, 0.225, 0.055] };
const BENT = { ...EVEN, ...BACK, ...EYES, bY: -0.13, bZ: -0.08, yaw: 0, spY: 0, pitch: 0.26, spX: 0.26, hdX: 0.24, hdY: 0, rH: [0.128, 0.15, 0.165], lH: [-0.128, 0.15, 0.165] };

/** The clips of his own, over `HOME` (his guard), the arms folded (`FOLDED`), one knee on the street (`KNEE`), his legs in the air (`HANG`). */
export function drawnClips({ HOME, HANG, FOLDED, KNEE }) {
  const AIR = { ...HANG, ...EVEN, ...FOLDED, yaw: 0, spY: 0, hdY: 0, bZ: 0 };
  /** Coming down he looks at who stands there, his legs long after him. */
  const SINKS = { ...AIR, bY: 0, pitch: -0.05, spX: -0.03, hdX: 0.36, rF: [-0.1, ANK + 0.16, -0.06], lF: [0.115, ANK, -0.2], rK: [-0.1, 0.1, 1], flat: 0.02 };
  const HERE = { ...AIR, bY: -0.02, pitch: -0.04, spX: -0.04, hdX: 0.04 };
  /** One hand out of the fold, the forearm up, away from his chest: come on. */
  const CALL = { ...HERE, spY: -0.12, hdX: -0.04, hdZ: 0.05, lH: [0.21, -0.1, 0.33], lP: [0.4, -0.9, -0.1] };
  return {
    ward: met(WARD_L, 0.34),
    wardR: met(WARD_R, 0.34),
    wardHigh: met(WARD_HIGH, 0.38),
    clash: met(WARD_L, 0.26),
    wardHold: [[0, { ...WARD_L, bY: -0.01 }]],
    deflect: [[0, { ...WARD_L, yaw: -0.2 }], [0.07, { ...BEAT, e: 'o' }], [0.17, { ...BEAT, bZ: 0.07, yaw: -0.5, rH: [-0.12, -0.22, -0.13] }]],
    lock: [[0.1, { ...PRESS, e: 'o' }], [3, { ...PRESS, bZ: 0.05, pitch: 0.36 }]],
    flinch: [[0.07, { e: 'o', spX: -0.07, hdX: -0.04, bZ: -0.03, yaw: -0.16, hdY: 0.14 }]],
    stagger: [[0.1, { ...FLUNG, e: 'o' }], [0.3, FOLD], [0.46, { ...FOLD, spX: 0.26, hdX: -0.1 }], [0.68, { ...HOME, ...BACK, bY: -0.02, bZ: -0.02, pitch: 0.03, rH: [-0.08, -0.44, 0.1], lH: [0.07, -0.42, 0.14] }]],
    recoil: [
      [0.1, { ...FLUNG, e: 'o', yaw: -0.48, spY: -0.12, hdY: 0.5, rH: [-0.26, 0.24, 0.06], rP: [-0.8, 0.1, -0.6], lH: [0.2, -0.3, 0.14] }],
      [0.34, { ...FLUNG, yaw: -0.36, hdY: 0.38, bY: -0.1, pitch: 0.02, spX: 0.06, hdX: 0.02, rH: [-0.27, -0.12, 0.12], rP: [-0.75, -0.2, -0.6], lH: [0.1, -0.38, 0.12] }],
      [0.62, { ...FLUNG, yaw: -0.26, hdY: 0.26, bY: -0.05, bZ: -0.04, pitch: 0.06, spX: 0.06, hdX: 0, rH: [-0.12, -0.4, 0.1], lH: [0.08, -0.42, 0.1] }],
    ],
    reeling: [
      [0.12, { ...FLUNG, e: 'o', bZ: -0.13, pitch: -0.24, spX: -0.18, hdX: -0.2, yaw: -0.24, hdY: 0.2, rH: [-0.38, -0.02, 0.0], rP: [-0.7, -0.1, -0.7], lH: [0.38, -0.06, 0.02], lP: [0.7, -0.1, -0.7] }],
      [0.4, { ...FOLD, bY: -0.14, bZ: -0.1, pitch: 0.24, spX: 0.26, hdX: 0.16, rH: [-0.08, -0.42, 0.18], lH: [0.06, -0.4, 0.2] }],
      [0.78, { ...FOLD, bY: -0.12, bZ: -0.08, pitch: 0.2, spX: 0.22, hdX: 0.1, rH: [-0.08, -0.43, 0.16], lH: [0.06, -0.41, 0.18] }],
      [1.12, { ...FOLD, bY: -0.05, bZ: -0.03, pitch: 0.06, spX: 0.05, hdX: -0.05, rH: [-0.08, -0.45, 0.1], lH: [0.08, -0.45, 0.1] }],
    ],
    crashed: [
      [0, THROWN],
      [0.12, { ...THROWN, bY: -0.36, pitch: 1.24, roll: 0.16, hdX: -0.2, rH: [-0.1, 0.1, 0.46], lH: [0.12, 0.02, 0.44], rF: [-0.13, 0.4, -0.84], lF: [0.14, 0.3, -0.86] }],
      [0.25, { ...LOW, e: 'o' }],
      [0.44, { ...LOW, bY: -0.72, hdX: 0.1, hdY: 0.2 }],
      [0.68, FOURS],
      [0.8, GIVES],
      [1.0, FOURS],
      [1.15, { ...FOURS, bY: -0.495, spX: 0.05, hdX: 0.04 }],
      [1.26, { ...KNEE, bY: -0.44, bZ: 0.02, pitch: 0.82, spX: 0.2, hdX: -0.1, rF: [-0.15, ANK + 0.14, 0.12], flat: 0.6, rH: [-0.04, -0.34, 0.3], lH: [0.08, -0.36, 0.38], lP: [0.85, 0, -0.5] }],
      [1.38, { ...KNEE, pitch: 0.44, spX: 0.2, hdX: 0, rH: [-0.08, -0.22, 0.3], lH: [0.1, -0.42, 0.18] }],
      [1.6, { ...KNEE, bY: -0.24, bZ: 0.08, pitch: 0.3, spX: 0.12, hdX: -0.06, lF: [0.13, ANK + 0.12, -0.3], rF: [-0.14, ANK, 0.3], rH: [-0.08, -0.33, 0.22], lH: [0.09, -0.42, 0.12] }],
    ],
    blinded: [
      [0.1, { ...SEARED, e: 'o' }],
      [0.42, BENT],
      [0.66, { ...BENT, bY: -0.15, pitch: 0.3, hdY: 0.12, spY: 0.05 }],
      [0.9, { ...BENT, bY: -0.14, pitch: 0.28, hdY: -0.1, spY: -0.04 }],
      [1.12, { ...BENT, bY: -0.12, pitch: 0.24, spX: 0.22, hdX: 0.2 }],
      [1.34, { ...EVEN, ...BACK, bY: -0.07, bZ: -0.03, yaw: -0.05, spY: 0, pitch: 0.1, spX: 0.08, hdX: 0.14, hdY: 0.05, rH: [-0.02, -0.26, 0.24], rP: [-0.75, -0.6, -0.2], lH: [0.03, -0.24, 0.26], lP: [0.75, -0.6, -0.2] }],
    ],
    meditate: [[0, { ...HERE, hdX: 0.3 }]],
    intro: [
      [0, SINKS],
      [1.0, { ...SINKS, hdX: 0.3 }],
      [1.36, { ...HERE, bY: -0.1, pitch: 0.02, hdX: 0.12, rF: [-0.1, ANK + 0.36, 0.14], lF: [0.12, ANK + 0.02, -0.03] }],
      [1.6, HERE],
      [1.8, CALL],
      [1.94, { ...CALL, lH: [0.17, 0.0, 0.3] }],
      [2.06, { ...CALL, lH: [0.2, -0.08, 0.32] }],
      [2.18, { ...CALL, lH: [0.14, 0.0, 0.29] }],
      [2.4, HERE],
    ],
  };
}

const FREE = { ward: 1, wardHigh: 1, clash: 1, deflect: 1, wardR: 2, flinch: 3, backstep: 3, sidestep: 3 }; // (1 his right arm, 2 his left)
/** In the first phase the arms he does not need stay folded (`armsK`, flight.js; `F`: the fold). No allocation. */
export function tucked(p, A, F) {
  const d = A.host, k = d?.mode === 'react' ? Math.min(1, Math.max(0, A.player?.armsK ?? 0)) : 0, n = k > 0.01 ? FREE[d.brain?.react?.kind] ?? 0 : 0;
  if (!n) return;
  for (let i = 0; i < 3; i++) {
    if (n & 1) (p[P.rH + i] += (F.rH[i] - p[P.rH + i]) * k), (p[P.rP + i] += (F.rP[i] - p[P.rP + i]) * k);
    if (n & 2) (p[P.lH + i] += (F.lH[i] - p[P.lH + i]) * k), (p[P.lP + i] += (F.lP[i] - p[P.lP + i]) * k);
  }
}

/** Buried in the wreck his clip stands for a second or two (flight.js): he breathes in it. */
export function heaves(p, A) {
  const d = A.host, R = d?.mode === 'react' ? d.brain?.react : null;
  if (R?.kind !== 'crashed') return;
  const t = R.t, w = Math.min(1, Math.max(0, (t - 0.9) / 0.2)) * Math.min(1, Math.max(0, (1.26 - t) / 0.1));
  if (!(w > 0)) return;
  const a = Math.sin(A.time * 5.4), b = Math.sin(A.time * 5.4 - 0.7), s = Math.sin(A.time * 47) * (0.5 + 0.5 * a);
  p[P.spX] += 0.05 * a * w;
  p[P.bodyY] += (0.012 * a + 0.002 * s) * w;
  p[P.hdX] -= 0.08 * b * w;
  p[P.spY] += 0.02 * Math.sin(A.time * 2.1) * w;
}

const AT_ONCE = new Set(['ward', 'wardR', 'wardHigh', 'clash', 'deflect']);
/** What those need of the layers under them (`D`: his DrawnBody; duelist/drawnReact.js, where it is, and joints.js). */
export function struck(D) {
  const B = D.B, R = B.reacts, J = B.joints, d = D.d, own = () => !!B.pieces?.poses;
  let down = 0, mine = 1;
  const { before, _begin: begin, _slack: slack, _hang: hang, wave } = R ?? {};
  const prone = (dt) => {
    // (on his hands and knees his hips go no higher for his knees, and those are not over his feet)
    const r = d.mode === 'react' && d.brain.react?.kind === 'crashed' ? d.brain.react : null, to = own() && r && r.t < 1.2 ? 1 : 0;
    down += (to - down) * (dt > 0 ? 1 - Math.exp(-dt / 0.04) : 0);
  };
  if (J) Object.defineProperty(J, 'mine', { configurable: true, get: () => mine * (1 - down), set: (v) => void (mine = v) });
  if (!R) return;
  R.before = (dt) => {
    before.call(R, dt);
    prone(dt);
    // (a reaction that began on the street, and flight.js takes him up out of it: his legs are in the air then, airLegs.js)
    if (own() && R.on && !R.g && d.position.y > 0.03) (R.on = false), (R.air = true);
  };
  R._begin = (r, kind) => {
    begin.call(R, r, kind);
    if (!own() || !AT_ONCE.has(kind)) return;
    // (what meets a blade is there in that frame, its elbow with it)
    B.elbowR.ok = B.elbowL.ok = false;
    for (const a of R.arm) a.ok = false;
  };
  R._slack = (p) => (own() && R.kind === 'blinded' ? undefined : slack.call(R, p)); // (one whose eyes burn does not let his arms hang)
  // (his legs in the air: airLegs.js)
  R._hang = (p, k) => (own() ? undefined : hang.call(R, p, k));
  R.wave = (p) => {
    wave.call(R, p);
    if (d.airLegs?.late) d.airLegs.floor(p);
    return p;
  };
}
