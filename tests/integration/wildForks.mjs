// ADR-wild-forks. Exercise the browser defaults, including the actual
// draw-time actor graph, blade path and GPU buffers. No recording fixtures.
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const { LIGHT, HEAVY, heavyAfter } = await imp('src/entities/player/combat.js');
const { setCombo, quickActive } = await imp('src/entities/player/combos.js');
assert(quickActive());
const starts = [10.8, 10.7, 10, 10.6, 20.6];
for (const [i, def] of LIGHT.entries()) {
  assert(Math.abs(def.windup * 60 - starts[i]) < 1e-8);
  assert.equal(heavyAfter(def), HEAVY[0]);
}
setCombo('a', false);
assert(!quickActive());
assert.equal(heavyAfter(LIGHT[1]), HEAVY[2]);
setCombo('a');
assert(quickActive());

// A one-plane zigzag disappears in profile. Project the actual main
// channels onto 180 transverse axes, omitting every secondary twig.
function checkThrust(trail) {
  const { line, start, air, ring } = trail;
  assert(Math.abs(line.length() - 1) < 1e-6);
  const { position, brush } = air.geo.attributes;
  const points = [];
  for (let i = 0; i < air.i; i += 2) {
    const v = new THREE.Vector3().fromBufferAttribute(position, i).sub(start);
    const z = v.dot(line);
    assert(z >= -1e-4 && z < ring[0].d, 'Stay inside the measured thrust');
    v.addScaledVector(line, -z);
    assert(v.dot(air.normalBolt) > 0.18, 'Bolt wound around the blade');
    if (brush.getZ(i) === 2) points.push([v.dot(air.normalBolt), v.dot(air.inPlane)]);
  }
  assert(points.length >= 3);
  for (let i = 0; i < 180; i++) {
    const a = (i * Math.PI) / 180;
    const heights = points.map(([x, y]) => x * Math.cos(a) + y * Math.sin(a));
    assert(Math.max(...heights) - Math.min(...heights) > 0.04, 'Main channel flattened in profile');
  }
}

const events = [
  ['HH', 2, [0, 33], 2, 136],
  ['CC', 2, [0, 105], 80, 269],
  ['LLLLL', 0, [0, 27, 54, 80, 107], 2, 232],
];
function replay(draw) {
  const G = build('ash'),
    { game: g, input } = G,
    p = g.player,
    d = g.dragon;
  // The headless harness has no render pipeline. Supply its particle scene.
  new THREE.Scene().add(g.fx.add.mesh);
  const view = draw ? (g.heroMotion = new HeroMotion(g)) : null;
  const trace = [],
    effects = new Set();
  G.run(0.2);
  g.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  d.position.set(0, 0, -14);
  p.debug.teleport(0, 0);
  p.yaw = Math.PI;

  function tick() {
    d.position.set(0, 0, -14);
    g.mouseGround.set(p.position.x, 0, p.position.z - 60);
    G.tick(DT);
    const r = p.rig;
    r.root.updateMatrixWorld(true);
    if (view) {
      const sword = r.sword.matrixWorld.clone(),
        old = g.fx.add.geometry.instanceCount;
      const trail = view.trail;
      try {
        view.present();
        assert(view.meta.applied, 'Rejected the production rig');
        if (trail.air.mesh.visible) {
          assert.equal(view.action.status, 'strike');
          assert(p.atk && !p.atk.pending);
          assert(trail.travel >= -0.0001 && trail.travel <= p.atk.def.active * 60 + 0.0001);
          assert(trail.stat.gap >= 0.16 && trail.stat.bands > 0);
          assert.equal(trail.air.geo.drawRange.count, trail.stat.bands * 6);
          const token = view.action.take;
          effects.add(token);
          const thrust = token === 'H' || token === 'C';
          assert.equal(trail.poke, thrust);
          if (thrust) checkThrust(trail);
        }
      } finally {
        view.restore();
      }
      r.root.updateMatrixWorld(true);
      assert.deepEqual(r.sword.matrixWorld.elements, sword.elements);
      assert.equal(trail.air.mesh.parent, null);
      assert.equal(g.fx.add.geometry.instanceCount, old);
    }
    trace.push([p.state, p.atk?.def?.name, p.atk?.t, p.hp, d.hp, ...p.position, ...r.sword.matrixWorld.elements]);
  }
  for (let i = 0; i < 40; i++) tick();
  for (const [name, button, taps, hold, count] of events) {
    effects.clear();
    for (let i = 0; i < count; i++) {
      if (taps.includes(i)) input.press(button);
      if (taps.includes(i - hold)) input.up(button);
      tick();
    }
    if (draw)
      assert.deepEqual(
        [...effects],
        taps.map((_, i) => name.slice(0, i + 1)),
        name
      );
  }
  return trace;
}
const baseline = replay(false),
  drawn = replay(true);
assert.deepEqual(drawn, baseline);
assert.deepEqual(errors, []);
console.log(
  'Quick combat and pose restoration match across',
  drawn.length,
  'ticks. Both Wild Forks thrusts retain their profile.'
);
