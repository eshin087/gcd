import {shots, schedule} from './takes.js';
import {details} from './detail.js';
import {profileFor, sampleRig} from './rig.js';
import {actionPhase, watchEvents} from './timeline.js';
import {createConstraints} from './constraints.js';

const size = [960,540];
// The camera labels refer to gcd's starting orientation. Keep the axes
// fixed through a turn, including when the inspector changes actors.
const orbit = {left:-Math.PI/2, right:Math.PI/2, frontgame:Math.PI};
export const pairedCameras = {
  close:'Close-up', game:'Gameplay · Back', left:'Gameplay · Left',
  frontgame:'Gameplay · Front', right:'Gameplay · Right'
};
const bodyYaw={bodyFront:0,bodyRight:-Math.PI/2,bodyBack:Math.PI,bodyLeft:Math.PI/2};
export const isBody=angle=>Object.hasOwn(bodyYaw,angle);
export const isSurface=angle=>isBody(angle)||['anatomy','hand','handBack','handL','handLBack'].includes(angle);

// Extra diagnostic angles use only the production take. The camera follows
// the pelvis in translation and keeps the initial bearing and a single scale.
// Turns and flips stay visible, even if a much larger actor obscures the view.
// For non-human forms, optional world-space boxes from the rendered production
// mesh also account for wings and machinery that have no tracking landmarks.
export function bodyViews(reference,angle,aspect=16/9,boxes=null){
  const actor=reference.spec.actor,first=reference.frames[0],scale=reference.profiles?.[actor]?.scale??1;
  const heading=first?.combat?.[actor]?.[actor==='player'?10:8];
  if(!isBody(angle)||!Number.isFinite(heading)||!Number.isFinite(aspect)||aspect<=0||
    !Number.isFinite(scale)||scale<=0)throw Error('Invalid body camera');
  // Keep the diagnostic ground line at y=0, including where it crosses
  // behind a tall model. A pitched lens would shift the distant line.
  const yaw=heading+bodyYaw[angle],c=Math.cos(yaw),s=Math.sin(yaw);
  const right=[c,0,-s],up=[0,1,0],back=[s,0,c];
  const dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2];
  const anatomy=['head','palmR','palmL','elbowR','elbowL','kneeR','kneeL','ankleR','ankleL','bootR','bootL'];
  if(boxes!=null&&(!Array.isArray(boxes)||!boxes.length||boxes.length!==reference.frames.length))
    throw Error('Invalid body boxes');
  const humanoid=reference.profiles?.[actor]?.family==='humanoid';
  const centers=[],lean=[],axes=[right,up,back];
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let half=1.4*scale,depth=20*scale;
  for(const frame of reference.frames){
    const p=frame[actor].points;
    if(!p.pelvis?.every(Number.isFinite)||p.pelvis.length!==3)throw Error('Missing pelvis at '+frame.frame);
    const [x,z]=humanoid?unlean(frame[actor].rootInverse):[0,0];
    lean.push([x,z]);
    const level=([a,b,c])=>[a+x*b,b,c+z*b];
    const center=level(p.pelvis);
    center[1]+=.055*scale;
    centers.push(center);
    if(boxes){
      const box=boxes[centers.length-1];
      if(!Array.isArray(box)||box.length!==6||!box.every(Number.isFinite)||
        box.slice(0,3).some((x,i)=>x>box[i+3]))throw Error('Invalid body box at '+frame.frame);
      for(let i=0;i<8;i++){
        const corner=[box[i&1?3:0],box[i&2?4:1],box[i&4?5:2]];
        axes.forEach((axis,k)=>{
          const d=dot(level(corner),axis)-dot(center,axis);
          lo[k]=Math.min(lo[k],d);
          hi[k]=Math.max(hi[k],d);
        });
      }
      continue;
    }
    // Do not fit to a thrown prop or a long trail.
    for(const k of anatomy){
      if(!p[k])continue;
      const v=level(p[k]);
      const dx=Math.abs(dot(v,right)-dot(center,right));
      const dy=Math.abs(dot(v,up)-dot(center,up));
      half=Math.max(half,(dx+.26*scale)/aspect,dy+(k==='head' ? .38 : .24)*scale);
    }
  }
  if(boxes){
    // A constant framing offset preserves motion relative to the hip.
    const mid=lo.map((v,i)=>(v+hi[i])/2);
    const offset=mid.map((_,i)=>right[i]*mid[0]+up[i]*mid[1]+back[i]*mid[2]);
    for(const center of centers)for(let i=0;i<3;i++)center[i]+=offset[i];
    half=Math.max(half,.56*(hi[0]-lo[0])/aspect,.56*(hi[1]-lo[1]));
    depth=Math.max(depth,.65*(hi[2]-lo[2]));
  }
  if(!Number.isFinite(half+depth))throw Error('Invalid body extent');
  return centers.map((center,i)=>{
    const h=half*aspect,z=-1/depth;
    const level=axis=>axis[1]+lean[i][0]*axis[0]+lean[i][1]*axis[2];
    return [
      right[0]/h,up[0]/half,back[0]*z,0,
      level(right)/h,level(up)/half,level(back)*z,0,
      right[2]/h,up[2]/half,back[2]*z,0,
      -dot(center,right)/h,-dot(center,up)/half,-dot(center,back)*z,1
    ];
  });
}

