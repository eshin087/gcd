// ADR-duel-contact. Measure the actual rendered segments and grip transforms.
// Run the same inputs with and without the view, including live hit-stop.
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

const { build, imp, LEVELS, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { DuelContact } = await imp('src/combat/duelContact.js');
const { setContactMode, DEFAULT_CONTACT } = await imp('src/combat/contact.js');
setContactMode(DEFAULT_CONTACT);
const { Training } = await imp('src/dev/training.js');
const { DIM } = await imp('src/entities/player/model.js');
const { closestOnSegments } = await imp('src/combat/clashFx.js');
const at = (node, z) => new THREE.Vector3(0, 0, z).applyMatrix4(node.matrixWorld);
const grip = (r, side) => new THREE.Vector3(0, -DIM.foreArm, 0)
  .applyMatrix4(r.arms[side].fore.matrixWorld).applyMatrix4(r.sword.matrixWorld.clone().invert());
const local = r => [r.chest, r.sword, r.arms.R.upper, r.arms.L.upper]
  .flatMap(o => [...o.position, ...o.quaternion, ...o.scale]);
const swords = ['ash', 'starless', 'grove'];
const seen = new Set();
let contacts = 0, frames = 0, widest = 0;

// Test the blended return itself. Two clear endpoints can still put
// the edge through a sleeve or the chest on the frames in between.
const along = (node, y) => new THREE.Vector3(0, y, 0).applyMatrix4(node.matrixWorld);
function recoveryGap(start, end, rig) {
  const scale = new THREE.Vector3().setFromMatrixColumn(rig.chest.matrixWorld, 0).length();
  const margin = (a, b, radius) =>
    closestOnSegments(start, end, a, b, new THREE.Vector3(), new THREE.Vector3()) / scale - radius;
  const neck = along(rig.chest, 0.205);
  const sleeve = ({ upper, fore }) => Math.min(
    margin(along(upper, 0), along(fore, 0), 0.09),
    margin(along(fore, 0), along(fore, -DIM.foreArm), 0.09));
  return Math.min(sleeve(rig.arms.L), sleeve(rig.arms.R),
    margin(along(rig.pelvis, -0.02), neck, 0.18), margin(neck, along(rig.chest, 0.455), 0.145));
}
let releases = 0;
function checkDraw(g) {
  const v = g.duelContact;
  const { hero, foe } = v.pose;
  const a = g.player.rig, b = g.dragon.rig, s = g.dragon.kit.blade;
  const before = [local(a), local(b)];
  const hands = [[a, 'R'], [b, 'R']];
  if (hero.pair) hands.push([a, 'L']);
  if (foe.pair) hands.push([b, 'L']);
  const held = hands.map(args => grip(...args));
  v.render({ render() {
    frames++;
    seen.add(v.kind);
    hands.forEach((args, i) => assert.ok(held[i].distanceTo(grip(...args)) < 1e-6, 'grip slipped'));
    if (v.release >= 0 && v.kind !== 'approach' && g.player.state !== 'flurry') {
      const edge = a.blade ?? a.sword;
      const outward = recoveryGap(at(edge, DIM.bladeBase), at(edge, DIM.drawnTip), b);
      const incoming = recoveryGap(at(b.sword, s.guard), at(b.sword, s.tip), a);
      assert.ok(Math.min(outward, incoming) > 0, v.kind + ' recovery overlap ' + Math.min(outward, incoming));
      releases++;
    }
    if (v.weight < 1 || !['parry', 'trade', 'ward', 'guard'].includes(v.kind)) return;
    const edge = a.blade ?? a.sword;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    const gap = closestOnSegments(at(edge, DIM.bladeBase), at(edge, DIM.drawnTip),
      at(b.sword, s.guard), at(b.sword, s.tip), p, q);
    assert.ok(gap <= 0.065, `${v.kind}: gap ${gap}`);
    if (v.age === 0) {
      assert.ok(p.distanceTo(v.pose.point) < 0.07, 'burst missed the crossing');
      contacts++;
    }
    widest = Math.max(widest, gap);
  } });
  assert.deepEqual([local(a), local(b)], before, 'a correction leaked out of render');
}

function play(id, on) {
  const G = build(id), g = G.game, p = g.player, d = g.dragon;
  G.allowHitstop = true;
  const t = new Training(g);
  const view = g.duelContact = on ? DuelContact.for(g) : null;
  const tick = d.update.bind(d);
  d.update = dt => { tick(dt); view?.step(); };
  const trace = [];
  G.watch = (key, e) => {
    if (/^(player|combat|dragon):/.test(key)) trace.push([key, e?.damage, e?.result]);
  };
  for (const scene of ['parry', 'trade', 'blockString', 'hit', 'heavy0']) {
    assert.ok(t.run(scene), id + '/' + scene);
    for (let i = 0; i < (scene === 'blockString' ? 166 : 108); i++) {
      t.update(DT);
      if (scene === 'heavy0' && id === 'starless') d.brain.raiseT = 10;
      G.tick(DT);
      if (view?.active) checkDraw(g);
      trace.push([p.state, d.mode, g.hitstopTimer, p.hp, d.hp, ...p.position, ...d.position]);
    }
  }
  return trace;
}

for (const { id } of LEVELS) {
  if (!swords.includes(id)) {
    assert.equal(DuelContact.for(build(id).game), null, id);
    continue;
  }
  const off = play(id, false);
  seen.clear();
  assert.deepEqual(play(id, true), off, id + ': state, hit-stop or event drift');
  for (const kind of ['guard', 'trade', 'parry', 'hurt']) assert.ok(seen.has(kind), id + ': missing ' + kind);
}
assert.ok(releases >= 40, 'no release samples');
assert.ok(contacts >= 15, 'missing a primary contact');
assert.equal(errors.length, 0, errors.join('\n'));
console.log(`Contact view: ${contacts} crossings, ${releases} recoveries, ${frames} frames, widest gap ${widest.toFixed(4)}, ${LEVELS.length} levels checked`);
