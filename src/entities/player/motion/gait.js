// The fitted hips, knees and soles describe a much narrower costume.
// Leave space for both loose trouser legs where one passes the other.
// Keep the anatomical links at their actual mesh lengths at every solve.
import { Vector3, Quaternion, Matrix4 } from 'three';
const V = (...x) => new Vector3(...x);
const Q = () => new Quaternion(),
  M = () => new Matrix4();
const pos = (a) => V().setFromMatrixPosition(a.solved);
const orient = (a) => Q().setFromRotationMatrix(a.solved).normalize();
const spin = (a, b) => Q().setFromUnitVectors(a, b);
const cap = (x, a, b) => Math.min(b, Math.max(a, x));
const sat = (x) => {
  x = cap(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const soft = (x, b) => (x > b ? x : x < -b ? 0 : (x + b) ** 2 / (4 * b));
const X = V(1, 0, 0),
  unit = V(1, 1, 1);
function floor(A, q) {
  const e = M().makeRotationFromQuaternion(q).elements;
  let y = -10;
  for (let i = 0; i < A.length; i += 3) y = Math.max(y, -e[1] * A[i] - e[5] * A[i + 1] - e[9] * A[i + 2]);
  return y;
}
function reach(H, K, F, a, b, O, corner, side) {
  const d = F.clone().sub(H),
    limit = a + b - 0.0005;
  if (d.length() > limit) {
    const r = Math.sqrt(Math.max(0, limit * limit - d.y * d.y));
    const l = Math.hypot(d.x, d.z);
    if (l > 0) {
      d.x *= r / l;
      d.z *= r / l;
    }
    d.y = cap(d.y, -limit, limit);
    F.copy(H).add(d);
  }
  const size = Math.max(0.05, d.length()),
    axis = d.multiplyScalar(1 / size);
  const at = (size * size + a * a - b * b) / (2 * size);
  const arm = Math.sqrt(Math.max(0, a * a - at * at));
  const pole = K.clone().sub(H).projectOnPlane(axis).normalize();
  const center = H.clone().addScaledVector(axis, at);
  if (corner > 0 && arm > 0.015) {
    const target = V(side, 0, 0).projectOnPlane(axis);
    const dom = target.length();
    if (dom > 0.001) {
      target.normalize();
      const phi = Math.acos(cap(pole.dot(target), -1, 1));
      const width = arm * dom;
      const dist = side * (center.x - O);
      const gap = soft(0.14 - dist - width * Math.cos(phi), 0.016) * corner;
      if (gap > 0 && phi > 0.001) {
        const to = Math.acos(cap(Math.cos(phi) + gap / width, -1, 1));
        pole.applyQuaternion(Q().rotateTowards(spin(pole, target), Math.min(0.61, Math.max(0, phi - to))));
      }
    }
  }
  return center.addScaledVector(pole, arm);
}
function rollBoot(dir, q) {
  const raw = dir.clone().applyQuaternion(q.clone().invert());
  const sx = Math.asin(cap(raw.x, -1, 1)),
    sz = Math.atan2(raw.z, raw.y);
  const a = sx - Math.sign(sx) * soft(Math.abs(sx) - 0.342, 0.086);
  const b = sz - Math.sign(sz) * soft(Math.abs(sz) - 0.748, 0.105);
  if (a === sx && b === sz) return q;
  const want = V(Math.sin(a), Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b));
  return q.clone().multiply(spin(want, raw));
}
function align(node, parent, start, old, newDir) {
  const q = orient(node).premultiply(spin(old.normalize(), newDir.normalize()));
  node.solved.compose(start, q, unit);
  node.relative(parent);
}
// The rear toe can disappear behind the forward shin.
// Load through the whole boot as it passes ahead of the hip. Roll
// forward off the toe again when the ankle starts falling behind.
function placeBoot(c, h, leg, hip, shoe, boot, shape) {
  if (!c || !(c.token === 'RL' || c.token === 'RH')) return;
  // The two visible stances have different timing. Reference ticks
  // align the approach and its reversal in the repeated side views.
  const phase = c.frame - (leg.left ? (c.token === 'RH' ? 54.3 : 50.7) : 26.3);
  const lead = sat((phase + 17) / 13) * sat((10 - phase) / 11);
  if (!lead) return;
  const fore = V(0, 0, 1).applyQuaternion(boot);
  const amount = Math.atan2(-fore.y, V(0, 1, 0).applyQuaternion(boot).y);

  const rel = shoe.z - hip.z;
  if (amount < 0) return;
  const before = floor(shape, boot);
  const high = shoe.y - before;
  const bend = sat((0.3 - rel) / 0.92);
  const allowance = 0.045 + 0.89 * bend + 0.235 * sat((high - 0.048) / 0.2);
  const gap = soft(amount - allowance, 0.083) * lead * sat((0.235 - high) / 0.17);
  if (gap < 0.00001) return;
  const axis = V(-1, 0, 0).applyQuaternion(boot);
  const origin = boot.clone();
  const reach = leg.a + leg.b - 0.002;
  const tilt = (k) => {
    const q = Q()
      .setFromAxisAngle(axis, gap * k)
      .multiply(origin);
    const next = shoe.clone();
    next.y += floor(shape, q) - before;
    return { q, next };
  };
  let shot = tilt(1);
  if (shot.next.distanceTo(hip) > reach) {
    const length = shoe.distanceTo(hip);
    const k = cap((reach - length) / (shot.next.distanceTo(hip) - length), 0, 1);
    shot = tilt(k);
  }
  shoe.copy(shot.next);
  boot.copy(shot.q);
}

// During a sharp turn the procedural backstep can hand the ankle to
// the forward clip half a metre away in one tick. Only bridge that gap.
// Use the existing 13 m/s departure limit and the native knee plane.
export function sprintStep(h, p, dt) {
  let changed = false;
  for (const leg of h.feet) {
    const { upper, lower, foot, ankle, a, b } = leg;
    const previousKnee = (leg.sprintKnee ??= V());
    const d = Math.max(ankle.distanceTo(foot.position), previousKnee.distanceTo(lower.position));
    if (dt > 0 && d > 13 * dt) {
      if (!changed) {
        for (const f of h.graph.frames) f.local.copy(f.node.matrix);
        changed = true;
      }
      const hip = upper.position,
        knee = lower.position,
        boot = foot.position;
      const t = (13 * dt) / d;
      const goal = ankle.lerp(boot, t);
      const sole = p.anim.tripoFeet?.soles?.[leg.left ? 1 : 0] ?? leg.skin;
      if (sole?.length) goal.y = Math.max(goal.y, floor(sole, orient(foot)));
      const mid = reach(hip, previousKnee.lerp(knee, t), goal, a, b, 0, 0, 1);
      align(upper, h.pelvis, hip, knee.clone().sub(hip), mid.clone().sub(hip));
      align(lower, upper, mid, boot.clone().sub(knee), goal.clone().sub(mid));
      foot.solved.setPosition(goal);
      foot.relative(lower);
      previousKnee.copy(mid);
    } else {
      ankle.copy(foot.position);
      previousKnee.copy(lower.position);
    }
  }
  return changed;
}

export function fitGait(h, p, c) {
  if (!c) return;
  const run = c.token === 'RL' || c.token === 'RH';
  const moving = run ? (c.stage === 'run' ? 1 : sat((c.peak - c.frame + 3) / 12)) : 0;
  // Full width is needed only while the two legs pass at knee height.
  const spread = (a, b) => Math.abs(pos(a).z - pos(b).z);
  const [L, R] = h.feet;
  const cross = moving ? sat((0.474 - spread(L.lower, R.lower)) / 0.249) : 0;
  const beneath = moving ? sat((0.562 - spread(L.foot, R.foot)) / 0.173) : 0;
  const rush = moving * (1 - (1 - cross) * (1 - beneath));
  const middle = (pos(h.feet[0].upper).x + pos(h.feet[1].upper).x) * 0.5;
  for (const leg of h.feet) {
    const { upper, lower, foot, a, b, left } = leg;
    const A = p.anim.tripoFeet?.soles?.[left ? 1 : 0] ?? leg.skin;
    if (!A?.length) continue;
    const H = pos(upper),
      K = pos(lower),
      F = pos(foot),
      O = orient(foot);
    const prev = F.clone(),
      side = left ? 1 : -1;
    if (rush) {
      const toward = V(0, 0, 1).applyQuaternion(O).x * side;
      const space = 0.104 + 0.12 * soft(-toward, 0.067);
      F.x += side * soft(space - side * (F.x - middle), 0.024) * rush;
    }
    if (c.study && run) placeBoot(c, h, leg, H, F, O, A);
    const knee = rush || F.distanceToSquared(prev) > 1e-15 ? reach(H, K, F, a, b, middle, rush, side) : K.clone();
    let q = O;
    for (let i = 0; i < 2; i++) {
      const goal = rollBoot(knee.clone().sub(F).normalize(), q);
      if (goal === q) break;
      q = goal;
      const height = floor(A, q);
      F.y = height + Math.max(0, prev.y - floor(A, O));
      knee.copy(reach(H, knee, F, a, b, middle, rush, side));
    }
    uncoil(c, leg, H, knee, F, q);
    if (q === O && F.distanceToSquared(prev) + knee.distanceToSquared(K) < 1e-12) continue;
    align(upper, h.pelvis, H, K.clone().sub(H), knee.clone().sub(H));
    align(lower, upper, knee, prev.clone().sub(K), F.clone().sub(knee));
    foot.solved.compose(F, q, unit);
    foot.relative(lower);
  }
}

import { soleTracks } from './soleTracks.js';
import { carryRun } from './runningStop.js';
function plan(c, set) {
  if (!c || !set) return;
  let key = c.token;
  if (c.stage === 'run') key += '_run';
  if (c.stage === 'charge') key += '_charge';
  if (c.stage === 'roll') key += '_roll';
  if (c.stage === 'strike' && c.atk?.pending) {
    if (c.token === 'CC') key = 'CC_lead';
    if ((c.token === 'H' && c.age >= 2 - 0.00001) || (c.token === 'C' && c.pull)) key = 'C_lead';
  }
  const clip = set[key];
  if (!clip) return;
  const t = cap(c.age - clip.start, 0, clip.frames.length - 1);
  const i = Math.floor(t),
    j = Math.min(clip.frames.length - 1, i + 1);
  return [
    clip.frames[i],
    clip.frames[j],
    t - i,
    c.stage === 'run' ? 1 - sat((c.age - (clip.frames.length - 1)) / 5) : 1,
  ];
}
// On the first stride out of rest, the game may advance the root a
// full frame before the other leg starts to lift. Use motion of the
// material contact, independent of which action follows the step.
function unweight(h, p, c, dt) {
  const owner = h.performance;
  const age = (owner.readySteps = c ? 1 : p.state === 'idle' ? 0 : (owner.readySteps ?? 1) + dt);
  const marks = owner.marks;
  owner.marks = null;
  if (c || age > 0.145) return;
  const world = h.rig.root.matrixWorld.clone();
  const m = world.elements;
  m[4] = m[6] = 0;
  const inverse = world.clone().invert();
  const trail = [],
    prev = [];
  for (const [j, leg] of h.feet.entries()) {
    const foot = leg.foot.solved;
    const shape = p.anim.tripoFeet?.soles?.[leg.left ? 1 : 0] ?? leg.skin;
    if (!shape?.length) return;
    const e = foot.elements;
    let y = 10,
      point = V();
    for (let i = 0; i < shape.length; i += 3) {
      const d = e[1] * shape[i] + e[5] * shape[i + 1] + e[9] * shape[i + 2];
      if (d < y) {
        y = d;
        point.fromArray(shape, i);
      }
    }
    const mark = marks?.[j];
    const contact = point.clone().applyMatrix4(foot);
    const shift = mark
      ? mark.anchor.clone().applyMatrix4(inverse).sub(mark.point.clone().applyMatrix4(foot)).setY(0)
      : V();
    trail.push({ point, anchor: contact.clone().applyMatrix4(world) });
    prev.push({ shift, speed: shift.length() / cap(dt * 60, 0.25, 2.6), height: contact.y });
  }
  owner.marks = trail;
  if (!age || !marks) return;
  const low = prev[0].speed <= prev[1].speed ? 0 : 1;
  const blend = 1 - sat((age - 0.049) / 0.091);
  return prev.map(({ shift, speed, height }, j) => {
    let rise = 0;
    if (j !== low) rise = Math.max(0, 0.03 * sat((speed - 0.013) / 0.039) - height);
    return shift
      .multiplyScalar(1 - sat((speed - 0.015) / 0.032))
      .setY(rise)
      .multiplyScalar(blend);
  });
}
function toePin(shape, q) {
  const d = V(0, 1, 0).applyQuaternion(q.clone().invert());
  let best = 1,
    which = 0;
  for (let i = 0; i < shape.length; i += 3) {
    const y = d.x * shape[i] + d.y * shape[i + 1] + d.z * shape[i + 2];
    if (y < best) {
      best = y;
      which = i;
    }
  }
  return V().fromArray(shape, which);
}
// The fitted gait starts in root space. Turns, short inputs, hits,
// braking and irregular sampling can all change where that root is
// relative to the floor. Use exactly the material under the boot to
// resolve residual travel in the upright arena, independent of camera.
function followFoot(state, last, c, leg, goal, q, hip, sole, tick, world, inv, lift) {
  const y = Math.max(0, goal.y - floor(sole, q) + lift);
  const offset = V(),
    at = goal.clone();
  const pos = (v) => v.clone().applyQuaternion(q).add(goal);
  if (last && (c || state.lap) && state.adapt > 0.014) {
    const move = last.fixed.clone().applyMatrix4(inv).sub(pos(last.tip)).setY(0);
    let drift = move.length();
    const pace = last.raw.clone().applyMatrix4(inv).sub(pos(last.tip)).setY(0).length() / tick;
    // The sprint can land on either side of a simulation tick.
    // Acquire the sole through the short last part of heel descent.
    const lap = state.lap?.weight > 0.94 && state.lap.fade < 1.01;
    const depth = lap ? 0.0124 : 0.008;
    const support = state.adapt * (1 - sat((Math.max(y, last.height) - depth) / (state.known ? 0.006 : 0.013)));
    const pin = sat((last.offset.length() - 0.0012) / 0.0045);
    const active =
      c?.stage === 'settle' ? Math.max(pin, sat(c.weight / 0.74)) * (state.known ? sat(c.weight / 0.56) : 1) : 1;
    const need = sat((drift - 0.0005) / 0.0019);
    const maximum = leg.a + leg.b - 0.00075;
    let radius = Math.sqrt(Math.max(0.00001, maximum * maximum - (hip.y - goal.y) ** 2));
    const side = goal.clone().sub(hip).setY(0);
    let tooFar = Math.max(0, side.clone().add(move).length() - radius);
    // Pivot at the actual ball of the boot if the last few millimetres
    // of reach run out on an outward transfer. Release in free flight.
    const before = last.roll || 0;
    if (before || (tooFar > 0 && support > 0.35 && pace < 0.058)) {
      const tip = last.tip.clone().applyQuaternion(q);
      const toe = V(0, 0, 1).applyQuaternion(q).setY(0).normalize();
      const gap = hip.clone().sub(goal).sub(move);
      const lever = gap.clone().cross(tip).setY(0).normalize();
      const axis = V(toe.z, 0, -toe.x).lerp(lever, 0.6).normalize();
      if (last.pole && before) axis.copy(last.pole).lerp(lever, 0.16).normalize();
      state.pole = axis;
      const rate = -axis.clone().cross(tip).dot(gap);
      const angle = (gap.lengthSq() - maximum * maximum) / (2 * Math.max(0.035, rate));
      const aim = cap(angle, 0, 0.153) * support * sat((rate - 0.02) / 0.043) * (1 - sat((pace - 0.036) / 0.03));
      state.roll = cap(aim, Math.max(0, before - 0.043 * tick), before + 0.068 * tick);
      if (state.roll > 0.0001) {
        const old = floor(sole, q);
        q.premultiply(Q().setFromAxisAngle(axis, state.roll));
        const dy = floor(sole, q) - old;
        goal.y += dy;
        move.add(tip).sub(last.tip.clone().applyQuaternion(q)).setY(0);
        drift = move.length();
        radius = Math.sqrt(Math.max(0.00001, maximum * maximum - (hip.y - goal.y) ** 2));
        tooFar = Math.max(0, side.clone().add(move).length() - radius);
      }
    }
    const closing = 1 - sat((tooFar - 0.01) / 0.13);
    const trust = (1 - sat(lap ? (pace - 0.099) / 0.094 : (pace - 0.045) / 0.123)) * (1 - sat((drift - 0.154) / 0.16));
    let gain = support * active * closing * need * trust;
    let phase = last.step;
    if (
      !phase &&
      (!lap || tooFar > 0.0095) &&
      support > 0.45 &&
      active > 0.4 &&
      (drift > 0.142 || pace > 0.065 || tooFar > 0.0095)
    )
      phase = 0.001;
    let rise = 0;
    if (phase) {
      phase += tick / 7.5;
      if (phase >= 1) phase = 0;
      else {
        const alpha = 4 * phase * (1 - phase);
        rise = 0.038 * alpha;
        gain *= 1 - sat(phase * 2.5);
      }
    }
    // A moving target can turn the root on the first half-tick after
    // the sprint recovery starts. Keep one toe fixed as the other
    // unloads. Release the pivot on the next step, within leg reach.
    const redirect =
      c?.stage === 'settle' &&
      (c.token === 'RL' || c.token === 'RH') &&
      !last.step &&
      phase > 0 &&
      pace > 0.082 &&
      last.height < 0.012 &&
      support > 0.5;
    if (redirect) {
      if (leg.left && tooFar < 0.004 && drift < 0.15) gain = 1;
      else rise = Math.max(rise, 0.019);
    }
    // A late running-heavy input can load the final supporting toe
    // just as the short braking step ends. Anchor its touchdown before
    // unloading the heel if the leg can still reach the old footprint.
    if (c?.token === 'RH' && c.stage === 'strike' && c.age < 19 && !lap) {
      const accept =
        (1 - sat((tooFar - 0.002) / 0.014)) *
        (1 - sat((drift - 0.148) / 0.085)) *
        (1 - sat((Math.max(y, rise) - 0.012) / 0.014)) *
        (1 - sat((last.height - 0.011) / 0.012));
      gain += accept * (1 - gain);
    }
    state.step = phase;
    offset.copy(move).multiplyScalar(gain);
    const carried = last.offset;
    const release = carried
      .clone()
      .multiplyScalar(1 - sat(tick * 0.32))
      .clampLength(0, Math.max(0, carried.length() - 0.02 * tick));
    const catchup = cap(gain + 0.4 * sat(gain / 0.6), 0, 1);
    offset.lerp(release, 1 - catchup);
    const L = side.clone().add(offset);
    if (L.length() > radius) offset.copy(L.clampLength(0, radius)).sub(side);
    goal.add(offset);
    if (rise) goal.y += Math.max(0.0, rise - y);
  }
  state.rawPoint = at;
  state.offset = offset;
}
// A normal first step begins at rest. An early light after a loaded
// recovery can enter it with the opposite foot still in front. Bound
// the incoming correction against the last displayed shoe, and lift
// the heel when a planted contact actually lets go.
function exchange(last, goal, q, sole, tick, inv, lift, age) {
  if (!last?.boot) return;
  const blend = 1 - sat((age - 12) / 6);
  if (blend <= 0) return;
  const jump = goal.clone().sub(last.boot).setY(0);
  const velocity = last.speed || V();
  const to = jump
    .clone()
    .multiplyScalar(1 / tick)
    .clampLength(0, 0.136);
  const change = to.sub(velocity);
  const accel = 0.061 * tick;
  const step = change
    .multiplyScalar(Math.min(1, 0.18 + accel / Math.max(0.0001, change.length())))
    .add(velocity)
    .clampLength(0, 0.139)
    .multiplyScalar(tick);
  goal.addScaledVector(step.sub(jump), blend);
  const contact = goal.clone().add(last.tip.clone().applyQuaternion(q));
  const ds = last.fixed.clone().applyMatrix4(inv).sub(contact).setY(0).length() / tick;
  const up = 0.036 * sat((ds - 0.003) / 0.041);
  const rise = Math.max(up, Math.min(0.041, last.height) - 0.019 * tick);
  const ground = floor(sole, q) - lift;
  const height = cap(goal.y - ground, last.height - 0.041 * tick, last.height + 0.049 * tick);
  goal.y = goal.y * (1 - blend) + blend * (ground + Math.max(height, Math.min(rise, last.height + 0.044 * tick)));
}
// When a target change rotates the game root in one tick, unload the
// pivoting boot if keeping its old contact would cross the other knee.
function clearTurn(last, goal, q, sole, tick, inv, lift) {
  const point = goal.clone().add(last.tip.clone().applyQuaternion(q));
  const motion = last.fixed.clone().applyMatrix4(inv).sub(point).setY(0).length() / tick;
  const up = 0.027 * sat((motion - 0.006) / 0.058);
  goal.y = Math.max(goal.y, floor(sole, q) - lift + up);
}
// On braking, the old locomotion layer returns the feet to neutral
// along the floor. Resolve a planted sole or a moving recovery step,
// carrying the existing heel and the actual deceleration.
function stopStep(held, tick, vel) {
  const old = held[0].landing;
  const lateral = Math.abs(vel.x) > 0.019 && vel.z < 0.071;
  if (old && !(lateral && !old.lateral && old.t < 6)) {
    const t = old.t + tick;
    const down = held[1 - old.lead].height < 0.012;
    // Transfer to the return step after it comes down. Limit the wait
    // if the input or the stock layer is still moving the second shoe.
    const weightOnOther = old.lateral ? old.t >= 12 : (old.t >= 17 && down) || old.t >= 30;
    const rest = old.rest ?? (weightOnOther ? old.t : null);
    return { ...old, t, rest };
  }
  // A foot which is already pushing off behind the hip cannot
  // carry the whole remaining deceleration. Finish the other step.
  const rank = (m) =>
    m.boot.z - 0.72 * m.height - 0.48 * sat((0.09 - m.boot.z) / 0.32) * sat((0.072 - m.height) / 0.071);

  const lead = lateral ? (vel.x < 0 ? 1 : 0) : rank(held[1]) > rank(held[0]) ? 1 : 0;
  const down = held[lead].height;
  const reach = held[lead].boot.z;
  const span = lateral
    ? Math.max(4.4, -reach / 0.075)
    : down < 0.014 && reach > 0.036
      ? 0
      : Math.max(cap(1.75 + down * 22, 3.3, 6.3), (0.262 - reach) / 0.077);
  return { lead, t: tick, lateral, span, feet: held.map((m) => ({ at: m.boot, tilt: m.tilt, up: m.height })) };
}
function land(step, j, goal, q, pole, shape, last, inv, lift) {
  const { lead, feet, t, span } = step,
    front = lead === j;
  const k = front ? (step.rest ? sat((t - step.rest) / 13) : 0) : step.lateral ? sat((t - 24) / 12) : sat(t / 15);
  if (k >= 1) return;
  const sign = j ? -1 : 1;
  const { at, tilt, up } = feet[j];
  const base = goal.y - floor(shape, q) + lift;
  const angle = Q().setFromAxisAngle(V(0, 1, 0), sign * 0.132);
  const settle = front ? sat(t / Math.max(5.6, span + 1.75)) : sat(t / 13);
  const boot = tilt.clone().slerp(angle, settle);
  q.slerp(boot, 1 - k);
  pole.lerp(V(sign * 0.113, 0, 1), 1 - k).normalize();
  let height = up,
    aim = at.clone();
  if (front) {
    const u = span ? sat(t / span) : 1;
    if (t <= span + 0.00001) {
      aim.x += u * ((step.lateral ? 0.307 : 0.142) * sign - aim.x);
      aim.z += u * cap((step.lateral ? -0.028 : 0.243) - aim.z, -0.338, 0.638);
    } else {
      aim.copy(last.fixed).applyMatrix4(inv).sub(last.tip.clone().applyQuaternion(q));
    }
    height = up * (1 - u) + 0.035 * sat(t / 1.7) * sat((span - t) / 2.5);
    if (span && t <= span && height < 0.013) height = 0.0135;
  } else if (step.lateral) {
    if (t < 11) {
      const u = sat(t / 11);
      aim.x += u * (0.115 * sign - aim.x);
      aim.z += u * (-0.092 - aim.z);
      height = up * (1 - u) + 0.085 * sat(t / 5) * sat((11 - t) / 4);
      if (t > 6) height = Math.max(0.014, height);
      if (last.height < 0.012 && t <= 2) height = Math.max(0.017, height);
    } else {
      aim.copy(last.fixed).applyMatrix4(inv).sub(last.tip.clone().applyQuaternion(q));
      height = 0;
    }
  } else {
    aim.x += sat(t / 6) * (sign * 0.143 - aim.x);
    aim.z = Math.max(aim.z, -0.414 - Math.max(0.108, -0.414 - at.z) * (1 - sat(t / 7)));
    height = Math.max(up * (1 - sat(t / 12)), 0.075 * sat(t / 4));
  }
  const next = aim.lerp(goal, k);
  next.x += sign * soft(0.093 - next.x * sign, 0.022) * 4 * k * (1 - k);
  next.y = floor(shape, q) - lift + height * (1 - k) + base * k;
  goal.copy(next);
}
function brake(last, goal, q, sole, tick, inv, lift, remaining) {
  const point = goal.clone().add(last.tip.clone().applyQuaternion(q));
  const travel = last.fixed.clone().applyMatrix4(inv).sub(point).setY(0);
  const speed = travel.length() / tick;
  const ground = floor(sole, q) - lift;
  const w = sat(remaining / 6);
  const pin = (1 - sat((speed - 0.013) / 0.02)) * (1 - sat((last.height - 0.012) / 0.02));
  const clear = 0.038 * sat((speed - 0.002) / 0.031);
  const alt = Math.max(goal.y - ground, clear, last.height - 0.022 * tick);
  goal.addScaledVector(travel, w * pin);
  goal.y += w * (ground + alt - goal.y);
}
// Use the last actual support point for the first part of a lift.
// Interpolating the residual at high refresh otherwise places the
// toe in a new footprint before the sole has cleared the ground.
// (`calm`, `?cleanJoin=c`: a boot that widens his stance on the way into a charge goes no faster than 12 cm a tick, not 18)
function handOver(mark, last, hip, a, b, goal, q, shape, tick, inv, lift, calm) {
  if (!last?.boot) return;
  const toe = last.tip.clone().applyQuaternion(q);
  const lock = last.fixed.clone().applyMatrix4(inv).sub(toe);
  const floorY = floor(shape, q) - lift;
  const height = goal.y - floorY;
  const delta = lock.clone().sub(goal).setY(0);
  const slip = delta.length() / tick;
  const plant = 1 - sat((Math.max(last.height, height) - 0.0122) / 0.011);

  if (plant > 0 && slip > 0.0003) {
    const length = a + b - 0.002;
    const spare = length - lock.clone().setY(goal.y).distanceTo(hip);
    const hold = sat((spare + 0.004) / 0.006) * (1 - sat((slip - 0.036) / 0.093));
    const w = hold * plant;
    goal.addScaledVector(delta, w);
    const rise = 0.022 * sat((slip * (1 - w) - 0.001) / 0.008);
    goal.y = Math.max(goal.y, floorY + rise * plant);
  }
  const length = goal.distanceTo(hip);
  const reach = a + b;
  const more = soft(length - (reach - 0.0065), 0.0065);
  if (more > 0) goal.y += (more * length) / Math.max(0.26, hip.y - goal.y);
  // Let the loaded ankle keep its momentum as support is removed.
  // Avoid mixing out a whole travel correction the instant the tip
  // clears the floor. Limit rate change, never a planted pivot.
  if (last.pace) {
    const swing = sat((Math.max(goal.y - floorY, last.height) - 0.01) / 0.013);
    if (swing > 0) {
      const step = goal
        .clone()
        .sub(last.boot)
        .multiplyScalar(1 / tick);
      const delta = step.clone().sub(last.pace);
      const speed = delta.length();
      if (speed > 0.054 * tick) step.addScaledVector(delta, -0.83 * (1 - (0.054 * tick) / speed));
      const target = step.clampLength(0, calm ? 0.12 : 0.18).multiplyScalar(tick).add(last.boot);
      const diff = target.sub(goal).clampLength(0, calm ? 0.11 : 0.064);
      goal.addScaledVector(diff, swing);
      goal.y = Math.max(goal.y, floorY + Math.min(0.0145, Math.max(height, 0)));
      if (goal.y - floorY < 0.013 && last.height < 0.012 && goal.clone().sub(lock).setY(0).length() > 0.004)
        goal.y = Math.max(goal.y, floorY + 0.015);
      const r = goal.distanceTo(hip),
        gap = soft(r - (reach - 0.0045), 0.0045);
      if (gap > 0) goal.lerp(hip, gap / r);
      if (Number.isFinite(last.flex)) {
        const flex = Math.acos(cap((goal.distanceToSquared(hip) - a * a - b * b) / (2 * a * b), -1, 1));
        const speed = flex - last.flex;
        const ease = soft(Math.abs(speed) - 0.442 * tick, 0.052 * tick);
        if (ease > 0.000001) {
          const aim = flex - Math.sign(speed) * ease;
          const span = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(aim));
          const delta = goal.clone().sub(hip).setLength(span);
          const y0 = Math.min(goal.y, floorY + 0.014);
          const position = hip.clone().add(delta);
          if (position.y < y0) {
            const radius = Math.sqrt(Math.max(0, span * span - (hip.y - y0) ** 2));
            if (radius > 0.078) position.copy(delta.setY(0).setLength(radius)).add(hip);
            position.y = y0;
          }
          goal.lerp(position, swing);
        }
      }
    }
  }
}
// The long final step is loaded on the arriving shoe. Its travel
// changes with the distance left in front of the player. Seat the
// actual sole when it comes down and carry it through the arrest.
function acceptStep(mark, last, goal, hip, q, sole, reach, world, inv, lift, c, tick) {
  if (!last?.boot || c.age < 11) return;
  const down = floor(sole, q) - lift;
  let seat = last.footprint;
  if (!seat && c.age < 20 && goal.z > 0.341 && goal.y - down < 0.04 && goal.z >= last.boot.z - 0.14 * tick) {
    const target = goal.clone();
    target.z = cap(target.z, last.boot.z - 0.064 * tick, last.boot.z + 0.145 * tick);
    target.z = Math.min(target.z, Math.max(last.boot.z - 0.039 * tick, 0.394));
    const tip = toePin(sole, q);
    const anchor = target.clone().add(tip.clone().applyQuaternion(q)).applyMatrix4(world);
    seat = { tip, anchor };
  }
  if (!seat) {
    if (c.age < 17.6 && goal.z > 0.13 && goal.z > last.boot.z + 0.01 * tick) goal.y = Math.max(goal.y, down + 0.023);
    return;
  }
  if (last.footprint && last.height < 0.008) seat = { anchor: last.fixed, tip: last.tip };
  const want = seat.anchor.clone().applyMatrix4(inv).sub(seat.tip.clone().applyQuaternion(q));
  want.y = down;
  const extent = want.distanceTo(hip),
    drift = want.distanceTo(goal);
  if (extent > reach - 0.003 || drift > 0.304 || want.x > -0.033 || want.z < -0.07) return;
  const ease = 1 - sat((c.age - 23) / 9);
  const weight = ease * (1 - sat((drift - 0.212) / 0.092));
  if (weight < 0.001) return;
  goal.lerp(want, weight);
  const gap = want.clone().sub(goal).setY(0);
  if (gap.length() > 0.003 && last.height < 0.012) goal.y = Math.max(down + 0.016, goal.y);
  else if (weight > 0.999 && last.height > 0.056) goal.y = Math.max(down, down + last.height - 0.061 * tick);
  mark.footprint = seat;
}
function footMemo(mark, goal, q, sole, world, lift) {
  const tip = toePin(sole, q),
    r = tip.clone().applyQuaternion(q);
  mark.tip = tip;
  mark.fixed = goal.clone().add(r).applyMatrix4(world);
  mark.raw = mark.rawPoint.clone().add(r).applyMatrix4(world);
  mark.height = Math.max(0, goal.y + r.y + lift);
  delete mark.rawPoint;
}

