// THE FIGHTS' CLARITY PASS: four switches, each '0' (as before) until the owner picks: `?apart=` (ADR-fighters-apart),
// `?commit=` (ADR-straight-line), `?limbs=` (ADR-limb-memory), `?straight=` (ADR-straight-punch). The bosses are built as
// the page builds them (a `location` with no switches, set before any module loads), and each switch is flipped live.
//
//   switches  with no query all four are off, each waits in PENDING with a Lab row on every level it touches
//   apart     off it asks for the picture as it always was; on, the light comes up with the fight and goes with it, the
//             wyrm's level has none, and every lift is a gain (nothing of a boss is ever darkened by it)
//   commit    each boss's straight openers, the hero running aside from before them: they find him today, and with `a`
//             they go past him, for the spot he stood on at the glint; one who stands, or runs straight away, is hit as before.
//             And every move with a straight blow, in every phase, from the middle of its band: a hero who stands still is hit
//             by the same blows at the same moments (a heading held from the glint on sent the Turning Wheel past him). And a
//             roll aside 0.12 s before a straight blow earns its perfect dodge at least as often as before, though the blow
//             no longer follows him; a parry pressed then, out of a run round him, still meets it.
//             And a beam runs where it was aimed from every side: the figures are drawn leaning to the camera, and a beam
//             that started from the drawn eyes or palm passed a hero beside him on the screen by up to a metre
//   limbs     the moves whose limbs jumped most: the same contacts (when, where he stands, who is hurt), no jump longer
//             than today's, most of them gone; a pose only tried out leaves the animator's memory as it was
//   straight  the Snap Jab's fist keeps to one line out and back; the Fox Bite lands and is held with a long arm, at the
//             same moment, and still hits
//
// usage: node tests/integration/clarity.mjs <repoRoot> [switches,<level>,<level>...]   (default: all of it)
globalThis.location = new URL('http://localhost/?clarity');
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] ?? '.'), WHAT = process.argv[3] ?? 'all';
console.warn = () => {};
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);

const { makeHarness, mulberry32, DT } = await imp('tests/integration/moveHarness.mjs');
const { setLook, lookOf, PENDING, PICKED } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { DIM } = await imp('src/entities/player/model.js');

const DUELISTS = ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'];
const PARTS = WHAT === 'all' ? ['switches', ...DUELISTS] : WHAT.split(','), LEVELS = PARTS.filter((p) => p !== 'switches');
const odd = LEVELS.filter((l) => !DUELISTS.includes(l));
if (odd.length) { out(`FAIL no such level: ${odd.join(', ')}`); process.exit(1); }

/** The moves whose limbs jumped most before `?limbs=a` (2026-12-22), by level. */
const JUMPED = {
  ash: ['twinEmbers', 'fallingStar', 'windSpin'], starless: ['pushOpening', 'skyfall', 'litany'], ring: ['ironMountain', 'snapJab'],
  fox: ['foxBite', 'foxPearl'], grove: ['tapStone', 'lintel'], code: ['longLesson', 'streakHands', 'stormStep', 'skyTurns'],
  city: ['meteor'], veil: ['axeHeel', 'longStep'], foundry: ['benediction', 'sanctus'],
};
/** Straight blows a step aside is no answer to, though they keep their line too: drawn broad (a grab 2.2 - 2.4 m across, a
 *  beam swept across), or thrown from behind him, so that a hero who runs round the boss runs along it. */
const BROAD = new Set(['grasp', 'grip', 'wallStep', 'redGlare']);
/** The beams that leave his eyes or his palm (duelist/beamLine.js), phase 1: move -> does its perfect parry send it back? */
const BEAMS = { city: { stare: true, redGlare: false }, ring: { risingTide: false } };
/** Later phases' straight blows that once turned after a hero who ran round him, each its own way: a bolt still live as the next one turned him
 *  (one frame), a second palm aimed ahead of the hero, a wheel of guns fired out of a cartwheel to the side. level -> move -> its phase. */
