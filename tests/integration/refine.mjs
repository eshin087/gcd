// The hero's refinement pass (`?refine=a|b|c|d|e|f|g`, src/entities/player/refine.js; ADR-hero-refine) redraws him and leaves the fight
// alone, headless:
//   every blow he lands is the one it was: the same tick, the same attack, the same damage, out of the stand, out of a stop,
//   out of the guard, on the run and on a second press (the redrawn stance has the other foot in front: his chain stepped
//   off the wrong one, and its fifth light met the foe's leg for 59 where it had met his body for 66)
//   what the locked run leans and swings him by is gone from his chest once he stands (nothing else turns that joint: up to
//   12 degrees of it stayed in his stance and in the charge after it, whose blow then fell a tick early)
// And how round b holds his sword, on the figure that is drawn (what the owner asked for after round a, 2026-12-27):
//   in the stance the thin of the blade to the foe and both forearms rising: through a minute of his habits the blade stands
//   straight ahead of him, its edge on the foe, and neither forearm hangs
//   the guard is the original with the right arm a little lower; it goes up and down at the original's pace
//   the locked run's sword arm: the hand swings as a runner's, the blade goes ahead of him, steady and near level (up and out
//   to the foe where he runs across him to his left, the point on the foe where he backs off)
//   out of it and into it: wherever in his stride he stops, and out of whichever cut he runs or rolls, the blade does not spin
//   about its own length on the way (it flipped 40 degrees in a frame at a stop, and went once all the way round after a heavy)
// And round c, what the owner asked for after b (2026-12-27):
//   the stance and the guard stand where the original's do, with the edge of the blade on the foe and its flat to his sides; in
//   the stance the sword elbow is out at his right, in the guard the forearm rises beside the blade
//   each knee over its own boot, neither boot turned far out, and no foot moves as he guards out of the stance
//   into the guard out of a run or a sprint the sword goes in one move that comes to rest
//   backing off his left arm swings as a runner's too (it was held out before him, still)
// And round d, after c (2026-12-28), whose stance they kept:
//   the guard is the original again, its blade, its flat to the foe and its feet, with the sword arm a little lower;
//   `?heroStance=e`, the same guard with his feet staying where he stands
// And round e, after d (2026-12-28), whose standing feet they kept:
//   the guard as the player sees it, from behind and above: the blade lies across him there (it rose steeply), the sword elbow
//   stands out at his right and the forearm runs on into the hilt; `?heroStance=g`, half as far down. On the way up his wrist
//   bends no further than in the original's; let go for a moment and pressed again, the blade stays where it is
//   as he stops backing off, his left forearm comes down across him to the hilt: it never points at the foe, a stump from there
// And round f, after e (2026-12-28):
//   the guard between that one and the original on the player's screen (`h`); `?heroStance=i`, a little steeper
//   as he stops backing off his left hand runs on from the forearm all the way to the hilt (it was bent 49 degrees sideways), and
//   comes onto it without a hop
// Round g, after f (2026-12-28), draws the stance, the guard and the run as f does with `?heroStance=i`; what is new in it is thrust.mjs's
// Round h, after g (2026-12-28): that guard with a foe locked on; with none (`free`) he guards as he did before the pass, all of him
// Round i, after h (2026-12-28): the way into a charge (`cleanJoin=c`), which is drawn alone: the blows are the ones they were; the rest of it is
// cleanJoin.mjs's (`smooth`).
// The owner picked it whole (2026-12-29): the page opens with it, checked here address by address.
// The one blow the pass changes on purpose, the heavy after a running or rolling light, is cleanJoin.mjs's.
// usage: node refine.mjs <repoRoot> [a|b|c|d|e|f|g|h|i] [blows|still|held|free|raised|run|steel|settles]   (round i and every part, unless told; from `held` on: not a's)
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeHarness, DT } from './moveHarness.mjs';

const args = process.argv.slice(3), id = args.find((a) => /^[a-i]$/.test(a)) ?? 'i', only = args.find((a) => a !== id);
globalThis.location = new URL(`http://localhost/?refine=${id}`);
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { REFINE_ROUND, setRefined, refined } = await imp('src/entities/player/refine.js');
const { setHold, holdMode, HOLD_DEFAULT } = await imp('src/entities/player/refStance.js');
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const ROUND = REFINE_ROUND[id];
assert.ok(Object.keys(ROUND).length === 5 && Object.entries(ROUND).every(([k, x]) => x !== '0' && refined(k) === x), `?refine=${id} turns every part on`);
assert.equal(holdMode(), `s${ROUND.heroStance}`, 'and he stands in its stance');

