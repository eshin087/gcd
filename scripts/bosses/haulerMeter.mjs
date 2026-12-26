// The Hauler's body measured, headless: the joints the fight is played on (OLD) and the drawn ones his plates hang on
// (NEW, hauler/drawn.js, `?anatomy=` with the piece `hauler`), in the same frames of the same run.
//
//   node scripts/bosses/haulerMeter.mjs [--moves=all|a,b|none] [--states=all|spot|a,b] [--phases=1,2,3] [--look=a]
//        [--dist=4.2] [--trace=1] [--joints=1] [--json=out.json] [--root=<checkout>]
//   node scripts/bosses/haulerMeter.mjs --cuts=all|parry,break,out,gait,killed,death,fold|break:tAxe@1,... [--phases=1] [--every]
//        his moves cut short (`cuts`, `cut`): every run of a group, or the ones named; those over the bars (--every: all of them)
//
// Per take and body:
//   under   the deepest any plate goes under the road (m), when, and which joint carries it; `f` frames over 0.06
//   jump    the most a joint leaves the way it was going in one frame (m: where it is less where the last two frames would have
//           it), over the road, with his root's own way taken off or with his hips', the least of them; `f` frames over 0.35. Not
//           measured: the limb that strikes as its blow lands (it stops there; a missile nose first in the road, all of him) and
//           what is out of the picture (the missile turns over 24 m up). fast: the most it moves in a frame (a thrown fist's)
//   slide   the most a planted sole is pulled along the road in a frame (the least any point of it that is on the road, within
//           .02 m, in both frames moves), `f` frames over 0.03; a skid he makes on purpose (drawn.skid) is counted apart
//   float   the longest he hangs in the air on his feet or wheels with nothing under him (s)
//   twist   the most his hips turn past a planted foot (deg)
//   legs    how near one lower leg comes to the other while he is a robot (m; shin and foot as lines, each some .3 m thick)
//   hits    each blow of his body (a fist, a foot, a front): how far the striking part's plates are from the hero's body (m)
//
// tests/integration/haulerMotion.mjs asserts the bars with the same functions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MOVES = ['haymaker', 'combo', 'stomp', 'tJab', 'tOverhand', 'tString', 'tWheel', 'tAxe', 'cannon', 'missiles', 'charge', 'convoy', 'barrage', 'salvo', 'dive', 'wheelie', 'cruise', 'drift'];
export const STATES = ['stand', 'approach', 'circle', 'chase', 'pass', 'behind', 'break', 'recoil', 'intro', 'death', 'stopshort', 'weave'];
/** His folds with no move round them, as the boss review records them (scripts/bosses/lab): at the first phase's pace, out of the
 *  run he is on when his mind is off, or back out of the form he has just folded into. */
export const FORMS = ['truck', 'jet', 'tank', 'heli', 'bike', 'missile', 'car'], SPOT = FORMS.flatMap((f) => [`robot-${f}`, `${f}-robot`]);
const STRIKES = new Set(MOVES.slice(10));
/** What the drawn body is held to (metres, seconds, degrees; tests/integration/haulerMotion.mjs). */
export const BAR = { under: 0.06, slide: 0.03, float: 0.1, jump: 0.35, twist: 75, legs: 0.4 };
const DT = 1 / 60;
const PI = Math.PI;

/** The Hauler's joints by what they are, on either rig. */
const JOINTS = [
  ['pelvis', 'Hips', 'hips'], ['chest', 'Spine2', 'waist'], ['head', 'Head', 'head'],
  ...[['L', 'Left'], ['R', 'Right']].flatMap(([s, S]) => [
    ['shoulder' + s, S + 'Arm', 'sh' + s], ['elbow' + s, S + 'ForeArm', 'el' + s], ['hand' + s, S + 'Hand', 'fist' + s],
    ['hip' + s, S + 'UpLeg', 'hip' + s], ['knee' + s, S + 'Leg', 'kn' + s], ['ankle' + s, S + 'Foot', 'an' + s],
  ]),
];

