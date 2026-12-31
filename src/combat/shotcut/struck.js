// A beam that nothing met gets to him (duel.js, `miss`): his body gives way round it, folded up with his arms, his head and his sword flung out
// toward where it came from, and then it lays him back on it and carries him off, one heel dragged and the other foot torn off the floor; the end
// of it throws him from there onto his back. Poses as anim.js has them (channels `P`; body axes: x his left, z ahead), the first by the eye's
// clock (`Duel.over.rt`): it bends him while the world stands still.
import { smoothstep } from '../../core/math.js';
import { P, kf, to3, v3 } from '../../entities/player/anim.js';
import { DIM } from '../../entities/player/heroDims.js';

const F = DIM.ankle;
const pitch = [0, -0.08, 0.06, -0.24, 0.2, -0.6, 0.5, -0.74];
const hips = [0, -0.1, 0.06, -0.17, 0.2, -0.22, 0.5, -0.24]; // m down
const back = [0, 0.02, 0.06, -0.24, 0.2, -0.34, 0.5, -0.34]; // m behind his feet
const spine = [0, 0.3, 0.06, 1.05, 0.2, 0.72, 0.5, 0.5];
const head = [0, 0, 0.07, 0.62, 0.2, 0.1, 0.32, -0.25, 0.5, -0.2]; // left behind by his chest, and then thrown back after it
const turn = [0, 0, 0.06, -0.12, 0.2, 0.16, 0.5, 0.2]; // (never square on: the light took one shoulder first)
const right = [0, -0.12, -0.26, 0.36, 0.06, -0.3, -0.06, 0.45, 0.2, -0.44, 0.08, 0.3, 0.5, -0.47, 0.12, 0.22];
const left = [0, 0.16, -0.26, 0.3, 0.08, 0.26, 0, 0.47, 0.22, 0.4, 0.18, 0.3, 0.5, 0.43, 0.26, 0.18];
const blade = [0, -0.25, 0.4, 0.88, 0.06, -0.5, 0.42, 0.75, 0.2, -0.86, 0.3, 0.42, 0.5, -0.93, 0.18, 0.3];
const heel = [0, -0.17, F, -0.2, 0.08, -0.2, F, 0.24, 0.2, -0.22, F, 0.44, 0.5, -0.24, F, 0.5];
const torn = [0, 0.16, F, 0.3, 0.08, 0.2, F + 0.08, 0.42, 0.2, 0.25, 0.34, 0.56, 0.5, 0.28, 0.42, 0.6];

/** Where the light ends on him, `t` s after it met him: m ahead of his feet, and m up. */
export const STRUCK = { ahead: [0, 0.42, 0.06, 0.32, 0.2, -0.12, 0.5, -0.22], y: [0, 1.08, 0.2, 1.16, 0.5, 1.16] };

const keys = [], out = [0, 0, 0];
/** The point at `t` on keys [t, x, y, z, …], into `p[i]`…; `s`: x how far it shakes. */
function to(p, i, t, k, s = 0) {
  for (let c = 0; c < 3; c++) {
    keys.length = 0;
    for (let j = 0; j < k.length; j += 4) keys.push(k[j], k[j + 1 + c]);
    p[i + c] = kf(t, keys) + s * (c === 1 ? 1 : 0.4);
  }
}

