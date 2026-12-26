// A BLOW IS DRAWN ONCE, MEASURED (ADR-boss-anatomy, the piece `contact`; duelist/drawnClock.js): every move of the nine duelists
// played headless, with the freeze of a real hit, against a hero who is struck, guards, parries, dodges or is not there. Each
// frame both of a boss's bodies are read as they are drawn (drawnBody.js): the figure of the fight, the one before (A), and the drawn one (B). One
// run, one seed, the same frames: what is printed is A → B.
//
//   node scripts/bosses/contactMeter.mjs [level,level] [--moves=a,b] [--phases=first,last|1,2] [--heroes=hit,guard,parry,dodge,none|stagger]
//        [--look=a|contact] [--worst=6] [--json=file] [--trace] [--from= --to=] [--joints=foR,knR (their way in the trace)]
//        [--looks (in the trace: the clip's moments the clock looked at, and how far off him the striker is there)]
//
// What it says (m of the picture; a frame is 1/60 s of the player's time; the joints are measured in the world and off his root,
// the smaller of the two: a dash or a flit is no jump of his body):
//   blows  blows of his own body that were told: hit, blocked, parried (a thing he threw, a beam, a flurry's hits: apart)
//   back   the striker's point goes some of its way again, over 3 cm of it, from the strike's start (where it is furthest from the
//          place it lands at, in the last .4 s of the beat) to the end of its hold (the parry's own push back apart): how much
//          further than there it had been already, along its way. A heel that comes round in a wheel turns, and goes nothing twice
//   jump   a joint goes over 12 cm further in the frame of the blow than in the one before
//   early  the striker is over 6 cm in the hero in the strike before the blow is told (`wind`: in the wind-up of its last 0.2 s,
//          the move's own fault, not the clock's)
//   off    at the blow the striker is over 6 cm off what it struck (his body, his guard), or that much deeper in it than the bite;
//          a parry: his blade is over 6 cm off the limb that struck, from its elbow or knee to its end, once it has come to it (the
//          third frame of the freeze). Two blades: before the crossing pass (combat/duelContact.js, the browser's own) crosses them
//   far    … over 20 cm from the place the two met at (B: from where the hurt or the sparks are put: player.js _drawnMeet)
//   snap   a joint leaves its own way by over 14 cm in one frame, within 0.3 s of a blow or a clip change (the second difference)
//   pop    a joint goes over 12 cm further in one frame than in the one before AND the one after, wherever that is in the move: it is
//          put somewhere else (a fast blow is fast for more than a frame). In a blink's frame: in his own heading
//   run    frames in which the clip shown goes on by more than 2.05 frames, or back without a parry
//   late   blows 0.2 s after whose impact (or the end of the hold) the clip shown is still over 15 ms behind
//   look   (B) blows for which the drawn clock looked for the striker over 10 cm from where it was then drawn at that moment
//   bent   the arm or the leg that strikes is held on him less than 75 % out: of the longest it is from 0.1 s before the blow to 0.2 s
//          after it (a punch that is only straight once it is over)
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const only = args.find((a) => !a.startsWith('--'))?.split(',') ?? null;
const ROOT = path.resolve(opt.root ?? '.');
const print = (...a) => process.stdout.write(a.join(' ') + '\n');
const u = new URL('http://localhost:5173/');
globalThis.location = { href: u.href, search: '', hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (as it is) */ }
const said = new Set();
console.log = () => {};
console.warn = console.error = (...a) => { const s = a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 900); if (!said.has(s)) { said.add(s); if (said.size < 6) print('!!', s); } };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { setContactMode, ContactBody, CONTACT } = await imp('src/combat/contact.js');
const { closestOnSegments } = await imp('src/combat/clashFx.js');
const { DIM } = await imp('src/entities/player/heroDims.js');
const { LEVELS } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT), DT = 1 / 60, { THREE } = H, V = () => new THREE.Vector3();
const HEROES = (opt.heroes ?? 'hit,guard,parry,dodge,none').split(',');
const JOINTS = ['pelvis', 'chest', 'head', 'upR', 'elR', 'haR', 'upL', 'elL', 'haL', 'knR', 'foR', 'knL', 'foL'];
const BODY = JOINTS.length; // (the joints; then the striker's root and its end)
const TELL = new Set(['hit', 'blocked', 'parried']);

