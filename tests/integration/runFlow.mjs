// gcd's run, the ways out of it into a light, a heavy, a charge and the guard, and the ways back into it (`?runFlow=`, ADR-run-flow;
// `?runSwing=`, ADR-run-swing), measured on him as DRAWN: HeroMotion.present(), the pose the player sees. (The
// simulation alone once hid a sprint that was drawn wrong: ADR-sprint-pose.)
//
// The page's query is read once, as the modules load, so each version of it is a process of its own that prints its
// numbers; this one compares them. A limit sits between the option's number and the one from before the switches (in the
// brackets), which breaks it: never widen one to pass, move it only when the owner changed the motion. How much a join
// jumped before hung on the moment of the stride he pressed at (the blade after a sprint's heavy 9° .. 34° in a frame), so
// each is taken at the moment it was worst (`at`, 0..1 of the run clip's two strides; the other versions press on the same
// tick).
//
// usage: node tests/integration/runFlow.mjs <repoRoot> [--table]     --table: every number of every version
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url), ROOT = path.resolve(process.argv[2] ?? '.');
const VERSIONS = { before: '', steady: 'runSwing=c&runFlow=a', lively: 'runSwing=d&runFlow=a' };
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
const f1 = (x) => x.toFixed(1);

// ---------------------------------------------------------------- one version, measured
/** `waits`: how many ticks each case runs before its press, as the first version found them (none: find them). */
async function measure(query, waits) {
  globalThis.location = new URL('http://localhost/?' + query); // (before any import of the game's)
  const { makeHarness, DT } = await import('./moveHarness.mjs');
  const { build, imp, THREE, errors } = await makeHarness(ROOT);
  const { HeroMotion } = await imp('src/entities/player/motion/index.js');
  const { DIM } = await imp('src/entities/player/heroDims.js');
  const { RUN_FLOW_ID } = await imp('src/entities/player/runFlow.js');
  const { RUN_SWING_ID } = await imp('src/entities/player/tripoPose.js');
  const D = 180 / Math.PI, G = build('ash'), { game, input } = G, p = game.player, r = p.rig, boss = game.dragon;
  new THREE.Scene().add(game.fx.add.mesh); // (the harness has no pipeline: the particles need a scene)
  const view = (game.heroMotion = new HeroMotion(game));
  G.run(0.2);
  game.flow.debug.toState('boss');
  boss.debug.setAI?.(false);
  p.debug.god = true;
  const R = { flow: RUN_FLOW_ID, swing: RUN_SWING_ID, waits: [], run: {}, into: {}, back: {}, blow: {} };
  let played = 0; // what the game itself did, every tick: where he is, how he faces, what state he is in
  const tick = () => {
    boss.position.set(0, 0, -14);
    game.mouseGround.set(p.position.x, 0, p.position.z - 20);
    G.tick(DT);
    for (const c of `${p.state} ${p.position.x} ${p.position.z} ${p.yaw}`) played = (Math.imul(played, 31) + c.charCodeAt(0)) | 0;
  };
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4();
  /** the pose the player sees now, in his own frame (+z his front): points in cm, angles in deg */
  const draw = () => {
    view.present();
    p.object3d.updateMatrixWorld(true);
    inv.copy(p.object3d.matrixWorld).invert();
    const at = (o, x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)).multiplyScalar(100);
    const s = { tip: at(r.sword, 0, 0, DIM.drawnTip), hand: at(r.sword), free: at(r.arms.L.fore, 0, -DIM.foreArm), head: at(r.head), hips: at(r.pelvis), v: Math.hypot(p.vel.x, p.vel.z) * 100 * DT };
    s.blade = s.tip.clone().sub(s.hand).normalize();
    const up = at(r.chest, 0, 1).sub(at(r.chest));
    s.lean = Math.atan2(up.z, up.y) * D;
    s.feet = ['L', 'R'].flatMap((k) => [at(r.legs[k].foot).setY(at(r.legs[k].foot).y - 6), at(r.legs[k].foot, 0, -0.05, 0.15)]); // (heel, toe; left, right)
    view.restore();
    return s;
  };
  const start = (fast, at = 0) => {
    input.up(2);
    input.release('ShiftLeft');
    input.axis = { x: 0, y: 0 };
    p.debug.teleport(0, 20);
    p.yaw = Math.PI;
    for (let i = 0; i < 70; i++) tick();
    if (fast) input.hold('ShiftLeft');
    input.axis = { x: 0, y: 1 };
    for (let i = 0; i < 48; i++) tick();
    // (drawn from here on, as the page does: the drawn pose remembers what it drew)
    const n = waits?.[R.waits.length];
    let i = 0;
    for (let was = 1, there = false; n ? i < n : !there && i < 120; i++) {
      tick();
      draw();
      const u = (p.anim.tripoClip.u - at + 1) % 1;
      there = i >= 12 && u < was && u < 0.1;
      was = u;
    }
    R.waits.push(i);
  };
  /** the most any one frame changes, over drawn frames F */
  const most = (F, change) => F.reduce((a, s, i) => (i ? Math.max(a, change(s, F[i - 1])) : 0), 0);

  for (const [name, fast, n] of [['run', false, 80], ['sprint', true, 52]]) {
    start(fast);
    const F = [];
    for (let i = 0; i < n; i++) { tick(); F.push(draw()); }
    const pitch = F.map((s) => Math.asin(s.blade.y) * D);
    R.run[name] = {
      tip: most(F, (a, b) => a.tip.distanceTo(b.tip)),
      free: most(F, (a, b) => a.free.distanceTo(b.free)),
      pitch: Math.max(...pitch) - Math.min(...pitch),
      // a sole on the floor (within 2 cm of it, this frame and the last): how far it moves over it
      skid: most(F, (a, b) => Math.max(...a.feet.map((q, k) => (q.y < 2 && b.feet[k].y < 2 ? Math.hypot(q.x - b.feet[k].x, q.z - b.feet[k].z + a.v) : 0)))),
    };
  }
  // out of the run (and the sprint) into each attack: the first 16 frames (40 of a charge: it takes over from the heavy on the
  // 19th), the stick let go on the fifth; and the blow itself. spT: HEAVY held out of a sprint, but let go before it is a charge
  for (const [name, fast, kind, at] of [['runL', false, 'L', 0], ['runH', false, 'H', 0], ['runC', false, 'C', 0], ['spL', true, 'L', 0], ['spH', true, 'H', 0], ['spC', true, 'C', 0], ['spT', true, 'T', 0]]) {
    const off = { C: 50, T: 14 }[kind]; // (when a held one is let go)
    start(fast, at);
    tick();
    const F = [draw()], blow = [];
    if (off) input.press(2);
    else input.click(kind === 'H' ? 2 : 0);
    for (let i = 0; i < 95; i++) {
      if (i === 4) { input.axis = { x: 0, y: 0 }; input.release('ShiftLeft'); }
      if (i === off) input.up(2);
      tick();
      const s = draw(), k = p.atk, d = k?.def;
      if (i < (kind === 'C' ? 40 : 16)) F.push(s);
      if (d && !k.pending && k.t >= d.windup && k.t <= d.windup + d.active) blow.push([i, ...s.tip.toArray(), ...s.hand.toArray()]);
      else if (blow.length) break;
    }
    R.into[name] = { lean: most(F, (a, b) => Math.abs(a.lean - b.lean)), head: most(F, (a, b) => a.head.distanceTo(b.head)), blade: most(F, (a, b) => a.blade.angleTo(b.blade) * D) };
    R.blow[name] = blow;
  }
  // and back into it, the stick held all through: from the first frame after the attack
  for (const [name, fast, n, press, at] of [['runLL', false, 80, { 0: 0, 14: 0 }, 0.5], ['runH', false, 80, { 0: 2 }, 0.75], ['spH', true, 85, { 0: 2 }, 0.25]]) {
    start(fast, at);
    const F = [];
    let cut = false, home = false;
    for (let i = 0; i < n; i++) {
      if (i in press) input.click(press[i]);
      tick();
      const s = draw(), runs = p.state === 'run' || p.state === 'sprint';
      cut ||= !runs;
      home ||= cut && runs;
      if (home) F.push(s);
    }
    R.back[name] = { n: F.length, hand: most(F, (a, b) => a.hand.distanceTo(b.hand)), blade: most(F, (a, b) => a.blade.angleTo(b.blade) * D) };
  }
  // and out of the run into the guard, and back, the stick held all through: let go early, and once he has settled into it
  R.guard = {};
  for (const [held, at] of [[12, 0], [24, 0.5]]) {
    start(false, at);
    tick();
    const F = [draw()];
    input.press(1);
    for (let i = 0; i < held + 24; i++) {
      if (i === held) input.up(1);
      tick();
      F.push(draw());
    }
    for (const [k, part] of [['up', F.slice(0, held + 1)], ['off', F.slice(held)]]) {
      const was = R.guard[k], now = { blade: most(part, (a, b) => a.blade.angleTo(b.blade) * D), free: most(part, (a, b) => a.free.distanceTo(b.free)), hips: most(part, (a, b) => a.hips.distanceTo(b.hips)), head: most(part, (a, b) => a.head.distanceTo(b.head)) };
      R.guard[k] = was ? Object.fromEntries(Object.keys(now).map((q) => [q, Math.max(was[q], now[q])])) : now;
    }
  }
  return { ...R, played, errors: errors.length };
}

