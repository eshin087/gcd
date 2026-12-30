import {portablePage,portableConfig} from './portable.js';
import {playbackClock} from './timeline.js';
import {cameras,isSurface,isBody} from './record.js';
import {installSearch} from './search.js';
import {library,openTake,prefetchViews,findView,reviewRoute,reviewLists,openingCamera,sceneView} from './library.js';
import {inspector,jump,canTransfer,frameLabel} from './inspector.js';
import {captureExport,visibleInView,canTrace} from './compare.js';
import {installCleanView} from './clean.js';
import {installReviewTools,copyText,pickLabels as choices,pickWords,pickKeyFor,decisionKeyFor,decisionDetails,decisionText,takeLabel} from './reviewTools.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on));
const modes=['split','before','after','wipe','audit','transfer'];
const showClean=installCleanView();
const shown={actual:true,solved:true,pointer:true,zoom:true,trace:params.get('trace')==='1'};
const localPicks=new Map();
let warm,timing,lib,phases,route,tools,entry,take,seen,controller,display,playing=false,request,frame=0,clock=0,start=0;
let focusUI=params.get('focusUI')==='1',guidedUI=focusUI;
let mode=params.get('mode'),role,point,rate=1,resume=true;
const phaseOf=t=>t.phase??'all';
const shortList=()=>$('round').value==='first';
const phase=()=>phases.find(r=>r.id===$('round').value);
const entries=()=>shortList()?route:phase()?.entries??lib.takes.filter(t=>phaseOf(t)===$('round').value);
const pickKey=name=>pickKeyFor(lib.scope,name);
const pick=name=>localPicks.get(name)||'';
const pickContext=new Map(),pendingDecisions=new Set();
const words=()=>pickWords(lib);
const named=()=>entry?.labels??lib?.labels;
const decision=name=>decisionText(pick(name),pickContext.get(name),words());
decision.pending=()=>pendingDecisions.size>0;
function loadDecision(name){
  if(pendingDecisions.has(name))return;
  try{
    const key=localStorage.getItem(pickKey(name));
    if(Object.hasOwn(choices,key))localPicks.set(name,key);
    else localPicks.delete(name);
    pickContext.set(name,decisionDetails(lib.scope,name,key));
  }catch{/* Keep the in-memory copy if storage becomes unavailable. */}
}
const prompts=()=>entry.review??[];
const title=()=>mode==='audit'?(take?.corrected?'Measured poses':'IK proposal'):$(mode).textContent;
const context=()=>take?{frame:frameLabel(frame),role,actor:$(role).textContent,view:title()}:null;
const speed=()=>Number($('rate').value);
const last=()=>take.frames.length-1;
const clamp=i=>Math.min(last(),Math.max(0,Math.floor(i)||0));

function pickStatus(){
  const status=pick(entry.name);
  $('picked').textContent=decision(entry.name)||'No decision';
  $('undoVote').disabled=!status;
  for(const button of document.querySelectorAll('[data-pick]'))pressed(button,button.dataset.pick===status);
  const all=entries(),count=all.filter(t=>pick(t.name)).length;
  $('progressMark').textContent=count+' / '+all.length+' reviewed';
  for(const option of $('take').options){
    const p=pick(option.value);
    option.label=(p?{keep:'✓ ',change:'↻ ',stock:'○ ',revisit:'◇ '}[p]:'')+option.text;
  }
  tools.status();
}
function nextOpen(){
  const rows=entries(),i=rows.indexOf(entry);
  const next=rows.slice(i+1).concat(rows.slice(0,i)).find(t=>!pick(t.name)&&Object.values(t.angles)[0]?.length===2);
  if(!next)return tools.flash('No other open takes in this phase');
  $('take').value=next.name;
  $('take').onchange();
}
function choose(button){
  if(!entry||$('verdict').hidden)return;
  // A take you have watched keeps your pick while another camera of it loads. One that has not shown yet says so.
  if(!take&&entry!==seen)return tools.flash('Still loading · nothing saved');
  const key=button?.dataset.pick||'',name=entry.name;
  if(key&&!Object.hasOwn(choices,key))return;
  const cam=$('cam');
  const detail=key?{status:choices[key],build:title(),frame:frameLabel(frame),camera:cam.selectedOptions[0]?.textContent||cam.value}:null;
  localPicks.set(name,key);
  pickContext.set(name,detail);
  try{
    if(detail){
      localStorage.setItem(pickKey(name),key);
      localStorage.setItem(decisionKeyFor(lib.scope,name),JSON.stringify(detail));
    }else{
      localStorage.removeItem(pickKey(name));
      localStorage.removeItem(decisionKeyFor(lib.scope,name));
    }
    pendingDecisions.delete(name);
  }catch{pendingDecisions.add(name)}
  pickStatus();
  tools.flash(pendingDecisions.has(name)?'Saved in this tab only · back up TXT':key?words()[key]+' · saved here':'Decision cleared');
  if(key==='change'){
    const field=$('takeNotes');
    if(document.body.classList.contains('clean'))showClean(false);
    field.focus();
    field.setSelectionRange(field.value.length,field.value.length);
  }
}

