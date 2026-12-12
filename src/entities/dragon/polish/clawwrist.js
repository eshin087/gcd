import * as THREE from 'three';

// THE SWAT'S WRIST (`?clawWrist=a`; '0' as today). The owner (2026-12-10): "on both left and right claw attacks (Claw
// swipe, Claw combo hits 1 & 2, swats/rakes), lifting and extending the foreleg bends the paw/wrist sharply downward
// (~75-90 degrees, reading like a limp wrist), and PAD_TURN can twist the paw to an unnatural angle at certain player
// positions". Measured on the GLB's bones every frame (the forearm, elbow -> wrist, against the paw, wrist -> claw tips,
// in the paw's own upright plane: + the paw bent back, - folded toward its pad), the hero at eight spots round the wyrm:
//   - lifted and cocked the paw stays 2 .. 32 degrees back off its forearm's line: not limp;
//   - as the swat lands and the body comes down onto it, the planted paw (flat with the body) is folded toward its pad
//     by 35 - 53 degrees (61 off the forearm's line: the swipe with the hero near on a flank), the forearm level or
//     rising to the wrist, for ~0.4 s until the gait steps it home: the limp wrist; at every spot the landing frames
//     fold 13 - 16 degrees;
//   - the pad's roll about the forearm (glbModel.js PAD_TURN) and the paw's turn from following its forearm to lying
//     flat are both weighted by the paw's height that frame: the swat drops 2 m in 2 - 3 frames at the slap, and the
//     elbow + wrist roll steps 27 - 33 degrees a frame at the near flanks (a pop at the wrist).
// Here, for the swat's striking paw only (clawKeys.js marks it every keyed frame; held `HOLD` after, eased in and out):
//   - its wrist kept between `EXT` (lifted) and `EXT_PLANT` (planted) against its forearm, turned about the paw's own
//     hinge (claws x pad): only ever toward the forearm's line, never against it (the owner turned down `d`). Planted,
//     the paw rocks up onto its heel (the claws lift) rather than folding further;
//   - `a`: that alone; the paw lands flat in the slap's frame as today (the claws strike the ground on the slap);
//   - `b`: and the paw's whole lift (how far it follows its forearm, curls, and rolls its pad) let go at most `LIFT.drop`
//     a second: the smoothest wrist, but the paw lands heel first, its claws coming down over ~0.15 s after the slap.
// The pad still turns to the hero as before. The hit spheres do not move: this is the GLB's drawing only.
// (Tried and dropped: the pad's roll alone weighed by the paw's height over 2.5x its lift (the roll unwound as the
// paw came down): the worst pop fell 33 -> 24 degrees a frame but every far / front swat's rose 11 -> 16. Turning the elbow round the shoulder -> wrist line to bring the forearm down onto the planted paw.
// With the body down on the paw no elbow on the arm's circle keeps the wrist in range; the best compromise swapped
// sides frame to frame and wound the wrist 90 degrees. Also dropped: a speed limit on the pad's aim, which left the
// pad facing away from the hero through the cock.)

const read = () => {
  try {
    const v = new URLSearchParams(globalThis.location?.search ?? '').get('clawWrist');
    return v === '0' || v === 'b' ? v : 'a'; // (the owner kept a, 2026-12-11: ?clawWrist=0 the paw as before)
  } catch {
    return 'a';
  }
};
let MODE = read();
/** The switch: 'a' the taut swat (the default, the owner's pick), 'b' it and the landing eased, '0' the paw before. */
export const clawWristMode = () => MODE;
export const setClawWrist = (v) => {
  MODE = v === 'a' || v === 'b' ? v : '0';
};
export const clawWristOn = () => MODE !== '0';

