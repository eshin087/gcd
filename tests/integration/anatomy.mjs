// The body a duelist is drawn with (`?anatomy=`, src/entities/enemies/duelist/drawnBody.js; ADR-boss-anatomy), on every duelist
// of the level registry.
//   TWIN    with none of its pieces on it is the body the fight is played on to the last digit: every joint, every drawn point,
//           through every move of every phase, the stand, the footwork, the reactions, a break, a reset, a freeze (what the
//           animator remembers of a pose only looked at, duelist._poseAt, put back for this: the drawn body never sees one; the
//           two are read as he is posed, for such a look later in the step leaves the old body standing in it). An off-hand
//           piece round a contact held is its own case: it follows the drawn hand on the one, the clip's on the other; so is
//           Tian Lei's shoulder piece under his model's clip (his chest keeps the last clip's turn, and a look at a pose is one)
//   SNAPS   … and with that left as it is in the game: how many times an elbow, a knee or a hand jumps on each of the two
//   FIGHT   a seeded fight with his AI on, the hero striking, guarding and rolling: the same frame for frame with the switch at
//           `0` and at `a` (places, health, posture, his moves and their clocks, the hero's states, what lands)
//   JOINTS  what the joint pass (duelist/joints.js) promises, through his moves: every joint a number, a hand it frees the shoulder
//           and the elbow of stays where it was and as it was turned; and no forearm folded the way no shoulder turns one (`FOLDS`)
//   LEGS    what stands on the floor and how (bars, a little over what he was left at): no sole in the street, on it or off it; the
//           knee over its foot, the ankle within its range; never both feet off a floor he stands on for long; a heel or a fist that
//           rings the floor is down in the frame of the blow, a kick's knee is out in it; his hips come up no faster than legs lift them,
//           and no foot flies round them faster than a leg swings; what the freeze of a hit cost him is made up slowly
//   WALKS   on foot after a hero who does not stand still, round him, past him, from side to side, back and forth along a wall: how far a
//           standing knee looks off its foot as he turns about, and that he settles on a way to go
//   OPTIONS every move of every phase laid out under every option of his look switches that is not the shipped one (flipped live, as
//           the Lab does): his drawn keys build on the fight's, and an older look's keys leave fields out or write a foot shorter
//   SKIN    what is printed is what he wears: the batch he is printed from (render/rigidBatch.js) copied each piece's points when it
//           was built, and a piece mended after that keeps its old look on the screen (no other check sees it: they read the pieces)
//   SAFE    every joint a number, and nothing of the drawn body left on him once the switch is off
//
// usage: node tests/integration/anatomy.mjs <repoRoot> <twin|snaps|fight|joints|legs|walks|options|skin> (or some, `twin,joints`) [level,level]   (GCD_MOVES, GCD_SECS, GCD_SEEDS)
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.'), WHAT = process.argv[3] || 'twin';
const only = process.argv[4] ? process.argv[4].split(',') : null;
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
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness, mulberry32 } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { LEVELS } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT), DT = 1 / 60;
const env = process.env;

