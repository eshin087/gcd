// Halcyon's two motions the owner rated bad on 2026-11-30, and what was built for them behind a switch each:
// `?halBackhand=0|a|b` (backhand.js; ADR-hal-backhand) and `?halTouch=0|a|b` (touch.js, the landing out of his dash;
// ADR-hal-touch). The owner picked `b` of both, 2026-12-22: the default. On his own model, as the game draws him with
// nothing in the URL, headless, frame by frame; "before" is both at '0'.
//   SHIPS     with nothing set `b` of both plays; at '0' nothing of either runs
//   ORDER     the Backhand: his hips turn fastest first, then his chest, then the hand, just before the blow (before, the
//             hips and the chest went round as one, and the hand was slowing down by the time it arrived)
//   SAME      … and it is the same blow: its clock, its cue, its damage and zone, the frame the hero is hit on
//   ARM       … wound up, his fist stands out of his outline in the game's own picture, from the front, his right and
//             behind (before, it was lost against him from all three); an elbow that never folds flat, nearly straight at
//             the blow, and the arm going on past it. And on the body without the model, which the release build draws
//   LAND      in from 9 m: no joint moves or jolts 30 cm in a frame (before, 95 cm and more), one foot is down first and
//             the other after it, none of them stands on the air, his hips give on his knees and come up again, and he
//             goes on round the hero from there, on the street
//   FIGHT     the same in a fight with his AI on, in each phase, with the bosses' shared body on (as shipped) and off (`?bossBody=0`)
//   CUT       a move, a stagger, a reset in the middle of the landing: he goes on from there
//   SKIN      his boots and his cape stay whole while either option is on, and are as before again with both off
//
// usage: node tests/integration/halMotion.mjs <repoRoot> [backhand|landing|fights]   (one part; all three without it)
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.'), PART = process.argv[3] || '';
if (PART && !['backhand', 'landing', 'fights'].includes(PART)) {
  console.error(`halMotion.mjs: backhand, landing or fights, not "${PART}"`);
  process.exit(2);
}
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
// (as in the game: the browser's defaults, not the older ones the headless suites keep)
const u = new URL('http://localhost:5173/?level=city');
globalThis.location = { href: u.href, search: u.search, hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (not allowed: as it is) */ }
console.log = console.warn = console.error = () => {};
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness, mulberry32 } = await imp('tests/integration/moveHarness.mjs');
const { setLook, PENDING, PICKED } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { DIM } = await imp('src/entities/player/heroDims.js');
const { halBackhand } = await imp('src/entities/enemies/halcyon/backhand.js');
const { halTouch } = await imp('src/entities/enemies/halcyon/touch.js');
const H = await makeHarness(ROOT), V = H.THREE.Vector3, DT = 1 / 60;

const JOINTS = ['pel', 'chest', 'head', 'hR', 'hL', 'eR', 'eL', 'kR', 'kL', 'fR', 'fL'];
const FAR = 0.3; // m: no joint goes further than this in a frame, in his own frame, nor changes its step by more
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const at = (o, x = 0, y = 0, z = 0) => new V(x, y, z).applyMatrix4(o.matrixWorld);
const yawOf = (o) => { const v = new V(0, 0, 1).transformDirection(o.matrixWorld); return Math.atan2(v.x, v.z); };
const elbow = (r) => { const a = r.sR.clone().sub(r.eR), b = r.hR.clone().sub(r.eR); return (a.angleTo(b) * 180) / Math.PI; };

/** The switches of a take (one not named plays what the game ships). */
function looks(o = {}) {
  for (const k of ['halBackhand', 'halTouch', 'bossBody', 'halModel']) setLook(k, o[k] ?? null);
}
const BEFORE = Object.freeze({ halBackhand: '0', halTouch: '0', bossBody: '0' });