function link(){
  const url=new URL(location.href);
  const q=url.searchParams;
  for(const [k,v] of Object.entries({phase:$('round').value,take:entry.name,cam:$('cam').value,
    actor:role,point,mode,f:frame,speed:speed(),play:0}))q.set(k,v);
  if(shown.trace)q.set('trace','1');else q.delete('trace');
  if(mode==='wipe')q.set('cut',$('divider').value);
  else q.delete('cut');
  if(entry.kind==='interface'&&focusUI)q.set('focusUI','1');
  else q.delete('focusUI');
  url.hash='';
  return url.href;
}
// The address keeps your place in the take. The camera is only in a copied
// link: opened again, the page starts on the player's own view.
function remember(){
  if(!take)return;
  const url=new URL(link());
  url.searchParams.delete('cam');
  try{history.replaceState(null,'',url.href)}catch{/* Clipboard and download still work. */}
}
// Draw from a small moving set of decoded images on large recordings.
// The source URLs and the frame clock are unchanged. Never hold a whole clip
// as decoded surfaces. Old entries can be reclaimed as the window moves.
function lookAhead(take) {
  const [w,h]=take.spec?.size??[];
  const layers=take.corrected?[take.images,take.corrected]:[take.images];
  if(!(w>=1920&&h>0)||typeof Image.prototype.decode!=='function')return null;
  const mb=navigator.deviceMemory<=4?40:96;
  const keep=Math.min(3,Math.floor(mb*1024*1024/(w*h*layers.length*4)));
  if(keep<1)return null;
  const pool=new Map();
  return (i)=>{
    const next=new Set();
    for(let k=1;k<=keep;k++)next.add((i+k)%take.frames.length);
    for(const key of pool.keys())if(!next.has(key))pool.delete(key);
    for(const key of next){
      if(pool.has(key))continue;
      const pair=layers.map(list=>{
        const im=new Image();
        im.decoding='async';
        im.src=list[key];
        im.decode().catch(()=>{}); // A canceled angle may revoke these URLs.
        return im;
      });
      pool.set(key,pair);
    }
  };
}

function mayLocate(){
  return !!take&&!lib.live&&entry.kind!=='interface'&&mode!=='wipe'&&Object.keys(entry.angles).length>1;
}
function locateHint(){
  $('locate').hidden=playing||!mayLocate()||
    visibleInView(take.frames[frame],role,point,$('cam').value,mode==='split');
}
async function locate(){
  if(!mayLocate())return;
  stop();
  const {signal}=controller,at=frame,key=point,actor=role,viewMode=mode;
  const current=()=>!signal.aborted&&frame===at&&point===key&&role===actor&&mode===viewMode&&!playing;
  const fits=(film,cam)=>!!film.frames[at]&&visibleInView(film.frames[at],actor,key,cam,viewMode==='split');
  const button=$('locate');
  shown.pointer=true;
  pressed($('pointer'),true);
  draw(at);
  remember();
  if(button.hidden){tools.flash('Point in frame');return}
  button.disabled=true;
  try {
    tools.flash('Looking for another angle…');
    const angle=await findView(entry,$('cam').value,actor,signal,fits);
    if(!current())return;
    if(angle)load({angle,same:true});
    else tools.flash('Point outside the recorded views');
  }catch{
    if(current())tools.flash('Could not check the other cameras');
  }finally{
    if(!signal.aborted)button.disabled=false;
  }
}