// installLean multiplies the rotated, uniformly scaled body by a horizontal
// shear for the overhead game camera. In the inverse root the Y column
// contains that shear along X and Z. Dot products cancel scale and rotation,
// leaving the authored pose and any real forward lean intact. Apply this
// correction to the diagnostic projection only, never to the actor.
function unlean(m){
  if(!m)return [0,0];
  const dot=(i,j)=>m[i]*m[j]+m[i+1]*m[j+1]+m[i+2]*m[j+2];
  const norm=dot(0,0);
  const x=dot(0,4)/norm,z=dot(8,4)/norm;
  const error=Math.abs(dot(8,8)/norm-1)+Math.abs(dot(0,8)/norm)+Math.abs(dot(4,4)/norm-1-x*x-z*z);
  if(!(error<1e-5))throw Error('Unexpected humanoid body transform');
  return [x,z];
}

// Shared viewer recordings use these IDs. Keep original camera IDs in older archives and frame links.
export const asciiViews={ascii:'game',asciiLeft:'left',asciiFront:'frontgame',asciiRight:'right'};
export const cameraView=angle=>Object.hasOwn(asciiViews,angle)?asciiViews[angle]:angle;
export const cameras = {
  ascii:'ASCII · Player',asciiLeft:'ASCII · Left',asciiFront:'ASCII · Front',asciiRight:'ASCII · Right',
  ...pairedCameras, bodyFront:'Body · Front', bodyRight:'Body · Right', bodyBack:'Body · Back', bodyLeft:'Body · Left',
  anatomy:'Anatomy · surface', hand:'Right hand · inside', handBack:'Right hand · outside',
  handL:'Left hand · front', handLBack:'Left hand · reverse', front:'Model · Front', side:'Model · Side', back:'Model · Back', quarter:'Model · Three-quarter'
};
const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

// Orbital inspection runs after simulation. Leaving a side view in the game
// between ticks changes the camera-facing lean, which can change the next hit.
export function orbitGameplay({cameraRig,camera,THREE},angle){
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),orbit[angle]);
  camera.position.sub(cameraRig.focus).applyQuaternion(q).add(cameraRig.focus);
  camera.quaternion.premultiply(q);
  camera.updateMatrixWorld();
}