/** The level's fight up (`look`: the switch), stepped as main.js does it. */
function stage(level, look, seed = 1) {
  setLook('anatomy', look);
  const G = H.build(level, { bossSeed: seed }), { game } = G, d = game.dragon;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return null; // (the wyrm, the Hauler: their own rigs)
  const tick = G.tick, up = d.update.bind(d);
  d.update = (dt) => { up(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  return { G, d, p: game.player };
}

// ---------------------------------------------------------------------------------------------------- TWIN
const nameOf = (() => {
  const m = new WeakMap();
  return (d, o) => {
    if (!m.has(o)) {
      const r = d.rig, put = (k, x) => x && m.set(x, k);
      for (const k of ['body', 'pelvis', 'spine', 'chest', 'head', 'pauldron', 'sword', 'blade']) put(k, r[k]);
      for (const s of ['R', 'L']) {
        for (const k of ['upper', 'fore', 'wrist', 'point']) put(k + s, r.arms[s][k]);
        for (const k of ['thigh', 'shin', 'foot']) put(k + s, r.legs[s][k]);
      }
      if (!m.has(o)) m.set(o, o.name || 'part');
    }
    return m.get(o);
  };
})();

/** How far the drawn body is from the other one this frame: the worst joint (m or quaternion part), the worst drawn point. */
function apart(d, off) {
  const D = d.drawn, r = { d: 0, who: '', p: 0, pt: '' }, own = d.blades?.off ?? d.sheaths?.off ?? null;
  for (const n of D.nodes) {
    if ((off && (n.o === own || n.o.name === 'sheathOff')) || (d.tripo && n.o === d.rig.pauldron)) continue;
    const a = n.a, p = n.o.position, q = n.o.quaternion;
    const e = Math.max(Math.abs(a[0] - p.x), Math.abs(a[1] - p.y), Math.abs(a[2] - p.z), Math.abs(a[3] - q.x), Math.abs(a[4] - q.y), Math.abs(a[5] - q.z), Math.abs(a[6] - q.w));
    if (!(e <= r.d)) { r.d = Number.isFinite(e) ? e : 1e9; r.who = nameOf(d, n.o); }
  }
  // (not where a point was a frame ago: a contact found on a pose looked at (duelist._poseAt) leaves that pose's there, and the
  // drawn body's trails start where it was drawn)
  for (let i = 0; i < D.vecs.length; i++) {
    if (/Prev$/.test(D.vecs[i]) || (off && /^_(off|mouth|hiltDir)/.test(D.vecs[i]))) continue;
    const v = d[D.vecs[i]], o = i * 3, e = Math.hypot(v.x - D.pts.a[o], v.y - D.pts.a[o + 1], v.z - D.pts.a[o + 2]);
    if (!(e <= r.p)) { r.p = Number.isFinite(e) ? e : 1e9; r.pt = D.vecs[i]; }
  }
  return r;
}

/** Everything `o` holds that is a number, a word or an array of numbers, and putting it back. */
const plain = (v) => v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string';
function snap(o, depth = 0) {
  const s = [];
  for (const k of Object.keys(o)) {
    if (/^(rig|player|poses|proxies|pilot|host|d)$/.test(k)) continue;
    const v = o[k];
    if (plain(v)) s.push(() => { o[k] = v; });
    else if (ArrayBuffer.isView(v)) { const c = v.slice(); s.push(() => v.set(c)); }
    else if (typeof v === 'object' && !v?.isObject3D && !Object.isFrozen(v) && depth < 5) { s.push(() => { o[k] = v; }); s.push(...snap(v, depth + 1)); }
  }
  return s;
}

const JUMP = 0.14; // m in a frame off the way it was going, in his own space
/** The limbs' joints in his body's space, from node transforms: elbows, hands, knees, feet. */
function limbsAt(d, of) {
  const { Matrix4, Vector3, Quaternion } = H.THREE, r = d.rig;
  const M = (o) => { const [p, q, s] = of(o); return new Matrix4().compose(p, q, s); };
  const pel = M(r.pelvis), ch = pel.clone().multiply(M(r.spine)).multiply(M(r.chest)), o = {};
  void Quaternion;
  for (const s of ['R', 'L']) {
    const up = ch.clone().multiply(M(r.arms[s].upper)), fo = up.clone().multiply(M(r.arms[s].fore));
    o['el' + s] = new Vector3().setFromMatrixPosition(fo);
    o['ha' + s] = new Vector3(0, -0.27, 0).applyMatrix4(fo);
    const th = pel.clone().multiply(M(r.legs[s].thigh)), sh = th.clone().multiply(M(r.legs[s].shin)), ft = sh.clone().multiply(M(r.legs[s].foot));
    o['kn' + s] = new Vector3().setFromMatrixPosition(sh);
    o['fo' + s] = new Vector3().setFromMatrixPosition(ft);
  }
  return o;
}
const jumps = (a, b, c) => (a && b ? Object.keys(c).filter((k) => Math.hypot(c[k].x - 2 * b[k].x + a[k].x, c[k].y - 2 * b[k].y + a[k].y, c[k].z - 2 * b[k].z + a[k].z) > JUMP) : []);

function twin(level, snaps = false) {
  const S = stage(level, 'twin');
  if (!S) return;
  const { G, d, p } = S, { game } = G, K = d.kit;
  if (!snaps) {
    const look = d._poseAt;
    d._poseAt = (t) => { const back = snap(d.anim); look.call(d, t); for (const f of back) f(); };
  }
  const J = { a: 0, b: 0, la: null, lb: null, pa: null, pb: null, list: new Map() };
  const count = () => {
    const { Vector3, Quaternion } = H.THREE, D = d.drawn;
    const A = limbsAt(d, (o) => { const s = D.byNode.get(o).a; return [new Vector3(s[0], s[1], s[2]), new Quaternion(s[3], s[4], s[5], s[6]), new Vector3(1, 1, 1)]; });
    const B = limbsAt(d, (o) => [o.position, o.quaternion, new Vector3(1, 1, 1)]);
    const ja = jumps(J.pa, J.la, A), jb = jumps(J.pb, J.lb, B);
    J.a += ja.length;
    J.b += jb.length;
    if (ja.length || jb.length) { const L = J.list.get(label) ?? [0, 0]; L[0] += ja.length; L[1] += jb.length; J.list.set(label, L); }
    J.pa = J.la;
    J.pb = J.lb;
    J.la = A;
    J.lb = B;
  };
  const T = { frames: 0, bad: 0, held: 0, worst: { d: 0 }, list: new Map() };
  let label = 'the start';
  // (read as he is posed: the last thing done to him in his update, before any look at another pose)
  let seen = null, since = 1e9;
  const hook = () => {
    const D = d.drawn;
    if (!D || D.seenBy) return;
    D.seenBy = true;
    const put = D.put;
    D.put = (look) => {
      put.call(D, look);
      const held = d.brain.pin.pin && d.brain.pin.show !== 0;
      since = held ? 0 : since + 1;
      seen = Object.assign(apart(d, since < 45), { held });
      if (snaps) count();
    };
  };
  const run = (n, each) => {
    for (let i = 0; i < n; i++) {
      if (each?.(i) === false) return;
      p.hp = p.maxHp;
      seen = null;
      hook();
      G.tick(DT);
      if (!d.drawn) continue;
      if (!d.drawn.on) T.off = (T.off ?? 0) + 1;
      if (!seen) continue;
      T.frames++;
      if (snaps) continue;
      const r = seen, held = r.held;
      if (held) T.held++;
      const e = Math.max(r.d, r.p);
      if (e > 1e-4) {
        T.bad++;
        const L = T.list.get(label) ?? { n: 0, e: 0 };
        if (env.GCD_APART && !L.n) out(`   ${label} fr ${i}${held ? ' held' : ''}: ${r.d.toExponential(1)} ${r.who} / ${r.p.toExponential(1)} ${r.pt}  ${d.mode} ${d.brain.act?.name ?? d.brain.react?.kind ?? '-'} clipT ${d.brain.clipT.toFixed(3)} back ${d.brain.back.off.toFixed(3)} pin ${d.brain.pin.pin}/${d.brain.pin.show} shown ${d.drawn.shown.toFixed(3)} animT ${d.pilot.animT.toFixed(3)}`);
        L.n++;
        if (e > L.e) Object.assign(L, { e, who: r.d >= r.p ? r.who : r.pt, i, held });
        T.list.set(label, L);
      }
    }
  };
  run(12);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  run(40);
  const home = (dist, n = 30) => {
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    p.debug.teleport(0, -dist);
    run(n, () => { p.debug.teleport(0, -dist); });
  };
  const names = K.MOVE_NAMES.filter((n) => !env.GCD_MOVES || env.GCD_MOVES.split(',').includes(n));
  const nPh = Math.max(1, K.maxPhase ?? 3);
  let played = 0;
  for (let ph = 1; ph <= nPh; ph++) {
    if (ph > 1) {
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      label = `into phase ${ph}`;
      run(50);
    }
    for (const name of names) {
      const def = K.MOVES[name], w = Array.isArray(def.weight) ? def.weight[ph - 1] ?? 0 : def.weight ?? 0;
      if (def.transition || def.terrain || ph < (def.phase ?? 1) || !(def.counter || def.manual || w > 0)) continue;
      label = `${name} P${ph}`;
      home(3, 12);
      if (!d.debug.trigger(name)) continue;
      const A = d.brain.act;
      played++;
      run(480, () => d.brain.act === A);
    }
    label = `the stand P${ph}`;
    home(4, 90);
    label = `the footwork P${ph}`;
    d.debug.setAI(true);
    let ang = 0;
    run(200, (i) => { ang += 0.02; p.debug.teleport(Math.sin(ang) * (8 - i * 0.02), -Math.cos(ang) * (8 - i * 0.02)); });
    d.debug.setAI(false);
    for (const k of ['stagger', 'postureBreak']) {
      label = `${k} P${ph}`;
      home(3, 20);
      d.debug[k]();
      run(200);
    }
    // (struck in the middle of things: the reactions, his guard, his blade stopped)
    label = `struck P${ph}`;
    home(1.9, 10);
    run(260, (i) => { p.debug.teleport(0, -1.9); if (i % 23 === 0) G.input.click(0); if (i % 90 === 50) d.debug.trigger(names[(i * 7) % names.length]); });
  }
  label = 'a reset';
  d.reset();
  run(60);
  if (snaps) {
    const most = [...J.list].sort((a, b) => b[1][0] - b[1][1] - (a[1][0] - a[1][1])).slice(0, 6).map(([k, [x, y]]) => `${k} ${x} → ${y}`);
    out(`     ${level} SNAPS: ${played} moves, ${T.frames} frames: a limb leaves its way by over ${JUMP} m in a frame ${J.a} times on the old body, ${J.b} on the drawn one\n       ${most.join(' · ')}`);
    return;
  }
  const top = [...T.list].sort((a, b) => b[1].e - a[1].e).slice(0, 8).map(([k, L]) => `${k}: ${L.e.toExponential(1)} ${L.who} (${L.n} fr, first worst ${L.i}${L.held ? ', held' : ''})`);
  assert(!T.off, `${level} ON: the drawn body on him at the end of every step`);
  assert(T.frames > 600 && T.bad === 0, `${level} TWIN: ${played} moves, ${T.frames} frames (${T.held} held at a contact), ${T.bad} apart${top.length ? '\n       ' + top.join('\n       ') : ''}`);
  // SAFE: the switch off again
  setLook('anatomy', '0');
  G.tick(DT);
  assert(d.drawn === null && !Object.prototype.hasOwnProperty.call(d.anim, 'play') && !Object.prototype.hasOwnProperty.call(d.bossBody, 'step'), `${level} SAFE: the switch off leaves one body, as built`);
}
// ---------------------------------------------------------------------------------------------------- FIGHT
/** A fight from one seed: his mind, the hero and the flow roll on a stream of their own (what is drawn rolls on another). */
function fight(level, look, seed, secs) {
  const S = stage(level, look, seed);
  if (!S) return null;
  const { G, d, p } = S, { game } = G;
  G.allowHitstop = true;
  const mind = mulberry32(seed * 7919 + 3), fx = mulberry32(seed * 104729 + 11), hero = mulberry32(seed * 31 + 7);
  let deep = 0;
  Math.random = () => (deep > 0 ? mind() : fx());
  const own = (o, k) => {
    const f = o[k].bind(o);
    o[k] = (...a) => { deep++; try { return f(...a); } finally { deep--; } };
  };
  own(d.brain, 'update');
  own(p, 'update');
  own(game.flow, 'update');
  // (effects drawn from inside his mind roll on the drawn stream: every method of his fx, and a burn on the ground, which lies where a beam is SEEN to end)
  for (const O of [d.fx, game.world?.scorch]) for (let P = O; P && P !== Object.prototype; P = Object.getPrototypeOf(P)) {
    for (const k of Object.getOwnPropertyNames(P)) {
      if (k === 'constructor' || typeof Object.getOwnPropertyDescriptor(P, k).value !== 'function' || Object.prototype.hasOwnProperty.call(O, k)) continue;
      const f = O[k];
      O[k] = function (...a) { const was = deep; deep = 0; try { return f.apply(this, a); } finally { deep = was; } };
    }
  }
  const E = [];
  G.watch = (n) => { if (/^(combat|dragon|player):/.test(n)) E.push(n); };
  G.run(0.2);
  game.flow.debug.toState('boss');
  p.debug.god = true;
  const rows = [], r6 = (x) => Math.round(x * 1e6) / 1e6;
  let far = 0;
  for (let i = 0; i < secs * 60; i++) {
    const roll = hero(), dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
    if (dist > 3) G.input.hold('KeyW');
    else G.input.release('KeyW');
    // (one who fights from afar would throw the same three things all fight long: after a second and a half out there the hero is put before him)
    far = dist > 5 ? far + 1 : 0;
    if (far > 90) p.debug.teleport(d.position.x + Math.sin(d.yaw) * 2.4, d.position.z + Math.cos(d.yaw) * 2.4), (far = 0);
    if (i % 17 === 0 && roll < 0.5) G.input.click(0);
    if (i % 41 === 0) (roll < 0.5 ? G.input.tap('Space') : G.input.click(2));
    if (i % 240 === 239 && d.hp < d.maxHp * 0.3) d.hp = d.maxHp * 0.6;
    p.hp = p.maxHp;
    G.tick(DT);
    const s = d._hs?.[1] ?? { x: 0, y: 0, z: 0 };
    rows.push([d.mode, d.brain.act?.name ?? d.brain.react?.kind ?? '-', r6(d.brain.act?.t ?? d.brain.modeT ?? 0), r6(d.position.x), r6(d.drawn?.on ? d.drawn.high.a : d.position.y), r6(d.position.z), r6(d.yaw), r6(d.hp), r6(d.posture), p.state, r6(p.position.x), r6(p.position.z), r6(p.hp), r6(s.x), r6(s.y), r6(s.z), E.splice(0).join(' ')].join('|'));
  }
  return { rows, on: !!d.drawn, acts: new Set(rows.map((x) => x.split('|')[1])).size };
}

function parity(level) {
  const secs = Number(env.GCD_SECS ?? 45), seeds = (env.GCD_SEEDS ?? '1,2').split(',').map(Number), look = env.GCD_LOOK ?? 'a';
  for (const seed of seeds) {
    const a = fight(level, '0', seed, secs);
    if (!a) return;
    const b = fight(level, look, seed, secs);
    let i = 0;
    while (i < a.rows.length && a.rows[i] === b.rows[i]) i++;
    const same = i === a.rows.length;
    assert(b.on && !a.on && same, `${level} FIGHT seed ${seed}: ${secs} s, ${a.acts} of his moves and states, ${same ? 'every frame the same' : `apart from ${(i / 60).toFixed(2)} s:\n       0 ${a.rows[i]}\n       ${look} ${b.rows[i]}`}`);
  }
}

// ---------------------------------------------------------------------------------------------------- JOINTS
const { Joints, JOINTS } = await imp('src/entities/enemies/duelist/joints.js');
/** Which way a forearm folds, off his joints (as his chest has them: he is drawn leaning): how far (degrees) it is turned about its upper arm from the
 *  middle of what a shoulder turns one through (ahead for an arm that hangs, in and up for one that reaches ahead, in and back over his head, down for one
 *  drawn back), and how far the elbow is bent. */
function foldOf(r, i) {
  const a = i ? r.arms.L : r.arms.R, side = (v) => (i ? v : [-v[0], v[1], v[2]]), uq = a.upper.quaternion.toArray(), p = a.fore.position;
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, square = (v, u) => { const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; return v.map((x, j) => x - d * u[j]); };
  const u = unit(side(rot(uq, p.x, p.y, p.z))), f = unit(side(rot(uq, ...rot(a.fore.quaternion.toArray(), 0, -1, 0)))), [x, y, z] = u;
  const mid = square([-0.4 - 0.3 * y - 0.54 * Math.max(0, z) + 0.4 * x, 0.34 + 1.5 * Math.min(0, z) * Math.max(0, Math.min(1, 1 - x / 0.7)), 0.15 - 0.85 * y + 0.79 * x], u);
  return { by: between(square(f, u), mid), bent: between(u, f) };
}
/** % of the time an arm bent by more than 35 degrees may be turned over 110 from that middle: a hand that whips round takes its elbow along in a few
 *  frames. Without the pass it is .5 to 1.5. */
const FOLDS = 0.35;
function joints(level) {
  const S = stage(level, env.GCD_LOOK || 'a');
  if (!S) return;
  const { G, d, p } = S, tick = (n) => { for (let i = 0; i < n; i++) G.tick(DT); }, T = { n: 0, hand: 0, held: 0, out: 0, turn: 0, back: 0, struck: 0, armed: 0, foot: 0, low: 9, bad: 0, who: '', arms: 0, fold: 0, most: 0, at: '' };
  const m4 = (o) => { o.updateWorldMatrix(true, false); return o.matrixWorld.elements; };
  const end = (o, l) => { const e = m4(o), k = Math.hypot(e[4], e[5], e[6]); return [e[12] - l * k * (e[4] / k), e[13] - l * k * (e[5] / k), e[14] - l * k * (e[6] / k)]; };
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const J = d.drawn?.B?.joints ?? (tick(2), d.drawn?.B?.joints), arm = Joints.prototype._arm, carry = JOINTS.collar.carry?.[d.kit.id] ?? 0;
  if (!J) { assert(false, `${level} JOINTS: no joint pass on the drawn body`); return; }
  J._arm = function (r, i) {
    const a = i ? r.arms.L : r.arms.R, h0 = end(a.fore, 0.27), w0 = a.wrist ? [...m4(a.wrist)] : null;
    const m = this.arms[i];
    arm.call(this, r, i);
    const free = this._free(i) > 0; // (after: whether it is in a pocket is this frame's)
    // (a free hand in his face or ribs goes round them, by `out`: nothing else moves a hand, and nothing at all one that holds or strikes)
    // (a kit whose hand goes with its shoulder, `collar.carry`: by as much as the shoulder went, `gave`, and no more)
    const e = m4(a.fore), size = Math.hypot(e[4], e[5], e[6]), out = m.out.length() * size, shoulder = m.gave.length() * size * carry;
    // (an arm further back than a shoulder goes comes down about that shoulder by `back`, all of it: the hand is where that turn puts it,
    //  as it was turned, to the hair; a blade's by no more than `behind.sword`, and one that strikes just now not at all)
    const S = m4(a.upper).slice(12, 15), x = [...m4(r.chest)].slice(0, 3), xl = Math.hypot(...x), c = Math.cos(m.back), sn = -Math.sin(m.back), [ax, ay, az] = x.map((v) => v / xl);
    const about = ([p, q, w]) => { const dot = (ax * p + ay * q + az * w) * (1 - c); return [p * c + (ay * w - az * q) * sn + ax * dot, q * c + (az * p - ax * w) * sn + ay * dot, w * c + (ax * q - ay * p) * sn + az * dot]; };
    const go = about(h0.map((v, k) => v - S[k])).map((v, k) => v + S[k]);
    T.hand = Math.max(T.hand, far(end(a.fore, 0.27), go) - out - shoulder);
    T.back = Math.max(T.back, m.back);
    if (this._struck(i) <= 1 / 120) T.struck = Math.max(T.struck, m.back);
    if (!i && (d.kit.blade?.tip ?? 0) > 0.3) T.armed = Math.max(T.armed, m.back);
    if (w0) { const y = about([w0[4], w0[5], w0[6]]); w0[4] = y[0]; w0[5] = y[1]; w0[6] = y[2]; }
    T.took = Math.max(T.took ?? 0, shoulder);
    T.out = Math.max(T.out, out);
    if (!free && T.was?.[i] === false) T.held = Math.max(T.held, out - (T.last?.[i] ?? 0));
    (T.last ??= [])[i] = out;
    (T.was ??= [])[i] = free;
    if (w0) { const w = m4(a.wrist), k = Math.hypot(w[4], w[5], w[6]) * Math.hypot(w0[4], w0[5], w0[6]), c = (w[4] * w0[4] + w[5] * w0[5] + w[6] * w0[6]) / k; T.turn = Math.max(T.turn, c === c ? Math.acos(Math.max(-1, Math.min(1, c))) : 9); }
  };
  tick(12);
  G.game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  tick(40);
  // (the animator puts his guard in the place of a pose that is not a number: every joint is one again, and he has snapped upright)
  const watch = (an) => {
    const feet = an._feet;
    an.watched = true;
    an._feet = function (dt) {
      feet.call(this, dt);
      if (!this.cur.every(Number.isFinite)) { T.bad++; T.who ||= `his pose in ${d.brain.act?.name ?? d.mode} at ${(d.brain.act?.t ?? 0).toFixed(2)} s`; }
    };
  };
  const put = d.drawn.put.bind(d.drawn);
  d.drawn.put = (dt) => {
    if (d.drawn.B && !d.drawn.B.watched) watch(d.drawn.B);
    put(dt);
    T.n++;
    for (const i of [0, 1]) {
      const f = foldOf(d.rig, i);
      T.arms++;
      if (!(f.bent > 35 && f.by > 110)) continue;
      T.fold++;
      if (env.GCD_FOLD) (T.per ??= {})[`${d.brain.act?.name ?? d.mode} ${i ? 'L' : 'R'}`] = (T.per?.[`${d.brain.act?.name ?? d.mode} ${i ? 'L' : 'R'}`] ?? 0) + 1;
      if (f.by > T.most) (T.most = f.by), (T.at = `${i ? 'left' : 'right'} in ${d.brain.act?.name ?? d.mode} at ${(d.brain.act?.t ?? 0).toFixed(2)} s`);
    }
    for (const n of d.drawn.nodes) for (let k = 0; k < 10; k++) if (!Number.isFinite(n.b[k])) { T.bad++; T.who ||= `${nameOf(d, n.o)} in ${d.brain.act?.name ?? d.mode}`; break; }
  };
  const home = [d.position.x, d.position.z];
  for (const name of Object.keys(d.kit.MOVES)) {
    if (env.GCD_MOVES && !env.GCD_MOVES.split(',').includes(name)) continue;
    d.position.x = home[0];
    d.position.z = home[1];
    d.debug.trigger(name);
    for (let i = 0; i < 200 && d.brain.act; i++) tick(1);
    tick(6);
  }
  assert(T.n > 600 && T.bad === 0, `${level} JOINTS: every joint a number through ${T.n} frames${T.bad ? `, but ${T.bad}: ${T.who}` : ''}`);
  const folds = (100 * T.fold) / T.arms;
  if (T.per) out(`     ${Object.entries(T.per).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, n]) => `${k} ${n}`).join(' · ')}`);
  assert(folds < FOLDS, `${level} JOINTS: ${folds.toFixed(2)} % of the time an arm folds the way no shoulder turns it${T.fold ? `, the most ${T.most.toFixed(0)} degrees round, the ${T.at}` : ''}`);
  assert(T.hand < 0.012 && T.turn < 0.01 && T.held < 1e-4 && T.armed <= JOINTS.behind.sword + 1e-6 && T.struck < 0.06, `${level} JOINTS: the hands stay: moved ${(T.hand * 100).toFixed(2)} cm, turned ${(T.turn * 57.3).toFixed(2)} deg at most (a free one out of his body by ${(T.out * 100).toFixed(1)} cm; one that holds or strikes by ${(T.held * 100).toFixed(2)}; an arm behind his back brought down by ${(T.back * 57.3).toFixed(0)} deg, a blade's by ${(T.armed * 57.3).toFixed(0)}, one that strikes just then by ${(T.struck * 57.3).toFixed(1)}${carry ? `; with its shoulder by ${(T.took * 100).toFixed(1)}` : ''})`);
}

// ---------------------------------------------------------------------------------------------------- LEGS
const { soleOf, outlineOf } = await imp('src/entities/enemies/duelist/soles.js');
const rot = (q, x, y, z) => {
  const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
};
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const between = (a, b) => (Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1)))) * 180) / Math.PI;
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** The drawn legs, chest and hands of `d` in his root's space; `pts`: his soles' outlines (soles.js), R and L. */
function legsOf(d, pts) {
  const at = (P, o) => { const v = rot(P.q, o.position.x, o.position.y, o.position.z), q = o.quaternion; return { p: [P.p[0] + v[0], P.p[1] + v[1], P.p[2] + v[2]], q: qmul(P.q, [q.x, q.y, q.z, q.w]) }; };
  const r = d.rig, body = at({ p: [0, 0, 0], q: [0, 0, 0, 1] }, r.body), pel = at(body, r.pelvis), o = { pel, chest: at(at(pel, r.spine), r.chest) };
  for (const k of ['R', 'L']) {
    const th = (o['th' + k] = at(pel, r.legs[k].thigh)), kn = (o['kn' + k] = at(th, r.legs[k].shin)), fo = (o['fo' + k] = at(kn, r.legs[k].foot));
    o['low' + k] = Math.min(...pts[k].map(([z, y]) => fo.p[1] + rot(fo.q, 0, y, z)[1]));
    const el = at(at(o.chest, r.arms[k].upper), r.arms[k].fore), h = rot(el.q, 0, -0.27, 0);
    o['ha' + k] = [el.p[0] + h[0], el.p[1] + h[1], el.p[2] + h[2]];
  }
  return o;
}

