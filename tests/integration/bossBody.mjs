// The bosses' body (`?bossBody=`, src/entities/enemies/duelist/bossBody.js; ADR-boss-body) on every duelist of the
// level registry: each one plays the same moves from the same seed with the switch off and on, frame by frame.
//   OFF    nothing of it runs: no pose of its own, no footwork of its own (today's motion)
//   FIGHT  `chain,hold,turn,joins` change nothing that is played: the root's path, the move's clock, its impacts and the
//          RNG stream are the same
//   HIT    at each contact the striking hand and the blade are where the move has them; a standing foot stays put
//   BODY   the hips and the chest turn against each other more than they did, and nobody stands dead still; with `b` his
//          head travels further over his feet than with `a`
//   CLEAN  no pose that is not a number, no snap the move did not have
//   TURN   the hero off to one side: his body comes round after the root's snap, and is on line at the contact
//   LUNGE  a step into a blow covers the same way by the same moment with no jolt, on a foot that is down just before it
//   GROUND a foot he stands on is on the floor, its toes no further round than a hip goes
//   STEPS  knocked back, he steps: his planted feet slide less than half of what they did
//   SKATE  through every attack of his first phase, a foot on the floor stands: it glides or is dragged no further than it
//          was, and not half as far where it was dragged more than a metre an attack
//   JUMPS, BLOWS, KNEES, ANKLE  … through the same attacks, no more frames in which a joint jumps than his clips have; what
//          strikes is where the move has it at the blow; no knee goes into the floor; the heel of the foot behind him comes
//          up before its ankle bends further than an ankle does, and he drives no further over the one in front of him
//   ELBOW  … the arm that strikes lands as straight as the move has it (his body comes up behind a hand that is held to its
//          path: the elbow gave way by 10 - 20 degrees and every number above was green)
//   POINT, HILT, STAND  … a blade that points at the hero in the wind-up stays on him (a thrust is read by it); two hands on
//          one hilt stay on it; no foot comes down so far ahead of him that he hangs back over both his heels
//   PLANT, DASH  … at the blow his front foot is in front, where he stands to strike; a dash does not lurch, stop and go
//   FOOT   circling, his speed changes no faster than his weight lets it, and he keeps to his circle
//   LIVE   a fight with his AI on, the hero striking and guarding, and he is struck in the middle of what he does, all of
//          it on: every joint a number, no step quicker than a leg, hardly more joints that jump than without it (the two
//          fights part after a while: JUMPS counts them on the same moves)
// A new duelist's level is walked with no change here (MOVES names moves worth a look; without a row, the first two
// his Lab plays).
//
// usage: node tests/integration/bossBody.mjs <repoRoot> [level,level | rest]
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.');
// (`rest`: every level but those the runner's other parts name, so a new duelist's is walked too)
const REST = ['ash', 'starless', 'ring', 'fox', 'grove', 'code'];
const only = process.argv[3] && process.argv[3] !== 'rest' ? process.argv[3].split(',') : null;
const skip = process.argv[3] === 'rest' ? REST : [];
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
// (as in the game: the browser's defaults, not the older ones the headless suites keep)
const u = new URL('http://localhost:5173/');
globalThis.location = { href: u.href, search: '', hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (not allowed: as it is) */ }
console.log = console.warn = console.error = () => {};
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness, mulberry32 } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { BODY } = await imp('src/entities/enemies/duelist/bossBodyTuning.js');
const { LEVELS } = await imp('src/levels/index.js');
const { DIM } = await imp('src/entities/player/heroDims.js');
const { P } = await imp('src/entities/player/anim.js');
const H = await makeHarness(ROOT), V = H.THREE.Vector3, DT = 1 / 60;

const MOVES = {
  ash: ['plumThrust', 'fallingAsh'], starless: ['lunge', 'reap'], ring: ['ironMountain', 'gates'], fox: ['foxBite', 'brushstrokes'],
  grove: ['knock', 'reedCutter'], code: ['closeIron', 'lesson'], city: ['backhand', 'riposte'], veil: ['palm', 'kneeShove'],
  foundry: ['layHands', 'benediction'],
};
const DRAWN = 'chain,hold,turn,joins';
const SIZE = {}, size = (id) => SIZE[id] ?? 1; // (how big he is drawn)
const FLIES = new Set(['city']); // (he hovers: his legs hang from his hips, and his dash is his own)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const at = (o, x = 0, y = 0, z = 0) => new V(x, y, z).applyMatrix4(o.matrixWorld);
const at2 = (foot, out) => out.set(0, -0.066, 0.13).applyMatrix4(foot.matrixWorld); // (the ball of a foot)
const yawOf = (o) => { const v = new V(0, 0, 1).transformDirection(o.matrixWorld); return Math.atan2(v.x, v.z); };
const _in = new H.THREE.Matrix4(), _m = new H.THREE.Matrix4(), _q = new H.THREE.Quaternion();
const JOINTS = ['pel', 'chest', 'head', 'hR', 'hL', 'eR', 'eL', 'kR', 'kL', 'fR', 'fL'];

/** The fight up, his AI off, the hero `dist` m south of him. */
function stage(level, look, dist) {
  setLook('bossBody', look);
  const G = H.build(level), { game } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return null; // (the wyrm, the Hauler: their own rigs)
  SIZE[level] = d.drawScale ?? 1;
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  G.run(0.6);
  const put = (r = dist) => {
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    p.debug.teleport(0, -r);
    G.run(0.7, () => { p.debug.teleport(0, -r); p.hp = p.maxHp; });
  };
  put();
  return { G, d, p, put };
}