const COUNTS = ['back', 'jump', 'early', 'off', 'far', 'snap', 'pop', 'run', 'late', 'wind', 'look', 'bent'];
const zero = () => Object.fromEntries(COUNTS.map((k) => [k, 0]));
const BAR = { back: 0.03, jump: 0.12, early: 0.06, off: 0.06, far: 0.2, pop: 0.12, look: 0.1, bent: 0.75 };
/** A blow struck with his body (or the blade in his hand). */
const struck = (x) => !!x?.def && !x.def.cast && !x.def.projectile && !x.def.bolt && !x.def.selfHit && !x.def.sustain && !(x.def.release && !x.cut) && x.def.part !== 'feet';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const dist3 = (a, i, b, j) => Math.hypot(a[i * 3] - b[j * 3], a[i * 3 + 1] - b[j * 3 + 1], a[i * 3 + 2] - b[j * 3 + 2]);
const total = { A: zero(), B: zero(), blows: 0, frames: 0 }, worst = [], rows = [];
const v = V(), sa = V(), se = V(), kh = V(), kt = V(), ga = V(), gb = V(), h0 = V(), h1 = V(), p0 = V(), p1 = V();

/** The figure on the rig now: its joints and the striker of `beat`, drawn (the lean and all). */
function read(d, beat, out) {
  const r = d.rig, P = out.p;
  const at = (i, o, y = 0) => {
    v.set(0, y, 0).applyMatrix4(o.matrixWorld);
    P[i * 3] = v.x;
    P[i * 3 + 1] = v.y;
    P[i * 3 + 2] = v.z;
  };
  // (how long each arm and leg is, shoulder to hand and hip to ankle: the lean he is drawn with taken off, it stretches them by a third)
  const L = d.lean, un = (o, y, q) => (q.set(0, y, 0).applyMatrix4(o.matrixWorld), (q.x -= fin(L?.k) * fin(L?.dx) * q.y), (q.z -= fin(L?.k) * fin(L?.dz) * q.y), q);
  ['R', 'L'].forEach((k, i) => {
    out.out[i] = un(r.arms[k].upper, 0, p0).distanceTo(un(r.arms[k].fore, -0.27, p1));
    out.out[2 + i] = un(r.legs[k].thigh, 0, p0).distanceTo(un(r.legs[k].foot, 0, p1));
  });
  at(0, r.pelvis);
  at(1, r.chest);
  at(2, r.head);
  for (const [k, i, l] of [['R', 3, 9], ['L', 6, 11]]) {
    at(i, r.arms[k].upper);
    at(i + 1, r.arms[k].fore);
    at(i + 2, r.arms[k].fore, -0.27);
    at(l, r.legs[k].shin);
    at(l + 1, r.legs[k].foot);
  }
  if (beat && typeof d._strikePart === 'function') {
    // (bare hands: the limb of this blow. His own points are the limb he strikes with now, and as a move ends that is his right fist)
    const part = d._part;
    kh.copy(d._hilt);
    kt.copy(d._tip);
    d._part = beat.def.part === 'eyes' ? 'fistR' : beat.def.part ?? 'fistR';
    d._limbSeg(d._part, d._hilt, d._tip);
    out.kind = d.strikeSeg(beat, sa, se);
    d._part = part;
    d._hilt.copy(kh);
    d._tip.copy(kt);
  } else {
    out.kind = beat ? d.strikeSeg(beat, sa, se) : 'edge';
    if (!beat) sa.copy(d._hilt), se.copy(d._tip);
  }
  sa.toArray(P, BODY * 3);
  se.toArray(P, BODY * 3 + 3);
}
const frame = () => ({ p: new Float64Array((BODY + 2) * 3), kind: 'edge', shown: 0, gap: 9, body: 9, out: [0, 0, 0, 0] });
/** What the drawn clock looked at in this frame (its striker's end, in his root's frame), and where it is drawn (drawnClock.js). */
function looked(d, f) {
  const C = d.drawn.clock;
  if (!C) return;
  const W = C.seg.length / (C.ts.length), o = C.seg.length - W, r = d._reach;
  se.fromArray(f.B.p, BODY * 3 + 3);
  const by = C._along(se.y);
  if (r) (se.x -= by * fin(r.x)), (se.z -= by * fin(r.z));
  C._root(se, o);
  f.end = Array.from(C.seg.subarray(o, o + 3));
  if (!C.n || !C.beat) return;
  f.for = C.beat;
  f.from2 = C.from;
  f.seen = [];
  for (let i = 0; i < C.n; i++) if (!(C.fl[i] & 2)) f.seen.push([C.ts[i], C.seg[i * W + 3], C.seg[i * W + 4], C.seg[i * W + 5]]);
}
/** How far off the looks at each blow of a take were: [frame, m, moment, frame of the look] of its worst. */
function missed(fr) {
  const by = new Map();
  fr.forEach((f, i) => {
    if (f.for) for (const l of f.seen) {
      const M = by.get(f.for) ?? new Map(), k = l[0].toFixed(4);
      if (!M.has(k)) M.set(k, [l, i]);
      by.set(f.for, M);
    }
  });
  const out = [];
  for (const [x, M] of by) {
    let at = -1, most = 0, when = 0, from = 0;
    const n = fr.findLastIndex((f) => f.for === x), a = fr[n].from2, b = fr[n].want;
    if (!Number.isFinite(b)) continue;
    for (const [l, i] of M.values()) {
      if (l[0] < a - 0.001 || l[0] > b + 0.001) continue;
      for (let j = i + 1; j < fr.length && fr[j].beat === x; j++) {
        const p = fr[j - 1], q = fr[j];
        if (p.clip !== q.clip || !p.end || !q.end || !(p.B.shown <= l[0] && l[0] <= q.B.shown) || p.off || q.off) continue;
        // (the nearer frame's; a fast strike does not go evenly between the two: what it goes in that share of a frame is no fault)
        const u = q.B.shown > p.B.shown ? (l[0] - p.B.shown) / (q.B.shown - p.B.shown) : 1, z = u > 0.5 ? q : p, w = 2 * Math.min(u, 1 - u);
        const d = Math.hypot(...[0, 1, 2].map((e) => z.end[e] - l[e + 1])) - w * Math.hypot(...[0, 1, 2].map((e) => q.end[e] - p.end[e]));
        if (d > most) (most = d), (at = j), (when = l[0]), (from = i);
        break;
      }
    }
    if (at >= 0) out.push([at, most, when, from, x]);
  }
  return out;
}
/** Where on its clip's own clock the strike of `beat` starts: the cock is over (realise.js). */
const strikeAt = (beat, act, clipT) => clipT + beat.impact - act.t - (1 - (beat.def.cock ?? 0.8)) * beat.W;

