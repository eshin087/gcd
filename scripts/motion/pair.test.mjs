import test from 'node:test';
import {decisionText,noteKeyFor,pickKeyFor,takeLabel,packetFor} from './reviewTools.js';
import assert from 'node:assert/strict';
import {match,checkPair,validateTake} from './pair.js';
import {searchTakes} from './search.js';
import {reviewRoute,playlists} from './library.js';
import {captureExport,placement,visibleInView,jointTrace} from './compare.js';

test('joint traces reproject physical positions into the selected camera, without bridging gaps',()=>{
  const take=recording(),a=take.frames[0],b=take.frames[1];
  b.view[12]=.5;
  assert.equal(jointTrace(take,0,'player','chest'),'');
  b.player.points.chest=[.25,1.4,0];
  const next=jointTrace(take,0,'player','chest',false,100);
  assert.match(next,/data-trail="next"/);
  assert.match(next,/380\.00,-108\.00 500\.00,-108\.00/);
  assert.doesNotMatch(next,/data-trail="past"/);
  const past=jointTrace(take,1,'player','chest');
  assert.match(past,/840\.00,-108\.00 720\.00,-108\.00/);
  a.player.skin=pose();b.player.skin=pose();
  assert.equal(jointTrace(take,0,'player','chest',true),'');
  b.player.skin.points.chest=[-.25,1.4,0];
  assert.match(jointTrace(take,0,'player','chest',true),/360\.00,-108\.00/);
  take.frames.push(structuredClone(b));
  delete b.player.points.chest;
  assert.equal(jointTrace(take,0,'player','chest'),'');
  assert.equal(jointTrace(take,0,'player','contact'),'');
});

const pose=()=>({points:{chest:[0,1.4,0]},phase:{name:'Footwork',label:'Idle',beat:null},
  metrics:{},issues:[],contact:{label:'Palm',point:[.4,1.1,0]}});
function recording(){
  return {
    spec:{name:'trial',angle:'game',actor:'player',size:[960,540]},seed:633,fps:60,
    frames:[0,1].map(i=>({
      frame:i,time:i/60,steps:1,view:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
      combat:{level:'ash',player:[160,100,'idle',.2,null,false,0,0,0,2,-3],boss:[450,0,'foot',1,null,0,0,-2,0],pause:0},
      player:pose(),boss:pose(),events:i?[{type:'guarded',point:[.4,1,0],damage:0}]:[]
    })),
    images:['data:image/jpeg;base64,/9g=','data:image/jpeg;base64,/9k=']
  };
}

test('real pose changes remain measurable without overwriting the source or its event',async()=>{
  const a=recording(),b=recording();
  const saved=structuredClone(a);
  b.frames[1].player.points.chest[0]=.2;
  b.frames[1].observations={total:5};
  const both=match(a,b);
  assert.deepEqual(a,saved);
  assert.equal(both.frames[1].player.points.chest[0],0);
  assert.equal(both.frames[1].player.skin.points.chest[0],.2);
  assert.equal(both.frames[1].comparison.total,5);
  const small=await captureExport(both,{frame:1});
  assert.ok(!small.images&&!small.corrected);
  const full=await captureExport(both,{frame:1},true);
  assert.deepEqual(full[0].images,a.images);
  assert.deepEqual(full[1].images,b.images);
  assert.equal(full[1].frame,1);
  assert.deepEqual(full[0].frames[1].player.points,a.frames[1].player.points);
  assert.deepEqual(full[1].frames[1].player.points,b.frames[1].player.points);
  assert.equal(full[1].frames[1].observations.total,5);
  assert.equal(full[0].frames[1].observations,undefined);
  assert.equal(both.frames[1].player.points.chest[0],0);
  assert.deepEqual(full[0].frames[1].events,a.frames[1].events);
});
test('different timing, move, immunity, resource, resolution or camera fails the pair',()=>{
  for(const mutate of [
    t=>t.fps=30,t=>t.seed++,t=>t.spec.actor='boss',t=>t.spec.name='other',t=>t.spec.size[1]--,
    t=>t.frames.pop(),t=>t.frames[0].time+=1/240,t=>t.frames[1].steps++,
    t=>t.frames[1].player.clip={name:'different'},t=>t.frames[1].player.phase.cancel=true,
    t=>t.frames[1].boss.phase.name='Spin',t=>t.frames[1].combat.player[5]=true,
    t=>t.frames[1].combat.player[1]--,t=>t.frames[1].combat.flasks=0,
    t=>t.frames[1].combat.boss[0]--,t=>t.frames[1].combat.pause=.01,
    t=>t.frames[1].events[0].damage=10,t=>t.frames[1].events[0].point[2]+=.001,
    t=>t.frames[1].view[1]=.1
  ]){
    const second=recording();
    mutate(second);
    assert.throws(()=>checkPair(recording(),second),/Unmatched/,String(mutate));
  }
});
test('cross-camera check skips the view but never skips gameplay parity',()=>{
  const a=recording(),b=recording();
  b.spec.angle='left';
  b.frames[1].view[5]=.93;
  assert.throws(()=>checkPair(a,b),/angle/);
  assert.ok(checkPair(a,b,{acrossViews:true}));
  b.frames[1].combat.player[0]--;
  assert.throws(()=>checkPair(a,b,{acrossViews:true}),/combat/);
});
test('invalid recordings cannot agree by both containing missing or nonfinite samples',()=>{
  for(const mutate of [
    f=>f.frame=4,f=>f.time=-1,f=>f.steps=null,f=>f.events[0].point[1]=NaN,
    f=>f.player.points.chest[2]=null,f=>f.combat.boss[0]=Infinity,f=>f.view[0]=NaN,f=>f.view.fill(0)
  ]){
    const a=recording();
    mutate(a.frames[1]);
    assert.throws(()=>validateTake(a),/Invalid/);
    assert.throws(()=>match(a,structuredClone(a)),/Invalid/);
  }
});
test('the priority route preserves original take identities across phases',()=>{
  const takes=[{name:'spin',phase:'3'},{name:'roll',phase:'2'}];
  const first=reviewRoute({takes,first:['roll','spin']});
  assert.equal(first[0],takes[1]);
  assert.equal(first[1],takes[0]);
  assert.deepEqual(reviewRoute({takes}),[]);
  for(const names of [['unknown'],['spin','spin']])assert.throws(()=>reviewRoute({takes,first:names}));
});

