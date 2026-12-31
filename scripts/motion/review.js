// Review evidence is derived entirely from the recorded frame, including the camera matrix.
export const markers = {
  ankleR:'Right ankle', ankleL:'Left ankle', palmL:'Left hand', palmR:'Right hand',
  pelvis:'Pelvis', grip:'Grip', gripGap:'Secondary grip gap', tip:'Tip', contact:'Strike / spell origin',
  kneeL:'Left knee', kneeR:'Right knee', elbowL:'Left elbow', elbowR:'Right elbow',
  shoulderL:'Left shoulder', shoulderR:'Right shoulder', head:'Head', chest:'Chest',
};
export const modelMarkers={lean:'Body lean',turn:'Shoulder turn',compression:'Hip height',bendL:'Left knee bend',bendR:'Right knee bend',fence:'Left hand height',flexL:'Left elbow bend',flexR:'Right elbow bend',rollL:'Left forearm',rollR:'Right forearm',hem:'Hem',panel:'Cloth overlap',
  bootL:'Left sole',bootR:'Right sole',insideL:'Left sleeve',insideR:'Right sleeve'};
Object.assign(markers,modelMarkers,{
  neck:'Neck',mouth:'Mouth',tail:'Tail',spine:'Spine',soleL:'Left sole reference',soleR:'Right sole reference',
  hipL:'Left hip',hipR:'Right hip',wristL:'Left wrist',wristR:'Right wrist',offGrip:'Second grip target',
  cuffGap:'Wrist span',elbowStepL:'L elbow shift',elbowStepR:'R elbow shift',
  cuff:'Right cuff',twist:'Glove roll',poleL:'Left elbow axis',poleR:'Right elbow axis',
  wheelFrontL:'Front left wheel',wheelFrontR:'Front right wheel',wheelRearL:'Rear left wheel',wheelRearR:'Rear right wheel',
  root:'Root',propBase:'Prop base',priorMeet:'Parry point',cue:'Last Astra cue',effect:'Effect origin',sheath:'Scabbard',muzzleL:'Left emitter',muzzleR:'Right emitter',
  wheelMidL:'Middle left wheel',wheelMidR:'Middle right wheel',flight:'Moving shot',
  forePadL:'Left forepaw',forePadR:'Right forepaw',hindPadL:'Left hind paw',hindPadR:'Right hind paw',
  bootLowL:'Left boot base',bootLowR:'Right boot base',
  wheelFrontLowL:'Front left tread',wheelFrontLowR:'Front right tread',
  wheelMidLowL:'Middle left tread',wheelMidLowR:'Middle right tread',
  wheelRearLowL:'Rear left tread',wheelRearLowR:'Rear right tread'
});
export const orange='#ffb765', cyan='#6de4e2';
const lines = [
  ['pelvis','spine','chest','head'], ['grip','tip'],
  ...['L','R'].flatMap(s=>[
    ['chest','shoulder'+s,'elbow'+s,'palm'+s],
    ['pelvis','hip'+s,'knee'+s,'ankle'+s,'sole'+s]
  ])
];

// These distances share an existing endpoint. Keep the source point table
// untouched so a portable export retains exactly the recorded landmarks.
export const distances=Object.freeze({cuffGap:'cuff',elbowStepL:'elbowL',elbowStepR:'elbowR'});
export function landmark(pose,key){
  if(key==='contact')return pose?.contact?.point;
  return pose?.points[Object.hasOwn(distances,key)?distances[key]:key];
}
export function localCm(metrics,key){
  const n=metrics?.[key];
  return Object.hasOwn(distances,key)&&Number.isFinite(n)?n*100:null;
}

