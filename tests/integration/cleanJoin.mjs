// ADR-hero-refine, `?cleanJoin=c` (all of `a`; `b`: the sword between a second heavy and its charge; `c`: no stop on the way into a charge): the clip a cut's hits are read from is never drawn again. Draw every tick of the
// attack combinations and interruptions that brought it back, and of every crossing of two blades, on the game's own hero.
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/?refine=0&cleanJoin=c');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const only = process.argv[3]?.split(','); // (combos, held, smooth, rolls, hands, parry, hurt, ash, starless, grove; none: all)
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const { DuelContact } = await imp('src/combat/duelContact.js');
const { setContactMode, DEFAULT_CONTACT } = await imp('src/combat/contact.js');
setContactMode(DEFAULT_CONTACT);
const { Training } = await imp('src/dev/training.js');
const { LIGHT, HEAVY, SPRINT_ATK, ROLL_ATK, heavyAfter } = await imp('src/entities/player/combat.js');
const { setRefined } = await imp('src/entities/player/refine.js');
const { DIM } = await imp('src/entities/player/model.js');
const { closestOnSegments } = await imp('src/combat/clashFx.js');

// 1. every light, out of the run and the roll too, opens the same first heavy (ADR-wild-forks); `=0` as before
for (const def of [...LIGHT, SPRINT_ATK, ROLL_ATK]) assert.equal(heavyAfter(def), HEAVY[0], def.name);
setRefined('cleanJoin', '0');
assert.equal(heavyAfter(SPRINT_ATK), HEAVY[1]);
setRefined('cleanJoin', 'c');

const CUTS = new Set(['attack', 'charge']);
const stats = { frames: 0, cuts: 0, returns: 0, crossings: 0, widest: 0 };
const local = (r) => [r.chest, r.sword, r.arms.R.upper, r.arms.L.upper].flatMap((o) => [...o.matrix.elements, ...o.position, ...o.quaternion]);
let seen = null; // (what a part reads off the drawn figure)
/** One drawn frame: what the picture is made of now, and that nothing of it stays behind. */
function draw(g, view, label) {
  const p = g.player, A = p.anim, c = g.duelContact;
  p.rig.root.updateMatrixWorld(true);
  const before = local(p.rig);
  const paint = () => {
    try {
      view.present();
      stats.frames++;
      seen?.(p.rig);
      const act = view.pose?.performance;
      if (A.unposed) {
        assert.ok(view.meta.applied && act?.tail?.t === 0, `${label}: the cut that ${p.state} ended shows for a frame`);
      } else if (A.cutFitted) {
        stats.cuts++;
        assert.ok(view.meta.applied && act?.last && !act.tail, `${label}: ${p.state} ${p.atk?.def?.name ?? ''} drawn as its old clip`);
      } else if (CUTS.has(A.fromKey) && A.cleanIn) {
        stats.returns++;
        assert.ok(!(A.blendT < A.blendDur), `${label}: the old clip fades through ${p.state}`);
      }
      if (c?.active && c.kind !== 'strike') {
        assert.ok(view.meta.applied, `${label}: handed back for a ${c.kind}`);
        if (c.weight >= 1 && ['trade', 'ward', 'guard'].includes(c.kind) && !c.recovering) {
          const d = g.dragon, at = (n, z) => new THREE.Vector3(0, 0, z).applyMatrix4(n.matrixWorld), s = d.kit.blade;
          const edge = p.rig.blade ?? p.rig.sword;
          const gap = closestOnSegments(at(edge, DIM.bladeBase), at(edge, DIM.drawnTip), at(d.rig.sword, s.guard), at(d.rig.sword, s.tip),
            new THREE.Vector3(), new THREE.Vector3());
          assert.ok(gap <= 0.066, `${label}: the drawn blades of a ${c.kind} are ${gap.toFixed(3)} m apart`);
          stats.widest = Math.max(stats.widest, gap);
          stats.crossings++;
        }
      }
    } finally {
      view.restore();
    }
  };
  if (c?.active) c.render({ render: paint });
  else paint();
  p.rig.root.updateMatrixWorld(true);
  const after = local(p.rig);
  for (let i = 0; i < before.length; i++) assert.ok(Math.abs(before[i] - after[i]) < 1e-9, `${label}: a drawn pose stayed on the actor`);
}
function stage(level) {
  const G = build(level), g = G.game, d = g.dragon;
  new THREE.Scene().add(g.fx.add.mesh);
  const view = (g.heroMotion = new HeroMotion(g));
  g.duelContact = DuelContact.for(g);
  const tick = d.update.bind(d);
  d.update = (dt) => { tick(dt); g.duelContact?.step(); };
  G.allowHitstop = true;
  return { G, g, d, p: g.player, view, input: G.input };
}