function play(level) {
  setContactMode('b');
  setLook('anatomy', opt.look ?? 'a');
  const G = H.build(level, { bossSeed: Number(opt.seed ?? 1) }), { game, input } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return null;
  const tick = G.tick, upd = d.update.bind(d);
  d.update = (dt) => { upd(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  const K = d.kit, body = new ContactBody(THREE);
  let told = null, met = false, slack = 0, placed = false;
  const meet = V(), place = V(); // (where the fight's two met, and where the hurt or the sparks were put)
  for (const k of ['hurt', 'block']) {
    const was = p.fx[k].bind(p.fx);
    p.fx[k] = (x, y, z, ...a) => (place.set(x, y, z), (placed = true), was(x, y, z, ...a));
  }
  const hitPlayer = d.hitPlayer.bind(d);
  d.hitPlayer = (o) => {
    met = false;
    const r = hitPlayer(o);
    told = { r, beat: o?.beat ?? null, met };
    return r;
  };
  const strikeMet = p._strikeMet, meetBlade = p._meetBlade;
  p._strikeMet = function (att, heavy, guard, out) {
    const ok = strikeMet.call(this, att, heavy, guard, out);
    if (ok && d.brain.pin.pin) meet.copy(out), (met = true), (slack = guard && !this._cOnBlade ? CONTACT.guard.shell : 0); // (stopped before his body)
    return ok;
  };
  p._meetBlade = function (...a) {
    const M = meetBlade.apply(this, a);
    if (M.met) meet.copy(this._v), (met = true), (slack = 0);
    return M;
  };
  p.debug.god = true;
  p.debug.noRiposte = true;
  if (p.rig.skins) p.rig.skins.length = 0; // (the hero's cloth: a third of the run, read by nothing here)

  /** The striker of figure F off the hero: his body, or (guard) his blade and the shell before his body. */
  const gapOf = (F, guard) => {
    const r = F.kind === 'edge' ? CONTACT.edge : F.kind === 'fist' ? CONTACT.fist : CONTACT.foot;
    ga.fromArray(F.p, BODY * 3);
    gb.fromArray(F.p, BODY * 3 + 3);
    F.body = body.gap(ga, gb, r, null, F.kind === 'edge' && !guard ? CONTACT.bite : 0);
    F.gap = guard ? Math.min(closestOnSegments(ga, gb, h0, h1, p0, p1) - r - CONTACT.edge, F.body - CONTACT.guard.shell) : F.body;
  };
  /** … and off the place the two met at. */
  const farOf = (F, at) => {
    const r = F.kind === 'edge' ? CONTACT.edge : F.kind === 'fist' ? CONTACT.fist : CONTACT.foot;
    ga.fromArray(F.p, BODY * 3);
    gb.fromArray(F.p, BODY * 3 + 3);
    return closestOnSegments(at, at, ga, gb, p0, p1) - r - slack; // (the point first: the other way round it reads the blade's own end)
  };
  /** The hero's blade off the limb that strikes, from its elbow or knee on (a blade: all of it). */
  const limbOf = (F) => {
    const r = F.kind === 'edge' ? CONTACT.edge : F.kind === 'fist' ? CONTACT.fist : CONTACT.foot;
    ga.fromArray(F.p, BODY * 3);
    gb.fromArray(F.p, BODY * 3 + 3);
    let g = closestOnSegments(ga, gb, h0, h1, p0, p1);
    if (F.kind !== 'edge') {
      const end = (n) => Math.min(dist3(F.p, n, F.p, BODY), dist3(F.p, n, F.p, BODY + 1)), [R, L] = F.kind === 'fist' ? [5, 8] : [10, 12];
      ga.fromArray(F.p, ((end(R) <= end(L) ? R : L) - 1) * 3);
      g = Math.min(g, closestOnSegments(ga, gb, h0, h1, p0, p1));
    }
    return g - r - CONTACT.edge;
  };
  /** How deep the striker went into him on its way from the last frame to this one (m; 0: never in). */
  const through = (a, b) => {
    let least = Infinity;
    const r = b.kind === 'edge' ? CONTACT.edge : b.kind === 'fist' ? CONTACT.fist : CONTACT.foot;
    for (let k = 1; k <= 4; k++) {
      for (let e = 0; e < 2; e++) {
        const o = (BODY + e) * 3, q = e ? gb : ga, s = k / 4;
        q.set(a.p[o] + (b.p[o] - a.p[o]) * s, a.p[o + 1] + (b.p[o + 1] - a.p[o + 1]) * s, a.p[o + 2] + (b.p[o + 2] - a.p[o + 2]) * s);
      }
      least = Math.min(least, body.gap(ga, gb, r));
    }
    return Math.max(0, -least);
  };

  let fr = null, label = '';
  const step = (drive) => {
    p.hp = p.maxHp;
    p.guard = p.maxGuard;
    d.hp = d.maxHp;
    d.posture = 0;
    game.mouseGround.set(d.position.x, 0, d.position.z);
    drive?.();
    const act = d.brain.act, clip = d.brain.clip;
    told = null;
    placed = false;
    G.tick(DT);
    if (!fr || !d.drawn?.on) return;
    const a = d.brain.act, b = d.brain;
    // (the blow this frame belongs to: the one that strikes, else the next)
    const beat = told?.beat ?? a?.striking ?? a?.beats.find((x) => !x.done && !x.feint && x.def.zone) ?? fr.at(-1)?.beat ?? null;
    const f = { A: frame(), B: frame(), told: told && struck(told.beat ?? a?.striking) ? told.r : '', beat, i: beat ? beat.index : -1, t: a?.t ?? -1, clip: b.clip, clipT: b.clipT, dt: game.dt, cut: clip !== b.clip || act !== a, pin: b.pin.pin ? b.pin.rel < 0 ? 1 : 2 : 0, tc: b.pin.tc, want: d.drawn.clock?.tc ?? NaN, turned: d.drawn.clock?.turned?.t ?? NaN, aside: d.drawn.clock?.aside ?? 0, off: b.back.off, mode: d.mode, impact: beat && a ? beat.impact : -1, from: beat && a ? strikeAt(beat, a, b.clipT) : NaN, x: d.position.x, y: d.position.y, z: d.position.z, yaw: d.yaw };
    body.fromRig(p.rig, p.drawScale || 1);
    const s = p.rig.blade ?? p.rig.sword, guard = told ? told.r !== 'hit' : p.blocking;
    h0.set(0, 0, DIM.bladeBase).applyMatrix4(s.matrixWorld);
    h1.set(0, 0, DIM.drawnTip).applyMatrix4(s.matrixWorld);
    f.B.shown = d.drawn.shown;
    read(d, beat, f.B);
    d.drawn.off();
    f.A.shown = d.pilot.animT;
    read(d, beat, f.A);
    d.drawn.wear();
    const q = fr.at(-1);
    for (const k of ['A', 'B']) {
      f[k].in = q ? through(q[k], f[k]) : 0;
      gapOf(f[k], guard);
      f[k].limb = limbOf(f[k]);
      f[k].far = told?.met ? farOf(f[k], k === 'B' && placed ? place : meet) : 0;
      // (off what it struck; the bite is no depth: gapOf counts from it for an edge on his body)
      const g = f[k].gap, bite = guard ? CONTACT.guard.bite : f[k].kind === 'edge' ? CONTACT.bite : CONTACT.fistBite;
      f[k].off = told?.met ? Math.max(g, -g - bite) : 0;
    }
    looked(d, f);
    const C = opt.looks ? d.drawn.clock : null;
    if (C?.n && Number.isFinite(C.tc)) f.looks = `I ${C.I.toFixed(3)} from ${C.from.toFixed(3)}: ` + Array.from({ length: C.n }, (_, i) => `${C.ts[i].toFixed(3)}:${C.gs[i].toFixed(2)}${C.fl[i] & 2 ? '*' : ''}`).join(' ');
    fr.push(f);
  };
  const run = (n, drive, until) => {
    for (let i = 0; i < n; i++) {
      if (until?.()) return;
      step(drive);
    }
  };
  const rest = () => {
    input.up(0);
    input.up(1);
    for (const k of [...input.keys]) input.release(k);
    input.axis = { x: 0, y: 0 };
  };

  run(12);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  run(40);
  G.allowHitstop = true;

  const names = K.MOVE_NAMES.filter((n) => !opt.moves || opt.moves.split(',').includes(n));
  const nPh = Math.max(1, K.maxPhase ?? 3), want = (opt.phases ?? 'first,last').split(',').map((x) => (x === 'first' ? 1 : x === 'last' ? nPh : Number(x)));
  const sum = { A: zero(), B: zero(), blows: 0, frames: 0 };
  for (let ph = 1; ph <= nPh; ph++) {
    if (ph > 1) {
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      run(50);
    }
    if (!want.includes(ph)) continue;
    for (const name of names) {
      const def = K.MOVES[name], w = Array.isArray(def.weight) ? def.weight[ph - 1] ?? 0 : def.weight ?? 0;
      if (def.transition || def.terrain || ph < (def.phase ?? 1) || !(def.counter || def.manual || w > 0)) continue;
      const band = def.band ?? [0, 4], far = Math.max(2, Math.min(6, (band[0] + Math.min(band[1], 8)) / 2));
      for (const hero of HEROES) {
        const dist = hero === 'none' ? 14 : far;
        fr = null;
        rest();
        for (let i = 0; i < 90 && (d.mode !== 'foot' || i < 14); i++) {
          d.position.x = d.position.z = 0;
          d.yaw = Math.PI;
          p.debug.teleport(0, -dist);
          step();
        }
        if (!d.debug.trigger(name)) continue;
        const A = d.brain.act, done = new Set();
        label = `${name} P${ph} ${hero}`;
        fr = [];
        const drive = () => {
          if (hero === 'none') p.debug.teleport(0, -14);
          if (hero === 'guard' && !input.buttons[1]) input.press(1);
          const a = d.brain.act;
          // (his blow is cut by a stagger, in the middle of its strike)
          if (hero === 'stagger' && a === A && a.beats.some((x) => !x.feint && x.def.zone && x.impact > a.t && x.impact - a.t < 0.05)) return void d.brain.startReact('stagger');
          if (a !== A || (hero !== 'parry' && hero !== 'dodge')) return;
          const b = a.beats.find((x) => !x.feint && x.impact > a.t && !done.has(x) && x.def.zone);
          if (!b || b.impact - a.t > (hero === 'parry' ? 0.1 : 0.28)) return;
          done.add(b);
          if (hero === 'parry') input.click(1);
          else {
            input.axis = { x: done.size & 1 ? 1 : -1, y: 0 };
            input.tap('Space');
          }
        };
        run(600, drive, () => d.brain.act !== A);
        rest();
        run(24);
        score(level, name, ph, hero, fr, sum);
        if (opt.trace) trace(label, fr);
        fr = null;
      }
    }
  }
  return sum;
}

/** How far number `e` .. goes in his own heading, from frame q (its numbers b) to frame f (a). */
function his(f, a, q, b, e) {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw), k = Math.cos(q.yaw), l = Math.sin(q.yaw), x = a[e] - f.x, z = a[e + 2] - f.z, u = b[e] - q.x, w = b[e + 2] - q.z;
  return Math.hypot(x * c - z * s - u * k + w * l, a[e + 1] - f.y - b[e + 1] + q.y, x * s + z * c - u * l - w * k);
}
/** What the move does in the frame of a pop. */
const leapt = (f, q) => Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z) > 0.5;
const why = (f, q) => (f.told && TELL.has(f.told) ? 'blow' : f.cut ? 'cut' : leapt(f, q) ? 'flit' : q.pin === 1 && f.pin !== 1 ? 'let go' : q.pin && !f.pin ? 'after' : q.off && !f.off ? 'thrown' : f.clipT - q.clipT > DT * 1.5 ? 'skip' : Math.abs(Math.atan2(Math.sin(f.yaw - q.yaw), Math.cos(f.yaw - q.yaw))) > 0.35 ? 'turn' : f.mode !== 'act' ? 'foot' : 'clip');

