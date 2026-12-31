// HIPS BEFORE CHEST BEFORE ARMS, MEASURED (ADR-boss-anatomy; src/entities/enemies/duelist/trunk.js): the same moves of the same
// seed played headless twice, once with the drawn body as it is without the piece (`--base`) and once with it (`--look`). The
// fight is the same frame for frame, so frame i of one is frame i of the other: what is printed is without → with.
//
//   node scripts/bosses/trunk.mjs [level,level] [--moves=a,b] [--phases=1,2|all] [--look=a] [--base=<a without trunk>]
//                                 [--only=home,hit,lead,hold,spin,round,leap,pop] [--list=n] [--curve=move,P,t0,t1] [--why|--turns|--feet]
//                                 [--set=home.chest=-0.08,lead.hip=0.06]   (trunk.js's own numbers, to try others)
//                                 [--behind]   (every move begun with the hero just gone round behind him)
//                                 [--leaps]    (the moves that leave the floor alone)
//
//   hit    m between where the striking point (hand, blade, foot) is at a contact with the piece and without it; how far each is from
//          where the clip has it at the moment that is shown (drawnClock.js finds that on the body it draws: a frame of a fast blow is .3 m)
//   lead   the way into the cock and out of it into the blow: how long before the hand the hips and the chest are half way (s)
//   home   the way home after a move's last blow: when the hips, the chest (his shoulders' line: a trunk that leans behind its hips
//          is seen there), the hand that struck and the free one have 90 % of it behind them, or are within 3 cm of it (s after the
//          recovery begins), and how many ways go in that order, two frames (.033 s) apart, one, or none behind the next
//   hold   poses the clip holds still for over .3 s: how far the chest goes meanwhile (cm), the longest nothing of him moves (s)
//   spin   turns right round: the hips against the chest while they speed up and while they brake (deg), the head off the chest
//          at most and off the hero in the middle (deg)
//   round  a hero suddenly behind him, on the spot and in his footwork: when head, chest and hips have a tenth, half and nine tenths of
//          the turn behind them (s), how far the hips are behind the root, off the chest, the head off the chest (deg)
//   leap   m he goes down before his feet leave, up as they push off, and gives as he lands
//   pop    an elbow, a hand, a knee or a foot that is gone and back again, or goes in one frame what the frames beside it do not
//          (meter.mjs's own count), and which of them are the piece's: without it that limb goes less than 0.6 as far there
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const only = args.find((a) => !a.startsWith('--'))?.split(',') ?? null, kinds = opt.only?.split(',') ?? null;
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
const { setContactMode } = await imp('src/combat/contact.js');
const { LEVELS } = await imp('src/levels/index.js');
const { BODY } = await imp('src/entities/enemies/duelist/bossBodyTuning.js');
if (opt.set) {
  const { TRUNK } = await imp('src/entities/enemies/duelist/trunk.js');
  for (const x of opt.set.split(',')) {
    const [k, v] = x.split('='), way = k.split('.'), last = way.pop();
    way.reduce((o, q) => o[q], TRUNK)[last] = Number(v);
  }
}
const H = await makeHarness(ROOT), DT = 1 / 60;
const REST = 'walk,stand,poses,contact,arms,legs,feet,react,cloth', LOOK = opt.look ?? 'a', BASE = opt.base ?? (LOOK === 'trunk' ? 'twin' : REST);