export function project(point,m) {
  if (!point) return null;
  const [x,y,z] = point;
  const component = r => m[r]*x + m[r+4]*y + m[r+8]*z + m[r+12];
  const w = component(3);
  if (!(w > 0)) return null;
  return [480*(1+component(0)/w),270*(1-component(1)/w)];
}
export function resolutions(frames) {
  return frames.flatMap(f=>f.events.filter(e=>Number.isFinite(e.damage))
    .map(e=>[f.frame,e.target,e.type,+e.damage.toFixed(6)]));
}
export function phaseRuns(frames,actor) {
  const runs=[];
  for (const frame of frames) {
    const {label} = frame[actor].phase;
    if (runs.at(-1)?.label === label) runs.at(-1).count++;
    else runs.push({label, count:1});
  }
  return runs;
}
export function highlights(frames,actor) {
  const peaks = new Map();
  for (const frame of frames) {
    for (const issue of frame[actor].issues) {
      const key = issue.label === 'Low ankle travel' ? issue.point : issue.label;
      if (!peaks.has(key) || issue.value > peaks.get(key).value) {
        const label = key === issue.point ? markers[key]+' travel' : issue.label;
        peaks.set(key,{...issue,label,index:frame.frame});
      }
    }
  }
  return [...peaks.values()].sort((a,b)=>a.index-b.index);
}

// In the hero rig, local -X is the actor's right and +Z faces forward.
// Remove camera shear and body heading before projecting onto the root plane.
export function shoulderTurn({shoulderL:l,shoulderR:r},m){
  if(!l || !r || !m)return null;
  const [x,y,z]=r.map((v,i)=>v-l[i]);
  const axis=i=>m[i]*x+m[i+4]*y+m[i+8]*z;
  const right=-axis(0), forward=axis(2);
  return Math.hypot(right,forward)>1e-6?Math.atan2(forward,right)*180/Math.PI:null;
}
// Use the drawn bone directions with camera-facing shear and root scale
// removed. Flexion is zero for a straight leg and 90° for a right angle.
export function kneeBend(points,m,side) {
  return jointBend(points['hip'+side],points['knee'+side],points['ankle'+side],m);
}
export function elbowBend(points,m,side) {
  return jointBend(points['shoulder'+side],points['elbow'+side],points['palm'+side],m);
}
function jointBend(a,b,c,m){
  if(!a || !b || !c || !m)return null;
  function direction(a,b){
    const [x,y,z]=b.map((v,i)=>v-a[i]);
    return [0,1,2].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z);
  }
  const upper=direction(a,b), lower=direction(b,c);
  const scale=Math.hypot(...upper)*Math.hypot(...lower);
  if(!(scale>1e-8))return null;
  const dot=upper.reduce((sum,x,i)=>sum+x*lower[i],0)/scale;
  return Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;
}
const distance = (a,b) => a && b ? Math.hypot(...a.map((v,i)=>v-b[i])) * 100 : null;
export function measure(pose,previous,key) {
  const a=pose.points,b=pose.ik.points;
  const m=pose.metrics,n=pose.ik.metrics;
  const prev=previous?.points,other=previous?.ik?.points;
  const result=(value,preview,unit,note)=>({value:value??null,preview:preview??null,unit,note});
  const s=key.at(-1);
  if(/^(?:forePad|hindPad|bootLow|wheel(?:Front|Mid|Rear)Low)[LR]$/.test(key)){
    const height=pose=>pose[key]?100*pose[key][1]:null;
    return result(height(a),height(b),'cm','Lowest sampled surface relative to the flat floor. A negative value is below the floor.');
  }
  if(Object.hasOwn(distances,key)){
    const note=key==='cuffGap'?'Distance between the sleeve and glove openings in the forearm’s local scale. The wrist mesh can fill this span.':'Elbow travel relative to the chest since the previous frame. Excludes the motion of the whole body.';
    return result(localCm(m,key),localCm(n,key),'cm',note);
  }
  if(key==='flight')return result(distance(a.flight,prev?.flight),distance(b.flight,other?.flight),'cm','Travel of the tracked projectile between renders. This is a simulation point, even when its effect is invisible.');
  if(key==='cue')return result(null,null,'','Last observed Astra effect origin. Both panes use this same reference point.');
  const angleLabels={
    cuff:'Change in the direction of the glove opening relative to the forearm.',
    twist:'Glove rotation about the wrist after accounting for the bend.',
    turn:'Shoulder line relative to the body, looking down.',
    lean:'Spine tilt away from vertical in the body’s local axes.'
  };
  if(key in angleLabels || /^(pole|bend|flex|roll)[LR]$/.test(key)){
    const hint=angleLabels[key]??(key.startsWith('pole')?'Change in elbow bend direction after subtracting shoulder and torso rotation. Hidden near full extension.':
      key.startsWith('roll')?'Local forearm turn since the preceding frame.':
      'Joint bend angle. A straight limb reads 0°.');
    const proposed=key.startsWith('bend')?kneeBend(b,pose.rootInverse,s):
      key.startsWith('flex')?elbowBend(b,pose.rootInverse,s):
      key==='turn'?shoulderTurn(b,pose.rootInverse):null;
    return result(m[key],n?.[key]??proposed,'°',hint);
  }
  if(key==='gripGap'){
    return result(distance(a.offGrip,a.palmL),distance(b.offGrip,b.palmL),'cm','Distance from the support hand to its intended grip during a two-hand hold.');
  }
  if(/^ankle[LR]$/.test(key)){
    const grounded=m['plant'+s]&&previous?.metrics['plant'+s];
    return result(grounded?100*m['drift'+s]:null,grounded&&pose.ik.drift?.[s]!=null?100*pose.ik.drift[s]:null,
      'cm','Horizontal travel between consecutive low ankle samples. A pivot can move the ankle over a planted toe.');
  }
  if(/^(compression|fence|boot[LR]|inside[LR])$/.test(key)){
    const note=key==='compression'?'Height of the pelvis above the level floor.':
      key==='fence'?'Hand height relative to the pelvis.':
      key.startsWith('boot')?'Lowest sampled boot vertex relative to the flat training floor.':
      'Estimated forearm overlap with a torso capsule. Check the rendered sleeve to verify.';
    return result(m[key],n?.[key]??(key==='compression'&&b.pelvis?b.pelvis[1]*100:null),'cm',note);
  }
  if(key==='contact')return result(distance(pose.contact.point,previous?.contact.point),
    distance(pose.ik.contact?.point,previous?.ik.contact?.point),'cm','Origin travel since the previous frame. Confirmed hits are marked on the timeline.');
  if(key==='effect')return result(distance(a.effect,prev?.effect),distance(b.effect,other?.effect),'cm','Travel of the visible effect anchor since the previous frame.');
  return result(distance(a[key],prev?.[key]),distance(b[key],other?.[key]),'cm','World-space travel since the previous frame, including movement of the body.');
}