/** The bars. `deep` cm a sole goes into the street; `off`, `bent`: of the time a foot stood, % its knee was over 35 degrees off it, its
 *  ankle bent over 50; `both`: % of the time with neither foot down and he on the floor, not in a dash; `ring` cm the end that rings the
 *  floor is over it in the frame of the blow; `kick`: the least a kick's knee is open (degrees); `rise` cm his hips come up in .1 s, but
 *  for a push off the floor and the drive of a blow; `fast` cm a foot goes round his hips in a frame (cm: his own, before he is drawn larger);
 *  `pace`: how many times his own time the drawn clip runs once a blow has landed and let go; `glide` m his soles are drawn along the floor in
 *  one move (no point of one that touches stays where it is: a foot turned on its ball does not glide); `seat`: in thousandths
 *  of the time in his moves, he sits on nothing: his weight 10 cm or more behind both his feet, one of them down. */
const BARS = { deep: 2.5, off: 3, bent: 1, both: 6, ring: 8, kick: 100, rise: 24, fast: 60, pace: 1.65, glide: 4, seat: 1 };
// (Halcyon flies: he floats at rest, kicks off the air, and is on the street mostly to kneel on it, on his toes behind that knee)
const LEG_BARS = { city: { off: 12, bent: 9, both: 15, rise: 26 } };
function legs(level) {
  const S = stage(level, env.GCD_LOOK || 'a');
  if (!S) return;
  const { G, d, p } = S, { game } = G, K = d.kit, pts = { R: outlineOf(soleOf(K.id), 0, true), L: outlineOf(soleOf(K.id), 1, true) };
  G.allowHitstop = true;
  const worst = {}, by = {}, T = { n: 0, stood: 0, off: 0, bent: 0, both: 0, seat: 0, on: 0, blows: 0, kicks: 0 };
  const soles = { R: null, L: null }, glide = {};
  let label = '', was = null, hips = [], rises = [], tick = 0;
  const now = () => `${label} at ${(d.brain.act?.t ?? d.brain.react?.t ?? 0).toFixed(2)} s`;
  const say = (k, v, what = '', at = now()) => { if (label && !(v <= (worst[k]?.[0] ?? -Infinity))) worst[k] = [v, at + what]; };
  const count = (k) => { T[k]++; (by[k] ??= {})[label] = (by[k][label] ?? 0) + 1; };
  const read = () => legsOf(d, pts);
  /** How far his weight (his head, trunk, arms and legs) is behind the nearer of his ankles, the way his hips look and the way he faces. */
  const behind = (o) => {
    const n = rot(o.chest.q, 0, 0.31, 0), H = [o.chest.p[0] + n[0], 0, o.chest.p[2] + n[2]], f = rot(o.pel.q, 0, 0, 1), W = [0, 0, 0], put = (a, b, t, w) => { for (const i of [0, 2]) W[i] += w * (a[i] + (b[i] - a[i]) * t); };
    put(H, H, 0, 0.08);
    put(o.pel.p, H, 0.42, 0.5);
    for (const k of ['R', 'L']) (put(o.chest.p, o['ha' + k], 0.5, 0.05), put(o['th' + k].p, o['kn' + k].p, 0.43, 0.1), put(o['kn' + k].p, o['fo' + k].p, 0.6, 0.06));
    return Math.min(...[o.foR.p, o.foL.p].map((a) => Math.min(a[2] - W[2], ((a[0] - W[0]) * f[0] + (a[2] - W[2]) * f[2]) / Math.max(0.1, Math.hypot(f[0], f[2])))));
  };
  const step = () => {
    p.hp = p.maxHp;
    const act = d.brain.act, t0 = act?.t ?? 0, x = d.position.x, z = d.position.z, C = d.drawn?.clock, s0 = C?.held ? NaN : C?.s ?? NaN;
    G.tick(DT);
    if (!d.drawn?.on || !label) return;
    const o = read(), high = d.position.y / d.drawScale, v = Math.hypot(d.position.x - x, d.position.z - z) / DT, floor = high < 0.02 && !(d.drawn.B.air > 0.02);
    T.n++;
    // (the street, wherever his root is over it: he is drawn larger than he is posed)
    for (const k of ['R', 'L']) say('deep', -100 * (o['low' + k] + high), ` (${k})`);
    if (floor) {
      T.on++;
      for (const k of ['R', 'L']) {
        if (o['low' + k] > 0.012) continue;
        T.stood++;
        const A = o['fo' + k], shin = less(o['kn' + k].p, A.p), l = less(o['th' + k].p, A.p), fwd = rot(A.q, 0, 0, 1), t = (shin[0] * l[0] + shin[1] * l[1] + shin[2] * l[2]) / (l[0] ** 2 + l[1] ** 2 + l[2] ** 2 || 1), n = [shin[0] - l[0] * t, 0, shin[2] - l[2] * t];
        if (Math.hypot(n[0], n[2]) > 0.05 && between(n, [fwd[0], 0, fwd[2]]) > 35) count('off');
        if (shin[0] * fwd[0] + shin[1] * fwd[1] + shin[2] * fwd[2] > 0 && between(shin, rot(A.q, 0, 1, 0)) > 50) count('bent');
      }
      if (v < 4.5 && o.lowR > 0.03 && o.lowL > 0.03) count('both');
      if (act?.t > t0 && o.pel.p[1] > 0.45 && Math.min(o.lowR, o.lowL) < 0.03 && behind(o) > 0.1) count('seat');
    }
    // (a sole on the floor in this frame and in the last)
    const c = Math.cos(d.object3d.rotation.y), s = Math.sin(d.object3d.rotation.y), Z = d.drawScale;
    for (const k of ['R', 'L']) {
      const F = o['fo' + k], old = was && v < 30 ? soles[k] : null;
      soles[k] = pts[k].map(([z, y]) => { const n = rot(F.q, 0, y, z), a = F.p[0] + n[0], b = F.p[2] + n[2]; return [d.position.x + Z * (a * c + b * s), d.position.z + Z * (b * c - a * s), F.p[1] + n[1] + high < 0.012]; });
      const l = old ? Math.min(...soles[k].map((q, j) => (q[2] && old[j][2] ? Math.hypot(q[0] - old[j][0], q[1] - old[j][1]) : Infinity))) : Infinity;
      if (l < Infinity && l / DT > 0.12) say('glide', (glide[label] = (glide[label] ?? 0) + l), '', label);
    }
    // (a foot round his hips in one frame; a blink, and a blow that is told in one, put him there at once)
    if (was && v < 30 && !act?.beats.some((b) => (b.def.draw || b.def.blink) && Math.abs(act.t - b.impact) < 0.05)) for (const k of ['R', 'L']) {
      const n = less(o['fo' + k].p, o.pel.p), l = less(was['fo' + k].p, was.pel.p);
      say('fast', 100 * Math.hypot(n[0] - l[0], n[1] - l[1], n[2] - l[2]), ` (${k})`);
    }
    // his hips, over .1 s of a floor he has a foot on all the while (the freeze of a hit is no time)
    if (!was) hips.length = rises.length = 0;
    else if (!(floor && Math.min(o.lowR, o.lowL) < 0.03)) hips.length = rises.length = 0; // (up he goes: that was the push)
    else if (!act || act.t - t0 > DT / 2) {
      hips.push(o.pel.p[1]);
      if (hips.length > 7) hips.shift();
      if (hips.length === 7 && !act?.beats.some((b) => !b.feint && Math.abs(t0 - b.impact) < 0.14)) rises.push([tick, 100 * (hips[6] - hips[0]), now()]);
      while (rises.length && tick - rises[0][0] > 9) say('rise', rises[0][1], '', rises.shift()[2]);
    }
    // his clip's pace on his way out of a blow (a pose put there at once, or held, has none)
    const gone = act && d.brain.act === act ? act.t - t0 : 0, pace = (C?.s - s0) / gone;
    if (gone > 0.7 * DT && !C.held && pace < 6 && act.beats.some((b) => !b.feint && act.t - b.impact > 0 && act.t - b.impact < 0.35) && !act.beats.some((b) => !b.feint && b.impact > t0 && b.impact - act.t < 0.2)) say('pace', pace);
    // the blows
    if (d.mode === 'act' && d.brain.act === act && act) for (const [i, b] of act.beats.entries()) {
      if (b.feint || !(b.def.damage > 0) || !(t0 < b.impact && act.t >= b.impact)) continue;
      const part = b.def.part ?? '', side = /L$/.test(part) ? 'L' : 'R', own = d.drawn.body.sig?.[i];
      T.blows++;
      if (b.def.ring && !b.def.air && /^(foot|fist)/.test(part) && !(K.blade?.tip > 0.3)) say('ring', 100 * (/^foot/.test(part) ? o['low' + side] + high : o['ha' + side][1] + high - 0.05), ` #${i} ${part}`);
      else if (/^foot/.test(part) && own?.kick && !b.def.lift && !b.def.leap) (T.kicks++, say('kick', -between(less(o['th' + side].p, o['kn' + side].p), less(o['fo' + side].p, o['kn' + side].p)), ` #${i}`));
    }
    was = o;
    tick++;
  };
  const run = (n, each) => { for (let i = 0; i < n; i++) { if (each?.(i) === false) return; step(); } };
  const home = (dist, n = 14) => {
    const l = label;
    label = '';
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    d.anim.teleported?.();
    run(n, () => { p.debug.teleport(0, -dist); });
    label = l;
    was = null;
  };
  run(12);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  run(40);
  const last = Math.max(1, K.maxPhase ?? 3), all = !!env.GCD_ALL;
  // (each move once, in the last phase he has it in; GCD_ALL: in every one)
  const plays = (name, ph) => {
    const def = K.MOVES[name], w = Array.isArray(def.weight) ? def.weight[ph - 1] ?? 0 : def.weight ?? 0;
    return ph <= last && ph >= (def.phase ?? 1) && !def.transition && !def.terrain && (def.counter || def.manual || w > 0);
  };
  const here = (name, ph) => plays(name, ph) && (all || ![...Array(last - ph).keys()].some((k) => plays(name, ph + 1 + k)));
  for (let ph = 1; ph <= last; ph++) {
    if (ph > 1) {
      label = '';
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      run(50);
    }
    for (const kind of ph === 1 ? ['backstep', 'sidestep', 'stagger', 'recoil', 'reeling', 'trampled', 'crashed'] : ph === last || all ? ['stagger', 'recoil'] : []) {
      if (!d.brain.C?.[kind] || env.GCD_MOVES) continue;
      label = `${kind} P${ph}`;
      home(2.4, 20);
      if (d.brain.startReact(kind)) run(200, () => d.mode === 'react');
      run(16);
    }
    if (!env.GCD_MOVES && (ph === 1 || ph === last || all)) {
      label = `the break P${ph}`;
      home(2.4, 20);
      d.debug.postureBreak();
      run(400, (i) => i < 6 || d.mode === 'broken' || d.mode === 'react');
      run(16);
    }
    for (const name of K.MOVE_NAMES) {
      const band = K.MOVES[name].band ?? [0, 4];
      if (!here(name, ph) || (env.GCD_MOVES && !env.GCD_MOVES.split(',').includes(name))) continue;
      label = `${name} P${ph}`;
      home(Math.max(2, Math.min(6, (band[0] + Math.min(band[1], 8)) / 2)));
      if (!d.debug.trigger(name)) continue;
      const A = d.brain.act;
      run(480, () => d.brain.act === A);
      run(12);
    }
  }
  const pc = (a, b) => (100 * a) / Math.max(1, b), of = { deep: worst.deep?.[0] ?? 0, off: pc(T.off, T.stood), bent: pc(T.bent, T.stood), both: pc(T.both, T.on), ring: worst.ring?.[0] ?? 0, kick: worst.kick ? -worst.kick[0] : 180, rise: worst.rise?.[0] ?? 0, fast: worst.fast?.[0] ?? 0, pace: worst.pace?.[0] ?? 0, glide: worst.glide?.[0] ?? 0, seat: 10 * pc(T.seat, T.on) };
  const bar = { ...BARS, ...LEG_BARS[level] }, over = Object.keys(BARS).filter((k) => (k === 'kick' ? of[k] < bar[k] : of[k] > bar[k]));
  assert(T.n > 600 && !over.length, `${level} LEGS: ${T.n} frames, ${T.blows} blows (${T.kicks} kicks): ${Object.keys(BARS).map((k) => `${k} ${of[k].toFixed(1)}`).join(', ')}${over.map((k) => `\n       ${k} ${of[k].toFixed(1)}, the bar ${bar[k]}${worst[k] ? `: ${worst[k][1]}` : ''}`).join('')}`);
  if (env.GCD_WORST) {
    for (const [k, [v, w]] of Object.entries(worst)) out(`       ${k} ${Math.abs(v).toFixed(1)}: ${w}`);
    for (const k of Object.keys(by)) out(`       ${k} in ${Object.entries(by[k]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l, n]) => `${l} (${n})`).join(', ')}`);
  }
}

