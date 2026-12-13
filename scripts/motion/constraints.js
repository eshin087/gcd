// Motion Lab preview. Y is up, measurements use world metres, dt uses seconds.
// One solver per performer. No dependency on Three.js, simulation or render state.
const sides = ['L', 'R'];
const EPS = 1e-8;
const ZERO = [0, 0, 0];
const UP = [0, 1, 0];
const garment = /^(coat|streamer)\d/;
const xyz = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, s) => a.map(v => v * s);
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const length = v => Math.hypot(...v);
const distance = (a, b) => length(sub(a, b));
const unit = (v, backup) => length(v) > EPS ? scale(v, 1 / length(v)) : backup;
const reject = (v, axis) => sub(v, scale(axis, dot(v, axis)));
const mix = (a, b, t) => add(a, scale(sub(b, a), t));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
function fade(x, from, to) {
  const t = clamp((x - from) / (to - from), 0, 1);
  return 1 - t*t*(3 - 2*t);
}

const links = [
  ['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'head'],
  ...sides.flatMap(s => [
    ['pelvis', 'hip'+s], ['hip'+s, 'knee'+s], ['knee'+s, 'ankle'+s], ['ankle'+s, 'sole'+s],
    ['chest', 'shoulder'+s], ['shoulder'+s, 'elbow'+s], ['elbow'+s, 'palm'+s]
  ])
];
function humanoid(p) {
  return xyz(p?.pelvis) && links.every(([, k]) => xyz(p[k])) && sides.every(s =>
    distance(p['hip'+s], p['knee'+s]) > EPS && distance(p['knee'+s], p['ankle'+s]) > EPS &&
    distance(p['shoulder'+s], p['elbow'+s]) > EPS && distance(p['elbow'+s], p['palm'+s]) > EPS);
}
const legLength = (p, s) => distance(p['hip'+s], p['knee'+s]) + distance(p['knee'+s], p['ankle'+s]);

// Transport the previous bend direction into the new limb plane. Project the
// drawn pose in its own plane first so changing the goal cannot invert a knee.
function solve(p, out, root, mid, end, goal, poles, fallback, dt, minDegrees) {
  const a = distance(p[mid], p[root]), b = distance(p[end], p[mid]);
  const from = out[root], to = sub(goal, from);
  const observed = unit(sub(p[end], p[root]), UP);
  const axis = unit(to, observed);
  const bent = reject(sub(p[mid], p[root]), observed);
  const old = poles[mid] && unit(reject(poles[mid], axis));
  const aim = length(bent) > a * .015 && unit(reject(bent, axis));
  let pole = aim || old || unit(reject(fallback, axis)) ||
    unit(reject(Math.abs(axis[1]) < .9 ? UP : [1, 0, 0], axis));
  if (old && aim) {
    const tangent = cross(axis, old);
    const angle = Math.atan2(dot(aim, tangent), dot(aim, old));
    const turn = clamp(angle, -dt * 18, dt * 18);
    pole = add(scale(old, Math.cos(turn)), scale(tangent, Math.sin(turn)));
  }
  poles[mid] = pole;
  // A straight elbow or knee is 180 degrees. The profile can disallow
  // over-folding by specifying its smallest permitted interior angle.
  const angle = Number.isFinite(minDegrees) ? clamp(minDegrees, 0, 180) * Math.PI / 180 : 0;
  const folded = Math.hypot(a - b, 2 * Math.sqrt(a*b) * Math.sin(angle / 2));
  const d = clamp(length(to), folded, a + b);
  const along = d > 0 ? ((a - b)*(a + b) / d + d) / 2 : 0;
  const height = Math.sqrt(Math.max(0, a*a - along*along));
  out[mid] = add(add(from, scale(axis, along)), scale(pole, height));
  out[end] = add(from, scale(axis, d));
}

// During a stride the shoe can roll from heel to toe while the ankle stays
// low. Preserve the animated height and rotation. Hold only the horizontal
// point of support, allowing the anchor to slip if the foot must travel
// farther than the correction can carry or the knee runs out of reach.
function plantStep(state, foot, hip, span, dt) {
  const last = state.offset || ZERO;
  const anchor = state.planted || add(foot, last);
  const delta = reject(sub(anchor, foot), UP);
  const distanceLimit = .10 * span;
  const velocityLimit = 2.6 * span * dt;
  const target = scale(delta, Math.min(1, distanceLimit / Math.max(EPS, length(delta))));
  const reach = distance(hip, add(foot, target)) / span;
  state.weight = fade(reach, .975, 1.02);
  const change = sub(scale(target, state.weight), last);
  const travel = sub(foot, state.lastFoot || foot);
  const easing = dot(change, travel) >= 0 || (length(target) < length(last) && reach > .975);
  const budget = easing ? .55 * span * dt : velocityLimit;
  state.offset = add(last, scale(change, Math.min(1, budget / Math.max(EPS, length(change)))));
  const goal = add(foot, state.offset);
  state.planted = goal;
  state.lastFoot = foot.slice();
  state.active = true;
  state.tail = null;
  return {goal, span, weight:state.weight};
}

// A plant can be true (latch the current sole), a 0..1 confidence or an
// explicit world-space sole anchor. After a forced release wait for a fresh
// plant signal. This prevents repeated relatching halfway through a swing.
function support(state, p, side, request, dt, locomotion) {
  const sole = p['sole'+side], ankle = p['ankle'+side], hip = p['hip'+side];
  const span = legLength(p, side);
  if (state.arc && (!locomotion || request)) {
    // Transfer the last visible swing offset into the next latch or tail.
    state.tail = null;
    state.arc = null;
  }
  if (locomotion && request === true) {
    state.anchor = add(sole, state.offset || ZERO);
    return plantStep(state, ankle, hip, span, dt);
  }
  if (state.planted) {
    state.planted = null;
    state.lastFoot = null;
    state.released = false;
  }
  const value = xyz(request) || request === true ? 1 : Number.isFinite(request) ? clamp(request, 0, 1) : 0;
  if (value > 0) {
    if (!state.active) state.anchor = sole.slice();
    if (xyz(request)) state.anchor = request.slice();
    state.weight = state.released ? 0 : value;
  } else {
    state.weight -= dt / .10;
    if (state.weight < EPS) state.weight = 0;
    state.released = false;
  }
  state.active = value > 0;
  const anchor = state.anchor || sole;
  const goal = add(anchor, sub(ankle, sole));
  const release = Math.min(
    fade(distance(anchor, sole) / span, .08, .16),
    fade((sole[1] - anchor[1]) / span, .020, .065),
    fade(distance(hip, goal) / span, 1, 1.045)
  );
  if (state.active && !release) state.released = true;
  state.weight = Math.min(state.weight, release);

  // Ease the *applied correction* away from a moving foot. Fading a weight
  // against the old world anchor can drag the swinging foot farther back,
  // then add the entire accumulated offset to the next stride.
  const last = state.offset || ZERO;
  const releaseSpeed = .6 * span;
  if (!state.active || state.released) {
    if (!state.tail) state.tail = {start:last, age:0};
    const tail = state.tail;
    tail.age += dt;
    // The maximum slope of smoothstep is 1.5. A longer tail on a larger
    // offset keeps the same speed limit during forced and ordinary release.
    const duration = Math.max(.1, 1.5 * length(tail.start) / releaseSpeed);
    state.offset = scale(tail.start, fade(tail.age, 0, duration));
  } else {
    state.tail = null;
    const desire = scale(sub(anchor, sole), state.weight);
    const change = sub(desire, last);
    const budget = (length(desire) < length(last) ? releaseSpeed : 2.2 * span) * dt;
    state.offset = length(change) > budget ? add(last, scale(change, budget / length(change))) : desire;
  }
  return {goal:add(ankle, state.offset), span, weight:state.weight};
}

// Steer the free foot around the support foot as they pass. Use the hip
// heading rather than the ankle delta, which reverses when the legs cross.
function clearSwing(state, legs, points, side, dt) {
  const other = side === 'L' ? 'R' : 'L';
  const foot = legs[side];
  const gap = sub(foot.goal, legs[other].goal);
  const outward = unit(reject(sub(points['hip'+side], points['hip'+other]), UP), ZERO);
  const near = fade(length(reject(gap, UP)) / foot.span, .11, .23);
  const raised = 1 - fade(gap[1] / foot.span, 0, .04);
  const target = scale(outward, .09 * foot.span * near * raised * legs[other].weight);
  const last = state.arc || ZERO;
  const delta = sub(target, last);
  const budget = 1.45 * foot.span * dt;
  state.arc = length(delta) > budget ? add(last, scale(delta, budget / length(delta))) : target;
  if (length(state.arc) < EPS) {
    state.arc = null;
    return;
  }
  foot.goal = add(foot.goal, state.arc);
  state.offset = add(state.offset, state.arc);
}

export function createConstraints() {
  let feet, poles, shift;
  function reset() {
    feet = {L:{weight:0}, R:{weight:0}};
    poles = {};
    shift = ZERO;
  }
  reset();
  function step(points, options = {}) {
    const out = {...points};
    const locks = {L:0, R:0}, errors = {L:null, R:null};
    if (!humanoid(points) || options.humanoid === false) {
      reset();
      return {points:out, supported:false, shift:[...ZERO], locks, errors};
    }
    const dt = Number.isFinite(options.dt) ? clamp(options.dt, 0, .1) : 1/60;
    const legs = {};
    let balance = ZERO;
    for (const s of sides) {
      legs[s] = support(feet[s], points, s, options['plant'+s], dt, options.locomotion === true);
    }
    for (const s of sides) {
      if (options.locomotion === true && !options['plant'+s]) clearSwing(feet[s], legs, points, s, dt);
      const foot = legs[s];
      locks[s] = foot.weight;
      const lean = reject(sub(foot.goal, points.pelvis), UP);
      balance = add(balance, scale(lean, foot.weight * Math.min(.19, .045 * foot.span / Math.max(EPS, length(lean)))));
    }
    balance = scale(balance, 1 / Math.max(1, locks.L + locks.R));
    shift = mix(shift, balance, 1 - Math.exp(-dt * 20));
    // Lower the hips just enough to keep the supporting knees within reach.
    let drop = 0;
    for (const s of sides) {
      const {goal, span, weight} = legs[s];
      const delta = sub(add(points['hip'+s], shift), goal);
      const available = Math.sqrt(Math.max(0, span*span - delta[0]**2 - delta[2]**2));
      drop = Math.max(drop, weight * clamp(delta[1] - available, 0, .045 * span));
    }
    shift[1] = -drop;
    for (const k of ['pelvis', 'spine', 'chest', 'head', 'hipL', 'hipR', 'shoulderL', 'shoulderR']) {
      out[k] = add(points[k], shift);
    }
    for (const k of Object.keys(points)) {
      if (garment.test(k) && xyz(points[k])) out[k] = add(points[k], shift);
    }

    const forward = cross(sub(points.hipR, points.hipL), UP);
    for (const s of sides) {
      const {goal, weight} = legs[s];
      const ankle = points['ankle'+s];
      if (weight > 0 || length(shift) > EPS || distance(goal, ankle) > EPS) {
        solve(points, out, 'hip'+s, 'knee'+s, 'ankle'+s, goal,
          poles, forward, dt, options.limits?.kneeMinDeg);
        out['sole'+s] = add(points['sole'+s], sub(out['ankle'+s], ankle));
      } else {
        for (const k of ['knee', 'ankle', 'sole']) out[k+s] = add(points[k+s], shift);
        delete poles['knee'+s];
      }
      const target = options['hand'+s];
      const palm = points['palm'+s];
      if (xyz(target) || (s === 'R' && xyz(points.grip) && length(shift) > EPS)) {
        solve(points, out, 'shoulder'+s, 'elbow'+s, 'palm'+s, xyz(target) ? target : palm,
          poles, scale(forward,-1), dt, options.limits?.elbowMinDeg);
        if (xyz(target)) errors[s] = distance(out['palm'+s], target);
      } else {
        out['elbow'+s] = add(points['elbow'+s], shift);
        out['palm'+s] = add(palm, shift);
        delete poles['elbow'+s];
      }
    }
    return {points:out, supported:true, shift:[...shift], locks, errors};
  }
  return {step, reset};
}

// Rebuild each segment with the target length. Align neutral hip headings and
// scale root travel by mean leg length. Feed the result through step() with
// target contacts. Forearm roll and cloth simulation require additional data.
export function retargetPose(source, sourceRest, targetRest) {
  const out = {...targetRest};
  if (![source, sourceRest, targetRest].every(humanoid)) return out;
  const heading = p => Math.atan2(p.hipR[2] - p.hipL[2], p.hipR[0] - p.hipL[0]);
  const angle = heading(targetRest) - heading(sourceRest);
  const c = Math.cos(angle), s = Math.sin(angle);
  const rotate = ([x,y,z]) => [c*x - s*z, y, s*x + c*z];
  const stride = p => legLength(p, 'L') + legLength(p, 'R');
  out.pelvis = add(targetRest.pelvis, scale(rotate(sub(source.pelvis, sourceRest.pelvis)), stride(targetRest)/stride(sourceRest)));
  const travel = sub(out.pelvis, targetRest.pelvis);
  for (const k of Object.keys(targetRest)) {
    if ((k === 'root' || garment.test(k)) && xyz(targetRest[k])) out[k] = add(targetRest[k], travel);
  }
  for (const [a, b] of [...links, ['palmR', 'grip'], ['grip', 'tip'], ['grip', 'offGrip']]) {
    if (![source[a], source[b], targetRest[a], targetRest[b]].every(xyz)) continue;
    const rest = sub(targetRest[b], targetRest[a]);
    const dir = unit(rotate(sub(source[b], source[a])));
    out[b] = add(out[a], dir ? scale(dir, length(rest)) : rest);
  }
  return out;
}