function pose(d) {
  // (his lean toward the camera is off for the reading. It carries his drawn size too, so that is put back by hand:
  // read at size 1, a foot that stands still would creep along with him)
  const R = d.rig, on = d.lean?.on, size = d.drawScale ?? 1;
  if (d.lean) d.lean.on = false;
  R.root.updateMatrixWorld(true);
  const r = {
    root: d.position.clone(), yaw: d.yaw, pel: at(R.pelvis), chest: at(R.chest), head: at(R.head, 0, 0.13, 0), hip: yawOf(R.pelvis), chY: yawOf(R.chest),
    hR: at(R.arms.R.fore, 0, -DIM.foreArm, 0), hL: at(R.arms.L.fore, 0, -DIM.foreArm, 0), tip: at(R.sword, 0, 0, d.kit.blade?.tip ?? 0),
    eR: at(R.arms.R.fore), eL: at(R.arms.L.fore), kR: at(R.legs.R.shin), kL: at(R.legs.L.shin), fR: at(R.legs.R.foot), fL: at(R.legs.L.foot),
  };
  for (const k of [...JOINTS, 'tip']) r[k].sub(r.root).multiplyScalar(size).add(r.root);
  if (d.lean) d.lean.on = on;
  R.root.updateMatrixWorld(true);
  return r;
}

/** The level's moves with one setting of the switch; the hero out of reach (nothing lands, nothing is held). */
function fight(level, look) {
  const S = stage(level, look, 14);
  if (!S) return null;
  const { G, d, p, put } = S;
  let rolls = 0, live = 0;
  const roll = mulberry32(77);
  Math.random = () => { rolls++; return roll(); };
  const names = MOVES[level] ?? (d.debug.abilities?.() ?? []).filter((a) => (a.phase ?? 1) === 1).slice(0, 2).map((a) => a.name);
  const takes = {};
  for (const name of names) {
    put();
    if (!d.debug.trigger(name)) { takes[name] = null; continue; }
    const A = d.brain.act, rows = [];
    for (let i = 0; i < 720; i++) {
      p.hp = p.maxHp;
      G.tick(DT);
      if (d.brain.act !== A) break;
      const r = pose(d);
      r.t = A.t;
      r.rolls = rolls;
      rows.push(r);
      if (d.bossBody.live) live++;
    }
    takes[name] = { rows, beats: A.beats.map((b) => ({ impact: b.impact, feint: !!b.feint, zone: !!b.def?.zone, clip: !!b.def?.clip })) };
  }
  return { takes, live, footV: d.brain.footV ?? null, stepOn: !!d.pilot.stepOn, turned: d.bossBody.turned };
}

const rel = (r, k) => r[k].clone().sub(r.root);
/** The worst one-frame change of a joint's speed (m), and the longest time every joint stands still (s). */
function smooth(rows) {
  let jump = 0, still = 0, run = 0, bad = 0;
  for (let i = 1; i < rows.length; i++) {
    let most = 0;
    for (const k of JOINTS) {
      const v = rel(rows[i], k).distanceTo(rel(rows[i - 1], k));
      if (!Number.isFinite(v)) bad++;
      if (i > 1) jump = Math.max(jump, Math.abs(v - rel(rows[i - 1], k).distanceTo(rel(rows[i - 2], k))));
      most = Math.max(most, v);
    }
    if (most / DT < 0.05) still = Math.max(still, (run += DT));
    else run = 0;
  }
  return { jump, still, bad };
}
const twist = (rows, t) => rows.reduce((m, r) => (r.t > t - 0.25 && r.t < t + 0.12 ? Math.max(m, Math.abs(wrap(r.chY - r.hip))) : m), 0) * 57.3;

/** Knocked back: how far his feet slid on the ground, how far he went. */
function knock(level, look) {
  const { G, d, p } = stage(level, look, 2.6), F = [d.rig.legs.R.foot, d.rig.legs.L.foot], was = [new V(), new V()], now = new V();
  const o = { slide: 0, travel: 0, kind: d.brain.startReact('recoil') };
  if (!o.kind) return o;
  const x0 = d.position.x, z0 = d.position.z, up = d.position.y, low = 0.105 * (d.drawScale ?? 1);
  for (let i = 0; i < 90 && (i === 0 || d.mode === 'react'); i++) {
    p.hp = p.maxHp;
    G.tick(DT);
    F.forEach((f, k) => {
      now.setFromMatrixPosition(f.matrixWorld);
      if (i > 0 && now.y - up < low && was[k].y - up < low) o.slide += Math.hypot(now.x - was[k].x, now.z - was[k].z);
      was[k].copy(now);
    });
  }
  o.travel = Math.hypot(d.position.x - x0, d.position.z - z0);
  return o;
}

/** The end that strikes with a beat's `part` (pose's names). */
const endsOf = (part = '') => (/^feet$/.test(part) ? [] : /foot|calf/.test(part) ? [part.endsWith('L') ? 'fL' : 'fR'] : /knee/.test(part) ? [part.endsWith('L') ? 'kL' : 'kR']
  : /palms/.test(part) ? ['hR', 'hL'] : /fist|hand|gun/.test(part) ? [part.endsWith('L') ? 'hL' : 'hR'] : /elbow/.test(part) ? [part.endsWith('L') ? 'eL' : 'eR'] : ['tip']);
