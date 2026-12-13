// node tests/integration/astraPractice.mjs .   (uses the same real actors as the move checks)
import assert from 'node:assert/strict';
import { makeHarness } from './moveHarness.mjs';

const H = await makeHarness(process.argv[2] || '.');
const { lessons, adviceFor, practicePlan, promptText, verdict } = await H.imp('src/dev/astraPractice.js');
const { Prefs } = await H.imp('src/game/prefs.js');

const success = {
  blocked: 'Guard held', step: 'Clear sidestep', parried: 'Parried', clashed: 'Blades clashed',
  mikiri: 'Mikiri', perfectDodge: 'Perfect dodge', lock: 'Beam clash won',
};
for (const l of lessons) {
  const G = H.build(l.level), g = G.game;
  g.prefs = new Prefs(null);
  G.allowHitstop = true;
  const p = g.practice = practicePlan('?astraPractice=1&drill=' + l.id);
  p.mount(g);
  for (const dt of [1 / 60, 1 / 30]) {
    G.input.tap('KeyE');
    G.tick(dt);
    G.tick(dt);
    assert.ok(p.running);
    G.tick(dt);
    g.flow.pause(true);
    const before = p.runner.t;
    for (let i = 0; i < 10; i++) G.tick(dt);
    assert.equal(p.runner.t, before);
    g.flow.pause(false);
    let acted = false;
    for (let i = 0; i < 16 / dt && p.running; i++) {
      if (dt === 1 / 30 && p.runner.ph === 'run' && !acted) {
        if (l.goal === 'blocked') G.input.press(1);
        else if (l.goal === 'step') {
          G.input.axis.x = 1;
          G.input.hold('ShiftLeft');
        } else if (l.goal === 'lock') {
          const demo = p.runner.find('ascClash');
          p.runner.cur.tick = demo.tick;
          p.runner.cur.mash = true;
        } else if (l.goal === 'clashed') p.runner.cur.answer = 'trade';
        else p.runner.cur.answer = l.goal === 'mikiri' ? 'mikiri' : l.goal === 'parried' ? 'parry' : 'dodge';
        acted = true;
      }
      G.tick(dt);
    }
    G.input.up(1);
    G.input.axis.x = 0;
    // The first (unaided) attempt must really threaten the hero. The retry injects the
    // Lab's timed virtual inputs on the test side only and must meet this lesson's goal.
    assert.equal(p.result, dt === 1 / 60 ? 'Hit · try again' : success[l.goal], l.id);
    if (dt === 1 / 60) assert.equal(p.answers[0].attack, l.move);
    if (dt === 1 / 30 && l.id === 'breath') {
      assert.ok(p.answers.length > 5 && p.answers.every(a => a.result === 'blocked'));
      assert.ok(g.player.hp > 0 && g.player.hp < g.player.maxHp);
      assert.equal(g.player.guard, g.player.maxGuard);
    }
    console.log(l.id, Math.round(1 / dt), p.result);
    assert.equal(g.state, 'boss');
    assert.equal(p.running, false);
  }
  assert.equal(g.eligibility.eligible, false);
  assert.equal(p.attempt, 2);
  if (l.id === 'breath') {
    // Real lethal tick, then the existing death prompt and quick rematch.
    p.run();
    p.runner.cur.hp = 1;
    G.run(8);
    assert.equal(g.state, 'dead');
    assert.equal(g.flow.moves.killedBy.attack, 'breath');
    assert.match(g.flow.deathRecap()[1], /hold MMB.*No parry/);
    G.input.tap('KeyE');
    G.run(2);
    assert.equal(g.state, 'boss');
    assert.equal(p.running, false);
    assert.equal(g.dragon.debug.aiEnabled, false);
    assert.equal(g.player.hp, g.player.maxHp);
    assert.equal(g.flow.moves.killedBy, null);
    g.input.bindings.bindKey('block', 'KeyQ');
    assert.equal(promptText(g, '{block}'), 'Q');
    g.gamepad = { active: true, actionText: a => g.input.bindings.padText(a, 'xbox') };
    assert.equal(promptText(g, '{move} {block}'), 'LS LB');
    g.gamepad.active = false;
    g.touch.active = true;
    assert.equal(promptText(g, '{move} {block}'), 'stick BLOCK');
  }
}