// ---- a skeleton out of the joints' own numbers (no scene graph), as meter.mjs
const rot = (q, x, y, z) => {
  const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
};
const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), deg = (a) => (a * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const at = (P, o) => {
  const p = o.position, q = o.quaternion, v = rot(P.q, p.x, p.y, p.z);
  return { p: [P.p[0] + v[0], P.p[1] + v[1], P.p[2] + v[2]], q: mul(P.q, [q.x, q.y, q.z, q.w]) };
};
const head = (q) => { const f = rot(q, 0, 0, 1); return Math.atan2(f[0], f[2]); };
/** The body on the rig, in his own space (his root's), model metres. */
function body(r, tip) {
  const o = { b: at({ p: [0, 0, 0], q: [0, 0, 0, 1] }, r.body) };
  o.hip = at(o.b, r.pelvis);
  const S = at(o.hip, r.spine);
  o.chest = at(S, r.chest);
  o.neck = at(o.chest, { position: { x: 0, y: 0.215, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } }); // (the shoulders' line)
  o.head = at(o.chest, r.head);
  o.sword = at(o.b, r.sword);
  const t = rot(o.sword.q, 0, 0, tip);
  o.tip = { p: o.sword.p.map((v, i) => v + t[i]) };
  for (const s of ['R', 'L']) {
    const F = at(at(o.chest, r.arms[s].upper), r.arms[s].fore), h = rot(F.q, 0, -0.27, 0), K = at(at(o.hip, r.legs[s].thigh), r.legs[s].shin);
    o['h' + s] = { p: F.p.map((v, i) => v + h[i]) };
    o['f' + s] = at(K, r.legs[s].foot);
    o['e' + s] = F;
    o['k' + s] = K;
  }
  return o;
}

/** Every take of one level under one look: [{ name, ph, beats, rec, end, F: [frame] }]. */
function play(level, look, moves) {
  setContactMode('b');
  setLook('anatomy', look);
  const G = H.build(level, { bossSeed: Number(opt.seed ?? 1) }), { game } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return null;
  const tick = G.tick, upd = d.update.bind(d);
  d.update = (dt) => { upd(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  const K = d.kit, takes = [];
  let T = null;
  const step = (each) => {
    each?.();
    p.hp = p.maxHp;
    G.tick(DT);
    if (!T || !d.drawn?.on) return;
    const o = body(d.rig, d.bossBody ? Math.max(0, Math.min(1.1, (K.blade?.tip ?? 0) || 0)) : 0), act = d.brain.act, x = p.position.x - d.position.x, z = p.position.z - d.position.z;
    const f = {
      t: act?.t ?? -1, ct: d.brain.clipT, shown: d.drawn.shown, mode: d.mode, y: d.drawn.rise?.was ?? d.position.y, yaw: d.object3d.rotation.y, hero: Math.atan2(x, z), still: false,
      hip: o.hip.p, chest: o.chest.p, neck: o.neck.p, head: o.head.p, hR: o.hR.p, hL: o.hL.p, fR: o.fR.p, fL: o.fL.p, eR: o.eR.p, eL: o.eL.p, kR: o.kR.p, kL: o.kL.p, tip: o.tip.p, x: d.position.x, z: d.position.z, size: d.drawScale || 1,
      yh: head(o.hip.q), yc: head(o.chest.q), yk: head(o.head.q), up: Math.min(rot(o.chest.q, 0, 1, 0)[1], rot(o.hip.q, 0, 1, 0)[1]),
    };
    f.act = act;
    f.reach = d.hitReact.reach?.slice() ?? [0, 0, 0]; // (how far the contact pass carries him onto the hero)
    if (opt.why) f.why = why(d);
    T.F.push(f);
  };
  const run = (n, each) => { for (let i = 0; i < n; i++) step(each); };
  run(12);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  run(40);
  const home = (dst, n) => {
    T = null;
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    run(n, () => { p.debug.teleport(0, -dst); });
  };
  const names = kinds?.length === 1 && kinds[0] === 'round' ? [] : K.MOVE_NAMES.filter((n) => !moves || moves.includes(n)), nPh = Math.max(1, K.maxPhase ?? 3);
  const phases = opt.phases && opt.phases !== 'all' ? opt.phases.split(',').map(Number) : null, seen = new Set();
  for (let ph = 1; ph <= nPh; ph++) {
    if (ph > 1) {
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      T = null;
      run(50);
    }
    if (phases && !phases.includes(ph)) continue;
    for (const name of names) {
      const def = K.MOVES[name], w = Array.isArray(def.weight) ? def.weight[ph - 1] ?? 0 : def.weight ?? 0;
      if (def.transition || def.terrain || ph < (def.phase ?? 1) || !(def.counter || def.manual || w > 0)) continue;
      if (!phases && opt.phases !== 'all' && seen.has(name)) continue;
      if (opt.leaps && !def.beats.some((x) => (Array.isArray(x.pick) ? x.pick : [x]).some((b) => b.leap || b.spring || b.lift?.length || b.go?.[2] > 0.1))) continue;
      seen.add(name);
      const band = def.band ?? [0, 4], dst = Math.max(2, Math.min(6, (band[0] + Math.min(band[1], 8)) / 2));
      home(dst, 24);
      if (opt.behind) p.debug.teleport(0.2, Math.min(dst, 3)); // (he has just gone round him)
      if (!d.debug.trigger(name)) continue;
      const A = d.brain.act;
      T = { level, name, ph, act: A, kit: K.id, rig: d.rig, F: [] };
      const clip = d.brain.clip?.drawn ?? d.brain.clip;
      T.clip = clip;
      T.b0 = A.beats.map((b) => ({ start: b.start, impact: b.impact, end: b.end, F: b.F, H: b.H, W: b.W, cock: b.at((b.def.cock ?? 0.8)), part: b.def.part ?? '', feint: b.feint, leap: b.def.leap ?? null, lift: b.def.lift ?? null, clip: b.def.clip ?? null, zone: b.def.zone?.kind, at: b.at }));
      T.rec0 = A.recoveryStart;
      T.end0 = A.end;
      for (let i = 0; i < 620 && d.brain.act === A; i++) step();
      T.done = T.F.length;
      run(48);
      T.beats = A.beats.map((b) => b.impact);
      T.rec = A.recoveryStart;
      T.end = A.end;
      T.sig = d.drawn?.body?.sig?.map((g) => ({ kick: g.kick, left: g.left, right: g.right, foot: g.foot })) ?? [];
      takes.push(T);
      T = null;
    }
    if (!moves && !opt.leaps && (!kinds || kinds.includes('round'))) {
      // (on the spot, and in his footwork with no attack in it)
      for (const ai of [false, true]) {
        home(3, 24);
        T = { level, name: ai ? 'behind (on foot)' : 'behind', ph, F: [], state: true, round: true, y0: d.yaw };
        d.debug.setAI(ai);
        p.debug.teleport(0.2, 3);
        run(100, () => { d.brain.gapT = 99; if (d.brain.counter) d.brain.counter.pending = false; });
        d.debug.setAI(false);
        takes.push(T);
        T = null;
      }
    }
  }
  return { takes, K, kit: d.kit.id };
}

// ---- the bars
const R = {};
const add = (k, v) => (R[k] ??= []).push(v);
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-'), f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-'), f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : '-');

/** The part a beat strikes with: a frame's key. */
function striker(T, i) {
  const g = T.sig[i], b = T.b0[i];
  if (g?.kick) return g.kick === 'FR' ? 'fR' : 'fL';
  if (/foot|knee|calf|shin/i.test(b.part)) return /L$/.test(b.part) ? 'fL' : 'fR';
  if (/L$/.test(b.part) || b.part === 'off' || (g && g.left && !g.right)) return 'hL';
  return 'hR';
}

/** When a curve has 90 % of its way home behind it, for good (s after `i0`), and how far that way is. */
function ninety(F, i0, i1, val, gap) {
  const end = val(F[i1]);
  let far = 0;
  for (let i = i0; i <= i1; i++) far = Math.max(far, gap(val(F[i]), end));
  // (from the pose he holds as the recovery begins)
  const way = gap(val(F[i0]), end);
  if (!(way > 0)) return { t: NaN, way };
  // (nearer than 3 cm, or 6 degrees of a hip's turn, is there: what is left is him settling from the move into his stance)
  let k = i1;
  while (k > i0 && gap(val(F[k]), end) <= Math.max(0.1 * way, 0.03)) k--;
  let a = i0;
  while (a < i1 && gap(val(F[a]), end) > 0.9 * way) a++;
  return { t: (k - i0 + 1) * DT, from: (a - i0) * DT, way };
}
const gapP = dist, gapA = (a, b) => Math.abs(wrap(a - b));

function readHome(T) {
  if (T.state) return null;
  const F = T.F, i0 = F.findIndex((f) => f.act === T.act && f.t >= T.rec), i1 = T.done - 1; // (home: where he is as the move ends; the stance after it may be another pose)
  if (i0 < 0 || i1 - i0 < 10) return null;
  const last = T.b0.length - 1, s = striker(T, last), hand = s === 'hL' ? 'hL' : 'hR', free = hand === 'hR' ? 'hL' : 'hR';
  const both = BODY.bothHands.has(T.kit); // (his two hands are on one thing: the free one is where the other is)
  // (the trunk: where it is and how it is turned, in one number: a chest that turns 1 rad goes .3 m)
  const mix = (p, y) => (f) => [f[p][0], f[p][1], f[p][2], f[y]], gm = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], 0.3 * wrap(a[3] - b[3]));
  const hip = ninety(F, i0, i1, mix('hip', 'yh'), gm);
  // (his shoulders, and which way they face)
  const chest = ninety(F, i0, i1, mix('neck', 'yc'), gm);
  const h = ninety(F, i0, i1, (f) => f[hand], gapP), fr = ninety(F, i0, i1, (f) => f[free], gapP);
  // (his eyes: the last moment of it they are further than 20 degrees off the hero)
  let eye = 0;
  for (let i = i0; i <= i1; i++) if (Math.abs(wrap(F[i].yaw + F[i].yk - F[i].hero)) > 0.35) eye = (i - i0 + 1) * DT;
  return { hip, chest, hand: h, free: fr, both, eye, off: Math.max(...F.slice(i0, i1).map((f) => Math.abs(wrap(f.yaw + f.yk - f.hero)))) };
}

