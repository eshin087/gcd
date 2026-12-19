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
