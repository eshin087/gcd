// node tests/integration/astraPractice.mjs .   (uses the same real actors as the move checks)
import assert from 'node:assert/strict';
import { makeHarness } from './moveHarness.mjs';

const H = await makeHarness(process.argv[2] || '.');
const { lessons, adviceFor, practicePlan: plan, promptText, verdict } = await H.imp('src/dev/astraPractice.js');
const { getLevel } = await H.imp('src/levels/index.js');
const practicePlan = query => plan(query, getLevel);
const { Prefs } = await H.imp('src/game/prefs.js');

assert.equal(new Set(lessons.map(l => l.id)).size, lessons.length);
assert.deepEqual(new Set(lessons.map(l => l.level)), new Set(H.LEVELS.map(l => l.id)));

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
    assert.equal(p.progress.cleared.has(l.id), dt === 1 / 30, l.id + ' award');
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

// A single controller poll might cover several simulation steps. Navigation advances once.
{
  const G = H.build('ash'), g = G.game;
  g.prefs = new Prefs(null);
  const p = g.practice = practicePlan('?astraPractice=1');
  p.mount(g);
  G.run(0.1);
  const eff = [];
  g.gamepad = { active: true, layout: 'xbox', eff, actionText: a => g.input.bindings.padText(a, 'xbox') };
  eff[15] = true;
  G.run(0.1);
  assert.equal(p.selected, 1);
  eff[15] = false;
  G.tick(1 / 60);
  eff[14] = true;
  G.run(0.1);
  assert.equal(p.selected, 0);
  g.input.bindings.bindPad('flask', 14);
  G.tick(1 / 60);
  assert.equal(p.canNavigate, false);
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
const store = new Map();
const ss = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
const order = H.LEVELS.map(l => l.id);
Rush.start(ss, order, 'scored');
const original = store.get(RUSH_KEY);
const blocked = practicePlan('?astraPractice=1');
blocked.session({ getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } });
blocked.progress.cleared.add('breath');
blocked.save();
assert.ok(!blocked.storage);
assert.equal(blocked.progress.cleared.size, 1);
const dirty = practicePlan('?astraPractice=1');
dirty.session({ getItem: () => JSON.stringify({ won: ['paperDouble', 'oneBreath', 'longSecond', 'bogus'], cleared: ['guard', 'guard', 'bogus'] }) });
assert.deepEqual(dirty.unlocks().all(), []);
assert.deepEqual([...dirty.progress.cleared], ['guard']);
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
  g.unlocks = g.practice.unlocks();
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
  assert.deepEqual(g.unlocks.all(), [], id + ' practice victory must not grant a technique');
  assert.ok(!g.dragon.victoryNote?.());
  assert.doesNotMatch(g.practice.note.textContent, /Paper Double|One Breath|Long Second/);
  assert.equal(store.get(RUSH_KEY), original);
  console.log('Practice split', i + 1, id);
}
assert.equal(new Rush(field.session(ss), '?rush=1').active, false);
assert.equal(new Rush(ss, '?rush=1').id, 'scored');

// Field death → exact drill, with real lethal chip, an early retry and no write to scored storage.
{
  const previous = globalThis.location;
  const targets = [];
  function boot(query, level = 'cinderwood') {
    globalThis.location = { href: 'https://example.invalid/game/' + query,
      assign: href => targets.push(new URL(href)) };
    const G = H.build(level), g = G.game;
    g.prefs = new Prefs(null);
    const p = g.practice = practicePlan(query);
    g.rush = new Rush(p.session(ss), query);
    g.unlocks = p.unlocks();
    g.flow.moves.storage = null;
    p.mount(g);
    return { G, g, p };
  }
  try {
    const start = '?astraPractice=1&drill=field&opener=breath';
    const { G, g, p } = boot(start);
    G.run(8);
    assert.equal(g.state, 'dead');
    assert.equal(p.source.attack, 'breath');
    assert.match(g.flow.deathRecap()[1], /hold MMB.*No parry/);
    assert.match(p.study.textContent, /Practice Fire breath/);
    g.input.bindings.bindKey('flask', 'KeyZ');
    G.tick(1 / 60);
    assert.match(p.study.textContent, /^Z/);
    G.input.tap('KeyZ');
    G.tick(1 / 60);
    assert.ok(!g.flow.respawning);
    const url = targets.shift();
    assert.equal(url.searchParams.get('drill'), 'breath');
    assert.equal(url.searchParams.has('opener'), false);
    const drill = boot(url.search);
    assert.equal(drill.p.lesson.move, 'breath');
    drill.G.input.press(1);
    drill.p.run();
    drill.G.run(8);
    assert.ok(drill.p.progress.cleared.has('breath'));
    assert.deepEqual(JSON.parse(ss.getItem('practice.astra.v1')), { cleared: ['breath'] });
    assert.doesNotMatch(drill.p.panel.textContent, /Paper Double|Field wins/);
    drill.p.rematch.onclick();
    const back = boot(targets.shift().search);
    assert.ok(back.p.progress.cleared.has('breath'));
    assert.equal(back.g.state, 'boss');
    assert.equal(back.g.player.hp, back.g.player.maxHp);
    assert.equal(back.g.dragon.debug.aiEnabled, true);
    const retry = boot(start);
    for (let f = 0; f < 300 && retry.p.after.hidden; f++) retry.G.tick(1 / 30);
    assert.equal(retry.p.after.hidden, false);
    assert.equal(retry.g.flow.canRetry, false);
    retry.p.again.onclick();
    retry.G.tick(1 / 30);
    assert.equal(retry.g.flow.respawning.quick, true);

    // An ungraded replay must come from the actor's public list. A hazard is never replaced by a move.
    const ash = boot('?astraPractice=1&level=ash&opener=fight', 'ash');
    ash.g.player.hp = 1;
    ash.g.player.takeHit({ attack: 'fallingStar', tell: 'blue', damage: 20, knockback: 1 });
    ash.G.run(3);
    assert.equal(ash.g.state, 'dead');
    ash.p.study.onclick();
    const replay = boot(targets.shift().search, 'ash');
    assert.equal(replay.p.lesson.goal, 'replay');
    replay.p.run();
    replay.G.run(8);
    assert.ok(replay.p.answers.some(a => a.attack === 'fallingStar'));
    assert.equal(replay.p.progress.cleared.has('repeat'), false);
    const hazard = boot('?astraPractice=1&level=ash&opener=fight', 'ash');
    hazard.g.player.hp = 1;
    hazard.g.player.takeHit({ attack: 'burningGround', damage: 5 });
    hazard.G.run(3);
    assert.match(hazard.p.study.textContent, /Browse drills/);
    assert.equal(ss.getItem(RUSH_KEY), original);
    assert.equal(targets.length, 0);
  } finally {
    globalThis.location = previous;
  }
}