/** What the frames of one take say of each figure. */
/** One place more of a point's way `w` (its corners, `n` of them, and how far along each is): how much of the last `TWICE` m of that
 *  way it goes again there (m), less what it is off it, and a quarter more. It is put down as a corner only when it is none. */
const ZERO = { x: 0, y: 0, z: 0 }, WAY = [0, 1].map(() => ({ n: 0, p: [], at: [] })), TWICE = 0.8;
function again(w, p) {
  let twice = 0;
  for (let m = 0, all = w.n ? w.at[w.n - 1] : 0; m + 1 < w.n; m++) {
    const a = w.p[m], b = w.p[m + 1], l = w.at[m + 1] - w.at[m];
    for (let u = 0; u < 1; u += Math.min(1, 0.01 / Math.max(1e-6, l))) {
      const by = all - w.at[m] - u * l;
      if (by <= TWICE) twice = Math.max(twice, by - 1.25 * Math.hypot(p[0] - a[0] - u * (b[0] - a[0]), p[1] - a[1] - u * (b[1] - a[1]), p[2] - a[2] - u * (b[2] - a[2])));
    }
  }
  if (twice > 0.002) return twice;
  w.at[w.n] = w.n ? w.at[w.n - 1] + Math.hypot(p[0] - w.p[w.n - 1][0], p[1] - w.p[w.n - 1][1], p[2] - w.p[w.n - 1][2]) : 0;
  w.p[w.n++] = p;
  return 0;
}

