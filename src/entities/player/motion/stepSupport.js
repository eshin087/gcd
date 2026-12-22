// Temporary pose graph only. A step starts from the previous sole's world
// mark. Swing in the actor's forward plane, then keep the new mark through
// the next weight transfer, including across the gaps in the combo.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';

const vec = (...a) => new Vector3(...a);
const at = (part) => vec().setFromMatrixPosition(part.solved);
const tracks = new WeakMap();
// Contact windows in the existing action clock (s), lateral width,
// forward reach and clearance (m). The short opening roll is untouched.
const steps = {
  drawCut: [[], [[0.012, 0.137, 0.186, 0.445, 0.078]]],
  flatBackhand: [[[0.002, 0.176, 0.183, -0.322, 0.079]], [[0.025, 0.171, 0.191, 0.392, 0.045]]],
  flipCut: [[[0.004, 0.203, 0.165, 0.492, 0.091]], []],
  straightThrustB: [[[0.012, 0.172, 0.159, 0.512, 0.044]], [[0.09, 0.242, 0.184, -0.357, 0.035]]],
  heavyCrush: [[[0.012, 0.302, 0.162, 0.514, 0.092]], [[0.155, 0.349, 0.183, -0.426, 0.042]]],
  heavyThrustGrip: [
    [
      [0.19, 0.439, 0.175, 0.589, 0.044, 0.9],
      [0.657, 0.811, 0.226, 0.157, 0.06],
    ],
    [
      [0.277, 0.43, 0.196, -0.383, 0.032],
      [0.492, 0.657, 0.228, -0.131, 0.055],
    ],
  ],
  rollCut: [
    [[0, 0.107, 0.188, -0.102, 0.015]],
    [
      [0.007, 0.183, 0.182, 0.424, 0.077],
      [0.269, 0.42, 0.229, -0.132, 0.063],
    ],
  ],
};
const single = [[[0.324, 0.496, 0.228, 0.144, 0.058]], [[0.271, 0.41, 0.23, -0.13, 0.059]]];
const opener = steps.drawCut.map((plan, i) => plan.concat(single[i]));

function ground(sole, m) {
  const e = m.elements;
  if (!sole?.length) return 0.071 * e[5] + Math.max(-0.06 * e[9], -0.161 * e[9]);
  let y = -Infinity;
  for (let i = 0; i < sole.length; i += 3) y = Math.max(y, -e[1] * sole[i] - e[5] * sole[i + 1] - e[9] * sole[i + 2]);
  return y;
}

function stride(s, mark, list, t, side, world, inverse) {
  let i = 0;
  while (i < list.length && t >= list[i][1]) {
    if (s.done <= i) {
      const [, , x, z] = list[i];
      s.mark = vec(side * x, 0, z).applyMatrix4(world);
      s.done = i + 1;
    }
    i++;
  }
  mark.copy(s.mark).applyMatrix4(inverse).setY(0);
  const step = list[i];
  if (!step || t < step[0]) return;
  const [start, end, x, z, lift, lead = 0] = step;
  // On the long lunge the front leg opens before the dash. The sole
  // stays clear for the whole travel, including the hit-pause draws.
  const phase = (t - start) / (end - start),
    u = ease(phase);
  const advance = ease(phase + lead * phase * (1 - phase));
  // A long dash can advance metres in a few draws. Once the toe is
  // released, limit how far the *old* floor contact trails the pelvis.
  mark.z = Math.max(-0.49, mark.z);
  mark.lerp(vec(side * x, 0, z), advance);
  mark.y = 4 * lift * u * (1 - u);
}

// Set the full hinge frame, not just the direction of the long bone.
// In the entry/exit blend, preserve the existing axial twist about Y.
function hinge(part, parent, start, end, x, w) {
  const y = start.clone().sub(end).normalize();
  const m = new Matrix4().makeBasis(x, y, vec().crossVectors(x, y));
  if (w < 1) {
    const q = new Quaternion().setFromRotationMatrix(part.solved).normalize();
    q.premultiply(new Quaternion().setFromUnitVectors(vec(0, 1, 0).applyQuaternion(q), y));
    m.makeRotationFromQuaternion(q.slerp(new Quaternion().setFromRotationMatrix(m), w));
  }
  part.solved.copy(m).setPosition(start);
  part.relative(parent);
}