// ---------------------------------------------------------------------------------------------------- WALKS
/** Where the hero runs while he comes after him on foot (s, how far off he starts, where to; `wall`: one at his back, that far behind him). */
const saw = (u) => 1 - Math.abs((((u + 0.25) % 1) + 1) % 1 * 2 - 1) * 2, there = (t) => (t < 1.8 ? 3.4 * t : t < 2.3 ? 6.1 : 6.1 - 3.4 * (t - 2.3));
const RUNS = {
  round: { secs: 4, dist: 3.4, to: (t, o) => [o.x + 3.4 * Math.sin(1.5 * t), o.z - 3.4 * Math.cos(1.5 * t)] },
  past: { secs: 3, dist: 8, to: (t) => [1.1, -4 + 6.4 * t] },
  weave: { secs: 4, dist: 3.6, to: (t) => [1.35 * saw(t / 0.9), -3.1 - 0.9 * saw(t / 1.36 + 0.3)] },
  wall: { secs: 5.4, dist: 3, wall: 1.2, to: (t, o) => (t < 1 ? [0, o.z - Math.max(0.95, 3 - 2.4 * t)] : [there(t - 1), -1]) },
};
/** Bars, a little over what he was left at. `off`: of the frames a foot stands, in how many (%) the knee over it looks more than 35 degrees away from
 *  it, `knee` the furthest (degrees); `minds`: how often he has settled on going forward or backward and goes the other way about again within five
 *  frames (his hips, his knees and the clip that walks him go over each time); `foot`: cm a foot goes round his hips in one frame. */
