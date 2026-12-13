// From the checkout root: node --test scripts/anatomy/check.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import './supportView.test.mjs';
import { canDraw, createGeometry } from './geometry.js';
import { makeReader } from './measure.mjs';
import { surfaceReader } from './surface.mjs';
import { makeReplay } from './replay.mjs';
import { report, summarize } from './report.mjs';

globalThis.location = new URL('http://127.0.0.1/?wyrmModel=0');
const { makeHarness } = await import(pathToFileURL(process.cwd() + '/tests/integration/moveHarness.mjs'));
const H = await makeHarness(process.cwd());
const T = H.THREE;
const { DIM } = await H.imp('src/entities/player/model.js');
const { turn, read, metrics } = makeReader(T, DIM);
const v = (...args) => new T.Vector3(...args);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' differs from ' + b);

test('pole transport removes the swing, preserves a reversal and skips singular poses', () => {
  const q = new T.Quaternion().setFromAxisAngle(v(0, 0, 1), .7);
  const a = { axis: v(1, 0, 0), pole: v(0, .1, 0), reach: .4 };
  const b = { axis: a.axis.clone().applyQuaternion(q), pole: a.pole.clone().applyQuaternion(q), reach: .4 };
  near(turn(a, b), 0);
  b.pole.negate();
  near(turn(a, b), 180);
  assert.equal(turn(a, { ...b, reach: .01 }), null);
  assert.equal(turn(a, { ...b, axis: v(-1, 0, 0) }), null);
  assert.equal(turn(a, { ...b, pole: v(.01, 0, 0) }), null);
});

function boot() {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, .1, 0, 0, .2, 1, 0, -4, 0], 3));
  g.setIndex([0, 1, 2, 0, 1, 3]);
  g.setDrawRange(0, 3);
  return new T.Mesh(g);
}

test('only drawn vertices can support a foot, and heel to toe tracks the original point', () => {
  const sole = surfaceReader(T), foot = boot();
  const a = sole(foot);
  near(a.point.y, 0);
  foot.geometry.attributes.position.setY(1, -.01);
  foot.position.x = .1;
  foot.updateMatrixWorld(true);
  const b = sole(foot, null, a);
  near(b.point.x, 1.1);
  near(b.now.x, .1);
  foot.geometry.setDrawRange(3, 3);
  near(sole(foot).point.y, -4);
  foot.visible = false;
  assert.equal(sole(foot), null);
});

test('a weighted boot excludes a lower coat and honours a hidden or replaced part', () => {
  const sole = surfaceReader(T), root = new T.Group(), foot = new T.Group(), mesh = boot();
  const part = { geo: mesh.geometry, mesh, src: [0, 1, 2, 3] };
  const skin = { parts: [part], joints: [root, foot],
    off: [0, 1, 2, 3, 4], jj: [0, 1, 1, 0], ww: [1, .65, 1, 1] };
  root.userData.halSkin = skin;
  near(sole(foot, root).point.y, .1);
  mesh.visible = false;
  assert.equal(sole(foot, root), null);
  mesh.visible = true;
  mesh.geometry.setIndex([0, 2, 3]);
  near(sole(foot, root).point.y, .2);
});

test('an active draw matrix counts even when the quaternion channel stays unchanged', () => {
  const G = H.build('ash');
  G.run(.5);
  const a = G.game.player, h = a.rig.head, p = read(a);
  h.matrixAutoUpdate = false;
  h.matrix.multiply(new T.Matrix4().makeRotationY(Math.PI / 6));
  const f = read(a, p);
  near(metrics(p, f).head, 30);
  assert.equal(canDraw(G.game, 'player'), true);
  assert.equal(canDraw(G.game, 'unknown'), false);
  a.rig.root.userData.halSkin = {};
  assert.equal(canDraw(G.game, 'player'), false);
});

