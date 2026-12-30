// Pair independently recorded source pages. A phase is never time-warped or
// matched by appearance. Refuse any mismatch that could mask a game change.
export function validateTake(take){
  const {frames,spec}=take,finite=Number.isFinite;
  const valid=(list,n)=>Array.isArray(list)&&list.length===n&&list.every(finite);
  if(!frames?.length||!valid(spec?.size,2)||!spec.size.every(x=>x>0)||
    !finite(take.fps)||take.fps<=0||!finite(take.seed))throw Error('Incomplete recording');
  const variable=frames.some(f=>Object.hasOwn(f,'displayDt'));
  let when=-Infinity;
  for(const [i,f] of frames.entries()){
    const fail=what=>{throw Error('Invalid '+what+' at '+spec.name+' · '+spec.angle+' · '+i)};
    if(f.frame!==i||!finite(f.time)||f.time<when||!Number.isInteger(f.steps)||f.steps<0)fail('clock');
    if(variable&&(!finite(f.displayDt)||f.displayDt<=0))fail('frame interval');
    when=f.time;
    if(!valid(f.view,16)||!f.view.some(Boolean))fail('camera');
    const c=f.combat;
    if(!c||!finite(c.pause)||!Array.isArray(c.player)||!Array.isArray(c.boss)||
      ![c.player[0],c.player[1],c.player[3],...c.player.slice(7,11),c.boss[0],...c.boss.slice(5,9)].every(finite)||
      c.player.length<11||c.boss.length<9||typeof c.player[5]!=='boolean')fail('combat state');
    if(!Array.isArray(f.events)||f.events.some(e=>!e.type||('damage' in e&&e.damage!==undefined&&!finite(e.damage))||
      (e.point!=null&&!valid(e.point,3))))fail('event');
    for(const role of ['player','boss']){
      const p=f[role];
      if(!p?.points||!p.phase?.label||!p.phase.name||!p.metrics)fail(role);
      for(const key in p.points)if(p.points[key]!=null&&!valid(p.points[key],3))fail(role+' '+key);
    }
  }
  return take;
}

// Another stance starts the same blow from elsewhere, so a contact, and a camera that frames the actor it moved, may
// land less than a millimetre away. The rules of the fight are never compared loosely.
const hair=1e-3;
const near=(a,b)=>Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<hair):a===b;

// A hand camera rides on the hand it shows. When a new stance carries that hand elsewhere, each recording keeps the view
// it was filmed with. Both must look through one lens: no perspective, square axes and the same magnification.
const onHand=angle=>angle.startsWith('hand');
function lens(v){
  const axes=[0,1,2].map(i=>[v[i],v[i+4],v[i+8]]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const size=axes.map(a=>Math.sqrt(dot(a,a)));
  const square=[[0,1],[0,2],[1,2]].every(([a,b])=>Math.abs(dot(axes[a],axes[b]))<1e-9*size[a]*size[b]);
  const flat=[v[3],v[7],v[11],v[15]-1].every(x=>Math.abs(x)<1e-9);
  return square&&flat?size:null;
}
function sameLens(a,b){
  const x=lens(a),y=lens(b);
  return !!x&&!!y&&x.every((s,i)=>s>0&&Math.abs(y[i]/s-1)<1e-9);
}
const sameView=(a,b,angle)=>near(a,b)||onHand(angle)&&sameLens(a,b);

// A correction can give one press another attack. A take that says so sets `spec.departs` to that frame on both
// recordings. They keep one clock and one camera to the end and match in full up to there.
function departure({spec,frames}){
  const at=spec.departs;
  if(at===undefined)return Infinity;
  if(!Number.isInteger(at)||at<1||at>=frames.length)throw Error('Invalid departure in '+spec.name);
  return at;
}

export function checkPair(before,after,{acrossViews=false}={}){
  validateTake(before);
  validateTake(after);
  const fail=(label,i='')=>{throw Error('Unmatched '+label+' '+i+' in '+before.spec.name+' · '+before.spec.angle)};
  const check=(a,b,label,i)=>{if(JSON.stringify(a)!==JSON.stringify(b))fail(label,i)};
  const parts=departure(before);
  check(before.spec.departs,after.spec.departs,'departure');
  const keys=acrossViews?['name','actor']:['name','angle','actor','size'];
  for(const key of keys)check(before.spec[key],after.spec[key],key);
  if(!acrossViews)check(before.surface,after.surface,'diagnostic surface');
  for(const key of ['fps','seed'])check(before[key],after[key],key);
  check(before.frames.length,after.frames.length,'frame count');
  for(const [i,row] of before.frames.entries()){
    const b=after.frames[i];
    for(const k of ['frame','time','steps','displayDt'])check(row[k],b[k],k,i);
    if(!acrossViews&&!sameView(row.view,b.view,before.spec.angle))fail('view',i);
    // (two cameras on one build never part)
    if(!acrossViews&&i>=parts)continue;
    check(row.combat,b.combat,'combat',i);
    const what=({point,...e})=>e;
    check(row.events.map(what),b.events.map(what),'events',i);
    if(!row.events.every((e,n)=>near(e.point??null,b.events[n].point??null)))fail('events',i);
    for(const key of ['player','boss']){
      check(row[key].phase,b[key].phase,key+' phase',i);
      check(row[key].clip,b[key].clip,key+' move',i);
    }
  }
  return true;
}

export function match(before,after){
  if(!after)return before;
  checkPair(before,after);
  const frames=before.frames.map((row,i)=>{
    const next={...row,comparison:after.frames[i].observations};
    if(!near(row.view,after.frames[i].view))next.comparedView=after.frames[i].view;
    for(const role of ['player','boss']){
      const {points,metrics,contact,issues,rootInverse,phase}=after.frames[i][role];
      const source=row[role].phase.name===phase.name?row[role]:
        {...row[role],phase:{...row[role].phase,name:row[role].phase.name+' / '+phase.name}};
      const guides=points.cue?{...source.points,cue:points.cue}:source.points;
      next[role]={...source,points:guides,skin:{points,metrics,contact,issues,rootInverse,supported:true,
        drift:{L:metrics.driftL,R:metrics.driftR},errors:{L:metrics.gripGap,R:null}}};
    }
    return next;
  });
  return {...before,frames,corrected:after.images,comparison:{
    spec:after.spec,query:after.query,digest:after.digest,identical:!!before.digest&&before.digest===after.digest
  }};
}