// 2. the combinations: a first attack, the press that interrupts it, at two moments of its recovery
const press = (S, b, n = 2) => { S.input.press(b); S.run(n); S.input.up(b); };
const run = (S, f) => {
  S.input.hold('KeyW'); S.input.hold('ShiftLeft'); S.input.axis = { x: 0, y: 1 };
  S.run(70); f(S);
  S.input.axis = { x: 0, y: 0 }; S.input.release('ShiftLeft'); S.input.release('KeyW');
};
const walk = (x, y) => (S) => { S.input.axis = { x, y }; S.run(24); S.input.axis = { x: 0, y: 0 }; };
const first = {
  light: (S) => press(S, 0), heavy: (S) => press(S, 2), charged: (S) => press(S, 2, 80),
  runLight: (S) => run(S, (T) => press(T, 0)), runCharged: (S) => run(S, (T) => press(T, 2, 80)),
  rollLight: (S) => { S.input.axis = { x: 0, y: 1 }; S.input.tap('Space'); S.run(20); press(S, 0); S.input.axis = { x: 0, y: 0 }; },
};
const then = {
  heavy: (S) => press(S, 2), held: (S) => press(S, 2, 22), light: (S) => press(S, 0), forward: walk(0, 1), side: walk(1, 0),
  guard: (S) => press(S, 1, 20), tapGuard: (S) => press(S, 1, 3), step: (S) => { S.input.tap('Space'); S.run(3); },
};
/** The hero alone, his foe out of reach. */
function alone() {
  const S = stage('ash'), { G, g, d, p } = S;
  G.run(0.2);
  g.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  S.label = '';
  S.run = (n) => {
    for (let i = 0; i < n; i++) {
      d.position.set(0, 0, -14);
      g.mouseGround.set(p.position.x, 0, p.position.z - 60);
      G.tick(DT);
      draw(g, S.view, S.label);
    }
  };
  return S;
}
if (!only || only.includes('combos')) for (const [a, f] of Object.entries(first)) {
  const S = alone(), { p } = S;
  for (const [b, h] of Object.entries(then)) for (const wait of [16, 30]) {
    S.label = `${a} + ${wait} + ${b}`;
    p.debug.teleport(0, 0);
    p.yaw = Math.PI;
    S.run(8);
    f(S);
    S.run(wait);
    h(S);
    S.run(26);
  }
}