export function cameraFor(g,spec,shot,at=()=>0){
  const {actor}=spec,angle=cameraView(spec.angle);
  if(angle==='game'||isSurface(angle))return;
  // A flying actor can leave both the floor and the fixed close view.
  // In that case both recordings can use the same vertical track from
  // the original actor. Keep the orbit, distance and game views intact.
  const height=angle==='close'?shot.closeHeight:null;
  if(height!=null&&(!Array.isArray(height)||height.length!==shot.frames||
    !Array.from(height).every(Number.isFinite)))throw Error('Invalid close view height track');
  const {player:p,dragon:d,THREE,U,camera:cam,pipeline}=g;
  // The green letters occupy cells in this view. Wait until the camera
  // and lean are final so each draw emits just one set of blade effects.
  const hero=g.heroMotion,deferred=hero?.deferBlade;
  const target=new THREE.Vector3(),forward=target.clone(),v=target.clone();
  const focus=actor==='boss'?d:p;
  const radius=shot.radius??(shot.air?8.6:shot.art||shot.finisher?8:focus===d&&d.model?12:focus===d&&d.h?10:5.65);
  const yaw={front:0,side:Math.PI/2,back:Math.PI,quarter:Math.PI/4}[angle];
  const move=shot.movement||spec.name==='footwork'||shot.solo;
  const base=cam.position.clone(),rotation=cam.quaternion.clone();
  const bodies=[p,d].filter(a=>a.lean&&a._updateLean);
  const saved=bodies.map(()=>({}));
  const uniforms=['uCamPos','uFocus','uCamRight','uCamUp','uBladeUp','uPlayerScreen','uBossScreen']
    .map(key=>[U[key].value,U[key].value.clone()]);
  const own=Object.hasOwn(pipeline,'render'),render=pipeline.render;
  const screen=(a,u,height)=>{
    v.copy(a.position);
    v.y+=height;
    const depth=v.dot(forward)-cam.position.dot(forward);
    v.project(cam);
    u.set(.5*v.x+.5,.5*v.y+.5,depth,height===0?1:0);
  };
  if(hero?.projectBlade)hero.deferBlade=true;
  pipeline.render=function(...args){
    base.copy(cam.position);
    rotation.copy(cam.quaternion);
    for(const [live,backup] of uniforms)backup.copy(live);
    bodies.forEach((a,i)=>Object.assign(saved[i],a.lean));
    try{
      if(Object.hasOwn(orbit,angle))orbitGameplay(g,angle);
      else{
        const a=focus.position,b=focus===d?p.position:d.position;
        target.copy(a);
        if(height){
          const y=height[at()];
          if(!Number.isFinite(y))throw Error('Missing close view height');
          target.y=y;
        }else target.y+=shot.centerY??(d.h&&focus===d?1.75:1.04);
        if(Number.isFinite(yaw)) {
          const t=focus.yaw+yaw;
          cam.position.set(target.x+radius*Math.sin(t),target.y+.44,target.z+radius*Math.cos(t));
        } else {
          if(!move) {
            target.x+=Math.max(-.94,Math.min(.94,(b.x-a.x)*.34));
            target.z+=Math.max(-.88,Math.min(.88,(b.z-a.z)*.34));
          }
          const t=shot.look??(move?2.54:1.85);
          cam.position.set(target.x+radius*Math.sin(t),target.y+radius*(shot.lift??.19),target.z+radius*Math.cos(t));
        }
        cam.lookAt(target);
        cam.updateMatrixWorld();
        U.uFocus.value.copy(target);
      }
      U.uCamPos.value.copy(cam.position);
      U.uCamRight.value.setFromMatrixColumn(cam.matrixWorld,0).normalize();
      U.uCamUp.value.setFromMatrixColumn(cam.matrixWorld,1).normalize();
      U.uBladeUp.value.set(0,1,0).lerp(U.uCamUp.value,.55).normalize();
      cam.getWorldDirection(forward);
      screen(p,U.uPlayerScreen.value,1);
      screen(d,U.uBossScreen.value,0);
      for(const a of bodies){
        a._updateLean();
        a.object3d.updateMatrixWorld(true);
      }
      hero?.projectBlade?.();
      return render.apply(this,args);
    }finally{
      cam.position.copy(base);
      cam.quaternion.copy(rotation);
      cam.updateMatrixWorld();
      for(const [live,backup] of uniforms)live.copy(backup);
      bodies.forEach((a,i)=>{
        Object.assign(a.lean,saved[i]);
        a.object3d.updateMatrixWorld(true);
      });
    }
  };
  return ()=>{
    if(own)pipeline.render=render;
    else delete pipeline.render;
    if(hero?.projectBlade)hero.deferBlade=deferred;
  };
}

