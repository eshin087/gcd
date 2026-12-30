// THE CLOAK AS CLOTH (`?cloak=a`, refine.js; ADR-hero-refine). The brief, 2026-12-26: "The cloak floats too far away
// from his legs ... Hangs closer to his legs under gravity. Drapes naturally around his body. Responds realistically to
// acceleration, turning and attacks. Flows with momentum and settles naturally when stopping."
//
// The model's cloak is one pleated sheet, sculpted standing off him: 23 cm behind his spine at the shoulders, 40 cm at
// the hem, where his legs end 11 cm behind it. Three two-piece springs turned it about that shape as boards (anim.js
// _streamers), so it never hung: at rest it slanted out behind him, in a run it stood out, going backwards it still
// streamed the way it does going forwards.
//
// Here the drawn cloak is a cloth. A net of points hangs from his shoulders in the world, not on his root: gravity, the
// air he moves through (so it is blown the right way whichever way he goes), its own weight when he starts, turns and
// stops. It cannot stretch, it folds together sideways, and his back, his legs and his forearms hold it out. The model's
// sheet is laid on the net with its pleats (each point where it was on the sheet, its depth pressed closer to the net),
// so its torn hem and its folds are the ones the model has. Only the drawn figure: the hits, the springs and the
// simulated skin are as they were (graph.js Surface, gear/tripo.js TripoSkin.update).
//
// The net lives in metres of the figure (the world's / his drawn size), y up, without the camera's lean. The wind is the
// living world's one wind (graph.js). No allocation in a frame, no Math.random: the same steps draw the same cloth.
//
// `?cloak=b` (the second round: to the owner `a` lay too close on his legs, and the cloak before was right but for how it
// stood out from him, dead still, as he stands): while he moves, strikes, rolls or is struck the cloak is the model's sheet
// on its springs, to the point as it was, and the net goes along with it (`led` 1); as he stands it is let go from there,
// falls, and hangs off his back with air between it and his legs, and a slow air of its own keeps it from hanging dead.
//
// `?cloak=c` (the fourth round): as `b`, but for backing off from a foe. The sheet is a board on his chest and its springs
// lift its lower half with his speed, whichever way he goes: running backward, his chest bent toward the foe, it stood out
// the way he was going at 40 degrees, its torn hem fanned out. There the net hangs from his shoulders instead and swings
// (`hangs`), and the leg that reaches back carries its side of the hem.
import { refined } from '../refine.js';

const NET = Object.freeze({
    // the model's sheet: height (m), half its width there, how far behind the spine at its middle and at its sides
    sheet: [
      [1.45, 0.27, 0.23, 0.12], [1.34, 0.31, 0.25, 0.13], [1.22, 0.32, 0.24, 0.18], [1.09, 0.34, 0.24, 0.195],
      [0.96, 0.35, 0.25, 0.2], [0.83, 0.37, 0.28, 0.2], [0.7, 0.4, 0.31, 0.19], [0.57, 0.43, 0.34, 0.2],
      [0.44, 0.47, 0.37, 0.22], [0.31, 0.48, 0.4, 0.22], [0.16, 0.48, 0.43, 0.2],
    ],
    held: 2, // the rows that ride on his shoulders
    seat: 0.035, // the lowest held row this much nearer his back than the model has it (m)
    pleat: [0.3, 0.045, 0.75], // a fold's depth on the net: x toward him, at most (m), x away from him
    gravity: 13, // (m/s2: a heavy cloth's, a little over the world's so it settles in a breath)
    cling: [0.9, 2.6, 3.5], // its hang toward him (m/s2) at its middle, at its sides; gone by this speed (m/s)
    flare: [3.8, 8.5], // its cut: wider at the hem than on his shoulders (the pull to his sides at its ends, m/s2: at rest, at a run's speed)
    spread: 0.8, // how much less the air blows its sides forward round him
    air: [0.5, 0.03, 10.5, 0.35], // the air's push on its face and along it (1/m), the most it can be (m/s2), how much it spreads the sides (1/m)
    flutter: [3.2, 4.3, 11, 0.75, 0.55, 2.2], // the wave the air sends down it: m/s2 at this speed of it past him (m/s), rad/s, rad a row and a column, the most x
    damp: [3.6, 3], // its swing about his shoulders dies (1/s), at rest and at a run's speed
    knock: 0.35, // what is left of its speed about him where a limb struck it
    narrow: 0.86, // sideways it folds together to this much of its width
    // standing, a row that hangs less than this much of its length under the one above is pulled down: m/s2 a metre over,
    // at most (heavy cloth: it never curls up behind him; a leg under it still holds it up)
    slope: [0.42, 700, 45],
    stiff: [0.9, 0.7], // two rows' length bent no shorter than this, and four rows' (no tighter than a right angle: no hem rolled up under itself)
    broad: [0.86, 0.72], // and across it: two columns, five (heavy cloth bends in folds, it is never wrung into a rope)
    // it goes with his shoulders: this much of their move and turn always, and all of a start, a stop or a turn past these
    // (m/s2, rad/s: he is at a run in a tenth of a second, a cut snaps his chest round in three frames), `most` the
    // fastest it may fly about them (m/s) and `least` while he and the air stand still (it lies on him: no slip of a fold
    // off a leg may twitch), `still` how long it stays awake after them (s)
    // `lag`: turned this far behind his shoulders (rad) it begins to go with the whole of the turn, and does from the second on
    carry: { lin: 0.15, rot: 0.3, start: 15, turn: 9, lag: [0.5, 1.1], most: 6.5, least: 0.12, still: 0.8 },
    body: { back: 0.14, waist: 0.125, seat: 0.135, thigh: [0.128, 0.115], shin: [0.11, 0.065], arm: 0.055, gap: 0.028 }, // what holds it out (m)
    outer: 0.4, // past this of its half width a side of it may go round the outside of a leg; the rest stays behind both
    // the steel's own room (m); it moves the cloth up to the first speed (m/s), not at all past the second. The cloth keeps
    // to his side of it, this near it in height (m: wholly, no more)
    sword: [0.03, 6, 14, 0.1, 0.2],
    ahead: [-0.05, 0.12], // how far past his spine's line it may come, its middle and its sides (m)
    passes: 6, rate: 120, // solver passes a step, steps a second
    push: [0.03, 0.08], // how far a leg moves a point a pass (m), and in the last one (a shin that whips through it takes it along)
    share: [1.33, 1.17], // where the sheet passes from his shoulders' hold to the net (rest height, m)
    led: null, breeze: null, // (`b`)
});
const LED = Object.freeze({
    ...NET,
    // the sheet on its springs leads the cloth: all of it from the second of these speeds on (m/s, rad/s), none under the
    // first; taken up in so long (s: as he sets off, at a move) and let go in `down`, once he has stood for `wait` (a hard
    // turn stops him for a moment too); `pull` how fast the net goes to it (1/s, half that where it is half led)
    led: Object.freeze({ speed: [0.6, 1.6], turn: [3, 7], up: [0.45, 0.2], down: 0.16, wait: 0.1, pull: 25 }),
    // standing: the air that moves it (m/s2 at the hem, rad/s, rad a row, rad a column)
    breeze: [1.05, 1.9, 0.5, 0.42],
    seat: 0,
    pleat: [0.6, 0.08, 0.9],
    // (off him: it hangs a little out behind, its sides nearly as far as its middle, or from the side they hide the air
    // there is between it and his legs)
    cling: [-3.3, -3, 3.5],
    flare: [4.6, 8.5],
    damp: [4.4, 3],
    stiff: [0.97, 0.88],
    carry: { ...NET.carry, least: 0.5 },
    body: { ...NET.body, gap: 0.085 },
});
export const CLOAK = Object.freeze({
  a: NET,
  b: LED,
  // `b`, but for how it goes as he backs off from a foe he is locked on to (`back`): there the sheet, a board on his chest,
  // stood out the way he was going. It hangs from his shoulders as it was sculpted, `lean` more out behind him in its upper
  // half and its lower (rad), swings there (`swing`: rad/s, how much of a swing dies in one, what of his start and his stop it
  // feels), and his legs, reaching far behind him in that run, carry it out on their side (`leg`: reach they begin at, are
  // all there at (m), how far (rad), how soon it is with them (s)). The net is drawn to that at `pull` (1/s, under his shoulders,
  // at the hem). All of it from the second of `speed` back (m/s) and of the shares of his way that are back (`part`), there and
  // gone in `time` (s); and the cloth on it: `air` what is left of the air's push, `wave` of the wave it sends down it, `damp`
  // how soon its own swing dies (1/s), `most` the fastest it flies about his shoulders (m/s), `knock` what a limb leaves it of
  // the speed it struck it with, `quick` the fastest one moves it (m/s)
  c: Object.freeze({
    ...LED,
    back: Object.freeze({
      speed: [0.4, 1.2], part: [0.3, 0.6], time: 0.1, lean: [0.2, 0.1], swing: [8, 0.55, 0.35], leg: [0.05, 0.5, 0.3, 0.04], pull: [14, 8],
      air: 0.1, wave: 0.3, damp: 8, most: 2.5, knock: 0.05, quick: 3.5,
    }),
  }),
});

