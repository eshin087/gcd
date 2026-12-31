// Fixed-length two-bone reconstruction in the unleaned actor frame.
// A pole rides the shortest rotation between reach axes. Near extension,
// a few mm of noisy elbow motion must not define an entirely new bend.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { cap, ease, bell } from './phrases.js';

const v = () => new Vector3();
const axis = v(),
  dir = v(),
  from = v(),
  out = v(),
  twist = v(),
  x = v(),
  y = v();
const arc = new Quaternion(),
  spin = new Quaternion(),
  q = new Quaternion();
const Y = new Vector3(0, 1, 0),
  carried = new Quaternion(),
  root = new Quaternion();
const rolled = new Matrix4(),
  rel = new Matrix4(),
  best = new Matrix4(),
  delta = new Matrix4();
const inlet = v(),
  across = v(),
  gap = v(),
  aim = v();
const prior = new Quaternion(),
  candidate = new Quaternion();

function tangent(a, normal) {
  return a.addScaledVector(normal, -a.dot(normal)).normalize();
}
function angle(a, b, normal) {
  return Math.atan2(out.crossVectors(a, b).dot(normal), a.dot(b));
}
function signedTurn(n) {
  return Math.atan2(Math.sin(n), Math.cos(n));
}
function distanceToLast(leg, r, h, radius) {
  return x
    .copy(leg.pole)
    .applyQuaternion(arc.setFromAxisAngle(axis, r))
    .multiplyScalar(radius)
    .addScaledVector(axis, h)
    .add(leg.start)
    .distanceTo(leg.mid);
}
function orient(frame, point, oldEnd, newEnd) {
  from.subVectors(oldEnd, frame.position).normalize();
  dir.subVectors(newEnd, point).normalize();
  arc.setFromUnitVectors(from, dir);
  frame.solved.makeRotationFromQuaternion(arc).multiply(frame.source).setPosition(point);
}