const WALK_BARS = { off: 1.5, knee: 75, minds: 1, foot: 36 };
async function walks(level) {
  const S = stage(level, env.GCD_LOOK || 'a');
  if (!S) return;
  const { G, d, p } = S, K = d.kit, pts = { R: outlineOf(soleOf(K.id), 0, true), L: outlineOf(soleOf(K.id), 1, true) }, worst = { knee: [0, ''], foot: [0, ''], minds: [0, ''] };
  let n = 0, stood = 0, off = 0, minds = 0, was = null, back = null, since = 99, at = '';
  const step = () => {
    p.hp = p.maxHp;
    G.tick(DT);
    if (!d.drawn?.on || !at) return;
    const o = legsOf(d, pts), W = d.drawn.B.wk;
    n++;
    since++;
    if (W?.ok && W.w > 0.1) {
      if (back !== null && W.back !== back) {
        if (since <= 5) worst.minds[1] += `${minds++ ? ', ' : ''}${at}`;
        since = 0;
      }
      back = W.back;
    } else back = null;
    for (const k of ['R', 'L']) {
      const A = o['fo' + k], l = less(o['th' + k].p, A.p), shin = less(o['kn' + k].p, A.p), t = (shin[0] * l[0] + shin[1] * l[1] + shin[2] * l[2]) / (l[0] ** 2 + l[1] ** 2 + l[2] ** 2 || 1), out = [shin[0] - l[0] * t, 0, shin[2] - l[2] * t];
      if (was) {
        const a = less(A.p, o.pel.p), b = less(was['fo' + k].p, was.pel.p), go = 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (go > worst.foot[0]) worst.foot = [go, `${at} (${k})`];
      }
      if (d.position.y / d.drawScale > 0.02 || d.drawn.B.air > 0.02 || o['low' + k] > 0.012) continue;
      stood++;
      const f = rot(A.q, 0, 0, 1), by = Math.hypot(out[0], out[2]) > 0.05 ? between(out, [f[0], 0, f[2]]) : 0;
      if (by > 35) off++;
      if (by > worst.knee[0]) worst.knee = [by, `${at} (${k})`];
    }
    was = o;
  };
  for (let i = 0; i < 12; i++) step();
  G.game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  for (let i = 0; i < 40; i++) step();
  await new Promise((r) => setTimeout(r, 30)); // (a model's own walk comes in by import(): nothing else here lets it through)
  const last = Math.max(1, K.maxPhase ?? 3);
  for (const ph of new Set([1, last])) {
    if (ph > 1) {
      at = '';
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      for (let i = 0; i < 50; i++) step();
    }
    for (const [name, R] of Object.entries(RUNS)) {
      at = '';
      d.debug.setAI(false);
      d.position.x = d.position.z = 0;
      d.yaw = Math.PI;
      d.anim.teleported?.();
      for (let i = 0; i < 60; i++) p.debug.teleport(0, -R.dist), step();
      const wall = [];
      if (R.wall) for (let x = -14; x <= 14; x += 0.5) wall.push(G.game.world.colliders.add(x, R.wall + 0.5, 0.5));
      d.debug.setAI(true);
      was = back = null;
      for (let i = 0; i < R.secs * 60; i++) {
        d.brain.gapT = 99;
        if (d.brain.counter) d.brain.counter.pending = false;
        const [x, z] = R.to(i * DT, d.position);
        p.debug.teleport(x, z);
        at = `${name} P${ph} at ${(i * DT).toFixed(2)} s`;
        step();
      }
      d.debug.setAI(false);
      for (const c of wall) G.game.world.colliders.remove(c);
    }
  }
  const of = { off: (100 * off) / Math.max(1, stood), knee: worst.knee[0], minds, foot: worst.foot[0] }, bad = Object.keys(WALK_BARS).filter((k) => of[k] > WALK_BARS[k]);
  assert(n > 1500 && !bad.length, `${level} WALKS: ${n} frames, ${stood} soles down: ${Object.keys(WALK_BARS).map((k) => `${k} ${of[k].toFixed(1)}`).join(', ')}${bad.map((k) => `\n       ${k} ${of[k].toFixed(1)} over ${WALK_BARS[k]}${worst[k] ? `: ${worst[k][1]}` : ''}`).join('')}`);
  if (env.GCD_WORST) out(`       knee ${worst.knee[0].toFixed(0)}: ${worst.knee[1]}; foot ${worst.foot[0].toFixed(0)}: ${worst.foot[1]}; minds: ${worst.minds[1]}`);
}

