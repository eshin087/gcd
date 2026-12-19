import test from 'node:test';
import assert from 'node:assert/strict';
import {shots,titles} from './takes.js';
import {takeGuide} from './guide.js';
import {markers} from './review.js';
import {pairedCameras,cameras,orbitGameplay} from './record.js';
import {pathToFileURL} from 'node:url';
const THREE=await import(pathToFileURL(process.cwd()+'/node_modules/three/build/three.module.js'));
const {PerspectiveCamera,Vector3}=THREE;

test('every take gives each build actionable frame and marker jumps',()=>{
  assert.deepEqual(Object.keys(takeGuide).sort(),Object.keys(titles).sort());
  for(const [name,cues] of Object.entries(takeGuide)){
    for(const build of ['astra','baseline']){
      const visible=cues.filter(q=>!q.build||q.build===build);
      assert.ok(visible.length>=2,name);
      let prev=-1;
      for(const {frame,point,text} of visible){
        assert.ok(Number.isInteger(frame)&&frame>prev&&frame<shots[name].frames,name);
        assert.ok(Object.hasOwn(markers,point),name+' '+point);
        assert.ok(text.trim().length>=20,name);
        prev=frame;
      }
    }
  }
});

test('the gameplay views rotate around live focus without drifting or changing lens or height',()=>{
  assert.deepEqual(Object.keys(pairedCameras),['close','game','left','frontgame','right']);
  assert.equal(new Set(Object.values(cameras)).size,Object.keys(cameras).length);
  for(const [angle,[x,z]] of Object.entries({left:[-1,0],right:[1,0],frontgame:[0,-1]})){
    const camera=new PerspectiveCamera(44,16/9,.1,100),focus=new Vector3(1,0,-2);
    const projection=camera.projectionMatrix.clone();
    const cameraRig={focus,update(distance){
      camera.position.copy(focus).add(new Vector3(0,7,distance));
      camera.lookAt(focus);
      camera.updateMatrixWorld();
    }};
    for(const d of [5,8,4]){
      focus.x+=.3;
      cameraRig.update(d);
      orbitGameplay({cameraRig,camera,THREE},angle);
      const delta=camera.position.clone().sub(focus);
      assert.ok(delta.distanceTo(new Vector3(d*x,7,d*z))<1e-9);
      assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(delta.normalize().negate())<1e-9);
      assert.ok(camera.projectionMatrix.equals(projection));
    }
  }
});
