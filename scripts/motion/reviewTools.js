// On the home network a browser may omit navigator.clipboard on HTTP.
// Keep the synchronous copy inside the user's click. Callers offer a
// selectable preview or TXT if the browser refuses both methods.
export async function copyText(text) {
  if(navigator.clipboard?.writeText){
    try{await navigator.clipboard.writeText(text);return}
    catch{/* Some browsers reserve clipboard access for secure tabs. */}
  }
  const field=document.createElement('textarea'),old=document.activeElement;
  field.readOnly=true;
  field.value=text;
  field.style.cssText='position:fixed;left:-9999px;top:0;opacity:0;font-size:16px';
  document.body.append(field);
  try{
    field.focus({preventScroll:true});
    field.select();
    field.setSelectionRange(0,text.length);
    if(!document.execCommand?.('copy'))throw Error('Manual copy required');
  }finally{
    field.remove();
    old?.focus?.({preventScroll:true});
  }
}

// One catalogue identity per take, even in a short list or an inspection route.
export const pickLabels={keep:'Accept',change:'More edits',stock:'Keep original',revisit:'Revisit'};
// A review can call them by its own versions' names. Storage keeps the keys
// and the words above, so earlier decisions stay readable.
export const pickWords=lib=>({...pickLabels,...lib?.picks});
export const pickKeyFor=(scope,name)=>'astra.motion.pick.v1.'+JSON.stringify([scope,name]);
export const noteKeyFor=(scope,name)=>'astra.motion.notes.v1.'+JSON.stringify([scope,name]);
export const takeLabel=t=>[t.group,t.title,t.name].filter(Boolean).join(' · ');
export const decisionKeyFor=(scope,name)=>'astra.motion.decision.v1.'+JSON.stringify([scope,name]);
export function decisionDetails(scope,name,key){
  if(!key)return null;
  try{
    const value=JSON.parse(localStorage.getItem(decisionKeyFor(scope,name)));
    if(value?.status===pickLabels[key]&&[value.build,value.camera,value.frame].every(v=>typeof v==='string'))return value;
  }catch{/* A legacy choice can still be read on its own. */}
  return null;
}
export const decisionText=(key,detail,words=pickLabels)=>Object.hasOwn(pickLabels,key)?
  [words[key],detail?.build,detail?.camera,detail?.frame].filter(Boolean).join(' · '):'';
export function packetFor(title,entries){
  return [
    title+' · Motion Lab feedback',
    'Please address these take notes in the isolated preview. Keep the earlier version available for comparison.',
    ...entries.map(([label,body])=>'## '+label+'\n'+body.trim())
  ].join('\n\n');
}