// 2b. a second heavy held into its charge: the sword trails him, he turns half round under it and it goes over his shoulder to
// his other hip. With the joins of `a` the way there asked his wrist for more than it has: the sword came round in front of him.
// It comes down past his free arm, and the hand that holds it ends under that: neither goes through the other, let go or not.
// And from his ribs that arm only comes forward again: pushed in further for one frame, its elbow stood out of the cape
if (!only || only.includes('held')) {
  const deg = 180 / Math.PI, z = new THREE.Vector3(), was = new THREE.Vector3(), least = [];
  const [fist, arm, elbow, wrist] = [0, 0, 0, 0].map(() => new THREE.Vector3()), line = new THREE.Line3();
  const ribs = new THREE.Matrix4(), tucked = new THREE.Vector3();
  const held = (id, on, keep = 60) => {
    setRefined('cleanJoin', id);
    const S = alone(), { p } = S;
    S.label = `a second heavy held on ${on} ticks after it (${id})`;
    assert.ok(p.takeLock());
    let ahead = 180, fast = 0, n = 0, room = 9, back = -1, still = 0;
    seen = (r) => {
      const { left, right, chest, performance } = S.view.pose;
      if (n && n < 40 && right.glove) {
        line.set(elbow.setFromMatrixPosition(left.lower.node.matrixWorld), wrist.setFromMatrixPosition(left.wrist.node.matrixWorld));
        room = Math.min(room, line.closestPointToPoint(fist.setFromMatrixPosition(right.glove.node.matrixWorld), true, arm).distanceTo(fist));
        if (p.state !== 'charge') n++;
        const way = performance.aside, u = way ? way.t / way.span : 0;
        elbow.applyMatrix4(ribs.copy(chest.node.matrixWorld).invert());
        still = u > 0.6 ? still + 1 : 0;
        if (still > 1) back = Math.max(back, tucked.z - elbow.z);
        tucked.copy(elbow);
      }
      z.setFromMatrixColumn(r.sword.matrixWorld, 2).normalize();
      if (p.state === 'charge' && n++ < 21) {
        fast = Math.max(fast, z.angleTo(was) * deg);
        const off = Math.atan2(z.x, z.z) - p.yaw;
        if (z.y < 0.86) ahead = Math.min(ahead, Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * deg); // (upright it points nowhere)
      }
      was.copy(z);
    };
    S.run(68);
    press(S, 2);
    S.run(36);
    press(S, 2);
    S.run(on);
    n = 0;
    press(S, 2, keep);
    if (keep < 60) S.run(30);
    seen = null;
    assert.ok(n > (keep < 60 ? 0 : 20), `${S.label}, for ${keep}: he charged for ${n} pictures`);
    return [ahead, fast, room * 108, back * 108];
  };
  for (const on of [2, 10]) {
    const [ahead, fast, room, back] = held('b', on);
    assert.ok(ahead > 90, `held on after ${on} ticks the sword comes round to ${ahead.toFixed(0)} degrees off straight ahead`);
    assert.ok(fast < 26, `held on after ${on} ticks the sword turns ${fast.toFixed(0)} degrees in a frame`);
    assert.ok(room > 14, `held on after ${on} ticks the sword hand comes to ${room.toFixed(0)} cm from the bones of his left forearm`);
    assert.ok(back > -9 && back < 0.8, `held on after ${on} ticks the elbow of his free arm goes back ${back.toFixed(1)} cm in a frame`);
    least.push(`${ahead.toFixed(0)} (${fast.toFixed(0)} in a frame)`);
  }
  const near = [22, 25, 28, 30, 32, 34, 36, 40].map((keep) => [keep, held('b', 10, keep)[2]]);
  for (const [keep, room] of near) assert.ok(room > 8.5, `let go after ${keep} ticks the sword hand comes to ${room.toFixed(0)} cm from the bones of his left forearm`);
  const [before] = held('a', 10);
  assert.ok(before < 60, `with the joins of a it came to ${before.toFixed(0)}: nothing went round`);
  setRefined('cleanJoin', 'c');
  console.log(`A second heavy held into its charge: the sword stays ${least.join(' and ')} degrees off straight ahead (it came to ${before.toFixed(0)}), and let go ` +
    `on the way its hand ${near.map(([, room]) => room.toFixed(0)).join(', ')} cm off his left forearm`);
}
// the way into a charge (`?cleanJoin=c`): he does not stop and start again on it, whatever he comes out of, and nothing of him
// jumps where the held press becomes one. How far his head and shoulders, his hips, the hilt and his boots go in a frame.
if (!only || only.includes('smooth')) {
  const cm = 108, spots = { head: 'body', shR: 'body', shL: 'body', hips: 'hips', hilt: 'hilt', footL: 'boot', footR: 'boot' };
  const into = {
    'standing still': (S) => S.run(8),
    'a cut': (S) => { press(S, 0); S.run(26); },
    'a first heavy, held early': (S) => { press(S, 2); S.run(18); },
    'a first heavy': (S) => { press(S, 2); S.run(30); },
    'a second heavy': (S) => { press(S, 2); S.run(36); press(S, 2); S.run(10); },
    'a charge': (S) => { press(S, 2, 80); S.run(16); },
    'a running heavy': (S) => { run(S, (T) => press(T, 2)); S.run(10); },
    'a roll': (S) => { S.input.axis = { x: 0, y: 1 }; S.input.tap('Space'); S.run(4); S.input.axis = { x: 0, y: 0 }; S.run(18); },
  };
  const way = (id, name) => {
    setRefined('cleanJoin', id);
    const S = alone(), { p } = S, rows = [], last = {}, at = new THREE.Vector3();
    S.label = `${name}, then a charge (${id})`;
    assert.ok(p.takeLock());
    let from = -1, held = Infinity, answered = -1;
    seen = (r) => {
      const o = { body: 0, hips: 0, hilt: 0, boot: 0 };
      const where = { head: r.head.matrixWorld, hips: r.pelvis.matrixWorld, hilt: r.sword.matrixWorld, footL: r.legs.L.foot.matrixWorld, footR: r.legs.R.foot.matrixWorld };
      for (const k in spots) {
        if (where[k]) at.setFromMatrixPosition(where[k]);
        else at.set(k === 'shL' ? 0.2 : -0.2, 0.3, 0).applyMatrix4(r.chest.matrixWorld);
        if (last[k]) o[spots[k]] = Math.max(o[spots[k]], at.distanceTo(last[k]) * cm);
        (last[k] ??= new THREE.Vector3()).copy(at);
      }
      if (p.state === 'charge' && from < 0 && rows.length > held) from = rows.length;
      if ((p.state === 'charge' || p.atk?.pending) && answered < 0 && rows.length > held) answered = rows.length;
      rows.push(o);
    };
    S.run(50);
    into[name](S);
    held = rows.length;
    press(S, 2, 74);
    seen = null;
    assert.ok(from > 12 && rows.length > from + 30, `${S.label}: he charged at picture ${from} of ${rows.length}`);
    // a stop: slower than half of what he does in the nine frames before and after it, from where the press is answered on (and
    // the thrust before it, if there was one, has run out)
    let stop = 0;
    for (const [k, floor] of [['body', 3], ['hilt', 7]]) {
      const v = rows.map((o) => o[k]);
      let since = answered;
      while (since < from && v[since] > 2) since++;
      if (since === from) since = answered;
      for (let i = since + 2; i < from + 20; i++) {
        const m = Math.min(Math.max(...v.slice(Math.max(since, i - 9), i)), Math.max(...v.slice(i + 1, i + 10)));
        if (m > floor && v[i] < 0.5 * m) stop = Math.max(stop, m - v[i]);
      }
    }
    let jolt = 0, hop = 0, fast = 0;
    for (let i = Math.max(answered, from - 1); i < from + 28; i++) {
      jolt = Math.max(jolt, Math.abs(rows[i].body - rows[i - 1].body));
      fast = Math.max(fast, rows[i].hilt);
      hop = Math.max(hop, rows[i].boot - Math.max(rows[i - 1].boot, rows[i + 1].boot));
    }
    return { stop, jolt, hop, fast };
  };
  const said = [];
  for (const name of Object.keys(into)) {
    const { stop, jolt, hop, fast } = way('c', name);
    assert.ok(stop === 0, `out of ${name} into a charge he stops and starts again (by ${stop.toFixed(1)} cm a frame)`);
    assert.ok(jolt < 5, `out of ${name} into a charge his head or shoulders change speed by ${jolt.toFixed(1)} cm a frame in one`);
    assert.ok(hop < 6, `out of ${name} into a charge a boot hops ${hop.toFixed(1)} cm in a frame`);
    assert.ok(fast < 30, `out of ${name} into a charge the hilt goes ${fast.toFixed(0)} cm in a frame`);
    said.push(`${name} ${jolt.toFixed(1)}`);
  }
  const old = ['standing still', 'a second heavy'].map((name) => way('b', name));
  assert.ok(old[0].stop > 1.5 && old[1].fast > 34, `with the joins of b he did not stop (${old[0].stop.toFixed(1)}) and the sword did not fly (${old[1].fast.toFixed(0)}): the check sees nothing`);
  setRefined('cleanJoin', 'c');
  console.log(`Into a charge without a stop; the worst change of speed (cm a frame): ${said.join(', ')}`);
}