// Only used on the extra strides of a sustained sprint. The two
// approaches show both feet passing through stance. Fold the two
// performances about their measured load times and resample the
// recovered lower-leg sweep at half ticks. Each row gives ankle
// travel, lateral offset, sole clearance, boot pitch and knee pole.
// All values are fixed point in 1/4096 m or rad. The two feet carry
// opposite halves of the same measured gait.
const loop = [
  [123, 192, 0, 657, 603],
  [-84, 197, 0, 848, 633],
  [-291, 200, 0, 1068, 649],
  [-497, 201, 0, 1312, 652],
  [-704, 202, 0, 1575, 644],
  [-910, 201, 0, 1848, 627],
  [-1112, 200, 0, 2123, 605],
  [-1301, 198, 5, 2394, 581],
  [-1460, 196, 23, 2656, 557],
  [-1577, 193, 53, 2907, 531],
  [-1645, 189, 91, 3152, 500],
  [-1670, 182, 125, 3396, 461],
  [-1668, 173, 148, 3643, 412],
  [-1666, 163, 154, 3895, 358],
  [-1688, 152, 161, 4164, 304],
  [-1742, 143, 174, 4450, 255],
  [-1813, 135, 199, 4745, 215],
  [-1883, 129, 237, 5040, 187],
  [-1947, 125, 290, 5327, 168],
  [-2000, 122, 356, 5601, 158],
  [-2043, 121, 431, 5856, 154],
  [-2075, 121, 507, 6090, 155],
  [-2095, 122, 582, 6144, 159],
  [-2103, 123, 653, 6144, 168],
  [-2098, 126, 718, 6144, 182],
  [-2080, 130, 776, 6144, 203],
  [-2050, 135, 825, 6144, 233],
  [-2007, 142, 862, 6144, 271],
  [-1952, 150, 885, 6144, 317],
  [-1886, 161, 895, 6144, 368],
  [-1808, 171, 891, 6144, 417],
  [-1720, 182, 873, 6144, 462],
  [-1622, 191, 844, 6144, 500],
  [-1516, 198, 805, 6144, 528],
  [-1402, 203, 758, 6144, 548],
  [-1283, 206, 707, 6144, 561],
  [-1158, 207, 655, 6144, 568],
  [-1027, 207, 605, 6095, 569],
  [-890, 205, 558, 5887, 566],
  [-746, 203, 512, 5641, 558],
  [-596, 200, 466, 5345, 548],
  [-443, 197, 421, 4991, 537],
  [-290, 194, 378, 4581, 521],
  [-142, 190, 340, 4131, 497],
  [-3, 184, 309, 3666, 463],
  [130, 177, 285, 3214, 419],
  [259, 167, 268, 2797, 366],
  [386, 155, 255, 2425, 310],
  [513, 144, 245, 2099, 257],
  [635, 135, 238, 1809, 211],
  [749, 129, 232, 1550, 174],
  [852, 125, 226, 1318, 146],
  [948, 123, 219, 1104, 127],
  [1049, 122, 209, 897, 116],
  [1165, 121, 196, 704, 111],
  [1279, 121, 180, 530, 111],
  [1359, 121, 156, 380, 116],
  [1395, 122, 117, 255, 129],
  [1395, 124, 74, 161, 150],
  [1360, 127, 39, 99, 182],
  [1272, 134, 15, 73, 228],
  [1127, 143, 3, 83, 286],
  [943, 153, 0, 132, 355],
  [742, 165, 0, 222, 428],
  [536, 176, 0, 349, 498],
  [330, 185, 0, 495, 558],
];
function lap(holder, c, tick) {
  const old = holder.contacts?.[0]?.lap;
  if (c?.study) return;
  if (c?.stage === 'run') {
    const w = sat((c.age - 55) / 6.25);
    if (w) return { age: c.age, weight: w, fade: 0 };
  } else if (old && old.fade + tick < 7) {
    return { age: old.age + tick * (c ? 0.95 : 0.39), weight: old.weight, fade: old.fade + tick };
  }
}
function stride(v, leg, H, goal, boot, sole, pole) {
  if (!v) return;
  const sign = leg.left ? 1 : -1;
  const u = v.weight * (1 - sat(v.fade / 7));
  const t = ((((v.age - 64) * 2.12 + (leg.left ? 33 : 0)) % 66) + 66) % 66;
  const i = Math.floor(t),
    low = loop[i],
    hi = loop[(i + 1) % 66];
  const sample = (k) => (low[k] + (hi[k] - low[k]) * (t - i)) / 4096;
  const q = Q()
    .setFromAxisAngle(V(0, 1, 0), 0.092 * sign)
    .multiply(Q().setFromAxisAngle(X, sample(3)));
  const lift = goal.y - floor(sole, boot);
  boot.slerp(q, Math.sqrt(u));
  const y = floor(sole, boot) + lift * (1 - u) + u * sample(2);
  goal.z += (H.z + sample(0) - goal.z) * u;
  goal.x += (H.x + sign * sample(1) - goal.x) * u;
  goal.y = y;
  pole.lerp(V(sign * sample(4), 0, 1), u).normalize();
}