export class Limb {
  source = v();
  start = v();
  goal = v();
  mid = v();
  pole = v();
  oldAxis = v();
  oldElbow = v();
  basis = new Quaternion();
  sleeve = new Quaternion();
  constructor(graph, rig, left, arm) {
    this.left = left;
    this.arm = arm;
    const limb = (arm ? rig.arms : rig.legs)[left ? 'L' : 'R'];
    this.upper = graph.add(arm ? limb.upper : limb.thigh);
    this.lower = graph.add(arm ? limb.fore : limb.shin);
    if (!arm) this.foot = graph.add(limb.foot);
    this.a = this.lower.node.position.length();
    this.b = arm ? 0.27 : limb.foot.position.length();
    this.span = this.a + this.b;
  }
  read() {
    if (this.arm) this.source.set(0, -this.b, 0).applyMatrix4(this.lower.source);
    else this.source.copy(this.foot.position);
    this.goal.copy(this.source);
  }
  solve(parent, dt, fresh, skull, open = 0, crossing = false, guide = null) {
    const { start, goal, upper, lower, pole, mid, oldAxis, a, b } = this;
    axis.subVectors(goal, start);
    const d = axis.length();
    if (d > 1e-7) axis.multiplyScalar(1 / d);
    else axis.set(0, -1, 0);
    const reach = Math.max(Math.abs(a - b) + 1e-6, Math.min(d, a + b - 1e-7));
    const h = 0.5 * (reach + ((a - b) * (a + b)) / reach);
    const radius = Math.sqrt(Math.max(0, a * a - h * h));
    goal.copy(start).addScaledVector(axis, reach);
    // Carry in the chest or pelvis frame. A shoulder turn carries both
    // arms with it, even if the sword tip is stationary in the world.
    q.setFromRotationMatrix(parent.solved);
    if (!fresh) {
      spin.copy(q).multiply(this.basis.invert());
      pole.applyQuaternion(spin);
      oldAxis.applyQuaternion(spin);
      this.oldElbow.applyQuaternion(spin);
    }
    this.basis.copy(q);
    from.subVectors(this.source, upper.position).normalize();
    dir.subVectors(lower.position, upper.position);
    dir.addScaledVector(from, -dir.dot(from));
    const clarity = ease((dir.length() - 0.008) / 0.047);
    if (!fresh) {
      arc.setFromUnitVectors(oldAxis, axis);
      pole.applyQuaternion(arc);
    }
    if (dir.lengthSq() < 1e-10) {
      if (this.arm) dir.set(this.left ? 0.5 : -0.5, -0.86, -0.23);
      else dir.set(this.left ? 0.17 : -0.17, 0, 1);
      if (Math.abs(dir.dot(from)) > 0.98) dir.set(1, 0, 0);
      tangent(dir, from);
    } else dir.normalize();
    dir.applyQuaternion(arc.setFromUnitVectors(from, axis));
    if (fresh) pole.copy(dir);
    else {
      // Use the shortest signed rotation about the reach axis. A quiet
      // elbow at full extension retains its last useful plane.
      const step = angle(pole, dir, axis);
      const rate = this.arm ? 20 : 23;
      const follow = (1 - Math.exp(-dt / (this.arm ? 0.014 : 0.009))) * (0.13 + 0.87 * clarity);
      let advance = cap(step * follow, rate * dt);
      if (this.arm && radius > 0.008) {
        // At a sudden grip change the nearest point on the new bend
        // circle is usually well away from the transported pole.
        const nearest = x.copy(this.oldElbow);
        nearest.addScaledVector(axis, -nearest.dot(axis));
        const delta = angle(pole, nearest, axis);
        const travel = y
          .copy(pole)
          .applyQuaternion(arc.setFromAxisAngle(axis, advance))
          .multiplyScalar(radius)
          .addScaledVector(axis, h)
          .distanceTo(this.oldElbow);
        const weight = ease((travel - 0.068) / 0.16);
        const stepLimit = this.radius < 0.04 ? 2.14 : oldAxis.dot(axis) < 0.5 ? 1.65 : Math.max(0.31, 22 * dt);
        advance += (cap(delta, stepLimit) - advance) * weight;
      }
      if (!this.arm && this.supported) {
        // A rapid hip reversal carries the pole with the pelvis even if
        // the shoe stays planted. Allow the authored knee to counterturn
        // when that actually shortens its path in the actor frame.
        const distance = distanceToLast(this, advance, h, radius);
        if (distance > 0.06) {
          const counter = cap(step, 0.9);
          if (distanceToLast(this, counter, h, radius) < distance) {
            advance += (counter - advance) * this.supported * ease((distance - 0.06) / 0.12);
          }
        }
      }
      if (guide) {
        const [gx, gy, gz, mix] = guide;
        const outward = tangent(y.set(gx, gy, gz).applyQuaternion(this.basis), axis);
        const steer = cap(angle(pole, outward, axis), dt * rate);
        advance += (steer - advance) * mix * ease(radius / 0.1);
      }
      if (crossing) {
        const forward = tangent(y.set(-0.48, -0.14, 1).applyQuaternion(this.basis), axis);
        advance = cap(angle(pole, forward, axis), dt * 20);
      }
      if (open > 0) {
        const outside = tangent(y.set(-1.08, -0.69, -0.09).applyQuaternion(this.basis), axis);
        const steer = cap(angle(pole, outside, axis), dt * 16);
        advance += (steer - advance) * open;
      }
      if (this.avoid) {
        // Distance from the other palm to the forearm line. Bias the
        // elbow around the fixed reach axis before the sleeve reaches it.
        const palm = y.subVectors(this.avoid, goal);
        const direction = x
          .copy(pole)
          .applyQuaternion(arc.setFromAxisAngle(axis, advance))
          .multiplyScalar(radius)
          .addScaledVector(axis, h - reach)
          .normalize();
        const toward = palm.dot(direction);
        const room = Math.sqrt(Math.max(0, palm.lengthSq() - Math.max(0, toward) ** 2));
        // The slam folds more tightly and crosses faster. Use less
        // clearance there so the arm can return below the grip in time.
        const away = tangent(palm.negate(), axis);
        const steer = cap(angle(pole, away, axis), dt * (this.slam ? 22 : 18));
        const clearance = this.slam
          ? steer > advance
            ? ease((0.155 - room) / 0.043)
            : ease((0.145 - room) / 0.045)
          : ease((0.16 - room) / 0.04);
        advance += (steer - advance) * clearance * ease((toward + 0.03) / 0.08) * ease((radius - 0.015) / 0.05);
        if (this.slam) {
          // The slower raise catches the glove in front of the chest.
          // Pick the forward route when the hand is still approaching.
          // A wrist already across the ribs must finish below instead.
          if (!this.caught) {
            this.caught = true;
            this.coarse = this.short && dt > 0.024;
            const arc = oldAxis.dot(axis);
            this.forward = ease((arc - 0.51) / 0.26) * ease((0.975 - arc) / 0.1);
          }
          const arc = this.forward * ease((0.55 - this.raise) / 0.14);
          if (arc > 0) {
            const out = tangent(y.set(-1, this.short ? 0 : -0.2, 0.8).applyQuaternion(this.basis), axis);
            advance += (cap(angle(pole, out, axis), dt * 20) - advance) * arc * ease(radius / 0.1);
          }
        }
      }
      if (skull && radius > 0.018) {
        // The transported plane sometimes runs up into the jaw on a
        // cross-body cut. Ease the elbow away in its own bend circle.
        const elbow = x
          .copy(pole)
          .applyQuaternion(arc.setFromAxisAngle(axis, advance))
          .multiplyScalar(radius)
          .addScaledVector(axis, h)
          .add(start);
        const guard = ease((0.301 - elbow.distanceTo(skull)) / 0.105);
        if (guard > 0) {
          const away = y.subVectors(start, skull);
          tangent(away, axis);
          advance += (cap(angle(pole, away, axis), dt * 20) - advance) * guard;
        }
      }
      // A long sample can skip most of the catch. For the high hand
      // start down and out. For a short catch coming from the front,
      // complete the outward turn before the second fist arrives.
      if (this.longCatch && this.raise < 0.145) {
        const weight = ease((dt - 0.019) / 0.012) * ease((0.145 - this.raise) / 0.18);
        const low = tangent(y.set(-1, -1, 0.56).applyQuaternion(this.basis), axis);
        advance += (cap(angle(pole, low, axis), dt * 30) - advance) * weight;
      }
      if (this.short && this.coarse && this.forward > 0.55) {
        const high = tangent(y.set(-1, 0.28, 0.5).applyQuaternion(this.basis), axis);
        advance += (cap(angle(pole, high, axis), dt * 42) - advance) * ease((0.54 - this.raise) / 0.18);
      }
      if (this.tuck > 0) {
        const knee = tangent(
          y.set((this.left ? 0.11 : -0.035) - this.kneeShift, 0.6, 1).applyQuaternion(this.basis),
          axis
        );
        advance += (cap(angle(pole, knee, axis), dt * 30) - advance) * this.tuck;
      }
      if (this.targetPlane) advance = cap(angle(pole, this.targetPlane, axis), dt * 20);
      pole.applyQuaternion(arc.setFromAxisAngle(axis, advance));
    }
    this.radius = radius;
    oldAxis.copy(axis);
    mid.copy(start).addScaledVector(axis, h).addScaledVector(pole, radius);
    this.oldElbow.subVectors(mid, start);
    orient(upper, start, lower.position, mid);
    // An axial flip in a raw upper-arm solve can spin the sleeve, even
    // while the forearm and palm hold still. Keep the humerus turning
    // with its shoulder and let its twist settle over the following beat.
    if (this.arm) {
      root.setFromRotationMatrix(upper.solved).normalize();
      if (!fresh) {
        carried.copy(spin).multiply(this.sleeve);
        from.copy(Y).applyQuaternion(carried);
        dir.copy(Y).applyQuaternion(root);
        carried.premultiply(arc.setFromUnitVectors(from, dir));
        root.copy(carried.rotateTowards(root, dt * 14));
      }
      this.sleeve.copy(root);
      upper.solved.makeRotationFromQuaternion(root).setPosition(start);
    }
    orient(lower, mid, this.source, goal);
    if (this.foot) {
      if (this.tuck > 0) {
        // Keep both segments on the same hinge during the turn. Otherwise
        // the thigh can still spin around the corrected leg by half a turn.
        x.crossVectors(pole, axis).normalize();
        this.hinge(upper, start, mid);
        this.hinge(lower, mid, goal);
        root.setFromRotationMatrix(this.foot.solved).slerp(arc, this.tuck);
        this.foot.solved.makeRotationFromQuaternion(root);
      }
      this.foot.solved.setPosition(goal);
      this.foot.relative(lower);
    }
    upper.relative(parent);
    lower.relative(upper);
  }
}

