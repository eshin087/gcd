import { recovery } from './recovery.js';
import { chargeWalk } from './chargeWalk.js';
// One solution drives the body, boot soles, scanned wrist, articulated glove,
// mounted prop and the effect emitter used by the presentation pass.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CHARGE } from '../combat.js';
import { fitGait, tread } from './gait.js';
import { Takes } from './level.js';
import { Cant } from './cant.js';
import { SleeveTurn } from './sleeveTurn.js';
import { along, clasp, near } from './freeArm.js';
import { Hold, WAY, Way } from './way.js';
import { Carry } from './carry.js';
import { refined } from '../refine.js';
import { GUARD_ARM, guardRow } from '../heroStance.js';
import { fitRest, blendDeparture } from './restPose.js';
import { solePlant, transfer, fitStance, fitKnee } from './footing.js';
import { seatWrist } from './handClearance.js';
import { clearance } from './bodyClearance.js';
import { AttackClock } from './clock.js';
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
const leaving = new Hold();
const foot = new Matrix4();
/** `?cleanJoin=a`: a way of its own for the sword arm wherever nothing authored joins two poses (way.js). */
const clean = () => refined('cleanJoin') !== '0';
/**
 * One cut into another that is not the next of its own chain (`unwind`). `gather`: rad, a chest with further to go than
 * this into a heavy or a charge gathers over `heavy` ticks. `rate`: rad a tick, about as fast as his chest goes round
 * into anything else; `roll`: and the most ticks a roll gives that. `long`: ticks, a turn into a roll that takes longer
 * than this has the ground let go of his boots, and his thighs of his sword hand, by and by.
 */
const UNWIND = { gather: 0.9, heavy: 13.6, rate: 0.35, roll: 8, tuck: 12, long: 4.5 };
// (a roll's get-up with no foe locked on is the approved one, `?rollRise=b`)
const rising = (p) => p.anim.fromKey === 'roll' && !p.lockOn;

// Keep the attack clock and its H/RH identity intact. While the button
// is down, aim the incoming stride at the same C sample the charge will
// inherit (clock.js). The running tap's overhead windup faces away from
// that coil. Start it only on release, from the last displayed pose.
function runningHeavy(c, arriving) {
  if (!c || c.stage !== 'strike' || c.study || c.gather || (c.token !== 'H' && c.token !== 'RH')) return c;
  if (arriving && c.switched && c.atk?.pending) c.runGather = true;
  if (!c.runGather) return c;
  if (c.atk.pending) {
    const hold = CHARGE.hold * 60;
    // RH's sample numbers start at 62. Traverse the low part of C to
    // its latest entry at 39 instead of starting fully wound up.
    const frame = c.token === 'RH' ? 22 + 17 * smooth(c.age / hold) : clamp(c.frame, 20, 39);
    return { ...c, token: 'C', frame, enter: hold - 1 };
  }
  c.runGather = false;
  const room = (c.atk.def.windup - c.atk.t) * 60;
  return { ...c, switched: true, enter: clamp(0.85 * room, 1, 8) };
}

// Keep axial turns independent of blade aim. Evaluate corrections after the
// authored seat solve on its own time, so hit pause or a shorter render tick
// does not integrate an extra correction. Preserve the socket and grip length.
function recoverGrip(h, c, hand, slot, dir, distal, save, baked, whole, kept) {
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
  if (!baked) { // (a level take has this turn in it already: level.js)
    let socket = get(5);
    if (kept && c.weight < 1) {
      // (`?thrust=e`: the take was made for this turn, so the two go out of him together)
      turn.slerp(q().identity(), 1 - c.weight);
      socket = Math.atan2(Math.sin(socket), Math.cos(socket)) * c.weight;
    }
    hand.premultiply(turn);
    dir.applyQuaternion(turn);
    slot.premultiply(q().setFromAxisAngle(Z, -socket));
  }
  if (whole) return; // (and `?thrust=b` the sleeve's)
  const lower = h.right.lower;
  const sleeve = q().setFromAxisAngle(distal, get(6)).multiply(rot(lower.solved));
  lower.solved.compose(pos(lower.solved), sleeve, unit);
  lower.relative(h.right.upper);
  save.nodes[15] = lower.local.clone();
  save.world[15] = sleeve;
}

