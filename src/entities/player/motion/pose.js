// One reversible pass between the last simulation step and the WebGL draw.
// The optional early gather ends before the first cue. The simulation's
// root, weapon, trails, pose clocks and collision samples never change.
import { Matrix4, Quaternion, Euler, Vector3 } from 'three';
import { TRIPO_ARM_WRIST } from '../tripoHand.js';
import { ActorHeading } from './heading.js';
import { SwordPerformance } from './performance.js';
import { nativeSprint } from './clock.js';
import { sprintStep } from './gait.js';
import { RunCarry } from './runCarry.js';
import { Graph } from './graph.js';
import { Entry, canEase } from './entry.js';
import { Phrase, ease, bell } from './phrases.js';
import { fitChain } from './chain.js';
import { ActionPose } from './trajectory.js';
import { fitReach } from './reach.js';
import { carryArm } from './extension.js';
import { fitFold } from './fold.js';
import { AirPose } from './air.js';
import { Arm, Leg } from './limbs.js';
import { Grip } from './grip.js';
import { Release } from './release.js';
import { foldRoll, rollWrist, rollShoulder } from './roll.js';
import { Drape } from './drape.js';
import { cloakOption } from './cloak.js';
import { Pair, sleeveRoom, fadeGrip, easeMount } from './pair.js';
import { Handover } from './way.js';
import { refined } from '../refine.js';

// P.twoHand in the production animator's pose array.
const twoHand = 45;
// Elbow directions in the ribs' coordinate system, then blend weight.
// A rolling draw keeps more of the authored tuck than a two-hand vault.
const below = [0.1, -1, -0.2, 1];
const roll = [-1, -0.2, 0.15, 0.7],
  vault = [-1, 0.3, 0.3, 1];
const tuck = [-0.22, -1, 0.5, 1],
  pass = [-1, -0.2, 1, 1];
const rad = Math.PI / 180;
const rotation = new Euler(0, 0, 0, 'YXZ'),
  q = new Quaternion();
const turn = new Quaternion(),
  target = new Quaternion(),
  neck = new Quaternion(),
  lean = new Quaternion();
const rotate = new Matrix4(),
  deltaTurn = new Matrix4(),
  chestAt = new Vector3(),
  shoulder = new Vector3();
const v = new Vector3(),
  pivot = new Vector3(),
  offset = new Vector3();

// The open glove bakes the rest turn into its mirrored vertices.
// Express the mounted glove in that same wrist frame at release.
const [wx, wy, wz, ww] = TRIPO_ARM_WRIST;
const freeBasis = new Quaternion(-wx, wy, wz, ww).normalize();
const restForearm = new Vector3(0, 1, 0).applyQuaternion(freeBasis);
const restAngle = Math.atan2(restForearm.y, restForearm.x);

