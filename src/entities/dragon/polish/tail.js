import { clamp, damp, angleDiff } from '../../../core/math.js';
import { frameDir } from '../rig/chain.js';
import { SCALE } from '../tuning.js';

// THE TAIL'S FLOW (`?tailFlow=a`, the default; '0': the tail as it shipped before; 'b' / 'c': the wag, below). The owner (2026-12-10): "in idle,
// walking, turning and non-tail moves the tail stays parked in a stiff S/C-loop rotating with the torso; in the tail
// sweep, the tail lash and tight turns the distal tip bends into a sharp angular C-hook kink instead of a smooth whip."
//
// Measured (the tail probe: the rig's 16-segment chain, where the hit spheres ride, and the GLB's 12 drawn bones):
//  - the resting tail's hook (rig/anim.js TAIL_HOOK, yaw_i = 0.035 i + 0.017 i^2) asks every joint from the 8th on for
//    more bend (up to 32°) than the chain lets it keep: the kink smoother (Chain.relaxKinks, from 80 % of maxBend) pins
//    each of them at 26° in EVERY frame of the idle, the walk, the turn and the breath: a ~200° C laid in the tail base's
//    frame, which only turns with the body (its heading in the hips' frame moves 5° in 5 s of idle) and cannot flex;
//  - the strikes' windups ask for that hook while the backswing spins the body: five joints in a row at the 32° limit
//    (the sweep, 0.42 s), and as the strike lets go the hook comes back into a still-moving chain (26 / 12 / 28°);
//  - the GLB aims each of its 12 bones along the chord of the rig's polyline over its share of the tail (1.5 rig
//    segments a bone), so a chain bent at its joints prints as alternating 34 / 42 / 47° bends at the drawn distal bones.
//
// What `a` does (all of it in the tail; nothing moves the pelvis, the strike's straight tail is as it ships):
//  1. the rest shape's hook and its small wave are replaced by an open curve (`curve`: a lateral sweep spread as a bump
//     along the tail, gentle at the tip) on a wave that runs down it (`wave`, two slow travelling bends) and a breath
//     (`breath`); every joint keeps headroom under the bend limits, so the springs can flex it;
//  2. the tail answers the hips (`counter`): the body's turn and the rump's own sway and bob (the tail base's motion in
//     the body's frame) drive a sprung offset that swings the tail's root and bows it against the motion, overshooting
//     and settling when it stops (a counterweight, never the other way: it does not move the pelvis);
//  3. after the springs, the chain's curvature is smoothed (`smooth`: a light bi-Laplacian pass, which keeps an even
//     curve and flattens a joint bent past its neighbours), in every move: the hit spheres ride this chain;
//  4. the GLB samples a smooth curve through the rig's joints (centripetal Catmull-Rom) instead of the polyline, and its
//     own sway (glbModel.js SWAY, which pulled the drawn tip ~0.5 m off the hit spheres) is scaled by `glbSway`, and its
//     springs' lag limit by `glbDev`: the rig carries the life now.
// The hook and wave are faded by the strike's own blend (s.tailStrike), as they were, so the strike lays out the same
// straight tail; the legacy tail of a non-strike legacy move (the turn that puts its back to the hero, the terrain lash)
// keeps its v0.4 shape (weight `F`, eased).

// 'b' is the default (the owner's pick, 2026-12-11): 'a' + the wag (a slow side to side swing like a dog's, from the
// base down to the tip as a wave); 'a' the open curve without the wag; '0' the tail before the flow; 'c' b + the tail
// lifting and dropping as it wags.
export const TAIL_FLOW_OPTS = Object.freeze(['0', 'a', 'b', 'c']);
const modeOf = (v) => (TAIL_FLOW_OPTS.includes(v) ? v : 'b');
let MODE = (() => {
  try {
    return modeOf(new URLSearchParams(globalThis.location?.search ?? '').get('tailFlow'));
  } catch {
    return 'b';
  }
})();
/** The tail's flow ('0' as before the flow, 'a' without the wag, 'b' the default with it, 'c' the wag and a lift). */
export const tailFlowMode = () => MODE;
/** (the tests; null: the default) */
export const setTailFlow = (v) => {
  MODE = modeOf(v);
};

