// AUTO quality (ADR-200), headless: the REAL controller (render/autoQuality.js) fed frame-time traces
// from device models (a GPU whose time follows the pixel count, a slow CPU, a display that holds the
// frame rate down, a noisy GPU at the edge of a step), and the scale steps it takes out. Also the
// frame-rate cap's pacing, the URL switches, the labels and the F2 cycle (the REAL GameFlow method).
// usage: node autoq.mjs <repoRoot> [scenario]
//   scenario: ladder | bench | gpu | probe | cpu | held | spikes | calm | edge | pacer | switches | cycle | all
import { pathToFileURL } from 'node:url';
import './shim.mjs';

import * as THREE from 'three';
const ROOT = process.argv[2];
const SCEN = process.argv[3] || 'all';
const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { CONFIG } = await imp('src/core/config.js');
const AQ = await imp('src/render/autoQuality.js');
const { AutoQuality, ladderFor, FramePacer, qualityLabel, fpsCapOn, autoFromSearch, capFromSearch, floorFromSearch, autoShadowFromSearch, liteAutoFromSearch, asyncBenchFromSearch, touchFromSearch, mobilePerfParam, mobilePerfFromSearch, mobileDefaultsOn, createAutoBench } = AQ;
const { GameFlow } = await imp('src/game/flow.js');
const { SHADOW_PCF_MODES, shadowPcfMode, shadowSingleMode, buildCommonGlsl, createSharedUniforms, LAYER_CASTER } = await imp('src/render/shaderLib.js');
const { Pipeline, wyrmTapsFromSearch, WYRM_TAPS_MODES } = await imp('src/render/pipeline.js');
const { AudioEngine, reverbFromSearch, REVERB_MODES } = await imp('src/audio/audio.js');
const { reliefHalfMode } = await imp('src/world/ground.js');
const { createForest, shadowCullFromSearch } = await imp('src/world/forest.js');
const { Colliders } = await imp('src/world/colliders.js');

const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => {
  if (!c) {
    fails++;
    out('FAIL', m);
  } else out('ok  ', m);
};
const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// the controller's logic is tested on a ladder down to 0.75x; the game ships with the owner's 1x floor
const C = { ...CONFIG.autoQuality, floor: 0.75 };
const scales = (a) => a.steps.map((s) => s.scale).join(' ');

/** A device: per frame the GPU's ms at scale s (`gpu(s)`), the script's ms (`cpu`), the display's
 *  refresh (`hz`, vsync: a frame lasts a whole number of refreshes), `noise` (± share, seeded),
 *  `timer` (the GPU's time is readable), `calm(t)`, `spike(t)` (a frame of that many s instead).
 *  Runs `secs` s through `a` and returns the scale over time. */
function run(a, dev, secs, t0 = 0) {
  const rnd = mulberry32(dev.seed ?? 7);
  const R = 1000 / (dev.hz ?? 60);
  const trace = [];
  let t = t0;
  while (t < t0 + secs) {
    const n = 1 + (dev.noise ? (rnd() * 2 - 1) * dev.noise : 0);
    const gpu = dev.gpu(a.scale) * n;
    const cpu = (dev.cpu ?? 2) * n;
    let ms = Math.max(gpu, cpu, dev.floorMs ?? 0);
    ms = Math.ceil(ms / R - 1e-9) * R;
    const sp = dev.spike?.(t);
    const dt = sp ?? ms / 1000;
    t += dt;
    if (a.sample(dt, cpu, dev.timer ? gpu : null, dev.calm ? dev.calm(t) : true)) trace.push([+t.toFixed(1), a.scale]);
  }
  return trace;
}
/** A GPU of `mpMs` ms per megapixel plus a fixed `fixed` ms, on a `w` x `h` CSS screen. */
const gpuOf = (mpMs, fixed = 1, w = 1440, h = 900) => (s) => fixed + mpMs * (w * s * h * s) / 1e6;

const SCENARIOS = {};

SCENARIOS.ladder = () => {
  out('\n== the ladder for a screen');
  const st = C.steps;
  assert(ladderFor(st, 1, 0.75).map((s) => s.scale).join(' ') === '1 0.75', 'a 1x screen: 1 0.75');
  assert(ladderFor(st, 2, 0.75).map((s) => s.scale).join(' ') === '2 1.5 1.25 1 0.75', 'a 2x screen: 2 1.5 1.25 1 0.75');
  assert(ladderFor(st, 1.75, 0.75).map((s) => s.scale).join(' ') === '1.75 1.5 1.25 1 0.75', 'a 1.75x screen: the top step drawn at 1.75');
  assert(ladderFor(st, 1, 0.5).map((s) => s.scale).join(' ') === '1 0.75 0.5', 'floor 0.5: 0.5 is a step');
  assert(ladderFor(st, 1, 1).map((s) => s.scale).join(' ') === '1', 'floor 1 on a 1x screen: one step');
  assert(ladderFor(st, 0.6, 0.75).length === 1, 'a screen under the floor still has one step');
  const a = new AutoQuality(C, { cap: 2 });
  assert(a.scale === 2 && a.index === 0, 'starts at the top step');
  a.index = 2;
  a.setCap(1);
  assert(a.scale === 1 && scales(a) === '1 0.75', `moved to a 1x screen at 1.25x: the nearest step under it (${a.scale})`);
  assert(a.setCap(1) === false, 'the same ratio again changes nothing');
};

