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

export function checkPair(before,after,{acrossViews=false}={}){
  validateTake(before);
  validateTake(after);
  const check=(a,b,label,i='')=>{
    if(JSON.stringify(a)!==JSON.stringify(b))
      throw Error('Unmatched '+label+' '+i+' in '+before.spec.name+' · '+before.spec.angle);
  };
  const keys=acrossViews?['name','actor']:['name','angle','actor','size'];
  for(const key of keys)check(before.spec[key],after.spec[key],key);
  if(!acrossViews)check(before.surface,after.surface,'diagnostic surface');
  for(const key of ['fps','seed'])check(before[key],after[key],key);
  check(before.frames.length,after.frames.length,'frame count');
  for(const [i,row] of before.frames.entries()){
    const b=after.frames[i];
    for(const k of ['frame','time','steps','combat','events','displayDt'])check(row[k],b[k],k,i);
    if(!acrossViews)check(row.view,b.view,'view',i);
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
    for(const role of ['player','boss']){
      const {points,metrics,contact,issues,rootInverse}=after.frames[i][role];
      const source=row[role];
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
