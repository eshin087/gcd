// The hero's cloak hung as cloth (`?cloak=a|b|c`, src/entities/player/motion/cloak.js; ADR-hero-refine), headless: the drawn
// figure alone, at the drawn frame. What the brief asked of it, as numbers (`a`, cloth all the time):
//   it hangs close to his legs at rest, trails in a run, settles in a breath after a stop
//   it never goes through his legs or the carried blade, never stretches, never under the floor
//   it stays a sheet: a spin or a roll never wrings it into a rope or balls it up behind him
//   it goes by the way he moves: back from a run forward, before the way he backs up; the level's wind moves it
//   a second paint of a frame draws the same cloth, the same steps the same cloth, 30 and 120 Hz much the same
//   nothing of the fight moves by it: his joints and his place are as they are with it off
// And what the owner asked for after `a` (2026-12-27: room between the cloak and his legs as it hangs; the cloak before in
// motion), as numbers (`b`, cloth as he stands):
//   standing it hangs a little out behind him, with air between it and his legs, and moves; it does not lie on them
//   on the move, in a cut, a roll, a charge the cloak drawn is the one drawn with the switch off, to the point
//   from the one to the other nothing jumps, nothing is thrown: at a stop, at his first step, as he raises his guard
// And `c` (2026-12-28), `b` but for backing off from a foe, where the sheet on his chest stood out the way he was going:
//   straight back, back and to a side, at a walk: it hangs from his shoulders, near his back, its hem as steady as it was
//   from any run into it, out of it and to a stop: nothing jumps
//   everywhere else, and without a foe locked on, it is `b` to the point
// usage: node cloak.mjs <repoRoot> [a|b|c] [rest|run|fight|back|only|same]   (`c` and every part, unless told; back, only: c's)
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

const args = process.argv.slice(3), id = args.find((a) => /^[abc]$/.test(a)) ?? 'c', only = args.find((a) => a !== id);
globalThis.location = new URL(`http://localhost/?refine=0&cloak=${id}`);
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const { setRefined } = await imp('src/entities/player/refine.js');
const COLS = 11, KNEE = 0.45;

/** The hero on the courtyard, the boss still, `gap` m off. */
function stage(on = true) {
  setRefined('cloak', typeof on === 'string' ? on : on ? id : '0');
  const G = build('ash'), { game, input } = G, p = game.player, d = game.dragon;
  new THREE.Scene().add(game.fx.add.mesh);
  const view = (game.heroMotion = new HeroMotion(game));
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  p.debug.teleport(0, 0);
  p.yaw = Math.PI;
  const S = { G, game, input, p, view, sim: [], foe: 30 };
  const coat = p.rig.skins.find((s) => s.joints && s.binv);
  S.draw = (read) => {
    p.rig.root.updateMatrixWorld(true);
    try {
      view.present();
      assert(view.meta.applied, 'the drawn figure is the one the cloak hangs on');
      const at = coat.geo.attributes;
      return read?.(at.position.array, at.normal.array);
    } finally {
      view.restore();
    }
  };
  S.cloth = () => view.pose.graph.surfaces.find((s) => s.garment).skin.cloth;
  /** `n` frames of `every` ticks with the stick at (x, y): `each` reads the net after every one. */
  S.go = (n, x, y, each, every = 1) => {
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < every; k++) {
        input.axis = { x, y };
        d.position.set(0, 0, -S.foe);
        game.mouseGround.copy(d.position);
        G.tick(DT);
      }
      S.draw();
      if (on) each?.(S.cloth(), i);
    }
  };
  return S;
}

