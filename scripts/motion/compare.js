import {solveRecording} from './record.js';
import {markers, orange, cyan, project, landmark, distances, localCm} from './review.js';

// Standard portable Motion Lab imports need matching embedded data URLs.
// The faster local library uses Blob URLs, which are scoped to the current tab.
async function embed(url) {
  if(url.startsWith('data:'))return url;
  const response=await fetch(url);
  if(!response.ok)throw Error('Frame missing');
  const blob=await response.blob();
  return new Promise((resolve,reject)=>{
    const read=new FileReader();
    read.onload=()=>resolve(read.result);
    read.onerror=()=>reject(read.error);
    read.readAsDataURL(blob);
  });
}

export async function captureExport(take,selection,include=false,{signal,progress}={}) {
  signal?.throwIfAborted();
  const file=parts=>new Blob(parts,{type:'application/json'});
  // Inline JSON must never terminate the script element in a portable page.
  const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
  const {images,corrected,sizes,dispose,...data}=take;
  const report={...data,...selection,version:7};
  if(!include)return file([JSON.stringify(report)]);
  // The portable template reads pose.points as the measured body. Give
  // each film its own measurements, then solve its optional IK overlay.
  // Otherwise the second film inherits the first film's original skeleton.
  function build(after){
    const layer=after?data.comparison:data;
    const item={...report,spec:{...layer.spec,build:after?'Astra':'Game'},query:layer.query,digest:layer.digest};
    if(!corrected)return item;
    item.frames=data.frames.map(row=>{
      const {comparison,comparedView,...out}=row;
      if(after){out.observations=comparison;out.view=viewOf(row,true)}
      for(const k of ['player','boss']){
        const {skin,...p}=row[k];
        if(after&&skin){
          const {points,metrics,contact,issues,rootInverse}=skin;
          Object.assign(p,{points,metrics,contact,issues,rootInverse});
        }
        out[k]=p;
      }
      return out;
    });
    return item.profiles?solveRecording(item):item;
  }
  const pictures=[images,...corrected?[corrected]:[]];
  // A split 1440p clip can exceed the browser's single-string limit after
  // base64 encoding. Never construct a string containing the whole film.
  const total=pictures.reduce((n,list)=>n+list.length,0),parts=['['];
  let done=0;
  for(const [i,list] of pictures.entries()){
    if(i)parts.push(',');
    parts.push(file([json(build(i===1)).slice(0,-1),',"images":[']));
    for(let j=0;j<list.length;j+=8){
      signal?.throwIfAborted();
      const batch=await Promise.all(list.slice(j,j+8).map(embed));
      signal?.throwIfAborted();
      if(j)parts.push(',');
      parts.push(file([json(batch).slice(1,-1)]));
      done+=batch.length;
      progress?.(done,total);
    }
    parts.push(']}');
  }
  parts.push(']');
  signal?.throwIfAborted();
  return file(parts);
}

