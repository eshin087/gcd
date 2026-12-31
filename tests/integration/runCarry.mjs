// Exercise the default rendered sword carry, including a second draw of
// the same tick. The simulation alone cannot see these transforms.
// node tests/integration/runCarry.mjs .
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const { DIM } = await imp('src/entities/player/heroDims.js');
const { RUN_SWING, RUN_SWING_ID } = await imp('src/entities/player/tripoPose.js');
assert.equal(RUN_SWING_ID, 'd', 'Run 03 must work without a preview switch');

function exercise(sprint, locked, exit, stride = 1) {
  const G = build('ash'), { game, input } = G, p = game.player, d = game.dragon, r = p.rig;
  new THREE.Scene().add(game.fx.add.mesh);
  const view = (game.heroMotion = new HeroMotion(game));
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  d.position.set(0, 0, -14);
  p.debug.teleport(0, 4);
  p.yaw = Math.PI;
  G.run(0.55);
  assert.equal(p.anim.tripoClip.sw, RUN_SWING.d);
  if (locked) assert(p.takeLock());
  input.axis = { x: 0, y: 1 };
  if (sprint) input.hold('ShiftLeft');
  const watched = [r.spine, r.arms.R.upper, r.arms.R.fore, r.sword, r.sword.userData.swordGlove];
  const matrices = () => watched.flatMap(o => [o.matrixAutoUpdate, ...o.matrix.elements, ...o.matrixWorld.elements]);
  const simulation = () => [...matrices(), ...p.sweep.b.toArray(), ...p.sweep.pb.toArray(), p.anim.tripoClip.u];
  function draw() {
    const source = simulation();
    try {
      view.present();
      const actor = r.root.matrixWorld.clone().invert();
      const tip = new THREE.Vector3(0, 0, DIM.drawnTip).applyMatrix4((r.blade || r.sword).matrixWorld).applyMatrix4(actor);
      return tip;
    } finally {
      view.restore();
      assert.deepEqual(simulation(), source, 'A presentation frame changed the simulated rig or hit path');
    }
  }
  let last, peak = 0, range = 0, first, transition = 0;
  for (let f = -72; f < 24; f += stride) {
    if (!f) exit.press(input);
    for (let i = 0; i < stride; i++) {
      game.mouseGround.copy(d.position);
      G.tick(DT);
    }
    r.root.updateMatrixWorld(true);
    const tip = draw();
    if (f >= -stride && f <= 10) assert(tip.distanceTo(draw()) < 1e-6, 'A second camera advanced the tip');
    if (f >= -36 && f < 0) {
      assert.equal(p.state, sprint ? 'sprint' : 'run');
      peak = Math.max(peak, last.distanceTo(tip));
      first ??= tip;
      range = Math.max(range, first.distanceTo(tip));
    }
    if (f === 0) assert.equal(p.state, exit.state);
    if (f >= 0 && f < 12) transition = Math.max(transition, last.distanceTo(tip));
    last = tip;
  }
  const label = [sprint ? 'sprint' : 'run', locked ? 'locked' : 'free', 60 / stride, exit.state].join(' ');
  assert(peak < stride * (sprint ? 0.16 : 0.12), label + ' tip jumped ' + peak);
  assert(range > 0.32, label + ' sword lost its swing');
  assert(transition < stride * exit.max, label + ' exit jumped ' + transition);
  console.log('ok', label);
}

const stop = { state: 'idle', max: 0.24, press(i) { i.axis = { x: 0, y: 0 }; } };
const step = { state: 'roll', max: 0.36, press(i) { stop.press(i); i.tap('Space'); } };
const guard = { state: 'block', max: 0.53, press(i) { i.press(1); } };
exercise(false, false, stop);
exercise(true, false, step);
exercise(true, true, guard);
exercise(true, false, step, 2);
exercise(true, true, guard, 2);

