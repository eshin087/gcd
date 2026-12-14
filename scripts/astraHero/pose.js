// One reversible pass between the last simulation step and the WebGL draw.
// The optional early gather ends before the first cue. The simulation's
// root, weapon, trails, pose clocks and collision samples never change.
import { Matrix4, Quaternion, Euler, Vector3 } from 'three';
import { Graph, Frame } from './graph.js';
import { Entry, canEase } from './entry.js';
import { Phrase, ease, bell } from './phrases.js';
import { Arm, Leg } from './limbs.js';
import { Grip } from './grip.js';
import { Drape } from './drape.js';

// P.twoHand in the production animator's pose array.
const twoHand = 45;
const rad = Math.PI/180;
const rotation = new Euler(0,0,0,'YXZ'), q = new Quaternion();
const turn = new Quaternion(), target = new Quaternion(), neck = new Quaternion(), lean = new Quaternion();
const rotate = new Matrix4(), deltaTurn = new Matrix4(), chestAt = new Vector3(), shoulder = new Vector3();
const v = new Vector3(), pivot = new Vector3(), offset = new Vector3();

export class HeroPose {
  phrase = new Phrase();
  transform = new Matrix4();
  position = new Vector3();
  gaze = new Quaternion();
  free = new Vector3();
  ribs = new Quaternion();
  skull = new Vector3();
  rawFace = new Vector3();
  constructor(game) {
    const r = this.rig = game.player.rig;
    const graph = this.graph = new Graph(r);
    this.body = new Frame(r.body);
    this.entry = new Entry(graph, r);
    this.grip = new Grip(r);
    this.pelvis = graph.add(r.pelvis);
    this.spine = graph.add(r.spine);
    this.chest = graph.add(r.chest);
    this.head = graph.add(r.head);
    this.left = new Arm(graph,r,true);
    this.right = new Arm(graph,r,false);
    this.feet = [new Leg(graph,r,true),new Leg(graph,r,false)];
    this.drape = new Drape(graph,r,this.left,this.right);
    this.reset();
  }
  reset() {
    this.elapsed = NaN;
    this.phrase.reset();
  }
  restore() {
    try { this.grip.restore(); } finally { this.graph.restore(); }
  }
  apply(p,meta,entry) {
    const { graph, rig, position, left, right, feet } = this;
    const time = p.anim.time, dt = time - this.elapsed;
    // The stock parry deliberately arrives over real frames while the
    // ordinary clock is nearly stopped. Follow only its elapsed approach.
    const arrive = p.state === 'parry' && p.anim.arriveDur > 0 ? p.anim.arriveT : 0;
    const approach = Math.max(0,Math.min(.05,arrive - (this.arrival || 0)));
    // A draw finisher deliberately crosses several metres in one step.
    // Release the planted feet there, while preserving actor-space arcs.
    const leap = position.distanceToSquared(p.position) > 4;
    const continuing = (p.atk && (this.attack === p.atk || p.atk.rip?.db)) ||
      ((this.state === 'flurry' || this.state === 'plunge') && (p.state === 'flurry' || p.state === 'plunge'));
    const oldGather = this.entry.changed && (!entry || !canEase(p));
    const fresh = !(dt >= 0 && dt <= .1) || (leap && !continuing) || (dt === 0 && oldGather);
    if (!fresh && dt === 0 && !approach) {
      // Paused film, second camera, or extra paint. Never advance a filter.
      this.report(meta,0);
      meta.applied = graph.show();
      return;
    }
    if (fresh) this.reset();
    const delta = fresh ? 1/60 : Math.max(dt,approach);
    this.arrival = arrive;
    graph.read();
    this.body.read(graph.inverse);
    left.read();
    right.read();
    for (const leg of feet) leg.read();

    this.entry.apply(p,right,this.body,delta,fresh || leap,entry);
    // During a very fast join the grip solver may not yet have its full
    // weight. Follow the mounted hand as far as an unstretched arm permits.
    if (right.glove && !p.anim.toss?.eff && rig.sword.userData.gripAnchor && p.state === 'plunge') {
      v.copy(rig.sword.userData.gripAnchor).applyMatrix4(right.glove.source);
      v.sub(right.upper.position).clampLength(0,right.span).add(right.upper.position);
      right.goal.lerp(v,ease((right.goal.distanceTo(v)-.012)/.066));
    }
    const drive = this.phrase.sample(p,delta);
    const engaged = graph.off?.mesh.visible;
    if (engaged) {
      // The actual Tripo glove rides the grip, not the wrist joint. Aim
      // at its measured socket only when the second glove is drawn.
      const socket = v.copy(graph.off.end).applyMatrix4(graph.off.mesh.matrixWorld).applyMatrix4(graph.inverse);
      left.goal.lerp(socket.applyMatrix4(this.entry.change), .86);
      left.goal.sub(left.upper.position).clampLength(0,left.span).add(left.upper.position);
    }
    this.rawFace.set(0,.095,.036).applyMatrix4(this.head.source);
    this.faceRoom = Math.min(.228,this.rawFace.distanceTo(right.goal)-.005);
    this.crossing = p.state === 'parry' && p.deflect?.knock;
    this.torso(p,drive,engaged,delta,fresh);
    // Keep a free hand travelling through an abrupt exit. Preserve every
    // constrained pose, including the flask, grip and the push off the floor.
    const rel = v.copy(left.goal).applyMatrix4(rotate.copy(this.chest.solved).invert());
    if (!engaged && !fresh && p.anim.cur[twoHand] < .3 && p.state !== 'heal' && p.state !== 'knockdown' && p.state !== 'dead') {
      rel.sub(this.free).clampLength(0,7.5*delta).add(this.free);
      left.goal.copy(rel).applyMatrix4(this.chest.solved);
    }
    this.free.copy(rel);
    left.solve(this.chest,delta,fresh);
    const clip = p.state === 'attack' ? p.anim.atkAnim?.clip : '';
    // The palm rises through the end of cut three. Bring the elbow down
    // outside the ribs before the thrust so it never pivots over the hood.
    const open = clip === 'flipCut' ? ease((p.atk.t-p.atk.def.windup)/.082)
      : clip === 'straightThrustB' ? 1 : 0;
    right.solve(this.chest,delta,fresh,this.skull,open,this.crossing);
    left.finish(delta,fresh,p.state === 'heal');
    right.finish(delta,fresh,false);
    for (const leg of feet) {
      leg.start.copy(leg.upper.position).sub(offset);
      leg.support(p,delta,fresh || leap,rig.root.matrixWorld,graph.inverse);
      leg.solve(this.pelvis,delta,fresh);
    }
    this.drape.follow(p,delta,fresh);
    this.report(meta,delta);
    meta.applied = graph.show();
    this.elapsed = time;
    this.attack = p.atk;
    this.state = p.state;
    position.copy(p.position);
    if (!meta.applied) {
      this.reset();
      meta.reason = 'invalid pose';
    }
  }
  report(meta,dt) {
    const g = this.phrase.pose, k = this.weight;
    meta.dt = dt;
    meta.entry = this.entry.changed;
    meta.pitch = k*g[0];
    meta.side = k*g[1];
    meta.yaw = k*g[2];
    meta.dip = k*g[3]*.0082;
    meta.lift = k*g[4]*.01;
  }
  // Preserve a fixed primary palm. The shoulder blades can travel 15 mm.
  // When an arm is near extension limit the whole turn before solving it.
  fits(drive,k,engaged) {
    const { left, right, transform } = this;
    rotation.set(drive[0]*rad*k,drive[2]*rad*k,-drive[1]*rad*k,'YXZ');
    transform.makeRotationFromEuler(rotation);
    offset.set(0,drive[3]*.0082*k,0);
    v.copy(pivot).applyMatrix4(transform).negate().add(pivot).sub(offset);
    transform.setPosition(v);
    right.start.copy(right.upper.position).applyMatrix4(transform);
    left.start.copy(left.upper.position).applyMatrix4(transform);
    // A folded arm can lose more than a quarter of its reach from a
    // modest forward lean. Avoid compressing it further in a two-hand hold.
    const span = right.start.distanceTo(right.goal);
    const full = right.upper.position.distanceTo(right.goal);
    const reserve = .006 + .08*ease((full-.31)/.18);
    return span < right.span+.015 && (!engaged || span >= full-reserve) &&
      v.copy(this.rawFace).applyMatrix4(transform).distanceTo(right.goal) > this.faceRoom &&
      (!engaged || left.start.distanceTo(left.goal) < left.span+.015);
  }
  torso(p,drive,engaged,dt,fresh) {
    const { left, right, pelvis, spine, chest, head, transform } = this;
    pivot.copy(spine.position);
    let k = 1;
    if (!this.fits(drive,1,engaged)) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 10; i++) {
        const mid = (lo+hi)/2;
        if (this.fits(drive,mid,engaged)) lo = mid;
        else hi = mid;
      }
      this.fits(drive,k=lo,engaged);
    }
    this.weight = k;
    pelvis.solved.setPosition(v.copy(pelvis.position).sub(offset));
    pelvis.relative(this.body);
    spine.solved.multiplyMatrices(transform,spine.source);
    spine.relative(pelvis);
    chest.solved.multiplyMatrices(transform,chest.source);
    chest.relative(spine);
    if (this.crossing) {
      // A cross-body deflection pulls the near shoulder forward. Make
      // space for the forearm in front of the vest with the grip fixed.
      shoulder.copy(right.goal).applyMatrix4(rotate.copy(chest.solved).invert());
      const across = ease((shoulder.x+.095)/.255)*ease((.32-shoulder.z)/.23);
      if (across > 0) {
        rotate.makeRotationY(across*.69);
        deltaTurn.multiplyMatrices(chest.solved,rotate).multiply(rotate.copy(chest.solved).invert());
        if (shoulder.copy(right.start).applyMatrix4(deltaTurn).distanceTo(right.goal) < right.span+.015 &&
            (!engaged || shoulder.copy(left.start).applyMatrix4(deltaTurn).distanceTo(left.goal) < left.span+.015)) {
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
      const lag = Math.min(this.entry.changed ? 1.17 : .55, Math.max(0,step - 23*dt));
      if (lag > 1e-5) {
        chestAt.setFromMatrixPosition(chest.solved);
        let lo = 0, hi = lag/step;
        for (let i = 0; i < 10; i++) {
          const f = i ? (lo+hi)*.5 : hi;
          turn.copy(target).slerp(this.ribs,f).multiply(q.copy(target).invert());
          rotate.makeRotationFromQuaternion(turn);
          rotate.setPosition(v.copy(chestAt).applyMatrix4(rotate).negate().add(chestAt));
          const fits = shoulder.copy(this.rawFace).applyMatrix4(transform).applyMatrix4(rotate).distanceTo(right.goal) > this.faceRoom &&
            shoulder.copy(right.start).applyMatrix4(rotate).distanceTo(right.goal) <= Math.min(right.span+.015,Math.max(right.span-.057, right.start.distanceTo(right.goal)+.007, this.entry.changed ? right.span+.012 : 0)) &&
            (!engaged || shoulder.copy(left.start).applyMatrix4(rotate).distanceTo(left.goal) <= left.span+.015);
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
    // A staged turn through the air can swap the actor facing in one
    // sample. Carrying the old actor-relative gaze through the swap adds
    // an extra turn in world space. Start from the authored gaze instead.
    const swapped = Math.cos(p.yaw-this.facing) < -.5;
    this.facing = p.yaw;
    if (fresh || swapped) this.gaze.copy(target);
    else this.gaze.rotateTowards(target,dt*16);
    // For a deliberate full spin, allow the skull to turn with the torso
    // before the chin can point behind the shoulder.
    turn.copy(this.ribs).multiply(head.node.quaternion);
    const excess = turn.angleTo(this.gaze) - .78;
    if (excess > 0) this.gaze.rotateTowards(turn,excess);
    neck.copy(this.ribs).invert().multiply(this.gaze);
    head.local.compose(head.node.position,neck,head.node.scale);
    this.skull.set(0,.095,.036).applyMatrix4(head.local).applyMatrix4(chest.solved);

    this.advance(right);
    if (engaged) this.advance(left);
    else {
      left.goal.applyMatrix4(transform);
      left.goal.y += drive[4]*k*.01;
      if (p.state === 'attack' && p.atk?.def.name === 'rollCut') {
        const { def: d, t } = p.atk;
        const u = t < d.windup ? t/d.windup : 1+(t-d.windup)/d.active;
        const arc = ease((u-.18)/.93);
        v.set(.15-.19*bell(u,0,.53,1.17)+.1*arc,-.055+.13*arc,.16+.17*arc).add(pivot);
        left.goal.lerp(v,.78*ease(u/.16)*ease((1.4-u)/.48));
      }
    }
  }
  advance(arm) {
    v.subVectors(arm.goal,arm.start);
    const d = v.length();
    if (d > arm.span) arm.start.addScaledVector(v,(d-arm.span)/d);
  }
}
