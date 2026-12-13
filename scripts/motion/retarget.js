// Offline skeleton guide. The destination never contributes its acting pose,
// placement or timing. Both bodies act at the captured source root and heading.
import {createConstraints, retargetPose} from './constraints.js';

const sides = ['L','R'];
const xyz = p => p?.length === 3 && p.every(Number.isFinite);
const positive = n => Number.isFinite(n) && n > 0;
const sum = (a,b,k=1) => a.map((v,i) => v + b[i]*k);
const sub = (a,b) => sum(a,b,-1);
const dist = (a,b) => Math.hypot(...sub(a,b));
const ratio = (a,b) => (a.upperArm+a.foreArm)/(b.upperArm+b.foreArm);

// The perspective matrix's fourth row is camera forward. Recover the exact
// visual lean (player.js and duelist.js _updateLean) from archived footage.
// Keep lengths in drawn metres, remove only the horizontal shear about root.
export function shearPose(points, view, direction=1) {
  const [x,y,z] = [view?.[3],view?.[7],view?.[11]];
  const h = Math.hypot(x,z);
  if (!(h > .001) || !Number.isFinite(y) || !xyz(points?.root)) return points;
  const k = direction * Math.tan(Math.min(32*Math.PI/180, Math.max(0,.5*Math.atan2(-y,h)))) / h;
  const result = {};
  for (const [name,p] of Object.entries(points)) {
    const d = p && (p[1]-points.root[1])*k;
    result[name] = p && [p[0]+x*d,p[1],p[2]+z*d];
  }
  return result;
}

// Neutral offsets from heroDims.DIM. Limb lengths and joint spans come from
// the recorded profiles. Both rigs share +Z forward and anatomical right −X.
function rest(profile) {
  const m = profile?.lengths, s = profile?.scale;
  if (profile?.family!=='humanoid' || !positive(s) ||
      !['upperArm','foreArm','thigh','shin','ankle','shoulderSpan','hipSpan'].every(k=>positive(m?.[k]))) return;
  const hip = m.thigh + m.shin + m.ankle;
  const pelvis = hip + .05*s;
  const shoulder = pelvis + .485*s;
  const p = {pelvis:[0,pelvis,0], spine:[0,pelvis+.08*s,0], chest:[0,pelvis+.27*s,0], head:[0,pelvis+.58*s,0]};
  for (const side of sides) {
    const sign = side==='L' ? .5 : -.5;
    const x = sign*m.hipSpan, a = sign*m.shoulderSpan;
    p['hip'+side]=[x,hip,0];
    p['knee'+side]=[x,hip-m.thigh,0];
    p['ankle'+side]=[x,m.ankle,0];
    p['sole'+side]=[x,0,0];
    p['shoulder'+side]=[a,shoulder,0];
    p['elbow'+side]=[a,shoulder-m.upperArm,0];
    p['palm'+side]=[a,shoulder-m.upperArm-m.foreArm,0];
  }
  return p;
}

// A broader frame changes both attachment angles. Move the complete chain
// with each attachment so the new spans are exact even for nonuniform rigs.
function fitSpan(p, local, base, joint, width, scale, follow) {
  const axis = sub(local[joint+'L'],local[joint+'R']);
  const mid = sum(local[joint+'R'],axis,.5);
  const center = sum(p[base],sub(mid,local[base]),scale);
  const k = .5*width/Math.hypot(...axis);
  for (const side of sides) {
    const offset=sub(sum(center,axis,side==='L'?k:-k),p[joint+side]);
    for (const part of [joint,...follow]) {
      const key=part+side;
      p[key]=sum(p[key],offset);
    }
  }
}