/** Where the clip itself has a striker at clip time t (his root's space, model metres): the hand at the end of an arm that long
 *  at most, the ankle. */
const rowC = new Float32Array(62), ARM = 0.548;
const euler = (x, y, z) => { // (YXZ)
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
};
function clipAt(clip, t, s, rig) {
  clip.kit.evalClip(rowC, clip, Math.max(0, Math.min(clip.dur, t)), READER);
  const c = rowC, on = (P, o, q) => ({ p: rot(P.q, o.x, o.y, o.z).map((v, i) => v + P.p[i]), q: q ? mul(P.q, q) : P.q });
  if (s[0] === 'f') { const o = s === 'fR' ? 31 : 34; return [c[o], c[o + 1], c[o + 2]]; }
  const b = { p: [c[0], 1.04 + c[1], c[2]], q: euler(c[3], c[4], c[5]) }, h = on(b, rig.pelvis.position, euler(c[47], c[6], c[7])), sp = on(h, rig.spine.position, euler(c[8], c[9], c[10]));
  const ch = on(sp, rig.chest.position), o = s === 'hR' ? 13 : 19, A = rig.arms[s[1]], sh = on(ch, A.anchor ?? A.upper.position).p, v = rot(b.q, c[o], c[o + 1], c[o + 2]), l = Math.hypot(...v), k = l > ARM ? ARM / l : 1;
  return sh.map((x, i) => x + v[i] * k);
}

function readHits(T0, T1) {
  if (T0.state) return [];
  const out = [];
  T0.b0.forEach((b, i) => {
    if (b.feint) return;
    const k = T1.F.findIndex((f) => f.act === T1.act && f.t >= T1.beats[i] - 1e-6);
    if (k < 0) return;
    const s = striker(T0, i), a = T0.F[k], c = T1.F[k];
    let near = 0;
    for (let j = Math.max(0, k - 3); j <= k; j++) near = Math.max(near, dist(T0.F[j][s], T1.F[j][s]));
    // (the moment each is held at: the contact pass finds its own on the body that is drawn)
    const own = (f, T) => (b.clip ? NaN : dist(f[s], clipAt(T.clip, f.shown, s, T.rig).map((v, j) => v + (s[0] === 'f' ? 0 : f.reach[j]))));
    out.push({ i, s, d: dist(a[s], c[s]), tip: s === 'hR' ? dist(a.tip, c.tip) : 0, near, hip: dist(a.hip, c.hip), chest: dist(a.chest, c.chest), own0: own(a, T0), own1: own(c, T1), at: Math.round(1000 * (c.shown - a.shown)) });
  });
  return out;
}

/** When the hips, the chest and the hand that strikes are half way from where they are at `a` to where they are at `b` (the act's
 *  clock): how long the first two are before the hand (s). */
