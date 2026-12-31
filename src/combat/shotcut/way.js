// Reading the way his sword is seen to go (sweeps.js): which sweep a swing is drawn with, and the blade of it at any
// moment, hilt and point, with how fast each is going. In his own frame: left, up, ahead.
import { SWEEPS } from './sweeps.js';

const BY = {};
for (const k in SWEEPS) BY[SWEEPS[k].by] ??= SWEEPS[k];

/** The sweep the attack `def` is drawn with; `take`: the one on screen now (game.heroAction.take). Null: a thrust.
 *  (`def.way`: one that borrows another's take has a row of its own) */
export function sweepOf(def, take) {
  if (def?.way) return SWEEPS[def.way] ?? null;
  const W = SWEEPS[take];
  return W && W.by === def?.name ? W : (BY[def?.name] ?? null);
}

export const makeBlade = () => ({ a: [0, 0, 0], b: [0, 0, 0], va: [0, 0, 0], vb: [0, 0, 0] });

/** The blade of `W` at `t` s after the windup's end (held at the ends of what is known), into `o`. */
export function bladeAt(W, t, o) {
  const R = W.way, n = R.length - 1;
  let i = 0;
  while (i < n - 1 && R[i + 1][0] <= t) i++;
  const p = R[i], q = R[i + 1], f = Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))), e = R[Math.max(0, i - 1)], g = R[Math.min(n, i + 2)];
  for (let c = 0; c < 6; c++) {
    const at = c < 3 ? o.a : o.b, v = c < 3 ? o.va : o.vb, k = c % 3, j = c + 1;
    const vp = (q[j] - e[j]) / (q[0] - e[0]), vq = (g[j] - p[j]) / (g[0] - p[0]);
    at[k] = p[j] + (q[j] - p[j]) * f;
    v[k] = vp + (vq - vp) * f;
  }
  return o;
}
