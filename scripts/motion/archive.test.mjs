import {markedFrame,findView,pictureType} from './library.js';
import {cardWriter,readCards} from './cards.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {saveClip,readClip} from './capture.mjs';
import {createReview} from './serve.mjs';

function scratch(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gcd-motion-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  const frames=[{frame:0},{frame:1}];
  const images=[Buffer.from('picture one'),Buffer.from('two')];
  const data=saveClip(dir,'demo-A',{frames,images});
  const lib={takes:[{name:'demo',angles:{close:['demo-A']}}]};
  fs.writeFileSync(path.join(dir,'library.json'),JSON.stringify(lib));
  return {dir,lib,frames,images,data};
}

test('recording has one frame table and a digest checked when opening pictures',t=>{
  const {dir,images,frames,data}=scratch(t);
  const a=readClip(dir,'demo-A',true);
  assert.deepEqual(a.images,images);
  assert.deepEqual(a.frames,frames);
  assert.equal(a.digest,data.digest);
  assert.equal(readClip(dir,'demo-A').images,undefined);
  assert.throws(()=>saveClip(dir,'demo-B',{images:[],frames}),/image/);
  assert.throws(()=>readClip(dir,'..'),/id/);
  assert.throws(()=>saveClip(dir,'bad\\name',{frames,images}),/id/);
  const bin=path.join(dir,'demo-A.frames');
  fs.writeFileSync(bin,Buffer.alloc(fs.statSync(bin).size));
  assert.throws(()=>readClip(dir,'demo-A',true),/Changed footage/);
  fs.truncateSync(bin,0);
  assert.throws(()=>readClip(dir,'demo-A'),/Truncated/);
});
test('playback only exposes named media and static modules. Posters use the correct JPEG range',async t=>{
  const {dir,lib,data}=scratch(t);
  fs.writeFileSync(path.join(dir,'private.frames'),'untagged');
  const server=createReview(dir);
  await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));
  const get=(file,method='GET',headers)=>fetch('http://127.0.0.1:'+server.address().port+'/'+file,{method,headers});
  try{
    assert.deepEqual((await (await get('demo-A.json.gz')).json()),data);
    const poster=await get('still/demo-A/1.jpg');
    assert.equal(poster.headers.get('content-type'),'image/jpeg');
    assert.equal(await poster.text(),'two');
    const webp=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(4),Buffer.from('WEBPVP8 ')]);
    saveClip(dir,'demo-A',{frames:data.frames,images:[Buffer.from('one'),webp]});
    assert.equal((await get('still/demo-A/0.jpg')).headers.get('content-type'),'image/jpeg');
    assert.equal((await get('still/demo-A/1.jpg')).headers.get('content-type'),'image/webp');
    assert.equal(pictureType(new Uint8Array([255,216,255,224])),'image/jpeg');
    assert.equal(pictureType(new Uint8Array(webp)),'image/webp');
    saveClip(dir,'demo-A',{frames:data.frames,images:[Buffer.from('picture one'),Buffer.from('two')]});
    const movie=await get('demo-A.frames');
    assert.equal(await movie.text(),'picture onetwo');
    const tag=movie.headers.get('etag');
    assert.ok(tag&&movie.headers.get('cache-control').includes('private'));
    const headers={'If-None-Match':tag};
    const cached=await get('demo-A.frames','GET',headers);
    assert.equal(cached.status,304);
    assert.equal(await cached.text(),'');
    assert.equal((await get('private.frames','GET',headers)).status,404);
    const manifest=await get('library.json','GET',headers);
    assert.equal(manifest.headers.get('cache-control'),'no-store');
    assert.equal(manifest.status,200);
    saveClip(dir,'demo-A',{frames:data.frames,images:[Buffer.from('picture ONE'),Buffer.from('two')]});
    const revised=await get('demo-A.frames','GET',headers);
    assert.equal(revised.status,200);
    assert.notEqual(revised.headers.get('etag'),tag);
    assert.equal(await revised.text(),'picture ONEtwo');
    assert.deepEqual(await (await get('library.json')).json(),lib);
    assert.equal((await get('lab.html','HEAD')).status,200);
    assert.equal((await get('library.json','POST')).status,405);
    for(const name of ['private.frames','still/demo-A/2.jpg','still/private/0.jpg','..%2fprivate.frames','serve.mjs','engine.html','.git/config','src/main.js'])
      assert.equal((await get(name)).status,404,name);
  }finally{
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
  lib.takes[0].angles.close=['../bad'];
  fs.writeFileSync(path.join(dir,'library.json'),JSON.stringify(lib));
  assert.throws(()=>createReview(dir),/clip name/);
});

