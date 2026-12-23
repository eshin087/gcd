// THE FIGHTS' CLARITY: three switches of the duelist engine, the owner's picks of 2026-12-22, on by default (`0`: as before):
// `?face=` (ADR-face-the-hero), `?limbs=` (ADR-limb-memory), `?straight=` (ADR-straight-punch). The bosses are built as the page
// builds them (a `location` with no switches, set before any module loads), with every other pick of the game as it is.
//
//   switches  with no query each draws the owner's pick, with a Lab row on every level it touches; and the aim round his body by itself
//   face      a hero who runs or sprints straight at him, every move of phase 1: his back is turned to that hero in next to none
//             (before, in a good part of them: his aim ran through his own body), and his blow finds him. The same for one who
//             sprints PAST his shoulder (an aim that ended at his body let half of those go by unhurt), and the way he is led
//             round that body is the way he then goes. The aim at one who stands, backs away or circles is the same to the last digit
//   limbs     the moves whose limbs jumped most, against `0`: the same contacts (when, where he stands, who is hurt), no jump
//             longer than it was, most of them gone; a pose only tried out leaves the animator's memory as it was. Once by itself
//             (the bosses' body and the straight punches off: they mend some of the same jumps), once as the game ships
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
const { setLook, PICKED } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { DIM } = await imp('src/entities/player/model.js');

const DUELISTS = ['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'];
const PARTS = WHAT === 'all' ? ['switches', ...DUELISTS] : WHAT.split(','), LEVELS = PARTS.filter((p) => p !== 'switches');
const odd = LEVELS.filter((l) => !DUELISTS.includes(l));
if (odd.length) { out(`FAIL no such level: ${odd.join(', ')}`); process.exit(1); }

/** The moves whose limbs jumped most before `?limbs=a` (2026-12-22), by level (`@`: from how far, m, where 3 m shows no jump). */
const JUMPED = {
  ash: ['twinEmbers', 'fallingStar', 'windSpin'], starless: ['pushOpening', 'skyfall', 'litany'], ring: ['ironMountain@2.2', 'riposte@1.9'],
  fox: ['foxBite', 'foxPearl'], grove: ['tapStone', 'lintel'], code: ['longLesson', 'streakHands', 'stormStep', 'skyTurns'],
  city: ['meteor'], veil: ['axeHeel', 'longStep'], foundry: ['benediction', 'sanctus'],
};
const LIMB = 0.22; // m: an elbow, a knee, the head or the trunk this far in one frame, with little before and after, is a jump
const HAND = 0.3; // m: a hand or a foot
/** The least share of his attacks that must find a hero who comes at him (`rush`) or by his shoulder (`by`): one boss, and a share of three. */
const HITS = { rush: 0.6, by: 0.65, rushAll: 0.75, byAll: 0.75 };

