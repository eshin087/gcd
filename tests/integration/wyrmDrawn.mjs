// The body Vaelgrim is drawn with (`?anatomy=wyrm`, src/entities/dragon/drawn/; ADR-boss-anatomy), with his real sculpture on
// (scripts/bosses/wyrmStage.mjs). What is drawn must never reach what is fought.
//   FIGHT    a seeded fight with his mind on and the hero striking, guarding and rolling, through his three phases: with the
//            switch at `0` and at `a` the same frame for frame: every joint and point of the hidden drake, his hurt spheres, his
//            place, health and posture, his moves and their clocks, the hero, what lands, and every draw of Math.random
//   MOVES    … and every move of every phase by itself
//   SWITCH   … and with the switch flipped back and forth in the middle of the fight
//   SAFE     the switch off again: his sculpture is the shipped one to the last digit (its bones, its skin), nothing left on him
//   SHIPPED  (needs a second checkout: `shipped <root>`) with the switch at `0` that checkout and this one draw and play the
//            same: every bone of the sculpture too
//
// usage: node tests/integration/wyrmDrawn.mjs <repoRoot> <fight|moves|switch|safe|all|shipped> [other root]
//        (GCD_MOVES, GCD_PHASES, GCD_SECS, GCD_SEEDS)
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeStage, DT } from '../../scripts/bosses/wyrmStage.mjs';

const ROOT = path.resolve(process.argv[2] || '.'), WHAT = (process.argv[3] || 'all').split(','), OTHER = process.argv[4];
const env = process.env, out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
try { os.setPriority(5); } catch { /* (not allowed: as it is) */ }

// ------------------------------------------------------------------ one frame as a row of short sums
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
let h = 0;
const num = (x) => { F64[0] = x === 0 ? 0 : x; h = Math.imul(h ^ U32[0], 0x01000193); h = Math.imul(h ^ U32[1], 0x01000193); h ^= h >>> 15; };
const word = (s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); };
const sum = (f) => { h = 0x811c9dc5 | 0; f(); return (h >>> 0).toString(36); };
const vec = (v) => { num(v.x); num(v.y); num(v.z); if (v.w !== undefined) num(v.w); };
/** Every number of `o`, however deep (the rig's points: vectors, lists of them, flags). */
function deep(o, n = 0) {
  if (typeof o === 'number') num(o);
  else if (typeof o === 'boolean') num(o ? 1 : 0);
  else if (typeof o === 'string') word(o);
  else if (ArrayBuffer.isView(o) || Array.isArray(o)) for (const x of o) deep(x, n + 1);
  else if (o && typeof o === 'object' && !o.isObject3D && n < 6) for (const k of Object.keys(o)) deep(o[k], n + 1);
}

/** What the fight is, this frame: each part of it by itself, so that a difference says where it began. */
function row(st, E, draws, sculpture) {
  const { d, p } = st, a = d.brain.action, own = d.glb?.holder ?? null;
  const node = (o) => { if (o === own) return; vec(o.position); vec(o.quaternion); vec(o.scale); for (const c of o.children) node(c); };
  const r = [
    `${d.state} P${d.phase} ${a?.name ?? '-'} ${a?.phase ?? '-'} ${(a?.t ?? 0).toFixed(3)}`,
    'place ' + sum(() => { vec(d.position); num(d.yaw); deep(d.pose.vel ?? {}); }),
    'health ' + sum(() => { num(d.hp); num(d.posture ?? 0); }),
    'drake ' + sum(() => { vec(d.model.root.position); vec(d.model.root.quaternion); for (const c of d.model.root.children) node(c); }),
    'points ' + sum(() => deep(d.rig.pt)),
    'state ' + sum(() => deep(d.rig.s)),
    'spheres ' + sum(() => deep(d.hurtSpheres ?? d._hs ?? [])),
    'clocks ' + sum(() => { deep(a ? [a.i ?? 0, a.T ?? 0, a.k ?? 0, a.dur ?? 0] : 0); num(d.time); num(d.rig.time); }),
    'hero ' + sum(() => { word(p.state); vec(p.position); num(p.yaw); num(p.hp); num(p.stamina ?? 0); }),
    'events ' + sum(() => E.splice(0).forEach(word)),
    'draws ' + draws.n + ' ' + draws.last.toFixed(9),
  ];
  if (sculpture) {
    r.push('sculpture ' + sum(() => own?.traverse((o) => { vec(o.position); vec(o.quaternion); vec(o.scale); })));
    r.push('eyes ' + sum(() => deep(d.glb?.eyes ?? [])));
  }
  return r;
}

/** Math.random from one seed, counted. */
function dice(S, seed) {
  const f = S.mulberry32(seed >>> 0), D = { n: 0, last: 0 };
  Math.random = () => { D.n++; return (D.last = f()); };
  return D;
}

async function stage(root, look, seed) {
  const S = await stage.of(root);
  S.look('anatomy', look);
  const st = await S.open({ seed });
  st.E = [];
  st.G.watch = (n) => { if (/^(combat|dragon|player):/.test(n)) st.E.push(n); };
  return st;
}
stage.of = (root) => (stage.S ??= makeStage({ root }));