const path = (coords,color,width,dash='') => '<polyline fill="none" points="'+coords.join(' ')+'" stroke="'+color+
  '" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>';
const circle = (xy,r,color,fill='none',width=2) => '<circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="'+r+'" stroke="'+color+
  '" stroke-width="'+width+'" fill="'+fill+'"/>';
const label = (x,y,text,color) => '<text x="'+x+'" y="'+y+'" fill="'+color+
  '" font-family="Consolas,monospace" font-size="17" font-weight="bold">'+String(text).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</text>';

export function skeleton(p,m,preview) {
  const color=preview ? cyan : orange;
  let out='';
  for (const line of lines) {
    if (preview && line[0] === 'grip') continue;
    const xy=line.map(k=>project(p[k],m));
    if (xy.some(v=>!v)) continue;
    if (!preview) out += path(xy,'#02070acc',6);
    out += path(xy,color,preview ? 2.2 : 3.1,preview ? '6 5' : '');
    for (const pt of xy.slice(1)) out+=circle(pt,preview ? 2.5 : 4,'#081219',color,1);
  }
  return out;
}
export function overlay(frame,actor,key,{actual,solved,pointer,names}) {
  const pose=frame[actor], matrix=frame.view, other=frame.comparedView??matrix;
  const preview=solved && pose.ik.supported;
  let out='<g opacity=".95">';
  if (actual) out+=skeleton(pose.points,matrix,false);
  if (preview) out+=skeleton(pose.ik.points,other,true);
  out+='</g>';
  if (!pointer) return out;
  const source=key==='contact';
  const name=source ? pose.contact.label : markers[key]??'Landmark';
  const a=project(landmark(pose,key),matrix);
  const b=preview && !source ? project(landmark(pose.ik,key),other) : null;
  if (!a || a[0]<0 || a[0]>960 || a[1]<0 || a[1]>540) {
    return out + label(20,510,!a ? 'Point unavailable' : 'Outside camera',orange);
  }
  const [x,y]=a, dir=x>380 ? -1 : 1;
  const words=[names?.[0]??'Game',names?.[1]??(pose.ik?.metrics?'New':pose.ik?.guide?'Rig':'IK')];
  const second=Math.max(103,46+words[0].length*9.4); // The other version starts after the first one's name.
  const h=b ? 74 : 43, w=Math.max(183,b?second+22+words[1].length*9.4:0,Math.min(300,30+name.length*10));
  const left=x+(dir>0 ? 112 : -112-w), top=Math.max(60,Math.min(520-h,y+(y>250?-122:52)));
  const tail=left+(dir>0?0:w), mid=top+h/2;
  const route=[[x,y],[x+dir*68,mid],[tail,mid]];
  out+=path(route,'#030e15',5)+path(route,'#e4edf6',2);
  out+='<rect x="'+left+'" y="'+top+'" width="'+w+'" height="'+h+'" rx="7" fill="#061018f5" stroke="#617788"/>';
  out+=label(left+14,top+27,name,'#f4f9ff')+circle(a,14,'#07121b','none',6)+circle(a,14,orange)+circle(a,4,'#111',orange,1);
  if (b) {
    out+=circle(b,8,'#06131b','none',5)+circle(b,8,cyan,'none',2.8);
    out+=circle([left+19,top+51],5,orange,orange)+label(left+33,top+57,words[0],orange);
    out+=circle([left+second,top+51],5,cyan)+label(left+second+14,top+57,words[1],cyan);
    if(pose.ik.guide && key==='palmL' && pose.ik.points.offGrip) {
      const target=project(pose.ik.points.offGrip,other);
      if(target) out+=path([b,target],'#fff',2,'4 3')+circle(target,4,cyan,'#060b12');
    }
  }
  return out;
}