// 3. a roll turns his root onto its way in one tick: he is drawn turning there, on the side he has less far to go. His hips and
// his chest are wound up as the cut left them, and away from his foe is half a turn either way round
if (!only || only.includes('rolls')) {
  const S = alone(), { p, input } = S, cuts = {
    light: first.light, heavy: first.heavy, charged: first.charged,
    heavies: (T) => { press(T, 2); T.run(36); press(T, 2); },
    lights: (T) => { for (let i = 0; i < 3; i++) { press(T, 0); T.run(22); } },
  };
  assert.ok(p.takeLock());
  let was = null, path = [];
  const deg = 180 / Math.PI, yaw = (n) => Math.atan2(-n.matrixWorld.elements[2], n.matrixWorld.elements[0]) * deg;
  seen = (r) => {
    r.root.updateMatrixWorld(true);
    const now = [r.pelvis, r.chest].map(yaw);
    if (was) path.push(now.map((x, i) => x - was[i] - 360 * Math.round((x - was[i]) / 360)));
    was = now;
  };
  let most = 0, fast = 0;
  for (const [a, f] of Object.entries(cuts)) for (const [b, x, y] of [['away', 0, -1], ['left', -1, 0], ['right', 1, 0], ['back left', -0.7, -0.7]]) {
    S.label = `${a} + roll ${b}`;
    p.debug.teleport(0, 0);
    p.yaw = Math.PI;
    S.run(24);
    f(S);
    S.run(10);
    path = [];
    input.axis = { x, y };
    input.tap('Space');
    S.run(9);
    input.axis = { x: 0, y: 0 };
    assert.equal(p.state, 'roll', S.label);
    const turn = Math.abs(path.reduce((n, q) => n + q[0] + q[1], 0) / 2), tick = Math.max(...path.flat().map(Math.abs));
    assert.ok(turn < 200, `${S.label}: he turns ${turn.toFixed(0)} degrees into it, the long way round`);
    assert.ok(tick < 50, `${S.label}: ${tick.toFixed(0)} degrees of it in one frame`);
    most = Math.max(most, turn);
    fast = Math.max(fast, tick);
    S.run(60);
  }
  seen = null;
  console.log(`Rolls out of a cut: he turns ${most.toFixed(0)} degrees at the most, ${fast.toFixed(0)} in a frame`);
}