function draw(i){
  if(!take||!display)return;
  frame=clamp(i);
  if(warm&&document.visibilityState==='visible'&&(playing||frame===0))warm(frame);
  const hud=take.section==='interface'&&mode!=='audit';
  const magnify=mode!=='wipe'&&hud&&focusUI;
  display.draw(frame,hud?{actual:false,solved:false,pointer:false,zoom:false}:shown);
  if(!playing)locateHint();
  $('traceHint').hidden=!shown.trace||$('trace').hidden;
  $('stage').classList.toggle('readCard',magnify);
  if(magnify){
    const crop=entry.regions?.findLast(v=>v.from<=frame)??{x:0,y:.3,scale:2.6};
    const style=$('stage').style;
    style.setProperty('--hudX',(-100*crop.x)+'%');
    style.setProperty('--hudY',(-100*crop.y)+'%');
    style.setProperty('--hudK',crop.scale);
  }
}
// Play the active phase, first pass or short list just once.
let touring=false, pausedList=false, listComplete=false;
const listButton=$('playList');
function listUI(){
  listButton.disabled=!touring&&(!take||!lib||entries().length<2||$('play').disabled);
  listButton.setAttribute('aria-pressed',String(touring));
  listButton.dataset.state=touring?'playing':pausedList?'paused':listComplete?'complete':'idle';
  listButton.textContent=touring?'Pause list':pausedList?'Resume list':'Play list';
}
function stopList(reset=false){
  if(reset){pausedList=false;listComplete=false}
  else if(touring)pausedList=true;
  touring=false;
  listUI();
}
function nextList(row){
  $('take').value=row.name;
  load({listAdvance:true});
}
function advanceList(){
  const rows=entries(), index=rows.findIndex(t=>t.name===entry.name);
  if(index>=0&&index+1<rows.length){nextList(rows[index+1]);return}
  stop(true);
  stopList(true);
  draw(last());
  remember();
  listComplete=true;
  listUI();
  tools.flash('List complete · '+rows.length+' takes');
}
listButton.onclick=()=>{
  if(touring){stop();if(take)remember();return}
  if(!take||entries().length<2)return;
  const rows=entries(),again=!pausedList&&entry.name===rows.at(-1).name&&frame===last();
  const fromStart=!pausedList;
  if(playing)stop(true);

  touring=true;
  pausedList=listComplete=false;
  listUI();
  if(again){nextList(rows[0]);return}
  if(!fromStart&&frame===last()){advanceList();return}
  if(fromStart){draw(0);remember()}
  run();
};
function pauseForNotes(){
  if(touring){stop();if(take)remember()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseForNotes()});
document.addEventListener('click',event=>{
  if(event.target.closest?.('#dictate,#stampNote'))pauseForNotes();
},true);
document.addEventListener('keydown',event=>{
  if(!event.repeat&&!event.isComposing&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&
     event.key.toLowerCase()==='m'&&!event.target.closest?.('input,textarea,select,[contenteditable]'))
    pauseForNotes();
},true);
listUI();

function stop(keepList=false){
  if(keepList!==true&&touring)stopList();
  if(playing)cancelAnimationFrame(request);
  playing=resume=false;
  locateHint();
  $('play').textContent='▶';
  $('play').setAttribute('aria-label','Play');
}
function seek(i){if(take){stop();draw(i);remember()}}
function animate(t){
  if(!playing||!take)return;
  const next=timing.advance(start,(t-clock)*rate/1000);
  if(touring&&next>last()){advanceList();return}
  if(next>last()&&$('loop').getAttribute('aria-pressed')==='false'){seek(last());return}
  const at=((next%take.frames.length)+take.frames.length)%take.frames.length;
  if(frame!==at)draw(at);
  request=requestAnimationFrame(animate);
}
function run(){
  if(!take||playing)return;
  // A question may have zoomed into a lesson card. Return to the entire
  // encounter on Play. Leave an explicit zoom by the reviewer alone.
  if(guidedUI&&take.section==='interface'&&focusUI){
    guidedUI=focusUI=false;
    pressed($('zoom'),false);
    draw(frame);
    remember();
  }
  playing=resume=true;
  $('locate').hidden=true;
  start=frame===last()?0:frame;
  warm?.(start);
  clock=performance.now();
  rate=speed();
  $('play').textContent='Ⅱ';
  $('play').setAttribute('aria-label','Pause');
  request=requestAnimationFrame(animate);
}
function toggle(){if(playing){stop();remember()}else run()}