/** The fight up, his AI off, the hero `dist` m from him, his model's clips decoded. */
async function stage(look, dist, seed = 1234) {
  looks(look);
  const G = H.build('city'), { game } = G, d = game.dragon, p = game.player;
  Math.random = mulberry32(seed);
  G.run(0.05); // (his first frame asks for the clips: they are there a moment later)
  for (let i = 0; i < 200 && look.halModel !== '0' && !d._tripoClip?.ready; i++) await new Promise((r) => setTimeout(r, 1));
  game.flow.debug.toState('boss');
  G.tick(DT);
  d.debug.setAI(false);
  p.debug.god = true;
  G.run(20 / 60);
  const hx = d.position.x + dist, hz = d.position.z;
  G.run(1, () => { p.debug.teleport(hx, hz); p.hp = p.maxHp; });
  return { G, d, p };
}

/** His joints in his own frame (x his left, y up from the floor, z ahead; metres as drawn), without his lean to the camera. */
function pose(d) {
  const R = d.rig, on = d.lean?.on, size = d.drawScale ?? 1;
  if (d.lean) d.lean.on = false;
  R.root.updateMatrixWorld(true);
  const w = {
    pel: at(R.pelvis), chest: at(R.chest), head: at(R.head, 0, 0.13, 0), hR: at(R.arms.R.fore, 0, -DIM.foreArm, 0), hL: at(R.arms.L.fore, 0, -DIM.foreArm, 0),
    eR: at(R.arms.R.fore), eL: at(R.arms.L.fore), sR: at(R.arms.R.upper), sL: at(R.arms.L.upper), kR: at(R.legs.R.shin), kL: at(R.legs.L.shin), fR: at(R.legs.R.foot), fL: at(R.legs.L.foot),
  };
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw), r = { hip: yawOf(R.pelvis), chY: yawOf(R.chest), hd: yawOf(R.head), yaw: d.yaw };
  for (const k in w) {
    const x = (w[k].x - d.position.x) * size, z = (w[k].z - d.position.z) * size;
    r[k] = new V(x * c - z * s, (w[k].y - d.position.y) * size, x * s + z * c);
  }
  if (d.lean) d.lean.on = on;
  R.root.updateMatrixWorld(true);
  return r;
}

// The rest of him as capsules (two joints and a radius, m as drawn): what the striking arm can be lost against.
const BODY = [['head', 'head', 0.15], ['chest', 'pel', 0.2], ['sR', 'sL', 0.13], ['sL', 'eL', 0.08], ['eL', 'hL', 0.08], ['pel', 'kR', 0.1], ['pel', 'kL', 0.1], ['kR', 'fR', 0.08], ['kL', 'fL', 0.08]];
const DOWN = (58 * Math.PI) / 180, FIST = 0.06; // (the game's camera looks 58 degrees down, and he is drawn sheared away from it: a metre up is
const TALL = Math.cos(DOWN) + 0.554 * Math.sin(DOWN); // this much of a metre up the picture, model.js LEAN; one towards the camera sin(58) down it)
const SIDES = [['the front', 0], ['his left', Math.PI / 2], ['his right', -Math.PI / 2], ['behind', Math.PI]];
/** How far (m) the striking fist reaches out of the rest of him IN THE GAME'S PICTURE, the camera standing at `az` off his
 *  front: 0 or less, none of it shows outside his outline; 0.12, the whole of it. */
function clear(r, az) {
  const c = Math.cos(az), s = Math.sin(az), flat = (v) => [v.x * c - v.z * s, v.y * TALL - (v.x * s + v.z * c) * Math.sin(DOWN)];
  const f = flat(r.hR);
  let least = 9;
  for (const [i, j, w] of BODY) {
    const a = flat(r[i]), b = flat(r[j]), dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L > 1e-9 ? Math.max(0, Math.min(1, ((f[0] - a[0]) * dx + (f[1] - a[1]) * dy) / L)) : 0;
    least = Math.min(least, Math.hypot(f[0] - a[0] - dx * t, f[1] - a[1] - dy * t) - w + FIST);
  }
  return least;
}