function solve(h, p, leg, mark, w) {
  const { upper, lower, foot, a, b, left } = leg,
    sign = left ? 1 : -1;
  const hip = at(upper),
    ankle = at(foot),
    prior = at(lower);
  const behind = ease((hip.z - mark.z + 0.015) / 0.47);
  const yaw = sign * (0.159 + 0.269 * behind);
  const pitch = behind * 0.476 + mark.y * 0.76;
  const turn = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationX(pitch));
  const q = new Quaternion()
    .setFromRotationMatrix(foot.solved)
    .normalize()
    .slerp(new Quaternion().setFromRotationMatrix(turn), w);
  turn.makeRotationFromQuaternion(q);
  let sole = p.anim.tripoFeet?.soles[left ? 1 : 0];
  if (!sole?.length) sole = leg.skin;
  // Roll up on the ball of the trailing foot. Follow the actual lowest
  // skin vertex at each orientation, including during the handoff.
  const floor = ground(sole, turn);
  const pivot = 0.144 * (1 - Math.cos(pitch)) + 0.065 * Math.sin(pitch);
  mark.x += Math.sin(yaw) * pivot;
  mark.z += Math.cos(yaw) * pivot;
  mark.y += floor;
  ankle.lerp(mark, w);
  ankle.y = Math.max(ankle.y, floor);
  const reach = a + b - 0.003 * w;
  const axis = ankle.clone().sub(hip);
  const radius = Math.sqrt(Math.max(0, reach * reach - axis.y * axis.y));
  const horizontal = Math.hypot(axis.x, axis.z);
  if (horizontal > radius) {
    const k = radius / horizontal;
    ankle.x = hip.x + axis.x * k;
    ankle.z = hip.z + axis.z * k;
  }
  ankle.y = Math.max(ankle.y, hip.y - reach);
  const d = axis.subVectors(ankle, hip).length();
  axis.normalize();
  const pole = vec(sign * (0.295 + 0.4 * behind), 0, 1)
    .projectOnPlane(axis)
    .normalize();
  if (w < 1) {
    const old = prior.sub(hip).projectOnPlane(axis).normalize();
    if (old.lengthSq() > 0.5) {
      const angle = Math.atan2(vec().crossVectors(pole, old).dot(axis), pole.dot(old));
      pole.applyAxisAngle(axis, angle * (1 - w));
    }
  }
  const along = (a * a - b * b + d * d) / (2 * d);
  const knee = hip
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  const x = vec().crossVectors(pole, axis).normalize();
  hinge(upper, h.pelvis, hip, knee, x, w);
  hinge(lower, upper, knee, ankle, x, w);
  foot.solved.copy(turn).setPosition(ankle);
  foot.relative(lower);
}

export function feet10(h, p, dt, fresh, cue) {
  let track = fresh ? null : tracks.get(h);
  const active = cue && Object.hasOwn(steps, cue.key);
  if (!active && !(track && p.state === 'idle' && p.stateT < 0.354)) {
    tracks.delete(h);
    return;
  }
  const key = active ? cue.key : track.key;
  const t = active ? cue.time : track.t + dt;
  const model = p.rig.root;
  const world = new Matrix4().compose(model.position, model.quaternion, model.scale);
  const inverse = world.clone().invert();
  if (!track || track.key !== key || track.t > t + 0.001 || (active && track.attack !== p.atk)) {
    const legs = h.feet.map((leg, i) => ({
      mark: track?.legs[i].last || at(leg.foot).setY(0).applyMatrix4(world),
      done: 0,
    }));
    track = { key, legs, entry: !track, attack: p.atk };
    tracks.set(h, track);
  }
  track.t = t;
  let w = track.entry ? ease(t / (key === 'rollCut' ? 0.103 : 0.075)) : 1;

  // A continuation supersedes the late settling step automatically.
  const plan = key === 'drawCut' ? opener : steps[key];
  // Let the weight move to the stance leg before the second foot
  // comes back to neutral. On a chain the next action can take over.
  let lower = 0;
  const pair = h.feet.map((leg, i) => {
    const s = track.legs[i],
      mark = vec();
    stride(s, mark, plan[i], t, leg.left ? 1 : -1, world, inverse);
    s.last = mark.clone().setY(0).applyMatrix4(world);
    let k = w;
    if (!active) {
      const far = key === 'flatBackhand' || key === 'rollCut' ? 1 : 0;
      const part = ease((p.stateT - (i === far ? 0 : 0.151)) / 0.191);
      k *= 1 - part;
      mark.y += 0.058 * 4 * part * (1 - part);
    }
    if (k > 0.01) {
      // Cap the vertical rebound at the reach of the two actual legs.
      // Otherwise the stock recovery can lift the pelvis high enough
      // that both feet fold underneath it, then shoot back out.
      const hip = at(leg.upper);
      const goal = at(leg.foot).lerp(mark, k);
      const back = ease((hip.z - goal.z + 0.015) / 0.47);
      const horizontal = Math.min(0.528, Math.hypot(hip.x - goal.x, hip.z - goal.z));
      const high =
        Math.sqrt(Math.max(0.001, (leg.a + leg.b - 0.011) ** 2 - horizontal ** 2)) + 0.069 + 0.052 * back + mark.y;
      lower = Math.max(lower, (hip.y - high) * ease(k * 2));
    }
    return { leg, mark, k };
  });
  const sink = Math.min(0.165, lower);
  if (sink > 0) {
    h.body.local.elements[13] -= sink;
    for (const f of h.graph.frames) f.solved.elements[13] -= sink;
  }
  for (const { leg, mark, k } of pair) if (k > 0) solve(h, p, leg, mark, k);
}