/** What is wrong with a net by itself: stretched, under the floor, inside a leg, through the carried blade. */
function sound(C, label) {
  const { X, long, caps1, radii, limb, view, T } = C;
  let worst = 0, inside = 0;
  for (let i = C.nh; i < C.n; i++) {
    const o = i * 3, top = ((T.held - 1) * COLS + (i % COLS)) * 3;
    assert(Number.isFinite(X[o] + X[o + 1] + X[o + 2]), `${label}: a point of the cloth is not a number`);
    assert(X[o + 1] > view.y + 0.015, `${label}: the cloth is under the floor (${X[o + 1] - view.y})`);
    worst = Math.max(worst, Math.hypot(X[o] - X[top], X[o + 1] - X[top + 1], X[o + 2] - X[top + 2]) / long[i]);
    for (let k = 3; k < 7; k++) {
      const q = k * 6, j = (k - 3) * 10, x = X[o] - caps1[q], y = X[o + 1] - caps1[q + 1], z = X[o + 2] - caps1[q + 2];
      const a = (x * limb[j] + y * limb[j + 1] + z * limb[j + 2]) / limb[j + 9];
      if (a < 0 || a > 1) continue;
      const m = radii[k * 2] + (radii[k * 2 + 1] - radii[k * 2]) * a - T.body.gap;
      const s = x * limb[j + 6] + y * limb[j + 7] + z * limb[j + 8], f = x * limb[j + 3] + y * limb[j + 4] + z * limb[j + 5];
      inside = Math.max(inside, m - Math.hypot(s, f));
    }
  }
  assert(worst < 1.02, `${label}: the cloth is ${((worst - 1) * 100).toFixed(1)} % longer than it is`);
  return inside;
}
/** The cloak's lean behind him, degrees: from the held row to the hem's middle, along the way he faces. */
function lean(C) {
  const { X, axis0: A } = C, mid = (COLS - 1) / 2, a = ((C.T.held - 1) * COLS + mid) * 3;
  let x = 0, y = 0, z = 0;
  for (let c = 3; c < COLS - 3; c++) {
    const o = ((C.rows - 1) * COLS + c) * 3;
    x += (X[o] - X[a]) / (COLS - 6);
    y += (X[o + 1] - X[a + 1]) / (COLS - 6);
    z += (X[o + 2] - X[a + 2]) / (COLS - 6);
  }
  return (Math.atan2(-(x * A.hx + z * A.hz), -y) * 180) / Math.PI;
}
/** How far the low cloth hangs behind the nearer leg, cm. */
function behind(C) {
  const { X, caps1, view } = C;
  let sum = 0, n = 0;
  for (let i = C.nh; i < C.n; i++) {
    const o = i * 3;
    if (X[o + 1] - view.y > 0.8 || X[o + 1] - view.y < KNEE - 0.15) continue;
    let near = 9;
    for (let k = 3; k < 7; k++) {
      const q = k * 6, bx = caps1[q + 3] - caps1[q], by = caps1[q + 4] - caps1[q + 1], bz = caps1[q + 5] - caps1[q + 2];
      const x = X[o] - caps1[q], y = X[o + 1] - caps1[q + 1], z = X[o + 2] - caps1[q + 2];
      const t = Math.max(0, Math.min(1, (x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)));
      near = Math.min(near, Math.hypot(x - bx * t, y - by * t, z - bz * t) - 0.11);
    }
    sum += near;
    n++;
  }
  return (sum / n) * 100;
}
/** How wide its lower rows are from end to end, against the same rows laid flat (their mean). */
function wide({ X, rest, rows }) {
  const span = (A, r) => Math.hypot(...[0, 1, 2].map((k) => A[(r * COLS + COLS - 1) * 3 + k] - A[r * COLS * 3 + k]));
  let w = 0;
  for (let r = 4; r < rows; r++) w += span(X, r) / span(rest, r);
  return w / (rows - 4);
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const say = (...a) => console.log('ok  ', ...a);
/** Painted twice the same, stepped twice the same, and the fight the same without it. */
function same() {
  const story = (on) => {
    const S = stage(on), out = [], sim = [];
    S.p.takeLock();
    const { rig } = S.p;
    const beat = (n, x, y, act) => {
      for (let i = 0; i < n; i++) {
        act?.(S.input, i);
        S.go(1, x, y);
        if (i % 7 === 0) out.push(S.draw((P) => P.slice(0, 9000)));
        rig.root.updateMatrixWorld(true);
        sim.push(S.p.position.x, S.p.position.z, S.p.yaw, ...rig.sword.matrixWorld.elements, ...rig.chest.matrixWorld.elements);
      }
    };
    beat(20, 0, 0);
    beat(30, 0, 1);
    beat(40, 0, 1, (I, i) => (i === 0 ? I.press(0) : i === 3 && I.up(0)));
    beat(40, 1, 0, (I, i) => (i === 0 ? I.hold('Space') : i === 3 && I.release('Space')));
    beat(20, 0, 0);
    const a = S.draw((P) => P.slice()), b = S.draw((P) => P.slice());
    assert.deepEqual(a, b, 'a second paint of the same frame moved the cloth');
    return { out, sim };
  };
  const one = story(true), two = story(true), off = story(false);
  assert.deepEqual(one.out, two.out, 'the same steps drew another cloth');
  assert.deepEqual(one.sim, off.sim, 'the cloth moved the fight');
  assert.notDeepEqual(one.out, off.out, 'the switch draws nothing');
  say(`${one.sim.length / 35} frames: painted twice, stepped twice, and the fight as it is without it`);
}

const NET = {
  // at rest it hangs, close, and it does not tremble
  rest() {
    for (const lock of [false, true]) {
      const S = stage();
      if (lock) assert(S.p.takeLock());
      S.go(150, 0, 0);
      const off = [], tilt = [];
      let last = null, went = null, moved = 0, all = 0, back = 0;
      S.go(240, 0, 0, (C) => {
        assert(sound(C, 'at rest') < 0.03, 'at rest: the cloth is inside a leg');
        off.push(behind(C));
        tilt.push(lean(C));
        if (last) {
          const now = C.X.map((x, i) => x - last[i]);
          for (let i = C.nh * 3; i < C.n * 3; i++) {
            moved = Math.max(moved, Math.abs(now[i]));
            all++;
            if (went && now[i] * went[i] < -1e-6) back++; // (over a millimetre one way, then the other)
          }
          went = now;
        }
        last = C.X.slice();
      });
      // (11 cm in the stance before `?heroStance=a`, 12 in the wider one; the cloak it replaces hung 36 to 39 off)
      assert(mean(off) < 13, `at rest it hangs ${mean(off).toFixed(1)} cm off his legs`);
      assert(Math.abs(mean(tilt)) < 14, `at rest it slants ${mean(tilt).toFixed(1)} degrees`);
      // (his weight shifts and a fold may creep off a leg: slowly, and never to and fro)
      assert(moved < 0.006, `at rest a point of it moves ${(moved * 1000).toFixed(1)} mm a frame`);
      assert(back / all < 0.001, `at rest it trembles: ${((100 * back) / all).toFixed(2)} % of its steps turn back`);
      say(`${lock ? 'on guard' : 'at ease'}: ${mean(off).toFixed(1)} cm off his legs, ${mean(tilt).toFixed(1)} degrees, ${(moved * 1000).toFixed(1)} mm a frame at most, ${((100 * back) / all).toFixed(2)} % of them back`);
    }
  },
  // it goes by the way he moves, and by the wind; it settles after a stop
  run() {
    const run = (x, y, every = 1, before, lead = 60) => {
      const S = stage();
      assert(S.p.takeLock());
      S.go(40, 0, 0);
      before?.(S);
      S.go(lead / every, x, y, (C) => sound(C, 'in a run'), every);
      const a = [], off = [];
      S.go(75 / every, x, y, (C) => (sound(C, 'in a run'), a.push(lean(C)), off.push(behind(C))), every);
      return { S, tilt: mean(a), off: mean(off) };
    };
    const still = run(0, 0), rest = still.tilt, ahead = run(0, 1);
    const back = run(0, -1, 1, null, 90); // (once what his first step kicked up has come down: a second or a little over)
    assert(ahead.tilt > 16 && ahead.tilt < 48, `in a run it trails at ${ahead.tilt.toFixed(1)} degrees`);
    // (backing up the air lays it on his legs. How far it leans there is up to them: `?lockRun=a` kicks them up behind him)
    assert(back.off < still.off + 3 && back.off < ahead.off - 8 && back.tilt < ahead.tilt - 6,
      `backing up it still streams behind him: ${back.off.toFixed(1)} cm off his legs, ${back.tilt.toFixed(1)} degrees (ahead ${ahead.off.toFixed(1)}, ${ahead.tilt.toFixed(1)}; still ${still.off.toFixed(1)})`);
    // a stop: it swings, and is still again in a second and a half
    let last = null, calm = 0, most = 0;
    ahead.S.go(120, 0, 0, (C, i) => {
      let far = 0;
      if (last) for (let k = 0; k < C.n * 3; k++) far = Math.max(far, Math.abs(C.X[k] - last[k]));
      last = C.X.slice();
      if (i > 2 && i < 30) most = Math.max(most, far);
      if (far > 0.009) calm = i;
    });
    assert(calm < 96, `after a stop it is still swinging at ${(calm / 60).toFixed(2)} s`);
    assert(most > 0.01, 'after a stop it does not swing at all');
    const slow = run(0, 1, 2).tilt;
    assert(Math.abs(slow - ahead.tilt) < 8, `30 Hz trails at ${slow.toFixed(1)} degrees, 60 Hz at ${ahead.tilt.toFixed(1)}`);
    // the living world's one wind: from before him it lifts it, from behind it presses it to his legs
    const wind = (z) => run(0, 0, 1, (S) => {
      S.game.world.life = { on: (piece) => piece === 'wind', wind: { at: (x, y, out) => Object.assign(out, { x: 0, z, k: 0, alarm: 0 }) } };
    }).tilt;
    const face = wind(3.2), after = wind(-3.2);
    assert(face > rest + 5 && after < rest + 1, `the wind does not move it: ${after.toFixed(1)} from behind, ${rest.toFixed(1)} still, ${face.toFixed(1)} in his face`);
    say(`run ${ahead.tilt.toFixed(0)}, back ${back.tilt.toFixed(0)}, still ${rest.toFixed(0)} degrees behind him; wind in his face ${face.toFixed(0)}, from behind ${after.toFixed(0)}; 30 Hz ${slow.toFixed(0)}; settled ${(calm / 60).toFixed(2)} s after a stop`);
  },
  // cuts, a roll, a charge, a turn: out of his legs, whole, no point thrown
  fight() {
    const acts = {
      lights: (I, i) => (i % 14 === 0 ? I.press(0) : i % 14 === 3 && I.up(0)),
      heavy: (I, i) => (i === 0 ? I.press(2) : i === 3 && I.up(2)),
      charge: (I, i) => (i === 0 ? I.press(2) : i === 60 && I.up(2)),
      roll: (I, i) => (i === 0 ? I.hold('Space') : i === 3 && I.release('Space')),
      guard: (I, i) => (i === 0 ? I.press(1) : i === 50 && I.up(1)),
      'roll, light': (I, i) => (i === 0 ? I.hold('Space') : i === 3 ? I.release('Space') : i === 26 ? I.press(0) : i === 29 && I.up(0)),
      'sprint, light': (I, i) => (i === 0 ? I.hold('ShiftLeft') : i === 40 ? I.press(0) : i === 43 ? I.up(0) : i === 50 && I.release('ShiftLeft')),
    };
    const stick = { roll: [1, 0], 'roll, light': [0, 1], 'sprint, light': [0, 1] };
    for (const [name, act] of Object.entries(acts)) {
      const S = stage();
      assert(S.p.takeLock());
      S.go(50, 0, 0);
      let deep = 0, far = 0, high = 0, thin = 9, last = null;
      for (let i = 0; i < 130; i++) {
        act(S.input, i);
        S.go(1, ...(stick[name] ?? [0, 0]), (C) => {
          deep = Math.max(deep, sound(C, name));
          thin = Math.min(thin, wide(C));
          const { X, last: g } = C;
          for (let k = C.nh; k < C.n; k++) {
            // (about his chest, from frame to frame)
            const x = X[k * 3] - g.x, y = X[k * 3 + 1] - g.y, z = X[k * 3 + 2] - g.z;
            if (last) far = Math.max(far, Math.hypot(x - last[k * 3], y - last[k * 3 + 1], z - last[k * 3 + 2]));
            if (S.p.state !== 'roll') high = Math.max(high, y);
          }
          last = C.X.slice();
          for (let k = 0; k < C.n; k++) (last[k * 3] -= g.x), (last[k * 3 + 1] -= g.y), (last[k * 3 + 2] -= g.z);
        });
      }
      assert(deep < 0.075, `${name}: the cloth is ${(deep * 100).toFixed(1)} cm inside a leg`);
      assert(far < 0.75, `${name}: a point of the cloth goes ${(far * 100).toFixed(0)} cm in a frame`);
      assert(thin > 0.55, `${name}: the cloth is wrung to ${(thin * 100).toFixed(0)} % of its width`);
      say(`${name}: at most ${(deep * 100).toFixed(1)} cm into a leg's round, ${(far * 100).toFixed(0)} cm a frame, ${(high * 100).toFixed(0)} cm over his chest, ${(thin * 100).toFixed(0)} % of its width at least`);
    }
  },
  same,
};

const press = (b, from, to) => (I, i) => (i === from ? I.press(b) : i === to && I.up(b));
/** One story drawn twice, without the switch and with it: the coat a frame each, and what the cloth is at. */
function both(script) {
  return [false, true].map((on) => {
    const S = stage(on), rows = [];
    assert(S.p.takeLock());
    S.go(60, 0, 0);
    for (const [n, x, y, act] of script) for (let i = 0; i < n; i++) {
      act?.(S.input, i);
      S.go(1, x, y);
      const C = on ? S.cloth() : null, inv = S.p.rig.root.matrixWorld.clone().invert(), m = new THREE.Vector3();
      rows.push({
        led: C?.led, state: S.p.state, lean: C && lean(C), inside: C?.led === 0 ? sound(C, 'hung') : 0,
        coat: S.draw((P) => P.slice()),
        // (the net about his chest, and where the sheet on its springs has it: how far a point of either goes in a frame)
        net: C && about(C, C.X), sheet: C && about(C, C.aim1),
      });
    }
    return rows;
  });
}
const about = ({ n, last }, A) => A.slice(0, n * 3).map((q, k) => q - [last.x, last.y, last.z][k % 3]);
/** The farthest a point goes from one of two lists of points to the other. */
const far = (a, b, from = 0) => {
  let most = 0;
  for (let k = from; k < a.length; k += 3) most = Math.max(most, Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2]));
  return most;
};
const HUNG = {
  // it hangs a little out behind him, off his legs, and it is alive
  rest() {
    for (const lock of [false, true]) {
      const S = stage();
      if (lock) assert(S.p.takeLock());
      S.go(150, 0, 0);
      const off = [], tilt = [], low = [], high = [];
      let last = null, step = 0;
      S.go(300, 0, 0, (C) => {
        assert(C.led === 0, 'as he stands it hangs by itself');
        assert(sound(C, 'at rest') === 0, 'at rest: the cloth is inside a leg');
        off.push(behind(C));
        tilt.push(lean(C));
        if (last) step = Math.max(step, far(C.X, last, C.nh * 3));
        last = C.X.slice(0, C.n * 3);
        for (let c = 0; c < COLS; c++) {
          const o = ((C.rows - 1) * COLS + c) * 3, z = C.X[o] * C.axis0.hx + C.X[o + 2] * C.axis0.hz;
          low[c] = Math.min(low[c] ?? 9, z);
          high[c] = Math.max(high[c] ?? -9, z);
        }
      });
      const goes = mean(high.map((h, c) => h - low[c])) * 100, [least, most] = [Math.min(...tilt), Math.max(...tilt)];
      assert(mean(off) > 16 && mean(off) < 36, `at rest it hangs ${mean(off).toFixed(1)} cm off his legs`);
      assert(least > 4 && most < 17, `at rest it hangs ${least.toFixed(1)} to ${most.toFixed(1)} degrees out behind him`);
      assert(goes > 3 && goes < 16, `at rest its hem goes ${goes.toFixed(1)} cm to and fro in five seconds`);
      assert(step < 0.008, `at rest a point of it goes ${(step * 1000).toFixed(1)} mm in a frame`);
      say(`${lock ? 'on guard' : 'at ease'}: ${mean(off).toFixed(0)} cm of air off his legs, ${least.toFixed(0)} to ${most.toFixed(0)} degrees out behind him, its hem going ${goes.toFixed(0)} cm to and fro, ${(step * 1000).toFixed(1)} mm a frame at most`);
    }
  },
  // on the move it is the cloak he has without the switch; stopped, it comes down from there and hangs
  run() {
    story('ahead, left, right, back, a stop', both([[50, 0, 1], [36, -1, 0], [36, 1, 0], [40, 0, -1], [130, 0, 0]]), id === 'c' ? 90 : 120); // (`c`: not as he backs off)
  },
  fight() {
    const SPACE = (I, i) => (i === 0 ? I.hold('Space') : i === 3 && I.release('Space'));
    const acts = {
      'three lights': [[60, 0, 0, (I, i) => i < 50 && (i % 22 === 0 ? I.press(0) : i % 22 === 3 && I.up(0))], [160, 0, 0]], // (long enough to swing out)
      heavy: [[190, 0, 0, press(2, 0, 3)]],
      charge: [[240, 0, 0, press(2, 0, 70)]],
      roll: [[30, 1, 0, SPACE], [110, 0, 0]],
      guard: [[110, 0, 0, press(1, 0, 60)]],
    };
    for (const [name, script] of Object.entries(acts)) story(name, both(script), name === 'guard' ? 0 : 25);
  },
  // `c`: backing off from his foe, in the run that leans him toward the foe as he goes (`?lockRun=c`)
  back() {
    if (id !== 'c') return;
    setRefined('lockRun', 'c');
    for (const [name, x, y, most] of [['straight back', 0, -1, 30], ['back and right', 0.72, -0.72, 30], ['back and left', -0.72, -0.72, 30], ['at a walk', 0, -0.45, 24]]) {
      const [now, was] = ['c', 'b'].map((on) => {
        const S = stage(on), tilt = [];
        let last = null, step = 0, stop = 0, deep = 0;
        assert(S.p.takeLock());
        S.go(60, 0, 0);
        const see = (C) => {
          if (on === 'c') deep = Math.max(deep, sound(C, name)); // (`b` is the sheet there, not the net)
          const net = about(C, C.X), d = last ? far(net, last, C.nh * 3) : 0;
          last = net;
          return d;
        };
        S.go(14, x, y, see);
        S.go(60, x, y, (C) => (step = Math.max(step, see(C)), tilt.push(lean(C))));
        S.go(100, 0, 0, (C, i) => (stop = Math.max(stop, see(C)), i === 99 && assert(C.led === 0 && C.backing < 0.01, `${name}: stopped, it does not hang as he stands`)));
        return { tilt: mean(tilt), top: Math.max(...tilt), low: Math.min(...tilt), step, stop, deep };
      });
      const say2 = `${name}: ${now.low.toFixed(0)} to ${now.top.toFixed(0)} degrees out behind him (\`b\`: ${was.low.toFixed(0)} to ${was.top.toFixed(0)}), ${(now.step * 100).toFixed(0)} cm in a frame at most (${(was.step * 100).toFixed(0)}), ${(now.stop * 100).toFixed(0)} as he stops (${(was.stop * 100).toFixed(0)})`;
      assert(now.low > -2 && now.top < most, say2);
      assert(now.step < Math.max(0.1, was.step * 1.05) && now.stop < Math.max(0.1, was.stop * 1.1), say2);
      assert(now.deep < 0.09, `${name}: the cloth is ${(now.deep * 100).toFixed(1)} cm inside a leg`);
      if (name === 'straight back') assert(was.tilt > 30 && now.tilt < was.tilt - 10, say2);
      say(say2);
    }
    setRefined('lockRun', '0');
  },
  // `c`: and nowhere else
  only() {
    if (id !== 'c') return;
    const SPACE = (I, i) => (i === 0 ? I.hold('Space') : i === 3 && I.release('Space'));
    const stories = {
      'locked on: ahead, left, right, a stop': [true, [[40, 0, 1], [30, -1, 0], [30, 1, 0], [30, -0.7, 0.7], [60, 0, 0]]],
      'locked on: lights, a heavy, the guard, a roll': [true, [[60, 0, 0, (I, i) => i < 50 && (i % 22 === 0 ? I.press(0) : i % 22 === 3 && I.up(0))], [70, 0, 0, press(2, 0, 3)], [40, 0, 0, press(1, 0, 25)], [60, 1, 0, SPACE]]],
      'no foe locked on: every way': [false, [[40, 0, 1], [40, 0, -1], [30, -1, 0], [30, 0.7, -0.7], [50, 0, 0]]],
      // (past a foe this near he goes 40 degrees backward from him by the end of it, his hips still on his way: that is no backing off)
      'locked on, a foe 5 m off: right, left, a stop': [true, [[68, 1, 0], [62, -1, 0], [40, 0, 0]], 5],
    };
    for (const [name, [lock, script, foe = 30]] of Object.entries(stories)) {
      setRefined('lockRun', foe < 30 ? 'c' : '0');
      const [now, was] = ['c', 'b'].map((on) => {
        const S = stage(on), rows = [];
        S.foe = foe;
        if (lock) assert(S.p.takeLock());
        S.go(40, 0, 0);
        for (const [n, x, y, act] of script) for (let i = 0; i < n; i++) {
          act?.(S.input, i);
          S.go(1, x, y);
          rows.push(S.draw((P) => P.slice()));
        }
        return rows;
      });
      now.forEach((P, i) => P.forEach((q, k) => assert(q === was[i][k], `${name}: frame ${i}: its cloak is not \`b\`'s`)));
      say(`${name}: ${now.length} frames, \`b\` to the point`);
    }
    setRefined('lockRun', '0');
  },
  same,
};
/** One story: the original to the point where that leads, no point of it faster than there on the way, and hung at the end. */
function story(name, [was, now], least = 25) {
  let led = 0, off = 0, step = 0, sheet = 0, still = 0;
  now.forEach((r, i) => {
    if (r.led === 1) return void (led++, (off = Math.max(off, far(r.coat, was[i].coat))));
    if (!i) return;
    const d = far(r.net, now[i - 1].net);
    step = Math.max(step, d);
    sheet = Math.max(sheet, far(r.sheet, now[i - 1].sheet));
    if (d > 0.012) still = i;
  });
  const free = now.findLastIndex((r) => r.led > 0) + 1, end = now.slice(-20).map((r) => r.lean), [low, high] = [Math.min(...end), Math.max(...end)];
  assert(led >= least, `${name}: ${led} frames of the cloak he has on the move`);
  assert(off < 1e-9, `${name}: on the move his cloak is ${(off * 1000).toFixed(2)} mm off the one without the switch`);
  assert(step < sheet * 1.1 + 0.03, `${name}: a point of it goes ${(step * 100).toFixed(0)} cm in a frame, ${(sheet * 100).toFixed(0)} without the switch`);
  assert(now.at(-1).led === 0 && low > 3 && high < 18 && high - low < 4, `${name}: at the end it hangs ${low.toFixed(1)} to ${high.toFixed(1)} degrees out behind him`);
  assert(!led || still - free < 90, `${name}: let go, it swings for ${((still - free) / 60).toFixed(2)} s`);
  say(`${name}: ${led} of ${now.length} frames the cloak it was, to the point; elsewhere ${(step * 100).toFixed(0)} cm a frame at most (it was ${(sheet * 100).toFixed(0)}); ${led ? `let go, still in ${Math.max(0, (still - free) / 60).toFixed(2)} s, ` : ''}${end.at(-1).toFixed(0)} degrees out behind him`);
}
const PARTS = id === 'a' ? NET : HUNG;
assert(!only || PARTS[only], `no part called ${only}`);
for (const [name, part] of Object.entries(PARTS)) if (!only || only === name) part();
assert.deepEqual(errors, [], 'an error in a frame');
console.log(id === 'a' ? 'The cloak hangs, trails, settles and keeps off his legs' : 'The cloak hangs off his back as he stands, and is the one it was as he moves');
process.exit(0);