/** The furthest any joint goes in a frame, and changes its step by, over the frames fed to it. */
function meter() {
  const o = { move: 0, who: '', jolt: 0, whoJ: '', bad: 0, a: null, b: null };
  o.feed = (r, count = true) => {
    for (const k of JOINTS) {
      if (!Number.isFinite(r[k].x + r[k].y + r[k].z)) o.bad++;
      if (!count || !o.a) continue;
      const m = r[k].distanceTo(o.a[k]);
      if (m > o.move) { o.move = m; o.who = k; }
      if (!o.b) continue;
      const j = r[k].clone().addScaledVector(o.a[k], -2).add(o.b[k]).length();
      if (j > o.jolt) { o.jolt = j; o.whoJ = k; }
    }
    o.b = o.a;
    o.a = r;
  };
  return o;
}

// ------------------------------------------------------------------ the Backhand
async function backhand(look, dist = 3, phase = 1) {
  const { G, d, p } = await stage(look, dist);
  const calm = (secs) => G.run(secs, () => { p.debug.teleport(d.position.x + dist, d.position.z); p.hp = p.maxHp; });
  for (let n = 2; n <= phase; n++) {
    d.debug[`phase${n}`]();
    for (let i = 0; i < 1200 && (d.mode === 'act' || d.phase < n); i++) { p.hp = p.maxHp; G.tick(DT); }
    calm(1);
  }
  if (!d.debug.trigger('backhand')) return null;
  const A = d.brain.act, B = A.beats[0], M = meter(), o = { impact: B.impact, tell: B.tellAt, end: A.end, W: B.W, H: B.H, def: B.def, rows: [], hit: -1, M };
  p.debug.god = false;
  for (let i = 0; i < 300 && d.brain.act === A; i++) {
    p.hp = p.maxHp;
    G.tick(DT);
    if (o.hit < 0 && p.hp < p.maxHp) o.hit = i;
    const r = pose(d);
    r.t = A.t;
    M.feed(r);
    o.rows.push(r);
  }
  // when each of them is at its fastest, up to the blow
  const top = { hip: [0, 0], chest: [0, 0], hand: [0, 0] };
  for (let i = 1; i < o.rows.length; i++) {
    const a = o.rows[i - 1], r = o.rows[i];
    if (r.t < B.impact - 0.4 || r.t > B.impact + 0.009) continue;
    const v = { hip: Math.abs(wrap(r.hip - a.hip)) / DT, chest: Math.abs(wrap(r.chY - a.chY)) / DT, hand: r.hR.distanceTo(a.hR) / DT };
    for (const k in v) if (v[k] > top[k][0]) top[k] = [v[k], r.t];
  }
  o.top = top;
  o.blow = o.rows.find((r) => r.t >= B.impact - 1e-6) ?? o.rows[0];
  return o;
}

