// Operate only on the temporary draw graph.
// ActionPose supplies the clip clock, including the game's hit pause.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { ease, bell } from './phrases.js';

const D = Math.PI / 180;
const v = (...xyz) => new Vector3(...xyz);
const at = (part) => v().setFromMatrixPosition(part.solved);
const minus = (a, b) => v().subVectors(a, b);
const rotation = (yaw, pitch, bank) => new Quaternion().setFromEuler(new Euler(pitch * D, yaw * D, bank * D, 'YXZ'));

// The regular pose has already solved the feet. Preserve the complete
// ankle frames, including the toe/heel attitude, and the leg solver's
// history. Transport the existing bend plane to the new hip-ankle line.
function bend(leg, pelvis, turn) {
  const { upper, lower, foot, a, b } = leg;
  const start = at(upper),
    mid = at(lower),
    end = at(foot);
  const hip = start.clone().applyMatrix4(turn);
  const old = minus(end, start).normalize();
  const axis = minus(end, hip),
    d = axis.length();
  axis.normalize();
  const pole = leg.pole
    .clone()
    .applyQuaternion(new Quaternion().setFromUnitVectors(old, axis))
    .projectOnPlane(axis)
    .normalize();
  const along = (d * d + a * a - b * b) / (2 * d);
  const knee = hip
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  function aim(frame, parent, point, prior, next) {
    const change = new Quaternion().setFromUnitVectors(prior.normalize(), next.normalize());
    frame.solved.premultiply(new Matrix4().makeRotationFromQuaternion(change)).setPosition(point);
    frame.relative(parent);
  }
  aim(upper, pelvis, hip, minus(mid, start), minus(knee, hip));
  aim(lower, upper, knee, minus(end, mid), minus(end, knee));
  foot.relative(lower);
}

// Load and catch on opposite sides. Ease out the weight shift if a boot
// is already at its reach limit. Never slide it to obtain a larger lean.
function transfer(h, shift, yaw) {
  const { body, pelvis, spine, chest, feet } = h;
  const pivot = at(pelvis);
  const turn = new Matrix4();
  const fit = (u) => {
    turn.makeRotationY(yaw * D * u);
    turn.setPosition(minus(pivot, pivot.clone().applyMatrix4(turn)).addScaledVector(shift, u));
    return feet.every((leg) => {
      const d = at(leg.upper).applyMatrix4(turn).distanceTo(at(leg.foot));
      return d <= leg.a + leg.b && d > Math.abs(leg.a - leg.b) + 0.0001;
    });
  };
  if (!fit(1)) {
    let low = 0,
      high = 1;
    for (let i = 0; i < 10; i++) {
      const m = (low + high) / 2;
      if (fit(m)) low = m;
      else high = m;
    }
    if (!low) return;
    fit(low);
  }
  pelvis.solved.premultiply(turn);
  pelvis.relative(body);
  spine.solved.premultiply(turn);
  spine.relative(pelvis);
  // The rib orientation is independent of the rolling pelvis.
  chest.solved.setPosition(at(chest).applyMatrix4(turn));
  chest.relative(spine);
  for (const leg of feet) bend(leg, pelvis, turn);
}

export function loadWeight(h, key, t, facing) {
  if (key === 'heavyThrustGrip') {
    const coil = bell(t, 0, 148, 253);
    const press = ease((t - 159) / 137) * ease((662 - t) / 258);
    const settle = ease((t - 220) / 105) * ease((730 - t) / 321);
    transfer(
      h,
      v(-0.033 * coil + 0.032 * press, -0.038 * coil - 0.065 * settle, -0.068 * coil + 0.085 * press),
      11 * coil - 14 * press
    );
    return;
  }
  if (key !== 'drawCut') return;
  // Preserve the original fist, free hand and sweep. Load through the
  // pelvis while counter-turning the neck for the delayed shoulder.
  const load = bell(t, 0, 64, 134),
    drive = bell(t, 64, 166, 313);
  const catchStep = ease((t - 133) / 111) * ease((464 - t) / 162);
  const release = bell(t, 270, 345, 465);
  transfer(
    h,
    v(
      -0.049 * load + 0.038 * drive + 0.015 * catchStep,
      -0.041 * load - 0.023 * drive - 0.052 * catchStep,
      -0.018 * load + 0.044 * drive + 0.018 * catchStep
    ),
    -9 * load + 12 * drive + 5 * catchStep
  );
  const wind = bell(t, 0, 78, 146),
    follow = ease((t - 101) / 121) * ease((454 - t) / 107);
  const turn = rotation(-5 * wind + 7 * follow, -5 * wind + 5 * follow - 4 * release, -5 * wind + 5 * follow);
  facing.multiply(turn);
  const origin = at(h.chest);
  h.chest.solved.makeRotationFromQuaternion(facing).setPosition(origin);
  h.chest.relative(h.spine);
  const neck = new Quaternion().setFromRotationMatrix(h.head.local).normalize();
  const counter = new Quaternion().slerp(turn.invert(), 0.74);
  h.head.local.compose(h.head.node.position, neck.premultiply(counter), h.head.node.scale);
}