test('specialist playlists keep note identity and search reaches checks across phases',()=>{
  const t={name:'spin',title:'Crane Spins',phase:'cast',boss:'Shen Hui',review:[{text:'Follow the left sleeve.'}],angles:{game:['a','b'],anatomy:['c','d']}};
  const lib={phases:[{id:'cast',short:'Phase 3',title:'Cast'}],takes:[t],
    routes:[{id:'hands',items:[{name:'spin',angle:'anatomy'}]}]};
  const item=playlists(lib)[0].entries[0];
  assert.equal(item.name,t.name);
  assert.equal(item.angles,t.angles);
  assert.equal(item.angle,'anatomy');
  assert.deepEqual(searchTakes(lib,'SLEEVE 3 huí').map(h=>h.take.name),['spin']);
  assert.deepEqual(searchTakes(lib,'Wyrm'),[]);
  lib.routes[0].items[0].angle='wrong';
  assert.throws(()=>playlists(lib));
});

test('paired crops keep both poses visible while hand cameras ignore the hip',()=>{
  const a=recording(),b=recording();
  for(const [i,take] of [a,b].entries()){
    take.frames[1].player.points.pelvis=[i?-.7:.9,0,0];
    take.frames[1].player.points.palmR=[i?-.32:.29,0,0];
  }
  const row=match(a,b).frames[1];
  assert.equal(visibleInView(row,'player','palmR','game',true),true);
  assert.equal(visibleInView(row,'player','chest','game',true),false);
  assert.equal(visibleInView(row,'player','palmL','close',true),false);
  assert.equal(placement(row,'player','palmR','hand').offset,240);
  for(const cam of ['handL','handLBack'])assert.equal(placement(row,'player','palmR',cam).offset,240);
  const back=placement(row,'player','palmR','handBack').offset;
  row.player.points.pelvis[0]=-10;
  assert.equal(placement(row,'player','palmR','handBack').offset,back);
  assert.equal(visibleInView(row,'player','chest','game',false),false);
});

test('notes follow take identity across routes and remain separate between rounds',()=>{
  const t={group:'Arm review',title:'Entry',name:'entry'};
  assert.equal(takeLabel(t),'Arm review · Entry · entry');
  assert.equal(noteKeyFor('review',t.name),'astra.motion.notes.v1.["review","entry"]');
  assert.notEqual(noteKeyFor('review',t.name),noteKeyFor('previous',t.name));
  assert.notEqual(noteKeyFor('a.b','c'),noteKeyFor('a','b.c'));
  assert.notEqual(noteKeyFor('review',t.name),pickKeyFor('review',t.name));
  assert.equal(decisionText('change'),'Pick · Revise');
  assert.equal(decisionText('toString'),'');
  const report=packetFor('Review',[[takeLabel(t),decisionText('change')+'\nF012 · Keep wrist visible'],['Second',decisionText('stock')]]);
  assert.ok(report.endsWith('## Arm review · Entry · entry\nPick · Revise\nF012 · Keep wrist visible\n\n## Second\nPick · Keep live'));
});