const LATE = { starless: { chain: 4 }, ring: { twinTide: 3 }, code: { turningWheel: 2 } };
const LIMB = 0.22; // m: an elbow, a knee, the head or the trunk this far in one frame, with little before and after, is a jump
const HAND = 0.3; // m: a hand or a foot

// ---------------------------------------------------------------- the switches, and the light
if (PARTS.includes('switches')) {
  out('\n== the switches ==');
  const { LOOK_SWITCHES } = await imp('src/dev/labLooks.js');
  const { apartLook, apartStep, APART, APART_BOSS } = await imp('src/render/apart.js');
  const { commitOn } = await imp('src/entities/enemies/duelist/commit.js');
  const { limbMemoryOn } = await imp('src/entities/enemies/duelist/limbMemory.js');
  const { straightOn } = await imp('src/entities/enemies/duelist/straight.js');
  assert(!apartLook() && !commitOn() && !limbMemoryOn() && !straightOn(), 'with no query all four are off');
  for (const [name, levels] of [['apart', [...DUELISTS, 'interchange']], ['commit', DUELISTS], ['limbs', DUELISTS], ['straight', ['ring', 'fox']]]) {
    const row = LOOK_SWITCHES.find((s) => s[0] === name), picked = PICKED[name];
    assert(row && levels.every((l) => row[5].includes(l)) && !row[5].includes('cinderwood') && row[2] === '0' && (picked != null || (PENDING.includes(name) && row[7] === 'awaiting' && lookOf(name, '0') === '0')),
      `?${name}= has a Lab row on its ${levels.length} levels and ${picked != null ? `draws the owner's pick, ${picked}` : "waits for the owner's pick"}`);
  }

  out('\n== the fighters set apart ==');
  const vec = () => ({ v: null, set(...a) { this.v = a; } }), U = vec(), W = vec();
  const run = (look, id, secs, fighting, st = { k: 0 }) => { setLook('apart', look); for (let t = 0; t < secs; t += DT) apartStep(st, U, W, id, fighting, DT); return st; };
  const off = () => JSON.stringify(U.v) === '[1,1,0,1]' && W.v[0] === 0 && W.v[1] === 1 && W.v[3] === 0;
  run('0', 'ash', 2, true);
  assert(off(), "'0': the picture is drawn as it always was (the shader skips the look)");
  for (const id of Object.keys(APART_BOSS)) {
    const B = APART_BOSS[id];
    assert(B.gain >= 1 && B.sat >= 1, `${id}: his letters are lifted, never darkened (x ${B.gain}, colour x ${B.sat})`);
  }
  let st = run('a', 'ash', 1.5, true);
  assert(U.v[0] === APART_BOSS.ash.gain && U.v[2] === APART.a.edge && U.v[3] === 1 && W.v[0] === 0 && W.v[3] === 1, 'a: the boss lit and the gaps cut once the fight is on; the scenery as it was');
  st = run('b', 'ash', 1.5, true);
  assert(U.v[0] === APART_BOSS.ash.gain && U.v[3] === APART.b.world && W.v[0] === APART.b.grey, 'b: the same, and the scenery turned down');
  let last = U.v[3], smooth = true;
  for (let t = 0; t < 2; t += DT) { apartStep(st, U, W, 'ash', false, DT); if (U.v[3] < last - 1e-9 || U.v[3] - last > 0.05) smooth = false; last = U.v[3]; }
  assert(off() && smooth, 'after the fight the light comes back smoothly, all the way');
  run('b', 'cinderwood', 2, true);
  assert(off(), "the wyrm's level is left alone");
  st = { k: 0 };
  setLook('apart', 'b');
  for (const dt of [0, NaN, undefined, 5]) apartStep(st, U, W, 'ash', true, dt);
  assert([...U.v, ...W.v].every(Number.isFinite), 'an odd frame time never puts a NaN on the screen');
  setLook('apart', null);
}

// ---------------------------------------------------------------- the fights
const H = LEVELS.length ? await makeHarness(ROOT) : null;
const V = H?.THREE.Vector3;

/** A level's boss, awake, his own choices off. */
function stage(level) {
  Math.random = mulberry32(5);
  const G = H.build(level), { game } = G, d = game.dragon, p = game.player;
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true; // (no HP is lost, but every blow that gets through still reports: `hurt` below counts those)
  G.run(0.5);
  const S = { G, game, d, p, input: G.input, hurt: 0, by: new Set(), good: 0 }, take = p.takeHit;
  for (const e of ['player:perfectDodge', 'player:parry']) game.events.on(e, () => { S.good++; });
  for (const e of ['player:hurt', 'player:guardBreak']) game.events.on(e, () => { S.hurt++; });
  p.takeHit = function (h) { const n = S.hurt, r = take.call(p, h); if (S.hurt > n) S.by.add(h?.attack); return r; };
  return S;
}
/** Back to the same start: he at the middle, the hero `dist` m in front of him (up the screen, or on the bearing `yaw`), both at rest. */
function reset({ G, d, p, input }, dist, yaw = Math.PI, secs = 0.6) {
  input.axis = { x: 0, y: 0 };
  Math.random = mulberry32(77);
  d.position.set(0, 0, 0);
  d.yaw = yaw;
  G.run(secs, () => p.debug.teleport(yaw === Math.PI ? 0 : Math.sin(yaw) * dist, yaw === Math.PI ? -dist : Math.cos(yaw) * dist));
}
/** A joint in his own frame (turned with him), or in the world's (`own` false), m. */
function joint(d, o, y = 0, own = true) {
  const v = new V(0, y, 0).applyMatrix4(o.matrixWorld).sub(d.position);
  if (!own) return v;
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
  return v.set(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}
/** His body as posed, without the hit's lean. */
function posed(d, read) {
  const on = d.lean?.on;
  if (d.lean) d.lean.on = false;
  d.rig.root.updateMatrixWorld(true);
  const r = read(d.rig);
  if (d.lean) d.lean.on = on;
  d.rig.root.updateMatrixWorld(true);
  return r;
}

/** One move of a stage: its contacts, and every jump of a limb. */
function play(S, name) {
  const { G, d, p } = S;
  reset(S, 3);
  if (!d.debug.trigger(name)) return null;
  const A = d.brain.act, seen = new Set(), hits = [], F = [];
  let b = null, rx = 0, rz = 0, was = -1;
  S.hurt = 0;
  for (let n = 0; n < 900 && d.brain.act === A; n++) {
    G.tick(DT);
    A.beats.forEach((x, i) => {
      if (seen.has(i) || A.t < x.impact - 1e-6) return;
      seen.add(i);
      hits.push([i, +A.t.toFixed(4), +d.position.x.toFixed(3), +d.position.z.toFixed(3), S.hurt].join());
    });
    if (S.game.time === was) continue;
    was = S.game.time;
    const at = (o, y) => joint(d, o, y, false);
    const c = posed(d, (r) => ({ pelvis: at(r.pelvis), chest: at(r.chest), head: at(r.head, 0.13), hR: at(r.arms.R.fore, -DIM.foreArm), hL: at(r.arms.L.fore, -DIM.foreArm), eR: at(r.arms.R.fore), eL: at(r.arms.L.fore), kR: at(r.legs.R.shin), kL: at(r.legs.L.shin), fR: at(r.legs.R.foot), fL: at(r.legs.L.foot) }));
    const dx = d.position.x - rx, dz = d.position.z - rz, m = {};
    // (how far each went this frame, his own travel left out, or kept in for a foot that stands; a teleport is no jump)
    for (const e in c) m[e] = !b || Math.hypot(dx, dz) > 0.5 ? 9 : Math.min(c[e].distanceTo(b[e]), Math.hypot(c[e].x + dx - b[e].x, c[e].y - b[e].y, c[e].z + dz - b[e].z)) * (d.drawScale ?? 1);
    F.push(m);
    b = c;
    rx = d.position.x;
    rz = d.position.z;
  }
  let jumps = 0, worst = 0;
  for (let i = 1; i < F.length - 1; i++) {
    let any = false;
    for (const e in F[i]) {
      const v = F[i][e];
      if (v < 5 && v > (e[0] === 'h' && e !== 'head' || e[0] === 'f' ? HAND : LIMB) && F[i - 1][e] < v * 0.55 && F[i + 1][e] < v * 0.55) { any = true; worst = Math.max(worst, v); }
    }
    if (any) jumps++;
  }
  return { hits, hurt: S.hurt, end: +A.end.toFixed(4), jumps, worst: Math.round(worst * 100) };
}

/** A straight opener against a hero who stands, runs round him, or runs away from his glint: hit?, how far its line at
 *  the impact passes from the spot the hero stood on at the glint, m, and how far he turned after the glint, degrees. */
function opener(S, name, way) {
  const { G, d, p, input } = S;
  reset(S, 2.6);
  const from = () => { const x = p.position.x - d.position.x, z = p.position.z - d.position.z, l = Math.hypot(x, z) || 1; return [x / l, z / l, l]; };
  const round = () => { const [x, z, l] = from(), k = Math.max(-0.6, Math.min(0.6, (l - 2.6) * 0.8)); input.axis = { x: -z - x * k, y: -(x - z * k) }; };
  if (way === 'run') G.run(0.25, round);
  if (!d.debug.trigger(name)) return null;
  const A = d.brain.act, b = A?.beats.find((x) => !x.feint && (x.def.damage ?? 0) > 0);
  if (!b || b.def.zone?.kind !== 'line' || b.def.leap) return null;
  let spot = null, glint = 0, off = null, y0 = 0, turn = 0;
  S.by.clear(); // (by the blow's own name: a copy's or a spell's blow beside it is not this one)
  for (let i = 0; i < 540 && d.brain.act === A && A.t <= b.end + 0.02; i++) {
    input.axis = { x: 0, y: 0 };
    if (b.flashed && !spot) { spot = { x: p.position.x, z: p.position.z }; glint = A.t; y0 = d.yaw; }
    if (way === 'run') round();
    else if (way === 'away' && spot && A.t >= glint + 0.2) { const [x, z] = from(); input.axis = { x, y: -z }; }
    G.tick(DT);
    if (spot && off === null) turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(d.yaw - y0), Math.cos(d.yaw - y0))));
    if (spot && off === null && A.t >= b.impact - 1e-6) off = Math.abs((spot.z - d.position.z) * Math.sin(d.yaw) - (spot.x - d.position.x) * Math.cos(d.yaw));
  }
  input.axis = { x: 0, y: 0 };
  d.brain.stop?.();
  return { hit: S.by.has(name), off: off ?? 9, turn: (turn * 180) / Math.PI };
}

