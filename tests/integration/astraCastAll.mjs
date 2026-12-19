// ADR-astra-cast. Optional, long-running replay of each real move and its
// debug variants. The short astracast suite covers the normal test run.
//   node tests/integration/astraCastAll.mjs . [--supplemental|--terrain] [ash code ...]
import assert from 'node:assert/strict';
import { makeHarness, DT } from './moveHarness.mjs';
import { takes, prepare, needsSet, positionFor, points } from '../../scripts/astraCast/takes.js';

globalThis.location = new URL('http://127.0.0.1/?wyrmModel=0');
const H = await makeHarness(process.argv[2] ?? '.');
const { installAstraCast } = await H.imp('src/dev/astraCast/index.js');
const { recipes, cue } = await H.imp('scripts/astraCast/recipes.js');
const { supplemental, cueFrame } = await H.imp('scripts/astraCast/supplemental.js');
const args = process.argv.slice(3);
const extra = args.includes('--supplemental'), terrain = args.includes('--terrain');
const levels = args.filter(a => !a.startsWith('--'));
const current = d => d.brain?.act ?? d.brain?.action ?? d.move;
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));

function launch(level, real) {
  const G = H.build(level, { real }), g = G.game;
  g.pipeline.render = () => {};
  installAstraCast(g);
  g.flow.debug.toState('boss');
  g.player.debug.god = true;
  G.allowHitstop = extra;
  return G;
}

// The full pass skips repeated intros, except where the phase transition
// itself replaces the stage. A fresh take uses the full preparation instead.
function start(G, r) {
  const g = G.game, d = g.dragon;
  g.world.restore?.();
  d.debug.reset();
  d.debug.startFight();
  d.debug.setAI(false);
  if (extra || r.name === 'overhead' || r.name === 'castOff') {
    prepare(g, r, G.tick);
    return;
  }
  if (d.phase !== r.phase) {
    if (d.debug.setForm) d.debug.setForm(r.phase);
    else if (d.enterPhase) d.enterPhase(r.phase);
    else d.debug['phase' + r.phase]();
    for (let j = 0; j < 700 && (d.phase !== r.phase || current(d)); j++) G.tick(DT);
  }
  positionFor(g, r);
  G.run(0.2);
}

function check(G, r) {
  const g = G.game, d = g.dragon;
  const label = [r.level, r.name, r.phase, r.variant, r.count ?? '', r.kind ?? ''].join(' ').trim();
  start(G, r);
  let pose, action, end, change = 0, anchor = 0, restore = 0;
  let limit = r.frames, n = 0;
  if (!extra) {
    assert.ok(cue(g, r), label + ' refused');
    action = current(d);
    limit = 60 * ((action?.end ?? 22) + 1);
  }
  g.astraCast.onPose = () => { pose = points(g); };
  for (; n < limit; n++) {
    if (extra) {
      cueFrame(g, r, n);
      if (n === r.triggerAt) action = current(d);
      if (n === r.interruptAt) assert.notEqual(current(d), action, label + ' interrupted');
    }
    g.player.hp = g.player.maxHp;
    g.mouseGround.copy(d.position);
    G.tick(DT);
    d.object3d.updateMatrixWorld(true);
    const src = points(g);
    g.pipeline.render();
    const after = points(g);
    for (const key of Object.keys(src)) {
      const delta = distance(src[key], pose[key]);
      change = Math.max(change, delta);
      restore = Math.max(restore, distance(src[key], after[key]));
      const a = d.brain?.act;
      const free = r.level === 'ash' && key === 'palmL' && a?.name === 'crane' && d.anim.gripGap >= 0.12
        && a.t > a.beats[1].end && a.t < a.beats[2].at(0.42);
      const fixed = d.h ? d.h.tripo?.shown && /^palm[LR]$/.test(key)
        : !free && /^(palm[LR]|ankle[LR]|sole[LR]|grip|tip|mouth|muzzle[LR]|sheath|offGrip)$/.test(key);
      if (fixed) anchor = Math.max(anchor, delta);
    }
    if (action && current(d) !== action && end === undefined) end = n;
    if (!extra && end !== undefined && n - end >= 16) break;
  }
  g.astraCast.onPose = null;
  assert.ok(end !== undefined, label + ' did not finish');
  assert.ok(change > 0 && Number.isFinite(change), label + ' missing pose');
  assert.ok(anchor <= 0.0005, label + ' anchor drift ' + anchor);
  assert.ok(restore < 1e-6, label + ' restore drift ' + restore);
  if (r.transition) assert.equal(d.phase, r.phase + 1, label + ' phase');
  return { frames: Math.min(n + 1, limit), anchor };
}

let count = 0, frames = 0;
for (const t of takes) {
  if (levels.length && !levels.includes(t.level)) continue;
  const G = launch(t.level, false);
  const rows = extra ? supplemental(G.game) : [...recipes(G.game)].filter(r => !terrain || needsSet(r));
  let native, samples = 0, peak = 0;
  for (const r of rows) {
    const set = extra ? r.arena === 'native' : needsSet(r);
    if (set && !native) native = launch(t.level, true);
    const result = check(set ? native : G, r);
    samples += result.frames;
    peak = Math.max(peak, result.anchor);
  }
  count += rows.length;
  frames += samples;
  console.log(t.level, rows.length, 'takes,', samples, 'draws, peak socket drift', (peak * 1000).toFixed(3), 'mm');
}
assert.ok(count, 'No matching takes');
if (!levels.length && !terrain) assert.equal(count, extra ? 111 : 1589);
console.log('Cast replay', count, 'takes,', frames, 'draws');
