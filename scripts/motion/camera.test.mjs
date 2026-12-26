import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bodyViews,isBody,isSurface,cameraFor,queryFor,watchRenderRandom} from './record.js';

test('a take preserves the setup and uses explicit URL flags',()=>{
  const shot={level:'ring',query:{stage:'lab'},combo:'a'};
  const query=queryFor({},shot,{example:'1'});
  assert.deepEqual(Object.fromEntries(query),{level:'ring',autoq:'0',fpscap:'0',stage:'lab',example:'1',combo:'a'});
  assert.deepEqual(shot.query,{stage:'lab'});
});

test('side, front and close views restore game pose, camera and render uniforms even on a failed draw',()=>{
  for(const angle of ['left','frontgame','right','close','front','side','quarter','back']){
    const camera=new THREE.PerspectiveCamera(32,16/9,.1,300);
    camera.position.set(0,9,18);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const U={};
    for(const key of ['uCamPos','uFocus','uCamRight','uCamUp','uBladeUp'])U[key]={value:new THREE.Vector3(1,2,3)};
    for(const key of ['uPlayerScreen','uBossScreen'])U[key]={value:new THREE.Vector4(1,2,3,4)};
    const actor=z=>({object3d:new THREE.Group(),position:new THREE.Vector3(0,0,z),lean:{x:0,y:.2},yaw:0,
      _updateLean(){this.lean.x=camera.position.x;this.lean.y=camera.position.z}});
    const game={camera,THREE,U,cameraRig:{focus:new THREE.Vector3()},player:actor(1),dragon:actor(-1)};
    const state=()=>JSON.stringify([camera.position,camera.quaternion,camera.matrixWorld.elements,
      U,game.player.lean,game.dragon.lean]);
    const before=state();
    let seen=0,throwing=false,projected=0;
    game.heroMotion={deferBlade:false,projectBlade(){
      assert.equal(this.deferBlade,true);
      assert.ok(U.uCamPos.value.equals(camera.position));
      assert.equal(game.player.lean.x,camera.position.x);
      assert.equal(game.player.lean.y,camera.position.z);
      projected++;
    }};
    const pipeline=game.pipeline={render(value){
      assert.equal(this,pipeline);
      assert.equal(projected,seen+1);
      if(throwing)throw Error('Failed to draw');
      seen++;
      assert.notEqual(state(),before);
      assert.ok(U.uCamPos.value.equals(camera.position));
      if(angle==='close')assert.equal(U.uFocus.value.y,frame===0?2:14);
      assert.ok(U.uPlayerScreen.value.toArray().every(Number.isFinite));
      return value;
    }};
    if(angle==='close'){
      const check=track=>cameraFor(game,{actor:'player',angle},{frames:2,closeHeight:track});
      assert.throws(()=>check([1]),/height track/);
      assert.throws(()=>check([1,NaN]),/height track/);
    }
    let frame=0;
    const original=pipeline.render;
    const restore=cameraFor(game,{actor:'player',angle},{frames:2,closeHeight:[2,14]},()=>frame);
    assert.equal(pipeline.render(42),42);
    assert.equal(seen,1);
    assert.equal(state(),before,angle);
    if(angle==='close'){
      frame=1;
      assert.equal(pipeline.render(8),8);
      assert.equal(pipeline.render(9),9);
      assert.equal(state(),before);
    }
    throwing=true;
    assert.throws(()=>pipeline.render(),/Failed to draw/);
    assert.equal(state(),before,angle);
    restore();
    assert.equal(game.heroMotion.deferBlade,false);
    assert.equal(pipeline.render,original);
  }
});

test('new visible materials cannot change the next gameplay reaction in a side view',()=>{
  const run=(calls,plan)=>{
    let cursor=0;
    const random=()=>++cursor/100,math={random};
    const pipeline={render(n){return Array.from({length:n},()=>math.random())}};
    const render=pipeline.render;
    const close=watchRenderRandom(pipeline,math,plan);
    const pictures=calls.map(n=>pipeline.render(n));
    const after=math.random(),draws=close();
    assert.equal(math.random,random);
    assert.equal(pipeline.render,render);
    return {pictures,after,draws};
  };
  const original=run([0,8,1]);
  assert.equal(original.after,.10);
  assert.deepEqual(original.draws,[0,8,1]);
  const side=run([4,0,2],original.draws);
  assert.deepEqual(side.draws,[4,0,2]);
  assert.equal(side.after,original.after);
  assert.equal(side.pictures[2][0],original.pictures[2][0]);
  assert.deepEqual(run([4,0,2],original.draws),side);
});

test('a failed render restores the simulation stream and a partial plan is rejected',()=>{
  let n=0;
  const math={random:()=>++n},rng=math.random;
  const pipe=Object.create({render(){math.random();throw Error('Cannot draw')}});
  assert.throws(()=>watchRenderRandom(pipe,math,[-1]),/Invalid/);
  const close=watchRenderRandom(pipe,math,[5,0]);
  assert.throws(()=>pipe.render(),/Cannot draw/);
  assert.equal(math.random,rng);
  assert.equal(n,5);
  assert.throws(close,/Missing presentation/);
  assert.ok(!Object.hasOwn(pipe,'render'));
});

