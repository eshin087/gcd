import {asciiViews,cameras,isSurface,record,solveRecording} from './record.js';
import {takeGuide} from './guide.js';
import {shots,titles} from './takes.js';
import {match} from './pair.js';

// A short route can reference any take in the full catalogue. Reuse the
// underlying entry so picks, frame links and feedback have one identity.
export function reviewRoute(lib){
  const lookup=new Map(lib.takes.map(t=>[t.name,t]));
  const first=(lib.first??[]).map(n=>lookup.get(n));
  if(first.some(t=>!t)||new Set(first).size!==first.length)throw Error('Invalid first review list');
  return first;
}

// Extra playlists may choose a closer camera or a different first check.
// Retain the take name and capture references for feedback and playback.
export function playlists(lib){
  const original=new Map(lib.takes.map(t=>[t.name,t]));
  const reserved=new Set(['first','all',...(lib.phases??[]).map(p=>p.id)]);
  return (lib.routes??[]).map(route=>{
    if(!route.id||reserved.has(route.id)||!route.items?.length)throw Error('Invalid review group');
    reserved.add(route.id);
    const seen=new Set();
    const entries=route.items.map(item=>{
      const t=original.get(item.name);
      if(!t||seen.has(t.name)||item.angle&&!Object.hasOwn(t.angles,item.angle))
        throw Error('Bad review group entry · '+item.name);
      seen.add(t.name);
      return {...t,group:item.group??t.group,angle:item.angle??t.angle,point:item.point??t.point,
        featured:item.featured??t.featured,review:item.review??t.review,hint:item.hint??t.hint};
    });
    return {...route,entries};
  });
}

// Both pages list the phases, then the playlists. A review whose playlists
// are the way in puts them first with routesFirst.
export const reviewLists=(lib,cards)=>lib.routesFirst?[...playlists(lib),...cards]:[...cards,...playlists(lib)];

// The recorder may save WebP as well as JPEG. The first bytes tell them
// apart, so exports and other browsers get the right label.
export const pictureType=head=>String.fromCharCode(...head.slice(0,4),...head.slice(8,12))==='RIFFWEBP'?'image/webp':'image/jpeg';

// Every take opens on the player's own view (ASCII · Player), whichever
// camera the take before was watched from. A take filmed without that view
// opens on the camera it names.
export const openingCamera=t=>Object.hasOwn(t.angles,'ascii')?'ascii':t.angle??Object.keys(t.angles)[0];

export function markedFrame(t,index=0,cam,phase=t.phase??'all'){
  const cue=t.review[index];
  const params=new URLSearchParams({reel:1,phase,take:t.name,f:cue.frame,
    actor:cue.actor??t.actor,point:cue.point,play:0});
  const angle=cam??cue.cam??t.angle;
  if(angle)params.set('cam',angle);
  if(t.kind==='interface'&&cue.zoom!==false)params.set('focusUI','1');
  return './lab.html?'+params;
}

export function liveLibrary() {
  const takes=Object.keys(shots).map(name=>({
    name,title:titles[name],review:takeGuide[name],boss:'Shen Hui',
    actor:['crane','crescent'].includes(name)?'boss':'player',
    angles:Object.fromEntries(Object.keys(cameras).filter(k=>!isSurface(k)&&!Object.hasOwn(asciiViews,k)).map(k=>[k,null]))
  }));
  return {live:true,scope:'gcd-live-rig-v1',round:'Live recording',title:'Rig audit',takes};
}

async function get(file,signal){
  const r=await fetch(file,{signal});
  if(!r.ok)throw Error('Cannot read '+file+' · HTTP '+r.status);
  return r;
}

export async function library(offline) {
  if(!offline)return liveLibrary();
  const lib=await (await get('./library.json')).json();
  if(!Array.isArray(lib.takes)||!lib.takes.length)throw Error('Empty review library');
  const names=new Set();
  for(const t of lib.takes){
    if(!t.name||names.has(t.name)||!t.angles||!Object.keys(t.angles).length||
        !Object.entries(t.angles).every(([a,ids])=>Object.hasOwn(cameras,a)&&Array.isArray(ids)&&[1,2].includes(ids.length)))
      throw Error('Invalid take or angle · '+t.name);
    names.add(t.name);
  }
  reviewRoute(lib);
  playlists(lib);
  return lib;
}

async function metadata(id,signal){
  if(!/^[a-z0-9_-]+$/i.test(id))throw Error('Invalid film id');
  const meta=await get('./'+id+'.json.gz',signal);
  // The review-only server sends the metadata with Content-Encoding: gzip.
  // Also work on simple static servers which send the gzip file as-is.
  const bytes=new Uint8Array(await meta.arrayBuffer());
  const json=bytes[0]===31&&bytes[1]===139?
    await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text():
    new TextDecoder().decode(bytes);
  signal.throwIfAborted();
  return JSON.parse(json);
}