/** The tuning (a console may tune it live: `__game.dragon` ... import). Angles in rad, rates in 1/s. */
export const TAIL_FLOW = {
  // the open curve: `total` rad of lateral sweep (to model-right, the hook's side), spread along the tail as a bump at
  // `peak` (0 root .. 1 tip) of `width`; `tip` the least share of the bump kept to the tip (no straight stick at the end)
  curve: { total: 1.25, peak: 0.58, width: 0.3, tip: 0.35 },
  // two bends travelling down the tail: `amp` rad a segment at the tip (rising from `rise` of it at the root), `hz`,
  // `lambda` rad a segment (the phase lag down the chain); x the move's tailWave / `ref`, held within [min, max]
  wave: { amp: 0.09, hz: 0.27, lambda: 0.42, amp2: 0.055, hz2: 0.105, lambda2: 0.22, rise: 0.3, ref: 0.08, min: 0.7, max: 2.2 },
  // the tail lifting a little with each slow breath (rad at the root)
  breath: { amp: 0.035, hz: 0.21 },
  // the counterweight: rad of yaw a rad/s of the body's turn (`yawK`), a m/s of the rump's sideways motion in the body's
  // frame (`latK`, m / SCALE), rad of pitch a m/s of its rise (`upK`); at most `max` / `maxP`; reached through a spring
  // of `hz` and damping `zeta` (under 1: it swings past and settles); `bow` the share laid along the curve (the rest
  // turns the root)
  // (`quiet` s: after a teleport, the body put more than 3 m or 0.8 rad from where it was in one frame (a reset, the Lab, a
  // phase's placing), the counterweight rests: the jump is not a motion to answer)
  counter: { yawK: 0.22, latK: 0.45, upK: 0.3, max: 0.65, maxP: 0.3, hz: 1.15, zeta: 0.45, bow: 0.55, quiet: 0.6 },
  // the curvature smoothing after the springs: `w` a pass, `iters` passes (the whip's wave after a strike ran down the
  // tail as one joint bent 18 - 25° between straight ones: at 0.4 x 3 it kept 11°, at 0.6 x 5 under 5°)
  // `from` .. `full`: in a tail blow's windup, the joints it eases in over (none nearer the root there: the windup lays the
  // root half the springs' own way, and the blow's reach, which reads the link at the hero's distance, finds the tail it
  // did; smoothing it put the pivot lash's crossing 150 ms early on a hero close behind). Everywhere else: the whole tail,
  // the root half eased back in at `back` /s as the blow lands (at once, 12 /s, the tail bat landed 100 ms early on one)
  smooth: { w: 0.6, iters: 5, from: 5, full: 10, back: 4 },
  // the GLB's own sway (glbModel.js SWAY) x this; the farthest its sprung bones may lag off the rig (TAIL.maxDev) x glbDev:
  // the lag adds up down the 12 bones, and the rig's tail (the hit spheres) moves more now
  glbSway: 0.3,
  glbDev: 0.6,
  rate: 5, // 1/s: how fast the flow comes in and goes (the legacy moves)
  blowRate: 12, // 1/s: how fast it goes in a tail blow's windup or a flight's (the slam's in phase 3 is 0.77 s: at 5 /s its aim drifted)
  // the wag ('b', 'c'): a side to side swing travelling from the base to the tip. `root` rad the base swings, `amp` rad a
  // segment bends at the tip (from `rise` of it at the base), `hz`, `lambda` rad a segment (the lag down the tail: the
  // tip swings last and widest); 'c' lifts it off the ground and lets it down, every segment tilted up to `up` rad,
  // `upPhase` behind the swing (the tip draws an arc). `hz` 0.42 ran into the walk's counterweight (a 6° kink where
  // the drawn tail's curve ended); 0.3 keeps the kinks at a's. Between moves, in walks and turns, in recoveries; out in
  // any move's windup and active window (`out` 1/s), back in at `in` 1/s
  wag: { root: 0.14, amp: 0.055, rise: 0.25, hz: 0.3, lambda: 0.2, up: 0.25, upPhase: 1.5708, in: 1.5, out: 8 },
  // m/s added to the speed a tail sphere must pass before it wrecks the world (dragon.js _wreck: TUNING.world.body.minSpeed),
  // between tail blows: the standing tail's own sway is not a blow (the shipped tail lay still; a's tip reaches 1.9 m/s,
  // the wag's 4.7 - 5.3: it ground the props beside it down)
  // `turn`: x the counterweight's own swing (rad/s) x the sphere's distance from the tail's root: its swing on a turn (at 0 a
  // wyrm turning to the hero swung its tail through a boulder 26 m off; the seeded fights' wreckage and pace move with it)
  wreck: { pad: 0.6, wagPad: 4.0, turn: 1 },
};