SCENARIOS.wantsless = () => {
  out('\n== no step left: it asks for less (the lite world, ADR-216)');
  const feed = (a, secs, ms, script = 2) => { for (let t = 0; t < secs; t += ms / 1000) a.sample(ms / 1000, script, null, false); };
  const a = new AutoQuality(C, { cap: 2 });
  feed(a, 4, 40);
  assert(a.index > 0 && a.wantsLess === false, `slow with steps left: it steps down (to ${a.scale}x) and asks for nothing more`);
  a.index = a.lowest;
  a.reset();
  feed(a, 5, 40);
  assert(a.wantsLess === true && a.index === a.lowest, `slow at its floor (${a.scale}x): it asks for less`);
  feed(a, 10, 16.7);
  assert(a.wantsLess === true, 'it keeps asking once the frames hold (for the page load: the lite world does not flicker)');
  const b = new AutoQuality(C, { cap: 2 });
  b.index = b.lowest;
  b.reset();
  feed(b, 5, 16.7);
  assert(b.wantsLess === false, 'at its floor and holding the target: nothing asked');
};

SCENARIOS.bench = () => {
  out('\n== the first guess');
  const a = new AutoQuality(C, { cap: 2 });
  assert(a.pick(3) === 0, 'a fast GPU (3 ms at 2x): stays at 2x');
  const b = new AutoQuality(C, { cap: 2 });
  b.pick(20); // 1.5x: 20 × (0.25 + 0.75 × 0.5625) = 13.4 ms > 11.7 (60 fps × 0.7); 1.25x: 10.9
  assert(b.scale === 1.25, `20 ms at 2x: the highest step predicted to fit is ${b.scale}x (1.25)`);
  const c = new AutoQuality(C, { cap: 2 });
  c.pick(200);
  assert(c.scale === 0.75, 'a hopeless GPU: the floor');
  const d = new AutoQuality(C, { cap: 2 });
  d.pick(NaN);
  assert(d.scale === 2, 'no reading: no change');
  for (let k = 0; k < 4; k++) assert(a.predict(10, 0, k + 1) < a.predict(10, 0, k), `predicted cost falls step by step (${a.steps[k].scale} → ${a.steps[k + 1].scale})`);
  assert(Math.abs(a.predict(10, 0, 0) - 10) < 1e-9, 'the same step predicts the reading');
};

SCENARIOS.gpu = () => {
  out('\n== a GPU-bound device settles at the highest step that holds 60 fps');
  for (const timer of [true, false]) {
    // 20 ms per megapixel: 2x (5.2 MP) 104 ms, 1.5x 59, 1.25x 41, 1x 27, 0.75x 16
    const dev = { gpu: gpuOf(11, 1), timer, cpu: 2 }; // 2x 58 ms, 1.5x 33, 1.25x 23, 1x 15.3, 0.75x 9
    const a = new AutoQuality(C, { cap: 2 });
    const tr = run(a, dev, 60);
    assert(a.scale === 1, `${timer ? 'timer' : 'no timer'}: 2x → ${tr.map((x) => x[1]).join(' → ')} (at 1x the frame is 15.3 ms)`);
    const at1 = tr.findIndex((x) => x[1] === 1);
    assert(at1 === 2 && tr[at1][0] < 15, `  1x reached in ${at1 + 1} steps down, at ${tr[at1]?.[0]} s`);
    // after that: with a timer nothing; without one only probes (an up and its way back), ever rarer
    const later = run(a, dev, 600, 60);
    const all = [...tr.slice(at1 + 1), ...later];
    assert(timer ? all.length === 0 : all.length <= 2 * (C.backoff.length + 1) && all.length % 2 === 0, `  then ${all.length} steps in 11 minutes (${all.map((x) => `${x[0]}s:${x[1]}`).join(' ')})`);
    assert(a.scale === 1, `  and still at ${a.scale}x`);
  }
};

SCENARIOS.probe = () => {
  out('\n== no GPU timer: a step up is a probe, a failed one waits longer each time');
  const dev = { gpu: gpuOf(11, 1), timer: false, cpu: 2 };
  const a = new AutoQuality(C, { cap: 2 });
  a.index = 3; // 1x, where it holds
  a.reset();
  const tr = run(a, dev, 900);
  const ups = tr.filter((x, i) => x[1] > (tr[i - 1]?.[1] ?? 1));
  assert(ups.length === C.backoff.length + 1, `${ups.length} probes up in 15 minutes (backoff ${C.backoff.join(', ')} s, then never)`);
  const gaps = ups.slice(1).map((u, i) => u[0] - ups[i][0]);
  assert(gaps.every((g, i) => g >= C.backoff[i]), `  further apart each time: ${gaps.map((g) => g.toFixed(0)).join(', ')} s`);
  assert(a.scale === 1, `  back at 1x after each (${a.scale})`);
  // a faster device: the probe holds
  const fast = { gpu: gpuOf(2, 1), timer: false, cpu: 2 };
  const b = new AutoQuality(C, { cap: 2 });
  b.index = 3;
  b.reset();
  const tb = run(b, fast, 60);
  assert(b.scale === 2, `a fast GPU at 1x climbs to 2x in ${tb.length} probes (${tb.map((x) => `${x[0]}s:${x[1]}`).join(' ')})`);
};

SCENARIOS.cpu = () => {
  out('\n== a CPU-bound device: the resolution is not the limit, nothing changes');
  for (const timer of [true, false]) {
    const dev = { gpu: gpuOf(1, 1), cpu: 30, timer };
    const a = new AutoQuality(C, { cap: 2 });
    const tr = run(a, dev, 120);
    assert(tr.length === 0 && a.scale === 2, `${timer ? 'timer' : 'no timer'}: script 30 ms a frame → ${tr.length} steps, ${a.scale}x`);
  }
};

