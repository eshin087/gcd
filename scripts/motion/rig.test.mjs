// From the target game root: node scripts/motion/rig.test.mjs
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { profileFor, sampleRig } from './rig.js';

const root = process.cwd();
const { makeHarness } = await import(pathToFileURL(root + '/tests/integration/moveHarness.mjs'));
globalThis.location = new URL('http://localhost/?wyrmModel=0');
const H = await makeHarness(root);
const { DIM } = await H.imp('src/entities/player/heroDims.js');
const { P } = await H.imp('src/entities/player/anim.js');
assert.equal(P.twoHand, 45);
assert.equal(P.offAt, 52);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
const vec = (node, y = 0, z = 0) => new H.THREE.Vector3(0, y, z).applyMatrix4(node.matrixWorld).toArray();
const G = H.build('ash');
const { player: p, dragon: d, flow } = G.game;
G.run(0.2);
flow.debug.toState('boss');
d.debug.setAI(false);
p.debug.god = true;

for (const a of [p, d]) {
  const profile = profileFor(a);
  assert.deepEqual(JSON.parse(JSON.stringify(profile)), profile);
  const s = sampleRig(a);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  assert.equal(profile.family, 'humanoid');
  assert.ok(profile.controls.includes('offGrip'));
  for (const key of ['upperArm', 'foreArm', 'thigh', 'shin', 'ankle']) {
    near(profile.lengths[key], DIM[key] * a.drawScale);
  }
  near(s.metrics.stretch, 1);
  assert.equal(s.metrics.peakTurn, null);
  assert.deepEqual(s.points.palmL, vec(a.rig.arms.L.fore, -DIM.foreArm));
  assert.deepEqual(s.points.soleR, vec(a.rig.legs.R.foot, -DIM.ankle));
  assert.deepEqual(s.points.grip, vec(a.rig.sword));
  assert.deepEqual(sampleRig(a), s);
}
assert.deepEqual(sampleRig(p).points.tip, vec(p.rig.blade ?? p.rig.sword, 0, DIM.drawnTip));
assert.notEqual(profileFor(d).lengths.thigh, profileFor(p).lengths.thigh);
assert.ok(profileFor(d).controls.includes('coat0Anchor'));
const custom = Object.create(p);
const left = p.rig.arms.L.upper.position.clone();
left.x += 0.05;
custom.rig = { ...p.rig, arms: { ...p.rig.arms, L: { ...p.rig.arms.L, upper: { position: left } } } };
near(profileFor(custom).lengths.shoulderSpan, (2 * DIM.shoulder[0] + 0.05) * p.drawScale);
const unknownCast = Object.create(d);
unknownCast.brain = { act: { t: 0.5, beats: [{ start: 0, end: 1, def: { cast: { kind: 'unknown' } } }] } };
assert.equal(sampleRig(unknownCast).contact.point, null);
assert.equal(sampleRig(unknownCast).contact.kind, 'cast');

// An artificial missed plant and a 90-degree axis change in the previous
// snapshot. The probe must not edit the observed rig or the input snapshot.
const prev = sampleRig(p);
assert.ok(prev.metrics.plantR);
prev.points.ankleR[0] += 0.1;
const elbow = prev.points.elbowL, [x, y, z] = prev.points.palmL.map((v, i) => v - elbow[i]);
const normal = Math.hypot(x, y) > 1e-6 ? [y, -x, 0] : [z, 0, -x];
prev.points.palmL = normal.map((v, i) => v + elbow[i]);
const before = JSON.stringify(prev);
const change = sampleRig(p, prev, 1 / 60);
near(change.metrics.driftR, 0.1);
near(change.metrics.peakTurn, 5400);
assert.ok(change.issues.some(i => i.point === 'ankleR'));
assert.ok(change.issues.some(i => i.point === 'palmL'));
assert.equal(JSON.stringify(prev), before);
assert.equal(sampleRig(p, prev, 0).metrics.peakTurn, null);
prev.metrics.plantR = false;
assert.equal(sampleRig(p, prev).metrics.driftR, 0);
const stretched = Object.create(p);
const foot = p.rig.legs.R.foot.matrixWorld.clone();
foot.elements[12] += 2;
stretched.rig = { ...p.rig, legs: { ...p.rig.legs, R: { ...p.rig.legs.R, foot: { matrixWorld: foot } } } };
assert.ok(sampleRig(stretched).issues.some(i => i.point === 'ankleR' && i.label === 'Segment stretch'));
near(sampleRig(p).metrics.stretch, 1);

function runMove(name, frames, visit) {
  assert.ok(d.debug.trigger(name), name);
  for (let i = 0; i < frames; i++) {
    G.tick(1 / 60);
    visit(sampleRig(d));
  }
}
let held = 0, feet = 0, released = 0;
runMove('crane', 180, s => {
  if (s.contact.kind === 'edge') assert.deepEqual(s.contact.point, d._tip.toArray());
  if (s.metrics.gripGap == null) assert.equal(s.points.offGrip, null);
  else {
    held++;
    near(s.metrics.gripGap, d.anim.gripGap * d.drawScale);
    assert.ok(s.points.offGrip);
  }
});
runMove('glideKick', 225, s => {
  if (s.contact.kind !== 'foot') return;
  feet++;
  assert.ok([s.points.ankleL, s.points.ankleR].some(q => q.every((v, i) => v === s.contact.point[i])));
  assert.notDeepEqual(s.contact.point, s.points.tip);
});
p.debug.teleport(0, 10);
d.position.set(0, 0, 0);
runMove('ashCrescent', 110, s => {
  if (s.contact.kind !== 'cast') return;
  assert.notDeepEqual(s.contact.point, s.points.tip);
  if (s.contact.point) {
    released++;
    near(Math.hypot(s.contact.point[0] - d.position.x, s.contact.point[2] - d.position.z), 1);
  }
});
assert.ok(held && feet && released, JSON.stringify({ held, feet, released }));
const bare = H.build('ring');
bare.run(0.2);
assert.equal(sampleRig(bare.game.dragon).points.tip, null);
const machine = H.build('interchange').game.dragon;
assert.equal(profileFor(machine).family, 'machine');
assert.equal(sampleRig(machine).points.hipL, null);
assert.equal(sampleRig(machine).metrics.stretch, null);
assert.equal(sampleRig(null).contact.point, null);
console.log('Rig checks passed.', { held, feet, released });