function readLeads(T) {
  if (T.state) return [];
  const F = T.F.filter((f) => f.act === T.act), out = [], at0 = (t) => F.findIndex((f) => f.t >= t - 1e-6);
  T.b0.forEach((b, i) => {
    if (b.feint) return;
    const s = striker(T, i), d = T.beats[i] - b.impact; // (a fairness hold moves the act's times)
    for (const [kind, x, y] of [['wind', b.start + d, b.cock + d], ['blow', b.cock + d, T.beats[i]]]) {
      const p = at0(x), q = at0(y);
      if (p < 0 || q - p < 5) continue;
      const half = (val, gap, least) => {
        const A = val(F[p]), way = gap(A, val(F[q]));
        if (way < least) return NaN;
        for (let k = p + 1; k <= q; k++) {
          const g = gap(A, val(F[k])), g0 = gap(A, val(F[k - 1]));
          if (g >= way / 2) return F[k - 1].t + ((way / 2 - g0) / Math.max(1e-6, g - g0)) * (F[k].t - F[k - 1].t);
        }
        return NaN;
      };
      const hand = half((f) => f[s], dist, 0.15), hip = half((f) => f.yh, (u, v) => Math.abs(wrap(u - v)), 0.12), chest = half((f) => f.yc, (u, v) => Math.abs(wrap(u - v)), 0.12);
      out.push({ i, kind, hip: hand - hip, chest: hand - chest });
    }
  });
  return out;
}

/** The windows in which the clip itself holds still: [from, to] on its own clock (s): nothing of him faster than about 9 cm/s
 *  (how far a radian, or a metre, of each channel moves something of him). */
const READER = { time: 0, recoil: 0, t: 0, off: { az: 0, el: 0 }, player: null };
const row = new Float32Array(62), row2 = new Float32Array(62);
const LEVER = [1, 1, 1, 0.5, 0.35, 0.5, 0.2, 0.2, 0.4, 0.3, 0.4, 0.1, 0.1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0.4, 0.4, 0.4, 0, 0, 0];
function stills(clip, least = 0.3, slow = 0.09) {
  if (clip._stills) return clip._stills;
  const out = [];
  let from = -1;
  const n = Math.floor(clip.dur * 60);
  for (let i = 0; i <= n; i++) {
    clip.kit.evalClip(row, clip, i / 60, READER);
    let v = 0;
    if (i) for (let k = 0; k < LEVER.length; k++) v = Math.max(v, LEVER[k] * Math.abs(row[k] - row2[k]));
    if (i && v * 60 < slow) { if (from < 0) from = (i - 1) / 60; }
    else {
      if (from >= 0 && (i - 1) / 60 - from >= least) out.push([from, (i - 1) / 60]);
      from = -1;
    }
    row2.set(row);
  }
  if (from >= 0 && clip.dur - from >= least) out.push([from, clip.dur]);
  return (clip._stills = out);
}
function readHolds(T) {
  if (T.state) return [];
  const out = [];
  for (const [a, b] of stills(T.clip)) {
    // (from when the parts that come late are there too, to when the first one goes)
    const F = T.F.filter((f) => f.act === T.act && f.ct >= a + 0.1 && f.ct <= b - 0.06);
    if (F.length < 10) continue;
    let far = 0, dead = 0, run = 0, way = 0;
    for (let i = 1; i < F.length; i++) {
      const p = F[i - 1], f = F[i];
      const v = Math.max(...['chest', 'hR', 'hL', 'head', 'hip'].map((k) => dist(p[k], f[k]))) / DT;
      way += dist(p.chest, f.chest);
      far = Math.max(far, dist(f.chest, F[0].chest));
      run = v < 0.012 ? run + DT : 0;
      dead = Math.max(dead, run);
    }
    out.push({ a, b, far, dead, way });
  }
  return out;
}

function readSpins(T) {
  if (T.state) return [];
  const F = T.F.filter((f) => f.act === T.act), out = [];
  if (F.length < 20) return out;
  // (his chest's heading, unwound, as the root carries it)
  const Y = [0];
  for (let i = 1; i < F.length; i++) Y.push(Y[i - 1] + wrap(F[i].yc - F[i - 1].yc));
  let i = 1;
  while (i < F.length) {
    const s = Math.sign(Y[i] - Y[i - 1]);
    if (Math.abs(Y[i] - Y[i - 1]) * 60 < 5) { i++; continue; }
    let j = i;
    while (j < F.length && (Y[j] - Y[j - 1]) * s * 60 > 5) j++;
    // (a somersault is no turn round the vertical)
    if (Math.abs(Y[j - 1] - Y[i - 1]) > 2.4 && Math.min(...F.slice(i - 1, j).map((f) => f.up)) > 0.45) {
      let acc = -180, brk = 180, neck = 0, hero = 0, fast = 0, on = 0;
      for (let k = i - 1; k < j; k++) {
        const tw = deg(wrap(F[k].yh - F[k].yc)) * s;
        if (k < (i + j) / 2) acc = Math.max(acc, tw); else brk = Math.min(brk, tw);
        neck = Math.max(neck, Math.abs(deg(wrap(F[k].yk - F[k].yc))));
        hero = Math.max(hero, Math.abs(deg(wrap(F[k].yaw + F[k].yk - F[k].hero))));
        if (Math.abs(deg(wrap(F[k].yaw + F[k].yk - F[k].hero))) < 40) on++;
        fast = Math.max(fast, Math.abs(Y[k] - (Y[k - 1] ?? Y[k])) * 60);
      }
      out.push({ t: F[i].ct, turn: deg(Y[j - 1] - Y[i - 1]), acc, brk, neck, hero, on: on / (j - i + 1), fast: deg(fast), secs: (j - i) * DT });
    }
    i = j + 1;
  }
  return out;
}