SCENARIOS.held = () => {
  out('\n== the frame rate held down from outside (a 30 fps battery saver): two tries, undone, never again');
  // the script reports little and there is no timer: it looks GPU-bound, but no step helps (two in a
  // row are needed: the first may be hidden by vsync)
  const dev = { gpu: () => 4, cpu: 2, timer: false, floorMs: 33.3 };
  const a = new AutoQuality(C, { cap: 2 });
  const tr = run(a, dev, 300);
  assert(tr.length === 3 && tr[0][1] === 1.5 && tr[1][1] === 1.25 && tr[2][1] === 2, `steps: ${tr.map((x) => `${x[0]}s:${x[1]}`).join(' ')}`);
  assert(a.scale === 2 && a.lowest === 0, `back at 2x and no step down again (lowest ${a.lowest})`);
  assert(/did not help/.test(a.log[a.log.length - 1]?.why), `why: ${a.log[a.log.length - 1]?.why}`);
  const b = new AutoQuality(C, { cap: 2 });
  const tb = run(b, { ...dev, timer: true }, 300);
  assert(tb.length === 0 && b.scale === 2, `with a GPU timer (4 ms of a 33 ms frame): not the GPU, ${tb.length} steps`);
};

SCENARIOS.spikes = () => {
  out('\n== single long frames (a tab switch, a hitch) are not slowness');
  const dev = { gpu: gpuOf(2, 1), cpu: 2, timer: false, spike: (t) => (Math.floor(t) % 4 === 0 && t % 1 < 0.02 ? 0.4 : null) };
  const a = new AutoQuality(C, { cap: 2 });
  const tr = run(a, dev, 120);
  assert(tr.length === 0 && a.scale === 2, `a 400 ms frame every 4 s: ${tr.length} steps`);
  const b = new AutoQuality(C, { cap: 2 });
  const hitch = { gpu: gpuOf(2, 1), cpu: 2, timer: false, spike: (t) => (t % 3 < 0.02 ? 0.12 : null) };
  const tb = run(b, hitch, 120);
  assert(tb.length === 0, `a 120 ms hitch every 3 s: ${tb.length} steps`);
};

SCENARIOS.calm = () => {
  out('\n== no step up during a fight; a step down may come in one');
  const slowDev = { gpu: gpuOf(11, 1), timer: true, cpu: 2, calm: () => false };
  const a = new AutoQuality(C, { cap: 2 });
  run(a, slowDev, 30);
  assert(a.scale === 1, `slow in a fight: down to ${a.scale}x`);
  const fast = { gpu: gpuOf(2, 1), timer: true, cpu: 2, calm: () => false };
  const tr = run(a, fast, 120, 30);
  assert(tr.length === 0 && a.scale === 1, `fast again in a fight: stays at ${a.scale}x for 2 minutes`);
  const tr2 = run(a, { ...fast, calm: () => true }, 30, 150);
  assert(a.scale === 2, `the fight over: up to ${a.scale}x (${tr2.map((x) => `${x[0]}s:${x[1]}`).join(' ')})`);
};

SCENARIOS.edge = () => {
  out('\n== a noisy GPU at the edge of a step: no flicker');
  // 1.25x is 17.5 ms ± 15 % (55 - 66 fps on a 60 Hz screen with vsync it is 30 or 60); 1x is 11.6 ms
  for (const timer of [true, false]) {
    for (const seed of [1, 2, 3]) {
      const dev = { gpu: gpuOf(10, 0.5, 1440, 900), timer, cpu: 2, noise: 0.15, seed };
      const a = new AutoQuality(C, { cap: 2 });
      const tr = run(a, dev, 1200);
      const settled = tr.filter((x) => x[0] > 60);
      const limit = timer ? 0 : 2 * (C.backoff.length + 1);
      assert(settled.length <= limit, `${timer ? 'timer' : 'no timer'} seed ${seed}: settled at ${a.scale}x, ${settled.length} steps after the first minute in 20 (≤ ${limit})`);
    }
  }
};

SCENARIOS.pacer = () => {
  out('\n== the 60 fps cap: every n-th refresh, an even pace');
  const pace = (hz, on, n = 600) => {
    const p = new FramePacer(60);
    p.on = on;
    const R = 1000 / hz;
    const drawn = [];
    for (let i = 0; i < n; i++) if (p.tick(i * R)) drawn.push(i * R);
    const gaps = drawn.slice(60).map((t, i) => t - drawn[59 + i]);
    const steady = drawn.filter((t) => t >= 100 * R); // after the first refreshes have measured the screen
    return { fps: ((steady.length - 1) / (steady[steady.length - 1] - steady[0])) * 1000, even: Math.max(...gaps) - Math.min(...gaps) < 0.01, gap: gaps[0] };
  };
  for (const [hz, want] of [[60, 60], [90, 90], [120, 60], [144, 72], [165, 82.5], [240, 60]]) {
    const r = pace(hz, true);
    assert(Math.abs(r.fps - want) < 2 && r.even, `${hz} Hz capped: ${r.fps.toFixed(1)} fps, even (${r.gap.toFixed(2)} ms)`);
  }
  const off = pace(120, false);
  assert(Math.abs(off.fps - 120) < 1, `120 Hz uncapped: ${off.fps.toFixed(0)} fps`);
};