// Stepping off again while the released sprint is still braking.
// The locomotion phase can reset twice as speed crosses its threshold.
// Start the next stride with the foot that is actually behind the body.
function depart(held, tick, vel, remaining, running) {
  const a = held?.[0];
  if (!running || !vel || !a?.boot || !held[1]?.boot) return;
  const old = a.depart;
  if (old) {
    const fade = Math.min(sat((remaining - 1) / 10), sat((56 - old.age) / 10), sat((vel.z - 0.002) / 0.016));
    if (fade) return { ...old, age: old.age + tick, blend: Math.min(fade, old.blend) };
    return;
  }
  if (!a.wait || !a.landing || a.landing.lateral || remaining < 44 || vel.z < 0.008 || Math.abs(vel.x) > 0.018) return;
  const lead = held[1].boot.z > held[0].boot.z ? 1 : 0;
  const end = cap(6 + (held[lead].boot.z + 0.14) / 0.07, 6, 12);
  const span = cap(end + 8.7, 16.6, 18.6);
  return {
    lead,
    end,
    span,
    age: tick,
    blend: 1,
    feet: held.map((m) => ({ at: m.boot.clone(), q: m.tilt.clone(), y: m.height })),
  };
}
function resumeStride(r, j, last, goal, q, pole, sole, lift, inv, tick) {
  const { lead, age: t, feet, span, blend } = r;
  const sign = j ? -1 : 1;
  const start = feet[j],
    head = j === lead;
  const ground = goal.y - floor(sole, q) + lift;
  const flat = Q().setFromAxisAngle(V(0, 1, 0), 0.108 * sign);
  const next = head ? span + 25.45 : span;
  const first = head ? r.end : 0,
    after = next + (head ? 7.05 : 12.28);
  const unroll = (t, from, to) => sat((t - from) / (to - from));
  let high = 0,
    pitch = 0,
    move = V();
  const planted = (head && t < first) || (t >= next && t < after);

  if (planted) {
    const age = head && t < first ? t : t - next;
    const past = last.height < 0.012;
    move.copy(past ? last.boot : head && t < first ? start.at : V(sign * 0.132, 0, 0.307));
    if (head && t < first) high = start.y * (1 - sat(t / 2.8));
    pitch = 0.42 * unroll(age, 5.1, 12);
  } else {
    const original = !head && t <= next;
    const startT = original ? 0 : t < next ? first : after;
    const spanT = original ? next : t < next ? next - first : 30.5;
    const part = cap((t - startT) / spanT, 0, 1);
    const x = sat(t >= after ? (part - 0.43) / 0.69 : part);
    const heel = Math.sin(Math.PI * part);
    move.x = sign * 0.132 + (original ? start.at.x - sign * 0.132 : 0) * (1 - x);
    move.z = original
      ? start.at.z * (1 - x) + 0.296 * x
      : (-0.414 - 0.167 * unroll(part, 0, 0.185)) * (1 - x) + 0.302 * x;
    // Peel off from the actual contact without turning back a tick
    // even if the final weighted position moved with the steering.
    if (!original && part < 0.2) {
      const out = Math.max(-0.6, last.boot.z - tick * 0.044 * sat((0.156 - part) / 0.118));
      move.z = Math.min(move.z, out);
    }
    high = original
      ? start.y * (1 - sat(2 * part)) + 0.096 * heel
      : 0.093 * heel + 0.078 * Math.sin(Math.PI * cap(part * 2.1, 0, 1));
    pitch = original ? 0.53 * heel : 0.395 * (1 - x) + 0.63 * Math.sin(Math.PI * part);
  }
  flat.multiply(Q().setFromAxisAngle(X, pitch));
  const init = sat(t / 6);
  const nextQ = start.q.clone().slerp(flat, init);
  q.slerp(nextQ, blend);
  pole.lerp(V(sign * 0.123, 0, 1), blend).normalize();
  if (planted && last.height < 0.012) move.copy(last.fixed).applyMatrix4(inv).sub(last.tip.clone().applyQuaternion(q));
  const z = cap(move.z, last.boot.z - 0.092 * tick, last.boot.z + 0.087 * tick);
  const strength = planted && blend > 0.21 ? 1 : blend;
  goal.x += (move.x - goal.x) * strength;
  goal.z += (z - goal.z) * strength;
  const leave = !planted && (last.height < 0.012 || (t < next && next - t < 2.5));
  // The first braking leg can hand back to the walk at a different
  // phase. Unload the toe and ease across the last few centimetres
  // rather than trying to reach the stock ankle in the first half tick.
  if (head && !planted && t >= after) {
    const t0 = (t - after) / 4.3;
    const ease = sat(t0);
    const next = last.boot.clone().addScaledVector(last.speed || V(), tick * 0.36);
    goal.x = next.x + (goal.x - next.x) * ease;
    goal.z = next.z + (goal.z - next.z) * ease;
    const bound = last.tilt.clone().rotateTowards(q, 0.084 * tick);
    q.slerp(bound, 1 - ease);
  }
  goal.y = floor(sole, q) - lift + Math.max(ground * (1 - strength) + high * strength, leave ? 0.018 : 0);
}