function transfer(p, source, target, a, b) {
  const local = Object.fromEntries(Object.keys(a).map(k=>[k,sub(p[k],p.root)]));
  const out = retargetPose(local,a,b);
  const scale=target.scale/source.scale;
  fitSpan(out,local,'pelvis','hip',target.lengths.hipSpan,scale,['knee','ankle','sole']);
  fitSpan(out,local,'chest','shoulder',target.lengths.shoulderSpan,scale,['elbow','palm']);
  for (const key of Object.keys(out)) out[key]=sum(out[key],p.root);
  out.root=[...p.root];
  out.grip=out.tip=out.offGrip=null;
  if (target.grip && xyz(p.grip)) {
    // Model the primary grip at the wrist proxy. A zero nominal offset on a
    // fitted glove cannot specify the second endpoint. Preserve its gesture
    // by scaling the source wrist spacing instead of stacking both wrists.
    out.grip=out.palmR;
    const span=xyz(p.tip) && dist(p.tip,p.grip);
    const axis=span>1e-8 && sub(p.tip,p.grip).map(x=>x/span);
    if (axis && positive(target.grip.tipZ)) out.tip=sum(out.grip,axis,target.grip.tipZ);
    if (xyz(p.offGrip)) out.offGrip=axis && Number.isFinite(target.grip.offsetZ) && target.grip.offsetZ!==0
      ? sum(out.grip,axis,target.grip.offsetZ)
      : sum(out.palmR,sub(p.offGrip,p.palmR),ratio(target.lengths,source.lengths));
  }
  return out;
}

function usable(points, reference) {
  if (!xyz(points?.root) || !Object.keys(reference).every(k=>xyz(points[k]))) return false;
  for (const k of ['hip','shoulder']) if (dist(points[k+'L'],points[k+'R'])<1e-8) return false;
  for (const side of sides) {
    for (const [a,b] of [['hip','knee'],['knee','ankle'],['shoulder','elbow'],['elbow','palm']]) {
      if (dist(points[a+side],points[b+side])<1e-8) return false;
    }
  }
  return true;
}

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const pivots=[
  // Pivot, report field, maximum degrees, maximum degrees per second.
  ['spine','turnDeg',180/22,90],
  ['chest','swingDeg',10,80],
];

// The first pivot turns the ribcage about the spine-to-primary-shoulder
// line. The second allows the free shoulder to protract a little about the
// chest-to-primary-shoulder axis. This preserves both clavicle lengths,
// shoulder width, spine, neck and the entire primary arm.
// Only address a fully extended arm. A folded joint or a displaced prop needs a
// different intervention. Keep a tiny reach margin to avoid switching poles.
function desiredTurn(p, errorR, pivot, limit) {
  if (!p.offGrip || errorR > 1e-7) return 0;
  const base=p.shoulderR, start=p.shoulderL;
  const reach=dist(start,p.elbowL)+dist(p.elbowL,p.palmL);
  const gap=dist(start,p.offGrip);
  const span=dist(p[pivot],base);
  if (span<1e-8 || gap<=reach+.001 || dist(start,p.palmL)<reach-1e-7) return 0;
  const axis=sub(p[pivot],base).map(x=>x/span);
  const arm=sub(start,base), goal=sub(p.offGrip,base);
  const a=dot(arm,goal)-dot(arm,axis)*dot(goal,axis), b=dot(cross(axis,arm),goal);
  // Distance squared as a function of rotation is a single sinusoid. Stop
  // at the nearest feasible angle, the minimum distance or the artist cap.
  if (Math.abs(b)<1e-10) return 0;
  const peak=Math.atan2(Math.abs(b),a);
  const cosine=(gap*gap-(reach+.001)**2+2*a)/(2*Math.hypot(a,b));
  const feasible=peak-Math.acos(Math.max(-1,Math.min(1,cosine)));
  return Math.sign(b)*Math.min(limit,Math.max(0,feasible));
}

function turnShoulders(p,angle,pivot) {
  const base=p.shoulderR, span=dist(p[pivot],base);
  const axis=sub(p[pivot],base).map(x=>x/span);
  const cos=Math.cos(angle), sin=Math.sin(angle);
  const upper=dist(p.shoulderL,p.elbowL), fore=dist(p.elbowL,p.palmL);
  for (const key of pivot==='chest' ? ['shoulderL'] : ['chest','head','shoulderL']) {
    const v=sub(p[key],base);
    const rotated=sum(sum(base,v,cos),cross(axis,v),sin);
    p[key]=sum(rotated,axis,dot(v,axis)*(1-cos));
  }
  const line=sub(p.offGrip,p.shoulderL), length=Math.hypot(...line);
  p.elbowL=sum(p.shoulderL,line,upper/length);
  p.palmL=sum(p.shoulderL,line,(upper+fore)/length);
}