SCENARIOS.switches = () => {
  out('\n== the URL switches, the cap default and the labels');
  assert(autoFromSearch('') === C.on && autoFromSearch('?autoq=0') === false && autoFromSearch('?autoq=1') === true, '?autoq: default, 0, 1');
  assert(capFromSearch('') === null && capFromSearch('?fpscap=0') === false && capFromSearch('?fpscap=1') === true, '?fpscap: automatic, 0, 1');
  assert(CONFIG.autoQuality.floor === 1, 'the shipped floor is 1x (the owner picked it: fewer, bigger letters below)');
  assert(floorFromSearch('') === CONFIG.autoQuality.floor && floorFromSearch('?autoqFloor=0.5') === 0.5 && floorFromSearch('?autoqFloor=x') === CONFIG.autoQuality.floor, '?autoqFloor');
  const g = { settings: { fpsCap: null }, touch: { active: false } };
  assert(fpsCapOn(g) === false, 'desktop: no cap by default');
  g.touch.active = true;
  assert(fpsCapOn(g) === !!CONFIG.fpsCap.touch, 'touch: capped by default');
  g.settings.fpsCap = false;
  assert(fpsCapOn(g) === false, 'touch with the cap turned off: none');
  const a = new AutoQuality(C, { cap: 2 });
  a.index = 2;
  assert(qualityLabel({ autoQuality: true }, a, CONFIG.quality) === 'AUTO 1.25x', 'label: AUTO 1.25x');
  assert(qualityLabel({ autoQuality: false, quality: 0 }, a, CONFIG.quality) === 'LOW', 'label: LOW');
};

SCENARIOS.cycle = () => {
  out('\n== F2 / the pause menu: AUTO → LOW → MEDIUM → HIGH → AUTO');
  let applied = 0;
  const game = { settings: { quality: CONFIG.defaultQuality, autoQuality: true }, autoQ: new AutoQuality(C, { cap: 2 }), applyQuality: () => applied++ };
  const logs = [];
  const fake = { game, _try: (fn) => fn(), _log: (t) => logs.push(t) };
  const seen = [];
  for (let i = 0; i < 4; i++) {
    GameFlow.prototype.cycleQuality.call(fake);
    seen.push(game.settings.autoQuality ? 'AUTO' : CONFIG.quality[game.settings.quality].name);
  }
  assert(seen.join(' ') === 'LOW MEDIUM HIGH AUTO', `cycle: ${seen.join(' → ')}`);
  assert(applied === 4 && logs[3] === 'Quality: AUTO', `applied each time; "${logs.join('", "')}"`);
  const old = { game: { settings: { quality: 2 }, applyQuality() {} }, _try: (fn) => fn(), _log() {} };
  GameFlow.prototype.cycleQuality.call(old);
  assert(old.game.settings.quality === 0 && !old.game.settings.autoQuality, 'without a controller the presets cycle as before (HIGH → LOW)');
  const g2 = { settings: { fpsCap: null }, touch: { active: true } };
  GameFlow.prototype.toggleFpsCap.call({ game: g2, _log() {} });
  assert(g2.settings.fpsCap === !CONFIG.fpsCap.touch, 'the pause menu turns the touch cap off');
};

SCENARIOS.autoShadow = () => {
  out('\n== ?autoShadow=1: 1024 shadow step on step-down and at the 1x floor (ADR-adaptive-shadows)');
  assert(autoShadowFromSearch('') === false && autoShadowFromSearch('?autoShadow=0') === false && autoShadowFromSearch('?autoShadow=1') === true, '?autoShadow: default false, 0, 1');
  assert(liteAutoFromSearch('') === false && liteAutoFromSearch('?liteAuto=0') === false && liteAutoFromSearch('?liteAuto=1') === true, '?liteAuto: default false, 0, 1');
  assert(asyncBenchFromSearch('') === false && asyncBenchFromSearch('?asyncBench=0') === false && asyncBenchFromSearch('?asyncBench=1') === true, '?asyncBench: default false, 0, 1');
  // 1x iGPU laptop at shipped 1x floor: today 1 step; with autoShadow, 1x/2048 -> 1x/1024
  const def1 = new AutoQuality(CONFIG.autoQuality, { cap: 1 });
  assert(def1.steps.length === 1 && def1.step.shadow === 2048, 'default 1x screen at 1x floor: 1 step (2048)');
  const as1 = new AutoQuality(CONFIG.autoQuality, { cap: 1, autoShadow: true });
  assert(as1.steps.length === 2 && as1.steps[0].shadow === 2048 && as1.steps[1].shadow === 1024 && as1.steps[1].scale === 1, 'autoShadow 1x screen at 1x floor: 1x/2048 -> 1x/1024');
  assert(as1.predict(20, 0, 1) < 20 && Math.abs(as1.predict(as1.predict(20, 0, 1), 1, 0) - 20) < 1e-9, 'predict drops on shadow step and is symmetric');
  // 2x phone at shipped 1x floor: 2x/2048 -> 1.5x/1024 -> 1.25x/1024 -> 1x/1024
  const as2 = new AutoQuality(CONFIG.autoQuality, { cap: 2, autoShadow: true });
  assert(as2.steps.map((s) => `${s.scale}/${s.shadow}`).join(' ') === '2/2048 1.5/1024 1.25/1024 1/1024', `autoShadow 2x ladder: ${as2.steps.map((s) => `${s.scale}/${s.shadow}`).join(' ')}`);
  // live toggle
  assert(def1.setAutoShadow(true) === true && def1.steps.length === 2, 'setAutoShadow(true) rebuilds ladder live');
  assert(def1.setAutoShadow(false) === true && def1.steps.length === 1, 'setAutoShadow(false) restores default ladder');
  // slow 1x iGPU laptop under vsync: drops to 1x/1024, does NOT undo it, then sets wantsLess for ?liteAuto=1
  const feed = (a, secs, ms, script = 2) => { for (let t = 0; t < secs; t += ms / 1000) a.sample(ms / 1000, script, null, false); };
  feed(as1, 4, 33.3);
  assert(as1.index === 1 && as1.step.shadow === 1024, `slow 1x laptop steps to 1x/${as1.step.shadow}`);
  assert(qualityLabel({ autoQuality: true }, as1, CONFIG.quality) === 'AUTO 1x · 1024', `label shows 1024 shadow step (${qualityLabel({ autoQuality: true }, as1, CONFIG.quality)})`);
  feed(as1, 5, 33.3);
  assert(as1.index === 1 && as1.wantsLess === true, 'still slow at 1x/1024 under vsync: keeps 1024 shadows and sets wantsLess');
};