// ---------------------------------------------------------------- the switches, and the aim by itself
if (PARTS.includes('switches')) {
  out('\n== the switches ==');
  const { LOOK_SWITCHES } = await imp('src/dev/labLooks.js');
  const { limbMemoryOn } = await imp('src/entities/enemies/duelist/limbMemory.js');
  const { straightOn } = await imp('src/entities/enemies/duelist/straight.js');
  const { faceOn, leadRound, FACE } = await imp('src/entities/enemies/duelist/facing.js');
  for (const [name, on, levels] of [['face', faceOn, DUELISTS], ['limbs', limbMemoryOn, DUELISTS], ['straight', straightOn, ['ring', 'fox']]]) {
    const row = LOOK_SWITCHES.find((s) => s[0] === name);
    assert(PICKED[name] === 'a' && on() && row && levels.every((l) => row[5].includes(l)) && !row[5].includes('cinderwood') && row[2] === '0' && row[3] === 'a' && row[7] !== 'awaiting', `?${name}= draws the owner's pick with no query, and has a Lab row on its ${levels.length} levels`);
    setLook(name, '0');
    assert(!on(), `?${name}=0 is the game before`);
    setLook(name, null);
  }

  out('\n== the aim that goes round his own body, by itself ==');
  // (the hero `x` m beside him and `z` m in front, 0.5 s ahead; the boss turns for `togo` s more)
  const led = (x, z, vx, vz, togo = 1) => leadRound({ dx: x, dz: z, vx, vz, ang: Math.atan2(x, z) }, 0.5, 0.9, togo, {});
  const ahead = (x, z, vx, vz, togo) => (Math.abs(led(x, z, vx, vz, togo).ang - Math.atan2(x, z)) * 180) / Math.PI, PASS = [[0.9, 2, 0, -7.2], [-0.9, 2, 0, -7.2], [1.2, 1.5, 0, -7.2], [0.3, 1.5, 0, -7.2], [0.3, 1, 1, -7]];
  assert([1, 1.5, 2, 3, 4.5].every((z) => [4.6, 7.2, 9].every((v) => { const o = led(0, z, 0, -v); return Math.abs(o.ang) < 1e-9 && o.dist >= 0.9 - 1e-9; })), 'a hero who runs straight at him, from 1 to 4.5 m: he is led up to the body and no further');
  assert(PASS.every((q) => Math.abs(ahead(...q) - 60) < 1e-6 && led(...q).dist >= 0.9 - 1e-9), 'one who runs past close by is led round it, and looked for 60 degrees ahead of where he is, no more');
  assert(PASS.every((q) => { const n = [1, FACE.late, 0.05, 0].map((t) => ahead(...q, t)); return n[0] === n[1] && n[1] < n[2] && n[2] < n[3] && n[3] < 90; }), 'but in the last tenth of a second that he turns he whirls round with him, still not so far that his back is to him');
  assert([[0, 2, 0, 0], [0, 2, 0, 7.2], [0, 2.4, 4.6, 0], [0, 2.4, 7.2, 0], [0, 3, 4, 2]].every(([x, z, vx, vz]) => [1, 0].every((t) => { const o = led(x, z, vx, vz, t); return o.dx === x + vx * 0.5 && o.dz === z + vz * 0.5; })), 'one who stands, backs away or circles is led exactly as before');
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
  const S = { G, game, d, p, input: G.input, hurt: 0, by: new Set() }, take = p.takeHit;
  for (const e of ['player:hurt', 'player:guardBreak']) game.events.on(e, () => { S.hurt++; });
  p.takeHit = function (h) { const n = S.hurt, r = take.call(p, h); if (S.hurt > n) S.by.add(h?.attack); return r; };
  return S;
}
/** Back to the same start: he at the middle, the hero `dist` m in front of him (up the screen), both at rest: whatever he was in
 *  the middle of is over (a string still playing would be hitting the hero while the next trial sets out). */
function reset({ G, d, p, input }, dist) {
  input.axis = { x: 0, y: 0 };
  Math.random = mulberry32(77);
  d.brain._toFoot(9);
  const hold = () => { d.position.set(0, 0, 0); d.yaw = Math.PI; p.debug.teleport(0, -dist); };
  G.run(0.6, hold);
  for (let i = 0; i < 150 && p.state !== 'idle'; i++) { hold(); G.tick(DT); }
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
function play(S, name, dist = 3) {
  const { G, d, p } = S;
  reset(S, dist);
  if (!d.debug.trigger(name)) return null;
  const A = d.brain.act, seen = new Set(), hits = [], F = [], L = [];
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
    L.push({ at: ['R', 'L'].map((k) => d.rig.legs[k].foot.getWorldPosition(new V())), go: Math.hypot(dx, dz),
      fast: Math.hypot(d.pilot.groundVel.x, d.pilot.groundVel.z) > 6 || d.position.y > 0.03 || A.beats.some((x) => x.dash && A.t >= x.dash[0] && A.t <= x.dash[1]) });
    rx = d.position.x;
    rz = d.position.z;
  }
  // (how far his feet are drawn over the ground, outside a dash, a rush or a leap: motionAudit.mjs `slide`)
  let slide = 0;
  const lo = [0, 1].map((k) => Math.min(...L.map((q) => q.at[k].y)));
  for (let i = 1; i < L.length; i++) for (const k of [0, 1]) {
    const q = L[i - 1].at[k], r = L[i].at[k];
    if (!L[i].fast && !L[i - 1].fast && L[i].go < 0.5 && q.y < lo[k] + 0.02 && r.y < lo[k] + 0.02) slide += Math.hypot(r.x - q.x, r.z - q.z);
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
  return { hits, hurt: S.hurt, end: +A.end.toFixed(4), jumps, worst: Math.round(worst * 100), slide };
}

const RAD = 180 / Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** How far he is turned off the hero, degrees. */
const offHim = ({ d, p }) => Math.abs(wrap(d.yaw - Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z))) * RAD;

