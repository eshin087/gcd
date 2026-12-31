import {library,reviewRoute,reviewLists,markedFrame} from './library.js';
import {copyText,pickLabels,pickWords,pickKeyFor,decisionDetails,noteKeyFor,decisionText,takeLabel,packetFor,downloadFeedback} from './reviewTools.js';
const $=id=>document.getElementById(id);
const url=(t,stop=false,phase=t.phase??'all')=>{
  const q=new URLSearchParams({reel:'1',take:t.name,phase});
  if(stop&&t.review?.length)return markedFrame(t,0,undefined,phase);
  return './lab.html?'+q;
};
// Optional, independent local servers. The archived viewer never runs
// the game itself. Only the port and query change on the current host.
function playLinks(game){
  if(!game||!game.opponents?.length||!game.variants?.length)return;
  if(![game.before,game.after].every(p=>Number.isInteger(p)&&p>0&&p<=65535))return;
  const opponent=$('opponent'),variant=$('variant');
  for(const [id,label] of game.opponents)opponent.append(new Option(label,id));
  for(const [i,v] of game.variants.entries())variant.append(new Option(v.title,String(i)));
  function link(port,params){
    const u=new URL('/',location.href);
    u.port=port;
    u.search=new URLSearchParams(params);
    return u.href;
  }
  function select(){
    const level=opponent.value;
    $('trial').href=link(game.after,{level,...game.variants[+variant.value].flags});
    $('original').href=link(game.before,{level});
    $('practice').href=link(game.after,game.practice);
  }
  select();
  opponent.onchange=variant.onchange=select;
  $('game').hidden=false;
}
// Use the same packet and the same local keys as the viewer. Only explicit
// feedback is listed here. No playback timestamps or storage values are sent.
function feedback(lib){
  let rows=[];
  const words=pickWords(lib);
  const output=()=>packetFor(lib.title,rows.map(({t,pick,note,detail})=>
    [takeLabel(t),[decisionText(pick,detail,words),note].filter(Boolean).join('\n')]));
  function show(){
    const key=$('filter').value;
    const list=rows.filter(row=>key==='all'||row.pick===key||(key==='notes'&&row.note));
    $('items').replaceChildren(...list.map(({t,pick,note,detail})=>{
      const a=document.createElement('a'),label=document.createElement('span');
      a.href=url(t);
      a.textContent=t.title;
      a.dataset.pick=pick;
      label.textContent=pick?decisionText(pick,detail,words):'Note';
      a.append(label);
      if(note){
        const body=document.createElement('small');
        body.textContent=note;
        a.append(body);
      }
      return a;
    }));
    if(!list.length)$('items').textContent='No saved takes in this filter.';
  }
  $('filter').onchange=show;
  $('myNotes').ontoggle=()=>{if($('myNotes').open)show()};
  $('backup').onclick=()=>downloadFeedback(output());
  $('collect').onclick=async()=>{
    const text=output();
    $('manual').hidden=true;
    try{
      await copyText(text);
      $('copyResult').textContent='Copied all feedback. Paste it into Codex.';
    }catch{
      $('copyResult').textContent='Select and copy this text or use TXT.';
      $('manual').hidden=false;
      $('manual').value=text;
      $('manual').select();
    }
  };
  return ()=>{
    const selected=new Set();
    try{
      rows=lib.takes.flatMap(t=>{
        const key=localStorage.getItem(pickKeyFor(lib.scope,t.name));
        const pick=Object.hasOwn(pickLabels,key)?key:'';
        const detail=decisionDetails(lib.scope,t.name,pick);
        if(pick)selected.add(t.name);
        const note=localStorage.getItem(noteKeyFor(lib.scope,t.name))?.trim()??'';
        return pick||note?[{t,pick,note,detail}]:[];
      });
      $('myNotes').hidden=!rows.length;
      const changes=rows.filter(t=>t.pick==='change').length;
      $('totals').textContent=rows.length+' saved · '+changes+' marked for revision';
      if($('myNotes').open)show();
      $('manual').hidden=true;
    }catch{
      $('myNotes').hidden=true;
    }
    return selected;
  };
}

