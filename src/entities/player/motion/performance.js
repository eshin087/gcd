import { recovery } from './recovery.js';
import { chargeWalk } from './chargeWalk.js';
// One solution drives the body, boot soles, scanned wrist, articulated glove,
// mounted prop and the effect emitter used by the presentation pass.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { fitGait, tread } from './gait.js';
import { dance } from './clips.js';
import { fitRest, blendDeparture } from './restPose.js';
import { solePlant, transfer, fitStance, fitKnee } from './footing.js';
import { seatWrist } from './handClearance.js';
import { clearance } from './bodyClearance.js';
import { AttackClock } from './clock.js';
import { runFlow } from '../runFlow.js';
const v = (...x) => new Vector3(...x),
  q = () => new Quaternion(),
  mat = () => new Matrix4();
const unit = v(1, 1, 1),
  negY = v(0, -1, 0),
  Z = v(0, 0, 1),
  X = v(1, 0, 0);
const edge = v(-0.060243, -0.215106, -0.007788),
  heel = v(0.088047, 0.087236, -0.042221).normalize();
const inverseScan = q().setFromUnitVectors(negY, edge.clone().normalize());
const rot = (m) => q().setFromRotationMatrix(m).normalize(),
  pos = (m) => v().setFromMatrixPosition(m);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const uq = (u, w) => q().setFromUnitVectors(u, w);

// Keep axial turns independent of blade aim. Evaluate corrections after the
// authored seat solve on its own time, so hit pause or a shorter render tick
// does not integrate an extra correction. Preserve the socket and grip length.
function recoverGrip(h, c, hand, slot, dir, distal, save) {
  if (!c || c.study || !(c.stage === 'settle' || c.stage === 'strike')) return;
  const rows = recovery[c.token],
    t = c.frame;
  if (!rows || t <= rows[0][0] || t >= rows.at(-1)[0]) return;
  let i = 1;
  while (rows[i][0] < t) i++;
  const a = rows[i - 1],
    b = rows[i],
    u = (t - a[0]) / (b[0] - a[0]);
  const turn = q().fromArray(a, 1).normalize().slerp(q().fromArray(b, 1).normalize(), u);
  const get = (j) => a[j] + (b[j] - a[j]) * u;
  // Only use the uncorrected history to limit the next source pose.
  // On interruption the next action inherits the actual displayed grip.
  save.returnPose = { track: c, hand: hand.clone(), slot: slot.clone(), world: save.world.slice() };
  hand.premultiply(turn);
  dir.applyQuaternion(turn);
  slot.premultiply(q().setFromAxisAngle(Z, -get(5)));
  const lower = h.right.lower;
  const sleeve = q().setFromAxisAngle(distal, get(6)).multiply(rot(lower.solved));
  lower.solved.compose(pos(lower.solved), sleeve, unit);
  lower.relative(h.right.upper);
  save.nodes[15] = lower.local.clone();
  save.world[15] = sleeve;
}

// `?runFlow=a`: a cut that ends behind his back (the second light hit) brings
// the sword hand home round the outside of his hip. Blended joint by joint it
// cut the corner through the hip, and the cloth's rules threw it forward.
function roundHip(h, tail, target, a, save) {
  const { upper, lower } = h.right,
    hip = pos(h.pelvis.solved),
    base = pos(upper.solved),
    hand = edge.clone().applyMatrix4(lower.solved);
  const from = (tail.from ??= hand.clone().sub(hip));
  const behind = smooth((-from.z - 0.15) / 0.2);
  if (!behind) return;
  const start = Math.atan2(from.x, from.z),
    turn = (Math.atan2(target.x, target.z) - start + 4 * Math.PI) % (2 * Math.PI);
  if (turn > 3.6) return; // (the way home is not round his back)
  const far = Math.hypot(from.x, from.z) * (1 - a) + Math.hypot(target.x, target.z) * a,
    at = start + turn * a;
  const goal = v(hip.x + far * Math.sin(at), hand.y, hip.z + far * Math.cos(at)).sub(base).normalize();
  const move = q().slerp(uq(hand.sub(base).normalize(), goal), behind * smooth(a / 0.25) * smooth((1 - a) / 0.25));
  const around = mat().makeRotationFromQuaternion(move);
  around.setPosition(base.clone().sub(base.clone().applyMatrix4(around)));
  upper.solved.premultiply(around);
  lower.solved.premultiply(around);
  upper.relative(h.chest);
  save.nodes[14] = upper.local.clone();
  save.world[14] = rot(upper.solved);
  save.world[15] = rot(lower.solved);
}

