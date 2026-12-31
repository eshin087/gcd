// ADR-combat-ink. Exercise the live director under both budgets in every arena.
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/?wyrmModel=0');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { createDirector } = await imp('src/combat/cinematic/director.js');
const { contactKey } = await imp('src/combat/cinematic/accents.js');
const { cutKey } = await imp('src/combat/cinematic/steel.js');
const { LIGHT, HEAVY } = await imp('src/entities/player/combat.js');
const { HeroMotion } = await imp('src/entities/player/motion/index.js');

const { precompile, warmCombat } = await imp('src/render/precompile.js');
const { isRigidSource } = await imp('src/render/rigidBatch.js');

// Both combat-only programs have to draw, even before a swing exists.
// Use the real shader objects and geometry with a recording renderer.
async function checkWarmup(g, motion) {
  const bolt = motion.trail.air.mesh;
  const layer = g.fx.fire.strokes;
  const live = layer.fire.flameMat.uniforms.uStrokeLive;
  const pipe = { sceneRT: {}, compRT: {} };
  const prior = {};
  const range = { ...bolt.geometry.drawRange };
  const compiled = [], drawn = [];
  const renderer = {
    target: prior,
    getRenderTarget() { return this.target; },
    setRenderTarget(rt) { this.target = rt; },
    compile(o) { compiled.push(o); },
    render(o) {
      drawn.push([this.target, o, o.visible, bolt.geometry.drawRange.count, layer.geo.instanceCount]);
    },
    getContext() { return { flush() {} }; },
  };
  await precompile(renderer, new THREE.Scene(), g.camera, null, 1000, [bolt, layer.scene]);
  assert.deepEqual(compiled, [bolt, layer.scene]);
  const size = layer.fire.alloc.clone();
  layer.fire.alloc.set(320, 108);
  const state = () => [renderer.target === prior, bolt.visible, layer.geo.instanceCount, live.value];
  const before = state();
  warmCombat(renderer, g.camera, pipe, bolt, layer);
  assert.equal(drawn.length, 2);
  assert.equal(drawn[0][0], layer.target);
  assert.equal(drawn[0][1], layer.scene);
  assert.equal(drawn[0][4], 1);
  assert.equal(layer.target.width, 320);
  assert.equal(layer.target.height, 108);
  assert.equal(drawn[1][0], pipe.compRT);
  assert.equal(drawn[1][1], bolt);
  assert.equal(drawn[1][2], true);
  assert.equal(drawn[1][3], 3);
  assert.deepEqual(state(), before);
  assert.deepEqual(bolt.geometry.drawRange, range);
  // the ink of the blade against shots, too: drawn once, and put back
  const inks = { mesh: {}, geometry: { instanceCount: 0 } };
  let seen = 0;
  const plain = renderer.render;
  renderer.render = (o) => { if (o === inks.mesh) seen = inks.geometry.instanceCount; };
  warmCombat(renderer, g.camera, pipe, null, null, inks);
  renderer.render = plain;
  assert.equal(seen, 1);
  assert.equal(inks.geometry.instanceCount, 0);
  assert.equal(renderer.target, prior);
  layer.fire.alloc.copy(size);
}

// The fox of the Howl stays hidden until he summons it: its shader was built in that frame, 0.3 s of it or more
// (ADR-fox-howl-warm). It is compiled with the rest, drawn once into the scene's own target, and is hidden still.
async function checkBodies(g) {
  const { spirit } = g.dragon.howl;
  const bodies = g.dragon.warmBodies();
  assert.equal(spirit.root.visible, false);
  // every mesh of it that the picture draws, so a part added later cannot be left out
  const drawnBy = [];
  spirit.root.traverse((o) => { if (o.isMesh && o.layers.mask & 1 && !isRigidSource(o)) drawnBy.push(o); });
  assert(bodies.length > 0);
  assert.deepEqual(new Set(bodies), new Set(drawnBy));
  const pipe = { sceneRT: {}, compRT: {} }, prior = {};
  const compiled = [], drawn = [];
  const renderer = {
    target: prior,
    getRenderTarget() { return this.target; },
    setRenderTarget(rt) { this.target = rt; },
    compile(o) { compiled.push(o); },
    render(o) { drawn.push([this.target, o, o.visible]); },
    getContext() { return { flush() {} }; },
  };
  await precompile(renderer, g.scene, g.camera, null, 1000);
  for (const mesh of bodies) assert(!compiled.includes(mesh), 'hidden: left out unless it is handed over');
  compiled.length = 0;
  await precompile(renderer, new THREE.Scene(), g.camera, null, 1000, bodies);
  assert.deepEqual(compiled, bodies);
  const seen = bodies.map((m) => m.visible);
  warmCombat(renderer, g.camera, pipe, null, null, null, bodies);
  assert.deepEqual(drawn, bodies.map((m) => [pipe.sceneRT, m, true]));
  assert.deepEqual(bodies.map((m) => m.visible), seen);
  assert.equal(renderer.target, prior);
  assert.equal(spirit.root.visible, false);
  assert.equal(spirit.visible, false);
}

