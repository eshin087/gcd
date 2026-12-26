import { clamp, mix, smooth, q4 } from './drawnMath.js';

// THE WALK AND THE RUN AS THE DRAWN BODY PLAYS THEM. The clips' loops do not close. In the two frames after the seam the hips
// go back by all they have crept ahead in a loop (.35 m in the run, .1 m in the walk); and the run's is a frame short, so
// hands and feet leap over its seam twice as far as from any other frame. These copies are made once, with the drawn body:
// the hips do not creep, the missing frame is back, and the half round it goes that much quicker (its footfalls keep their
// time). The old body plays the clips as they are.

/** `short`: where the loop makes room for the frame it lacks, in frames: from, and over how many. */
export function loopOf(C, short = null) {
  const n = C.n, h = n / 2, N = C.q.length / (4 * n), q = new Float32Array(C.q.length), hip = new Float32Array(n * 3), path = new Float32Array((n + 1) * 3), a = q4(), b = q4();
  for (let c = 0; c < 3; c++) {
    // (from frame to frame; over the seam as half a loop on, a cycle later)
    const at = (f) => C.hip[(f % n) * 3 + c], go = (f) => (f < 2 ? at(f + h + 1) - at(f + h) : at(f + 1) - at(f));
    let creep = 0, was = 0, is = 0;
    for (let f = 0; f < n; f++) (creep += go(f) / n), (was += at(f) / n);
    for (let f = 0; f < n; f++) (is += path[f * 3 + c] / n), (path[(f + 1) * 3 + c] = path[f * 3 + c] + go(f) - creep);
    for (let f = 0; f <= n; f++) path[f * 3 + c] += was - is;
  }
  for (let j = 0; j < n; j++) {
    let x = j;
    if (short) {
      const f = j < short[0] ? j + n : j, e = f + smooth((f - short[0]) / short[1]);
      x = e <= n - 1 ? e : e < n + 1 ? n - 1 + (e - n + 1) / 2 : e - 1;
      if (x >= n) x -= n;
    }
    const i = Math.floor(x), k = x - i;
    for (let c = 0; c < 3; c++) hip[j * 3 + c] = mix(path[i * 3 + c], path[(i + 1) * 3 + c], k);
    for (let o = 0; o < N; o++) a.fromArray(C.q, (i * N + o) * 4).slerp(b.fromArray(C.q, (((i + 1) % n) * N + o) * 4), k).normalize().toArray(q, (j * N + o) * 4);
  }
  return { ...C, q, hip };
}

// BETWEEN TWO FRAMES OF A CLIP. They are 24 a second, and the old body goes from one to the next in a straight line: a fast
// hand or foot turns a sharp corner at every one of them. The drawn body goes through the same frames on a curve.

/** Which four frames a moment lies between (`x` in frames) and what each weighs. */
export const four = { i: new Int32Array(4), w: new Float32Array(4) };
export function between(n, loop, x) {
  x = loop ? ((x % n) + n) % n : clamp(x, 0, n - 1);
  const a = Math.min(n - 1, Math.floor(x)), s = x - a, { i, w } = four;
  for (let j = 0; j < 4; j++) i[j] = loop ? (a - 1 + j + n) % n : clamp(a - 1 + j, 0, n - 1);
  w[0] = (s * (s * (2 - s) - 1)) / 2;
  w[1] = (s * s * (3 * s - 5) + 2) / 2;
  w[2] = (s * (s * (4 - 3 * s) + 1)) / 2;
  w[3] = (s * s * (s - 1)) / 2;
}
/** A clip at `t` seconds: every joint's turn into `q`, the hips' move into `hip`. */
export function sample(C, t, q, hip) {
  between(C.n, C.loop, t * 24);
  const { i, w } = four, N = q.length, H = C.hip, Q = C.q;
  for (let b = 0; b < N; b++) {
    const o = (i[1] * N + b) * 4, ax = Q[o], ay = Q[o + 1], az = Q[o + 2], aw = Q[o + 3];
    let x = 0, y = 0, z = 0, v = 0;
    for (let j = 0; j < 4; j++) {
      const p = (i[j] * N + b) * 4, k = Q[p] * ax + Q[p + 1] * ay + Q[p + 2] * az + Q[p + 3] * aw < 0 ? -w[j] : w[j];
      x += Q[p] * k, y += Q[p + 1] * k, z += Q[p + 2] * k, v += Q[p + 3] * k;
    }
    q[b].set(x, y, z, v).normalize();
  }
  hip.set(0, 0, 0);
  for (let j = 0; j < 4; j++) hip.x += H[i[j] * 3] * w[j], hip.y += H[i[j] * 3 + 1] * w[j], hip.z += H[i[j] * 3 + 2] * w[j];
}
