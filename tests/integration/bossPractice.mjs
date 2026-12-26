// The boss practice (`/?bossPractice=1`, src/dev/bossPractice.js) on every level of the registry, headless: the page's plan with
// the real boss, hero, flow, Lab and panel.
//   NAMES   every kind of name a review link uses finds its row on every boss; a name he has not says so and he stands
//   BOSS    the link's phase and row: his move plays twice in a loop from the same marks; a state, a reaction and the execution
//           play through; nothing is thrown while he is walked round; "first blow only" stops there, "as in a fight" goes on; passive
//           he starts nothing and the hero's cut lands; a reset leaves him whole, standing, in that phase; in the normal fight his
//           guard is his own, and a phase or a move asked for is the one he gets
//   DRESS   a phase put on is what the change into it leaves him in: what he wears, his guns, his void
//   ARENA   on his real set: the two stand on clear ground, and a move that throws or brings down a piece of it finds one; in the
//           training room it says what is missing
//   SWITCH  PREVIOUS / NEW thrown again and again inside a move: the fight is the same frame for frame, the label and the address
//           say which is drawn; a boss whose new body is built at boot (`anatomyLive = false`) loads the page again at the same row
//   PAGE    the keys, the pause and the single frame, both bodies of one instant, the stick taking the hero over, the camera's
//           sides turning the stick with them, the normal fight, the boss list, the ways out of the page, a link with a wrong name in it
//   (always) nothing the page imports waits while it loads: the built game would never come up
//
// usage: node tests/integration/bossPractice.mjs <repoRoot> [names,boss,dress,arena,switch,page] [level,level | 1/2 | 2/2]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.'), parts = (process.argv[3] || 'names,boss,dress,arena,switch,page').split(',');
const share = /^(\d)\/(\d)$/.exec(process.argv[4] ?? ''), only = process.argv[4] && !share ? process.argv[4].split(',') : null, DT = 1 / 60;
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const check = (c, m) => { if (!c) { fails++; out('FAIL', m); } else if (process.env.GCD_LOUD === '1') out('ok  ', m); return !!c; };
try { os.setPriority(5); } catch { /* (not allowed: as it is) */ }
const errors = [];
console.log = () => {};
console.warn = console.error = (...a) => { errors.push(a.map((x) => x?.stack ?? String(x)).join(' ')); };

// the page's address, as the browser keeps it
const site = 'http://localhost:5173/', at = { href: site };
globalThis.location = {
  get href() { return at.href; }, get search() { return new URL(at.href).search; }, hash: '', host: 'localhost:5173', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173', pathname: '/', protocol: 'http:',
  assign(u) { at.went = u; }, replace(u) { at.went = u; }, reload() {},
};
globalThis.history = { replaceState(a, b, u) { at.href = new URL(u, at.href).toString(); } };

const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness, mulberry32 } = await imp('tests/integration/moveHarness.mjs');
const { fireWin } = await imp('tests/integration/shim.mjs');
const { bossPracticePlan } = await imp('src/dev/bossPractice.js');
const { doing, find, gateOf } = await imp('src/dev/bossPracticeMoves.js');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { getLevel } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT);
const levels = H.LEVELS.map((l) => l.id).filter((id, i) => (share ? i % share[2] === share[1] - 1 : !only || only.includes(id)));