if (process.argv.includes('--measure')) {
  const [query, waits] = process.argv.slice(process.argv.indexOf('--measure') + 1);
  const R = await measure(query, JSON.parse(waits));
  process.stdout.write(`\n@@${JSON.stringify(R)}\n`, () => process.exit(0));
} else await compare();

// ---------------------------------------------------------------- the versions, compared
async function compare() {
  const read = (query, waits = null) => new Promise((done) => {
    const c = spawn(process.execPath, [HERE, ROOT, '--measure', query, JSON.stringify(waits)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    c.stdout.on('data', (b) => (text += b));
    c.on('close', () => done(JSON.parse(/\n@@(.*)\n/.exec(text)?.[1] ?? 'null')));
  });
  let fails = 0;
  const assert = (ok, m) => {
    if (!ok) fails++;
    out(ok ? 'ok  ' : 'FAIL', m);
  };
  const V = {};
  for (const [name, query] of Object.entries(VERSIONS)) {
    V[name] = await read(query, V.before?.waits);
    assert(V[name] && !V[name].errors, `${name} (?${query}): it ran, no errors`);
    if (!V[name]) return process.exit(1);
  }
  const B = V.before;
  if (process.argv.includes('--table')) for (const [name, R] of Object.entries(V)) for (const k of ['run', 'into', 'back', 'guard']) for (const [m, x] of Object.entries(R[k])) out(`  ${name.padEnd(7)} ${k.padEnd(5)} ${m.padEnd(7)}`, Object.entries(x).map(([n, v]) => `${n} ${f1(v)}`).join('  '));

  out("\n== the page's own run is the one the owner picked, until they pick another ==");
  assert(B.swing === 'b' && B.flow === '0', `no query: ?runSwing=${B.swing}, ?runFlow=${B.flow}`);
  for (const [name, tip, pitch] of [['steady', { run: 8, sprint: 12 }, 22], ['lively', { run: 11, sprint: 17 }, 43]]) {
    const R = V[name];
    out(`\n== ${name} (?${VERSIONS[name]}) ==`);
    assert(R.played === B.played, 'pictures only: every tick he is where he was, facing as he did, in the same state');
    for (const m of ['run', 'sprint']) {
      const a = R.run[m], b = B.run[m];
      assert(a.tip <= tip[m], `${m}: the point of the sword moves ${f1(a.tip)} cm in a frame at most (<= ${tip[m]}; ${f1(b.tip)} before) ("i dont like how the sword is moving during the run")`);
      assert(a.pitch <= pitch, `${m}: the blade tips ${f1(a.pitch)}° up and down a stride (<= ${pitch}; ${f1(b.pitch)})`);
      const free = { run: 12.5, sprint: 20 }[m];
      assert(a.free <= free, `${m}: the free hand ${f1(a.free)} cm in a frame at most (<= ${free}; ${f1(b.free)}): the clip's loop is closed`);
      assert(a.skid <= 4.5, `${m}: a foot on the floor slides ${f1(a.skid)} cm in a frame at most (<= 4.5; ${f1(b.skid)}): it lands with the hips`);
    }
    for (const [m, how, lean, head] of [['runL', 'the run into a light', 12.5, 12.5], ['runH', 'the run into a heavy', 12, 17], ['runC', 'the run into a charge', 12, 12], ['spL', 'the sprint into its light', 15, 22], ['spC', 'the sprint into a charge', 8, 9.5]]) {
      const a = R.into[m], b = B.into[m];
      assert(a.lean <= lean && a.head <= head, `${how}: his chest leans ${f1(a.lean)}° in a frame at most (<= ${lean}; ${f1(b.lean)}), his head goes ${f1(a.head)} cm (<= ${head}; ${f1(b.head)})`);
    }
    const { spC } = R.into;
    assert(spC.blade <= 24, `the sprint into a charge: the blade turns ${f1(spC.blade)}° in a frame at most (<= 24; ${f1(B.into.spC.blade)}): no wait with the sword in the air, no whip down from there`);
    for (const [m, how, key, most, unit] of [['runLL', 'two lights', 'hand', 26, 'cm'], ['runLL', 'two lights', 'blade', 22, '°'], ['runH', 'a heavy', 'blade', 10.5, '°'], ['spH', "the sprint's heavy", 'blade', 15, '°']]) {
      const a = R.back[m], b = B.back[m];
      assert(a.n > 20 && a[key] <= most, `${how}, then the run again: the ${key === 'hand' ? 'sword hand goes' : 'blade turns'} ${f1(a[key])} ${unit} in a frame at most (<= ${most}; ${f1(b[key])})`);
    }
    for (const [m, how, blade, free, head] of [['up', 'the run into the guard', 24, 18, 7], ['off', 'the guard let go, then the run again', 28, 28, 7]]) {
      const a = R.guard[m], b = B.guard[m];
      assert(a.blade <= blade && a.free <= free && a.head <= head && a.hips <= 2.6, `${how}: the blade turns ${f1(a.blade)}° in a frame at most (<= ${blade}; ${f1(b.blade)}), the free hand goes ${f1(a.free)} cm (<= ${free}; ${f1(b.free)}), his head ${f1(a.head)} cm (<= ${head}; ${f1(b.head)}), his hips ${f1(a.hips)} cm (<= 2.6; ${f1(b.hips)})`);
    }
    // the blow is the same: the point and the hand on every frame it can land, but the sprint light's first three (the running
    // pose is still in them) and the sprint heavy's, held a moment or not (how far its steps got decides 12 cm of it, before the
    // switch too)
    for (const [m, blow] of Object.entries(R.blow)) {
      const was = B.blow[m], far = Math.max(0, ...blow.slice(m === 'spL' ? 3 : 0).map((q, i) => { const w = was[i + (m === 'spL' ? 3 : 0)]; return w ? Math.max(Math.hypot(q[1] - w[1], q[2] - w[2], q[3] - w[3]), Math.hypot(q[4] - w[4], q[5] - w[5], q[6] - w[6])) : 999; }));
      const room = m === 'spH' || m === 'spT' ? 13 : 0.5;
      assert(blow.length > 4 && blow.length === was.length && blow[0][0] === was[0][0] && far <= room, `${m}: the blow lands on the same ${blow.length} frames, from ${blow[0]?.[0]}, the sword within ${f1(far)} cm of where it was (<= ${room})`);
    }
  }
  out(fails ? `\n${fails} FAILED` : '\nRUN FLOW OK');
  process.exit(fails ? 1 : 0);
}
