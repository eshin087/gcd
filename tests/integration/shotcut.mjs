// The blade against shots (ADR-shot-cut): Tian Lei (his thrown light, the great orb, his beams) and the Cinder Wyrm (embers, red
// orbs, fireballs), on whom it was made, in full; `bosses`: every other boss's shots and beams, one by one; `fights`: whole fights. Real modules, the real hero's swings, the
// real moves; a bot with a clock presses the buttons (src/dev/shotCutBot.js, the Lab's demonstration).
//   node tests/integration/shotcut.mjs . [all | rules,swats,sweeps,green,beams,clash,orb,wyrm,demos,off,bosses[:level],fights[:level]]
//   node tests/integration/shotcut.mjs . sweeps update [SW,SC]   measures his swings again, or those alone
//                                                    (src/combat/shotcut/sweeps.js)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { makeHarness, mulberry32, DT } from './moveHarness.mjs';

const pick = (process.argv[3] ?? 'all').split(','), DRAWN = pick[0] === 'sweeps';
// (his swings are measured on the hero as the page has him: his look is chosen as the modules load, from the address)
if (DRAWN) globalThis.location = new URL('http://localhost/');
const ROOT = path.resolve(process.argv[2] ?? '.'), { build, imp, THREE } = await makeHarness(ROOT);
const { ShotCut, shotcutFromSearch } = await imp('src/combat/shotcut/shotCut.js');
const { HOLDS } = await imp('src/combat/shotcut/hold.js');
const { SHOTCUT } = await imp('src/combat/shotcut/tuning.js');
const { ShotCutBot } = await imp('src/dev/shotCutBot.js');
const { shotCutSituations, HIS_MOVES } = await imp('src/dev/shotCutRange.js');
const { bossKinds } = await imp('src/dev/training.js');
const { bladeAt, makeBlade, sweepOf } = await imp('src/combat/shotcut/way.js');
const { GREEN_HITS } = await imp('src/combat/shotcut/green.js');
const { DIM } = await imp('src/entities/player/model.js');
const { CONFIG } = await imp('src/core/config.js'), WORLD = { ...CONFIG.world };
const { POURED, SWAT, SWAT_FULL } = await imp('src/entities/player/combat.js');
// (the light combo as the page has it with the Tripo hero: its quicker windups are the ones he plays with)
const { setCombo } = await imp('src/entities/player/combos.js');
setCombo('a', true);

let fails = 0, checks = 0;
const ok = (c, name, info = '') => {
  checks++;
  if (!c) fails++;
  console.log(`${c ? '  ok  ' : '  FAIL'} ${name}${info !== '' ? `  (${info})` : ''}`);
};
const finite = (...v) => v.every(Number.isFinite);

/** The hero of the picture, as far as the rule asks for him: his sword where it was measured (`sweeps` holds that true); in a clash he
 *  holds it where the last swing left it. */
function pictured(F) {
  const { g, sc } = F, p = g.player, P = makeBlade();
  let last = null;
  g.heroAction = {};
  g.heroMotion = { accepts: () => true, trail: { emitted() {} } };
  F.see = () => {
    const a = p.atk, now = a && !a.pending ? sweepOf(a.def) : null, W = now ?? (sc.duel.on ? last : null), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    last = W;
    if (!W) return sc.see();
    bladeAt(W, now ? a.t - a.def.windup : 9, P);
    // (the table has him upright: he is drawn leaning away from the camera)
    const L = p.lean, [ax, ay, az] = P.a, [bx, by, bz] = P.b, kx = L.k * L.dx, kz = L.k * L.dz;
    sc._sees(p, ax * c + az * s + kx * ay, ay, az * c - ax * s + kz * ay, bx * c + bz * s + kx * by, by, bz * c - bx * s + kz * by);
  };
}

/** A fight with the rule built in as main.js wires it. `on`: the switch; null: no such module at all. */
function make(level, on = false) {
  Object.assign(CONFIG.world, WORLD); // (a level built before this one leaves its own arena in it)
  const G = build(level, { real: true }), g = G.game, log = [], errs = [];
  G.allowHitstop = true;
  // (the bot walks: his way in the harness's input is by hand)
  G.input.moveAxis = function () {
    const on = (c) => (this.enabled && this.keys.has(c) ? 1 : 0);
    return { x: on('KeyD') - on('KeyA'), y: on('KeyW') - on('KeyS') };
  };
  if (on !== null) {
    g.shotCut = new ShotCut(g, on);
    const du = g.dragon.update.bind(g.dragon), fu = g.fx.fire.update.bind(g.fx.fire);
    g.dragon.update = (dt) => { g.shotCut.update(dt); du(dt); };
    g.fx.fire.update = (dt) => { g.shotCut.draw(dt); fu(dt); };
  }
  g.events.on('player:shotcut', (e) => log.push({ t: g.time, kind: e.kind, n: e.n, streak: e.streak, power: e.power }));
  if (g.shotCut) {
    const gleams = g.shotCut.gleams.bind(g.shotCut);
    g.shotCut.gleams = (...a) => (log.push({ t: g.time, kind: 'gleam' }), gleams(...a));
  }
  g.events.on('player:hurt', (e) => log.push({ t: g.time, kind: 'hurt', by: e.kind }));
  g.events.on('dragon:hurt', (e) => log.push({ t: g.time, kind: 'boss', dmg: e.damage }));
  for (let i = 0; i < 12; i++) G.tick(DT);
  g.flow.debug.toState('boss');
  for (let i = 0; i < 40; i++) G.tick(DT);
  const F = { G, g, log, errs, sc: g.shotCut, T: g.lab.training, peak: 0 };
  if (F.sc) pictured(F);
  F.count = (k) => log.filter((e) => e.kind === k).length;
  F.first = (k) => log.find((e) => e.kind === k);
  F.dmg = () => log.reduce((s, e) => s + (e.kind === 'boss' ? e.dmg : 0), 0);
  F.run = (secs, each, until) => {
    const ce = console.error;
    console.error = (...a) => errs.push(a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 300));
    try {
      for (let i = 0; i < secs * 60; i++) {
        each?.(DT);
        G.tick(DT);
        F.see?.();
        F.peak = Math.max(F.peak, g.fx.fire.count ?? 0);
        if (until?.()) return true;
      }
    } finally {
      console.error = ce;
    }
    return false;
  };
  return F;
}

/** One thing of his thrown at the hero (the range's own), answered by the bot in one way, until `until`. */
function play(level, sit, how, secs, until, prep = null) {
  const F = make(level);
  prep?.(F);
  F.T.run(sit);
  const bot = new ShotCutBot(F.g, (c, d) => F.T._key(c, d));
  F.bot = bot;
  bot.err = F.lateHand ?? 0;
  let seen = false;
  F.done = F.run(secs, (dt) => {
    const act = !F.T._bossFree();
    seen = act && (seen || F.sc.shots.n > 0);
    F.g.mouseGround?.set(F.g.dragon.position.x, 0, F.g.dragon.position.z); // (he looks at him, as the page's player does)
    bot.step(dt, how, act && !seen);
  }, () => until(F));
  return F;
}
const settle = (F, s = 1) => F.run(s);

/** The moves that are a beam: 'small' (one hit) or 'great' (a clash). */
const BEAMS = { stare: 'small', absolution: 'small', foxVerdict: 'great', violetNull: 'great', lastNull: 'great', revelation: 'great' };
/** A boss's one move by its name, from `far` m, answered by the bot in one way until it is over. */
function one(level, move, phase, far, way) {
  const F = make(level, true), { g, sc } = F, d = g.dragon, p = g.player, free = () => F.T._bossFree() && !d.move;
  d.debug.setAI?.(false);
  p.debug.god = true;
  if (phase > (d.phase ?? 1)) d.enterPhase?.(phase);
  F.run(15, null, free);
  d.position.x = 0;
  d.position.z = -far / 2;
  d.yaw = 0;
  if (d.h) Object.assign(d.h, { x: 0, z: -far / 2, yaw: 0 });
  p.debug.teleport(0, far / 2);
  p.yaw = Math.PI;
  F.run(0.35);
  const bot = new ShotCutBot(g, (c, down) => F.T._key(c, down)), how = way === 'guard' ? { mode: 'light', beam: 'guard' } : { mode: way, beam: way };
  F.log.length = 0;
  if (d.debug.trigger(move) === false) F.errs.push(`${move} did not start`);
  let thrown = false, t = 0;
  F.run(BEAMS[move] === 'great' ? 16 : 9, (dt) => {
    t += dt;
    thrown ||= sc.shots.n > 0;
    bot.step(dt, how, !thrown && t < 4);
  }, () => t > 2.5 && free() && !sc.shots.n && !sc.duel.on && !sc.back.on && !sc.sends.some((s) => s.on));
  return F;
}

/** The beam as the picture has it. `look()` after each step: m of the widest hole in it between his hands and where it ends (the blade; the end
 *  of it that is on its way home; the one it breaks over). NaN: there is none now. `thin`: x the beam, how thick it is where it is thinnest (a
 *  stroke too cool is seen as a thread); `off`: m that where it breaks is off the sword that is seen, from when he holds it there; `past`: m that it reaches
 *  past the one it breaks over; `trail`: how many strokes there are between his hands and his orb. */
function oneBeam(F) {
  const pen = F.sc.fx.pen, lay = pen.stroke, S = [], h = { x: 0, y: 0, z: 0 };
  pen.stroke = function (...a) {
    S.push(a);
    return lay.apply(this, a);
  };
  const hole = (a, b, from, to) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, uz = (b.z - a.z) / l, on = [];
    for (const s of S) {
      const [p, q] = [0, 3].map((i) => {
        const x = s[i] - a.x, y = s[i + 1] - a.y, z = s[i + 2] - a.z, u = x * ux + y * uy + z * uz;
        return [u, Math.hypot(x - ux * u, y - uy * u, z - uz * u)];
      });
      // (its ends are round)
      if (Math.max(p[1], q[1]) < 0.5) on.push(p[0] < q[0] ? [p[0] - 0.8 * s[6], q[0] + 0.8 * s[7]] : [q[0] - 0.8 * s[7], p[0] + 0.8 * s[6]]);
    }
    on.sort((p, q) => p[0] - q[0]);
    let at = from, most = 0;
    for (const [p, q] of on) {
      if (p > l - to) break;
      most = Math.max(most, p - at);
      at = Math.max(at, q);
    }
    return Math.max(most, l - to - at);
  };
  const thin = (a, b, from, to) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, uz = (b.z - a.z) / l;
    let least = Infinity;
    for (let u = from; u < l - to; u += 0.2) {
      let r = 0;
      for (const s of S) {
        const [p, q] = [0, 3].map((i) => (s[i] - a.x) * ux + (s[i + 1] - a.y) * uy + (s[i + 2] - a.z) * uz), k = Math.min(1, Math.max(0, (u - p) / (q - p || 1e-6))), w = s[6] + (s[7] - s[6]) * k;
        // (its ends are round)
        if (Math.hypot(s[0] + (s[3] - s[0]) * k - a.x - ux * u, s[2] + (s[5] - s[2]) * k - a.z - uz * u) > Math.max(0.8 * w, k > 0 && k < 1 ? 0.5 : 0)) continue;
        r = Math.max(r, w * Math.min(1, (s[8] + (s[9] - s[8]) * k) / 1.7));
      }
      least = Math.min(least, r);
    }
    return least;
  };
  const look = () => {
    const { duel: D, back: B } = F.sc, o = D.over;
    let out = NaN;
    look.thin = look.past = look.trail = NaN;
    const q = F.g.player.position, on = { x: q.x - 0.3 * o.dx, y: 1.15, z: q.z - 0.3 * o.dz };
    // (met by nothing: where the middle of the bar of it stops, on him or beyond; what is thrown off him goes to the sides)
    if (o.on && o.hits && o.t > 0.05) look.past = Math.max(-9, ...S.flatMap((s) => [0, 3].map((i) => (Math.abs((s[i] - q.x) * -o.dz + (s[i + 2] - q.z) * o.dx) < 0.25 ? (s[i] - q.x) * o.dx + (s[i + 2] - q.z) * o.dz : -9))));
    // (it lies on one line from first to last: rad it has turned by, m it has moved off that)
    if ((D.on && D.kind === 'beam') || (B.on && B.how === 'back')) {
      const x = D.on ? D.dx : -B.dx, z = D.on ? D.dz : -B.dz, e = D.on ? D : { x: B.x, y: B.y, z: B.z }, L = (look.line ??= { x: e.x, y: e.y, z: e.z, dx: x, dz: z }), u = (e.x - L.x) * L.dx + (e.z - L.z) * L.dz;
      look.turn = Math.max(look.turn ?? 0, Math.abs(Math.atan2(x * L.dz - z * L.dx, x * L.dx + z * L.dz)), Math.abs(B.on ? B.dy : 0));
      look.slip = Math.max(look.slip ?? 0, Math.hypot(e.x - L.x - L.dx * u, e.y - L.y, e.z - L.z - L.dz * u));
    }
    // (a surge that is there: how thick the thickest thing on the steel is, x the beam)
    look.mass = NaN;
    if (D.on && D.phase === 'hold' && D.kind === 'beam' && D.sent && D.t > D.beatAt) look.mass = Math.max(0, ...S.flatMap((s) => [0, 3].map((i) => (Math.hypot(s[i] - D.x, s[i + 1] - D.y, s[i + 2] - D.z) < 0.9 ? s[6 + i / 3] / D.r : 0))));
    // (the steel is a hand off its end)
    if (D.on && D.kind === 'orb') {
      const a = D.host.cutPalm(h), L = Math.hypot(D.bx - a.x, D.bz - a.z), ux = (D.bx - a.x) / L, uz = (D.bz - a.z) / L;
      look.trail = S.filter((s) => {
        const x = (s[0] + s[3]) / 2 - a.x, z = (s[2] + s[5]) / 2 - a.z, u = x * ux + z * uz;
        return u > 0.3 && u < L - 1.9 * D.R && Math.abs(x * uz - z * ux) < 0.6;
      }).length;
    } else if (D.on && D.host) out = hole(D.host.cutPalm(h), D, 0.3, 0.4);
    else if (B.on && B.how === 'back' && !B.hit && B.host) {
      const end = { x: B.nx, y: B.ny, z: B.nz };
      out = hole(B.host.cutPalm(h), end, 0.3, Math.max(0, B.q) + 0.5);
      // (from where its tail, which runs out to a point once it has left the steel, is as thick as the rest)
      look.thin = thin(B.host.cutPalm(h), end, 0.4, Math.max(0, B.q) + 0.9 + (B.q > 0.05 ? 0.4 * Math.min(2.8, 0.6 * Math.max(0, B.s - B.q)) : 0)) / B.r;
    }
    else if (o.on && o.hits && o.host && o.t < SHOTCUT.duel.over.pours) {
      // (along the line it lies on, which never moves: his hands begin to come down as the last of it leaves them)
      const a = o.host.cutPalm(h);
      look.sinks = Math.max(look.sinks ?? 0, Math.abs(a.y - D.line.y));
      out = hole({ x: a.x, y: D.line.y, z: a.z }, { ...on, y: D.line.y }, 0.3, 0.6);
    }
    S.length = 0;
    return out;
  };
  return look;
}
/** ... over every step of a play: the widest hole there ever was, m, and the steps it was looked for in. */
const whole = (F) => ((F.whole ??= { look: oneBeam(F), worst: 0, n: 0, at: '', mass: 99, on: 0, thin: 99, past: -9, trail: -1 }), F.whole);
function looks(F) {
  const W = whole(F), m = W.look();
  if (Number.isFinite(W.look.mass)) {
    W.on++;
    W.mass = Math.min(W.mass, W.look.mass);
  }
  if (Number.isFinite(W.look.thin)) W.thin = Math.min(W.thin, W.look.thin);
  for (const k of ['past', 'trail']) if (Number.isFinite(W.look[k])) W[k] = Math.max(W[k], W.look[k]);
  if (!Number.isFinite(m)) return;
  W.n++;
  if (m > W.worst) Object.assign(W, { worst: m, at: `${F.sc.duel.on ? F.sc.duel.phase : F.sc.back.on ? 'home' : 'over'} ${F.sc.duel.on ? F.sc.duel.cuts : ''}` });
}

