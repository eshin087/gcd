import test from 'node:test';
import {session} from './record.js';
import {playbackClock} from './timeline.js';
import {decisionText,noteKeyFor,pickKeyFor,takeLabel,packetFor} from './reviewTools.js';
import assert from 'node:assert/strict';
import {match,checkPair,validateTake} from './pair.js';
import {searchTakes} from './search.js';
import {openTake,reviewRoute,playlists,reviewLists,openingCamera,sceneView} from './library.js';
import {landmark,measure,overlay} from './review.js';
import {captureExport,placement,visibleInView,jointTrace,drawSplit} from './compare.js';

test('chest-relative elbow steps and seam spans share anchors without altering the points',async()=>{
  const a=recording(),b=recording();
  for(const [i,clip] of [a,b].entries()){
    const p=clip.frames[1].player;
    p.points.elbowR=[i ? .1 : 0,0,0];
    p.points.cuff=[.1,.2,0];
    p.metrics={elbowStepR:i ? .061 : .319,cuffGap:i ? .043 : .901};
  }
  const pair=match(a,b),frame=pair.frames[1],p=frame.player;
  const row={...p,ik:p.skin};
  for(const [k,expected] of [['elbowStepR',[31.9,6.1]],['cuffGap',[90.1,4.3]]]){
    const v=measure(row,null,k);
    assert.equal(v.unit,'cm');
    assert.ok(Math.abs(v.value-expected[0])<1e-6);
    assert.ok(Math.abs(v.preview-expected[1])<1e-6);
    assert.equal(measure({...row,ik:{points:{}}},null,k).preview,null);
    assert.ok(visibleInView(frame,'player',k,'game',true));
    const panels=[0,1].map(()=>({children:[{style:{}},{},{},{}]}));
    drawSplit({children:panels},pair,1,'player',k,{pointer:true});
    for(const [side,panel] of panels.entries()){
      const svg=panel.children[1].innerHTML;
      assert.ok(svg.includes(expected[side].toFixed(1)+' cm'));
      assert.doesNotMatch(svg,/°|NaN/);
    }
  }
  assert.equal(landmark(p,'elbowStepR'),p.points.elbowR);
  assert.equal(landmark(p,'cuffGap'),p.points.cuff);
  assert.equal(landmark(p,'elbowStepL'),undefined);
  const data=JSON.parse(await (await captureExport(pair,{frame:1,point:'cuffGap'})).text());
  assert.deepEqual(data.frames[1].player.points,a.frames[1].player.points);
  assert.equal(data.point,'cuffGap');
});

test('knee pointers mark signed height on paired flat floors and leave other terrain alone',()=>{
  const a=recording(),b=recording();
  for(const t of [a,b])t.query={stage:'lab'};
  a.frames[1].boss.points.kneeL=[.1,-.057,0];
  b.frames[1].boss.points.kneeL=[.1,.033,0];
  const pair=match(a,b),panels=[0,1].map(()=>({children:[{style:{}},{},{},{}]}));
  const render=pointer=>{
    drawSplit({children:panels},pair,1,'boss','kneeL',{pointer});
    return panels.map(c=>c.children[1].innerHTML);
  };
  const [left,right]=render(true);
  assert.match(left,/-5\.7 cm/);
  assert.match(right,/\+3\.3 cm/);
  for(const s of [left,right]){
    assert.match(s,/data-floor="knee"/);
    assert.match(s,/L knee height/);
    assert.match(s,/ 270 h46/);
  }
  assert.deepEqual(render(false),['','']);
  b.frames[1].boss.points.kneeL[1]=.53;
  assert.doesNotMatch(render(true)[1],/data-floor/);
  delete pair.comparison.query.stage;
  for(const s of render(true))assert.doesNotMatch(s,/height<|data-floor| cm</);
});

