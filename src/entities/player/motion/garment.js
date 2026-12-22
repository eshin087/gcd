// The same seven loose scan fragments travel beside the lower cape in every
// pose. They are not part of either articulated glove. Inspect connected
// components by welding bind positions to .1 mm (islands.mjs). Keep every
// triangle belonging to a continuous cloth panel, including ragged edges.
// Vertex runs are half-open and are only meaningful on this exact bind mesh.
import { BufferAttribute } from 'three';
const loose = [
  [5565, 5568],
  [6258, 6351],
  [6354, 6363],
  [6366, 6573],
  [6582, 6762],
  [6792, 6843],
  [6870, 7299],
  [8070, 8073],
  [8829, 8877],
  [9654, 9669],
];
// Opposite half-faces are missing along two narrow hanging panels.
// Join the existing vertices across each gap. Keep the split between
// the panels open, as well as the torn outer perimeter.
const stitches = [
  5853, 5856, 5854, 5853, 6774, 5856, 6774, 6579, 6353, 6579, 6577, 6351, 6577, 6574, 6573, 5925, 6868, 5403, 6788,
  6864, 6868, 6353, 6352, 6364, 6788, 6787, 6790,
];
const bands = [
  [5403, 5406],
  [5853, 5868],
  [5886, 5889],
  [5925, 5928],
  [5940, 5943],
  [5880, 5886],
  [5889, 5895],
  [5928, 5940],
  [5985, 6015],
  [6351, 6354],
  [6363, 6366],
  [6573, 6582],
  [6762, 6792],
  [6843, 6870],
  [7299, 7302],
  [8055, 8070],
  [8436, 8442],
  [9951, 9954],
];
// The back tab was attached to the moving cape, including its very top.
// Attach both roots to the waistband. Fade into the spring weights over
// the length of each tab. Work on this draw's private skin, never the
// original joint indices or weights. Preserve the normal leg push.
export function bindTies(skin, pelvis) {
  const hip = skin.joints.indexOf(pelvis);
  if (hip < 0) return;
  skin.rest = skin.rest.slice();
  const strip = [],
    crease = [],
    wings = [],
    gussets = [];
  for (const [a, b] of [
    [3, 54],
    [72, 75],
    [1341, 1353],
    [1440, 1443],
  ])
    for (let k = a; k < b; k++) strip.push(k * 3);
  for (let k = 0; k < 10425 * 3; k += 3) {
    if (
      skin.rest[k + 1] > 0.993 &&
      skin.rest[k + 1] < 1.33 &&
      Math.abs(skin.rest[k]) > 0.068 &&
      skin.rest[k + 2] > -0.165
    )
      gussets.push(k);
    if (skin.rest[k + 1] > 0.886 && Math.abs(skin.rest[k]) > 0.114 && skin.rest[k + 2] < -0.009) wings.push(k);
    if (skin.rest[k + 1] > 1.02 && skin.rest[k + 2] > 0.008 && skin.rest[k + 1] < 1.52) crease.push(k);
  }
  // These small pieces at the top of the cape are independent in the
  // scan. Give each a backing triangle. Use the same anchor after all
  // of the large folds, including when the nearer arm raises a shoulder.
  const tabs = [
    [2157, 540, 567, 2166, 2178],
    [3522, 990, 1026],
    [3558, 1044, 1062, 3579, 3591],
    [4104, 1326, 1332, 4860, 4866, 4971, 4977],
  ].map(([a, ...ranges]) => {
    const patch = [];
    for (let n = 0; n < ranges.length; n += 2) for (let i = ranges[n]; i < ranges[n + 1]; i++) patch.push(i * 3);
    return { a: a * 3, patch };
  });
  skin.seams = { strip, crease, wings, gussets, tabs };
  const w = (skin.wts = skin.wts.slice()),
    idx = (skin.idx = skin.idx.slice());
  for (const [start, end] of bands)
    for (let i = start; i < end; i++) {
      const y = skin.rest[i * 3 + 1],
        rear = skin.rest[i * 3 + 2] < 0;
      const depth = rear ? 0.335 : 0.288;
      const u = Math.min(1, Math.max(0, 1 - (1.009 - y) / depth));
      const t = rear ? 0.94 + 0.06 * u * u * (3 - 2 * u) : u * u * (3 - 2 * u);
      if (!t) continue;
      // Turn the top underneath the belt. A vertical flap placed
      // directly against the belt can disappear when viewed edge on.
      const curl = Math.max(0, Math.min(1, (y - 0.895) / 0.132));
      // The belt is raised above the skin's original seam. Tuck
      // the rear tails along the trousers instead of letting them
      // turn edge on and pull away with the cape.
      skin.rest[3 * i + 2] *= 1 - 0.51 * curl * curl - (rear ? 0.28 * (1 - curl) : 0);
      skin.rest[3 * i + 1] += 0.023 * curl;
      const p = i * 4;
      let a = p + 3;
      for (let j = p; j < p + 4; j++)
        if (idx[j] === hip) {
          a = j;
          break;
        }
      // Replace the lightest influence when the hip is not present.
      const s = idx[a] === hip ? 1 : 1 - w[a];
      if (idx[a] !== hip) w[a] = 0;
      for (let j = p; j < p + 4; j++) w[j] *= (1 - t) / s;
      w[a] += t;
      idx[a] = hip;
    }
  for (const [src, ...targets] of join)
    for (const dst of targets) {
      skin.rest.copyWithin(3 * dst, 3 * src, 3 * src + 3);
      w.copyWithin(4 * dst, 4 * src, 4 * src + 4);
      idx.copyWithin(4 * dst, 4 * src, 4 * src + 4);
    }
}
// The scan splits the tab just below the band. Bind both duplicates
// to exactly the same position and weights before cloth and leg motion.
const join = [
  [5987, 8055, 8059],
  [5986, 8060, 8066, 8068, 8438],
  [5996, 8436, 8440],
];
const cache = new WeakMap();
export function clothIndex(skin) {
  const { geo, rest } = skin;
  if (geo.index || !(rest instanceof Float32Array) || rest.length !== 36855 || geo.attributes.position.count !== 12285)
    return null;
  if (cache.has(geo)) return cache.get(geo);
  let code = 2166136261;
  for (const x of new Uint32Array(rest.buffer, rest.byteOffset, rest.length)) {
    code = Math.imul(code ^ x, 16777619);
  }
  if (code >>> 0 !== 1786978346) return null;
  const kept = new Uint16Array(12285 - 1038 + stitches.length);
  let prev = 0,
    k = 0;
  for (const [start, end] of loose) {
    while (prev < start) kept[k++] = prev++;
    prev = end;
  }
  while (prev < 12285) kept[k++] = prev++;
  for (const corner of stitches) kept[k++] = corner;
  if (k !== kept.length) return null;
  const result = new BufferAttribute(kept, 1);
  cache.set(geo, result);
  return result;
}
