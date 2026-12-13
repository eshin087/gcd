import {library,reviewRoute,playlists} from './library.js';
const $=id=>document.getElementById(id);
const url=(t,stop=false,phase=t.phase??'all')=>{
  const q=new URLSearchParams({reel:'1',take:t.name,phase});
  if(stop&&t.review?.length){
    const r=t.review[0];
    q.set('f',r.frame);
    q.set('point',r.point);
    q.set('actor',r.actor??t.actor);
    if(r.cam)q.set('cam',r.cam);
    if(t.kind==='interface')q.set('focusUI','1');
    q.set('play','0');
  }
  return './lab.html?'+q;
};
async function boot(){
  const lib=await library(true);
  $('edition').textContent=lib.round;
  $('source').textContent=lib.source??'Local review';
  $('about').textContent=lib.intro??$('about').textContent;
  const first=reviewRoute(lib);
  $('first').hidden=!first.length;
  const reviews=[];
  const sections=[...(lib.phases??[{id:'all',title:lib.title}]),...playlists(lib)];
  for(const item of sections){
    const all=item.entries??lib.takes.filter(t=>(t.phase??'all')===item.id);
    if(!all.length)continue;
    const t=all.find(v=>v.name===item.start)??all.find(v=>v.featured)??all[0];
    const angle=t.angle??Object.keys(t.angles)[0];
    const ids=t.angles[angle];
    const card=$('row').content.cloneNode(true);
    const el=s=>card.querySelector(s);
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
    const saved=t=>{
      try{return !!localStorage.getItem('astra.motion.pick.v1.'+JSON.stringify([lib.scope,t.name]))}
      catch{return false}
    };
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