// Compare the active mesh with a second pass evaluating every corner.
// The temporary draw has its own weights, including the ties at the belt.
function checkCoat(skin) {
  const { position, normal } = skin.geo.attributes;
  const before = [position.array.slice(), normal.array.slice()];
  skin.update();
  const points = position.array.slice(), normals = normal.array.slice();
  const plan = skin.corners;
  assert(plan.source.some((j, i) => j !== i));
  assert.equal(plan.rest, skin.rest);
  assert.equal(plan.wts, skin.wts);
  skin.corners = { ...plan, source: plan.source.map((_, i) => i) };
  skin.update();
  assert.deepEqual(position.array, points);
  assert.deepEqual(normal.array, normals);
  skin.corners = plan;
  position.array.set(before[0]);
  normal.array.set(before[1]);
}

const levels = [
  'ash',
  'city',
  'ring',
  'foundry',
  'cinderwood',
  'interchange',
  'starless',
  'grove',
  'code',
  'fox',
  'veil',
];
for (const level of levels) {
  const env = build(level),
    g = env.game;
  g.flow.debug.toState('boss');
  g.THREE = THREE;
  Object.assign(g.pipeline, {
    width: 1920,
    height: 1080,
    artCell: new THREE.Vector2(6, 10),
    asciiMat: { uniforms: { uHeroHalo: { value: new THREE.Vector4() } } },
  });
  g.frameDt = DT;
  g.fx.fire.enableActorDepth(null);
  const beforeRandom = Math.random;
  const fx = (g.fx.astra = createDirector(g, false));
  assert.equal(Math.random, beforeRandom);
  assert.equal(fx.id, level);
  assert.equal(fx.which('fx-posture'), 'r9');
  assert.equal(fx.which('gcd-perfectParry'), 'r6');
  assert.equal(fx.which('fx-hit'), 'r0');
  assert.equal(fx.pass('fx-hit'), undefined);
  assert.equal(fx.pass('gcd-perfectParry').revision, 7);
  assert.equal(fx.pass('fx-ascClash'), fx);
  assert.equal(fx.which('quick-L'), 'r0');
  for (const [i, def] of LIGHT.entries()) assert.equal(cutKey({ atk: { def } }), 'quick-' + 'L'.repeat(i + 1));
  assert.equal(cutKey({ atk: { def: HEAVY[0], runningHeavy: true } }), 'quick-RH');
  const motion = (g.heroMotion = new HeroMotion(g));
  if (level === 'ash') await checkWarmup(g, motion);
  if (level === 'fox') await checkBodies(g);
  if (level === 'city') {
    assert.equal(fx.which('wildGlare'), 'r5');
    assert.equal(fx.which('noOneWatching'), 'new');
  }
  if (level === 'ring') assert.equal(fx.which('scatter'), 'r3');
  if (level === 'cinderwood') assert.equal(fx.which('breath'), 'r3');
  if (level === 'grove') assert.equal(fx.which('leaves'), 'r7');
  if (level === 'foundry') {
    assert.equal(fx.which('scourgeReel'), 'new');
    const { course, extra } = fx;
    const state = { id: level, app: fx };
    const before = course.name;
    for (const act of ['scourge', 'scourgeReel']) {
      course.name = act;
      assert.equal(contactKey(state, 'foundry-scourge', extra.flight), 'foundry-scourgeReel');
      assert.equal(contactKey(state, 'foundry-scourge', extra.actor), 'foundry-scourge');
    }
    course.name = before;
  }
  g.dragon.debug.setAI(false);
  const p = g.player;
  for (let i = 0; i < 48; i++) {
    g.settings.quality = i < 24 ? 2 : 0;
    if (i === 2) env.input.click(0);
    if (i === 8 || i === 31) fx.observeParry(p.position);
    if (i === 14) fx.mark('guard', p.position);
    if (i === 25) fx.pass('fx-posture').mark('guard', p.position);
    env.tick(DT);
    fx.update(DT);
    motion.present();
    if (level === 'ash' && (i === 0 || i === 14 || i === 34)) {
      const fitted = motion.pose.graph.surfaces.find(s => s.garment).skin;
      const original = p.rig.skins.find(s => s.joints);
      assert.notEqual(fitted.wts, original.wts);
      // The fitted elbow overlaps another panel. It must still restore the
      // intended lighting on both the source and the batched arm.
      for (const panel of motion.pose.grip.sleeves) {
        if (!panel.active || !panel.fixedNormals) continue;
        const { mesh, fixedNormals } = panel;
        const live = mesh.geometry.attributes.normal.array;
        assert.deepEqual(live.subarray(0, fixedNormals.length), fixedNormals);
        const run = mesh.userData.batchRun;
        if (run) {
          const ns = run.mesh.geometry.attributes.normal.array;
          assert.deepEqual(ns.subarray(3 * run.v0, 3 * run.v0 + fixedNormals.length), fixedNormals);
        }
      }
      checkCoat(fitted);
      checkCoat(original);
    }
    motion.restore();
    assert.equal(fx.low, i >= 24, level);
    assert(fx.pen.cells <= (fx.low ? 48 : 196));
    assert(fx.pen.glyphs <= (fx.low ? 4 : 22));
    assert.equal(fx.pen.tally.invalid, 0);
    assert.equal(fx.stats.dropped, 0);
  }
  const at = fx.clock;
  fx.update(0);
  assert.equal(fx.clock, at);
  g.events.emit('game:retry', {});
  assert.equal(fx.clock, 0);
  assert.equal(fx.pen.layer.count, 0);
  console.log(level, fx.stats.peak);
}
assert.deepEqual(errors, []);
