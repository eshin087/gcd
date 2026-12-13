// Shared by the live viewer and the self-contained audit. Store plain text
// per take, independently of build, camera, actor and exact-frame URLs.
export function installReviewTools({scope,title,context,play,stop,seek,showClean,stepStop,showReview,catalog,decision,changeView,nextOpen}) {
  const $=id=>document.getElementById(id);
  const picker=$('take'), notes=$('takeNotes'), help=$('shortcuts');
  const expanded=()=>document.body.classList.contains('clean');
  const inline=()=>document.body.classList.contains('inline-clean');
  const text=select=>select.selectedOptions[0]?.textContent||select.value;
  const choices=()=>Array.from(picker.options);
  const storageKey=name=>'astra.motion.notes.v1.'+JSON.stringify([scope,name]);
  const unsaved=new Map();
  let selected, unavailable=false, timer, returnToFilm=false;

  function flash(message) {
    clearTimeout(timer);
    $('flash').textContent=message;
    $('flash').hidden=false;
    timer=setTimeout(()=>$('flash').hidden=true,1100);
  }
  function read(name) {
    if(unsaved.has(name))return unsaved.get(name);
    try{return localStorage.getItem(storageKey(name))??''}
    catch{unavailable=true;return ''}
  }
  function entries() {
    return (catalog??choices()).map(o=>[o.textContent,[decision?.(o.value),read(o.value)].filter(Boolean).join('\n')]).filter(([,value])=>value.trim());
  }
  function status() {
    const count=entries().length;
    const failed=unavailable||unsaved.size>0;
    $('saved').textContent=failed?'Unsaved · back up TXT':notes.value?'Saved locally':'Autosave on';
    $('saved').classList.toggle('amber',failed);
    $('noteCount').textContent=count?'('+count+')':'';
    $('copyNotes').disabled=$('downloadNotes').disabled=!count;
  }
  function store() {
    if(selected==null)return;
    try {
      if(notes.value)localStorage.setItem(storageKey(selected),notes.value);
      else localStorage.removeItem(storageKey(selected));
      unsaved.delete(selected);
      unavailable=false;
    } catch {
      // Even a full or disabled storage area must allow copying this session.
      unsaved.set(selected,notes.value);
    }
    status();
  }
  notes.oninput=store;
  notes.onfocus=()=>stop();
  window.addEventListener('storage',event=>{
    if(selected==null)return;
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
    stop();
    notes.focus();
    returnToFilm=wasClean;
    notes.setSelectionRange(notes.value.length,notes.value.length);
  }
  $('stampNote').onclick=()=>{
    const info=context();
    if(!info)return;
    stop();
    const start=notes.selectionEnd;
    const prefix=start && notes.value[start-1]!=='\n'?'\n':'';
    notes.setRangeText(prefix+'['+[info.frame,info.actor,text($('cam')),info.view].join(' · ')+'] ',
      start,start,'end');
    store();
    notes.focus();
  };
  const packet=()=>[
    title+' · Motion Lab feedback',
    'Please address these take notes in the isolated preview. Keep the earlier version available for comparison.',
    ...entries().map(([label,body])=>'## '+label+'\n'+body.trim())
  ].join('\n\n');
  $('copyNotes').onclick=async()=>{
    const output=packet();
    try{
      await navigator.clipboard.writeText(output);
      flash('Copied all notes · paste into Codex');
    }catch{
      $('noteOutput').value=output;
      $('copyFallback').showModal();
      $('noteOutput').select();
    }
  };
  $('closeFallback').onclick=()=>$('copyFallback').close();
  $('downloadNotes').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([packet()],{type:'text/plain;charset=utf-8'}));
    a.download='motion-notes-'+new Date().toISOString().slice(0,10)+'.txt';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };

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
    if(nextOpen)actions.u=nextOpen;
    if(stepStop)for(const [key,dir] of [['j',-1],['l',1]])actions[key]=()=>{
      const label=stepStop(dir);
      if(!label)flash('No guided stops in this take');
      else if(expanded())flash(label);
    };
    if(expanded()) actions.escape=actions.enter=()=>showClean(false);
    else if(inline())actions.escape=()=>setInline(false);
    const key=e.code==='Space'?' ':k;
    if(!Object.hasOwn(actions,key))return;
    if(e.target.matches('select')&&['home','end','arrowleft','arrowright'].includes(key))return;
    e.preventDefault();
    if(e.repeat && !['arrowleft','arrowright','-','=','+'].includes(key))return;
    if(!context()&&!['[',']','?','escape','enter','h','n'].includes(key))return;
    actions[key]();
  });
  return {refresh,setInline,status,flash};
}