// Interact is both a tap to retry and a hold for Next. A single gesture
// must not cross a pause, a button click, or the first poll of a new page.
{
  const G = H.build('ash'), g = G.game;
  g.prefs = new Prefs(null);
  const p = g.practice = practicePlan('?astraPractice=1&drill=guard');
  p.mount(g);
  let advances = 0;
  p.next = () => { advances++; };
  const release = () => { G.input.release('KeyE'); G.run(0.08); };
  const noExtra = n => {
    release();
    assert.equal(p.attempt, n);
    assert.equal(p.running, false);
    assert.equal(advances, 0);
  };
  g.gamepad = { active: true, layout: 'xbox', actionText: a => g.input.bindings.padText(a, 'xbox') };
  G.input.hold('KeyE');
  G.run(0.84);
  noExtra(0);
  g.gamepad.active = false;
  G.input.hold('KeyE');
  G.run(0.17);
  g.flow.pause(true);
  G.run(0.17);
  g.flow.pause(false);
  G.run(0.81);
  noExtra(0);
  G.input.hold('KeyE');
  G.run(0.12);
  p.retry.onclick();
  assert.equal(p.attempt, 1);
  release();
  for (let i = 0; i < 720 && p.running; i++) G.tick(1 / 60);
  noExtra(1);
  G.input.hold('KeyE');
  G.run(1.4);
  release();
  assert.equal(advances, 1);
  G.input.tap('KeyE');
  G.run(0.12);
  assert.equal(p.attempt, 2);
  assert.ok(p.running);
}

const tail = lessons.find(l => l.id === 'dodge');
assert.equal(verdict(tail, { fired: true, answers: [
  { attack: 'quakeRock', result: 'hit' }, { attack: 'tail', result: 'perfectDodge' },
] }), 'Perfect dodge · hit by debris');
assert.equal(verdict(tail, { fired: true, answers: [
  { attack: 'quakeRock', result: 'perfectDodge' },
] }), 'No contact');
assert.match(adviceFor('cinderwood', { attack: 'quakeRock' }), /rock/);
assert.match(adviceFor('ash', { attack: 'burn' }), /heal/);
assert.match(adviceFor('ash', { attack: 'piercingAsh', tell: 'red' }), /Mikiri/);
assert.match(adviceFor('cinderwood', { attack: 'tail', tell: 'red' }), /tail/);
assert.match(adviceFor('cinderwood', { attack: 'blackMaw', tell: 'black' }), /jaws/);
assert.match(adviceFor('grove', { attack: 'oneBreath', tell: 'blue' }), /scabbard/);
assert.match(adviceFor('fox', { attack: 'foxVerdict', tell: 'red', kind: 'beam' }), /beam/);
assert.match(adviceFor('interchange', { attack: 'missiles', tell: 'red' }), /landing/);

const { Rush, RUSH_KEY } = await H.imp('src/game/rush.js');
const { Recorder } = await H.imp('src/game/recorder.js');
const { Records } = await H.imp('src/game/records.js');
const { Unlocks } = await H.imp('src/game/unlocks.js');
const store = new Map();
const ss = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
const order = H.LEVELS.map(l => l.id);
Rush.start(ss, order, 'scored');
const original = store.get(RUSH_KEY);
const field = practicePlan('?astraPractice=1&drill=field');
assert.equal(field.lesson, null);
assert.equal(practicePlan('?astraPractice=1&level=city').lesson, null);
assert.equal(practicePlan('?astraPractice=1').session(ss), null);
Rush.start(field.session(ss), order, 'practice');
for (const [i, id] of order.entries()) {
  const G = H.build(id), g = G.game;
  g.practice = practicePlan('?astraPractice=1&rush=1&level=' + id);
  g.rush = new Rush(g.practice.session(ss), '?rush=1');
  assert.equal(g.rush.level, id);
  g.records = new Records(null);
  g.unlocks = new Unlocks(null);
  g.flow.recorder = new Recorder(g);
  g.flow.moves.storage = null;
  g.practice.mount(g);
  G.tick(1 / 30);
  assert.equal(g.state, 'explore');
  g.flow.debug.toState('boss');
  G.tick(1 / 30);
  assert.equal(g.rush.index, i);
  if (id === 'interchange') {
    g.player.debug.god = true;
    g.dragon.debug.setAI(false);
    for (const [phase, name] of [[1, 'charge'], [2, 'barrage'], [3, 'dive']]) {
      if (phase !== 1) g.dragon.debug['phase' + phase]();
      assert.equal(g.dragon.phase, phase);
      assert.ok(g.dragon.debug.trigger(name));
      G.run(10);
      assert.ok(!g.dragon.move);
    }
  }
  // Advance through the real death sequence without requiring a perfect-play fight bot.
  g.flow.debug.toState('victory');
  for (let f = 0; f < 450 && g.state !== 'victory'; f++) G.tick(1 / 30);
  assert.equal(g.state, 'victory', id);
  assert.equal(g.flow.recordView.eligible, false);
  assert.equal(g.rush.splits.length, i + 1);
  assert.equal(store.get(RUSH_KEY), original);
  console.log('Practice split', i + 1, id);
}
assert.equal(new Rush(field.session(ss), '?rush=1').active, false);
assert.equal(new Rush(ss, '?rush=1').id, 'scored');
console.log('Practice checks passed');