function score(level, name, ph, hero, fr, sum) {
  const S = { A: zero(), B: zero() }, mark = (k, what, val, i) => {
    S[k][what]++;
    worst.push({ level, name, ph, hero, k, what, val, i: fr[i].i, t: fr[i].t, f: i, r: fr[i].told });
  };
  let blows = 0;
  const near = new Uint8Array(fr.length); // (frames within 0.3 s of a blow or a clip change)
  fr.forEach((f, i) => {
    if (TELL.has(f.told) || f.cut) for (let k = Math.max(0, i - 18); k <= Math.min(fr.length - 1, i + 18); k++) near[k] = 1;
  });
  for (let i = 2; i < fr.length; i++) {
    const f = fr[i], q = fr[i - 1], o = fr[i - 2], hit = TELL.has(f.told);
    // (his root's own way in the two frames)
    const rx = f.x - q.x, ry = f.y - q.y, rz = f.z - q.z, sx = q.x - o.x, sy = q.y - o.y, sz = q.z - o.z;
    if (hit) blows++;
    for (const k of ['A', 'B']) {
      const F = f[k], Q = q[k], O = o[k], a = F.p, b = Q.p, c = O.p;
      if (hit) {
        let j = 0, jn = 0;
        for (let n = 0; n < BODY; n++) {
          const e = n * 3, w = dist3(a, n, b, n) - dist3(b, n, c, n);
          const own = Math.hypot(a[e] - b[e] - rx, a[e + 1] - b[e + 1] - ry, a[e + 2] - b[e + 2] - rz) - Math.hypot(b[e] - c[e] - sx, b[e + 1] - c[e + 1] - sy, b[e + 2] - c[e + 2] - sz);
          const l = Math.min(w, own);
          if (l > j) (j = l), (jn = n);
        }
        // (`x1.0`: how far the clip shown goes on in that frame, in frames: a strike that speeds up by itself, or one that was hurried)
        if (j > BAR.jump) mark(k, 'jump', j, i), (worst.at(-1).j = `${JOINTS[jn]}${f.clip === q.clip ? ` x${((F.shown - Q.shown) / DT).toFixed(1)}` : ''}`);
        // (a parry: his guard is still on its way to the blade in this frame, parryMove.js)
        let on3 = i;
        while (f.told === 'parried' && on3 < i + 3 && fr[on3 + 1]?.dt < DT * 0.5) on3++;
        const off = f.told === 'parried' ? fr[on3][k].limb : F.off;
        if (off > BAR.off) mark(k, 'off', off, i);
        if (F.far > BAR.far) mark(k, 'far', F.far, i);
        // back along its own way from the strike's start on, and in him too soon
        let back = 0, deep = 0, wind = 0, end = i, on = false;
        WAY[0].n = WAY[1].n = 0;
        while (end + 1 < fr.length && fr[end + 1].pin === 1 && fr[end + 1].clip === f.clip) end++;
        let top = i, most = 0;
        for (let n = i - 1; n >= Math.max(0, i - 24) && fr[n].beat === f.beat; n--) {
          const X = fr[n][k].p, e = (BODY + 1) * 3, l = Math.hypot(X[e] - fr[n].x - a[e] + f.x, X[e + 1] - fr[n].y - a[e + 1] + f.y, X[e + 2] - fr[n].z - a[e + 2] + f.z);
          if (l > most) (most = l), (top = n);
        }
        for (let n = Math.max(1, i - 24); n <= end; n++) {
          if (fr[n].beat !== f.beat || fr[n - 1].beat !== f.beat) continue;
          if (n < i && !on && !(fr[n][k].shown >= fr[n].from)) {
            if (n >= i - 12) wind = Math.max(wind, fr[n][k].in);
            continue;
          }
          if (n < i) deep = Math.max(deep, fr[n][k].in);
          if (!on) {
            on = true;
            continue;
          }
          if (n <= top) continue;
          // (in the world, and off his root: the smaller. A dash that ends, a flit, is no step back of the blade's)
          const e = (BODY + 1) * 3, twice = [0, 1].map((r) => {
            const at = (m) => { const X = fr[m][k].p, g = r ? fr[m] : ZERO; return [X[e] - g.x, X[e + 1] - g.y, X[e + 2] - g.z]; };
            if (!WAY[r].n) again(WAY[r], at(n - 1));
            return again(WAY[r], at(n));
          });
          back = Math.max(back, Math.min(...twice));
        }
        if (f.told !== 'parried' && back > BAR.back) mark(k, 'back', back, i);
        if (deep > BAR.early) mark(k, 'early', deep, i);
        if (wind > BAR.early) mark(k, 'wind', wind, i);
        // how far out the limb is that he is held on (in the freeze the striker read is the next blow's already: by its name)
        const part = String(f.beat?.def.part ?? 'fistR'), limb = F.kind === 'foot' ? (/^(foot|heel|shin|calf)/i.test(part) ? 2 : -1) : F.kind === 'fist' && /^(fist|palm|hand)/i.test(part) ? 0 : -1;
        if (f.told !== 'parried' && limb >= 0) {
          const both = /^palms/i.test(part), l = limb + (/L$/.test(part) ? 1 : 0), out = (n) => (both ? Math.max(fr[n][k].out[0], fr[n][k].out[1]) : fr[n][k].out[l]);
          let full = 0;
          for (let n = Math.max(0, i - 6), T = 0; n < fr.length && T < 0.2 && (n < i || fr[n].clip === f.clip); n++) (full = Math.max(full, out(n))), (T += n > i ? fr[n].dt : 0);
          if (out(end) < BAR.bent * full) mark(k, 'bent', out(end) / full, i);
        }
        // home in time
        let n = end, T = 0;
        while (n + 1 < fr.length && T < 0.2 && fr[n + 1].clip === f.clip) T += fr[++n].dt;
        const lag = fr[n].clipT - fr[n][k].shown;
        if (T >= 0.2 && fr[n].clip === f.clip && !TELL.has(fr[n].told) && !(fr[n].impact > fr[n].t && fr[n].impact - fr[n].t < 0.35) && lag > 0.015) mark(k, 'late', lag, n);
      }
      if (near[i]) {
        let s = 0, at = 0;
        for (let n = 0; n < BODY; n++) {
          const e = n * 3, x = a[e] - 2 * b[e] + c[e], y = a[e + 1] - 2 * b[e + 1] + c[e + 1], z = a[e + 2] - 2 * b[e + 2] + c[e + 2];
          const l = Math.min(Math.hypot(x, y, z), Math.hypot(x - rx + sx, y - ry + sy, z - rz + sz));
          if (l > s) (s = l), (at = n);
        }
        if (s > 0.14) mark(k, 'snap', s, i), (worst.at(-1).j = JOINTS[at]);
      }
      if (i + 1 < fr.length) {
        // (each in the world and off his root, the smaller: as `jump`)
        const z = fr[i + 1], Z = z[k].p, tx = z.x - f.x, ty = z.y - f.y, tz = z.z - f.z;
        let s = 0, at = 0;
        for (let n = 0; n < BODY; n++) {
          const e = n * 3, w = dist3(a, n, b, n) - Math.max(dist3(b, n, c, n), dist3(Z, n, a, n));
          if (w <= s) continue;
          const own = Math.hypot(a[e] - b[e] - rx, a[e + 1] - b[e + 1] - ry, a[e + 2] - b[e + 2] - rz) - Math.max(Math.hypot(b[e] - c[e] - sx, b[e + 1] - c[e + 1] - sy, b[e + 2] - c[e + 2] - sz), Math.hypot(Z[e] - a[e] - tx, Z[e + 1] - a[e + 1] - ty, Z[e + 2] - a[e + 2] - tz));
          let l = Math.min(w, own);
          // (a blink puts him somewhere else and turns him: is the pose he comes out in the one he went in with? In his own heading)
          if (l > s && leapt(f, q)) l = Math.min(l, his(f, a, q, b, e) - Math.max(his(q, b, o, c, e), his(z, Z, f, a, e)));
          if (l > s) (s = l), (at = n);
        }
        if (s > BAR.pop) mark(k, 'pop', s, i), (worst.at(-1).j = JOINTS[at]), (worst.at(-1).why = why(f, q));
      }
      const ds = F.shown - Q.shown;
      if (f.clip === q.clip && f.mode === 'act' && !f.off && !q.off && (ds > DT * 2.05 + 1e-3 || ds < -1e-3)) mark(k, 'run', ds / DT, i);
    }
  }
  for (const [i, m, t, n] of missed(fr)) if (m > BAR.look) mark('B', 'look', m, i), (worst.at(-1).j = `${fr[i].B.kind} at ${t.toFixed(3)} from f${n}`);
  for (const T of [sum, total]) {
    for (const k of ['A', 'B']) for (const c of COUNTS) T[k][c] += S[k][c];
    T.blows += blows;
    T.frames += fr.length;
  }
  rows.push({ level, name, ph, hero, blows, A: S.A, B: S.B });
}