/** A roll to `side`, or a parry (`act`), 0.12 s before the first blow lands, from standing or from running round him: a perfect dodge, a parry? */
function answers(S, name, pre, side, act = 'roll') {
  const { G, game, d, p, input } = S, aim = () => { game.mouseGround?.set?.(d.position.x, 0, d.position.z); };
  input.up(1);
  reset(S, 2.6);
  const from = () => { const x = p.position.x - d.position.x, z = p.position.z - d.position.z, l = Math.hypot(x, z) || 1; return [x / l, z / l, l]; };
  const round = () => { const [x, z, l] = from(), k = Math.max(-0.6, Math.min(0.6, (l - 2.6) * 0.8)); aim(); input.axis = { x: -z * side - x * k, y: -(x * side - z * k) }; };
  if (pre === 'circle') G.run(0.25, round);
  if (!d.debug.trigger(name)) return false;
  const A = d.brain.act, b = A.beats.find((x) => !x.feint && (x.def.damage ?? 0) > 0);
  let acted = false;
  S.good = 0;
  for (let i = 0; i < 540 && d.brain.act === A && A.t <= b.end + 0.02 && !S.good; i++) {
    input.axis = { x: 0, y: 0 };
    aim();
    if (!acted && A.t >= b.impact - 0.12 - DT) {
      acted = true;
      if (act === 'parry') input.press(1);
      else { const [x, z] = from(); input.axis = { x: -z * side, y: -x * side }; input.tap('Space'); }
    } else if (!acted && pre === 'circle') round();
    G.tick(DT);
  }
  input.axis = { x: 0, y: 0 };
  input.up(1);
  d.brain.stop?.();
  return S.good > 0;
}