/** Every attack of his first phase, the hero 5 m off. `way`: how far the balls of his feet slide while they are on the
 *  floor (m an attack); `bent` of `stood`: the frames in which the ankle of the foot he stands on behind him bends more than
 *  50 deg over its sole; `knees`: how far that of the foot in front of him does at most, move by move (deg); `jumps`: the frames in which a joint's speed jumps by more than 0.3 m a frame (a leg's: over the
 *  floor and under him both); `knee`: the lowest a knee goes (m, he on the ground); `ends`: where the end that strikes is
 *  at each blow that is not held on what it met; `back`: the furthest his hips are behind both his feet, the two of them
 *  on the floor (m); `front`: at each blow but a kick, a sweep or a spin on one foot, how far each foot is ahead of his
 *  root along his line, and how high (m); `arms`: at each blow of a hand or a blade, how straight the arm is that strikes (deg at
 *  the elbow, 180: straight); `idle`: at a blow of the palms, the hand that does not go out with the other one (pulled back to
 *  the hip, held behind him): it strikes nothing; `halts`: the dashes in which he comes to a stand before he is most of the way;
 *  `blade`: where the blade points, frame by frame (rad off his line, up), before a blow (`wind`), and where the other hand
 *  is on its hilt (the blade's own frame; null: one hand). */
function attacks(level, look) {
  const { G, d, p, put } = stage(level, look, 5), { game } = G, R = d.rig, size = d.drawScale ?? 1, low = 0.012 * size;
  const o = { way: 0, n: 0, jumps: 0, bent: 0, stood: 0, knees: new Map(), knee: 9, back: 0, backAt: '', halts: 0, ends: new Map(), front: new Map(), arms: new Map(), idle: new Set(), blade: new Map() };
  const now = [new V(), new V()], was = [new V(), new V()], armed = (d.kit.blade?.tip ?? 0) > 0.3;
  for (const { name } of (d.debug.abilities?.() ?? []).filter((a) => (a.phase ?? 1) === 1)) {
    Math.random = mulberry32(77);
    put();
    if (!d.debug.trigger(name)) continue;
    const A = d.brain.act;
    o.n++;
    let a = null, clock = -1;
    const stops = new Map(), past = [], bow = [0, 0]; // (his last poses, 0.06 s of them)
    for (let i = 0; i < 900 && d.brain.act === A; i++) {
      p.hp = p.maxHp;
      G.tick(DT);
      if (game.time === clock) continue; // (frozen)
      clock = game.time;
      const r = pose(d), on = d.lean?.on;
      if (d.lean) d.lean.on = false;
      R.root.updateMatrixWorld(true);
      now.forEach((q, j) => at2(R.legs[j ? 'L' : 'R'].foot, q).sub(d.position).multiplyScalar(size).add(d.position));
      if (armed) {
        const q = new V(0, 0, 1).transformDirection(R.sword.matrixWorld), s = Math.sin(d.yaw), c = Math.cos(d.yaw);
        const hand = d.anim.cur[P.twoHand] > 0.95 ? at(R.arms.L.fore, 0, -DIM.foreArm, 0).applyMatrix4(_m.copy(R.sword.matrixWorld).invert()) : null;
        o.blade.set(`${name} ${A.t.toFixed(3)}`, { off: Math.atan2(q.x * c - q.z * s, q.x * s + q.z * c), up: Math.asin(q.y), wind: A.t > 0.1 && A.beats.some((b) => A.t > b.start && A.t < b.impact - 1e-6), hand });
      }
      const f = (q) => (q.x - d.position.x) * Math.sin(d.yaw) + (q.z - d.position.z) * Math.cos(d.yaw), rear = f(r.fR) < f(r.fL) ? 0 : 1;
      for (let j = 0; j < 2; j++) {
        const last = bow[j];
        bow[j] = 0;
        if (!d.anim.feet[j].lock || now[j].y >= low || d.position.y >= 0.01 || Math.abs(f(r.fR) - f(r.fL)) <= 0.12 * size) continue;
        const leg = R.legs[j ? 'L' : 'R'], q = at(leg.shin).sub(at(leg.foot)), m = leg.foot.matrixWorld;
        const bend = Math.atan2(q.dot(new V(0, 0, 1).transformDirection(m)), q.dot(new V(0, 1, 0).transformDirection(m))) * 57.3;
        if (j === rear) {
          o.stood++;
          if (bend > 50) o.bent++;
        } else o.knees.set(name, Math.max(o.knees.get(name) ?? 0, Math.min(bend, last))); // (two frames of it: he lands in a crouch, and its heel comes up in the next)
        bow[j] = bend;
      }
      if (d.lean) d.lean.on = on;
      r.t = A.t;
      if (Math.max(r.fR.y, r.fL.y) < 0.1 * size && d.position.y < 0.01) {
        const by = Math.min(f(r.fR), f(r.fL)) - f(r.pel);
        if (by > o.back) { o.back = by; o.backAt = `${name} ${A.t.toFixed(2)}`; }
      }
      A.beats.forEach((b) => {
        // (`stop`: how long he has stood in the middle of a dash)
        const q = b._dash, k = q?.len > 0.5 ? q.done / q.len : 0, S = (stops.get(b) ?? stops.set(b, { k: 0, t: 0 }).get(b));
        S.t = k > 0.01 && k < 0.55 && k - S.k < 0.002 ? S.t + DT : 0;
        S.k = k;
        if (S.t > 0.08 && !S.told) S.told = !!++o.halts;
      });
      const placed = !a || !(r.root.distanceTo(a.root) < 0.9); // (a blink: he is somewhere else)
      now.forEach((q, j) => {
        if (!placed && q.y < low && was[j].y < low) o.way += Math.hypot(q.x - was[j].x, q.z - was[j].z);
        was[j].copy(q);
      });
      if (d.position.y < 0.01) o.knee = Math.min(o.knee, r.kR.y, r.kL.y);
      past.push(r);
      while (past[0].t < r.t - 0.06) past.shift();
      r.v = {};
      r.g = {};
      if (a && r.root.distanceTo(a.root) < 0.5) {
        let most = 0;
        for (const e of JOINTS) {
          r.v[e] = rel(r, e).distanceTo(rel(a, e));
          r.g[e] = r[e].distanceTo(a[e]);
          if (a.v[e] === undefined) continue;
          const q = Math.abs(r.v[e] - a.v[e]);
          most = Math.max(most, e[0] === 'k' || e[0] === 'f' ? Math.min(q, Math.abs(r.g[e] - a.g[e])) : q);
        }
        if (most > 0.3) o.jumps++;
      }
      A.beats.forEach((b, n) => {
        if (!a || !(a.t < b.impact - 1e-6 && r.t >= b.impact - 1e-6) || b.feint || !b.def?.zone || b.def.clip) return;
        for (const e of endsOf(b.def.part)) o.ends.set(`${name} ${n} ${e}`, d.brain.pin?.pin ? null : rel(r, e));
        const part = b.def.part ?? '';
        if (part === 'palms') {
          const w = ['hR', 'hL'].map((e) => rel(r, e).sub(rel(past[0], e))), k = w[0].length() > w[1].length() ? 0 : 1;
          if (w[1 - k].dot(w[k]) < 0.5 * w[k].lengthSq()) for (const e of ['h', '']) o.idle.add(`${name} ${n} ${e}${'RL'[1 - k]}`);
        }
        if (!/foot|feet|calf|knee|shoulder|elbow|eyes/.test(part)) {
          for (const k of part === 'palms' ? ['R', 'L'] : [part.endsWith('L') ? 'L' : 'R']) {
            const e = at(R.arms[k].fore);
            o.arms.set(`${name} ${n} ${k}`, at(R.arms[k].upper).sub(e).angleTo(at(R.arms[k].fore, 0, -DIM.foreArm, 0).sub(e)) * 57.3);
          }
        }
        const s = Math.sin(d.yaw), c = Math.cos(d.yaw);
        if (d.position.y < 0.01 && !/foot|feet|calf|knee/.test(b.def.part ?? '')) o.front.set(`${name} ${n}`, ['fR', 'fL'].map((e) => ({ on: (r[e].x - r.root.x) * s + (r[e].z - r.root.z) * c, up: r[e].y })));
      });
      a = r;
    }
    R.root.updateMatrixWorld(true);
  }
  if (o.n) o.way /= o.n;
  return o;
}
/** The blade of one run (B) against the other (A): how far it is off the hero's line where the move has it on him (rad, of
 *  the wind-ups), how far the other hand is from its place on the hilt (m), and where. */
