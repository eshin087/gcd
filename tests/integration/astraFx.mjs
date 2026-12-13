// Run directly: node tests/integration/astraFx.mjs
// ADR-astra-fx. Exercise the production hooks, frame split and glyph buffers.
import './shim.mjs';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { Events } from '../../src/core/events.js';
import { runFrame } from '../../src/core/timestep.js';
import { FireField } from '../../src/render/fireField.js';
import { GlyphParticles } from '../../src/render/particles.js';
import { AstraFx } from '../../src/combat/astraFx.js';
import { AscFx } from '../../src/entities/enemies/ascendant/fx.js';
import { PlayerFx } from '../../src/entities/player/fx.js';
import { Player } from '../../src/entities/player/player.js';

const dt = 1 / 60;
const pt = Object.freeze({ x: 1, y: 1.3, z: -1 });
function game(reduced = false, level = 'ash') {
  const g = {
    level: { id: level }, events: new Events(), time: 0, frameDt: dt, settings: { quality: 2 },
    camera: new PerspectiveCamera(32, 16 / 9, 0.1, 200), cameraRig: { distance: 36 },
    pipeline: { height: 720, artCell: { y: 8 } },
    player: {}, dragon: { lockPoint: out => out.copy(pt), position: new Vector3(), phase: 1 },
    world: { life: { on: () => true, steps: { surfaceAt: () => 'ash' } } },
    fx: { add: new GlyphParticles({}, { max: 1000 }), alpha: new GlyphParticles({}, { max: 500, additive: false }) },
  };
  g.dragon.game = g;
  g.camera.position.set(0, 20, 12);
  g.camera.lookAt(0, 0, 0);
  g.camera.updateMatrixWorld();
  g.fx.astra = new AstraFx(g, reduced);
  return g;
}

function advance(g, duration, simulate, scale = 1) {
  g.frameDt = duration;
  let age = 0, last = false;
  runFrame(duration, (step, i, count) => {
    g.time += step * scale;
    age += step;
    last = i === count - 1;
    simulate?.(step, i);
  }, null, {}, false, () => {
    if (last) g.fx.astra.update(age);
    for (const pool of [g.fx.add, g.fx.alpha]) pool.update(age, g.time);
    age = 0;
  });
}

{
  // Last overlapping sample can still land. The floor's chip does not count as a boss hit.
  for (const result of ['miss', 'hit', 'stop', 'shards']) {
    const g = game(), a = { def: { kind: 'light', windup: 0.1, active: 0.1, shards: result === 'shards' }, prevT: 0.2,
      t: 0.21, glint: true, flared: true, wfelt: true };
    const p = {
      game: g, state: 'attack', atk: a, rig: { loadout: { weapon: true } },
      sweep: { sample: () => true, b: pt, pb: new Vector3(), commit() {} },
      _tryHit: () => { a.hit = result === 'hit'; }, _cutWorld: () => { a.wstop = result === 'stop'; },
      slashFx: { update() {}, owns: () => true }, fx: { edgeGlint() {} },
    };
    Player.prototype._combat.call(p);
    Player.prototype._combat.call(p);
    assert.equal(g.fx.astra.stats.events.miss ?? 0, result === 'miss' ? 1 : 0, result);
  }
}

{
  const g = game(), fx = g.fx.astra;
  const playerFx = new PlayerFx(g, {});
  playerFx.block(1, 1.3, -1, 0, 1, false);
  playerFx.parry(2, 1.3, -1, false, 1, 0, 1, { light: false });
  assert.deepEqual(fx.stats.events, { guard: 1, parry: 1 });
  assert.equal(fx.pending[0].x, 2);
  const hit = (overrides = {}) => g.events.emit('player:hitDragon', { damage: 27, kind: 'light', point: pt, ...overrides });
  hit({ bare: true }); hit({ shards: true }); hit({ damage: 0 });
  hit({ damage: 0, guarded: true }); hit(); hit({ kind: 'execute' });
  hit({ heavy: true, combo: 5 });
  hit({ heavy: true, combo: 5, bare: true });
  g.events.emit('dragon:postureBreak');
  assert.deepEqual(fx.stats.events, { guard: 2, parry: 1, hit: 1, finish: 2, break: 1 });
  fx.update(0);
  assert.equal(fx.stats.spawned, 0, 'pause');
  g.events.emit('game:retry');
  advance(g, dt);
  assert.equal(fx.stats.spawned, 0, 'a retry discards pending impacts');
}