const one = 1 / 16384;
const upright = v(0, 1, 0);
class Reader {
  use(track, takes) {
    const { samples, stride, count } = takes.get(track.token, track.stage);
    const f = clamp(track.frame, 0, count - 1);
    this.data = samples;
    this.i = Math.floor(f) * stride;
    this.j = Math.min(count - 1, Math.floor(f) + 1) * stride;
    this.w = f - Math.floor(f);
    // Another stance under the same blade (AttackClock._stands): the hips, the legs and the feet of a second frame, turned about
    // the upright axis. The waist takes up the difference, so that everything above it stays where it was. On the way there both
    // feet are off the floor.
    const to = track.stands;
    this.under = null;
    if (to?.k > 0) {
      this.under = this.second ??= new Reader();
      this.under.use(to, takes);
      this.share = to.k;
      this.turned = q().setFromAxisAngle(upright, to.turn);
    }
    // (on its way from one take into another that goes the same way: clock.js `lean`)
    const { lean } = track;
    this.part = lean ? 1 - smooth(lean.u) : 0;
    if (lean) (this.other ??= new Reader()).use({ token: lean.token, stage: track.stage, frame: track.frame + lean.by }, takes);
  }
  float(k) {
    let own = (this.data[this.i + k] * (1 - this.w) + this.data[this.j + k] * this.w) * one;
    if (this.part) own += (this.other.float(k) - own) * this.part;
    if (!this.under || (k > 2 && k < 74)) return own;
    const to = this.under.float(k);
    return k < 3 ? own + (to - own) * this.share : this.share < 1 ? 0 : to;
  }
  vec(k) {
    return v(this.float(k), this.float(k + 1), this.float(k + 2));
  }
  orient(k) {
    const own = this.joint(k);
    if (!this.under) return own;
    if (k === 3) return own.slerp(this.under.joint(3).premultiply(this.turned), this.share);
    if (k === 7) return this.orient(3).invert().multiply(this.joint(3)).multiply(own);
    return k > 18 && k < 43 ? own.slerp(this.under.joint(k), this.share) : own;
  }
  joint(k) {
    const own = q()
      .fromArray(this.data, this.i + k)
      .normalize()
      .slerp(
        q()
          .fromArray(this.data, this.j + k)
          .normalize(),
        this.w
      );
    return this.part ? own.slerp(this.other.orient(k), this.part) : own;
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
  if (!study && c?.token === 'RH' && c.stage === 'strike' && c.atk) {
    const beat = c.atk.t * 60;
    const enter = left ? 9.6 : 0.95,
      exit = left ? 16.2 : 10.7;
    // The right boot may still be behind the hip on a native stride.
    // Allow it to swing through before pinning the heavy's first plant.
    const load = left ? 2 : c.fromSprint ? 5.7 : 2.5;
    const stabilise = smooth((beat - enter) / load) * smooth(1 - (beat - exit) / (left ? 3.9 : 5.7));
    if (stabilise > 0) {
      const root = h.rig.root.matrixWorld;
      if (!cache.brake || cache.brake.owner !== c.atk) {
        const loc = shoe.clone();
        loc.x = left ? 0.148 : -0.144;
        loc.z = left ? 0.19 : 0.156;
        cache.brake = { owner: c.atk, mark: loc.applyMatrix4(root) };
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
function freeKnee(h, center, axis, socket, save, share = 1) {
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
  const line = socket.clone().add(change.clampLength(0, 0.102).multiplyScalar(share)).sub(start);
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
/** How far to his left something of his faces, rad. */
const faces = (w) => {
  const side = v(1, 0, 0).applyQuaternion(w);
  return Math.atan2(-side.z, side.x);
};
/** A drawn pose as it stands in the axes of a root that has turned by `-a` under it. `spin`: that turn, the way round
 *  that his hips and his chest have less of it to go. A cut leaves them wound up to one side, and half a turn into a roll
 *  away from his foe took his chest over 200 degrees round where 110 did. */
function carried(old, a) {
  const turn = q().setFromAxisAngle(v(0, 1, 0), a),
    hips = faces(old.world[1]),
    chest = faces(old.world[3]),
    go = (x) => Math.abs(hips + x) + Math.abs(chest + x),
    other = a - 2 * Math.PI * Math.sign(a);
  return {
    ...old,
    spin: go(other) < go(a) ? other : a,
    nodes: old.nodes.map((m, i) => (i ? m : mat().makeRotationFromQuaternion(turn).multiply(m))),
    world: old.world.map((w) => w.clone().premultiply(turn)),
    hand: old.hand.clone().premultiply(turn),
    offset: old.offset.clone().applyQuaternion(turn),
    lead: old.lead?.clone().applyQuaternion(turn),
  };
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
  cant = new Cant();
  constructor(game) {
    this.game = game;
    this.clock = new AttackClock(game);
    this.sleeve = new SleeveTurn(game.player);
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
    const { glove, lower } = h.right;
    // (`?cleanJoin=a`: his arm may still be on its way into the run, way.js: as it is drawn there)
    const where = h.handover.way ? 'solved' : 'source',
      slot = h.handover.way ? glove.local : glove.node.matrix;
    dst.hand.setFromRotationMatrix(glove[where]).normalize();
    dst.offset.setFromMatrixPosition(glove[where]).sub(dst.socket.copy(edge).applyMatrix4(lower[where]));
    dst.slot.setFromRotationMatrix(slot).normalize();
    dst.z = slot.elements[14];
  }
  fold(h, p, dt) {
    const previous = this.moving;
    this.moving = null;
    // (a blade held in a beam is no stride: his feet are down where its stance has them, as in a guard)
    const ready =
      this.stride?.stage !== 'hold' &&
      !this.stride?.stands &&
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
      this.planes = null;
      this.contacts = null;
      this.marks = null;
      this.readySteps = 1;
      this.ground = null;
      if (clean()) {
        this.bridge(h, p, dt);
        this.keep(h);
      }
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
    // (a way to a pose that is itself still on the move has that pose at its own pace)
    const owned = clean() && !!(this.tail?.way || (h.handover.way && !h.handover.way.first));
    this.handoff = blendDeparture(h, p, dt, this.stride, this.handoff, owned);
    if (clean()) this.bridge(h, p, dt);
    h.freeRoom = p.anim.lockRun?.clear(p.anim, p.anim.cur[45]) ?? 1; // (P.twoHand)
    clearance(h);
    if (clean() && !this.stride) this.settle(h);
    // A walking cancel can start a new chain on the first frame after
    // a release finishes. The last seated pose and the idle solver's
    // unblended target can both be stale. Keep the actual drawn one.
    const early = this.stride?.stage === 'settle' && this.stride.token[0] === 'L' && this.stride.elapsed <= 2;
    const braking = !this.stride && this.contacts?.[0]?.runOut;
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
    if (clean()) this.keep(h);
  }
  // His trunk and legs as they are drawn, the steps fitted to the floor in them (gait.js). A move without those steps
  // that breaks into a cut starts from there, not from where the cut's own track has his feet.
  keep(h) {
    if (!this.nodes) return;
    this.drawn ??= Array.from({ length: 11 }, mat);
    this.drawn.forEach((m, i) => m.copy(this.nodes[i][0].local));
  }
  // How far the foot with the longer way to go is from where he stands now (m).
  step(h) {
    let far = 0;
    for (const i of [7, 10]) {
      foot.copy(this.drawn[0]);
      for (const k of [1, i - 2, i - 1, i]) foot.multiply(this.drawn[k]);
      const to = this.nodes[i][0].solved.elements;
      far = Math.max(far, Math.hypot(foot.elements[12] - to[12], foot.elements[14] - to[14]));
    }
    return far;
  }
  /** As he was drawn last, whatever drew him: his trunk and legs (`keep`), his arms and the sword in them (way.js). */
  lately(h) {
    const { drawn, free } = h.handover;
    const nodes = [...this.drawn, ...free.drawn, drawn.upper, drawn.lower].map((m) => m.clone());
    const at = new Map();
    const world = this.nodes.map(([frame, parent], i) => {
      const m = nodes[i].clone();
      if (parent) m.premultiply(at.get(parent));
      at.set(frame, m);
      return rot(m);
    });
    return {
      nodes,
      world,
      hand: world[3].clone().multiply(drawn.hand),
      offset: drawn.dir.clone().multiplyScalar(0.116).applyQuaternion(world[3]),
      slot: drawn.slot.clone(),
      z: drawn.z,
    };
  }
  standing(old) {
    if (!clean() || !this.drawn) return old;
    this.cache = [{}, {}];
    this.ground = this.contacts = null;
    return { ...old, nodes: old.nodes.map((m, i) => (i < 11 ? this.drawn[i].clone() : m)) };
  }
  // What draws him changes here with nothing of its own to join the two (way.js).
  bridge(h, p, dt) {
    const loco = p.state === 'idle' || p.state === 'run' || p.state === 'sprint';
    const source = this.stride ? 'take' : this.tail ? 'tail' : loco ? 'loco' : p.state;
    const own = source === 'take' || source === 'tail' || p.state === 'parry';
    // (a guard comes up out of a run or a roll in the time the approved one takes out of his stance; round 1's was up in five frames)
    const hold = refined('heroStance'), { drawn, known } = h.handover, guard = GUARD_ARM[guardRow(p.anim)]?.blade;
    let rise = source === 'block' && hold !== 'a' ? 60 * p.anim.blendDur : 0;
    // (round 3's: and the longer the further it has to come round. In the same time its point went 0.7 m in a frame, out of a run
    // to his right)
    if (rise && guard && known && h.handover.source !== source) rise = Math.max(rise, WAY.far * v().copy(drawn.blade).transformDirection(drawn.chest).angleTo(v(...guard)));
    const going = h.handover.apply(h, source, own, dt, p.anim.armsIn, rise);
    // The second hand closes on the hilt when the hilt has come.
    h.handover.closing = !!h.pair.hand?.node.visible;
    this.reaching = going && h.handover.closing;
    if (this.reaching) h.actionPose.present(h, false);
  }
  /** How far his arms are kept off his own legs (`clearance`). Turning into a roll the sword hand goes from one side of his
   *  thigh to the other in a frame or two: pushed off it to the one side and then to the other it went 80 cm in a tick, so
   *  it is let past, and kept off again as he gets there. */
  get apart() {
    const { cross } = this;
    if (this.stride?.stage !== 'roll' || !cross?.way || !(cross.span > UNWIND.long)) return 1;
    return 1 - smooth(cross.time / 2.5) + smooth((cross.time - cross.span + 4) / 4);
  }
  // A move that starts next starts from the arms as they are drawn, not from where they were still going.
  settle(h) {
    const { idle } = this;
    if (!idle || this.last || !this.nodes || h.pair.hand?.node.visible) return;
    for (let i = 11; i < this.nodes.length; i++) {
      const [frame] = this.nodes[i];
      idle.nodes[i].copy(frame.local);
      idle.world[i].copy(rot(frame.solved));
    }
    const grip = h.right.glove.local,
      held = h.entry.mount.solved.clone().multiply(grip);
    idle.hand.copy(rot(held));
    idle.offset.copy(pos(held)).sub(edge.clone().applyMatrix4(h.right.lower.solved));
    idle.slot.copy(rot(grip));
    idle.z = grip.elements[14];
  }
  reset() {
    this.cant.reset();
    this.sleeve.reset();
    this.brace = null;
    this.steps = null;
    this.moving = null;
    this.contacts = null;
    this.marks = null;
    this.readySteps = 1;
    this.ground = null;
    this.wasHeld = false;
    this.handoff = null;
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
    this.aside = null;
    this.open = this.reaching = false;
    this.was = '';
  }
  repaint(h) {
    if (this.open || this.seated || this.reaching) h.actionPose.present(h, this.seated);
  }
  // Out of one cut into the next. The next winds up on his other side as often as not, and four frames took his chest
  // round to there: 200 degrees of it for a charge after the running heavy, 67 of them in one frame. The further it has
  // to go the longer it has, up to all the time there is: a heavy and a charge gather as they do out of a light.
  // His sword arm goes there on a way of its own (way.js), `round` ticks at the most.
  // (and the same out of a run round his foe, a step back or a guard, `old`, when his chest is that far off)
  unwind(c, old) {
    if (c.match || c.fromSprint || c.at !== undefined) return; // (`at`: into a beam, he has the way there and the time for it of his own: clock.js `_into`)
    const r = this.sample,
      room = c.stage === 'roll' ? UNWIND.roll : (c.preparation ?? c.span);
    r.use(c, this.takes);
    const far = old.world[3].angleTo(r.orient(3).multiply(r.orient(7)).multiply(r.orient(11)));
    if (old !== this.last && far < UNWIND.gather) return;
    // (over in a roll the sword goes with his ribs, not after them through the floor)
    if (c.stage === 'roll') c.round = UNWIND.tuck;
    if ((c.token[0] !== 'H' && c.token[0] !== 'C') || c.gather || old !== this.last)
      c.enter = Math.max(c.enter, Math.min(room, (1.5 * far) / UNWIND.rate));
    else if (far > UNWIND.gather) {
      c.gather = true;
      c.enter = Math.max(c.enter, UNWIND.heavy);
      c.round = c.stage === 'charge' ? WAY.longest : room - 1;
    } else if (this.cross?.way) c.round = room - 1; // (let go before he has got there)
  }
  // A take's own pose, as `save` keeps one: where the way into it goes.
  taken(out) {
    const r = this.sample,
      turn = q();
    out.nodes[0].makeTranslation(r.float(0), r.float(1) + 0.1, r.float(2));
    for (const i of [1, 2, 3, 14, 15]) {
      const [{ node }, , idx] = this.nodes[i],
        own = r.orient(idx);
      out.nodes[i].compose(node.position, own, node.scale);
      turn.multiply(own);
      if (i === 3) out.world[3].copy(turn);
    }
    turn.multiply(inverseScan);
    out.hand.copy(turn).multiply(r.orient(63));
    out.slot.copy(r.orient(67));
    out.offset.copy(r.vec(71)).normalize().applyQuaternion(turn);
    return out;
  }
  // What a join carries on from (carry.js): every joint's own turn, his hips' place, and the fist on his forearm. Of a pose
  // kept from a frame before (`save`), or of a take as it is read now.
  parts(old) {
    if (!old) {
      const r = this.sample;
      return {
        turns: [q(), ...this.nodes.slice(1).map(([, , idx]) => r.orient(idx)), r.orient(63), r.orient(67)],
        moves: [v(r.float(0), r.float(1) + 0.1, r.float(2)), r.vec(71).normalize().multiplyScalar(0.116), v()],
      };
    }
    const fore = old.world[15].clone().multiply(inverseScan).invert();
    return {
      turns: [...old.nodes.map(rot), fore.clone().multiply(old.hand), old.slot.clone()],
      moves: [pos(old.nodes[0]), old.offset.clone().applyQuaternion(fore), v(0, 0, old.z)],
    };
  }
  carry(c, ticks) {
    const { old } = this.cross, r = this.sample, { before } = this,
      step = before?.of === old ? before.ticks : 0,
      at = (back) => (r.use({ ...c, frame: Math.max(0, c.frame - back * (c.pull?.rate ?? 0)) }, this.takes), this.parts());
    const now = this.parts(old), goal = at(ticks), blade = v(), chest = q(), end = q();
    const out = new Carry(now, step ? this.parts(before.pose) : null, step, goal, step ? at(ticks + step) : null);
    // (how long it takes: by how far his chest, his hands and the sword have to go)
    const there = this.taken({ nodes: Array.from({ length: 16 }, mat), world: [, , , q()], hand: q(), slot: q(), offset: v(), z: 0 });
    const place = (o) => {
      let m = o.nodes[0].clone();
      for (const i of [1, 2, 3, 14, 15]) m.multiply(o.nodes[i]);
      return edge.clone().applyMatrix4(m);
    };
    chest.copy(old.world[3]);
    end.copy(there.world[3]);
    blade.copy(Z).applyQuaternion(old.slot.clone().invert()).applyQuaternion(old.hand);
    out.last(place(old).distanceTo(place(there)), chest.angleTo(end), blade.angleTo(v(0, 0, 1).applyQuaternion(there.slot.clone().invert()).applyQuaternion(there.hand)));
    r.use(c, this.takes);
    return out;
  }
  apply(h, p, dt, fresh, fingers, fromSprint) {
    if (fresh) this.reset();
    if (fromSprint) this.idle = this.sprint;
    this.seated = false;
    h.grip.poseJoin = null;
    h.approachWeight = 0;
    h.departStep = 1;
    h.grip.gripRelease = 0;
    let c = this.clock.sample(p, dt);
    // Preserve the last real support and sword orientation through the
    // opening seven ticks. The authored strike clock continues underneath.
    if (fromSprint && (c?.token === 'RL' || c?.token === 'RH')) {
      c.fromSprint = true;
      c.enter = 7;
    }
    // A tap while slowing down must start at the visible pose, even after
    // the game state has already changed to idle.
    if (c?.switched && this.moving?.braking && ['L', 'H', 'RL'].includes(c.token)) {
      c.fromBrake = true;
      if (c.token === 'L') c.walking = true;
      c.enter = Math.max(c.enter, 4.89);
    }
    // Running to his left with a foe locked on his chest is half a turn from
    // where a cut winds up. Bring it round over the windup, not its first step.
    const across = p.anim.lockRun;
    if (across && c?.switched && c.stage === 'strike' && !this.last)
      c.enter += (c.token === 'L' ? 3.8 : 5) * smooth((across.chest - 0.1) / 0.9) * across.share(p.anim);
    // A roll turns his root onto its way in one tick. Out of a cut, and with a
    // foe locked on out of anything, he goes into it from where he was drawn,
    // not from that much further round.
    const stands = h.rig.root.matrixWorld.elements,
      yaw = Math.atan2(stands[8], stands[10]);
    let eased = clean();
    if (c?.switched && c.stage === 'roll') {
      const locked = across?.turned || 0;
      eased ||= !!locked;
      if (this.last) {
        this.last = this.standing(this.last);
        const turn = locked || (clean() ? near(this.yaw - yaw) : 0);
        if (turn) this.last = carried(this.last, turn);
      } else if (locked && this.idle) this.idle = carried(this.idle, locked);
    }
    this.swung = near(this.yaw - yaw) || 0;
    this.yaw = yaw;
    if (across) across.turned = 0;
    this.takes ??= new Takes((this.nodes ??= anchors(h)));
    const old = this.last ?? (p.lockOn ? this.idle : null);
    if (eased && c?.switched && !c.study && old && !c.carry) this.unwind(c, old);
    if (p.anim.tripoClip?.sw?.runGather) c = runningHeavy(c, fromSprint || this.moving);
    this.stride = c;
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
    if (c?.walking && dt * 60 > 1.0001 && c.age < 12 && !this.arriving) {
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
    const moving = (c?.walking || c?.fromBrake || c?.runGather) && c.switched ? this.moving : null;
    const arrival = c?.token === 'H' && !c.gather && c.switched && !c.study ? this.moving : null;
    // A first charge can be interrupted with the arm extended in front.
    // Its continuation ends behind the hip and needs a different exit.
    const lifting = c?.fromLoad && !c.swept;
    this.nodes ??= anchors(h);
    this.takes ??= new Takes(this.nodes);
    this.cant.free();
    this.sleeve.free();
    const mount = h.entry.mount,
      grip = h.right.glove,
      body = h.body,
      r = this.sample;
    let ticks = dt * 60; // (how far on a way into a take is: `cross.time`)
    if (!c || (c.switched && !(this.aside?.span > this.aside?.t))) this.aside = null;
    const late = !!this.aside && c.switched; // (let go while the sword is still on its way down past him)
    const refuse = p.anim.toss?.eff || p.state === 'dead' || p.state === 'deathblow' || p.atk?.rip || p.atk?.exec;
    if (!c) {
      this.steps = null;
      h.actionPose.apply(h, p, dt, fresh, fingers);
      if (!refuse) fitRest(h, p, dt);
      // (`?cleanJoin=a`, a blow parried: he goes onto it from where he is drawn, whatever drew him there, in the frames of
      // its freeze. A second one parried out of the first is the simulated figure's own)
      const struck = clean() && !refuse && p.anim.key === 'parry' && this.was !== 'parry' && h.handover.known;
      this.was = p.anim.key;
      if (struck && !this.last && p.anim.armsIn) this.last = fresh || !this.drawn ? this.idle : this.lately(h);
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
      if (!this.tail || struck) {
        const unwind = this.last.world[3].angleTo(rot(h.chest.solved));
        const loco = p.state === 'idle' || p.state === 'run' || p.state === 'sprint';
        this.tail = {
          old: loco ? this.last : this.standing(this.last),
          path: [],
          // (a hand on the hilt stays there)
          held: struck && !this.open && !this.reaching && h.handover.closing && !!h.pair.hand?.node.visible,
          t: 0,
          n:
            p.state === 'idle'
              ? clean() && !rising(p)
                ? Math.max(4 + 8 * smooth((unwind - 0.35) / 1.25), Math.min(13, this.step(h) / 0.06))
                : 4
              : p.state === 'parry' || (p.state === 'roll' && !clean())
                ? 3
                : 7 + 5 * smooth((unwind - 0.35) / 1.25),
        };
      }
      if (struck) {
        const { tail } = this;
        // (his root faces the blow at once, 30 degrees round out of a run: he turns there in those frames, too)
        if (this.swung) tail.old = carried(tail.old, this.swung);
        tail.key = 'parry';
        tail.since = 0;
        tail.way = new Way(h, h.handover.drawn, refined('heroStance') === 'a' ? 1 : WAY.parry.least, { kind: 'parry' });
        tail.free = h.handover.free;
        tail.free.leave(h, tail.n, true, 'parry', tail.n);
      } else if (clean() && p.state !== 'parry' && !p.anim.unposed && (this.tail.way || !rising(p))) {
        // (out of a thrust, the sword still held level in his fist, his hand and the sword come down to where they go. A
        // guard is up with his ribs, and goes up with them)
        const { tail } = this,
          { key } = p.anim,
          steady = key !== 'block' && (tail.t ? !!tail.way?.steady : this.cant.on),
          how = { hurry: WAY.hurry[key], kind: key, steady };
        if (!tail.t) {
          this.cant.begin();
          tail.way = new Way(h, leaving.kept(this.last), tail.n, how);
          tail.since = 0;
        } else if (tail.way && key !== tail.key && p.anim.armsIn && h.handover.known) {
          // (a guard only tapped, a step back pressed at once: he is bound for somewhere else now, from where he is drawn)
          tail.way = new Way(h, h.handover.drawn, Math.max(WAY.least.any, tail.n - tail.t), how);
          tail.since = tail.t;
          tail.free = h.handover.free;
          tail.free.leave(h, tail.way.n, true, key);
        }
        tail.key = key;
      }
      if (!p.anim.unposed) this.tail.t += dt * 60; // (unposed: there is nothing to return to yet but the cut)
      const { n, since, way, free } = this.tail;
      if (this.tail.t >= Math.max(n, way ? since + Math.max(way.n, free?.n ?? 0) : 0)) {
        this.open = false;
        this.last = null;
        this.tail = null;
        return;
      }
      // (where this return is going to: a crossing out of a parry is found there, HeroPose.stage)
      if (p.state === 'parry') this.tail.to = [...this.nodes.map(([f]) => f), mount, grip].map((f) => [f, f.local.clone()]);
    } else {
      this.tail = null;
      h.actionPose.reset();
      r.use(c, this.takes);
      if (c.stage === 'settle' && c.weight < 1) fitRest(h, p, dt);
      if (c.switched || c.cycle) {
        this.cant.begin();
        const out = late ? this.cross?.way?.tuck : 0;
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
        if (c.carry && this.cross.old) {
          this.cross.carry = this.carry(c, dt * 60);
          this.cross.span = this.cross.carry.n;
        }
        if (c.round) {
          const goal = this.taken({ nodes: Array.from({ length: 16 }, mat), world: [, , , q()], hand: q(), slot: q(), offset: v(), z: 0 });
          this.cross.way = new Way(h, leaving.kept(this.last ?? this.cross.old), c.enter, { goal, most: c.round, out });
          c.lowExit = 0;
          if (this.cross.way.past && h.handover.known) this.aside = h.handover.free;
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
        ticks *= pending || c.slow ? 1 - 0.345 * smooth(((c.slow ?? c.age) - 1) / 5) : 1;
        this.cross.time += ticks;
        if (this.cross.carry) this.cross.carry.t = this.cross.time;
      }
      // A slow frame must not consume two opening poses at once. Keep
      // the entry interval fixed even if the same pose is repainted.
      if (this.cross && lifting) this.cross.time = c.age + Math.min(1, this.cross.lead + 0.1 * c.age);
    }
    // A hurried swing whose blade is at its shot now (HeroMotion.arrive). One that turns in a beam never left it.
    const free = this.arriving && !c?.wind ? Math.PI : 0;
    if (free) this.cross = null;
    this.arriving = false;
    let w = c?.weight ?? 0;
    const old = this.tail?.old ?? this.cross?.old;
    const u = this.cross ? clamp(this.cross.time / this.cross.span) : 1;
    // Short ease at either end with an almost constant-speed middle.
    const ramp = c?.soft ? 0.4 : 0.185;
    const blend = u < ramp ? (u * u) / (2 * ramp) : u > 1 - ramp ? 1 - ramp - (1 - u) ** 2 / (2 * ramp) : u - ramp / 2;
    const a = this.tail ? along(this.tail.key === 'parry' ? 'parry' : '', this.tail.t / this.tail.n)
      : c?.gather || c?.runGather ? blend / (1 - ramp) : smooth(u);
    if (!old) w *= a;
    // (the sword arm's own way back: round him, and as long as that takes)
    let way = this.tail?.way;
    if (way) {
      const { tail } = this;
      way.t = tail.t - tail.since;
      if (way.aim(h) && way.t > 0 && way.kind !== 'parry' && h.handover.known) {
        // (the hold he is going to has changed over in one tick, as a resting hand's does: from how he is drawn, then)
        // (and not home before his ribs are)
        const left = Math.max(WAY.least.any, tail.n - tail.t);
        way = tail.way = new Way(h, h.handover.drawn, left, { hurry: WAY.hurry[tail.key], kind: tail.key, steady: way.steady });
        tail.since = tail.t - dt * 60;
        way.t = dt * 60;
      }
    } else if (this.cross?.way) {
      way = this.cross.way;
      way.t = Math.min(way.n, this.cross.time);
      this.taken(way.goal);
      way.aim(h);
    }
    const home = way ? way.share : a;
    if (this.tail && way?.steady) this.cant.ease(Math.min(1, this.tail.t / (this.tail.since + way.n)));
    const mixIn = (prev, target) => (old && a < 1 ? mix(prev, target, a) : target);
    const carry = this.tail || this.cross?.carry?.done ? null : this.cross?.carry;
    const force = this.tail ? 1 - a : w;
    const baseG = mat().multiplyMatrices(mount.solved, grip.local);
    const hilt = this.tail?.held ? mount.solved.clone() : null;
    const returning = c?.stage === 'settle' && w < 1;
    const exit = this.tail ? rot(h.chest.solved).invert() : null;
    const inlet0 = returning || exit ? pos(baseG).sub(edge.clone().applyMatrix4(h.right.lower.solved)) : null;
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
      // (bound for somewhere else since: the free arm has a way of its own to there, below)
      const loose = (this.tail?.free || this.aside) && i > 10 && i < 14;
      if (loose) m = this.aside ? m : node.local.clone();
      else if (exit) {
        const last = old.nodes[i],
          turn = sweep(this.tail.path, i, rot(last), rot(m), idx >= 55 ? home : a);
        m = mat().compose(pos(last).lerp(pos(m), a), turn, unit);
      } else if (carry) {
        const own = i ? pos(m) : carry.move(0, pos(m));
        m = mat().compose(own, carry.turn(i, rot(m)), unit);
      } else if (c?.gather && old && a < 1) {
        // Preserve the turning direction even when the sampled start crosses
        // a half-turn during the blend. Do not pass through the guard pose.
        const last = old.nodes[i];
        m = mat().compose(pos(last).lerp(pos(m), a), sweep((this.cross.path ??= []), i, rot(last), rot(m), a), unit);
      } else {
        const goal = m;
        m = mixIn(old?.nodes[i], m);
        if (idx < 0 && old?.spin && a < 1) {
          const from = rot(old.nodes[0]).premultiply(q().setFromAxisAngle(v(0, 1, 0), -old.spin));
          m.compose(pos(m), from.slerp(rot(goal), a).premultiply(q().setFromAxisAngle(v(0, 1, 0), old.spin * (1 - a))), unit);
        }
      }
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
      if (idx < 0 && prev?.nodes?.[0] && striking && !c.study && c.token[0] === 'L' && !free) {
        const start = prev.nodes[0].elements[13];
        const amount = m.elements[13] - start;
        const span = (amount > 0 ? 0.097 : 0.127) * dt * 60;
        if (Math.abs(amount) > span)
          m.elements[13] = start + Math.sign(amount) * Math.max(span, Math.abs(amount) - 0.148);
      }
      const at = idx < 0 ? pos(m) : node.node.position;
      const orientation = rot(m);
      if (prev?.world[i] && idx >= 43 && !loose) {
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
          free || speed * dt * turnScale,
          free || dt * turnScale * (stepIn ? (idx === 55 ? 36 : 43) : idx === 55 ? 52 : idx === 59 ? 57 : 43)
        );
        orientation.copy(base.invert().multiply(turn));
      }
      local(node, parent, orientation, at);
      save.nodes.push(node.local.clone());
      save.world.push(rot(node.solved));
    }
    if (way) {
      if (way.kind === 'parry') way.still(h.chest.solved);
      else if (this.tail?.since) way.arm(h, home); // (bound for somewhere else since: from how it was drawn then, not in the cut)
      way.place(h, home, dt * 60);
      const free = this.tail?.free;
      if (!hilt) free?.carry(h, p.anim.unposed ? 0 : dt * 60);
      for (const i of free ? [11, 12, 13, 14, 15] : [14, 15]) {
        save.nodes[i].copy(this.nodes[i][0].local);
        save.world[i].copy(rot(this.nodes[i][0].solved));
      }
    }
    if (this.aside) {
      if (late) this.aside.hasten(h, way ? way.n : c.enter);
      else if (c.switched) this.aside.aside(h, way.n);
      if (!this.aside.carry(h, ticks)) this.aside = null;
      for (const i of [11, 12, 13]) {
        save.nodes[i].copy(this.nodes[i][0].local);
        save.world[i].copy(rot(this.nodes[i][0].solved));
      }
    }
    // (a roll he has to turn into is off the floor before he is all the way round: the boots let go meanwhile, not in the
    // one tick he goes over)
    const lift = tumbling && this.cross?.way && this.cross.span > UNWIND.long ? 1 - smooth((this.cross.time - 1) / 5.5) : 1;
    if (legs)
      for (let j = 0; j < 2; j++)
        plant(h, p, h.feet[j], this.cache[j], c ? r.float(74 + j) : 1, force * lift, legs, c?.study, c);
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
        returning || (c?.travelHeavy && c.age < 8) || ((c?.redirect === 'rise' || c?.walking || c?.runGather) && a < 1)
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
    if (old && home < 1) {
      if (carry) {
        const back = fore.clone().invert();
        hand = fore.clone().multiply(carry.turn(16, back.clone().multiply(hand)));
        offset = carry.move(1, offset.applyQuaternion(back)).applyQuaternion(fore);
      } else if (c?.gather && !way) {
        // Blend the grip in forearm space. The parent already carries the
        // upper arm and torso contribution, so a second world blend is wrong.
        const align = fore.clone().multiply(inverseScan.clone().invert()).multiply(old.world[15].clone().invert());
        const begin = old.hand.clone().premultiply(align);
        hand = begin.slerp(hand, a);
        offset = old.offset.clone().applyQuaternion(align).lerp(offset, a);
      } else if (way) {
        hand = way.grasp(h, home, q());
        offset = way.palm(h, home, v()).multiplyScalar(0.116);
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
      const begin = way?.rides ? way.from.z : old.z; // (he may be on another way since: from where that set out)
      slot = carry ? carry.turn(17, slot) : way?.rides ? way.slid(slot, home, q()) : old.slot.clone().slerp(slot, home);
      z = carry ? carry.move(2, v(0, 0, z)).z : begin + (z - begin) * home;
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
    // `?thrust=a`: the tilt a level blow asks for, read off the take itself, before any limit on how fast an arm turns.
    let level = null;
    const held = prev && c ? this.takes.share(c.token, c.frame, c.stage) : 0;
    if (held > 0) {
      const aim = Z.clone().applyQuaternion(r.orient(67).invert());
      for (const k of [63, 0, 59, 55, 11, 7, 3]) aim.applyQuaternion(k ? r.orient(k) : inverseScan);
      const now = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
      level = Math.asin(clamp(now.y, -1, 1));
      level += (Math.asin(clamp(aim.y, -1, 1)) - level) * w * a;
    }
    // (a blow he parries is met in time, however far that is)
    if (prev && way?.kind !== 'parry') {
      // (over in a roll the fist goes with his trunk, and has its own turn on top of that)
      const over = tumbling && this.cross?.way ? rot(h.chest.solved).multiply(prev.world[3].clone().invert()) : null;
      hand = followTurn(
        prev.hand,
        hand,
        ride?.hand ?? over,
        free || dt *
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
        free || 60 * dt * turnScale
      );
      slot = prev.slot.clone().rotateTowards(slot, free || dt * turnScale * (ride ? 27.5 : 22));
    }
    // An arm that is late round the swing takes the short way, which dips the blade on its way to a level line. It may be
    // late sideways. Its tilt stays the take's.
    if (level !== null) {
      const now = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
      const across = v(-now.z, 0, now.x);
      if (across.lengthSq() > 0.05) {
        const tilt = q().setFromAxisAngle(across.normalize(), (level - Math.asin(clamp(now.y, -1, 1))) * held);
        hand.premultiply(tilt);
        offset.applyQuaternion(tilt);
      }
    }
    const distal = negY.clone().applyQuaternion(fore);
    const vec = offset.lengthSq() < 1e-5 ? distal.clone() : offset.clone().normalize();
    // (at the end of a way back the wrist is held as the pose he comes to holds it)
    const own = way && !c ? smooth((home - 0.5) / 0.5) : 0;
    // (`?thrust=b` has the wrist where the glove can be already: level.js)
    const seated = c ? this.takes.seated(c.token, c.frame, c.stage) : 0;
    const direction = distal.clone().applyQuaternion(q().rotateTowards(uq(distal, vec), 0.61 + 0.2 * seated + own));
    // A near-axial extension needs room for the heel to roll around
    // the fixed fingers. Open the band with the measured extension.
    const straight = smooth(
      (distal.dot(Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand)) - 0.8) / 0.138
    );
    // Both charged exits turn around the shoulder. Give the back of
    // the sleeve clearance before opening the extension band again.
    const sweepOut = c?.fromLoad ? smooth((1 - a) / 0.33) : 0;
    // (out of a level thrust that room closes over the whole way home: all at once, it tipped the sword up for three ticks)
    const band = way?.steady && !c ? straight * (1 - home) : straight * w * (1 - sweepOut);
    seatWrist(hand, slot, direction, distal, 1 - own, band);
    recoverGrip(h, c, hand, slot, direction, distal, save, !!c && this.takes.baked(c.token), !!c && this.takes.whole(c.token), !!c && this.takes.kept(c.token));
    if (way) way.bend(h, hand, slot, direction, dt * 60);
    offset.copy(direction).multiplyScalar(0.116);
    if (way) way.lift(hand, slot, socket.y + offset.y, z, home);
    const prop = hand.clone().multiply(slot.clone().invert());
    const axis = Z.clone().applyQuaternion(prop);
    const point = socket.clone().add(offset).addScaledVector(axis, -z);
    if (!tumbling) {
      freeKnee(h, point, axis, socket, save, way && !c ? 1 - home : 1);
      point.copy(socket).add(offset).addScaledVector(axis, -z);
    }
    mount.solved.compose(point, prop, unit);
    mount.relative(body);
    local(grip, mount, slot, v(0, 0, z));
    // (`?thrust=e`: the hand is the take's, and the sword lies level in it, as it is shown: cant.js)
    const line = c && this.takes.line(c.token, c.frame, c.stage, axis);
    if (line) this.cant.aim(mount, grip, hand, line, w, old ? a : 1);
    const cloth = c && this.takes.cloth(c.token, c.frame, c.stage);
    if (cloth) this.sleeve.aim(cloth.turn, cloth.much * w);
    if (hilt) {
      clasp(h, hilt, mount.solved);
      for (const i of [11, 12, 13]) {
        save.nodes[i].copy(this.nodes[i][0].local);
        save.world[i].copy(rot(this.nodes[i][0].solved));
      }
    }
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
    this.open = !hilt && (!!c || !!way || a < 0.65);
    this.repaint(h);
    Object.assign(save, { hand, offset, slot, z });
    this.before = { of: save, pose: this.last ?? this.idle, ticks: dt * 60 };
    this.last = save;
    if (!this.before.pose) this.before = null;
    if (!this.tail && a >= 1 && home >= 1) this.cross = null;
    if (h.shoulderFit) {
      h.shoulderFit.strength = force;
      h.shoulderFit.clearance = force;
    }
  }
}