const N_MAX = 64;
const _yaw = new Float32Array(N_MAX);
const _pitch = new Float32Array(N_MAX);
const _bump = new Float32Array(N_MAX);
let _bumpN = -1, _bumpKey = '';
const _d = { x: 0, y: 0, z: 0 };

function bumpOf(n) {
  const C = TAIL_FLOW.curve, key = `${n}|${C.peak}|${C.width}|${C.tip}`;
  if (n === _bumpN && key === _bumpKey) return _bump;
  let sum = 0;
  for (let j = 0; j < n; j++) {
    const u = (j + 0.5) / n, g = Math.exp(-(((u - C.peak) / Math.max(0.05, C.width)) ** 2));
    _bump[j] = u > C.peak ? Math.max(g, C.tip) : g;
    sum += _bump[j];
  }
  for (let j = 0; j < n; j++) _bump[j] /= sum > 1e-6 ? sum : 1;
  _bumpN = n;
  _bumpKey = key;
  return _bump;
}

/** The per-rig state (on the rig: no allocation after the first frame). */
function stateOf(rig) {
  return (rig._tailFlow ??= { F: 1, yo: 0, yv: 0, po: 0, pv: 0, lx: 0, ly: 0, has: false, vx: 0, vy: 0, t: 0, wag: 0, wt: 0, sm: 1, qx: 0, qz: 0, qy: 0, quiet: 0, wv: 1 });
}

const fin = (x) => (Number.isFinite(x) ? x : 0);
/** 1 while a tail blow (a move or a string's hit whose part is the tail) is in its windup or active window. */
function tailBlow(d, re = /^(windup|active)/) {
  const a = d?.brain?.action;
  if (!a || !re.test(String(a.phase ?? ''))) return false;
  const part = a.list?.[a.i]?.[2]?.K?.part ?? (a.name === 'tail' ? 'tailTip' : a.def?.part);
  return typeof part === 'string' && part.startsWith('tail');
}
/** A tail blow still to come in the running move (its own or a later hit of a string), before the move's recovery. */
function tailAhead(d) {
  const a = d?.brain?.action;
  if (!a || /^recovery/.test(String(a.phase ?? ''))) return false;
  if (a.name === 'tail') return true;
  const L = a.list;
  if (!L) return false;
  for (let i = Math.max(0, a.i | 0); i < L.length; i++) {
    const part = L[i]?.[2]?.K?.part;
    if (typeof part === 'string' && part.startsWith('tail')) return true;
  }
  return false;
}
/** A flight move under way (one with a take-off), or the wyrm in the air. */
function flying(d) {
  if (d?.state === 'airborne') return true;
  const L = d?.brain?.action?.list;
  if (!L) return false;
  for (let i = 0; i < L.length; i++) if (L[i]?.[0] === 'takeoff') return true;
  return false;
}
const smoothstep01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/**
 * rig/anim.js _updateTail, in place of tail.buildRest: the rest shape with the hook and wave swapped for the flow
 * (above). `p` is the blended rest parameters, `ts` the strike's blend (s.tailStrike), `hook` the hook it asked for.
 * Returns false (nothing done) when the flow is off.
 */
