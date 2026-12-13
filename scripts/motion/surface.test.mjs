import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {bootPoint, floorGoal, armOverlap, overshoot} from './surface.js';
const T=await import(pathToFileURL(process.cwd()+'/node_modules/three/build/three.module.js'));

test('a tipped rigid boot is probed on its actual vertices on every draw',()=>{
  const foot=new T.Group(), shoe=new T.Mesh(new T.BoxGeometry(.1,.14,.32));
  foot.add(shoe);
  const actor={rig:{root:foot,legs:{R:{foot}}}};
  foot.position.y=.07;
  foot.updateMatrixWorld(true);
  assert.ok(Math.abs(bootPoint(actor,'R',T)[1])<1e-6);
  foot.rotation.x=Math.PI/2;
  foot.updateMatrixWorld(true);
  assert.ok(Math.abs(bootPoint(actor,'R',T)[1]+.09)<1e-6);
});
test('floor correction accounts for scale, keeps horizontal travel and skips raised shoes',()=>{
  const initial=new T.Vector3(1,.09,2);
  const solve=(y,plant=true)=>{
    const target=initial.clone();
    floorGoal(target,initial,[1,y,2],plant,1.2);
    assert.equal(target.x,1);
    assert.equal(target.z,2);
    return target.y;
  };
  assert.equal(solve(.10),.09);
  assert.equal(solve(.005,false),.09);
  assert.ok(Math.abs(solve(-.012)-.10)<1e-8);
  assert.ok(Math.abs(solve(.006)-.085)<1e-8);
  assert.equal(solve(-1),.145);
});
test('arm proxy uses local metre distances under camera shear',()=>{
  const root=new T.Group(),spine=new T.Group(),chest=new T.Group(),fore=new T.Group();
  root.add(spine,chest,fore);
  root.matrixAutoUpdate=false;
  root.matrix.makeShear(0,0,.45,-.1,0,0).scale(new T.Vector3(1.2,1.2,1.2));
  chest.position.y=.2;
  const actor={rig:{root,chest,spine,arms:{L:{fore}}},drawScale:1.2};
  fore.position.set(.10,.32,0);
  root.updateMatrixWorld(true);
  assert.ok(Math.abs(armOverlap(actor,'L',T).depth-.051*1.2)<1e-6);
  fore.position.x=.20;
  root.updateMatrixWorld(true);
  assert.equal(armOverlap(actor,'L',T).depth,0);
});
test('one-frame reversals skip missing frames, straight travel and right-angle turns',()=>{
  const a=[0,0,0],b=[1,0,0];
  assert.equal(overshoot(null,b,a),0);
  assert.equal(overshoot(a,b,[2,0,0]),0);
  assert.equal(overshoot(a,b,[1,1,0]),0);
  assert.equal(overshoot(a,b,[.8,0,0]),1-.8);
});
