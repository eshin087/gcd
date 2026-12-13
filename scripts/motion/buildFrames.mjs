// Generate the optional, searchable frame index from an existing local archive.
// Serve the archive again after this script exits to pick up the new index.
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {Rig} from '../moves/sheet.mjs';
import {createReview} from './serve.mjs';
import {markedFrame} from './library.js';
import {captureCard,cardWriter} from './cards.mjs';

if(!process.argv[2])throw Error('Pass a review directory containing library.json');
const dir=path.resolve(process.argv[2]);
const lib=JSON.parse(fs.readFileSync(path.join(dir,'library.json'),'utf8'));
const writer=cardWriter(dir,lib);
const server=createReview(dir);
const rig=new Rig({cdp:process.argv[3]??9674,size:[1536,960],outRoot:dir});
try{
  await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port+'/';
  await rig.start();
  for(const [i,t] of lib.takes.entries()){
    const ix=t.card??0;
    if(!t.review?.[ix])throw Error('Missing review question for '+t.name);
    const url=new URL(markedFrame(t,ix),base);
    rig.lastError=null;
    await rig.send('Page.navigate',{url:url.href});
    const end=Date.now()+90000;
    const ready='location.href.startsWith('+JSON.stringify(base+'lab.html')+') && document.getElementById("busy")?.hidden && document.getElementById("play")?.disabled===false && document.getElementById("take")?.value==='+JSON.stringify(t.name);
    for(;;){
      await wait(110);
      if(Date.now()>end||rig.lastError)throw Error(t.name+' '+(rig.lastError||'did not load'));
      if(await rig.eval(ready))break;
    }
    const card=await captureCard(rig,t,ix);
    writer.save(t,ix,card.cam,card.bytes);
    console.log(i+1,'of',lib.takes.length,t.name,t.review[ix].frame);
  }
  writer.finish();
}finally{
  server.closeAllConnections();
  server.close();
  const send=rig.send.bind(rig);
  rig.send=(op,args)=>op==='Browser.close'?Promise.race([send(op,args),wait(1800)]):send(op,args);
  await rig.stop();
}