/** A hero who runs (or sprints) straight at him from `dist` m off, or past him `side` m beside his middle, from 0.25 s before the move to its
 *  first real blow: how long the boss had his back to him (more than 90 degrees off, the hero still on the side he came from), s, and whether
 *  the blow hit. */
function rush(S, name, sprint, dist = 4.5, side = 0) {
  const { G, d, p, input } = S, go = () => { if (sprint) input.hold('ShiftLeft'); input.axis = { x: 0, y: -1 }; };
  reset(S, dist);
  if (side) p.debug.teleport(side, -dist);
  G.run(0.25, go);
  const b = d.debug.trigger(name) ? d.brain.act?.beats.find((x) => !x.feint && (x.def.damage ?? 0) > 0) : null, A = d.brain.act;
  let back = 0;
  S.by.clear();
  for (let i = 0; b?.def.zone && i < 480 && d.brain.act === A && A.t <= b.end + 0.02; i++) {
    go();
    G.tick(DT);
    const coming = d.position.z - p.position.z >= 0.25;
    if (!coming && !side) break; // (he has run past him, or under him)
    if (coming && A.t < b.impact && offHim(S) > 90) back += DT;
  }
  input.axis = { x: 0, y: 0 };
  input.release('ShiftLeft');
  return b?.def.zone ? { back, hit: S.by.has(name) } : null;
}

/** A hero who sprints past him, `side` m beside his middle, he standing still: where leadRound looks for him 0.2 s ahead against where he then
 *  is, m, at worst (while he is looked for less far round than FACE says). */