// what the game opens with: the owner's pick on the hero it ships with; the motion before on another outfit, without the drawn layer, with no address
if (id === 'i') {
  const page = globalThis.location, all = (x) => Object.fromEntries(Object.keys(ROUND).map((k) => [k, x?.[k] ?? '0']));
  const OPENS = { '': REFINE_ROUND.i, '?level=ash': REFINE_ROUND.i, '?heroLook=tripo': REFINE_ROUND.i, '?refine=0': null, '?refine=h': REFINE_ROUND.h, '?heroLook=ref11': null, '?heroMotion=0': null,
    '?cloak=0': { ...REFINE_ROUND.i, cloak: '0' }, '?refine=0&cloak=c': { cloak: 'c' }, '?heroLook=ref11&refine=i': REFINE_ROUND.i, none: null };
  let n = 0;
  for (const [q, want] of Object.entries(OPENS)) {
    globalThis.location = q === 'none' ? undefined : new URL(`http://localhost/${q}`);
    const m = await import(`${pathToFileURL(path.resolve(process.argv[2] ?? '.', 'src/entities/player/refine.js')).href}?opens=${n++}`);
    assert.deepEqual(Object.fromEntries(Object.keys(ROUND).map((k) => [k, m.refined(k)])), all(want), `the page ${q || 'with nothing asked'} opens with`);
  }
  globalThis.location = page;
  console.log(`  ${n} addresses open with the motion they should`);
}

/** A foe who stands and takes it, `gap` m off, locked on. `S.see()`: the figure as it is drawn (once `S.draws` is set). */
function stage(on, gap, heroStance = ROUND.heroStance, more = {}, locked = true) {
  for (const [k, x] of Object.entries({ ...ROUND, heroStance, ...more })) setRefined(k, on ? x : '0');
  setHold(on ? `s${heroStance}` : HOLD_DEFAULT);
  const G = build('ash'), { game, input } = G, p = game.player, d = game.dragon, blows = [];
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  d.brain.guardUp = () => false;
  p.debug.god = true;
  p.debug.teleport(0, 0);
  p.yaw = Math.PI;
  G.allowHitstop = true;
  let t = 0, hp = d.hp;
  const V = THREE.Vector3, D = 180 / Math.PI, inv = new THREE.Matrix4(), m = new THREE.Matrix4();
  let view = null;
  const S = {
    p, input,
    /** In his own upright axes (x his left, y up, z the way he faces): the blade, the side of its flat, the fist, the elbow. */
    see() {
      try {
        view.present();
        p.rig.root.updateMatrixWorld(true);
        inv.copy(p.rig.root.matrixWorld).invert();
        const at = (node, v) => v.applyMatrix4(m.multiplyMatrices(inv, node.matrixWorld)), axis = (node, k) => (at(node, new V()), new V().setFromMatrixColumn(m, k).normalize());
        const { right: R, left: L } = view.pose, blade = axis(p.rig.sword, 2), chest = axis(p.rig.chest, 2);
        const up = (arm, end) => { const e = at(arm.lower.node, new V()), w = at(arm.lower.node, new V(...end)).sub(e).normalize(); return Math.asin(w.y) * D; };
        const fore = at(R.lower.node, new V(-0.060243, -0.215106, -0.007788)).sub(at(R.lower.node, new V())).normalize();
        // the blade on the player's screen: how steeply it rises there, by the game's own camera (his drawn root leans from it)
        const cam = game.camera, on = (z) => new V(0, 0, z).applyMatrix4(p.rig.sword.matrixWorld).project(cam);
        cam.updateMatrixWorld();
        const hilt = on(0), point = on(0.93), rise = Math.atan2(point.y - hilt.y, Math.abs(point.x - hilt.x) * cam.aspect) * D;
        const heel = new V(-0.088047, -0.087236, 0.042221).transformDirection(m.multiplyMatrices(inv, R.glove.node.matrixWorld)); // (from the wrist into the palm)
        const left = at(L.lower.node, new V(-0.00723, -0.259501, 0.006546)).sub(at(L.lower.node, new V())).normalize();
        // each foot: where it is, the way its boot is drawn (20 degrees further out than its joint) and the way its knee bends
        const feet = view.pose.feet.map((leg) => {
          const hip = at(leg.upper.node, new V()), knee = at(leg.lower.node, new V()).sub(hip), toe = axis(leg.foot.node, 2), foot = at(leg.foot.node, new V()), line = foot.clone().sub(hip);
          knee.addScaledVector(line, -knee.dot(line) / line.lengthSq());
          return { x: foot.x, z: foot.z, boot: Math.atan2(toe.x, toe.z) * D + (leg.left ? 20 : -20), knee: Math.atan2(knee.x, knee.z) * D };
        });
        return {
          feet, fore, left, rise, wrist: fore.angleTo(heel) * D, bent: left.angleTo(axis(L.wrist.node, 1).negate()) * D, hand: at(L.wrist.node, new V()),
          blade, flat: axis(p.rig.sword, 1), grip: at(p.rig.sword, new V()), elbow: at(R.lower.node, new V()), shoulder: at(R.upper.node, new V()),
          az: Math.atan2(blade.x, blade.z) * D, el: Math.asin(blade.y) * D, off: Math.atan2(blade.x * chest.z - blade.z * chest.x, blade.x * chest.x + blade.z * chest.z) * D,
          steel: [2, 1].map((k) => new V().setFromMatrixColumn(p.rig.sword.matrixWorld, k).normalize()), // (the blade and its flat, in the world)
          both: p.rig.offHand.grip.visible,
          foreR: up(R, [-0.060243, -0.215106, -0.007788]), foreL: up(L, [-0.00723, -0.259501, 0.006546]),
        };
      } finally {
        view.restore();
      }
    },
    draws() {
      new THREE.Scene().add(game.fx.add.mesh);
      view = game.heroMotion = new HeroMotion(game);
    },
    /** `n` ticks, drawn; what is seen in each. */
    watch: (n) => Array.from({ length: n }, () => (S.run(1), S.see())),
    run(n) {
      for (let i = 0; i < n; i++, t++) {
        d.position.set(0, 0, -gap);
        game.mouseGround.set(p.position.x, 0, p.position.z - 60);
        G.tick(DT);
        if (d.hp !== hp) blows.push(`${t} ${p.atk?.def?.name} ${(hp - d.hp).toFixed(1)}`);
        hp = d.hp;
      }
    },
    stick: (x, y) => (input.axis = { x, y }),
    press(b, n = 2) {
      input.press(b);
      S.run(n);
      input.up(b);
    },
    chain(n = 5) {
      for (let i = 0; i < n; i++) S.press(0), S.run(i < n - 1 ? 22 : 60); // (the slam lands 40 ticks after its press)
    },
    sprint(n, f) {
      input.hold('ShiftLeft');
      S.stick(0, 1);
      S.run(n);
      f();
      S.stick(0, 0);
      input.release('ShiftLeft');
    },
    blows,
  };
  if (locked) p.takeLock();
  S.run(36);
  return S;
}

