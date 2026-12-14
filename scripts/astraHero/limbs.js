// Fixed-length two-bone reconstruction in the unleaned actor frame.
// A pole rides the shortest rotation between reach axes. Near extension,
// a few mm of noisy elbow motion must not define an entirely new bend.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { cap, ease, bell } from './phrases.js';

const v = () => new Vector3();
const axis = v(), dir = v(), from = v(), out = v(), twist = v(), x = v(), y = v();
const arc = new Quaternion(), spin = new Quaternion(), q = new Quaternion();
const Y = new Vector3(0,1,0), carried = new Quaternion(), root = new Quaternion();
const rolled = new Matrix4(), rel = new Matrix4(), best = new Matrix4(), delta = new Matrix4();
const inlet = v(), across = v(), gap = v(), aim = v();
const prior = new Quaternion(), candidate = new Quaternion();

function tangent(a, normal) {
  return a.addScaledVector(normal,-a.dot(normal)).normalize();
}
function angle(a,b,normal) {
  return Math.atan2(out.crossVectors(a,b).dot(normal), a.dot(b));
}
function orient(frame, point, oldEnd, newEnd) {
  from.subVectors(oldEnd,frame.position).normalize();
  dir.subVectors(newEnd,point).normalize();
  arc.setFromUnitVectors(from,dir);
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
    this.b = arm ? .27 : limb.foot.position.length();
    this.span = this.a + this.b;
  }
  read() {
    if (this.arm) this.source.set(0,-this.b,0).applyMatrix4(this.lower.source);
    else this.source.copy(this.foot.position);
    this.goal.copy(this.source);
  }
  solve(parent, dt, fresh, skull, open = 0, crossing = false) {
    const { start, goal, upper, lower, pole, mid, oldAxis, a, b } = this;
    axis.subVectors(goal,start);
    const d = axis.length();
    if (d > 1e-7) axis.multiplyScalar(1/d);
    else axis.set(0,-1,0);
    const reach = Math.max(Math.abs(a-b)+1e-6,Math.min(d,a+b-1e-7));
    const h = .5*(reach+(a-b)*(a+b)/reach);
    const radius = Math.sqrt(Math.max(0,a*a-h*h));
    goal.copy(start).addScaledVector(axis,reach);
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
    from.subVectors(this.source,upper.position).normalize();
    dir.subVectors(lower.position,upper.position);
    dir.addScaledVector(from,-dir.dot(from));
    const clarity = ease((dir.length()-.008)/.047);
    if (!fresh) {
      arc.setFromUnitVectors(oldAxis,axis);
      pole.applyQuaternion(arc);
    }
    if (dir.lengthSq() < 1e-10) {
      if (this.arm) dir.set(this.left ? .5 : -.5,-.86,-.23);
      else dir.set(this.left ? .17 : -.17,0,1);
      if (Math.abs(dir.dot(from)) > .98) dir.set(1,0,0);
      tangent(dir,from);
    } else dir.normalize();
    dir.applyQuaternion(arc.setFromUnitVectors(from,axis));
    if (fresh) pole.copy(dir);
    else {
      // Use the shortest signed rotation about the reach axis. A quiet
      // elbow at full extension retains its last useful plane.
      const step = angle(pole,dir,axis);
      const rate = this.arm ? 20 : 23;
      const follow = (1-Math.exp(-dt/(this.arm ? .014 : .009)))*(.13+.87*clarity);
      let advance = cap(step*follow,rate*dt);
      if (this.arm && radius > .008) {
        // At a sudden grip change the nearest point on the new bend
        // circle is usually well away from the transported pole.
        const nearest = x.copy(this.oldElbow);
        nearest.addScaledVector(axis,-nearest.dot(axis));
        const delta = angle(pole,nearest,axis);
        const travel = y.copy(pole).applyQuaternion(arc.setFromAxisAngle(axis,advance))
          .multiplyScalar(radius).addScaledVector(axis,h).distanceTo(this.oldElbow);
        const weight = ease((travel-.068)/.16);
        const stepLimit = this.radius < .04 ? 2.14 : oldAxis.dot(axis) < .5 ? 1.65 : Math.max(.31,22*dt);
        advance += (cap(delta,stepLimit)-advance)*weight;
      }
      if (crossing) {
        const forward = tangent(y.set(-.48,-.14,1).applyQuaternion(this.basis),axis);
        advance = cap(angle(pole,forward,axis),dt*28);
      }
      if (open > 0) {
        const outside = tangent(y.set(-1.08,-.69,-.09).applyQuaternion(this.basis),axis);
        const steer = cap(angle(pole,outside,axis),dt*16);
        advance += (steer-advance)*open;
      }
      if (skull && radius > .018) {
        // The transported plane sometimes runs up into the jaw on a
        // cross-body cut. Ease the elbow away in its own bend circle.
        const elbow = x.copy(pole).applyQuaternion(arc.setFromAxisAngle(axis,advance))
          .multiplyScalar(radius).addScaledVector(axis,h).add(start);
        const guard = ease((.301-elbow.distanceTo(skull))/.105);
        if (guard > 0) {
          const away = y.subVectors(start,skull);
          tangent(away,axis);
          advance += (cap(angle(pole,away,axis),dt*20)-advance)*guard;
        }
      }
      pole.applyQuaternion(arc.setFromAxisAngle(axis,advance));
    }
    this.radius = radius;
    oldAxis.copy(axis);
    mid.copy(start).addScaledVector(axis,h).addScaledVector(pole,radius);
    this.oldElbow.subVectors(mid,start);
    orient(upper,start,lower.position,mid);
    // An axial flip in a raw upper-arm solve can spin the sleeve, even
    // while the forearm and palm hold still. Keep the humerus turning
    // with its shoulder and let its twist settle over the following beat.
    if (this.arm) {
      root.setFromRotationMatrix(upper.solved).normalize();
      if (!fresh) {
        carried.copy(spin).multiply(this.sleeve);
        from.copy(Y).applyQuaternion(carried);
        dir.copy(Y).applyQuaternion(root);
        carried.premultiply(arc.setFromUnitVectors(from,dir));
        root.copy(carried.rotateTowards(root,dt*14));
      }
      this.sleeve.copy(root);
      upper.solved.makeRotationFromQuaternion(root).setPosition(start);
    }
    orient(lower,mid,this.source,goal);
    upper.relative(parent);
    if (this.foot) {
      this.foot.solved.setPosition(goal);
      this.foot.relative(lower);
    }
    lower.relative(upper);
  }
}