function trace(label, fr) {
  print(`\n${label}`);
  print('  f   act.t  clipT | A shown   gap   in  hand  head   tip | B shown   gap   in  hand  head   tip | root m, deg');
  const js = (opt.joints ?? '').split(',').filter(Boolean).map((n) => JOINTS.indexOf(n));
  const lo = Number(opt.from ?? 0), hi = Number(opt.to ?? 1e9), n2 = (x, w = 6, k = 2) => x.toFixed(k).padStart(w);
  fr.forEach((f, i) => {
    if (i < lo || i > hi) return;
    const q = fr[Math.max(0, i - 1)], side = (k) => {
      const X = f[k], Y = q[k], hand = Math.max(dist3(X.p, 5, Y.p, 5), dist3(X.p, 8, Y.p, 8));
      return `${n2(X.shown, 7, 3)} ${n2(X.gap)} ${n2(X.in, 5)} ${n2(hand, 5)} ${n2(dist3(X.p, 2, Y.p, 2), 5)} ${n2(dist3(X.p, BODY + 1, Y.p, BODY + 1), 5)}`;
    };
    print(`${String(i).padStart(4)} ${n2(f.t, 7, 3)} ${n2(f.clipT, 6, 3)} | ${side('A')} | ${side('B')} | ${n2(Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z), 4)} ${n2((Math.atan2(Math.sin(f.yaw - q.yaw), Math.cos(f.yaw - q.yaw)) * 180) / Math.PI, 5, 1)} | ${f.i} ${f.B.kind}${Number.isFinite(f.want) ? ` to ${f.want.toFixed(3)}${f.aside ? ` aside ${((f.aside * 180) / Math.PI).toFixed(0)}` : ''}` : ''}${f.told === 'parried' ? ` turned at ${f.turned.toFixed(3)}` : ''}${f.pin ? (f.pin === 1 ? ` held ${f.tc.toFixed(3)}` : ' follow') : ''}${f.off ? ` back ${f.off.toFixed(3)}` : ''}${f.dt < DT * 0.5 ? ' freeze' : ''}${f.cut ? ' CUT' : ''} ${f.told.toUpperCase()}${js.map((n) => ` | ${JOINTS[n]} ${['A', 'B'].map((k) => `${n2(dist3(f[k].p, n, q[k].p, n), 4)}@${n2(f[k].p[n * 3], 5)},${n2(f[k].p[n * 3 + 1], 4)},${n2(f[k].p[n * 3 + 2], 5)}`).join(' ')}`).join('')}${f.looks ? ` || ${f.looks}` : ''}`);
  });
}