function ledTrue(S, leadRound, side) {
  const { G, d, p, input } = S, L = [], N = Math.round(0.2 / DT);
  const go = () => { d.position.set(0, 0, 0); input.hold('ShiftLeft'); input.axis = { x: 0, y: -1 }; };
  reset(S, 5);
  p.debug.teleport(side, -5);
  G.run(0.4, go); // (up to his full speed)
  for (let i = 0; i < 1 / DT; i++) {
    go();
    const s = d.brain._sense(), o = leadRound(s, 0.2, d.radius + p.radius, 1, {});
    L.push({ x: p.position.x, z: p.position.z, o: Math.abs(wrap(o.ang - s.ang)) < 1 ? o : null });
    G.tick(DT);
  }
  input.axis = { x: 0, y: 0 };
  input.release('ShiftLeft');
  return Math.max(...L.slice(0, -N).map((q, i) => (q.o ? Math.hypot(L[i + N].x - q.o.dx, L[i + N].z - q.o.dz) : 0)));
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

const T = { rush: 0, back: 0, met: 0, by: 0, byHit: 0, jumps: 0, jumpsA: 0, slide: 0, slideA: 0 };
for (const level of LEVELS) {
  out(`\n== ${level} ==`);
  const { LIMB_MEMORY } = await imp('src/entities/enemies/duelist/limbMemory.js');

  // --- limbs: the same moves in the same order in two fresh fights, `off` the switches put to `0` for both
  const moves = JUMPED[level] ?? [], from = (m) => { const [n, at] = m.split('@'); return [n, +(at ?? 3)]; };
  const twice = (off, memory) => {
    const R = {};
    for (const k of off) setLook(k, '0');
    for (const v of ['0', 'a']) {
      setLook('limbs', v);
      const S = stage(level);
      R[v] = moves.map((m) => play(S, ...from(m)));
      if (memory) R[v === 'a' ? 'kept' : 'left'] = moves.map((m) => memoryKept(S, LIMB_MEMORY, from(m)[0])).reduce((x, y) => ({ frames: x.frames + y.frames, changed: x.changed + y.changed }));
    }
    for (const k of [...off, 'limbs']) setLook(k, null);
    return R;
  };
  const R = twice(['bossBody', 'straight'], true), N = twice([], false), same = (x, y) => JSON.stringify([x.hits, x.hurt, x.end]) === JSON.stringify([y.hits, y.hurt, y.end]) && x.hurt > 0;
  moves.forEach((m, i) => {
    const x = R['0'][i], y = R.a[i];
    if (!x || !y) { assert(false, `${m} plays`); return; }
    T.jumps += x.jumps;
    T.jumpsA += y.jumps;
    T.slide += x.slide;
    T.slideA += y.slide;
    assert(same(x, y) && x.jumps > 0 && y.worst < x.worst && y.jumps <= x.jumps,
      `limbs: ${m}: its ${x.hits.length} contacts when and where they were, ${x.hurt} hits; jumps ${x.jumps} -> ${y.jumps}, the longest ${x.worst} -> ${y.worst} cm`);
  });
  {
    const sum = (v) => N[v].reduce((n, q) => n + (q?.jumps ?? 99), 0), most = (v) => Math.max(...N[v].map((q) => q?.worst ?? 999));
    assert(N['0'].every((x, i) => x && N.a[i] && same(x, N.a[i]) && N.a[i].worst <= x.worst + 2) && sum('a') <= sum('0') + 1,
      `limbs: as the game ships, with the bosses' body: every contact where it was, no jump longer; jumps ${sum('0')} -> ${sum('a')}, the longest ${most('0')} -> ${most('a')} cm`);
  }
  assert(R.kept.frames > 0 && R.kept.changed === 0 && R.left.changed > 0, `limbs: ${R.kept.frames} frames tried a pose out and left his limbs' memory alone (before: ${R.left.changed} of ${R.left.frames} changed it)`);

  // --- face: a hero who comes straight at him, at a run and at a sprint, or sprints past his shoulder, every move of phase 1
  const S = stage(level);
  {
    const { leadRound } = await imp('src/entities/enemies/duelist/facing.js');
    const list = S.d.debug.abilities().filter((a) => (a.phase ?? 1) <= 1 && !S.d.kit.MOVES[a.name]?.transition).map((a) => a.name);
    const r = list.flatMap((m) => [rush(S, m, false), rush(S, m, true)]).filter(Boolean), by = list.map((m) => [m, rush(S, m, true, 4, 0.3)]).filter((q) => q[1]);
    const back = r.filter((q) => q.back >= 0.1).length, met = r.filter((q) => q.hit).length, byHit = by.filter((q) => q[1].hit).length, turned = by.filter((q) => q[1].back >= 0.1).length;
    T.rush += r.length;
    T.back += back;
    T.met += met;
    T.by += by.length;
    T.byHit += byHit;
    assert(r.length > 8 && back <= Math.max(1, r.length * 0.05) && met >= r.length * HITS.rush, `face: of ${r.length} attacks at a hero who runs or sprints straight at him, he has his back to him in ${back}, and the blow hits in ${met}`);
    assert(by.length > 4 && turned <= 1 && byHit >= by.length * HITS.by, `face: of ${by.length} attacks at one who sprints past his shoulder, 30 cm off his middle, from 4 m off, the blow hits in ${byHit}; his back turned while he comes in ${turned}`);
    const far = [0.1, 0.3, 0.7].map((x) => ledTrue(S, leadRound, x));
    assert(far.every((x) => x < 0.1), `face: he is led round the boss's body as he then goes: ${far.map((x) => (x * 100).toFixed(0)).join(', ')} cm off at most, 0.2 s ahead, passing 10, 30 and 70 cm off his middle`);
  }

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
    }
    setLook('straight', null);
    const { 0: O, a: N } = P, w = (q) => ((q.wide[1] - q.wide[0]) * 100).toFixed(0);
    if (level === 'ring') assert(N.impact === O.impact && N.hurt === O.hurt && N.wide[1] - N.wide[0] < 0.12 && N.high[1] - N.high[0] < 0.12 && O.wide[1] - O.wide[0] > 0.3, `straight: the Snap Jab's fist stays on one line, out and back: ${w(O)} -> ${w(N)} cm from side to side`);
    else assert(N.impact === O.impact && N.hurt && O.hurt && N.hit > 155 && N.hold > 145 && O.hold < 135, `straight: the Fox Bite is held with a long arm: its elbow ${O.hold.toFixed(0)} -> ${N.hold.toFixed(0)} degrees after the hit, at the same moment, and it still hits`);
  }
}
// (over a share of several bosses: one alone has too few of them for a bar)
if (LEVELS.length > 2) {
  assert(T.back <= T.rush * 0.03 && T.met >= T.rush * HITS.rushAll, `face: of ${T.rush} attacks at a hero who comes straight at him, his back is turned in ${T.back} and the blow hits in ${T.met}`);
  assert(T.byHit >= T.by * HITS.byAll, `face: of ${T.by} attacks at a hero who sprints past his shoulder, ${T.byHit} hit`);
  assert(T.jumps > 5 && T.jumpsA <= T.jumps * 0.7, `limbs: ${T.jumps} jumps -> ${T.jumpsA}`);
  assert(T.slideA <= T.slide, `limbs: feet drawn over the ground ${T.slide.toFixed(1)} -> ${T.slideA.toFixed(1)} m`);
}

out(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