// main.js loads the page while it runs. In the built game's one file whatever such a page imports is started by main.js itself, and
// one of them that waits for a file (a top-level `await`: the drawn models, so the levels too) waits for main.js, which waits for it:
// the game stays on its loading screen, with or without the practice in the address
{
  const seen = new Set(), waits = [];
  (function walk(f, by) {
    if (seen.has(f)) return;
    seen.add(f);
    const file = path.join(ROOT, f), s = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''; // (whatsNew.gen.js is made as it is asked for)
    if (/^(?:export )?(?:const|let|var) (?:(?!\basync\b)[^\n])*\bawait\b|^await\b/m.test(s)) waits.push(`${f}, imported by ${by}`);
    for (const m of s.matchAll(/^(?:import|export|\})[^;'"\n]*?(?: from)? '(\.[^']+)'/gm)) walk(path.posix.join(path.posix.dirname(f), m[1]), f);
  })('src/dev/bossPractice.js', 'main.js');
  check(seen.size > 7 && !waits.length, `PAGE: nothing the page imports waits while it loads (${waits.join('; ') || `${seen.size} files`})`);
}

/** The page `query` opens, up and stepped as main.js steps it (`real`: on the level's own set, not in the training room; `named`:
 *  the level the address names, when that is another). */
function open(level, query = '', real = false, named = level) {
  setLook('anatomy', null);
  at.went = null;
  at.href = `${site}?bossPractice=1&level=${named}${real ? '' : '&stage=lab'}${query}`;
  const G = H.build(level, { real }), { game } = G, d = game.dragon, P = (game.practice = bossPracticePlan(location.search, getLevel));
  // (the switch: lookSwitch.js reads the address once, at its import)
  const look = new URLSearchParams(location.search).get('anatomy');
  if (look) setLook('anatomy', look);
  P.mount(game);
  if (d.stepBegin) {
    const tick = G.tick, up = d.update.bind(d);
    d.update = (dt) => { up(dt); d.stepEnd(); };
    G.tick = (dt) => { d.stepBegin(); tick(dt); };
  }
  if (d.glb) P.t = 99; // (no file comes here: his model is not waited for)
  G.tick(DT);
  return { G, g: game, d, P, p: game.player };
}
/** Steps until `done` (s of game steps at most): did it come? */
const until = (S, done, secs = 20) => { for (let i = 0; i < secs * 60; i++) { S.G.tick(DT); if (done()) return true; } return false; };
const gap = (S) => Math.hypot(S.p.position.x - S.d.position.x, S.p.position.z - S.d.position.z);
/** Plays `name` in phase `f` once: what was refused, or ''. */
function play(S, name, f) {
  const { P } = S, n0 = errors.length;
  P.loop = false;
  if (!P.pick(name, f)) return `${name} is not in the list`;
  const over = until(S, () => P.ph === 'idle', 40);
  return errors.length > n0 ? errors[n0].slice(0, 400) : !over ? `${name} never ended (${P.ph}, ${JSON.stringify(P.now())})` : P.count !== 1 ? `${name} was refused: ${P.note?.text}` : '';
}

const KINDS = {
  duelist: ['state:stand', 'state:approach', 'state:circle', 'state:chase', 'state:pass', 'state:behind', 'state:crowd', 'state:hitLight', 'state:hitHeavy', 'state:stagger', 'state:break', 'state:intro', 'state:death',
    'state:phase2', 'seq:phase2', 'seq:execute', 'seq:intro', 'react:ward', 'react:wardR', 'react:wardHigh', 'react:clash', 'react:deflect', 'react:backstep', 'react:sidestep', 'react:recoil', 'react:reeling', 'react:trampled', 'postureBreak', 'kill'],
  wyrm: ['state:stand', 'state:approach', 'state:circle', 'state:pass', 'state:behind', 'state:stagger', 'state:break', 'state:phase2', 'state:phase3', 'state:intro', 'state:death', 'seq:recoil', 'seq:plunged', 'seq:fall', 'seq:taunt', 'seq:execute'],
  machine: ['seq:recoil', 'seq:phase2', 'seq:phase3', 'state:stand', 'state:approach', 'state:circle', 'state:pass', 'state:behind', 'state:break', 'state:intro', 'state:death', 'seq:execute', ...['truck', 'jet', 'tank', 'heli', 'bike', 'missile', 'car'].flatMap((f) => [`seq:robot-${f}`, `seq:${f}-robot`, `seq:${f}`]), 'seq:toJet', 'seq:jetToRobot'],
};

for (const level of levels) {
  const S = open(level), { d, P, g } = S, cat = P.cat, family = cat.family;
  const label = `${level} (${d.name})`;

  if (parts.includes('names')) {
    const lost = KINDS[family].filter((n) => !find(cat, n));
    check(!lost.length, `${label} NAMES: a link finds ${KINDS[family].length} states, reactions and sequences${lost.length ? `; not ${lost.join(', ')}` : ''}`);
    const all = d.kit ? d.kit.MOVE_NAMES : d.debug.abilities().map((a) => a.name);
    const gone = all.filter((n) => find(cat, `move:${n}`)?.name !== n);
    check(!gone.length, `${label} NAMES: ${all.length} moves${gone.length ? `; not ${gone.join(', ')}` : ''}`);
    check(new Set(cat.rows.map((r) => r.id)).size === cat.rows.length, `${label} NAMES: every row has an id of its own`);
    const shown = cat.groups[0].rows.map((r) => r.label);
    check(new Set(shown).size === shown.length && shown.every((s) => s && !/undefined/.test(s)), `${label} NAMES: every move has a name of its own in the list`);
    P.pick('move:noSuchThing');
    check(P.row === null && g.state === 'boss', `${label} NAMES: an unknown one is not played`);
  }

  if (parts.includes('boss')) {
    // the link itself: his last phase, a move he has there, in a loop
    const last = cat.phases, r = cat.groups[0].rows.find((x) => x.phases.includes(last) && !x.arena && x.kind === 'move');
    const T = open(level, `&phase=${last}&do=${r.id}&loop=1&anatomy=0`);
    check(T.P.row?.id === r.id && T.P.loop && T.g.state === 'boss', `${label} BOSS: the link opens in the fight at ${r.id}`);
    const from = [];
    let was = '';
    const twice = until(T, () => {
      if (T.P.ph === 'run' && was !== 'run') from.push({ phase: T.d.phase, gap: gap(T), x: T.d.position.x, z: T.d.position.z, now: T.P.now().doing });
      was = T.P.ph;
      return T.P.count >= 2;
    }, 60);
    // (the Hauler's own bulk stands him off a little further than its fists' mark)
    check(twice && from.every((f) => f.phase === last && Math.abs(f.gap - r.dist) < (family === 'machine' ? 0.45 : 0.15) && Math.abs(f.x - from[0].x) < 0.05 && Math.abs(f.z - from[0].z) < 0.05),
      `${label} BOSS: ${r.id} in phase ${last} twice in a row from the same marks, ${r.dist} m apart (${from.map((f) => `${f.now} P${f.phase} ${f.gap.toFixed(2)} m`).join(', ')}${T.P.note ? `; ${T.P.note.text}` : ''})`);
    check(new URL(at.href).searchParams.get('do') === r.id && new URL(at.href).searchParams.get('phase') === String(last), `${label} BOSS: the address is the page's state (${at.href})`);
    // (stopped, he is whole again and nothing of it goes on)
    T.P.setLoop(false);
    T.P.stop();

    // his footwork alone, however long the phase has gone on: no move of his own, no storm, no spell he owes the fight
    const sky = T.d.spells?.sky ?? T.d.ki?.shots?.sky, owes = T.d.parts?.spells;
    let threw = null;
    T.P.pick('state:circle', owes ? 2 : last);
    const walked = until(T, () => {
      if (T.P.ph === 'set' && sky) sky.t = 0;
      if (T.P.ph === 'set' && owes) owes.p2T = -99;
      if (T.P.ph === 'run') threw ??= T.P.now().doing ?? (T.d.fx?.strikes?.some?.((s) => s.alive) ? 'a strike out of the sky' : null);
      return T.P.ph === 'idle';
    });
    check(walked && T.P.count === 1 && !threw, `${label} BOSS: state:circle plays through, and nothing is thrown in it${threw ? `: ${threw}` : ''}`);

    for (const name of [...(family === 'duelist' ? ['react:wardR'] : ['state:stagger', 'seq:recoil']), 'state:break', ...(family === 'machine' ? ['seq:tank'] : []), ...(d.kit ? [] : ['seq:phase2'])]) {
      if (!find(T.P.cat, name)) continue;
      const why = play(T, name, last);
      check(!why, `${label} BOSS: ${name} plays through${why ? `: ${why}` : ''}`);
    }
    // the execution executes, and does when the hero is knocked over just as he would press for it (the wyrm's fall brings rocks down)
    const ran = [];
    let round = 0;
    T.g.events.on('player:plungeHit', (e) => e?.execution && ran.push(round));
    for (; round < 2; round++) {
      let hit = !round;
      T.P.pick('seq:execute', 1);
      until(T, () => {
        if (!hit && T.P.ph === 'run' && T.P.t > 0.55) hit = !!T.p.takeHit({ damage: 1, from: { x: T.d.position.x, z: T.d.position.z }, knockback: 1.5, attack: 'rock', kind: 'rock', heavy: true });
        return T.P.ph === 'idle';
      }, 20);
    }
    check(ran.join() === '0,1' && T.P.count === 1, `${label} BOSS: seq:execute runs him through, knocked over first or not (${ran.join(', ') || 'never'})`);

    // a string stopped after its first blow, on his feet
    const blows = (x) => T.d.kit.MOVES[x.name].beats.filter((b) => !b.feint).length;
    const many = T.d.kit ? cat.groups[0].rows.filter((x) => !x.arena && !x.waits && x.phases.includes(last)).sort((a, b) => blows(b) - blows(a))[0] : find(cat, family === 'wyrm' ? 'move:clawCombo' : 'move:combo');
    const secs = {};
    for (const part of ['whole', 'first']) {
      T.P.part = part;
      T.P.pick(many.id, last);
      let ran = 0, said = '', y = 0;
      until(T, () => {
        if (T.P.ph === 'run') { ran += DT; said = T.P.panel.b1.textContent; }
        if (T.P.ph === 'tail' && !y) y = Math.max(1e-3, T.d.position.y);
        return T.P.ph === 'idle';
      }, 40);
      secs[part] = { ran, said, y };
    }
    // "as in a fight" the Hauler, which never links two moves, starts its next one all the same, and it comes to an end
    if (family === 'machine') {
      const all = [];
      T.P.part = 'chain';
      T.P.pick(many.id, last);
      const over = until(T, () => { const n = T.P.now().doing; if (T.P.ph === 'run' && n && n !== all.at(-1)) all.push(n); return T.P.ph === 'idle'; }, 45);
      check(over && all[0] === many.name && all.length > 2 && !T.d.move, `${label} BOSS: as in a fight ${all.join(', ')}, and it stands`);
    }
    T.P.part = 'whole';
    check(secs.first.ran > 0.2 && secs.first.ran < secs.whole.ran - 0.3 && /, first blow$/.test(secs.first.said) && !/first/.test(secs.whole.said) && secs.first.y < 0.4,
      `${label} BOSS: ${many.id} up to its first blow (${secs.first.ran.toFixed(1)} s of ${secs.whole.ran.toFixed(1)}, ${secs.first.y.toFixed(1)} m up, "${secs.first.said}")`);

    // passive: he starts nothing of his own, and a cut lands
    T.P.row = null;
    T.P.phase = last;
    T.P.reset();
    let started = '';
    for (let i = 0; i < 5 * 60; i++) { T.G.tick(DT); if (T.d.kit ? T.d.brain.act : T.d.kit === undefined && (T.d.move || T.d.brain?.action)) started = T.P.now().doing; }
    check(!started && !T.d.debug.aiEnabled && T.g.state === 'boss', `${label} BOSS: passive he stands 5 s and starts nothing${started ? `: ${started}` : ''}`);
    T.P.setDist(family === 'duelist' ? 1.9 : family === 'machine' ? 2.8 : 5);
    T.G.run(0.8);
    const hp = T.d.hp;
    let cuts = 0;
    T.G.watch = (n) => { if (n === 'player:hitDragon') cuts++; };
    for (let i = 0; i < 90; i++) { if (i % 22 === 0) T.G.input.click(0); T.G.tick(DT); }
    check(cuts > 0 && T.d.hp < hp, `${label} BOSS: passive he takes the hero's cuts (${cuts} landed, ${Math.round(hp - T.d.hp)} of ${Math.round(hp)})`);
    check(T.P.mine === true, `${label} BOSS: a cut of the player's takes the hero over from the page`);
    // cut as long as you like: he never falls and never changes phase
    for (let i = 0; i < 40; i++) { T.d.takeHit({ damage: T.d.maxHp * 0.1, part: 'body', point: { x: T.d.position.x, y: 1.2, z: T.d.position.z }, dir: { x: 0, z: -1 }, exact: true }); for (let k = 0; k < 12; k++) T.G.tick(DT); }
    check(T.d.phase === last && !/dying|dead/.test(`${T.d.mode} ${T.d.state}`) && T.d.hp > gateOf(T.d), `${label} BOSS: forty heavy cuts later he still stands in phase ${last} (${T.d.mode ?? T.d.state}, ${Math.round(T.d.hp)})`);
    // the normal fight: what the page held is his again; a phase asked for is the one he fights in, a move comes in its own phase
    const held = () => Object.prototype.hasOwnProperty.call(T.d.brain ?? {}, 'guardUp');
    T.P.dist = 0;
    T.P.stop();
    T.G.run(0.2);
    const downed = held();
    T.P.setFoe('fight');
    T.G.run(0.2);
    check((!T.d.kit || downed) && !held() && T.d.debug.aiEnabled, `${label} BOSS: ${T.d.kit ? 'his guard, down while he is a target, is his own' : 'its mind is its own'} in the normal fight`);
    T.P.setPhase(1);
    T.G.run(0.2);
    const first = T.d.phase;
    T.P.pick(r.id, last);
    const comes = until(T, () => T.P.now().doing === r.name, 3), then = T.d.phase;
    T.G.run(0.2);
    check(first === 1 && comes && then === last && T.P.foe === 'fight' && new URL(at.href).searchParams.get('phase') === String(last), `${label} BOSS: in the fight phase 1 is phase ${first}, and ${r.id} is thrown in phase ${then} (${T.P.now().doing})`);
    T.P.reset();
    T.G.run(0.6);
    check(T.P.ph === 'idle' && T.P.foe === 'passive' && T.d.phase === last && !T.d.debug.aiEnabled && T.d.hp > T.d.maxHp * 0.1 && T.p.hp === T.p.maxHp && !T.P.mine, `${label} BOSS: reset, he stands whole in phase ${last}`);
    check(!(T.g.hud.dmgT > 0), `${label} BOSS: … and the HUD counts no damage in it (${T.g.hud.bossDmg.textContent || 0})`);
    check(!errors.length, `${label} BOSS: no error${errors.length ? `: ${errors[0].slice(0, 500)}` : ''}`);
  }

  if (parts.includes('dress') && d.kit) {
    const wears = (x) => JSON.stringify({ phase: x.phase, posture: x.maxPosture, dress: x.dressPhase, eyes: x.eyesK > 0.9, mantle: x.mantleK > 0.9, shell: x.shell?.phase, void: x.domain?.inVoid, gear: x.gear, form: x.debug.form });
    for (let n = 2; n <= cat.phases; n++) {
      const T = open(level, '&anatomy=0'), why = play(T, `seq:phase${n}`, n - 1);
      // (what the change goes on into, a void, a light, has its moment)
      for (let i = 0; i < 90; i++) T.G.tick(DT);
      const real = wears(T.d);
      const Q = open(level, `&anatomy=0&phase=${n}`);
      for (let i = 0; i < 90; i++) Q.G.tick(DT);
      check(!why && real === wears(Q.d), `${label} DRESS: phase ${n} put on is the phase its change leaves him in${why ? `: ${why}` : ''}${real === wears(Q.d) ? '' : `\n       the change ${real}\n       put on     ${wears(Q.d)}`}`);
    }
  }

  if (parts.includes('arena')) {
    const T = open(level, '&phase=1&do=state:circle', true), up = until(T, () => T.P.ph === 'run', 3), off = gap(T);
    check(up && Math.abs(off - T.P.row.dist) < 0.5, `${label} ARENA: they stand on clear ground, ${off.toFixed(1)} m apart (${T.P.ph})`);
    const r = T.P.cat.rows.find((x) => x.arena && !x.to), why = r && play(T, r.id, r.phases.at(-1));
    check(!why, `${label} ARENA: ${r ? `${r.id} finds its piece` : 'no move of his needs a piece of it'}${why ? `: ${why}` : ''}`);
    // (the void has no street: a move of the street asked for there is played in the phase before it)
    if (level === 'veil') {
      const lost = play(T, 'move:curbPull', 3);
      check(!lost && T.d.phase === 2 && new URL(at.href).searchParams.get('phase') === '2', `${label} ARENA: move:curbPull asked for in phase 3 is played in phase ${T.d.phase}${lost ? `: ${lost}` : ''}`);
    }
    // in the training room it says what is missing, and the two stand there as for any other
    if (r) {
      const L = open(level, `&phase=${r.phases.at(-1)}&do=${r.id}&loop=1`), told = until(L, () => L.P.note?.offer === 'arena', 8);
      L.G.run(0.5);
      check(told && L.P.ph === 'idle' && gap(L) < 11, `${label} ARENA: ${r.id} in the training room: "${L.P.note?.text}", the two ${gap(L).toFixed(1)} m apart`);
    }
  }

  if (parts.includes('switch')) {
    // a move thrown twice over, with the same dice; the second time the switch goes back and forth
    const beats = (x) => d.kit.MOVES[x.name].beats.length;
    const r = d.kit ? cat.groups[0].rows.filter((x) => !x.arena && x.phases.includes(1)).sort((a, b) => beats(b) - beats(a))[0] : find(cat, family === 'wyrm' ? 'move:clawCombo' : 'move:combo');
    const [a, b] = [fight(level, r.id, false), fight(level, r.id, true)];
    const i = a.rows.findIndex((x, k) => x !== b.rows[k]);
    check(i < 0 && b.flips >= 6 && b.inside >= 4 && b.said && !at.went, `${label} SWITCH: ${r.id}, the switch thrown ${b.flips} times (${b.inside} inside the move), ${i < 0 ? `${a.rows.length} frames of the fight the same` : `frame ${i} differs:\n       ${a.rows[i]}\n       ${b.rows[i]}`}${b.said ? '' : '; the label, the address or the body does not follow'}${at.went ? '; the page loaded again' : ''}`);
    if (family === 'machine') {
      const T = open(level, '&phase=2&do=state:break&loop=1&anatomy=0');
      T.P.live = false;
      T.P.flip();
      const q = new URL(at.went ?? site).searchParams;
      check(q.get('anatomy') === 'a' && q.get('level') === level && q.get('phase') === '2' && q.get('do') === 'state:break' && q.get('loop') === '1' && q.get('stage') === 'lab', `${label} SWITCH: with no live switch the page loads again at the same row (${at.went})`);
    }
  }
}

/** One move and the cuts after it, seeded, the hero guarding and cutting; `flip`: the version changes under it. */
function fight(level, id, flip) {
  const S = open(level, '&anatomy=0'), { G, d, p, P, g } = S;
  G.allowHitstop = true;
  // (his mind and the hero's hands on one stream, what is only drawn on another: the drawn body may roll for its own dust)
  const mind = mulberry32(77), fx = mulberry32(5);
  let deep = 0;
  Math.random = () => (deep > 0 ? mind() : fx());
  const own = (o, k) => { const f = o[k].bind(o); o[k] = (...a) => { deep++; try { return f(...a); } finally { deep--; } }; };
  if (d.brain) own(d.brain, 'update');
  else own(d, '_brain');
  own(p, 'update');
  own(g.flow, 'update');
  for (let K = d.fx; K && K !== Object.prototype; K = Object.getPrototypeOf(K)) {
    for (const k of Object.getOwnPropertyNames(K)) {
      if (k === 'constructor' || typeof Object.getOwnPropertyDescriptor(K, k).value !== 'function' || Object.prototype.hasOwnProperty.call(d.fx, k)) continue;
      const f = d.fx[k];
      d.fx[k] = function (...a) { const was = deep; deep = 0; try { return f.apply(this, a); } finally { deep = was; } };
    }
  }
  const rows = [], r6 = (x) => Math.round(x * 1e6) / 1e6, says = () => ({ now: P.panel.vNew.classList.contains('on') ? 'a' : '0', old: P.panel.vOld.classList.contains('on') });
  let flips = 0, inside = 0, said = true;
  P.pick(id, 1);
  for (let i = 0; i < 6 * 60; i++) {
    if (flip && i % 17 === 11) {
      if (doing(d) && P.ph === 'run') inside++;
      P.flip();
      flips++;
      const l = says();
      if (l.now !== P.version || l.old === (l.now === 'a') || new URL(at.href).searchParams.get('anatomy') !== P.version) said = false;
    }
    if (i > 200 && i % 24 === 0) G.input.click(0);
    if (i % 90 === 60) G.input.press(1);
    if (i % 90 === 75) G.input.up(1);
    G.tick(DT);
    if (flip && d.stepEnd && (P.version !== '0') !== !!d.drawn?.on && i % 17 === 13) said = false; // (the body that is drawn is the one the label names)
    const s = d._hs?.[1] ?? d.hurtSpheres?.[1] ?? { x: 0, y: 0, z: 0 };
    // (his height in the fight: how high he is drawn is the drawn body's own)
    rows.push([d.mode ?? d.state, doing(d) ?? '-', r6(d.brain?.act?.t ?? d.brain?.modeT ?? d.move?.t ?? d.time ?? 0), r6(d.position.x), r6(d.drawn?.on ? d.drawn.high.a : d.position.y), r6(d.position.z), r6(d.yaw), r6(d.hp), r6(d.posture), p.state, r6(p.position.x), r6(p.position.z), r6(s.x), r6(s.y), r6(s.z), P.ph].join('|'));
  }
  return { rows, flips, inside, said };
}

if (parts.includes('page') && levels.includes('ash')) {
  const S = open('ash', '&anatomy=0'), { G, g, d, P, p } = S;
  const key = (code, o = {}) => fireWin('keydown', { code, target: { tagName: 'BODY' }, ...o });
  G.run(0.5);
  check(key('KeyQ') && P.version === 'a' && P.panel.bar.classList.contains('new'), 'PAGE: Q draws the new body, and the key never reaches the game');
  G.tick(DT);
  check(d.drawn?.on === true, 'PAGE: … on the next step');
  // one instant in both bodies: time stands, the fight does not move, the pose does
  P.pick('move:plumThrust', 1);
  until(S, () => d.mode === 'act' && d.brain.act.t > 0.5, 6);
  key('KeyP');
  check(P.paused && P.panel.pauseB.classList.contains('on'), 'PAGE: P stops time, and PAUSE is lit');
  G.run(0.1);
  const pose = () => [d.rig.chest, d.rig.arms.R.upper, d.rig.legs.L.thigh].flatMap((o) => o.quaternion.toArray()), far = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
  const t0 = g.time, neu = pose(), act = d.brain.act.t;
  key('KeyQ');
  G.run(0.1);
  const old = pose(), oldLabel = P.version;
  key('KeyQ');
  G.run(0.1);
  check(g.time === t0 && d.brain.act.t === act && oldLabel === '0' && P.version === 'a' && far(neu, pose()) < 1e-9 && far(neu, old) > 1e-4, `PAGE: paused, the version changes the body and nothing else (a joint ${far(neu, old).toFixed(3)} apart)`);
  key('Period');
  G.tick(DT);
  G.tick(DT);
  G.tick(DT);
  check(Math.abs(g.time - t0 - DT) < 1e-6 && P.paused, `PAGE: one frame on is one frame (${((g.time - t0) * 1000).toFixed(1)} ms)`);
  key('KeyP');
  key('KeyZ');
  const t1 = g.time;
  G.run(1);
  check(Math.abs(g.time - t1 - 0.5) < 0.02, `PAGE: half speed is half speed (${(g.time - t1).toFixed(2)} s in 1)`);
  P.setSpeed(1);
  // paused in PREVIOUS, NEW comes on in the frozen frame too
  P.flip('0');
  P.pick('move:plumThrust', 1);
  until(S, () => d.mode === 'act' && d.brain.act.t > 0.5, 6);
  P.pause(true);
  G.run(0.05);
  const was = pose(), t2 = g.time;
  P.flip();
  G.run(0.1);
  check(g.time === t2 && d.drawn?.on && far(was, pose()) > 1e-4, `PAGE: paused in PREVIOUS, NEW is seen in the same frame (a joint ${far(was, pose()).toFixed(3)} apart)`);
  // … and is called what it is: a body that was not on from the start. From the next start it is the one that always was
  const note = () => (P.panel.note.classList.contains('bp-hide') ? '' : P.panel.noteText.textContent);
  const lines = [note(), (P.flip(), note()), (P.flip(), note()), (P.pause(false), note())];
  check(/part PREVIOUS/.test(lines[0]) && !lines[1] && lines[2] === lines[0] && !lines[3], `PAGE: … and the strip says it is not NEW's own pose yet, as long as it is looked at (${lines.map((x) => x.slice(0, 24) || '-').join(' | ')})`);
  P.pause(false);

  // the hero: walked by the page, then the player's
  P.setLoop(false);
  P.pick('state:circle', 1);
  until(S, () => P.ph === 'run', 4);
  const a0 = Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z);
  let swept = 0, last = a0, near = 9, away = 0;
  for (let i = 0; i < 200; i++) {
    G.tick(DT);
    const a = Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z);
    swept += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
    near = Math.min(near, gap(S));
    away = Math.max(away, gap(S));
  }
  check(swept > 2.5 && near > 2 && away < 5, `PAGE: the page runs the hero round him (${swept.toFixed(1)} rad in 3.3 s, ${near.toFixed(1)} to ${away.toFixed(1)} m)`);
  G.input.axis = { x: 0, y: -1 };
  G.tick(DT);
  G.tick(DT);
  check(P.mine && P.axis === null, "PAGE: the player's stick takes the hero over");
  G.run(5);
  check(P.ph === 'run' && gap(S) < 12 && d.brain.act === null, `PAGE: … and he follows for as long as the player likes, throwing nothing (${gap(S).toFixed(1)} m)`);
  G.input.axis = { x: 0, y: 0 };

  // a move asked for from where they stand: he walks in, and throws it
  const short = P.cat.rows.find((r) => r.kind === 'move' && !r.arena && !r.to && r.phases.includes(1) && r.band[1] <= 4);
  P.loop = true;
  P.row = short;
  P.mine = true;
  d.position.x = d.position.z = 0;
  p.debug.teleport(0, 9);
  P._begin();
  G.run(0.1);
  const ok = until(S, () => d.brain.act?.name === short.name, 8);
  check(ok && gap(S) < 6 && P.mine, `PAGE: from 9 m off he comes in before he throws ${short.label} (${gap(S).toFixed(1)} m)`);
  P.setLoop(false);

  // the camera's sides: the stick is the screen's
  P.again();
  G.run(1);
  P.setSide('left');
  G.run(0.4);
  const V = g.viewOverride;
  check(V && V.pos.x > d.position.x + 2, `PAGE: his left side: the camera stands at his left (${V?.pos.x.toFixed(1)})`);
  G.input.axis = { x: 0, y: 1 };
  const into = g.input.moveAxis();
  check(into.x < -0.95 && Math.abs(into.y) < 0.05, `PAGE: … and up on the stick is away from it (${into.x.toFixed(2)}, ${into.y.toFixed(2)})`);
  G.input.axis = { x: 0, y: 0 };
  P.setSide(null);
  check(g.viewOverride === null, "PAGE: … and the game's own camera is given back");

  // the normal fight, and out of it
  key('KeyG');
  let acts = 0, had = null;
  for (let i = 0; i < 12 * 60; i++) { G.tick(DT); if (d.brain.act && d.brain.act !== had) { had = d.brain.act; acts++; } }
  check(P.foe === 'fight' && acts >= 2 && p.alive && new URL(at.href).searchParams.get('foe') === 'fight', `PAGE: the normal fight: ${acts} moves in 12 s, the hero unhurt`);
  key('KeyG');
  G.run(1);
  check(P.foe === 'passive' && !d.debug.aiEnabled && !d.brain.act, 'PAGE: … and he stands again');
  // an end he does not come back from by himself: the page stands him up
  d.debug.kill();
  check(until(S, () => d.mode === 'foot' && g.state === 'boss' && d.hp === d.maxHp, 12), 'PAGE: he falls, and stands up again; no victory screen');
  // the menu: the search, a row, the boss list
  const R = P.panel;
  R.find('plum');
  check(R.rows.filter((r) => r.seen).length >= 1 && R.rows.filter((r) => r.seen).length < 8, `PAGE: the search (${R.rows.filter((r) => r.seen).map((r) => r.r.label).join(', ')})`);
  R.rows.find((r) => r.seen).b.click();
  check(P.row === R.rows.find((r) => r.seen).r && P.ph === 'set', 'PAGE: a row clicked plays');
  check(R.boss.children.length === H.LEVELS.length, `PAGE: ${R.boss.children.length} bosses to choose from`);
  P.goTo('ring');
  check(/level=ring/.test(at.went) && /bossPractice=1/.test(at.went) && !/do=/.test(at.went) && /stage=lab/.test(at.went), `PAGE: another boss is another page (${at.went})`);
  // the game's own lists: another boss is his practice, the title and the Lab are the game
  P.phase = 3;
  P.dist = 4;
  const q = (u) => new URL(u).searchParams, field = q(P.fieldUrl(`${site}?level=fox`)), same = q(P.fieldUrl(`${site}?level=ash`)), OWN = ['bossPractice', 'do', 'phase', 'loop', 'foe', 'hero', 'part', 'dist', 'speed', 'cam'];
  check(field.get('level') === 'fox' && field.get('bossPractice') === '1' && field.get('anatomy') === P.version && !['do', 'phase', 'dist'].some((k) => field.has(k)) && same.get('do') === P.row.id && same.get('phase') === '3', "PAGE: … the game's own level list keeps to the practice, not to this boss's move and phase");
  P.loop = true;
  P.setSide('back');
  const outs = [P.fieldUrl(`${site}?level=ash&stage=lab`, false), P.gameUrl(at.href)].map(q);
  check(outs.every((o) => o.get('level') === 'ash' && o.get('stage') === 'lab' && !OWN.some((k) => o.has(k))), `PAGE: QUIT TO TITLE and the Lab leave it (${P.gameUrl(at.href)})`);
  P.setSide(null);
  P.loop = false;
  P.dist = 0;
  // the brackets walk the list; a typed letter is a letter
  const r0 = P.row;
  key('BracketRight');
  check(P.row !== r0 && P.row, `PAGE: ] is the next one (${P.row?.label})`);
  check(!fireWin('keydown', { code: 'KeyQ', target: { tagName: 'INPUT', type: 'search' } }), 'PAGE: a letter typed in the search is not a command');
  // his walk asked for in the middle of a fight: he stands and walks, he does not throw
  P.setFoe('fight');
  G.run(1);
  P.pick('state:circle');
  check(P.foe === 'passive' && until(S, () => P.ph === 'run', 6) && !d.brain.act, 'PAGE: a movement asked for in the fight is played by one who stands');

  // a link with a wrong name in it says so, for as long as it takes to read once the page is up; what is drawn is what the label says
  const says = (S) => ({ version: S.P.version, label: S.P.panel.vNew.classList.contains('on') ? S.P.panel.vNew.textContent : 'PREVIOUS', note: S.P.note?.text ?? '', row: S.P.row, open: S.P.panel.open });
  const lost = open('cinderwood', '&phase=2&do=move:plumThrust', false, 'nosuch'), l = says(lost);
  check(/no level "nosuch"/.test(l.note) && l.row === null && l.open && /level=cinderwood/.test(at.href) && lost.g.state === 'boss', `PAGE: a level there is none of: "${l.note}", the menu open`);
  lost.G.run(8);
  const still = !!lost.P.note;
  lost.G.run(8);
  check(still && !lost.P.note, 'PAGE: … it stays to be read, and goes');
  for (const [name, version, label] of [['zzz', '0', 'PREVIOUS'], ['hauler', '0', 'PREVIOUS'], ['walk', 'walk', /^NEW walk/], ['ALL', 'a', /^NEW(?! \w)/]]) {
    const A = open('ash', `&anatomy=${name}`), s = says(A);
    A.G.run(0.2);
    check(s.version === version && (label.test?.(s.label) ?? s.label === label) && (version === '0') === /is no new version/.test(s.note) && !!A.d.drawn?.on === (version !== '0'), `PAGE: anatomy=${name} is called ${s.label}${s.note ? ` ("${s.note}")` : ''}`);
  }
  const boot = open('ash', '&do=move:nosuch', false, 'ash');
  boot.P.ph = 'boot';
  for (let i = 0; i < 20 * 60; i++) boot.P.panel.update(DT);
  check(/has no "move:nosuch"/.test(boot.P.note?.text ?? ''), 'PAGE: what a wrong link says waits for the page to be up');
  // NEW switched on inside a move is, from the next start, the NEW that was always on
  const second = (from, to = null) => {
    // 40 steps into the second round, the switch thrown 40 steps into the first; the same dice on the same step
    const T = open('ash', `&anatomy=${from}`), R = T.d.rig, dice = Math.random;
    let on = 0;
    T.P.setLoop(true);
    T.P.pick('move:plumThrust', 2);
    for (let i = 0, c = 0; i < 1500 && !(c === 1 && on === 40); i++) {
      Math.random = mulberry32(i);
      T.G.tick(DT);
      if (T.P.count !== c) [c, on] = [T.P.count, 0];
      if (T.P.ph === 'run' && ++on === 40 && !c && to) T.P.flip(to);
    }
    Math.random = dice;
    T.d.object3d.updateMatrixWorld(true);
    return { v: T.P.version, at: [R.chest, ...['R', 'L'].flatMap((k) => [R.arms[k].fore, R.arms[k].wrist, R.legs[k].shin, R.legs[k].foot])].filter(Boolean).flatMap((o) => o.matrixWorld.elements.slice(12, 15)) };
  };
  const [ever, late, before] = [second('a'), second('0', 'a'), second('0')];
  check(ever.v === 'a' && late.v === 'a' && ever.at.length >= 21 && far(ever.at, late.at) < 0.005 && far(ever.at, before.at) > 0.005, `PAGE: NEW switched on inside a move is from the next start the one that was always on (${far(ever.at, late.at).toFixed(3)} m apart; from PREVIOUS ${far(ever.at, before.at).toFixed(3)} m)`);
  check(!errors.length, `PAGE: no error${errors.length ? `: ${errors[0].slice(0, 500)}` : ''}`);
}

if (process.env.GCD_LOUD === '1') out(`${(process.resourceUsage().maxRSS / 1048576).toFixed(1)} GB at most`);
out(fails ? `${fails} FAILED` : `boss practice: ${levels.length} bosses ok`);
process.exit(fails ? 1 : 0);
