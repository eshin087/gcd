import test from 'node:test';
import assert from 'node:assert/strict';
import { actionCaption, actionPhase, watchEvents } from './timeline.js';

test('the inspector expands finisher IDs without changing the recorded data', () => {
  const move = Object.freeze({ name: 'Db:rising Cut', beat: 2 });
  assert.equal(actionCaption(move), 'Finisher · Rising Cut · 2');
  assert.equal(actionCaption({ name: 'Db:whirl' }), 'Finisher · Whirl');
  assert.equal(actionCaption({ name: 'True Frame (phase 4)' }), 'True Frame (phase 4)');
  assert.equal(actionCaption({ name: 'Cleave', beat: 3 }), 'Cleave · 3');
});

test('player timeline reads simulation clock, guard cancel and chain independently', () => {
  const atk = {
    def: { name: 'fallingCut', combo: 1, windup: 0.11, active: 0.12, chain: 0.3, recovery: 0.24 },
    t: 0, show: 0.08, lunge: null, shaped: true,
  };
  const player = { state: 'attack', atk, _canGuard: () => !atk.exec };
  const game = { player, hitstopTimer: 0.1 };
  const phase = () => actionPhase(player, game);
  assert.equal(phase().label, 'Windup');
  atk.lunge = 0.5;
  assert.equal(phase().label, 'Commit');
  atk.t = 0.11;
  assert.equal(phase().label, 'Active');
  assert.equal(phase().hitstop, true);
  assert.equal(phase().beat, 1);
  assert.equal(phase().cancel, true);
  assert.equal(phase().chain, false);
  atk.exec = true;
  assert.equal(phase().cancel, false);
  atk.exec = false;
  atk.t = 0.25;
  assert.equal(phase().label, 'Follow-through');
  atk.t = 0.31;
  assert.equal(phase().label, 'Recovery');
  assert.equal(phase().chain, true);
  player.state = 'stagger';
  assert.equal(phase().label, 'Interrupted');
  assert.equal(phase().beat, null);
});

test('duelist clock distinguishes a feint, cast, cut, follow-through and reaction', () => {
  const b = { def: { release: {} }, start: 0.3, impact: 0.8, end: 0.9, F: 0.25 };
  const act = { name: 'ashCrescent', t: 0, beats: [{ feint: true, end: 0.3 }, b] };
  const boss = { brain: { act }, mode: 'act', guarding: true };
  const phase = () => actionPhase(boss, {});
  assert.equal(phase().label, 'Feint');
  act.t = 0.45;
  assert.equal(phase().label, 'Windup');
  assert.equal(phase().beat, 2);
  boss.guarding = false;
  assert.equal(phase().label, 'Commit');
  act.t = 0.81;
  assert.equal(phase().label, 'Release');
  b.cut = true;
  assert.equal(phase().label, 'Active');
  act.t = 0.95;
  assert.equal(phase().label, 'Follow-through');
  act.t = 1.1;
  assert.equal(phase().label, 'Recovery');
  boss.mode = 'react';
  boss.brain.react = { kind: 'flinch' };
  assert.equal(phase().label, 'Interrupted');
  boss.mode = 'foot';
  boss.pilot = { groundVel: { x: 0, z: 0 } };
  assert.equal(phase().label, 'Idle');
});

test('record resolutions once, clamp overkill, copy points, respect zero-damage parries and god mode', () => {
  const listeners = new Map();
  const events = { on(name, fn) { listeners.set(name, fn); return () => listeners.delete(name); } };
  const emit = (name, data) => listeners.get(name)?.(data);
  const dragon = { hp: 50 }, point = { x: 1, y: 2, z: 3 };
  const watcher = watchEvents({ dragon, events });
  emit('combat:tell', { attack: 'crane', x: 0, z: 0 });
  emit('combat:flash', { attack: 'crane', ...point });
  emit('player:hurt', { damage: 100 });
  emit('combat:answer', { result: 'hit', damage: 0, attack: 'crane' });
  emit('player:parry', point);
  emit('combat:answer', { result: 'parried', damage: 0, perfect: true, attack: 'crane' });
  emit('combat:clash', point);
  emit('combat:answer', { result: 'clashed', damage: 0, attack: 'crane' });
  emit('dragon:guard', { deflect: true });
  emit('player:hitDragon', { point, guarded: true, damage: 0 });
  emit('dragon:hurt', { hp: 22, damage: 28 });
  emit('player:hitDragon', { point, damage: 28 });
  emit('player:flurryHit', { damage: 28 });
  emit('dragon:hurt', { hp: 0, damage: 99 });
  emit('player:counter', { damage: 99 });
  dragon.hp = point.x = 0;
  const frame = watcher.drain();
  assert.deepEqual(frame.map(e => e.type), ['tell', 'flash', 'hit', 'parried', 'clashed', 'guarded', 'hit', 'hit']);
  assert.deepEqual(frame.map(e => e.damage), [undefined, undefined, 0, 0, 0, 0, 28, 22]);
  assert.equal(frame[0].point, undefined);
  for (const i of [1, 3, 4, 5, 6]) assert.deepEqual(frame[i].point, [1, 2, 3]);
  assert.deepEqual(watcher.drain(), []);
  watcher.dispose();
  assert.equal(listeners.size, 0);
});

test('a sustained Wyrm phase and a Hauler fold follow their own clocks',()=>{
  const game={player:{}};
  const wyrm={state:'combat',brain:{action:{name:'breath',phase:'active'}}};
  const dragon=actionPhase(wyrm,game);
  assert.equal(dragon.label,'Active');
  assert.equal(dragon.name,'Breath');
  const move={name:'charge',stage:'fold',def:{label:'Highway'}};
  const boss={h:{},state:'combat',move};
  assert.equal(actionPhase(boss,game).label,'Fold');
  Object.assign(move,{stage:'run',def:{kind:'melee',hits:[{},{}]},struck:[true,false],flashed:[true,true]});
  assert.equal(actionPhase(boss,game).beat,2);
  assert.equal(actionPhase(boss,game).label,'Commit');
  move.struck[1]=true;
  assert.equal(actionPhase(boss,game).label,'Recovery');
});