function readRound(T) {
  if (!T.round) return null;
  const F = T.F, n = F.length, rest = (y) => med(F.slice(-24).map((f) => wrap(f[y]))), out = { ph: T.ph, way: 0 };
  // (how much of its turn each part still has before it: from the hero, and against where it comes to rest on his root)
  let w = 0;
  const left0 = F.map((f, i) => (w = i ? w + wrap(wrap(f.hero - f.yaw) - w) : wrap(f.hero - T.y0) + wrap(T.y0 - f.yaw))), all = wrap(F[0].hero - T.y0), sg = Math.sign(wrap(F[1].yaw - T.y0)) || 1;
  const turn = all * sg < 0 ? all + 2 * Math.PI * sg : all, more = turn - all;
  out.way = deg(turn);
  for (const [k, y] of [['root', null], ['head', 'yk'], ['chest', 'yc'], ['hips', 'yh']]) {
    const z = y ? rest(y) : 0, left = F.map((f, i) => (left0[i] + (Math.abs(left0[i]) > 2.2 && left0[i] * sg < 0 ? more : 0) - (y ? wrap(f[y] - z) : 0)) / turn), last = (q) => { let i = Math.min(n - 1, 60); while (i >= 0 && left[i] < q) i--; return (i + 2) * DT; };
    out[k] = { from: last(0.9), half: last(0.5), to: last(0.1) };
  }
  const zh = rest('yh');
  out.lag = Math.max(...F.map((f) => Math.abs(deg(wrap(f.yh - zh)))));
  out.twist = Math.max(...F.map((f) => Math.abs(deg(wrap(f.yh - f.yc)))));
  out.neck = Math.max(...F.map((f) => Math.abs(deg(wrap(f.yk - f.yc)))));
  return out;
}

function readLeap(T) {
  if (T.state) return [];
  const F = T.F.filter((f) => f.act === T.act), out = [];
  for (let i = 1; i < F.length; i++) {
    if (!(F[i].y > 0.03 && F[i - 1].y <= 0.03)) continue;
    let j = i;
    while (j < F.length - 1 && F[j].y > 0.03) j++;
    if (j - i < 6) continue;
    while (j < F.length - 1 && F[j].y > 1e-3) j++;
    const h = (f) => f.hip[1], pre = F.slice(Math.max(0, i - 24), i + 1), leg = (f) => Math.max(dist(f.hip, f.fR), dist(f.hip, f.fL));
    const mid = F.slice(i + 2, j - 2), after = F.slice(j, Math.min(F.length, j + 16));
    out.push({ t: F[i].ct, up: Math.max(...F.slice(i, j).map((f) => f.y)), low: Math.min(...pre.map(h)), stand: Math.max(...pre.map(h)), off: Math.max(...F.slice(Math.max(0, i - 3), i + 4).map(leg)), tuck: mid.length ? Math.min(...mid.map(leg)) : NaN, open: Math.max(...F.slice(Math.max(i, j - 5), j + 1).map(leg)), give: h(F[j]) - Math.min(...after.map(h)), secs: (j - i) * DT });
    i = j;
  }
  return out;
}

/** How far each limb goes in each frame, and the frames in which one pops (meter.mjs): round where he stands and over the ground. */
const LIMB = { eR: 'right elbow', hR: 'right hand', eL: 'left elbow', hL: 'left hand', kR: 'right knee', fR: 'right foot', kL: 'left knee', fL: 'left foot' };
function readPops(T) {
  const F = T.F, out = {};
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const odd = (P, i) => {
    const d2 = sub(P[i], P[i - 1]), d1 = sub(P[i - 1], P[i - 2]), d0 = sub(P[i - 2], P[i - 3]), n2 = len(d2), n1 = len(d1), n0 = len(d0);
    return { n0, n1, n2, on: (n1 > 0.07 && n2 > 0.07 && dot(d1, d2) < -0.3 * n1 * n2) || (n1 > 0.15 && n1 > 2.5 * Math.max(n0, n2)) };
  };
  const gone = F.map((f, i) => i > 0 && Math.hypot(f.x - F[i - 1].x, f.z - F[i - 1].z) / DT >= 25);
  for (const k in LIMB) {
    const W = F.map((f) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), p = f[k]; return [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s]; });
    const G = W.map((p, i) => [F[i].x + F[i].size * p[0], F[i].y + F[i].size * p[1], F[i].z + F[i].size * p[2]]);
    out[k] = F.map((f, i) => {
      if (i < 3) return null;
      const X = odd(W, i);
      return { n0: X.n0, n1: X.n1, n2: X.n2, pop: X.on && odd(G, i).on && !gone[i] && !gone[i - 1] && !gone[i - 2] && !gone[i - 3] };
    });
  }
  return out;
}

/** The body layer's own numbers (bossBody.js): its springs, and what holds his trunk back or lets it go. */
function why(d) {
  const b = d.drawn.body, S = b.S, L = b.lim, c = d.drawn.B.cur, T = d.drawn.B.trunk, z = (v) => (v >= 0 ? ' ' : '') + v.toFixed(2);
  return `clocks${T ? [...T.at].map((x) => z(Math.round((x - d.drawn.shown) * 1000) / 1000 * 10)).join('') : ''} (x10) ${b.now.padEnd(7)} hy${z(S.hy.x)} cy${z(S.cy.x)} cp${z(S.cp.x)} sink${z(S.sink.x)} shift${z(S.shift.x)} wR${z(S.wR.x)} wL${z(S.wL.x)} | f${z(L.f)} fh${z(L.fh)} toe${z(L.toe)} gx${z(L.gx)} gz${z(L.gz)} drop${z(L.drop)} fore${z(L.fore)} aft${z(L.aft)} fold${z(L.fold)} | keep${z(b.keep)} loose${z(b.loose)} trail${z(b.trail.y)} | cur z${z(c[2])} y${z(c[1])} rH${z(c[13])}${z(c[14])}${z(c[15])} | held${z(T?.held?.k ?? 0)}${z(T?.held?.s ?? 0)}${z(T?.held?.hard ?? 0)} turn${z(T?.turn?.k ?? 0)}${z(T?.turn?.u ?? 0)}`;
}

