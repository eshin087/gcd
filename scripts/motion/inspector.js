import {markers,distances,localCm,measure,chart,phaseRuns,highlights,overlay,lens} from './review.js';
import {actionCaption,playbackClock} from './timeline.js';
import {drawSplit,jointTrace,viewOf} from './compare.js';
import {retargetRecording} from './retarget.js';

const $=id=>document.getElementById(id);
export const frameLabel=i=>'F'+String(i).padStart(3,'0');
const palette={Idle:'#57697c',Move:'#6ca6ba',Sprint:'#5cd4cb',Roll:'#84b9e8',Active:'#ffb765',
  Windup:'#aa91de',Commit:'#e1a284','Follow-through':'#cda884',Recovery:'#8192a3',
  Interrupted:'#ef8790',Guard:'#60b5d3',Release:'#ffba70',Feint:'#c998d3',Charge:'#d8ae42'};
const node=(kind,text,cls='')=>{
  const n=document.createElement(kind);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
};
export function jump(parent,i,text,fn,cls=''){
  const b=node('button',null,cls);
  b.dataset.frame=i;
  b.append(node('b',frameLabel(i)),node('span',text));
  b.onclick=fn;
  parent.append(b);
  return b;
}

function timeline(take,role,seek){
  for(const id of ['beats','legend','pins','events'])$(id).replaceChildren();
  const {frames}=take;
  const legend=new Set();
  for(const {label,count} of phaseRuns(frames,role)){
    const segment=node('div');
    segment.style.flex=count;
    segment.style.background=palette[label]??'#718699';
    segment.title=label+' · '+count+' frames';
    $('beats').append(segment);
    if(!legend.has(label)){
      const item=node('span',label),swatch=node('i');
      swatch.style.background=segment.style.background;
      item.prepend(swatch);
      $('legend').append(item);
      legend.add(label);
    }
  }
  for(const row of frames){
    const i=row.frame;
    for(const e of row.events){
      const hit=Number.isFinite(e.damage);
      const b=jump($('events'),i,e.label+(e.damage>0?' −'+Number(e.damage.toFixed(1)):''),()=>seek(i),hit?'':'cue');
      b.title=e.target==='player'?'Incoming':'Outgoing';
      if(!hit)continue;
      const pin=node('i');
      pin.style.left=100*i/Math.max(1,frames.length-1)+'%';
      $('pins').append(pin);
    }
  }
  if(!$('events').childElementCount)$('events').textContent='No combat events in this take.';
}

function issueList(take,role,focus){
  const {frames,corrected}=take;
  const list=highlights(frames,role);
  const other=corrected?highlights(frames.map(r=>({[role]:r[role].skin,frame:r.frame})),role):[];
  $('checks').replaceChildren();
  const [game,next]=corrected&&take.named||['Game','Astra'];
  for(const [set,kind] of [[list,game],[other,next]]){
    for(const row of set){
      const {index,point,unit,value}=row;
      const amount=unit==='m'?(100*value).toFixed(1)+' cm':value.toFixed(1)+unit;
      const b=jump($('checks'),index,row.label,()=>focus(index,point,role));
      b.lastChild.append(node('small',kind+' · '+amount));
      b.title='A measurement to inspect, not an automatic verdict';
    }
  }
  $('count').textContent=String(list.length+other.length);
  if(!list.length&&!other.length)$('checks').textContent='No threshold crossings. Review the motion at speed too.';
}

// Keep measured model points, the unmodified rigid-limb proposal and the
// cross-body guide apart. Never present a guide as a change to the mesh.
export function rowsFor(take,role,mode){
  const transfer=mode==='transfer'?retargetRecording(take,role):null;
  return take.frames.map((row,i)=>{
    const pose=row[role];
    let ik=transfer?.[i]??pose.ik;
    if(mode!=='transfer' && pose.skin) ik={...pose.ik,...pose.skin};
    return {...row,[role]:{...pose,ik}};
  });
}

export function canTransfer(take) {
  return ['player','boss'].every(key=>take.profiles[key].family==='humanoid');
}

