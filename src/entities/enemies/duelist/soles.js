// THE DUELISTS' FEET AS THEY ARE DRAWN (`?anatomy=feet`, `walk`; ADR-boss-anatomy): the outline of each one's sole, off his own
// meshes in his foot joint's space (scripts/bosses/soles.mjs measures them; model metres). The rig's ankle stands 0.07 m over
// the floor whoever wears it, and a man whose boots reach further down stood with them in it (Halcyon 6 cm, Wen Yao and Lu
// Wusheng 5). `low`: how far under the ankle the sole lies; `fore`, `aft`: its outline [z, y] from its lowest point to the
// tip of the toes and to the heel (a foot rolls over these, in turn); `stiff`: how much of a stride's roll a hard boot
// takes; `tilt`: the turn (rad, R and L; + the toes down) that lays a model's sole flat where its foot was built pointing up;
// `feet`: each foot's own, R and L, where a model's two boots do not sit alike on their ankles (`flat`: how far under it that one
// lies). A row without it has the same for both. `splay`: how far (rad, R and L) a model's boot was built with its toes turned
// out from the way of its joint: the knee goes over the boot that is seen (joints.js `_kneeOver`).
//
// (No import of the hero here: bodyPieces.js says why.)

const ANK = 0.07; // (heroDims.js DIM.ankle)
const sole = (low, fore, aft, { feet = null, ...more } = {}) => {
  const S = { low, flat: low, raise: low - ANK, fore, aft, stiff: 1, tilt: null, ...more };
  S.feet = Object.freeze([0, 1].map((i) => (feet ? Object.freeze({ ...S, ...feet[i] }) : S)));
  return Object.freeze(S);
};

const CLOTH_SHOE = sole(0.063, [[0.06, -0.063], [0.12, -0.058], [0.18, -0.043], [0.191, -0.024]], [[0.06, -0.063], [-0.02, -0.058], [-0.06, -0.043], [-0.087, -0.024]]);

export const SOLES = Object.freeze({
  // (his shoe as it is drawn: ashDisciple/drawnSkin.js SHOE, a flat sole; the old body never reads this)
  ashDisciple: sole(0.063, [[0.06, -0.063], [0.115, -0.063], [0.16, -0.055], [0.18, -0.048], [0.191, -0.04]], [[0.06, -0.063], [-0.05, -0.063], [-0.066, -0.061], [-0.08, -0.054], [-0.087, -0.038]]),
  starlessLord: sole(0.069, [[0.12, -0.069], [0.205, -0.062]], [[-0.08, -0.069], [-0.101, -0.062]], { stiff: 0.72 }),
  // (he was built in his stance: the right boot goes 13 cm on ahead of its ankle, the left one 8, and lies a centimetre less
  // deep. Reckoned alike, the left one hung 2 cm over the floor, and 4 with its heel up)
  ascendant: sole(0.069, [[0.06, -0.069], [0.113, -0.066]], [[-0.06, -0.069], [-0.1, -0.067]], {
    tilt: Object.freeze([0.095, 0.115]),
    splay: Object.freeze([0.35, 0.5]),
    feet: [
      { flat: 0.079, fore: [[0.055, -0.079], [0.106, -0.075], [0.121, -0.073], [0.133, -0.067]], aft: [[0, -0.079], [-0.055, -0.073]] },
      { flat: 0.069, fore: [[0.04, -0.069], [0.084, -0.06]], aft: [[-0.06, -0.069], [-0.1, -0.067]] },
    ],
  }),
  thousandFox: sole(0.109, [[0.13, -0.109], [0.191, -0.103]], [[-0.02, -0.104], [-0.066, -0.101]], { splay: Object.freeze([0.16, 0.24]) }),
  sheathed: sole(0.112, [[0.12, -0.112], [0.176, -0.098]], [[-0.02, -0.109], [-0.06, -0.106]], { splay: Object.freeze([0.17, 0.17]) }),
  // (his boot as it is drawn: wokenOne/drawnSkin.js BOOT, a flat sole; the old body never reads this)
  wokenOne: sole(0.065, [[0.06, -0.065], [0.133, -0.0645], [0.16, -0.06], [0.182, -0.052], [0.195, -0.041]], [[0.06, -0.065], [-0.045, -0.065], [-0.068, -0.0635], [-0.083, -0.057], [-0.0905, -0.04]]),
  halcyon: sole(0.123, [[0.13, -0.123], [0.205, -0.116]], [[-0.02, -0.118], [-0.06, -0.114]], { stiff: 0.85, splay: Object.freeze([0.12, 0.32]) }),
  // (his shoe as it is drawn: untouched/drawnSkin.js SHOE; the old body never reads this)
  untouched: sole(0.061, [[0.06, -0.061], [0.138, -0.0605], [0.168, -0.056], [0.19, -0.0495], [0.204, -0.0405]], [[0.06, -0.061], [-0.046, -0.061], [-0.069, -0.0605], [-0.081, -0.055], [-0.086, -0.04]]),
  saint: sole(0.064, [[0.1, -0.064], [0.209, -0.063]], [[-0.04, -0.064], [-0.089, -0.063]], { stiff: 0.72 }),
});
export const soleOf = (kitId) => SOLES[kitId] ?? CLOTH_SHOE;

/** The outline of foot `i` (0 right, 1 left), the heel to the toes, [z, y]: under a foot laid flat, or (`built`) in its joint's own
 *  space, as its boot hangs on it. */
export function outlineOf(S, i, built = false) {
  const F = S.feet[i], P = [...F.aft].reverse().concat(F.fore), t = built && S.tilt ? S.tilt[i] : 0;
  if (!t) return P;
  const c = Math.cos(t), k = Math.sin(t);
  return P.map(([z, y]) => [z * c - y * k, y * c + z * k]);
}

/** A foot rolled by `h` rad (+ the heel up, - the toes up) over its sole without sliding: how far its ankle goes `on` (along the
 *  foot) and `up` from where it is over the flat foot. Into `out`. */
export function rollSole(S, h, out) {
  if (!(Math.abs(h) > 1e-5)) {
    out.on = out.up = 0;
    return out;
  }
  const P = h > 0 ? S.fore : S.aft, a = Math.abs(h), w = h > 0 ? 1 : -1;
  let i = 0, X = P[0][0];
  while (i + 1 < P.length) {
    const dz = Math.abs(P[i + 1][0] - P[i][0]), dy = P[i + 1][1] - P[i][1];
    if (a <= Math.atan2(dy, dz)) break;
    X += w * Math.hypot(dz, dy);
    i++;
  }
  const z = P[i][0], y = P[i][1], c = Math.cos(h), s = Math.sin(h);
  out.on = X - (y * s + z * c);
  out.up = z * s - y * c - S.flat;
  return out;
}