export function struckPose(p, A) {
  const o = A.player?.game?.shotCut?.duel?.over, t = o ? o.rt : A.t;
  A.poses.guardBreak(p, A);
  // (all of it pours over him: nothing of him is still)
  const q = Math.min(1, t / 0.08), s = q * (0.6 * Math.sin(t * 71) + 0.4 * Math.sin(t * 113 + 1));
  p[P.pitch] = kf(t, pitch) + 0.02 * s;
  p[P.yaw] = p[P.roll] = 0;
  p[P.bodyX] = 0.012 * s;
  p[P.bodyY] = kf(t, hips);
  p[P.bodyZ] = kf(t, back);
  p[P.pelvX] = p[P.pelvY] = p[P.pelvZ] = 0;
  p[P.spX] = kf(t, spine) + 0.05 * s;
  p[P.spY] = kf(t, turn);
  p[P.spZ] = 0.03 * s;
  p[P.hdX] = kf(t, head) + 0.07 * s;
  p[P.hdY] = -0.5 * p[P.spY];
  p[P.hdZ] = 0.05 * s;
  to(p, P.rH, t, right, 0.03 * s);
  to(p, P.lH, t, left, -0.035 * s);
  v3(p, P.rP, -0.8, -0.6, -0.3);
  v3(p, P.lP, 0.8, -0.6, -0.3);
  to(p, P.swD, t, blade, 0.05 * s);
  v3(p, P.swF, 0.2, 1, 0.1);
  p[P.twoHand] = 0;
  p[P.hs] = 0;
  v3(p, P.lD, 0, 0, 0);
  v3(p, P.lN, 0, 0, 0);
  to(p, P.rF, t, heel);
  to(p, P.lF, t, torn, 0.03 * s);
  v3(p, P.rK, -0.25, 0, 1);
  v3(p, P.lK, 0.35, 0.1, 1);
  p[P.rFy] = -0.25;
  p[P.lFy] = 0.35;
  p[P.footFlat] = 0.9;
  p[P.rFf] = 1 - 0.75 * Math.min(1, t / 0.12); // its toes up: it is the heel that drags
  p[P.lFf] = 0;
}

// ... and thrown: folded up once more by the end of it, off his feet, over, and flat on his back; the game's own fall has him from there
const LANDS = 0.32;
const T = {
  pitch: [0, -0.74, 0.1, -0.95, LANDS, -1.48],
  y: [0, -0.24, 0.09, 0.02, 0.17, -0.02, LANDS, -0.85],
  z: [0, -0.34, LANDS, -0.5],
  spine: [0, 0.5, 0.07, 1.05, 0.19, 0.5, LANDS, 0],
  head: [0, -0.2, 0.06, 0.5, 0.19, 0.2, LANDS, -0.12],
  right: [0, -0.47, 0.12, 0.22, 0.07, -0.34, 0, 0.43, 0.19, -0.4, 0.1, 0.36, LANDS, -0.5, 0.05, 0.05],
  left: [0, 0.43, 0.26, 0.18, 0.08, 0.3, 0.08, 0.44, 0.2, 0.36, 0.2, 0.36, LANDS, 0.45, 0.16, 0.1],
  blade: [0, -0.93, 0.18, 0.3, 0.08, -0.66, 0.42, 0.62, 0.2, -0.8, 0.5, 0.12, LANDS, -0.78, 0.55, -0.3],
  heel: [0, -0.15, -0.72, 0.36, 0.14, -0.15, -0.62, 0.46, LANDS, -0.15, -0.8, 0.3], // (from his waist, as he is laid)
  torn: [0, 0.16, -0.6, 0.45, 0.14, 0.17, -0.56, 0.5, LANDS, 0.15, -0.86, 0.22],
};
function foot(p, i, t, k, w) {
  const a = p[P.pitch], c = Math.cos(a), s = Math.sin(a);
  to(out, 0, t, k);
  to3(p, i, out[0] + p[P.bodyX], out[1] * c - out[2] * s + DIM.pivot + p[P.bodyY], out[1] * s + out[2] * c + p[P.bodyZ], w);
}

/** `fall`: the game's own pose for a man knocked down. */
export const thrownPose = (fall) => (p, A) => {
  fall(p, A);
  const pl = A.player, t = A.t, w = 1 - smoothstep(LANDS, LANDS + 0.12, t);
  if (!(w > 0) || pl?.enterN !== pl?.game?.shotCut?.duel?.over.flung) return;
  const mine = (i, v) => (p[i] += (v - p[i]) * w), aim = (i, k) => {
    to(out, 0, t, k);
    to3(p, i, out[0], out[1], out[2], w);
  };
  mine(P.pitch, kf(t, T.pitch));
  mine(P.bodyY, kf(t, T.y));
  mine(P.bodyZ, kf(t, T.z));
  mine(P.spX, kf(t, T.spine));
  mine(P.spY, 0.2 * (1 - t / LANDS));
  mine(P.hdX, kf(t, T.head));
  aim(P.rH, T.right);
  aim(P.lH, T.left);
  aim(P.swD, T.blade);
  foot(p, P.rF, t, T.heel, w);
  foot(p, P.lF, t, T.torn, w);
  mine(P.footFlat, 0);
};