// Keep the last loaded shoe in place for the first part of an
// immediately following action. Lift it out of contact on release.
function receive(mark, last, goal, q, sole, hip, reach, tick, inv, lift, age) {
  if (!last || age > 7 || last.height > 0.026) return;
  const on = (last.depart && last.boot.z > -0.17) || last.receive;
  if (!on) return;
  const point = last.fixed.clone().applyMatrix4(inv).sub(last.tip.clone().applyQuaternion(q));
  point.y = floor(sole, q) - lift;
  const change = point.clone().sub(goal).setY(0).length();
  if (
    age < 4.9 &&
    change < 0.135 &&
    point.distanceTo(hip) < reach - 0.001 &&
    Math.abs(point.x) > 0.066 &&
    point.x * goal.x > 0
  ) {
    goal.copy(point);
    mark.receive = true;
  } else if (last.height < 0.012 && change > 0.003) {
    goal.y = Math.max(goal.y, point.y + 0.017);
  }
}
export function tread(h, p, c, dt) {
  const holder = h.performance;
  if (c?.study || h.graph.inversion || dt <= 0) {
    holder.ground = null;
    holder.contacts = null;
    return;
  }
  const segment = plan(c, soleTracks);
  // Adapt the solve to a blocked dash, redirected root, late input,
  // or interrupted roll. Never use the future button sequence.
  // Carry the final material point from idle into the new step.
  // The retargeted foot and the gameplay leg meet after their separate
  // fits. Starting this pass with an empty cache loses that pivot.
  const incoming =
    (c?.token === 'L' || c?.token === 'H') &&
    c.switched &&
    holder.readySteps === 0 &&
    !c.walking &&
    !c.redirect &&
    holder.marks;
  const old = holder.ground,
    starts = unweight(h, p, c, dt);
  if (!segment && !old && !starts && !holder.contacts?.some((k) => k?.runOut || k?.lap || k?.offset.length() > 0.007)) {
    holder.contacts = null;
    return;
  }
  const [A, B, t, motion] = segment ?? [null, null, 0, 0];
  // A walk can arrive with the opposite foot in front. Hand over
  // to the recorded support points during the first full step.
  const amount = c?.natural ? 0 : c?.walking ? motion * sat(c.age / 8.6) : motion;
  const applied = [];
  // A real-time display tick can advance the actor just a few
  // ten-thousandths of a second during hit stop. Carry that clock
  // through all the contacts until the game releases the pose.
  const tick = cap(dt * 60, 0.001, 2.55);
  const world = h.rig.root.matrixWorld.clone();
  world.elements[4] = world.elements[6] = 0;
  const inv = world.clone().invert();
  const held =
    holder.contacts ||
    (incoming
      ? incoming.map((m) => ({
          tip: m.point,
          fixed: m.anchor,
          raw: m.anchor,
          height: 0,
          offset: V(),
        }))
      : null);
  const current = lap(holder, c, tick);
  if (c?.fromBrake && held?.[0]?.depart) c.regaining = true;
  const runOut =
    c?.stage === 'run'
      ? 68
      : !c && held?.[0]?.runOut && ['idle', 'run'].includes(p.state)
        ? Math.max(0, held[0].runOut - tick)
        : 0;
  const record = (holder.contacts = []);
  const origin = runOut ? V().setFromMatrixPosition(world) : null;
  const vel =
    runOut && !c && held?.[0]?.origin
      ? held[0].origin
          .clone()
          .applyMatrix4(inv)
          .multiplyScalar(-1 / tick)
      : null;
  const jogging = !c && runOut ? depart(held, tick, vel, runOut, p.state === 'run') : null;
  const coast = !jogging && vel && (p.state === 'idle' || (vel.z < (held[0].landing ? 0.078 : 0.064) && vel.z > -0.06));
  // Reserve enough time for the return to the stock gait. A newly
  // loaded or partial rig may not yet have two previous shoe samples.
  const landing =
    coast && (runOut > 42 || held[0].landing) && held[0]?.boot && held[0]?.tilt && held[1]?.boot && held[1]?.tilt
      ? stopStep(held, tick, vel)
      : null;
  for (const [j, leg] of h.feet.entries()) {
    const { left, a, b, upper, lower, foot } = leg;
    const H = pos(upper),
      K = pos(lower),
      F = pos(foot),
      O = orient(foot);
    // (plain rows, so not Vector3.fromArray: see bladeEffects.js, Path)
    const read = (n) => {
      const k = j * 6 + n;
      return V(A[k], A[k + 1], A[k + 2])
        .lerp(V(B[k], B[k + 1], B[k + 2]), t)
        .multiplyScalar(1 / 4096);
    };
    const inc = amount ? read(3) : V();
    const prev = old?.[j] ?? V();
    if (amount) {
      const ref = read(0),
        dist = ref.distanceTo(F);
      // On a linked step into a nearby opponent, the gameplay root
      // can already be braking before the foot has passed the hip.
      // Keep the fitted stride through this exchange. Transfer the
      // weight to the actual floor and release into the live stance.
      const arc =
        c.stage === 'strike' && c.token === 'LLLLL' ? sat((c.age - 3.5) / 4.1) * sat((26 + 6 - c.age) / 6) : 0;
      const follow = 1 - (1 - arc) * sat((dist - 0.14) / 0.17);
      inc.multiplyScalar(amount * follow);
      if (arc || dist < 0.22) inc.addScaledVector(ref.sub(F), amount * (1 - (1 - arc) * sat((dist - 0.09) / 0.13)));
      // Ease the aerial roll correction into contact. The moving support
      // foot can resume at a different height after a late input.
      const factor = c.token === 'Roll' && c.stage === 'strike' ? sat(c.age / 4.5) : 1;
      const limit = tick * Math.min(0.186 - 0.128 * sat((dist - 0.104) / 0.147), 0.034 + 0.152 * factor);
      // A coarser sample may include the whole release of a planted
      // foot. In that case its incoming pose has already travelled.
      // Bound the resulting ankle motion. A correction from
      // the previous step can otherwise compound the displacements.
      const last = held?.[j]?.boot;
      const swing = arc || c.token === 'RH' || c.token === 'RL';
      const adapt = last && swing && c.stage === 'strike' ? Math.max(arc, sat((dist - 0.052) / 0.117)) : 0;
      const desired = adapt ? inc.clone() : null;
      if (inc.distanceTo(prev) > limit) inc.sub(prev).setLength(limit).add(prev);
      if (adapt) {
        const prior = last.clone().sub(F);
        desired
          .sub(prior)
          .clampLength(0, (0.151 + arc * (0.174 - 0.151)) * tick)
          .add(prior);
        inc.lerp(desired, adapt);
      }
    } else if (starts) inc.copy(starts[j]);
    else {
      inc.copy(prev);
      if (!c && held?.[j]) inc.add(held[j].offset);
      inc.setLength(Math.max(0, inc.length() - 0.019 * tick));
    }
    applied.push(inc);

    const shape = p.anim.tripoFeet?.soles?.[left ? 1 : 0] ?? leg.skin;
    if (!shape?.length) continue;
    // Graph.show applies the body's transfer last. Solve the loaded
    // leg of the longer fitted advances against the actual floor.
    const drop = ['RL', 'RH', 'H', 'HH', 'C', 'CC'].includes(c?.token) ? h.graph.bodyLift : 0;
    const bottom = floor(shape, O) - drop;
    const goal = F.clone().add(inc);
    goal.y = Math.max(goal.y, bottom);
    placeBoot(c, h, leg, H, goal, O, shape);
    const err = amount ? F.distanceTo(read(0)) : 0.032;
    const mark = {
      origin,
      runOut,
      offset: V(),
      rawPoint: goal,
      known: err < 0.003,
      adapt: Math.max(
        amount && c?.stage !== 'roll' ? 0.99 : 0,
        sat((err - 0.0006) / 0.008),
        0.75 * (held?.[j]?.adapt ?? 0),
        sat(((held?.[j]?.offset.length() ?? 0) - 0.0012) / 0.0045)
      ),
    };
    const axis0 = F.clone().sub(H).normalize();
    const pole = K.clone().sub(H).projectOnPlane(axis0).normalize();
    if (pole.lengthSq() < 0.5) continue;
    if (runOut && p.state === 'idle') mark.wait = true;
    if (jogging) {
      mark.depart = jogging;
      resumeStride(jogging, j, held[j], goal, O, pole, shape, h.graph.bodyLift, inv, tick);
    } else if (landing) {
      land(landing, j, goal, O, pole, shape, held[j], inv, h.graph.bodyLift);
      mark.landing = landing;
    } else if (current) {
      stride(current, leg, H, goal, O, shape, pole);
      mark.lap = current;
    }
    if (runOut && !c) {
      if (held?.[j] && !landing) {
        const prev = held[j].boot;
        const d = goal.clone().sub(prev);
        if (d.length() > 0.123 * tick) goal.copy(prev).add(d.setLength(0.123 * tick));
      }
      const sign = left ? 1 : -1;
      // Keep the passing boot on its own side during a late lateral
      // steering correction. Ease the stock stance back at rest.
      const blend = sat(runOut / 11);
      const onStep =
        landing && (landing.lead === j ? !landing.rest : landing.lateral && landing.t >= 11 && landing.t <= 24);
      const gap = onStep ? 0 : soft(0.101 - sign * goal.x, 0.031);
      const w = blend * sat((0.43 - Math.abs(goal.z)) / 0.3);
      goal.x += sign * gap * w;
      if (gap > 0.01) goal.y = Math.max(goal.y, floor(shape, O) + 0.036 * sat((gap - 0.01) / 0.061) * w);
    }
    let fitted = O,
      target;
    for (let k = 0; k <= 3; k++) {
      const d = goal.distanceTo(H),
        limit = a + b - 0.0005;
      if (d > limit)
        goal
          .sub(H)
          .multiplyScalar(limit / d)
          .add(H);
      const line = goal.clone().sub(H).normalize(),
        span = goal.distanceTo(H);
      const mid = (span * span + a * a - b * b) / (2 * span);
      const cone = Math.sqrt(Math.max(0, a * a - mid * mid));
      target = H.clone()
        .addScaledVector(line, mid)
        .addScaledVector(pole.clone().projectOnPlane(line).normalize(), cone);
      if (k === 3) break;
      const q = rollBoot(target.clone().sub(goal).normalize(), fitted);
      if (k === 2 || q === fitted) {
        const base = goal.clone();
        followFoot(mark, held?.[j], c, leg, goal, fitted, H, shape, tick, world, inv, h.graph.bodyLift);
        const last = held?.[j];
        if (c?.stage === 'strike' || c?.stage === 'charge' || c?.stage === 'settle')
          handOver(mark, last, H, a, b, goal, fitted, shape, tick, inv, h.graph.bodyLift, c.pull && c.token === 'C' && c.stage === 'strike');
        if (!left && c?.token === 'LLLLL' && c.stage === 'strike')
          acceptStep(mark, last, goal, H, fitted, shape, a + b, world, inv, h.graph.bodyLift, c, tick);
        const planting = landing && (landing.lead === j ? !landing.rest : landing.lateral && landing.t <= 24);
        if (last && runOut && !c && !planting && (!jogging || jogging.blend < 0.3))
          brake(last, goal, fitted, shape, tick, inv, h.graph.bodyLift, runOut);
        if (last && current?.fade > 0 && c) clearTurn(last, goal, fitted, shape, tick, inv, h.graph.bodyLift);
        if (c?.fromLoad || c?.regaining) exchange(held?.[j], goal, fitted, shape, tick, inv, h.graph.bodyLift, c.age);
        if (jogging && last.height < 0.012) {
          const anchor = last.fixed.clone().applyMatrix4(inv).sub(last.tip.clone().applyQuaternion(fitted));
          if (anchor.sub(goal).setY(0).length() > 0.004)
            goal.y = Math.max(goal.y, floor(shape, fitted) - h.graph.bodyLift + 0.015);
        }
        if (c?.regaining) receive(mark, last, goal, fitted, shape, H, a + b, tick, inv, h.graph.bodyLift, c.age);
        record[j] = mark;
        if (base.distanceToSquared(goal) < 1e-13) break;
        k = 2;
        continue;
      }
      // Keep the lowest part of the same sole at the same height.
      goal.y += floor(shape, q) - floor(shape, fitted);
      fitted = q;
    }
    if (held?.[j]?.boot)
      mark.pace = goal
        .clone()
        .sub(held[j].boot)
        .multiplyScalar(1 / tick);
    mark.flex = Math.acos(cap((goal.distanceToSquared(H) - a * a - b * b) / (2 * a * b), -1, 1));
    mark.boot = goal.clone();
    if (runOut) mark.tilt = fitted;
    if ((c?.fromLoad || c?.regaining || jogging) && held?.[j]?.boot)
      mark.speed = goal
        .clone()
        .sub(held[j].boot)
        .setY(0)
        .multiplyScalar(1 / tick);
    footMemo(mark, goal, fitted, shape, world, h.graph.bodyLift);
    align(upper, h.pelvis, H, K.clone().sub(H), target.clone().sub(H));
    align(lower, upper, target, F.clone().sub(K), goal.clone().sub(target));
    foot.solved.compose(goal, fitted, unit);
    foot.relative(lower);
  }
  holder.ground = applied.some((u) => u.lengthSq() > 1e-9) ? applied : null;
  // Keep the reconstructed stride history independent of the live
  // toe pivots. A reset, inversion or interruption clears them together.
  if (c?.stage === 'strike' && c.atk && !c.atk.pending && plantWindows[c.token]) {
    // Remove most of the extra dash lift after the original solver has
    // read it. Preserve the scanned pelvis motion and the old clearance
    // of a free shoe while the supporting foot starts to take weight.
    const drop = (c.natural ? 1 : 0.75) * h.graph.bodyLift;
    h.graph.bodyLift -= drop;
    const lift = h.graph.bodyLift;
    const rush = c.token === 'RH' ? carryRun(h, c, world, inv, tick, held?.run13) : null;
    if (rush) record.run13 = rush;
    for (const [j, leg] of h.feet.entries()) {
      const { upper, lower, foot, left } = leg;
      const shape = p.anim.tripoFeet?.soles?.[left ? 1 : 0] ?? leg.skin;
      if (!shape?.length || !record[j]) continue;
      const H = pos(upper),
        K = pos(lower),
        F = pos(foot),
        O = orient(foot);
      const k = K.clone(),
        f = F.clone();
      H.y += lift;
      k.y += lift;
      f.y += lift;
      // The short RH step has no airborne dash to fit.
      if (!rush?.short)
        record[j].soleStep = loadStride(c, leg, H, k, f, O, shape, tick, world, inv, held?.[j]?.soleStep, drop);
      if (rush) record[j].pressWeight = runningSupport(rush, leg, H, k, f, O, shape, tick, held?.[j]?.pressWeight);
      H.y -= lift;
      k.y -= lift;
      f.y -= lift;
      if (f.distanceToSquared(F) + k.distanceToSquared(K) < 1e-12) continue;
      align(upper, h.pelvis, H, K.clone().sub(H), k.clone().sub(H));
      align(lower, upper, k, F.clone().sub(K), f.clone().sub(k));
      foot.solved.compose(f, O, unit);
      foot.relative(lower);
    }
  }
}