/** The game's modules of a checkout, a fight's floor and the takes. */
export async function meter(ROOT, o = {}) {
  const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
  const { makeHarness, mulberry32 } = await imp('tests/integration/moveHarness.mjs');
  const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
  const H = await makeHarness(ROOT);
  const T = H.THREE, { TUNING } = await imp('src/entities/enemies/hauler/tuning.js');
  const V = () => new T.Vector3();

  // ---------------------------------------------------------------- the plates, as a few far points of each joint
  const DIRS = [];
  for (let i = 0, n = 220; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * PI * (3 - Math.sqrt(5));
    DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  /** The farthest vertices of a joint's plates each way (in the joint's own frame): enough to know its lowest point. */
  function far(meshes) {
    const best = DIRS.map(() => [-1e9, 0, 0, 0]), v = V();
    for (const m of meshes) {
      m.updateMatrix();
      const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m.matrix);
        for (let k = 0; k < DIRS.length; k++) {
          const d = DIRS[k], s = v.x * d[0] + v.y * d[1] + v.z * d[2], b = best[k];
          if (s > b[0]) (b[0] = s), (b[1] = v.x), (b[2] = v.y), (b[3] = v.z);
        }
      }
    }
    const seen = new Set(), out = [];
    for (const b of best) {
      const k = b.slice(1).map((x) => x.toFixed(4)).join();
      if (!seen.has(k)) seen.add(k), out.push(b[1], b[2], b[3]);
    }
    return new Float32Array(out);
  }
  /** Both rigs' joints with what hangs on them: { name, a: the old joint, pts }. Read before the piece is ever on. */
  function rigOf(h) {
    const list = [], muzzle = new Set(h.cannonVisual?.segments ?? []);
    const named = new Map(Object.entries(h.J).map(([n, x]) => [x, n]));
    named.set(h.head, 'head');
    const add = (a, name, rig, i) => {
      const meshes = a.children.flatMap((c) => (c.isMesh ? [c] : muzzle.has(c) ? c.children.filter((x) => x.isMesh) : []));
      list.push({ name, rig, a, i, pts: meshes.length ? far(meshes) : null });
    };
    h.tripo.bones.forEach((b, i) => add(b, h.tripo.names[i], 'robot', i));
    (function walk(x) {
      add(x, named.get(x) ?? x.name, 'block', -1);
      for (const c of x.children) if (!c.isMesh && !muzzle.has(c)) walk(c);
    })(h.J.hips);
    return list;
  }

  const seen = (x, root) => {
    for (let p = x; p && p !== root; p = p.parent) if (!p.visible) return false;
    return true;
  };
  /** The lowest point of a joint's plates and (`all`) every point of them in the world. */
  function low(pts, e, out) {
    let y = 1e9, k = 0;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], q = pts[i + 1], z = pts[i + 2], h = e[1] * x + e[5] * q + e[9] * z + e[13];
      if (h < y) y = h;
      if (out) (out[k++] = e[0] * x + e[4] * q + e[8] * z + e[12]), (out[k++] = h), (out[k++] = e[2] * x + e[6] * q + e[10] * z + e[14]);
    }
    return y;
  }

  // ---------------------------------------------------------------- a floor to play a take on
  /** The level's fight up, he and the hero on their marks. `look` the switch, `exact` the drawn joints a copy of the old. */
  function stage(look, opt = {}) {
    setLook('anatomy', '0');
    const G = H.build('interchange', { bossSeed: opt.seed ?? 1 }), { game } = G, d = game.dragon, h = d.h, p = game.player;
    const rig = rigOf(h);
    setLook('anatomy', look);
    G.run(0.2);
    game.flow.debug.toState('boss');
    p.debug.god = true;
    d.debug.setAI(false);
    G.run(0.3);
    return { G, game, d, h, p, rig, T };
  }
  const setPhase = (S, n) => {
    if (S.d.phase !== n) S.d.enterPhase(n);
    S.G.run(0.4);
  };
  function home(S, dist, run = false) {
    const { G, d, h, p } = S;
    d.debug.setAI(false);
    G.input.release('KeyW');
    for (let i = 0; i < 400 && (d.move || d.broken); i++) G.tick(DT);
    for (let i = 0; i < 200 && h.mode !== 'robot'; i++) { if (!h.clip) h.unfold(); calm(S), G.tick(DT); }
    d.position.set(0, 0, -dist / 2);
    d.yaw = 0;
    h.show(0, -dist / 2, 0);
    for (let i = 0; i < 45; i++) {
      p.debug.teleport(0, run ? h.z + dist : dist / 2);
      p.yaw = PI;
      p.debug.heal?.();
      if (!run) d._recoilT = 0.1; // (his mind off, his root would still glide to the hero, with no step)
      G.tick(DT);
    }
    if (!run) d._recoilT = d._v0 = 0;
  }
  const calm = (S) => { S.d._strikeT = S.d._thinkT = 9; };
  const saw = (u) => 1 - Math.abs(((((u + 0.25) % 1) + 1) % 1) * 2 - 1) * 2; // (between -1 and 1, one there and back per unit)
  const put = (S, x, z, yaw) => { S.p.debug.teleport(x, z); S.p.yaw = yaw; };
  const TAKES = {
    stand: { secs: 8, dist: 7 },
    approach: { secs: 4, dist: 14, ai: 1 },
    circle: { secs: 4, dist: 5, ai: 1, hero: (S, i) => { const a = i * DT * 1.5; put(S, S.h.x + Math.sin(a) * 5, S.h.z + Math.cos(a) * 5, a + PI); } },
    chase: { secs: 3.6, dist: 8, ai: 1, hero: (S, i) => { if (i < 110) put(S, 0, 4 + i * DT * 7, 0); } },
    pass: { secs: 3, dist: 10, ai: 1, hero: (S, i) => put(S, 1.6, 5 - i * DT * 7, PI) },
    behind: { secs: 2.4, dist: 5, ai: 1, start: (S) => put(S, 0.2, S.h.z - 5, 0) },
    // (from side to side before him, turning round every .55 s at 6.5 m/s, now nearer and now farther)
    weave: { secs: 4, dist: 6, ai: 1, hero: (S, i) => put(S, 1.8 * saw((i * DT) / 1.1), 3 + saw((i * DT) / 1.7 + 0.3), PI) },
    // (his mind picks a blow while he runs: the root stops dead there)
    stopshort: { secs: 3, dist: 20, ai: 1, hero: (S, i) => { if (S.h.z > S.p.position.z - 8 && !S.cut) (S.cut = true), S.d.debug.trigger('tJab'); }, start: (S) => { S.cut = false; } },
    break: { secs: 4.4, dist: 5, start: (S) => S.d.debug.postureBreak() },
    recoil: { secs: 1.6, dist: 5, start: (S) => { S.d.debug.trigger('haymaker'); S.par = 0; }, hero: (S) => { if (S.par === 0 && S.d.move?.t > 0.86) (S.par = 1), S.d.onParried({ tell: 'normal', last: true }); } },
    intro: { secs: 4, dist: 7, start: (S) => { S.d.debug.reset(); S.G.run(0.1); S.d.debug.wake(); } },
    death: { secs: 3.4, dist: 5, start: (S) => S.d.debug.kill() },
  };
  const spot = (S, clip) => { calm(S); S.h.clipRate = TUNING.foldRate[0]; S.h.play(clip); };
  for (const f of FORMS) {
    const to = 'to' + f[0].toUpperCase() + f.slice(1);
    TAKES[`robot-${f}`] = { secs: 1.2, dist: 9, run: 1, start: (S) => spot(S, to), hero: calm };
    TAKES[`${f}-robot`] = {
      secs: 1.6, dist: 9, run: 1, hero: calm,
      start: (S) => { spot(S, to); for (let i = 0; i < 90 && (S.h.mode !== f || S.h.clip); i++) calm(S), S.G.tick(DT); for (let i = 0; i < 20; i++) calm(S), S.G.tick(DT); spot(S, f + 'ToRobot'); },
    };
  }

  /** What strikes, by the part a blow is read from (boss.js `_part`), as the joints of the robot that carry its plates. */
  const PARTS = { fistL: /^Left(Hand|ForeArm)$/, fistR: /^Right(Hand|ForeArm)$/, footR: /^Right(Foot|ToeBase|Leg)$/, heelR: /^Right(Foot|ToeBase|Leg)$/, ring: /^Right(Foot|ToeBase)$/, body: /./, nose: /./ };
  const LIMBS = { fistL: /^(hand|elbow)L$/, fistR: /^(hand|elbow)R$/, footR: /^(ankle|knee)R$/, heelR: /^(ankle|knee)R$/, ring: /^(ankle|knee)R$/, nose: /./ };
  /** Blows that are his body landing on the hero and do not say so (hitPlayer's `melee`), and what of it lands. */
  const LANDS = { salvo: 'body', cruise: 'nose' };
  /** From the hero's body (a post .3 m thick, his shins to his head) to the nearest point of what strikes (m), and that point. */
  function near(B, part, hero) {
    let d = 1e9, at = null;
    for (const [k, P] of Object.entries(B.pts)) {
      const [rig, name] = k.split(':');
      if (part !== 'body' && part !== 'nose' && (rig !== 'robot' || !PARTS[part]?.test(name))) continue;
      for (let i = 0; i < P.length; i += 3) {
        const y = P[i + 1], m = Math.hypot(P[i] - hero[0], P[i + 2] - hero[1], y > 1.6 ? y - 1.6 : y < 0.3 ? 0.3 - y : 0) - 0.3;
        if (m < d) (d = m), (at = [P[i], y, P[i + 2]]);
      }
    }
    return at ? { d: Math.max(0, d), at } : null;
  }

  const reach = (n) => (STRIKES.has(n) ? 14 : n === 'cannon' ? 12 : 4.2);

  // ---------------------------------------------------------------- one take, frame by frame
  /**
   * Plays a move or a state and reads both bodies in every frame. Returns { name, phase, frames: [f], hits: [..] } with, per
   * frame, for `o` (old) and `n` (drawn): joints {name: [x, y, z]}, low (the lowest point of each joint's plates), soles;
   * a hit: { i, t, part, tell, o: { d, at }, n: { d, at } } (`near`).
   */
  function take(S, name, opt = {}) {
    const { G, d, h, p, rig } = S, st = opt.st ?? TAKES[name], move = !st;
    const dist = opt.dist ?? (st ? st.dist : reach(name));
    home(S, dist, st?.run);
    const F = [], hits = [], body = { o: null, n: null };
    let hit = null;
    const { _strikeMelee, hitPlayer } = d;
    d._strikeMelee = function (m, b, i) { hit = { part: b.part, tell: b.tell }; return _strikeMelee.call(this, m, b, i); };
    d.hitPlayer = function (o) { if (o.melee || LANDS[o.attack]) hit ??= { part: LANDS[o.attack] ?? 'body', tell: o.tell }; return hitPlayer.call(this, o); };
    if (move) {
      if (d.debug.trigger(name) === false) return null;
    } else {
      if (st.ai) d.debug.setAI(true);
      st.start?.(S);
    }
    const n = opt.frames ?? (st ? Math.round(st.secs * 60) : 900);
    let after = 0;
    for (let i = 0; i < n; i++) {
      if (st) {
        st.hero?.(S, i);
        if (st.ai) calm(S);
      }
      hit = null;
      const t0 = G.game.time;
      G.tick(DT);
      p.hp = p.maxHp;
      const D = h.drawn, f = { i, t: (i + 1) * DT, dt: G.game.time - t0, mode: h.mode, clipU: h.clip ? h.clipT / h.clip.dur : 0, mt: d.move?.t ?? -1, stage: d.move?.stage ?? '', state: d.state, x: h.x, y: h.alt, z: h.z, yaw: h.yaw, speed: h.speed, walk: h.walk, skid: !!D?.skid, hero: [p.position.x, p.position.z] };
      for (const who of ['o', 'n']) {
        const on = who === 'o' || !D, B = { J: {}, low: {}, min: 9, minK: '', pts: {} };
        const show = { robot: on ? h.tripo.shown : D.robot.visible, block: on ? !h.tripo.shown : D.block.visible };
        for (const j of rig) {
          if (!show[j.rig]) continue;
          const node = on ? j.a : D.twin(j.a), e = node.matrixWorld.elements;
          if (!on && !seen(node, D.stage)) continue;
          const drawn = on || !node.art || node.art.visible;
          B.J[j.rig + ':' + j.name] = [e[12], e[13], e[14], drawn];
          if (!j.pts || !drawn) continue;
          const E = on || !node.art ? e : node.art.matrixWorld.elements;
          const sole = j.rig === 'robot' && /Foot|Toe/.test(j.name), keep = sole || opt.points || hit;
          const q = keep ? new Float32Array(j.pts.length) : null, y = low(j.pts, E, q);
          B.low[j.rig + ':' + j.name] = y;
          if (q) B.pts[j.rig + ':' + j.name] = q;
          if (y < B.min) (B.min = y), (B.minK = j.name);
        }
        for (const [k, a, b] of JOINTS) {
          const r = B.J['robot:' + a], q = B.J['block:' + b];
          B[k] = r && (r[3] || !q) ? r : q ?? r;
        }
        // (the block rig has no joint in its chest: where the robot's would be, up its waist)
        if (B.chest && B.chest === B.J['block:waist']) {
          const e = (on ? h.J.waist : D.J.waist).matrixWorld.elements, u = (on ? h.J.shL : D.J.shL).position.y * 0.775;
          B.chest = [e[12] + e[4] * u, e[13] + e[5] * u, e[14] + e[6] * u, true];
        }
        // (the drawn head goes into the chest and comes out of it: in there it is not measured)
        if (!on && !B.J['robot:Head']?.[3]) B.head = null;
        B.robot = show.robot;
        body[who] = B;
      }
      f.o = body.o;
      f.n = body.n;
      if (hit) hits.push({ i, t: f.t, part: hit.part, tell: hit.tell, o: near(body.o, hit.part, f.hero), n: near(body.n, hit.part, f.hero) });
      F.push(f);
      if (move && !d.move) { if (++after > (opt.tail ?? 40)) break; }
      if (st?.stop?.(i)) break;
    }
    delete d._strikeMelee;
    delete d.hitPlayer;
    d.debug.setAI(false);
    if (name === 'death' || name === 'break' || name === 'intro') d.debug.reset(), d.debug.startFight(), G.run(0.1);
    return { name, phase: d.phase, frames: F, hits, dist };
  }

  // ---------------------------------------------------------------- a move cut short
  /**
   * `spec`: what:name@at. what: parry | break | death, or, broken where he stands and `at` seconds later: exec (the hero's
   * finisher ends the break) | killed; name: a move, walk, run or stand; at: seconds into it, #1 the second blow as it lands,
   * +10 frames after the vehicle is the robot again. Returns the take from two frames before the cut (`cut`: the frame it came
   * in), or null if it never came to that. He stands again after it, in the phase he was in.
   */
  function cut(S, spec) {
    const m = /^(\w+):(\w+)@([#+]?)([\d.]+)$/.exec(spec);
    if (!m) throw new Error('no cut ' + spec);
    const { d, h, G } = S, [, what, n, by] = m, t = Number(m[4]), ph = d.phase, gait = n === 'walk' || n === 'run', late = what === 'exec' || what === 'killed';
    let k = -1, back = -1, form = false;
    const due = (i) => {
      if (by === '#') return (d.move?.struck.filter(Boolean).length ?? 0) > t;
      if (by === '+') {
        if (h.mode !== 'robot') form = true;
        else if (form && back < 0) back = i;
        return back >= 0 && i - back >= t;
      }
      return late || (i * DT >= t && (gait || n === 'stand' || !!(d.move || h.act)));
    };
    const long = what === 'parry' ? 130 : what === 'death' ? (STRIKES.has(n) ? 330 : 220) : 260;
    const st = {
      dist: n === 'run' ? 16 : n === 'walk' ? 8 : reach(n), ai: gait,
      start: () => { if (!gait && n !== 'stand') d.debug.trigger(n); },
      hero: (_, i) => {
        if (k < 0 && due(i)) {
          k = i;
          if (what === 'parry') d.onParried({ tell: 'normal', last: true });
          else if (what === 'death') d.debug.kill();
          else d._break();
        } else if (late && k >= 0 && i === k + Math.max(1, Math.round(t * 60))) {
          if (what === 'killed') d.debug.kill();
          else (d.hp = d.maxHp), d.onExecute({ damage: 1 });
        }
      },
      stop: (i) => (k < 0 ? i > 420 : i - k > long + (late ? t * 60 : 0)),
    };
    const R = take(S, spec, { st, frames: 1200 });
    d.debug.reset();
    d.debug.startFight();
    G.run(0.1);
    if (d.phase !== ph) setPhase(S, ph);
    if (k < 0) return null;
    const a = Math.max(0, k - 2);
    return { ...R, phase: ph, cut: k, frames: R.frames.slice(a), hits: R.hits.map((x) => ({ ...x, i: x.i - a })) };
  }
  /** The cuts of a group. */
  function cuts(group) {
    const melee = MOVES.slice(0, 8), robot = MOVES.slice(0, 10), folds = MOVES.slice(10), each = (what, list, at) => list.flatMap((n) => at.map((t) => `${what}:${n}@${t}`));
    const start = Array.from({ length: 12 }, (_, i) => ((24 + i * 4) / 60).toFixed(3));
    return {
      parry: () => each('parry', melee, ['#0']).concat(each('parry', ['combo', 'tString'], ['#1'])),
      break: () => each('break', robot, [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.2, 1.4, 1.7]),
      out: () => each('break', folds, ['+0', '+2', '+5', '+10', '+16', '+24', '+34', '+48']), // (a break waits for the robot: this is where it comes)
      gait: () => ['break', 'death'].flatMap((w) => each(w, ['walk', 'run'], start)),
      killed: () => each('exec', ['stand'], [0.05, 0.3, 0.6, 1, 1.6, 2.4]).concat(each('killed', ['stand'], [0.05, 0.3, 0.6, 1, 1.6, 2.4, 2.9])),
      death: () => each('death', robot, [0.1, 0.3, 0.5, 0.7, 0.9, 1.15, 1.4, 1.7]),
      fold: () => each('death', folds, [0.05, 0.15, 0.25, 0.35, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.3]),
    }[group]?.() ?? [group];
  }

  // ---------------------------------------------------------------- what a take says
  const STILL = new Set(['pelvis', 'chest', 'head']);
  function report(R) {
    const F = R.frames, out = { name: R.name, phase: R.phase, n: F.length, hits: R.hits.map((x) => ({ t: x.t, part: x.part, o: x.o?.d ?? null, n: x.n?.d ?? null })) };
    for (const w of ['o', 'n']) {
      const r = { under: 0, underT: 0, underK: '', underF: 0, jump: 0, jumpT: 0, jumpK: '', jumpF: 0, fast: 0, fastT: 0, fastK: '', slide: 0, slideT: 0, slideK: '', slideF: 0, skid: 0, float: 0, floatT: 0, twist: 0, twistT: 0, twistK: '', near: 9, nearT: 0, nearF: 0 };
      let air = 0;
      for (let i = 0; i < F.length; i++) {
        const f = F[i], g = F[i - 1], a = f[w], b = g?.[w];
        if (-a.min > r.under) (r.under = -a.min), (r.underT = f.t), (r.underK = a.minK);
        if (-a.min > 0.06) r.underF++;
        if (a.min > 0.06 && f.y <= 0.001) {
          air += f.dt;
          if (air > r.float) (r.float = air), (r.floatT = f.t);
        } else air = 0;
        if (f.mode === 'robot') {
          const m = apart(a);
          if (m < r.near) (r.near = m), (r.nearT = f.t);
          if (m < 0.4) r.nearF++;
        }
        if (!b) continue;
        const dx = f.x - g.x, dy = f.y - g.y, dz = f.z - g.z, leap = Math.hypot(dx, dz) > 1.2;
        for (const [k] of JOINTS) {
          const p = a[k], q = b[k];
          if (!p || !q || leap || f.y > 12) continue;
          const m = Math.hypot(p[0] - q[0] - dx, p[1] - q[1] - dy, p[2] - q[2] - dz);
          if (m > r.fast) (r.fast = m), (r.fastT = f.t), (r.fastK = k);
          const j = jumped(R, i, w, k);
          if (j > r.jump) (r.jump = j), (r.jumpT = f.t), (r.jumpK = k);
          if (j > 0.35) r.jumpF++;
        }
        if (!a.robot || !b.robot || leap || f.mode !== 'robot' && f.y > 0.05) continue;
        const hipYaw = yawOf(a);
        for (const s of ['Left', 'Right']) {
          // the least any point of the foot that is on the road (within .02 m) in both frames was pulled along it; a foot that
          // turns on its ball does so about a point between the corners measured
          const on = [];
          for (const part of ['Foot', 'ToeBase']) {
            const P = a.pts['robot:' + s + part], Q = b.pts['robot:' + s + part];
            if (P && Q) for (let k = 0; k < P.length; k += 3) if (P[k + 1] < 0.02 && Q[k + 1] < 0.02) on.push(P[k] - Q[k], P[k + 2] - Q[k + 2]);
          }
          const m = pulled(on);
          if (m === null) continue;
          if (f.skid && w === 'n') { r.skid = Math.max(r.skid, m); continue; }
          if (m > r.slide) (r.slide = m), (r.slideT = f.t), (r.slideK = s[0]);
          if (m > 0.03) r.slideF++;
          const P = a.J['robot:' + s + 'Foot'], Q = a.J['robot:' + s + 'ToeBase'];
          // (a foot that stands on its toes points nowhere)
          const tw = P && Q && Math.hypot(Q[0] - P[0], Q[2] - P[2]) > 0.24 ? Math.abs(wrap(Math.atan2(Q[0] - P[0], Q[2] - P[2]) - hipYaw - (s === 'Left' ? 0.11 : -0.11))) * 57.2958 : 0;
          if (tw > r.twist) (r.twist = tw), (r.twistT = f.t), (r.twistK = s[0]);
        }
      }
      out[w] = r;
    }
    return out;
  }
  /** How far joint `k` leaves the way it was going in frame i (m; 0: not measured). Not in a hit-stop, nor as it starts or ends. */
  function jumped(R, i, w, k) {
    const f = R.frames[i], g = R.frames[i - 1], e = R.frames[i - 2], p = f?.[w][k], q = g?.[w][k], s = e?.[w][k];
    if (!p || !q || !s || f.y > 12 || Math.min(f.dt, g.dt) < 0.6 * Math.max(f.dt, g.dt, DT)) return 0;
    if (Math.hypot(f.x - g.x, f.z - g.z) > 1.2 || Math.hypot(g.x - e.x, g.z - e.z) > 1.2) return 0;
    // (a heel is on the road up to three frames before its blow is read)
    if (R.hits.some((x) => i - x.i <= 2 && x.i - i <= 3 && LIMBS[x.part]?.test(k))) return 0;
    const o = [f.x - 2 * g.x + e.x, f.y - 2 * g.y + e.y, f.z - 2 * g.z + e.z], d = (x) => p[x] - 2 * q[x] + s[x];
    let j = Math.min(Math.hypot(d(0), d(1), d(2)), Math.hypot(d(0) - o[0], d(1) - o[1], d(2) - o[2]));
    // (his whole body off at once is his hips' alone)
    const P = f[w].pelvis, Q = g[w].pelvis, C = e[w].pelvis;
    if (k !== 'pelvis' && P && Q && C) j = Math.min(j, Math.hypot(...[0, 1, 2].map((x) => d(x) - P[x] + 2 * Q[x] - C[x])));
    return j;
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  /** The least way of any point on the lines between points that went d = [dx, dz, ...] (a foot is stiff: between two of its
   *  points the way goes evenly from the one's to the other's); null: none. */
  function pulled(d) {
    if (!d.length) return null;
    let m = 1e9;
    for (let i = 0; i < d.length; i += 2) {
      m = Math.min(m, Math.hypot(d[i], d[i + 1]));
      for (let j = 0; j < i; j += 2) {
        const x = d[j] - d[i], z = d[j + 1] - d[i + 1], l = x * x + z * z, t = l > 1e-12 ? Math.max(0, Math.min(1, -(d[i] * x + d[i + 1] * z) / l)) : 0;
        m = Math.min(m, Math.hypot(d[i] + x * t, d[i + 1] + z * t));
      }
    }
    return m;
  }
  /** How near his lower legs are to each other: knee to ankle to toes, as lines. */
  function apart(a) {
    const [L, R] = ['Left', 'Right'].map((S) => [a['knee' + S[0]], a.J['robot:' + S + 'Foot'], a.J['robot:' + S + 'ToeBase']]);
    if (![...L, ...R].every(Boolean)) return 9;
    let m = 9;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) m = Math.min(m, between(L[i], L[i + 1], R[j], R[j + 1]));
    return m;
  }
  /** The least way from the line p-q to the line s-t. */
  function between(p, q, s, t) {
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], one = (x) => Math.max(0, Math.min(1, x));
    const u = sub(q, p), v = sub(t, s), w = sub(p, s), a = dot(u, u), b = dot(u, v), c = dot(u, w), e = dot(v, v), f = dot(v, w), n = a * e - b * b;
    let x = n > 1e-9 ? one((b * f - c * e) / n) : 0, y = (b * x + f) / e;
    if (y < 0) (y = 0), (x = one(-c / a));
    else if (y > 1) (y = 1), (x = one((b - c) / a));
    return Math.hypot(...[0, 1, 2].map((i) => w[i] + u[i] * x - v[i] * y));
  }
  /** Where the hips look: square to the line between the two hip joints. */
  const yawOf = (a) => {
    const L = a.hipL, R = a.hipR;
    return L && R ? Math.atan2(-(L[2] - R[2]), L[0] - R[0]) : 0;
  };

  /** Knee bend (deg) and how far the ankle bends off square, of a leg in a frame. */
  function leg(a, s) {
    const h = a['hip' + s], k = a['knee' + s], n = a['ankle' + s];
    if (!h || !k || !n) return null;
    const u = [k[0] - h[0], k[1] - h[1], k[2] - h[2]], v = [n[0] - k[0], n[1] - k[1], n[2] - k[2]];
    const c = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
    return Math.acos(Math.max(-1, Math.min(1, c))) * 57.2958;
  }

  return { H, T, S: null, stage, setPhase, home, take, cut, cuts, report, jumped, pulled, apart, leg, yawOf, wrap, mulberry32, setLook, rigOf, far, low, TAKES };
}

