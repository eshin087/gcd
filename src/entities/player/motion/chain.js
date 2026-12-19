import { Quaternion, Vector3, Matrix4 } from 'three';
import { ease } from './phrases.js';

// Fit only the final drawn bones. No values feed back into the reach,
// regrip or pole history used for the next simulation step.
const v = () => new Vector3();
const base = v(),
  elbow = v(),
  end = v(),
  axis = v(),
  pole = v();
const source = v(),
  target = v(),
  anchor = v(),
  seam = v(),
  normal = v();
const q = new Quaternion(),
  local = new Matrix4(),
  hand = new Matrix4(),
  turn = new Matrix4();

function follow(frame, a, b, c, d) {
  source.subVectors(b, a).normalize();
  target.subVectors(d, c).normalize();
  turn.makeRotationFromQuaternion(q.setFromUnitVectors(source, target));
  frame.solved.premultiply(turn).setPosition(c);
}

export function fitChain(h, p, engaged) {
  const a = p.atk,
    clip = p.anim.atkAnim?.clip,
    arm = h.right,
    socket = h.rig.sword.userData.gripAnchor;
  if (!a || !arm.glove || !socket || (a.rip && !a.rip.db) || a.exec || p.anim.toss?.eff) return;
  const t = a.t,
    name = a.def.name;
  let poleTurn = 0,
    draw = 0,
    twist = 0,
    wrist = 0,
    rim = 0,
    roll = 0;
  if (p.state === 'attack' && name === 'risingCut' && clip === 'flatBackhand' && a.def.windup === 0.09) {
    // Open before the backhand crosses the chest.
    // The authored shoulder turn accelerates here. Lead with the elbow
    // so the two rotations do not peak together as the wrist crosses.
    const u = Math.max(0, Math.min(1, t / 0.067));
    const w = u * (1.38 - 0.38 * u) * ease((0.1165 - t) / 0.046);
    poleTurn = -1.39 * w;
    twist = 1.3 * ease((t - 0.029) / 0.038) * ease((0.1165 - t) / 0.034);
    wrist = 0.5 * w;
    draw = 0.015 * w;
  } else if (p.state === 'attack' && name === 'slam' && clip === 'heavyCrush') {
    // Unload across the fast change of direction. Do not add to
    // the elbow's travel as the second palm changes direction.
    const w = ease((t - 0.1) / 0.12) * ease((0.82 - t) / 0.12) * (ease((0.37 - t) / 0.045) + ease((t - 0.388) / 0.045));
    const swing = ease((t - 0.177) / 0.11) * ease((0.37 - t) / 0.071);
    const settle = ease((t - 0.381) / 0.055) * w;
    poleTurn = -0.64 * swing;
    twist = 0.24 * swing + 0.38 * settle;
    wrist = 0.46 * w;
    rim = 0.52 * swing + 0.14 * w + 0.35 * settle;
  } else if (
    p.state === 'attack' &&
    a.rip?.db &&
    name === 'db:risingCut' &&
    a.def.windup === 0.2 &&
    clip === 'fallingBackhand'
  ) {
    const w =
      ease((t - 0.161) / 0.057) * ease((0.257 - t) / 0.036) * ease((0.83 - (arm.goal.y - arm.mid.y) / 0.27) / 0.37);
    poleTurn = 0.29 * w;
    twist = -0.15 * w;
    wrist = 0.46 * w;
    rim = 0.46 * w;
  } else if (p.state === 'heavy' && a.rip?.db && name === 'db:thrust' && a.def.windup === 0.34 && !engaged) {
    const w = ease((t - 0.613) / 0.057) * ease((0.728 - t) / 0.057);
    twist = -0.255 * w;
    poleTurn = -0.06 * w;
    roll = 0.074 * w;
    wrist = 0.9 * w;
    rim = 0.59 * w;
  }
  if (!poleTurn && !wrist && !rim) return;
  const { start, mid, goal, upper, lower, glove, fill } = arm;
  base.copy(start);
  axis.subVectors(goal, start).normalize();
  base.addScaledVector(axis, -draw);
  end.copy(goal);

  // Use the rotated palm mount and the sleeve inlet. A fixed hand origin
  // alone misses the socket when the glove rotates about the grip.
  if (wrist || rim) {
    local.copy(glove.node.matrix).invert().multiply(glove.local);
    if (roll) local.multiply(turn.makeRotationZ(roll));
    hand.multiplyMatrices(glove.source, local);
    anchor.copy(socket).applyMatrix4(hand).sub(goal);
    normal.copy(fill.dA).transformDirection(lower.solved);
    source.copy(fill.cA).applyMatrix4(lower.solved);
    seam.copy(fill.cB).applyMatrix4(hand).sub(source).addScaledVector(normal, -0.013);
    anchor.multiplyScalar(wrist).addScaledVector(seam, rim).clampLength(0, 0.04);
    end.add(anchor);
  }
  axis.subVectors(end, base);
  const d = axis.length();
  if (d >= arm.span - 0.001 || d < 0.08) return;
  axis.divideScalar(d);
  const along = (d * d + arm.a * arm.a - arm.b * arm.b) / (2 * d);
  pole.subVectors(mid, base);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize().applyAxisAngle(axis, poleTurn);
  const reach = arm.a * arm.a - along * along;
  if (!(reach > 0) || pole.lengthSq() < 0.5) return;
  if (roll) glove.local.multiply(turn.makeRotationZ(roll));
  elbow.copy(base).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(reach));
  follow(upper, start, mid, base, elbow);
  follow(lower, mid, goal, elbow, end);
  if (twist) lower.solved.multiply(turn.makeRotationY(twist));
  upper.relative(h.chest);
  lower.relative(upper);
}