// Exit the twist through the left hip before the lower leg descends.
// Use the fitted turn as the clock so the bend returns as the leg
// exchanges with the other one, even when motion slows.
function uncoil(c, leg, H, K, F, O) {
  if (!leg.left || c?.stage !== 'roll' || c.token !== 'Roll') return false;
  const w = sat((c.frame - 30) / 14) * sat((56.4 - c.frame) / 10.5);
  if (!w) return false;
  const { a, b } = leg,
    old = F.clone().sub(K).normalize();
  const dir = F.clone().sub(H),
    span = dir.length();
  const bend = Math.acos(cap((span * span - a * a - b * b) / (2 * a * b), -1, 1));
  const target = bend * (1 - 0.64 * w);
  const toward = dir.clone().normalize();
  toward.x += (0.069 - toward.x) * w * 0.9;
  toward.normalize();
  F.copy(H).addScaledVector(toward, Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(target)));
  const pole = K.clone().sub(H).projectOnPlane(dir.normalize()).normalize();
  pole.applyQuaternion(spin(dir, toward));
  K.copy(reach(H, H.clone().add(pole), F, a, b, 0, 0, 1));
  O.premultiply(spin(old, F.clone().sub(K).normalize()));
  return true;
}

// Times are simulation ticks measured within the accepted attack.
// Each pair marks the push and the catch. The long dashes travel
// several metres in a fraction of a second. Neither shoe can carry
// that distance, so leave the middle free for the leg exchange.
const plantWindows = {
  L: [
    [3.55, 10.1],
    [1, 3.25],
  ],
  LL: [
    [6.8, 12.5],
    [3.45, 8.1],
  ],
  LLL: [
    [4.5, 8.6],
    [8.6, 11.1],
  ],
  LLLL: [
    [7.4, 8.5],
    [1.2, 7.1],
  ],
  LLLLL: [
    [11.5, 15.7],
    [15.9, 18],
  ],
  Roll: [
    [3, 6.3],
    [1, 2.4],
  ],
  H: [
    [15.8, 17.9],
    [26.9, 29.2],
  ],
  HH: [
    [27.6, 29.1],
    [16, 17.7],
  ],
  C: [
    [3.8, 6.8],
    [19.55, 21.8],
  ],
  CC: [
    [19.8, 21.6],
    [5.4, 6.6],
  ],
  RL: [
    [4.2, 6.1],
    [10.6, 12.5],
  ],
  RH: [
    [16.3, 17.96],
    [26.4, 30.4],
  ],
};
function loadStride(c, leg, H, K, F, O, shape, tick, world, inv, prev, drop = 0) {
  if (c?.natural) return cadenceStep(c, leg, H, K, F, O, shape, tick, world, inv, prev);
  const windows = plantWindows[c?.token];
  if (!windows || c.stage !== 'strike' || !c.atk || c.atk.pending) return;
  const t = c.atk.t * 60,
    { left, a, b } = leg;
  const [start, end] = windows[left ? 0 : 1];
  const [otherStart, otherEnd] = windows[left ? 1 : 0];
  const raw = F.clone(),
    old = K.clone();
  const y0 = floor(shape, O),
    height = F.y - y0 + drop;
  const last = prev?.token === c.token ? prev : null;
  // On the two charged passes one forefoot can land during the
  // longest advance. Only commit after seeing substantial travel.
  // The catch itself is a real footprint in arena space. During
  // release, give the ankle room for the following step.
  const press = c.token === 'C' && !left ? 12 : c.token === 'CC' && left ? 14 : 0;
  const down = press && drop > 0.012 && t >= press - 0.0001 && t <= press + 1.62;
  const driving = press && drop > 0.012 && t >= press - 3 && t < press + 5.5;

  const active = down || (t + 0.0001 >= start && t < end + 0.0001);
  const want = active && (!last?.released || (last?.driving && !driving)) && tick > 0.15;
  const reachMax = a + b - 0.003;
  // Carry exactly the old material point across the boot's changing
  // angle. Release before the leg would straighten or have to cross
  // the body. Short game ticks in hit pause must not start a step.
  const pin = last?.tip?.clone().applyQuaternion(O);
  const mark = pin && last.fixed.clone().applyMatrix4(inv).sub(pin).setY(y0);
  const lockable =
    mark &&
    last.height < 0.012 &&
    mark.distanceTo(H) < reachMax &&
    mark.distanceTo(raw) < (driving ? 0.46 : c.token[0] === 'L' ? 0.3 : 0.22) &&
    mark.distanceTo(last.boot) < (driving ? 0.296 : 0.174) * tick;
  const trailing = otherStart > start;
  const transfer = c.token === 'C' || c.token === 'CC' || c.token === 'H' || c.token === 'HH' || c.token === 'RH';
  const enter = trailing ? end : otherEnd,
    exit = trailing ? otherStart : start;
  const flight = transfer ? cap((t - enter) / (exit - enter), 0, 1) : 0;
  const influence = sat(drop / 0.012);
  const weight = Math.sin(Math.PI * flight) * influence;
  F.y += drop;
  if (transfer) {
    const approach = sat((t - exit + 4) / 3.75) * sat((exit + 1.1 - t) / 1.1);
    if (trailing) {
      F.z += weight * (0.044 - 0.071 * flight);
      F.y += (y0 + 0.015 + 0.009 * weight - F.y) * influence * sat(weight * 4);
    } else {
      F.z +=
        weight * (-0.082 + 0.216 * flight) +
        (c.token.length === 2 && c.token[0] !== 'R' ? 0.016 : 0.098) * approach * influence;
      F.y += (y0 + 0.052 - F.y) * weight;
    }
  }
  if (driving) {
    const u = t - press;
    const aim = (c.token === 'C' ? 0.437 : 0.322) - cap(u, 0, 1.46) * (c.token === 'C' ? 0.229 : 0.18);
    const blend = sat((u + 3.15) / 3.14) * sat((4.9 - u) / 3.35) * influence;
    F.z += (aim - F.z) * blend;
    F.y += (y0 - F.y) * blend * sat((2.4 - u) / 0.75);
  }
  let locked = false;
  const correction = (last?.released || last?.locked) && !last?.driving;
  if (!active && t < start && height > 0.012 && start - t < 1.5) {
    F.y = y0 + Math.max(0.016, height * sat((start - t) / 1.6));
  }
  // Let the left foot reach its first load under the rising heel.
  if (c.token === 'L' && left) F.z += 0.11 * sat((t - 1.2) / 2.8) * sat((7 - t) / 3);
  if (want && lockable) {
    F.copy(mark);
    locked = true;
  } else if (want && (!last || last.height >= 0.012) && height < 0.083 && F.clone().setY(y0).distanceTo(H) < reachMax) {
    F.y = y0;
    locked = true;
  } else if (!driving && correction && last.offset.lengthSq() > 0.000001) {
    F.x = raw.x;
    F.z = raw.z;
    const res = last.offset.clone();
    res.setLength(Math.max(0, res.length() - 0.061 * tick));
    F.add(res);
    if (res.length() > 0.002) F.y = Math.max(y0 + 0.022, F.y);
  }
  if (
    !locked &&
    !driving &&
    last &&
    !last.driving &&
    (last.locked || (last.released && last.offset.lengthSq() > 0.000001))
  ) {
    const u = F.clone()
      .sub(last.boot)
      .multiplyScalar(1 / tick);
    const accel = u.clone().sub(last.speed);
    u.addScaledVector(accel, -0.64 * sat((accel.length() - 0.055) / 0.18));
    u.clampLength(0, 0.167);
    F.copy(last.boot).addScaledVector(u, tick);
  }

  if (driving && !locked && t > press + 1 && last) {
    const rel = F.clone().sub(last.boot).setY(0);
    const rate = t < press + 2.1 ? 0.14 : 0.155;
    const u = tick * rate;
    if (rel.length() > u) {
      const y = F.y;
      F.copy(last.boot).add(rel.setLength(u)).setY(y);
    }
  }
  if (!locked && height > 0.012 && F.y - y0 < 0.012) F.y = y0 + 0.016;
  if (!locked && last && last.height >= 0.012 && F.y - y0 < 0.012 && F.clone().sub(raw).setY(0).length() > 0.003)
    F.y = y0 + 0.016;
  if (
    !locked &&
    last &&
    last.height < 0.012 &&
    height < 0.012 &&
    mark &&
    mark.distanceTo(F) < 0.001 &&
    mark.distanceTo(H) < reachMax &&
    last.released
  )
    F.copy(mark);
  if (
    !locked &&
    last &&
    last.height < 0.012 &&
    F.y - y0 < 0.012 &&
    mark &&
    F.clone().sub(mark).setY(0).length() > 0.003
  )
    F.y = y0 + 0.017;
  if (tick < 0.15 && last) {
    const target = last.boot;
    F.sub(target)
      .clampLength(0, 0.021 * tick)
      .add(target);
    if (last.height < 0.012 && mark.distanceTo(H) < reachMax) F.copy(mark);
    if (last.height >= 0.012) F.y = Math.max(y0 + 0.014, F.y);
    locked = last.locked;
  }
  // Keep release momentum through the slowed clock as well. The
  // ordinary swing bound would pull the foot back during a pause.
  if (
    tick >= 0.15 &&
    !locked &&
    last &&
    !driving &&
    last.released &&
    last.offset.length() > 0.001 &&
    F.clone().sub(raw).setY(0).length() > 0.215
  ) {
    const y = F.y;
    F.sub(raw).setY(0).clampLength(0, 0.215).add(raw).setY(y);
  }
  F.y = Math.max(y0, F.y);
  if (!locked && F.distanceTo(H) > reachMax && F.distanceToSquared(raw) > 1e-12) {
    const r = Math.sqrt(Math.max(0, reachMax ** 2 - (H.y - F.y) ** 2));
    const y = F.y;
    F.sub(H).setY(0).clampLength(0, r).add(H).setY(y);
  }
  if (F.distanceToSquared(raw) > 1e-14) {
    const before = raw.clone().sub(H).normalize(),
      after = F.clone().sub(H).normalize();
    const pole = old.clone().sub(H).projectOnPlane(before).normalize().applyQuaternion(spin(before, after));
    K.copy(reach(H, H.clone().add(pole), F, a, b, 0, 0, 1));
  }
  const tip = toePin(shape, O);
  return {
    token: c.token,
    locked,
    driving,
    released: !!((last?.released && (!last?.driving || driving)) || (last?.locked && !locked)),
    tip,
    boot: F.clone(),
    speed:
      last && tick > 0.15
        ? F.clone()
            .sub(last.boot)
            .multiplyScalar(1 / tick)
        : V(),
    fixed: tip.clone().applyQuaternion(O).add(F).applyMatrix4(world),
    height: F.y - floor(shape, O),
    offset: F.clone().sub(raw).setY(0),
  };
}

