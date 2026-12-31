// The Hauler's drawn body (`?anatomy=`, the piece `hauler`; src/entities/enemies/hauler/drawn.js, ADR-boss-anatomy).
//   TWIN    told to copy the joints the fight is played on (`exact`) it draws the same figure to the last digit: every plate,
//           through every move, a break, a death, a reset; and nothing of it is left on him once the switch is off
//   FIGHT   a seeded fight with his AI on, the hero striking, guarding and rolling: the same frame for frame with the switch
//           at `0` and at `a` (his place, heading, health, posture, move and clock, the points and hurt spheres the fight reads,
//           the hero, what is said on the events, and how many times Math.random was called)
//   BARS    every move in every phase and every state, as scripts/bosses/haulerMeter.mjs measures them: nothing of him under the
//           road, no sole that stands pulled along it, no joint that jumps, never hanging over it, his hips turned with his feet,
//           and a blow's fist, foot or front at the hero or nearer him than the old body's (the table: that script's own command)
//   CUTS    the same bars where a fight cuts him short: parried as his blow lands, broken or killed in the middle of a kick, a
//           stride, a flight or a fold (every one of them, not these few: the meter's `--cuts=all`)
//
// usage: node tests/integration/haulerMotion.mjs <repoRoot> [twin|fight|bars|cuts|all]   (GCD_SECS, GCD_SEEDS; two: twin,fight)
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.'), WHAT = process.argv[3] || 'all';
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
// (as in the game: the browser's defaults, not the older ones the headless suites keep)
const u = new URL('http://localhost:5173/');
globalThis.location = { href: u.href, search: '', hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (not allowed: as it is) */ }
const errors = [];
if (process.env.GCD_LOUD !== '1') {
  console.log = () => {};
  console.warn = console.error = (...a) => { errors.push(a.map((x) => x?.stack ?? String(x)).join(' ')); };
}
const { meter, MOVES, STATES, BAR } = await import(pathToFileURL(path.join(ROOT, 'scripts/bosses/haulerMeter.mjs')).href);
const M = await meter(ROOT), { H } = M, DT = 1 / 60;
const env = process.env;

// ---------------------------------------------------------------------------------------------------- TWIN
function twin() {
  const S = M.stage('0'), { G, d, h, p } = S;
  const plates = []; // [mesh, the joint it was built on]
  h.root.traverse((o) => { if (o.isMesh && !o.userData.rigidBatch && o.parent !== h.root) plates.push([o, o.parent]); });
  M.setLook('anatomy', 'a');
  G.tick(DT);
  assert(!!h.drawn && plates.every(([m, a]) => m.parent !== a), `TWIN: ${plates.length} plates change hands with the switch on`);
  h.drawn.exact = true;
  const A = new H.THREE.Matrix4();
  let frames = 0, worst = 0, where = '', shown = 0;
  const seen = (x) => { for (let n = x; n && n !== h.root; n = n.parent) if (!n.visible) return false; return true; };
  const same = (label) => {
    frames++;
    for (const [m, a] of plates) {
      const on = seen(a);
      let e = on === seen(m.parent) ? 0 : 1e3;
      if (on && !e) {
        shown++;
        const x = A.multiplyMatrices(a.matrixWorld, m.matrix).elements, y = m.matrixWorld.elements;
        for (let k = 0; k < 16; k++) e = Math.max(e, Math.abs(x[k] - y[k]));
      }
      if (!(e <= worst)) (worst = e), (where = `${label} ${a.name}`);
    }
  };
  const run = (n, label, each) => { for (let i = 0; i < n; i++) { if (each?.() === false) return; p.hp = p.maxHp; G.tick(DT); same(label); } };
  for (let ph = 1; ph <= 3; ph += 2) {
    if (ph > 1) d.enterPhase(ph);
    run(30, `phase ${ph}`);
    for (const n of MOVES) {
      M.home(S, n === 'charge' || n === 'drift' ? 14 : 4.5);
      if (d.debug.trigger(n) === false) continue;
      run(600, `${n} P${ph}`, () => !!d.move);
      run(12, `${n} P${ph}, after`);
    }
    M.home(S, 9);
    d.debug.setAI(true);
    run(150, `his AI P${ph}`);
    d.debug.setAI(false);
    d.debug.postureBreak();
    run(240, `break P${ph}`);
  }
  d.debug.kill();
  run(120, 'death');
  d.debug.reset();
  run(20, 'reset');
  assert(worst < 1e-5 && shown > 1e5, `TWIN: ${frames} frames, the drawn figure is the old one (worst ${worst.toExponential(1)} m${worst > 1e-5 ? ' at ' + where : ''})`);
  M.setLook('anatomy', '0');
  G.tick(DT);
  assert(h.drawn === null && plates.every(([m, a]) => m.parent === a) && !h.root.getObjectByName('hauler:drawn'), 'SAFE: the switch off leaves one body, as built');
}