if (!PART || PART === 'backhand') {
out('\n== SHIPS: the switches as the game ships them ==');
looks();
assert(halBackhand() === 'b' && halTouch() === 'b' && ['halBackhand', 'halTouch'].every((k) => PICKED[k] === 'b' && !PENDING.includes(k)), 'with nothing set b of both plays, the owner\'s pick (PICKED, not PENDING; 2026-12-22)');
{
  // the same fight with the switches left alone, set to 'b' and set to '0': which of them differ
  const play = async (look) => {
    const { G, d, p } = await stage(look, 9, 5);
    d.debug.setAI(true);
    let sum = 0, touch = false;
    for (let i = 0; i < 600; i++) {
      p.hp = p.maxHp;
      G.tick(DT);
      const r = pose(d);
      for (const k of JOINTS) sum = (sum * 31 + Math.round(r[k].x * 1e6) + 7 * Math.round(r[k].y * 1e6) + 13 * Math.round(r[k].z * 1e6)) % 2147483647;
      touch ||= !!d.pilot.touch || !!d.pilot.aloft;
    }
    return { sum, touch };
  };
  const a = await play({}), b = await play({ halBackhand: 'b', halTouch: 'b' }), c = await play(BEFORE);
  assert(a.sum === b.sum && a.touch && b.touch, 'left alone, ten seconds of a fight are pose for pose those of b, and the landing runs');
  assert(c.sum !== a.sum && !c.touch, 'at 0 nothing of it does');
}

out('\n== the Backhand: hips, chest, hand; the same blow ==');
const was = await backhand(BEFORE);
const UP = (r) => r.hR.y - r.sR.y, OVER = (r) => r.hR.y - r.head.y;
// (the wind-up: from before half way to the blow's start, what is held)
const heldOf = (o) => o.rows.filter((r) => r.t > o.W * 0.55 && r.t < o.W * 0.7 + o.H);
const shows = (o) => SIDES.map(([, az]) => Math.min(...heldOf(o).map((r) => clear(r, az))));
const wasShows = shows(was), cm = (v) => v.map((x, i) => `${SIDES[i][0]} ${(Math.max(0, x) * 100).toFixed(0)}`).join(', ');
out(`   before: hips ${(was.top.hip[0] * 57.3).toFixed(0)} deg/s at ${was.top.hip[1].toFixed(3)} s, chest ${(was.top.chest[0] * 57.3).toFixed(0)} at ${was.top.chest[1].toFixed(3)}, hand ${was.top.hand[0].toFixed(1)} m/s at ${was.top.hand[1].toFixed(3)}; the blow at ${was.impact.toFixed(3)}; wound up, his fist out of his outline: ${cm(wasShows)} cm`);
const bare = await backhand({ ...BEFORE, halModel: '0' }); // (before, on the body without the model)
for (const look of [{ halBackhand: 'b' }, { halBackhand: 'a' }, { halBackhand: 'b', bossBody: '0' }, { halBackhand: 'a', bossBody: '0' }, { halBackhand: 'b', halModel: '0' }]) {
  const o = await backhand(look), T = o.top, now = look.halModel ? bare : was, nowShows = look.halModel ? shows(bare) : wasShows;
  const name = `${look.halBackhand}${look.bossBody ? ' with the shared body off' : ''}${look.halModel ? ' on the body without the model' : ''}`;
  assert(T.hip[1] < T.chest[1] - 0.012 && T.chest[1] < T.hand[1] - 0.012 && T.hand[1] >= o.impact - 0.04,
    `${name}: hips at ${T.hip[1].toFixed(3)} s, chest at ${T.chest[1].toFixed(3)}, the hand at ${T.hand[1].toFixed(3)}, the blow at ${o.impact.toFixed(3)}`);
  assert(T.hand[0] > now.top.hand[0] * 1.4 && T.hand[0] < 30, `${name}: the hand arrives at speed (${T.hand[0].toFixed(1)} m/s; before ${now.top.hand[0].toFixed(1)})`);
  assert(o.impact === now.impact && o.tell === now.tell && o.end === now.end && o.def === now.def && o.hit === now.hit && o.hit > 0,
    `${name}: the same blow as before: its clock, cue, damage and zone, and he is hit on the same frame (${o.hit})`);
  const h = o.blow.hR, q = now.blow.hR;
  assert(h.distanceTo(q) < 0.22 && Math.abs(h.y - q.y) < 0.08, `${name}: the fist is where the blow lands (${h.distanceTo(q).toFixed(2)} m from its place before, ${(h.y - q.y).toFixed(2)} in height)`);
  // wound up, the fist can be seen at the game's camera from every side but over his own far shoulder (his left)
  const held = heldOf(o), most = (f) => Math.max(...held.map(f)), least = (f) => Math.min(...held.map(f)), [front, left, right, back] = shows(o);
  assert(front > 0.08 && right > 0.2 && back > 0.2 && left > nowShows[1] && Math.max(nowShows[0], nowShows[2], nowShows[3]) < 0.05,
    `${name}: wound up, his fist stands out of his outline at the game's camera: ${cm([front, left, right, back])} cm (before ${cm(nowShows)})`);
  assert(look.halBackhand === 'a' ? least(UP) > 0.05 && most(OVER) < 0 : least(OVER) > 0.12, `${name}: … ${look.halBackhand === 'a' ? `across him, over his shoulder and under the top of his head (${least(UP).toFixed(2)} m up)` : `raised, ${least(OVER).toFixed(2)} m over his head`}`);
  assert(most((r) => Math.abs(wrap(r.hip - r.chY))) > 0.12, `${name}: … wound up, his chest further round than his hips (${(most((r) => Math.abs(wrap(r.hip - r.chY))) * 57.3).toFixed(0)} degrees)`);
  const bend = Math.min(...o.rows.map(elbow)), e = elbow(o.blow);
  assert(bend > 58 && e > 145 && e < 172, `${name}: his elbow never folds under ${bend.toFixed(0)} degrees and is ${e.toFixed(0)} at the blow`);
  assert(o.M.bad === 0 && o.M.jolt < FAR, `${name}: no joint jolts (${o.M.jolt.toFixed(2)} m, ${o.M.whoJ})`);
}
for (const v of ['a', 'b']) {
  // nothing in the way: the arm goes on past the blow
  const o = await backhand({ halBackhand: v }, 6), i = o.rows.indexOf(o.blow);
  const on = Math.max(...o.rows.slice(i, i + 16).map((r) => r.hR.distanceTo(o.blow.hR)));
  assert(on > 0.4, `${v}: with nothing in its way the arm goes on (${on.toFixed(2)} m past the blow)`);
}
for (const [phase, v] of [[2, 'b'], [2, 'a'], [3, 'b']]) {
  const a = await backhand(BEFORE, 3, phase), o = await backhand({ halBackhand: v }, 3, phase), T = o.top;
  assert(o.impact === a.impact && o.hit === a.hit && T.hip[1] < T.chest[1] && T.chest[1] < T.hand[1] && T.hand[1] >= o.impact - 0.04, `${v}, phase ${phase}: in order and on time there too (${T.hip[1].toFixed(3)}, ${T.chest[1].toFixed(3)}, ${T.hand[1].toFixed(3)}; the blow at ${o.impact.toFixed(3)})`);
}

out('\n== his skin through it ==');
{
  // the longest side of every triangle that belongs to a boot, against what it is at rest; and the skin with both off again
  const { G, d, p } = await stage({}, 3), sk = d.rig.root.userData.halSkin, R = sk.rest;
  const side = (A, i, j) => Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2]);
  const low = [], L = d.rig.legs, leg = new Set([L.R.shin, L.R.foot, L.L.shin, L.L.foot]);
  for (const q of sk.parts) {
    const ix = q.geo.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const c = [ix[t], ix[t + 1], ix[t + 2]], v = c.map((k) => q.src[k]);
      const onLeg = v.some((i) => { let w = 0; for (let k = sk.off[i]; k < sk.off[i + 1]; k++) if (leg.has(sk.joints[sk.jj[k]])) w += sk.ww[k]; return w > 0.5; });
      if (onLeg && v.every((i) => R[i * 3 + 1] < 0.3)) low.push([q, c, Math.max(side(R, v[0], v[1]), side(R, v[1], v[2]), side(R, v[2], v[0]))]);
    }
  }
  const longest = () => low.reduce((m, [q, c, was]) => { const A = q.geo.attributes.position.array; return Math.max(m, Math.max(side(A, c[0], c[1]), side(A, c[1], c[2]), side(A, c[2], c[0])) - was); }, 0);
  const take = () => { let m = 0; d.debug.trigger('backhand'); for (let i = 0; i < 90; i++) { p.hp = p.maxHp; G.tick(DT); m = Math.max(m, longest()); } return m; };
  const on = take(), mended = sk.mended;
  looks(BEFORE);
  G.run(1.5, () => { p.hp = p.maxHp; });
  const off = take();
  assert(low.length > 200 && mended && on < 0.06 && !sk.mended && off > 0.2, `no piece of his boots stretches (${(on * 100).toFixed(0)} cm at most over ${low.length} triangles; with both options off, as before, ${(off * 100).toFixed(0)})`);
}
}