test('body cameras keep the starting axes, scale and production hip track',()=>{
  const ref={spec:{actor:'player'},profiles:{player:{scale:1}},frames:[0,1].map(i=>({
    frame:i,combat:{player:[0,0,0,0,0,0,0,0,0,0,i*Math.PI]},
    player:{points:{pelvis:[1+i,4*i,0],elbowR:[.75+i,4*i+1,0],head:[1+i,4*i+1,0],tip:[100,100,100]}}
  }))};
  const pos=(v,m)=>new THREE.Vector3(...v).applyMatrix4(new THREE.Matrix4().fromArray(m));
  for(const [name,delta] of Object.entries({bodyFront:[0,0,1],bodyRight:[-1,0,0],bodyBack:[0,0,-1],bodyLeft:[1,0,0]})){
    assert.ok(isBody(name)&&isSurface(name));
    const [a,b]=bodyViews(ref,name);
    assert.deepEqual(a.slice(0,12),b.slice(0,12));
    assert.equal(pos([-7,0,12],a).y,pos([8,0,-16],a).y,'The ground has one screen height at every depth');
    assert.ok(pos([1,.055,0],a).length()<1e-9);
    assert.ok(pos([2,4.055,0],b).length()<1e-9);
    const near=pos([1+delta[0],.055,delta[2]],a);
    assert.ok(Math.abs(near.x)<1e-9&&near.z<-.04);
    const elbow=pos(ref.frames[0].player.points.elbowR,a);
    assert.ok(elbow.y>.6&&elbow.y<.8,'A distant prop must not shrink the actor');
  }
  assert.ok(!isBody('anatomy')&&isSurface('anatomy')&&!isSurface('frontgame'));
  assert.throws(()=>bodyViews(ref,'side'),/body camera/);
  delete ref.frames[1].player.points.pelvis;
  assert.throws(()=>bodyViews(ref,'bodyBack'),/pelvis/);
});

test('rendered bounds make room for wings, a changing form and a high turn without zoom',()=>{
  const ref={spec:{actor:'boss'},frames:[2,28,3].map((y,i)=>({
    frame:i,combat:{boss:[0,0,0,0,0,0,0,0,.43+i]},
    boss:{points:{pelvis:[.1*i,y,-i]}}
  }))};
  const bounds=[[-19,-2,-31,23,13,30],[-4,26,-5,3,35,6],[-3,0,-2,4,3,3]];
  for(const angle of ['bodyBack','bodyLeft','bodyRight','bodyFront']){
    const cameras=bodyViews(ref,angle,16/9,bounds);
    let pelvis;
    cameras.forEach((m,i)=>{
      assert.deepEqual(m.slice(0,12),cameras[0].slice(0,12));
      const view=new THREE.Matrix4().fromArray(m),b=bounds[i];
      for(let j=0;j<8;j++){
        const p=new THREE.Vector3(b[j&1?3:0],b[j&2?4:1],b[j&4?5:2]).applyMatrix4(view);
        assert.ok(p.toArray().every(v=>Math.abs(v)<.9),'The visible surface should fit with a margin');
      }
      const here=new THREE.Vector3(...ref.frames[i].boss.points.pelvis).applyMatrix4(view);
      if(pelvis)assert.ok(pelvis.distanceTo(here)<1e-9);
      pelvis=here;
    });
  }
  for(const boxes of [[],bounds.slice(0,2),[...bounds.slice(0,2),[0,0,0,-1,2,2]],
    [bounds[0],[NaN,0,0,1,1,1],bounds[2]]])
    assert.throws(()=>bodyViews(ref,'bodyBack',1,boxes),/body box/);
});

test('Body removes the overhead shear even as the camera moves, preserving the actual bend',()=>{
  const heading=.74;
  const source=new THREE.Matrix4().makeRotationY(heading).multiply(new THREE.Matrix4().makeRotationX(.23))
    .scale(new THREE.Vector3(1.2,1.2,1.2));
  const poses=[[0,0],[.48,-.3],[-.47,.24]].map(([a,b],i)=>{
    const m=new THREE.Matrix4().set(1,a,0,2, 0,1,0,1, 0,b,1,-3, 0,0,0,1).multiply(source);
    const point=(...v)=>new THREE.Vector3(...v).applyMatrix4(m).toArray();
    return {frame:i,combat:{boss:[0,0,0,0,0,0,0,0,heading]},boss:{
      rootInverse:m.clone().invert().toArray(),
      points:{pelvis:point(0,1,0),head:point(0,1.8,.08),palmR:point(-.15,1.3,.32)}
    }};
  });
  const ref={spec:{actor:'boss'},profiles:{boss:{scale:1.2,family:'humanoid'}},frames:poses};
  const before=JSON.stringify(ref);
  for(const side of ['bodyLeft','bodyRight','bodyFront','bodyBack']){
    const views=bodyViews(ref,side);
    for(const key of ['head','pelvis','palmR']){
      const projected=poses.map((f,i)=>new THREE.Vector3(...f.boss.points[key]).applyMatrix4(new THREE.Matrix4().fromArray(views[i])));
      assert.ok(projected.every(v=>v.distanceTo(projected[0])<1e-10));
      if(side==='bodyLeft'&&key==='head')assert.ok(Math.abs(projected[0].x)>.08);
    }
  }
  assert.equal(JSON.stringify(ref),before);
  ref.frames[0].boss.rootInverse[0]=NaN;
  assert.throws(()=>bodyViews(ref,'bodyLeft'),/body transform/);
});
