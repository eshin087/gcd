// The costume is chest-local. The direction of a long sweep is relative to
// the actor, so the torso and the prop must not each add the same yaw.
// These are time, yaw and elevation in the actor's frame, in ms and degrees.
// Constrain the follow-through on the same curve as the approach. No
// camera direction or recorded frame number participates in the pose.
const headings = {
  drawCut: [
    [0, -28, -10],
    [66, -113, -8],
    [105, -67, -4],
    [150, -5, 0],
    [202, 67, 0],
    [244, 95, 0],
    [301, 109, 2],
    [405, 82, 6],
    [490, 23, 1],
  ],
  flatBackhand: [
    [0, 109, 2],
    [61, 116, 2],
    [103, 87, 1],
    [143, 34, 0],
    [197, -34, 3],
    [254, -92, 15],
    [307, -125, 24],
  ],
  flipCut: [
    [0, -125, 24],
    [45, -160, 44],
    [89, -198, 34],
    [124, -264, 69],
    [162, -365, 34],
    [190, -366, 6],
    [235, -355, 0],
    [272, -344, -5],
    [310, -345, -8],
  ],
  straightThrustB: [
    [0, 15, -8],
    [48, 8, -3],
    [95, 3, 0],
    [158, -3, 0],
    [218, -4, 0],
    [268, 10, 12],
    [309, 44, 27],
  ],
  heavyCrush: [
    [0, 44, 27],
    [85, 91, 58],
    [185, 166, 56],
    [238, 167, 64],
    [281, 67, 66],
    [334, 28, 33],
    [415, 5, -9],
    [515, -7, -27],
    [631, -9, -31],
    [790, -12, -24],
  ],
  rollCut: [
    [0, -102, -14],
    [72, -108, -5],
    [118, -74, -3],
    [157, -26, -4],
    [215, 20, -6],
    [272, 76, -8],
    [325, 84, -10],
    [400, 27, -15],
    [483, -19, -10],
  ],
  fallingBackhand: [
    [0, 76, 44],
    [118, 133, 39],
    [169, 147, 31],
    [221, 77, 7],
    [263, 24, -5],
    [308, 3, -5],
  ],
  risingSlash: [
    [0, 3, -5],
    [33, -5, -6],
    [64, -35, -8],
    [116, -54, 4],
    [164, -19, 23],
    [210, 17, 32],
  ],
  dbRoll: [
    [0, 17, 32],
    [46, 12, 27],
    [105, -43, -7],
    [163, 2, -13],
    [193, 41, -8],
  ],
  risingBackhand: [
    [0, 41, -8],
    [54, 81, 3],
    [94, 82, 18],
    [139, 37, 21],
    [178, -4, 20],
  ],
  lowSweep: [
    [0, -4, 20],
    [55, -57, 1],
    [99, -60, -7],
    [150, 1, -6],
  ],
  whirl: [
    [0, 1, -6],
    [52, 34, 3],
    [97, -30, 10],
    [150, -98, 0],
  ],
};

function smoothPair(keys, t) {
  let i = 0;
  while (i + 2 < keys.length && keys[i + 1][0] < t) i++;
  const a = keys[Math.max(i - 1, 0)],
    b = keys[i],
    c = keys[i + 1],
    d = keys[Math.min(i + 2, keys.length - 1)];
  const span = c[0] - b[0],
    u = Math.max(0, Math.min(1, (t - b[0]) / span));
  const value = (k) => {
    const slope = (l, p, r) => {
      const s = (p[k] - l[k]) / (p[0] - l[0]),
        q = (r[k] - p[k]) / (r[0] - p[0]);
      return s * q > 0 ? (2 * s * q) / (s + q) : 0;
    };
    return (
      b[k] + (c[k] - b[k]) * u * u * (3 - 2 * u) + span * u * (1 - u) * ((1 - u) * slope(a, b, c) - u * slope(b, c, d))
    );
  };
  return [(value(1) * Math.PI) / 180, (value(2) * Math.PI) / 180];
}
export function attackArc(key, t, axis, inverse) {
  if (!headings[key]) return false;
  const [yaw, elevation] = smoothPair(headings[key], t);
  const flat = Math.cos(elevation);
  axis.set(Math.sin(yaw) * flat, Math.sin(elevation), Math.cos(yaw) * flat).applyQuaternion(inverse);
  return true;
}
