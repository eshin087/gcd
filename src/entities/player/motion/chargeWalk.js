// Brace the advance under the held sword, in the
// actor's *floor* frame. The render shear is applied only after the leg fit.
import { Vector3, Matrix4, Quaternion } from 'three';
import { since } from '../refine.js';

const v = (...a) => new Vector3(...a),
  q = () => new Quaternion(),
  mat = () => new Matrix4();
const Y = v(0, 1, 0),
  X = v(1, 0, 0),
  DEG = Math.PI / 180;
const pos = (o) => v().setFromMatrixPosition(o.solved);
const rot = (o) => q().setFromRotationMatrix(o.solved).normalize();
const yaw = (m) => Math.atan2(m.elements[8], m.elements[10]);
// (`?lockRun=a`: a boot kicked up behind him in the run points past straight
// down, and its toe back the other way. Its side still tells where it is going)
const heading = (m, kicked) => (kicked ? Math.atan2(-m.elements[2], m.elements[0]) : yaw(m));
const cap = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => cap(t) ** 2 * (3 - 2 * cap(t)),
  arch = (t) => Math.sin(Math.PI * cap(t)) ** 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const plane = (x, m) => x.clone().setY(0).applyMatrix4(m);
const toward = (a, b, u) => a + wrap(b - a) * u;
const smooth = (s, t, dt, r) => s + (t - s) * (1 - Math.exp(-dt * r));