// 3b. and he goes over as one body. A blade that trails the roll dips under the floor, and the floor lifts the whole of him off
// it, half a metre for a frame; a second roll out of the first threw his head a metre back. What his hips and his head do is
// taken in the world, from the last frames of what he comes from: how much their step changes from one frame to the next
if (!only || only.includes('rolls')) {
  const S = alone(), { p, input } = S, lights = (n) => (T) => { for (let i = 0; i < n; i++) { if (i) T.run(20); press(T, 0); } };
  const from = {
    light: lights(1), 'two lights': lights(2), 'three lights': lights(3), 'five lights': lights(5), 'a run to his left': walk(-1, 0),
    // (16 ticks on he is landing: the press that rolls again at once, not out of the buffer)
    'a roll': (T) => { input.axis = { x: 0, y: 1 }; input.tap('Space'); T.run(14); input.axis = { x: 0, y: 0 }; },
  };
  assert.ok(p.takeLock());
  let path = null;
  seen = (r) => path?.push([r.pelvis, r.head].map((n) => new THREE.Vector3().setFromMatrixPosition(n.matrixWorld)));
  const worst = [0, 0];
  for (const [a, f] of Object.entries(from)) for (const [b, x, y] of [['ahead', 0, 1], ['left', -1, 0], ['away', 0, -1]]) for (const wait of [4, 16]) {
    S.label = `${a} + ${wait} + roll ${b}`;
    path = null;
    p.debug.teleport(0, 0);
    p.yaw = Math.PI;
    S.run(24);
    f(S);
    S.run(wait - 2);
    path = [];
    S.run(2);
    input.axis = { x, y };
    input.tap('Space');
    S.run(3);
    input.axis = { x: 0, y: 0 };
    S.run(27);
    for (let i = 2; i < path.length; i++) for (const k of [0, 1]) {
      const cm = path[i][k].clone().addScaledVector(path[i - 1][k], -2).add(path[i - 2][k]).length() * 100;
      assert.ok(cm < [30, 45][k], `${S.label}: his ${['hips', 'head'][k]} jump ${cm.toFixed(0)} cm in the ${i - 1}th frame of it`);
      worst[k] = Math.max(worst[k], cm);
    }
    S.run(50);
  }
  seen = null;
  console.log(`Rolls out of cuts, a run and a roll: his step changes by ${worst.map((n) => n.toFixed(0)).join(' and ')} cm a frame at the most (hips, head)`);
}