// Use an off-axis camera. A lift parallel to the camera axis would
// displace the outer letters by several cells here. The envelope marks
// a neighbouring cell, whose centre can be 1.5 cells away in each axis.
{
  const G = build('ash'), { game, input } = G, p = game.player, rig = p.rig;
  new THREE.Scene().add(game.fx.add.mesh);
  const view = (game.heroMotion = new HeroMotion(game));
  Object.assign(game.pipeline, { width: 1280, height: 720, heroCell: { x: 4, y: 4 } });
  G.run(0.2);
  game.flow.debug.toState('boss');
  game.dragon.debug.setAI(false);
  game.dragon.position.set(0, 0, -14);
  p.debug.teleport(0, 4);
  p.yaw = Math.PI;
  G.run(0.55);
  input.axis = { x: 0, y: 1 };
  input.hold('ShiftLeft');
  let compared = 0, displaced = 0;
  const { camera } = game;
  const screen = (v) => {
    v.project(camera);
    return [(1 + v.x) * 160, (1 + v.y) * 90];
  };
  for (let f = 0; f < 60; ++f) {
    game.mouseGround.copy(game.dragon.position);
    G.tick(DT);
    if (f < 24) continue;
    assert.equal(p.state, 'sprint');
    rig.root.updateMatrixWorld(true);
    const m = p.mystic, lb = m.lb, attrs = [lb.iPos, lb.iData, lb.iColor];
    const source = () => [m.t, m.acc, lb.n, lb.np, lb.p.slice(), ...attrs.map(a => a.array.slice())];
    const before = source();
    const contact = f === 56;
    game.duelContact = { active: contact, kind: 'ward' };
    const draw = () => {
      view.deferBlade = f % 2 === 0;
      try {
        view.present();
        if (view.deferBlade) {
          // Motion Lab installs its camera after posing the actor.
          camera.position.copy(p.position).add(new THREE.Vector3(3.2, 1.6, 1));
          camera.lookAt(p.position.x, 1, p.position.z);
          camera.updateMatrixWorld();
          view.projectBlade();
        }
        assert(view.effects.flame.active, 'The flame missed a draw or a contact frame');
        const { coreMarks, coreCells, beforeCoreCells, marks } = view.effects.stats;
        assert(coreCells <= Math.SQRT2 * 1.5 + 1e-5, 'The flame moved away from the posed edge');
        if (coreMarks && beforeCoreCells > 4) displaced++;
        if (coreMarks) compared++;
        const draw = (rig.blade || rig.sword).matrixWorld;
        const [ax, ay] = screen(new THREE.Vector3(0, 0, DIM.forte).applyMatrix4(draw));
        const [bx, by] = screen(new THREE.Vector3(0, 0, DIM.drawnTip).applyMatrix4(draw));
        // At tier zero, a one-cell tongue can also climb two cells
        // above its neighbour. Released particles come after 'marks'.
        for (let i = 0; i < marks; ++i) {
          const [x, y] = screen(new THREE.Vector3().fromArray(lb.iPos.array, i * 3));
          const dx = bx - ax, dy = by - ay;
          const u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          // Check the actual buffers, independently of the effects counters.
          assert(Math.abs(x - Math.floor(x) - 0.5) < 0.001 && Math.abs(y - Math.floor(y) - 0.5) < 0.001,
            'Depth bias pulled the letter away from its cell centre');
          const distance = Math.hypot(x - ax - u * dx, y - ay - u * dy);
          assert(distance <= Math.hypot(1.5, 4.5) + 1e-4, 'Detached tongue in the submitted batch ' + distance);
        }
        return lb.iPos.array.slice(0, lb.n * 3);
      } finally {
        view.restore();
        assert.deepEqual(source(), before, 'A draw changed the live flame particles or clock');
      }
    };
    const first = draw();
    assert.deepEqual(draw(), first, 'A repaint resampled the flame');
  }
  assert(compared >= 30 && displaced >= 10, 'The test missed the visible flame offset');
  console.log('ok carried flame, close camera, impact, release and redraw');
}
// A held sprint heavy used to lift the sword overhead, then turn it
// back through 130 degrees at the hold threshold. Compare the displayed
// blade and scanned soles on both lead feet without advancing combat.
function heavyEntry(variant, sprint, lead, hold, stride) {
  const G = build('ash'), { game, input } = G, p = game.player, d = game.dragon, r = p.rig;
  new THREE.Scene().add(game.fx.add.mesh);
  const view = (game.heroMotion = new HeroMotion(game));
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  d.position.set(0, 0, -14);
  p.debug.teleport(0, 8);
  p.yaw = Math.PI;
  G.run(0.55);
  p.anim.tripoClip.sw = RUN_SWING[variant];
  input.axis = { x: 0, y: 1 };
  if (sprint) input.hold('ShiftLeft');
  const trace = [], states = new Set();
  function pose() {
    view.present();
    try {
      const axis = new THREE.Vector3(0, 0, 1).transformDirection((r.blade || r.sword).matrixWorld);
      const head = new THREE.Vector3().setFromMatrixPosition(r.head.matrixWorld);
      const boots = view.pose.feet.map(({ foot, left }) => {
        const e = foot.node.matrixWorld.elements, sole = p.anim.tripoFeet.soles[left ? 1 : 0];
        let bottom = Infinity;
        for (let k = 0; k < sole.length; k += 3)
          bottom = Math.min(bottom, e[1] * sole[k] + e[5] * sole[k + 1] + e[9] * sole[k + 2] + e[13]);
        return { bottom, at: new THREE.Vector3().setFromMatrixPosition(foot.node.matrixWorld) };
      });
      return { axis, head, boots };
    } finally {
      view.restore();
    }
  }
  let previous;
  for (let f = -lead; f < 52; f++) {
    if (f === 0) input.press(2);
    if (f === 3) input.release('ShiftLeft');
    if (f === hold) input.up(2);
    game.mouseGround.copy(d.position);
    G.tick(DT);
    if (f < 0 && f + stride === 0) assert.equal(p.state, sprint ? 'sprint' : 'run');
    trace.push([p.state, p.position.toArray(), p.sweep.b.toArray(), p.sweep.pb.toArray(), p.atk?.t, p.hb.t, d.hp]);
    if (f % stride) continue;
    states.add(p.state);
    r.root.updateMatrixWorld(true);
    const frame = pose();
    if (variant === 'd' && f >= 0 && f <= Math.min(hold + 5, 22)) {
      if (f === 0 || f === 18) assert.deepEqual(pose(), frame, 'A repaint moved the charge');
      if (hold > 18) {
        assert(frame.axis.angleTo(previous.axis) < 0.235 * stride, 'Blade snapped into charge');
        assert(frame.head.distanceTo(previous.head) < 0.15 * stride, 'Torso popped out of the stride');
        if (f >= 3) assert(Math.min(...frame.boots.map(b => b.bottom)) < 0.016, 'Both feet left the floor');
      } else if (hold === 2 && f <= 5) {
        assert(Math.min(...frame.boots.map(b => b.bottom)) < 0.03, 'Tap lifted both boots before the swing');
      }
      for (const [j, boot] of frame.boots.entries())
        assert(boot.at.distanceTo(previous.boots[j].at) < 0.24 * stride, 'Boot snapped on entry or release');
    }
    previous = frame;
  }
  assert(states.has('attack'));
  assert.equal(states.has('charge'), hold > 18);
  assert.equal(states.has('heavy'), hold > 18);
  return trace;
}
for (const run of [
  [false, 29, 32, 1], [true, 34, 30, 1], [true, 48, 32, 2],
  [true, 47, 17, 1], [true, 41, 2, 1], [true, 95, 2, 1], [true, 34, 2, 1],
]) {
  assert.deepEqual(heavyEntry(RUN_SWING_ID, ...run), heavyEntry('b', ...run), 'The carry or charge changed gameplay');
  console.log('ok heavy entry', ...run);
}
assert.deepEqual(errors, []);