SCENARIOS.benchMachine = () => {
  out('\n== Start-up AUTO benchmark state machine: blocking default + ?asyncBench=1 timer/fence/fallback (ADR-adaptive-shadows)');
  const B = CONFIG.autoQuality.bench;

  // 1. Default blocking path: calls gl.readPixels, completes even if state leaves 'title' on frame 1
  {
    const aq = new AutoQuality(C, { cap: 2 });
    let reads = 0, clock = 100, autoBench = null, state = 'boss';
    const gl = { RGBA: 6408, UNSIGNED_BYTE: 5121, readPixels() { reads++; clock += 24; } };
    const bench = createAutoBench({
      cfg: C, gl, gpuT: null, async: false,
      now: () => clock,
      onDone: (ms, a) => { autoBench = { ms: +ms.toFixed(2), at: a.scale, state }; a.pick(ms, a.index); },
    });
    for (let i = 0; i < B.warm + B.frames + 2; i++) {
      const t0 = clock;
      bench.step(aq, 1 / 60, t0, 1280 * 720);
    }
    assert(!bench.active && autoBench != null && autoBench.ms === 24 && autoBench.state === 'boss', `default blocking bench completes off title (${JSON.stringify(autoBench)})`);
    assert(reads === B.warm + B.frames && aq.scale < 2, `blocking bench readPixels=${reads}, picked ${aq.scale}x`);
  }

  // 2. ?asyncBench=1 timer path: 0 readPixels, completes immediately off title
  {
    const aq = new AutoQuality(C, { cap: 2 });
    let reads = 0, polls = 0, clock = 0, autoBench = null;
    const gl = { readPixels() { reads++; } };
    const gpuT = { ok: true, poll() { polls++; return polls > B.warm ? 28 : null; } };
    const bench = createAutoBench({
      cfg: C, gl, gpuT, async: true,
      now: () => clock,
      onDone: (ms, a) => { autoBench = { ms: +ms.toFixed(2), at: a.scale }; a.pick(ms, a.index); },
    });
    for (let i = 0; i < B.warm + B.frames; i++) {
      clock = i * 16;
      bench.step(aq, 1 / 60, clock - 2, 1280 * 720);
    }
    assert(!bench.active && reads === 0 && autoBench?.ms === 28 && aq.scale < 2, `async timer bench: 0 readPixels, autoBench=${JSON.stringify(autoBench)}, picked ${aq.scale}x`);
  }

  // 3. ?asyncBench=1 WebGL2 fence path: polls TIMEOUT_EXPIRED -> CONDITION_SATISFIED, 0 readPixels, completes off title
  {
    const aq = new AutoQuality(C, { cap: 2 });
    let reads = 0, clock = 0, autoBench = null, created = 0, deleted = 0;
    const queue = [];
    const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
      ALREADY_SIGNALED: 0x911a,
      TIMEOUT_EXPIRED: 0x911b,
      CONDITION_SATISFIED: 0x911c,
      WAIT_FAILED: 0x911d,
      readPixels() { reads++; },
      flush() {},
      fenceSync() { return { id: ++created, polls: 0 }; },
      clientWaitSync(s) { return ++s.polls >= 3 ? this.CONDITION_SATISFIED : this.TIMEOUT_EXPIRED; },
      deleteSync() { deleted++; },
    };
    const bench = createAutoBench({
      cfg: C, gl, gpuT: null, async: true,
      now: () => clock,
      schedule: (fn) => { queue.push(fn); return queue.length; },
      cancel: () => {},
      onDone: (ms, a) => { autoBench = { ms: +ms.toFixed(2), at: a.scale }; a.pick(ms, a.index); },
    });
    for (let i = 0; i < B.warm + B.frames + 2 && bench.active; i++) {
      const t0 = clock;
      bench.step(aq, 1 / 60, t0, 1280 * 720);
      while (queue.length) {
        clock += 10; // 3 polls x 10ms = 30ms GPU latency
        queue.shift()();
      }
    }
    assert(!bench.active && reads === 0 && created === B.frames && deleted === B.frames, `async fence bench: 0 readPixels, ${created} fences created/deleted`);
    assert(autoBench != null && autoBench.ms === 30 && aq.scale < 2, `async fence bench populated autoBench=${JSON.stringify(autoBench)} and picked ${aq.scale}x`);
  }

  // 4. ?asyncBench=1 fence 120-poll give-up fallback: STILL populates autoBench and picks a tier!
  {
    const aq = new AutoQuality(C, { cap: 2 });
    let clock = 0, autoBench = null, deleted = 0, polls = 0;
    const queue = [];
    const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
      ALREADY_SIGNALED: 0x911a,
      TIMEOUT_EXPIRED: 0x911b,
      CONDITION_SATISFIED: 0x911c,
      WAIT_FAILED: 0x911d,
      flush() {},
      fenceSync() { return { id: 1 }; },
      clientWaitSync() { polls++; return this.TIMEOUT_EXPIRED; },
      deleteSync() { deleted++; },
    };
    const bench = createAutoBench({
      cfg: C, gl, gpuT: null, async: true,
      now: () => clock,
      schedule: (fn) => { queue.push(fn); return queue.length; },
      cancel: () => {},
      maxPolls: 120,
      onDone: (ms, a) => { autoBench = { ms: +ms.toFixed(2), at: a.scale }; a.pick(ms, a.index); },
    });
    for (let i = 0; i <= B.warm; i++) bench.step(aq, 0.032, clock, 1280 * 720);
    while (queue.length) {
      clock += 2;
      queue.shift()();
    }
    assert(!bench.active && polls === 120 && deleted === 1 && autoBench != null && autoBench.ms >= 200 && aq.scale < 2,
      `fence 120-poll timeout still finishes & picks tier (polls=${polls}, autoBench=${JSON.stringify(autoBench)}, scale=${aq.scale}x)`);
  }

  // 5. ?asyncBench=1 fence WAIT_FAILED fallback + error-guarded finishBench (aq.reset still runs)
  {
    const aq = new AutoQuality(C, { cap: 2 });
    let caught = 0, resets = 0, autoBench = null;
    const origReset = aq.reset.bind(aq);
    aq.reset = () => { resets++; origReset(); };
    const queue = [];
    const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
      ALREADY_SIGNALED: 0x911a,
      TIMEOUT_EXPIRED: 0x911b,
      CONDITION_SATISFIED: 0x911c,
      WAIT_FAILED: 0x911d,
      flush() {},
      fenceSync() { return { id: 1 }; },
      clientWaitSync() { return this.WAIT_FAILED; },
      deleteSync() {},
    };
    const bench = createAutoBench({
      cfg: C, gl, gpuT: null, async: true,
      now: () => 50,
      schedule: (fn) => { queue.push(fn); return queue.length; },
      cancel: () => {},
      guard: (fn) => { try { fn(); } catch { caught++; } },
      onDone: (ms, a) => { autoBench = { ms: +ms.toFixed(2), at: a.scale }; a.pick(ms, a.index); throw new Error('boom'); },
    });
    for (let i = 0; i <= B.warm; i++) bench.step(aq, 0.028, 48, 1280 * 720);
    while (queue.length) queue.shift()();
    assert(!bench.active && autoBench?.ms === 28 && caught === 1 && resets === 1,
      `WAIT_FAILED picks from rawDt (${JSON.stringify(autoBench)}), guard caught error (${caught}), aq.reset ran (${resets})`);
  }
};