function curve(T0, T1, spec) {
  const [, , a = '0', b = '9'] = spec.split(',');
  if (opt.turns) print('  ct    | hips, chest, head as the root carries them (deg), hips ahead of the chest, head off the chest, off the hero; reach of hands R, L');
  else print('  ct    | hip z/y yaw           | chest z yaw          | head off hero | hand R x,y,z             | hand L');
  for (let i = 0; i < T1.F.length; i++) {
    const f = T1.F[i], g = T0.F[i], t = f.act === T1.act ? f.ct : T1.end + (i - T1.done) * DT;
    if (t < Number(a) || t > Number(b)) continue;
    if (opt.turns) {
      const o = (f) => { const v = (x) => String(Math.round(deg(x))).padStart(4); return `${v(f.yh)} ${v(f.yc)} ${v(f.yk)} | ${v(wrap(f.yh - f.yc))} ${v(wrap(f.yk - f.yc))} ${v(wrap(f.yaw + f.yk - f.hero))} | ${Math.hypot(f.hR[0] - f.chest[0], f.hR[2] - f.chest[2]).toFixed(2)} ${Math.hypot(f.hL[0] - f.chest[0], f.hL[2] - f.chest[2]).toFixed(2)}`; };
      print(`${t.toFixed(3)} | ${o(g)}  →  ${o(f)}${T1.beats.some((x) => Math.abs(f.t - x) < DT / 2) ? '  CONTACT' : ''}`);
      continue;
    }
    const s = (x) => (x >= 0 ? ' ' : '') + x.toFixed(2), y = (x) => String(Math.round(deg(x))).padStart(4);
    if (opt.feet) {
      const o = (f) => ['fR', 'fL'].map((k) => f[k].map(s).join(',')).join(' ');
      print(`${t.toFixed(3)} | hip ${s(g.hip[1])} → ${s(f.hip[1])} | feet R, L ${o(g)}  →  ${o(f)} | y ${g.y.toFixed(2)}${T1.beats.some((x) => Math.abs(f.t - x) < DT / 2) ? '  CONTACT' : ''}`);
      continue;
    }
    print(`${t.toFixed(3)} | ${s(g.hip[2])},${s(g.hip[1])} ${y(g.yh)} → ${s(f.hip[2])},${s(f.hip[1])} ${y(f.yh)} | ${s(g.chest[2])} ${y(g.yc)} → ${s(f.chest[2])} ${y(f.yc)} | ${y(wrap(g.yaw + g.yk - g.hero))} → ${y(wrap(f.yaw + f.yk - f.hero))} | ${g.hR.map(s).join(',')} → ${f.hR.map(s).join(',')} | ${g.hL.map(s).join(',')} → ${f.hL.map(s).join(',')} | y ${f.y.toFixed(2)}`);
    if (opt.why) print(`        ${g.shown.toFixed(4)} ${g.why}\n        ${f.shown.toFixed(4)} ${f.why}`);
  }
}

