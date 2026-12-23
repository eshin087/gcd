// Sampling only, inside the render pass after the game has set world matrices.
// No local transforms are reset. Remove the common root shear in limb space.
import {bootPoint, armOverlap} from './surface.js';
import {elbowBend,kneeBend,shoulderTurn} from './review.js';

const unit = v=>v.lengthSq()>1e-10;
const deg = (a,b)=>unit(a)&&unit(b)?a.angleTo(b)*180/Math.PI:null;
const visible = node=>{
  if(!node)return false;
  for(let n=node;n;n=n.parent)if(!n.visible)return false;
  return true;
};
const mid = (a,b)=>a&&b?a.map((v,i)=>(v+b[i])*.5):null;
const dist = (a,b)=>a&&b?Math.hypot(...a.map((x,i)=>x-b[i])):null;

// Carry the previous bend direction onto the new reach axis. Measuring a
// screen angle here would wrongly flag ordinary body and camera turns.
export function bendPole(THREE,shoulder,elbow,end,previous){
  const axis=end.clone().sub(shoulder), pole=elbow.clone().sub(shoulder);
  if(!unit(axis))return null;
  axis.normalize();
  pole.addScaledVector(axis,-pole.dot(axis));
  let turn=null;
  if(previous && Math.min(pole.length(),previous.pole.length())>.035 && previous.axis.dot(axis)>-.98){
    const q=new THREE.Quaternion().setFromUnitVectors(previous.axis,axis);
    turn=deg(previous.pole.clone().applyQuaternion(q),pole);
  }
  return {turn,axis,pole,elbow};
}

export function details(actor,pose,THREE,history) {
  const r=actor.rig, p=pose.points, m=pose.metrics;
  if(!r?.arms?.L || !r?.legs?.L || !r.chest || !p.pelvis) return;
  const point=(v,matrix)=>new THREE.Vector3().fromArray(v).applyMatrix4(matrix);
  const chest=r.chest.matrixWorld.clone().invert();
  const toChest=v=>point(v,chest);
  const spine=new THREE.Vector3().fromArray(p.chest).sub(new THREE.Vector3().fromArray(p.pelvis));
  const flag=(label,point,value,unit)=>pose.issues.push({label,point,value,unit});
  const M=pose.rootInverse;
  const axis=spine.applyMatrix4(new THREE.Matrix4().fromArray(M).setPosition(0,0,0));
  m.lean=deg(axis,new THREE.Vector3(0,1,0));
  m.turn=shoulderTurn(p,M);
  m.compression=p.pelvis[1]*100;
  m.fence=(p.palmL[1]-p.pelvis[1])*100;
  p.lean=p.chest;
  p.compression=p.pelvis;
  p.turn=mid(p.shoulderL,p.shoulderR);
  p.fence=p.palmL;
  p.gripGap=p.offGrip&&p.palmL?mid(p.palmL,p.offGrip):null;
  for(const s of ['L','R']){
    const v=k=>p[k+s], fore=r.arms[s].fore;
    const wrist=r.arms[s].wrist;
    const roll=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(fore.matrix));
    const prev=history['roll'+s];
    m['roll'+s]=prev?prev.angleTo(roll)*180/Math.PI:null;
    history['roll'+s]=roll;
    p['wrist'+s]=new THREE.Vector3(0,wrist?0:-.24,0).applyMatrix4((wrist??fore).matrixWorld).toArray();
    p['roll'+s]=v('wrist');
    p['flex'+s]=v('elbow');
    p['bend'+s]=v('knee');
    m['flex'+s]=elbowBend(p,M,s);
    m['bend'+s]=kneeBend(p,M,s);
    const old=history[s];
    const pole=bendPole(THREE,toChest(v('shoulder')),toChest(v('elbow')),toChest(v('palm')),old);
    history[s]=pole;
    m['pole'+s]=pole?.turn??null;
    p['pole'+s]=v('elbow');
    m['elbowStep'+s]=old&&pole?old.elbow.distanceTo(pole.elbow):null;
    if(pole?.turn>75)flag((s==='R'?'Right':'Left')+' elbow reversal','pole'+s,pole.turn,'°');
    const sleeve=armOverlap(actor,s,THREE);
    p['inside'+s]=sleeve.spot??v('elbow');
    m['inside'+s]=sleeve.depth*100;
    const boot=bootPoint(actor,s,THREE);
    p['boot'+s]=boot;
    m['boot'+s]=boot?boot[1]*100:null;
    if(boot && boot[1]<-.035)flag('Low '+(s==='R'?'right':'left')+' sole','boot'+s,-boot[1],'m');
    m['soleStep'+s]=dist(boot,history['boot'+s]);
    history['boot'+s]=boot;
  }
  // Inspect the glove's actual cuff relative to its own forearm. Never infer
  // a wrist orientation from a sword direction or the whole actor's yaw.
  const fill=r.skins?.find?.(o=>o.mesh?.userData?.wristFill && o.nB && visible(o.glove));
  if(fill){
    const relative=fill.fore.matrixWorld.clone().invert().multiply(fill.glove.matrixWorld);
    const inlet=fill.nB.clone().negate().transformDirection(relative);
    const across=fill.uB.clone().transformDirection(relative);
    const old=history.cuff;
    p.cuff=fill.cB.clone().applyMatrix4(fill.glove.matrixWorld).toArray();
    p.twist=p.cuff;
    m.cuff=old?deg(old.inlet,inlet):null;
    m.twist=old?deg(old.across.clone().applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(old.inlet,inlet)),across):null;
    m.cuffGap=fill.cB.clone().applyMatrix4(relative).distanceTo(fill.cA);
    if(m.cuff>70)flag('Wrist direction jump','cuff',m.cuff,'°');
    if(m.twist>85)flag('Glove roll jump','twist',m.twist,'°');
    history.cuff={inlet,across};
  } else history.cuff=null;
}