/** A beam at a hero `dist` m off on the bearing `yaw`: does it find him where he stands (`how` 'stand'), as he runs round (1, -1), or does he meet it with a parry pressed 0.12 s before (`parry`)? `whole`: every blow of the move, not only its first. */
function beamAt(S, name, yaw, how, whole = false) {
  const { G, game, d, p, input } = S, aim = () => { game.mouseGround?.set?.(d.position.x, 0, d.position.z); };
  input.up(1);
  reset(S, 5, yaw, 1.6);
  const round = () => { const x = p.position.x - d.position.x, z = p.position.z - d.position.z, l = Math.hypot(x, z) || 1, k = Math.max(-0.6, Math.min(0.6, (l - 5) * 0.8)); input.axis = { x: (-z * how - x * k) / l, y: -(x * how - z * k) / l }; };
  if (typeof how === 'number') G.run(0.25, round);
  if (!d.debug.trigger(name)) return null;
  const A = d.brain.act, b = A.beats.find((x) => !x.feint && (x.def.damage ?? 0) > 0);
  let pressed = false;
  S.by.clear();
  S.good = 0;
  for (let i = 0; i < 540 && d.brain.act === A && (whole || A.t <= b.end + 0.02); i++) {
    input.axis = { x: 0, y: 0 };
    aim();
    if (typeof how === 'number') round();
    else if (how === 'parry' && !pressed && A.t >= b.impact - 0.12 - DT) { pressed = true; input.press(1); }
    G.tick(DT);
  }
  input.axis = { x: 0, y: 0 };
  input.up(1);
  d.brain.stop?.();
  return how === 'parry' ? S.good > 0 : S.by.has(name);
}