SCENARIOS.zoomStep0 = () => {
  out('\n== Phone step-0 zoom ladder deferral + unified atlas cache (ADR-adaptive-shadows)');
  const U = createSharedUniforms();
  const scene = new THREE.Scene(), fxScene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
  cam.userData.zoomArtOff = true; // phone profile
  let bufW = 1920, bufH = 1080, uploaded = 0;
  const renderer = {
    extensions: { has: () => true },
    autoClear: true,
    setSize(w, h) { bufW = w; bufH = h; },
    setPixelRatio() {},
    getDrawingBufferSize(v) { return v.set(bufW, bufH); },
    setRenderTarget() {},
    setClearColor() {},
    clear() {},
    render() {},
    initTexture() { uploaded++; },
  };
  const pipe = new Pipeline(renderer, scene, fxScene, cam, U);
  pipe.zoomArt = 'b'; // multi-step ladder when not on phone
  pipe.setSize(1920, 1080, 1);
  assert(pipe.zoomLadder.length === 1 && pipe._zoomOnlyStep0 === true, `phone zoomArtOff builds step 0 only (steps=${pipe.zoomLadder.length})`);
  assert(pipe._wyrmAtlasCache instanceof Map && pipe._gridCache instanceof Map && pipe._heroAtlasCache instanceof Map, 'unified #242 atlas caches present');
  assert(pipe._artCache === undefined && pipe._heroArtCache === undefined, 'no duplicate #239 atlas caches');
  const step0Uploads = uploaded;
  assert(step0Uploads === 3, `step-0 phone setSize uploaded 3 textures (grid + wyrm + hero; got ${step0Uploads})`);
  // Clearing zoomArtOff and calling updateZoomArt() lazily expands the full ladder without re-uploading step 0
  cam.userData.zoomArtOff = false;
  pipe.updateZoomArt();
  assert(pipe._zoomOnlyStep0 === false && pipe.zoomLadder.length > 1, `clearing zoomArtOff expands full ladder (steps=${pipe.zoomLadder.length})`);
  assert(uploaded === step0Uploads + (pipe.zoomLadder.length - 1) * 2, `lazy expand uploaded only new steps (${uploaded - step0Uploads} for ${pipe.zoomLadder.length - 1} steps)`);
  // Wyrm tap switch updates uniform live
  pipe.setWyrmTaps('9');
  assert(pipe.wyrmTaps === '9' && pipe.asciiMat.uniforms.uWyrmTaps.value === 2, 'setWyrmTaps(9) -> uWyrmTaps = 2');
  pipe.setWyrmTaps('4');
  assert(pipe.wyrmTaps === '4' && pipe.asciiMat.uniforms.uWyrmTaps.value === 0, 'setWyrmTaps(4) -> uWyrmTaps = 0');
  pipe.setWyrmTaps('16');
  assert(pipe.wyrmTaps === '16' && pipe.asciiMat.uniforms.uWyrmTaps.value === 1, 'setWyrmTaps(16) -> uWyrmTaps = 1');
};