test('optional frame index includes only verified stills for this recording and question',async t=>{
  const {dir,lib}=scratch(t);
  const take=lib.takes[0],bytes=Buffer.from([255,216,0,1,255,217]);
  take.review=[{frame:0,point:'poleR',cam:'close',text:'Check the elbow.'}];
  fs.writeFileSync(path.join(dir,'library.json'),JSON.stringify(lib));
  assert.equal(readCards(dir,lib),null);
  const write=cardWriter(dir,lib);
  assert.throws(()=>write.finish(),/Incomplete/);
  assert.throws(()=>write.save(take,0,'front',bytes),/angle/);
  assert.throws(()=>write.save(take,1,'close',bytes),/question/);
  write.save(take,0,'close',bytes);
  assert.equal(readCards(dir,lib),null);
  write.finish();
  const [card]=readCards(dir,lib);
  assert.equal(readCards(dir,{...lib,round:'next'}),null);
  const server=createReview(dir);
  await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));
  const get=file=>fetch('http://127.0.0.1:'+server.address().port+'/'+file);
  try{
    assert.deepEqual(await (await get('frames.json')).json(),[{index:0,cam:'close'}]);
    assert.equal((await get('frames.html')).status,200);
    assert.deepEqual(Buffer.from(await (await get('cards/0.jpg')).arrayBuffer()),bytes);
    for(const name of ['cards/1.jpg','cards/0.json','review-cards.json','cards.mjs',path.basename(card.file)])
      assert.equal((await get(name)).status,404);
  }finally{
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
  fs.writeFileSync(card.file,Buffer.from([255,216,2,1,255,217]));
  assert.throws(()=>createReview(dir),/Still changed/);
});

test('marked frame links keep the actor, paused frame, requested zoom and camera',()=>{
  const t={name:'a+b',phase:'5',actor:'boss',angle:'game',kind:'interface',review:[
    {frame:0,point:'palmR',zoom:false},{frame:100,point:'palmL',actor:'player',cam:'close'}]};
  const first=new URL(markedFrame(t),'http://test/').searchParams;
  assert.deepEqual(Object.fromEntries(first),{reel:'1',phase:'5',take:'a+b',f:'0',actor:'boss',point:'palmR',play:'0',cam:'game'});
  const card=new URL(markedFrame(t,1),'http://test/').searchParams;
  assert.equal(card.get('actor'),'player');
  assert.equal(card.get('cam'),'close');
  assert.equal(card.get('f'),'100');
  assert.equal(card.get('focusUI'),'1');
  assert.equal(new URL(markedFrame(t,0,'right','first'),'http://test/').searchParams.get('phase'),'first');
});

test('find a point at the same instant using only the appropriate camera metadata',async t=>{
  const entry={name:'dash',actor:'player',angles:{game:['game'],close:['close'],bodyFront:['bodyFront'],left:['left']}};
  const files=[];
  t.mock.method(globalThis,'fetch',async file=>{
    const id=file.match(/^\.\/([a-zA-Z]+)\.json\.gz$/)?.[1];
    assert.ok(id,'Do not load pictures while checking the other views');
    files.push(id);
    return Response.json({spec:{name:'dash',angle:id},frames:[{},{inFrame:id==='close'}]});
  });
  const controller=new AbortController(),{signal}=controller;
  const accepts=layer=>layer.frames[1].inFrame;
  assert.equal(await findView(entry,'game','player',signal,accepts),'close');
  assert.deepEqual(files.splice(0),['bodyFront','close']);
  assert.equal(await findView(entry,'game','boss',signal,accepts),'close');
  assert.deepEqual(files.splice(0),['close']);
  assert.equal(await findView(entry,'close','boss',signal,accepts),undefined);
  assert.deepEqual(files.splice(0),['game','left']);
  controller.abort();
  await assert.rejects(findView(entry,'game','player',signal,accepts),{name:'AbortError'});
  assert.deepEqual(files,[]);
  const other={...entry,sourceTake:'wrong'};
  await assert.rejects(findView(other,'game','player',new AbortController().signal,accepts),/Mismatched/);
});