function reviewList(parent){
  parent.replaceChildren();
  for(const cue of prompts()){
    const b=jump(parent,cue.frame,cue.text,()=>{
      if($('reviewDialog').open)$('reviewDialog').close();
      focus(cue.frame,cue.point,cue.actor??entry.actor,cue.cam,cue.zoom);
    });
    b.disabled=!take;
  }
}
// A long list shows the question the film stands on. The page stays where
// it is, and playback leaves the reader's place alone.
function followStop(){
  const list=$('reviewPrompts'),row=playing?null:list.querySelector('[aria-current=true]');
  if(!row)return;
  const r=row.getBoundingClientRect(),l=list.getBoundingClientRect();
  if(r.top<l.top)list.scrollTop+=r.top-l.top;
  else if(r.bottom>l.bottom)list.scrollTop+=r.bottom-l.bottom;
}
function showReview(){
  const dlg=$('reviewDialog');
  if(dlg.open){dlg.close();return}
  $('reviewTitle').textContent='What to review · '+entry.title;
  reviewList($('reviewChoices'));
  dlg.showModal();
}
function stepStop(dir){
  const list=[...prompts()];
  if(dir<0)list.reverse();
  const cue=list.find(v=>dir*(v.frame-frame)>0)??list[0];
  if(!cue)return;
  focus(cue.frame,cue.point,cue.actor??entry.actor,cue.cam,cue.zoom);
  return frameLabel(frame)+' · '+cue.text;
}
function focus(i,key,actor,cam,zoom=true){
  if(!take)return;
  stop();
  if(take.section==='interface')guidedUI=focusUI=zoom;
  point=key;
  role=actor;
  frame=clamp(i);
  if(!shown.pointer){shown.pointer=true;pressed($('pointer'),true)}
  const current=$('cam').value;
  const next=Object.hasOwn(entry.angles,cam)?cam:current;
  // Only a guided jump may bring an off-screen point back into view.
  // Manual angle changes and frame stepping keep the requested camera.
  let angle=isSurface(next)&&actor!==entry.actor?sceneView(entry.angles):next;
  if(!cam&&angle===current&&entry.kind!=='interface'&&
      !visibleInView(take.frames[frame],actor,key,current,mode==='split')){
    const preferred=current.startsWith('hand')?'anatomy':entry.angle;
    const fallback=[preferred,sceneView(entry.angles),'game'].find(a=>a!==current&&Object.hasOwn(entry.angles,a)&&
      (!isSurface(a)||actor===entry.actor));
    if(fallback)angle=fallback;
  }
  if(angle!==current){
    load({angle,same:true});
    return;
  }
  inspect();
  followStop();
}
function inspect(){
  if(!take)return;
  const surface=isSurface($('cam').value);
  if(surface)role=entry.actor;
  if(!modes.includes(mode)||$(mode).hidden)mode=take.corrected?'split':'audit';
  const hud=take.section==='interface'&&mode!=='audit';
  $('zoom').textContent=hud?'Read text · Z':'4× detail';
  $('zoom').title=hud?'Enlarge the instruction or defeat message on both recordings (Z)':'Magnify the selected point (Z)';
  pressed($('zoom'),hud?focusUI:shown.zoom);
  const split=mode==='split',wipe=mode==='wipe',solo=mode==='before'||mode==='after';
  $('wipeStage').hidden=!wipe;
  $('zoom').hidden=wipe;
  $('pointer').hidden=wipe||hud;
  const info=wipe?'Drag across the frame · '+take.labels[0]+' left, '+take.labels[1]+' right':
    mode==='transfer'?'Proposed rig transfer · game image unchanged':
    mode==='audit'?take.corrected?'Measured landmarks from both renders':'Proposed IK landmarks · game image unchanged':
    isBody($('cam').value)&&take.profiles[role]?.family==='humanoid'?'Rendered body · overhead camera lean removed':
    surface?'Rendered rig surfaces · diagnostic colors':
    entry.kind==='interface'?'Recorded interface and game':entry.kind==='effect'?'Recorded game effects':'Recorded game models';
  $('modeInfo').textContent=info;
  $('explainer').textContent=info;
  for(const key of modes)pressed($(key),mode===key);
  for(const key of ['player','boss']){
    pressed($(key),role===key);
    $(key).title=surface&&key!==role?'Switch to '+cameras[sceneView(entry.angles)]+' to inspect the other actor':'Inspect this actor';
  }
  $('image').hidden=$('stamp').hidden=$('guides').hidden=split||wipe;
  $('pair').hidden=!split;
  $('lens').hidden=split||wipe;
  $('stage').classList.toggle('split',split);
  $('actual').hidden=split||wipe||hud;
  $('solved').hidden=split||wipe||solo;
  const pairNames=take.corrected&&named();
  $('actual').textContent=solo?'Skeleton':pairNames?pairNames[0]+' rig':'Game rig';
  $('solved').textContent=mode==='transfer'?'Transfer':pairNames?pairNames[1]+' rig':take.corrected?'Astra rig':'IK guide';
  $('stage').classList.toggle('interface',entry.kind==='interface');
  $('geometryKey').hidden=!surface;
  const support=take.surface==='wyrm'||take.surface==='hauler';
  // A recording made by another renderer brings the key to its own colors.
  const colors=take.legend?.colors??(support?
    [...take.surface==='wyrm'?[['#459fff','Front paws'],['#f6cc58','Hind paws']]:
      [['#459fff','Right leg'],['#f6cc58','Left leg'],['#62dfb4','Boots and wheels']],
      ['#6de4e2','Floor'],['#fe8275','Below floor']]:
    take.surface==='skin'?[]:
      [['#459fff','Right arm'],['#ff8a49','Glove'],['#62dfb4','Wrist seam'],['#f6cc58','Left arm'],
        ...$('cam').value.startsWith('hand')?[['#b987f4','Prop']]:[]]);
  const key=$('geometryKey');
  const badge=document.createElement('b');
  badge.textContent=take.legend?.title??(take.surface==='skin'?'Rendered skin · neutral material':'Diagnostic surface');
  key.replaceChildren(badge,...colors.map(([color,text])=>{
    const label=document.createElement('span');
    label.style.setProperty('--key',color);
    label.textContent=text;
    return label;
  }));
  $('compareHint').hidden=!entry.hint;
  $('compareHint').textContent=entry.hint??'';
  const copy=$('changeCopy'),said=entry.changes||entry.hint||(take.corrected?
    (take.comparison.identical?'Both recordings are identical.':'Compare the two recorded versions at the same frame.'):
    'Game footage with a proposed IK guide. The guide does not change the rendered model.');
  // A long text keeps the reader's place until the take changes.
  if(copy.textContent!==said){copy.textContent=said;copy.scrollTop=0}
  $('vTag').textContent=take.corrected?(entry.labels??take.labels??['Original','Candidate']).join(' → '):'Recorded pose';
  display=inspector(take,role,point,mode,seek,focus);
  point=display.key;
  $('trace').hidden=wipe||hud||!canTrace(point);
  draw(frame);
  tools.refresh(true);
  remember();
}
function view(key){mode=key;inspect()}
function changeView(){
  const list=take.corrected?['split','before','after']:['audit','before'];
  view(list[(list.indexOf(mode)+1)%list.length]);
  if(document.body.classList.contains('clean'))tools.flash(title());
}
function ready(yes){
  $('pack').disabled=!yes;
  $('swap').disabled=!yes||!take?.corrected;
  $('swap').title=take?.corrected?'Swap matched versions (B)':'No matched version';
  if(!yes&&!touring)listButton.disabled=true;
  for(const id of ['copy','save','prev','next','play','scrub','point','clean','zoom','trace','locate','player','boss',...modes])
    $(id).disabled=!yes;
  $('wipe').disabled=$('swap').disabled;
  $('busy').hidden=yes;
  if(!yes)$('locate').hidden=true;
  $('zoom').hidden=!yes;
}
function progress(message,amount,image){
  $('feedback').textContent=message;
  if(amount==null)$('load').removeAttribute('value');
  else $('load').value=amount;
  if(image){$('image').hidden=false;$('image').src=image}
}
const bearings={ascii:'bodyBack',asciiLeft:'bodyLeft',asciiFront:'bodyFront',asciiRight:'bodyRight',game:'bodyBack',left:'bodyLeft',frontgame:'bodyFront',right:'bodyRight'};
let sceneReturn;
function camerasFor(wanted){
  const angles=Object.keys(entry.angles);
  $('cam').replaceChildren(...angles.map(v=>new Option(cameras[v],v)));
  $('cam').value=angles.includes(wanted)?wanted:entry.angle??angles[0];
  const angle=$('cam').value,solo=isBody(angle);
  const isolate=$('isolate');
  const paired=angles.find(k=>bearings[k]===angle);
  if(!solo)sceneReturn=angle;
  else if(!angles.includes(sceneReturn)||bearings[sceneReturn]&&bearings[sceneReturn]!==angle)
    sceneReturn=paired??sceneView(entry.angles,'game');
  isolate.hidden=!angles.some(isBody);
  isolate.dataset.target=solo?sceneReturn:angles.includes(bearings[angle])?bearings[angle]:
    angles.includes('bodyFront')?'bodyFront':angles.find(isBody)??'';
  pressed(isolate,solo);
  isolate.title=solo?'Return to '+cameras[sceneReturn]+' (I)':'Isolate the subject in four directions (I)';
  $('quickCam').setAttribute('aria-label',solo?'Body camera':'Gameplay camera');
  $('quickCam').title=solo?'These directions follow the subject’s starting pose. I returns to the scene.':
    'Gameplay angles follow gcd’s starting direction. C cycles cameras.';
  for(const b of $('quickCam').querySelectorAll('[data-cam]')){
    const view=solo&&bearings[b.dataset.cam]||angles.find(a=>a===b.dataset.cam||bearings[a]&&bearings[a]===bearings[b.dataset.cam])||b.dataset.cam;
    b.dataset.target=view;
    b.hidden=!angles.includes(view);
    pressed(b,view===angle);
  }
}