function blades(A, B) {
  const o = { off: 0, offAt: '', n: 0, hand: 0, handAt: '', two: 0 };
  for (const [k, a] of A.blade) {
    const b = B.blade.get(k);
    if (!b) continue;
    if (a.wind && Math.abs(a.off) < 0.17 && Math.abs(a.up) < 0.45) {
      o.n++;
      if (Math.abs(b.off) > o.off) { o.off = Math.abs(b.off); o.offAt = k; }
    }
    if (a.hand && b.hand) {
      o.two++;
      const w = a.hand.distanceTo(b.hand);
      if (w > o.hand) { o.hand = w; o.handAt = k; }
    }
  }
  return o;
}
/** At how many blows of one run (B) his front foot is more than a quarter of a metre (x his size) short of where the other
 *  run (A) had it (a blow with both feet on the floor), or still in the air; and the worst of them. */
function planted(A, B, size) {
  const o = { n: 0, short: 0, worst: 0, at: '' };
  for (const [k, a] of A.front) {
    const b = B.front.get(k);
    if (!b || Math.max(a[0].up, a[1].up) > 0.24 * size) continue;
    const f = a[0].on > a[1].on ? 0 : 1, by = a[f].on - Math.max(b[0].on, b[1].on), up = b[b[0].on > b[1].on ? 0 : 1].up;
    o.n++;
    if (by > 0.25 * size || up > 0.14 * size) o.short++;
    if (by > o.worst) { o.worst = by; o.at = k; }
  }
  return o;
}
/** How much further bent the arm that strikes is at the blows of one run (B) than at the other's (A), deg: the most, and where. */
function folded(A, B) {
  const o = { n: 0, most: 0, at: '', was: 0, is: 0 };
  for (const [k, a] of A.arms) {
    const b = B.arms.get(k);
    if (b === undefined || A.idle.has(k)) continue;
    o.n++;
    if (a - b > o.most) { o.most = a - b; o.at = k; o.was = a; o.is = b; }
  }
  return o;
}
/** How far the ends that strike are, at their blows, from where the other run had them (m): the middle one of them all. */
function apart(A, B) {
  const l = [];
  for (const [k, q] of A.ends) if (q && B.ends.get(k) && !A.idle.has(k)) l.push(q.distanceTo(B.ends.get(k)));
  l.sort((x, y) => x - y);
  return { n: l.length, mid: l[l.length >> 1] ?? 0 };
}