export function tailFlowRest(rig, tail, p, dt, snap, ts, legacy, straight, hook, hookStep, origin, frameQ) {
  if (MODE === '0' || !tail || tail.n > N_MAX) return false;
  const s = rig.s, st = stateOf(rig), n = tail.n, T = TAIL_FLOW;
  const h = snap || !(dt > 0) ? 0 : Math.min(dt, 1 / 30);
  // (a legacy tail that is not a strike keeps its v0.4 shape: its hit test rides it)
  // (and a tail blow that is not a strike, the tail slam, in its windup and active window: it aims and lands on the tail as it
  // was, the hook and all, and unsmoothed; the flow comes back in its recovery. A strike's own straight tail (`free`)
  // takes the flow's bends and its counterweight out)
  // (and a flight, from its windup: the tail streams as it did, and stays out of sword reach)
  const blow = tailBlow(rig.d), fly = flying(rig.d);
  const Ft = (legacy && !straight) || (blow && !straight) || fly ? 0 : 1;
  st.F = snap ? Ft : damp(st.F, Ft, (blow && !straight) || fly ? T.blowRate : T.rate, h);
  // the base shape's share of the blend (air, sleep and death have their own shapes, no hook)
  const wb = (1 - fin(s.airborne)) * (1 - fin(s.sleep)) * (1 - fin(s.dead));
  const free = 1 - clamp(fin(ts), 0, 1);
  const W = wb * st.F;
  // (the open curve, the travelling bends and the breath go out in a move with a tail blow to come, from its start to its
  // recovery: a strike starts from the tail it had before the flow, whenever it comes. With the curve kept the tail lash's
  // jab reached the hero 3 frames early; with the waves kept its start hung on where they were)
  const ahead = tailAhead(rig.d);
  st.wv = snap ? (ahead ? 0 : 1) : damp(fin(st.wv), ahead ? 0 : 1, ahead ? T.blowRate : T.rate, h);
  // the counterweight: the body's turn and the rump's motion in the body's frame
  const d = rig.d, yaw = fin(d?.yaw), px = fin(origin.x) - fin(d?.position?.x), pz = fin(origin.z) - fin(d?.position?.z);
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const lx = px * c - pz * sn, ly = fin(origin.y);
  const qx = fin(d?.position?.x), qz = fin(d?.position?.z);
  if (st.has && (Math.hypot(qx - st.qx, qz - st.qz) > 3 || Math.abs(angleDiff(st.qy, yaw)) > 0.8)) {
    st.quiet = T.counter.quiet;
    st.yo = st.yv = st.po = st.pv = 0;
  }
  st.qx = qx;
  st.qz = qz;
  st.qy = yaw;
  const calm = st.quiet > 0;
  if (calm) st.quiet -= h;
  if (h > 0 && st.has && !calm) {
    st.vx = damp(st.vx, clamp((lx - st.lx) / h, -6, 6), 20, h);
    st.vy = damp(st.vy, clamp((ly - st.ly) / h, -6, 6), 20, h);
  } else st.vx = st.vy = 0;
  st.lx = lx;
  st.ly = ly;
  st.has = true;
  const K = T.counter, S = SCALE;
  // (the tail base's frame is turned half round from the body's: its +X is the body's -X, so the rump moving to the
  // body's +X leaves the tail toward +yaw; the body's turn about +Y leaves it turned the other way, -yaw)
  const yT = calm ? 0 : clamp(-K.yawK * clamp(fin(rig.yawRate), -6, 6) + (K.latK * st.vx) / S, -K.max, K.max) * free;
  const pT = calm ? 0 : clamp((-K.upK * st.vy) / S, -K.maxP, K.maxP) * free;
  if (h > 0) {
    const w0 = 2 * Math.PI * K.hz;
    st.yv += (w0 * w0 * (yT - st.yo) - 2 * K.zeta * w0 * st.yv) * h;
    st.yo = clamp(st.yo + st.yv * h, -1.2, 1.2);
    st.pv += (w0 * w0 * (pT - st.po) - 2 * K.zeta * w0 * st.pv) * h;
    st.po = clamp(st.po + st.pv * h, -0.6, 0.6);
    st.t += h;
  } else if (snap) {
    // (a snap starts the flow afresh: the waves' and the wag's clocks, the counterweight, the root's smoothing; a reset wyrm moves
    // the same way whatever it did before)
    st.yo = st.yv = st.po = st.pv = st.vx = st.vy = st.t = st.wt = st.quiet = 0;
    st.sm = 1;
  }
  if (!Number.isFinite(st.yo + st.yv + st.po + st.pv)) st.yo = st.yv = st.po = st.pv = 0;
  // the rest shape: the base's hook and wave out, the flow's curve, waves, breath and counterweight in
  const bump = bumpOf(n), C = T.curve, V = T.wave, t = st.t;
  const wk = clamp(fin(s.tailWave) / V.ref, V.min, V.max) * clamp(fin(st.wv), 0, 1);
  const tw = rig.time ?? 0;
  const yo = st.yo * free, cv = clamp(fin(st.wv), 0, 1);
  // the wag's share: on between moves and in recoveries, off in any move's windup and active window (and, as all the
  // flow's bends, with the strike's straight tail: `free`)
  const Wg = T.wag, act = d?.brain?.action, busy = act && /^(windup|active)/.test(String(act.phase ?? '')) ? 1 : 0;
  // (and after a tail strike, not before its whip has run out: s.tailAfter, rig/anim.js TAIL_STRIKE.settle)
  const wagOn = MODE === 'b' || MODE === 'c' ? (1 - busy) * (1 - clamp(fin(s.tailAfter), 0, 1)) : 0;
  st.wag = snap ? wagOn : damp(fin(st.wag), wagOn, wagOn > st.wag ? Wg.in : Wg.out, h);
  if (st.wag < 1e-4 && wagOn === 0) st.wag = 0;
  st.wt += h * (0.35 + 0.65 * st.wag); // (its own clock, slowed while it fades: no jump in phase)
  const wg = st.wag * free, wph = 2 * Math.PI * Wg.hz * st.wt, lift = MODE === 'c' ? 1 : 0;
  let yaw0 = 0, cum = 0, cumP = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    // what the base asked for (anim.js: the hook, yawStep 0.035 hook / TAIL_HOOK and yawCurve hook, and the wave)
    const old = hookStep * i + hook * i * i + fin(s.tailWave) * free * Math.sin(tw * 1.4 - i * 0.5) * u;
    // the flow: an open curve, two travelling bends (rising toward the tip), the counterweight's bow
    const env = V.rise + (1 - V.rise) * u;
    const k = (C.total * cv * bump[i] + wk * env * (V.amp * Math.sin(2 * Math.PI * V.hz * t - V.lambda * i) + V.amp2 * Math.sin(2 * Math.PI * V.hz2 * t + 1.7 - V.lambda2 * i))) * free + yo * K.bow * bump[i];
    // the wag: the base swings, a bend runs down after it (each segment a little later: the tip last and widest)
    const we = Wg.rise + (1 - Wg.rise) * u;
    const kw = wg * (i === 0 ? Wg.root * Math.sin(wph) : Wg.amp * we * Math.sin(wph - Wg.lambda * i));
    cum += i === 0 ? 0 : k + kw; // (segment 0 leaves along the base; the bends start at its end)
    if (i === 0) yaw0 = yo * (1 - K.bow) + k + kw;
    _yaw[i] = W * (yaw0 + cum - old);
    // ('c': every segment tilts up and down together, a little later down the tail: the tail lifts and drops whole,
    // its curve kept; a bend laid into each joint folded the tail where it meets the ground)
    // (a lift off the ground and back down to it, 0 .. up: a drop below the rest only pressed the far tail into the ground)
    if (lift) cumP = wg * Wg.up * (0.5 - 0.5 * Math.cos(wph - Wg.upPhase - Wg.lambda * i));
    // (the root lifts or drops, the rest bows back toward its own shape: the far tail stays on the ground)
    _pitch[i] = W * ((st.po * free + T.breath.amp * free * clamp(fin(st.wv), 0, 1) * Math.sin(2 * Math.PI * T.breath.hz * t)) * (1 - u) * (1 - u) + cumP);
  }
  buildRestFlow(tail, origin, frameQ, p, _yaw, _pitch);
  return true;
}

