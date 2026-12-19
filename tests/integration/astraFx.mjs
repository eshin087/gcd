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
import { ASH_KIT, AshDisciple } from '../../src/entities/enemies/ashDisciple/disciple.js';
import { DuelFx, K_STEEL, TELL_GLINT } from '../../src/entities/enemies/duelist/fx.js';
import { perPhase } from '../../src/entities/enemies/duelist/realise.js';
import { FIRE_SEEN } from '../../src/render/firePalettes.js';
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

// Ash Crescent uses the real release gate, flight and fire buffers. A paired
// world step at 30 Hz used to retire both the steel bow and its white cross
// before the renderer saw either. A spawn count alone misses that regression.
function crescent(mode, { rates, distance = 10, cover, phase = 1, attack = 'ashCrescent', level = 'ash',
  headless, beat = ASH_KIT.MOVES.ashCrescent.beats[0], lane = 0, gap = false, pressure = 0 }) {
  const g = game(mode === 'low', level), d = g.dragon;
  if (!mode) delete g.fx.astra;
  g.realTime = 0;
  const angle = lane * beat.release.spread;
  g.player.position = new Vector3(distance * Math.cos(angle), 0, -distance * Math.sin(angle));
  if (!headless) Object.assign(g.pipeline, { width: 1280, artCell: { x: 5, y: 8 } });
  g.camera.position.set(8, 27, 22);
  g.camera.lookAt(8, 0, 0);
  g.camera.updateMatrixWorld();
  const fire = g.fx.fire = new FireField({});
  const fx = d.fx = new DuelFx(d);
  const events = [], samples = [];
  let frame = 0, pending = 0, first = -1, flash = -1, hit = -1;
  Object.assign(d, {
    phase, kit: ASH_KIT, T: ASH_KIT.TUNING, yaw: Math.PI / 2,
    emit(name, e) {
      if (name === 'combat:flash') flash = frame;
      events.push([g.time, name, e]);
    },
    hitPlayer(e) {
      hit = frame;
      events.push([g.time, 'contact', e]);
      return 'hit';
    },
  });
  if (cover) g.world.destructibles = { stop: (x, z, end) => x < cover && end >= cover };
  const preview = mode && level === 'ash' && !!ASH_KIT.MOVES[attack];
  fire.spawn = function(o) {
    if (o.oneFrame) assert.ok(preview && g.visualStep, 'only the selected final step can stamp an edge or glint');
    const index = FireField.prototype.spawn.call(this, o);
    if (!pressure || o.oneFrame) assert.ok(index >= 0, 'shot samples fit in the fire pool');
    return index;
  };
  AshDisciple.prototype.onRelease.call(d, { def: beat }, null, { name: attack });
  if (distance < 5) assert.ok(!fx.crescentsAlive, 'too close to warn, no launch');
  else assert.equal(fx.crescents.filter(c => c.alive).length, perPhase(beat.release.count, phase));
  const aimed = fx.crescents.find(c => c.alive && Math.abs(c.dz + Math.sin(angle)) < 1e-6);
  for (; g.realTime < 1.2; frame++) {
    // Occupy the field with faint smoke each frame, including the warning.
    for (let i = fire.count; i < pressure; i++) fire.spawn({ kind: 'smoke', heat: 0.001, life: 0.5 });
    runFrame(1 / rates[frame % rates.length], (step, i, n) => {
      g.visualStep = i === n - 1;
      g.realTime += step;
      g.time += step;
      g.fxDt = step;
      pending += step;
      fx.update(step, d);
      samples.push(fx.crescents.filter(c => c.alive).map(c => [c.x, c.z, c.flashed, c.done]));
    }, null, {}, false, () => {
      fire.update(pending);
      pending = 0;
    });
    let edge = false, cells = 0, heart = 0;
    const rows = fire.iData.array, xyz = fire.iPos.array;
    for (let i = 0; i < fire.count * 3; i += 3) {
      // A neighboring blade or a fizzle fragment cannot stand in for the aimed lane.
      if (rows[i + 2] === K_STEEL && rows[i + 1] > 0.75 &&
          (!aimed || Math.hypot(xyz[i] - aimed.x, xyz[i + 2] - aimed.z) < 1)) edge = true;
      if (rows[i + 2] === K_STEEL + FIRE_SEEN) {
        cells++;
        heart = Math.max(heart, rows[i + 1]);
      }
    }
    if (preview) {
      assert.equal(edge, fx.crescentsAlive, 'a live edge at the final sample only');
      assert.equal(cells > 0, fx.glints.some(q => q.alive), 'no gap or stale glint');
      if (cells && first < 0) {
        first = frame;
        const style = TELL_GLINT[beat.tell];
        const rays = 2 * (style.w + style.h) + 4 * style.diag;
        assert.equal(cells, 1 + rays + (style.ring ? 26 : 0), 'full projectile glint on its first frame');
        assert.equal(heart, Math.fround(style.heart));
      }
    }
  }
  if (preview) assert.equal(first, flash, 'first glint and warning share the display frame');
  if (gap) {
    assert.equal(flash, -1, 'standing between the two lanes gives no cue');
    assert.equal(hit, -1);
  } else if (distance < 5 || cover) assert.equal(hit, -1, 'no hit through cover or from a suppressed launch');
  else {
    assert.ok(flash >= 0 && hit > flash, 'the warning leads a contact');
    assert.ok(aimed && aimed.flashed >= 0 && aimed.done, 'the aimed projectile warned and made contact');
    assert.equal(events.filter(e => e[1] === 'combat:flash').length, 1, 'only the aimed lane warns');
  }
  return { events, samples };
}