export function downloadFeedback(text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.download='motion-notes-'+new Date().toISOString().slice(0,10)+'.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}

// Shared by the live viewer and the self-contained audit. Store plain text
// per take, independently of build, camera, actor and exact-frame URLs.
export function installReviewTools({scope,title,context,play,seek,showClean,stepStop,showReview,catalog,decision,changeView,nextOpen,choose}) {
  const voice=installLabVoice({context,showClean});
  const $=id=>document.getElementById(id);
  const picker=$('take'), notes=$('takeNotes'), help=$('shortcuts');
  const expanded=()=>document.body.classList.contains('clean');
  const inline=()=>document.body.classList.contains('inline-clean');
  const text=select=>select.selectedOptions[0]?.textContent||select.value;
  const choices=()=>Array.from(picker.options);
  const storageKey=name=>noteKeyFor(scope,name);
  const unsaved=new Map(),cache=new Map();
  let selected, unavailable=false, timer, returnToFilm=false;

  function flash(message) {
    clearTimeout(timer);
    $('flash').textContent=message;
    $('flash').hidden=false;
    timer=setTimeout(()=>$('flash').hidden=true,1100);
  }
  function read(name) {
    if(unsaved.has(name))return unsaved.get(name);
    if(cache.has(name))return cache.get(name);
    try{
      const value=localStorage.getItem(storageKey(name))??'';
      cache.set(name,value);
      return value;
    }
    catch{unavailable=true;return ''}
  }
  function entries() {
    return (catalog??choices()).map(o=>[o.textContent,[decision?.(o.value),read(o.value)].filter(Boolean).join('\n')]).filter(([,value])=>value.trim());
  }
  function status() {
    const count=entries().length;
    const failed=unavailable||unsaved.size>0||decision?.pending?.();
    $('saved').textContent=failed?'Unsaved · back up TXT':(notes.value||decision?.(selected))?'Saved locally':'Autosave on';
    $('saved').classList.toggle('amber',failed);
    $('noteCount').textContent=count?'('+count+')':'';
    $('copyNotes').disabled=$('downloadNotes').disabled=!count;
  }
  function store() {
    if(selected==null)return;
    try {
      if(notes.value)localStorage.setItem(storageKey(selected),notes.value);
      else localStorage.removeItem(storageKey(selected));
      cache.set(selected,notes.value);
      unsaved.delete(selected);
      unavailable=false;
    } catch {
      // Even a full or disabled storage area must allow copying this session.
      unsaved.set(selected,notes.value);
    }
    status();
  }
  notes.oninput=store;
  window.addEventListener('storage',event=>{
    if(selected==null)return;
    if(event.key!==null&&!event.key.startsWith('astra.motion.notes.v1.'))return;
    cache.clear();
    if(event.key===storageKey(selected) || event.key===null) {
      const next=read(selected);
      if(notes.value!==next)notes.value=next;
    }
    status();
  });
  function leaveNotes(){
    const expand=returnToFilm;
    notes.blur();
    if(expand)showClean(true);
    else $('play').focus({preventScroll:true});
    returnToFilm=false;
  }
  notes.onblur=e=>{if(e.relatedTarget!==$('stampNote'))returnToFilm=false};
  function edit() {
    if(!selected)return;
    const wasClean=expanded();
    if(wasClean) showClean(false);
    notes.focus();
    returnToFilm=wasClean;
    notes.setSelectionRange(notes.value.length,notes.value.length);
  }
  $('stampNote').onclick=()=>{
    const info=context();
    if(!info)return;
    const start=notes.selectionEnd;
    const prefix=start && notes.value[start-1]!=='\n'?'\n':'';
    notes.setRangeText(prefix+'['+[info.frame,info.actor,text($('cam')),info.view].join(' · ')+'] ',
      start,start,'end');
    store();
    notes.focus();
  };
  const packet=()=>packetFor(title,entries());
  $('copyNotes').onclick=async()=>{
    const output=packet();
    try{
      await copyText(output);
      flash('Copied all notes · paste into Codex');
    }catch{
      $('noteOutput').value=output;
      $('copyFallback').showModal();
      $('noteOutput').select();
    }
  };
  $('closeFallback').onclick=()=>$('copyFallback').close();
  $('downloadNotes').onclick=()=>downloadFeedback(packet());

  function setInline(value){
    if(value && $('inlineClean').disabled)return;
    document.body.classList.toggle('inline-clean',value);
    $('inlineClean').setAttribute('aria-pressed',String(value));
    $('inlineLabel').textContent=value?'Show overlays':'Hide overlays';
  }
  $('inlineClean').onclick=()=>setInline(!inline());
  function refresh(footage,loading=false){
    const label=text(picker), length=picker.options.length;
    $('watchName').textContent=$('noteTake').textContent=label;
    $('watchMode').textContent=context()?.view||'';
    $('takeIndex').textContent=(picker.selectedIndex+1)+' / '+length;
    $('backTake').disabled=$('forwardTake').disabled=length<2;
    $('stampNote').disabled=loading;
    voice.refresh(loading);
    $('inlineClean').disabled=!footage||loading;
    if(!footage&&!loading){setInline(false);showClean(false)}
    if(selected!==picker.value) {
      selected=picker.value;
      notes.value=read(selected);
    }
    status();
  }
  function cycle(select,dir){
    // Keep the same comparison while cycling, including in expanded view.
    const options=Array.from(select.options).filter(o=>!o.disabled);
    const n=options.length;
    if(n<2) return;
    select.value=options[(options.indexOf(select.selectedOptions[0])+dir+n)%n].value;
    select.onchange();
    if(expanded())flash(text(select));
  }
  $('backTake').onclick=()=>cycle(picker,-1);
  $('forwardTake').onclick=()=>cycle(picker,1);
  function speed(dir){
    const rate=$('rate');
    if(!dir) rate.value='1';
    else rate.selectedIndex=Math.max(0,Math.min(rate.options.length-1,rate.selectedIndex+dir));
    rate.onchange();
    flash(text(rate));
  }
  function jump(dir){
    const frames=Array.from($('events').querySelectorAll('[data-frame]'),b=>+b.dataset.frame);
    if(!frames.length)return flash('No combat events');
    if(dir<0)frames.reverse();
    const now=+$('scrub').value;
    seek(frames.find(f=>dir*(f-now)>0)??frames[0]);
  }
  function toggleHelp(){
    if(help.open) help.close();
    else help.showModal();
  }
  $('help').onclick=$('closeHelp').onclick=toggleHelp;
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return;
    const k=e.key.toLowerCase();
    if($('catalog')?.open)return;
    if($('reviewDialog')?.open){
      if(k==='r'){e.preventDefault();if(!e.repeat)showReview()}
      return;
    }
    if(help.open||$('copyFallback').open){
      if(help.open&&k==='?'){e.preventDefault();if(!e.repeat)toggleHelp()}
      return;
    }
    if(e.target===notes && k==='escape'){
      e.preventDefault();
      leaveNotes();
      return;
    }
    if(e.target.isContentEditable||e.target.matches('textarea,input:not([type=range])'))return;
    // Space must not re-click the most recently used button or pop a select.
    // Enter and the native select arrows stay available for keyboard access.
    const actions={
      b:()=>$('swap').click(),
      ' ':play,'[':()=>cycle(picker,-1),']':()=>cycle(picker,1),
      '-':()=>speed(-1),'=':()=>speed(1),'+':()=>speed(1),'1':()=>speed(0),
      '0':()=>seek(0),home:()=>seek(0),end:()=>seek(+$('scrub').max),
      arrowleft:()=>seek(+$('scrub').value-(e.shiftKey?10:1)),
      arrowright:()=>seek(+$('scrub').value+(e.shiftKey?10:1)),
      // Call the same actor handler without firing a document click. In
      // expanded view, a click anywhere on the video restores controls.
      e:()=>jump(e.shiftKey?-1:1),a:()=>$(context().role==='player'?'boss':'player').onclick(),
      c:()=>cycle($('cam'),e.shiftKey?-1:1),z:()=>$('zoom').onclick(),
      n:()=>{edit();if(e.shiftKey)$('stampNote').click()},'?':toggleHelp,
      h:()=>showClean(!expanded()),
      o:()=>{if(expanded()){showClean(false);setInline(true)}else setInline(!inline())},
    };
    if(showReview)actions.r=showReview;
    if(changeView)actions.v=changeView;
    const locate=$('locate');
    if(locate&&!locate.disabled)actions.f=()=>locate.onclick();
    const isolate=$('isolate');
    if(isolate&&!isolate.hidden)actions.i=()=>isolate.onclick();
    const trace=$('trace');
    if(trace&&!trace.hidden&&!trace.disabled&&!expanded()&&!inline())actions.t=()=>trace.onclick();
    const wipe=$('wipe');
    if(wipe&&!wipe.hidden&&!wipe.disabled)actions.w=()=>{
      const back=wipe.getAttribute('aria-pressed')==='true';
      $(back?'split':'wipe').onclick();
      if(expanded())flash(back?'Compare':'Wipe');
    };
    if(nextOpen)actions.u=nextOpen;
    if(choose&&!$('verdict').hidden)for(const [code,value] of [['k','keep'],['x','change']])
      actions[code]=()=>choose(document.querySelector('[data-pick='+value+']'));
    if(stepStop)for(const [key,dir] of [['j',-1],['l',1]])actions[key]=()=>{
      const label=stepStop(dir);
      if(!label)flash('No guided stops in this take');
      else if(expanded())flash(label);
    };
    if(expanded()) actions.escape=actions.enter=()=>showClean(false);
    else if(inline())actions.escape=()=>setInline(false);
    const key=e.code==='Space'?' ':k;
    if(!Object.hasOwn(actions,key))return;
    if(e.target.matches('select,#divider')&&['home','end','arrowleft','arrowright'].includes(key))return;
    e.preventDefault();
    if(e.repeat && !['arrowleft','arrowright','-','=','+'].includes(key))return;
    // K and X stay on while a recording loads: choose() knows whether this take has been seen.
    if(!context()&&!['[',']','?','escape','enter','h','n','k','x'].includes(key))return;
    actions[key]();
  });
  return {refresh,setInline,status,flash};
}