/** Chain.buildRest (rig/chain.js) with a yaw and a pitch added to each segment. */
function buildRestFlow(tail, origin, frameQ, P, yawAdd, pitchAdd) {
  const r = tail.rest, n = tail.n, len = tail.len;
  const { pitch0 = 0, pitchStep = 0, pitchCurve = 0, yaw0 = 0, yawStep = 0, yawCurve = 0, waveAmp = 0, wavePhase = 0, dipAmp = 0, dipAt = 0, dipWidth = 1, sinkMax = Infinity } = P;
  r[0].copy(origin);
  const dip = dipAmp !== 0 && dipWidth > 1e-3;
  const sink = Number.isFinite(sinkMax) ? sinkMax * len : Infinity;
  const dv = tail._flowD ?? (tail._flowD = r[0].clone());
  for (let i = 0; i < n; i++) {
    const yaw = yaw0 + yawStep * i + yawCurve * i * i + waveAmp * Math.sin(wavePhase - i * 0.5) * (i / n) + fin(yawAdd[i]);
    let pitch = pitch0 + pitchStep * i + pitchCurve * i * i + fin(pitchAdd[i]);
    if (dip) {
      const u = (i - dipAt) / dipWidth;
      pitch -= dipAmp * Math.exp(-u * u);
    }
    frameDir(dv, yaw, pitch, frameQ);
    if (i === 0) tail.baseAxis.copy(dv);
    r[i + 1].copy(r[i]).addScaledVector(dv, len);
    const floor = tail.minY[i + 1] - sink;
    if (r[i + 1].y < floor) {
      const dy = floor - r[i].y;
      const hx = dv.x, hz = dv.z, hl = Math.hypot(hx, hz);
      if (Math.abs(dy) < len && hl > 1e-4) {
        const hh = Math.sqrt(len * len - dy * dy) / hl;
        r[i + 1].set(r[i].x + hx * hh, floor, r[i].z + hz * hh);
      } else r[i + 1].y = floor;
    }
  }
}