test('both hand cameras use the actual glove and can lock a world projection', () => {
  const G = H.build('ash'), { game } = G;
  G.run(.2);
  game.flow.debug.toState('boss');
  game.dragon.debug.setAI(false);
  G.input.press(1);
  G.run(.85);
  const glove = game.player.rig.sword.userData.swordGlove;
  let imageView, materials, gloveMesh;
  // Intercept the submission to check real scene geometry without a GPU.
  class Observe {
    domElement = { toDataURL: () => 'data:image/jpeg;base64,' };
    setSize() {}
    dispose() {}
    forceContextLoss() {}
    render(scene, camera) {
      scene.updateMatrixWorld(true);
      imageView = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      materials = new Set();
      gloveMesh = null;
      scene.traverse(o => {
        if (!o.isMesh) return;
        materials.add(o.material.color.getHex());
        if (o.geometry === glove.geometry) gloveMesh = o;
      });
    }
  }
  const g = { ...game, THREE: { ...T, WebGLRenderer: Observe } };
  assert.equal(createGeometry(g, 'boss', 960, 540, 'hand'), null);
  const views = [];
  function withoutRandomDraws(fn) {
    const prior = Math.random;
    let draws = 0;
    const observed = () => { draws++; return prior(); };
    Math.random = observed;
    try { return fn(); }
    finally {
      const restored = Math.random;
      Math.random = prior;
      assert.equal(restored, observed);
      assert.equal(draws, 0);
    }
  }
  for (const angle of ['hand', 'handBack']) {
    const camera = withoutRandomDraws(() => createGeometry(g, 'player', 960, 540, angle));
    game.player.rig.root.updateMatrixWorld(true);
    const before = glove.matrixWorld.toArray();
    const { view } = withoutRandomDraws(() => camera.draw());
    assert.deepEqual(glove.matrixWorld.toArray(), before);
    assert.deepEqual(imageView.toArray(), view);
    assert.equal(gloveMesh.geometry, glove.geometry);
    assert.ok(materials.has(0xb987f4) && materials.has(0xff8a49));
    const vertices = gloveMesh.geometry.attributes.position;
    const projected = imageView.clone().multiply(gloveMesh.matrixWorld);
    for (let i = 0; i < vertices.count; i++) {
      const p = v().fromBufferAttribute(vertices, i).applyMatrix4(projected);
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1);
    }
    // The second subject moves. Its crop must retain the original framing.
    game.player.rig.root.position.x += .025;
    assert.deepEqual(camera.draw(view).view, view);
    imageView.elements.forEach((n, i) => near(n, view[i]));
    game.player.rig.root.position.x -= .025;
    game.player.rig.root.updateMatrixWorld(true);
    assert.throws(() => withoutRandomDraws(() => camera.draw([1, 2])), /16 finite numbers/);
    camera.dispose();
    assert.equal(camera.draw(), null);
    views.push(view);
  }
  assert.notDeepEqual(views[0], views[1]);
  const wrist = game.player.rig.arms.L.wrist;
  const directions = [];
  for (const angle of ['handL', 'handLBack']) {
    assert.equal(createGeometry(g, 'boss', 960, 540, angle), null);
    const c = withoutRandomDraws(() => createGeometry(g, 'player', 960, 540, angle));
    const { view } = withoutRandomDraws(() => c.draw());
    assert.ok(materials.has(0xf6cc58) && materials.has(0x459fff));
    const center = v().setFromMatrixPosition(wrist.matrixWorld).applyMatrix4(imageView);
    near(center.x, 0);
    near(center.y, 0);
    const root = game.player.rig.root;
    const original = root.quaternion.clone();
    root.rotateY(1.1);
    try {
      const second = c.draw().view;
      second.slice(0, 12).forEach((n, i) => near(n, view[i]));
      assert.deepEqual(c.draw(view).view, view);
      imageView.elements.forEach((n, i) => near(n, view[i]));
    } finally {
      root.quaternion.copy(original);
      root.updateMatrixWorld(true);
      c.dispose();
    }
    directions.push(view.slice(0, 12));
  }
  assert.notDeepEqual(directions[0], directions[1]);
});

test('hidden frames, large relocations and intentional tosses cannot inflate cuff peaks', () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({
    i, key: 'loco', visible: i !== 1, jump: i === 3, travel: i === 3 ? 1 : 0,
    toss: i === 5, yawStep: 0, m: { cuffTurn: i === 4 || i === 7 ? 8 : 156 }
  }));
  const s = summarize(rows);
  assert.equal(s.skipped, 3);
  assert.equal(s.breaks.length, 1);
  assert.equal(s.peak.cuffTurn.v, 8);
  assert.equal(s.events.length, 0);
  rows[4].m.cuffTurn = NaN;
  assert.throws(() => summarize(rows), /nonfinite/);
});

test('a passive draw listener leaves source and sampled combo frames identical', async () => {
  const api = await makeReplay(H, {
    install(game) {
      const listener = {};
      game.pipeline.render = () => listener.onPose();
      return listener;
    }
  });
  const list = await api.inventory('hero');
  assert.equal(new Set(list.map(t => t.name)).size, list.length);
  const take = list.find(t => t.name === 'combo');
  const row = report(take, await api.replay('hero', take), true);
  assert.deepEqual(row.trace.original, row.trace.proposed);
  assert.equal(row.source.clips.length, 5);
  assert.ok(row.source.surfaceFrames > 60);
  for (const k of ['headWorld', 'elbowTurnR', 'kneeWorldR', 'cuffTurn', 'hipOffset'])
    assert.ok(Number.isFinite(row.source.peak[k]?.v), k);
});

test('live duelist, articulated machine and creature use distinct measurements', async () => {
  const api = await makeReplay(H, { phases: true });
  for (const [actor, name, kind] of [
    ['ash', 'crane', 'human'], ['interchange', 'stomp', 'hauler'], ['cinderwood', 'bite', 'wyrm-rig']
  ]) {
    const take = (await api.inventory(actor)).find(t => t.name === name);
    const row = report(take, await api.replay(actor, take));
    assert.equal(row.kind, kind);
    assert.ok(row.frames > 30);
    if (kind === 'human') assert.ok(row.source.clips.includes(name) && row.source.peak.elbowStepR);
    if (kind === 'hauler') assert.ok(row.peaks.robotFloorDepthCm);
    if (kind === 'wyrm-rig') assert.ok(row.stages.includes(name) && Number.isFinite(row.hinge));
  }
});