// 4. his left hand is drawn at the end of his left arm: the glove on the hilt waits for it to come. In a second picture of
// the same moment as well (a screen faster than the game's clock, a pause), which moves nothing on
if (!only || only.includes('hands')) {
  const S = alone(), { p, view } = S, inlet = new THREE.Vector3(0.087236, 0.088047, -0.042221), wrist = new THREE.Vector3(), cuff = new THREE.Vector3();
  assert.ok(p.takeLock());
  let far = 0, held = 0;
  seen = (r) => {
    const { grip, open, fingers } = r.offHand, shown = [];
    for (const again of [false, true]) {
      if (again) (view.restore(), view.present());
      r.root.updateMatrixWorld(true);
      const free = open.visible || !!fingers?.visible;
      assert.ok(grip.visible !== free, `${S.label}: he is drawn with ${free ? 'two left hands' : 'no left hand'}`);
      shown.push(grip.visible);
      if (!grip.visible) continue;
      const gap = wrist.setFromMatrixPosition(r.arms.L.wrist.matrixWorld).distanceTo(cuff.copy(inlet).applyMatrix4(grip.matrixWorld));
      assert.ok(gap < 0.09, `${S.label}: his left hand is on the hilt, ${(gap * 100).toFixed(0)} cm from the end of his arm${again ? ', in a second picture' : ''}`);
      far = Math.max(far, gap);
      held++;
    }
    assert.equal(shown[0], shown[1], `${S.label}: another left hand in a second picture of the same moment`);
  };
  const from = { stand: () => {}, light: first.light, heavy: first.heavy, charged: first.charged, heavies: (T) => { press(T, 2); T.run(36); press(T, 2); }, left: walk(-1, 0), back: walk(0, -1) };
  for (const [a, f] of Object.entries(from)) for (const b of ['guard', 'tapGuard', 'heavy']) {
    S.label = `${a} + ${b}`;
    p.debug.teleport(0, 0);
    p.yaw = Math.PI;
    S.run(20);
    f(S);
    S.run(10);
    then[b](S);
    S.run(40);
  }
  seen = null;
  // (the redrawn stance holds the sword in one hand, so only the guard, the heavies and the charges count here)
  assert.ok(held > 100, `the hilt held in ${held} pictures only`);
  console.log(`The left hand on the hilt: at most ${(far * 100).toFixed(1)} cm from the end of his arm, painted twice`);
}