// ---------------------------------------------------------------------------------------------------- OPTIONS
const { LOOK_SWITCHES } = await imp('src/dev/labLooks.js');
const { pickedOf } = await imp('src/entities/enemies/duelist/lookSwitch.js');
function options(level) {
  const S = stage(level, 'a');
  if (!S) return;
  const K = S.d.kit, bad = new Map(), numbers = (v) => (Array.isArray(v) ? v.every(numbers) : typeof v === 'number' && Number.isFinite(v));
  let n = 0, set = 0;
  for (const [name, values, , pick, , levels] of LOOK_SWITCHES) {
    if (name === 'anatomy' || (levels && !levels.includes(level) && !levels.includes('all'))) continue;
    for (const v of values) {
      if (v === (pickedOf(name) ?? pick)) continue;
      setLook(name, v);
      set++;
      for (const m of K.MOVE_NAMES) {
        for (let ph = K.MOVES[m].phase ?? 1; ph <= 4; ph++) {
          const at = (what) => { const k = `?${name}=${v}: ${m}: ${what}`; if (!bad.has(k)) bad.set(k, ph); };
          try {
            const clip = K.realise(m, ph, () => 0.5)?.clip;
            if (!clip) continue;
            n++;
            for (const c of [clip, clip.drawn]) for (const { f, V } of c?.tracks ?? []) if (!V.every(numbers)) at(`no number in ${f}`);
          } catch (e) {
            at(e.message);
          }
        }
      }
      setLook(name, null);
    }
  }
  assert(n > 300 && !bad.size, `${level} OPTIONS: ${n} moves laid out under ${set} options${[...bad].slice(0, 12).map(([k, ph]) => `\n       ${k} (phase ${ph})`).join('')}`);
}