export function chart(series) {
  const values=series.flatMap(o=>[o.value||0,o.preview||0]);
  const min=Math.min(0,...values), max=Math.max(0,...values);
  const y=value=>52-48*(value-min)/Math.max(1,max-min);
  let svg=min<0?'<path stroke="#658293" stroke-dasharray="3 4" d="M0 '+y(0)+'H280"/>':'';
  for (const key of ['value','preview']) {
    let d='', lift=true;
    series.forEach((p,i)=>{
      if (p[key]==null) {lift=true;return}
      d+=(lift?'M':'L')+(280*i/Math.max(1,series.length-1)).toFixed(2)+' '+y(p[key]).toFixed(2);
      lift=false;
    });
    svg+='<path fill="none" stroke="'+(key==='value'?orange:cyan)+'" stroke-width="1.6" d="'+d+'"/>';
  }
  return svg+'<path id="cursor" stroke="#fff" stroke-width="1.2" d="M0 0V56"/>';
}

// Reuse the same camera and image. The crop shows each joint at four times its
// size on stage, including the small difference that disappears in Gameplay.
export function lens(frame,actor,key,solved) {
  const pose=frame[actor], source=key==='contact';
  const a=project(landmark(pose,key),frame.view);
  if(!a || a[0]<0 || a[0]>960 || a[1]<0 || a[1]>540) return null;
  const b=solved && pose.ik.supported && !source ? project(landmark(pose.ik,key),frame.comparedView??frame.view) : null;
  const center=[120,85];
  let svg=circle(center,15,'#000','none',6)+circle(center,15,orange,'none',3)+circle(center,4,'#000',orange);
  if(b) {
    const goal=[120+4*(b[0]-a[0]),85+4*(b[1]-a[1])];
    svg+=circle(goal,9,'#06131b','none',6)+circle(goal,9,cyan,'none',3);
  }
  // Put the lens in the vacant corner, away from both the callout and its end.
  const left = a[0]>642;
  return {svg, x:100*(30-a[0])/960,y:100*(21.25-a[1])/540,left};
}
