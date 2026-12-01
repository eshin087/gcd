// The Hauler's two shapes and the fold between them (a PROTOTYPE, ADR-hauler-proto). Content is data:
// the joints' rest values in each mode, and the choreography of the fold as keyed tracks.
//
// A POSE is a joint's local transform per mode: p (position, m), r (Euler XYZ, rad), s (uniform scale).
// Only the joints listed move between the modes; everything else is fixed on its parent.
// Robot: ~8.6 m to the top of the fins, facing +Z, the root on the ground between the feet.
// Truck: a cab-over tractor ~6.4 m long, its front at +Z, the chest the cab (its windows the windscreen),
//   the pelvis the front axle and bumper, the legs swung back into the chassis on the calves' wheels,
//   the arms down the cab's sides and back along the deck, the back plates dropped into a flatbed.
//
// THE FOLD is a set of TRACKS. A track drives the blend weight w of some joints from the robot value
// (w = 0) to the truck value (w = 1) through its keys [t (s), w] (w past 1 or under 0 = an overshoot);
// an ADD track adds an offset to one channel of one joint on top ([t, value] keys: a crouch, a hop, a
// rear-up, the knees tucking in the air). Keys are passed through on a Hermite curve with tangents from
// the neighbours (ANIMATION.md 2: no dead stop on every key), zero speed at the first and last key.
// The two directions are separate clips: going back is its own move (a rear-up), not the fold played
// backwards.

const PI2 = Math.PI / 2;

/** The joints that move, per mode. L / R: the left side is +x; the right is mirrored (mirror()). */
const ROBOT = {
  hips: { p: [0, 4.15, 0], r: [0, 0, 0] },
  waist: { p: [0, 0.45, 0], r: [0, 0, 0] },
  neck: { p: [0, 2.82, 0.08], r: [0, 0, 0] },
  shL: { p: [1.98, 2.32, 0], r: [0, 0, 0.13] },
  padL: { p: [0, 0.2, 0], r: [0, 0, 0.12] },
  elL: { p: [0, -1.85, 0], r: [-0.28, 0, 0] },
  fistL: { p: [0, -1.72, 0.06], r: [0, 0, 0], s: 1 },
  hipL: { p: [0.82, -0.25, 0], r: [-0.05, 0, 0.045] },
  knL: { p: [0, -2.0, 0], r: [0.1, 0, 0] },
  anL: { p: [0, -1.75, 0], r: [-0.05, 0, -0.045] },
  bpL: { p: [0.72, 0.28, -0.98], r: [-0.1, 0, 0] },
  bxL: { p: [0, 0.15, -0.2], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 1 },
};
const TRUCK = {
  hips: { p: [0, 0.94, 1.55], r: [0, 0, 0] },
  waist: { p: [0, 0.45, 0.38], r: [0, 0, 0] },
  neck: { p: [0, 1.55, 0.0], r: [0, 0, 0] },
  shL: { p: [1.86, 2.05, 0.18], r: [0, 0, 0] },
  padL: { p: [-0.12, 0.05, 0], r: [0, 0, -0.04] },
  elL: { p: [0, -1.85, 0], r: [PI2, 0, 0] },
  fistL: { p: [0, -0.7, 0.06], r: [0, 0, 0], s: 0.62 },
  hipL: { p: [1.18, -0.26, -0.15], r: [PI2, 0, 0] },
  knL: { p: [0, -2.42, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.75, 0], r: [Math.PI, 0, 0] },
  bpL: { p: [0.72, 0.28, -0.98], r: [-PI2, 0, 0] },
  bxL: { p: [0, 2.5, -0.06], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 0.01 },
};

/** The right side: x and the rotations about y and z mirrored. */
function mirror(P) {
  const out = { ...P };
  for (const [k, v] of Object.entries(P)) {
    if (!k.endsWith('L')) continue;
    out[k.slice(0, -1) + 'R'] = { p: [-v.p[0], v.p[1], v.p[2]], r: [v.r[0], -v.r[1], -v.r[2]], s: v.s };
  }
  return out;
}
export const POSE = { robot: mirror(ROBOT), truck: mirror(TRUCK) };

const both = (n) => [n + 'L', n + 'R'];

/**
 * Robot -> truck: 2.0 s. A crouch, a hop that throws the legs back while the head drops into the chest,
 * the back plates swing down into the deck, the arms fold along the cab, a landing on the front wheels
 * with a squash, then the deck slides out and the lamps come on.
 */