// Exit must not boot a non-rush page over a scored run. Only its own Recorder
// may count a reload death, and only when the banked fight was live.
{
  const { Eligibility } = await H.imp('src/game/eligibility.js');
  const previous = globalThis.location;
  const targets = [];
  let writes = 0;
  const guarded = {
    getItem: ss.getItem,
    setItem: (k, v) => k === RUSH_KEY ? writes++ : ss.setItem(k, v),
    removeItem: k => k === RUSH_KEY ? writes++ : ss.removeItem(k),
  };
  function open(query) {
    const g = H.build('ash').game;
    g.prefs = new Prefs(null);
    globalThis.location = { href: 'https://example.invalid/game/' + query, assign: u => targets.push(new URL(u)) };
    const p = g.practice = practicePlan(query);
    g.records = new Records(null);
    g.eligibility = new Eligibility(query);
    g.rush = new Rush(p.session(guarded), query);
    g.flow.recorder = new Recorder(g);
    p.mount(g);
    const ui = p.buttons || p.note;
    return { ui, exit: ui.find(b => b.tagName === 'BUTTON' && /Exit|Rush/.test(b.textContent)) };
  }
  try {
    Rush.start(field.session(ss), order, 'separate-practice');
    const run = new Rush(ss, '?rush=1');
    run.tick(2, true);
    run.win({ eligible: true });
    run.tick(3, true);
    run.win({ eligible: true });
    for (const live of [false, true]) {
      run.tick(1.5, live);
      const raw = ss.getItem(RUSH_KEY);
      const query = live ? '?astraPractice=1&drill=guard&tech=draw' : '?astraPractice=1&level=city&rush=1&lab';
      const { ui, exit } = open(query);
      assert.match(exit.textContent, /Resume Rush/);
      assert.ok(ui.textContent.includes(H.LEVELS[2].name));
      assert.equal(ui.textContent.includes('one death'), live);
      exit.onclick();
      assert.equal(ss.getItem(RUSH_KEY), raw);
      const url = targets.shift();
      assert.equal(url.search, '?level=' + order[2] + '&rush=1');
      const rec = new Recorder({ records: new Records(null), rush: new Rush(ss, url.search), eligibility: new Eligibility(url.search) });
      assert.ok(rec.elig.eligible);
      assert.equal(rec.reloadDeath, live);
      assert.deepEqual(rec.rush.state, { ...JSON.parse(raw), live: false, deaths: Number(live) });
      assert.equal(new Rush(ss, url.search).arrive(), false);
    }
    const ordinary = '?astraPractice=1&drill=field&stage=lab&level=city&heroLook=robe#view';
    const { exit } = open(ordinary);
    store.set(RUSH_KEY, JSON.stringify({ ...run.state, index: order.length }));
    exit.onclick(); // stale button, refresh before leaving
    assert.equal(targets.length, 0);
    assert.equal(exit.textContent, 'Exit');
    exit.onclick();
    assert.equal(targets.shift().href, 'https://example.invalid/game/?level=city&heroLook=robe#view');
    store.delete(RUSH_KEY);
    const lesson = open('?astraPractice=1&drill=guard&heroLook=robe#view');
    assert.equal(lesson.ui.textContent, 'StartNextFight bossFieldExit');
    lesson.exit.onclick();
    assert.equal(targets.shift().href, 'https://example.invalid/game/?heroLook=robe#view');
    assert.equal(writes, 0);
  } finally {
    globalThis.location = previous;
  }
}
console.log('Practice checks passed');