for (const reduced of [false, true]) {
  for (const hz of [10, 20, 30, 60, 120]) {
    const g = game(reduced), fx = g.fx.astra, point = { ...pt };
    advance(g, 1 / hz, (_, i) => {
      if (!i) {
        g.events.emit('player:hitDragon', { damage: 1, kind: 'light', point });
        point.x = 100;
      }
    });
    const n = fx.stats.spawned;
    assert.equal(n, reduced || hz <= 25 ? 6 : 12);
    assert.equal(g.fx.add.count, n);
    assert.ok(Math.abs(g.fx.add.iPos.array[0] - pt.x) < 1, 'scratch point copied');
    for (let i = 0; i < hz; i++) advance(g, 1 / hz, null, 0);
    assert.equal(fx.stats.spawned, n, 'no repeat under hit stop');
    assert.equal(g.fx.add.count, 0);
    advance(g, 1 / hz, (_, i) => {
      if (!i) fx.mark('parry', pt);
      for (let j = 0; j < 30; j++) fx.mark('miss', pt);
    });
    assert.ok(fx.stats.peak <= (reduced || hz <= 25 ? 16 : 40));
    assert.ok(fx.stats.dropped > 0);
    assert.ok(g.fx.add.iColor.array[2] > 6, 'parry beats the flood of misses');
    assert.ok(g.fx.add.data.every(Number.isFinite));
  }
}

{
  const g = game(), fx = g.fx.astra;
  g.fx.add.count = 800;
  fx.mark('finish', pt); fx.mark('guard', pt);
  fx.update(dt);
  assert.equal(g.fx.add.count, 812, 'only defence when the pool is busy');
  g.fx.add.count = 899;
  fx.mark('parry', pt);
  fx.update(dt);
  assert.equal(g.fx.add.count, 900, 'leave 10 percent for the base game');
  for (const key of ['liteWorld', 'quality']) {
    const l = game();
    if (key === 'quality') l.settings.quality = 0;
    else l.liteWorld = true;
    l.events.emit('dragon:postureBreak');
    advance(l, dt);
    assert.equal(l.fx.astra.stats.spawned, 6);
    assert.equal(l.fx.alpha.count, 0);
  }
}

{
  const colors = new Set();
  for (const surface of ['stone', 'grass', 'leaf', 'ash', 'sand', 'earth', 'obsidian']) {
    const g = game();
    g.world.life.steps.surfaceAt = (x, z) => {
      assert.equal(x, pt.x); assert.equal(z, pt.z);
      return surface;
    };
    g.events.emit('player:slam', pt);
    advance(g, dt);
    const pool = surface === 'obsidian' ? g.fx.add : g.fx.alpha;
    assert.equal(pool.count, 10);
    colors.add(pool.iColor.array.slice(0, 3).join());
  }
  assert.equal(colors.size, 7);
}

{
  const g = game(false, 'ring'), fx = g.fx.astra, d = g.dragon;
  let x = 0;
  d.mode = 'act';
  d.tellPoint = (part, out) => { assert.equal(part, 'fistL'); return out.set(x, 1, 1); };
  d.brain = { act: { t: 0.5, beats: [{ start: 0, impact: 1, def: { part: 'fistL', release: { style: 'blast' } } }] } };
  advance(g, dt);
  x = 3;
  advance(g, dt);
  assert.ok(g.fx.add.iPos.array[9] > 2, 'second gather follows moving hand');
  d.mode = 'react';
  advance(g, dt);
  assert.equal(fx.stats.gathers, 2, 'interrupted cast stops gathering');
  assert.deepEqual(fx.stats.events, {});
  d.mode = 'act';
  d.ki = { shots: { rain: { on: true, act: d.brain.act, t: 0.1, gap: 0.16, i: 1 } } };
  advance(g, dt);
  assert.equal(fx.stats.gathers, 3, 'alternating rain follows its next hand');
  const shot = { ...pt, kind: 'blast', age: dt, radius: 0.5 };
  for (let i = 0; i < 144; i++) fx.shot('wake', shot);
  advance(g, dt);
  assert.ok(fx.stats.peak <= 16 && fx.stats.wakes > 0, 'full spell pool sheds detail');
}