SCENARIOS.perfSwitches = () => {
  out('\n== Track 3 perf switches: defaults, URL parsing, GLSL, reverb, shadowCull (ADR-adaptive-shadows)');
  // defaults match today's shipped behaviour
  assert(shadowPcfMode('') === '9' && shadowPcfMode('?shadowPcf=4') === '4' && shadowPcfMode('?shadowPcf=hw') === 'hw' && shadowPcfMode('?shadowPcf=bad') === '9', `?shadowPcf (${SHADOW_PCF_MODES.join('|')})`);
  assert(shadowSingleMode('') === false && shadowSingleMode('?shadowSingle=0') === false && shadowSingleMode('?shadowSingle=1') === true, '?shadowSingle');
  assert(reliefHalfMode('') === false && reliefHalfMode('?reliefHalf=0') === false && reliefHalfMode('?reliefHalf=1') === true, '?reliefHalf');
  assert(wyrmTapsFromSearch('') === '16' && wyrmTapsFromSearch('?wyrmTaps=9') === '9' && wyrmTapsFromSearch('?wyrmTaps=4') === '4' && wyrmTapsFromSearch('?wyrmTaps=bad') === '16', `?wyrmTaps (${WYRM_TAPS_MODES.join('|')})`);
  assert(reverbFromSearch('') === 'full' && reverbFromSearch('?reverb=lite') === 'lite' && reverbFromSearch('?reverb=off') === 'off' && reverbFromSearch('?reverb=bad') === 'full', `?reverb (${REVERB_MODES.join('|')})`);
  assert(shadowCullFromSearch('') === false && shadowCullFromSearch('?shadowCull=0') === false && shadowCullFromSearch('?shadowCull=1') === true, '?shadowCull');

  // GLSL variants from buildCommonGlsl
  const g9 = buildCommonGlsl({ pcf: '9', single: false });
  const g4 = buildCommonGlsl({ pcf: '4', single: false });
  const ghw = buildCommonGlsl({ pcf: 'hw', single: false });
  const g1 = buildCommonGlsl({ pcf: '4', single: true });
  assert(g9.includes('uniform sampler2D uShadowMap;') && g9.includes('return res;') && g9.includes('s / 9.0') && !g9.includes('_shVal'), 'GLSL pcf=9: 3x3 sampler2D loop, no cache');
  assert(g4.includes('uniform sampler2D uShadowMap;') && g4.includes('s * 0.25') && !g4.includes('s / 9.0'), 'GLSL pcf=4: 4-tap RGSS sampler2D');
  assert(ghw.includes('uniform sampler2DShadow uShadowMap;') && ghw.includes('texture(uShadowMap, vec3(') && !ghw.includes('textureLod(uShadowMap'), 'GLSL pcf=hw: sampler2DShadow + hardware texture(vec3)');
  assert(g1.includes('float _shVal = -1.0;') && g1.includes('if (_shVal >= 0.0) return _shVal;'), 'GLSL shadowSingle: per-fragment shadow cache');

  // AudioEngine reverb switch (mock WebAudio context)
  const mkParam = (v = 1) => ({ value: v, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const makeNode = () => ({ gain: mkParam(1), frequency: mkParam(1000), Q: mkParam(1), pan: mkParam(0), playbackRate: mkParam(1), threshold: mkParam(-14), knee: mkParam(10), ratio: mkParam(4), attack: mkParam(0.004), release: mkParam(0.22), connect(d) { return d; }, disconnect() {}, start() {}, stop() {} });
  const mockCtx = {
    sampleRate: 48000, state: 'running', currentTime: 0, destination: makeNode(),
    createGain: makeNode, createBiquadFilter: makeNode, createDynamicsCompressor: makeNode, createWaveShaper: makeNode,
    createBufferSource: makeNode, createOscillator: makeNode, createStereoPanner: makeNode,
    createConvolver: () => ({ ...makeNode(), buffer: null }),
    createBuffer: (ch, len, sr) => ({ numberOfChannels: ch, length: len, sampleRate: sr, _d: Array.from({ length: ch }, () => new Float32Array(len)), getChannelData(i) { return this._d[i]; } }),
    resume: () => Promise.resolve(), close: () => {},
  };
  const eng = new AudioEngine({ events: { on() {} }, level: { id: 'cinderwood' } });
  eng.ctx = mockCtx;
  eng._build();
  assert(eng.reverbMode === 'full' && eng.reverb?.buffer?.numberOfChannels === 2 && eng.reverb.buffer.length === Math.floor(48000 * 2.8), 'reverb full: 2.8 s stereo IR');
  eng.setReverb('lite');
  assert(eng.reverbMode === 'lite' && eng.reverb?.buffer?.numberOfChannels === 1 && eng.reverb.buffer.length === Math.floor(48000 * 1.1), 'reverb lite: 1.1 s mono IR');
  eng.setReverb('off');
  assert(eng.reverbMode === 'off' && eng.reverb === null && eng.reverbIn != null, 'reverb off: convolver bypassed, reverbIn sink kept');
  eng.setReverb('full');
  assert(eng.reverbMode === 'full' && eng.reverb?.buffer?.numberOfChannels === 2, 'reverb full restored from cache');

  // Cinderwood shadowCull switch
  const U = createSharedUniforms();
  const forest = createForest(U, new Colliders());
  const byName = (n) => forest.group.getObjectByName(n);
  assert(forest.shadowCull === false && byName('deepForest').layers.isEnabled(LAYER_CASTER) && byName('brush').layers.isEnabled(LAYER_CASTER), 'forest default: deepForest and brush cast shadows');
  forest.setShadowCull(true);
  assert(forest.shadowCull === true && !byName('deepForest').layers.isEnabled(LAYER_CASTER) && !byName('brush').layers.isEnabled(LAYER_CASTER) && !byName('flagstones').layers.isEnabled(LAYER_CASTER), 'shadowCull on: deepForest, brush, flagstones excluded from LAYER_CASTER');
  assert(byName('trees').layers.isEnabled(LAYER_CASTER) && byName('props').layers.isEnabled(LAYER_CASTER) && byName('rocks').layers.isEnabled(LAYER_CASTER), 'shadowCull on: trees, props, rocks still cast shadows');
  forest.setQuality(1);
  assert(!byName('brush').layers.isEnabled(LAYER_CASTER), 'shadowCull stays respected across setQuality(1)');
  forest.setShadowCull(false);
  assert(byName('deepForest').layers.isEnabled(LAYER_CASTER) && byName('brush').layers.isEnabled(LAYER_CASTER) && byName('flagstones').layers.isEnabled(LAYER_CASTER), 'shadowCull off: casters restored');

  // ?mobilePerf=1 bundled mobile 60fps preset, automatic touch defaults, and URL override precedence
  assert(touchFromSearch('') === false && touchFromSearch('?touch=1') === true && touchFromSearch('?touch=0') === false, 'touchFromSearch parses desktop default false and ?touch=1|0');
  assert(mobilePerfParam('') === null && mobilePerfParam('?mobilePerf=0') === false && mobilePerfParam('?mobilePerf=1') === true, 'mobilePerfParam parses null, 0, 1');
  assert(mobilePerfFromSearch('') === false && mobilePerfFromSearch('?mobilePerf=0') === false && mobilePerfFromSearch('?mobilePerf=1') === true, 'mobilePerfFromSearch parses default off and ?mobilePerf=1');
  assert(mobileDefaultsOn('', false) === false && mobileDefaultsOn('', true) === true && mobileDefaultsOn('?mobilePerf=0', true) === false && mobileDefaultsOn('?mobilePerf=1', false) === true,
    'mobileDefaultsOn: off on desktop, on for touch phones unless ?mobilePerf=0, on anywhere with ?mobilePerf=1');
  // Touch phone defaults: autoShadow=true, asyncBench=true, reliefHalf=true, shadowPcf='9', shadowCull=false, shadowCap=1024 at <=1.5x
  assert(autoShadowFromSearch('?touch=1') === true && asyncBenchFromSearch('?touch=1') === true && reliefHalfMode('?touch=1') === true && shadowCullFromSearch('?touch=1') === false && shadowPcfMode('?touch=1') === '9',
    'touch phone defaults: autoShadow, asyncBench, reliefHalf ON; shadowPcf=9 and shadowCull=false unchanged');
  assert(autoShadowFromSearch('?touch=1&mobilePerf=0') === false && asyncBenchFromSearch('?touch=1&mobilePerf=0') === false && reliefHalfMode('?touch=1&mobilePerf=0') === false,
    '?mobilePerf=0 disables automatic touch defaults cleanly');
  assert(autoShadowFromSearch('?touch=1&autoShadow=0') === false && asyncBenchFromSearch('?touch=1&asyncBench=0') === false && reliefHalfMode('?touch=1&reliefHalf=0') === false,
    'individual ?autoShadow=0, ?asyncBench=0, ?reliefHalf=0 override touch defaults');
  const touchAq = new AutoQuality(CONFIG.autoQuality, { cap: 1.5, autoShadow: true, shadowCap: 1024 });
  assert(touchAq.steps.map((s) => `${s.scale}/${s.shadow}`).join(' ') === '1.5/1024 1.25/1024 1/1024',
    `touch phone 1.5x ladder clamps shadows to 1024 across all steps (${touchAq.steps.map((s) => `${s.scale}/${s.shadow}`).join(' ')})`);
  touchAq.setShadowCap(Infinity);
  assert(touchAq.steps[0].shadow === 2048, 'setShadowCap(Infinity) restores 2048 top shadow step');
  assert(qualityLabel({ autoQuality: false, perfMode: true, quality: 0 }, touchAq, CONFIG.quality) === 'PERFORMANCE', 'qualityLabel reports PERFORMANCE in perfMode');
  assert(autoShadowFromSearch('?mobilePerf=1') === true && asyncBenchFromSearch('?mobilePerf=1') === true && reliefHalfMode('?mobilePerf=1') === true && shadowCullFromSearch('?mobilePerf=1') === true && shadowPcfMode('?mobilePerf=1') === 'hw',
    '?mobilePerf=1 enables autoShadow, asyncBench, reliefHalf, shadowCull, and shadowPcf=hw');
  assert(autoShadowFromSearch('?mobilePerf=1&autoShadow=0') === false && asyncBenchFromSearch('?mobilePerf=1&asyncBench=0') === false && reliefHalfMode('?mobilePerf=1&reliefHalf=0') === false && shadowCullFromSearch('?mobilePerf=1&shadowCull=0') === false && shadowPcfMode('?mobilePerf=1&shadowPcf=9') === '9',
    'explicit URL params override ?mobilePerf=1 defaults');
};

const WANT = SCEN === 'all' ? Object.keys(SCENARIOS) : SCEN.split(',');
for (const name of WANT) {
  if (!SCENARIOS[name]) {
    out(`unknown scenario '${name}' (${Object.keys(SCENARIOS).join(' | ')} | all)`);
    process.exit(2);
  }
  SCENARIOS[name]();
}
out(fails ? `\n${fails} FAILED` : '\nAUTOQ: ALL PASSED');
process.exit(fails ? 1 : 0);