const one = 1 / 16384;
class Reader {
  use(track) {
    const { samples, stride, count } = dance[track.token];
    const f = clamp(track.frame, 0, count - 1);
    this.data = samples;
    this.i = Math.floor(f) * stride;
    this.j = Math.min(count - 1, Math.floor(f) + 1) * stride;
    this.w = f - Math.floor(f);
    // (two clips at once, the second's share `w`: clock.js sink)
    this.share = track.other?.w ?? 0;
    if (this.share) (this.other ??= new Reader()).use(track.other);
  }
  float(k) {
    const x = (this.data[this.i + k] * (1 - this.w) + this.data[this.j + k] * this.w) * one;
    return this.share ? x + (this.other.float(k) - x) * this.share : x;
  }
  vec(k) {
    return v(this.float(k), this.float(k + 1), this.float(k + 2));
  }
  orient(k) {
    const x = q()
      .fromArray(this.data, this.i + k)
      .normalize()
      .slerp(
        q()
          .fromArray(this.data, this.j + k)
          .normalize(),
        this.w
      );
    return this.share ? x.slerp(this.other.orient(k), this.share) : x;
  }
}
function mix(a, b, w) {
  if (w >= 1) return b.clone();
  if (w <= 0) return a.clone();
  return mat().compose(pos(a).lerp(pos(b), w), rot(a).slerp(rot(b), w), unit);
}
// The run we are blending into can itself cross the 180 degree
// boundary. Stay on its original arc across that boundary.
function sweep(cache, i, from, to, t) {
  const last = cache[i] ?? from;
  if (last.dot(to) < 0) to.set(-to.x, -to.y, -to.z, -to.w);
  cache[i] = to;
  const r = clamp(from.dot(to), -1, 1);
  if (r > 0.99999 || r < -0.99999) return from.clone().slerp(to, t);
  const angle = Math.acos(r),
    a = Math.sin((1 - t) * angle),
    b = Math.sin(t * angle);
  return q()
    .set(a * from.x + b * to.x, a * from.y + b * to.y, a * from.z + b * to.z, a * from.w + b * to.w)
    .normalize();
}
function sole(s, m) {
  let floor = -1;
  const e = m.elements;
  if (!s?.length) return 0.07;
  for (let i = 0; i < s.length; i += 3) floor = Math.max(floor, -e[1] * s[i] - e[5] * s[i + 1] - e[9] * s[i + 2]);
  return floor;
}
function local(bone, parent, turn, point = bone.node.position) {
  bone.local.compose(point, turn, bone.node.scale);
  if (parent) bone.solved.multiplyMatrices(parent.solved, bone.local);
  else bone.solved.copy(bone.local);
}
function hinge(bone, parent, start, end, x) {
  const y = start.clone().sub(end).normalize();
  const z = v().crossVectors(x, y).normalize();
  const m = mat().makeBasis(v().crossVectors(y, z), y, z).setPosition(start);
  bone.solved.copy(m);
  bone.relative(parent);
}
// A moving platform or a turn can take a contact out of reach. Re-evaluate
// in the current root, preserving the scanned sole and the knee plane.
function plant(h, p, leg, cache, s, weight, dt, study, c) {
  const { upper, lower, foot, a, b, left } = leg;
  const hip = pos(upper.solved),
    knee = pos(lower.solved),
    shoe = pos(foot.solved);
  const floor = sole(p.anim.tripoFeet?.soles[left ? 1 : 0] ?? leg.skin, foot.solved);
  const y = shoe.y;
  const soft = weight * smooth((0.067 - y + floor) / 0.048);
  shoe.y = Math.max(floor, y - soft * Math.max(0, y - floor));
  solePlant(
    h,
    leg,
    cache,
    p.anim.tripoFeet?.soles[left ? 1 : 0] ?? leg.skin,
    foot.solved,
    shoe,
    floor,
    s,
    weight,
    dt,
    h.graph.bodyLift / 0.05,
    study,
    c?.stage !== 'roll'
  );
  // The recorded runner is already moving. This game brakes to gather
  // before its sprint-heavy dash. Pass the planted foot underneath the
  // body while the other steps, ending the lock as velocity returns.
  // (Held into a charge, it lets go of the foot as he sinks: clock.js sink.)
  const sink = c?.sink;
  if (!study && ((c?.token === 'RH' && c.stage === 'strike' && c.atk) || (sink && c.stage === 'charge'))) {
    const beat = c.stage === 'charge' ? sink.beat : c.atk.t * 60,
      owner = sink ?? c.atk;
    const enter = left ? 9.6 : 0.95,
      exit = left ? 16.2 : 10.7;
    // The right boot may still be behind the hip on a native stride.
    // Allow it to swing through before pinning the heavy's first plant.
    const load = left ? 2 : c.fromSprint ? 5.7 : 2.5;
    const stabilise = smooth((beat - enter) / load) * smooth(1 - (beat - exit) / (left ? 3.9 : 5.7)) * (1 - (sink?.w ?? 0));
    if (stabilise > 0) {
      const root = h.rig.root.matrixWorld;
      if (!cache.brake || cache.brake.owner !== owner) {
        const loc = shoe.clone();
        loc.x = left ? 0.148 : -0.144;
        loc.z = left ? 0.19 : 0.156;
        cache.brake = { owner, mark: loc.applyMatrix4(root) };
      }
      const next = cache.brake.mark.clone().applyMatrix4(h.graph.inverse).setY(floor);
      if (shoe.distanceTo(next) < 1.06) {
        shoe.lerp(next, stabilise);
        if (beat > exit) shoe.y += 0.04 * 4 * stabilise * (1 - stabilise);
      }
    }
  }
  const d = shoe.clone().sub(hip);
  const r = Math.hypot(d.x, d.z);
  const reach = a + b - 0.0014;
  const max = Math.sqrt(Math.max(0, reach * reach - d.y * d.y));
  if (r > max) {
    d.x *= max / r;
    d.z *= max / r;
  }
  d.y = clamp(d.y, -reach, reach);
  const l = clamp(d.length(), 0.1, reach);
  if (d.lengthSq() < 0.00001) return;
  const axis = d.normalize();
  const source = pos(foot.solved).sub(hip).normalize();
  const raw = knee.clone().sub(hip).projectOnPlane(source);
  const prior = X.clone().transformDirection(upper.solved);
  let pole = (raw.length() > 0.005 ? raw.normalize() : source.clone().cross(prior).normalize()).applyQuaternion(
    uq(source, axis)
  );
  if (!study) {
    const across = X.clone().transformDirection(foot.solved);
    pole = fitKnee(axis, pole, across, cache.plane, dt, c?.stage === 'roll');
    cache.plane = { line: axis.clone(), pole: pole.clone() };
  }
  const x = pole.clone().cross(axis).normalize();
  const mid = (a * a - b * b + l * l) / (2 * l);
  knee
    .copy(hip)
    .addScaledVector(axis, mid)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - mid * mid)));
  shoe.copy(hip).addScaledVector(axis, l);
  hinge(upper, h.pelvis, hip, knee, x);
  hinge(lower, upper, knee, shoe, x);
  foot.solved.setPosition(shoe);
  foot.relative(lower);
}
// Sweeping to rest can take the lower end through a thigh even when
// both samples are clear. Reproject the short wrist arc inside reach.
function freeKnee(h, center, axis, socket, save) {
  const change = v(),
    d = v();
  for (const leg of h.feet) {
    const hip = pos(leg.upper.solved),
      thigh = pos(leg.lower.solved).sub(hip);
    const len = thigh.length();
    thigh.normalize();
    for (const t of [-0.171, -0.099, -0.064, 0, 0.09]) {
      d.copy(center).add(change).addScaledVector(axis, t).sub(hip);
      const along = clamp(d.dot(thigh), 0, len);
      d.addScaledVector(thigh, -along);
      const rad = (t === 0 ? 0.172 : 0.152) - 0.019 * (along / len);
      const now = d.length();
      if (now < rad) change.addScaledVector(d, (rad - now) / Math.max(0.01, now));
    }
  }
  if (change.lengthSq() < 0.000001) return;
  const { upper, lower } = h.right;
  const start = pos(upper.solved),
    elbow = pos(lower.solved);
  const a = lower.node.position.length(),
    b = edge.length();
  const line = socket.clone().add(change.clampLength(0, 0.102)).sub(start);
  const dist = clamp(line.length(), Math.abs(a - b) + 0.02, a + b - 0.00035);
  line.normalize();
  const pole = elbow.clone().sub(start).projectOnPlane(line);
  if (pole.length() < 0.001) return;
  const c = (dist * dist + a * a - b * b) / (2 * dist);
  const mid = start
    .clone()
    .addScaledVector(line, c)
    .addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, a * a - c * c)));
  const goal = start.clone().addScaledVector(line, dist);
  const up = uq(elbow.clone().sub(start).normalize(), mid.clone().sub(start).normalize()).multiply(rot(upper.solved));
  const lo = uq(socket.clone().sub(elbow).normalize(), goal.clone().sub(mid).normalize()).multiply(rot(lower.solved));
  upper.solved.compose(start, up, unit);
  upper.relative(h.chest);
  lower.solved.compose(mid, lo, unit);
  lower.relative(upper);
  socket.copy(goal);
  save.nodes[14].copy(upper.local);
  save.nodes[15].copy(lower.local);
  save.world[14].copy(up);
  save.world[15].copy(lo);
}
function anchors(h) {
  const {
    body,
    pelvis,
    spine,
    chest,
    head,
    left: l,
    right: r,
    feet: [a, b],
  } = h;
  return [
    [body, null, -1],
    [pelvis, body, 3],
    [spine, pelvis, 7],
    [chest, spine, 11],
    [head, chest, 15],
    [a.upper, pelvis, 19],
    [a.lower, a.upper, 23],
    [a.foot, a.lower, 27],
    [b.upper, pelvis, 31],
    [b.lower, b.upper, 35],
    [b.foot, b.lower, 39],
    [l.upper, chest, 43],
    [l.lower, l.upper, 47],
    [l.wrist, l.lower, 51],
    [r.upper, chest, 55],
    [r.lower, r.upper, 59],
  ];
}
// When a reaching correction moves a forearm, carry the elbow hinge with
// it. Change the surface roll only. Do not move either link end or the glove.
function hingeNormal(h, a, dir, previous, dt) {
  const from = pos(a.upper.solved),
    joint = pos(a.lower.solved);
  const axis = joint.clone().sub(from).normalize();
  const rest = rot(a.upper.solved),
    side = X.clone().applyQuaternion(rest);
  const z = axis.clone().cross(side).normalize();
  const fore = dir.clone().transformDirection(a.lower.solved);
  const deflect = fore.dot(side),
    bend = fore.dot(z);
  // Near extension and during a hand-off the observed pole is unreliable.
  const conf = smooth((bend - 0.036) / 0.339);
  const amount = Math.max(-1.19, Math.min(1.19, Math.atan2(-deflect, bend))) * conf;
  const target = side.clone().applyAxisAngle(axis, amount);
  const prior = previous && previous.side.clone().applyQuaternion(uq(previous.axis, axis));
  let normal = target;
  if (prior) {
    const delta = Math.atan2(prior.clone().cross(target).dot(axis), prior.dot(target));
    const speed = dt * (16 + 1.5 * conf);
    const next = prior.applyAxisAngle(axis, clamp(delta, -speed, speed));
    // A fast whole-body reversal can outrun that soft twist budget.
    // Prioritize a real hinge over letting the elbow drift off-plane.
    normal = target.clone().applyQuaternion(q().rotateTowards(uq(target, next), 0.113));
    // A pole crossing near extension otherwise makes the sleeve roll
    // for one draw and roll straight back. Move the material about the
    // bone only. The distal pivot stays on the actual bend.
    if (Math.abs(delta) > speed + 0.113) {
      const arc = Math.max(speed, Math.min(dt * (21 + 11 * conf), Math.abs(delta) - 0.113));
      normal = previous.side
        .clone()
        .applyQuaternion(uq(previous.axis, axis))
        .applyAxisAngle(axis, Math.sign(delta) * arc);
    }
  }
  const turn = uq(side, normal).multiply(rest);
  a.upper.solved.compose(from, turn, unit);
  a.upper.relative(h.chest);
  a.lower.relative(a.upper);
  return { side: normal, axis };
}
// Carry the upper arm with the turning chest when both rotations
// agree. Keep the same limit on relative movement and an absolute
// ceiling, including for a turn on a single long render tick.
function followTurn(prev, target, carry, limit, cap) {
  const step = prev.angleTo(target);
  if (step <= limit || !carry) return prev.clone().rotateTowards(target, limit);
  const withBody = carry.clone().multiply(prev).angleTo(target);
  return prev.clone().rotateTowards(target, Math.min(cap, limit + Math.max(0, step - withBody)));
}
export class SwordPerformance {
  sample = new Reader();
  constructor(game) {
    this.game = game;
    this.clock = new AttackClock(game);
    this.reset();
  }
  // Same actor-space inputs as the idle-to-action blend below. Cache
  // the actual stride, since a slash can start on either foot at any time.
  rememberSprint(h, bridged) {
    this.nodes ??= anchors(h);
    const dst = (this.sprint ??= {
      nodes: this.nodes.map(() => mat()),
      world: this.nodes.map(() => q()),
      hand: q(),
      offset: v(),
      slot: q(),
      socket: v(),
    });
    for (let i = 0; i < this.nodes.length; i++) {
      const bone = this.nodes[i][0];
      dst.nodes[i].copy(bridged ? bone.local : bone.node.matrix);
      dst.world[i].setFromRotationMatrix(bone.solved).normalize();
    }
    const glove = h.right.glove;
    dst.hand.setFromRotationMatrix(glove.source).normalize();
    dst.offset.copy(glove.position).sub(dst.socket.copy(edge).applyMatrix4(h.right.lower.source));
    dst.slot.setFromRotationMatrix(glove.node.matrix).normalize();
    dst.z = glove.node.matrix.elements[14];
  }
  fold(h, p, dt) {
    const previous = this.moving;
    this.moving = null;
    const ready =
      !p.anim.toss?.eff &&
      !p.anim.fidget?.name &&
      !p.atk?.exec &&
      !p.atk?.rip &&
      ['idle', 'run', 'sprint', 'attack', 'charge', 'heavy', 'roll'].includes(p.state);
    h.grip.stepFree(p, dt, ready, !!h.pair.hand?.node.visible);
    h.graph.rollContact.curl = h.grip.dropStep ?? 0;
    if (!ready) {
      this.brace = null;
      this.steps = null;
      this.wasHeld = false;
      this.handoff = null;
      this.sleevePush = null;
      this.planes = null;
      this.contacts = null;
      this.marks = null;
      this.readySteps = 1;
      this.ground = null;
      return;
    }
    fitGait(h, p, this.stride);
    tread(h, p, this.stride, dt);
    chargeWalk(h, p, this.stride, dt, this, false);
    this.wasHeld = !!h.pair.hand?.node.visible;
    // The first jog can instantaneously reset both shoulder origins.
    // Travel with the last displayed rib cage before blending into the
    // reset walk cycle. The feet keep their already solved contacts.
    const restart = this.contacts?.[0]?.depart;
    if (restart && previous?.braking && previous.world?.length && restart.age < 12.5) {
      const chest = h.chest.solved.clone().invert();
      const response = 0.127 * (1 - smooth((restart.age - 3.5) / 9));
      const amount = clamp(dt / Math.max(dt, response));
      for (const i of [2, 3, 4]) {
        const [node, parent] = this.nodes[i];
        const world = previous.world[i].clone().slerp(rot(node.solved), amount);
        local(node, parent, rot(parent.solved).invert().multiply(world));
      }
      const motion = h.chest.solved.clone().multiply(chest);
      for (const arm of [h.left, h.right]) {
        arm.upper.solved.premultiply(motion);
        arm.lower.solved.premultiply(motion);
      }
      h.left.wrist.solved.premultiply(motion);
      const blade = h.entry.mount;
      blade.solved.premultiply(motion);
      blade.relative(h.body);
      h.right.glove.solved.multiplyMatrices(blade.solved, h.right.glove.local);
    }
    this.handoff = blendDeparture(h, p, dt, this.stride, this.handoff);
    clearance(h, dt);
    // A walking cancel can start a new chain on the first frame after
    // a release finishes. The last seated pose and the idle solver's
    // unblended target can both be stale. Keep the actual drawn one.
    const early = this.stride?.stage === 'settle' && this.stride.token[0] === 'L' && this.stride.elapsed <= 2;
    // (`?runFlow=a`: any run let go, for as long as he still coasts or the run's own clip fades out)
    this.coast = p.state === 'run' || p.state === 'sprint' ? 0.4 : p.state === 'idle' ? Math.max(0, (this.coast || 0) - dt) : 0;
    const coasts = this.coast > 0 && p.state === 'idle' && (Math.hypot(p.vel.x, p.vel.z) > 0.4 || p.anim.tripoClip?.w > 0.1);
    const braking = !this.stride && (this.contacts?.[0]?.runOut || (runFlow() && coasts));
    if (((!this.stride && p.state === 'run') || early || braking) && this.nodes) {
      const grip = h.right.glove.local,
        held = h.entry.mount.solved.clone().multiply(grip);
      this.moving = {
        braking,
        lead: pos(held).sub(pos(h.pelvis.solved)),
        nodes: this.nodes.map(([a]) => a.local.clone()),
        world: this.nodes.map(([a]) => rot(a.solved)),
        hand: rot(held),
        slot: rot(grip),
        z: grip.elements[14],
        offset: pos(held).sub(edge.clone().applyMatrix4(h.right.lower.solved)),
      };
    }
    this.planes = [
      hingeNormal(h, h.right, edge, this.planes?.[0], dt),
      hingeNormal(h, h.left, negY, this.planes?.[1], dt),
    ];
  }
  reset() {
    this.brace = null;
    this.steps = null;
    this.moving = null;
    this.contacts = null;
    this.marks = null;
    this.readySteps = 1;
    this.ground = null;
    this.wasHeld = false;
    this.handoff = null;
    this.sleevePush = null;
    this.planes = null;
    this.seated = false;
    this.ordinary = null;
    this.clock.reset();
    this.stride = null;
    this.motion = null;
    this.cache = [{}, {}];
    this.last = null;
    this.idle = null;
    this.cross = null;
    this.tail = null;
    this.open = false;
  }
  repaint(h) {
    if (this.open || this.seated) h.actionPose.present(h, this.seated);
  }
  apply(h, p, dt, fresh, fingers, fromSprint) {
    if (fresh) this.reset();
    if (fromSprint) {
      this.idle = this.sprint;
      this.coast = 0.4;
    }
    this.seated = false;
    h.grip.poseJoin = null;
    h.approachWeight = 0;
    h.departStep = 1;
    h.grip.gripRelease = 0;
    const c = this.clock.sample(p, dt);
    this.stride = c;
    // Preserve the last real support and sword orientation through the
    // opening seven ticks. The authored strike clock continues underneath.
    if (fromSprint && (c?.token === 'RL' || c?.token === 'RH')) {
      c.fromSprint = true;
      c.enter = 7;
      const RF = runFlow();
      if (RF && c.token === 'RL') c.enter = RF.slash;
    }
    // A tap while slowing down must start at the visible pose, even after
    // the game state has already changed to idle.
    if (c?.switched && this.moving?.braking && ['L', 'H', 'RL'].includes(c.token)) {
      c.fromBrake = true;
      if (c.token === 'L') c.walking = true;
      const RF = runFlow();
      c.enter = Math.max(c.enter, RF ? (c.token === 'H' ? RF.heavy : RF.light) : 4.89);
      if (RF && c.token === 'H') c.legsIn = RF.legs;
    }
    // Free glove closes as the actor bears weight, then opens for balance.
    h.grip.gatherWeight = c?.stage === 'roll' ? smooth((c.frame - 17) / 21) * smooth((64 - c.frame) / 20) : 0;
    if (fresh) h.grip.gripFlex = null;
    h.graph.stitch = fresh ? -1 : dt;
    h.graph.withFloor =
      !!c || (['idle', 'run', 'sprint'].includes(p.state) && !p.anim.toss?.eff && !p.anim.fidget?.name);
    h.graph.inversion = p.state === 'roll' && p.stateT >= 0.11;
    h.graph.bodyLift = transfer(this, p, c, dt, c?.study);
    // A coarse update can span both sides of the torso during this
    // reversal. Transport the tracked arms in increments of at most
    // one game tick. Sample the clock and plant the feet only once.
    if (c?.walking && dt * 60 > 1.0001 && c.age < 12) {
      const count = Math.ceil(dt * 60 - 0.0001),
        step = dt / count;
      if (c.switched) return this.pose(h, p, 1 / 60, c, fresh, fingers, dt);
      const from = this.last?.frame ?? c.frame;
      for (let i = 1; i < count; i++) {
        const sample = { ...c, frame: from + ((c.frame - from) * i) / count, age: c.age - (count - i) * step * 60 };
        this.pose(h, p, step, sample, false, fingers, 0);
      }
      return this.pose(h, p, step, c, fresh, fingers, dt);
    }
    this.pose(h, p, dt, c, fresh, fingers, dt);
  }
  pose(h, p, dt, c, fresh, fingers, legs) {
    const moving = (c?.walking || c?.fromBrake) && c.switched ? this.moving : null;
    const arrival = c?.token === 'H' && !c.gather && c.switched && !c.study ? this.moving : null;
    // A first charge can be interrupted with the arm extended in front.
    // Its continuation ends behind the hip and needs a different exit.
    const lifting = c?.fromLoad && !c.swept;
    this.nodes ??= anchors(h);
    const mount = h.entry.mount,
      grip = h.right.glove,
      body = h.body,
      r = this.sample;
    const refuse = p.anim.toss?.eff || p.state === 'dead' || p.state === 'deathblow' || p.atk?.rip || p.atk?.exec;
    if (!c) {
      this.steps = null;
      h.actionPose.apply(h, p, dt, fresh, fingers);
      if (!refuse) fitRest(h, p, dt);
      if (!this.last || refuse) {
        this.open = false;
        this.last = null;
        this.tail = null;
        const held = mount.solved.clone().multiply(grip.local);
        this.idle = refuse
          ? null
          : {
              soles:
                p.state === 'idle'
                  ? h.feet.map((leg) => fitStance(h, leg, p.anim.tripoFeet?.soles[leg.left ? 1 : 0] ?? leg.skin))
                  : null,
              nodes: this.nodes.map(([f]) => f.local.clone()),
              world: this.nodes.map(([f]) => rot(f.solved)),
              hand: rot(held),
              offset: pos(held).sub(edge.clone().applyMatrix4(h.right.lower.solved)),
              slot: rot(grip.local),
              z: grip.local.elements[14],
            };
        return;
      }
      if (!this.tail) {
        const unwind = this.last.world[3].angleTo(rot(h.chest.solved));
        const flow = ['run', 'sprint'].includes(p.state) ? runFlow() : null; // (`?runFlow=a`: back into the run only)
        this.tail = {
          old: this.last,
          path: [],
          t: 0,
          flow,
          n:
            p.state === 'idle'
              ? 4
              : p.state === 'roll' || p.state === 'parry'
                ? 3
                : Math.max(flow?.out ?? 0, 7 + 5 * smooth((unwind - 0.35) / 1.25)),
        };
      }
      this.tail.t += dt * 60;
      if (this.tail.t >= this.tail.n) {
        this.open = false;
        this.last = null;
        this.tail = null;
        return;
      }
    } else {
      this.tail = null;
      h.actionPose.reset();
      r.use(c);
      if (c.stage === 'settle' && c.weight < 1) fitRest(h, p, dt);
      if (c.switched || c.cycle) {
        const extra = moving
          ? 1.2 * smooth((moving.lead.x + 0.014) / 0.213) * smooth((moving.lead.z + 0.39) / 0.25)
          : 0;
        this.cross = {
          old: moving ?? this.last ?? this.idle,
          time: 0,
          span: c.cycle ? 7 : lifting ? 7.92 : c.enter + extra,
          lead: dt * 60,
        };
        // A run can end the charged chain. Start both arms from the last
        // displayed step without importing a second set of foot corrections.
        if (c.gather && this.cross.old) {
          const arm = this.cross.old,
            down = edge.clone().applyQuaternion(arm.world[15]);
          const wristY = pos(arm.nodes[0]).y + negY.clone().applyQuaternion(arm.world[14]).y * 0.275 + down.y;
          c.lowExit = smooth((0.575 - wristY) / 0.27);
        }
        if (arrival && this.cross.old) {
          const body = this.cross.old.nodes;
          this.cross.old = { ...arrival, nodes: body.slice(0, 11).concat(arrival.nodes.slice(11)) };
          c.travelHeavy = true;
        }
        if (!this.last) {
          const soles = !c.study && c.stage === 'strike' && this.idle?.soles;
          this.cache = soles || [{}, {}];
        }
      }
      if (this.cross) {
        // A deliberate hold has more time to unwind than a tap. Consume
        // that time continuously, never restarting when the input commits.
        const pending = c.gather && c.atk?.pending;
        this.cross.time += dt * 60 * (pending ? 1 - 0.345 * smooth((c.age - 1) / 5) : 1);
      }
      // A slow frame must not consume two opening poses at once. Keep
      // the entry interval fixed even if the same pose is repainted.
      if (this.cross && lifting) this.cross.time = c.age + Math.min(1, this.cross.lead + 0.1 * c.age);
    }
    let w = c?.weight ?? 0;
    const old = this.tail?.old ?? this.cross?.old;
    const u = this.cross ? clamp(this.cross.time / this.cross.span) : 1;
    // Short ease at either end with an almost constant-speed middle.
    const ramp = 0.185;
    const blend = u < ramp ? (u * u) / (2 * ramp) : u > 1 - ramp ? 1 - ramp - (1 - u) ** 2 / (2 * ramp) : u - ramp / 2;
    const a = this.tail ? smooth(this.tail.t / this.tail.n) : c?.gather ? blend / (1 - ramp) : smooth(u);
    if (!old) w *= a;
    // (`?runFlow=a`: out of a run the legs gather under him sooner than the body follows)
    const legIn = c?.legsIn && old && this.cross ? smooth(clamp(this.cross.time / c.legsIn)) : 1;
    const mixIn = (prev, target) => (old && a < 1 ? mix(prev, target, a) : target);
    const force = this.tail ? 1 - a : w;
    const baseG = mat().multiplyMatrices(mount.solved, grip.local);
    const returning = c?.stage === 'settle' && w < 1;
    const exit = this.tail ? rot(h.chest.solved).invert() : null;
    const inlet0 = returning || exit ? pos(baseG).sub(edge.clone().applyMatrix4(h.right.lower.solved)) : null;
    const home = exit && this.tail.flow ? edge.clone().applyMatrix4(h.right.lower.solved).sub(pos(h.pelvis.solved)) : null;
    const baseZ = grip.local.elements[14],
      baseTwist = rot(grip.local);
    const save = { nodes: [], world: [], frame: c?.frame },
      prev = arrival ?? moving ?? (c && this.last?.returnPose?.track === c ? this.last.returnPose : this.last) ?? this.idle;
    // Transport through the same hemisphere on track changes. Bound real
    // angular velocity, with more freedom during a measured peak.
    const near = c && c.stage === 'strike' ? smooth(1 - Math.abs(c.frame - c.peak) / 10) : 0;
    const tumbling = c?.stage === 'roll';
    // Light 3 lifts like Light 1 and changes direction like Light 2.
    // A turn of the chest should carry the shoulder through the lift. Apply
    // the same relative and absolute limits as those neighboring motions.
    const striking = c?.stage === 'strike';
    // Ease the joint rate limit with the compressed stroke. Preserve the
    // slower walk-to-action transfer and the independent source clock.
    const turnScale = striking && !c.walking && a > 0.47 ? c.turnScale || 1 : 1;
    const liftingArm = striking && (c.token === 'RL' || c.token === 'L' || c.token === 'LLL');
    const reversal = striking && (c.token === 'LL' || c.token === 'LLL');
    const inMotion =
      prev &&
      striking &&
      !c.study &&
      (liftingArm || reversal || c.token === 'LLLL' || c.token === 'HH') &&
      c.frame < c.peak + 8;
    const ride = inMotion ? {} : null;
    for (const [i, [node, parent, idx]] of this.nodes.entries()) {
      let m = node.local.clone();
      if (c) {
        const target =
          idx < 0
            ? mat().makeTranslation(r.float(0), r.float(1) + 0.1, r.float(2))
            : mat().compose(node.node.position, r.orient(idx), node.node.scale);
        if (idx < 0 && tumbling && !c.study) {
          // During the airborne roll the support glove covers 11.4 cm per
          // film tick relative to the hips. The playable root covers 6.5.
          // Integrate the difference through contact. Ease it in and back
          // out in free flight. Never move the actual gameplay root.
          const t = c.frame - 40.61,
            reach = 3.17;
          const phase = clamp((Math.abs(t) - reach) / 9.5);
          const d =
            Math.sign(t) * (Math.min(Math.abs(t), reach) * (1 - smooth(phase)) + 9.5 * phase * (1 - phase) ** 2);
          target.elements[14] += 0.0498 * d;
          target.elements[12] -= 0.0061 * d;
        }
        m = mix(m, target, w);
      }
      if (exit) {
        const last = old.nodes[i],
          turn = sweep(this.tail.path, i, rot(last), rot(m), a);
        m = mat().compose(pos(last).lerp(pos(m), a), turn, unit);
      } else if (c?.gather && old && a < 1) {
        // Preserve the turning direction even when the sampled start crosses
        // a half-turn during the blend. Do not pass through the guard pose.
        const last = old.nodes[i];
        m = mat().compose(pos(last).lerp(pos(m), a), sweep((this.cross.path ??= []), i, rot(last), rot(m), a), unit);
      } else if (c?.legsIn && old && idx >= 19 && idx < 43) m = legIn < 1 ? mix(old.nodes[i], m, legIn) : m;
      else m = mixIn(old?.nodes[i], m);
      if (idx < 0 && c?.stage === 'run' && c.age > 55) {
        // Lower the pelvis into the loaded leg between additional strides.
        // This affects the displayed body only.
        const phase = (c.age - 64 - 0.25) * ((1.06 * Math.PI) / 8.25);
        const height = 0.962 - 0.022 * Math.cos(phase);
        m.elements[13] += (height - m.elements[13]) * smooth((c.age - 55) / 5.52);
      }
      // A compressed transition may take a whole rise out of a deep
      // crouch in two frames. Carry the rise through the loaded leg,
      // using the last drawn hip height and the actual elapsed time.
      if (idx < 0 && prev?.nodes?.[0] && striking && !c.study && c.token[0] === 'L') {
        const start = prev.nodes[0].elements[13];
        const amount = m.elements[13] - start;
        const span = (amount > 0 ? 0.097 : 0.127) * dt * 60;
        if (Math.abs(amount) > span)
          m.elements[13] = start + Math.sign(amount) * Math.max(span, Math.abs(amount) - 0.148);
      }
      const at = idx < 0 ? pos(m) : node.node.position;
      const orientation = rot(m);
      if (prev?.world[i] && idx >= 43) {
        const base = rot(parent.solved),
          goal = base.clone().multiply(orientation);
        const rise = c?.redirect === 'rise';
        if (c?.walking && old?.lead && a < 1 && (idx === 55 || idx === 59)) {
          const dst = r.orient(3).multiply(r.orient(7)).multiply(r.orient(11)).multiply(r.orient(55));
          if (idx === 59) dst.multiply(r.orient(59));
          goal.copy(sweep((this.cross.path ??= []), i, old.world[i], dst, a));
          // Steer an early walking restart around the pelvis. Coming from a
          // cross-body extension and coming from a low returning pose need
          // different paths to the same shoulder.
          const forward = smooth((old.lead.x + 0.18) / 0.36) * smooth((old.lead.z + 0.39) / 0.25);
          const upper = idx === 55,
            local = upper ? negY : edge;
          const rear = upper
            ? v(-0.85 + 1.32 * a, -0.6 + 0.78 * a, -0.81)
            : v(-0.84 + 0.61 * a, -0.19 + 1.36 * a, -0.65);
          const ahead = upper
            ? v(0.56 - 1.77 * a, -0.44 + 0.61 * a, 1 - 1.62 * a)
            : v(-0.38 - 0.26 * a, -0.32 + 1.26 * a, 1 - 0.52 * a);
          // Carry the wrist around the front of the hood on a walking
          // restart from an extended, cross-body pose. Keep the old
          // shoulder-space solution on low or already aligned entries.
          const sweepAcross = forward * smooth((old.lead.x - 0.046) / 0.258) * smooth((0.33 - old.lead.z) / 0.23);
          const distance = sweepAcross * smooth(a / 0.49) * smooth((1 - a) / 0.115);
          ahead.z += 1.5 * distance * (upper ? 1 : 1.22);
          const aim = rear.lerp(ahead, forward).normalize();
          const dir = local.clone().normalize().applyQuaternion(goal);
          const bias = smooth(Math.sqrt(a) / 0.53) * smooth((1 - a) / 0.32);
          goal.premultiply(q().slerp(uq(dir, aim), bias * 0.91 * (1 - smooth((old.lead.y - 0.1) / 0.28) * 0.89)));
        }
        if (c?.redirect && a < 1 && (idx === 55 || idx === 59)) {
          const upper = idx === 55,
            local = upper ? negY : edge;
          let aim;
          if (lifting) {
            // Arc around the shoulder in the actor's upright frame. Drawing
            // straight through to the new target sweeps the hood and snaps
            // the palm when the target passes the half-turn boundary.
            aim = upper
              ? v(-Math.sin(3.24 * a), 0.07 - 0.24 * Math.sin(6.283 * a), Math.cos(3.24 * a))
              : v(-0.452 + 0.818 * a, 0.97, 0.61 - a * 0.94);
          } else if (c.swept) {
            aim = upper
              ? v(-0.75 + 0.969 * a, 0.113 + 0.2 * a, -0.748 - 0.87 * a)
              : v(-0.63 + 0.77 * a, 0.808, 0.214 - a * 0.786);
          } else if (rise) {
            aim = upper
              ? v(-0.91 + 1.23 * a, 0.325 - 0.232 * a, 0.78 - a * 2.45)
              : v(-0.49 + 0.71 * a, 0.88, 0.5 - a * 0.996);
          } else {
            aim = upper ? v(0.61 - a * 1.4, -0.63, 0.77) : v(0.65 - a * 1.5, -0.084, 0.95);
          }
          aim.normalize();
          const bias = rise
            ? smooth(Math.sqrt(a) / (lifting ? 0.39 : 0.48)) * smooth((1 - a) / (lifting ? 0.185 : 0.2))
            : 4 * a * (1 - a);
          if (rise) {
            const dst = r.orient(3).multiply(r.orient(7)).multiply(r.orient(11)).multiply(r.orient(55));
            if (idx === 59) dst.multiply(r.orient(59));
            if (lifting) goal.copy(sweep((this.cross.path ??= []), i, old.world[i], dst, a));
            else goal.copy(old.world[i]).slerp(dst, a);
          }
          const dir = local.clone().normalize().applyQuaternion(goal);
          goal.premultiply(q().slerp(uq(dir, aim), bias * (rise ? 0.985 : 0.928)));
        }
        // Lift the folded arm before the turning thigh crosses its path.
        // Use the actual outgoing pose, irrespective of the previous clip.
        if (c?.gather && c.lowExit > 0 && a < 1 && (idx === 55 || idx === 59)) {
          const arc = Math.PI * 1.17 * (a - 0.3);
          const forearm = idx === 59;
          const local = forearm ? edge : negY;
          const aim = v(
            -Math.sin(arc) * (forearm ? 1 : 0.4),
            forearm ? 0.28 : -0.77,
            Math.cos(arc) * (forearm ? 1 : 0.55)
          ).normalize();
          const bias = c.lowExit * smooth(a / 0.275) * smooth((0.96 - a) / 0.36);
          const dir = local.clone().normalize().applyQuaternion(goal);
          goal.premultiply(q().slerp(uq(dir, aim), bias * (forearm ? 0.92 : 0.78)));
        }
        const load = liftingArm ? 1 : 0;
        const push = ride && (c.token === 'RL' || reversal) && idx >= 55 ? 3 : 0;
        const speed =
          push +
          (tumbling ? 43 : rise && c.age < 7 ? 58 : idx === 55 ? 35 + 7 * load : idx === 59 ? 40 + 6 * load : 31) +
          near * (idx >= 55 ? 12 - 6 * load : 6);
        if (ride && !ride.upper) {
          const torso = rot(h.chest.solved).multiply(prev.world[3].clone().invert());
          const part = (g) => q().slerp(torso, g);
          Object.assign(ride, { upper: part(0.86), fore: part(0.72), free: part(0.57), hand: part(0.68) });
        }
        const component = idx === 55 ? ride?.upper : idx === 59 ? ride?.fore : ride?.free;
        const stepIn = c?.walking && c.age < 4 && (idx === 55 || idx === 59);
        const turn = followTurn(
          prev.world[i],
          goal,
          component,
          speed * dt * turnScale,
          dt * turnScale * (stepIn ? (idx === 55 ? 36 : 43) : idx === 55 ? 52 : idx === 59 ? 57 : 43)
        );
        orientation.copy(base.invert().multiply(turn));
      }
      local(node, parent, orientation, at);
      save.nodes.push(node.local.clone());
      save.world.push(rot(node.solved));
    }
    if (exit && home) roundHip(h, this.tail, home, a, save);
    if (legs)
      for (let j = 0; j < 2; j++)
        plant(h, p, h.feet[j], this.cache[j], c ? r.float(74 + j) : 1, force, legs, c?.study, c);
    const arm = h.right.lower.solved,
      fore = rot(arm).multiply(inverseScan);
    const socket = edge.clone().applyMatrix4(arm);
    const rest = inlet0 ?? pos(baseG).sub(socket);
    const F = rot(baseG);
    let hand = F.clone(),
      offset = rest,
      slot = baseTwist.clone(),
      z = baseZ;
    if (c) {
      // A forearm from a blended parent is already part-way to idle.
      // Use both *unmixed* endpoints for the wrist and prop. Keep twist
      // independent of the longitudinal motion through the final settle.
      const complete =
        returning || (c?.travelHeavy && c.age < 8) || ((c?.redirect === 'rise' || c?.walking) && a < 1)
          ? r
              .orient(3)
              .multiply(r.orient(7))
              .multiply(r.orient(11))
              .multiply(r.orient(55))
              .multiply(r.orient(59))
              .multiply(inverseScan)
          : fore;
      const goal = complete.clone().multiply(r.orient(63));
      hand.slerp(goal, w);
      slot.slerp(r.orient(67), w);
      if (returning) {
        const from = Z.clone().applyQuaternion(baseTwist.clone().invert()).applyQuaternion(F);
        const to = Z.clone().applyQuaternion(r.orient(67).invert()).applyQuaternion(goal);
        const at = from.clone().applyQuaternion(q().slerp(uq(from, to), w));
        const now = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
        hand.premultiply(uq(now, at));
      }
      z *= 1 - w;
      const short = r.vec(71).normalize().applyQuaternion(complete).multiplyScalar(0.116);
      offset.lerp(short, w);
    }
    if (old && a < 1) {
      if (c?.gather) {
        // Blend the grip in forearm space. The parent already carries the
        // upper arm and torso contribution, so a second world blend is wrong.
        const align = fore.clone().multiply(inverseScan.clone().invert()).multiply(old.world[15].clone().invert());
        const begin = old.hand.clone().premultiply(align);
        hand = begin.slerp(hand, a);
        offset = old.offset.clone().applyQuaternion(align).lerp(offset, a);
      } else if (exit) {
        const begin = old.world[3].clone().invert(),
          now = rot(h.chest.solved);
        hand = sweep(this.tail.path, 16, old.hand.clone().premultiply(begin), hand.premultiply(exit), a).premultiply(
          now
        );
        offset = old.offset.clone().applyQuaternion(begin).lerp(offset.applyQuaternion(exit), a).applyQuaternion(now);
      } else {
        hand =
          lifting || c?.walking || c?.travelHeavy
            ? sweep((this.cross.path ??= []), 16, old.hand, hand, a)
            : old.hand.clone().slerp(hand, a);
        offset = old.offset.clone().lerp(offset, a);
      }
      slot = old.slot.clone().slerp(slot, a);
      z = old.z + (z - old.z) * a;
    }
    // Keep enough room for the low end of a turning arc. Move the
    // attached glove and its wrist target together before seating.
    if (c?.walking && old?.lead && a < 1) {
      const axis = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
      const strength =
        smooth((old.lead.x + 0.26) / 0.37) *
        smooth((old.lead.z + 0.39) / 0.25) *
        smooth(a / 0.21) *
        smooth((1 - a) / 0.38);
      const limit = -0.24 + 0 * smooth((old.lead.x - 0.044) / 0.224) * smooth((0.14 - old.lead.z) / 0.24);
      if (axis.y < limit && strength > 0) {
        const flat = axis.clone().setY(0);
        if (flat.lengthSq() < 1e-8) flat.copy(Z);
        flat.setLength(Math.sqrt(1 - limit * limit)).setY(limit);
        const raise = q().slerp(uq(axis, flat), strength * 0.72);
        hand.premultiply(raise);
        offset.applyQuaternion(raise);
      }
    }
    if (prev) {
      hand = followTurn(
        prev.hand,
        hand,
        ride?.hand,
        dt *
          turnScale *
          ((tumbling
            ? 42
            : c?.redirect === 'rise' && c.age < 7
              ? 51
              : c?.stage === 'strike' && c.token === 'RL'
                ? 45
                : 37) +
            near * (c?.stage === 'strike' && c.token === 'RL' ? 11 : 18) +
            (ride && reversal ? 3 : 0)),
        60 * dt * turnScale
      );
      slot = prev.slot.clone().rotateTowards(slot, dt * turnScale * (ride ? 27.5 : 22));
    }
    const distal = negY.clone().applyQuaternion(fore);
    const vec = offset.lengthSq() < 1e-5 ? distal.clone() : offset.clone().normalize();
    const direction = distal.clone().applyQuaternion(q().rotateTowards(uq(distal, vec), 0.61));
    // A near-axial extension needs room for the heel to roll around
    // the fixed fingers. Open the band with the measured extension.
    const straight = smooth(
      (distal.dot(Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand)) - 0.8) / 0.138
    );
    // Both charged exits turn around the shoulder. Give the back of
    // the sleeve clearance before opening the extension band again.
    const sweepOut = c?.fromLoad ? smooth((1 - a) / 0.33) : 0;
    seatWrist(hand, slot, direction, distal, 1, straight * w * (1 - sweepOut));
    recoverGrip(h, c, hand, slot, direction, distal, save);
    offset.copy(direction).multiplyScalar(0.116);
    const prop = hand.clone().multiply(slot.clone().invert());
    const axis = Z.clone().applyQuaternion(prop);
    const point = socket.clone().add(offset).addScaledVector(axis, -z);
    if (!tumbling) {
      freeKnee(h, point, axis, socket, save);
      point.copy(socket).add(offset).addScaledVector(axis, -z);
    }
    mount.solved.compose(point, prop, unit);
    mount.relative(body);
    local(grip, mount, slot, v(0, 0, z));
    const palm = h.grip.right;
    const toward = direction.clone().negate().applyQuaternion(hand.clone().invert()).normalize();
    palm.active = true;
    palm.weight = 1;
    palm.authored = 1;
    palm.offset.setScalar(0);
    palm.shift.setScalar(0);
    palm.flex.copy(uq(heel, toward));
    palm.cB.copy(toward).multiplyScalar(0.104);
    const fill = h.graph.wrist;
    if (!palm.lining)
      Object.assign(palm, { lining: Object.assign(Object.create(fill), { cB: palm.cB, nB: v(), uB: v(), vB: v() }) });
    for (const k of ['nB', 'uB', 'vB']) palm.lining[k].copy(fill[k]).applyQuaternion(palm.flex);
    this.open = !!c || a < 0.65;
    this.repaint(h);
    Object.assign(save, { hand, offset, slot, z });
    this.last = save;
    if (!this.tail && a >= 1) this.cross = null;
    if (h.shoulderFit) {
      h.shoulderFit.strength = force;
      h.shoulderFit.clearance = force;
    }
  }
}