/** Circling 3 m off with no move chosen, 4 s: the fastest his speed changed (m/s²), how near and far he went. */
function circle(level, look) {
  const { G, d, p } = stage(level, look, 3);
  const o = { acc: 0, near: 99, far: 0, turns: 0, way: 0 };
  const calm = () => { const b = d.brain; b.gapT = 1e9; b.backCool = b.sideCool = 9; if (b.counter) b.counter.pending = false; };
  Math.random = mulberry32(7);
  d.brain.strafeT = 1.2;
  d.brain.strafeDir = 1;
  d.debug.setAI(true);
  let x = d.position.x, z = d.position.z, vx = 0, vz = 0, dir = 1;
  for (let i = 0; i < 240; i++) {
    p.hp = p.maxHp;
    calm();
    p.debug.teleport(0, -3);
    G.tick(DT);
    const nx = (d.position.x - x) / DT, nz = (d.position.z - z) / DT;
    if (i > 8) o.acc = Math.max(o.acc, Math.hypot(nx - vx, nz - vz) / DT);
    vx = nx;
    vz = nz;
    x = d.position.x;
    z = d.position.z;
    o.way += Math.hypot(nx, nz) * DT;
    const r = Math.hypot(x, z + 3);
    o.near = Math.min(o.near, r);
    o.far = Math.max(o.far, r);
    if (d.brain.strafeDir !== dir) { dir = d.brain.strafeDir; o.turns++; }
  }
  return o;
}

/** His first move whose first blow he walks into (no dash, leap, blink or model's clip): what a step in is tested on. */
const walksIn = (d) => (d.debug.abilities?.() ?? []).filter((a) => (a.phase ?? 1) === 1).map((a) => a.name).find((n) => {
  const m = d.kit.MOVES[n], b = m?.beats?.[0];
  return b && !m.transition && !m.hidden && !m.streak && b.zone && b.close !== 0 && !b.dash && !b.leap && !b.blink && !b.clip && !b.release && !b.cast && !b.travel && !b.flit && !b.draw && !b.stance;
});
/** A step in, the hero 35 degrees off his line and a step further than the blow reaches: what is drawn, frame by frame. */
function lunge(level, look, own = null) {
  const S = stage(level, look, 3), { G, d, p, put } = S, name = walksIn(d);
  if (!name) return null;
  Math.random = mulberry32(5);
  const z = d.kit.MOVES[name].beats[0].zone, r = d.brain._ideal(z) + 1.1, x = r * Math.sin(0.61), y = -r * Math.cos(0.61);
  put(r);
  p.debug.teleport(x, y);
  if (!d.debug.trigger(name)) return null;
  const A = d.brain.act, hit = A.beats[0].impact, R = d.rig, o = { name, jerk: 0, jolt: 0, way: 0, gap: 0, off: 0, down: 9, stands: true, hang: 0, toes: 0, turn: [] };
  let hy = null, hw = null, px = d.position.x, pz = d.position.z, v = null;
  const was = [true, true];
  for (let i = 0; i < 400 && d.brain.act === A; i++) {
    p.hp = p.maxHp;
    p.debug.teleport(x, y);
    G.tick(DT);
    if (d.brain.act !== A) break;
    R.root.updateMatrixWorld(true);
    const wind = A.t < hit - 1e-6, e = R.pelvis.matrixWorld.elements, h = Math.atan2(e[8], e[10]);
    if (wind) {
      // (his turn to the hero: the first part of the wind-up; the blow's own turn comes after it)
      if (hy !== null && A.t < hit * 0.6) {
        const w = wrap(h - hy) / DT;
        if (hw !== null) o.jerk = Math.max(o.jerk, Math.abs(w - hw) * 57.3);
        hw = w;
      }
      const sp = Math.hypot(d.position.x - px, d.position.z - pz) / DT;
      if (v !== null) o.jolt = Math.max(o.jolt, Math.abs(sp - v));
      v = sp;
      o.way += sp * DT;
      o.gap = Math.hypot(d.position.x - x, d.position.z - y);
      o.face = wrap(h - d.yaw);
    }
    hy = h;
    px = d.position.x;
    pz = d.position.z;
    _in.copy(R.root.matrixWorld).invert();
    const F = d.anim.feet;
    if (A.t < hit) o.stands = F[0].lock || F[1].lock;
    ['R', 'L'].forEach((k, j) => {
      const stood = was[j];
      if (wind && F[j].lock && !stood) o.down = hit - A.t; // (the last foot set down before the blow)
      was[j] = F[j].lock;
      _q.setFromRotationMatrix(_m.multiplyMatrices(_in, R.legs[k].foot.matrixWorld));
      const a = new V().setFromMatrixPosition(_m), b = new V(0, -0.066, 0.13).applyQuaternion(_q), f = new V(0, 0, 1).applyQuaternion(_q);
      const g = new V(0, 0, 1).transformDirection(_m.multiplyMatrices(_in, R.pelvis.matrixWorld)), t = wrap(Math.atan2(f.x, f.z) - Math.atan2(g.x, g.z)) * (j ? 1 : -1) * 57.3;
      const q = Math.max(t, -t * 2); // (in: half as far as out)
      o.turn.push(q);
      if (!F[j].lock || d.position.y > 0.01) return;
      if (stood) o.hang = Math.max(o.hang, (a.y + b.y) * (d.drawScale ?? 1)); // (the frame it is set down in it is still coming)
      // (`own`, the move without the layer: a kick that whirls on the ball of a foot has it wound up itself; Tian Lei's 55 in)
      if (i > 12 && !(q < (own?.turn[o.turn.length - 1] ?? 0) + 10)) o.toes = Math.max(o.toes, q);
    });
  }
  return o;
}

