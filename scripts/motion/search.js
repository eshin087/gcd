const plain=s=>String(s).normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export function searchTakes(lib,query){
  const terms=plain(query).split(' ').filter(Boolean);
  const hits=[];
  for(const t of lib.takes){
    const phase=lib.phases?.find(p=>p.id===t.phase);
    const name=plain([t.title,t.name].join(' '));
    const names=[phase?.short,phase?.title,t.group,t.boss].filter(Boolean);
    // (a card may carry the character's name: it is said once)
    const section=names.filter((n,i)=>!names.some((m,j)=>j!==i&&m.includes(n)&&(m!==n||j<i))).join(' · ');
    const details=plain([section,t.actor==='player'?lib.player??'gcd':'',t.hint,...(t.review??[]).map(r=>r.text)].join(' '));
    if(terms.every(w=>name.includes(w)||details.includes(w)))
      hits.push({take:t,section,weight:terms.filter(w=>name.includes(w)).length});
  }
  return hits.sort((a,b)=>b.weight-a.weight);
}

export function installSearch(lib,decision,stop,open){
  const $=id=>document.getElementById(id);
  const dialog=$('catalog'),input=$('lookup'),rows=$('matches');
  function update(){
    const results=searchTakes(lib,input.value);
    $('matchCount').textContent=results.length?results.length+(results.length===1?' result':' results')+' · ↑ ↓ to move · Enter to open':'Try a shorter name or a body part.';
    rows.replaceChildren(...results.map(({take:t,section})=>{
      const b=document.createElement('button');
      const line=document.createElement('small');
      const label=document.createElement('span');
      line.textContent=[section,decision(t.name)].filter(Boolean).join(' · ');
      label.textContent=t.title;
      b.append(line,label);
      b.onclick=()=>{dialog.close();open(t)};
      return b;
    }));
    rows.scrollTop=0;
  }
  const show=()=>{
    stop();
    input.value='';
    update();
    dialog.showModal();
    input.focus();
  };
  input.oninput=update;
  $('findTake').onclick=show;
  $('closeCatalog').onclick=()=>dialog.close();
  document.addEventListener('keydown',e=>{
    if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.isComposing||e.repeat||
      document.querySelector('dialog[open]')||e.target.isContentEditable||e.target.matches('textarea,input'))return;
    e.preventDefault();
    show();
  });
  dialog.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){
      e.preventDefault();
      e.stopPropagation();
      dialog.close();
      return;
    }
    const cur=document.activeElement;
    if(e.key==='Enter'&&cur===input){
      e.preventDefault();
      rows.firstElementChild?.click();
    }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      const next=e.key==='ArrowDown'?cur.nextElementSibling:cur.previousElementSibling;
      const edge=e.key==='ArrowDown'?rows.firstElementChild:rows.lastElementChild;
      if(cur.parentNode===rows)(next??input).focus();
      else edge?.focus();
    }
  });
}