// Keep the loaded material point in the displayed moving frame.
// The left boot drives the early reach. The right catches the final
// step, with the existing movement and garment constraints intact.
function runningSupport(r, leg, H, K, F, O, shape, tick, last) {
  const { t, world, inv, room } = r,
    { left, a, b } = leg;
  const raw = F.clone(),
    old = K.clone(),
    y = floor(shape, O);
  const t0 = left ? 9 : r.short ? 18 : 23.85,
    t1 = left ? 18.25 : 35;
  const trailing = r.short && left && t > t1 + 0.001 && last;
  // A blocked run has less root travel. The rear leg starts farther
  // forward, so give the step more time to reach its final footprint.
  const land = trailing ? (last.land ?? 24 + 1.7 * sat((last.boot.z + 0.19) / 0.5)) : null;
  const loaded = (t >= t0 - 0.001 && t <= t1 + 0.001) || (trailing && t >= land - 0.001 && t < 38.5);
  const mark = last?.fixed.clone().applyMatrix4(inv).sub(last.tip.clone().applyQuaternion(O)).setY(y);
  const limit = r.short ? (left ? 1.14 : 0.56) : left ? 0.73 : 0.35;
  const candidate = mark && last.height < 0.012 && mark.distanceTo(H) < a + b - 0.005 && mark.distanceTo(raw) < limit;
  let locked = false,
    depart;
  if (t <= t1 && left) {
    F.x += 0.037 * sat((t - 6.5) / 2.5);
    F.z += 0.063 * sat((t - 6.5) / 2.5) * sat((13 - t) / 3);
  }
  if (r.short && !left && t > 12 && t <= 22) {
    // The front foot leads the lowering pelvis. Take the weight by
    // contact, easing onto the same ball of the boot as its heel drops.
    const arc = sat((t - 12) / 4);
    const stride = sat((t - 12) / 6);
    F.z += arc * (-0.295 + 0.646 * stride - F.z);
    F.y += arc * (y + 0.055 * (1 - sat((t - 15) / 3)) - F.y);
    if (t < t0 - 0.001) F.y = Math.max(F.y, y + 0.014);
  }
  if (!r.short && !left && t >= 13 && t < 26) {
    const extend = sat((t - 20.8) / 3.2) * room;
    F.z += 0.062 * extend - 0.122 * (1 - room) * sat((t - 20) / 4);
    F.x += (0.02 + 0.012 * room) * sat((t - 21) / 3);
    F.y += 0.023 * sat((t - 13) / 2) * sat((22 - t) / 4);
    if (t > 21) F.y = y + Math.max(t < 23.84 ? 0.014 : 0, 0.051 * sat((24 - t) / 2.6));
  }
  if (!r.short && left && t > 18 && t < 30) {
    const flight = sat((t - 18) / 3.3) * sat((30 - t) / 6.5);
    F.z -= 0.037 * flight;
    F.y += (y + 0.032 + 0.028 * sat((26 - t) / 4) - F.y) * flight;
  }
  if (!r.short && left && t >= 30 && t < 33.9) F.y = Math.max(y + 0.014, F.y);
  if (trailing && t < land + 2.6 && (!last.locked || !loaded)) {
    // Keep this boot in the same spot until the other is down, then
    // release once into the low stance instead of kicking backwards.
    depart = last.depart ?? { tip: last.tip, fixed: last.fixed };
    const from = depart.fixed.clone().applyMatrix4(inv).sub(depart.tip.clone().applyQuaternion(O));
    const u = sat((t - t1) / (land - t1));
    F.copy(from).lerp(V(0.101, 0, -0.439), u);
    F.y = y + (loaded ? 0 : Math.max(0.014, 0.036 * 4 * u * (1 - u)));
    locked = loaded && F.distanceTo(H) < a + b - 0.005;
  } else if (loaded && candidate) {
    F.copy(mark);
    locked = true;
  } else if (loaded && (!last || last.height >= 0.012) && F.clone().setY(y).distanceTo(H) < a + b - 0.005) {
    F.y = y;
    locked = true;
  } else if (last?.locked || last?.release) {
    const rest = last.offset.clone();
    rest.setLength(Math.max(0, rest.length() - (left ? 0.088 : 0.04) * tick));
    if (rest.lengthSq() > 0.000001) {
      F.add(rest);
      F.y = Math.max(y + 0.018, F.y);
    }
  }
  if (left && !locked && last && t > 18.25 && t < 26)
    F.z = cap(F.z, last.boot.z - 0.16 * tick, last.boot.z + 0.16 * tick);
  if (tick < 0.15 && last) {
    F.sub(last.boot)
      .clampLength(0, 0.034 * tick)
      .add(last.boot);
    if (candidate) F.copy(mark);
    locked = last.locked;
  }
  if (!locked && last && last.height < 0.012 && F.y - y < 0.012 && mark.clone().sub(F).setY(0).length() > 0.003)
    F.y = y + 0.018;
  if (!locked && F.distanceToSquared(raw) > 1e-14 && F.distanceTo(H) > a + b - 0.004) {
    const radius = Math.sqrt(Math.max(0, (a + b - 0.004) ** 2 - (F.y - H.y) ** 2)),
      fy = F.y;
    F.sub(H).setY(0).clampLength(0, radius).add(H).setY(fy);
  }
  if (F.distanceToSquared(raw) > 1e-14) {
    const before = raw.clone().sub(H).normalize(),
      after = F.clone().sub(H).normalize();
    const pole = old.clone().sub(H).projectOnPlane(before).normalize().applyQuaternion(spin(before, after));
    K.copy(reach(H, H.clone().add(pole), F, a, b, 0, 0, 1));
  }
  const tip = toePin(shape, O);
  return {
    tip,
    depart,
    land,
    fixed: tip.clone().applyQuaternion(O).add(F).applyMatrix4(world),
    height: F.y - y,
    boot: F.clone(),
    locked,
    offset: F.clone().sub(raw).setY(0),
    release: !locked && (last?.locked || last?.release) && F.distanceTo(raw) > 0.001,
  };
}