// Solve in playback order, never in seek order. Cached and fresh recordings both
// run the current constraints so an edit can be reviewed against identical input.
function correction(profile, dt,create=createConstraints) {
  const solver = create();
  let prev;
  return (pose,interval=dt) => {
    const {points,metrics} = pose;
    const ik = solver.step(points,{
      dt:interval, plantL:metrics.plantL, plantR:metrics.plantR, handL:points.offGrip,
      humanoid:profile.family === 'humanoid', limits:profile.limits,
      locomotion:profile.id==='gcd' && (pose.travel?.grounded ?? ['Idle','Move','Sprint'].includes(pose.phase?.label))
    });
    const drift = {};
    for (const s of ['L','R']) {
      const p = ik.points['ankle'+s], q = prev?.ik.points['ankle'+s];
      drift[s] = p && q && metrics['plant'+s] && prev.metrics['plant'+s]
        ? Math.hypot(p[0]-q[0],p[2]-q[2]) : null;
    }
    pose.ik = {...ik,drift};
    prev = pose;
  };
}

export function solveRecording(take) {
  for (const actor of ['player','boss']) {
    const step=correction(take.profiles[actor],1/take.fps);
    for (const frame of take.frames) step(frame[actor],frame.displayDt);
  }
  return take;
}

// The snapshot is taken before draw-only pose modifiers restore the graph.
// Keep confirmed combat facts separate from the visible contact landmark.
function performer(actor,g,dt,extra){
  const history={};
  let prev;
  return (interval=dt)=>{
    const pose=sampleRig(actor,prev,interval);
    prev=pose;
    const root=actor.rig?.root??actor.object3d;
    pose.rootInverse=root?.matrixWorld?.clone().invert().toArray()??null;
    pose.phase=actionPhase(actor,g);
    if(extra)Object.assign(pose.points,extra(g));
    details(actor,pose,g.THREE,history);
    if(actor===g.player) {
      pose.travel={grounded:actor.anim.key==='loco'&&['idle','run','sprint'].includes(actor.state),
        velocity:[actor.groundVel.x,actor.groundVel.z],locked:!!actor.lockOn};
      if(actor.atk?.def && ['attack','heavy'].includes(actor.state)){
        const {def,t}=actor.atk;
        pose.clip={name:actor.anim.atkAnim?.clip??def.name,move:def.name,t,variant:actor.anim.atkVar??0};
      }
    }
    return pose;
  };
}

export function queryFor(spec,shot,flags={}){
  const q=new URLSearchParams({level:shot.level??'ash',autoq:'0',fpscap:'0',...shot.query,...flags});
  if(shot.combo)q.set('combo',shot.combo);
  return q;
}

export async function prepare(w,spec,shot,recipe={}){
  const g=w.__game,p=g.player,d=g.dragon;
  const [width,height]=spec.size??size;
  if(!Object.hasOwn(cameras,spec.angle))throw Error('Unknown camera');
  if(spec.expect && !g[spec.expect])throw Error('Candidate unavailable · '+spec.expect);
  if(d.glb && !d.glb.ready) {
    const deadline=performance.now()+25000;
    while(!d.glb.ready){
      if(performance.now()>deadline)throw Error('The creature skin did not load');
      await new Promise(resolve=>setTimeout(resolve,40));
    }
  }
  g.input.mouse.ndcX=0;
  g.input.mouse.ndcY=.35;
  g.gamepad.update=()=>{};
  g.applyQuality?.();
  g.pipeline.setSize(width,height,1);
  g.camera.aspect=width/height;
  g.camera.updateProjectionMatrix();
  const fps=shot.fps??60;
  const tick=(step=1/fps)=>{g.flow.resume?.(); w.__tick(step,1,true)};
  if(recipe.prepare){
    await recipe.prepare(g,shot,w.__tick);
  } else {
    if(g.flow.state!=='boss')g.flow.debug.toState('boss');
    w.__tick();
    d.debug.setAI(false);
    p.debug.god=true;
    w.__tick(1/60,20);
    g.input.releaseVirtual();
    d.debug.setAI(false);
    g.gamepad.update=()=>g.mouseGround.set(d.position.x,0,shot.aimBack?p.position.z+3:d.position.z);
    p.debug.teleport(0,shot.dist/2);
    p.yaw=shot.aimBack?0:Math.PI;
    d.position.set(0,0,-shot.dist/2);
    g.cameraRig.snap(p.position);
    for(let i=0;i<fps+Math.round(.18*fps);i++){
      tick();
    }
    p.debug.god=false;
  }
  let frame=0;
  const restoreCamera=cameraFor(g,spec,shot,()=>frame);
  // Keep prepare() callable for standalone capture scripts.
  const step=dt=>{tick(dt);frame++};
  step.restoreCamera=restoreCamera;
  return step;
}