const DIRS = { ahead: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };
const FIGHTS = {
  'five lights out of the stand': (S) => S.chain(),
  'five lights, close': [(S) => S.chain(), 2],
  'heavy, heavy': (S) => (S.press(2), S.run(36), S.press(2), S.run(70)),
  'charged, charged': (S) => (S.press(2, 80), S.run(38), S.press(2, 60), S.run(70)),
  'light, charged': (S) => (S.press(0), S.run(12), S.press(2, 70), S.run(60)),
  'five lights out of the guard': (S) => (S.press(1, 40), S.run(30), S.chain()),
  'five lights after a stop': (S) => (S.stick(-1, 0), S.run(40), S.stick(0, 0), S.run(60), S.chain()),
  'a roll, two lights': (S) => (S.stick(0, 1), S.input.tap('Space'), S.run(20), S.press(0), S.stick(0, 0), S.run(24), S.press(0), S.run(40)),
  'a running light, a light': (S) => (S.sprint(60, () => S.press(0)), S.run(24), S.press(0), S.run(40)),
};
for (const n of [50, 58, 62]) FIGHTS[`charged ${n} ticks into a sprint`] = (S) => (S.sprint(n, () => S.press(2, 80)), S.run(40));

const PARTS = {
  blows() {
    let n = 0;
    for (const [name, row] of Object.entries(FIGHTS)) {
      const [f, gap = 2.6] = Array.isArray(row) ? row : [row];
      const [now, was] = [true, false].map((on) => {
        const S = stage(on, gap);
        f(S);
        return S.blows;
      });
      assert.ok(was.length >= (name.startsWith('five') ? 5 : 1), `${name}: ${was.length} blows landed`);
      assert.deepEqual(now, was, `${name}: a blow of the redrawn hero is not the one it was`);
      n += now.length;
    }
    console.log(`  ${n} blows of ${Object.keys(FIGHTS).length} chains: the tick, the attack and the damage as before`);
  },
  still() {
    const turn = (q) => (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI;
    let worst = 0, run = 0;
    for (const [name, [x, y]] of Object.entries(DIRS)) for (const n of [34, 42, 50]) {
      const S = stage(true, 12), chest = S.p.anim.rig.chest.quaternion;
      S.stick(x, y);
      S.run(n);
      run = Math.max(run, turn(chest));
      S.stick(0, 0);
      S.run(50);
      worst = Math.max(worst, turn(chest));
      assert.ok(turn(chest) < 1, `${name}, ${n} ticks: ${turn(chest).toFixed(1)} degrees of the run stay in his chest`);
    }
    assert.ok(run > 6, `the run moves his chest (${run.toFixed(1)})`);
    console.log(`  the run turns his chest by up to ${run.toFixed(0)} degrees; ${worst.toFixed(1)} of it left once he stands`);
  },
  held() {
    if (id >= 'c') return PARTS.straight();
    if (id !== 'b') return;
    const S = stage(true, 4.6);
    S.draws();
    S.watch(60);
    const seen = S.watch(1200), of = (k) => [Math.min(...seen.map((r) => r[k])), Math.max(...seen.map((r) => r[k]))], say = (k) => of(k).map((a) => a.toFixed(0)).join('..');
    const edge = Math.max(...seen.map((r) => Math.acos(Math.min(1, Math.abs(r.flat.x))) * (180 / Math.PI)));
    assert.ok(of('az')[0] > -10 && of('az')[1] < 12 && of('el')[0] > 34 && of('el')[1] < 56, `in the stance the blade points ${say('az')} to his left and ${say('el')} up`);
    assert.ok(edge < 16, `in the stance the edge is ${edge.toFixed(0)} degrees off the foe`);
    assert.ok(of('foreR')[0] > 3 && of('foreL')[0] > 8, `in the stance his forearms rise ${say('foreR')} and ${say('foreL')}`);
    const [now, was] = [true, false].map((on) => {
      const G = stage(on, 4.6);
      G.draws();
      G.watch(30);
      G.input.press(1);
      return G.watch(60).at(-1);
    });
    const turn = (now.blade.angleTo(was.blade) * 180) / Math.PI, low = (was.grip.y - now.grip.y) * 100, elbow = (was.elbow.y - now.elbow.y) * 100;
    assert.ok(turn < 2, `the guard's blade is ${turn.toFixed(1)} degrees off the original's`);
    assert.ok(low > 2 && low < 9 && elbow > 1 && elbow < 8, `the guard's fist is ${low.toFixed(1)} cm lower than the original's, the elbow ${elbow.toFixed(1)}`);
    console.log(`  the stance, twenty seconds of it: the blade ${say('az')} degrees off straight ahead, ${say('el')} up, its edge ${edge.toFixed(0)} off the foe at most, his forearms rising ${say('foreR')} and ${say('foreL')}; the guard: the original's blade (${turn.toFixed(1)} off), the fist ${low.toFixed(1)} cm lower, the elbow ${elbow.toFixed(1)}`);
  },
  // round h: with no foe locked on the guard is the one before the pass; a lock taken or lost behind it moves nothing
  free() {
    if (id < 'h') return;
    const D = 180 / Math.PI, F = (x) => x.toFixed(1);
    // the guard raised, the lock turned over behind it and back again
    const guard = (on, locked) => {
      const G = stage(on, 4.6, ROUND.heroStance, {}, locked), rows = [];
      assert.equal(!!G.p.lockOn, locked);
      G.draws();
      G.watch(90);
      G.input.press(1);
      rows.push(...G.watch(50));
      for (const lock of [!locked, locked]) {
        if (lock) G.p.takeLock();
        else G.p._setLock(false);
        rows.push(...G.watch(40));
      }
      return rows;
    };
    const apart = (a, b) => Math.max(
      ...['grip', 'elbow', 'hand'].map((k) => a[k].distanceTo(b[k]) * 100),
      ...[0, 1].map((k) => Math.hypot(a.feet[k].x - b.feet[k].x, a.feet[k].z - b.feet[k].z) * 100),
      ...['blade', 'flat'].map((k) => a[k].angleTo(b[k]) * D),
    );
    const off = (locked) => {
      const now = guard(true, locked), was = guard(false, locked);
      return now.map((r, i) => apart(r, was[i]));
    };
    const free = Math.max(...off(false)), own = off(true).slice(49);
    assert.ok(free < 0.5, `with no foe locked on as he raised it the guard comes ${F(free)} cm (or degrees) off the one before`);
    assert.ok(Math.min(...own) > 6, `with one it is the pass's until he lowers it: ${F(Math.min(...own))} off the one before`);
    console.log(`  the guard raised with no foe locked on: ${free.toFixed(2)} cm or degrees off the one before, a lock taken and lost behind it too; with one ${F(Math.min(...own))} or more`);
  },
  // rounds c and d: the stance stands where the original's does, the sword held straight in it, the feet better; c's guard too
  straight() {
    const D = 180 / Math.PI, F = (a, k = 1) => [].concat(a).map((x) => (x * k).toFixed(0)).join('..');
    const off = (r) => Math.acos(Math.min(1, Math.abs(r.flat.x))) * D; // the flat off his sides, so the edge off the foe
    const mean = (rows, f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
    const [now, was] = [true, false].map((on) => {
      const S = stage(on, 4.6);
      S.draws();
      S.watch(60);
      return S.watch(on ? 1200 : 300);
    });
    const of = (f) => [Math.min(...now.map(f)), Math.max(...now.map(f))], az = of((r) => r.az), el = of((r) => r.el), edge = of(off)[1];
    const drop = Math.abs(mean(now, (r) => r.grip.y) - mean(was, (r) => r.grip.y)) * 100, across = of((r) => r.elbow.x);
    assert.ok(az[0] > -16 && az[1] < 10 && el[0] > 20 && el[1] < 46, `in the stance the blade points ${F(az)} to his left and ${F(el)} up`);
    assert.ok(edge < 16, `in the stance the edge is ${edge.toFixed(0)} degrees off the foe`);
    assert.ok(mean(was, off) > 25, `the original's is ${mean(was, off).toFixed(0)}: nothing was straightened`);
    assert.ok(drop < 3, `in the stance his fist is ${drop.toFixed(1)} cm off the original's height`);
    assert.ok(across[1] < -0.12, `in the stance the sword elbow comes ${F(across, 100)} cm to his left of the middle: the arm lies across him`);
    const feet = (rows) => [0, 1].map((k) => [mean(rows, (r) => r.feet[k].boot), mean(rows, (r) => Math.abs(r.feet[k].boot - r.feet[k].knee))]);
    for (const [k, [boot, knee]] of feet(now).entries()) {
      assert.ok(Math.abs(boot) < 42, `in the stance his ${k ? 'right' : 'left'} boot is turned ${boot.toFixed(0)} degrees`);
      assert.ok(knee < 10, `in the stance his ${k ? 'right' : 'left'} knee is ${knee.toFixed(0)} degrees off his boot`);
    }
    console.log(`  the stance, twenty seconds of it: the blade ${F(az)} degrees off straight ahead, ${F(el)} up, its edge ${edge.toFixed(0)} off the foe at most (the original's ${mean(was, off).toFixed(0)}), the fist ${drop.toFixed(1)} cm off the original's height, his boots turned ${feet(now).map((f) => f[0].toFixed(0)).join(' and ')} (the original's ${feet(was).map((f) => f[0].toFixed(0)).join(' and ')})`);
    if (id > 'c') return id === 'd' ? PARTS.lower() : PARTS.across();
    const guard = (on) => {
      const G = stage(on, 4.6);
      G.draws();
      const from = G.watch(30).at(-1);
      G.input.press(1);
      return [from, ...G.watch(60)];
    };
    const up = guard(true), g = up.at(-1), o = guard(false).at(-1), turn = g.blade.angleTo(o.blade) * D, moved = g.grip.distanceTo(o.grip) * 100;
    const front = (v) => Math.atan2(v.y, Math.abs(v.x)) * D, beside = Math.abs(front(g.fore) - front(g.blade)), before = Math.abs(front(o.fore) - front(o.blade));
    assert.ok(turn < 4 && moved < 4, `the guard's blade is ${turn.toFixed(1)} degrees off the original's, the fist ${moved.toFixed(1)} cm`);
    assert.ok(Math.abs(g.flat.z) < 0.16 && Math.abs(o.flat.z) > 0.8, `the guard's flat faces the foe by ${g.flat.z.toFixed(2)} (the original's: ${o.flat.z.toFixed(2)})`);
    assert.ok(beside < 9 && before > 20, `seen from the front the guard's forearm is ${beside.toFixed(0)} degrees off the blade (the original's: ${before.toFixed(0)})`);
    let step = 0;
    for (const r of up) for (const k of [0, 1]) step = Math.max(step, Math.hypot(r.feet[k].x - up[0].feet[k].x, r.feet[k].z - up[0].feet[k].z) * 100);
    assert.ok(step < 1.5, `a foot moves ${step.toFixed(1)} cm as he guards out of the stance`);
    for (const f of g.feet) assert.ok(Math.abs(f.boot) < 42 && Math.abs(f.boot - f.knee) < 12, `in the guard a boot is turned ${f.boot.toFixed(0)} degrees, its knee ${f.knee.toFixed(0)}`);
    console.log(`  the guard: the blade ${turn.toFixed(1)} degrees off the original's, its flat ${g.flat.z.toFixed(2)} to the foe (${o.flat.z.toFixed(2)}), the forearm ${beside.toFixed(0)} degrees off the blade from the front (${before.toFixed(0)}), no foot over ${step.toFixed(1)} cm from where it stood`);
  },
  // round d: the original's guard, his sword arm a little lower, and nothing else of it another (`e`: but for his feet)
  lower() {
    const D = 180 / Math.PI, guard = (on, pose) => {
      const G = stage(on, 4.6, pose);
      G.draws();
      const from = G.watch(30).at(-1);
      G.input.press(1);
      return [from, ...G.watch(60)];
    };
    const o = guard(false).at(-1), out = [];
    for (const pose of ['d', 'e']) {
      const up = guard(true, pose), g = up.at(-1), turn = g.blade.angleTo(o.blade) * D, flat = g.flat.angleTo(o.flat) * D;
      const low = (o.grip.y - g.grip.y) * 100, elbow = (o.elbow.y - g.elbow.y) * 100, aside = Math.hypot(g.grip.x - o.grip.x, g.grip.z - o.grip.z) * 100;
      assert.ok(turn < 2 && flat < 3, `the guard's blade (${pose}) is ${turn.toFixed(1)} degrees off the original's, its flat ${flat.toFixed(1)}`);
      assert.ok(low > 5 && low < 10 && elbow > 1 && elbow < 10 && aside < 4, `the guard's fist (${pose}) is ${low.toFixed(1)} cm lower than the original's and ${aside.toFixed(1)} beside it, the elbow ${elbow.toFixed(1)} lower`);
      const far = (r) => Math.max(...[0, 1].map((k) => Math.hypot(g.feet[k].x - r.feet[k].x, g.feet[k].z - r.feet[k].z) * 100)), feet = far(pose === 'd' ? o : up[0]);
      assert.ok(feet < 1.5, `a foot of the guard (${pose}) is ${feet.toFixed(1)} cm off ${pose === 'd' ? "the original's" : 'where he stood'}`);
      out.push(`${pose}: its blade ${turn.toFixed(1)} degrees off, the fist ${low.toFixed(1)} cm lower, the elbow ${elbow.toFixed(1)}, a foot ${feet.toFixed(1)} cm off ${pose === 'd' ? "the original's" : 'where he stood'}`);
    }
    console.log(`  the guard, against the original: ${out.join('; ')}`);
  },
  // rounds e and f: the guard by the player's own view (`g`: half as far; `h`, `i`: steeper than both)
  across() {
    const D = 180 / Math.PI, guard = (on, pose) => {
      const G = stage(on, 4.6, pose);
      G.draws();
      const from = G.watch(30).at(-1);
      G.input.press(1);
      return [from, ...G.watch(60)];
    };
    const front = (v) => Math.atan2(v.y, Math.abs(v.x)) * D, kink = (r) => Math.abs(front(r.fore) - front(r.blade)), aside = (r) => (r.shoulder.x - r.elbow.x) * 100;
    const was = guard(false), o = was.at(-1), out = [], bent = (rows) => Math.max(...rows.map((r) => r.wrist));
    assert.ok(o.rise > 34, `the original's blade rises ${o.rise.toFixed(0)} degrees on his screen: nothing was too steep`);
    for (const [pose, low, high, out1] of id === 'e' ? [['f', 8, 20, 1], ['g', 20, 31, 1]] : [['h', 27, 33, 0], ['i', 32, 37, -1.5]]) {
      const up = guard(true, pose), g = up.at(-1), away = aside(g) - aside(o), step = Math.max(...up.flatMap((r) => [0, 1].map((k) => Math.hypot(r.feet[k].x - up[0].feet[k].x, r.feet[k].z - up[0].feet[k].z) * 100)));
      const fist = (g.grip.y - g.shoulder.y) * 100;
      const G = stage(true, 4.6, pose);
      G.draws();
      G.input.press(1);
      const held = G.watch(40).at(-1);
      G.input.up(1);
      const hop = Math.max(...[G.watch(3), (G.input.press(1), G.watch(16))].flat().map((r) => r.blade.angleTo(held.blade) * D));
      assert.ok(g.rise > low && g.rise < high, `the guard's blade (${pose}) rises ${g.rise.toFixed(0)} degrees on his screen (the original's ${o.rise.toFixed(0)})`);
      assert.ok(away > out1 && kink(g) < kink(o) - 8, `the guard's sword elbow (${pose}) stands ${away.toFixed(1)} cm further out at his right, the forearm ${kink(g).toFixed(0)} degrees off the blade (the original's ${kink(o).toFixed(0)})`);
      assert.ok(fist < 2 && fist > -26, `the guard's fist (${pose}) is ${fist.toFixed(0)} cm over his shoulder`);
      assert.ok(bent(up) < bent(was) + 10, `on the way up into the guard (${pose}) his wrist bends ${bent(up).toFixed(0)} degrees (the original's ${bent(was).toFixed(0)})`);
      assert.ok(hop < 6, `the guard (${pose}) let go for 3 ticks and pressed again: the blade goes ${hop.toFixed(0)} degrees away from it (it hopped 24)`);
      assert.ok(g.both && step < 1.5, `the guard (${pose}): ${g.both ? 'both hands on the hilt' : 'a hand off the hilt'}, a foot ${step.toFixed(1)} cm from where he stood`);
      out.push(`${pose}: ${g.rise.toFixed(0)} degrees up on his screen, the elbow ${away.toFixed(0)} cm further out, the forearm ${kink(g).toFixed(0)} degrees off the blade, the fist ${(-fist).toFixed(0)} cm under his shoulder, no foot over ${step.toFixed(1)} cm from where it stood`);
    }
    console.log(`  the guard (the original: ${o.rise.toFixed(0)} degrees up on his screen, the forearm ${kink(o).toFixed(0)} off the blade): ${out.join('; ')}`);
  },
  // the guard goes up out of the stance and down again as the original does (`?tripoGuard=b`, 0.14 s, the sword turning over in
  // the hand as it rises): sent through way.js it was there in five frames, its flat turned 70 degrees in one of them. Out of a
  // cut it has a way to come, and there the flat turned over 87 degrees in the last frame but one
  raised() {
    if (id === 'a') return;
    const D = 180 / Math.PI, top = (a, k) => Math.max(...a.map((r) => r[k])), out = [];
    /** What a frame turns: the blade, the side of its flat. */
    const take = (on, act) => {
      const S = stage(on, 4.6);
      S.draws();
      S.watch(30);
      const rows = act(S);
      return rows.slice(1).map((r, i) => [r.blade.angleTo(rows[i].blade) * D, r.flat.angleTo(rows[i].flat) * D]);
    };
    const RISE = {
      up: (S) => [S.watch(1)[0], (S.input.press(1), S.watch(18))].flat(),
      down: (S) => (S.input.press(1), [S.watch(40).at(-1), (S.input.up(1), S.watch(30))].flat()),
    };
    for (const [name, act] of Object.entries(RISE)) {
      const [now, was] = [true, false].map((on) => take(on, act)), long = (a) => a.filter((r) => r[0] > 1.5).length;
      const say = `${name}: ${long(now)} frames, the blade ${top(now, 0).toFixed(0)} degrees in one at most and its flat ${top(now, 1).toFixed(0)} (the original: ${long(was)}, ${top(was, 0).toFixed(0)}, ${top(was, 1).toFixed(0)})`;
      assert.ok(Math.abs(long(now) - long(was)) < 3 && top(now, 0) < top(was, 0) + (id >= 'e' ? 3 : 2) && top(now, 1) < top(was, 1) + 4, `the guard goes ${say}`);
      // (round c: the sword goes over the short way, in one turn)
      const all = now.reduce((a, r) => a + r[1], 0);
      if (id === 'c') assert.ok(all < 120, `the guard goes ${name}, its flat ${all.toFixed(0)} degrees in all`);
      out.push(say);
    }
    let blade = 0, flat = 0;
    for (const at of [14, 22, 30, 38, 50, 64]) {
      const rows = take(true, (S) => (S.press(0), S.watch(at - 3), [S.watch(1)[0], (S.input.press(1), S.watch(24))].flat()));
      blade = Math.max(blade, top(rows, 0));
      flat = Math.max(flat, top(rows, 1));
    }
    assert.ok(blade < 30 && flat < (id === 'c' ? 45 : 66), `out of a light the blade goes ${blade.toFixed(0)} degrees up into the guard in a frame, its flat ${flat.toFixed(0)}`);
    console.log(`  the guard goes ${out.join('; ')}; out of a light the blade ${blade.toFixed(0)}, its flat ${flat.toFixed(0)}`);
    if (id < 'c') return;
    // out of a run or a sprint one layer alone brings the sword, and lets it come to rest: with the run's own easing under it
    // the point went 0.59 m in a frame and stopped dead (it slowed by 0.22 in one)
    const runs = [];
    for (const [name, x, y, most, fast] of [['a sprint', 0, 1, 0.53, true], ['a run ahead', 0, 1, 0.56], ['one to his right', 1, 0, 0.7], ['one back', 0, -1, 0.5]]) {
      const S = stage(true, y < 0 ? 5 : 18);
      S.draws();
      S.stick(x, y);
      if (fast) S.input.hold('ShiftLeft');
      const rows = [S.watch(72).at(-1), (S.input.press(1), S.watch(24))].flat().map((r) => r.grip.addScaledVector(r.blade, 1.05));
      const go = rows.slice(1).map((r, i) => r.distanceTo(rows[i])), top = Math.max(...go), stop = Math.max(...go.slice(1).map((g, i) => go[i] - g));
      runs.push(`${name} ${top.toFixed(2)} m (${stop.toFixed(2)})`);
      assert.ok(top < most && stop < 0.15, `out of ${name} into the guard its point goes ${top.toFixed(2)} m in a frame and slows by ${stop.toFixed(2)} in one`);
    }
    console.log(`  into the guard out of ${runs.join(', ')} of its point in a frame (and the most it slows in one)`);
  },
  run() {
    if (id === 'a') return;
    for (const [name, [x, y]] of Object.entries({ ...DIRS, 'ahead and left': [-0.7, 0.7], 'back and right': [0.7, -0.7] })) {
      const S = stage(true, name.startsWith('back') ? 5 : 16);
      S.draws();
      S.watch(20);
      S.stick(x, y);
      S.watch(40);
      const seen = S.watch(70), of = (f) => [Math.min(...seen.map(f)), Math.max(...seen.map(f))], left = x < 0;
      const off = of((r) => r.off), el = of((r) => r.el), hand = of((r) => r.grip.y - r.shoulder.y), swing = of((r) => Math.hypot(r.grip.x - r.shoulder.x, r.grip.z - r.shoulder.z));
      const say = (a, k = 1) => a.map((q) => (q * k).toFixed(0)).join('..');
      assert.ok(off[0] > -78 && off[1] < 14, `${name}: the blade points ${say(off)} degrees off his chest's way`);
      const [low, high] = left ? [8, 36] : y < 0 ? [-7, 24] : [-16, 10]; // (a steady blade: it rocked by 26 in every stride, down across his knee)
      assert.ok(el[0] > low && el[1] < high, `${name}: the blade points ${say(el)} degrees up`);
      assert.ok(hand[1] < -0.2, `${name}: his fist is ${say(hand, 100)} cm over his shoulder`);
      const free = of((r) => r.hand.z), back = y < 0 && id >= 'c';
      if (back) assert.ok(free[1] - free[0] > 0.2, `${name}: his left hand goes ${((free[1] - free[0]) * 100).toFixed(0)} cm fore and aft: it does not run`);
      console.log(`  the locked run, ${name}: the blade ${say(off)} degrees off his chest's way and ${say(el)} up, his fist ${say(hand, -100)} cm under his shoulder and ${say(swing, 100)} out from it, his left hand ${((free[1] - free[0]) * 100).toFixed(0)} cm fore and aft`);
    }
  },
  // he stops backing off: what his left forearm does until the hand is on the hilt (`lockRun=c`: it pointed at the foe)
  settles() {
    if (id < 'e') return;
    const D = 180 / Math.PI, seen = (lockRun) => [42, 55, 68, 84].map((n) => {
      const S = stage(true, 4.6, ROUND.heroStance, { lockRun });
      S.draws();
      S.stick(...DIRS.back);
      S.watch(n);
      S.stick(0, 0);
      const rows = S.watch(34), home = rows.findIndex((r) => r.both);
      assert.ok(home > 8 && home < 30, `stopped ${n} ticks into it, his left hand is on the hilt after ${home}`);
      const way = rows.slice(4, home), go = rows.slice(1, home).map((r, i) => r.hand.distanceTo(rows[i].hand) * 100);
      return [Math.max(...way.map((r) => r.left.z)), Math.max(...go), home, Math.max(...rows.slice(1, home).map((r) => r.bent)), Math.max(...go.slice(-7))];
    });
    const now = seen(ROUND.lockRun), was = seen('c'), top = (a, k) => Math.max(...a.map((r) => r[k])), foe = (z) => Math.acos(Math.min(1, z)) * D;
    assert.ok(foe(top(now, 0)) > 34 && foe(top(now, 0)) > foe(top(was, 0)) + 6, `his left forearm comes within ${foe(top(now, 0)).toFixed(0)} degrees of pointing at the foe (it was ${foe(top(was, 0)).toFixed(0)})`);
    // (the fastest of it is the run's own swing, as the stick is let go: the arm hangs now, and swings further)
    assert.ok(top(now, 1) < 11, `his left hand goes ${top(now, 1).toFixed(1)} cm in a frame (it went ${top(was, 1).toFixed(1)})`);
    if (id >= 'f') {
      const old = seen('d');
      assert.ok(top(now, 3) < 12 && top(old, 3) > 40, `on its way to the hilt his left hand is bent ${top(now, 3).toFixed(0)} degrees off the forearm (it was ${top(old, 3).toFixed(0)})`);
      assert.ok(top(now, 4) < 4.5, `his left hand hops ${top(now, 4).toFixed(1)} cm onto the hilt (${top(old, 4).toFixed(1)})`);
      console.log(`  and his left hand is bent ${top(now, 3).toFixed(0)} degrees at most on its way to the hilt (it was ${top(old, 3).toFixed(0)}), ${top(now, 4).toFixed(1)} cm in a frame at the last`);
    }
    console.log(`  he stops backing off: his left forearm stays ${foe(top(now, 0)).toFixed(0)} degrees or more off the foe (it was ${foe(top(was, 0)).toFixed(0)}), the hand goes ${top(now, 1).toFixed(1)} cm in a frame at most (${top(was, 1).toFixed(1)}) and is on the hilt after ${top(now, 2)}`);
  },
  // the blade's turn about its own length, as it is drawn: what is left of a frame's turn once the swing of it is taken out
  steel() {
    if (id === 'a') return;
    const q = new THREE.Quaternion(), D = 180 / Math.PI;
    const spin = (rows) => rows.slice(1).map((r, i) => {
      const [was, side] = rows[i].steel, [now, flat] = r.steel, v = side.clone().applyQuaternion(q.setFromUnitVectors(was, now));
      return Math.atan2(v.clone().cross(flat).dot(now), v.dot(flat)) * D;
    });
    let most = 0, late = 0, n = 0;
    for (const [name, rolls, ran] of [['ahead', 0, [63, 102]], ['left', 0, [87]], ['right', 0, [72, 105]], ['back', 0, [69]], ['left', 1, [84]]]) for (const at of ran) {
      const S = stage(true, 16);
      S.draws();
      S.stick(...DIRS[name]);
      if (rolls) S.input.tap('Space');
      S.watch(at);
      S.stick(0, 0);
      const rows = S.watch(42), spun = Math.max(...spin(rows).map(Math.abs)), home = rows.length - [...rows].reverse().findIndex((r) => !r.both);
      assert.ok(spun < 17, `stopped ${at} ticks into the run ${name}${rolls ? ' out of a roll' : ''}, the blade turns ${spun.toFixed(0)} degrees about itself in a frame`);
      assert.ok(home < 33, `stopped ${at} ticks into the run ${name}, his left hand is on the hilt after ${home}`);
      most = Math.max(most, spun);
      late = Math.max(late, home);
      n++;
    }
    const light = (S) => S.press(0), heavy = (S) => S.press(2), CUTS = {
      'a heavy': heavy, 'a charged heavy': (S) => S.press(2, 80), 'two lights': (S) => (light(S), S.watch(22), light(S)),
      'two heavies': (S) => (heavy(S), S.watch(36), heavy(S)), 'a rolling light': (S) => (S.stick(0, 1), S.input.tap('Space'), S.watch(20), light(S), S.stick(0, 0)),
    }, OUT = { ahead: DIRS.ahead, back: DIRS.back, 'a roll': null };
    let round = 0, worst = '';
    for (const [cut, f] of Object.entries(CUTS)) for (const [name, way] of Object.entries(OUT)) {
      const S = stage(true, 14);
      S.draws();
      f(S);
      S.watch(14);
      S.stick(...(way ?? [0, 1]));
      if (!way) S.input.tap('Space');
      const spun = spin(S.watch(way ? 44 : 14)).map(Math.abs);
      for (let i = 0; i < spun.length; i++) {
        const all = spun.slice(i, i + 16).reduce((a, x) => a + x, 0);
        if (all > round) (round = all), (worst = `${cut} into ${way ? 'a run ' : ''}${name}`);
      }
    }
    assert.ok(round < 220, `out of ${worst} the blade turns ${round.toFixed(0)} degrees about itself in sixteen frames`);
    console.log(`  ${n} stops out of the locked run: the blade turns ${most.toFixed(0)} degrees about itself in a frame at most, both hands on the hilt after ${late}; out of a cut ${round.toFixed(0)} in sixteen (${worst})`);
  },
};
assert.ok(!only || PARTS[only], `no part called ${only}`);
for (const [name, part] of Object.entries(PARTS)) if (only ? only === name : !['straight', 'lower', 'across'].includes(name)) part(); // (those: `held` of rounds c, d and e)
assert.deepEqual(errors, [], 'an error in a frame');
console.log(`The refinement pass (round ${id}) leaves the fight alone`);
process.exit(0);
