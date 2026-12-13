// Standalone seeded check with the live player, Lab, Training and flow.
// Run from the repository root with node tests/integration/reverseGripReset.mjs
import path from 'node:path';
import assert from 'node:assert/strict';
import { makeHarness } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/?level=ash&dbMoves=rgrip');
const H = await makeHarness(path.resolve(process.argv[2] ?? '.'), { seed: 633 });
const { DIM } = await H.imp('src/entities/player/model.js');
const { setDbMoves } = await H.imp('src/entities/player/deathblow.js');
const { Vector3, Quaternion } = H.THREE;
setDbMoves('rgrip');

function run(mode) {
  const h = H.build('ash'), { game: g } = h;
  const { player: p, lab, flow } = g, { training } = lab;
  const { anim, rig, sweep } = p;
  const tick = () => h.tick(1 / 60);
  function waitFor(label, ready, count = 560) {
    for (let i = 0; i < count; i++) {
      if (ready()) return;
      tick();
    }
    assert.fail(mode + ' did not reach ' + label);
  }
  function mounted(label) {
    assert.equal(anim.revToss, null, label + ' retained the toss');
    assert.equal(anim.revHold, null, label + ' retained the hold');
    assert.equal(anim.bladeRev, 0);
    assert.equal(anim._tossOn, false);
    assert.equal(anim._revOn, false);
    assert(rig.blade.position.length() < 1e-7);
    assert(rig.blade.quaternion.angleTo(new Quaternion()) < 1e-6);
    if (sweep.valid) {
      const tip = new Vector3(0, 0, DIM.bladeTip).applyMatrix4(rig.sword.matrixWorld);
      assert(sweep.point(1, new Vector3()).distanceTo(tip) < 1e-5, label + ' missed the mounted tip');
    }
  }

  h.allowHitstop = true;
  flow.debug.toState('boss');
  g.dragon.debug.setAI(false);
  assert(training.run('deathblow7'));
  waitFor('flight', () => anim.revToss > .45 && anim.revToss < .65);
  assert.equal(p.db.phase, 'combo');
  assert(anim._tossOn && rig.blade.position.length() > .1);
  if (mode === 'caught' || mode === 'complete') {
    waitFor('catch', () => anim.bladeRev === 1 && !anim._tossOn);
    assert.equal(anim.revHold, 1);
    assert(rig.blade.quaternion.angleTo(new Quaternion()) > 3);
  }
  if (mode === 'complete') {
    waitFor('normal finish', () => !p.db.phase && p.state === 'idle');
    mounted(mode);
    return;
  }
  if (mode === 'practice') {
    assert(training.run('perfectParry'));
    waitFor('following parry', () => p.state === 'parry');
    assert(sweep.valid);
    mounted(mode);
    return;
  }
  if (mode === 'direct') {
    p.respawn();
  } else {
    if (mode === 'paused') flow.pause(true);
    lab._resetFight();
    assert.equal(g.state, 'explore');
  }
  assert.equal(p.db.phase, '');
  mounted(mode);
  tick();
  assert(sweep.valid);
  mounted(mode + ' next draw');
  if (mode === 'lab') {
    training.stop();
    const d = g.dragon;
    flow.debug.toState('boss');
    d.debug.setAI(false);
    h.run(20 / 60);
    p.debug.teleport(0, 1.05);
    p.yaw = Math.PI;
    d.position.set(0, 0, -1.05);
    g.cameraRig.snap(p.position);
    for (let i = 0; i < 71; i++) {
      g.mouseGround.set(d.position.x, 0, d.position.z);
      tick();
    }
    const initial = d.posture;
    h.input.hold('@attack');
    tick();
    h.input.release('@attack');
    waitFor('guarded hit after reset', () => d.posture > initial, 40);
  }
  p.respawn();
  mounted(mode + ' ordinary respawn');
}

for (const mode of ['complete','direct','lab','paused','caught','practice']) run(mode);
assert.deepEqual(H.errors, []);
console.log('Reverse grip completion, reset and next parry passed');