/** The fourth difference at q (b before it, a before that; c, e after it, NaN past the tip: its last segment carried on straight). */
function d4(a, b, q, c, e) {
  const cc = Number.isNaN(c) ? 2 * q - b : c;
  const ee = Number.isNaN(e) ? (Number.isNaN(c) ? 3 * q - 2 * b : 2 * c - q) : e;
  return a - 4 * b + 6 * q - 4 * cc + ee;
}

/**
 * rig/anim.js _updateTail, after tail.spring: the chain's curvature smoothed (a bi-Laplacian pass: an even curve stays,
 * a joint bent past its neighbours eases into them; the base and its first segment stay), lengths and limits kept
 * (Chain.enforce), and the springs' velocities carry it as they carry the chain's own constraints.
 */
export function tailFlowAfter(rig, tail, dt) {
  if (MODE === '0' || !tail || !(dt > 0)) return;
  // (in the air the tail streams as it did: a flight keeps its tail, and its hurt spheres, out of sword reach)
  const p = tail.p, n = tail.n, M = TAIL_FLOW.smooth, w = (clamp(M.w, 0, 0.6) / 6) * (1 - clamp(fin(rig.s?.airborne), 0, 1)) * clamp(fin(stateOf(rig).F), 0, 1);
  if (n < 5 || !(w > 0)) return;
  // (the root half joins the smoothing outside a tail blow's windup: the windup lays the tail the blow's reach reads)
  const st = stateOf(rig), rootOn = tailBlow(rig.d, /^windup/) ? 0 : 1;
  st.sm = damp(fin(st.sm), rootOn, rootOn ? M.back : 12, Math.min(dt, 1 / 30));
  for (let it = 0; it < M.iters; it++) {
    // (from point 2: the base and the first segment's end follow the base's own limits)
    for (let i = 2; i <= n; i++) {
      const wr = smoothstep01((i - M.from) / Math.max(1, M.full - M.from)), wi = w * (wr + (1 - wr) * st.sm);
      if (!(wi > 0)) continue;
      const a = p[i - 2], b = p[i - 1], q = p[i];
      // the points past the tip continue its last segment straight (a free end: no curl forced into it)
      const c = i + 1 <= n ? p[i + 1] : null, e = i + 2 <= n ? p[i + 2] : null;
      _d.x = d4(a.x, b.x, q.x, c ? c.x : NaN, e ? e.x : NaN);
      _d.y = d4(a.y, b.y, q.y, c ? c.y : NaN, e ? e.y : NaN);
      _d.z = d4(a.z, b.z, q.z, c ? c.z : NaN, e ? e.z : NaN);
      if (Number.isFinite(_d.x + _d.y + _d.z)) {
        q.x -= wi * _d.x;
        q.y -= wi * _d.y;
        q.z -= wi * _d.z;
      }
    }
    tail.enforce();
  }
  // (the velocities carry the smoothing where it acted: a joint it left alone keeps the springs' own)
  const h = Math.min(dt, 1 / 30);
  for (let i = 1; i <= n; i++) {
    const wr = smoothstep01((i - M.from) / Math.max(1, M.full - M.from)), k = i < 2 ? st.sm : wr + (1 - wr) * st.sm;
    if (!(k > 0)) continue;
    const v = tail.vel[i], q = p[i], o = tail.prev[i];
    const vx = (q.x - o.x) / h, vy = (q.y - o.y) / h, vz = (q.z - o.z) / h;
    if (Number.isFinite(vx + vy + vz)) v.set(v.x + (vx - v.x) * k, v.y + (vy - v.y) * k, v.z + (vz - v.z) * k);
    if (!Number.isFinite(v.x + v.y + v.z)) v.set(0, 0, 0);
    v.clampLength(0, 60);
  }
}