/** The same moves played by one setting (B) and with the switch off (A). */
function compare(A, B) {
  const o = { same: 0, n: 0, off: 0, hand: 0, tip: 0, foot: 0, before: 0, turned: 0, blows: 0, jump: 0, still: 0, bad: 0, played: 0, was: 0, sway: 0 };
  for (const name in A.takes) {
    const a = A.takes[name], b = B.takes[name];
    if (!a || !b) continue;
    o.played++;
    const len = Math.min(a.rows.length, b.rows.length);
    if (a.rows.length !== b.rows.length) o.off++;
    for (let i = 0; i < len; i++) {
      const p = a.rows[i], q = b.rows[i];
      o.n++;
      if (p.root.distanceTo(q.root) < 1e-9 && Math.abs(p.yaw - q.yaw) < 1e-9 && p.t === q.t && p.rolls === q.rolls) o.same++;
    }
    a.beats.forEach((x, i) => { if (x.impact !== b.beats[i]?.impact) o.off++; });
    for (const x of a.beats) {
      if (x.feint || !x.zone) continue;
      const i = a.rows.findIndex((r) => r.t >= x.impact - 1e-6);
      if (i < 1 || i >= len) continue;
      const p = a.rows[i], q = b.rows[i];
      o.blows++;
      o.before += twist(a.rows, x.impact);
      o.turned += twist(b.rows, x.impact);
      o.was += sway(a.rows, x.impact);
      o.sway += sway(b.rows, x.impact);
      // the limb that strikes: the one that travels furthest in the last 0.1 s as the move has it
      let k = 'hR', far = -1;
      for (const e of ['hR', 'hL', 'fR', 'fL']) {
        let way = 0;
        for (let m = i; m > 0 && a.rows[m].t > x.impact - 0.1; m--) way += rel(a.rows[m], e).distanceTo(rel(a.rows[m - 1], e));
        if (way > far) { far = way; k = e; }
      }
      if (k[0] !== 'f') {
        o.hand = Math.max(o.hand, p[k].distanceTo(q[k]));
        if (k === 'hR' && p.tip.distanceTo(p.hR) > 0.3) o.tip = Math.max(o.tip, p.tip.distanceTo(q.tip));
      }
      for (const e of ['fR', 'fL']) if (e === k || p[e].y - p.root.y < 0.16) o.foot = Math.max(o.foot, p[e].distanceTo(q[e]));
    }
    const sa = smooth(a.rows), sb = smooth(b.rows);
    o.jump = Math.max(o.jump, sb.jump - sa.jump * 1.15);
    o.still = Math.max(o.still, sb.still);
    o.bad += sb.bad;
  }
  for (const k of ['before', 'turned', 'was', 'sway']) o[k] /= o.blows || 1;
  return o;
}
/** How far his head goes to and fro along his line, over where he stands, through a blow (m). */
function sway(rows, t) {
  let lo = 9, hi = -9;
  for (const r of rows) {
    if (r.t < t - 0.5 || r.t > t + 0.3) continue;
    const h = rel(r, 'head'), f = h.x * Math.sin(r.yaw) + h.z * Math.cos(r.yaw);
    lo = Math.min(lo, f);
    hi = Math.max(hi, f);
  }
  return hi > lo ? hi - lo : 0;
}

/** `secs` of a real fight, his AI on: the hero strikes and guards, and every so often he is struck in the middle of a
 *  move (a step half taken, a blow half thrown). `pops`: frames in which a joint's speed jumps by more than 0.3 m a frame
 *  (a leg's: over the floor and under him both), but for the first of a clash or a guard, which is its contact.
 *  `step`: the fastest a foot goes over the floor in a step (m/s, his own speed off it). */
function live(level, look, secs) {
  setLook('bossBody', look);
  const G = H.build(level), { game, input } = G, d = game.dragon, p = game.player, o = { pops: 0, bad: 0, step: 0, acts: new Set(), hit: 0, worst: '' };
  G.allowHitstop = true;
  G.run(0.2);
  game.flow.debug.toState('boss');
  p.debug.god = true;
  G.run(0.3);
  p.debug.teleport(d.position.x, d.position.z - 3);
  Math.random = mulberry32(11);
  let a = null, was = -1, next = 1.1;
  for (let i = 0; i < secs * 60; i++) {
    p.hp = p.maxHp;
    d.hp = Math.max(d.hp, d.maxHp * 0.7);
    const k = i % 150;
    if (k === 20 || k === 35 || k === 50) input.click?.(0);
    if (k === 80) input.press?.(2);
    if (k === 110) input.up?.(2);
    if (i / 60 > next && d.mode === 'act') {
      next = i / 60 + 1.7;
      if (d.brain.startReact(o.hit % 2 ? 'stagger' : 'flinch')) o.hit++;
    }
    G.tick(DT);
    if (game.time === was) continue; // (frozen)
    was = game.time;
    const r = pose(d), by = r.root, state = d.brain.act?.name ?? d.brain.react?.kind ?? d.mode;
    if (d.mode === 'act') o.acts.add(state);
    r.v = {};
    r.g = {};
    r.on = d.anim.feet.map((F) => F.init && !F.lock && F.mode === 1);
    if (a && by.distanceTo(a.root) < 0.5) {
      let most = 0, who = '';
      for (const e of JOINTS) {
        const v = rel(r, e).distanceTo(rel(a, e)), g = r[e].distanceTo(a[e]);
        if (!Number.isFinite(v)) o.bad++;
        r.v[e] = v;
        r.g[e] = g;
        if (a.v[e] === undefined) continue;
        let q = Math.abs(v - a.v[e]);
        if (e[0] === 'k' || e[0] === 'f') q = Math.min(q, Math.abs(g - a.g[e]));
        if (q > most) { most = q; who = e; }
        if (e[0] === 'f' && r.on[+(e === 'fL')] && a.on?.[+(e === 'fL')]) o.step = Math.max(o.step, (g - by.distanceTo(a.root)) / DT);
      }
      if (most > 0.3 && !(d.mode === 'react' && d.brain.react.t < 0.06)) { o.pops++; o.worst = `${who} ${(most * 100).toFixed(0)} cm in ${state}`; }
    }
    a = r;
  }
  return o;
}