export class Arm extends Limb {
  rollOffset = 0;
  lastZ = v();
  lastX = v();
  lastFore = v();
  previous = new Quaternion();
  lastUpper = new Quaternion();
  swivel = new Quaternion();
  inlet = v();
  across = v();
  constructor(graph, rig, left) {
    super(graph, rig, left, true);
    if (left) this.wrist = graph.add(rig.arms.L.wrist);
    else if (graph.wrist) {
      this.fill = graph.wrist;
      this.glove = graph.add(this.fill.glove);
    }
  }
  // Reproject the chosen glove transform into bracer space.
  rims(sleeve, roll) {
    candidate.copy(prior).multiply(arc.setFromAxisAngle(Y, sleeve));
    rel.makeRotationFromQuaternion(candidate).setPosition(this.mid).invert().multiply(this.glove.source);
    best.multiplyMatrices(rel, delta.makeRotationZ(roll));
  }
  // The hand on the sword is a separate child, including its slide along
  // the grip. Keep its centre and the entire blade transform untouched.
  // Rotate the bracer around its own line to aim the sewn rim at the cuff.
  fitCuff(dt, fresh) {
    const { fill, glove } = this;
    const fore = this.previous;
    if (fresh) prior.copy(q);
    else {
      fore.premultiply(root.copy(this.sleeve).multiply(this.lastUpper.invert()));
      from.copy(Y).applyQuaternion(fore);
      dir.copy(Y).applyQuaternion(q);
      prior.setFromUnitVectors(from, dir).multiply(fore);
    }
    // Search only two axial turns. Rotating the glove about grip Z leaves
    // its centre on the hilt. Rotating the bracer about local Y leaves
    // both arm endpoints fixed. Score the real fitted rims, not an origin.
    const limit = fresh ? 0.82 : Math.PI;
    // The first airborne sweep can wind the bracer around the wrist
    // between closely spaced paints. Increase resistance to axial roll
    // across shorter steps, easing off before the second cut takes over.
    const inertia = this.highCut ? 4.5 + 2.5 * ease((1 - 60 * dt) * 2) * ease((this.highCut - 0.35) / 0.25) : 0;
    const raw = glove.node.rotation.z;
    const rapidly =
      !fresh && (this.roomCost || this.returning)
        ? ease((dir.set(1, 0, 0).transformDirection(glove.source).angleTo(this.lastX) - 1.32) / 1.05)
        : 0;
    // Avoid a half turn in the palm when the prop itself barely turns.
    // A hand swapping ends in the slam already has its own bound below.
    const steady =
      !fresh && !this.slam
        ? ease((1.42 - dir.set(1, 0, 0).transformDirection(glove.source).angleTo(this.lastX)) / 0.45)
        : 0;
    // Fit both rings together during a rapid regrip in the finishing
    // turn. Scoring the palm before picking a sleeve avoids winding
    // the bridge when both rotate across the bracer.
    const regrip = this.whirl && !fresh && Math.abs(signedTurn(raw - this.lastRaw)) > 1 ? Math.max(1.42, 85 * dt) : 0;
    let min = Infinity,
      roll = 0,
      sleeve = 0;
    for (let pass = 0; pass < 3; pass++) {
      const roll0 = roll,
        sleeve0 = sleeve;
      const n = pass ? 2 : 10,
        step = pass === 0 ? Math.PI / 10 : pass === 1 ? 0.105 : 0.035;
      const m = pass ? 2 : 7,
        rate = pass ? step * 0.94 : limit / 7;
      for (let i = -m; i <= m; i++) {
        const a = sleeve0 + i * rate;
        if (Math.abs(a) > limit + 1e-6) continue;
        candidate.copy(prior).multiply(arc.setFromAxisAngle(Y, a));
        rel.makeRotationFromQuaternion(candidate).setPosition(this.mid).invert().multiply(glove.source);
        const model = 1 - Math.abs(candidate.dot(q));
        const pressure = this.roomCost ? this.roomCost(this, candidate) : 0;
        for (let j = -n; j <= n; j++) {
          const b = roll0 + j * step;
          rolled.multiplyMatrices(rel, delta.makeRotationZ(b));
          inlet.copy(fill.nB).negate().transformDirection(rolled);
          across.copy(fill.uB).transformDirection(rolled);
          gap.copy(fill.cB).applyMatrix4(rolled).sub(fill.cA);
          const bend = 1 - inlet.dot(fill.dA);
          const error = aim.copy(gap).addScaledVector(fill.dA, -0.018).lengthSq();
          const shape = 175 * error + bend * 2.1 + model * 0.42 + 0.105 * (1 - Math.cos(b));
          let score = shape + pressure;
          if (!fresh) {
            const swing = 1 - this.inlet.dot(inlet);
            aim.copy(this.across).applyQuaternion(arc.setFromUnitVectors(this.inlet, inlet));
            const turn = 1 - aim.dot(across);
            score += (3.4 * swing + 3.55 * turn + 0.31 * a * a) * (1 - 0.78 * rapidly);
            // Carry the plate through the free aerial cuts. Prefer a short
            // turn unless it opens the cuff or folds the hand past the rim.
            if (this.highCut) {
              const stretch = Math.max(0, Math.sqrt(error) - 0.055);
              score += this.highCut * (inertia * a * a + 1800 * stretch * stretch + 45 * Math.max(0, bend - 0.82) ** 2);
            }
            if (this.recall) {
              // Quaternion dot after the trial turn around local Z.
              const dot = this.recall.w * Math.cos(b * 0.5) - this.recall.z * Math.sin(b * 0.5);
              score += 18 * Math.max(0, Math.cos(0.95) - Math.abs(dot));
            }
            if (steady) {
              const limit = this.deflect ? 0.78 : 1.37;
              score += 6 * steady * Math.max(0, Math.abs(signedTurn(raw + b - this.lastRoll)) - limit) ** 2;
            }
            if (this.chain || rapidly || regrip || (this.draw && this.release > 0)) {
              // The prop can roll nearly a half turn into a catch. Split
              // that turn between the glove and its grip instead of
              // cancelling the entire rotation in the palm.
              const travel = Math.abs(signedTurn(raw + b - this.lastRoll));
              const bound = rapidly ? 1.35 : regrip || (this.draw ? 0.92 : 0.75);
              score += (rapidly ? 3 * rapidly : 6) * Math.max(0, travel - bound) ** 2;
            }
          }
          if (score < min) {
            min = score;
            roll = b;
            sleeve = a;
            best.copy(rolled);
          }
        }
      }
    }
    // At impact the simulation can advance a fraction of a millisecond
    // per painted frame. The discrete fit must not keep rotating a still
    // palm. Limit residual axial motion, leaving the prop's own arc and
    // rapid authored regrips free. Refit both rims after limiting the turn.
    const z = dir.set(0, 0, 1).transformDirection(glove.source);
    const side = twist.set(1, 0, 0).transformDirection(glove.source);
    const long = from.copy(Y).applyQuaternion(q);
    let turn = 0,
      stretch = 0;
    if (fresh) this.release = 0;
    else {
      const swing = z.angleTo(this.lastZ);
      const input = Math.abs(signedTurn(raw - this.lastRaw));
      const motion = Math.max(swing, input, side.angleTo(this.lastX), long.angleTo(this.lastFore));
      const weight = 1 - ease((motion - 0.22) / 0.59);
      const limit = dt * 14 + swing * 1.2 + input * 1.6;
      const axial = signedTurn(raw + roll - this.lastRoll);
      const naturalRoll = roll,
        naturalSleeve = sleeve;
      let correction = (cap(axial, limit) - axial) * weight;
      sleeve += (cap(sleeve, 2 * limit) - sleeve) * weight;
      // If time nearly stopped, clear any outstanding twist over the
      // next 34 ms of normal motion. Avoid a snap on the first free draw.
      if (this.draw && dt >= 0.004 && this.release <= 0) {
        // A high refresh-rate draw can complete its stop with no residual
        // twist, then spend the entire regrip on one frame. Keep the
        // first return proportional to the measured grip movement.
        const speed = dt * 34 + 0.58 * input + 0.25 * swing;
        const smooth = cap(axial, speed) - axial;
        if (Math.abs(smooth) > Math.abs(correction)) correction = smooth;
        sleeve = cap(sleeve, 1.25 * speed);
      }
      if (this.slam) {
        // A fast axial regrip can carry the bracer along with it even
        // though the wrist has scarcely swung. Leave a wide sweep alone.
        const k = ease((input - 0.84) / 0.42) * ease((0.82 - swing) / 0.14);
        const speed = dt * 28 + 0.8 * input + 0.25 * swing;
        const smooth = cap(axial, speed) - axial;
        if (Math.abs(smooth) > Math.abs(correction)) correction += (smooth - correction) * k;
        sleeve += (cap(sleeve, 1.12 * speed) - sleeve) * k;
      }
      if (dt < 0.004) {
        if (Math.abs(correction) > 0.055) this.release = 0.034;
      } else if (this.release > 0) {
        const k = ease(this.release / 0.015),
          speed = dt * 15 + 0.25 * swing + 0.42 * input;
        const smooth = cap(axial, speed) - axial;
        if (Math.abs(smooth) > Math.abs(correction)) correction += (smooth - correction) * k;
        sleeve += (cap(sleeve, 1.3 * speed) - sleeve) * k;
        this.release -= dt;
      }
      roll += correction;
      if (roll !== naturalRoll || sleeve !== naturalSleeve) {
        // Relax the speed limit if it would stretch the visible bridge.
        const before = gap.copy(fill.cB).applyMatrix4(best).distanceTo(fill.cA);
        this.rims(sleeve, roll);
        const after = gap.copy(fill.cB).applyMatrix4(best).distanceTo(fill.cA);
        const room = Math.max(this.deflect ? 0.107 : 0.09, before + 0.012);
        if (after > room) {
          const k = (after - room) / (after - before);
          roll += (naturalRoll - roll) * k;
          sleeve += (naturalSleeve - sleeve) * k;
          this.rims(sleeve, roll);
        }
      }
      if (this.whirl) {
        // Allow the prop's own swing. Reduce extra axial twist as the
        // fitted rings pull apart or fold back into each other.
        gap.copy(fill.cB).applyMatrix4(best).sub(fill.cA);
        const length = ease((gap.length() - 0.118) / 0.045);
        const load = Math.max(length, ease((-gap.dot(fill.dA) - 0.032) / 0.022));
        const run = signedTurn(raw + roll - this.lastRoll);
        const extra = ease((Math.abs(run) - input - 0.5) / 0.7) * ease((Math.abs(run) - 1.92) / 0.48);
        const free = ease((1.33 - swing) / 0.24);
        turn = (cap(run, Math.max(0.85 * input, 1.5 - 0.82 * load)) - run) * Math.max(load, extra) * free;
        stretch = length * free;
      }
    }
    const reorient = !fresh && (this.unwind || this.lift);
    const winding = reorient ? signedTurn(raw + roll - this.lastRoll) : 0;
    const motion = !reorient ? 0 : this.unwind ? Math.abs(signedTurn(raw - this.lastRaw)) : z.angleTo(this.lastZ);
    this.lastRaw = raw;
    this.lastRoll = raw + roll;
    this.lastZ.copy(z);
    this.lastX.copy(side);
    this.lastFore.copy(long);
    this.inlet.copy(fill.nB).negate().transformDirection(best);
    this.across.copy(fill.uB).transformDirection(best);
    glove.local.copy(glove.node.matrix).multiply(delta.makeRotationZ(roll));
    q.copy(prior).multiply(arc.setFromAxisAngle(Y, sleeve));
    this.previous.copy(q);
    if (reorient) this.shareRoll(dt, winding, motion, sleeve, roll);
    else this.rollOffset = 0;
    if (turn || stretch) this.settleWhirl(turn, stretch);
  }
  // Distribute a fast regrip across adjacent draws. Save the regular
  // fit first so the next elbow and cuff retain their original arc.
  shareRoll(dt, spin, opening, sleeve, roll) {
    const previous = this.rollOffset;
    if (this.unwind) {
      // In the lunge the fitted palm can stall a quarter turn from
      // its authored grip. Unwind within the observed motion, then
      // carry a quarter of that correction into the next draw.
      const wound = ease((Math.sin(roll) - 0.94) / 0.06) * ease((0.23 - Math.abs(spin)) / 0.14);
      const relax = -Math.min(0.5, opening) * wound;
      this.rollOffset = Math.min(relax, 0.25 * previous);
    } else {
      // Let the upward swing unwind the fitted hand. Subtract what
      // it already absorbed from the catch and hold the remainder
      // through hit pause before easing back at normal speed.
      const lift = ease((opening - 0.34) / 0.35) * ease(spin / 0.09) * ease((0.48 - spin) / 0.24);
      const lead = Math.min(0.35, Math.max(0, -roll)) * lift;
      const step = spin + lead - previous;
      let offset = cap(lead + cap(step, 0.35 + 21 * dt) - step, 0.35);
      if (previous > 0 && offset < 0) offset = Math.min(0, offset + previous);
      else if (!lead && offset * previous >= 0 && Math.abs(offset) < Math.abs(previous)) {
        offset = previous + cap(offset - previous, dt < 0.004 ? 0 : 4 * dt);
      }
      this.rollOffset = offset;
    }
    if (!this.rollOffset) return;

    // Both turns are axial. Check the sewn rims before committing and
    // reduce the turn if it would stretch or fold the wrist.
    const { fill, glove } = this;
    const length = gap.copy(fill.cB).applyMatrix4(best).distanceTo(fill.cA);
    const bend = this.inlet.dot(fill.dA);
    this.rims(sleeve - 0.85 * this.rollOffset, roll + this.rollOffset);
    const stretch = gap.copy(fill.cB).applyMatrix4(best).distanceTo(fill.cA);
    const dot = inlet.copy(fill.nB).negate().transformDirection(best).dot(fill.dA);
    const room = Math.max(0.09, length + 0.005);
    let k = stretch > room ? (room - length) / (stretch - length) : 1;
    if (dot < bend && dot < 0.02) k = Math.min(k, Math.max(0, bend - 0.02) / (bend - dot));
    this.rollOffset *= k;
    glove.local.multiply(delta.makeRotationZ(this.rollOffset));
    q.multiply(arc.setFromAxisAngle(Y, -0.85 * this.rollOffset));
  }
  // The finishing turn can skip much of a handover in one draw.
  // Keep the guide intact for the next catch and its held frames.
  settleWhirl(turn, stretch) {
    const { upper, lower, mid, start, oldAxis } = this;
    if (stretch) {
      // A sudden reach change can swing the nearest elbow beyond its
      // original plane. Turn both bones around the shoulder-to-wrist
      // line, then roll the plate under the hand.
      const toward = tangent(from.subVectors(lower.position, start), oldAxis);
      const steer = stretch * cap(angle(this.pole, toward, oldAxis), 1);
      arc.setFromAxisAngle(oldAxis, steer);
      mid.sub(start).applyQuaternion(arc).add(start);
      spin.setFromRotationMatrix(upper.solved).normalize();
      root.copy(spin).invert().multiply(arc).multiply(spin);
      upper.local.multiply(delta.makeRotationFromQuaternion(root));
      upper.solved.premultiply(delta.makeRotationFromQuaternion(arc)).setPosition(start);
      q.premultiply(arc);
      q.multiply(arc.setFromAxisAngle(Y, steer * 1.7));
    } else {
      q.multiply(arc.setFromAxisAngle(Y, -turn));
    }
    this.glove.local.multiply(delta.makeRotationZ(turn));
  }
  finish(dt, fresh, drink) {
    const { lower, upper, glove, wrist } = this;
    q.setFromRotationMatrix(lower.solved).normalize();
    if (glove) this.fitCuff(dt, fresh);
    // Limit only the residual twist, never the mandatory swing to the
    // wrist target. The same axial correction is undone at a free wrist.
    if (!fresh && !drink && !glove) {
      const prev = this.previous;
      from.copy(Y).applyQuaternion(prev);
      dir.copy(Y).applyQuaternion(q);
      spin.setFromUnitVectors(from, dir).multiply(prev);
      twist.set(1, 0, 0).applyQuaternion(spin);
      const delta = angle(twist, x.set(1, 0, 0).applyQuaternion(q), dir);
      q.copy(spin).multiply(arc.setFromAxisAngle(Y, cap(delta, dt * 24)));
    }
    this.lastUpper.copy(this.sleeve);
    if (!glove) this.previous.copy(q);
    lower.solved.makeRotationFromQuaternion(q).setPosition(this.mid);
    lower.relative(upper);
    if (wrist) {
      // The physical left wrist is 24 cm from the elbow. The hand guide
      // lies 3 cm farther on. Do not move the wrist pivot to that guide.
      const n = wrist.node;
      q.copy(n.quaternion);
      if (fresh || drink) this.swivel.copy(q);
      else this.swivel.rotateTowards(q, dt * 17);
      wrist.local.compose(n.position, this.swivel, n.scale);
    }
  }
}