// The names of the two versions wherever the page says which is which.
function nameVersions(){
  const names=[$('before'),$('after')].map(b=>b.textContent);
  for(const [i,id] of ['oldFilm','newFilm'].entries()){
    $(id).alt=names[i];
    $('wipeStage').querySelector(i?'.mint':'.amber').textContent=names[i];
  }
  $('divider').setAttribute('aria-label','Reveal '+names[0]+' on the left and '+names[1]+' on the right');
  $('divider').setAttribute('aria-valuetext',$('divider').value+'% '+names[0]);
}
// The take's own scene in the running game, as in the shared master. The
// review gives the server's port and each version's query, so the links
// follow the address this page was opened at, on a phone too.
function playScene(){
  const port=lib.play?.after,links=entry.play;
  const ready=Number.isInteger(port)&&port>0&&port<=65535&&!!links;
  $('playLinks').hidden=!ready;
  if(!ready)return;
  for(const [id,key,label] of [['full','new',$('after').textContent],['old','previous',$('before').textContent]]){
    const u=new URL('/',location.href);
    u.port=port;
    u.search=links[key]??'';
    $(id).hidden=!links[key];
    $(id).href=u.href;
    $(id).textContent=label+' ↗';
  }
}

async function load({angle,first=false,same=false,listAdvance=false}={}){
  if(!same&&!listAdvance)stopList(true);
  const auto=first?params.get('play')!=='0':listAdvance||playing||(!take&&resume);
  stop(true);
  resume=auto;
  controller?.abort();
  $('save').textContent='Export JSON ↓';
  controller=new AbortController();
  const {signal}=controller;
  take?.dispose?.();
  warm=take=display=null;
  entry=entries().find(t=>t.name===$('take').value);
  for(const a of $('tour').children)a.setAttribute('aria-current',String(a.dataset.take===entry.name));
  const pair=Object.values(entry.angles)[0]?.length===2;
  if(!same){
    sceneReturn=undefined;
    $('reviewPrompts').scrollTop=0;
    if(!first&&entry.kind==='interface')guidedUI=focusUI=false;
    role=first&&['player','boss'].includes(params.get('actor'))?params.get('actor'):entry.actor??'player';
    point=first&&params.get('point')||entry.point||prompts()[0]?.point||'palmR';
    frame=first&&params.has('f')?Number(params.get('f')):auto?0:entry.frame??prompts()[0]?.frame??0;
  }
  camerasFor(angle??(same?$('cam').value:openingCamera(entry)));
  $('player').textContent=lib.player??'gcd';
  $('boss').textContent=entry.boss??'Opponent';
  $('record').hidden=!lib.live;
  $('wipe').hidden=$('after').hidden=$('split').hidden=!pair;
  $('before').textContent=pair?named()?.[0]??'Production':'Game';
  $('after').textContent=named()?.[1]??'Astra';
  nameVersions();
  playScene();
  $('verdict').hidden=!pair;
  $('briefTitle').hidden=$('briefTitle').nextElementSibling.hidden=!prompts().length;
  for(const b of $('tour').children)b.setAttribute('aria-current',String(b.dataset.take===entry.name));
  if(!mode)mode=pair?'split':'audit';
  ready(false);
  $('image').hidden=$('guides').hidden=$('lens').hidden=$('pair').hidden=$('wipeStage').hidden=$('stamp').hidden=true;
  for(const id of ['checks','events','meter','pins','spark','beats','legend','point','phase','note','parity','compareHint','count','windows'])$(id).replaceChildren();
  $('counter').textContent='F — / —';
  $('name').textContent=entry.title;
  tools.refresh(false,true);
  reviewList($('reviewPrompts'));
  pickStatus();
  try{
    const result=await openTake(entry,$('cam').value,signal,progress);
    if(signal.aborted){result.dispose?.();return}
    take=result;
    timing=playbackClock(take);
    warm=lookAhead(take);
    take.section=entry.kind;
    take.named=named();
    take.labels=take.named??['Before · Game','After · Astra'];
    $('transfer').hidden=!canTransfer(take)||entry.kind==='interface'||isSurface($('cam').value);
    $('scrub').max=last();
    const cadence=timing.variable?'Variable steps':take.fps+' fps';
    $('parity').textContent=pair?(take.comparison.identical?'Identical images · control':take.frames.length+' matched frames'):cadence+' · game recording';
    $('evidence').textContent=[[take.spec.revision,take.comparison?.spec.revision].filter(Boolean).map(r=>r.slice(0,8)).join(' → '),cadence,take.spec.size?.join(' × ')].filter(Boolean).join(' · ');
    reviewList($('reviewPrompts'));
    ready(true);
    seen=entry;
    inspect();
    if(first&&params.get('clean')==='1')showClean(true);
    if(first&&params.get('inline')==='1')tools.setInline(true);
    listUI();
    if(resume)run();
    else followStop();
    if(!lib.live&&!navigator.connection?.saveData){
      const camera=$('cam').value,active=entry;
      // Let a direct link or a quick camera change settle before any extra I/O.
      setTimeout(()=>{if(!signal.aborted)void prefetchViews(active,camera,signal)},450);
    }
  }catch(e){
    if(signal.aborted)return;
    stopList(true);
    console.error(e);
    ready(false);
    progress(e.message);
    tools.refresh(false,false);
  }
}