// 5. a blow parried, however late he pressed and whatever he was doing: he goes into the contact from where he was drawn last,
// in the freeze's first three frames, and his blade is on the other one from there until the freeze lets go
if (!only || only.includes('parry')) {
  setRefined('heroStance', 'a');
  setRefined('lockRun', 'a');
  const S = stage('ash'), { G, g, p, d, view, input } = S;
  G.run(0.2);
  g.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  const at = (n, z) => new THREE.Vector3(0, 0, z).applyMatrix4(n.matrixWorld), way = (n) => new THREE.Vector3(0, 0, 1).transformDirection(n.matrixWorld);
  let rows = [], cases = 0, widest = 0;
  const most = [0, 0, 0, 0], limits = [104, 80, 72, 50], names = ['his blade turns', 'his sword hand goes', 'his left hand goes', 'his chest turns'];
  const tick = () => {
    g.mouseGround.set(p.position.x, 0, p.position.z - 60);
    G.tick(DT);
    draw(g, view, S.label);
  };
  seen = (r) => {
    r.root.updateMatrixWorld(true);
    d.rig.root?.updateMatrixWorld?.(true);
    const edge = r.blade ?? r.sword, b = d.kit.blade;
    rows.push({ in: p.state === 'parry', stop: g.hitstopTimer > 0, blade: way(edge), hand: at(r.sword, 0), left: at(r.arms.L.wrist, 0), chest: way(r.chest),
      gap: closestOnSegments(at(edge, DIM.bladeBase), at(edge, DIM.drawnTip), at(d.rig.sword, b.guard), at(d.rig.sword, b.tip), new THREE.Vector3(), new THREE.Vector3()) });
  };
  // (what he does before it, and for how many ticks before he presses)
  const before = {
    stand: [4, () => {}],
    left: [26, (t) => { if (t === 0) input.axis = { x: -1, y: 0 }; }],
    ahead: [26, (t) => { if (t === 0) input.axis = { x: 0, y: 1 }; }],
    light: [34, (t) => { if (t === 0) input.press(0); if (t === 2) input.up(0); }],
    step: [30, (t) => { if (t === 0) input.tap('Space'); }],
  };
  for (const [a, [lead, act]] of Object.entries(before)) for (const [ago, held] of [[2, 40], [4, 4], [8, 4], [12, 40]]) {
    // (out of a run ahead that late the other blade is out of his reach, today as well; the hit of his cut holds the blow up)
    if ((a === 'ahead' && ago === 2) || (a === 'light' && ago === 12)) continue;
    S.label = `${a}, a guard ${held > 20 ? 'held' : 'tapped'} ${ago} ticks before the blow`;
    input.axis = { x: 0, y: 0 };
    for (let i = 0; i < 90; i++) {
      d.position.set(0, 0, i < 60 ? -14 : -2.6);
      if (i < 62) (p.debug.teleport(0, 0), (p.yaw = Math.PI));
      d.posture = 0;
      tick();
      if (i === 60 && !p.lockOn) assert.ok(p.takeLock());
    }
    rows = [];
    // (his thrust lands 41 ticks after it is called)
    const calls = Math.max(0, lead + ago - 41), acts = Math.max(0, 41 - lead - ago);
    for (let i = 0; i < Math.max(calls + 41, acts + lead + ago) + 12; i++) {
      if (i === calls) d.debug.trigger('plumThrust');
      const t = i - acts;
      if (t >= 0) act(t);
      if (t === lead) (input.axis = { x: 0, y: 0 }), input.press(1);
      if (t === lead + held) input.up(1);
      tick();
    }
    input.up(1);
    const hit = rows.findIndex((r) => r.in);
    assert.ok(hit > 0, `${S.label}: not parried`);
    for (let i = hit; i < hit + 7; i++) {
      const A = rows[i - 1], B = rows[i];
      const went = [A.blade.angleTo(B.blade) * 180 / Math.PI, A.hand.distanceTo(B.hand) * 100, A.left.distanceTo(B.left) * 100, A.chest.angleTo(B.chest) * 180 / Math.PI];
      went.forEach((x, k) => {
        assert.ok(x < limits[k], `${S.label}: ${names[k]} ${x.toFixed(0)} ${k % 3 ? 'cm' : 'degrees'} in one frame of it`);
        most[k] = Math.max(most[k], x);
      });
      if (i < hit + 2 || !B.stop) continue;
      assert.ok(B.gap < 0.03, `${S.label}: the blades are ${(B.gap * 100).toFixed(0)} cm apart in frame ${i - hit} of the freeze`);
      widest = Math.max(widest, B.gap);
    }
    cases++;
  }
  seen = null;
  setRefined('heroStance', '0');
  setRefined('lockRun', '0');
  console.log(`${cases} parries: the blades at most ${(widest * 100).toFixed(1)} cm apart from the third frame on; in one frame of it ${names.map((n, k) => `${n} ${most[k].toFixed(0)} ${k % 3 ? 'cm' : 'degrees'}`).join(', ')}`);
}