function compareCrescent(opt) {
  const baseline = crescent(null, opt);
  for (const mode of ['on', 'low']) assert.deepEqual(crescent(mode, opt), baseline);
}

// Aim down each lane in turn, including the two off-center shots, the
// strings' slower thrown finishers and Storm of Ash's final blue star.
const mixed = [15, 65, 20, 30, 144, 52, 100];
for (const [attack, phase] of [['emberFan', 2], ['qiStorm', 3], ['chaseRain', 2], ['partingWind', 1]]) {
  for (const beat of ASH_KIT.MOVES[attack].beats) {
    if (!beat.release) continue;
    const count = perPhase(beat.release.count, phase);
    for (let i = 0; i < count; i++) {
      const lane = i - (count - 1) / 2;
      for (const rates of [[30], mixed]) compareCrescent({ rates, attack, phase, beat, lane });
    }
    if (count === 2) compareCrescent({ rates: [30], attack, phase, beat, gap: true });
  }
}

for (const opt of [
  { rates: [30], distance: 4 }, { rates: [30], distance: 6 }, { rates: [30], distance: 16 },
  { rates: [30], phase: 2 }, { rates: [30], cover: 2 }, { rates: [30], cover: 6 },
  { rates: [30], phase: 2, pressure: 5700 },
  { rates: mixed, attack: 'qiStorm', phase: 3, beat: ASH_KIT.MOVES.qiStorm.beats.at(-1), pressure: 6000 },
  { rates: [30], headless: true }, { rates: [30], attack: 'paperBlades' }, { rates: [30], level: 'code' },
  { rates: mixed }, ...[10, 15, 20, 24, 30, 60, 120, 240].map(hz => ({ rates: [hz] })),
]) compareCrescent(opt);

{
  // An ordinary spawn never borrows. A priority mark may replace a faint
  // tail, leaving live cues and warming or bright fire alone.
  const f = new FireField({}, { max: 6 });
  const mark = { oneFrame: true, priority: true, kind: K_STEEL, x: 8, heat: 2 };
  f.spawn({ kind: K_STEEL + FIRE_SEEN, heat: 0.001 });
  f.spawn({ kind: 'void', heat: 0.001 });
  f.spawn({ kind: 'steel', heat: 0.001 });
  f.spawn({ heat: 0.001, heatEnd: 1 });
  f.spawn({ heat: 1 });
  f.spawn({ kind: 'smoke', heat: 0.5, heatEnd: 0, life: 1 });
  assert.equal(f.spawn(mark), -1);
  f.update(0.98);
  assert.equal(f.spawn({ ...mark, priority: false }), -1);
  assert.equal(f.spawn({ ...mark, oneFrame: false }), -1);
  assert.equal(f.spawn(mark), 5);
  assert.equal(f.spawn(mark), -1);
  f.update(0.01);
  f.update(0);
  assert.equal(f.count, 6);
  assert.equal(f.iPos.array[15], 8);
  assert.equal(f.iData.array[16], 2);
  f.update(0.005);
  assert.equal(f.count, 5);
  f.clear();
  for (let i = 0; i < f.max; i++) f.spawn({ heat: 0.001 });
  assert.equal(f.spawn({ ...mark, x: NaN }), -1);
  assert.equal(f.spawn(mark), 0);
}

{
  // A static stroke can be compacted between two ordinary particles. Pause
  // holds the printed frame, then the next positive update retires the stroke.
  const f = new FireField({}, { max: 3 });
  f.spawn({ life: 0.01 });
  f.spawn({ oneFrame: true, x: 2, heat: 2, heatEnd: 0 });
  f.spawn({ life: 1, x: 3 });
  assert.equal(f.spawn({ oneFrame: true }), -1);
  f.update(1 / 30);
  f.update(0);
  assert.equal(f.count, 2);
  assert.equal(f.iData.array[1], 2);
  f.update(1 / 240);
  assert.equal(f.count, 1);
  assert.equal(f.iPos.array[0], 3);
}
console.log('astraFx: Shen Hui’s projectile waves, confirmed outcomes, surfaces, defence reserve, split steps, hit stop, interruption, cover and shot parity passed');