// A camera on both actors that this take has: the one asked for, else its
// first. A review need not have filmed the close-up or the gameplay angles.
export const sceneView=(angles,first='close')=>
  Object.hasOwn(angles,first)?first:Object.keys(angles).find(a=>!isSurface(a))??first;

// Read only the camera matrices and measurements until a view fits. In
// particular, a long review take need not load its pictures a second time.
export async function findView(entry,current,actor,signal,accept){
  const order=new Set(['bodyFront','bodyLeft','close','anatomy','game',...Object.keys(entry.angles)]);
  for(const angle of order){
    signal.throwIfAborted();
    if(angle===current||actor!==entry.actor&&isSurface(angle))continue;
    const ids=entry.angles[angle];
    if(!ids)continue;
    const layers=await Promise.all(ids.map(id=>metadata(id,signal)));
    signal.throwIfAborted();
    if(layers.some(t=>t.spec.angle!==angle||t.spec.name!==(entry.sourceTake??entry.name)))
      throw Error('Mismatched view');
    if(accept(match(...layers),angle))return angle;
  }
}

async function archived(id,signal,urls,update) {
  if(!/^[a-z0-9_-]+$/i.test(id))throw Error('Invalid film id');
  const [take,film]=await Promise.all([metadata(id,signal),get('./'+id+'.frames',signal)]);
  const total=take.sizes.reduce((a,b)=>a+b,0);
  update(id,0,total);
  let loaded=0;
  const blob=await new Response(film.body.pipeThrough(new TransformStream({
    transform(chunk,stream){
      stream.enqueue(chunk);
      loaded+=chunk.byteLength;
      update(id,loaded,total);
    }
  }))).blob();
  if(take.frames.length!==take.sizes.length || total!==blob.size)
    throw Error('Incomplete recording · '+id);
  const type=pictureType(new Uint8Array(await blob.slice(0,12).arrayBuffer()));
  signal.throwIfAborted();
  let i=0;
  take.images=take.sizes.map(n=>{
    const url=URL.createObjectURL(blob.slice(i,i+=n,type));
    urls.push(url);
    return url;
  });
  return take;
}

export async function openTake(entry,angle,signal,progress){
  const names=entry.angles[angle];
  if(!names)return record({name:entry.name,actor:entry.actor,build:'Game',angle},signal,progress);
  signal.throwIfAborted();
  // If one film fails, stop the other before it can create more object
  // URLs after dispose(). The viewer owns the outer signal.
  const pair=new AbortController();
  const cancel=()=>pair.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const urls=[];
  const dispose=()=>urls.splice(0).forEach(u=>URL.revokeObjectURL(u));
  try {
    progress('Loading '+entry.title);
    const sizes=new Map();
    let last=-1;
    function update(id,bytes,total){
      sizes.set(id,{bytes,total});
      if(pair.signal.aborted||sizes.size!==names.length)return;
      let ready=0,goal=0;
      for(const v of sizes.values()){ready+=v.bytes;goal+=v.total}
      const percent=Math.floor(100*ready/goal);
      if(percent===last)return;
      last=percent;
      progress('Loading '+entry.title+' · '+percent+'%',ready/goal);
    }
    const sources=await Promise.all(names.map(n=>archived(n,pair.signal,urls,update)));
    signal.throwIfAborted();
    if(sources[0].spec.angle!==angle||sources[0].spec.name!==(entry.sourceTake??entry.name))throw Error('That film has a different take or camera');
    const take=match(solveRecording(sources[0]),sources[1]);
    take.dispose=dispose;
    return take;
  }catch(e){cancel();dispose();throw e}
  finally{signal.removeEventListener('abort',cancel)}
}

// Warm the browser's private, revalidated film cache one file at a time.
// Do not retain decoded images or allocate object URLs for unused angles.
// A broken optional angle must not interrupt the current recording.
export async function prefetchViews(entry,current,signal,request=fetch){
  const seen=new Set(entry.angles[current]??[]);
  for(const angle of ['game','left','frontgame','right',...Object.keys(asciiViews)]){
    for(const id of entry.angles[angle]??[]){
      if(signal.aborted)return;
      if(seen.has(id)||!/^[a-z0-9_-]+$/i.test(id))continue;
      seen.add(id);
      try{
        const response=await request('./'+id+'.frames',{signal,priority:'low'});
        if(!response.ok||!response.body)continue;
        await response.body.pipeTo(new WritableStream({write(){}}),{signal});
      }catch{
        // Reopening a camera performs the usual size and recording checks.
      }
    }
  }
}