// ---------------------------------------------------------------------------------------------------- FIGHT
/** A fight from one seed, everything the fight reads or says in every frame as text. */
function fight(look, seed, secs) {
  const S = M.stage(look, { seed }), { G, game, d, h, p } = S;
  G.allowHitstop = true;
  const roll = M.mulberry32(seed * 104729 + 11), hero = M.mulberry32(seed * 31 + 7);
  let draws = 0, turn = 0, due = false;
  Math.random = () => { draws++; return roll(); };
  const E = [], r6 = (x) => Math.round(x * 1e6) / 1e6, rows = [], modes = new Set();
  G.watch = (n) => { if (/^(combat|dragon|player):/.test(n)) E.push(n); };
  d.debug.setAI(true);
  const v3 = (v) => `${r6(v.x)},${r6(v.y)},${r6(v.z)}`, hs = [];
  for (let i = 0; i < secs * 60; i++) {
    const r = hero(), dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
    if (dist > 4) G.input.hold('KeyW');
    else G.input.release('KeyW');
    if (i % 17 === 0 && r < 0.5) G.input.click(0);
    if (i % 41 === 0) (r < 0.5 ? G.input.tap('Space') : G.input.click(2));
    if (i % 240 === 239 && d.hp < d.maxHp * 0.3 && i < secs * 45) d.hp = d.maxHp * 0.6;
    if (i === secs * 20 || i === secs * 40) d.enterPhase(d.phase + 1);
    if (i % 900 === 899) due = true;
    if (due && h.mode === 'robot') (due = false), d.debug.postureBreak(); // (only standing, as in play)
    else if (!d.broken) d.posture = Math.min(d.posture, d.maxPosture * 0.6); // (or this hero breaks him every few seconds)
    if (i % 60 === 30 && !d.move && !d.broken) d.debug.trigger(MOVES[(seed * 7 + turn++) % MOVES.length]); // (every one of his moves comes round)
    p.hp = p.maxHp;
    G.tick(DT);
    modes.add(h.mode).add(d.move?.name ?? d.state);
    const P = h.P, n = h.hurtPoints(hs).length;
    rows.push([
      h.mode, d.state, d.move?.name ?? '-', r6(d.move?.t ?? 0), v3(d.position), r6(d.yaw), r6(h.alt), r6(h.clipT), r6(d.hp), r6(d.posture),
      ...[...P.fist, ...P.foot, ...P.heel, P.head, P.chest, ...P.cell, ...P.pod, ...P.stack, ...P.gun].map(v3),
      hs.slice(0, n).map((s) => `${v3(s)},${r6(s.r)}`).join(), p.state, v3(p.position), r6(p.hp), draws, E.splice(0).join(' '),
    ].join('|'));
  }
  if (env.GCD_SEEN) {
    let was = '';
    out(`     seed ${seed}: ${rows.map((r) => r.split('|').slice(0, 3).join('/')).map((x, i) => (x === was ? '' : (was = x, `${(i / 60).toFixed(2)} ${x}`))).filter(Boolean).join('  ')}`);
  }
  return { rows, on: !!h.drawn, seen: modes.size };
}
function parity() {
  const secs = Number(env.GCD_SECS ?? 45);
  for (const seed of (env.GCD_SEEDS ?? '1,2').split(',').map(Number)) {
    const a = fight('0', seed, secs), b = fight(env.GCD_LOOK ?? 'a', seed, secs);
    let i = 0;
    while (i < a.rows.length && a.rows[i] === b.rows[i]) i++;
    const same = i === a.rows.length, A = a.rows[i]?.split('|'), B = b.rows[i]?.split('|');
    assert(b.on && !a.on && same, `FIGHT seed ${seed}: ${secs} s, ${a.seen} of his forms, moves and states, ${same ? 'every frame the same' : `apart from ${(i / 60).toFixed(2)} s: ${A.map((x, k) => (x === B[k] ? '' : `${k}: ${x} / ${B[k]}`)).filter(Boolean).slice(0, 4).join('  ')}`}`);
  }
}

