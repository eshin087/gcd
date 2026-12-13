import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cameraFor,queryFor} from './record.js';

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