/** The hero's hands from a seed: he runs at him, strikes, guards and rolls. */
function hands(st, hero, i) {
  const { G, d, p } = st, roll = hero(), dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
  if (dist > 4) G.input.hold('KeyW');
  else G.input.release('KeyW');
  if (i % 17 === 0 && roll < 0.5) G.input.click(0);
  if (i % 41 === 0) (roll < 0.5 ? G.input.tap('Space') : G.input.click(2));
  p.hp = p.maxHp;
}

async function fight(root, look, seed, secs, { flip = null, sculpture = false } = {}) {
  const st = await stage(root, look, seed), { S, G, d, p } = st, hero = S.mulberry32(seed * 31 + 7), D = dice(S, seed * 7919 + 3), rows = [];
  G.allowHitstop = true;
  p.debug.noRiposte = false;
  d.debug.setAI(true);
  const n = secs * 60, moves = new Set();
  let worn = 0;
  for (let i = 0; i < n; i++) {
    if (i === Math.round(n / 3)) d.enterPhase(2);
    if (i === Math.round((2 * n) / 3)) d.enterPhase(3);
    if (d.hp < d.maxHp * 0.2) d.hp = d.maxHp * 0.5;
    if (flip) S.look('anatomy', flip(i));
    hands(st, hero, i);
    G.tick(DT);
    if (d.glb.body?.worn) worn++;
    if (d.brain.action) moves.add(d.brain.action.name);
    rows.push(row(st, st.E, D, sculpture));
  }
  return { rows, worn, moves: moves.size, err: d.glb.bodyErr };
}

const say = (a, b, i) => `${(i * DT).toFixed(2)} s (${a[i]?.[0]}): ${(a[i] ?? []).filter((x, k) => x !== b[i]?.[k]).map((x) => x.split(' ')[0]).join(', ')} differ`;
function same(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i]?.join() !== b[i]?.join()) return i;
  return -1;
}

const seeds = (env.GCD_SEEDS ?? '1,2').split(',').map(Number), secs = Number(env.GCD_SECS ?? 40), phases = (env.GCD_PHASES ?? '1,2,3').split(',').map(Number);

/** One look's frames of a scenario from a process of its own (what the code builds the first time it is asked is built in both). */
function apart(what, look) {
  return new Promise((res) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ROOT, 'rows'], { env: { ...env, GCD_WHAT: what, GCD_LOOK: look }, stdio: ['ignore', 'pipe', 'inherit'] });
    let s = '';
    p.stdout.setEncoding('utf8').on('data', (x) => (s += x));
    p.on('close', () => res(s.split('\n').filter((l) => l.startsWith('R ')).map((l) => JSON.parse(l.slice(2)))));
  });
}

/** (that process: `rows`) */
async function rows() {
  const look = env.GCD_LOOK ?? '0', say = (o) => out('R ' + JSON.stringify(o));
  if (env.GCD_WHAT === 'fight') for (const seed of seeds) {
    const f = await fight(ROOT, look === 'flip' ? '0' : look, seed, secs, { flip: look === 'flip' ? (i) => (i % 97 < 50 ? 'a' : '0') : null });
    f.rows.forEach((r) => say(r));
    say({ seed, worn: f.worn, moves: f.moves, err: !!f.err });
  }
  if (env.GCD_WHAT !== 'moves') return;
  const { GROUND, AIR } = await import('../../scripts/bosses/wyrmMeter.mjs');
  for (const phase of phases) {
    const st = await stage(ROOT, look, 100 + phase);
    for (const name of (env.GCD_MOVES ?? [...GROUND, ...AIR].join(',')).split(',')) {
      const D = dice(st.S, 7919 + phase * 31 + name.length), r = st.play({ name, phase, each: () => say(row(st, st.E, D)) });
      say({ name: `${name} P${phase}`, ok: !!r.ok, worn: +!!st.d.glb.body?.worn, err: !!st.d.glb.bodyErr });
    }
  }
}

/** Both looks of a scenario at once; each take's frames with what is said of it at its end. */
async function both(what, other = 'a') {
  const takes = (l) => { const t = []; let r = []; for (const x of l) if (Array.isArray(x)) r.push(x); else { t.push({ ...x, rows: r }); r = []; } return t; };
  const [a, b] = (await Promise.all([apart(what, '0'), apart(what, other)])).map(takes);
  return a.map((x, i) => [x, b[i] ?? { rows: [], worn: 0 }]);
}

async function parity() {
  for (const [a, b] of await both('fight')) {
    const i = same(a.rows, b.rows);
    assert(i < 0 && a.rows.length > 600 && !a.worn && b.worn > a.rows.length * 0.98 && !b.err, `FIGHT seed ${a.seed}: ${secs} s, ${a.moves} of his moves, ${a.rows.length} frames, ${a.rows.at(-1)?.at(-1)}: ${i < 0 ? 'every frame the same' : say(a.rows, b.rows, i)}`);
  }
}