export class HeroPose {
  heading = new ActorHeading();
  airPose = new AirPose();
  release = new Release();
  handover = new Handover();
  phrase = new Phrase();
  transform = new Matrix4();
  position = new Vector3();
  gaze = new Quaternion();
  free = new Vector3();
  gather = [-1, -0.6, 0, 0];
  otherGrip = new Vector3();
  gripEnd = new Vector3();
  gripTurn = new Quaternion();
  ribs = new Quaternion();
  skull = new Vector3();
  rawFace = new Vector3();
  constructor(game) {
    this.actionPose = new ActionPose();
    this.performance = new SwordPerformance(game);
    const r = (this.rig = game.player.rig);
    const graph = (this.graph = new Graph(r));
    graph.cant = this.performance.cant;
    graph.sleeve = this.performance.sleeve;
    this.body = graph.add(r.body);
    this.entry = new Entry(graph, r);
    this.grip = new Grip(r);
    this.grip.cant = this.performance.cant;
    this.pelvis = graph.add(r.pelvis);
    this.spine = graph.add(r.spine);
    this.chest = graph.add(r.chest);
    this.head = graph.add(r.head);
    this.left = new Arm(graph, r, true);
    this.right = new Arm(graph, r, false);
    this.pair = new Pair(graph);
    this.feet = [new Leg(graph, r, true), new Leg(graph, r, false)];
    this.drape = new Drape(graph, r, this.left, this.right);
    this.reset();
  }
  reset() {
    this.elapsed = NaN;
    this.sprinting = false;
    this.passing = this.raised = this.coupled = this.returning = false;
    this.phrase.reset();
    this.actionPose?.reset?.();
    this.performance.reset();
  }
  // The joints alone, for a crossing to be solved on. `arriving`: where an
  // unfinished return is going to, rather than how far it has come, until his
  // sword is there.
  stage(arriving) {
    const { tail } = this.performance,
      to = arriving && !(tail?.way?.share >= 1) && tail?.to;
    if (!to) return this.graph.pose();
    const { cant } = this.graph;
    for (const [frame, local] of to) {
      this.local ??= new Matrix4();
      this.local.copy(frame.local);
      frame.local.copy(local);
      local.copy(this.local);
    }
    this.graph.cant = null; // (his sword is back on the line of his fist by then)
    try {
      return this.graph.pose();
    } finally {
      this.graph.cant = cant;
      for (const [frame, local] of to) {
        this.local.copy(frame.local);
        frame.local.copy(local);
        local.copy(this.local);
      }
    }
  }
  restore() {
    this.heading.restore();
    try {
      this.grip.restore();
    } finally {
      try {
        this.graph.restore();
      } finally {
        this.carry?.restore();
        this.actionPose?.restore?.();
      }
    }
  }
  apply(p, meta, entry, fingers = true, deferred = false) {
    const { graph, rig, position, left, right, feet } = this;
    const time = p.anim.time,
      dt = time - this.elapsed;
    // The stock parry deliberately arrives over real frames while the
    // ordinary clock is nearly stopped. Follow only its elapsed approach.
    const arrive = p.state === 'parry' && p.anim.arriveDur > 0 ? p.anim.arriveT : 0;
    const approach = Math.max(0, Math.min(0.05, arrive - (this.arrival || 0)));
    // A draw finisher deliberately crosses several metres in one step.
    // Release the planted feet there, while preserving actor-space arcs.
    const leap = position.distanceToSquared(p.position) > 4;
    const continuing =
      (p.atk && (this.attack === p.atk || p.atk.rip?.db)) ||
      ((this.state === 'flurry' || this.state === 'plunge') && (p.state === 'flurry' || p.state === 'plunge'));
    const oldGather = this.entry.changed && (!entry || !canEase(p));
    // Six simulation substeps at the display limit can sum to slightly
    // more than 0.1 s. Keep the current action through that slow draw.
    const restart = !(dt >= 0 && dt <= 0.1 + 1e-6) || (leap && !continuing) || (dt === 0 && oldGather);
    if (!(dt >= 0 && dt <= 0.1 + 1e-6)) graph.cloth.fresh = true;
    else graph.cloth.dt += Math.max(dt, approach);
    graph.cloth.blow(p);
    this.heading.present(p, rig.root, dt, restart);
    if (p.anim.tripoClip?.sw?.carry) this.carry ??= new RunCarry();
    const carried = this.carry?.apply(p, dt, restart);
    // Let an outgoing attack or roll finish its return. Only refresh the
    // normally complete sprint skin for a foot correction or a new carry.
    if (nativeSprint(p) && right.glove && (restart || this.sprinting || (dt > 0 && !this.performance.last))) {
      if (restart) this.handover.reset();
      if (restart || !this.sprinting) this.reset();
      if (!this.sprinting || dt > 0) {
        graph.read();
        this.bridged = sprintStep(this, p, this.sprinting ? dt : 0);
        if (carried) {
          if (!this.bridged) for (const f of graph.frames) f.local.copy(f.node.matrix);
          this.drape.follow(p, dt, restart || !this.sprinting);
          this.bridged = true;
        }
        // (`?cleanJoin=a`: into the run from wherever the last move left his arms)
        if (refined('cleanJoin') !== '0') {
          if (!this.bridged) for (const f of graph.frames) f.local.copy(f.node.matrix);
          if (this.handover.apply(this, 'sprint', false, dt)) this.bridged = true;
          this.handover.note(this);
        }
        this.performance.rememberSprint(this, this.bridged);
        // (the cloth hangs on the drawn figure alone: draw it here too)
        if (!this.bridged && cloakOption()) {
          for (const f of graph.frames) f.local.copy(f.node.matrix);
          this.bridged = true;
        }
      }
      this.sprinting = true;
      this.entry.changed = false;
      this.elapsed = time;
      this.attack = p.atk;
      this.state = p.state;
      position.copy(p.position);
      meta.dt = restart ? 0 : dt;
      meta.entry = false;
      meta.pitch = meta.side = meta.yaw = meta.dip = meta.lift = 0;
      graph.inversion = graph.withFloor = false;
      graph.bodyLift = 0;
      meta.applied = this.bridged && (deferred || graph.show());
      return;
    }
    // Start clean filters without losing the last visible step or the
    // heading used to ease a lock-on turn into a running attack.
    const fromSprint = this.sprinting && !restart;
    const fresh = restart || fromSprint;
    if (!fresh && dt === 0 && !approach) {
      // Paused film, second camera, or extra paint. Never advance a filter.
      this.report(meta, 0);
      this.pair.present();
      this.actionPose?.repaint(this);
      this.performance.repaint(this);
      meta.applied = deferred || graph.show();
      return;
    }
    if (restart) this.handover.reset();
    if (fresh) this.reset();
    const delta = fresh ? 1 / 60 : Math.max(dt, approach);
    this.arrival = arrive;
    graph.read();
    this.body.local.copy(this.body.source);
    left.read();
    right.read();
    for (const leg of feet) leg.read();

    this.entry.apply(p, right, this.body, delta, fresh || leap, entry);
    // The mounted fist finishes sliding into the opening plunge.
    // Let the authored join establish both forearms before fitting them.
    const drop = p.state === 'plunge';
    const lift = !drop || p.pl.phase > 1 ? 1 : p.pl.phase === 0 ? 0 : ease((p.pl.t - 0.053) / 0.13);
    if (right.glove && !p.anim.toss?.eff && rig.sword.userData.gripAnchor && drop) {
      v.copy(rig.sword.userData.gripAnchor).applyMatrix4(right.glove.source);
      v.sub(right.upper.position).clampLength(0, right.span).add(right.upper.position);
      right.goal.lerp(v, ease((right.goal.distanceTo(v) - 0.012) / 0.066));
    }
    this.release.prepare(p, this, fresh);
    const engaged = graph.off?.mesh.visible;
    const drive = rollShoulder(p, this.phrase.sample(p, delta), engaged);
    this.side = drive[1];
    if (engaged) {
      // The actual Tripo glove rides the grip, not the wrist joint. Aim
      // at its measured socket only when the second glove is drawn.
      const socket = v.copy(graph.off.end).applyMatrix4(graph.off.mesh.matrixWorld).applyMatrix4(graph.inverse);
      left.goal.lerp(socket.applyMatrix4(this.entry.change), 0.86);
      left.goal.sub(left.upper.position).clampLength(0, left.span).add(left.upper.position);
    }
    this.rawFace.set(0, 0.095, 0.036).applyMatrix4(this.head.source);
    this.faceRoom = Math.min(0.228, this.rawFace.distanceTo(right.goal) - 0.005);
    this.crossing = p.state === 'parry' && p.deflect?.knock;
    // At the last airborne cut the off hand crosses in actor space as
    // the whole actor reverses. Carry the authored elbow through that
    // change of basis rather than sweeping it across the chest.
    const aerial = p.state === 'flurry' && p.flurry.air;
    const cut = p.state === 'flurry' && (!engaged || aerial) && Math.cos(p.yaw - this.facing) < 0;
    // (`?cleanJoin=a`: his arms are given where they are going at once, and the free one is taken there round him, its
    // elbow with it: freeArm.js. Coming back out of a cut it still has that cut's own return, until he is bound for
    // somewhere else)
    const { tail } = this.performance,
      bound = p.anim.armsIn && (!tail || !!tail.free || (!!tail.way && tail.key !== p.anim.key && this.handover.known)),
      off = bound && this.key !== p.anim.key;
    this.key = p.anim.key;
    this.torso(p, drive, engaged, delta, fresh);
    // The first free hand after a deflection opens while the chest
    // turns into the drawing cut. Keep the cuff on its original side
    // and ease the fingertips up as they uncurl above the grip.
    if (!fresh && !engaged && this.state === 'parry' && p.state === 'attack' && p.anim.atkAnim?.clip === 'drawCut') {
      const side = ease((left.source.x - 0.2) / 0.14);
      left.goal.lerp(left.source, 0.58 * side);
      left.goal.y += 0.018 * side * ease((p.anim.cur[twoHand] - 0.48) / 0.11);
    }
    // Keep a free hand travelling through an abrupt exit. Preserve every
    // constrained pose, including the flask, grip and the push off the floor.
    const rel = v.copy(left.goal).applyMatrix4(rotate.copy(this.chest.solved).invert());
    if (
      !engaged &&
      !fresh &&
      !cut &&
      !bound &&
      p.anim.cur[twoHand] < 0.3 &&
      p.state !== 'heal' &&
      p.state !== 'knockdown' &&
      p.state !== 'dead'
    ) {
      rel
        .sub(this.free)
        .clampLength(0, (aerial ? 11.6 : 7.5) * delta)
        .add(this.free);
      left.goal.copy(rel).applyMatrix4(this.chest.solved);
    }
    this.free.copy(rel);
    // Solve the mounted glove after the right plate has its final roll.
    const clip = p.state === 'attack' ? p.anim.atkAnim?.clip : '';
    // The palm rises through the end of cut three. Bring the elbow down
    // outside the ribs before the thrust so it never pivots over the hood.
    const open = clip === 'flipCut' ? ease((p.atk.t - p.atk.def.windup) / 0.082) : clip === 'straightThrustB' ? 1 : 0;
    // Anticipate the next fold while the elbow still has a choice of
    // bend plane. On the last step the fixed wrist leaves no such room.
    const fl = p.state === 'flurry' && p.flurry.i === p.flurry.cuts && p.flurryAnim;
    const rising =
      fl &&
      p.flurry.art === 'rising' &&
      fl.clip === 'risingSlash' &&
      ((fl.pose === 'cut' && fl.u > 1.5) || (fl.pose === 'flip' && fl.u < 0.22));
    if (p.state !== 'ghostep') {
      this.passing = !!fl && p.flurry.art === 'passing' && fl.pose === 'cut' && fl.u > 2;
    }
    // Keep the elbow nearer the ribs on the facing change. Open only
    // as the player comes out of the held cut into the recovery step.
    let guide = this.passing ? (fl ? tuck : pass) : rising ? vault : clip === 'rollCut' && !p.atk?.rip ? roll : null;
    this.gather[0] = -1;
    if (clip === 'slam' && p.atk.def.name === 'earthbreaker') {
      // The two palms close as the wrist drops from the last straight
      // thrust. Let the elbow fall below the glove before the raise.
      const u = p.atk.t / p.atk.def.windup;
      const hand = v.copy(right.goal).applyMatrix4(rotate.copy(this.chest.solved).invert());
      const fold = ease((hand.x + 0.1) / 0.08) * ease((0.42 - u) / 0.14);
      const catchUp = ease((u - 0.155) / 0.03) * ease((0.46 - u) / 0.15);
      guide = this.gather;
      guide[1] = -0.6 - 0.25 * fold;
      guide[2] = -0.32 * fold;
      guide[3] = catchUp + fold * (1 - catchUp);
    }
    // On a two-hand thrust and the old slam the sliding palm passes
    // under the opposite sleeve. Keep room for the second fist as the
    // grip closes. Earthbreaker uses the same clip with a different catch.
    const slam = clip === 'slam' && !p.atk.rip && !p.atk.exec;
    right.slam = slam && p.atk.def.name === 'slam';
    const u = slam ? p.atk.t / p.atk.def.windup : 0;
    right.longCatch = slam && !right.slam;
    right.short = right.slam && p.atk.def.windup < 0.3;
    if (slam) {
      // A high catch and a quick low catch descend on different sides
      // of the bracer. Keep the elbow out until the joined hands part.
      const high = !right.slam;
      const weight = ease((u - (high ? 0.58 : 1.16)) / 0.23) * ease((2.75 - u) / 0.31);
      if (weight > 0) {
        guide = this.gather;
        guide[1] = high ? 0.92 : -1;
        guide[2] = high ? -0.25 : 0.6;
        guide[3] = weight;
      }
    }
    if (p.anim.key === 'guardBreak' && p.state === 'stagger') {
      // Catch the elbow low before the hand leaves the broken guard.
      guide = this.gather;
      guide[0] = -0.3;
      guide[1] = -0.48;
      guide[2] = -1;
      guide[3] = ease(p.stateT / 0.018) * ease((0.34 - p.stateT) / 0.13);
    }
    // A deflected wrist unwinds out of the closed guard. Let the elbow
    // fall under the returning palm before the grip turns back over.
    this.returning =
      !fresh && p.state === 'idle' && p.stateT < 0.36 && (this.state === 'parry' ? this.knocked : this.returning);
    this.knocked = this.crossing;
    if (this.returning) {
      guide = this.gather;
      guide[0] = -0.19;
      guide[1] = -0.18;
      guide[2] = 1;
      guide[3] = ease((p.stateT - 0.025) / 0.09) * ease((0.36 - p.stateT) / 0.13);
    }
    const thrust = clip === 'heavyThrustGrip';
    const crossingGrip = thrust || right.slam;
    if (fresh || this.attack !== p.atk) this.joined = false;
    if (thrust && engaged) this.joined = true;
    // When the right bracer has turned inward on the final thrust,
    // start opening the elbow as the support glove leaves the grip.
    const finish =
      !fresh && p.state === 'heavy' && p.atk?.def.name === 'db:thrust' && p.atk.t > p.atk.def.windup + p.atk.def.active;
    const release = finish && this.pair.turnR < 0;
    if (release || (thrust && this.joined && !engaged)) {
      const hold = p.anim.cur[twoHand];
      guide = this.gather;
      guide[1] = -0.32;
      guide[2] = 0.32;
      guide[3] = release ? ease((1 - hold) / 0.055) * ease((hold - 0.83) / 0.08) : ease((hold - 0.34) / 0.53);
    }
    if (this.attack !== p.atk || fresh) right.coarse = right.caught = false;
    right.raise = u;
    right.avoid =
      u < 0.6 &&
      crossingGrip &&
      graph.off &&
      (engaged || (!this.joined && p.anim.cur[twoHand] > 0.4 && p.anim.gripSwapK > 0.07)) &&
      this.otherGrip
        .setFromMatrixPosition(graph.off.mesh.matrixWorld)
        .applyMatrix4(graph.inverse)
        .applyMatrix4(this.entry.change);
    // Open the right elbow on a rising cut while the second hand rides
    // underneath it. A closing horizontal sweep needs the opposite tilt.
    const raised = clip === 'heavyRise' || (!fresh && this.raised && p.state === 'idle' && p.stateT < 0.16);
    this.raised = raised;
    if (raised || clip === 'heavySweep') {
      guide = this.gather;
      const lower = raised ? 0 : ease((p.atk.t / p.atk.def.windup - 0.52) / 0.25);
      guide[0] = -1 + 1.3 * lower;
      guide[1] = raised ? 0.25 : -lower;
      guide[2] = raised ? 0.4 : -0.8 + 0.4 * lower;
      guide[3] = p.state === 'idle' ? ease((0.16 - p.stateT) / 0.09) : 1;
    }
    const sweep = clip === 'heavySweep' && p.atk.t < p.atk.def.windup;
    if (!engaged && (raised || sweep || (right.short && u < 1))) {
      // Clear the opening fingers beneath the hilt. The legacy catch
      // approaches from across the ribs, the rising swing lets go above.
      const amount = ease((p.anim.cur[twoHand] - 0.22) / 0.43);
      if (sweep) v.set(0.06, -0.125, 0.03);
      else v.set(raised ? 0.036 : 0.075, -0.07, 0.04);
      v.multiplyScalar(amount).applyQuaternion(this.ribs);
      left.goal.add(v).sub(left.start).clampLength(0, left.span).add(left.start);
    }
    right.deflect = this.crossing;
    right.returning = this.returning;
    right.chain = clip === 'straightThrustB' && entry;
    right.draw = clip === 'drawCut';
    right.lift =
      clip === 'heavyRise' && p.atk.def.name === 'slam' && engaged && p.atk.t < p.atk.def.windup + p.atk.def.active;
    right.unwind = clip === 'lunge' && p.atk.def.name === 'stab' && this.entry.changed;
    right.whirl = p.state === 'attack' && p.atk?.def?.name === 'db:whirl';
    this.pair.sweep = clip === 'heavySweep' && !sweep && p.atk.t < p.atk.def.windup + 0.5 * p.atk.def.active;
    guide = this.airPose.prepare(p, this, engaged, guide);
    const folded = foldRoll(p, this, engaged, delta, fresh);
    right.solve(this.chest, delta, fresh, this.skull, open, this.crossing, folded?.right || guide);
    right.roomCost = null;
    if (lift < 1) easeMount(this, lift);
    right.finish(delta, fresh, false);
    const closed =
      this.returning ||
      slam ||
      p.state === 'iai' ||
      clip === 'heavyRise' ||
      clip === 'heavySweep' ||
      (p.state === 'heavy' && p.atk?.def.name?.endsWith('thrust')) ||
      (!fresh && this.coupled && p.state === 'idle' && engaged);
    // If the palm is still tucked under the grip when recovery starts,
    // catch up before the plates meet and let it relax as the grip opens.
    const releasing = finish && Math.abs(graph.off?.foreA - restAngle) < 1e-5;
    if (!releasing || !engaged || this.attack !== p.atk) this.pair.tucked = false;
    this.pair.unwrap = this.pair.relax = 0;
    if (releasing && engaged) {
      const t = p.atk.t - p.atk.def.windup - p.atk.def.active;
      if (t < 0.009 && this.pair.swivel < 0.6) this.pair.tucked = true;
      if (this.pair.tucked) {
        this.pair.unwrap = ease((0.05 - t) / 0.019) * ease((1.58 - this.pair.swivel) / 0.15);
        this.pair.relax = ease((1 - p.anim.cur[twoHand]) / 0.034);
      }
    }
    this.pair.solve(this, delta, fresh, engaged, closed, right.short);
    const gathering = right.slam && !right.short;
    this.coupled = closed && engaged;
    left.solve(this.chest, delta, fresh || cut || off, null, 0, false, gathering ? below : folded?.left || null);
    left.finish(delta, fresh || cut || off, p.state === 'heal');
    if (folded) rollWrist(left, folded.align);
    const flick =
      p.state === 'idle' &&
      !engaged &&
      p.anim.cur[twoHand] > 0.99 &&
      p.anim.fidget?.name === 'comboFlick' &&
      !p.anim.fidget.cut;
    const gap = lift >= 1 ? sleeveRoom(this, delta, fresh || cut, finish && engaged, flick) : 0;
    if (!releasing || this.attack !== p.atk) this.heldAt = NaN;
    if (releasing) this.openGrip(p.atk.t, engaged, p.anim.cur[twoHand], gap);
    if (lift < 1) fadeGrip(this, lift);
    for (const leg of feet) {
      leg.start.copy(leg.upper.position).sub(offset);
      leg.support(p, delta, fresh || leap);
      leg.solve(this.pelvis, delta, fresh);
    }
    this.airPose.finish(this);
    this.release.apply(right);
    fitChain(this, p, engaged);
    carryArm(this, p);
    fitFold(this, p);
    fitReach(this, p, delta, fresh);
    this.pair.present();
    if (fingers) this.grip.prepare(this, p, delta, fresh);
    if (releasing && engaged && fingers && this.grip.left.active) {
      // The open glove inherits the final displayed pose, including the
      // grip correction made after the hand leaves the paired IK solve.
      this.gripEnd.copy(left.wrist.node.position).applyMatrix4(left.lower.solved);
      this.gripTurn
        .setFromRotationMatrix(this.pair.hand.source)
        .normalize()
        .multiply(q.setFromAxisAngle(v.set(0, 0, 1), this.pair.swivel))
        .multiply(freeBasis);
    }
    this.performance.apply(this, p, delta, fresh, fingers, fromSprint);
    if (fingers) this.performance.fold(this, p, delta);
    if (fingers && this.carry) this.actionPose.catchCarry(this, p, delta);
    if (refined('cleanJoin') !== '0') this.handover.note(this);
    this.performance.cant.step(delta);
    this.performance.sleeve.step(delta);
    this.drape.follow(p, delta, fresh);
    this.report(meta, delta);
    meta.applied = deferred || graph.show();
    this.elapsed = time;
    this.attack = p.atk;
    this.state = p.state;
    position.copy(p.position);
    if (!meta.applied) {
      this.handover.reset();
      this.reset();
      meta.reason = 'invalid pose';
    }
  }
  // Ease the free palm while preserving both elbows, the change of
  // glove and the entire mounted motion.
  openGrip(time, engaged, mount, gap) {
    const { left, pair } = this;
    const { wrist, lower } = left;
    if (engaged) {
      this.heldAt = time;
      this.reachEase = undefined;
      // Keep room for the opposite plate when the last grip was
      // still twisted inward or needed the extended sleeve turn.
      this.room = pair.turnR < -0.44 ? 0 : ease((1.03 - pair.swivel) / 0.15);
      this.gripEnd.copy(wrist.node.position).applyMatrix4(lower.solved);
      this.gripTurn
        .setFromRotationMatrix(pair.hand.source)
        .normalize()
        .multiply(q.setFromAxisAngle(v.set(0, 0, 1), pair.swivel))
        .multiply(freeBasis);
      return;
    }
    const age = time - this.heldAt;
    if (!(age >= 0)) return;
    // A long first reach can skip the brief unwind. Measure the wrist
    // once and distribute that extra travel over the authored release.
    // Preserve the normal path when the bracers are already close.
    if (this.reachEase === undefined) {
      const start = v.copy(wrist.node.position).applyMatrix4(lower.solved);
      // A long first sample already contains most of the authored
      // movement. Carry only the unresolved part across the slot change.
      this.residual = 1 - ease((age - 0.0085) / 0.0065);
      this.openSpan = 0.029 + 0.022 * this.residual;
      this.reachEase = ease((start.distanceTo(this.gripEnd) - 0.17) / 0.03) * ease((gap - 0.128) / 0.014);
    }
    const carry = this.reachEase * 4 * mount * (1 - mount);
    if (age >= this.openSpan && !(carry > 0)) return;
    const weight = Math.max(0, 1 - age / this.openSpan);
    // Ease the forearm about its elbow. A crowded grip needs room.
    pivot.setFromMatrixPosition(lower.solved);
    v.copy(wrist.node.position).transformDirection(lower.solved);
    shoulder.subVectors(this.gripEnd, pivot).normalize();
    q.setFromUnitVectors(v, shoulder);
    const limit = 0.12 + this.room * (0.14 + weight * 0.2);
    turn.identity().rotateTowards(q, weight * (limit + 0.48 * this.residual) + carry * 0.22);
    lower.solved.premultiply(rotate.makeRotationFromQuaternion(turn)).setPosition(pivot);
    lower.relative(left.upper);
    q.setFromRotationMatrix(lower.solved).normalize().invert().multiply(this.gripTurn);
    turn.copy(left.swivel).slerp(q, weight * (0.84 + 0.13 * this.residual) + carry * 0.15);
    wrist.local.compose(wrist.node.position, turn, wrist.node.scale);
  }
  report(meta, dt) {
    const g = this.phrase.pose,
      k = this.weight;
    meta.dt = dt;
    meta.entry = this.entry.changed;
    meta.pitch = k * g[0];
    meta.side = k * this.side;
    meta.yaw = k * g[2];
    meta.dip = k * g[3] * 0.0082;
    meta.lift = k * g[4] * 0.01;
  }
  // Preserve a fixed primary palm. The shoulder blades can travel 15 mm.
  // When an arm is near extension limit the whole turn before solving it.
  fits(drive, k, engaged) {
    const { left, right, transform } = this;
    rotation.set(drive[0] * rad * k, drive[2] * rad * k, -drive[1] * rad * k, 'YXZ');
    transform.makeRotationFromEuler(rotation);
    offset.set(0, drive[3] * 0.0082 * k, 0);
    v.copy(pivot).applyMatrix4(transform).negate().add(pivot).sub(offset);
    transform.setPosition(v);
    right.start.copy(right.upper.position).applyMatrix4(transform);
    left.start.copy(left.upper.position).applyMatrix4(transform);
    // A folded arm can lose more than a quarter of its reach from a
    // modest forward lean. Avoid compressing it further in a two-hand hold.
    const span = right.start.distanceTo(right.goal);
    const full = right.upper.position.distanceTo(right.goal);
    const reserve = 0.006 + 0.08 * ease((full - 0.31) / 0.18);
    return (
      span < right.span + 0.015 &&
      (!engaged || span >= full - reserve) &&
      v.copy(this.rawFace).applyMatrix4(transform).distanceTo(right.goal) > this.faceRoom &&
      (!engaged || left.start.distanceTo(left.goal) < left.span + 0.015)
    );
  }
  /** How much of a parry's crossing holds the two blades together now. */
  met(p) {
    const C = refined('cleanJoin') !== '0' && p.game?.duelContact;
    return C && C.active && C.kind === 'parry' ? (C.release < 0 ? 1 : C.weight) : 0;
  }
  torso(p, drive, engaged, dt, fresh) {
    const { left, right, pelvis, spine, chest, head, transform } = this;
    pivot.copy(spine.position);
    let k = 1;
    if (!this.fits(drive, 1, engaged)) {
      let lo = 0,
        hi = 1;
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2;
        if (this.fits(drive, mid, engaged)) lo = mid;
        else hi = mid;
      }
      this.fits(drive, (k = lo), engaged);
    }
    this.weight = k;
    pelvis.solved.setPosition(v.copy(pelvis.position).sub(offset));
    pelvis.relative(this.body);
    spine.solved.multiplyMatrices(transform, spine.source);
    spine.relative(pelvis);
    chest.solved.multiplyMatrices(transform, chest.source);
    chest.relative(spine);
    if (this.crossing) {
      // A cross-body deflection pulls the near shoulder forward. Make
      // space for the forearm in front of the vest with the grip fixed.
      shoulder.copy(right.goal).applyMatrix4(rotate.copy(chest.solved).invert());
      const across = ease((shoulder.x + 0.095) / 0.255) * ease((0.32 - shoulder.z) / 0.23);
      // (`?cleanJoin=a`: while the blades are on each other their crossing turns it, contactPose.js; the room is made as they part)
      const room = across * (1 - this.met(p));
      if (room > 0) {
        rotate.makeRotationY(room * 0.69);
        deltaTurn.multiplyMatrices(chest.solved, rotate).multiply(rotate.copy(chest.solved).invert());
        if (
          shoulder.copy(right.start).applyMatrix4(deltaTurn).distanceTo(right.goal) < right.span + 0.015 &&
          (!engaged || shoulder.copy(left.start).applyMatrix4(deltaTurn).distanceTo(left.goal) < left.span + 0.015)
        ) {
          chest.solved.premultiply(deltaTurn);
          chest.relative(spine);
          right.start.applyMatrix4(deltaTurn);
          left.start.applyMatrix4(deltaTurn);
          transform.premultiply(deltaTurn);
        }
      }
    }
    // A rapid reversal can already have a counterturn in the neck. Ease
    // the rib cage under it, rather than delaying that counterturn. Limit
    // the added rotation to what the fixed right wrist still allows.
    target.setFromRotationMatrix(chest.solved).normalize();
    if (!fresh) {
      const step = this.ribs.angleTo(target);
      const lag = Math.min(this.entry.changed ? 1.17 : 0.55, Math.max(0, step - 23 * dt));
      if (lag > 1e-5) {
        chestAt.setFromMatrixPosition(chest.solved);
        let lo = 0,
          hi = lag / step;
        for (let i = 0; i < 10; i++) {
          const f = i ? (lo + hi) * 0.5 : hi;
          turn.copy(target).slerp(this.ribs, f).multiply(q.copy(target).invert());
          rotate.makeRotationFromQuaternion(turn);
          rotate.setPosition(v.copy(chestAt).applyMatrix4(rotate).negate().add(chestAt));
          const fits =
            shoulder.copy(this.rawFace).applyMatrix4(transform).applyMatrix4(rotate).distanceTo(right.goal) >
              this.faceRoom &&
            shoulder.copy(right.start).applyMatrix4(rotate).distanceTo(right.goal) <=
              Math.min(
                right.span + 0.015,
                Math.max(
                  right.span - 0.057,
                  right.start.distanceTo(right.goal) + 0.007,
                  this.entry.changed ? right.span + 0.012 : 0
                )
              ) &&
            (!engaged || shoulder.copy(left.start).applyMatrix4(rotate).distanceTo(left.goal) <= left.span + 0.015);
          if (fits) {
            lo = f;
            deltaTurn.copy(rotate);
            if (!i) break;
          } else hi = f;
        }
        if (lo) {
          chest.solved.premultiply(deltaTurn);
          chest.relative(spine);
          right.start.applyMatrix4(deltaTurn);
          left.start.applyMatrix4(deltaTurn);
          transform.premultiply(deltaTurn);
        }
      }
    }
    this.ribs.setFromRotationMatrix(chest.solved).normalize();
    target.setFromRotationMatrix(rotate.extractRotation(head.source)).normalize();
    if (p.state === 'heal') target.premultiply(lean.setFromRotationMatrix(transform));
    // At the raised hang the actor may reverse in one sample. Change
    // basis before comparing the two gazes, carrying at most 23 degrees
    // into the new facing. Preserve a hard cut on teleports between hits.
    const swapped = Math.cos(p.yaw - this.facing) < -0.5;
    const raised = this.state === 'flurry' && p.state === 'flurry' && p.flurry.air && p.flurryAnim.pose === 'raise';
    if (!fresh && swapped && raised) {
      this.gaze.premultiply(q.setFromAxisAngle(v.set(0, 1, 0), this.facing - p.yaw));
      this.gaze.rotateTowards(target, Math.max(0, this.gaze.angleTo(target) - 0.4));
    } else if (fresh || swapped) this.gaze.copy(target);
    else this.gaze.rotateTowards(target, dt * 16);
    this.facing = p.yaw;
    // For a deliberate full spin, allow the skull to turn with the torso
    // before the chin can point behind the shoulder.
    turn.copy(this.ribs).multiply(head.node.quaternion);
    const excess = turn.angleTo(this.gaze) - 0.78;
    if (excess > 0) this.gaze.rotateTowards(turn, excess);
    neck.copy(this.ribs).invert().multiply(this.gaze);
    head.local.compose(head.node.position, neck, head.node.scale);
    this.skull.set(0, 0.095, 0.036).applyMatrix4(head.local).applyMatrix4(chest.solved);

    this.advance(right);
    if (engaged) this.advance(left);
    else {
      left.goal.applyMatrix4(transform);
      left.goal.y += drive[4] * k * 0.01;
      if (p.state === 'attack' && p.atk?.def.name === 'rollCut') {
        const { def: d, t } = p.atk;
        const u = t < d.windup ? t / d.windup : 1 + (t - d.windup) / d.active;
        const arc = ease((u - 0.18) / 0.93);
        v.set(0.15 - 0.19 * bell(u, 0, 0.53, 1.17) + 0.1 * arc, -0.055 + 0.13 * arc, 0.16 + 0.17 * arc).add(pivot);
        left.goal.lerp(v, 0.78 * ease(u / 0.16) * ease((1.4 - u) / 0.48));
      }
    }
  }
  advance(arm) {
    v.subVectors(arm.goal, arm.start);
    const d = v.length();
    if (d > arm.span) arm.start.addScaledVector(v, (d - arm.span) / d);
  }
}