function flight(level, enabled, hz) {
  const g = game(false, level), d = g.dragon, fx = g.fx.astra;
  if (!enabled) delete g.fx.astra;
  const engine = new AscFx(d);
  const o = { kind: 'blast', x: 0, y: 1, z: 0, dx: 1, dz: 0, radius: 0.5, speed: 15, range: 20 };
  const a = engine.throwShot(o);
  const b = engine.throwShot({ ...o, delay: 0.05, z: -1 });
  if (enabled && level === 'ring') assert.equal(fx.stats.events.release, 1, 'hanging shot waits');
  g.world.destructibles = { stop: (_x, _z, end) => end >= 3 };
  const log = [];
  for (let i = 0; i < hz; i++) {
    const save = g.fx.astra;
    // Mirror the optional hook in main.js for the baseline.
    runFrame(1 / hz, (step, n, count) => {
      g.time += step;
      g.fxDt = step;
      g.frameDt = 1 / hz;
      engine.updateShots(step, d);
      log.push([a.x, b.x, a.alive, b.alive, a.phase, b.phase]);
      if (n + 1 === count) save?.update(step);
    });
    g.fx.add.update(1 / hz, g.time);
  }
  assert.ok(!a.alive && !b.alive && a.x < 3.3 && b.x < 3.3, 'cover stops both shots');
  if (enabled && level === 'ring') {
    assert.deepEqual(fx.stats.events, { release: 2, decay: 2 });
    assert.ok(fx.stats.wakes > 0);
  } else assert.equal(fx.stats.spawned, 0);
  return log;
}
for (const hz of [15, 60]) {
  for (const level of ['ring', 'code']) assert.deepEqual(flight(level, true, hz), flight(level, false, hz));
}
// The Sun is ordinarily painted for 1.5 simulation steps. At 30 Hz
// the field ages by two. Check the surviving heat, not just a spawn count.
function headHeat(level, enabled, hz, stopped = false) {
  const g = game(false, level), d = g.dragon;
  if (!enabled) delete g.fx.astra;
  const fire = g.fx.fire = new FireField({});
  let cores = 0;
  fire.spawn = function(o) {
    if (o.heat > 1.5) cores++;
    return FireField.prototype.spawn.call(this, o);
  };
  const engine = new AscFx(d);
  engine.throwShot({ kind: 'blast', x: 0, y: 1, z: 0, dx: 1, dz: 0, radius: 0.5, speed: 15, range: 20 });
  let age = 0;
  runFrame(1 / hz, (step, i, count) => {
    g.visualStep = i === count - 1;
    g.realTime = (g.realTime ?? 0) + step;
    const move = stopped ? 0 : step;
    g.time += move;
    g.fxDt = stopped ? 0.6 * step : step;
    age += g.fxDt;
    if (enabled) g.fx.astra.worldFxDt = age;
    engine.updateShots(move, d);
    assert.equal(engine._frame(), 1.5 * g.fxDt, 'the standard cue clock is intact');
  }, null, {}, false, () => {
    fire.update(age);
    age = 0;
  });
  if (enabled && level === 'ring') assert.equal(cores, 1, 'one hot centre per displayed frame');
  let heat = 0;
  for (let i = 0; i < fire.count; i++) heat = Math.max(heat, fire.iData.array[3 * i + 1]);
  return heat;
}
for (const hz of [10, 15, 20, 30, 60]) {
  assert.ok(headHeat('ring', true, hz) > 1.5, 'live core at ' + hz + ' Hz');
  assert.ok(headHeat('ring', true, hz, true) > 1.5, 'live core through hit stop at ' + hz + ' Hz');
  assert.equal(headHeat('code', true, hz), headHeat('code', false, hz), 'inherited shot preserved');
}
{
  // Several suns at once must shed decoration first. Use the real field and
  // require every shot's hot centre to survive the update, in both modes.
  for (const reduced of [false, true]) {
    const g = game(reduced, 'ring'), d = g.dragon;
    const fire = g.fx.fire = new FireField({});
    const engine = new AscFx(d);
    g.visualStep = true;
    g.fxDt = dt;
    g.time = dt;
    const n = 24;
    for (let i = 0; i < n; i++) {
      engine.throwShot({ kind: 'blast', x: 0, y: 1, z: i / 4, dx: 1, dz: 0, speed: 15, range: 20 });
    }
    // A busy field at the start of a frame, as when the previous
    // frame's artwork hasn't been retired yet.
    fire.count = Math.ceil(fire.max * 0.55);
    engine.updateShots(dt, d);
    assert.ok(fire.count < fire.max * 0.85, 'leave headroom for the next warning');
    fire.update(dt);
    let cores = 0;
    for (let i = 0; i < fire.count; i++) if (fire.iData.array[3 * i + 1] > 1.5) cores++;
    assert.equal(cores, n);
  }
}
console.log('astraFx: confirmed outcomes, surfaces, defence reserve, split steps, hit stop, interruption, cover and shot parity passed');
