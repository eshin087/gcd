import {checkTemplate,stripExample,reviewHash} from './template.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {captureExport} from './compare.js';
import {portableConfig,embedPage,masterHash} from './portable.js';
import {prefetchViews} from './library.js';
import {cameraView,asciiViews} from './record.js';
import {pickKeyFor,noteKeyFor,decisionText,decisionKeyFor,decisionDetails,pickLabels,pickWords} from './reviewTools.js';

const shell=fs.readFileSync(new URL('./portable.html',import.meta.url),'utf8');
const value=(html,id)=>JSON.parse(html.split('id="'+id+'">')[1].split('</script>')[0]);

test('shared controls ship without example recordings or feedback',()=>{
  checkTemplate(false);
  assert.equal(reviewHash(shell),reviewHash(shell.replace(' hidden>', ' hidden="">')));
  assert.notEqual(reviewHash(shell),reviewHash(shell.replace('undoAccept','oldButton')));
  assert.match(masterHash,/^[a-f0-9]{64}$/);
  assert.deepEqual(value(shell,'audit-config'),{});
  assert.deepEqual(value(shell,'audit-data'),[]);
  assert(!shell.includes('data:image/jpeg;base64,/9j/'));
  for(const id of ['dictate','autoFrame','changeCopy','swap','wipe','tour','undoVote','undoAccept','pack'])
    assert.ok(shell.includes('id="'+id+'"'),id);
  assert.throws(()=>embedPage('invalid',{},''),/Invalid portable/);
});

test('portable pair retains the source ID and starting frame under a playlist alias',async()=>{
  const changes='Measured </script><b> & $&';
  const spec={name:'source',angle:'asciiLeft',actor:'boss'};
  const picture='data:image/jpeg;base64,AA==';
  const take={spec,labels:['Earlier','Later'],corrected:[picture],images:[picture],
    comparison:{spec:{...spec,build:'after'}},frames:[{player:{},boss:{},events:[],frame:0}]};
  const config=portableConfig({lib:{scope:'round'},entry:{name:'alias',title:changes,note:'private'},
    take,changes,guide:[],frame:0,point:'elbowL',actor:'boss',mode:'after',angle:spec.angle});
  const blob=await captureExport(take,{changes},true);
  const html=await embedPage(shell,config,blob).text();
  assert.equal(stripExample(html)===shell,true);
  assert.equal(html.split('</script>').length,shell.split('</script>').length);
  assert(!html.includes('"note":"private"'));
  const c=value(html,'audit-config'),pair=value(html,'audit-data');
  assert.equal(c.takes.source.title,changes);
  assert.equal(c.notesKey,'portable-round-alias');
  assert.equal(c.start.take,pair[0].spec.name);
  assert.equal(c.start.build,pair[1].spec.build);
  assert.equal(c.start.cam,'asciiLeft');
  assert.equal(c.start.frame,0);
  assert.equal(c.measured,true);
  assert.deepEqual(pair.map(p=>p.changes),[changes,changes]);
  assert.equal(pair[1].images[0],picture);
  const single=portableConfig({lib:{scope:'round'},entry:{name:'alias'},take:{spec},angle:'asciiLeft'});
  assert.equal(single.measured,false);
  assert.equal(single.start.build,'Game');
});

test('shared ASCII angles use existing projections without renaming older recordings',()=>{
  assert.deepEqual(Object.keys(asciiViews).map(cameraView),['game','left','frontgame','right']);
  for(const id of ['game','left','frontgame','right','bodyLeft','quarter'])assert.equal(cameraView(id),id);
});

test('existing per-take notes and picks retain their keys and old decisions need no metadata',()=>{
  const key='["round","move"]';
  assert.equal(noteKeyFor('round','move'),'astra.motion.notes.v1.'+key);
  assert.equal(pickKeyFor('round','move'),'astra.motion.pick.v1.'+key);
  assert.equal(decisionKeyFor('round','move'),'astra.motion.decision.v1.'+key);
  assert.equal(decisionText('keep'),'Accept');
  assert.equal(decisionText('stock'),'Keep original');
  assert.equal(decisionText('revisit',{frame:'F022',camera:'Left',build:'New'}),'Revisit · New · Left · F022');
});

test('a review may name its decisions while the saved ones keep their words',t=>{
  const words=pickWords({picks:{keep:'Accept New',stock:'Keep Previous'}});
  assert.deepEqual(pickWords(),pickLabels);
  assert.deepEqual(words,{...pickLabels,keep:'Accept New',stock:'Keep Previous'});
  assert.equal(decisionText('keep',{frame:'F022',camera:'Left',build:'NEW'},words),'Accept New · NEW · Left · F022');
  assert.equal(decisionText('other',null,words),'');
  const saved=JSON.stringify({status:'Accept',build:'NEW',camera:'Left',frame:'F022'});
  globalThis.localStorage={getItem:()=>saved};
  t.after(()=>{delete globalThis.localStorage});
  assert.equal(decisionDetails('round','move','keep').frame,'F022');
});

test('background camera reads stay on this take and stop on a new selection',async()=>{
  const entry={angles:{game:['shown'],asciiLeft:['left-A','left-B'],anatomy:['body'],right:['right'],asciiFront:['../outside']}};
  const loaded=[],abort=new AbortController();
  await prefetchViews(entry,'game',abort.signal,async(url,options)=>{
    assert.equal(options.priority,'low');
    loaded.push(url);
    if(loaded.length===2)abort.abort();
    return new Response('frame');
  });
  assert.deepEqual(loaded,['./right.frames','./left-A.frames']);
});
