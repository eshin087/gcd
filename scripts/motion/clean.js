// Shared with the self-contained review. This is a display preference only.
// Keep the playing clock, current frame, camera and inspector settings intact.
export function installCleanView() {
  const button=document.getElementById('clean'), stage=document.getElementById('stage');
  let active=false, scroll;
  function show(value) {
    if (active===value || (value && button.disabled)) return;
    if (value) scroll=[window.scrollX,window.scrollY];
    active=value;
    document.body.classList.toggle('clean',value);
    button.setAttribute('aria-pressed',String(value));
    if (value) {
      stage.tabIndex=0;
      stage.setAttribute('role','button');
      stage.setAttribute('aria-label','Show controls. Tap the video, press H or Escape to return. Space pauses or plays.');
      stage.focus({preventScroll:true});
    } else {
      for(const k of ['tabindex','role','aria-label']) stage.removeAttribute(k);
      button.focus({preventScroll:true});
      window.scrollTo(...scroll);
    }
  }
  button.onclick=()=>show(true);
  document.addEventListener('click',e=>{
    // Also allow tapping the black letterbox bars on a tall phone.
    if(active && !button.contains(e.target) && !e.target.closest('dialog')) show(false);
  });
  return show;
}
