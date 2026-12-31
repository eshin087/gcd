import { ease } from './phrases.js';
import { handWeight } from './wristPose.js';
import { tips } from './relax.js';

// The glove stays in its closed slot between links and during hit pause.
// The rig supplies the small changes in finger curl as pressure varies.
const mounted = new Set(['attack', 'heavy', 'parry', 'roll', 'plunge', 'flurry', 'idle', 'run', 'sprint', 'charge']);

export function fingerWeight(p) {
  const { state, anim } = p;
  if (anim.toss?.eff || (Number.isFinite(anim.revToss) && anim.revToss < 1)) return 0;
  if (mounted.has(state) || anim.key === 'clash' || (state === 'block' && p.stateT <= 0.025)) return 1;
  return handWeight(p);
}

// The glove has four separate finger sections below a common knuckle band.
// Each row measures its original arc in degrees, inner and outer radii in
// mm and the desired curved arc. Each section keeps its own pad thickness.
// From index to little. All measurements in the right-hand rest frame.
const bends = [
  [
    [0, 25, 48, 0],
    [30, 30, 53, 29],
    [65, 32, 48, 63],
    [100, 32, 45, 98],
    [136, 33, 42, 142],
  ],
  [
    [0, 36, 62, 0],
    [32, 39, 62, 47],
    [55, 42, 58, 87],
    [72, 43, 58, 119],
    [91, 44, 55, 159],
  ],
  [
    [0, 37, 62, 0],
    [28, 39, 59, 39],
    [58, 40, 52, 87],
    [82, 38, 47, 123],
    [102, 37, 45, 163],
  ],
  [
    [0, 26, 44, 0],
    [45, 26, 43, 44],
    [85, 22, 38, 86],
    [118, 20, 32, 119],
    [149, 20, 30, 157],
  ],
];
const lanes = [
  // Original, final finger centre at the pads, width ratio, depth in mm.
  [48, 44, 1.08, 18],
  [22.8, 19.7, 1.14, 19],
  [-10.1, -5.6, 1.12, 18],
  [-35.2, -29.6, 1.07, 15],
];

// Start from the uncompressed vertices. The first pass flattens the ring
// fingertip to ~2 mm. Rotating that shape again would leave it razor thin.
export function wrapFingers(points, raw, indices, left, end = false) {
  const local = raw.slice();
  if (left)
    for (let i = 0; i < local.length; i += 3) {
      local[i] = raw[i + 1];
      local[i + 1] = raw[i];
    }
  const { count, root, fingers } = tips(local, indices);
  const centers = new Map();
  for (let i = 0; i < count; i++) {
    const id = root(i);
    if (!fingers[id]) continue;
    const z = local[3 * i + 2],
      bounds = centers.get(id) || [z, z];
    bounds[0] = Math.min(bounds[0], z);
    bounds[1] = Math.max(bounds[1], z);
    centers.set(id, bounds);
  }
  const digits = [...centers.keys()].sort((a, b) => centers.get(b)[1] - centers.get(a)[1]);
  if (
    digits.length !== 4 ||
    digits.some((id, n) => {
      const [a, b] = centers.get(id);
      return Math.abs(500 * (a + b) - lanes[n][0]) > 2;
    })
  )
    return false;

  for (let i = 0; i < count; i++) {
    const n = digits.indexOf(root(i)),
      k = 3 * i,
      ix = k + (left ? 1 : 0),
      iy = k + (left ? 0 : 1);
    const x = 1000 * local[k],
      y = 1000 * local[k + 1],
      z = 1000 * local[k + 2];
    if (n < 0) continue;
    const arc = Math.max(0, (180 / Math.PI) * Math.atan2(-y, -x));
    const row = bends[n];
    let j = 1;
    while (j < row.length - 1 && row[j][0] < arc) j++;
    const a = row[j - 1],
      b = row[j];
    const t = (arc - a[0]) / (b[0] - a[0]);
    const sample = (k) => a[k] + t * (b[k] - a[k]);
    const inner = sample(1),
      outer = sample(2);
    const [mid, lane, width, depth] = lanes[n];
    const offset = (Math.hypot(x, y) - inner) / (outer - inner);
    const angle = Math.atan2(-y, -x) + ((sample(3) - arc) * Math.PI) / 180;
    const radius = 22.5 + depth * offset;
    const w = ease((19 - y) / 32);
    points[ix] += w * (-radius * 0.001 * Math.cos(angle) - points[ix]);
    points[iy] += w * (-radius * 0.001 * Math.sin(angle) - points[iy]);
    points[k + 2] += w * (lane - mid + (z - mid) * (width - 1)) * 0.001;
  }
  seatWeb(points, indices, end);
  return true;
}

// The inside web spans long triangles. Contact has to clear the chord,
// not just each endpoint. Move welded copies together in the grip plane.
// This runs only when the mesh's closed variant is first allocated.
function clearance(z, end) {
  if (!end) return 0.0215 + 0.034 * z;
  // The end of this model's grip flares below the ring finger.
  return Math.max(
    0.02,
    Math.min(0.0341, 0.0341 + 0.72 * (z + 0.01), 0.0344 - 0.23 * (z + 0.007), 0.0274 - 0.87 * (z - 0.022))
  );
}

function seatWeb(points, indices, end) {
  const welded = new Map(),
    nodes = [];
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2];
    const key = x + '/' + y + '/' + z;
    if (!welded.has(key)) {
      const r = Math.hypot(x, y);
      const pad = end ? Math.max(0, clearance(z, true) - 0.021) * ease((0.064 - r) / 0.032) : 0;
      // The broad palm web crosses the flare between its sampled edges.
      // Give its inside face extra room without moving the sleeve inlet.
      const web = end
        ? 0.005 *
          ease((y - 0.005) / 0.012) *
          ease((0.045 - r) / 0.014) *
          ease((z + 0.05) / 0.014) *
          ease((0.019 - z) / 0.014)
        : 0;
      const s = 1 + (pad + web) / (r || 1);
      welded.set(key, { x: x * s, y: y * s, z });
    }
    nodes.push(welded.get(key));
  }
  for (let iter = 0; iter < 4; iter++) {
    for (let k = 0; k < indices.length; k++) {
      const a = nodes[indices[k]],
        b = nodes[indices[k % 3 === 2 ? k - 2 : k + 1]];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const t =
        end && iter % 2 && (a.z - 0.022) * (b.z - 0.022) < 0
          ? (0.022 - a.z) / (b.z - a.z)
          : Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / (dx * dx + dy * dy || 1)));
      const x = a.x + dx * t,
        y = a.y + dy * t,
        r = Math.hypot(x, y),
        floor = clearance(a.z + (b.z - a.z) * t, end);
      if (r >= floor || r < 0.001) continue;
      const u = 1 - t,
        w = (floor / r - 1) / (t * t + u * u);
      a.x += x * w * u;
      a.y += y * w * u;
      b.x += x * w * t;
      b.y += y * w * t;
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    points[3 * i] = nodes[i].x;
    points[3 * i + 1] = nodes[i].y;
  }
}