// On the longer light clock, transfer the load to the retreating foot
// before freeing its partner. The contact point is stored in arena
// coordinates, so contact and hit pause never invent extra travel.
function cadenceStep(c, leg, H, K, F, O, shoe, tick, world, inv, prev) {
  const { a, b, left } = leg,
    i = c.token.length - 1,
    rear = left === (i % 2 === 0);
  const x = (c.lightTime ?? c.atk.t * 60) - c.span;
  const plant = [-11.8, -16.7, -12.8, -13.1, -12.9][i];
  const start = plant - [7.5, 6.6, 6.6, 7.2, 7.4][i];
  const land = [4.5, 4.5, 5.11, 4.2, 5.35][i];
  const last = prev?.attack === c.atk ? prev : null;
  const raw = F.clone(),
    old = K.clone(),
    y = floor(shoe, O);
  const r = a + b - 0.003;
  const toe = last?.toe ?? toePin(shoe, O);
  const mark = last?.hold?.clone().applyMatrix4(inv).sub(toe.clone().applyQuaternion(O)).setY(y);
  const base = last?.base ?? F.clone();
  const w = sat((x - start + 1.5) / 1.5);
  let hold;
  if (x > start - 1.5 && x < land + 7.06) {
    const load = sat((x - start) / (plant - start));
    const open = sat((x - plant) / (land - plant));
    const end = 1 - sat((x - land + 0.24) / 7.3);
    const fixed = mark && mark.distanceTo(raw) < 0.93 ? mark : null;
    if (rear) {
      const goal = V([0.113, -0.09, 0.127, -0.091, 0.125][i], y, [-0.172, -0.114, -0.067, 0.06, 0.028][i]);
      const from = last?.from ?? base;
      const target = from.clone().lerp(goal, load);
      target.y = y + 0.063 * 4 * load * (1 - load);
      if (x >= plant) {
        if (fixed) target.copy(fixed);
        else if (last?.hold) target.copy(F).setY(y);
        hold = true;
      }
      F.lerp(target, w * end);
      if (x > land - 0.24) F.y = Math.max(F.y, y + 0.044 * 4 * end * (1 - end));
    } else {
      if (x <= plant) {
        if (fixed) F.lerp(fixed, w);
        else F.y += (y - F.y) * w;
        hold = true;
      } else if (x <= land) {
        const lead = last?.drive ?? base;
        const aim = V(left ? 0.235 : -0.128, y, left ? 0.255 : 0.282);
        const path = lead.clone().lerp(aim, open);
        path.y = y + 0.074 * 4 * open * (1 - open) + 0.026 * sat((x - plant) / 1.01) * sat((land - x) / 1.04);
        F.copy(path);
        hold = x >= land - 0.57;
      } else {
        if (fixed) F.lerp(fixed, end);
        else if (last) F.lerp(V(left ? 0.235 : -0.128, y, left ? 0.255 : 0.282), end);
        else F.y += (y - F.y) * end;
        hold = true;
      }
    }
  }
  if (last && x >= start - 2.5 && x < 14) {
    const v = F.clone().sub(last.boot);
    F.copy(last.boot).add(v.clampLength(0, 0.127 * tick));
  }
  F.y = Math.max(y, F.y);
  if (F.distanceTo(H) > r && F.distanceToSquared(raw) > 1e-12) {
    const span = Math.sqrt(Math.max(0, r * r - (H.y - F.y) ** 2)),
      h = F.y;
    F.sub(H).setY(0).clampLength(0, span).add(H).setY(h);
  }
  if (F.distanceToSquared(raw) > 1e-14) {
    const before = raw.clone().sub(H).normalize(),
      after = F.clone().sub(H).normalize();
    const pole = old.clone().sub(H).projectOnPlane(before).normalize().applyQuaternion(spin(before, after));
    K.copy(reach(H, H.clone().add(pole), F, a, b, 0, 0, 1));
  }
  const pin = toePin(shoe, O);
  return {
    attack: c.atk,
    base,
    from: x < start ? F.clone() : last?.from,
    drive: x <= plant ? F.clone() : last?.drive,
    toe: pin,
    hold: hold ? F.clone().add(pin.clone().applyQuaternion(O)).applyMatrix4(world) : null,
    boot: F.clone(),
  };
}
