// Keep the decorated crosspiece clear of the fabric on both legs and
// leave room for the fingers of the free hand. The model's mount, glove,
// wrist, elbow and forearm all travel on one rigid shoulder arc. No IK
// stretch or change to the movement of a planted foot is needed.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { DIM } from '../heroDims.js';
import { runFlow } from '../runFlow.js';
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const world = (m) => v().setFromMatrixPosition(m);
const point = (m, x, y, z) => v(x, y, z).applyMatrix4(m);
const rot = (q) => new Matrix4().makeRotationFromQuaternion(q);
const max = (x, a, b) => Math.max(a, Math.min(b, x));
const near = (d, r) => (d < -r ? 0 : d > r ? d : (r + d) ** 2 / (4 * r));
// Reused by the sampling loops. They try every sample on an arm against
// every part of the body, several times a frame: new vectors for each pair
// were half of all the objects the hero made.
const sample = v(),
  away = v(),
  lever = v(),
  swing = v(),
  tangent = v(),
  limb = v(),
  lifted = v();
// How far the turn found so far (`d`, about `base`) already carries `at`.
const carried = (d, at, base) => swing.crossVectors(d, lever.subVectors(at, base));
const end = [
  [0, -0.154, 0.03],
  [0, -0.121, 0.038],
  [0, -0.084, 0.031],
  [0, -0.047, 0.027],
  [0, 0, 0.03],
  [0, 0.049, 0.032],
  [0, 0.097, 0.034],
  [0, 0.145, 0.043],
  [-0.099, 0.153, 0.034],
  [-0.065, 0.159, 0.034],
  [-0.032, 0.16, 0.033],
  [0.099, 0.153, 0.034],
  [0.065, 0.159, 0.034],
  [0.032, 0.16, 0.033],
];
const finger = [
  [-0.009, -0.061, 0.012, 0.054],
  [-0.017, -0.113, 0.011, 0.066],
  [-0.011, -0.155, 0.008, 0.054],
  [-0.049, -0.155, 0.009, 0.052],
  [-0.058, -0.184, 0.005, 0.04],
];
function rotateArm(h, arm, origin, axis) {
  if (axis.lengthSq() < 1e-12) return;
  const angle = axis.length();
  const motion = rot(new Quaternion().setFromAxisAngle(axis.normalize(), angle));
  motion.setPosition(origin.clone().sub(origin.clone().applyMatrix4(motion)));
  const a = arm.upper,
    b = arm.lower;
  a.solved.premultiply(motion);
  b.solved.premultiply(motion);
  a.relative(h.chest); // Lower arm and wrist have the same parent-relative pose.
  if (arm === h.right) {
    const mount = h.entry.mount;
    mount.solved.premultiply(motion);
    mount.relative(h.body);
    arm.glove?.solved.multiplyMatrices(mount.solved, arm.glove.local);
  } else arm.wrist.solved.multiplyMatrices(b.solved, arm.wrist.local);
}
// Gradient of signed distance for a small rotation about the shoulder.
// Use a rounded onset so there is no hard switch at a contact threshold.
function displace(change, origin, at, normal, reach, soft) {
  const d = normal.length();
  if (d < 1e-6 || d >= reach + soft) return;
  normal.multiplyScalar(1 / d);
  tangent.subVectors(at, origin).cross(normal);
  const m = tangent.lengthSq();
  const step = near(reach - d, soft);
  change.addScaledVector(tangent, step / (m + 0.007));
}
function hipClear(h, mount) {
  const arm = h.right,
    base = world(arm.upper.solved);
  const nearHip = h.feet.map((leg, i) => {
    const o = leg.upper.solved;
    const root = point(o, i ? -0.009 : 0.007, -0.038, -0.01);
    const dir = v(0, -1, 0).transformDirection(o);
    return { root, dir };
  });
  const original = world(mount.solved);
  if (!nearHip.some(({ root }) => original.distanceToSquared(root) < 0.88 ** 2)) return;
  let delta = 0;
  for (let iter = 0; iter < 5; iter++) {
    const d = v(),
      matrix = mount.solved;
    for (const [x, z, r] of end) {
      const p = sample.set(x, 0, z).applyMatrix4(matrix);
      for (const { root, dir } of nearHip) {
        const u = away.subVectors(p, root);
        const t = max(u.dot(dir), 0, 0.345);
        u.addScaledVector(dir, -t);
        u.add(carried(d, p, base));
        displace(d, base, p, u, 0.142 + r, 0.014);
      }
    }
    // The last bend of the guard projects beyond the cylinder of the
    // handle. Include both wings and the front seam at the waist.
    for (const x of [-0.111, 0.111]) {
      const p = point(matrix, x, 0, 0.153);
      for (const [o, r] of targets(h.pelvis.solved, buckle)) {
        const u = away.subVectors(p, o).add(carried(d, p, base));
        displace(d, base, p, u, r + 0.026, 0.017);
      }
    }
    // The near end can skim the fold of the tunic on the way in.
    // Test both sides in rib space through the same shoulder rotation.
    const adjustment = v();
    const heel = point(matrix, 0, 0, -0.175);
    const chest = world(h.left.upper.solved).lerp(base, 0.5);
    for (const x of [-0.145, 0.145]) {
      const lining = point(h.chest.solved, x, -0.191, 0.045).sub(world(h.chest.solved)).add(chest);
      const u = heel
        .clone()
        .sub(lining)
        .add(d.clone().cross(heel.clone().sub(base)));
      displace(adjustment, base, heel, u, 0.055, 0.065);
    }
    // Keep contact light as the cloth yields.
    d.addScaledVector(adjustment, 0.145 / (1 + adjustment.length() / 0.041));
    if (d.lengthSq() < 1e-9) break;
    d.clampLength(0, Math.max(0, 0.234 - delta));
    delta += d.length();
    rotateArm(h, arm, base, d);
    if (delta >= 0.234) break;
  }
}
function openClear(h, mount, carry, step) {
  const arm = h.left,
    base = world(arm.upper.solved);
  const wrist = new Matrix4().multiplyMatrices(arm.lower.solved, arm.wrist.local);
  // The fingers can reach the travelling edge well beyond the crosspiece.
  const center = world(mount.solved),
    axis = v(0, 0, 1).transformDirection(mount.solved);
  // The free hand has to clear the returning glove before the local
  // contact test starts. Carry the arm over it, then resume the track.
  if (carry) {
    const cue = h.performance.stride;
    const phase = (cue.frame - cue.start) / (cue.peak - cue.start);
    const lead = easeRange(0.06, 0.42, phase) * easeRange(0.82, 0.53, phase);
    const lean = point(wrist, -0.054, -0.149, 0.014).sub(base);
    const lift = lean.cross(v(0, 1, 0)).normalize();
    rotateArm(h, arm, base, lift.multiplyScalar(0.69 * carry * lead));
    wrist.multiplyMatrices(arm.lower.solved, arm.wrist.local);
  }
  const palm = world(wrist).sub(center);
  if (
    palm
      .clone()
      .addScaledVector(axis, -max(palm.dot(axis), -0.185, 1.16))
      .lengthSq() >
    0.351 ** 2
  )
    return;
  // The knuckle envelope includes excursion for extended fingers.
  // Reintroduce the envelope as the grouped fingers uncoil.
  const room = 0.02 * (1 - (h.departStep ?? 1));
  // The higher the crossing above the belt, the further the
  // free fingers need to travel before the next grip.
  const high = easeRange(0.05, 0.18, center.y - h.pelvis.solved.elements[13]);
  const limit = 0.228 + (0.012 + 0.056 * high) * step;
  const wings = [[0, 0.023, 0.027], ...end.slice(7)].map(([x, z, r]) => [point(mount.solved, x, 0, z), r]);
  // Include the closed gauntlet itself, even during the brief interval
  // that it is on the rear mount while its partner is already opening.
  const closed = mount.solved.clone().multiply(h.right.glove.local);
  // The support elbow can meet the leading glove, not just the prop,
  // when the hold is released before the second gather is complete.
  const returning = h.performance.stride?.token === 'CC';
  const cover = returning
    ? [...wings.slice(0, 8), [world(closed), 0.073], [point(closed, 0.032, 0.034, -0.02), 0.057]]
    : wings.slice(0, 8);
  wings.push([world(closed), 0.069], [point(closed, 0.032, 0.034, -0.02), 0.054]);
  let delta = 0;
  for (let iter = 0; iter < 4; iter++) {
    const d = v();
    wrist.multiplyMatrices(arm.lower.solved, arm.wrist.local);
    for (const [x, y, z, r] of knuckles) {
      const p = point(wrist, x, y, z);
      const u = p.clone().add(d.clone().cross(p.clone().sub(base)));
      const line = u.clone().sub(center);
      line.addScaledVector(axis, -max(line.dot(axis), 0.151, 1.16));
      displace(d, base, p, line, r + 0.054 - room, 0.02);
      for (const [a, rad] of wings) displace(d, base, p, u.clone().sub(a), r + rad - room, 0.017);
    }
    // The elbow can pass a wing well before the fingers reach it.
    for (const [p, r] of targets(arm.lower.solved, sleeveL)) {
      for (const [a, rad] of cover) {
        const u = p
          .clone()
          .sub(a)
          .add(d.clone().cross(p.clone().sub(base)));
        displace(d, base, p, u, r + rad, 0.015);
      }
    }
    if (d.lengthSq() < 1e-9) break;
    d.clampLength(0, Math.max(0, limit * (1 - 0.81 * (h.approachWeight ?? 0)) - delta));
    delta += d.length();
    rotateArm(h, arm, base, d);
    if (delta >= limit) break;
  }
  // On the light-to-heavy crossing, keep the curled fingertip
  // on the near side as the arm approaches the second grip.
  if (h.performance.ordinary && h.approachWeight) {
    wrist.multiplyMatrices(arm.lower.solved, arm.wrist.local);
    const tip = point(wrist, -0.028, -0.165, -0.04),
      up = v(0, 1, 0).transformDirection(mount.solved);
    const gap = tip.clone().sub(center);
    gap.addScaledVector(axis, -max(gap.dot(axis), 0, 0.115));
    const rise = near(0.029 - gap.dot(up), 0.003) * easeRange(0.074, 0.043, gap.length());
    const turn = tip.sub(base).cross(up);
    rotateArm(h, arm, base, turn.multiplyScalar(rise / (turn.lengthSq() + 0.002)).clampLength(0, 0.124));
  }
}
// The forearm can brush the fallen edge of the hood or the raised belt
// even when the bones and the prop are both clear. The volume samples
// below are in the material frames of the actual hood, belt and sleeves.
const lining = [
  [-0.055, -0.095, -0.235, 0.056],
  [0.04, -0.095, -0.229, 0.052],
  [-0.123, -0.063, -0.154, 0.07],
];
const ribbon = [
  [-0.071, 0.154, 0.093, 0.022],
  [-0.025, 0.146, 0.131, 0.027],
  [0.021, 0.146, 0.135, 0.03],
  [0.057, 0.149, 0.125, 0.026],
  [0.1, 0.16, 0.092, 0.031],
];
const buckle = [
  [-0.059, 0.149, 0.104, 0.027],
  [-0.015, 0.146, 0.13, 0.029],
  [0.046, 0.145, 0.125, 0.028],
  [0.094, 0.154, 0.1, 0.027],
];
const knuckles = [
  ...finger,
  [-0.059, -0.1, 0.049, 0.036],
  [-0.06, -0.178, 0.039, 0.038],
  [-0.051, -0.123, 0.037, 0.043],
  [-0.056, -0.157, 0.031, 0.043],
];
const sleeveR = [
  [0, -0.026, -0.018, 0.083],
  [-0.021, -0.081, -0.015, 0.071],
  [-0.043, -0.141, -0.011, 0.064],
  [-0.055, -0.191, -0.008, 0.052],
];
const sleeveL = [
  [-0.004, -0.055, -0.005, 0.075],
  [-0.007, -0.115, 0.001, 0.072],
  [-0.01, -0.176, 0.003, 0.063],
  [-0.008, -0.226, 0.004, 0.056],
];
const targets = (matrix, balls) => balls.map(([x, y, z, r]) => [point(matrix, x, y, z), r]);
// A rigid turn about the line joining the shoulder sockets preserves
// both arm lengths, both elbows and the grip. The stock cleave can
// otherwise carry both gauntlets through the advancing knee pad.
function raiseHold(h) {
  const r = h.right,
    l = h.left,
    m = h.entry.mount;
  const base = world(r.upper.solved),
    leg = h.feet.find((j) => j.left);
  const knee = world(leg.lower.solved),
    center = world(m.solved);

  const axis = base.clone().sub(world(l.upper.solved)).normalize();
  const lowest = Math.min(center.distanceTo(knee), point(m.solved, 0, 0, -0.123).distanceTo(knee));
  const bias = center.clone().sub(base).cross(center.clone().sub(knee)).dot(axis);
  let lift = near(0.204 - lowest, 0.112) * 3.23 * easeRange(-0.018, 0.019, bias);
  // In the low return after a charged follow-up, the wide tip of the
  // crosspiece and its leading edge pass the upper shin before the hilt.
  // Minimise the distance to the whole moving arc about the shoulder line.
  if (h.performance.stride?.token === 'CC') {
    const samples = [
      [-0.114, 0.151, 0.159],
      [-0.06, 0.158, 0.158],
      [0.114, 0.151, 0.159],
      [0.06, 0.158, 0.158],
      [0, 0.15, 0.193],
      [0, 0.21, 0.194],
      [0, 0.275, 0.19],
      [0, 0.34, 0.182],
      [0, 0.41, 0.177],
      [0, 0.49, 0.175],
      [0, 0.58, 0.173],
    ];
    for (const [x, z, r] of samples) {
      const link = point(m.solved, x, 0, z).sub(base).applyAxisAngle(axis, lift);
      const d = link.clone().add(base).sub(knee);
      const thigh = world(leg.upper.solved).sub(knee);
      d.addScaledVector(thigh, -max(d.dot(thigh) / thigh.lengthSq(), 0, 0.957));
      const speed = axis.clone().cross(link);
      const mag = d.length();
      const approach = speed.dot(d) / Math.max(0.015, mag);
      if (approach > 0.022 && mag < r + 0.043)
        lift = Math.min(
          0.33,
          lift + (near(r - mag, 0.043) * easeRange(0.022, 0.12, approach)) / Math.max(0.224, approach)
        );
    }
  }
  // Both wrists stay docked as the off hand passes the side of the hood.
  const hood = point(h.head.solved, 0, 0.08, 0.03);
  const cuff = point(m.solved.clone().multiply(h.pair.hand.local), 0.051, 0.079, -0.013);
  const away = cuff.clone().sub(hood);
  const approach = axis.clone().cross(cuff.clone().sub(base)).dot(away) / Math.max(0.021, away.length());
  if (approach < -0.06 && away.length() < 0.251)
    lift -= Math.min(0.14, near(0.208 - away.length(), 0.036) / -approach) * easeRange(-0.06, -0.14, approach);
  if (Math.abs(lift) <= 0.0001) return;
  rotateArm(h, r, base, axis.clone().multiplyScalar(lift));
  rotateArm(h, l, base, axis.clone().multiplyScalar(lift));
}
function easeRange(a, b, d) {
  const t = max((d - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function swivel(h, arm, base, step) {
  const rim = point(arm.lower.solved, -0.060243, -0.215106, -0.007788);
  const axis = rim.clone().sub(base).normalize();
  const reach = world(arm.lower.solved).sub(base);
  const tang = axis.clone().cross(reach);
  const delta = step.clone().cross(reach);
  const a = max(delta.dot(tang) / (tang.lengthSq() + 0.002), -0.208, 0.208);
  const motion = rot(new Quaternion().setFromAxisAngle(axis, a));
  motion.setPosition(base.clone().sub(base.clone().applyMatrix4(motion)));
  arm.upper.solved.premultiply(motion);
  arm.lower.solved.premultiply(motion);
  arm.upper.relative(h.chest);
  const remaining = delta.addScaledVector(tang, -a);
  const turn = reach
    .clone()
    .cross(remaining)
    .multiplyScalar(1 / (reach.lengthSq() + 0.002));
  rotateArm(h, arm, base, turn);
}
// Leave room for the support cuff between the belt and fingers while
// gathering a held input. Move the load-bearing arm before fitting the
// second glove, so both hands arrive from the forward side of the belt.
export function gatherRoom(h, p) {
  const pending = p.state === 'attack' && p.atk?.pending && p.atk.def?.name === 'piercingGale';
  if (!pending && p.state !== 'charge') return;
  const m = h.entry.mount,
    base = world(h.right.upper.solved);
  const inv = new Matrix4().copy(h.pelvis.solved).invert();
  const grab = world(m.solved).applyMatrix4(inv);
  const u = pending ? easeRange(0.01, 0.072, p.stateT) : 1;
  const factor = u * easeRange(0.355, 0.207, Math.abs(grab.x)) * easeRange(0.408, 0.197, grab.y);
  const force = factor * near(0.342 - grab.z, 0.047);
  if (force < 0.0001) return;
  const axis = v(-1, 0, 0).transformDirection(h.pelvis.solved);
  const angle = Math.min(0.268, force / 0.462);
  rotateArm(h, h.right, base, axis.multiplyScalar(angle));
}
function sleeves(h, arm, early = 0, dt = 0) {
  const right = arm === h.right;
  const balls = targets(h.pelvis.solved, ribbon);
  if (right) {
    balls.push(...targets(h.head.solved, lining));
    // Include the front of the high tunic where it meets the lower sleeve.
    if (!h.performance.stride) {
      const collar = world(h.left.upper.solved).lerp(world(h.right.upper.solved), 0.5);
      const arc = point(h.chest.solved, 0, -0.046, 0.064).sub(world(h.chest.solved));
      balls.push([collar.add(arc), 0.079]);
    }
  }
  const base = world(arm.upper.solved);
  const foot = [];
  // The free sleeve over the trailing hip can graze its fabric while
  // returning to walk. Include the upper thigh as the knee rotates.
  if (right && h.performance.tail && h.performance.game.player.state === 'run') {
    const leg = h.feet.find((x) => !x.left);
    foot.push([point(leg.upper.solved, 0, -0.018, -0.008), 0.15], [point(leg.upper.solved, 0, -0.34, -0.008), 0.135]);
  }
  // During a travelling overhead return the forward thigh can pass
  // directly under the outer sleeve before the knee straightens.
  const turn = right && h.performance.stride?.token;
  const sweep = turn === 'RH' || turn === 'CC';
  if (sweep) {
    const leg = h.feet.find((x) => Boolean(x.left) === (turn === 'CC'));
    const radius = turn === 'CC' ? 0.128 : 0.122;
    foot.push(
      [point(leg.upper.solved, 0, -0.032, -0.006), radius],
      [point(leg.upper.solved, 0, -0.37, -0.006), radius + 0.007]
    );
  }
  if (right && h.graph.inversion) {
    const a = h.feet.find((x) => !x.left);
    foot.push([world(a.lower.solved), 0.149], [world(a.upper.solved), 0.145]);
  }
  if (!right) {
    const a = h.feet.find((x) => x.left);
    const b = h.feet.find((x) => !x.left);
    // If the player breaks a sprint and starts moving again before the
    // deceleration step settles, the sleeve and rising knee can be in
    // the same half of the original walk cycle. Anticipate that pass
    // on the outside. At closest approach a contact normal alone can
    // flip from forward to backward in a single draw.
    if (h.performance.contacts?.[0]?.depart) {
      const mid = point(arm.lower.solved.clone().multiply(arm.wrist.local), -0.027, -0.131, 0.008);
      const knee = world(a.lower.solved);
      const proximity = easeRange(0.545, 0.11, mid.distanceTo(knee));
      const reach = easeRange(0.343, 0.082, mid.x - knee.x);
      rotateArm(h, arm, base, v(-0.056, 0, 0.351).multiplyScalar(proximity * reach));
    }
    // When the palm turns into a raised knee, direct the entire free arm
    // over it. Near the middle the contact normal alone is ambiguous.
    if (h.performance.stride?.token === 'Roll') {
      const mid = point(arm.lower.solved.clone().multiply(arm.wrist.local), -0.04, -0.16, 0.03);
      const k = world(a.lower.solved);
      const d = k.distanceTo(mid);
      const ahead = easeRange(0.3, 0.073, d) * easeRange(0.24, 0.45, base.y - k.y);
      rotateArm(h, arm, base, v(-0.371, 0, 0.228).multiplyScalar(ahead));
    }
    foot.push([world(b.lower.solved), 0.136], [point(b.lower.solved, 0, -0.05, 0), 0.128]);
    foot.push([world(a.lower.solved), 0.141], [point(a.lower.solved, 0, -0.038, 0), 0.131]);
    for (const [src, t, r] of [
      [a.upper, -0.025, 0.135],
      [a.upper, -0.394, 0.129],
      [a.lower, -0.026, 0.126],
      [a.lower, -0.22, 0.12],
    ]) {
      foot.push([point(src.solved, 0, t, src === a.upper ? -0.013 : -0.028), r]);
    }
  }
  let total = 0;
  const limit = sweep ? 0.293 : right ? 0.151 : foot.length && h.performance.stride?.token === 'Roll' ? 0.455 : 0.249;
  const free = arm.wrist,
    pass = right ? sleeveR : sleeveL;
  // `?runFlow=a`: twice a stride the free hand passes the coat, and the push
  // that clears it came and went within two frames. At a run it is carried
  // over and let go slowly, so the hand passes a little further out instead.
  const RF = right ? null : runFlow();
  const calm = RF?.sleeve && !h.performance.stride && (h.performance.game.player.state === 'run' || h.performance.game.player.state === 'idle');
  const push = calm ? (h.performance.sleevePush ??= v()) : null;
  if (push) {
    push.multiplyScalar(Math.exp(-dt * RF.sleeve));
    if (push.lengthSq() > 1e-8) rotateArm(h, arm, base, sample.copy(push));
  } else if (!right) h.performance.sleevePush = null;
  for (let j = 0; j < 4; j++) {
    const delta = v(),
      elbow = arm.lower.solved;
    const scan = (m, samples, belt) => {
      for (const [x, y, z, r] of samples) {
        const p = sample.set(x, y, z).applyMatrix4(m);

        if (belt)
          for (const [o, w] of balls) {
            const d = away.subVectors(p, o).add(carried(delta, p, base));
            displace(delta, base, p, d, r + w, 0.017);
          }
        for (let i = 0; i < foot.length; i += 2) {
          const [a, w] = foot[i],
            axis = limb.subVectors(foot[i + 1][0], a);
          const u = away.subVectors(p, a).add(carried(delta, p, base));
          u.addScaledVector(axis, -max(u.dot(axis) / axis.lengthSq(), 0, 1));
          // On an early release the elbow passes directly above the bent
          // knee. A radial push can reverse sides there. Keep its distance
          // and turn up and out, leaving space under the free sleeve.
          if (early && u.y > 0) {
            const d = u.length();
            u.lerp(lifted.set(0.92 * d, d, 0), 0.87 * early * easeRange(0, 0.104, u.y)).setLength(d);
          }
          displace(delta, base, p, u, r + w, 0.018);
        }
      }
    };
    scan(elbow, pass, true);
    if (!right) scan(free.solved.multiplyMatrices(elbow, free.local), knuckles, false);
    if (delta.lengthSq() < 1e-10) break;
    delta.clampLength(0, Math.max(0, limit - total));
    total += delta.length();
    push?.add(delta).clampLength(0, limit);
    if (right && !h.graph.inversion) swivel(h, arm, base, delta);
    else rotateArm(h, arm, base, delta);
    if (total >= limit) break;
  }
}
// The body sinks during a travelling recovery, and a different sole
// can become the support after the initial retarget. Check the final
// mounted length in the same space as the fitted boots. Turn the arm,
// glove and mounted prop as one. The limiter has a soft margin but no
// frame history, so it cannot hold the pose up as it leaves the ground.
function groundRoom(h) {
  if (!h.performance.stride || h.graph.inversion) return;
  const tip = point(h.entry.mount.solved, 0, 0, DIM.drawnTip);
  const rise = near(0.013 - tip.y - (h.graph.bodyLift || 0), 0.028);
  if (rise < 0.000001) return;
  const pivot = world(h.right.upper.solved),
    arm = tip.sub(pivot);
  const lever = Math.hypot(arm.x, arm.z);
  const up = v(-arm.z, 0, arm.x);
  if (lever < 0.0001) return;
  const d = arm.length();
  const angle = Math.asin(max((arm.y + rise) / d, -1, 1)) - Math.atan2(arm.y, lever);
  // With an interrupted recovery and an immediate re-entry the
  // endpoint can be substantially lower than in either full take.
  // Use enough of the measured lift for the whole sweep to clear.
  rotateArm(h, h.right, pivot, up.multiplyScalar(Math.min(0.29, angle) / lever));
}
// A shortened hold can send the outside of the return across the
// pad of the advancing leg. Measure the complete visible segment in
// the current knee frame. Swing the whole forearm assembly over it.
function coverKnee(h, carry) {
  const cue = h.performance.stride;
  if (!carry && (cue?.token !== 'C' || cue.stage !== 'strike' || cue.study || false)) return;
  const a = h.right,
    pivot = world(a.upper.solved),
    hip = h.feet.find((f) => (carry ? f.left : !f.left));
  const knee = world(hip.lower.solved);
  const m = h.entry.mount.solved,
    start = world(m);
  const line = v(0, 0, 1).transformDirection(m);
  if (line.y > -0.02) return;
  let best = 0,
    normal = v();
  for (const t of [0, 0.12, 0.24, 0.36, 0.48, 0.6]) {
    const pad = knee.clone().lerp(world(hip.upper.solved), t);
    const delta = pad.clone().sub(start);
    const flat = (delta.x * line.x + delta.z * line.z) / Math.max(0.05, line.x * line.x + line.z * line.z);
    const nearPoint = start.clone().addScaledVector(line, max(flat, 0.084, DIM.drawnTip));
    const d = nearPoint.clone().sub(pad);
    const horizontal = Math.hypot(d.x, d.z);
    const gap = near(0.187 - d.y, 0.044) * easeRange(0.272, 0.047, horizontal) * easeRange(-0.02, -0.167, line.y);
    const arm = nearPoint.sub(pivot).setY(0);
    const speed = arm.length();
    const angle = Math.min(0.395, gap / Math.max(0.25, speed));
    if (angle > best) {
      best = angle;
      normal.set(-arm.z, 0, arm.x).normalize();
    }
  }
  if (best > 0) rotateArm(h, a, pivot, normal.multiplyScalar(carry ? best * 0.23 * carry : best));
}
// The trailing elbow opens into a heavy
// after a running step. Carry the full assembly around the leading
// thigh, measuring in body space after both feet have settled.
function crossLoad(h, step) {
  if (!step) return;
  const m = h.entry.mount.solved,
    dir = v(0, 0, 1).transformDirection(m);
  if (dir.y >= -0.12) return;
  const arm = h.right,
    pivot = world(arm.upper.solved),
    origin = world(m);
  const leg = h.feet.find((f) => f.left),
    knee = world(leg.lower.solved);
  const to = world(leg.upper.solved),
    low = world(leg.foot.solved);
  const normal = v();
  let best = 0;
  const load = step
    ? easeRange(-0.12, -0.35, dir.y) * easeRange(0.1, 0.42, dir.x) * step
    : easeRange(-0.12, -0.52, dir.y);
  for (const fraction of [-0.32, -0.16, 0, 0.14, 0.28, 0.42, 0.55]) {
    const pad = knee.clone().lerp(fraction < 0 ? low : to, Math.abs(fraction));
    const t = max(pad.clone().sub(origin).dot(dir), 0.18, DIM.drawnTip);
    const along = origin.clone().addScaledVector(dir, t),
      diff = along.clone().sub(pad);
    const gap =
      near(0.191 - diff.z, 0.063) *
      easeRange(0.36, 0.064, Math.hypot(diff.x, diff.y)) *
      easeRange(-0.326, -0.075, diff.z) *
      load;
    const d = along.sub(pivot);
    const angle = Math.min(step ? 0.425 : 0.253, gap / Math.max(0.26, Math.hypot(d.x, d.y)));
    if (angle > best) {
      best = angle;
      normal.set(d.y, -d.x, 0).normalize();
    }
  }
  if (best > 0) rotateArm(h, arm, pivot, normal.multiplyScalar(best));
  // As the arm passes back along the waist, the outer wing can still
  // catch the hip. Sample both ends on the transformed mount.
  if (step && dir.x > 0.02) {
    const center = point(h.pelvis.solved, 0, 0.106, 0),
      link = world(m);
    const axis = v(0, 0, 1).transformDirection(m);
    link.addScaledVector(axis, max(center.clone().sub(link).dot(axis), 0.15, DIM.drawnTip));
    const arc = v();
    displace(arc, pivot, link, link.clone().sub(center), 0.245, 0.035);
    for (const x of [-0.11, 0.11]) {
      const wing = point(m, x, 0, 0.153),
        d = wing.clone().sub(center);
      d.add(arc.clone().cross(wing.clone().sub(pivot)));
      displace(arc, pivot, wing, d, 0.21, 0.034);
    }
    const press = easeRange(-0.12, -0.25, dir.y) * step * easeRange(0.02, 0.24, dir.x);
    rotateArm(h, arm, pivot, arc.clampLength(0, 0.425).multiplyScalar(press));
  }
}
export function clearance(h, dt = 0) {
  if (!h.right.glove) return;
  if (h.pair.hand?.node.visible) return raiseHold(h);
  // A short second charge compresses up to 35 source ticks into the
  // strike. Hit pause can leave the incoming pose even further back.
  // Remember that excess once, before the entry blend expires.
  const { stride: cue, cross } = h.performance;
  const early =
    cue?.token === 'CC' && cue.stage === 'strike' && !cue.atk?.pending && !cue.study
      ? easeRange(18, 32, cue.peak - cue.start)
      : 0;
  // If one long update already consumed the lift, a second rise
  // would bring the palm back through the crossing.
  if (early && cue.carryUp == null) {
    const spent = cross ? cross.lead / cross.span : 1;
    const lag = cue.start - (cross?.old?.frame ?? cue.start);
    cue.carryUp = early * easeRange(35, 40, lag) * easeRange(0.45, 0.24, spent);
  }
  const carry = early ? cue.carryUp : 0;
  sleeves(h, h.right, early);
  sleeves(h, h.left, 0, dt);
  hipClear(h, h.entry.mount);
  coverKnee(h, carry);
  // A strafe can finish the charged chain before the next button press.
  // Ease out through the opening of the new heavy, leaving CC alone.
  const step = cue?.token === 'H' && cue.stage === 'strike' && !cue.study ? easeRange(8, 6, cue.age) : 0;
  crossLoad(h, step);
  groundRoom(h);
  openClear(h, h.entry.mount, carry, step);
}