// A review that names its versions and decisions uses those names here too.
function nameThings(lib){
  const words=pickWords(lib);
  for(const el of [...$('filter').options,...document.querySelectorAll('[data-word]')]){
    const key=el.dataset.word??el.value;
    if(Object.hasOwn(words,key))el.textContent=words[key];
  }
  if(!lib.labels)return;
  const [before,after]=lib.labels;
  document.querySelector('.pair .amber').textContent='● \u00a0'+before;
  document.querySelector('.pair .mint').textContent='● \u00a0'+after;
  $('versionLabel').textContent='Version';
  $('trial').textContent='Play '+after+' ↗';
  $('original').textContent='Play '+before+' ↗';
}

async function boot(){
  const lib=await library(true);
  nameThings(lib);
  $('edition').textContent=lib.round;
  $('source').textContent=lib.source??'Local review';
  $('about').textContent=lib.intro??$('about').textContent;
  playLinks(lib.play);
  fetch('./frames.json').then(r=>r.ok?r.json():null).then(items=>{
    if(items?.length===lib.takes.length)$('frameIndex').hidden=false;
  }).catch(()=>{}); // Optional contact sheet. Playback works without it.
  const first=reviewRoute(lib);
  $('first').hidden=!first.length;
  $('playLink').hidden=$('game').hidden;
  const refreshFeedback=feedback(lib);
  const reviews=[];
  const sections=reviewLists(lib,lib.phases??[{id:'all',title:lib.title}]);
  for(const item of sections){
    const all=item.entries??lib.takes.filter(t=>(t.phase??'all')===item.id);
    if(!all.length)continue;
    const t=all.find(v=>v.name===item.start)??all.find(v=>v.featured)??all[0];
    const angle=t.angle??Object.keys(t.angles)[0];
    const ids=t.angles[angle];
    const card=$('row').content.cloneNode(true);
    const el=s=>card.querySelector(s);
    if(item.id==='anatomy'){
      $('inspect').href=url(t,true,item.id);
      $('inspect').hidden=false;
    }
    el('.photo').href=url(t,false,item.id);
    el('img').src='./still/'+ids.at(-1)+'/'+(t.poster??t.review?.[0]?.frame??0)+'.jpg';
    el('img').alt=t.title;
    el('.tag').textContent=item.short??'Take preview';
    el('h2').textContent=item.title;
    el('p').textContent=item.summary??t.review?.[0]?.text??'Compare the recorded frames at normal speed, then step through the transition.';
    const start=document.createElement('a');
    start.href=url(t,false,item.id);
    start.textContent='Play review →';
    el('.links').append(start);
    if(t.review?.length){
      const stop=document.createElement('a');
      stop.href=url(t,true,item.id);
      stop.textContent='First check · F'+String(t.review[0].frame).padStart(3,'0');
      el('.links').append(stop);
    }
    reviews.push({playlist:!!item.entries,meta:el('.meta'),all,kind:item.kind??(ids.length>1?'Rendered comparison':'Game + rig guide')});
    $('groups').append(card);
  }
  function update(){
    let picks=0,decisions=0;
    const selected=refreshFeedback();
    const saved=t=>selected.has(t.name);
    if(first.length){
      const left=first.filter(t=>!saved(t));
      const next=left[0]??first[0];
      $('firstTitle').textContent=first.length+' priority takes · '+(first.length-left.length)+' reviewed';
      $('firstLink').href='./lab.html?'+new URLSearchParams({reel:1,phase:'first',take:next.name});
      $('firstLink').textContent=first.length===left.length?'Begin review →':left.length?'Resume review →':'Replay selection →';
    }
    for(const {meta,all,kind,playlist} of reviews){
      const pairs=all.filter(t=>Object.values(t.angles)[0].length===2);
      const count=pairs.filter(saved).length;
      meta.textContent=kind+'  ·  '+all.length+' take'+(all.length===1?'':'s')+(count?'  ·  '+count+' picked':'');
      if(playlist)continue;
      picks+=count;
      decisions+=pairs.length;
    }
    $('counts').textContent=lib.takes.length+' takes'+(decisions?'  ·  '+picks+' of '+decisions+' picks saved':'');
    $('done').style.width=(picks/Math.max(1,decisions)*100)+'%';
  }
  update();
  window.addEventListener('storage',update);
  window.addEventListener('pageshow',update);
}
boot().catch(e=>{$('counts').textContent=e.message});