// ---------------------------------------------------------------------------------------------------- BARS
/** The worst of each measure over some takes, against its bar (the meter's BAR: metres, seconds, degrees). */
function ledger(tag) {
  const W = {};
  const note = (k, x, lim, at) => { if (!(x - lim <= (W[k]?.over ?? -1e9))) W[k] = { over: x - lim, x, lim, at }; };
  const say = (k, what, u = 'm') => { const w = W[k]; assert(w.over <= 0, `${tag}: ${what} (worst ${Math.abs(w.x).toFixed(2)} ${u} of ${Math.abs(w.lim).toFixed(2)}: ${w.at})`); };
  return {
    note, say,
    /** What the meter says of a take of the drawn body; `jump` the most a joint of it may. */
    body(n, x, jump) {
      note('under', x.under, BAR.under, `${n} ${x.underT.toFixed(2)} s ${x.underK}`);
      note('slide', x.slide, BAR.slide, `${n} ${x.slideT.toFixed(2)} s ${x.slideK}`);
      note('float', x.float, BAR.float, `${n} ${x.floatT.toFixed(2)} s`);
      note('jump', x.jump, jump, `${n} ${x.jumpT.toFixed(2)} s ${x.jumpK}`);
      note('twist', x.twist, BAR.twist, `${n} ${x.twistT.toFixed(2)} s ${x.twistK}`);
      note('legs', -x.near, -BAR.legs, `${n} ${x.nearT.toFixed(2)} s`);
    },
    all(takes) {
      say('under', `${takes}, nothing of him goes under the road`);
      say('slide', 'a sole that stands stays where it stands');
      say('jump', 'no joint jumps');
      say('float', 'he does not hang over the road', 's');
      say('twist', 'his hips turn with his feet', 'deg');
      say('legs', 'one leg goes round the other, not through it');
    },
  };
}
/** A blow's limb swings through the same arc at 1.6 and 1.85 instead of 1.2 times the clip's pace in phases 2 and 3 (tuning.js),
 *  and leaves the way it was going by the square of that. */
const PACE = [0, 1, 1.6 / 1.2, 1.85 / 1.2], FOLDS = MOVES.slice(10);
function bars() {
  const wide = new Map();
  for (let ph = 1; ph <= 3; ph++) {
    const S = M.stage('a'), L = ledger(`BARS P${ph}`), list = ph === 1 ? [...MOVES, ...STATES] : MOVES; // (a state is the same in every phase)
    M.setPhase(S, ph);
    let blows = 0;
    for (const n of list) {
      const R = M.take(S, n);
      if (!R) { assert(false, `BARS P${ph}: ${n} is refused`); continue; }
      const r = M.report(R), fold = FOLDS.includes(n);
      // (or by what the old keys themselves do: his fists in the combo and the stomp)
      L.body(n, r.n, Math.max(BAR.jump * (fold ? 1 : PACE[ph] ** 2), fold ? 0 : r.o.jump + 0.01));
      for (const b of r.hits) {
        blows++;
        L.note('blow', b.n ?? 9, (b.o ?? 9) + 0.01, `${n} ${b.t.toFixed(2)} s ${b.part}`);
        if (b.n > 0.6) wide.set(`${n} ${b.part}`, Math.max(b.n, wide.get(`${n} ${b.part}`) ?? 0));
      }
    }
    L.all(`${list.length} takes`);
    L.say('blow', `${blows} blows, each as near the hero as the old body's or nearer`);
  }
  // (his fists and his heel pass over a man half his height: the keys' own, for whoever takes those on)
  out(`     blows that pass more than .6 m from the hero: ${[...wide].map(([k, x]) => `${k} ${x.toFixed(2)}`).join(', ')}`);
}

// ---------------------------------------------------------------------------------------------------- CUTS
/** What a fight does to him in the middle of something (the meter's `cut` says how they are written). */
const CUTS = [
  'parry:haymaker@#0', 'parry:combo@#1', 'parry:tJab@#0', 'parry:tOverhand@#0', 'parry:tString@#1', 'parry:tWheel@#0', 'parry:tAxe@#0',
  'break:stomp@0.85', 'break:tJab@0.55', 'break:tWheel@1', 'break:tAxe@1', 'break:run@0.9', 'break:charge@+5', 'break:dive@+2', 'break:wheelie@+10',
  'exec:stand@0.6', 'killed:stand@1.6', 'death:tJab@0.5', 'death:tAxe@0.5', 'death:run@0.7', 'death:charge@0.5', 'death:salvo@1.5',
];
function cuts() {
  const S = M.stage('a'), L = ledger('CUTS');
  M.setPhase(S, 1);
  for (const c of CUTS) {
    const R = M.cut(S, c);
    if (!R) { assert(false, `CUTS: ${c} never came`); continue; }
    // (killed as a vehicle he unfolds at the fold-in's pace, 24 frames for 27)
    L.body(c, M.report(R).n, BAR.jump * (/^death/.test(c) && FOLDS.some((n) => c.includes(n)) ? (27 / 24) ** 2 : 1));
  }
  L.all(`${CUTS.length} moves cut short`);
}

const t0 = performance.now();
for (const [n, f] of [['twin', twin], ['fight', parity], ['bars', bars], ['cuts', cuts]]) {
  if (WHAT !== 'all' && !WHAT.split(',').includes(n)) continue;
  try {
    f();
  } catch (e) {
    assert(false, `${n} threw: ${e?.stack ?? e}`);
  }
}
const said = [...new Set(errors.map((e) => e.slice(0, 400)))];
assert(!said.length, `nothing thrown or warned${said.length ? `: ${said.length}\n  ${said.slice(0, 6).join('\n  ')}` : ''}`);
const cpu = process.cpuUsage();
out(`     (${((performance.now() - t0) / 1000).toFixed(1)} s; ${((cpu.user + cpu.system) / 1e6).toFixed(1)} s of the CPU's, with the build)`);
out(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);