const n = Number(opt.list ?? 0), want = (k) => !kinds || kinds.includes(k), [cM, cP = '1'] = opt.curve?.split(',') ?? [], moves = opt.moves?.split(',') ?? (opt.curve && !opt.leaps ? [cM] : null);
if (opt.curve) opt.phases ??= cP; // (with --leaps and --phases=all: in the middle of all of them, as it was measured)
for (const L of LEVELS.map((x) => x.id)) {
  if (only && !only.includes(L)) continue;
  const t0 = performance.now(), a = play(L, BASE, moves);
  if (!a) continue;
  const b = play(L, LOOK, moves);
  if (opt.curve) { a.takes.forEach((T, i) => { if (T.name === cM && T.ph === Number(cP)) curve(T, b.takes[i], opt.curve); }); continue; }
  const lines = { hit: [], lead: [], home: [], hold: [], spin: [], round: [], leap: [], pop: [] }, PO = { a: 0, b: 0, own: 0 };
  const LD = { a: [], b: [] }, HO = { a: [], b: [] }, HI = [], HD = { a: [], b: [] }, SP = { a: [], b: [] }, RO = { a: [], b: [] }, LE = { a: [], b: [] };
  a.takes.forEach((A, i) => {
    const B = b.takes[i], who = `${A.name} P${A.ph}`;
    if (!B || B.name !== A.name || B.F.length !== A.F.length) return print('!! not the same frames', L, who, A.F.length, B?.F.length);
    if (want('hit')) for (const h of readHits(A, B)) { HI.push(h); lines.hit.push([Math.max(h.d, h.tip), `${who}#${h.i + 1} ${h.s} ${f3(h.d)} tip ${f3(h.tip)} hips ${f3(h.hip)} chest ${f3(h.chest)}; off the clip's own place ${f3(h.own0)} → ${f3(h.own1)}${h.at ? `; shown ${h.at} ms ${h.at > 0 ? 'later' : 'sooner'} in the clip` : ''}`]); }
    if (want('lead')) {
      const x = readLeads(A), y = readLeads(B);
      LD.a.push(...x);
      LD.b.push(...y);
      y.forEach((h, k) => lines.lead.push([h.kind === 'wind' ? 1 : 0, `${who}#${h.i + 1} ${h.kind} hips ${f3(x[k]?.hip)} → ${f3(h.hip)}, chest ${f3(x[k]?.chest)} → ${f3(h.chest)}`]));
    }
    if (want('home')) {
      const x = readHome(A), y = readHome(B);
      if (x && y) {
        HO.a.push(x);
        HO.b.push(y);
        const s = (r) => ['hip', 'chest', 'hand', 'free'].map((k) => (r[k].way > 0.08 ? f2(r[k].t) : ' -- ')).join(' ');
        lines.home.push([-orderOf(y), `${who.padEnd(18)} rec ${f2(A.end - A.rec)}  ${s(x)} → ${s(y)}  head off the hero ${f1(deg(x.off))} → ${f1(deg(y.off))}, for ${f2(x.eye)} → ${f2(y.eye)} s`]);
      }
    }
    if (want('hold')) {
      const x = readHolds(A), y = readHolds(B);
      x.forEach((h, k) => { HD.a.push(h); if (y[k]) { HD.b.push(y[k]); lines.hold.push([y[k].dead + (y[k].far < 0.01 ? 1 : 0), `${who} ${f2(h.a)}-${f2(h.b)} chest ${f1(h.far * 100)} → ${f1(y[k].far * 100)} cm, still ${f2(h.dead)} → ${f2(y[k].dead)} s`]); } });
    }
    if (want('spin')) {
      const x = readSpins(A), y = readSpins(B);
      SP.a.push(...x);
      SP.b.push(...y);
      y.forEach((s, k) => { const o = x[k] ?? {}; lines.spin.push([1, `${who} ${f2(s.t)} ${f1(s.turn)}° in ${f2(s.secs)} s (${Math.round(s.fast)}°/s): hips ahead ${f1(o.acc)} → ${f1(s.acc)}, behind ${f1(o.brk)} → ${f1(s.brk)}; neck ${f1(o.neck)} → ${f1(s.neck)}; on the hero ${Math.round(100 * (o.on ?? 0))} → ${Math.round(100 * s.on)} %`]); });
    }
    if (want('round')) {
      const x = readRound(A), y = readRound(B);
      if (x) {
        RO.a.push(x);
        RO.b.push(y);
        const s = (r) => ['root', 'head', 'chest', 'hips'].map((k) => `${k} ${f2(r[k].from)} ${f2(r[k].half)} ${f2(r[k].to)}`).join(', ');
        lines.round.push([1, `${A.name} P${A.ph} ${f1(y.way)}° (10 %, half, 90 % at): ${s(x)}\n            → ${s(y)}; hips off their place on the root ${f1(x.lag)} → ${f1(y.lag)}°, off the chest ${f1(x.twist)} → ${f1(y.twist)}, neck ${f1(x.neck)} → ${f1(y.neck)}`]);
      }
    }
    if (want('pop')) {
      const x = readPops(A), y = readPops(B), cm = (v) => Math.round(100 * v);
      for (const k in LIMB) {
        y[k].forEach((q, j) => {
          if (x[k][j]?.pop) PO.a++;
          if (!q?.pop) return;
          PO.b++;
          // (the same limb without it, a frame either way: a moment that is shown a little sooner is no other jump)
          const was = Math.max(...[-1, 0, 1].map((o) => x[k][j + o]?.n1 ?? 0)), f = B.F[j - 1];
          if (was >= 0.6 * q.n1) return;
          PO.own++;
          const e = x[k][j];
          lines.pop.push([q.n1 - was, `${who} ${f2(f.act === B.act ? f.ct : B.end + (j - 1 - B.done) * DT)} (frame ${j - 1}) ${LIMB[k]} ${cm(e.n0)}>${cm(e.n1)}>${cm(e.n2)} → ${cm(q.n0)}>${cm(q.n1)}>${cm(q.n2)} cm`]);
        });
      }
    }
    if (want('leap')) {
      const x = readLeap(A), y = readLeap(B);
      x.forEach((l, k) => { const m = y[k]; if (!m) return; LE.a.push(l); LE.b.push(m); lines.leap.push([1, `${who} ${f2(l.t)} up ${f2(l.up)} m, ${f2(l.secs)} s: crouch ${f2(l.low)} → ${f2(m.low)}, push-off leg ${f2(l.off)} → ${f2(m.off)}, tuck ${f2(l.tuck)} → ${f2(m.tuck)}, opens ${f2(l.open)} → ${f2(m.open)}, gives ${f2(l.give)} → ${f2(m.give)}`]); });
    }
  });
  print(`== ${L}  (${BASE} → ${LOOK}; ${a.takes.length} takes, ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  if (HI.length) print(`  hit   ${HI.length} contacts: hand off by ${f3(med(HI.map((h) => h.d)))} m (median), ${f3(Math.max(...HI.map((h) => h.d)))} at most; blade's point ${f3(Math.max(...HI.map((h) => h.tip)))}; over .03: ${HI.filter(off3).length}, ${HI.filter((h) => off3(h) && (h.own1 <= h.own0 + 0.005 || h.own1 < 0.03)).length} of them no further off the clip's own place at the moment that is shown (${HI.filter((h) => off3(h) && Math.abs(h.at) > 2).length} at another moment of it); off it by ${f3(med(HI.map((h) => h.own0)))} → ${f3(med(HI.map((h) => h.own1)))} (median), over .03 in ${HI.filter((h) => h.own0 > 0.03).length} → ${HI.filter((h) => h.own1 > 0.03).length}`);
  if (LD.a.length) print(`  lead  half way before the hand (s, median): ${['wind', 'blow'].map((k) => { const m = (L, q) => f3(med(L.filter((h) => h.kind === k).map((h) => h[q]))); return `into the ${k === 'wind' ? 'cock' : 'blow'} hips ${m(LD.a, 'hip')} → ${m(LD.b, 'hip')}, chest ${m(LD.a, 'chest')} → ${m(LD.b, 'chest')}`; }).join('; ')}`);
  if (HO.a.length) print(`  home  90 % behind them, median: ${['hip', 'chest', 'hand', 'free'].map((k) => `${k} ${f2(med(HO.a.map((r) => (r[k].way > 0.08 ? r[k].t : NaN))))}→${f2(med(HO.b.map((r) => (r[k].way > 0.08 ? r[k].t : NaN))))}`).join(', ')}; in that order, two frames apart ${ways(HO.a, 2)} → ${ways(HO.b, 2)} of ${HO.a.length}, one ${ways(HO.a, 1)} → ${ways(HO.b, 1)}, none behind the next ${ways(HO.a, 0)} → ${ways(HO.b, 0)}; gaps ${gaps(HO.a)} → ${gaps(HO.b)}; his eyes over 20° off the hero for ${f2(HO.a.reduce((q, r) => q + r.eye, 0))} → ${f2(HO.b.reduce((q, r) => q + r.eye, 0))} s in all`);
  if (HD.a.length) print(`  hold  ${HD.a.length} over .3 s: chest goes ${f1(med(HD.a.map((h) => h.far * 100)))} → ${f1(med(HD.b.map((h) => h.far * 100)))} cm (median), nothing moves for ${f2(med(HD.a.map((h) => h.dead)))} → ${f2(med(HD.b.map((h) => h.dead)))} s, at most ${f2(Math.max(...HD.a.map((h) => h.dead)))} → ${f2(Math.max(...HD.b.map((h) => h.dead)))}; 1-3 cm in ${HD.a.filter((h) => h.far >= 0.0095 && h.far <= 0.032).length} → ${HD.b.filter((h) => h.far >= 0.0095 && h.far <= 0.032).length}`);
  if (SP.a.length) print(`  spin  ${SP.a.length} → ${SP.b.length}: hips ahead of the chest ${f1(med(SP.a.map((s) => s.acc)))} → ${f1(med(SP.b.map((s) => s.acc)))}° as it speeds up, ${f1(med(SP.a.map((s) => s.brk)))} → ${f1(med(SP.b.map((s) => s.brk)))}° as it brakes; head off the chest ${f1(med(SP.a.map((s) => s.neck)))} → ${f1(med(SP.b.map((s) => s.neck)))}° at most, within 40° of the hero ${Math.round(100 * med(SP.a.map((s) => s.on)))} → ${Math.round(100 * med(SP.b.map((s) => s.on)))} % of it; fastest ${Math.round(med(SP.a.map((s) => s.fast)))} → ${Math.round(med(SP.b.map((s) => s.fast)))} °/s`);
  if (RO.a.length) print(`  round ${RO.a.length}: from 10 % of the first to 90 % of the last ${f2(med(RO.a.map(whole)))} → ${f2(med(RO.b.map(whole)))} s; at half way head ${f2(med(RO.a.map((r) => r.head.half)))} → ${f2(med(RO.b.map((r) => r.head.half)))}, chest ${f2(med(RO.a.map((r) => r.chest.half)))} → ${f2(med(RO.b.map((r) => r.chest.half)))}, hips ${f2(med(RO.a.map((r) => r.hips.half)))} → ${f2(med(RO.b.map((r) => r.hips.half)))}`);
  if (LE.a.length) print(`  leap  ${LE.a.length}: hips at their lowest before it ${f2(med(LE.a.map((l) => l.low)))} → ${f2(med(LE.b.map((l) => l.low)))} m, leg as it pushes off ${f2(med(LE.a.map((l) => l.off)))} → ${f2(med(LE.b.map((l) => l.off)))}, tucked ${f2(med(LE.a.map((l) => l.tuck)))} → ${f2(med(LE.b.map((l) => l.tuck)))}, open ${f2(med(LE.a.map((l) => l.open)))} → ${f2(med(LE.b.map((l) => l.open)))}, gives ${f2(med(LE.a.map((l) => l.give)))} → ${f2(med(LE.b.map((l) => l.give)))}`);
  if (want('pop')) print(`  pop   ${PO.a} → ${PO.b} one-frame jumps, ${PO.own} of them the piece's own`);
  if (n) for (const k in lines) if (lines[k].length) { print(`   -- ${k}`); for (const [, s] of lines[k].sort((x, y) => y[0] - x[0]).slice(0, n)) print('      ' + s); }
}
function off3(h) { return Math.max(h.d, h.tip * 0.5) > 0.03; }
function whole(r) { return Math.max(r.head.to, r.chest.to, r.hips.to) - Math.min(r.head.from, r.chest.from, r.hips.from); }
/** How many of the three gaps hips → chest → hand → free hand are there, `n` frames of it (a part that goes nowhere counts as in its place). */
function orderOf(r, n = 2) {
  const k = ['hip', 'chest', 'hand', 'free'].filter((q) => r[q].way > 0.08 && !(q === 'free' && r.both));
  let ok = 4 - k.length;
  for (let i = 1; i < k.length; i++) if (r[k[i]].t - r[k[i - 1]].t > (n - 0.1) * DT) ok++;
  return ok;
}
function ways(L, n) { return L.filter((r) => orderOf(r, n) >= 3).length; }
function gaps(L) {
  return [['hip', 'chest'], ['chest', 'hand'], ['hand', 'free']].map(([p, q]) => f3(med(L.map((r) => (r[p].way > 0.08 && r[q].way > 0.08 ? r[q].t - r[p].t : NaN))))).join('/');
}
process.exit(0);