/** How far what has just come home to him throws him, away from the hero (m), over the next `s` s (the slow motion of it is
 *  in them). */
function thrown(F, s = 2.4) {
  const d = F.g.dragon.position, p = F.g.player.position, x = d.x, z = d.z, dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1;
  settle(F, s);
  return ((d.x - x) * dx + (d.z - z) * dz) / l;
}

/** Every swing of his as the picture has it (player/motion poses him after the step), four pictures where the game shows one: by take, the
 *  blade in his own frame at each (upright: his lean away from the camera is taken out), `t` s after the end of its windup. `only`: these alone. */
async function drawnSwings(only = null) {
  const { HeroMotion } = await imp('src/entities/player/motion/index.js');
  const { DIM } = await imp('src/entities/player/heroDims.js');
  const { BAT, CALL, CLIMB, INTO, INTO_FULL, MEET, POURED, ROLL_ATK, SEND, SPRINT_ATK, SWAT, SWAT_FULL, SWAT_HOLD, chargeStats } = await imp('src/entities/player/combat.js');
  const F = make('ring', null), { G, g } = F, p = g.player, view = (g.heroMotion = new HeroMotion(g)), out = {}, H = DT / 4;
  new THREE.Scene().add(g.fx.add.mesh);
  g.dragon.debug?.setAI?.(false);
  p.debug.god = true;
  const show = (row) => {
    p.rig.root.updateMatrixWorld(true);
    view.present();
    const a = p.atk, m = (p.rig.blade ?? p.rig.sword).matrixWorld.elements, q = p.position, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const L = p.lean, at = (z) => { const y = m[9] * z + m[13], x = m[8] * z + m[12] - q.x - L.k * L.dx * y, w = m[10] * z + m[14] - q.z - L.k * L.dz * y; return [x * c - w * s, y, x * s + w * c]; };
    if (row && a && !a.pending) (out[a.def.way ?? g.heroAction.take] ??= []).push({ t: a.t - a.def.windup, name: a.def.name, wide: !!a.def.way, held: !!a.def.held, a: at(DIM.bladeBase), b: at(DIM.drawnTip) });
    view.restore();
  };
  // `plan`: [s, what is pressed]; `names`: the swings it shows
  const G0 = () => { G.tick(DT); show(false); };
  const take = (names, secs, plan, rest = 90) => {
    if (only && !names.split(' ').some((n) => only.includes(n))) return;
    for (let i = 0; i < rest; i++) G0();
    for (let i = 0, k = 0; i < secs / H; i++) {
      while (k < plan.length && i * H >= plan[k][0]) plan[k++][1]();
      G.tick(H);
      show(true);
    }
  };
  const light = () => G.input.click(0), hold = (d) => () => F.T._key('@heavy', d);
  take('L LL LLL LLLL LLLLL', 3, [0, 0.42, 0.84, 1.26, 1.68].map((t) => [t, light]));
  take('RL', 1.2, [[0, () => { p.state = 'sprint'; p._startAttack(SPRINT_ATK); }]]);
  take('Roll', 1.2, [[0, () => p._startAttack(ROLL_ATK)]]);
  const one = (def, secs = 1.2) => take(def.way, secs, [[0, () => p._startAttack(def)]]);
  const full = (def) => take(def.way, 2, [[0, hold(true)], [0.75, () => { p._startHeavy(def, chargeStats(0.75, def)); hold(false)(); }]]);
  one(SWAT);
  full(SWAT_FULL);
  // (at a beam; and with all of the green in it)
  one(BAT);
  full(SWAT_HOLD);
  one(POURED);
  // (into a great one and through the clash: hold.js poses him, from the hold `at` that he stands in till then; -1: nothing is on his sword yet)
  const held = (def, at, by = one) => {
    if (only && !only.includes(def.way)) return;
    const sc = (g.shotCut = new ShotCut(g, true)), D = sc.duel;
    sc._poses(p);
    if (at >= 0) {
      D.on = D.big = true;
      D.stance.sets(at);
      p._startBlock(0.1);
    }
    by(def);
    g.shotCut = p.anim.recast = null;
    p._toLoco(0);
  };
  // (thrown back as the windup ends: from there on it is an attack as any other)
  const sends = (def) => take(def.way, 1.2, [[0, () => p._startAttack(def)], [def.windup, () => {
    const D = g.shotCut.duel;
    D.on = false;
    D.stance.gone = p.atk;
    p.anim.play('attack', 0);
  }]]);
  held(MEET, -1);
  held(INTO, -1);
  held(INTO_FULL, -1, full);
  CLIMB.forEach((c, i) => held(c, i));
  held(CALL, 2);
  held(SEND, 5, sends);
  take('C CC', 3.6, [[0, hold(true)], [0.75, hold(false)], [1.5, hold(true)], [2.25, hold(false)]]);
  return out;
}

/** An onslaught cut by the bot, he posed for the picture as the page poses him: how far each cut is from the blade that is
 *  drawn, and how far its line is from the way that blade goes (as the camera behind him has them). */