export const TO_TRUCK = {
  dur: 2.05,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: both('pad'), keys: [[0.2, 0], [0.62, 1.15], [0.78, 1]] },
    { j: both('sh'), keys: [[0.25, 0], [0.8, 1.04], [0.95, 1]] },
    { j: both('el'), keys: [[0.38, 0], [0.98, 1.08], [1.14, 1]] },
    { j: both('fist'), keys: [[0.62, 0], [1.0, 1]] },
    { j: both('bp'), keys: [[0.28, 0], [0.82, 1.1], [0.96, 0.98], [1.06, 1]] },
    { j: both('bx'), keys: [[1.05, 0], [1.55, 1.03], [1.65, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [1.0, 1]] },
    { j: both('hip'), keys: [[0.2, 0], [0.88, 1.04], [1.04, 1]] },
    { j: both('kn'), keys: [[0.55, 0], [1.25, 1.02], [1.4, 1]] },
    { j: both('an'), keys: [[0.72, 0], [1.25, 1.05], [1.38, 1]] },
    // the crouch, the hop, the landing's squash and its bounce (hips y)
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.16, -0.38], [0.44, 0.55], [0.72, 0.22], [0.98, 0], [1.05, -0.14], [1.24, 0.04], [1.42, 0]] },
    // the chest pitches into the hop and comes back up as the cab
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.2, 0.18], [0.5, 0.34], [0.98, 0.04], [1.08, -0.06], [1.3, 0]] },
    // the knees tuck in the air and kick out straight
    { add: ['knL', 'r', 0], keys: [[0.22, 0], [0.55, 1.1], [0.95, 0.15], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.26, 0], [0.59, 1.1], [0.99, 0.15], [1.19, 0]] },
    // the nose dips on landing (the front axle takes the weight)
    { add: ['hips', 'r', 0], keys: [[0.9, 0], [1.05, 0.07], [1.25, -0.025], [1.45, 0]] },
  ],
  // when the wheels start to turn and the lamps burn (s)
  wheelsOn: 1.05,
  lampsOn: 1.5,
};

/**
 * Truck -> robot: 2.1 s. The cab rears up on its back wheels, the legs swing down under it and plant,
 * the body rises out of them, the deck folds up into the back, the arms unfold, and the head comes up
 * LAST with the visor lighting (the beat to hold).
 */
export const TO_ROBOT = {
  dur: 2.1,
  tracks: [
    { j: both('bx'), keys: [[0.0, 1], [0.38, 0]] },
    { j: ['hips'], keys: [[0.15, 1], [0.55, 0.72], [1.0, -0.04], [1.18, 0]] },
    { j: ['waist'], keys: [[0.2, 1], [1.0, 0]] },
    { j: both('hip'), keys: [[0.12, 1], [0.78, -0.07], [0.98, 0]] },
    { j: both('kn'), keys: [[0.2, 1], [0.8, -0.03], [0.98, 0]] },
    { j: both('an'), keys: [[0.1, 1], [0.6, 0]] },
    { j: both('bp'), keys: [[0.4, 1], [0.95, -0.08], [1.12, 0]] },
    { j: both('sh'), keys: [[0.5, 1], [1.08, -0.05], [1.25, 0]] },
    { j: both('el'), keys: [[0.62, 1], [1.2, -0.12], [1.42, 0]] },
    { j: both('fist'), keys: [[1.0, 1], [1.3, 0]] },
    { j: both('pad'), keys: [[0.7, 1], [1.2, -0.2], [1.4, 0]] },
    { j: ['neck'], keys: [[1.15, 1], [1.45, -0.16], [1.62, 0]] },
    { j: ['visor'], keys: [[1.42, 1], [1.56, 0]] },
    // the rear-up: the cab's nose lifts (hips pitch back), then the body comes down onto its feet
    { add: ['hips', 'r', 0], keys: [[0, 0], [0.32, -0.42], [0.7, -0.18], [1.0, 0.06], [1.2, 0]] },
    // the weight lands in the legs: a sink as the feet plant, then up
    { add: ['hips', 'p', 1], keys: [[0.75, 0], [1.02, -0.3], [1.3, 0.05], [1.5, 0]] },
    // the knees bend to take it
    { add: ['knL', 'r', 0], keys: [[0.8, 0], [1.05, 0.32], [1.4, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.8, 0], [1.05, 0.32], [1.4, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.8, 0], [1.05, -0.2], [1.4, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.8, 0], [1.05, -0.2], [1.4, 0]] },
    // the chest lifts last, the head with it
    { add: ['waist', 'r', 0], keys: [[0.9, 0], [1.2, 0.12], [1.55, -0.05], [1.8, 0]] },
  ],
  wheelsOff: 0.95,
  lampsOff: 0.2,
};

/** Hermite through the keys [t, v] (tangents from the neighbours; zero at the ends). */
export function sampleKeys(keys, t) {
  const n = keys.length;
  if (!n) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1][0]) i++;
  const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
  const h = Math.max(1e-6, t1 - t0), u = (t - t0) / h;
  const slope = (a, b) => (keys[b][1] - keys[a][1]) / Math.max(1e-6, keys[b][0] - keys[a][0]);
  // (a key that is a local extreme gets a flat tangent: an overshoot turns there, it does not run past)
  const tan = (k) => {
    if (k <= 0 || k >= n - 1) return 0;
    const a = slope(k - 1, k), b = slope(k, k + 1);
    if (a * b <= 0) return 0;
    return 0.5 * (a + b);
  };
  const m0 = tan(i) * h, m1 = tan(i + 1) * h;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
}
