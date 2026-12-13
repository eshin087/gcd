import test from 'node:test';
import assert from 'node:assert/strict';
import {retargetRecording,shearPose} from './retarget.js';

const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
const body={id:'source',family:'humanoid',scale:1,grip:{offsetZ:-.08,tipZ:1},
  lengths:{upperArm:.28,foreArm:.27,hipSpan:.21,shoulderSpan:.356,thigh:.43,shin:.42,ankle:.07}};
const target={...body,id:'other',grip:{offsetZ:-.095,tipZ:1.42},
  lengths:{upperArm:.3,foreArm:.245,hipSpan:.26,shoulderSpan:.32,thigh:.46,shin:.48,ankle:.08}};

function fixture() {
  const p={root:[2,0,-1],pelvis:[2,.97,-1],spine:[2,1.05,-1],chest:[2,1.24,-1],head:[2,1.55,-1]};
  for(const s of ['L','R']){
    const sign=s==='L'?1:-1, x=2+sign*.105, arm=2+sign*.178;
    p['hip'+s]=[x,.92,-1];
    p['knee'+s]=[x,.49,-1];
    p['ankle'+s]=[x,.07,-1];
    p['sole'+s]=[x,0,-1];
    p['shoulder'+s]=[arm,1.455,-1];
    p['elbow'+s]=[arm,1.175,-1];
    p['palm'+s]=[arm,1.175,-.73];
  }
  p.grip=p.palmR;
  p.tip=[p.grip[0],1.175,.27];
  p.offGrip=[p.grip[0],1.175,-.81];
  const view=[1,0,0,0,0,1,0,-.8,0,0,1,.6,0,0,0,1];
  const player={points:shearPose(p,view),metrics:{plantL:true,plantR:true}};
  const frames=[{time:0,view,player},{time:1/60,view,player:structuredClone(player)}];
  return {profiles:{player:structuredClone(body),boss:structuredClone(target)},frames,fps:60};
}

test('transfer preserves shot, root and nonuniform target dimensions after camera lean',()=>{
  const take=fixture(), snapshot=structuredClone(take);
  const path=retargetRecording(take,'player');
  assert.deepEqual(path,retargetRecording(take,'player'));
  assert.deepEqual(take,snapshot);
  assert.equal(path.length,2);
  const view=take.frames[0].view;
  // atan2(.8,.6) has half-angle tangent .5.
  near(take.frames[0].player.points.pelvis[2],-1+.97*.5);
  for(const [i,row] of path.entries()){
    assert.equal(row.targetId,'other');
    assert.equal(row.guide,true);
    const p=shearPose(row.points,view,-1);
    assert.deepEqual(p.root,[2,0,-1]);
    near(dist(p.shoulderL,p.shoulderR),.32);
    near(dist(p.hipL,p.hipR),.26);
    near(dist(p.shoulderR,p.elbowR),.3);
    near(dist(p.elbowL,p.palmL),.245);
    near(dist(p.hipL,p.kneeL),.46);
    near(dist(p.kneeL,p.ankleL),.48);
    near(dist(p.palmR,p.grip),0);
    near(dist(p.offGrip,p.grip),.095);
    near(dist(p.tip,p.grip),1.42);
    near(dist(p.palmL,p.offGrip),row.errors.L);
    near(p.soleR[1],0);
    if(i) near(row.drift.R,0);
    else assert.equal(row.drift.R,null);
  }
});

test('both end profiles must be human, partial frames bypass and clear support',()=>{
  for (const key of ['player','boss']) {
    const take=fixture();
    take.profiles[key].family='machine';
    assert.ok(retargetRecording(take,'player').every(r=>!r.supported));
  }
  const take=fixture();
  take.frames[0].player.points.hipL=null;
  const [skipped,valid]=retargetRecording(take,'player');
  assert.equal(skipped.supported,false);
  assert.equal(valid.supported,true);
  assert.equal(valid.drift.L,null);
});

test('transfer releases the off hand on interruption and keeps a zero-offset fitted grip distinct',()=>{
  const take=fixture();
  take.profiles.boss.grip.offsetZ=0;
  take.frames[1].player.points.offGrip=null;
  take.frames[1].player.phase={label:'Interrupted'};
  const [held,released]=retargetRecording(take,'player');
  assert.ok(dist(held.points.offGrip,held.points.grip)>.05);
  assert.equal(released.points.offGrip,null);
  assert.equal(released.errors.L,null);
});

test('turning the shoulder eases an overreach within a two-hand interval without moving the primary side',()=>{
  const take=fixture(), base=take.frames[0];
  take.frames=Array.from({length:16},(_,i)=>{
    const frame=structuredClone(base);
    frame.time=i/take.fps;
    const p=shearPose(frame.player.points,frame.view,-1);
    p.elbowR=[1.822,1.455,-.72];
    p.palmR=p.grip=[1.822,1.455,-.45];
    p.tip=[1.822,1.455,-1.45];
    p.offGrip=i>0&&i<15?[1.822,1.455,-.37]:null;
    frame.player.points=shearPose(p,frame.view);
    return frame;
  });
  const raw=retargetRecording(take,'player',{fit:false});
  const fitted=retargetRecording(take,'player');
  assert.ok(fitted.some(r=>Math.abs(r.swingDeg)>1));
  for(const [i,row] of fitted.entries()){
    assert.equal(row.rawErrorL,raw[i].errors.L);
    assert.ok(Math.abs(row.turnDeg)<=180/22+1e-8);
    if(i) assert.ok(Math.abs(row.turnDeg-fitted[i-1].turnDeg)<=1.500001);
    assert.ok(Math.abs(row.swingDeg)<=10+1e-8);
    if(i) assert.ok(Math.abs(row.swingDeg-fitted[i-1].swingDeg)<=80/take.fps+1e-8);
    if(i===0||i===15) {assert.equal(row.turnDeg,0); assert.equal(row.swingDeg,0); continue;}
    assert.ok(row.errors.L<row.rawErrorL);
    for(const k of ['spine','shoulderR','elbowR','palmR','grip','tip','offGrip'])
      assert.deepEqual(row.points[k],raw[i].points[k]);
    const p=shearPose(row.points,base.view,-1);
    const start=shearPose(raw[i].points,base.view,-1);
    for (const key of ['shoulderL','shoulderR'])
      near(dist(p.chest,p[key]),dist(start.chest,start[key]));
    near(dist(p.spine,p.chest),.19);
    near(dist(p.chest,p.head),.31);
    near(dist(p.shoulderL,p.shoulderR),.32);
    near(dist(p.shoulderL,p.elbowL),.3);
    near(dist(p.elbowL,p.palmL),.245);
    near(row.errors.L,dist(p.palmL,p.offGrip));
  }
});

test('the free shoulder stays neutral when both hands already fit',()=>{
  const take=fixture();
  const guide=retargetRecording(take,'player');
  for(const row of guide) {
    near(row.rawErrorL,0);
    near(row.turnDeg,0);
    near(row.swingDeg,0);
    near(row.errors.L,0);
  }
});