for (const L of LEVELS) {
  const id = L.id;
  if ((only && !only.includes(id)) || skip.includes(id)) continue;
  const A = fight(id, '0');
  if (!A) {
    out(`ok   ${id}: not a duelist's rig, no layer there`);
    continue;
  }
  assert(A.live === 0 && !A.turned && !A.footV && !A.stepOn, `${id} OFF: nothing of the layer runs`);
  const a = compare(A, fight(id, DRAWN)), b = compare(A, fight(id, `${DRAWN},b`));
  assert(a.played > 0 && a.blows > 0, `${id}: ${a.played} moves, ${a.blows} blows played`);
  for (const [n, o] of [['a', a], ['b', b]]) {
    assert(o.same === o.n && o.off === 0, `${id} FIGHT ${n}: root, clock, impacts and RNG the same on ${o.same} of ${o.n} frames`);
    assert(o.hand < 0.02 && o.tip < 0.03, `${id} HIT ${n}: at the contact the hand is ${(o.hand * 100).toFixed(1)} cm from the move's own place, the blade's point ${(o.tip * 100).toFixed(1)}`);
    if (!FLIES.has(id)) assert(o.foot < 0.05, `${id} HIT ${n}: his feet at the contact moved ${(o.foot * 100).toFixed(1)} cm at most`);
    assert(o.turned > o.before + 3, `${id} BODY ${n}: the hips and the chest turned ${o.before.toFixed(0)} -> ${o.turned.toFixed(0)} deg against each other`);
    // (the pose of a warned blow is held, so that it is read, and only his weight goes on sinking: `a` sinks half as far)
    assert(o.still < (n === 'a' ? 0.2 : 0.12), `${id} BODY ${n}: longest dead still ${o.still.toFixed(2)} s`);
    assert(o.bad === 0 && o.jump < (n === 'a' ? 0.03 : 0.045), `${id} CLEAN ${n}: every joint a number, worst new snap ${(Math.max(0, o.jump) * 100).toFixed(1)} cm in a frame`);
  }
  assert(b.sway > a.sway * 1.15, `${id} BODY b: his head travels ${(a.was * 100).toFixed(0)} -> ${(a.sway * 100).toFixed(0)} (a), ${(b.sway * 100).toFixed(0)} cm (b) over his feet through a blow`);

  const L0 = lunge(id, '0'), L1 = L0 && lunge(id, 'a', L0);
  if (L0 && L1) {
    assert(L1.jerk < L0.jerk * 0.75, `${id} TURN (${L0.name}): his hips' turn jumps by ${L0.jerk.toFixed(0)} -> ${L1.jerk.toFixed(0)} deg/s in a frame`);
    assert(Math.abs(L1.gap - L0.gap) < 0.12 && Math.abs(L1.way - L0.way) < 0.12, `${id} LUNGE: ${L0.way.toFixed(2)} -> ${L1.way.toFixed(2)} m in, ${L0.gap.toFixed(2)} -> ${L1.gap.toFixed(2)} m off him at the blow`);
    assert(L1.jolt < L0.jolt * 0.8 || L1.jolt < 0.7, `${id} LUNGE: his speed jumps by ${L0.jolt.toFixed(1)} -> ${L1.jolt.toFixed(1)} m/s in a frame`);
    if (!FLIES.has(id)) {
      assert(L1.stands && L1.down > 0.01 && L1.down < 0.13, `${id} LUNGE: his foot is down ${L1.down.toFixed(2)} s before the blow (was ${L0.down > 8 ? 'none' : L0.down.toFixed(2)})`);
      // (up to 5 cm of it, for a man of size 1, is the reach that closes the last gap to the hero over planted feet, for a
      // frame or two after this layer: duelist._reachStep, react.js)
      assert(L1.hang < 0.05 * size(id), `${id} GROUND: a standing foot is ${(Math.max(0, L0.hang) * 100).toFixed(0)} -> ${(Math.max(0, L1.hang) * 100).toFixed(0)} cm off the floor at most`);
      assert(L1.toes < 68, `${id} GROUND: his toes turn ${L0.toes.toFixed(0)} -> ${L1.toes.toFixed(0)} deg from his hips at most`);
    }
  } else out(`ok   ${id}: no blow he walks into`);
  const K0 = knock(id, '0'), K1 = knock(id, 'steps');
  if (K0.kind && K0.travel > 0.2) {
    assert(Math.abs(K1.travel - K0.travel) < 1e-6, `${id} STEPS: knocked back as far as before (${K1.travel.toFixed(2)} m)`);
    assert(K1.slide < K0.slide * 0.5, `${id} STEPS: his feet slid ${K0.slide.toFixed(2)} -> ${K1.slide.toFixed(2)} m on the ground`);
  }
  const G0 = attacks(id, '0'), G1 = attacks(id, 'b'), E = apart(G0, G1);
  // (under 0.35: a low kick, a sweep over the floor, is the move's own)
  assert(G1.way < (G0.way > 1 ? G0.way * 0.5 : Math.max(0.35, G0.way * 1.05)), `${id} SKATE: his feet slide ${(G0.way * 100).toFixed(0)} -> ${(G1.way * 100).toFixed(0)} cm over the floor in an attack`);
  // (his clips' own jumps: the limb memory mends the same ones, ADR-limb-memory, so the two together are held to his clips as they
  // are, with neither)
  setLook('limbs', '0');
  const own = attacks(id, '0').jumps;
  setLook('limbs', null);
  assert(G1.jumps <= own + 1, `${id} JUMPS: ${own} -> ${G1.jumps} frames of his ${G1.n} attacks in which a joint jumps (${G0.jumps} with the limb memory alone)`);
  assert(E.n > 0 && E.mid < 0.03, `${id} BLOWS: the end that strikes is ${(E.mid * 100).toFixed(1)} cm from the move's own place at the blow (the middle one of ${E.n})`);
  const B = folded(G0, G1);
  if (B.n) assert(B.most < 8, `${id} ELBOW: the arm that strikes is ${B.most.toFixed(0)} deg more bent than the move has it at most, of ${B.n} blows${B.at ? ` (${B.at}: ${B.was.toFixed(0)} -> ${B.is.toFixed(0)})` : ''}`);
  assert(G1.knee > 0.05 * size(id), `${id} KNEES: ${(G0.knee * 100).toFixed(0)} -> ${(G1.knee * 100).toFixed(0)} cm over the floor at the lowest`);
  const K = [G0, G1].map((g) => g.bent / Math.max(1, g.stood));
  if (!FLIES.has(id)) assert(K[1] < Math.max(0.12, K[0] * 0.4), `${id} ANKLE: the foot he stands on behind him bends more than an ankle does in ${(K[0] * 100).toFixed(0)} -> ${(K[1] * 100).toFixed(0)} % of ${G1.stood} frames`);
  // (or what the move's own pose has)
  const over = [...G1.knees].map(([n, v]) => [v - Math.max(50, (G0.knees.get(n) ?? 0) + 5), v, n]).sort((x, y) => y[0] - x[0])[0];
  if (over && !FLIES.has(id)) assert(over[0] < 0, `${id} ANKLE: the one in front of him, ${(G0.knees.get(over[2]) ?? 0).toFixed(0)} -> ${over[1].toFixed(0)} deg at most where it bends furthest past its move's own (${over[2]})`);
  const N = planted(G0, G1, size(id));
  if (N.n) assert(N.short === 0, `${id} PLANT: at ${N.short} of ${N.n} blows his front foot is short of its place or in the air${N.at ? ` (${(N.worst * 100).toFixed(0)} cm at most: ${N.at})` : ''}`);
  assert(G1.halts === 0, `${id} DASH: he stops dead in the middle of ${G0.halts} -> ${G1.halts} dashes`);
  const W = blades(G0, G1);
  if (W.n) assert(W.off < 0.26, `${id} POINT: a blade the move has on the hero is ${(W.off * 57.3).toFixed(0)} deg off him at most in the wind-up (${W.offAt})`);
  if (W.two) assert(W.hand < 0.07, `${id} HILT: the other hand is ${(W.hand * 100).toFixed(1)} cm from its place on the hilt at most (${W.handAt})`);
  if (!FLIES.has(id)) assert(G1.back < Math.max(0.27 * size(id), G0.back * 1.25), `${id} STAND: his hips are ${(G0.back * 100).toFixed(0)} -> ${(G1.back * 100).toFixed(0)} cm behind both his feet at most${G1.backAt ? ` (${G1.backAt})` : ''}`);
  const C0 = circle(id, '0'), C1 = circle(id, 'foot'), walk = L.id && C0.way / 4;
  const most = (walk * 1.4) / BODY.foot.walk;
  // (Halcyon's landing, ?halTouch=b, gives his footwork weight of its own: with the layer off he is under the limit already)
  assert(C1.turns > 0 && C1.acc < most && (C0.acc < most || C1.acc < C0.acc * 0.25), `${id} FOOT: turning round, his speed changes at ${C0.acc.toFixed(0)} -> ${C1.acc.toFixed(0)} m/s2`);
  const F0 = live(id, '0', 14), F1 = live(id, 'b', 14);
  if (process.env.DBG) out(`     ${id} LIVE: ${[F0, F1].map((f) => JSON.stringify({ ...f, acts: f.acts.size })).join(' -> ')}`);
  assert(F1.bad === 0 && F1.acts.size > 2 && F1.hit > 3, `${id} LIVE: ${F1.acts.size} moves in a real fight, struck in the middle of ${F1.hit}: every joint a number`);
  assert(F1.pops <= F0.pops + 6, `${id} LIVE: ${F0.pops} -> ${F1.pops} frames in which a joint jumps${F1.worst ? ` (${F1.worst})` : ''}`);
  assert(F1.step < 20, `${id} LIVE: his quickest step goes ${F0.step.toFixed(0)} -> ${F1.step.toFixed(0)} m/s faster than he does`);
  assert(C1.near > C0.near - 0.5 && C1.far < C0.far + 0.5, `${id} FOOT: he keeps to his circle (${C0.near.toFixed(1)}..${C0.far.toFixed(1)} -> ${C1.near.toFixed(1)}..${C1.far.toFixed(1)} m)`);
}
setLook('bossBody', null);
out(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);