const COLS = 11, F = 3; // columns of the net; how much finer the drawn sheet's grid is
const CAPS = 12; // 0-2 back, waist, seat; 3-6 thighs, shins (R, L); 7-10 forearms, upper arms (R, L); 11 the sword
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const toward = (a, b, k) => (k ? a + (b - a) * k : a);
/** Catmull-Rom weights at `t` between the 2nd and 3rd of four. */
const spline = (t) => {
  const t2 = t * t, t3 = t2 * t;
  return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
};
/** The finer grid along one side of the net: for each of its points, four of the net's and their weights. */
function finer(n) {
  const m = (n - 1) * F + 1, at = new Int32Array(m * 4), w = new Float64Array(m * 4);
  for (let i = 0; i < m; i++) {
    const k = Math.min(n - 2, Math.floor(i / F)), s = spline((i - k * F) / F);
    for (let q = 0; q < 4; q++) {
      at[i * 4 + q] = clamp(k - 1 + q, 0, n - 1);
      w[i * 4 + q] = s[q];
    }
  }
  return { m, at, w };
}

export class Cloak {
  /** `skin`: the drawn coat's own skin (gear/tripo.js TripoSkin): its weights are this class's to change. */
  constructor(rig, skin, id = 'a') {
    const T = (this.T = CLOAK[id]);
    this.rig = rig;
    this.skin = skin;
    const R = (this.rows = T.sheet.length), n = (this.n = R * COLS);
    this.wind = { x: 0, z: 0 };
    this.pending = 0; // the time the cloth has not lived yet (s)
    this.fresh = true;
    this.time = 0;
    this.u = Float64Array.from({ length: COLS }, (_, c) => this.across(c));
    // the net at rest
    const rest = (this.rest = new Float64Array(n * 3));
    for (let r = 0; r < R; r++) {
      const [y, w, mid, side] = T.sheet[r];
      for (let c = 0; c < COLS; c++) {
        const u = this.across(c), o = (r * COLS + c) * 3;
        rest[o] = u * w;
        rest[o + 1] = y;
        rest[o + 2] = -(side + (mid - side) * (1 - u * u));
      }
    }
    const dist = (a, b) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
    // its lengths: down, across, the two diagonals, two rows, and down from the held row
    this.down = new Float64Array(n);
    this.side = new Float64Array(n);
    this.diaR = new Float64Array(n);
    this.diaL = new Float64Array(n);
    this.two = new Float64Array(n);
    this.long = new Float64Array(n);
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        if (r > 0) this.down[i] = dist(i, i - COLS);
        if (r >= T.held) this.long[i] = this.long[i - COLS] + this.down[i];
        if (r > 1) this.two[i] = this.down[i] + this.down[i - COLS];
        if (c > 0) this.side[i] = dist(i, i - 1);
        if (r > 0 && c > 0) this.diaR[i] = dist(i, i - COLS - 1);
        if (r > 0 && c < COLS - 1) this.diaL[i] = dist(i, i - COLS + 1);
      }
    }
    // (every tie of a pass, in its order: which two points, no further apart than, no nearer than (squared too), the first
    // one's share of what is wrong, how much of it a pass mends)
    const pair = [], tie = [];
    const join = (a, b, most, least, share, k) => (pair.push(a * 3, b * 3), tie.push(most, least, most * most, least * least, share, k));
    for (let r = T.held; r < R; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c, free = r > T.held;
        join(i - COLS, i, this.down[i], this.down[i] * 0.97, free ? 0.35 : 0, 1);
        join(i - 2 * COLS, i, Infinity, this.two[i] * T.stiff[0], r > T.held + 1 ? 0.35 : 0, 0.5);
        if (r > 4) join(i - 4 * COLS, i, Infinity, (this.two[i] + this.two[i - 2 * COLS]) * T.stiff[1], r > T.held + 3 ? 0.35 : 0, 0.4);
        if (c > 0) {
          join(i - 1, i, this.side[i], this.side[i] * T.narrow, 0.5, 0.8);
          join(i - COLS - 1, i, this.diaR[i], 0, free ? 0.4 : 0, 0.6);
        }
        if (c < COLS - 1) join(i - COLS + 1, i, this.diaL[i], 0, free ? 0.4 : 0, 0.6);
        if (c > 1) join(i - 2, i, Infinity, dist(i, i - 2) * T.broad[0], 0.5, 0.5);
        if (c > 4) join(i - 5, i, Infinity, dist(i, i - 5) * T.broad[1], 0.5, 0.4);
      }
    }
    this.pair = Int32Array.from(pair);
    this.ties = Float64Array.from(tie);
    this.X = new Float64Array(n * 3);
    // (`b`) how much the model's sheet leads the net now, and where the net's points are on that sheet, last and now
    this.led = 0;
    this.stood = 0; // how long he has stood, and how long this frame is (s)
    this.span = 1 / 60;
    this.busy = false;
    this.locked = false; // (a foe is locked on)
    // (`c`) how much he backs off from it, where the net's points hang then, last and now; that hang's swing (rad, rad/s) and
    // his hips' speed ahead; how much each leg carries it (his right one's side, his left's)
    this.backing = 0;
    this.back0 = T.back ? new Float64Array(n * 3) : null;
    this.back1 = T.back ? new Float64Array(n * 3) : null;
    this.sway = { at: 0, by: 0, ahead: 0, legs: [0, 0] };
    this.aim0 = T.led ? new Float64Array(n * 3) : null;
    this.aim1 = T.led ? new Float64Array(n * 3) : null;
    this.Q = new Float64Array(n * 3);
    this.V = new Float64Array(n * 3);
    this.hit = new Float64Array(n); // how lately a limb or the steel struck each point: 1 now, gone in a few steps
    const h = (this.nh = T.held * COLS);
    this.pin0 = new Float64Array(h * 3);
    this.pin1 = new Float64Array(h * 3);
    // what holds it out: his back, waist and seat (each across him), two thighs, two shins, his arms, the sword
    const { legs: J, arms: K } = rig;
    this.parts = [
      [J.R.thigh, 0, -0.43], [J.L.thigh, 0, -0.43], [J.R.shin, 0, -0.4], [J.L.shin, 0, -0.4],
      [K.R.fore, 0, -0.31], [K.L.fore, 0, -0.31], [K.R.upper, -0.05, -0.28], [K.L.upper, -0.05, -0.28],
    ].map(([node, from, to]) => ({ node, from, to }));
    this.caps0 = new Float64Array(CAPS * 6);
    this.caps1 = new Float64Array(CAPS * 6);
    this.caps = new Float64Array(CAPS * 6);
    const B = T.body, g = B.gap, A = [B.arm, B.arm];
    this.radii = [B.back, B.back, B.waist, B.waist, B.seat, B.seat, ...B.thigh, ...B.thigh, ...B.shin, ...B.shin, ...A, ...A, ...A, ...A, T.sword[0], T.sword[0]].map((r) => r + g);
    this.limb = new Float64Array(4 * 10); // each piece of a leg now: its way down, its front, its side (units), its length
    this.steel = 0; // how much of the sword the cloth feels now
    this.stir = 1; // how awake the cloth is: 1 while he moves, toward 0 as he and the air stand still
    this.by = new Float64Array(4); // the turn it is carried round by (a quaternion)
    this.shift = new Float64Array(3); // how far it is carried along
    this.frame = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
    this.last = { ...this.frame };
    this.view = { c: 1, s: 0, x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 }; // his shoulders' speed as the cloth feels it, the rest of it, and all of it
    this.moved = { x: 0, y: 0, z: 0 };
    this.shoulders = { x: 0, y: 0, z: 0 };
    // his spine's line down to the floor, the way he faces along the ground, how upright he is; his own left and front
    this.axis = { x: 0, y: 0, z: 0, hx: 0, hz: 1, up: 1, lx: 1, ly: 0, lz: 0, fx: 0, fy: 0, fz: 1, cx: 0, cy: 0, cz: 0 };
    this.axis0 = { ...this.axis };
    // the drawn sheet's grid
    this.fc = finer(COLS);
    this.fr = finer(R);
    const fn = (this.fn = this.fc.m * this.fr.m);
    this.half = new Float64Array(this.fr.m * COLS * 3);
    this.G = new Float64Array(fn * 3);
    this.U = new Float64Array(fn * 3);
    this.D = new Float64Array(fn * 3);
    this.N = new Float64Array(fn * 3);
    this.L = new Float64Array(n * 3);
    this.bind();
  }

  across(c) {
    return (2 * c) / (COLS - 1) - 1;
  }

  /** The skin's points on the net: which of them are the cloak, where on it, and the weights that hold its top. */
  bind() {
    const { rig, skin, T } = this, { rest, restN, joints } = skin, m = rest.length / 3;
    // (`b`: the skin keeps its own, the sheet is drawn by them; these are for what hangs)
    const idx = T.led ? skin.idx.slice() : skin.idx, wts = T.led ? skin.wts.slice() : skin.wts;
    const sheets = new Set();
    for (const s of rig.streamers ?? []) for (const j of [...(s.segs ?? []), ...(s.mids ?? [])]) sheets.add(joints.indexOf(j));
    sheets.delete(-1);
    const chest = joints.indexOf(rig.chest), spine = joints.indexOf(rig.spine), pelvis = joints.indexOf(rig.pelvis);
    const at = new Map(), place = new Int32Array(m), px = [], share = [];
    for (let i = 0; i < m; i++) {
      const key = `${rest[i * 3]},${rest[i * 3 + 1]},${rest[i * 3 + 2]}`;
      let p = at.get(key);
      if (p === undefined) {
        at.set(key, (p = px.length / 3));
        px.push(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]);
        share.push(0);
      }
      place[i] = p;
      let w = 0;
      for (let k = 0; k < 4; k++) if (sheets.has(idx[i * 4 + k])) w += wts[i * 4 + k];
      if (w > share[p]) share[p] = w;
    }
    // (his jacket's ring round the waist and ribs took the sheets' joints too, by where it is: it is his body's)
    const jacket = (p) => {
      const x = px[p * 3] / 0.205, z = (px[p * 3 + 2] + 0.02) / 0.168, y = px[p * 3 + 1];
      return y > 0.99 && y < 1.33 && x * x + z * z < 1;
    };
    for (let p = 0; p < share.length; p++) share[p] = jacket(p) ? -1 : smooth(0.35, 0.75, share[p]) * smooth(T.share[0], T.share[1], px[p * 3 + 1]);
    for (let i = 0; i < m; i++) {
      const s = share[place[i]], y = rest[i * 3 + 1];
      for (let k = 0; k < 4; k++) {
        const o = i * 4 + k;
        if (s >= 1) wts[o] = 0; // (all the net's: nothing to skin)
        else if (sheets.has(idx[o])) idx[o] = s < 0 ? (y > 1.17 ? chest : y > 1.05 ? spine : pelvis) : chest;
      }
    }
    // the held rows ride as the model's cloth near them does
    const ride = (h, idx, wts, low) => {
      const near = [];
      for (let i = 0; i < h; i++) {
        const x = this.rest[i * 3], y = this.rest[i * 3 + 1], z = this.rest[i * 3 + 2], sum = new Map();
        let all = 0;
        for (let q = 0; q < m; q++) {
          if (rest[q * 3 + 2] > -0.06 || rest[q * 3 + 1] < low) continue;
          const d = (rest[q * 3] - x) ** 2 + (rest[q * 3 + 1] - y) ** 2 + (rest[q * 3 + 2] - z) ** 2;
          const w = Math.exp(-d / (2 * 0.05 * 0.05));
          if (w < 1e-3) continue;
          for (let k = 0; k < 4; k++) {
            const o = q * 4 + k;
            if (!(wts[o] > 0)) continue;
            sum.set(idx[o], (sum.get(idx[o]) ?? 0) + w * wts[o]);
            all += w * wts[o];
          }
        }
        if (!(all > 0)) (sum.clear(), sum.set(chest, 1), (all = 1));
        near.push([...sum].filter(([, w]) => w / all > 0.01).map(([j, w]) => [j * 12, w / all]));
      }
      // (flat, for the frame: `at[i]` to `at[i + 1]` are point i's joints and their weights)
      const joint = [], weight = [], at = new Int32Array(h + 1);
      for (let i = 0; i < h; i++) {
        const all = near[i].reduce((a, [, w]) => a + w, 0);
        for (const [j, w] of near[i]) joint.push(j), weight.push(w / all);
        at[i + 1] = joint.length;
      }
      return { at, joint: Int32Array.from(joint), weight: Float64Array.from(weight) };
    };
    const held = ride(this.nh, idx, wts, 1.2);
    this.nearAt = held.at;
    this.nearJ = held.joint;
    this.nearW = held.weight;
    // (`b`: and every row as the sheet on its springs does)
    if (T.led) this.lead = ride(this.n, skin.idx, skin.wts, 0);
    // where each of the cloak's points lies on the net: a cell of the finer grid, and how far off it
    this.L.set(this.rest);
    this.refine();
    const { fc, fr, G, U, D, N } = this, ids = [], cell = [], w4 = [], off = [];
    const flat = (this.flat = { U: U.slice(), D: D.slice(), N: N.slice() });
    const tab = T.sheet, v = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
    const mix = (A, o, w, out) => {
      for (let k = 0; k < 3; k++) out[k] = A[o + k] * w[0] + A[o + 3 + k] * w[1] + A[o + fc.m * 3 + k] * w[2] + A[o + fc.m * 3 + 3 + k] * w[3];
      return out;
    };
    const slot = new Int32Array(share.length).fill(-1);
    for (let p = 0; p < share.length; p++) {
      if (!(share[p] > 0)) continue;
      const x = px[p * 3], y = px[p * 3 + 1], z = px[p * 3 + 2];
      let r = 0;
      while (r < tab.length - 2 && y < tab[r + 1][0]) r++;
      const t = clamp((tab[r][0] - y) / (tab[r][0] - tab[r + 1][0]), 0, 1), wide = tab[r][1] + (tab[r + 1][1] - tab[r][1]) * t;
      const gr = clamp((r + t) * F, 0, fr.m - 1.0001), gc = clamp(((x / wide + 1) / 2) * (COLS - 1) * F, 0, fc.m - 1.0001);
      const r0 = Math.floor(gr), c0 = Math.floor(gc), tr = gr - r0, tc = gc - c0, o = (r0 * fc.m + c0) * 3;
      const w = [(1 - tr) * (1 - tc), (1 - tr) * tc, tr * (1 - tc), tr * tc];
      mix(G, o, w, v);
      mix(U, o, w, a);
      mix(D, o, w, b);
      mix(N, o, w, c);
      const dx = x - v[0], dy = y - v[1], dz = z - v[2];
      const d = dx * c[0] + dy * c[1] + dz * c[2], low = smooth(1.3, 1.05, y);
      const pressed = d > 0 ? Math.min(d * T.pleat[0], T.pleat[1]) : d * T.pleat[2];
      slot[p] = ids.length;
      ids.push(p);
      cell.push(o);
      w4.push(...w);
      off.push(dx * a[0] + dy * a[1] + dz * a[2], dx * b[0] + dy * b[1] + dz * b[2], d + (pressed - d) * low, share[p]);
    }
    this.cell = Int32Array.from(cell);
    this.w4 = Float64Array.from(w4);
    this.off = Float64Array.from(off);
    this.pos = new Float64Array(ids.length * 3);
    this.turn = new Float64Array(ids.length * 9);
    // every corner of those points, with its normal in the rest net's own directions there
    const corner = [], nn = [];
    for (let i = 0; i < m; i++) {
      const s = slot[place[i]];
      if (s < 0) continue;
      const o = this.cell[s], w = [this.w4[s * 4], this.w4[s * 4 + 1], this.w4[s * 4 + 2], this.w4[s * 4 + 3]];
      mix(flat.U, o, w, a);
      mix(flat.D, o, w, b);
      mix(flat.N, o, w, c);
      const x = restN[i * 3], y = restN[i * 3 + 1], z = restN[i * 3 + 2];
      corner.push(i, s);
      nn.push(x * a[0] + y * a[1] + z * a[2], x * b[0] + y * b[1] + z * b[2], x * c[0] + y * c[1] + z * c[2]);
    }
    this.corner = Int32Array.from(corner);
    this.own = new Float32Array((corner.length / 2) * 6);
    // (what the hem's folding may pass by: wholly the net's)
    this.whole = new Uint8Array(m);
    for (let i = 0; i < corner.length; i += 2) if (off[corner[i + 1] * 4 + 3] >= 1) this.whole[corner[i]] = 1;
    this.nn = Float64Array.from(nn);
    // (`b`: what hangs from his shoulders beside the net is held by them, not by the springs, as far as it hangs)
    if (T.led) {
      const own = [];
      for (let i = 0; i < m; i++) {
        if (this.whole[i]) continue;
        for (let k = i * 4; k < i * 4 + 4; k++) if (idx[k] !== skin.idx[k]) { own.push(i); break; }
      }
      this.band = Int32Array.from(own);
      this.bandJ = Int32Array.from(own.flatMap((i) => [0, 1, 2, 3].map((k) => idx[i * 4 + k] * 12)));
      this.bandW = Float64Array.from(own.flatMap((i) => [0, 1, 2, 3].map((k) => wts[i * 4 + k])));
    }
  }

  /** What the hem's folding may pass by: nothing, as long as the sheet leads. */
  get mine() {
    return this.led > 0 ? null : this.whole;
  }

  /** The finer grid (G) of the net in `L`, with its directions: across (U), down (D), toward him (N), each a unit. */
  refine() {
    const { L, half, G, U, D, N, fc, fr } = this;
    for (let i = 0; i < fr.m; i++) {
      for (let c = 0; c < COLS; c++) {
        const o = (i * COLS + c) * 3;
        let x = 0, y = 0, z = 0;
        for (let q = 0; q < 4; q++) {
          const k = (fr.at[i * 4 + q] * COLS + c) * 3, w = fr.w[i * 4 + q];
          x += L[k] * w;
          y += L[k + 1] * w;
          z += L[k + 2] * w;
        }
        half[o] = x;
        half[o + 1] = y;
        half[o + 2] = z;
      }
      for (let j = 0; j < fc.m; j++) {
        const o = (i * fc.m + j) * 3;
        let x = 0, y = 0, z = 0;
        for (let q = 0; q < 4; q++) {
          const k = (i * COLS + fc.at[j * 4 + q]) * 3, w = fc.w[j * 4 + q];
          x += half[k] * w;
          y += half[k + 1] * w;
          z += half[k + 2] * w;
        }
        G[o] = x;
        G[o + 1] = y;
        G[o + 2] = z;
      }
    }
    const row = fc.m * 3;
    for (let i = 0; i < fr.m; i++) {
      for (let j = 0; j < fc.m; j++) {
        const o = i * row + j * 3, a = j > 0 ? o - 3 : o, b = j < fc.m - 1 ? o + 3 : o, u = i > 0 ? o - row : o, d = i < fr.m - 1 ? o + row : o;
        let ax = G[b] - G[a], ay = G[b + 1] - G[a + 1], az = G[b + 2] - G[a + 2];
        let bx = G[d] - G[u], by = G[d + 1] - G[u + 1], bz = G[d + 2] - G[u + 2];
        const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1, bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
        ax /= al;
        ay /= al;
        az /= al;
        bx /= bl;
        by /= bl;
        bz /= bl;
        // (across x down: toward him, for a sheet behind him whose across runs to his left)
        let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        U[o] = ax;
        U[o + 1] = ay;
        U[o + 2] = az;
        D[o] = bx;
        D[o + 1] = by;
        D[o + 2] = bz;
        N[o] = nx / nl;
        N[o + 1] = ny / nl;
        N[o + 2] = nz / nl;
      }
    }
  }

  /** A joint in root space (a scratch matrix: the next call's too). */
  on(node) {
    return this.skin._m.multiplyMatrices(this.skin._ri, node.matrixWorld);
  }

  /** One end of a piece of his body: (x, y, z) on the joint `m`, at `o` of the pieces, in the net's metres. */
  put(o, m, x, y, z) {
    const q = m.elements, { view, caps1 } = this, a = q[0] * x + q[4] * y + q[8] * z + q[12], d = q[2] * x + q[6] * y + q[10] * z + q[14];
    caps1[o] = view.c * a + view.s * d + view.x;
    caps1[o + 1] = q[1] * x + q[5] * y + q[9] * z + q[13] + view.y;
    caps1[o + 2] = view.c * d - view.s * a + view.z;
  }

  /** Where he is and what of him holds the cloth out, in the net's metres (`S`: the skin's joints, root space). */
  read(S) {
    const { skin, rig, T, view, frame, pin1, nearAt, nearJ, nearW, rest, parts } = this, e = skin.root.matrixWorld.elements;
    const k = Math.sqrt(e[0] * e[0] + e[2] * e[2]) || 1;
    view.c = e[0] / k;
    view.s = -e[2] / k;
    view.x = e[12] / k;
    view.y = e[13] / k;
    view.z = e[14] / k;
    const { c, s } = view;
    for (let i = 0; i < this.nh; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2] + (i >= this.nh - COLS ? T.seat : 0);
      let a = 0, b = 0, d = 0;
      for (let q = nearAt[i]; q < nearAt[i + 1]; q++) {
        const o = nearJ[q], w = nearW[q];
        a += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]);
        b += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]);
        d += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
      }
      pin1[i * 3] = c * a + s * d + view.x;
      pin1[i * 3 + 1] = b + view.y;
      pin1[i * 3 + 2] = c * d - s * a + view.z;
    }
    if (T.led) this.aim(S);
    let m = this.on(rig.chest);
    const q = m.elements;
    // (his chest: where it is, how it is turned, the way it faces along the ground)
    this.turned(frame, c, s, q);
    frame.x = c * q[12] + s * q[14] + view.x;
    frame.y = q[13] + view.y;
    frame.z = c * q[14] - s * q[12] + view.z;
    const fx = c * q[8] + s * q[10], fz = c * q[10] - s * q[8], up = q[5], fy = q[9];
    this.put(0, m, -0.06, 0.09, -0.025);
    this.put(3, m, 0.06, 0.09, -0.025);
    this.put(6, m, -0.05, -0.06, -0.025);
    this.put(9, m, 0.05, -0.06, -0.025);
    m = this.on(rig.pelvis);
    const px = c * m.elements[12] + s * m.elements[14] + view.x, pz = c * m.elements[14] - s * m.elements[12] + view.z, py = m.elements[13] + view.y;
    const gx = c * m.elements[8] + s * m.elements[10], gz = c * m.elements[10] - s * m.elements[8];
    const s0 = m.elements[0], s1 = m.elements[1], s2 = m.elements[2];
    this.put(12, m, -0.075, -0.02, -0.03);
    this.put(15, m, 0.075, -0.02, -0.03);
    let o = 18;
    for (let i = 0; i < parts.length; i++, o += 6) {
      m = this.on(parts[i].node);
      this.put(o, m, 0, parts[i].from, 0);
      this.put(o + 3, m, 0, parts[i].to, 0);
    }
    m = this.on(rig.sword);
    this.put(o, m, 0, 0, -0.12);
    this.put(o + 3, m, 0, 0, 0.93);
    // the way he faces, his chest and his hips together, and his spine's line down to the floor
    const A = this.axis;
    let hx = fx + gx, hz = fz + gz;
    const hl = Math.sqrt(hx * hx + hz * hz);
    if (hl > 1e-3) {
      hx /= hl;
      hz /= hl;
    } else (hx = this.axis0.hx), (hz = this.axis0.hz);
    A.x = px;
    A.y = py;
    A.z = pz;
    A.hx = hx;
    A.hz = hz;
    A.up = up;
    // (his left: along the ground while he stands, however he twists and bends; his hips' own in a tumble, that turns about
    // it; and his chest's front, that goes round with him)
    const t = smooth(0.25, 0.75, up), fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
    const lx = hz * t + (c * s0 + s * s2) * (1 - t), ly = s1 * (1 - t), lz = -hx * t + (c * s2 - s * s0) * (1 - t), ll = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
    A.lx = lx / ll;
    A.ly = ly / ll;
    A.lz = lz / ll;
    A.fx = fx / fl;
    A.fy = fy / fl;
    A.fz = fz / fl;
    A.cx = frame.x;
    A.cy = frame.y;
    A.cz = frame.z;
  }

  /** Where the sheet on its springs has each of the net's points (`b`). */
  aim(S) {
    const { rest, view, aim1, n, lead: { at, joint, weight } } = this, { c, s } = view;
    for (let i = 0; i < n; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      let a = 0, b = 0, d = 0;
      for (let q = at[i]; q < at[i + 1]; q++) {
        const o = joint[q], w = weight[q];
        a += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]);
        b += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]);
        d += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
      }
      aim1[i * 3] = c * a + s * d + view.x;
      aim1[i * 3 + 1] = b + view.y;
      aim1[i * 3 + 2] = c * d - s * a + view.z;
    }
  }

  /** How much that sheet leads the net from here (`b`): wholly while he is at a move (`busy`), tumbles, turns fast or goes
   *  somewhere, not at all as he stands. */
  follow(dt) {
    const { led: L, back: K } = this.T, { axis: A, axis0: B } = this;
    let go = 1, off = 0;
    if (!this.busy) {
      const v = Math.sqrt((A.x - B.x) ** 2 + (A.z - B.z) ** 2) / dt;
      const w = Math.abs(Math.atan2(A.hx * B.hz - A.hz * B.hx, A.hx * B.hx + A.hz * B.hz)) / dt;
      if (K && this.locked && v > 1e-3) {
        const back = -((A.x - B.x) * A.hx + (A.z - B.z) * A.hz) / dt;
        off = smooth(K.speed[0], K.speed[1], back) * smooth(K.part[0], K.part[1], back / v);
      }
      go = Math.max(Math.max(smooth(L.speed[0], L.speed[1], v), smooth(L.turn[0], L.turn[1], w)) * (1 - off), 1 - smooth(0.4, 0.75, A.up));
    }
    if (K) this.hangs(dt, off);
    this.stood = go < this.led ? this.stood + dt : 0;
    if (go > this.led) this.led = Math.min(go, this.led + dt / L.up[this.busy ? 1 : 0]);
    else if (this.stood > L.wait * (1 - off)) this.led = Math.max(go, this.led - dt / L.down);
  }

  /** (`c`) Backing off (`off`: how much, now): how its hang swings, and where it has each of the net's points. */
  hangs(dt, off) {
    const { T, axis: A, axis0: B, sway: W, caps1: P, back0, back1, pin1, rest, rows: R, u: U } = this, K = T.back;
    const ahead = ((A.x - B.x) * A.hx + (A.z - B.z) * A.hz) / dt, was = this.backing;
    this.backing += (off - was) * (1 - Math.exp(-dt / K.time));
    if (!off && this.backing < 1e-3) this.backing = 0;
    if (!was) (W.at = W.by = W.legs[0] = W.legs[1] = 0), (W.ahead = ahead);
    if (!this.backing) return;
    // a pendulum from his shoulders: his start leaves it behind (toward his back), his stop throws it on
    const rate = K.swing[0], dies = K.swing[1], n = Math.min(40, Math.ceil(dt * 240)), h = dt / n;
    const by = clamp((ahead - W.ahead) / dt, -40, 40) * K.swing[2];
    for (let i = 0; i < n; i++) {
      W.by += (by - rate * rate * W.at - 2 * dies * rate * W.by) * h;
      W.at += W.by * h;
    }
    W.ahead = ahead;
    // how far behind his hips each ankle is
    for (let k = 0; k < 2; k++) {
      const o = (5 + k) * 6 + 3, reach = -((P[o] - A.x) * A.hx + (P[o + 2] - A.z) * A.hz);
      W.legs[k] += (smooth(K.leg[0], K.leg[1], reach) - W.legs[k]) * (1 - Math.exp(-dt / K.leg[3]));
    }
    const top = (T.held - 1) * COLS, hx = A.hx, hz = A.hz;
    for (let c = 0; c < COLS; c++) {
      const s = 0.5 + 0.5 * U[c], leg = K.leg[2] * (W.legs[0] * (1 - s) + W.legs[1] * s);
      let o = (top + c) * 3, x = pin1[o], y = pin1[o + 1], z = pin1[o + 2];
      for (let r = T.held; r < R; r++) {
        const q = o + COLS * 3, low = (r - T.held + 1) / (R - T.held), t = K.lean[0] + (K.lean[1] - K.lean[0]) * low + W.at * (0.7 + 0.3 * low) + leg * low;
        const cos = Math.cos(t), sin = Math.sin(t), left = rest[q] - rest[o], down = rest[q + 1] - rest[o + 1], out = rest[q + 2] - rest[o + 2], front = out * cos + down * sin;
        x += hz * left + hx * front;
        y += down * cos - out * sin;
        z += hz * front - hx * left;
        back1[q] = x;
        back1[q + 1] = y;
        back1[q + 2] = z;
        o = q;
      }
    }
    if (!was) back0.set(back1);
  }

  /** The net where that sheet has it, with the speed it has there. */
  along(dt) {
    const { X, V, aim0, aim1, n } = this;
    for (let i = 0; i < n * 3; i++) {
      X[i] = aim1[i];
      V[i] = (aim1[i] - aim0[i]) / dt;
    }
    this.hit.fill(0);
    this.time += dt;
  }

  /** `out`'s quaternion: his chest's turn in the world (`q` its matrix, root space; `c`, `s` his heading). */
  turned(out, c, s, q) {
    const a = c * q[0] + s * q[2], b = c * q[4] + s * q[6], d = c * q[8] + s * q[10];
    const e = q[1], f = q[5], g = q[9], h = c * q[2] - s * q[0], i = c * q[6] - s * q[4], j = c * q[10] - s * q[8];
    const t = a + f + j;
    let x, y, z, w;
    if (t > 0) {
      const k = 0.5 / Math.sqrt(t + 1);
      (w = 0.25 / k), (x = (i - g) * k), (y = (d - h) * k), (z = (e - b) * k);
    } else if (a > f && a > j) {
      const k = 2 * Math.sqrt(1 + a - f - j);
      (w = (i - g) / k), (x = 0.25 * k), (y = (b + e) / k), (z = (d + h) / k);
    } else if (f > j) {
      const k = 2 * Math.sqrt(1 + f - a - j);
      (w = (d - h) / k), (x = (b + e) / k), (y = 0.25 * k), (z = (g + i) / k);
    } else {
      const k = 2 * Math.sqrt(1 + j - a - f);
      (w = (e - b) / k), (x = (d + h) / k), (y = (g + i) / k), (z = 0.25 * k);
    }
    const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
    out.qx = x * l;
    out.qy = y * l;
    out.qz = z * l;
    out.qw = w * l;
  }

  /** The points of A up to `m`, turned by `by` about where his chest was and moved along with it (`free`: directions). */
  go(A, m, free) {
    const { by: q, last: l, shift } = this, qx = q[0], qy = q[1], qz = q[2], qw = q[3], x = free ? 0 : l.x, y = free ? 0 : l.y, z = free ? 0 : l.z;
    const mx = free ? 0 : shift[0], my = free ? 0 : shift[1], mz = free ? 0 : shift[2];
    for (let o = 0; o < m * 3; o += 3) {
      const vx = A[o] - x, vy = A[o + 1] - y, vz = A[o + 2] - z;
      const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
      A[o] = vx + qw * tx + qy * tz - qz * ty + x + mx;
      A[o + 1] = vy + qw * ty + qz * tx - qx * tz + y + my;
      A[o + 2] = vz + qw * tz + qx * ty - qy * tx + z + mz;
    }
  }

  /** The cloth goes with his shoulders a little always, and wholly past what cloth can follow (a dash, a blink, a cut's
   *  snap of the chest, a roll): the rest of their move it feels as its own weight. */
  carried(dt) {
    const { frame: f, last: l, T, X, V, pin0, caps0, n, moved, vel } = this, C = T.carry;
    const dx = f.x - l.x, dy = f.y - l.y, dz = f.z - l.z;
    // what of their change of speed it feels: no more than `start` (the rest moves the whole cloth along, `moved`)
    const old = this.shoulders, tx0 = dx / dt, ty0 = dy / dt, tz0 = dz / dt;
    let gx = (tx0 - old.x) * (1 - C.lin), gy = (ty0 - old.y) * (1 - C.lin), gz = (tz0 - old.z) * (1 - C.lin);
    const g = Math.sqrt(gx * gx + gy * gy + gz * gz), most = C.start * dt;
    if (g > most) {
      gx *= most / g;
      gy *= most / g;
      gz *= most / g;
    }
    vel.x += gx;
    vel.y += gy;
    vel.z += gz;
    old.x = tx0;
    old.y = ty0;
    old.z = tz0;
    const mx = dx - vel.x * dt, my = dy - vel.y * dt, mz = dz - vel.z * dt;
    // the turn from last to now
    let x = f.qw * -l.qx + f.qx * l.qw + f.qy * -l.qz - f.qz * -l.qy;
    let y = f.qw * -l.qy - f.qx * -l.qz + f.qy * l.qw + f.qz * -l.qx;
    let z = f.qw * -l.qz + f.qx * -l.qy - f.qy * -l.qx + f.qz * l.qw;
    let w = f.qw * l.qw - f.qx * -l.qx - f.qy * -l.qy - f.qz * -l.qz;
    if (w < 0) (x = -x), (y = -y), (z = -z), (w = -w);
    const half = Math.acos(clamp(w, -1, 1)), a = 2 * half;
    let t = C.rot;
    // (tumbling, the cloth stays round him: it goes with nearly all of the turn)
    const roll = 1 - smooth(0.05, 0.6, this.axis.up);
    t += (0.85 - t) * roll;
    if (a * (1 - t) > C.turn * dt) t = 1 - (C.turn * dt) / a;
    if (a > 1e-4) t += (1 - t) * smooth(C.lag[0], C.lag[1], this.lag() * (y / Math.sqrt(x * x + y * y + z * z)));
    const si = Math.sin(half), by = this.by;
    by[0] = by[1] = by[2] = 0;
    by[3] = 1;
    if (a * t > 1e-6 && si > 1e-6) {
      const b = Math.sin(half * t) / si;
      by[0] = x * b;
      by[1] = y * b;
      by[2] = z * b;
      by[3] = Math.cos(half * t);
    }
    this.shift[0] = mx;
    this.shift[1] = my;
    this.shift[2] = mz;
    this.go(X, n, false);
    this.go(V, n, true);
    this.go(pin0, this.nh, false);
    if (T.led) this.go(this.aim0, n, false);
    if (this.backing) this.go(this.back0, n, false);
    this.go(caps0, CAPS * 2, false);
    const A = this.axis0;
    A.x += mx;
    A.y += my;
    A.z += mz;
    moved.x = mx / dt;
    moved.y = my / dt;
    moved.z = mz / dt;
  }

  /** How far its lower rows are turned about him behind his shoulders' row (rad, along the ground; + : he turned to his left). */
  lag() {
    const { X, rows: R, T } = this, a = (T.held - 1) * COLS * 3, last = (COLS - 1) * 3;
    const px = X[a + last] - X[a], pz = X[a + last + 2] - X[a + 2];
    let x = 0, z = 0;
    for (let r = R - 5; r < R; r++) {
      const o = r * COLS * 3;
      x += X[o + last] - X[o];
      z += X[o + last + 2] - X[o + 2];
    }
    return Math.atan2(px * z - pz * x, px * x + pz * z);
  }

  /** The net laid out as the model has it, on him as he is, and left to hang. */
  settle() {
    const { X, V, rest, n, view, pin0, pin1, caps0, caps1, T } = this, { c, s } = view;
    for (let i = 0; i < n; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      // (from its held row down as that row stands: he may be leaning, crouched or lying)
      if (i < this.nh) continue;
      const k = (T.held - 1) * COLS + (i % COLS), o = k * 3;
      X[i * 3] = pin1[o] + c * (x - rest[o]) * 0.7 + s * (z - rest[o + 2]);
      X[i * 3 + 1] = Math.max(view.y + 0.02, pin1[o + 1] + y - rest[o + 1]);
      X[i * 3 + 2] = pin1[o + 2] + c * (z - rest[o + 2]) - s * (x - rest[o]) * 0.7;
    }
    for (let i = 0; i < this.nh * 3; i++) X[i] = pin0[i] = pin1[i];
    caps0.set(caps1);
    if (T.led) this.aim0.set(this.aim1);
    this.led = this.backing = 0;
    Object.assign(this.axis0, this.axis);
    V.fill(0);
    for (const v of [this.vel, this.moved, this.shoulders]) v.x = v.y = v.z = 0;
    this.steel = this.stir = 1;
    const h = 1 / T.rate;
    for (let i = 0; i < 100; i++) this.step(h, 1, 0.94);
  }

  /** The cloth `dt` s on. */
  live(dt) {
    const { T, frame, axis, pin0, pin1, caps0, caps1 } = this;
    if (T.led) this.follow(dt);
    this.carried(dt);
    // (a blade at rest or carried in a run holds the cloth off it; one in a cut goes by)
    const e = CAPS * 6 - 3, v = this.vel, fast = Math.sqrt(((caps1[e] - caps0[e]) / dt - v.x) ** 2 + ((caps1[e + 1] - caps0[e + 1]) / dt - v.y) ** 2 + ((caps1[e + 2] - caps0[e + 2]) / dt - v.z) ** 2);
    this.steel = 1 - smooth(T.sword[1], T.sword[2], fast);
    let go = Math.sqrt(this.wind.x ** 2 + this.wind.z ** 2) / 2;
    for (let i = 0; i < CAPS * 6; i += 3) go = Math.max(go, Math.sqrt((caps1[i] - caps0[i]) ** 2 + (caps1[i + 1] - caps0[i + 1]) ** 2 + (caps1[i + 2] - caps0[i + 2]) ** 2) / dt);
    // (his breath and the sway of his blade do not wake it)
    this.stir = Math.max(this.stir * Math.exp(-dt / T.carry.still), smooth(0.2, 1.6, go));
    const n = Math.max(1, Math.round(dt * T.rate - 0.25)), h = dt / n;
    this.span = dt;
    if (this.led >= 1) this.along(dt);
    else
      for (let i = 1; i <= n; i++) {
        this.time += h;
        this.step(h, i / n, 1);
      }
    pin0.set(pin1);
    caps0.set(caps1);
    if (T.led) this.aim0.set(this.aim1);
    if (this.backing) this.back0.set(this.back1);
    // (now is the next one's last: `read` writes the other anew)
    this.axis = this.axis0;
    this.axis0 = axis;
    this.frame = this.last;
    this.last = frame;
  }

  /** One step of `h` s, his body `u` of the way from where it was to where it is; `keep` of the speed kept. */
  step(h, u, keep) {
    const { T, X, V, Q, n, nh, pin0, pin1, caps, caps0, caps1, vel, moved, wind, rows: R, down, axis, axis0, u: U } = this;
    for (let i = 0; i < CAPS * 6; i++) caps[i] = caps0[i] + (caps1[i] - caps0[i]) * u;
    for (let i = 0; i < nh * 3; i++) Q[i] = pin0[i] + (pin1[i] - pin0[i]) * u;
    const hx = axis0.hx + (axis.hx - axis0.hx) * u, hz = axis0.hz + (axis.hz - axis0.hz) * u;
    const ax = axis0.x + (axis.x - axis0.x) * u, az = axis0.z + (axis.z - axis0.z) * u;
    const stands = smooth(0.25, 0.75, axis.up);
    // (`c`, backing off: heavier, slower, the air less on it)
    const off = this.backing, K = T.back;
    const most = T.carry.least + (toward(T.carry.most, K?.most, off) - T.carry.least) * this.stir, knock = toward(T.knock, K?.knock, off);
    const speed = Math.sqrt((vel.x + moved.x) ** 2 + (vel.z + moved.z) ** 2), run = Math.min(1, speed / T.flutter[1]);
    const flare = (T.flare[0] + (T.flare[1] - T.flare[0]) * run) * stands;
    const calm = Math.exp(-toward(T.damp[0] + (T.damp[1] - T.damp[0]) * run, K?.damp, off) * h);
    const air = T.breeze, breath = air ? air[0] * stands * (1 - run) : 0, t = this.time;
    const slack = toward(1, K?.air, off), cling = stands * (1 - smooth(0, T.cling[2], speed)), blown = Math.sqrt((vel.x + moved.x - wind.x) ** 2 + (vel.z + moved.z - wind.z) ** 2), wave = T.flutter[0] * Math.min(T.flutter[5], (blown / T.flutter[1]) ** 2) * toward(1, K?.wave, off);
    for (let r = T.held; r < R; r++) {
      const depth = (r - T.held + 1) / (R - T.held);
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c, o = i * 3;
        const e = U[c];
        // its face there, from its neighbours
        const a = c > 0 ? o - 3 : o, b = c < COLS - 1 ? o + 3 : o, up = o - COLS * 3, dn = r < R - 1 ? o + COLS * 3 : o;
        const ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2];
        const dx = X[dn] - X[up], dy = X[dn + 1] - X[up + 1], dz = X[dn + 2] - X[up + 2];
        let nx = dy * uz - dz * uy, ny = dz * ux - dx * uz, nz = dx * uy - dy * ux;
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl;
        ny /= nl;
        nz /= nl;
        // the air against it (it may be carried along: the air does not care)
        const wx = wind.x - V[o] - moved.x, wy = -V[o + 1] - moved.y, wz = wind.z - V[o + 2] - moved.z;
        const wn = wx * nx + wy * ny + wz * nz, wl = Math.sqrt(wx * wx + wy * wy + wz * wz);
        let push = T.air[0] * Math.abs(wn) * wn;
        push += wave * depth * Math.sin(this.time * T.flutter[2] - r * T.flutter[3] + c * T.flutter[4]);
        if (breath) push += breath * depth * (0.62 * Math.sin(t * air[1] - r * air[2] + c * air[3]) + 0.38 * Math.sin(t * air[1] * 1.73 + 1.3 - r * air[2] * 0.7 - c * air[3] * 1.4));
        push = clamp(push, -T.air[2], T.air[2]);
        // (blown against him, its sides spread rather than wrap round in front of his legs)
        if (push * (nx * hx + nz * hz) > 0) push *= (1 - T.spread * e * e * stands) * slack;
        const drag = T.air[1] * wl, k = cling * (T.cling[0] + (T.cling[1] - T.cling[0]) * e * e);
        const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1, out = (T.air[3] * wl * wl * e * depth) / ul, wide = flare * e * depth;
        const high = X[o + 1] - X[up + 1] + down[i] * T.slope[0], fall = high > 0 ? Math.min(T.slope[2], high * T.slope[1]) * stands * (1 - this.hit[i]) : 0;
        let vx = V[o] + (push * nx + drag * wx + hx * k + ux * out + hz * wide) * h;
        let vy = V[o + 1] + (push * ny + drag * wy + uy * out - T.gravity - fall) * h;
        let vz = V[o + 2] + (push * nz + drag * wz + hz * k + uz * out - hx * wide) * h;
        vx = (vel.x + (vx - vel.x) * calm) * keep;
        vy = (vel.y + (vy - vel.y) * calm) * keep;
        vz = (vel.z + (vz - vel.z) * calm) * keep;
        const sx = vx - vel.x, sy = vy - vel.y, sz = vz - vel.z, sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
        if (sl > most) {
          const q = most / sl;
          vx = vel.x + sx * q;
          vy = vel.y + sy * q;
          vz = vel.z + sz * q;
        }
        Q[o] = X[o] + vx * h;
        Q[o + 1] = X[o + 1] + vy * h;
        Q[o + 2] = X[o + 2] + vz * h;
      }
    }
    for (let i = nh; i < n; i++) this.hit[i] = this.hit[i] > 0.01 ? this.hit[i] * 0.85 : 0;
    this.legs();
    for (let p = 0; p < T.passes; p++) {
      this.tie();
      this.hold(ax, az, hx, hz, stands, T.push[p === T.passes - 1 ? 1 : 0]);
    }
    // no longer than it is, from the row he holds
    const top = (T.held - 1) * COLS;
    for (let i = nh; i < n; i++) {
      const o = i * 3, k = (top + (i % COLS)) * 3, m = this.long[i] * 1.005;
      const x = Q[o] - Q[k], y = Q[o + 1] - Q[k + 1], z = Q[o + 2] - Q[k + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (l > m) {
        Q[o] = Q[k] + (x * m) / l;
        Q[o + 1] = Q[k + 1] + (y * m) / l;
        Q[o + 2] = Q[k + 2] + (z * m) / l;
      }
    }
    const far = (T.carry.least + toward(25, K?.quick, off) * this.stir * this.stir) * h;
    // (`b`: and toward where the sheet on its springs has it, as far as that leads)
    const lead = this.led > 0 ? 1 - Math.exp((-T.led.pull * this.led * this.led * h) / (1.0001 - this.led)) : 0, { aim0, aim1, back0, back1 } = this;
    for (let i = 0; i < n; i++) {
      // (asleep, what is squeezed out of a fold creeps out)
      const o = i * 3, k = 1 + (knock - 1) * this.hit[i];
      if (i >= nh) {
        const x = Q[o] - X[o] - vel.x * h, y = Q[o + 1] - X[o + 1] - vel.y * h, z = Q[o + 2] - X[o + 2] - vel.z * h, l = Math.sqrt(x * x + y * y + z * z);
        if (l > far) {
          const w = 1 - far / l;
          Q[o] -= x * w;
          Q[o + 1] -= y * w;
          Q[o + 2] -= z * w;
        }
      }
      // (a limb that strikes it moves it, it does not throw it)
      V[o] = vel.x + ((Q[o] - X[o]) / h - vel.x) * k;
      V[o + 1] = vel.y + ((Q[o + 1] - X[o + 1]) / h - vel.y) * k;
      V[o + 2] = vel.z + ((Q[o + 2] - X[o + 2]) / h - vel.z) * k;
      // (led there, not thrown there: what it is led by is no speed of its own, or a little of it would soon be a shove)
      if (lead && i >= nh)
        for (let q = o; q < o + 3; q++) {
          Q[q] += (aim0[q] + (aim1[q] - aim0[q]) * u - Q[q]) * lead;
          V[q] += ((aim1[q] - aim0[q]) / this.span - V[q]) * lead;
        }
      // (`c`: or to where it hangs as he backs off, the hem loosest)
      if (off && i >= nh) {
        const w = 1 - Math.exp(-(K.pull[0] + (K.pull[1] - K.pull[0]) * ((Math.floor(i / COLS) - T.held) / (R - 1 - T.held))) * off * h);
        for (let q = o; q < o + 3; q++) {
          Q[q] += (back0[q] + (back1[q] - back0[q]) * u - Q[q]) * w;
          V[q] += ((back1[q] - back0[q]) / this.span - V[q]) * w;
        }
      }
      X[o] = Q[o];
      X[o + 1] = Q[o + 1];
      X[o + 2] = Q[o + 2];
    }
  }

  /** Every two tied points no further apart and no nearer than they may be. */
  tie() {
    const { Q, pair, ties } = this;
    for (let p = 0, t = 0; p < pair.length; p += 2, t += 6) {
      const i = pair[p], j = pair[p + 1], x = Q[j] - Q[i], y = Q[j + 1] - Q[i + 1], z = Q[j + 2] - Q[i + 2], l2 = x * x + y * y + z * z;
      if (l2 <= ties[t + 2] && l2 >= ties[t + 3]) continue;
      const l = Math.sqrt(l2) || 1e-6, e = ((l > ties[t] ? ties[t] : ties[t + 1]) - l) * (ties[t + 5] / l), s = e * ties[t + 4], w = e - s;
      Q[i] -= x * s;
      Q[i + 1] -= y * s;
      Q[i + 2] -= z * s;
      Q[j] += x * w;
      Q[j + 1] += y * w;
      Q[j + 2] += z * w;
    }
  }

  /** Each thigh and shin now: its way down, and which way is its front and his left from there. */
  legs() {
    const { caps, limb } = this, { lx, ly, lz, fx: ax, fy: ay, fz: az } = this.axis;
    for (let k = 0; k < 4; k++) {
      const q = (k + 3) * 6, o = k * 10;
      let x = caps[q + 3] - caps[q], y = caps[q + 4] - caps[q + 1], z = caps[q + 5] - caps[q + 2];
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l;
      y /= l;
      z /= l;
      // (its front is its way down x his left: a raised thigh's is up, a kicked-back shin's is down)
      let fx = y * lz - z * ly, fy = z * lx - x * lz, fz = x * ly - y * lx;
      const f = Math.sqrt(fx * fx + fy * fy + fz * fz);
      if (f > 1e-3) {
        fx /= f;
        fy /= f;
        fz /= f;
      } else (fx = ax), (fy = ay), (fz = az);
      limb[o] = x;
      limb[o + 1] = y;
      limb[o + 2] = z;
      limb[o + 3] = fx;
      limb[o + 4] = fy;
      limb[o + 5] = fz;
      // (front x way down: his left again, square to both)
      limb[o + 6] = fy * z - fz * y;
      limb[o + 7] = fz * x - fx * z;
      limb[o + 8] = fx * y - fy * x;
      limb[o + 9] = l;
    }
  }

  /** Out of his body, his legs, his arms and the sword, not before him, not under the floor. */
  hold(ax, az, hx, hz, stands, far) {
    const { T, Q, n, nh, caps, radii, limb, view, hit, axis: A, u: U } = this, floor = view.y + 0.02;
    // the blade: its line, and square to it along the ground toward his spine (unsure where it points at his spine: then not)
    const g = (CAPS - 1) * 6, gx = caps[g], gy = caps[g + 1], gz = caps[g + 2], ex = caps[g + 3] - gx, ey = caps[g + 4] - gy, ez = caps[g + 5] - gz;
    const el = Math.sqrt(ex * ex + ez * ez) || 1, e2 = ex * ex + ey * ey + ez * ez || 1, off = ((ax - gx) * -ez + (az - gz) * ex) / el, sx = (off < 0 ? ez : -ez) / el, sz = (off < 0 ? -ex : ex) / el;
    const steel = this.steel * smooth(0.04, 0.14, Math.abs(off)), room = radii[(CAPS - 1) * 2], long = Math.sqrt(e2);
    for (let i = nh; i < n; i++) {
      const o = i * 3, u = U[i % COLS], e = Math.abs(u);
      for (let k = 0; k < CAPS - 1; k++) {
        const q = k * 6;
        let x = Q[o] - caps[q], y = Q[o + 1] - caps[q + 1], z = Q[o + 2] - caps[q + 2];
        if (k > 2 && k < 7) {
          // a leg: the cloth is behind it, or round its outside (never slipped through between it and the other)
          const j = (k - 3) * 10, along = x * limb[j] + y * limb[j + 1] + z * limb[j + 2], l = limb[j + 9];
          if (along < 0 || along > l) continue;
          const m = radii[k * 2] + (radii[k * 2 + 1] - radii[k * 2]) * (along / l);
          const s = x * limb[j + 6] + y * limb[j + 7] + z * limb[j + 8], f = x * limb[j + 3] + y * limb[j + 4] + z * limb[j + 5];
          if (s >= m || s <= -m || f > m + 0.2) continue;
          const back = -Math.sqrt(m * m - s * s), deep = f - back;
          if (deep <= 0) continue;
          const out = k % 2 ? -1 : 1; // (his right leg's outside, his left's)
          if (deep > 0.004) hit[i] = 1;
          if (u * out > T.outer && s * out > 0) {
            // (round the outside: straight out from the leg, or straight sideways where it is already before it)
            const r = Math.sqrt(s * s + f * f) || 1e-6, d = f < 0 ? Math.max(0, m - r) : m - s * out, a = f < 0 ? s / r : out, b = f < 0 ? f / r : 0, w = Math.min(d, far);
            Q[o] += (limb[j + 6] * a + limb[j + 3] * b) * w;
            Q[o + 1] += (limb[j + 7] * a + limb[j + 4] * b) * w;
            Q[o + 2] += (limb[j + 8] * a + limb[j + 5] * b) * w;
          } else {
            const w = Math.min(deep, far);
            Q[o] -= limb[j + 3] * w;
            Q[o + 1] -= limb[j + 4] * w;
            Q[o + 2] -= limb[j + 5] * w;
          }
          continue;
        }
        const bx = caps[q + 3] - caps[q], by = caps[q + 4] - caps[q + 1], bz = caps[q + 5] - caps[q + 2];
        const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1), m = radii[k * 2] + (radii[k * 2 + 1] - radii[k * 2]) * t;
        x -= bx * t;
        y -= by * t;
        z -= bz * t;
        const l2 = x * x + y * y + z * z;
        if (l2 >= m * m) continue;
        const l = Math.sqrt(l2) || 1e-6, deep = m - l;
        if (deep > 0.004) hit[i] = 1;
        const s = (k < 3 ? deep : Math.min(deep, 0.03)) / l;
        Q[o] += x * s;
        Q[o + 1] += y * s;
        Q[o + 2] += z * s;
      }
      if (steel > 0) {
        // (out by the nearest way: to his side of it, or back over the end of its hilt)
        const x = Q[o] - gx, y = Q[o + 1] - gy, z = Q[o + 2] - gz, a = (x * ex + y * ey + z * ez) / e2, back = a * long + room;
        if (back > 0 && a < 1.06) {
          const past = room - (x - ex * a) * sx - (z - ez * a) * sz;
          if (past > 0 && past < 0.35) {
            const w = Math.min(past, back, 0.03) * steel * (1 - smooth(T.sword[3], T.sword[4], Math.abs(y - ey * a))) * (1 - smooth(0.98, 1.06, a)) * (1 - smooth(0.2, 0.35, past));
            if (w > 0.004) hit[i] = 1;
            if (past < back) {
              Q[o] += sx * w;
              Q[o + 2] += sz * w;
            } else {
              Q[o] -= (ex / el) * w;
              Q[o + 2] -= (ez / el) * w;
            }
          }
        }
      }
      if (stands < 1) {
        // (tumbling: behind his own chest, whichever way that is)
        const past = (Q[o] - A.cx) * A.fx + (Q[o + 1] - A.cy) * A.fy + (Q[o + 2] - A.cz) * A.fz - T.ahead[1] * e * e, w = 0.5 * (1 - stands) * past;
        if (past > 0) {
          Q[o] -= A.fx * w;
          Q[o + 1] -= A.fy * w;
          Q[o + 2] -= A.fz * w;
        }
      }
      if (stands > 0) {
        const past = (Q[o] - ax) * hx + (Q[o + 2] - az) * hz - (T.ahead[0] + (T.ahead[1] - T.ahead[0]) * e * e);
        if (past > 0) {
          Q[o] -= hx * past * 0.5 * stands;
          Q[o + 2] -= hz * past * 0.5 * stands;
        }
      }
      if (Q[o + 1] < floor) Q[o + 1] = floor;
    }
  }

  /** The hem's folding and the mantle's (floor.js) are the springs' sheet's: they take the rest of the coat off the sword
   *  and the sleeves. What hangs on the net keeps its own place through them, the band between the two a share of it. */
  note(P, N) {
    const { corner, own } = this;
    for (let i = 0, m = corner.length / 2; i < m; i++) {
      const v = corner[i * 2] * 3, o = i * 6;
      own[o] = P[v];
      own[o + 1] = P[v + 1];
      own[o + 2] = P[v + 2];
      own[o + 3] = N[v];
      own[o + 4] = N[v + 1];
      own[o + 5] = N[v + 2];
    }
  }
  keep(P, N) {
    const { corner, own, off } = this, hung = 1 - this.led;
    if (!hung) return;
    for (let i = 0, m = corner.length / 2; i < m; i++) {
      const v = corner[i * 2] * 3, o = i * 6, w = off[corner[i * 2 + 1] * 4 + 3] * hung;
      P[v] += (own[o] - P[v]) * w;
      P[v + 1] += (own[o + 1] - P[v + 1]) * w;
      P[v + 2] += (own[o + 2] - P[v + 2]) * w;
      N[v] += (own[o + 3] - N[v]) * w;
      N[v + 1] += (own[o + 4] - N[v + 1]) * w;
      N[v + 2] += (own[o + 5] - N[v + 2]) * w;
    }
  }

  /** (`b`) What hangs from his shoulders beside the net, `k` of the way from the springs' to theirs. */
  held(P, N, S, k) {
    const { band, bandJ, bandW } = this, { rest, restN } = this.skin;
    for (let i = 0; i < band.length; i++) {
      const v = band[i] * 3, x = rest[v], y = rest[v + 1], z = rest[v + 2], a = restN[v], b = restN[v + 1], d = restN[v + 2];
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let q = i * 4; q < i * 4 + 4; q++) {
        const w = bandW[q], o = bandJ[q];
        if (w === 0) continue;
        px += w * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]);
        py += w * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]);
        pz += w * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]);
        nx += w * (S[o] * a + S[o + 1] * b + S[o + 2] * d);
        ny += w * (S[o + 4] * a + S[o + 5] * b + S[o + 6] * d);
        nz += w * (S[o + 8] * a + S[o + 9] * b + S[o + 10] * d);
      }
      P[v] += (px - P[v]) * k;
      P[v + 1] += (py - P[v + 1]) * k;
      P[v + 2] += (pz - P[v + 2]) * k;
      nx = N[v] + (nx - N[v]) * k;
      ny = N[v + 1] + (ny - N[v + 1]) * k;
      nz = N[v + 2] + (nz - N[v + 2]) * k;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      N[v] = nx / l;
      N[v + 1] = ny / l;
      N[v + 2] = nz / l;
    }
  }

  /** The cloak on the drawn figure: called by the skin's own update, its joints set, before the legs push the cloth. */
  lay(P, N, S) {
    this.read(S);
    if (this.fresh) {
      this.settle();
      Object.assign(this.last, this.frame); // (a cut in time only)
      this.fresh = false;
      this.pending = 0;
    } else if (this.pending > 0.003) {
      this.live(this.pending);
      this.pending = 0;
    }
    // (`b`, led: the sheet as its springs have it)
    const hung = 1 - this.led;
    if (!hung) return;
    const { X, L, n, nh, pin1, view } = this, { c, s } = view;
    if (hung < 1) for (let i = 0; i < nh * 3; i++) X[i] = pin1[i] + (this.aim1[i] - pin1[i]) * this.led;
    if (this.band) this.held(P, N, S, hung);
    for (let i = 0; i < n; i++) {
      const A = i < nh && hung === 1 ? pin1 : X, o = i * 3, x = A[o] - view.x, z = A[o + 2] - view.z;
      L[o] = c * x - s * z;
      L[o + 1] = A[o + 1] - view.y;
      L[o + 2] = s * x + c * z;
      if (!(Number.isFinite(L[o]) && Number.isFinite(L[o + 1]) && Number.isFinite(L[o + 2]))) {
        this.fresh = true; // (never a bad number on screen: laid out afresh the next frame)
        return;
      }
    }
    this.refine();
    const { G, U, D, N: K, cell, w4, off, pos, turn, fc } = this, row = fc.m * 3;
    for (let p = 0, m = cell.length; p < m; p++) {
      const o = cell[p], a = w4[p * 4], b = w4[p * 4 + 1], d = w4[p * 4 + 2], e = w4[p * 4 + 3], q = o + row, i = off[p * 4], j = off[p * 4 + 1], k = off[p * 4 + 2], t = p * 9;
      for (let x = 0; x < 3; x++) {
        const u = U[o + x] * a + U[o + 3 + x] * b + U[q + x] * d + U[q + 3 + x] * e;
        const v = D[o + x] * a + D[o + 3 + x] * b + D[q + x] * d + D[q + 3 + x] * e;
        const w = K[o + x] * a + K[o + 3 + x] * b + K[q + x] * d + K[q + 3 + x] * e;
        turn[t + x] = u;
        turn[t + 3 + x] = v;
        turn[t + 6 + x] = w;
        pos[p * 3 + x] = G[o + x] * a + G[o + 3 + x] * b + G[q + x] * d + G[q + 3 + x] * e + u * i + v * j + w * k;
      }
    }
    const { corner, nn } = this;
    for (let i = 0, m = corner.length / 2; i < m; i++) {
      const v = corner[i * 2] * 3, p = corner[i * 2 + 1], t = p * 9, w = off[p * 4 + 3] * hung, a = nn[i * 3], b = nn[i * 3 + 1], d = nn[i * 3 + 2];
      const x = a * turn[t] + b * turn[t + 3] + d * turn[t + 6], y = a * turn[t + 1] + b * turn[t + 4] + d * turn[t + 7], z = a * turn[t + 2] + b * turn[t + 5] + d * turn[t + 8];
      if (w >= 1) {
        P[v] = pos[p * 3];
        P[v + 1] = pos[p * 3 + 1];
        P[v + 2] = pos[p * 3 + 2];
        const l = Math.sqrt(x * x + y * y + z * z) || 1;
        N[v] = x / l;
        N[v + 1] = y / l;
        N[v + 2] = z / l;
      } else {
        P[v] += (pos[p * 3] - P[v]) * w;
        P[v + 1] += (pos[p * 3 + 1] - P[v + 1]) * w;
        P[v + 2] += (pos[p * 3 + 2] - P[v + 2]) * w;
        const nx = N[v] + (x - N[v]) * w, ny = N[v + 1] + (y - N[v + 1]) * w, nz = N[v + 2] + (z - N[v + 2]) * w, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        N[v] = nx / l;
        N[v + 1] = ny / l;
        N[v + 2] = nz / l;
      }
    }
  }
}

/** The cloak's option now, or '' (the springs' sheet as before). */
export const cloakOption = () => {
  const id = refined('cloak');
  return id !== '0' && CLOAK[id] ? id : '';
};