function takeMenu(wanted){
  const group=phase();
  document.querySelector('.eyebrow').textContent=group?.title??lib.round;
  document.title=(group?.title??lib.title)+' · Motion Lab';
  $('edition').textContent=group?.short??lib.title;
  const all=entries(),select=$('take');
  select.replaceChildren();
  let parent=select;
  for(const t of all){
    if(t.group&&t.group!==parent.label){
      parent=document.createElement('optgroup');
      parent.label=t.group;
      select.append(parent);
    }else if(!t.group)parent=select;
    parent.append(new Option(t.title,t.name));
  }
  select.value=all.some(t=>t.name===wanted)?wanted:all[0].name;
  const quick=shortList()?all:all.filter(r=>r.featured);
  $('tour').parentElement.hidden=!quick.length;
  $('tour').replaceChildren(...quick.map(t=>{
    const a=document.createElement('a');
    a.href='?reel=1&phase='+encodeURIComponent($('round').value)+'&take='+encodeURIComponent(t.name);
    a.textContent=typeof t.featured==='string'?t.featured:t.title;
    a.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey)return;
      e.preventDefault();
      select.value=t.name;
      select.onchange();
    };
    a.dataset.take=t.name;
    return a;
  }));
}

async function copyLink(){
  const value=link();
  try{await copyText(value);tools.flash('Frame link copied')}
  catch{
    $('noteOutput').value=value;
    $('copyTitle').textContent='Copy frame link';
    $('copyFallback').showModal();
    $('noteOutput').select();
    $('copyFallback').addEventListener('close',()=>{$('copyTitle').textContent='Copy your notes'},{once:true});
  }
}