// The entire take is available. Ease in and out *within* each reachable
// interval so a jump in target availability cannot snap the shoulder back.
function fitShoulders(rows,frames,fps) {
  const poses=rows.map((r,i)=>r.rawErrorL>.001 ? {...shearPose(r.points,frames[i].view,-1)} : null);
  // Only recruit the clavicle when the first turn leaves a residual miss.
  // Work in the unsheared body space through both stages.
  for (const [pivot,field,degrees,speed] of pivots) {
    const limit=degrees*Math.PI/180;
    const turns=rows.map((r,i)=>poses[i] ? desiredTurn(poses[i],r.errors.R,pivot,limit) : 0);
    for (const order of [1,-1]) {
      let last=0;
      for (let i=order===1?0:turns.length-1;i>=0&&i<turns.length;i+=order) {
        const t=turns[i], sign=Math.sign(t);
        const seconds=frames[order===1?i:Math.min(i+1,frames.length-1)].displayDt??1/fps;
        const allowance=Math.max(0,sign*last+speed*Math.PI*seconds/180);
        last=turns[i]=sign*Math.min(Math.abs(t),allowance);
      }
    }
    for (const [i,t] of turns.entries()) {
      if (!t) continue;
      const row=rows[i], view=frames[i].view;
      const p={...poses[i]};
      turnShoulders(p,t,pivot);
      const gap=dist(p.palmL,p.offGrip);
      if (gap>=row.errors.L) continue;
      poses[i]=p;
      row.errors.L=gap;
      row[field]=t*180/Math.PI;
      const drawn=shearPose(p,view);
      for (const key of ['chest','head','shoulderL','elbowL','palmL']) row.points[key]=drawn[key];
    }
  }
}

export function retargetRecording(take, actor, {fit=true}={}) {
  const source=take.profiles[actor], target=take.profiles[actor==='player'?'boss':'player'];
  const a=rest(source), b=rest(target);
  const solver=createConstraints();
  const meta={guide:true,sourceId:source?.id,targetId:target?.id,rawErrorL:null,turnDeg:0,swingDeg:0};
  let previous;
  const rows=take.frames.map(frame=>{
    const pose=frame[actor], {points,metrics}=pose;
    const drift={L:null,R:null};
    if (!a || !b || !usable(points,a)) {
      previous=null;
      solver.reset();
      return {...meta,points:{},supported:false,locks:{L:0,R:0},errors:{L:null,R:null},drift,shift:[0,0,0]};
    }
    const p=transfer(shearPose(points,frame.view,-1),source,target,a,b);
    // Use simulation time through hit stop. Low-foot samples latch the
    // destination sole, with the existing constraint solver handling release.
    const elapsed=frame.time-previous?.time;
    const solve=solver.step(p,{
      dt:Number.isFinite(elapsed)&&elapsed>=0?elapsed:frame.displayDt??1/take.fps,
      plantL:metrics.plantL, plantR:metrics.plantR, handL:p.offGrip, handR:p.grip,
      limits:target.limits,
    });
    // Keep the prop on the solved wrist when a limit prevents the requested
    // pose. errors.R retains that miss and errors.L measures the remaining
    // distance to the moved target. Never stretch a chain to hide a gap.
    const q=solve.points;
    if (q.grip) {
      const delta=sub(q.palmR,q.grip);
      for (const k of ['grip','offGrip','tip']) if(q[k]) q[k]=sum(q[k],delta);
      if(q.offGrip) solve.errors.L=dist(q.palmL,q.offGrip);
    }
    const drawn=shearPose(q,frame.view);
    for (const s of sides) {
      if (!metrics['plant'+s] || !previous?.metrics['plant'+s]) continue;
      const d=sub(drawn['ankle'+s],previous.points['ankle'+s]);
      drift[s]=Math.hypot(d[0],d[2]);
    }
    previous={points:drawn,metrics,time:frame.time};
    return {...meta,...solve,rawErrorL:solve.errors.L,points:drawn,drift};
  });
  if (fit) fitShoulders(rows,take.frames,take.fps);
  return rows;
}