// ---------------------------------------------------------------------------------------------------- SKIN
const { isRigidSource } = await imp('src/render/rigidBatch.js');
function skin(level) {
  const S = stage(level, 'a');
  if (!S) return;
  const { G, d } = S, bad = new Map();
  let n = 0;
  const look = (when) => d.object3d.traverse((m) => {
    if (!m.isMesh || !isRigidSource(m)) return;
    const P = m.geometry.attributes.position, run = m.userData.batchRun, B = run.mesh.geometry.attributes.position;
    let off = run.mesh.parent && run.n === P.count ? 0 : Infinity;
    for (let i = 0; i < P.count && off < 1e-5; i++) {
      const j = run.v0 + i;
      off = Math.max(off, Math.abs(P.getX(i) - B.getX(j)), Math.abs(P.getY(i) - B.getY(j)), Math.abs(P.getZ(i) - B.getZ(j)));
    }
    n++;
    if (off >= 1e-5 && !bad.has(m)) bad.set(m, `${nameOf(d, m.parent)}/${m.name || 'mesh'} of ${P.count} points, ${when}: ${off === Infinity ? 'another shape' : `${(off * 100).toFixed(2)} cm off`}`);
  });
  const go = (when) => {
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 20; k++) G.tick(DT);
      look(when);
    }
  };
  go('as he comes');
  setLook('anatomy', '0');
  go('the switch off');
  setLook('anatomy', 'a');
  go('on again');
  for (let ph = 2, last = Math.max(...d.kit.MOVE_NAMES.map((m) => d.kit.MOVES[m].phase ?? 1)); ph <= last; ph++) {
    d.enterPhase?.(ph);
    go(`phase ${ph}`);
  }
  assert(n > 100 && !bad.size, `${level} SKIN: ${n} pieces looked at, each printed as he wears it${[...bad.values()].slice(0, 12).map((x) => `\n       ${x}`).join('')}`);
}

for (const L of LEVELS.map((x) => x.id)) {
  if (only && !only.includes(L)) continue;
  for (const what of WHAT.split(',')) {
    const t0 = performance.now();
    try {
      if (what === 'twin' || what === 'snaps') twin(L, what === 'snaps');
      else if (what === 'fight') parity(L);
      else if (what === 'joints') joints(L);
      else if (what === 'legs') legs(L);
      else if (what === 'walks') await walks(L);
      else if (what === 'options') options(L);
      else if (what === 'skin') skin(L);
    } catch (e) {
      assert(false, `${L} threw: ${e?.stack ?? e}`);
    }
    out(`     (${L} ${what}: ${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  }
}
const said = [...new Set(errors.map((e) => e.slice(0, 400)))];
// (the drawn body keeps its last pose when it breaks, so the fight goes on and is the same: it is a fault all the same)
if (said.some((e) => e.includes('the drawn body'))) assert(false, 'the drawn body threw: see the warnings');
if (said.length) out(`warnings: ${said.length}\n  ${said.slice(0, 8).join('\n  ')}`);
out(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);