// ------------------------------------------------------------------ the landing
if (!PART || PART === 'landing') {
out('\n== the landing: in from 9 m ==');
async function approach(look, dist = 9, secs = 2.4) {
  const { G, d, p } = await stage(look, dist), M = meter(), o = { M, first: -1, second: -1, air: 0, y: 0, rows: [], stood: 9 };
  M.feed(pose(d));
  d.debug.setAI(true);
  for (let i = 0; i < secs * 60; i++) {
    d.brain.gapT = 1e9; // (no move of his: only his feet)
    if (d.brain.counter) d.brain.counter.pending = false;
    p.hp = p.maxHp;
    G.tick(DT);
    const r = pose(d), F = d.anim.feet, t = (i + 1) / 60, lock = [F[0].init && F[0].lock, F[1].init && F[1].lock];
    r.t = t;
    r.y = d.position.y;
    r.sp = Math.hypot(d.pilot.groundVel.x, d.pilot.groundVel.z);
    r.dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
    M.feed(r);
    o.rows.push(r);
    if ((lock[0] || lock[1]) && d.position.y > 0.08) o.air++;
    if (o.first < 0 && d.position.y < 0.01 && (lock[0] || lock[1])) { o.first = t; o.which = lock[1] ? 1 : 0; o.both = lock[0] && lock[1]; }
    else if (o.first > 0 && o.second < 0 && lock[1 - o.which]) o.second = t;
  }
  return o;
}
const was = await approach(BEFORE);
out(`   before: ${was.M.move.toFixed(2)} m in a frame (${was.M.who}), a jolt of ${was.M.jolt.toFixed(2)} m (${was.M.whoJ}); a foot planted on the air in ${was.air} frames`);
for (const look of [{ halTouch: 'b' }, { halTouch: 'a' }, { halTouch: 'b', bossBody: '0' }, { halTouch: 'a', bossBody: '0' }]) {
  const o = await approach(look), name = `${look.halTouch}${look.bossBody ? ' with the shared body off' : ''}`;
  assert(o.M.bad === 0 && o.M.move < FAR && o.M.jolt < FAR && was.M.move > 2 * FAR, `${name}: no joint moves 30 cm in a frame (${o.M.move.toFixed(2)} m, ${o.M.who}; the largest jolt ${o.M.jolt.toFixed(2)}, ${o.M.whoJ})`);
  assert(o.first > 0 && !o.both && o.second > o.first + 0.08 && o.second < o.first + 0.5, `${name}: one foot down at ${o.first.toFixed(2)} s, the other at ${o.second.toFixed(2)}`);
  assert(o.air === 0, `${name}: no foot stands on the air`);
  const k = o.rows.findIndex((r) => r.t === o.first), h0 = o.rows[k].pel.y, dip = o.rows.slice(k, k + 24).reduce((a, r) => Math.min(a, r.pel.y), 9), rise = o.rows.slice(k + 24, k + 60).reduce((a, r) => Math.max(a, r.pel.y), 0);
  const deep = look.halTouch === 'b' ? 0.2 : 0.09;
  assert(h0 - dip > deep && rise > dip + deep * 0.6, `${name}: his hips give ${(h0 - dip).toFixed(2)} m on his knees and come up ${(rise - dip).toFixed(2)} again`);
  const end = o.rows.filter((r) => r.t > 1.15 && r.t < 1.65); // (before the cars that stand round there)
  assert(end.every((r) => r.y < 0.01 && r.sp > 2.5 && r.dist < 3), `${name}: then he goes on round the hero, on the street (${end[0].sp.toFixed(1)} m/s, ${end[0].dist.toFixed(1)} m off)`);
  // … a man, not a block: the stride swings his hips, and his eyes stay on the hero
  const sway = (k) => { const v = o.rows.filter((r) => r.t > 1.33 && r.t < 1.65).map((r) => wrap(r[k] - r.yaw) * 57.3); return Math.max(...v) - Math.min(...v); };
  assert(sway('hip') > 9 && sway('chY') < sway('hip') * 0.6 && sway('hd') < 6, `${name}: … his hips swing ${sway('hip').toFixed(0)} degrees with the stride, his chest ${sway('chY').toFixed(0)}, his head ${sway('hd').toFixed(0)}`);
}
}