// Astra Motion Lab. Keep notes on the page's existing per-take input
// path. The browser's Auto frame preference is shared across this origin.
export function installLabVoice({context,showClean,dictationLanguage}){
  const $=id=>document.getElementById(id);
  const notes=$('takeNotes'),picker=$('take'),stamp=$('stampNote');
  // Older engines lack field-sizing. Reserve the panel height while measuring
  // so shrinking the field to its minimum never scrolls the page mid-edit.
  if(!CSS.supports('field-sizing','content')){
    const panel=notes.parentElement;
    let width;
    function fit(){
      if(!notes.clientWidth)return;
      panel.style.minHeight=panel.offsetHeight+'px';
      notes.style.height='auto';
      const border=notes.offsetHeight-notes.clientHeight;
      notes.style.height=(notes.scrollHeight+border)+'px';
      panel.style.removeProperty('min-height');
    }
    // The review updates the save status after input, frame stamps, take
    // changes and cross-tab reloads, including writes that emit no input.
    new MutationObserver(fit).observe(document.getElementById('saved'),{childList:true});
    new ResizeObserver(([entry])=>{
      if(width===entry.contentRect.width)return;
      width=entry.contentRect.width;
      fit();
    }).observe(notes);
    fit();
  }
  const text=select=>select.selectedOptions[0]?.textContent||select.value;
  const expanded=()=>document.body.classList.contains('clean');
  function edit(){
    notes.focus();
    notes.setSelectionRange(notes.value.length,notes.value.length);
  }
  // Use the regular autosave, status, copy and TXT handlers. Do not
  // write a parallel note, retain an audio stream or save interim words.
  const store=()=>notes.dispatchEvent(new Event('input',{bubbles:true}));
  // Speech is opt-in per note. A late result must never go to the next take.
  const mic=$('dictate'), say=$('voiceState');
  const autoFrame=$('autoFrame'), autoKey='astra.motion.autoFrame.v1';
  function setAutoFrame(on){
    autoFrame.setAttribute('aria-pressed',String(on));
    $('autoFrameState').textContent=on?'On':'Off';
  }
  try{setAutoFrame(localStorage.getItem(autoKey)==='1')}catch{setAutoFrame(false)}
  autoFrame.onclick=()=>{
    const on=autoFrame.getAttribute('aria-pressed')!=='true';
    setAutoFrame(on);
    try{localStorage.setItem(autoKey,on?'1':'0')}catch{}
  };
  window.addEventListener('storage',e=>{if(e.key===autoKey||e.key===null)setAutoFrame(e.newValue==='1')});
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  const windows=/Windows/i.test(navigator.userAgent);
  const fallback=windows?'Click the notes box and press Win + H.':'Use your keyboard’s dictation in the notes box.';
  const idle=Speech?'Your browser may process voice online.':fallback;
  let voice=null;
  function voiceUI(message=idle) {
    mic.setAttribute('aria-pressed',String(!!voice));
    $('micLabel').textContent=voice?'Stop':Speech?'Dictate':'Voice typing';
    say.textContent=message;
    say.scrollTop=say.scrollHeight;
  }
  function endVoice(message=idle) {
    const old=voice;
    voice=null;
    clearTimeout(old?.timer);
    if(old) {
      old.input.onresult=old.input.onerror=old.input.onend=old.input.onstart=null;
      try{old.input.abort()}catch{}
    }
    voiceUI(message);
  }
  function dictate(){
    if(voice){
      const current=voice;
      if(current.stopping)return;
      current.stopping=true;
      voiceUI('Finishing…');
      current.timer=setTimeout(()=>{if(voice===current)endVoice()},3000);
      try{current.input.stop()}catch{endVoice()}
      return;
    }
    const info=context();
    if(!info||!picker.value||notes.disabled||mic.disabled||!$('busy').hidden)return;
    if(expanded()){
      if(showClean)showClean(false);
      else $('stage').click();
    }
    const assist=reason=>{
      endVoice(reason+' '+fallback);
      edit();
    };
    if(!Speech){assist('Browser dictation unavailable.');return}
    const stamp='['+[info.frame,info.actor,text($('cam')),info.view].join(' · ')+'] ';
    try{
      const input=new Speech();
      const active=voice={input,name:picker.value,consumed:0,started:false};
      input.lang=dictationLanguage||navigator.language||document.documentElement.lang||'en-US';
      input.continuous=true;
      input.interimResults=true;
      input.maxAlternatives=1;
      voiceUI('Waiting for microphone access…');
      input.onstart=()=>{if(voice===active)voiceUI('Listening at '+info.frame+'…')};
      input.onresult=e=>{
        if(voice!==active||active.name!==picker.value)return;
        let interim='';
        for(let i=active.consumed;i<e.results.length;i++){
          const result=e.results[i], words=result[0]?.transcript.trim();
          if(!result.isFinal){if(words)interim+=' '+words;continue}
          active.consumed=i+1;
          if(!words)continue;
          // Stamp only the first final phrase. Reuse a manual stamp already at the end.
          let prefix=' ';
          if(!active.started){
            prefix='';
            if(!notes.value.endsWith(stamp)){
              if(notes.value&&!notes.value.endsWith('\n'))prefix='\n';
              if(autoFrame.getAttribute('aria-pressed')==='true')prefix+=stamp;
            }
          }
          notes.setRangeText(prefix+words,notes.value.length,notes.value.length,'end');
          active.started=true;
          store();
        }
        voiceUI(interim.trim()||'Listening at '+info.frame+'…');
      };
      input.onerror=e=>{
        if(voice!==active)return;
        const why={'audio-capture':'No microphone available.','not-allowed':'Microphone permission blocked.',
          'service-not-allowed':'Speech service unavailable.',network:'Speech service offline.',
          'no-speech':'No speech detected.','language-not-supported':'Language unavailable.'};
        if(e.error==='aborted'||(e.error==='no-speech'&&active.started))endVoice();
        else assist(why[e.error]||'Could not start dictation.');
      };
      input.onend=()=>{if(voice===active)endVoice(active.started?'Voice note added. '+idle:idle)};
      input.start();
    }catch{assist('Speech service unavailable.')}
  }
  mic.onclick=dictate;
  voiceUI();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&voice)endVoice()});
  window.addEventListener('pagehide',()=>endVoice());

  // The picker can also change programmatically via a shortcut or list.
  // Call refresh from the review tool's refresh, before replacing the note.
  function refresh(loading=false){
    mic.disabled=loading;
    if(voice&&(loading||voice.name!==picker.value))endVoice();
  }
  picker.addEventListener('change',()=>refresh(stamp.disabled));
  new MutationObserver(()=>refresh(stamp.disabled)).observe(stamp,{attributes:true,attributeFilter:['disabled']});
  refresh(stamp.disabled);
  document.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()!=='m'||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.defaultPrevented)return;
    if(document.querySelector('dialog[open]')||e.target.isContentEditable||
      e.target.matches?.('textarea,input:not([type=range])'))return;
    e.preventDefault();
    if(!e.repeat)dictate();
  });
  return {refresh,dictate,endVoice};
}