/** glbModel.js SWAY's share under the flow (1 when off). */
export const tailFlowSwayK = () => (MODE !== '0' ? TAIL_FLOW.glbSway : 1);
/** dragon.js _wreck: m/s added to a tail sphere's wreck threshold (0 with the flow off, and in a tail blow's windup and active window). */
export function tailFlowWreckPad(rig, h) {
  if (MODE === '0' || !rig || tailBlow(rig.d)) return 0;
  const W = TAIL_FLOW.wreck, st = rig._tailFlow, b = rig.tail?.p?.[0];
  if (!st) return 0;
  const r = b && h ? Math.hypot(fin(h.x) - b.x, fin(h.y) - b.y, fin(h.z) - b.z) : 0;
  return W.pad + W.wagPad * clamp(fin(st.wag), 0, 1) + W.turn * Math.hypot(fin(st.yv), fin(st.pv)) * clamp(fin(st.F), 0, 1) * r;
}
/** x the GLB's TAIL.maxDev (1 when off). */
export const tailFlowDevK = () => (MODE !== '0' ? TAIL_FLOW.glbDev : 1);

// ---- the GLB's tail on a smooth curve through the rig's joints
const G = { model: null, list: null, idx: null, pts: [], knot: [], n: 0 };
/**
 * glbModel.js sync, once a frame before the bones: the rig's tail joints (the GLB tail chain's `rig` list: the hips, the
 * tail base, the tail's joints, its tip) in the drake root's frame. `toRoot` = the root's inverse world matrix.
 */
export function tailFlowGlbFrame(model, toRoot) {
  if (MODE === '0' || !model?.tail?.length || !toRoot) return;
  if (G.model !== model) {
    const list = [model.hips, model.tailBase, ...model.tail, model.tailTip].filter(Boolean);
    G.model = model;
    G.list = list;
    G.idx = new Map(list.map((j, i) => [j, i]));
    G.pts = list.map(() => ({ x: 0, y: 0, z: 0 }));
    G.knot = new Int16Array(list.length);
  }
  const P = G.pts, e = toRoot.elements, list = G.list;
  // the knots: every joint but one that sits on the one before (the tail's first joint is on the tail base)
  let k = 0, px = NaN, py = NaN, pz = NaN;
  for (let i = 0; i < list.length; i++) {
    const m = list[i].matrixWorld.elements, x = m[12], y = m[13], z = m[14];
    const o = P[k];
    o.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    o.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    o.z = e[2] * x + e[6] * y + e[10] * z + e[14];
    if (k > 0 && Math.abs(o.x - px) + Math.abs(o.y - py) + Math.abs(o.z - pz) < 1e-5) G.knot[i] = k - 1;
    else {
      G.knot[i] = k;
      px = o.x;
      py = o.y;
      pz = o.z;
      k++;
    }
  }
  G.n = k;
}