// These two bearing points of the actual Tripo sole differ by about 2mm.
// Level both pads on the bearing leg. Toe roll belongs to the unloaded foot.
const FLAT = -0.018;
function rest(sole, orientation) {
  const e = orientation.elements;
  let bottom = 0;
  if (!sole?.length) return 0.067;
  for (let k = 0; k < sole.length; k += 3)
    bottom = Math.min(bottom, e[1] * sole[k] + e[5] * sole[k + 1] + e[9] * sole[k + 2]);
  return -bottom;
}
function bone(target, parent, upper, lower, hinge) {
  const y = upper.clone().sub(lower).normalize(),
    z = hinge.clone().cross(y).normalize();
  target.solved.makeBasis(y.clone().cross(z), y, z).setPosition(upper);
  target.relative(parent);
}
function solve(h, p, j, mark, load, support, bend = load) {
  const leg = h.feet[j],
    { upper, lower, foot, a, b } = leg;
  const pelvis = pos(upper),
    end = pos(foot),
    side = j ? -1 : 1;
  const local = plane(mark.at, h.graph.inverse);
  const r = wrap(mark.face - yaw(h.rig.root.matrixWorld));
  const turn = q().setFromAxisAngle(Y, r).multiply(q().setFromAxisAngle(X, mark.pitch));
  const basis = mat().makeRotationFromQuaternion(rot(foot).slerp(turn, load));
  const floor = rest(p.anim.tripoFeet?.soles[leg.left ? 1 : 0] ?? leg.skin, basis) - h.graph.bodyLift;
  local.y = floor + mark.height;
  const height = end.y + (local.y - end.y) * support;
  end.lerp(local, load);
  end.y = Math.max(floor, height);
  const d = end.clone().sub(pelvis),
    length = a + b - 0.003;
  d.y = cap(d.y, -length, length);
  // Prefer keeping the whole sole seated to overextending the shin.
  const reach = Math.sqrt(Math.max(0, length * length - d.y * d.y));
  const span = Math.hypot(d.x, d.z);
  if (span > reach && span > 1e-6) {
    d.x *= reach / span;
    d.z *= reach / span;
  }
  const l = d.length();
  if (l < 0.04) return;
  end.copy(pelvis).add(d);
  const axis = d.normalize(),
    across = X.clone().transformDirection(basis);
  const toe = axis.clone().cross(across).normalize();
  // The knee follows the second toe with a small share of pelvic rotation.
  // Blend the original pole as a signed angle, including through release.
  const hip = yaw(h.pelvis.solved);
  toe.applyAxisAngle(axis, -side * 0.04 - 0.24 * cap(wrap(hip - r), -0.72, 0.72));
  const prev = pos(lower).sub(pelvis).projectOnPlane(axis);
  if (bend < 1 && prev.lengthSq() > 0.00001) {
    prev.normalize();
    toe.applyAxisAngle(axis, (1 - bend) * Math.atan2(toe.clone().cross(prev).dot(axis), toe.dot(prev)));
  }
  const hinge = toe.clone().cross(axis).normalize();
  const along = (a * a - b * b + l * l) / (2 * l);
  const knee = pelvis
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(toe, Math.sqrt(Math.max(0, a * a - along * along)));
  bone(upper, h.pelvis, pelvis, knee, hinge);
  bone(lower, upper, knee, end, hinge);
  foot.solved.copy(basis.setPosition(end));
  foot.relative(lower);
}
// The earlier performance owns the entire upper action. Rotate the belt
// around its own pivot and distribute the counterturn through the waist.
// Recompute the rib cage's local matrix, leaving its world goal and the
// sword, shoulders and head untouched. No root shift or change of height.
function adjust(h, s, weight, release, dt) {
  const hip = yaw(h.pelvis.solved),
    chest = yaw(h.chest.solved);
  const side = s.sign,
    loaded = wrap(chest - hip) * side;
  // Allow the belt to open toward the new footprint. As the old coil deepens
  // the allowance narrows, keeping the lower back from taking the whole load.
  const allowance = cap(54 - loaded / DEG, 0, side < 0 ? 21 : 12);
  const amount = -side * (allowance - 1.6) * ease(s.activity) + s.swing * 2.65 + cap(s.velocity.x, -1.4, 1.4) * 1.8;
  if (!release) s.bias = smooth(s.bias || 0, amount * DEG, dt, 39);
  const offset = (s.bias || 0) * weight * (1 - ease(release / 0.095));
  if (Math.abs(offset) < 1e-7) return;
  const hips = pos(h.pelvis),
    turn = mat().makeRotationY(offset);
  turn.setPosition(hips.clone().sub(hips.clone().applyMatrix4(turn)));
  for (const n of [h.pelvis, h.feet[0].upper, h.feet[1].upper]) n.solved.premultiply(turn);
  const waist = mat().makeRotationY(0.48 * offset),
    joint = pos(h.spine);
  waist.setPosition(joint.clone().sub(joint.clone().applyMatrix4(waist)));
  h.spine.solved.premultiply(waist);
  h.pelvis.relative(h.body);
  h.spine.relative(h.pelvis);
  h.chest.relative(h.spine);
}
function stance(s, i) {
  const side = i ? -1 : 1,
    depth = -s.sign * side;
  return v(side * (0.262 + 0.03 * Math.abs(s.velocity.x) - 0.063 * s.activity), 0, depth * (0.188 - 0.09 * s.activity));
}
function aim(s, i, angle) {
  const left = i ? -1 : 1;
  // Never swivel a loaded sole to match the idle facing. A change of toe
  // heading travels with the free boot and stops when that boot bears weight.
  const loaded = s.sign < 0 ? -61 + 16 * s.activity + left * 20 : 42 - 9 * s.activity + left * 25;
  return angle + DEG * (loaded + cap(s.velocity.x, -1.4, 1.4) * 4.7);
}
function ground(h, s, dt, moving) {
  const root = h.rig.root.matrixWorld,
    inv = h.graph.inverse,
    angle = yaw(root);
  const rate = cap(s.velocity.length(), 0, 2.4),
    lateral = Math.abs(s.velocity.x);
  const tempo = 2.75 + rate * 0.63 + lateral * 0.36;
  const advance = Math.min(0.28, 0.5 / tempo);
  const current = s.feet.map((f) => plane(f.at, inv));
  const homes = [stance(s, 0), stance(s, 1)];
  const radius = current.map((m, i) => m.distanceTo(homes[i]));
  if (!s.step) {
    const needsMove =
      moving ||
      Math.max(...radius) > 0.118 ||
      (s.moved && s.feet.some((f, i) => Math.abs(wrap(f.face - aim(s, i, angle))) > 0.44));
    if (!needsMove || (!moving && !s.moved)) return;
    let next = s.next;
    if (next == null || !moving || s.velocity.dot(s.lastVelocity) < 0.06) {
      const loss = current.map((f, i) => homes[i].clone().sub(f).dot(s.velocity) + (i ? -1 : 1) * s.velocity.x * 0.24);
      next = (moving ? loss : radius).reduce((a, x, i, d) => (x > d[a] ? i : a), 0);
    }
    const f = s.feet[next];
    s.step = { j: next, side: next ? -1 : 1, u: 0, from: f.at.clone(), face: f.face };
  }
  const a = s.step,
    j = a.j,
    f = s.feet[j],
    other = current[1 - j];
  const fast = cap((radius[1 - j] - 0.285) / 0.14);
  a.u = Math.min(1, a.u + dt * (tempo + 1.8 * fast));
  const u = cap((a.u - 0.022) / 0.91),
    w = ease(u);
  const forecast = homes[j].clone().addScaledVector(s.velocity, moving ? advance + (1 - u) / tempo : 0);
  forecast.x = a.side * Math.max(a.side * forecast.x, a.side * other.x + 0.225, 0.036);
  const landing = plane(forecast, root);
  if (!a.aim) a.aim = landing;
  else a.aim.lerp(landing, 1 - Math.exp(-dt * (26 + 30 * u)));
  f.at.lerpVectors(a.from, a.aim, w);
  f.face = toward(a.face, aim(s, j, angle), w);
  const size = cap(a.from.distanceTo(a.aim) / 0.62, 0.27, 1);
  f.height = (0.028 + 0.039 * size) * arch(u);
  f.pitch = FLAT + (0.149 * arch(u * 1.87) - 0.116 * arch((u - 0.42) / 0.58)) * size;
  s.swing = a.side * (1 - 2 * w) * s.activity;
  if (a.u >= 1) {
    s.step = null;
    s.next = 1 - j;
    s.lastVelocity.copy(s.velocity);
  }
}
function begin(h, root, sign, kicked) {
  return {
    last: posFrom(root),
    sign,
    time: 0,
    activity: 0,
    swing: 0,
    velocity: v(),
    lastVelocity: v(),
    moved: false,
    feet: h.feet.map((l) => ({
      at: plane(pos(l.foot), root),
      face: yaw(root) + heading(l.foot.solved, kicked),
      pitch: FLAT,
      height: 0,
    })),
  };
}
/** Where his boots are drawn, on the floor. */
function boots(h, p, root) {
  return h.feet.map((l) => {
    const e = l.foot.solved.elements,
      sole = p.anim.tripoFeet?.soles[l.left ? 1 : 0] ?? l.skin;
    return {
      at: plane(pos(l.foot), root),
      face: yaw(root) + yaw(l.foot.solved),
      pitch: -Math.asin(cap(e[9], -1, 1)),
      height: Math.max(0, e[13] - rest(sole, l.foot.solved)),
    };
  });
}
function posFrom(m) {
  return v().setFromMatrixPosition(m);
}
// Brake on whichever sole is lower. Finish the loose foot's step first,
// then move the original support into the loaded stance. Keep the starting
// contacts in floor space so the decelerating root can pass over them.
function brakeStep(h, p, s, u) {
  const root = h.rig.root.matrixWorld;
  if (!s.landing) {
    s.landing = h.feet.map((leg, j) => {
      const sole = p.anim.tripoFeet?.soles[leg.left ? 1 : 0] ?? leg.skin;
      const boot = leg.foot.solved;
      const height = Math.max(0, pos(leg.foot).y - rest(sole, boot));
      const pitch = -Math.asin(cap(boot.elements[9], -1, 1));
      return { at: s.feet[j].at.clone(), face: s.feet[j].face, height, pitch };
    });
    s.support = s.landing[0].height <= s.landing[1].height ? 0 : 1;
  }
  for (const [j, f] of s.feet.entries()) {
    const start = s.landing[j];
    const t = cap(u * 2 - (j === s.support ? 1 : 0));
    const w = ease(t);
    const to = plane(stance(s, j), root);
    f.at.lerpVectors(start.at, to, w);
    f.face = toward(start.face, aim(s, j, yaw(root)), w);
    f.pitch = start.pitch + (FLAT - start.pitch) * w;
    f.height = start.height * (1 - ease(j === s.support ? u * 6 : t)) + 0.05 * arch(t);
  }
}
export function chargeWalk(h, p, c, dt, controller, fresh) {
  const root = h.rig.root.matrixWorld,
    place = posFrom(root);
  let s = controller.brace;
  if (fresh || !c || c.study || (s && s.last.distanceTo(place) > 0.85)) s = controller.brace = null;
  if (dt <= 0) return;
  const charging = c?.stage === 'charge';
  const loaded = c?.gather || c?.token === 'CC' || c?.token === 'HH';
  const gather =
    c &&
    p.atk?.pending &&
    c.stage === 'strike' &&
    (c.runGather || ((['H', 'HH', 'CC'].includes(c.token) || c.pull) && c.age >= (loaded ? 11.6 : 3.95)));
  // A sprint tap can still win on the last tick. Release the actual
  // planted boots over the windup instead of dropping both anchors.
  const letGo =
    s && c?.stage === 'strike' && !gather &&
    (['C', 'CC', 'H', 'HH'].includes(c.token) || (s.landing && c.token === 'RH'));
  if (!c || c.study || !(charging || gather || letGo)) {
    controller.brace = null;
    controller.boots = c?.token === 'RH' && !c.study && since('cleanJoin', 'c') ? boots(h, p, root) : null;
    return;
  }
  if (!s) {
    s = controller.brace = begin(h, root, ['CC', 'HH'].includes(c.token) ? 1 : -1, !!p.anim.lockRun);
    // (`?cleanJoin=c`: out of a running heavy they stay where its thrust has left them. The next take's own steps had the left
    // one 17 cm along the floor in the first tick)
    if (c.soft && controller.boots) s.kept = controller.boots;
    if (s.kept) for (const [j, f] of s.feet.entries()) Object.assign(f, s.kept[j]);
    controller.boots = null;
  }
  const just = plane(s.last, h.graph.inverse).multiplyScalar(-1 / dt);
  s.last.copy(place);
  if (letGo) {
    s.release = (s.release || 0) + dt;
    // On an early tap the overhead lift is already unloading the
    // support leg. Finish lowering the passing boot as the lock fades.
    if (s.landing && c.token === 'RH')
      for (const f of s.feet) f.height = Math.max(0, f.height - 3.4 * dt);
    if (s.release >= 0.139) {
      controller.brace = null;
      return;
    }
  } else {
    s.time += dt;
    if (s.kept) {
      const up = 1 - ease(s.time / 0.15);
      for (const [j, f] of s.feet.entries()) {
        f.pitch = FLAT + (s.kept[j].pitch - FLAT) * up;
        f.height = s.kept[j].height * up;
      }
      if (!up) s.kept = null;
      s.landed = true;
    }
    s.ready = charging ? smooth(s.ready || 0, 1, dt, 18) : ease((c.age - (loaded ? 11.6 : 4.6)) / (loaded ? 6.4 : 9.3));
    if (c.runGather) brakeStep(h, p, s, c.age / (c.enter - 1));
    if (gather && loaded) {
      // Carry the old lunge until the shins have passed. Bind the footprint
      // where it arrives instead of pinning it on the wrong side of the turn.
      for (let j = 0; j < 2; j++) s.feet[j].at = plane(pos(h.feet[j].foot), root);
    }
    if (charging) {
      s.sign = c.token === 'CC' ? 1 : -1;
      const moving = just.length() > 0.043;
      s.velocity.lerp(just.clampLength(0, 2.45), 1 - Math.exp(-dt * 23));
      s.activity = smooth(s.activity, moving ? 1 : 0, dt, moving ? 12 : 10);
      if (moving) s.moved = true;
      ground(h, s, dt, moving);
    }
    if (!c.runGather && !s.moved && (!charging || !s.step)) {
      const t = ease(s.time / 0.204),
        angle = yaw(root);
      for (let j = 0; j < 2; j++) {
        const f = s.feet[j];
        f.face = toward(f.face, aim(s, j, angle), t);
      }
    }
  }
  const release = s.release || 0,
    blend = s.landed ? 1 : ease(s.time / (s.landing ? 0.05 : 0.085));
  if (s.ready) adjust(h, s, s.ready, release, dt);
  // On a quick tap the passing boot has to travel before the hips rise.
  // Start releasing its floor position at once, retaining vertical support
  // until the running heavy can take the weight.
  const tap = s.landing && !s.ready && c.token === 'RH';
  const support = blend * (1 - ease((release - 0.042) / (s.ready || tap ? 0.097 : 0.049)));
  const weight = tap ? blend * (1 - ease(release / 0.139)) : support;
  // (boots that stay where they are drawn from the first tick on: his knees still have to come round over them)
  const bend = s.landed ? weight * ease(s.time / 0.3) : weight;
  for (let j = 0; j < 2; j++) solve(h, p, j, s.feet[j], weight, support, bend);
}
