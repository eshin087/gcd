import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createConstraints, retargetPose} from './constraints.js';

function pose(x = 0) {
  const p = {
    pelvis:[x, .90, 0], spine:[x, 1.1, 0], chest:[x, 1.4, 0], head:[x, 1.7, 0],
    grip:[x+.26, 1, .38], tip:[x+.26, 1, 1.28]
  };
  for (const s of ['L','R']) {
    const sign = s === 'L' ? -1 : 1;
    p['hip'+s] = [x+sign*.1, .9, 0];
    p['knee'+s] = [x+sign*.14, .5, .15];
    p['ankle'+s] = [x+sign*.18, .1, 0];
    p['sole'+s] = [x+sign*.18, 0, .06];
    p['shoulder'+s] = [x+sign*.22, 1.4, 0];
    p['elbow'+s] = [x+sign*.32, 1.1, .02];
    p['palm'+s] = [x+sign*.26, 1, .35];
  }
  return p;
}
const dist = (a, b) => Math.hypot(...a.map((v,i) => v - b[i]));
const near = (a,b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
function checkLengths(out, ref) {
  for (const side of ['L','R']) {
    for (const [a,b] of [['hip','knee'],['knee','ankle'],['ankle','sole'],['shoulder','elbow'],['elbow','palm']]) {
      near(dist(out[a+side], out[b+side]), dist(ref[a+side], ref[b+side]));
    }
  }
}

for (const hz of [30,60,120]) test('support and release at '+hz+' Hz', () => {
  const solver = createConstraints(), start = pose();
  const dt = 1/hz;
  for (let i = 0; i <= hz; i++) {
    const frame = pose(.06*i/hz);
    const saved = structuredClone(frame);
    const result = solver.step(frame, {dt, plantL:true});
    assert.ok(result.shift[0] < 0);
    assert.equal(result.locks.L, 1);
    assert.equal(result.locks.R, 0);
    near(dist(result.points.soleL, start.soleL), 0);
    near(dist(result.points.palmR, frame.palmR), 0);
    assert.deepEqual(frame, saved);
    checkLengths(result.points, frame);
  }
  const frame = pose(.06);
  const release = solver.step(frame, {dt});
  assert.ok(release.locks.L > 0 && release.locks.L < 1);
  for (let i = 0; i < hz; i++) solver.step(frame, {dt});
  near(dist(solver.step(frame, {dt}).points.soleL, frame.soleL), 0);
});

test('stale support fades out during lift and overreach, stays off until a fresh plant', () => {
  for (const delta of [[.11,0,0],[0,.04,0]]) {
    const solver = createConstraints();
    const frame = pose();
    solver.step(frame, {plantR:true});
    for (const key of ['ankleR','soleR']) frame[key] = frame[key].map((v,i) => v + delta[i]);
    const lift = solver.step(frame, {plantR:true});
    assert.ok(lift.locks.R > 0 && lift.locks.R < 1);
    checkLengths(lift.points, frame);
    assert.equal(solver.step(pose(1), {plantR:true}).locks.R, 0);
    assert.equal(solver.step(pose(), {plantR:true}).locks.R, 0);
    solver.reset();
    const replay = solver.step(pose(1), {plantR:true});
    assert.equal(replay.locks.R, 1);
    near(dist(replay.points.soleR, pose(1).soleR), 0);
  }
});

test('release eases the actual offset without chasing the moving ankle', () => {
  // Approximate the low horizontal stride through footwork frames 29–36.
  // Exercise both a late plant flag and an actual swing after the first slip.
  for (const stale of [true, false]) {
    const solver = createConstraints();
    let x = 0, prior = solver.step(pose(), {plantR:true}).points;
    const stride = [.0891, .0747, .0583, .0404, .0339, .025, .025, .025];
    for (const [i, travel] of stride.entries()) {
      const frame = pose(x += travel);
      const {points} = solver.step(frame, {plantR:stale || i === 0});
      const step = dist(points.ankleR, prior.ankleR);
      if (!i) assert.ok(step > .05 && step < .07, 'bounded initial correction');
      else assert.ok(Math.abs(step - travel) < .01, 'no abrupt snap or swing pin');
      checkLengths(points, frame);
      prior = points;
    }
    near(dist(prior.ankleR, pose(x).ankleR), 0);
  }
});

// Local captures are disposable. Re-run this regression when the actual
// close take is available, keeping the synthetic case independent of it.
const capture = new URL('../../.moves/motion/footwork.json', import.meta.url);
if (existsSync(capture)) test('recorded footwork keeps release overshoot below 1 cm across both ankles', () => {
  const {fps, frames, profiles} = JSON.parse(readFileSync(capture, 'utf8'));
  const solver = createConstraints();
  const travel = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  let last, rawHeld = 0, solvedHeld = 0;
  for (const [i, {player}] of frames.entries()) {
    const {points, metrics} = player;
    const solved = solver.step(points, {...metrics, dt:1/fps, limits:profiles.player.limits});
    assert.ok(solved.supported);
    checkLengths(solved.points, points);
    if (last) for (const s of ['L','R']) {
      const k = 'ankle'+s;
      const raw = travel(last.player.points[k], points[k]);
      const next = travel(last.points[k], solved.points[k]);
      assert.ok(next - raw < .01, k + ' at frame ' + i);
      if (s === 'R' && i === 30) assert.ok(next < .06);
      if (s === 'R' && i === 31) assert.ok(next < .08);
      if (metrics['plant'+s] && last.player.metrics['plant'+s]) {
        rawHeld += raw;
        solvedHeld += next;
      }
    }
    last = {player, points:solved.points};
  }
  assert.ok(solvedHeld < rawHeld);
});

test('double support keeps the original root and carries the garment with the pelvis', () => {
  const solver = createConstraints();
  const start = pose();
  solver.step(start, {plantL:true,plantR:true});
  const frame = {...pose(.03), root:[.03,0,0], coat1:[.1,.8,.2], streamer0:[.1,1,.2]};
  const {points, shift} = solver.step(frame, {plantL:true,plantR:true});
  assert.ok(shift[0] < 0);
  assert.deepEqual(points.root, frame.root);
  for (const k of ['coat1','streamer0']) near(dist(points[k],points.pelvis), dist(frame[k],frame.pelvis));
  for (const k of ['soleL','soleR']) near(dist(points[k],start[k]), 0);
  checkLengths(points, frame);
});

test('pin both hands, report unreachable misses and preserve limb lengths', () => {
  const p = pose(), solver = createConstraints();
  const pin = solver.step(p, {handL:[-.05,1.15,.32], handR:[.12,1.14,.24]});
  near(pin.errors.L, 0);
  near(pin.errors.R, 0);
  checkLengths(pin.points, p);
  const far = solver.step(p, {handL:[-.5,3,2], handR:p.shoulderR});
  assert.ok(far.errors.L > 1);
  assert.ok(far.errors.R > 0);
  checkLengths(far.points, p);
});

test('an optional profile bounds the elbow fold when the palm target is too close', () => {
  const p = pose();
  const result = createConstraints().step(p, {handL:p.shoulderL, limits:{elbowMinDeg:60}});
  const a = dist(p.shoulderL, p.elbowL), b = dist(p.elbowL, p.palmL);
  near(result.errors.L, Math.sqrt(a*a + b*b - a*b));
  checkLengths(result.points, p);
});

test('near-straight elbow bend stays on its side as noisy samples alternate', () => {
  const solver = createConstraints(), p = pose();
  p.palmL = [-.22, .8, 0];
  for (const dz of [-.05, -.0001, 0, .0001, .05]) {
    p.elbowL = [-.22, 1.1, dz];
    const frame = solver.step(p, {handL:[-.22,.9,0]});
    assert.ok(frame.points.elbowL[2] < -.1);
    checkLengths(frame.points, p);
  }
});

test('nonhuman, incomplete and degenerate inputs bypass the solver and clear support', () => {
  const solver = createConstraints();
  solver.step(pose(), {plantL:true});
  const flat = pose();
  flat.kneeL = flat.ankleL;
  for (const frame of [flat, {tail:[1,0,0]}, {...pose(), pelvis:[0,NaN,0]}]) {
    const result = solver.step(frame, {plantL:true});
    assert.equal(result.supported, false);
    assert.deepEqual(result.points, frame);
  }
  assert.equal(solver.step(pose(), {humanoid:false}).supported, false);
  const again = solver.step(pose(1), {plantL:true});
  near(dist(again.points.soleL, pose(1).soleL), 0);
});

test('retarget uses target segment lengths and aligns neutral headings', () => {
  const rest = pose(), source = pose(.2);
  const target = Object.fromEntries(Object.entries(rest).map(([name,[x,y,z]]) => [name,[-2*z, 2*y, 2*x]]));
  target.palmL[0] -= .18;
  const copy = structuredClone(target);
  const out = retargetPose(source, rest, target);
  near(out.pelvis[2], .4);
  near(out.hipL[2], .2);
  near(dist(out.tip, out.grip), 1.8);
  checkLengths(out, target);
  assert.deepEqual(target, copy);
  assert.deepEqual(retargetPose(source, rest, {tail:[1,0,0]}), {tail:[1,0,0]});
});