async function seenCuts() {
  const { HeroMotion } = await imp('src/entities/player/motion/index.js');
  const F = make('ring'), { g, sc } = F, p = g.player, view = (g.heroMotion = new HeroMotion(g)), cuts = [], S = sc.seen, slash = sc.fx.slash.bind(sc.fx);
  new THREE.Scene().add(g.fx.add.mesh);
  sc.fx.slash = (x, y, z, w, h, size, main, k) => {
    // (`leap`: the swing was a hair short of a shot about to touch him, and was put there: no picture of its way there)
    if (main) cuts.push({ x, y, z, w: [w.vx, w.vy, w.vz], n: 0, t: p.atk.t - p.atk.def.windup, leap: (p.atk.t - was.t) * 60 > 3.5 });
    return slash(x, y, z, w, h, size, main, k);
  };
  const on = (c) => c.u.map((v, i) => v[0] + (v[1] - v[0]) * c.k + (i === 1 ? 0 : i ? p.position.z : p.position.x));
  let was = null;
  F.see = () => {
    p.rig.root.updateMatrixWorld(true);
    view.present();
    sc.see();
    view.restore();
    const now = { u: [[S.ax, S.bx], [S.ay, S.by], [S.az, S.bz]], t: p.atk?.t ?? 0 };
    for (const c of cuts) {
      if (c.n === 0) {
        const A = [p.position.x + S.ax, S.ay, p.position.z + S.az], d = [S.bx - S.ax, S.by - S.ay, S.bz - S.az], P = [c.x - A[0], c.y - A[1], c.z - A[2]];
        c.k = Math.max(0, Math.min(1.2, (P[0] * d[0] + P[1] * d[1] + P[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
        c.far = Math.hypot(...P.map((v, i) => v - d[i] * c.k));
        c.take = g.heroAction.take;
        c.from = was && on({ u: was.u, k: c.k });
        c.here = on({ u: now.u, k: c.k });
        c.n = 1;
      } else if (c.n === 1) {
        // (once it has moved on: from the picture before the cut to the one after)
        const b = on({ u: now.u, k: c.k });
        if (Math.hypot(...b.map((v, i) => v - c.here[i])) < 0.12) continue;
        const e = b.map((v, i) => v - (c.leap ? c.here : c.from)[i]), R = [Math.cos(p.yaw), Math.sin(p.yaw)], flat = (v) => Math.atan2(v[1], v[0] * R[0] - v[2] * R[1]);
        c.askew = Math.abs((Math.atan2(Math.sin(flat(e) - flat(c.w)), Math.cos(flat(e) - flat(c.w))) * 180) / Math.PI);
        c.n = 2;
      }
    }
    was = now;
  };
  F.T.run('cut-volley');
  const bot = new ShotCutBot(g, (c, d) => F.T._key(c, d));
  F.run(16, (dt) => bot.step(dt, { mode: 'flow', hoard: 99 }), () => cuts.length >= 10);
  F.run(0.4);
  return cuts.filter((c) => c.n === 2);
}

/** The clash played by the bot, he posed for the picture as the page poses him: how far the steel is from where the beam is seen to break (m, at
 *  most), by how many of its surges are cut, as he stands in the guard after each. */
async function seenGuards(how = {}, out = {}) {
  const { HeroMotion } = await imp('src/entities/player/motion/index.js');
  const F = make('ring'), { g, sc } = F, p = g.player, D = sc.duel, plain = F.see, view = new HeroMotion(g);
  new THREE.Scene().add(g.fx.add.mesh);
  F.see = () => {
    if (!D.on) return plain(); // (posing him is the slow part: from the block on)
    g.heroMotion = view;
    p.rig.root.updateMatrixWorld(true);
    view.present();
    sc.see();
    view.restore();
    if (D.on && D.phase !== 'pile' && !p.atk && Math.min(D.t, D.t - D.cutAt) > 0.35 && sc.steel(p)) out[D.cuts] = Math.max(out[D.cuts] ?? 0, D._apart(D.seen));
  };
  F.T.run('cut-ultimate');
  const bot = new ShotCutBot(g, (c, d) => F.T._key(c, d));
  F.run(16, (dt) => bot.step(dt, { mode: 'light', ...how }), () => F.count('reflect') > 0 || F.count('miss') > 0);
  return out;
}

const round2 = (v) => Math.round(v * 100) / 100;
const from = (b) => Math.atan2(b[0], b[2]); // (rad from straight ahead of him, to his left)
/** Of one take's pictures: the blade's way past his front (a step of `gap` m of its point at a time, or 25 ms), and when it is there. */
function wayPast(rows, gap = 0.3) {
  const near = (i) => rows[i].t > -0.06 && rows[i].t < 0.16, front = (i) => near(i) && Math.hypot(rows[i].b[0], rows[i].b[2]) > 1.3 && Math.abs(from(rows[i].b)) < 1.35;
  let mid = -1, at = 0;
  if (rows[0].held) mid = rows.findIndex((r) => r.t >= -1e-6); // (its steel is in the beam as the windup ends: combat.js `held`)
  else if (rows[0].name === 'cleave' && !rows[0].wide) {
    // (one that rises before him, whichever side: when its point has all but reached as far out as it goes)
    let out = 0;
    for (let i = 0; i < rows.length; i++) if (front(i)) out = Math.max(out, rows[i].b[2]);
    mid = rows.findIndex((r, i) => front(i) && r.b[2] > out - 0.1);
    at = rows[mid]?.t;
  } else {
    for (let i = 1; i < rows.length && mid < 0; i++) if (front(i - 1) && front(i) && from(rows[i - 1].b) * from(rows[i].b) <= 0) mid = i;
    const u = mid > 0 ? from(rows[mid - 1].b) : 0, v = mid > 0 ? from(rows[mid].b) : 1;
    at = mid > 0 ? rows[mid - 1].t + ((rows[mid].t - rows[mid - 1].t) * u) / (u - v) : 0;
  }
  if (mid < 0) return null;
  let lo = mid, hi = mid;
  while (lo > 0 && near(lo - 1)) lo--;
  while (hi + 1 < rows.length && near(hi + 1) && (hi < mid + 2 || rows[0].held || front(hi + 1))) hi++;
  const way = [rows[lo]];
  for (let i = lo + 1; i <= hi; i++) if (Math.hypot(...rows[i].b.map((n, c) => n - way.at(-1).b[c])) >= gap || rows[i].t - way.at(-1).t >= 0.025) way.push(rows[i]);
  return { at, way: way.map((r) => [Math.round(r.t * 1e4) / 1e4, ...[...r.a, ...r.b].map(round2)]) };
}

const S = {
  // ---------------------------------------------------------------- his swings, as the picture has them
  async sweeps() {
    if (!DRAWN) return ok(spawnSync(process.execPath, [process.argv[1], ROOT, 'sweeps'], { stdio: 'inherit' }).status === 0, 'his swings go the way the cuts are laid');
    const update = process.argv[4] === 'update', only = (update && process.argv[5]?.split(',')) || null;
    const file = path.join(ROOT, 'src/combat/shotcut/sweeps.js'), drawn = await drawnSwings(only);
    if (update) {
      const text = fs.readFileSync(file, 'utf8'), nl = text.includes('\r\n') ? '\r\n' : '\n', head = text.slice(0, text.indexOf('export const SWEEPS'));
      const rows = Object.entries(drawn).filter(([k]) => !only || only.includes(k)).map(([k, L]) => [k, L, wayPast(L)]).filter((r) => r[2] && r[1][0].name !== 'piercingGale');
      const kept = Object.fromEntries([...text.matchAll(/^ {2}(\w+): \{ by:[\s\S]*?^ {2}\] \},\r?\n/gm)].map((m) => [m[1], m[0]]));
      for (const [k, L, w] of rows) kept[k] = `  ${k}: { by: '${L[0].name}', at: ${Math.round(w.at * 1000) / 1000}, way: [${nl}${w.way.map((r) => `    [${r.join(', ')}],${nl}`).join('')}  ] },${nl}`;
      fs.writeFileSync(file, `${head}export const SWEEPS = {${nl}${Object.values(kept).join('')}};${nl}`);
      return ok(rows.length >= (only?.length ?? 9), 'measured and written', rows.map((r) => `${r[0]} ${r[2].way.length}`).join(', '));
    }
    const { SWEEPS } = await imp('src/combat/shotcut/sweeps.js');
    for (const [k, W] of Object.entries(SWEEPS)) {
      const now = drawn[k] && wayPast(drawn[k], 0.02);
      if (!now) { ok(false, `${k}: his sword still passes his front`); continue; }
      let off = 0;
      for (const r of now.way) {
        let d = Infinity;
        for (let i = 1; i < W.way.length; i++) for (let f = 0; f <= 1; f += 0.1) d = Math.min(d, Math.hypot(...[4, 5, 6].map((c) => W.way[i - 1][c] + (W.way[i][c] - W.way[i - 1][c]) * f - r[c])));
        off = Math.max(off, d);
      }
      ok(off < 0.32 && Math.abs(now.at - W.at) < 0.012, `${k} (${W.by}): the sword that is seen still goes this way, at this time`, `${off.toFixed(2)} m, ${((now.at - W.at) * 1000).toFixed(0)} ms off; else: sweeps update`);
    }
    // ... and in a real exchange, he posed for every picture: each cut is on the steel that is seen, and runs the way it goes
    // (all six: the first is his if he met it on a guard, the last one waits for the swing that ends it)
    const held = Object.values(await seenGuards({ beam: 'guard', stops: 1 }, await seenGuards()));
    if (process.argv[4] === 'say') console.log('       guards', held.map((m) => m.toFixed(2)).join(' '));
    ok(held.length === 6 && Math.max(...held) < 0.2, 'and in every guard of the clash the beam breaks on the sword that is seen', `${held.map((m) => m.toFixed(2)).join(' ')} m off it`);
    const cuts = await seenCuts();
    const far = Math.max(...cuts.map((c) => c.far)), askew = Math.max(...cuts.map((c) => c.askew));
    if (process.argv[4] === 'say') for (const c of cuts) console.log(`       ${c.take}  ${c.far.toFixed(2)} m  ${c.askew.toFixed(0)} deg  t ${(c.t * 60).toFixed(1)}`);
    ok(cuts.length >= 6 && far < 0.35, 'every cut of an onslaught is on the steel that is seen', `${cuts.length} cuts, ${far.toFixed(2)} m off it at most`);
    ok(askew < 25, '  and runs the way it goes', `${askew.toFixed(0)} deg off at most`);
  },

  // ---------------------------------------------------------------- one shot, three answers
  async rules() {
    const cut = play('ring', 'cut-single', { mode: 'light' }, 8, (F) => F.count('cut') >= 1);
    ok(cut.done, 'a timed light cuts his shot in two');
    ok(cut.sc.power.n === 1 && cut.sc.power.level === 1 && cut.sc.streak === 1, 'the green on his sword takes, the streak begins', `power ${cut.sc.power.n}`);
    const slabs = cut.g.world?.destructibles?.floor ?? [], worn = () => slabs.filter((b) => b.state !== 0 || b.hp < b.hpMax).length, was0 = worn();
    cut.run(2 / 60); // (the picture of the cut still shows it whole: the next opens it)
    const half = cut.sc.pieces.a.filter((p) => p.on && p.type === 'half'), q = cut.g.player.position;
    ok(half.length === 2 && half.every((p) => p.dx * (q.x - p.x) + p.dz * (q.z - p.z) > 0), 'two halves of it fly on, his way');
    let behind = 0, landed = 0;
    const end = half[0]?.end, seen = new Set(half), land = cut.sc.pieces._crash.bind(cut.sc.pieces);
    cut.sc.pieces._crash = (p, floor) => { if (floor) landed++; land(p, floor); };
    cut.run(1.6, () => { for (const p of seen) if (p.on && p.dx * (p.x - q.x) + p.dz * (p.z - q.z) > 1.5) { behind++; seen.delete(p); } });
    ok(behind === 2 && landed === (end === 'ground' ? 2 : 0), '  past him on both sides, and both down on the floor behind him or both on out of the picture', `${behind} past, ${landed} down (${end})`);
    ok(cut.sc.pieces.a.every((p) => !p.on), '  and nothing of them is left');
    ok(cut.count('hurt') === 0 && cut.dmg() === 0, 'nothing of it lands on either of them');

    // how a cut shot ends is never known, and its two halves always end alike
    const H = cut.sc.pieces, shot = { kind: 'blast', dx: 0, dz: 1, speed: 14, size: 1 }, ends = [];
    let odd = 0, row = 0, most = 0;
    for (let i = 0; i < 60; i++) {
      H.clear();
      landed = 0;
      H.split(0, 1.2, -2, shot, cut.sc.fx.way(1, 0.2, 0, i), 0, 0);
      const two = H.a.filter((p) => p.on), e = two[0]?.end;
      if (two.length !== 2 || two[1].end !== e) odd++;
      if (i < 12) {
        for (let k = 0; k < 130; k++) H.update(DT);
        if (landed !== (e === 'ground' ? 2 : 0)) odd++;
      }
      row = e === ends.at(-1) ? row + 1 : 1;
      most = Math.max(most, row);
      ends.push(e);
    }
    const down = ends.filter((e) => e === 'ground').length;
    ok(!odd && down > 15 && down < 45 && most <= 2, 'the halves of a shot end alike, by chance on the floor or out of the picture, never the same three times running', `${down} of 60 on the floor, ${most} in a row at most`);
    ok(slabs.length > 20 && worn() === was0, '  and the slabs they come down on stay whole', `${worn() - was0} of ${slabs.length} broken or cracked by them`);

    const speeds = {}, flung = {};
    let sparks = 0;
    const back = (mode, kind) => {
      const F = play('ring', 'cut-single', { mode }, 9, (f) => {
        const o = f.sc.sends.find((s) => s.on);
        if (o) speeds[mode] = Math.max(speeds[mode] ?? 0, o.speed);
        return f.count(kind) >= 1 && f.count('boss') >= 1;
      }, (f) => {
        const fx = f.g.dragon.fx, sp = fx.hitSpark.bind(fx);
        fx.hitSpark = (...a) => { sparks++; return sp(...a); };
      });
      ok(F.done, `a timed ${mode} heavy sends it back into him`.replace('heavy heavy', 'heavy'));
      ok(F.count('hurt') === 0, `  and nothing lands on the hero (${mode})`);
      flung[mode] = thrown(F);
      return F.first('boss')?.dmg ?? 0;
    };
    const h = back('heavy', 'deflect'), c = back('charged', 'reflect');
    ok(h > 0 && c > h * 1.4, 'the charged one hits harder', `${h} / ${c}`);
    ok(sparks === 0, 'what comes home to him from afar strikes no spark of a sword blow', String(sparks));
    ok(flung.charged > 1.5 && flung.charged > flung.heavy + 1, 'and throws him back off his feet', `${flung.heavy.toFixed(1)} / ${flung.charged.toFixed(1)} m`);
    ok(speeds.heavy >= SHOTCUT.heavy.min && speeds.charged > speeds.heavy * 1.2, 'and flies faster', `${speeds.heavy?.toFixed(0)} / ${speeds.charged?.toFixed(0)} m/s`);

    // a swing whose way is not known (another hero's), his sword drawn half a radian behind it as the shot is caught: the shot
    // comes to the steel that is seen, and goes home from there
    const F = make('ring'), bot = new ShotCutBot(F.g, (c, d) => F.T._key(c, d));
    F.T.run('cut-single');
    F.sc.sweep = () => null;
    let gap = NaN;
    F.g.heroMotion = F.see = null;
    const drives = F.sc._drives.bind(F.sc);
    F.sc._drives = (p, d, s) => {
      drives(p, d, s);
      if (!(gap >= 0)) gap = Math.hypot(s.x - p.position.x - F.sc.seen.bx, s.z - p.position.z - F.sc.seen.bz) - s.r;
    };
    F.run(8, (dt) => {
      const a = F.g.player.yaw + 0.5, s = Math.sin(a), c = Math.cos(a);
      Object.assign(F.sc.seen, { ok: true, ax: s * 0.7, ay: 1.2, az: c * 0.7, bx: s * 1.9, by: 1.3, bz: c * 1.9 });
      bot.step(dt, { mode: 'heavy' });
    }, () => F.count('boss') >= 1);
    ok(gap < 0.35, "another hero's heavy, his sword seen well behind it: the shot is turned on the steel that is seen", `${gap.toFixed(2)} m from its point`);
    ok(F.count('boss') >= 1 && F.count('hurt') === 0, '  then goes home, and he is not touched');

    // the sword that is seen, half a radian and more behind the one his hits are read from: the cut lies on the seen one
    // (no measured way to go by here)
    const L = make('ring'), hand = new ShotCutBot(L.g, (c, d) => L.T._key(c, d)), slash = L.sc.fx.slash.bind(L.sc.fx);
    let off = NaN;
    L.g.heroMotion = L.see = null;
    L.sc.fx.slash = (x, y, z, ...a) => {
      const q = L.g.player.position, B = L.sc.seen, dx = B.bx - B.ax, dy = B.by - B.ay, dz = B.bz - B.az, px = x - q.x - B.ax, py = y - B.ay, pz = z - q.z - B.az;
      const u = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
      if (!(off >= 0)) off = Math.hypot(px - dx * u, py - dy * u, pz - dz * u);
      return slash(x, y, z, ...a);
    };
    L.T.run('cut-single');
    L.run(8, (dt) => {
      const a = L.g.player.yaw + 0.6, s = Math.sin(a), c = Math.cos(a);
      Object.assign(L.sc.seen, { ok: true, ax: s * 0.7, ay: 1.2, az: c * 0.7, bx: s * 2.1, by: 1.4, bz: c * 2.1 });
      hand.step(dt, { mode: 'light' });
    }, () => L.count('cut') >= 1);
    ok(off < 0.25, 'the line of a cut lies on the sword that is seen', `${off.toFixed(2)} m off it`);

    // his red orbs come at him from all round, broader than a light reaches to the side the camera is on: each is still cut
    const round = (whole) => {
      const F = make('ring');
      pictured(F);
      if (whole) F.sc.shots.slim = () => null;
      F.T.run('cut-red');
      const bot = new ShotCutBot(F.g, (c, d) => F.T._key(c, d));
      F.run(16, (dt) => bot.step(dt, { mode: 'light' }));
      return [F.count('hurt'), F.count('cut')];
    };
    const [sore, clean] = round(false), [was] = round(true);
    ok(sore === 0 && clean >= 12, 'a stream of broad red orbs from every side is cut to the last of them', `${clean} cut, ${sore} landed; ${was} if they were as broad as ever to him`);

    // a swing into the thick of them: each is cut as the blade goes through it, one alone has the stop and the count of it, and what
    // would miss him flies on if no blade is on its way
    const thick = (level, secs, rule = null) => {
      const F = make(level), { g, sc } = F, bot = new ShotCutBot(g, (c, d) => F.T._key(c, d)), answer = sc._answer.bind(sc), B = makeBlade(), took = [], by = new Set();
      if (rule) sc._now = rule(sc);
      sc._answer = (p, d, h, n) => {
        const a = p.atk, W = sc.sweep(a.def), w = a.def.windup, c = Math.cos(p.yaw), s = Math.sin(p.yaw), L = p.lean, q = p.position;
        let gap = Infinity;
        for (let t = Math.max(sc.sw.was - w, W.way[0][0]); t <= a.t - w + 1e-6; t += 1 / 480) {
          bladeAt(W, t, B);
          const [A, E] = [B.a, B.b].map(([x, y, z]) => [q.x + x * c + z * s + L.k * L.dx * y, y, q.z + z * c - x * s + L.k * L.dz * y]), v = E.map((e, i) => e - A[i]), o = [h.x - A[0], h.y - A[1], h.z - A[2]];
          const u = Math.max(0, Math.min(1, (o[0] * v[0] + o[1] * v[1] + o[2] * v[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2)));
          gap = Math.min(gap, Math.hypot(...o.map((e, i) => e - v[i] * u)) - h.r);
        }
        took.push({ a, n, gap, by: !(h.eta < Infinity) });
        by.delete(h.ref);
        answer(p, d, h, n);
      };
      F.T.run('cut-volley');
      F.run(secs, (dt) => {
        bot.step(dt, { mode: 'flow', hoard: 99 });
        const q = g.player.position;
        if (sc.sw.open) for (let i = 0; i < sc.shots.n; i++) { const h = sc.shots.list[i]; if (!h.gone && !(h.eta < Infinity) && h.y < 2.6 && Math.hypot(h.x - q.x, h.z - q.z) < 2.2) by.add(h.ref); }
      });
      // (one that comes for him is met for as long as the window is open: only what would miss him has to be on the blade)
      const more = took.filter((t) => t.n && t.by), first = took.filter((t) => !t.n);
      return { F, more: more.length, far: Math.max(...more.map((t) => t.gap)), one: new Set(first.map((t) => t.a)).size === first.length && F.count('cut') === first.length, by: by.size };
    };
    for (const [level, secs, least] of [['ring', 24, 4], ['cinderwood', 16, 12]]) {
      const now = thick(level, secs), then = thick(level, secs, (sc) => (p, h, W, near) => near && sc.sw.open), sore = now.F.count('hurt');
      ok(now.more >= least && now.far < 0.45 && then.far > 1, `a swing into the thick of them cuts what would miss him only where the blade goes through it (${level})`, `${now.more} of them, ${now.far.toFixed(2)} m from the skin at most; ${then.far.toFixed(2)} m if all in reach were cut at once`);
      ok(now.one && now.by > 0 && sore <= then.F.count('hurt') && !now.F.errs.length, '  the stop and the count are of the one he swung at, and what no blade is near flies on', `${now.by} of them; ${sore} landed on him, ${then.F.count('hurt')} if all were cut at once ${now.F.errs[0] ?? ''}`);
    }

    // the next light may follow sooner after a cut, with more of them close behind it: only then
    const { LIGHT } = await imp('src/entities/player/combat.js'), Q = make('ring', true).sc, one = { def: LIGHT[0] }, own = LIGHT[0].chain;
    Q.sw.atk = one;
    Q.sw.met = 1;
    Q.shots.n = 1;
    Object.assign(Q.shots.list[0], { gone: false, eta: 0.3 });
    const soon = Q.chains(one);
    Q.shots.list[0].eta = 2;
    const alone = Q.chains(one);
    Q.shots.list[0].eta = 0.3;
    Q.sw.met = 0;
    const missed = Q.chains(one);
    ok(soon < own && alone === own && missed === own, 'a light that cut a shot may be followed sooner while more are close behind it, else as ever', `${soon.toFixed(2)} / ${own}`);

    // out of time: the shot lands as it always did
    const early = make('ring');
    early.T.run('cut-single');
    early.run(8, () => {
      // (the throw has only begun: his cut is over well before the light is there)
      const a = early.g.dragon.brain?.act, down = !!a && a.t > 0.4 && a.t < 0.45;
      if (down !== early.down) early.T._key('@attack', (early.down = down));
    }, () => early.count('hurt') > 0);
    ok(early.count('hurt') >= 1 && early.count('cut') === 0, 'a swing far too early cuts nothing and the shot lands');

    // pressing on and on is not timing
    const mash = make('ring');
    mash.T.run('cut-single');
    let t = 0, next = 1.5, up = 0;
    const rnd = mulberry32(77); // (an uneven hand)
    mash.run(60, (dt) => {
      t += dt;
      if (t > 1.5) { // (held at range: walked up to the boss he would be hitting him instead)
        const p = mash.g.player.position, d = mash.g.dragon.position, l = Math.hypot(p.x - d.x, p.z - d.z) || 1;
        p.x = d.x + ((p.x - d.x) / l) * 9;
        p.z = d.z + ((p.z - d.z) / l) * 9;
      }
      if (t >= next) {
        up = t + 0.045;
        next = t + 0.09 + 0.2 * rnd();
      }
      const down = t < up;
      if (down !== mash.down) mash.T._key('@attack', (mash.down = down));
    });
    const met = mash.count('cut'), hit = mash.count('hurt');
    ok(met + hit >= 6 && met / (met + hit) < 0.7 && mash.sc.best < 8, 'mashing the light does not answer them all', `${met} cut, ${hit} landed, best streak ${mash.sc.best}`);
    ok([cut, early, mash, F, L].every((f) => !f.errs.length), 'no error', cut.errs[0] ?? early.errs[0] ?? mash.errs[0] ?? F.errs[0] ?? L.errs[0] ?? '');
  },

  // ---------------------------------------------------------------- a heavy goes out to the shot
  swats() {
    /** `n` shots met by lunging heavies, the hand `err` s late (or early): where each was met. */
    const go = (sit, mode, err, n, secs) => {
      const hits = [];
      let from = null, was = null, blind = false, now = null;
      const F = play('ring', sit, { mode }, secs, (f) => {
        const p = f.g.player, a = p.atk;
        if (a && a !== was && !a.pending) [was, from, blind] = [a, { x: p.position.x, z: p.position.z }, f.sc.shots.n === 0];
        if (now) {
          // (the sword this step is drawn with, and the place the shot was turned at)
          const S = f.sc.seen, q = p.position, A = [S.ax + q.x, S.ay, S.az + q.z], d = [S.bx - S.ax, S.by - S.ay, S.bz - S.az], w = [now.x - A[0], now.y - A[1], now.z - A[2]];
          const u = Math.max(0, Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
          now.steel = Math.max(0, Math.hypot(w[0] - d[0] * u, w[1] - d[1] * u, w[2] - d[2] * u) - (now.sent?.r ?? 0)); // (from the skin of it)
          now = null;
        }
        return f.count(mode === 'heavy' ? 'deflect' : 'reflect') >= n && hits.every((h) => h.steel >= 0);
      }, (f) => {
        const s = f.sc, send = s._send.bind(s), p = f.g.player;
        s._send = (x, y, z, o) => {
          if (!hits.some((h) => h.atk === p.atk)) hits.push((now = { atk: p.atk, x, y, z, steel: NaN, l: Math.hypot(x - p.position.x, z - p.position.z), out: from ? Math.hypot(x - from.x, z - from.z) : 0, def: p.atk?.def, blind }));
          const h = hits.at(-1), s = send(x, y, z, o);
          h.sent ??= s;
          return s;
        };
        f.lateHand = err;
      });
      return { F, hits };
    };
    const low = (a, k) => Math.min(...a.map((h) => h[k]));
    let blind = 0;
    for (const [mode, def, out] of [['heavy', SWAT, 3.3], ['charged', SWAT_FULL, 4]]) {
      for (const err of [-0.08, 0, 0.05]) {
        const { F, hits } = go('cut-single', mode, err, 2, 12);
        ok(F.done && F.count('hurt') === 0, `${mode}, the hand ${err ? `${Math.abs(err)} s ${err < 0 ? 'early' : 'late'}` : 'on time'}: every shot goes back`, `${hits.length} met, ${F.count('hurt')} hurt`);
        ok(hits.every((h) => h.def === def), '  with the lunging swing');
        ok(low(hits, 'l') > 2 && low(hits, 'out') > out, '  well clear of him, further yet from where he stood', hits.map((h) => `${h.l.toFixed(1)} / ${h.out.toFixed(1)} m`).join(', '));
        ok(Math.max(...hits.map((h) => h.steel)) < 0.2, '  on the sword that is seen', hits.map((h) => `${h.steel.toFixed(2)} m off it`).join(', '));
        blind += hits.filter((h) => h.blind).length;
        if (F.errs.length) ok(false, '  no error', F.errs[0]);
      }
    }
    ok(blind >= 3, 'the swing at a fast shot begins before the shot has left his hand', `${blind} of them`);
    for (const mode of ['heavy', 'charged']) {
      const { F, hits } = go('cut-red', mode, 0, 2, 20);
      ok(F.done && Math.max(...hits.map((h) => h.steel)) < 0.25, `red shots from every side, ${mode}: met on the sword that is seen`, hits.map((h) => h.steel.toFixed(2)).join(', '));
    }
  },

  // ---------------------------------------------------------------- the green on the sword
  green() {
    const at = (F, l) => { // (the hero `l` m in front of the boss, facing him, the shots gone)
      const p = F.g.player, d = F.g.dragon;
      p.debug.teleport(d.position.x, d.position.z + l);
      p.yaw = Math.PI;
    };
    const full = (n) => {
      const F = make('ring');
      F.g.dragon.debug.setAI?.(false);
      F.sc.set(true);
      F.sc.power.n = n;
      F.sc.power.level = F.sc.power.levelOf(n);
      return F;
    };
    const swing = (F, code, secs = 0.9, each = null) => {
      let t = 0;
      F.run(secs, (dt) => {
        each?.(dt);
        t += dt;
        const down = t < 0.05;
        if (down !== F.down) F.T._key(code, (F.down = down));
      });
    };
    const P = SHOTCUT.power, G = play('ring', 'cut-volley', { mode: 'light' }, 34, (f) => f.sc.power.level >= P.at.length);
    ok(G.done && G.count('unleash') === 0, 'cutting on and on fills it, and none of it goes by itself', `${G.sc.power.n} shots, level ${G.sc.power.level}`);
    G.run(12, (dt) => G.bot.step(dt, { mode: 'light' }));
    ok(G.sc.power.n <= P.cap, 'never past its cap', String(G.sc.power.n));

    // let go: the next blow that lands takes all of it
    const dmg = {}, last = P.at.length;
    for (const [n, name] of [[1, 'little'], [P.at[last - 1], 'full']]) {
      const F = full(n);
      at(F, 1.9);
      swing(F, '@attack');
      dmg[name] = F.dmg();
      ok(F.count('unleash') === 1 && F.first('unleash').n === n && F.sc.power.n === 0, `the next light that lands lets all of it go (${name})`, `${n} shots, ${Math.round(F.dmg())} damage`);
      const was = F.dmg();
      F.run(0.6);
      swing(F, '@attack');
      ok(F.count('unleash') === 1, '  once', `${Math.round(F.dmg() - was)} from the light after it`);
      ok(!F.errs.length, '  no error', F.errs[0] ?? '');
    }
    ok(dmg.full > dmg.little * 3, 'the longer the streak, the harder it hits', `${Math.round(dmg.little)} / ${Math.round(dmg.full)}`);

    // the four ways it can go (?greenHit=): the same harm, him thrown off his feet by each; let go of halfway, nothing is left of it
    const harm = [], was = P.look;
    for (const look of Object.keys(GREEN_HITS)) {
      const F = full(P.at[last - 1]);
      P.look = look;
      at(F, 1.9);
      const m0 = F.g.dragon.position.z, H = F.g.dragon.hitReact, body = { bent: 0, moves: 0, x: 0, steel: [], def: null, off: 0 };
      const watch = () => {
        const L = F.sc.fx.green.lit, p = F.g.player, q = F.g.dragon.position;
        if (L.k > 0.02) body.steel.push(L.s0);
        if (F.sc.loose.on && !body.def) {
          // (what he let it go with, and how far off the way to him he looks)
          body.def = p.atk?.def;
          body.off = Math.abs(Math.atan2(Math.sin(p.yaw - Math.atan2(q.x - p.position.x, q.z - p.position.z)), Math.cos(p.yaw - Math.atan2(q.x - p.position.x, q.z - p.position.z))));
        }
        // (his body answers while the world stands still: he is bent back over it, and it shakes him)
        body.bent = Math.max(body.bent, H.strain);
        if (F.sc.loose.on && F.g.hitstopTimer > 0) {
          const x = F.g.dragon.rig.head?.quaternion.x ?? 0;
          if (Math.abs(x - body.x) > 1e-4) body.moves++;
          body.x = x;
        }
      };
      swing(F, '@attack', 0.4, watch);
      F.run(2.2, watch);
      const m = m0 - F.g.dragon.position.z;
      harm.push(Math.round(F.dmg()));
      ok(body.bent > 0.5 && (look === 'b' || body.moves > 6) && !H.strain && !H.quick, `  "${GREEN_HITS[look]}" bends him back while it works in him, and lets go of him`, `${body.bent.toFixed(2)}, moved in ${body.moves} pictures of the freeze`);
      ok(F.sc.fx.green.style === look && F.count('unleash') === 1 && m > 0.8 && !F.sc.fx.green.on && !F.sc.loose.on && !F.errs.length, `let go, "${GREEN_HITS[look]}": he is thrown back, and then it is over`, `${m.toFixed(1)} m ${F.errs[0] ?? ''}`);
      // (d: it is seen to leave the sword: a thrust into him, and the light of it runs out of the steel from hilt to point)
      const pours = look === 'd', E = body.steel;
      ok((body.def === POURED) === pours && (!pours || body.off < 0.05), pours ? '  his point goes straight into him' : '  with the light he would have struck', `${body.def?.label}, ${body.off.toFixed(2)} rad off him`);
      ok(pours ? E.length > 2 && E[0] < 0.2 && E.at(-1) > 0.95 && E.every((s, i) => !i || s >= E[i - 1]) : !E.length, pours ? '  the steel empties, hilt to point' : '  and nothing runs down the steel', `${E.length} pictures`);
      const R = full(P.at[last - 1]);
      P.look = look;
      at(R, 1.9);
      let t = 0;
      R.run(1.5, (dt) => R.T._key('@attack', (t += dt) < 0.05), () => R.count('unleash') > 0);
      R.run(0.05);
      R.sc.reset();
      const z = R.g.dragon.position.z, n = R.dmg();
      R.run(0.8);
      ok(!R.sc.fx.green.on && !R.sc.loose.on && !R.sc.fx.green.needles.busy && R.dmg() === n && Math.abs(R.g.dragon.position.z - z) < 1 && !R.errs.length, '  a fresh start in the middle of it leaves nothing', R.errs[0] ?? '');
    }
    P.look = was;
    ok(new Set(harm).size === 1, '  each does the same harm', harm.join(' / '));

    // the flame on the sword: however full, it hugs the steel and never runs on past the point
    const Z = full(P.cap), hero = Z.g.player, flame = { n: 0, past: -9, off: 0 }, v = [0, 1, 2].map(() => new THREE.Vector3());
    Object.assign(Z.g.pipeline, { width: 1600, height: 900, heroCell: { x: 4, y: 4 } });
    at(Z, 6);
    let lb = null, k = 0;
    Z.run(2.4, (dt) => {
      Z.T._key('@attack', (k += dt) % 0.5 < 0.05);
      if (!hero.mystic?.lb || lb) return;
      lb = hero.mystic.lb;
      const put = lb.put.bind(lb);
      lb.put = (x, y, z, ...a) => {
        if (hero.mystic.pow > 0.6) { // (grown: before that it is the small flame that is always there)
          const e = (hero.rig.blade ?? hero.rig.sword).matrixWorld.elements, cam = Z.g.camera, px = (o, X, Y, W) => (o.set(X, Y, W).project(cam), [o.x * 800, o.y * 450]);
          const A = px(v[0], e[8] * DIM.forte + e[12], e[9] * DIM.forte + e[13], e[10] * DIM.forte + e[14]), B = px(v[1], e[8] * DIM.drawnTip + e[12], e[9] * DIM.drawnTip + e[13], e[10] * DIM.drawnTip + e[14]), C = px(v[2], x, y, z);
          const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy);
          if (l > 16) {
            flame.n++;
            flame.past = Math.max(flame.past, ((C[0] - A[0]) * dx + (C[1] - A[1]) * dy) / l - l);
          }
        }
        return put(x, y, z, ...a);
      };
    });
    ok(flame.n > 800 && flame.past < 6, 'the flame on his sword, full: never past the point of it', `${flame.n} marks, ${flame.past.toFixed(1)} px past it at most`);
    ok(!Z.errs.length, '  no error', Z.errs[0] ?? '');

    // no guard of his turns it
    const B = full(8);
    B.g.dragon.debug.setAI?.(false);
    at(B, 1.9);
    let guarded = false;
    const gd = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(B.g.dragon), 'guarding') ?? null;
    Object.defineProperty(B.g.dragon, 'guarding', { configurable: true, get: () => (guarded = true) });
    swing(B, '@attack', 0.5);
    B.run(0.8); // (it breaks out of him after a breath)
    ok(guarded && B.count('unleash') === 1 && B.dmg() > 100, 'his raised guard does not turn it', `${Math.round(B.dmg())} damage${gd ? '' : ''}`);
    const N = full(0);
    at(N, 1.9);
    Object.defineProperty(N.g.dragon, 'guarding', { configurable: true, get: () => true });
    swing(N, '@attack', 0.5);
    ok(N.dmg() === 0, '  (with none of it his guard turns a light as ever)');

    // up in the air he is out of its way: the blow lands, the green waits for him to come down
    const U = full(8), D = U.g.dragon, goes = D.update.bind(D);
    let high = 2;
    Object.defineProperty(D, 'guarding', { configurable: true, get: () => false }); // (his guard would turn it)
    D.update = (dt) => {
      goes(dt);
      if (high) D.position.y = high;
    };
    at(U, 1.9);
    U.run(0.05);
    swing(U, '@attack', 0.6);
    const struck = U.dmg(), kept = U.sc.power.n;
    high = D.position.y = 0;
    U.run(0.5);
    at(U, 1.9);
    swing(U, '@attack', 0.6);
    U.run(0.8);
    ok(struck > 0 && kept === 8 && U.count('unleash') === 1 && U.sc.power.n === 0 && !U.errs.length, 'a blow on him up in the air keeps the green; the next one, down on the floor, lets it go', `${Math.round(struck)} damage, ${kept} kept ${U.errs[0] ?? ''}`);

    // a swing at a shot draws its cut on the shot: the game's own glints for a swing lie on a sword that is not where the one he is seen with is
    let loud = 0, whiffs = 0;
    const Q = play('ring', 'cut-single', { mode: 'light' }, 8, (f) => f.count('cut') >= 1, (f) => {
      const mark = { mark: () => whiffs++ };
      f.g.fx.astra = new Proxy({}, { get: (_, k) => (k === 'pass' ? (n) => (n === 'gcd-miss' ? mark : null) : k === 'revision' ? undefined : () => null) }); // (this world has no director: what it would print for a swing that hits nothing)
      for (const k of ['edgeGlint', 'arcGlint']) {
        const X = f.g.player.fx, of = X[k];
        X[k] = (...a) => (loud++, of.apply(X, a));
      }
    });
    const hush = Q.sc.quiets(Q.g.player.atk);
    settle(Q, 0.3);
    const shot = loud;
    Q.T.stop?.();
    Q.run(1.2);
    const met = whiffs;
    at(Q, 9);
    let any = false;
    swing(Q, '@attack', 0.6, () => (any ||= !!Q.g.player.atk && Q.sc.quiets(Q.g.player.atk)));
    ok(Q.done && hush && shot === 0 && !any && loud > 0, 'the swing that cuts a shot is without the game\'s own glints, one at nothing has them as ever', `${shot} at the shot, ${loud} after it`);
    ok(met === 0 && whiffs === 1, '  nor does the game mark it as a miss, as it does the one at nothing', `${met} / ${whiffs}`);

    // a swing at a shot is for the shot
    const C = play('ring', 'cut-single', { mode: 'light' }, 8, (f) => {
      f.sc.power.n = 12;
      f.sc.power.level = last;
      return f.count('cut') >= 1;
    });
    settle(C, 0.3);
    ok(C.done && C.count('unleash') === 0, 'a swing that cuts a shot keeps the green for a better blow');

    // hurt: gone
    const L = play('ring', 'cut-volley', { mode: 'light' }, 16, (f) => f.sc.power.n >= 3);
    const had = L.sc.power.n;
    L.bot.reset();
    L.run(14, null, () => L.count('hurt') > 0); // (he stands and takes one)
    ok(had >= 3 && L.count('hurt') > 0 && L.sc.power.n === 0 && L.sc.streak === 0 && L.count('lost') === 1, 'a blow that hurts him puts it out', `${had} -> ${L.sc.power.n}`);
    L.g.player.respawn?.();
    ok(L.sc.streak === 0 && L.sc.power.n === 0 && !L.sc.holding, 'a respawn starts clean');

    // the whole of it, played
    const W = play('ring', 'cut-volley', { mode: 'flow', hoard: 8, strike: 'light' }, 34, (f) => f.count('unleash') >= 1);
    ok(W.done && W.first('unleash').n >= 8, 'cut, cut, cut, then in and let it out on him', `${W.first('unleash')?.n} shots`);
    ok([G, B, C, L, Q, W].every((f) => !f.errs.length), 'no error', [G, B, C, L, Q, W].find((f) => f.errs.length)?.errs[0] ?? '');
  },

  // ---------------------------------------------------------------- his smaller beams: one hit
  beams() {
    const did = {};
    for (const beam of ['light', 'heavy', 'charged']) {
      const last = beam === 'light' ? 'carved' : 'boss', F = play('ring', 'cut-beam', { mode: 'light', beam }, 9, (f) => f.count(last) >= 1, (f) => {
        // (as it lies on the steel: how far that is off the line from him to where the hero stood, and how far off square the steel lies to it)
        const D = f.sc.duel, begin = D.begin.bind(D);
        D.begin = (...a) => {
          const q = f.g.player.position, b = f.sc.beside(f.g.player), hx = q.x - (b?.x ?? 0), hz = q.z - (b?.z ?? 0), r = begin(...a), t = f.sc.target(f.g.dragon, {}), S = f.sc._swept(f.g.player, 0) ? [f.sc.point.x - f.sc.hilt.x, f.sc.point.z - f.sc.hilt.z] : [0, 1];
          f.met = { off: Math.abs((D.x - t.x) * D.dz - (D.z - t.z) * D.dx), way: Math.abs(Math.atan2(hx - t.x, hz - t.z) - Math.atan2(D.dx, D.dz)), square: Math.abs(S[0] * D.dx + S[1] * D.dz) / Math.hypot(...S), step: Math.hypot(b?.x ?? 0, b?.z ?? 0) };
          return r;
        };
      });
      ok(F.done && F.count('hurt') === 0, `a small beam, a ${beam}: ${beam === 'light' ? 'cut off' : 'sent back into him'}, and nothing of it lands`, String(F.first('boss')?.dmg ?? ''));
      ok(!F.sc.duel.on && !F.count('lock') && !F.count('carve') && !F.count('last'), '  in one hit: no clash');
      if (beam === 'light') {
        ok(F.sc.back.on && F.sc.back.how === 'cut' && F.sc.power.n === SHOTCUT.duel.gain, '  what was on its way runs out on the cut, the green has fed on it', String(F.sc.power.n));
        F.run(1);
        ok(!F.sc.back.on && !F.sc.duel.streams.any && F.dmg() === 0, '  and then there is none of it left');
      } else {
        const t0 = F.first('pile')?.t, t1 = F.first('reflect')?.t, t2 = F.first('boss')?.t;
        ok(F.met?.off < 0.06 && F.met.way < 0.12 && F.met.square < 0.35 && F.met.step > 0.3 && F.met.step <= SHOTCUT.swat.aside + 1e-6, '  dead straight on the middle of the steel, that square across it', JSON.stringify(F.met, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
        ok(F.sc.blow.on && F.sc.smash.on, '  it bursts behind him, goes out of his back, and the floor breaks behind him');
        const W = F.g.world, blow = W.groundBlow, lines = [];
        W.groundBlow = function (x, z, m) {
          if (m.kind === 'dash' || m.kind === 'beam') lines.push(m.kind);
          return blow?.call(this, x, z, m);
        };
        ok(t2 - t1 > 0.05 && t2 - t1 < 0.45, '  all of it on the steel first, then home', `${(t1 - t0).toFixed(2)} s of the game's, ${(t2 - t1).toFixed(2)} s on its way`);
        did[beam] = [F.first('boss').dmg, thrown(F)];
        W.groundBlow = blow;
        ok(!F.sc.blow.on && !F.sc.smash.on, '  and is spent');
        ok(lines.length === 0 && did[beam][1] > 1.5, '  and nothing draws a line along the floor as he is driven back', `${lines.join(' ')} ${did[beam][1].toFixed(1)} m`);
      }
      ok(!F.errs.length, '  no error', F.errs[0] ?? '');
    }
    ok(did.charged[0] > did.heavy[0] * 1.3 && did.charged[1] > did.heavy[1], 'charged, it hits harder and carries him further', `${did.heavy.map((v) => v.toFixed(1))} / ${did.charged.map((v) => v.toFixed(1))}`);
    const M = play('ring', 'cut-beam', { mode: 'light', beam: '' }, 9, (f) => f.count('hurt') >= 1);
    ok(M.done && !M.count('carved'), 'left alone, it lands');
    // one after another, his sword filling: a light at a beam is the beam's alone, and he is driven out to where there is one
    const came = [];
    const N = play('ring', 'cut-beam', { mode: 'light' }, 40, (f) => f.count('carved') >= 3, (f) => {
      const run = f.sc.runs.bind(f.sc);
      f.sc.runs = (...a) => {
        came[f.count('carved')] = (came[f.count('carved')] ?? 0) + 1;
        run(...a);
      };
    });
    ok(came.length === 3 && came.every((n) => n >= 1 && n < 12), 'each of them comes from his hands to the blade as the same bar', `seen on its way in ${came.join(', ')} pictures`);
    ok(N.done && N.count('unleash') === 0 && N.count('hurt') === 0, 'three beams in a row: no light at one lets the green go', `${N.sc.power.n} kept`);
  },

  // ---------------------------------------------------------------- THE CLASH: his ultimate
  clash() {
    const D = SHOTCUT.duel, gap = (F) => Math.hypot(F.g.player.position.x - F.g.dragon.position.x, F.g.player.position.z - F.g.dragon.position.z);
    // (here he vanishes to the far edge for it, which on the page Astra's own drawing of the move leaves out. The hero is put where he is there)
    const ult = (how, secs, until, prep, each) => play('ring', 'cut-ultimate', how, secs, (f) => {
      const p = f.g.player, d = f.g.dragon.position, a = f.g.dragon.brain?.act;
      if (a?.name === 'heavenTide' && a.t > 0.6 && !f.sc.duel.on && !f.met && gap(f) > 14) {
        d.z = Math.max(d.z, -7.5); // (... with floor behind him, for what comes home to carry him over)
        p.debug.teleport(d.x, d.z + 11);
      }
      f.met ||= f.sc.duel.on;
      each?.(f);
      return until(f);
    }, prep);
    const home = (f) => f.count('boss') >= 1;

    // whatever it is met with, in time, it is the same clash
    for (const [beam, cuts] of [['guard', 0], ['light', 1], ['heavy', 1], ['charged', 1]]) {
      const F = ult({ mode: 'light', beam, stops: cuts }, 14, (f) => f.sc.duel.on);
      ok(F.done && F.sc.duel.big && F.sc.duel.phase === 'hold' && F.sc.duel.cuts === cuts && F.sc.duel.how === beam && F.count('hurt') === 0, `his ultimate, met with a ${beam}: the clash`, `${cuts} cut`);
      ok(!F.g.dragon.brain?.bladeLock && F.g.player.state !== 'bladeLock' && !F.g.dragon.brain?.lock?.on, '  and no blade lock with it');
      F.run(0.5);
      ok(F.g.player.state === 'block', '  he stands on guard, whatever is held', F.g.player.state);
      ok(!F.errs.length, '  no error', F.errs[0] ?? '');
    }

    // all the way up it
    const beats = [], stood = {}, apart = [], ahead = [9, 0], near = { m: 0, v: 0, out: 0 }, tilt = [], v = new THREE.Vector3();
    let was = 0, early = 0, still = 0, rest = 0, lay = null;
    const F = ult({ mode: 'light' }, 18, home, (f) => {
      // (as his own effects draw it, on its way to the blade)
      const fx = f.g.dragon.fx, beam = fx.beam;
      f.came = [];
      fx.beam = function (ax, ay, az, bx, by, bz, ...a) {
        if (!f.sc.duel.on && !f.met && Math.hypot(bx - ax, bz - az) > 0.5) f.came.push(Math.atan2(bx - ax, bz - az));
        return beam.call(this, ax, ay, az, bx, by, bz, ...a);
      };
    }, (f) => {
      const d = f.sc.duel, p = f.g.player, rig = f.g.cameraRig;
      looks(f);
      near.v = Math.max(near.v, Math.abs(rig.nearer.m - was) / DT);
      near.m = Math.max(near.m, (was = rig.nearer.m));
      if (!d.on) return;
      if (f.count('boss')) early++;
      const C = d.streams.cur, H = f.sc.hilt, B = f.sc.point;
      if (d.phase === 'hold' && C && f.sc.steel(p, 0)) {
        const b = (H.x - B.x) * d.dz + (B.z - H.z) * d.dx, u = B.y - H.y;
        const t = [(2 * b * u) / (b * b + u * u + 0.02), C.s[0].uy - C.s[1].uy];
        // (once it has lain still for a moment: they go over after it, not with it)
        rest = Math.abs(t[0] - (lay ?? t[0])) < 0.02 ? rest + 1 : 0;
        lay = t[0];
        if (rest > 12) tilt.push(t);
      }
      if (d.phase === 'hold') {
        if (d.sent !== beats.length) { beats.push(d.beatAt - d.t0); apart.push(gap(f)); still = 0; }
        const a = -(d.x - p.position.x) * d.dx - (d.z - p.position.z) * d.dz;
        ahead[0] = Math.min(ahead[0], a);
        ahead[1] = Math.max(ahead[1], a);
        if (!p.atk && p.anim.key === 'clash' && ++still > 6) stood[d.cuts] = HOLDS.indexOf(d.stance.B);
      }
      for (const q of [p.position, f.g.dragon.position]) if (v.set(q.x, 1, q.z).project(f.g.camera) && Math.max(Math.abs(v.x), Math.abs(v.y)) > 1) near.out++;
    });
    ok(F.done && F.count('carve') === D.cuts.great && F.count('reflect') === 1 && F.count('hurt') === 0, `${D.cuts.great} lights up it, then all he has left, sent back into him`, `${F.first('boss')?.dmg} damage`);
    ok(F.whole.n > 200 && F.whole.worst < 0.5, '  one beam from the first of it until it is in him: never a hole in it', `${F.whole.worst.toFixed(2)} m at most (${F.whole.at}), ${F.whole.n} pictures`);
    const ran = Math.atan2(F.whole.look.line.dx, F.whole.look.line.dz), came = Math.max(...F.came.map((a) => Math.abs(Math.atan2(Math.sin(a - ran), Math.cos(a - ran)))));
    ok(F.came.length > 0 && came < 0.001, '  it comes down that very line, before the blade is there', `${F.came.length} pictures, ${came.toFixed(4)} rad off it at most`);
    ok(F.whole.look.turn < 0.001 && F.whole.look.slip < 0.01, '  on one line from the block till it is in him: it never turns', `${F.whole.look.turn.toFixed(4)} rad, ${F.whole.look.slip.toFixed(3)} m off it at most`);
    ok(F.whole.thin > 0.9 && F.whole.thin < 9, '  and as it goes back it is nowhere thinner than it came', `${F.whole.thin.toFixed(2)} x the beam at least`);
    ok(F.sc.blow.on, '  where it bursts behind him, and goes out of his back');
    ok(beats.every((b, i) => !i || b < beats[i - 1]), '  each surge sooner than the last', beats.map((b) => b.toFixed(2)).join(' '));
    ok(apart.at(-1) < apart[0] - 1.5 && apart.at(-1) > D.climb.close - 0.5, '  each cut a step nearer to him', apart.map((b) => b.toFixed(1)).join(' '));
    ok(new Set(Object.values(stood)).size === D.cuts.great - 1, '  a hold of its own after each', Object.entries(stood).map((e) => e.join(': ')).join(', '));
    // (one guard, near the block: his hands and his body stay, and the blade tips enough to be seen to)
    const rad = Math.PI / 180, steel = (h) => [Math.cos(h.way[1] * rad) * Math.sin(h.way[0] * rad), Math.sin(h.way[1] * rad), Math.cos(h.way[1] * rad) * Math.cos(h.way[0] * rad)], hands = (h) => steel(h).map((x, i) => h.at[i] - h.on * x), off = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
    const tips = HOLDS.slice(1).map((h, i) => (2 * Math.asin(off(steel(h), steel(HOLDS[i])) / 2)) / rad), moved = Math.max(...HOLDS.flatMap((a) => HOLDS.map((b) => off(hands(a), hands(b)))));
    ok(moved < 0.35 && HOLDS.every((h) => h.hips === HOLDS[0].hips && h.feet === HOLDS[0].feet && h.el === HOLDS[0].el), '  all of them one guard: his hands stay where they are', `${moved.toFixed(2)} m from the one to the other at most`);
    ok(Math.min(...tips) > 20 && Math.max(...tips) < 45, '  in which only the blade tips', `${tips.map((t) => t.toFixed(0)).join(' ')} degrees`);
    ok(ahead[0] > 0.3 && ahead[1] < 3.1, '  and it stays on his sword all the while', `${ahead.map((x) => x.toFixed(1)).join(' .. ')} m ahead of him`);
    const mean = (i) => tilt.reduce((s, t) => s + t[i], 0) / tilt.length, [ma, mb] = [mean(0), mean(1)], sum = (f) => tilt.reduce((s, t) => s + f(t[0] - ma, t[1] - mb), 0), as = sum((a, b) => a * b) / Math.sqrt(sum((a) => a * a) * sum((a, b) => b * b)), wide = Math.max(...tilt.map((t) => t[1])) - Math.min(...tilt.map((t) => t[1]));
    ok(as > 0.6 && wide > 0.3, '  its two halves swing with the steel: aslant, it throws the one up and the other low', `${as.toFixed(2)} of the way with it, ${wide.toFixed(2)} from the highest to the lowest`);
    ok(F.count('gleam') === F.count('carve') + F.count('pile'), '  a glint up the blade for every one in time', String(F.count('gleam')));
    ok(near.m > 2 && near.v < 11 && !near.out, '  the camera eases in, both of them in the picture', `${near.m.toFixed(1)} m, ${near.v.toFixed(1)} m/s at most`);
    ok(F.sc.power.n >= Math.min(SHOTCUT.power.cap, D.cuts.great * D.gain), '  each cut feeds the green on his sword', String(F.sc.power.n));
    const far = thrown(F);
    ok(early === 0 && far > D.home.great.back[1] * 0.6 && far < D.home.great.back[1] * 1.5, '  nothing touches him before that, and that carries him off', `${far.toFixed(1)} m`);
    F.run(3.2);
    ok(F.g.cameraRig.nearer.m < 0.2 && !F.sc.duel.on, '  the camera has gone back out');
    const G = F.sc.arms.was, ink = F.g.U.uSelfPartFill.value;
    ok(G.length === 2 && F.sc.arms.k === 0 && G.every((w) => ink[w.n].x === w.gain && ink[w.n].w === w.far), '  and his gauntlets, lit by it, are as they were', `${G.map((w) => w.gain).join(' ')}`);
    ok(!F.errs.length, '  no error', F.errs[0] ?? '');

    // a heavy calls for the end of it: the longer he waited, the harder
    const by = [];
    for (const calls of [0, 1, 3]) {
      const C = ult({ mode: 'light', beam: calls ? 'light' : 'guard', calls }, 16, home, null, looks);
      ok(C.whole.n > 60 && C.whole.worst < 0.5, `called after ${calls}, it is one beam to the end`, `${C.whole.worst.toFixed(2)} m at most (${C.whole.at})`);
      ok(C.done && C.count('carve') === calls && C.count('last') === 1 && C.count('hurt') === 0, `a heavy after ${calls} cuts: the end of it`, `${C.first('boss')?.dmg} damage`);
      by.push(C.first('boss')?.dmg);
    }
    by.push(F.first('boss')?.dmg);
    ok(by.every((d, i) => !i || d > by[i - 1]), '  the more he has cut, the harder it goes back', by.join(' '));

    // one surge that nothing meets
    const lost = [];
    for (const stops of [1, 3, D.cuts.great]) {
      const M = ult({ mode: 'light', stops }, 16, (f) => f.count('miss') > 0 && f.count('hurt') > 0, stops === D.cuts.great ? (f) => { f.key = f.T._key.bind(f.T); f.T._key = (c, d) => { if (f.sc.duel.phase !== 'last' || !f.sc.duel.on) f.key(c, d); }; } : null, looks);
      ok(M.done && M.count('miss') === 1 && M.count('carve') === stops && !M.count('boss') && !M.sc.duel.on, stops === D.cuts.great ? 'the last of it, met by nothing: it lands' : `${stops} cuts, then one missed: it breaks over him`);
      const far = gap(M), body = [M.g.player.anim.key];
      M.run(1.5, null, () => (looks(M), M.g.player.anim.key !== body.at(-1) && body.push(M.g.player.anim.key), false));
      ok(body[0] === 'struck' && body[1] === 'knockdown' && M.g.player.anim.poses.struck, '  his body gives way to it, and it throws him from there', body.slice(0, 3).join(', '));
      ok(M.whole.worst < 0.5 && !(M.whole.look.sinks > 0.6) && !M.sc.duel.over.on, '  one beam still, closing over him', `${M.whole.worst.toFixed(2)} m at most (${M.whole.at}), his hands within ${(M.whole.look.sinks ?? 0).toFixed(2)} m of it`);
      ok(M.whole.past > -1 && M.whole.past < 0.6, '  that ends on him, and never goes through', `${M.whole.past.toFixed(2)} m past the middle of him at most`);
      ok(gap(M) - far > 2, '  and carries him off', `${(gap(M) - far).toFixed(1)} m`);
      if (stops < D.cuts.great) ok(M.whole.on > 5 && M.whole.mass > 1.3, '  and the surge lies on the steel until it does', `${M.whole.on} steps, ${M.whole.mass.toFixed(1)} x the beam at least`);
      ok(M.count('hurt') === 1 && !M.errs.length, '  once', M.errs[0] ?? '');
      lost.push(M.g.player.hp);
    }

    // a press too soon is at nothing, and the surge can still be met; a roll lets go of it
    const E = ult({ mode: 'light', stops: 1 }, 14, (f) => f.sc.duel.on && f.sc.duel.cuts === 1 && f.sc.duel.due < 0.62);
    E.T._key('@attack', true);
    E.run(0.05);
    E.T._key('@attack', false);
    E.run(0.6, (dt) => E.bot.step(dt, { mode: 'light' }), () => E.count('carve') >= 2);
    ok(E.done && E.count('off') >= 1 && E.count('carve') === 2 && E.count('hurt') === 0, 'a light too soon cuts nothing, and the surge can still be met', `${E.count('off')} off`);
    ok(E.count('gleam') === 2, '  and no glint for that one', String(E.count('gleam')));
    const R = ult({ mode: 'light', stops: 1 }, 14, (f) => f.sc.duel.on);
    R.run(0.25);
    R.T._key('KeyA', true);
    R.T._key('Space', true);
    R.run(0.1);
    R.T._key('Space', false);
    ok(!R.sc.duel.on && R.count('left') === 1 && !R.errs.length, 'a roll lets go of it', R.errs[0] ?? '');

    // held buttons mean nothing in it: no charge, no One Breath
    const O = ult({ mode: 'light', beam: 'guard', stops: 0 }, 14, (f) => f.sc.duel.on);
    O.g.unlocks = { has: () => true };
    const drew = [];
    O.T._key('@block', true);
    O.T._key('@heavy', true);
    O.run(2, () => { if (!['block', 'attack', 'heavy', 'idle'].includes(O.g.player.state)) drew.push(`${O.g.player.state} ${O.sc.duel.phase}`); }, () => !O.sc.duel.on);
    O.T._key('@block', false);
    O.T._key('@heavy', false);
    ok(!drew.length && !O.errs.length, 'guard and heavy held through it charge nothing and draw nothing', `${[...new Set(drew)].join(', ')} ${O.errs[0] ?? ''}`);
  },

  // ---------------------------------------------------------------- the great orb: the same clash
  orb() {
    const need = SHOTCUT.duel.cuts.orb, big = [], home = (f) => f.count('boss') >= 1;
    const line = { most: 0, n: 0, x: NaN }, leans = []; // (leans: m he has given before it, just after each cut and as the next is due)
    const side = (d) => {
      if (d.on && d.phase === 'hold' && d.cuts) {
        const s = (leans[d.cuts - 1] ??= { least: 9, due: 0 });
        s.least = Math.min(s.least, d.gave);
        if (d.t < d.beatAt) s.due = d.gave;
      }
      if (!d.on || !d.sent) return void (line.x = NaN);
      const x = d.bx * -d.dz + d.bz * d.dx;
      if (Number.isFinite(line.x)) line.most = Math.max(line.most, Math.abs(x - line.x)), line.n++;
      line.x = x;
    };
    // (how far the middle of the steel is from that of the orb, x its size, for as long as it lies on it; and where it springs off that)
    const rest = { least: 9, most: 0, n: 0, off: NaN, was: false, back: 0, gone: 0 };
    const steel = (f) => {
      const { hilt: H, point: B, seen } = f.sc, p = f.g.player, k = 0.55;
      return (seen.ok ? f.sc.steel(p, 0) : f.sc._swept(p)) ? { x: H.x + (B.x - H.x) * k, y: H.y + (B.y - H.y) * k, z: H.z + (B.z - H.z) * k } : null;
    };
    const lies = (f) => {
      const D = f.sc.duel, s = f.sc.sends.find((q) => q.on && q.orb), on = D.on && (D.phase === 'pile' ? D.piled > 0.3 : D.t > 0.35), c = on || (s && !rest.was) ? steel(f) : null;
      if (s) {
        // (and it only ever goes on)
        rest.back = Math.max(rest.back, rest.gone - s.path);
        const m = (s.x - (rest.x ?? s.x)) * s.vx + (s.z - (rest.z ?? s.z)) * s.vz;
        rest.back = Math.max(rest.back, -m);
        rest.gone = s.path;
        rest.x = s.x;
        rest.z = s.z;
      }
      if (s?.off && !on && !rest.was) {
        // (where the light of the parting stands)
        rest.was = true;
        rest.off = Math.hypot(s.off.x - c.x, s.off.y - c.y, s.off.z - c.z);
      }
      if (!on || !c) return;
      const b = s ?? { x: D.bx, y: D.by, z: D.bz, R: D.R }, r = Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) / (b.R * (D.press?.q || 1)); // (flat against it)
      rest.least = Math.min(rest.least, r);
      rest.most = Math.max(rest.most, r);
      rest.n++;
    };
    const F = play('ring', 'cut-orb', { mode: 'light' }, 16, (f) => (looks(f), side(f.sc.duel), lies(f), home(f)), (f) => {
      const fx = f.g.dragon.fx, draw = fx.lanternOrb.bind(fx);
      fx.lanternOrb = (x, y, z, R, ...a) => {
        if (big.at(-1)?.t === f.g.time) big.at(-1).R = R;
        else big.push({ t: f.g.time, R });
        return draw(x, y, z, R, ...a);
      };
    });
    const at = F.first('carve')?.t ?? 0, end = F.first('reflect')?.t ?? 0;
    ok(F.done && F.count('carve') === need && F.count('reflect') === 1 && F.count('hurt') === 0, `the great orb: ${need} lights, then the last of it, and the whole orb goes back`, String(F.first('boss')?.dmg));
    // (it is one orb all along: as large as it flew when the blade takes it, and as it leaves it)
    const held = big.filter((o) => o.t > at - 0.2 && o.t < end + 0.2), jump = held.reduce((m, o, i) => (i ? Math.max(m, Math.abs(o.R / held[i - 1].R - 1)) : 0), 0);
    ok(F.whole.trail === 0, '  there is the orb and nothing else: no beam behind it', `${F.whole.trail} strokes between his hands and it at most`);
    ok(line.n > 100 && line.most < 0.35, '  it is heavy: it keeps to its own line, whichever side of it the sword is on', `${line.most.toFixed(2)} m from one step to the next at most, ${line.n} steps`);
    ok(F.sc.blow.on && !F.sc.back.on, '  and it bursts out of his back, with no beam to that');
    ok(rest.n > 100 && rest.least > 0.6 && rest.most < 1.25, '  his sword is under it from the block till he throws it back: it never springs off the steel', `${rest.least.toFixed(2)} .. ${rest.most.toFixed(2)} x its size from its middle, ${rest.n} steps`);
    ok(rest.off < 0.5 && rest.back < 0.02, '  and it springs off the steel, where that is by then, and never comes back at him', `${rest.off.toFixed(2)} m, ${rest.back.toFixed(2)} m back at most`);
    const sizes = held.map((o) => o.R), ever = Math.max(...sizes) / Math.min(...sizes) - 1;
    ok(held.length > 60 && ever < 0.01 && jump < 0.01, '  one size, from the first cut till it goes home', `${held.length} pictures, ${(ever * 100).toFixed(1)} % between the largest and the smallest`);
    ok(leans.length === need - 1 && leans.every((s) => s.due > s.least + 0.25), '  it leans on him harder and harder till the next cut, and he gives ground', leans.map((s) => `${s.least.toFixed(2)} .. ${s.due.toFixed(2)} m`).join(', '));
    const G = play('ring', 'cut-orb', { mode: 'light', beam: 'guard' }, 16, home);
    ok(G.done && G.count('lock') === 1 && G.count('carve') === need && G.count('hurt') === 0, 'met on his guard, the same');
    const C = play('ring', 'cut-orb', { mode: 'light', calls: 1 }, 16, home);
    ok(C.done && C.count('carve') === 1 && C.first('boss').dmg < F.first('boss').dmg, 'a heavy calls for the end of it, and it goes back weaker', `${C.first('boss')?.dmg}`);
    const M = play('ring', 'cut-orb', { mode: 'light', stops: 1 }, 14, (f) => f.count('miss') > 0 && f.count('hurt') > 0);
    ok(M.done && !M.sc.duel.on && M.count('boss') === 0, 'one missed, and it lands');
    ok([F, G, C, M].every((f) => !f.errs.length), 'no error', [F, G, C, M].find((f) => f.errs.length)?.errs[0] ?? '');
  },

  // ---------------------------------------------------------------- the wyrm
  wyrm() {
    for (const [sit, name] of [['cut-single', 'fireball'], ['cut-red', 'embers and red orbs'], ['cut-volley', 'the bullet storm']]) {
      const F = play('cinderwood', sit, { mode: 'light' }, 14, (f) => f.count('cut') >= 2);
      ok(F.done, `the wyrm's ${name}: cut`, `${F.sc.stats.cuts} shots`);
      const B = play('cinderwood', sit, { mode: 'heavy' }, 14, (f) => f.count('deflect') >= 1 && f.count('boss') >= 1);
      ok(B.done, `  sent back into the wyrm`, String(B.first('boss')?.dmg));
      ok(!F.errs.length && !B.errs.length, '  no error', F.errs[0] ?? B.errs[0] ?? '');
    }
    // (each heavy carries him nearer: a fireball thrown from close by falls on him from almost overhead)
    const N = play('cinderwood', 'cut-single', { mode: 'heavy' }, 14, (f) => f.count('deflect') >= 4);
    const gap = Math.hypot(N.g.dragon.position.x - N.g.player.position.x, N.g.dragon.position.z - N.g.player.position.z);
    ok(N.done && !N.count('hurt'), 'four fireballs in a row, the last from close in, and none of them lands', `${N.count('deflect')} sent back, ${N.count('hurt')} hurt, ${gap.toFixed(1)} m at the end`);

    // the green let go into it, each way: laid before its body (which would hide it), it does not stand white through the breath the
    // blow is held in it, and nothing is left of it after
    const was = SHOTCUT.power.look;
    for (const look of Object.keys(GREEN_HITS)) {
      const F = make('cinderwood'), d = F.g.dragon, G = F.sc.fx.green, P = F.sc.fx.pen, o = { n: 0, hid: 0, white: 0 };
      F.T.run('dummy');
      F.sc.set(true);
      F.run(1);
      F.sc.power.add(15);
      SHOTCUT.power.look = look;
      const draw = G.draw.bind(G), line = P.line.bind(P), seen = (x, y, z) => y > 0.45 && (o.n++, P.clear(d.hurtSpheres, x, y, z) > 0 && o.hid++); // (what runs on the floor goes under it)
      let its = false;
      G.draw = (dt) => ((its = true), draw(dt), (its = false));
      P.line = (ax, ay, az, bx, by, bz, ...a) => {
        if (its) seen(ax, ay, az), seen(bx, by, bz);
        return line(ax, ay, az, bx, by, bz, ...a);
      };
      let k = 0;
      F.run(6, (dt) => F.T._key('@attack', (k += dt) % 0.6 < 0.05), () => F.count('unleash') > 0);
      F.T._key('@attack', false);
      F.run(3, () => G.on && !G.let && G.t > 0.2 && (o.white = Math.max(o.white, d.flash)));
      ok(F.count('unleash') === 1 && F.dmg() > 300 && !F.errs.length, `the green in the wyrm, "${GREEN_HITS[look]}"`, `${Math.round(F.dmg())} damage ${F.errs[0] ?? ''}`);
      ok(o.n > 60 && o.hid < o.n * 0.02, '  laid before its body, not in it', `${o.hid} of ${o.n} ends hidden`);
      ok(o.white < 0.2 && !G.on && !F.sc.loose.on && !G.needles.busy, '  it does not stand white through the breath, and then it is over', `${o.white.toFixed(2)} of its flash left`);
    }
    SHOTCUT.power.look = was;
  },

  // ---------------------------------------------------------------- every demonstration
  demos() {
    // the green by hand: he stands, the sword is full, one light lets it go, and both are ready again
    for (const level of ['ring', 'cinderwood']) {
      const F = make(level), away = () => Math.hypot(F.g.dragon.position.x - F.g.player.position.x, F.g.dragon.position.z - F.g.player.position.z);
      const legs = new ShotCutBot(F.g, (c, d) => F.T._key(c, d)); // (he stands to the hero's right: the direction keys nearest to him)
      F.T.run('cut-green');
      F.run(3, null, () => F.sc.power.n > 0 && F.T.ph === 'run');
      const n0 = F.sc.power.n, m0 = away();
      for (let i = 0; i < 2; i++) {
        F.run(4, () => { // (in to him, and a light)
          const q = F.sc.target(F.g.dragon, {}), x = q.x - F.g.player.position.x, z = q.z - F.g.player.position.z, near = Math.hypot(x, z) < 2.1;
          F.g.mouseGround.set(F.g.dragon.position.x, 0, F.g.dragon.position.z);
          legs._walk(near ? 0 : x, near ? 0 : z);
          const down = near && F.g.time % 0.7 < 0.05;
          if (down !== F.down) F.T._key('@attack', (F.down = down));
        }, () => F.count('unleash') > i);
        legs._walk();
        F.T._key('@attack', (F.down = false));
        F.run(9, null, () => F.sc.power.n > 0);
      }
      ok(n0 === F.sc.power.n && n0 >= SHOTCUT.power.at.at(-1) && F.count('unleash') === 2 && F.count('hurt') === 0 && !F.errs.length, `${level} cut-green: full from the start, let go by a light, full again`, `${n0} shots, ${F.count('unleash')} times ${F.errs[0] ?? ''}`);
      ok(away() < m0 * 1.6, '  and he is in front of the hero again', `${m0.toFixed(1)} -> ${away().toFixed(1)} m`);
    }
    for (const level of ['ring', 'cinderwood']) {
      const F0 = make(level), ids = shotCutSituations(bossKinds(F0.g)).map((s) => s.id);
      ok(ids.length >= 8 && ids.every((id) => F0.T.find(id)), `${level}: the range's situations are found by link`, ids.length);
      for (const id of ids.filter((s) => s.endsWith('-demo'))) {
        const F = make(level);
        F.T.run(id);
        F.run(12);
        ok(F.sc.on, `${level} ${id}: the range turns the rule on`);
        const stands = id === 'cut-green-demo', p = F.g.player.position, d = F.g.dragon.position, met = F.sc.stats, n = stands ? met.released : met.cuts + met.returns + met.charged + met.carved;
        ok(n >= 1 && !F.errs.length && finite(p.x, p.y, p.z, d.x, d.y, d.z), '  he answers what is thrown, no error, all finite', `${n} answers, ${F.count('hurt')} hurt ${F.errs[0] ?? ''}`);
        const blows = F.log.filter((e) => e.kind === 'hurt' && e.by !== 'burn').length;
        ok(blows <= 1, '  (nearly) untouched', String(blows));
        if (stands) ok(n >= 2 && F.g.dragon.state !== 'dead', '  the full sword let out on him, and full again, over and over', `${n} times in 12 s`);
        if (id === 'cut-volley-demo') {
          const by = new Set();
          F.g.events.on('player:shotcut', (e) => e.kind === 'unleash' && by.add(F.g.player.atk?.def?.button ?? 'light'));
          F.run(40, null, () => by.size >= 2);
          ok(by.size >= 2, '  he lets the green go with a light and with a heavy, in turn', `${[...by].join(', ')}, ${F.g.time.toFixed(0)} s in`);
        }
        if (id === 'cut-single-demo' || id === 'cut-disc-demo') {
          const full = [], ways = [];
          F.g.events.on('player:shotcut', (e) => { ways.push(e.kind); if (e.kind === 'reflect') full.push(Math.max(...F.sc.sends.map((s) => (s.on ? s.k : 0)))); });
          F.run(60, null, () => full.length >= 2);
          ok(full.length >= 2 && Math.min(...full) > 0.9, '  the charged one is held to the full before he lets it go', full.map((k) => k.toFixed(2)).join(' '));
          ok(new Set(ways).size >= 3, '  each in its turn', ways.join(' '));
        }
        ok(F.peak < 3600, '  its heat stays inside the fire field', F.peak);
        F.T.stop();
        ok(!F.sc.on, '  and off again as it ends');
      }
    }
  },

  // ---------------------------------------------------------------- every other boss
  bosses(level) {
    const kinds = { ash: 'ash', starless: 'lord', fox: 'fox', code: 'woke', city: 'halcyon', veil: 'untouched', foundry: 'saint', interchange: 'hauler' };
    // (the one the owner sees: on, unless the address turns it off)
    ok(shotcutFromSearch('') && shotcutFromSearch('?level=fox') && !shotcutFromSearch('?shotcut=0'), 'the rule is on by default, ?shotcut=0 turns it off');
    if (!level) {
      // (a process each: every move is played in a level of its own, 10 GB of them in one)
      for (const lv of Object.keys(kinds)) {
        const r = spawnSync(process.execPath, [process.argv[1], ROOT, `bosses:${lv}`], { encoding: 'utf8' }), said = r.stdout ?? '';
        console.log(said.split('\n').filter((s) => /^ {2}(ok|FAIL) /.test(s) && !/on by default/.test(s)).join('\n'));
        ok(r.status === 0, `${lv}: all of his`, r.status === 0 ? '' : (r.stderr || said).slice(-600));
      }
      return;
    }
    for (const [move, phase, far] of HIS_MOVES([kinds[level]])) {
      const beam = BEAMS[move], ways = beam === 'great' ? ['light', 'guard'] : beam ? ['light', 'heavy'] : ['light', 'heavy', 'charged'], said = [];
      let cut = 0, back = 0, hurt = 0, peak = 0, bad = '';
      for (const way of ways) {
        const F = one(level, move, phase, far, way), n = F.count('cut') + F.count('carve') + F.count('carved'), t0 = F.log.find((e) => e.kind.startsWith('carve') || e.kind === 'reflect')?.t ?? 0, h = F.count('deflect') + F.count('reflect') + F.count('nullify');
        said.push(`${way}: ${n} cut, ${h} back, ${Math.round(F.dmg())} damage`);
        if (way === 'light' && beam !== 'great') cut += n;
        else if (F.dmg() > 0) back += h;
        hurt += beam ? F.log.filter((e) => e.kind === 'hurt' && e.t >= t0).length : 0; // (what he does before it is dodged, not cut)
        peak = Math.max(peak, F.peak);
        const p = F.g.player.position, d = F.g.dragon.position;
        bad ||= F.errs[0] ?? (!finite(p.x, p.y, p.z, d.x, d.y, d.z) ? 'not finite' : F.sc.duel.on || F.sc.back.on ? 'the beam never ended' : '');
      }
      ok((beam === 'great' || cut > 0) && back > 0, `${level} ${move}: ${beam === 'great' ? 'fought off and sent home' : 'cut, and sent home'}`, said.join(' | '));
      ok(!bad && !hurt && peak < 3600, '  no error, over by the end, inside the fire field', bad || `${hurt} hurt, ${peak} of heat`);
    }
  },

  // ---------------------------------------------------------------- whole fights with it on: he is left to himself, a hero swings at what comes
  fights(level) {
    for (const lv of level ? [level] : ['cinderwood', 'ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry', 'interchange']) {
      const F = make(lv, true), { g } = F, d = g.dragon, p = g.player, bot = new ShotCutBot(g, (c, down) => F.T._key(c, down)), top = { ring: 3, starless: 4, code: 3 }[lv] ?? d.T?.maxPhase ?? d.T?.phaseAt?.length ?? 3;
      p.debug.god = true;
      let still = 0, most = 0, out = 0, t = 0;
      const acts = new Set();
      for (let ph = 1; ph <= top; ph++) {
        if (ph > (d.phase ?? 1)) d.enterPhase?.(ph);
        F.run(18, (dt) => {
          d.hp = Math.max(d.hp, (d.maxHp ?? d.hpMax ?? d.hp) * 0.6);
          g.mouseGround?.set(d.position.x, 0, d.position.z);
          t += dt;
          bot.step(dt, { mode: 'flow', beam: ph % 2 ? 'light' : 'guard' }, false);
          // (he keeps his distance, as one does who is thrown at)
          if (t % 6 < dt) p.debug.teleport(d.position.x + 9 * Math.sin(t), d.position.z + 9 * Math.cos(t));
          // (he hangs in nothing: a move, a reel or a beam that never ends)
          const busy = !F.T._bossFree() || d.move, a = d.brain?.act?.name ?? d.brain?.act?.key ?? d.move?.name ?? d.move;
          if (a) acts.add(String(a));
          still = busy ? still + dt : 0;
          most = Math.max(most, still);
          if (!finite(p.position.x, p.position.y, p.position.z, d.position.x, d.position.y, d.position.z)) out++;
        });
      }
      const s = F.sc.stats;
      ok(!F.errs.length && !out && F.peak < 3600, `${lv}: a fight of ${top} x 18 s, no error, all finite`, F.errs[0] ?? `${s.cuts} cut, ${s.returns + s.charged} back, ${s.carved} carved, ${F.peak} of heat, ${most.toFixed(1)} s without a pause at most, ${acts.size} moves`);
    }
  },

  // ---------------------------------------------------------------- off: the game as it was
  off() {
    const run = (on) => {
      const F = make('ring', on), L = [];
      F.g.dragon.debug.trigger('goldenRain');
      let t = 0;
      F.run(9, (dt) => {
        t += dt;
        const down = t % 0.6 < 0.05;
        if (down !== F.down) F.T._key('@attack', (F.down = down));
        const p = F.g.player.position, d = F.g.dragon.position;
        L.push(`${p.x.toFixed(4)} ${p.z.toFixed(4)} ${F.g.player.hp} ${d.x.toFixed(4)} ${d.z.toFixed(4)} ${F.g.dragon.hp}`);
      });
      return L;
    };
    const a = run(null), b = run(false), i = a.findIndex((s, k) => s !== b[k]);
    ok(i < 0, 'switched off, nine seconds of a fight are the same, step for step', i < 0 ? `${a.length} steps` : `step ${i}: ${a[i]} | ${b[i]}`);
  },
};

const names = pick[0] === 'all' ? Object.keys(S) : pick;
for (const name of names) {
  const [n, arg] = name.split(':');
  const t0 = Date.now();
  console.log(`\n${n.toUpperCase()}`);
  if (!S[n]) ok(false, `no scenario ${n}`);
  else await S[n](arg);
  console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
console.log(`\n${fails ? `${fails} FAILED of ${checks}` : `ALL PASSED (${checks} checks)`}`);
process.exit(fails ? 1 : 0);