print(`(${opt.look ?? 'a'}) level      blows  ` + COUNTS.map((c) => c.padStart(12)).join(''));
for (const L of LEVELS.map((x) => x.id)) {
  if (only && !only.includes(L)) continue;
  const t0 = performance.now(), r = play(L);
  if (!r) continue;
  print(`    ${L.padEnd(10)} ${String(r.blows).padStart(5)}  ` + COUNTS.map((c) => `${r.A[c]}→${r.B[c]}`.padStart(12)).join('') + `   ${r.frames} fr, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}
print(`    ${'all'.padEnd(10)} ${String(total.blows).padStart(5)}  ` + COUNTS.map((c) => `${total.A[c]}→${total.B[c]}`.padStart(12)).join(''));
{
  const by = {};
  for (const w of worst) if (w.what === 'pop') (by[w.why] ??= { A: 0, B: 0, a: 0, b: 0 }), by[w.why][w.k]++, (by[w.why][w.k === 'A' ? 'a' : 'b'] += w.val);
  print('  pop by what happens in that frame (frames, metres): ' + Object.entries(by).sort((x, y) => y[1].A - x[1].A).map(([k, x]) => `${k} ${x.A}→${x.B} (${x.a.toFixed(1)}→${x.b.toFixed(1)})`).join(' · '));
}
const n = Number(opt.worst ?? 0);
if (n) {
  for (const k of (opt.of ?? 'B').split(',')) {
    for (const c of COUNTS) {
      const L = worst.filter((w) => w.k === k && w.what === c).sort((a, b) => Math.abs(b.val) - Math.abs(a.val)).slice(0, n);
      if (L.length) print(`  ${k} ${c.padEnd(5)} ` + L.map((w) => `${w.level} ${w.name} P${w.ph} ${w.hero}#${w.i} t${w.t.toFixed(2)} f${w.f}: ${w.val.toFixed(2)}${w.j ? ` ${w.j}` : ''}${w.why ? ` (${w.why})` : ''}`).join(' · '));
    }
  }
}
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ total, rows, worst }));
process.exit(0);
