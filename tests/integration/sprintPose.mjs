// ADR-sprint-pose. Exercise the actual Tripo draw path. Ordinary move
// checks sample the simulation, where the original sprint never went away.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const { quickActive } = await imp('src/entities/player/combos.js');
const { RUN_SWING } = await imp('src/entities/player/tripoPose.js');
assert(quickActive(), 'The default sprint must leave Quick enabled');

function stage(zone, locked, previous = false) {
  const G = build('ash'), { game, input } = G, p = game.player, d = game.dragon;
  const rig = p.rig;
  new THREE.Scene().add(game.fx.add.mesh);
  const view = (game.heroMotion = new HeroMotion(game));
  G.run(0.2);
  if (previous) p.anim.tripoClip.sw = RUN_SWING.b;
  game.flow.debug.toState(zone);
  d.debug.setAI(false);
  p.debug.god = true;
  d.position.set(0, 0, -14);
  p.debug.teleport(0, zone === 'explore' ? 27 : 4);
  p.yaw = Math.PI;
  G.run(0.5); // Let the scene hand control back to the player.
  if (locked) assert(p.takeLock());
  const arms = [rig.pelvis, rig.chest, rig.head, rig.sword, ...['L', 'R'].flatMap(s => [rig.arms[s].upper, rig.arms[s].fore])];
  const legs = ['L', 'R'].flatMap(s => [rig.legs[s].thigh, rig.legs[s].shin, rig.legs[s].foot]);
  const matrices = nodes => nodes.map(n => n.matrixWorld.elements.slice());
  const original = [rig.pelvis, rig.chest, rig.head, rig.arms.L.upper, rig.arms.L.fore];
  const local = () => original.map(n => n.matrix.elements.slice());
  function tick(dt = DT) {
    game.mouseGround.copy(d.position);
    G.tick(dt);
    assert.equal(game.state, zone);
    assert.equal(p.lockOn, locked);
    rig.root.updateMatrixWorld(true);
  }
  function draw({ repeat = false, catchUp = false, sprint = false } = {}) {
    const upper = matrices(arms), lower = matrices(legs), native = local(), torso = matrices(original);
    if (catchUp) view.advance();
    let step, corrected, carried;
    for (let n = 0; n <= Number(repeat); n++) {
      try {
        view.present();
        if (sprint) {
          assert.equal(p.state, 'sprint');
          assert.equal(view.action.take, '', 'An uncommitted sprint played an attack');
          // The carried arm refreshes the skin even on a plain stride.
          // Measure the legs themselves to detect a corrected step.
          corrected = !isDeepStrictEqual(matrices(legs), lower);
          carried = !!view.pose.carry?.active;
          if (carried) {
            assert(!previous);
            assert.deepEqual(local(), native, 'The carry replaced the native torso or free arm');
            if (!view.pose.carry.adjusted) assert.deepEqual(matrices(original), torso);
          } else {
            assert.deepEqual(matrices(arms), upper, 'The draw replaced the native torso or sword');
          }
          if (!view.meta.applied) assert(!corrected);
        }
        const m = rig.root.matrixWorld.clone().invert();
        const feet = ['L', 'R'].map(s => {
          const leg = rig.legs[s];
          const [hip, knee, ankle] = [leg.thigh, leg.shin, leg.foot].map(node =>
            new THREE.Vector3().setFromMatrixPosition(node.matrixWorld).applyMatrix4(m));
          assert(Math.abs(hip.distanceTo(knee) - leg.shin.position.length()) < 1e-5);
          assert(Math.abs(knee.distanceTo(ankle) - leg.foot.position.length()) < 1e-5);
          return ankle;
        });
        if (step) assert.deepEqual(feet, step, 'Redrawing advanced the stride');
        step = feet;
      } finally {
        view.restore();
      }
      rig.root.updateMatrixWorld(true);
      assert.deepEqual(matrices(arms), upper);
      assert.deepEqual(matrices(legs), lower);
    }
    return { feet: step, corrected, carried };
  }
  return { p, input, view, tick, draw };
}

// Aim stays on the target. The sprint travels in every compass direction,
// including a turn away from the target and both backward diagonals.
for (const [zone, locked, previous] of [['explore', false], ['boss', false], ['boss', true], ['boss', true, true]]) {
  const { input, p, tick, draw } = stage(zone, locked, previous);
  input.hold('ShiftLeft');
  for (let i = 0; i < 8; i++) {
    const t = i * Math.PI / 4;
    input.axis = { x: Math.sin(t), y: Math.cos(t) };
    let settled;
    for (let f = 0; f < 32; f++) {
      tick();
      settled = draw({ sprint: true, repeat: f === 16, catchUp: f % 4 === 0 });
    }
    assert(Math.cos(p.yaw - Math.atan2(input.axis.x, -input.axis.y)) > 0.99);
    assert(!settled.corrected, 'The native stride must settle without a correction');
    assert.equal(settled.carried, !previous);
  }
  input.release('ShiftLeft');
  tick();
  draw();
  assert.equal(p.state, 'run');
  input.axis = { x: 0, y: 0 };
  tick();
  draw();
  assert.equal(p.state, 'idle');
}

// Reproduce the abrupt foot change on a locked backstep. Repaint the
// corrected frame and check both the presented step and the restored rig.
for (const side of [-1, 1]) {
  const { p, input, tick, draw } = stage('boss', true);
  let previous, eased = false;
  for (let i = -60; i < 24; i++) {
    if (i === -22) input.axis = { x: side * Math.SQRT1_2, y: -Math.SQRT1_2 };
    if (i === 0) input.hold('ShiftLeft');
    tick();
    const { feet: next, corrected } = draw({ sprint: i >= 0, repeat: i === 4, catchUp: i === 4 });
    if (i > 0 && corrected) eased = true;
    if (i > 0) for (const [j, foot] of next.entries()) {
      assert(foot.distanceTo(previous[j]) < 0.23, 'Boot jumped across a turn');
    }
    previous = next;
  }
  // (`?lockRun=`: the run he leaves plants its own feet, so there may be nothing left to correct)
  assert(eased || p.anim.lockRun, 'The locked reversal never exercised the step correction');
}

for (const [button, take, frames] of [[0, 'RL', 38], [2, 'RH', 95], ['Space', 'Roll', 47]]) {
  const { p, input, tick, draw, view } = stage('boss', false);
  let previous;
  input.axis = { x: 0, y: 1 };
  for (let i = -22; i < frames; i++) {
    if (i === 0) input.hold('ShiftLeft');
    tick();
    previous = draw({ sprint: i >= 0 }).feet;
  }
  if (button === 'Space') input.tap(button);
  else input.click(button);
  for (let i = 0; i < 10; i++) {
    tick();
    const next = draw().feet;
    if (take === 'RH' && i < 7) {
      assert(next[1].distanceTo(previous[1]) < 0.23, 'Trailing boot snapped into the heavy');
    }
    previous = next;
    assert.equal(p.state, take === 'Roll' ? 'roll' : 'attack');
    assert.equal(view.action.take, take);
    assert.equal(view.action.status, take === 'Roll' ? 'roll' : 'strike');
    assert(view.meta.applied);
  }
}
assert.deepEqual(errors, []);
console.log('Original sprint · 8 directions in 3 contexts, both pivots, two strikes and a roll.');