function combat(g){
  const p=g.player,d=g.dragon;
  return {
    player:[p.hp,p.guard,p.state,p.stateT,p.atk?.t,p.isInvulnerable(),p.iframeT,p.position.x,p.position.y,p.position.z,p.yaw],
    boss:[d.hp,d.posture,d.mode??d.state,d.phase,d.brain?.act?.t,d.position.x,d.position.y,d.position.z,d.yaw],
    flow:g.state,level:g.level.id,flasks:p.flasks,
    clock:d.brain?.action?.t??d.move?.t??null,pause:g.hitstopTimer
  };
}

// New visible materials can consume the game's random stream during a
// render. Count those calls on the ordinary game camera. In an inspection
// view only, give any extra allocations their own stream and consume the
// omitted calls before simulation resumes. Never adjust input or game state.
export function watchRenderRandom(pipeline,math,plan){
  const counts=[],own=Object.hasOwn(pipeline,'render'),render=pipeline.render;
  let seed=0x4a13a91b;
  if(plan!=null&&(!Array.isArray(plan)||plan.some(n=>!Number.isSafeInteger(n)||n<0||n>1000000)))
    throw Error('Invalid presentation draw counts');
  function extra(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  pipeline.render=function(...args){
    const random=math.random,limit=plan==null?Infinity:plan[counts.length];
    if(limit===undefined)throw Error('Unexpected presentation');
    let used=0;
    math.random=()=>++used>limit?extra():random();
    try{
      return render.apply(this,args);
    }finally{
      math.random=random;
      counts.push(used);
      if(plan!=null)for(let i=used;i<limit;i++)random();
    }
  };
  return ()=>{
    if(own)pipeline.render=render;
    else delete pipeline.render;
    if(plan!=null&&counts.length!==plan.length)throw Error('Missing presentation');
    return counts;
  };
}

// Exposed to the offline recorder too. One logical step and one render per
// picture. A different state, clock or hit fails the pairing check in pair.js.
export async function session(w,spec,shot=shots[spec.name],recipe={}) {
  const fps=shot.fps??60;
  if(!Number.isFinite(fps)||fps<=0)throw Error('Invalid nominal frame rate');
  if(shot.steps!=null&&(!Array.isArray(shot.steps)||shot.steps.length!==shot.frames||
     Array.from(shot.steps).some(v=>!Number.isFinite(v)||v<=0)))throw Error('Invalid frame intervals');
  const tick=await prepare(w,spec,shot,recipe),g=w.__game;
  const player=performer(g.player,g,1/fps,recipe.playerPoints),boss=performer(g.dragon,g,1/fps,recipe.points);
  const profiles={player:profileFor(g.player),boss:profileFor(g.dragon)};
  const input=recipe.input?recipe.input(g,shot): (recipe.schedule??schedule)(g,spec.name);
  const matrix=new g.THREE.Matrix4();
  const diagnostic=isSurface(spec.angle);
  const fixed=isBody(spec.angle);
  if(fixed&&recipe.referenceViews?.length!==shot.frames)throw Error('Body camera needs the original view track');
  const geometry=diagnostic?recipe.createGeometry?.(g,spec.actor,...(spec.size??size),fixed?'anatomy':spec.angle):null;
  if(diagnostic&&!geometry)throw Error('Anatomy camera unavailable for this rig');
  const observer=watchEvents(g);
  const frames=[],images=[];
  const pipeline=g.pipeline,zoom=pipeline.updateZoomArt;
  const own=Object.hasOwn(pipeline,'updateZoomArt');
  if(recipe.referenceDraws&&cameraView(spec.angle)==='game')throw Error('The gameplay camera owns the draw counts');
  const finishDraws=spec.traceDraws||recipe.referenceDraws?watchRenderRandom(pipeline,w.Math,recipe.referenceDraws):null;
  let row;
  pipeline.updateZoomArt=function(...args){
    const photo=geometry?.draw(recipe.referenceViews?.[frames.length]);
    if(geometry&&!photo)throw Error('Actor hidden at frame '+frames.length);
    if(photo)images.push(photo.image);
    const view=photo?.view??matrix.multiplyMatrices(g.camera.projectionMatrix,g.camera.matrixWorldInverse).toArray();
    const interval=shot.steps?.[frames.length];
    row={frame:frames.length,time:g.time,steps:g.simSteps,view,player:player(interval),boss:boss(interval),combat:combat(g)};
    if(photo?.points)Object.assign(row[spec.actor].points,photo.points);
    return zoom.apply(this,args);
  };
  return {
    images,frames,
    step(i){
      if(frames.length!==i)throw Error('Nonsequential input');
      input(i);
      row=null;
      const dt=shot.steps?shot.steps[i]:1/fps;
      if(!(Number.isFinite(dt)&&dt>0))throw Error('Invalid frame interval');
      tick(dt);
      if(!row)throw Error('The presentation pass did not run');
      if(shot.steps)row.displayDt=dt;
      row.events=observer.drain();
      if(recipe.inspect)row.observations=recipe.inspect(g,i);
      frames.push(row);
      if(!spec.screen&&!geometry)images.push(g.renderer.domElement.toDataURL('image/jpeg',spec.quality??.88));
      return row;
    },
    close(){
      if(own)pipeline.updateZoomArt=zoom;
      else delete pipeline.updateZoomArt;
      geometry?.dispose();
      observer.dispose();
      let draws;
      try{draws=finishDraws?.()}finally{tick.restoreCamera?.()}
      if(draws&&draws.length!==frames.length)throw Error('Frame and render counts differ');
      return {spec,seed:633,fps,profiles,frames,images,surface:geometry?.surface,draws,
        referenceDraws:recipe.referenceDraws??undefined};
    }
  };
}

// No persistent game state is shared between takes or with the viewer.
// The bootstrap page replaces both storage objects before importing game code.
export async function record(spec,signal,progress){
  const frame=document.createElement('iframe');
  const [width,height]=spec.size??size;
  frame.width=width;
  frame.height=height;
  frame.inert=true;
  frame.title='Isolated simulation';
  const shot=shots[spec.name];
  frame.src=new URL('./engine.html?'+queryFor(spec,shot),import.meta.url).href;
  document.body.append(frame);
  const w=frame.contentWindow;
  let recording;
  try{
    const deadline=performance.now()+45000;
    while(!w.__game||!w.__tick){
      await nextPaint();
      signal.throwIfAborted();
      if(performance.now()>deadline)throw Error('Game boot timed out. Check WebGL and the local server.');
    }
    progress('Staging the fighters');
    recording=await session(w,spec,shot);
    for(let i=0;i<shot.frames;i++){
      signal.throwIfAborted();
      recording.step(i);
      if(i%5===0){
        progress('Recording '+(i+1)+' / '+shot.frames,(i+1)/shot.frames,recording.images[i]);
        await nextPaint();
      }
    }
    const take=recording.close();
    recording=null;
    return solveRecording(take);
  }finally{
    recording?.close();
    w.__game?.renderer?.forceContextLoss?.();
    frame.remove();
  }
}