async function download(portable=false){
  $('pack').disabled=true;
  $('save').disabled=true;
  const name=entry.name,angle=$('cam').value,{signal}=controller;
  const progress=(done,total)=>{$('save').textContent='Saving '+Math.floor(100*done/total)+'%'};
  try{
    const rows=display.rows.map(row=>{
      const next={...row};
      if(mode!=='transfer')for(const k of ['player','boss']){
        const p=row[k];
        if(p.skin)next[k]={...p,ik:{...p.ik,...p.skin}};
      }
      return next;
    });
    const label=frameLabel(frame);
    const changes=$('changeCopy').textContent;
    const guide=prompts().filter(c=>!c.cam||c.cam===angle).map(({frame,point,text,actor})=>({frame,point,text,actor}));
    const config=portable&&portableConfig({lib,entry,take,changes,guide,frame,point,actor:role,mode,
      angle,camera:$('cam').selectedOptions[0].textContent,player:$('player').textContent,boss:$('boss').textContent});
    const data=await captureExport({...take,frames:rows},{mode,frame,point,actor:role,changes,review:{guide},...(mode==='wipe'?{cut:+$('divider').value}:{})},portable||$('include').checked,{signal,progress});
    signal.throwIfAborted();
    const a=document.createElement('a');
    const blob=portable?await portablePage(config,data,signal):data;
    signal.throwIfAborted();
    a.href=URL.createObjectURL(blob);
    a.download='motion-'+name+'-'+angle+'-'+label+(portable?'.html':'.json');
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    tools.flash(portable?'Saved page · notes stay private':'JSON exported · notes stay private');
  }catch(e){tools.flash(signal.aborted?'Export canceled · take changed':'Export failed · '+e.message)}
  finally{
    if(!signal.aborted){
      $('pack').disabled=$('save').disabled=!take;
      $('save').textContent='Export JSON ↓';
    }
  }
}