/** On to phase `form`, one phase after the other (each `debug.phaseN` steps from the one before only). */
function toPhase({ G, d, p }, form) {
  for (let f = 2; f <= form; f++) {
    if (d.phase >= f) continue;
    d.debug[`phase${f}`]?.();
    for (let i = 0; i < 1800 && (i < 30 || d.brain.act || d.phase < f); i++) { p.debug.teleport(d.position.x, d.position.z - 6); G.tick(DT); }
  }
}

/** Every move of every phase with a straight blow in it, at a hero who stands still in the middle of its band: move -> what hit him, when. */
function still(S) {
  const { G, d, p } = S, M = d.kit.MOVES, all = d.debug.abilities(), R = {};
  let list = [];
  const take = p.takeHit;
  p.takeHit = function (h) { const n = S.hurt, r = take.call(p, h); list.push([h?.attack, d.brain.act ? d.brain.act.t : -1, S.hurt > n]); return r; };
  for (let f = 1; f <= Math.max(...all.map((a) => a.phase ?? 1)); f++) {
    toPhase(S, f);
    for (const { name, phase } of all) {
      const def = M[name];
      if ((phase ?? 1) !== f || !def || !(def.beats ?? []).flatMap((b) => b.pick ?? [b]).some((b) => b.zone?.kind === 'line' && !b.leap && !b.feint && !b.cast && !b.release)) continue;
      const [lo, hi] = def.band ?? [0, 4];
      d.brain.stop?.();
      reset(S, def.counter ? 2.2 : Math.max(1.6, Math.min(hi - 0.4, lo + (Math.min(hi, 12) - lo) * 0.4)));
      list = [];
      if (!d.debug.trigger(name)) continue;
      for (let n = 0, A = d.brain.act; A && n < 900 && d.brain.act === A; n++) G.tick(DT);
      R[`${name} (${f})`] = list;
    }
  }
  p.takeHit = take;
  return R;
}

