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
    let seen=0,throwing=false;
    const pipeline=game.pipeline={render(value){
      assert.equal(this,pipeline);
      if(throwing)throw Error('Failed to draw');
      seen++;
      assert.notEqual(state(),before);
      assert.ok(U.uCamPos.value.equals(camera.position));
      assert.ok(U.uPlayerScreen.value.toArray().every(Number.isFinite));
      return value;
    }};
    cameraFor(game,{actor:'player',angle},{});
    assert.equal(pipeline.render(42),42);
    assert.equal(seen,1);
    assert.equal(state(),before,angle);
    throwing=true;
    assert.throws(()=>pipeline.render(),/Failed to draw/);
    assert.equal(state(),before,angle);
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