async function boot(){
  lib=await library(params.has('reel'));
  route=reviewRoute(lib);
  phases=reviewLists(lib,lib.phases?.slice()??[{id:'all',title:lib.round}]);
  if(route.length)phases.unshift({id:'first',title:'Start here · '+route.length+' checks',short:'First review'});
  $('round').replaceChildren(...phases.map(p=>new Option(p.title,p.id)));
  $('buildLabel').hidden=phases.length<2;
  const seed=lib.takes.find(t=>t.name===params.get('take'));
  const first=params.get('phase')==='first'&&route.includes(seed);
  const inGroup=phases.find(p=>p.id===params.get('phase'))?.entries?.some(t=>t.name===seed?.name);
  const wanted=seed&&!first&&!inGroup?phaseOf(seed):params.get('phase');
  $('round').value=phases.find(p=>p.id===wanted)?.id??phases[0].id;
  if(!lib.live){
    $('back').textContent='← Review index';
    $('back').href='./';
  }
  for(const t of lib.takes)loadDecision(t.name);
  takeMenu(seed?.name);
  const catalog=lib.takes.map(t=>({textContent:takeLabel(t),value:t.name}));
  const storageKeys=new Map(catalog.flatMap(({value})=>[[pickKey(value),value],[decisionKeyFor(lib.scope,value),value]]));
  window.addEventListener('storage',e=>{
    if(e.key===null)for(const t of catalog)loadDecision(t.value);
    else if(storageKeys.has(e.key))loadDecision(storageKeys.get(e.key));
    else return;
    if(entry)pickStatus();
  });
  tools=installReviewTools({scope:lib.scope,title:lib.title,context,play:toggle,seek,showClean,stepStop,showReview,changeView,nextOpen,catalog,decision,choose});
  installSearch(lib,decision,stop,t=>{
    $('round').value=phaseOf(t);
    takeMenu(t.name);
    mode=undefined;
    load();
  });
  $('round').onchange=()=>{takeMenu();mode=undefined;load()};
  $('take').onchange=()=>load();
  $('locate').onclick=locate;
  $('cam').onchange=()=>load({same:true});
  for(const b of $('quickCam').children)b.onclick=()=>{
    if(!b.hidden&&b.dataset.target&&$('cam').value!==b.dataset.target)load({angle:b.dataset.target,same:true});
  };
  $('closeReview').onclick=()=>$('reviewDialog').close();
  for(const key of modes)$(key).onclick=()=>view(key);
  for(const key of ['player','boss'])$(key).onclick=()=>{
    if(!take)return;
    role=key;
    if(isSurface($('cam').value)&&key!==entry.actor)load({angle:sceneView(entry.angles),same:true});
    else inspect();
  };
  for(const key in shown){
    pressed($(key),shown[key]);
    $(key).onclick=()=>{
      if(key==='zoom'&&take?.section==='interface'&&mode!=='audit'){
        guidedUI=false;
        focusUI=!focusUI;
        pressed($('zoom'),focusUI);
        remember();
      }else{
        shown[key]=!shown[key];
        pressed($(key),shown[key]);
        if(key==='trace')remember();
      }
      draw(frame);
    };
  }
  for(const button of document.querySelectorAll('[data-pick]')){
    button.onclick=()=>choose(button);
    if(!lib.picks)continue;
    button.textContent=words()[button.dataset.pick];
    button.title=button.title.replace(choices[button.dataset.pick],button.textContent);
  }
  $('undoVote').onclick=()=>choose(null);
  $('record').onclick=()=>load({same:true});
  $('play').onclick=toggle;
  $('prev').onclick=()=>seek(frame-1);
  $('next').onclick=()=>seek(frame+1);
  const slider=$('divider');
  function placeDivider(){
    $('wipeStage').style.setProperty('--cut',slider.value+'%');
    slider.setAttribute('aria-valuetext',slider.value+'% '+$('before').textContent);
  }
  if(params.has('cut'))slider.value=params.get('cut');
  placeDivider();
  slider.oninput=placeDivider;
  slider.onchange=remember;
  slider.ondblclick=()=>{slider.value='50';placeDivider();remember()};
  $('scrub').oninput=()=>seek(+$('scrub').value);
  $('point').onchange=()=>{point=$('point').value;inspect()};
  $('rate').onchange=()=>{if(playing){stop(true);run()}remember()};
  for(const opt of $('rate').options)if(+opt.value===+params.get('speed'))$('rate').value=opt.value;
  $('loop').onclick=()=>pressed($('loop'),$('loop').getAttribute('aria-pressed')!=='true');
  $('unseen').onclick=nextOpen;
  $('copy').onclick=copyLink;
  $('save').onclick=()=>download(false);
  $('pack').onclick=()=>download(true);
  $('swap').onclick=()=>{if(take?.corrected)view(mode==='before'?'after':'before')};
  await load({first:true,angle:params.get('cam')});
}
boot().catch(e=>{console.error(e);progress(e.message)});