export function inspector(take,role,point,mode,seek,focus){
  const rows=rowsFor(take,role,mode);
  const options=[];
  const points=new Set();
  for(const row of rows){
    const p=row[role];
    for(const k in p.points)if(p.points[k]||p.skin?.points?.[k])points.add(k);
    if(p.contact.point)points.add('contact');
    for(const [k,anchor] of Object.entries(distances)){
      if((p.points[anchor]&&localCm(p.metrics,k)!=null)||(p.skin?.points?.[anchor]&&localCm(p.skin.metrics,k)!=null))points.add(k);
    }
  }
  for(const [k,label] of Object.entries(markers)){
    if(points.has(k))options.push(new Option(label,k));
  }
  if(!options.length)options.push(new Option('Body root','root'));
  $('point').replaceChildren(...options);
  // Only the surface cameras know individual vertices. In a regular
  // camera fall back to the corresponding measured joint or wheel hub.
  const joint=point?.replace(/^forePad/,'wrist').replace(/^(hindPad|bootLow)/,'ankle').replace(/Low([LR])$/,'$1');
  const key=[point,joint,distances[point],'pelvis','root'].find(k=>options.some(o=>o.value===k))??options[0].value;
  $('point').value=key;
  const series=rows.map((f,i)=>measure(f[role],rows[i-1]?.[role],key));
  $('spark').innerHTML=chart(series);
  timeline(take,role,seek);
  issueList(take,role,focus);
  const colors=['amber','mint'];
  const fields=colors.map(c=>node('strong',null,c));
  const titles=[take.labels[0],mode==='transfer'?'Rig guide':take.corrected?take.labels[1]:'IK guide'];
  $('meter').replaceChildren(...fields.map((v,i)=>{
    const box=node('div');
    box.append(node('span',titles[i],colors[i]),v);
    return box;
  }));
  const markersOnPage=Array.from(document.querySelectorAll('[data-frame]'));
  const last=rows.length-1,timing=playbackClock(take);
  const value=x=>Number.isFinite(x)?(Math.abs(x)<.005?'0':x.toFixed(1)):'—';
  function draw(i,shown) {
    const row=rows[i],pose=row[role],phase=pose.phase;
    $('counter').textContent=frameLabel(i)+' / '+frameLabel(last);
    $('scrub').value=i;
    $('cursor').setAttribute('transform','translate('+(i*280/Math.max(last,1))+' 0)');
    $('phase').textContent=phase.label;
    $('name').textContent=actionCaption(phase);
    const windows=[];
    if(phase.cancel!=null)windows.push('Guard '+(phase.cancel?'open':'closed'));
    if(phase.chain!=null)windows.push('Chain '+(phase.chain?'open':'closed'));
    if(role==='player'&&row.combat?.player?.[5])windows.push('Invulnerable');
    if(phase.hitstop)windows.push('Hit stop');
    $('windows').textContent=windows.join(' · ')||'Time '+timing.seconds(i).toFixed(2)+' s';
    const data=series[i];
    for(const [k,x] of [data.value,data.preview].entries()){
      fields[k].textContent=value(x);
      if(x!=null)fields[k].append(node('small',data.unit));
    }
    $('note').textContent=data.note;
    for(const b of markersOnPage)b.setAttribute('aria-current',String(+b.dataset.frame===i));
    if(mode==='split'){
      drawSplit($('pair'),take,i,role,key,shown);
    }else if(mode==='wipe'){
      $('oldFilm').src=take.images[i];
      $('newFilm').src=take.corrected[i];
    }else{
      const isAfter=mode==='after',audit=mode==='audit'||mode==='transfer';
      $('image').src=(isAfter?take.corrected:take.images)[i];
      const solo=isAfter?{...row,view:viewOf(row,true),[role]:{...pose,...pose.skin,ik:pose.ik}}:row;
      const guide=overlay(solo,role,key,{actual:shown.actual,solved:audit&&shown.solved,pointer:shown.pointer,names:take.corrected&&take.named});
      let trail='';
      if(shown.trace){
        if(!isAfter)trail+=jointTrace(take,i,role,key);
        if(isAfter||mode==='audit'&&take.corrected)trail+=jointTrace(take,i,role,key,true);
      }
      $('guides').innerHTML=trail+(isAfter?guide.replaceAll('#ffb765','#6de4e2'):guide);
      const detail=shown.zoom&&shown.pointer&&lens(solo,role,key,audit&&shown.solved);
      $('lens').hidden=!detail;
      if(detail){
        $('lens').classList.toggle('left',detail.left);
        $('crop').src=$('image').src;
        $('crop').style.transform='translate('+detail.x+'%,'+detail.y+'%)';
        $('detail').innerHTML=isAfter?detail.svg.replaceAll('#ffb765','#6de4e2'):detail.svg;
      }
      $('stamp').textContent=isAfter?take.labels[1]:mode==='transfer'?'Rig transfer · proposed':
        mode==='audit'?take.corrected?'Measured poses':'IK · proposed':take.labels[0];
    }
  }
  return {draw,key,rows};
}