// -------------------------------------------------------------------------------------------------------- the command
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const arg = Object.fromEntries(process.argv.slice(2).map((s) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(s); return m ? [m[1], m[2] ?? '1'] : [s, '1']; }));
  const ROOT = path.resolve(arg.root ?? path.join(HERE, '..', '..'));
  const say = (...a) => process.stdout.write(a.join(' ') + '\n');
  const errs = [];
  if (!arg.loud) (console.warn = console.error = (...a) => errs.push(a.map((x) => x?.stack ?? String(x)).join(' '))), (console.log = () => {});
  const M = await meter(ROOT);
  const list = (v, all) => (v === undefined || v === 'all' ? all : v === 'none' ? [] : v.split(','));
  const moves = list(arg.moves, MOVES), states = arg.states === undefined ? (arg.moves ? [] : STATES) : arg.states === 'spot' ? SPOT : list(arg.states, STATES);
  const f2 = (x) => (x ?? 0).toFixed(2).padStart(5);
  const json = [];
  if (arg.cuts) {
    const groups = arg.cuts === '1' || arg.cuts === 'all' ? ['parry', 'break', 'out', 'gait', 'killed', 'death', 'fold'] : arg.cuts.split(',');
    for (const ph of (arg.phases ?? '1').split(',').map(Number)) {
      const S = M.stage(arg.look ?? 'a');
      M.setPhase(S, ph);
      for (const g of groups) {
        let n = 0, bad = 0;
        for (const c of M.cuts(g)) {
          const R = M.cut(S, c);
          if (!R) { if (arg.every) say(`${c} P${ph}: the move is over by then`); continue; }
          const x = M.report(R).n, at = (t) => `${(t - R.cut * DT).toFixed(2)} s`, over = [];
          if (x.under > BAR.under) over.push(`under ${x.under.toFixed(2)} ${x.underK} at ${at(x.underT)}, ${x.underF} f`);
          if (x.slide > BAR.slide) over.push(`slide ${x.slide.toFixed(2)} ${x.slideK} at ${at(x.slideT)}, ${x.slideF} f`);
          if (x.float > BAR.float) over.push(`float ${x.float.toFixed(2)} at ${at(x.floatT)}`);
          if (x.jump > BAR.jump) over.push(`jump ${x.jump.toFixed(2)} ${x.jumpK} at ${at(x.jumpT)}, ${x.jumpF} f`);
          if (x.twist > BAR.twist) over.push(`twist ${x.twist.toFixed(0)} ${x.twistK} at ${at(x.twistT)}`);
          if (x.near < BAR.legs) over.push(`legs ${x.near.toFixed(2)} at ${at(x.nearT)}, ${x.nearF} f`);
          n++;
          if (over.length) bad++;
          if (over.length || arg.every) say(`${c.padEnd(24)} P${ph} cut in f${R.cut} | ${over.join(' | ') || `ok (jump ${x.jump.toFixed(2)} ${x.jumpK} at ${at(x.jumpT)}, legs ${x.near.toFixed(2)})`}`);
        }
        say(`${g} P${ph}: ${n} cuts, ${bad} over a bar`);
      }
    }
  } else say('take               | under m  at s  joint  frames | jump m   at s  joint  frames | fast            | slide m  at s     frames | float  | twist     | legs');
  if (!arg.cuts) for (const ph of (arg.phases ?? '1').split(',').map(Number)) {
    const S = M.stage(arg.look ?? 'a');
    M.setPhase(S, ph);
    for (const n of [...moves, ...states]) {
      const R = M.take(S, n, { dist: arg.dist ? Number(arg.dist) : undefined });
      if (!R) { say(`${n} P${ph}: refused`); continue; }
      const r = M.report(R);
      json.push(r);
      for (const w of ['o', 'n']) {
        const x = r[w];
        say(`${(w === 'o' ? `${n} P${ph}` : '').padEnd(13)} ${w === 'o' ? 'old' : 'new'}  | ${f2(x.under)}  ${f2(x.underT)}  ${x.underK.slice(0, 9).padEnd(9)} ${String(x.underF).padStart(3)} | ${f2(x.jump)}  ${f2(x.jumpT)}  ${x.jumpK.padEnd(9)} ${String(x.jumpF).padStart(3)} | ${f2(x.fast)} ${x.fastK.padEnd(9)} | ${f2(x.slide)}  ${f2(x.slideT)} ${x.slideK.padEnd(1)} ${String(x.slideF).padStart(3)}${x.skid ? ` (skid ${x.skid.toFixed(2)})` : ''} | ${f2(x.float)} | ${x.twist.toFixed(0).padStart(3)} ${f2(x.twistT)} | ${x.near < 9 ? `${f2(x.near)} ${f2(x.nearT)}${x.nearF ? ` (${x.nearF})` : ''}` : ''}`);
      }
      if (r.hits.length) say(`${''.padEnd(13)} hits | ${r.hits.map((x) => `${x.t.toFixed(2)} ${x.part} ${x.o === null ? '-' : x.o.toFixed(2)} -> ${x.n === null ? '-' : x.n.toFixed(2)}`).join(' | ')}`);
      if (arg.trace) {
        for (const f of R.frames) if (f.i % Number(arg.trace) === 0) say(`   ${String(f.i).padStart(3)} ${f.t.toFixed(3)} ${f.mode.padEnd(14)} u${f.clipU.toFixed(2)} mt${f.mt.toFixed(2)} z${f.z.toFixed(2)} v${f.speed.toFixed(1)}/${f.walk.toFixed(1)} yaw${f.yaw.toFixed(2)} alt${f.y.toFixed(2)} | ${['o', 'n'].map((w) => { const a = f[w], rel = (k) => (a[k] ? `${(a[k][0] - f.x).toFixed(2)},${a[k][1].toFixed(2)},${(a[k][2] - f.z).toFixed(2)}` : '-'); return `${w}: low ${a.min.toFixed(2)} ${a.minK} pel ${rel('pelvis')} aL ${rel('ankleL')} aR ${rel('ankleR')}${arg.joints ? ` kL ${rel('kneeL')} kR ${rel('kneeR')} hL ${rel('handL')} hR ${rel('handR')} hd ${rel('head')}` : ''}`; }).join(' | ')}`);
      }
    }
  }
  if (arg.json) fs.writeFileSync(arg.json, JSON.stringify(json, null, 1));
  const said = [...new Set(errs.map((e) => e.slice(0, 300)))];
  if (said.length) say(`warnings: ${said.length}\n  ${said.slice(0, 6).join('\n  ')}`);
  process.exit(0);
}