export class Arm extends Limb {
  previous = new Quaternion();
  lastUpper = new Quaternion();
  swivel = new Quaternion();
  inlet = v();
  across = v();
  constructor(graph,rig,left) {
    super(graph,rig,left,true);
    if (left) this.wrist = graph.add(rig.arms.L.wrist);
    else if (graph.wrist) {
      this.fill = graph.wrist;
      this.glove = graph.add(this.fill.glove);
    }
  }
  // The hand on the sword is a separate child, including its slide along
  // the grip. Keep its centre and the entire blade transform untouched.
  // Rotate the bracer around its own line to aim the sewn rim at the cuff.
  fitCuff(dt,fresh) {
    const { fill, glove } = this;
    const fore = this.previous;
    if (fresh) prior.copy(q);
    else {
      fore.premultiply(root.copy(this.sleeve).multiply(this.lastUpper.invert()));
      from.copy(Y).applyQuaternion(fore);
      dir.copy(Y).applyQuaternion(q);
      prior.setFromUnitVectors(from,dir).multiply(fore);
    }
    // Search only two axial turns. Rotating the glove about grip Z leaves
    // its centre on the hilt. Rotating the bracer about local Y leaves
    // both arm endpoints fixed. Score the real fitted rims, not an origin.
    const limit = fresh ? .82 : Math.PI;
    let min = Infinity, roll = 0, sleeve = 0;
    for (let pass = 0; pass < 3; pass++) {
      const roll0 = roll, sleeve0 = sleeve;
      const n = pass ? 2 : 10, step = pass === 0 ? Math.PI/10 : pass === 1 ? .105 : .035;
      const m = pass ? 2 : 7, rate = pass ? step*.94 : limit/7;
      for (let i = -m; i <= m; i++) {
        const a = sleeve0 + i*rate;
        if (Math.abs(a) > limit + 1e-6) continue;
        candidate.copy(prior).multiply(arc.setFromAxisAngle(Y,a));
        rel.makeRotationFromQuaternion(candidate).setPosition(this.mid).invert().multiply(glove.source);
        const model = 1-Math.abs(candidate.dot(q));
        for (let j = -n; j <= n; j++) {
          const b = roll0 + j*step;
          rolled.multiplyMatrices(rel,delta.makeRotationZ(b));
          inlet.copy(fill.nB).negate().transformDirection(rolled);
          across.copy(fill.uB).transformDirection(rolled);
          gap.copy(fill.cB).applyMatrix4(rolled).sub(fill.cA);
          const bend = 1-inlet.dot(fill.dA);
          const error = aim.copy(gap).addScaledVector(fill.dA,-.018).lengthSq();
          const shape = 175*error + bend*2.1 + model*.42 + .105*(1-Math.cos(b));
          let score = shape;
          if (!fresh) {
            const swing = 1-this.inlet.dot(inlet);
            aim.copy(this.across).applyQuaternion(arc.setFromUnitVectors(this.inlet,inlet));
            const turn = 1-aim.dot(across);
            score += 3.4*swing + 3.55*turn + .31*a*a;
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
    this.inlet.copy(fill.nB).negate().transformDirection(best);
    this.across.copy(fill.uB).transformDirection(best);
    glove.local.copy(glove.node.matrix).multiply(delta.makeRotationZ(roll));
    q.copy(prior).multiply(arc.setFromAxisAngle(Y,sleeve));
  }
  finish(dt,fresh,drink) {
    const { lower, upper, fill, glove, wrist } = this;
    q.setFromRotationMatrix(lower.solved).normalize();
    if (glove) this.fitCuff(dt,fresh);
    // Limit only the residual twist, never the mandatory swing to the
    // wrist target. The same axial correction is undone at a free wrist.
    if (!fresh && !drink && !glove) {
      const prev = this.previous;
      from.copy(Y).applyQuaternion(prev);
      dir.copy(Y).applyQuaternion(q);
      spin.setFromUnitVectors(from,dir).multiply(prev);
      twist.set(1,0,0).applyQuaternion(spin);
      const delta = angle(twist,x.set(1,0,0).applyQuaternion(q),dir);
      q.copy(spin).multiply(arc.setFromAxisAngle(Y,cap(delta,dt*24)));
    }
    this.lastUpper.copy(this.sleeve);
    this.previous.copy(q);
    lower.solved.makeRotationFromQuaternion(q).setPosition(this.mid);
    lower.relative(upper);
    if (wrist) {
      // The physical left wrist is 24 cm from the elbow. The hand guide
      // lies 3 cm farther on. Do not move the wrist pivot to that guide.
      const n = wrist.node;
      q.copy(n.quaternion);
      if (fresh || drink) this.swivel.copy(q);
      else this.swivel.rotateTowards(q,dt*17);
      wrist.local.compose(n.position,this.swivel,n.scale);
    }
  }
}

export class Leg extends Limb {
  anchor = v();
  offset = v();
  constructor(graph,rig,left) { super(graph,rig,left,false); }
  support(p,dt,fresh,root,inverse) {
    const { goal, source, start, anchor, offset, span } = this;
    const sole = p.anim.tripoFeet?.soles[this.left ? 1 : 0];
    const m = this.foot.source.elements;
    let low = source.y - .09;
    if (sole?.length) {
      low = Infinity;
      for (let i = 0; i < sole.length; i += 3) {
        low = Math.min(low, m[1]*sole[i]+m[5]*sole[i+1]+m[9]*sole[i+2]+m[13]);
      }
    }
    const loco = p.anim.key === 'loco' || p.state === 'heal' || p.state === 'block';
    const near = low < .024 && source.y < .139 && p.position.y < .025;
    if (fresh) {
      this.planted = false;
      offset.set(0,0,0);
    }
    if (near && loco) {
      if (!this.planted) anchor.copy(source).add(offset).applyMatrix4(root);
      x.copy(anchor).applyMatrix4(inverse).sub(source).setY(0).clampLength(0,.1*span);
      const reach = y.copy(source).add(x).distanceTo(start)/span;
      x.multiplyScalar(1-ease((reach-.975)/.045));
      offset.add(x.sub(offset).clampLength(0,2.6*span*dt));
      anchor.copy(source).add(offset).applyMatrix4(root);
    } else offset.multiplyScalar(Math.exp(-dt/.038));
    this.planted = near && loco;
    goal.add(offset);
    if (low < 0) goal.y -= Math.max(-.055,low);
    else if (this.planted) goal.y -= low*(1-ease((low-.011)/.013));
    if (p.state === 'attack' && p.atk?.def.name === 'sprintSlash') {
      const { def: d, t } = p.atk, w = d.windup, b = d.active;
      if (!this.left) goal.y += .044*bell(t,w*.44,w*1.15,w+.9*b);
      else {
        const u = (t-w-.31*b)/(.69*b+.26*d.recovery);
        const k = ease(u/.23)*ease((1-u)/.22);
        goal.z += k*(span/.89*(-.64+1.09*ease(u))-goal.z);
        goal.y += k*(span/.89*(.125+.125*ease((1-u)/.83)+.055*Math.sin(Math.PI*u))-goal.y);
      }
    }
  }
}