// (each fight in a process of its own: the fire keeps the part of a puff it still owes from frame to frame, bulletFx.js, so
// a second fight in the same process began with what the first one left, and could draw one puff more)
async function flips() {
  const [a, b] = (await both('fight', 'flip'))[0], i = same(a.rows, b.rows);
  assert(i < 0 && a.rows.length === secs * 60 && !a.worn && b.worn > 0 && b.worn < b.rows.length && !b.err, `SWITCH: flipped every ${(50 / 60).toFixed(1)} s, worn ${b.worn} of ${b.rows.length} frames: ${i < 0 ? 'every frame the same' : say(a.rows, b.rows, i)}`);
}

async function moves() {
  let bad = 0, n = 0, frames = 0;
  for (const [a, b] of await both('moves')) {
    if (!a.ok) continue;
    n++;
    frames += a.rows.length;
    const i = same(a.rows, b.rows);
    if (i < 0 && b.worn && !b.err) continue;
    bad++;
    out(`     ${a.name}: ${i < 0 ? 'he does not wear it' : say(a.rows, b.rows, i)}`);
  }
  assert(n > 0 && !bad, `MOVES: ${n} takes, ${frames} frames, ${bad} apart`);
}

async function safe() {
  const st = await stage(ROOT, 'a', 5), { S, d, G } = st, mesh = d.glb.parts.mesh, was = d.glb.body?.was ?? { geometry: mesh.geometry, skeleton: mesh.skeleton };
  st.play({ name: 'swipe', phase: 1 });
  const on = mesh.geometry !== was.geometry && mesh.skeleton !== was.skeleton && d.glb.body?.worn;
  S.look('anatomy', '0');
  G.tick(DT);
  assert(on && mesh.geometry === was.geometry && mesh.skeleton === was.skeleton && !d.glb.body.worn, 'SAFE: its second skin goes on with the switch and off with it');
  // (two fights from one seed: in one of them he has worn it for a while)
  const after = async (look) => {
    const t = await stage(ROOT, '0', 6), rows = [];
    dice(t.S, 77);
    t.play({ name: 'clawCombo', phase: 2 });
    t.S.look('anatomy', look);
    t.play({ name: 'skyStrafe', phase: 2 });
    t.play({ name: 'tailLash', phase: 2 });
    t.S.look('anatomy', '0');
    for (const name of ['stomp', 'charge', 'wingBuffet']) t.play({ name, phase: 2, each: () => rows.push(row(t, t.E, { n: 0, last: 0 }, true)) });
    return rows;
  };
  const a = await after('0'), b = await after('a'), i = same(a, b);
  assert(a.length > 300 && i < 0, `SAFE: ... and nothing of it stays: ${a.length} frames after, ${i < 0 ? 'his sculpture the same as if it had never been on, bone for bone' : say(a, b, i)}`);
}

/** (a process of its own: `trace`) every frame of a fight and of some moves with the switch at 0, the sculpture's bones with it. */
async function trace() {
  const F = await fight(ROOT, '0', seeds[0], secs, { sculpture: true });
  for (const r of F.rows) out('R ' + r.join(' | '));
  const st = await stage(ROOT, '0', 9);
  for (const name of (env.GCD_MOVES ?? 'swipe,bite,tail,charge,stomp,skyStrafe,wingBuffet,eruptions').split(',')) {
    const D = dice(st.S, 17 + name.length);
    st.play({ name, phase: 2, each: () => out('R ' + name + ' ' + row(st, st.E, D, true).join(' | ')) });
  }
}

function shipped() {
  const run = (root) => {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), root, 'trace'], { env: { ...env, GCD_SEEDS: String(seeds[0]) }, encoding: 'utf8', maxBuffer: 1 << 30 });
    return (r.stdout ?? '').split('\n').filter((l) => l.startsWith('R '));
  };
  const a = run(path.resolve(OTHER)), b = run(ROOT);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = (a[i] ?? '').split(' | '), y = (b[i] ?? '').split(' | ');
  assert(a.length > 600 && a.length === b.length && i === a.length, `SHIPPED: ${a.length} frames against ${OTHER}: ${i === a.length && a.length === b.length ? 'every frame the same, bone for bone' : `apart at row ${i} of ${a.length}/${b.length}: ${x.filter((v, k) => v !== y[k]).slice(0, 4).join(' / ')}  against  ${y.filter((v, k) => v !== x[k]).slice(0, 4).join(' / ')}`}`);
}

const all = WHAT.includes('all');
const t0 = performance.now();
try {
  if (WHAT.includes('trace')) await trace();
  if (WHAT.includes('rows')) await rows();
  if (WHAT.includes('shipped')) shipped();
  if (all || WHAT.includes('safe')) await safe();
  if (all || WHAT.includes('fight')) await parity();
  if (all || WHAT.includes('switch')) await flips();
  if (all || WHAT.includes('moves')) await moves();
} catch (e) {
  assert(false, `threw: ${e?.stack ?? e}`);
}
if (!WHAT.includes('trace') && !WHAT.includes('rows')) out(`${fails ? `${fails} FAILED` : 'all good'} (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
// (whoever started it reads its rows: on Linux a pipe takes 64 KB at a time, and what still waits is lost with an exit)
process.stdout.write('', () => process.exit(fails ? 1 : 0));