test('a failed half cancels a pending partner with no late frames or progress',async t=>{
  const fetch=globalThis.fetch;
  t.after(()=>{globalThis.fetch=fetch});
  const entry={name:'trial',title:'Arms',angles:{game:['slow','failed']}};
  const view=new AbortController(),updates=[];
  let pending,receiving;
  globalThis.fetch=async(path,{signal})=>{
    if(path==='./failed.frames')return new Response('Unavailable',{status:503});
    if(path==='./slow.frames'){
      pending=signal;
      return new Promise((resolve,reject)=>{
        receiving=resolve;
        signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
      });
    }
    return Response.json({...recording(),sizes:[1,1]});
  };
  await assert.rejects(openTake(entry,'game',view.signal,msg=>updates.push(msg)),/HTTP 503/);
  // Leave the outer controller alone. It also owns the viewer's export.
  assert.equal(view.signal.aborted,false);
  const cancelled=pending.aborted;
  receiving(new Response('12'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(cancelled,true);
  assert.deepEqual(updates,['Loading Arms']);
});

test('a partial variable-rate sequence fails before touching the game',async()=>{
  for(const steps of [[.01], [.01,0], [.01,NaN], [.01,,], 'no', {}])
    await assert.rejects(session(null,{}, {frames:2,steps}),/frame intervals/);
  await assert.rejects(session(null,{},{fps:Infinity}),/frame rate/);
});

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
  const measurements=await captureExport(both,{frame:1});
  assert.equal(measurements.type,'application/json');
  const small=JSON.parse(await measurements.text());
  assert.ok(!small.images&&!small.corrected);
  const film=await captureExport(both,{frame:1},true);
  const full=JSON.parse(await film.text());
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
test('large media exports are chunked and a camera change can cancel a pending file',async()=>{
  const sample=recording(),ac=new AbortController(),sizes=[];
  sample.images=Array.from({length:33},(_,i)=>'data:image/jpeg;base64,'+i);
  const file=await captureExport(sample,{frame:0},true,{progress:(done,total)=>sizes.push([done,total])});
  assert.deepEqual(sizes,[[8,33],[16,33],[24,33],[32,33],[33,33]]);
  assert.deepEqual(JSON.parse(await file.text())[0].images,sample.images);
  await assert.rejects(captureExport(sample,{},true,{signal:ac.signal,progress:()=>ac.abort()}),{name:'AbortError'});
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
test('a contact and the camera may land a hair apart, never a millimetre',()=>{
  for(const [by,ok] of [[.0007,true],[-.0007,true],[.0011,false]])for(const move of [t=>t.frames[1].events[0].point[1]+=by,t=>t.frames[1].view[12]+=by]){
    const b=recording();
    move(b);
    if(ok)assert.ok(checkPair(recording(),b));
    else assert.throws(()=>checkPair(recording(),b),/Unmatched/);
  }
  // Nothing else about the hit is loose, nor a point that only one of them has.
  for(const mutate of [e=>e.damage=.0001,e=>e.type='hit',e=>delete e.point]){
    const b=recording();
    mutate(b.frames[1].events[0]);
    assert.throws(()=>checkPair(recording(),b),/events/);
  }
});
test('a hand camera may ride on its own hand, through one lens, and each film keeps its own view',async()=>{
  // The second hand is three meters away, and turned a quarter.
  const turned=[0,1,0,0,-1,0,0,0,0,0,1,0,-3,.5,0,1];
  const pair=angle=>[recording(),recording()].map((t,k)=>{
    t.spec.angle=angle;
    // (a stored matrix carries the last digit's rounding)
    if(k)for(const f of t.frames){f.view=[...turned];f.view[15]-=f.frame*2.2e-16;f.player.points.palmL=[-.5,-3,0]}
    else for(const f of t.frames)f.player.points.palmL=[0,0,0];
    return t;
  });
  for(const angle of ['hand','handBack','handL','handLBack']){
    const [a,b]=pair(angle),both=match(a,b),row=both.frames[1];
    assert.deepEqual([row.view,row.comparedView],[a.frames[1].view,b.frames[1].view]);
    // Each hand lies in the middle of its own picture.
    const {a:one,b:two}=placement(row,'player','palmL',angle);
    assert.deepEqual([one,two].map(p=>p.map(Math.round)),[[480,270],[480,270]]);
    // Neither pane borrows a place from the other one.
    const panels=[0,1].map(()=>({children:[{style:{}},{},{},{}]}));
    drawSplit({children:panels},both,1,'player','palmL',{pointer:true});
    assert.doesNotMatch(panels[1].children[1].innerHTML,/stroke-dasharray="4 3"/);
    const saved=JSON.parse(await (await captureExport(both,{frame:1,point:'palmL'},true)).text());
    assert.deepEqual(saved.map(t=>t.frames[1].view),[a.frames[1].view,b.frames[1].view]);
    assert.ok(saved.every(t=>!('comparedView' in t.frames[1])));
  }
  for(const angle of ['game','ascii','close','bodyLeft','anatomy'])assert.throws(()=>checkPair(...pair(angle)),/view/,angle);
  for(const mutate of [v=>v[1]*=1.01,v=>v[3]=.01,v=>v[15]=2,v=>v[0]=.1]){
    const [a,b]=pair('handL');
    mutate(b.frames[1].view);
    assert.throws(()=>checkPair(a,b),/view/,String(mutate));
  }
  // The fight itself is compared as ever.
  const [a,b]=pair('hand');
  b.frames[1].combat.boss[0]--;
  assert.throws(()=>checkPair(a,b),/combat/);
  assert.ok(!('comparedView' in match(recording(),recording()).frames[1]));
});
test('a declared departure keeps the clock and the camera, and everything before it',()=>{
  const pair=()=>[recording(),recording()].map((t,k)=>{
    t.spec.departs=1;
    const row=t.frames[1];
    if(k){
      row.player.phase={...row.player.phase,name:'Piercing Gale'};
      row.combat.boss[0]=300;
      row.events=[];
    }
    return t;
  });
  const [a,b]=pair();
  assert.equal(match(a,b).frames[1].player.phase.name,'Footwork / Piercing Gale');
  assert.equal(match(a,b).frames[0].player.phase.name,'Footwork');
  for(const mutate of [
    t=>delete t.spec.departs,t=>t.spec.departs=2,t=>t.frames[0].combat.player[0]--,t=>t.frames[0].events.push({type:'hit'}),
    t=>t.frames[1].time+=.004,t=>t.frames[1].steps++,t=>t.frames[1].view[12]+=.4
  ]){
    const [x,y]=pair();
    mutate(y);
    assert.throws(()=>checkPair(x,y),/Unmatched|Invalid/,String(mutate));
  }
  // Two cameras on one build never part.
  const [,side]=pair(),[,own]=pair();
  side.spec.angle='left';
  assert.ok(checkPair(own,side,{acrossViews:true}));
  side.frames[1].combat.boss[0]--;
  assert.throws(()=>checkPair(own,side,{acrossViews:true}),/combat/);
  for(const at of [0,2,1.5,'1',null]){
    const x=recording(),y=recording();
    x.spec.departs=y.spec.departs=at;
    assert.throws(()=>checkPair(x,y),/departure/);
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
  assert.equal(searchTakes(lib,'crane')[0].section,'Phase 3 · Cast · Shen Hui');
  const card={phases:[{id:'cast',short:'Shen Hui',title:'Shen Hui, The Ash Disciple'}],takes:[{...t,group:'Combos'}]};
  assert.equal(searchTakes(card,'crane')[0].section,'Shen Hui, The Ash Disciple · Combos');
  lib.routes[0].items[0].angle='wrong';
  assert.throws(()=>playlists(lib));
});

test('playlists follow the phases unless the review puts them first',()=>{
  const t={name:'spin',angles:{game:['a','b']}},cards=[{id:'cast'},{id:'cut'}];
  const lib={phases:cards,takes:[t],routes:[{id:'hands',items:[{name:'spin'}]}]};
  assert.deepEqual(reviewLists(lib,cards).map(r=>r.id),['cast','cut','hands']);
  assert.deepEqual(reviewLists({...lib,routesFirst:true},cards).map(r=>r.id),['hands','cast','cut']);
  assert.deepEqual(reviewLists({takes:[t]},cards),cards);
});

test('every take opens on the player view, whatever camera it names',()=>{
  const angles={bodyLeft:['c','d'],ascii:['a','b'],bodyRight:['e','f']};
  assert.equal(openingCamera({angles}),'ascii');
  assert.equal(openingCamera({angles,angle:'bodyRight'}),'ascii');
  // Filmed without it: the camera the take names, else its first.
  assert.equal(openingCamera({angles:{close:['g','h'],game:['i','j']},angle:'game'}),'game');
  assert.equal(openingCamera({angles:{close:['g','h'],game:['i','j']}}),'close');
});

test('leaving a body view goes to a scene camera the take has',()=>{
  const film=names=>Object.fromEntries(names.map(k=>[k,[k+'-a',k+'-b']]));
  const five=film(['ascii','bodyFront','bodyRight','bodyBack','bodyLeft']);
  assert.equal(sceneView(five),'ascii');
  assert.equal(sceneView(five,'game'),'ascii');
  const full=film(['bodyFront','anatomy','close','game','left']);
  assert.equal(sceneView(full),'close');
  assert.equal(sceneView(full,'game'),'game');
  assert.equal(sceneView(film(['anatomy','bodyFront','left'])),'left');
});

test('the callout names the two versions as the review does, and Game and New without names',()=>{
  const view=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],pose=x=>({points:{palmR:[x,0,0]},metrics:{},contact:{}});
  const frame={view,boss:{...pose(0),ik:{...pose(.1),supported:true}}};
  const text=names=>[...overlay(frame,'boss','palmR',{actual:false,solved:true,pointer:true,names}).matchAll(/>([^<>]+)<\/text>/g)].map(m=>m[1]);
  assert.deepEqual(text(),['Right hand','Game','New']);
  assert.deepEqual(text(['PREVIOUS','NEW']),['Right hand','PREVIOUS','NEW']);
  delete frame.boss.ik;
  assert.match(overlay(frame,'boss','palmR',{actual:false,solved:false,pointer:true}),/Right hand/);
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
  assert.equal(decisionText('change'),'More edits');
  assert.equal(decisionText('toString'),'');
  const report=packetFor('Review',[[takeLabel(t),decisionText('change')+'\nF012 · Keep wrist visible'],['Second',decisionText('stock')]]);
  assert.ok(report.endsWith('## Arm review · Entry · entry\nMore edits\nF012 · Keep wrist visible\n\n## Second\nKeep original'));
});

test('variable steps use their presentation intervals even when game time is frozen',()=>{
  const t=recording();
  assert.equal(playbackClock(t).advance(0,.018),1);
  t.frames.push({...structuredClone(t.frames[1]),frame:2});
  t.frames.forEach((f,i)=>{f.displayDt=[.02,.03,.07][i];f.time=0});
  const clock=playbackClock(t);
  assert.equal(clock.variable,true);
  assert.equal(clock.seconds(2),.1);
  assert.equal(clock.advance(0,.029),0);
  assert.equal(clock.advance(0,.031),1);
  assert.equal(clock.advance(1,.069),1);
  assert.equal(clock.advance(1,.071),2);
  assert.equal(clock.advance(0,.119),2);
  assert.equal(clock.advance(0,.121),3);
  assert.equal(clock.advance(0,.271),7);
  const b=structuredClone(t);
  checkPair(t,b);
  b.frames[1].displayDt=.031;
  assert.throws(()=>checkPair(t,b),/displayDt/);
  delete b.frames[1].displayDt;
  assert.throws(()=>validateTake(b),/interval/);
});