// 6. a blow that staggers him, from any side, in his stance or on the run: he goes into the flinch from where he is, and his
// legs keep the step they were on (the blow turns his speed about, and the run was read from that)
if (!only || only.includes('hurt')) {
  setRefined('heroStance', 'a');
  setRefined('lockRun', 'a');
  const S = alone(), { p, input } = S, P = () => new THREE.Vector3();
  assert.ok(p.takeLock());
  let rows = [], cases = 0;
  // (the foot against his own root: the blow throws all of him 25 cm in its first tick. With the step read from the speed it
  // gave him, a foot went 50 cm of its own)
  const most = [0, 0, 0, 0], limits = [48, 56, 52, 36], names = ['blade turns', 'sword hand goes', 'left hand goes', 'foot goes'];
  seen = (r) => {
    r.root.updateMatrixWorld(true);
    rows.push({ root: p.position.clone(), blade: new THREE.Vector3(0, 0, 1).transformDirection(r.sword.matrixWorld), at: [r.sword, r.arms.L.wrist, r.legs.L.foot, r.legs.R.foot].map((n) => P().setFromMatrixPosition(n.matrixWorld)) });
  };
  for (const [a, x, y] of [['standing', 0, 0], ['running at his foe', 0, 1], ['running left', -1, 0], ['running right', 1, 0], ['backing off', 0, -1]]) for (const [b, side] of [['before', 0], ['behind', Math.PI], ['his left', -Math.PI / 2], ['his right', Math.PI / 2]]) {
    S.label = `${a}, a blow from ${b}`;
    p.debug.teleport(0, 0);
    p.yaw = Math.PI;
    S.run(50);
    input.axis = { x, y };
    S.run(cases % 2 ? 52 : 44); // (two moments of the stride)
    rows = [];
    const at = p.position, w = Math.PI + side;
    p.takeHit({ damage: 12, tell: 'normal', attack: 'slash', knockback: 2, from: { x: at.x + 2 * Math.sin(w), z: at.z + 2 * Math.cos(w) } });
    assert.equal(p.state, 'stagger', S.label);
    S.run(18);
    input.axis = { x: 0, y: 0 };
    for (let i = 1; i < rows.length; i++) {
      const A = rows[i - 1], B = rows[i], cm = (k) => A.at[k].distanceTo(B.at[k]) * 100;
      const own = (k) => B.at[k].clone().sub(B.root).add(A.root).distanceTo(A.at[k]) * 100;
      [A.blade.angleTo(B.blade) * 180 / Math.PI, cm(0), cm(1), Math.max(own(2), own(3))].forEach((q, k) => {
        assert.ok(q < limits[k], `${S.label}: his ${names[k]} ${q.toFixed(0)} ${k ? 'cm' : 'degrees'} in one frame`);
        most[k] = Math.max(most[k], q);
      });
    }
    cases++;
  }
  seen = null;
  setRefined('heroStance', '0');
  setRefined('lockRun', '0');
  console.log(`${cases} blows taken: in one frame of the flinch ${names.map((n, k) => `his ${n} ${most[k].toFixed(0)} ${k ? 'cm' : 'degrees'}`).join(', ')}`);
}

// 7. the crossings, on the three bosses with a sword: found on the drawn figure, and nothing of the fight moves
function play(id, on) {
  const S = stage(id), { G, g, p, d } = S, t = new Training(g), trace = [];
  if (!on) g.heroMotion = null;
  G.watch = (key, e) => { if (/^(player|combat|dragon):/.test(key)) trace.push([key, e?.damage, e?.result]); };
  for (const scene of ['parry', 'trade', 'blockString', 'hit', 'heavy0']) {
    assert.ok(t.run(scene), id + '/' + scene);
    for (let i = 0; i < (scene === 'blockString' ? 150 : 100); i++) {
      t.update(DT);
      if (scene === 'heavy0' && id === 'starless') d.brain.raiseT = 10;
      G.tick(DT);
      if (on) draw(g, S.view, `${id}/${scene} ${i}`);
      trace.push([p.state, d.mode, g.hitstopTimer, p.hp, d.hp, ...p.position, ...d.position]);
    }
  }
  return trace;
}
for (const id of ['ash', 'starless', 'grove']) if (!only || only.includes(id)) assert.deepEqual(play(id, true), play(id, false), id + ': drawing the crossing moved the fight');
assert.deepEqual(errors, []);
if (!only || only.includes('combos')) assert.ok(stats.cuts > 2000 && stats.returns > 300 && stats.crossings > 25, JSON.stringify(stats));
console.log(`Clean joins: ${stats.frames} frames drawn, ${stats.cuts} of a cut, ${stats.returns} out of one, ${stats.crossings} crossings (widest ${stats.widest.toFixed(3)} m)`);
