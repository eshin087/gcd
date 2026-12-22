import {checkTemplate} from './template.mjs';
// Seeded, frame-accurate captures from one or two local source checkouts.
// Run from the game root. No changes to either game's source tree are needed.
// The browser only visits loopback. Discard the profile and temporary modules.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {shots,titles} from './takes.js';
import {takeGuide} from './guide.js';
import {queryFor,cameras,pairedCameras,asciiViews,cameraView,isSurface} from './record.js';
import {checkPair} from './pair.js';

const here=path.dirname(fileURLToPath(import.meta.url));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const jpeg='data:image/jpeg;base64,';
const hash=x=>createHash('sha256').update(x).digest('hex');
const simple=s=>/^[a-z0-9_-]+$/i.test(s);
const toJS=JSON.stringify;
const helperFiles=['record','rig','surface','detail','timeline','review','constraints','takes'];
const revision=root=>{
  try{return execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim()}
  catch{return null}
};

// Files in outRoot are mounted on both servers by the existing move harness.
// Give it only a temporary copy of the recorder, never a working directory.
export async function launch({cdp=9671,port=5451,size=[960,540],recipes={}}={}){
  const {Rig}=await import(pathToFileURL(path.resolve('scripts/moves/sheet.mjs')));
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gcd-recorder-'));
  const rig=new Rig({cdp,port,size,outRoot:dir,seed:633});
  const close=async()=>{
    // Some Chromium versions close the socket before acknowledging Browser.close.
    // Bound that one wait so Rig.stop can still close its servers and profile.
    const send=rig.send.bind(rig);
    rig.send=(method,p)=>method==='Browser.close'
      ?Promise.race([send(method,p),new Promise(resolve=>setTimeout(resolve,1800).unref())])
      :send(method,p);
    try{await rig.stop()}
    finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:2})}
  };
  try {
    for(const key of helperFiles)fs.copyFileSync(path.join(here,key+'.js'),path.join(dir,key+'.js'));
    for(const [key,file] of Object.entries(recipes)){
      if(!simple(key)||helperFiles.includes(key))throw Error('Invalid recipe '+key);
      fs.copyFileSync(file,path.join(dir,key+'.js'));
    }
    await rig.start();
    await rig.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      for (const name of ['localStorage','sessionStorage']) {
        const data=new Map();
        Object.defineProperty(window,name,{value:{
          get length(){return data.size}, key:i=>[...data.keys()][i]??null,
          clear:()=>data.clear(), removeItem:k=>data.delete(String(k)),
          setItem:(k,v)=>data.set(String(k),String(v)), getItem:k=>data.get(String(k))??null
        }});
      }
      window.captureFailures=[];
      const oldError=console.error.bind(console);
      console.error=(...args)=>{captureFailures.push(args.map(String).join(' ').slice(0,350));oldError(...args)};
    `});
  }catch(e){await close();throw e}

  async function capture(root,spec,shot=shots[spec.name],{flags={},recipe,frames=shot.frames,measureOnly=false,referenceViews,referenceDraws}={}){
    if(!simple(spec.name)||!Object.hasOwn(cameras,spec.angle))throw Error('Unknown take or angle');
    if(recipe&&!Object.hasOwn(recipes,recipe))throw Error('Recipe is not mounted');
    spec={...spec,size,revision:revision(root)};
    const port=await rig.portFor(root);
    const query=queryFor(spec,shot,flags);
    const url='http://127.0.0.1:'+port+'/?'+query;
    rig.lastError=null;
    await rig.send('Page.navigate',{url});
    const limit=Date.now()+60000;
    while(true){
      let ready;
      try{ready=await rig.eval('location.href==='+toJS(url)+' && !!(window.__game?.flow && window.__tick)',2000)}
      catch{/* previous document unloading */}
      if(ready)break;
      if(Date.now()>limit)throw Error('Game boot timed out · '+url+' '+(rig.lastError??''));
      await wait(90);
    }
    if(isSurface(spec.angle)&&!Object.hasOwn(recipes,'geometry'))throw Error('Mount the diagnostic renderer first');
    const prelude=`(async()=>{
      const {session}=await import('/__moves/out/record.js');
      const recipe=${recipe?"await import('/__moves/out/"+recipe+".js')":'{}'};
      const diagnostic=${isSurface(spec.angle)?"await import('/__moves/out/geometry.js')":'{}'};
      window.motion=await session(window,${toJS({...spec,screen:spec.screen||measureOnly})},${toJS(shot)},
        {...recipe,...diagnostic,referenceViews:${toJS(referenceViews??null)},referenceDraws:${toJS(referenceDraws??null)}});
      return [__game.level.id,__game.renderer.domElement.width,__game.renderer.domElement.height];
    })()`;
    const stage=await rig.eval(prelude);
    if(stage[0]!== (shot.level??'ash')||stage[1]!==size[0]||stage[2]!==size[1])throw Error('Unexpected scene or size '+stage);
    const images=[];
    const stride=spec.screen?1:Math.max(1,Math.floor(10*960/size[0]));
    const end=t=>Math.min(frames,t+stride);
    for(let start=0;start<frames;start+=stride){
      const batch=await rig.eval(`for(let i=${start};i<${end(start)};i++)motion.step(i); motion.images.splice(0)`);
      if(spec.screen&&!measureOnly){
        const pic=await rig.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:true});
        if(!pic.result?.data)throw Error('Missing interface frame '+start);
        batch.push(jpeg+pic.result.data);
      }
      if(!measureOnly&&batch.length!==end(start)-start)throw Error('Missing pictures at '+start);
      for(const data of batch){
        if(!data.startsWith(jpeg)||data.length<1000)throw Error('Empty picture at '+start);
        images.push(Buffer.from(data.slice(jpeg.length),'base64'));
      }
    }
    const take=await rig.eval('motion.close()');
    const failures=await rig.eval('captureFailures');
    if(rig.lastError||failures.length)throw Error('Engine error · '+[rig.lastError,...failures].filter(Boolean).join(' | '));
    if(take.frames.length!==frames)throw Error('Incomplete clip');
    take.spec=spec;
    take.images=images;
    take.query=Object.fromEntries(query);
    return take;
  }
  return {capture,rig,close};
}

// Keep the measurements light. Store each JPEG once without base64 overhead.
// The final metadata rename marks the take ready to use or resume.
export function saveClip(dir,id,take){
  if(!simple(id))throw Error('Invalid clip id');
  const {images,...data}=take;
  if(images.length!==take.frames.length)throw Error('Each frame needs its own image');
  fs.mkdirSync(dir,{recursive:true});
  const bin=path.join(dir,id+'.frames'),meta=path.join(dir,id+'.json.gz');
  const bytes=Buffer.concat(images);
  data.sizes=images.map(image=>image.length);
  data.digest=hash(bytes);
  fs.writeFileSync(bin+'.part',bytes);
  fs.writeFileSync(meta+'.part',gzipSync(toJS(data),{level:2}));
  fs.renameSync(bin+'.part',bin);
  fs.renameSync(meta+'.part',meta);
  return data;
}

export function readClip(dir,id,pictures=false){
  if(!simple(id))throw Error('Invalid clip id');
  const meta=JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,id+'.json.gz'))));
  const file=path.join(dir,id+'.frames');
  if(meta.sizes.length!==meta.frames.length||meta.sizes.reduce((a,b)=>a+b,0)!==fs.statSync(file).size)
    throw Error('Truncated clip · '+id);
  if(pictures){
    const bytes=fs.readFileSync(file);
    if(hash(bytes)!==meta.digest)throw Error('Changed footage · '+id);
    let offset=0;
    meta.images=meta.sizes.map(n=>bytes.subarray(offset,offset+=n));
  }
  return meta;
}

async function main(){
  checkTemplate();
  const opt=Object.fromEntries(process.argv.slice(2).map(arg=>{
    const i=arg.indexOf('=');
    if(i<3||!arg.startsWith('--'))throw Error('Use --option=value');
    return [arg.slice(2,i),arg.slice(i+1)];
  }));
  const dir=path.resolve(opt.out??'.moves/motion');
  const actor=name=>['crane','crescent'].includes(name)?'boss':'player';
  const names=opt.takes==='all'?Object.keys(shots):(opt.takes??'footwork').split(',');
  const views=opt.angles==='ascii-all'?Object.keys(asciiViews):opt.angles==='all'?Object.keys(pairedCameras):(opt.angles??'game,close').split(',');
  const primary=views.find(a=>cameraView(a)==='game');
  const sides=opt.after?['before','after']:['before'];
  const flags=Object.fromEntries(new URLSearchParams(opt.flags));
  const index={title:'Motion Lab',round:'Game audit',scope:opt.scope||'gcd-motion',takes:[]};
  const recorder=await launch();
  try{
    for(const name of names){
      if(!Object.hasOwn(shots,name))throw Error('Unknown take '+name);
      const entry={name,title:titles[name],boss:'Shen Hui',actor:actor(name),review:takeGuide[name],angles:{}};
      const master={};
      for(const angle of [...new Set([...(primary?[primary]:[]),...views])]){
        const ids=[],pair=[];
        for(const build of sides){
          const row=await recorder.capture(path.resolve(opt[build]??'.'),{name,build,angle,actor:entry.actor,traceDraws:angle===primary},
            shots[name],{flags:build==='after'?flags:{},referenceDraws:cameraView(angle)==='game'?undefined:master[build]?.draws});
          if(angle===primary)master[build]=row;
          else if(master[build])checkPair(master[build],row,{acrossViews:true});
          const id=[name,angle,build].join('-');
          ids.push(id);
          pair.push(saveClip(dir,id,row));
          console.log('Captured',id,row.frames.length);
        }
        if(pair.length===2)checkPair(...pair);
        entry.angles[angle]=ids;
      }
      index.takes.push(entry);
    }
    fs.writeFileSync(path.join(dir,'library.json'),JSON.stringify(index,null,2));
  }finally{await recorder.close()}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main().catch(e=>{console.error(e);process.exitCode=1});