if (!PART || PART === 'fights') {
out('\n== the landing in a fight ==');
async function fight(look, secs, phase, seed) {
  const { G, d, p } = await stage(look, 9, seed), M = meter(), o = { M, lands: 0, moves: 0, down: 0, phase: 1 };
  if (phase > 1) d.debug.phase2();
  d.debug.setAI(true);
  let st = '', mode = d.mode, act = null, to3 = phase > 2;
  for (let i = 0; i < secs * 60; i++) {
    p.hp = p.maxHp;
    d.hp = Math.max(d.hp, d.maxHp * [1, 0.6, 0.25][phase - 1]);
    // (every four seconds the hero is 9 m off somewhere else: he has to come)
    if (i % 240 === 0) {
      const a = Math.random() * 6.28;
      p.debug.teleport(Math.max(-11, Math.min(11, d.position.x + Math.cos(a) * 9)), Math.max(-11, Math.min(11, d.position.z + Math.sin(a) * 9)));
    }
    if (to3 && d.phase === 2 && d.mode === 'foot' && i > 300) { d.debug.phase3(); to3 = false; }
    G.tick(DT);
    M.feed(pose(d), d.mode === 'foot' || mode === 'foot');
    const now = d.mode === 'foot' && d.pilot.touch ? d.touch.st : '';
    if (now === 'down' && st === 'flare') o.lands++;
    if (d.brain.act && d.brain.act !== act) o.moves++;
    act = d.brain.act;
    // (never down on the street in the wind-up of a blow he throws from the air)
    st = now;
    mode = d.mode;
  }
  o.phase = d.phase;
  return o;
}
for (const [look, phase, seed, secs] of [[{}, 1, 1234, 30], [{ halTouch: 'a' }, 1, 1234, 30], [{ bossBody: '0' }, 1, 21, 20], [{}, 2, 5, 20], [{}, 3, 5, 25]]) {
  const o = await fight(look, secs, phase, seed), name = `${look.halTouch ?? 'as shipped'}${look.bossBody ? ' with the shared body off' : ''}, phase ${o.phase}`;
  // (an arm coming out of a move as his next dash begins may touch the line)
  assert(o.M.bad === 0 && o.M.move < FAR + 0.02 && o.M.jolt < FAR + 0.05 && o.moves > secs / 5 && o.phase === phase, `${name}: ${secs} s, ${o.moves} moves, ${o.lands} landings: the largest move of a joint in a frame ${o.M.move.toFixed(2)} m (${o.M.who}), jolt ${o.M.jolt.toFixed(2)} (${o.M.whoJ})`);
  if (phase === 1) assert(o.lands > 0, `${name}: he lands`);
}

out('\n== the landing cut short ==');
for (const how of ['a move', 'a stagger', 'a reset']) {
  const { G, d, p } = await stage({ halTouch: 'b' }, 9), M = meter();
  const step = (n) => { for (let i = 0; i < n; i++) { d.brain.gapT = 1e9; p.hp = p.maxHp; G.tick(DT); M.feed(pose(d)); } };
  d.debug.setAI(true);
  for (let i = 0; i < 60 && d.touch.st !== 'flare'; i++) step(1);
  step(4);
  const was = d.touch.st;
  if (how === 'a move') d.debug.trigger('backhand');
  else if (how === 'a stagger') d.debug.stagger();
  else {
    d.debug.reset();
    M.a = M.b = null;
    step(30);
    d.debug.startFight();
  }
  step(150);
  assert(was === 'flare' && M.bad === 0 && M.move < 0.4 && Number.isFinite(d.position.x + d.position.y + d.position.z) && d.position.y < 1, `${how} in the middle of it: he goes on (${M.move.toFixed(2)} m in a frame at most, ${d.mode}, ${d.position.y.toFixed(2)} m up)`);
}
looks();
}

out(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