const _c = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
function knotAt(j, out) {
  const n = G.n, P = G.pts;
  if (j >= 0 && j < n) {
    out.x = P[j].x; out.y = P[j].y; out.z = P[j].z;
  } else if (j < 0) {
    out.x = 2 * P[0].x - P[1].x; out.y = 2 * P[0].y - P[1].y; out.z = 2 * P[0].z - P[1].z;
  } else {
    out.x = 2 * P[n - 1].x - P[n - 2].x; out.y = 2 * P[n - 1].y - P[n - 2].y; out.z = 2 * P[n - 1].z - P[n - 2].z;
  }
  return out;
}
const tj = (a, b, t) => t + Math.max(1e-4, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)));
/** A point of the curve on knot segment j .. j+1 at t (centripetal Catmull-Rom; the first segment, hips to tail base, straight). */
function curveAt(j, t, out) {
  const P = G.pts;
  if (j <= 0 || j >= G.n - 1) {
    const a = P[Math.max(0, Math.min(G.n - 1, j))], b = P[Math.max(0, Math.min(G.n - 1, j + 1))];
    out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t;
    return out;
  }
  const p0 = knotAt(j - 1, _c[0]), p1 = knotAt(j, _c[1]), p2 = knotAt(j + 1, _c[2]), p3 = knotAt(j + 2, _c[3]);
  const t0 = 0, t1 = tj(p0, p1, t0), t2 = tj(p1, p2, t1), t3 = tj(p2, p3, t2);
  const T = t1 + (t2 - t1) * t;
  out.x = cr(p0.x, p1.x, p2.x, p3.x, t0, t1, t2, t3, T);
  out.y = cr(p0.y, p1.y, p2.y, p3.y, t0, t1, t2, t3, T);
  out.z = cr(p0.z, p1.z, p2.z, p3.z, t0, t1, t2, t3, T);
  return out;
}
/** Barry-Goldman's pyramid for one coordinate. */
function cr(q0, q1, q2, q3, t0, t1, t2, t3, T) {
  const a1 = ((t1 - T) / (t1 - t0)) * q0 + ((T - t0) / (t1 - t0)) * q1;
  const a2 = ((t2 - T) / (t2 - t1)) * q1 + ((T - t1) / (t2 - t1)) * q2;
  const a3 = ((t3 - T) / (t3 - t2)) * q2 + ((T - t2) / (t3 - t2)) * q3;
  const b1 = ((t2 - T) / (t2 - t0)) * a1 + ((T - t0) / (t2 - t0)) * a2;
  const b2 = ((t3 - T) / (t3 - t1)) * a2 + ((T - t1) / (t3 - t1)) * a3;
  return ((t2 - T) / (t2 - t1)) * b1 + ((T - t1) / (t2 - t1)) * b2;
}
const _o = { x: 0, y: 0, z: 0 };
/**
 * glbModel.js sync: a tail bone's end on the smooth curve (its `pointOf` argument: { a, b, t } on the rig's chain), into
 * `out` (a Vector3, the root's frame). False when the flow is off or the point is not on the tail's list.
 */
export function tailFlowGlbPoint(s, out) {
  if (MODE === '0' || !G.list || !s || s.j) return false;
  const ia = G.idx.get(s.a), ib = G.idx.get(s.b);
  if (ia === undefined || ib === undefined) return false;
  const ka = G.knot[ia], kb = G.knot[ib];
  const t = Number.isFinite(s.t) ? s.t : 0;
  if (kb === ka) curveAt(ka, 0, _o);
  else curveAt(ka, t, _o);
  if (!Number.isFinite(_o.x + _o.y + _o.z)) return false;
  out.set(_o.x, _o.y, _o.z);
  return true;
}