/** What the animator remembers for his limbs, before and after the poses tried out in one frame's reach. */
function memoryKept(S, LIMB_MEMORY, name) {
  const { G, d } = S, flat = (o, pre, m) => { for (const k in o) { const v = o[k]; if (v && typeof v === 'object') { if (!v.isObject3D) flat(v, `${pre}.${k}`, m); } else if (typeof v !== 'function') m.set(`${pre}.${k}`, v); } return m; };
  const snap = () => { const m = new Map(); for (const k of LIMB_MEMORY) if (d.anim[k] && typeof d.anim[k] === 'object') flat(d.anim[k], k, m); return m; };
  const reach = d._reachStep, pose = d._poseAt;
  let tried = 0, frames = 0, changed = 0;
  d._poseAt = function (t) { tried++; return pose.call(d, t); };
  d._reachStep = function (dt) {
    const n = tried, a = snap();
    reach.call(d, dt);
    if (tried === n) return;
    frames++;
    for (const [k, v] of snap()) if (!Object.is(a.get(k), v)) { changed++; break; }
  };
  reset(S, 3);
  if (d.debug.trigger(name)) { const A = d.brain.act; for (let i = 0; i < 600 && d.brain.act === A; i++) G.tick(DT); }
  delete d._poseAt;
  delete d._reachStep;
  return { frames, changed };
}

