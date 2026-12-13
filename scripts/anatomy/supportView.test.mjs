// From the checkout root: node --test scripts/anatomy/supportView.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { canDraw, createGeometry } from './supportView.js';

const T = await import(pathToFileURL(process.cwd() + '/node_modules/three/build/three.module.js'));

function fixture(dragon) {
  const state = { disposed: 0 };
  class Renderer {
    domElement = { toDataURL: type => 'data:' + type };
    setSize() {}
    render(scene, camera) {
      assert.equal(this.localClippingEnabled, true);
      scene.updateMatrixWorld(true);
      const body = scene.children.find(n => n.isGroup);
      const floor = scene.children.find(n => n.isMesh);
      assert.equal(floor.position.y, 0);
      assert.ok(floor.scale.y > 0);
      const planes = body.children.map(m => m.material.clippingPlanes[0].normal.y);
      assert.ok(planes.includes(1) && planes.includes(-1));
      state.vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      state.count = body.children.length;
      Math.random();
    }
    dispose() { state.disposed++; }
    forceContextLoss() {}
  }
  return { state, game: { THREE: { ...T, WebGLRenderer: Renderer }, dragon } };
}

function isolated(fn) {
  const random = Math.random, guard = () => assert.fail('changed the game random stream');
  Math.random = guard;
  try { return fn(); }
  finally {
    const current = Math.random;
    Math.random = random;
    assert.equal(current, guard);
  }
}

test('swap support points, preserve projection and leave borrowed buffers alone', () => {
  const root = new T.Group(), anR = new T.Group(), wfL = new T.Group(), tripo = new T.Group();
  const g = new T.BoxGeometry();
  const ghost = new T.Mesh(g);
  ghost.position.y = -12;
  ghost.userData.rigidBatch = true;
  anR.add(new T.Mesh(g), ghost);
  wfL.add(new T.Mesh(g));
  tripo.add(new T.Mesh(g));
  anR.position.y = .25;
  tripo.position.y = .625;
  wfL.scale.y = .3;
  const h = { root, J: { anR, wfL }, tripo: { shown: false, bones: [tripo], index: { LeftFoot: 0 } } };
  root.add(anR, wfL, tripo);
  tripo.visible = false;
  g.addEventListener('dispose', () => assert.fail('disposed actor geometry'));
  const { state, game } = fixture({ h });
  assert.equal(canDraw(game, 'hero'), false);
  assert.equal(createGeometry(game, 'boss', 960, 540, 'hand'), null);
  const camera = isolated(() => createGeometry(game, 'boss', 960, 540));
  assert.equal(camera.surface, 'hauler');
  const first = isolated(() => camera.draw());
  assert.deepEqual(Object.keys(first.points), ['bootLowR']);
  assert.equal(first.points.bootLowR[1], -.25);
  assert.equal(first.image, 'data:image/jpeg');
  wfL.scale.y = 1;
  assert.equal(camera.draw().points.wheelFrontLowL[1], -.5);
  wfL.position.y = -2.4;
  const low = new T.Vector3().fromArray(camera.draw().points.wheelFrontLowL);
  assert.ok(Math.abs(low.applyMatrix4(state.vp).y) < 1);
  root.position.x = 3;
  tripo.visible = h.tripo.shown = true;
  anR.visible = wfL.visible = false;
  const second = isolated(() => camera.draw(first.view));
  assert.deepEqual(second.view, first.view);
  assert.deepEqual(Object.keys(second.points), ['bootLowL']);
  assert.equal(second.points.bootLowL[1], .125);
  state.vp.elements.forEach((v, i) => assert.ok(Math.abs(v - first.view[i]) < 1e-6));
  assert.throws(() => isolated(() => camera.draw([1])), /16 finite/);
  isolated(() => camera.dispose());
  camera.dispose();
  assert.equal(state.disposed, 1);
  assert.equal(camera.draw(), null);
});

test('sample only the submitted paw vertices after bone deformation', () => {
  const holder = new T.Group(), g = new T.BufferGeometry(), bone = new T.Bone();
  bone.name = 'tripo0_Right_Limb_3';
  g.setAttribute('position', new T.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0, 1,-8,1], 3));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Uint16Array(16), 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute([1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], 4));
  g.setIndex([0,1,2, 1,2,3]);
  g.setDrawRange(0, 3);
  const mesh = new T.SkinnedMesh(g);
  mesh.add(bone);
  mesh.bind(new T.Skeleton([bone]));
  holder.add(mesh);
  const { game } = fixture({ glb: { holder } });
  const camera = createGeometry(game, 'boss', 960, 540);
  assert.equal(camera.surface, 'wyrm');
  bone.position.y = -.25;
  assert.deepEqual(camera.draw().points, { forePadR: [0, -.25, 0] });
  assert.equal(g.attributes.position.getY(0), 0);
  bone.position.y = .125;
  assert.equal(camera.draw().points.forePadR[1], .125);
  mesh.visible = false;
  assert.equal(camera.draw(), null);
  camera.dispose();
});

test('whole skin excludes suppressed rigid proxies and returns no inferred point', () => {
  const root = new T.Group(), proxy = new T.Mesh(new T.BoxGeometry());
  root.userData = { tripoSkin: {}, batchUnseen: true };
  proxy.userData.batchRun = {};
  root.add(proxy, new T.Mesh(new T.BoxGeometry()));
  const { state, game } = fixture({ rig: { root } });
  const camera = createGeometry(game, 'boss', 960, 540);
  assert.equal(camera.surface, 'skin');
  assert.deepEqual(camera.draw().points, {});
  assert.equal(state.count, 2);
  camera.dispose();
});
