// Optional contact sheet. Keep the browser's own labels, crop, marked joints
// and split panes. Publish the index last, only for the matching library.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fingerprint=lib=>hash(JSON.stringify(lib));
const file=(dir,h)=>path.join(dir,'review-card-'+h+'.jpg');
const valid=b=>b.length>4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
function checked(t,card){
  const {index,cam,sha}=card,stop=t.review?.[index];
  assert.ok(Number.isSafeInteger(index)&&stop,'A review question is required');
  assert.ok(typeof cam==='string'&&Object.hasOwn(t.angles,cam)&&(!stop.cam||cam===stop.cam),'Wrong review angle');
  assert.match(sha,/^[a-f0-9]{64}$/);
  return {index,cam,sha};
}
export function readCards(dir,lib){
  const index=path.join(dir,'review-cards.json');
  if(!fs.existsSync(index)||!fs.lstatSync(index).isFile())return null;
  const {source,items}=JSON.parse(fs.readFileSync(index,'utf8'));
  if(source!==fingerprint(lib))return null;
  assert.equal(items.length,lib.takes.length);
  return items.map((item,i)=>{
    const card=checked(lib.takes[i],item);
    const jpg=file(dir,card.sha);
    assert.ok(fs.lstatSync(jpg).isFile(),'Missing still');
    const b=fs.readFileSync(jpg);
    assert.ok(valid(b)&&hash(b)===card.sha,'Still changed');
    return {file:jpg,index:card.index,cam:card.cam};
  });
}
export function cardWriter(dir,lib){
  const source=fingerprint(lib),saved=new Map();
  return {
    save(t,index,cam,bytes){
      assert.ok(lib.takes.includes(t)&&!saved.has(t.name)&&valid(bytes),'Unexpected still');
      const card=checked(t,{index,cam,sha:hash(bytes)});
      const jpg=file(dir,card.sha);
      if(!fs.existsSync(jpg))fs.writeFileSync(jpg,bytes,{flag:'wx'});
      else assert.ok(fs.lstatSync(jpg).isFile()&&hash(fs.readFileSync(jpg))===card.sha);
      saved.set(t.name,card);
    },
    finish(){
      assert.equal(saved.size,lib.takes.length,'Incomplete contact sheet');
      const data={source,items:lib.takes.map(t=>saved.get(t.name))};
      const dest=path.join(dir,'review-cards.json'),tmp=dest+'.'+process.pid+'.tmp';
      fs.writeFileSync(tmp,JSON.stringify(data),{flag:'wx'});
      fs.renameSync(tmp,dest);
    }
  };
}

// Call after a guided jump has finished loading. Crop to the player itself so
// notes, picks, the desktop, and other tabs can never be part of a still.
export async function captureCard(rig,t,index){
  const s=await rig.eval(String.raw`(async()=>{
    const el=id=>document.getElementById(id);
    const box=el('stage');
    await document.fonts.ready;
    await Promise.all([...box.querySelectorAll('img')].filter(im=>im.getClientRects().length&&im.src).map(im=>im.decode()));
    await new Promise(resolve=>setTimeout(resolve,85));
    const {left,top,width,height}=box.getBoundingClientRect();
    const clip={x:left+scrollX,y:top+scrollY,width,height,scale:Math.min(1,1088/width)};
    const role=el('player').ariaPressed==='true'?'player':'boss';
    return {cam:el('cam').value,name:el('take').value,frame:+el('scrub').value,point:el('point').value,
      role,clip,waiting:!el('busy').hidden,playing:el('play').ariaLabel==='Pause'};
  })()`,30000);
  const q=t.review[index];
  assert.equal(s.name,t.name);
  assert.equal(s.frame,q.frame);
  assert.equal(s.point,q.point);
  assert.equal(s.role,q.actor??t.actor);
  assert.ok(!s.playing&&!s.waiting&&s.clip.width>0&&s.clip.height>0);
  const {result}=await rig.send('Page.captureScreenshot',{format:'jpeg',quality:91,
    fromSurface:true,captureBeyondViewport:true,clip:s.clip});
  return {cam:s.cam,bytes:Buffer.from(result.data,'base64')};
}
