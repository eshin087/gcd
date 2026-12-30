import {library,reviewRoute,playlists,markedFrame} from './library.js';
import {pickLabels,pickKeyFor,noteKeyFor} from './reviewTools.js';
import {searchTakes} from './search.js';

const $=key=>document.getElementById(key);
const each=(selector,work)=>document.querySelectorAll(selector).forEach(work);
const size=12;
async function start(){
  const lib=await library(true),cards=await (await fetch('./frames.json')).json();
  if(!Array.isArray(cards)||cards.length!==lib.takes.length)throw Error('The marked frames are missing. Use the review index.');
  // The two versions go by the review's own names here too. Only phase 1 has rig guides.
  const [before,after,guide]=document.querySelector('.compareKey').children;
  if(lib.labels)for(const [i,el] of [before,after].entries())el.textContent='● '+lib.labels[i];
  guide.hidden=!lib.takes.some(t=>t.phase==='1');
  const order=new Map(lib.takes.map((t,i)=>[t.name,i]));
  const groups=new Map([['all',lib.takes]]);
  function group(key,title,list){
    if(!list.length)return;
    groups.set(key,list);
    $('section').append(new Option(title+' · '+list.length,key));
  }
  group('first','Priority takes',reviewRoute(lib));
  for(const p of lib.phases??[])group(p.id,p.short+' · '+p.title,lib.takes.filter(t=>t.phase===p.id));
  for(const p of playlists(lib))group(p.id,p.short??p.title,p.entries.map(t=>lib.takes[order.get(t.name)]));
  const filters=['query','section','feedback'];
  const drawer=$('drawer'),compact=matchMedia('(max-width:540px)');
  function sizeDrawer(){
    drawer.open=!compact.matches||$('filters').contains(document.activeElement);
  }
  compact.addEventListener('change',sizeDrawer);
  sizeDrawer();
  const params=new URLSearchParams(location.hash.slice(1));
  for(const k of filters){
    const el=$(k),v=params.get(k);
    if(v!=null&&(el===$('query')||Array.from(el.options).some(o=>o.value===v)))el.value=v.slice(0,100);
  }
  let page=Number.parseInt(params.get('p'),10)||1;
  function pick(t){
    try{
      const saved=localStorage.getItem(pickKeyFor(lib.scope,t.name));
      const choice=Object.hasOwn(pickLabels,saved)?saved:'';
      const note=Boolean(localStorage.getItem(noteKeyFor(lib.scope,t.name))?.trim());
      return {choice,note};
    }catch{return {choice:'',note:false}}
  }
  function node(t,feedback){
    const n=order.get(t.name),card=cards[n],cue=t.review[card.index];
    const frag=$('card').content.cloneNode(true),get=s=>frag.querySelector(s);
    const phase=lib.phases?.find(p=>p.id===t.phase);
    get('.still').href=markedFrame(t,card.index,card.cam);
    get('.meta b').textContent=phase?.short??'Take';
    get('.meta span').textContent=[t.boss,t.group].filter(Boolean).join(' · ');
    get('.meta i').textContent='F'+String(cue.frame).padStart(3,'0');
    get('h2').textContent=t.title;
    const img=get('img');
    if(t.kind==='interface')img.classList.add('hud');
    img.alt='Frame '+cue.frame+' · '+t.title;
    img.src='./cards/'+n+'.jpg';
    get('p').textContent=cue.text;
    get('.open span').textContent=[pickLabels[feedback.choice],feedback.note?'Note saved':''].filter(Boolean).join(' · ');
    return frag;
  }
  function show(jump){
    const section=$('section').value,filter=$('feedback').value,q=$('query').value.trim();
    const label=id=>$(id).selectedOptions[0].textContent;
    $('summary').textContent=[label('section'),filter!=='all'&&label('feedback'),q&&'“'+q+'”'].filter(Boolean).join(' · ');
    let list=groups.get(section);
    if(q)list=searchTakes({...lib,takes:list},q).map(hit=>hit.take);
    const found=[];
    for(const t of list){
      const status=pick(t);
      if(filter==='all'||(filter==='noted'?status.note:filter==='open'?!status.choice&&t.phase!=='1':filter===status.choice))
        found.push([t,status]);
    }
    const pages=Math.max(1,Math.ceil(found.length/size));
    page=Math.max(1,Math.min(pages,page));
    const begin=(page-1)*size,top=found.slice(begin,begin+size);
    $('grid').replaceChildren(...top.map(([t,status])=>node(t,status)));
    $('count').textContent=found.length?(begin+1)+'–'+(begin+top.length)+' of '+found.length+' takes':'No matching takes. Try another search or reset the filters.';
    each('[data-prev]',button=>button.disabled=page===1);
    each('[data-next]',button=>button.disabled=page===pages);
    each('.at',el=>el.textContent=page+' / '+pages);
    each('.nav,.end',el=>el.hidden=pages<=1);
    const hash=new URLSearchParams();
    if(q)hash.set('query',q);
    if(section!=='all')hash.set('section',section);
    if(filter!=='all')hash.set('feedback',filter);
    if(page>1)hash.set('p',page);
    try{history.replaceState(null,'',location.pathname+(hash.size?'#'+hash:''))}catch{}
    if(jump)drawer.scrollIntoView({block:'start'});
  }
  function turn(by){
    if(document.querySelector(by>0?'[data-next]':'[data-prev]').disabled)return;
    page+=by;
    show(true);
  }
  each('[data-prev]',b=>b.onclick=()=>turn(-1));
  each('[data-next]',b=>b.onclick=()=>turn(1));
  for(const k of filters)$(k).oninput=()=>{page=1;show(false)};
  $('filters').onsubmit=e=>{e.preventDefault();$('grid').querySelector('a')?.focus()};
  $('clear').onclick=()=>{
    $('query').value='';
    $('section').value=$('feedback').value='all';
    page=1;show(false);
  };
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.matches('input,select,textarea'))return;
    if(e.key==='/'){e.preventDefault();drawer.open=true;$('query').focus();$('query').select()}
    if(e.key===']'||e.key==='['){e.preventDefault();turn(e.key===']'?1:-1)}
  });
  window.addEventListener('storage',()=>show(false));
  window.addEventListener('pageshow',e=>{if(e.persisted)show(false)});
  show(false);
}
start().catch(e=>$('count').textContent=e.message);