const D2R = Math.PI / 180;
export const CLAW_WRIST = Object.freeze({
  // (rad) the paw's wrist against its forearm (+ bent back, - folded toward the pad), lifted: the stomps and the pounce
  // keep within -39 .. 6 of the GLB's rest, which stands 25 - 32 back off its forearm's line
  EXT: Object.freeze([-10 * D2R, 40 * D2R]),
  // (rad) planted (lift 0; between the two by the lift): folded no further than this, the claws lifting off the ground
  // only when the body would fold it more
  EXT_PLANT: Object.freeze([-25 * D2R, 60 * D2R]),
  // (`b`) the swat paw's lift (0..1) let go at most `drop` 1/s
  LIFT: Object.freeze({ drop: 6 }),
  // (1/s) the swat's own weight in and out; (s) how long after the swat's last keyed frame it holds (the landing and the
  // body settling onto the paw come after the blow's keys)
  RATE: 8,
  HOLD: 0.7,
});

/** clawKeys.js: this frame plays the swat on paw `wi`. */
export function clawWristMark(d, wi) {
  if (MODE === '0' || !d) return;
  (d._cwMark ??= [-1e9, -1e9])[wi] = d.time ?? 0;
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const _a = new THREE.Vector3(), _n = new THREE.Vector3(), _h = new THREE.Vector3(), _q = new THREE.Quaternion();

/** footIK, once a leg a frame: the swat's weight on this paw (eased). */
export function clawWristW(L, d, dt) {
  if (MODE === '0' || !L?.claw) return 0;
  const t = d?.time ?? 0, m = d?._cwMark?.[L.k] ?? -1e9;
  const on = t - m <= CLAW_WRIST.HOLD ? 1 : 0;
  const w0 = Number.isFinite(L.cwW) ? L.cwW : 0;
  L.cwW = w0 + (on - w0) * (1 - Math.exp(-CLAW_WRIST.RATE * Math.max(0, Math.min(0.1, dt))));
  return L.cwW;
}

/** (`b`) footIK: the paw's lift (`up`, model units: full at `full`) as the paw's turn, curl and pad use it: for the
 *  swat paw, let go at most LIFT.drop a second. Returns `up` itself otherwise. */
export function clawWristLift(L, up, full, dt) {
  if (MODE !== 'b' || !L?.claw || !Number.isFinite(up) || !(full > 0)) return up;
  const lf = clamp01(up / full), prev = Number.isFinite(L.cwL) ? L.cwL : lf;
  L.cwL = lf >= prev ? lf : Math.max(lf, prev - CLAW_WRIST.LIFT.drop * Math.max(0, Math.min(0.1, dt)));
  const w = clamp01(L.cwW ?? 0);
  return up + (L.cwL * full - up) * w;
}

/** footIK: the paw's wrist kept in range of its forearm: `q` the paw's turn (root frame; premultiplied here),
 *  `fore` the unit forearm (elbow -> wrist), `lift` 0..1 how far it is up. */
export function clawWristPaw(L, q, fore, lift) {
  const w = clamp01(L?.cwW ?? 0);
  if (MODE === '0' || !(w > 1e-3) || !L.claw || !L.sole) return;
  _a.copy(L.claw.axis).applyQuaternion(q);
  _n.copy(L.sole).applyQuaternion(q);
  _n.addScaledVector(_a, -_n.dot(_a));
  if (_n.lengthSq() < 1e-8) return;
  _n.normalize();
  const ext = Math.atan2(_n.dot(fore), _a.dot(fore));
  if (!Number.isFinite(ext)) return;
  const lf = clamp01(lift), E = CLAW_WRIST.EXT, P = CLAW_WRIST.EXT_PLANT;
  const lo = P[0] + (E[0] - P[0]) * lf, hi = P[1] + (E[1] - P[1]) * lf;
  const want = ext < lo ? lo : ext > hi ? hi : ext;
  if (want === ext) return;
  // about the paw's own hinge (claws x pad): a turn of t takes the wrist from ext to ext - t
  _h.crossVectors(_a, _n).normalize();
  _q.setFromAxisAngle(_h, (ext - want) * w);
  q.premultiply(_q);
}