const safe = v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ring = (x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="#040b11" stroke-width="6"/>'+
  '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+color+'" stroke-width="3"/>';
const limit=(x,min,max)=>Math.max(min,Math.min(max,x));

// On a known flat training floor, mark the exact ground point under
// the knee. This stays meaningful in the isolated, hip-following camera.
function kneeRuler(body,joint,view,offset,point) {
  if(!body[joint])return '';
  const [x,y,z]=body[joint];
  if(y>.32)return '';
  const foot=project([x,0,z],view);
  if(!foot||!foot.every(Number.isFinite)||foot[0]<offset||foot[0]>offset+480||foot[1]<0||foot[1]>540)return '';
  const a=foot[0]-offset,b=foot[1],color=y<0?'#ff8677':'#f3f9ff';
  const line='M'+(point[0]-offset)+' '+point[1]+' L'+a+' '+b;
  const mark='M'+(a-23)+' '+b+' h46';
  return '<g data-floor="knee" fill="none" stroke-linecap="round">'+
    '<path d="'+line+' '+mark+'" stroke="#030910" stroke-width="5"/>'+
    '<path d="'+line+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="3 4"/>'+
    '<path d="'+mark+'" stroke="'+color+'" stroke-width="2.5"/></g>';
}

function pointerAt(x,y,name,color,joint,anchorX,anchorY,cm,height=false) {
  if(x<0 || x>480 || y<0 || y>540) return '';
  // The same labels occupy the same place in both panes. Keep hip labels
  // left of the landing and lean labels above the line they describe.
  const dir=anchorX>(joint==='compression'?200:240)?-1:1, w=limit(name.length*9.4+30,100,178);
  const left=limit(anchorX+dir*60-(dir<0?w:0),10,470-w);
  const threshold=joint==='lean'?140:joint==='turn'||joint.startsWith('roll')?270:241;
  const below=anchorY<threshold;
  const metric=height||Object.hasOwn(distances,joint),h=metric?57:38;
  const value=cm==null?'—':(height&&cm>0?'+':'')+cm.toFixed(1)+' cm';
  const top=limit(anchorY+(below?64:-56-h),anchorY>=270?200:55,527-h);
  const line='M'+x+' '+y+' L'+(x+dir*40)+' '+(top+h/2)+' H'+(dir<0?left+w:left);
  return '<path d="'+line+'" fill="none" stroke="#030910" stroke-width="5"/><path d="'+line+'" fill="none" stroke="'+color+'" stroke-width="2"/>'+
    ring(x,y,13,color)+'<circle fill="'+color+'" cx="'+x+'" cy="'+y+'" r="2.8"/>'+
    '<rect x="'+left+'" y="'+top+'" width="'+w+'" height="'+h+'" rx="7" fill="#06121af5" stroke="'+color+'"/>'+
    '<text x="'+(left+w/2)+'" y="'+(top+25)+'" text-anchor="middle" font-family="Consolas,monospace" font-size="16" font-weight="bold" fill="'+color+'">'+safe(name)+'</text>'+
    (metric?'<text x="'+(left+w/2)+'" y="'+(top+46)+'" text-anchor="middle" font-family="Consolas,monospace" font-size="16" fill="'+(height&&cm<0?'#ff8677':'#f3f9ff')+'">'+value+'</text>':'');
}

// Each dial resets to twelve o'clock on the preceding sample. The wedge
// is the actual signed angle in model space, independent of the camera.
function twistDial(deg,color,left,low) {
  if (deg==null) return '';
  const a=deg*Math.PI/180,x=39*Math.sin(a),y=-39*Math.cos(a);
  return '<g transform="translate('+(left?65:415)+' '+(low?461:114)+')">'+
    '<circle r="46" fill="#060f19ed" stroke="#4b6577"/>'+
    '<path d="M-38 0h5 M38 0h-5 M0 38v-5 M0 -39V0" fill="none" stroke="#98afbd" stroke-width="1.8"/>'+
    '<path d="M0 0V-39 A39 39 0 0 '+Number(a>0)+' '+x+' '+y+'Z" stroke="'+color+'" fill="'+color+'" fill-opacity=".35" stroke-width="2"/>'+
    '<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+color+'"/>'+
    '<text y="24" text-anchor="middle" font-size="16" font-weight="bold" font-family="Consolas,monospace" stroke="#060f19" stroke-width="4" paint-order="stroke" fill="'+color+'">'+Math.abs(deg).toFixed(1)+'°</text></g>';
}

// Signed angle of the shoulder line, seen from above. The white dash is
// neutral. In the new pose the orange dash retains the old orientation.
function shoulderDial(deg,prior,color,left,low){
  if(deg==null)return '';
  const bar=(angle,stroke,style)=>'<path transform="rotate('+(-angle)+')" d="M-37 0 H37" stroke="'+stroke+'" '+style+'/>';
  if(!Number.isFinite(deg))return '';
  const a=deg*Math.PI/180;
  return '<g transform="translate('+(left?65:415)+' '+(low?450:110)+')">'+
    '<circle r="46" fill="#060f19ed" stroke="#4b6577"/>'+
    bar(0,'#c5d3e0','stroke-dasharray="3 4"')+
    (prior==null?'':bar(prior,orange,'stroke-width="2" stroke-dasharray="5 4"'))+
    bar(deg,color,'stroke-width="3"')+
    '<g font-family="Consolas,monospace" font-weight="bold" text-anchor="middle">'+
    '<g transform="translate('+35*Math.cos(a)+' '+(-35*Math.sin(a))+')"><circle r="10" fill="'+color+'"/>'+
    '<text y="5" font-size="15" fill="#071019">R</text></g>'+
    '<text y="64" font-size="16" fill="'+color+'" stroke="#060f19" stroke-width="4" paint-order="stroke">'+deg.toFixed(1)+'°</text></g></g>';
}

// Both films share one camera. Only a hand camera can ride on each recording's own hand (pair.js).
export const viewOf=(f,after)=>after&&f.comparedView||f.view;

// A single crop for both panes. Whenever possible keep both landmarks
// inside the viewport, even on a frame with a large correction.
export function placement(f,actor,joint,angle) {
  const pose=f[actor];
  const a=project(landmark(pose,joint),f.view);
  const b=pose.skin&&project(landmark(pose.skin,joint),viewOf(f,true));
  const hip=project(pose.points.pelvis,f.view);
  // Hand cameras already track the selected wrist. The hip can be several
  // screens away and would drag the fingers to the edge on each turn.
  const hand=angle?.startsWith('hand')??false;
  let center=hand?(angle==='handBack'?534:480):hip?.[0]??480;
  if(a&&!hand)center=limit(center,a[0]-180,a[0]+180);
  if(a&&b&&!hand){
    const low=Math.max(a[0],b[0])-210,high=Math.min(a[0],b[0])+210;
    center=low>high?(low+high)/2:limit(center,low,high);
  }
  return {a,b,hand,offset:Math.round(limit(center-240,0,480))};
}

export function visibleInView(row,actor,key,angle,split){
  const {a,b,offset}=placement(row,actor,key,angle);
  const low=split?offset:0, high=split?offset+480:960;
  const inside=p=>!!p&&p[0]>low+9&&p[0]<high-9&&p[1]>39&&p[1]<530;
  return inside(a)&&(!split||inside(b));
}

// Freeze the camera, never the actor. Reproject a short window of recorded
// world-space positions into this frame so camera movement cannot create a
// false joint arc. A projectile pool can switch targets and has no joint id.
export function canTrace(key){
  return !['cue','flight','contact'].includes(key);
}

export function jointTrace(take,index,actor,key,after=false,offset=0){
  if(!canTrace(key))return '';
  const row=take.frames[index],view=viewOf(row,after);
  const count=row.displayDt!=null?take.frames.length:Math.floor(take.fps*.2),tint=after?cyan:orange;
  function half(dir){
    const pts=[];
    let elapsed=0;
    for(let i=0;i<=count;i++){
      const f=take.frames[index+i*dir];
      if(!f)break;
      if(i&&row.displayDt!=null){
        elapsed+=dir>0?f.displayDt:take.frames[index-i+1].displayDt;
        if(elapsed>.200000001)break;
      }
      const pose=f[actor],p=after?pose.skin:pose;
      const xy=project(landmark(p,key),view);
      if(!xy||!xy.every(Number.isFinite)||xy.some(v=>Math.abs(v)>5000))break;
      pts.push([xy[0]-offset,xy[1]]);
    }
    if(pts.length<2)return '';
    const [x,y]=pts[0];
    if(pts.every(p=>Math.abs(p[0]-x)+Math.abs(p[1]-y)<2))return '';
    const path=pts.map(([a,b])=>a.toFixed(2)+','+b.toFixed(2)).join(' ');
    const dash=dir>0?' stroke-dasharray="4.5 4"':'';
    const outline='<polyline points="'+path+'" stroke="#030a13" stroke-width="5.6" opacity=".78"'+dash+'/>';
    const ink='<polyline points="'+path+'" stroke="'+tint+'" stroke-width="2.6"'+dash+'/>';
    return '<g data-trail="'+(dir>0?'next':'past')+'" fill="none" stroke-linecap="round" stroke-linejoin="round">'+outline+ink+'</g>';
  }
  return half(-1)+half(1);
}

export function drawSplit(root,take,index,actor,joint,shown) {
  const f=take.frames[index],pose=f[actor];
  const height=/^knee[LR]$/.test(joint)&&take.query?.stage==='lab'&&take.comparison?.query?.stage==='lab';
  const title=height?joint.at(-1)+' knee height':joint==='contact'?pose.contact.label:markers[joint]??'Landmark';
  const {a,b,hand,offset}=placement(f,actor,joint,take.spec.angle);
  for (let i=0;i<2;i++) {
    const panel=root.children[i], point=i?b:a, color=i?cyan:orange;
    // Two hands filmed by their own cameras share no place on the picture. Each pane goes by its own point.
    const view=viewOf(f,i>0),apart=!!f.comparedView;
    const [anchorX,anchorY]=(apart?point:a??b)??[0,0];
    const left=anchorX-offset>240, low=anchorY<270;
    const [img,svg,caption,detail]=panel.children;
    img.src=(i?take.corrected:take.images)[index];
    img.style.left=(-offset/4.8)+'%';
    const label=take.labels?.[i]??(i?'After · Astra':'Before · game');
    if(caption.textContent!==label)caption.textContent=label;
    const alt=label+' · '+actor;
    if(img.alt!==alt)img.alt=alt;
    const measured=i?pose.skin:pose;
    const cm=height&&point?measured.points[joint][1]*100:localCm(measured?.metrics,joint);
    let overlay=shown.pointer&&point ? pointerAt(point[0]-offset,point[1],title,color,joint,anchorX-offset,anchorY,cm,height) : '';
    if(height&&shown.pointer&&point)overlay=kneeRuler(measured.points,joint,view,offset,point)+overlay;
    if(shown.pointer && point && joint==='turn'){
      const body=i?pose.skin.points:pose.points;
      const other=project(body.shoulderL,view);
      if(other)overlay='<path d="M'+(other[0]-offset)+' '+other[1]+' L'+(point[0]-offset)+' '+point[1]+'" stroke="'+color+'" stroke-width="2.5"/>'+
        ring(other[0]-offset,other[1],5,color)+overlay;
      overlay+=shoulderDial((i?pose.skin:pose).metrics.turn,i?pose.metrics.turn:null,color,!left,low);
    }
    if(shown.pointer && point && pose.points.head && joint==='lean') {
      const body=i?pose.skin.points:pose.points;
      const base=project(body.pelvis,view);
      const vertical=project([body.pelvis[0],body.head[1],body.pelvis[2]],view);
      if(base && vertical) {
        const start='M'+(base[0]-offset)+' '+base[1]+' L';
        overlay='<path d="'+start+(vertical[0]-offset)+' '+vertical[1]+'" stroke="#fff" stroke-opacity=".75" stroke-dasharray="4 5" stroke-width="1.5"/>'+
          '<path d="'+start+(point[0]-offset)+' '+point[1]+'" stroke="'+color+'" stroke-width="2.5"/>'+ring(base[0]-offset,base[1],6,color)+overlay;
      }
    }
    if(!hand && shown.pointer && point && /^(compression|fence|cuff|twist|palm|wrist|elbow|pole|bend|flex|roll|knee|ankle|boot)/.test(joint)){
      const body=i?pose.skin.points:pose.points;
      const bending=/^(bend|flex|pole|elbow|knee)/.test(joint);
      const side=/[LR]$/.test(joint)?joint.at(-1):['twist','cuff','cuffGap'].includes(joint)?'R':'L';
      const links=/^(compression|bend|ankle|knee|boot)/.test(joint)?['hip'+side,'knee'+side,'ankle'+side]:['shoulder'+side,'elbow'+side,'palm'+side];
      const arc=links.map(key=>project(body[key],view));
      if(arc.every(Boolean)){
        const dots=bending?[arc[0],arc[2]]:[arc[1]];
        overlay='<polyline points="'+arc.map(([x,y])=>(x-offset)+','+y).join(' ')+'" stroke="'+color+'" fill="none" stroke-width="2.5"/>'+
          dots.map(([x,y])=>ring(x-offset,y,5,color)).join('')+overlay;
      }
    }
    if(i && !apart && shown.pointer && a && b && Math.hypot(a[0]-b[0],a[1]-b[1])>=4){
      // Same projected location as the left pane. The inset retains it too.
      overlay='<circle cx="'+(a[0]-offset)+'" cy="'+a[1]+'" r="10" fill="none" stroke="'+orange+'" stroke-width="2" stroke-dasharray="4 3"/>'+overlay;
    }
    if(shown.pointer && point && /^(pole[LR]|flex[LR]|roll[LR]|twist|cuff)$/.test(joint)){
      const angle=(i?pose.skin:pose).metrics[joint];
      overlay+=twistDial(angle,color,!left,low);
    }
    if(shown.trace)overlay=jointTrace(take,index,actor,joint,i>0,offset)+overlay;
    svg.innerHTML=overlay;
    const visible=point&&point[0]>=offset&&point[0]<=offset+480&&point[1]>=0&&point[1]<=540;
    detail.hidden=!(shown.zoom && shown.pointer && visible);
    if(!detail.hidden) {
      // Center one common 4× crop between the two poses. Both circles
      // stay in frame through the crouch and the return to standing.
      const [ax,ay]=apart?point:a??point, [bx,by]=apart?point:b??point;
      const x=limit((ax+bx)/2,point[0]-18,point[0]+18);
      const y=limit((ay+by)/2,point[1]-9,point[1]+9);
      const [crop,dot]=detail.children;
      crop.src=img.src;
      detail.classList.toggle('bottom',anchorY<270);
      detail.classList.toggle('right',!left);
      crop.style.transform='translate('+100*(22.5-x)/960+'%,'+100*(13.5-y)/540+'%)';
      const dx=4*(point[0]-x),dy=4*(point[1]-y);
      const rx=4*(ax-x),ry=4*(ay-y);
      // Retain the original point as a dashed ring in the corrected inset.
      const ghost=i && Math.hypot(dx-rx,dy-ry)>4 ?
        '<g stroke="'+orange+'" stroke-width="2" stroke-dasharray="4 3" fill="none"><circle cx="'+(90+rx)+'" cy="'+(54+ry)+'" r="11"/><path d="M'+(90+rx)+' '+(54+ry)+'L'+(90+dx)+' '+(54+dy)+'"/></g>' : '';
      dot.innerHTML=ghost+ring(90+dx,54+dy,11,color);
    }
  }
}