const T = { ran: 0, ranNow: 0, ranA: 0, jumps: 0, jumpsA: 0, rolls: 0, perfect: 0, perfectA: 0, parries: 0, parry: 0, parryA: 0 };
for (const level of LEVELS) {
  out(`\n== ${level} ==`);
  const { LIMB_MEMORY } = await imp('src/entities/enemies/duelist/limbMemory.js');

  // --- limbs: the same moves in the same order in two fresh fights
  const moves = JUMPED[level] ?? [], R = {};
  for (const v of ['0', 'a']) { setLook('limbs', v); const S = stage(level); R[v] = moves.map((m) => play(S, m)); if (v === 'a') R.kept = memoryKept(S, LIMB_MEMORY, moves[0]); else R.left = memoryKept(S, LIMB_MEMORY, moves[0]); }
  setLook('limbs', null);
  moves.forEach((m, i) => {
    const x = R['0'][i], y = R.a[i];
    if (!x || !y) { assert(false, `${m} plays`); return; }
    T.jumps += x.jumps;
    T.jumpsA += y.jumps;
    assert(JSON.stringify([x.hits, x.hurt, x.end]) === JSON.stringify([y.hits, y.hurt, y.end]) && y.worst <= x.worst && y.jumps <= x.jumps,
      `limbs: ${m}: its ${x.hits.length} contacts when and where they were, ${x.hurt} hits; jumps ${x.jumps} -> ${y.jumps}, the longest ${x.worst} -> ${y.worst} cm`);
  });
  if (R.left.frames) assert(R.kept.frames > 0 && R.kept.changed === 0 && R.left.changed > 0, `limbs: ${moves[0]}: ${R.kept.frames} frames tried a pose out and left his limbs' memory alone (before: ${R.left.changed} of ${R.left.frames} changed it)`);

  // --- commit: his straight openers
  const S = stage(level), names = S.d.debug.abilities().filter((a) => (a.phase ?? 1) <= 1 && !BROAD.has(a.name)).map((a) => a.name);
  const seen = [];
  for (const name of names) {
    const beats = S.d.kit.MOVES[name]?.beats ?? [], one = beats.flatMap((b) => b.pick ?? [b]).find((b) => !b.feint && (b.damage ?? 0) > 0);
    if (one?.zone?.kind !== 'line' || one.leap) continue;
    const W = {};
    for (const v of ['0', 'a']) { setLook('commit', v); W[v] = {}; for (const way of ['stand', 'run', 'away']) W[v][way] = opener(S, name, way); }
    setLook('commit', null);
    if (!W['0'].stand?.hit) continue; // (it does not find even one who stands: a set-up, not a blow to step out of)
    T.ran++;
    if (W['0'].run.hit) T.ranNow++;
    if (W.a.run.hit) T.ranA++;
    seen.push(name);
    assert(W.a.stand.hit && W.a.away.hit === W['0'].away.hit && (W.a.run.off < 0.25 || W.a.run.turn < 1), `commit: ${name}: one who stands is hit, one who runs away as before; against one who runs aside its line passes ${(W['0'].run.off * 100).toFixed(0)} -> ${(W.a.run.off * 100).toFixed(0)} cm from where he stood at the glint${W.a.run.off < 0.25 ? '' : ' (his aim was fixed before it: he turns no more)'}, and he is ${W['0'].run.hit ? 'hit' : 'clear'} -> ${W.a.run.hit ? 'hit' : 'clear'}`);
  }
  if (!seen.length) out('     commit: no straight opener of the shared kind here');
  else {
    const P = {}, Y = {};
    for (const v of ['0', 'a']) {
      setLook('commit', v);
      P[v] = Y[v] = 0;
      for (const name of seen) for (const pre of ['stand', 'circle']) for (const side of [1, -1]) if (answers(S, name, pre, side)) P[v]++;
      // (after the rolls: a parry throws him back, and the next one would start from there)
      for (const name of seen) for (const side of [1, -1]) { if (answers(S, name, 'circle', side, 'parry')) Y[v]++; S.G.run(1.2); }
    }
    setLook('commit', null);
    const n = seen.length * 4;
    T.parries += n / 2;
    T.parry += Y['0'];
    T.parryA += Y.a;
    out(`     commit: a parry pressed 0.12 s before it lands, out of a run round him: ${Y['0']} -> ${Y.a} of ${n / 2} meet it`);
    T.rolls += n;
    T.perfect += P['0'];
    T.perfectA += P.a;
    assert(P.a >= P['0'] && P.a >= n * 0.5, `commit: a roll aside 0.12 s before it lands is a perfect dodge as often as before or more: ${P['0']} -> ${P.a} of ${n}`);
  }
  // --- commit: his beams, from the four sides of the screen
  if (BEAMS[level]) {
    const S2 = stage(level), SIDES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    for (const [name, back] of Object.entries(BEAMS[level])) {
      const N = {};
      for (const v of ['0', 'a']) {
        setLook('commit', v);
        const n = (how) => SIDES.filter((y) => beamAt(S2, name, y, how)).length;
        N[v] = { stand: n('stand'), run: BROAD.has(name) ? 0 : n(1) + n(-1), parry: back ? n('parry') : 4 };
      }
      setLook('commit', null);
      assert(N.a.stand === 4 && N.a.run === 0 && N.a.parry === 4,
        `commit: ${name}: it finds a hero who stands still from ${N['0'].stand} -> ${N.a.stand} of the 4 sides${BROAD.has(name) ? '' : `, one who runs round him from ${N['0'].run} -> ${N.a.run} of 8`}${back ? `, and a parry meets it from ${N['0'].parry} -> ${N.a.parry} of 4` : ''}`);
    }
  }
  for (const [name, form] of Object.entries(LATE[level] ?? {})) {
    const S2 = stage(level), N = {};
    toPhase(S2, form);
    for (const v of ['0', 'a']) {
      setLook('commit', v);
      const n = (how) => [0, Math.PI / 2, Math.PI, -Math.PI / 2].filter((y) => beamAt(S2, name, y, how, true)).length;
      N[v] = { stand: n('stand'), run: n(1) + n(-1) };
    }
    setLook('commit', null);
    assert(N.a.stand === 4 && N.a.run === 0 && N['0'].run > 0, `commit: ${name} (phase ${form}): one who stands is hit from ${N['0'].stand} -> ${N.a.stand} of the 4 sides, one who runs round him from ${N['0'].run} -> ${N.a.run} of 8`);
  }
  const Q = {};
  for (const v of ['0', 'a']) { setLook('commit', v); Q[v] = still(stage(level)); }
  setLook('commit', null);
  // (the same blows with the same result; a stagger moves him a little, and a burst's next slug may meet him a frame off. A beam he
  // stands in finds him at least as often: it no longer runs beside him)
  const lines = Object.keys(Q['0']), more = (m) => (S.d.kit.MOVES[m.split(' ')[0]].beats.flatMap((b) => b.pick ?? [b]).some((b) => b.halGlare || b.beam || b.fsCannon) ? 9 : 0), odd2 = lines.filter((m) => { const x = Q['0'][m], y = Q.a[m]; return !y || y.length < x.length || y.length > x.length + more(m) || x.some((h, i) => h[0] !== y[i][0] || h[2] !== y[i][2] || Math.abs(h[1] - y[i][1]) > DT * 1.5); });
  assert(lines.length > 3 && !odd2.length, `commit: a hero who stands still is hit by the same blows at the same moments, ${lines.length} moves with a straight blow in all his phases${odd2.length ? `; not: ${odd2.join(', ')}` : ''}`);

  // --- straight: the two punches
  if (level === 'ring' || level === 'fox') {
    const name = level === 'ring' ? 'snapJab' : 'foxBite', P = {};
    for (const v of ['0', 'a']) {
      setLook('straight', v);
      reset(S, level === 'ring' ? 1.9 : 4);
      S.by.clear();
      assert(S.d.debug.trigger(name), `straight ${v}: ${name} plays`);
      const A = S.d.brain.act, imp0 = A.beats[0].impact, side = level === 'ring' ? 'L' : 'R', rows = [];
      while (S.d.brain.act === A && A.t < imp0 + 0.45) {
        S.G.tick(DT);
        const r = posed(S.d, (g) => { const a = g.arms[side]; return [joint(S.d, a.upper), joint(S.d, a.fore), joint(S.d, a.fore, -DIM.foreArm)]; });
        const up = r[0].clone().sub(r[1]), fo = r[2].clone().sub(r[1]);
        rows.push({ t: A.t - imp0, x: r[2].x, y: r[2].y - r[0].y, elbow: (up.angleTo(fo) * 180) / Math.PI });
      }
      const span = (a, b) => rows.filter((q) => q.t >= a && q.t <= b), mm = (l, f) => [Math.min(...l.map(f)), Math.max(...l.map(f))];
      P[v] = { impact: +imp0.toFixed(4), hurt: S.by.has(name), wide: mm(span(-0.25, 0.4), (q) => q.x), high: mm(span(-0.25, 0.4), (q) => q.y), hit: Math.max(...span(0, 0.06).map((q) => q.elbow)), hold: Math.min(...span(0.02, 0.2).map((q) => q.elbow)) };
      S.d.brain.stop?.();
    }
    setLook('straight', null);
    const { 0: O, a: N } = P, w = (q) => ((q.wide[1] - q.wide[0]) * 100).toFixed(0);
    if (level === 'ring') assert(N.impact === O.impact && N.hurt === O.hurt && N.wide[1] - N.wide[0] < 0.12 && N.high[1] - N.high[0] < 0.12 && O.wide[1] - O.wide[0] > 0.3, `straight: the Snap Jab's fist stays on one line, out and back: ${w(O)} -> ${w(N)} cm from side to side`);
    else assert(N.impact === O.impact && N.hurt && O.hurt && N.hit > 155 && N.hold > 145 && O.hold < 135, `straight: the Fox Bite is held with a long arm: its elbow ${O.hold.toFixed(0)} -> ${N.hold.toFixed(0)} degrees after the hit, at the same moment, and it still hits`);
  }
}
// (over a share of several bosses: one alone has too few of them for a bar)
if (LEVELS.length > 2) {
  assert(T.ran >= 5 && T.ranNow > T.ran * 0.6 && T.ranA <= T.ran * 0.3, `commit: of ${T.ran} straight blows, ${T.ranNow} find a hero who runs aside with the switch off, ${T.ranA} with it on`);
  assert(T.perfectA >= T.rolls * 0.8, `commit: of ${T.rolls} rolls aside at the last moment ${T.perfect} are perfect dodges with the switch off, ${T.perfectA} with it on`);
  assert(T.parry > 0 && T.parryA >= T.parry * 0.85, `commit: of ${T.parries} parries out of a run round him ${T.parry} meet the blow with the switch off, ${T.parryA} with it on (red and black ones cannot be parried)`);
  assert(T.jumps > 5 && T.jumpsA <= T.jumps * 0.7, `limbs: ${T.jumps} jumps -> ${T.jumpsA}`);
}

out(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