// In the optional skinned outfit the rigid boot meshes have been
// removed from their joints. The body still has their bind positions.
// Gather the fully foot-weighted vertices once, in boot space.
function skinnedSole(rig, foot) {
  const body = rig.root.children.find((n) => n.userData.bodySkin)?.userData.bodySkin;
  const joint = body?.nodes.indexOf(foot) ?? -1;
  if (joint < 0) return null;
  const hull = [],
    point = v();
  for (let i = 0; i < body.verts; i++) {
    if (body.idx[4 * i] !== joint || body.wts[4 * i] < 0.99999) continue;
    point.fromArray(body.rest, 3 * i).applyMatrix4(body.binv[joint]);
    if (point.y < -0.025) hull.push(point.x, point.y, point.z);
  }
  return new Float32Array(hull);
}

// Which point of a boot is lowest under `m`. A function of its own: as a
// loop inside the long one below it made an object of every number.
function lowest(sole, m) {
  let low = Infinity,
    vertex = 0;
  for (let i = 0; i < sole.length; i += 3) {
    const h = m[1] * sole[i] + m[5] * sole[i + 1] + m[9] * sole[i + 2] + m[13];
    if (h < low) {
      low = h;
      vertex = i;
    }
  }
  return vertex;
}

export class Leg extends Limb {
  ankle = v();
  anchor = v();
  mark = v();
  priorMark = v();
  supportWorld = new Matrix4();
  offset = v();
  constructor(graph, rig, left) {
    super(graph, rig, left, false);
    if (graph.palettes.length) this.skin = skinnedSole(rig, this.foot.node);
  }
  hinge(part, a, b) {
    y.subVectors(a, b).normalize();
    dir.crossVectors(x, y);
    arc.setFromRotationMatrix(delta.makeBasis(x, y, dir));
    root.setFromRotationMatrix(part.solved).slerp(arc, this.tuck);
    part.solved.makeRotationFromQuaternion(root).setPosition(a);
  }
  support(p, dt, fresh) {
    const { goal, source, start, anchor, offset, span } = this;
    let sole = p.anim.tripoFeet?.soles[this.left ? 1 : 0];
    if (sole && !sole.length) sole = this.skin;
    const m = this.foot.source.elements;
    let low = source.y - 0.09,
      vertex = 0;
    if (sole?.length) {
      vertex = lowest(sole, m);
      low = m[1] * sole[vertex] + m[5] * sole[vertex + 1] + m[9] * sole[vertex + 2] + m[13];
    }
    const loco = p.anim.key === 'loco' || p.state === 'heal' || (p.state === 'block' && p.anim.key !== 'clash');
    const near = low < 0.024 && source.y < 0.139 && p.position.y < 0.025;
    if (fresh) {
      this.planted = false;
      this.tilt = 0;
      offset.set(0, 0, 0);
    }
    // A low passing foot can still be in swing. Only seed support on a
    // true lock, in the upright actor frame before the camera shear.
    const own = p.anim.lockRun?.holds ? p.anim.lockRun.feet : null; // (the run with a foe locked on plants its own)
    const lock = near && loco && sole?.length && (own ? own[this.left ? 1 : 0].on : p.anim.feet?.[this.left ? 1 : 0]?.lock);
    const planted = lock && low < (this.planted ? 0.015 : 0.009);
    if (planted) {
      const model = p.rig.root;
      const world = this.supportWorld.compose(model.position, model.quaternion, model.scale);
      // Keep the same boot vertex even when another is now marginally
      // lower. Let the landing finish decelerating before pinning it.
      if (!this.planted) this.mark.fromArray(sole, vertex);
      from.copy(this.mark).applyMatrix4(this.foot.source);
      out.copy(from).applyMatrix4(world);
      if (!this.planted) {
        anchor.copy(from).add(offset).applyMatrix4(world);
        this.landing = true;
      } else if (this.landing) {
        const step = Math.hypot(out.x - this.priorMark.x, out.z - this.priorMark.z);
        const slip = ease((step / Math.max(dt, 0.0001) - 0.53) / 0.2);
        anchor.lerp(out, slip);
        this.landing = slip > 0;
      }
      this.priorMark.copy(out);
      x.copy(anchor)
        .applyMatrix4(world.invert())
        .sub(from)
        .setY(0)
        .clampLength(0, 0.046 * span);
      // As a planted leg approaches full extension, lift the heel about
      // the same toe rather than pulling the ankle back across the floor.
      const foot = this.foot.solved;
      const distance = y
        .copy(source)
        .add(x)
        .setY(source.y - low)
        .distanceTo(start);
      let angle = 0;
      if (distance > span - 0.004 && this.mark.z > 0.065) {
        axis.set(1, 0, 0).transformDirection(foot);
        dir.subVectors(source, from);
        const gain = out.crossVectors(axis, dir).dot(twist.subVectors(start, y).normalize());
        angle = Math.min(0.25, Math.max(0, (distance - span + 0.004) / Math.max(0.068, gain)));
      }
      this.tilt += cap(angle - this.tilt, dt * 11);
      if (this.tilt > 1e-5) {
        foot.multiply(delta.makeRotationX(this.tilt));
        x.add(from).sub(y.copy(this.mark).applyMatrix4(foot)).setY(0);
        const e = foot.elements;
        low = Infinity;
        for (let j = 0; j < sole.length; j += 3) {
          low = Math.min(low, e[1] * sole[j] + e[5] * sole[j + 1] + e[9] * sole[j + 2] + e[13]);
        }
      }
      offset.copy(x);
    } else {
      // Preserve the takeoff direction as the leg leaves support.
      const release = Math.exp(-dt / 0.026);
      offset.multiplyScalar(release);
      this.tilt *= release;
      if (this.tilt > 1e-5) this.foot.solved.multiply(delta.makeRotationX(this.tilt));
    }
    this.planted = planted;
    goal.add(offset);
    if (planted) goal.y -= low;
    else if (low < 0) goal.y -= Math.max(-0.055, low);
    else if (near && loco) goal.y -= low * (1 - ease((low - 0.011) / 0.013));
    this.supported = !fresh && near && this.near ? 1 - ease((this.ankle.distanceTo(goal) - 0.01) / 0.04) : 0;
    this.near = near;
    this.tuck = 0;
    if (p.state === 'flurry' && p.flurryAnim.pose === 'flip' && p.flurryAnim.air) {
      // Rising borrows plFlip, then reverses its pitch after the foot
      // targets have been transformed. Tuck in the actual forward turn.
      // Stagger the heels slightly to leave room for the passing wrists.
      const f = 0.14 + 0.86 * p.flurryAnim.u;
      // Let the open hand pass the left knee. Both knees shift to the
      // right so the left shin clears the other thigh during the tuck.
      this.kneeShift = (this.left ? 0.18 : 0.04) * bell(f, 0.18, 0.34, 0.5);
      this.tuck = ease((f - 0.14) / 0.1) * ease((0.96 - f) / 0.17);
      const heel = x.set(this.left ? 0.135 : -0.11, this.left ? -0.325 : -0.34, this.left ? 0.26 : 0.24);
      const landing = y.set(this.left ? 0.18 : -0.2, -0.63, this.left ? 0.22 : -0.12);
      heel.lerp(landing, ease((f - 0.575) / 0.245)).applyMatrix4(p.rig.body.matrix);
      goal.lerp(heel, this.tuck);
    }
    this.ankle.copy(goal);
    if (p.state === 'attack' && p.atk?.def.name === 'sprintSlash') {
      const { def: d, t } = p.atk,
        w = d.windup,
        b = d.active;
      if (!this.left) goal.y += 0.044 * bell(t, w * 0.44, w * 1.15, w + 0.9 * b);
      else {
        const u = (t - w - 0.31 * b) / (0.69 * b + 0.26 * d.recovery);
        const k = ease(u / 0.23) * ease((1 - u) / 0.22);
        goal.z += k * ((span / 0.89) * (-0.64 + 1.09 * ease(u)) - goal.z);
        goal.y += k * ((span / 0.89) * (0.125 + 0.125 * ease((1 - u) / 0.83) + 0.055 * Math.sin(Math.PI * u)) - goal.y);
      }
    }
  }
}
