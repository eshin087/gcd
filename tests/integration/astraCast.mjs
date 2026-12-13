// ADR-astra-cast. Real actors and timelines, browser-default costumes.
// Exercise both the procedural drake and the fitted GLB used in the game.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHarness } from './moveHarness.mjs';
import { prepare, trigger, takes, points } from '../../scripts/astraCast/takes.js';

globalThis.location = new URL('http://127.0.0.1/?wyrmModel=0');
const root = process.argv[2] ?? '.';
const H = await makeHarness(root);
const { installAstraCast } = await H.imp('src/dev/astraCast/index.js');
const { recipes, cue } = await H.imp('scripts/astraCast/recipes.js');
const { Vector3, Quaternion } = H.THREE;
const dt = 1 / 60;
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const near = (a, b, message, epsilon = 1e-6) => assert.ok(distance(a, b) <= epsilon, message + ' drift ' + distance(a, b));

function arm(d, side) {
  const { upper, fore } = d.rig.arms[side];
  const mid = fore.position.clone().applyQuaternion(upper.quaternion);
  const line = new Vector3(0, -0.27, 0).applyQuaternion(fore.quaternion).applyQuaternion(upper.quaternion).add(mid).normalize();
  const pole = mid.clone().addScaledVector(line, -line.dot(mid)).normalize();
  return { mid, line, pole };
}

function turns(p, q) {
  const carry = new Quaternion().setFromUnitVectors(p.line, q.line);
  return p.pole.clone().applyQuaternion(carry).angleTo(q.pole) * 180 / Math.PI;
}

// Shen's left sleeve and hand vertices against a head-space envelope.
// Its face sphere and conical brim approximate the ashDisciple gear.
function sleeveClearance(r) {
  const inverse = r.head.matrixWorld.clone().invert(), v = new Vector3();
  let low = Infinity;
  r.arms.L.upper.traverseVisible(o => {
    const p = o.geometry?.attributes.position;
    if (!p || o.userData.rigidBatch) return;
    for (let j = 0; j < p.count; j++) {
      const { x, y, z } = v.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld).applyMatrix4(inverse);
      const face = Math.hypot(x, y - 0.115, z) - 0.102;
      const brim = Math.hypot(x, z + 0.01) - 0.235 + 1.7 * Math.max(0, y - 0.196);
      low = Math.min(low, face, Math.max(brim, 0.188 - y, y - 0.316));
    }
  });
  return low;
}

function floor(node) {
  let low = Infinity;
  node.traverseVisible(o => {
    const p = o.geometry?.attributes.position;
    if (!p || o.userData.rigidBatch) return;
    const m = o.matrixWorld.elements;
    for (let i = 0; i < p.count; i++) {
      const y = m[1] * p.getX(i) + m[5] * p.getY(i) + m[9] * p.getZ(i) + m[13];
      low = Math.min(low, y);
    }
  });
  return low;
}

function wheelError(d) {
  const h = d.h;
  if (h?.mode === 'truck') return Math.max(...h.wheels.map(w => Math.abs(floor(w))));
  if (h?.clip?.b !== 'truck' || h.tripo?.shown) return 0;
  // A stowing wheel can leave the road. An exposed tread cannot go below it.
  return Math.max(0, ...h.wheels.filter(w => w.scale.y >= 0.7).map(w => -floor(w)));
}

function legError(d) {
  const h = d.h;
  if (!h?.clip || h.tripo?.shown || h.clip.fwd) return 0;
  return Math.max(0, -floor(h.J.hipL), -floor(h.J.hipR));
}

// A rendered side kick keeps the ankle path through the chamber, then
// returns the full leg to the source pose by impact. Observe the knee in
// world space and in the hip frame to separate the blinks from a flip.
function checkChamber(G, t, api, frame) {
  const g = G.game, d = g.dragon;
  d.debug.reset();
  d.debug.startFight();
  prepare(g, t, G.tick);
  let src, dst, prev, raw, fit, attack = 0;
  const at = () => {
    const { kneeR, ankleR, ankleL, soleR, soleL } = points(g);
    const mid = new Vector3().fromArray(kneeR);
    return { kneeR, ankleR, ankleL, soleR, soleL, mid: d.rig.pelvis.worldToLocal(mid) };
  };
  api.onPose = () => { dst = at(); };
  for (let i = 0; i <= frame + 14; i++) {
    if (i === 6) trigger(g, t);
    G.tick(dt);
    d.object3d.updateMatrixWorld(true);
    src = at();
    g.pipeline.render();
    for (const key of ['ankleL', 'ankleR', 'soleL', 'soleR']) near(src[key], dst[key], t.name + ' ' + key);
    near(src.kneeR, at().kneeR, t.name + ' restore');
    if (i === frame) {
      raw = prev.src.mid.distanceTo(src.mid);
      fit = prev.dst.mid.distanceTo(dst.mid);
      assert.ok(distance(prev.dst.kneeR, dst.kneeR) < 0.70 * distance(prev.src.kneeR, src.kneeR), t.name + ' world knee');
    }
    const a = d.brain.act, b = a?.beats.at(-1);
    if (b && a.t >= b.impact && a.t <= b.end) {
      near(src.kneeR, dst.kneeR, t.name + ' striking leg');
      attack++;
    }
    prev = { src, dst };
  }
  assert.ok(raw > 0.50 && fit < (t.level === 'veil' ? 0.10 : 0.30) && attack, t.name + ' chamber');
}

function checkCrossing(G, t, api, watch) {
  const g = G.game, d = g.dragon;
  d.debug.reset();
  d.debug.startFight();
  prepare(g, t, G.tick);
  let inside;
  api.onPose = () => { inside = points(g); };
  for (let i = 0; i <= Math.max(...Object.keys(watch)); i++) {
    if (i === 6) trigger(g, t);
    G.tick(dt);
    d.object3d.updateMatrixWorld(true);
    const key = watch[i];
    const baseline = key && points(g)[key];
    g.pipeline.render();
    if (key) near(baseline, inside[key], t.name + ' ' + key + ' through crossing');
  }
}

// The harness has no image decoder. Substitute only the texture while
// parsing the committed GLB, including the game's actual retargeting.
async function checkPaws(t) {
  const { attachWyrmGlb } = await H.imp('src/entities/dragon/glbModel.js');
  const G = H.build(t.level), g = G.game, d = g.dragon;
  G.allowHitstop = true;
  const file = 'assets/models/wyrm-tripo.glb';
  const bytes = readFileSync(root + '/' + file);
  const original = GLTFLoader.prototype.loadAsync;
  let loading;
  try {
    GLTFLoader.prototype.loadAsync = function (url) {
      assert.equal(url, file);
      this.register(() => ({ name: 'skip_image', loadTexture: async () => new H.THREE.Texture() }));
      loading = this.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
      return loading;
    };
    d.glb = attachWyrmGlb(d.model, 'tex', g, d);
  } finally {
    GLTFLoader.prototype.loadAsync = original;
  }
  await loading;
  assert.ok(d.glb.ready, 'fitted Wyrm loaded');

  let mesh;
  d.glb.holder.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const bones = mesh.skeleton.bones;
  const pad = [], v = new Vector3();
  for (let i = 0; i < skinIndex.count; i++) {
    for (let j = 0; j < 4; j++) {
      const bone = bones[skinIndex.getComponent(i, j)];
      if (skinWeight.getComponent(i, j) > 0.5 && /0_(Left|Right)_Limb_3$/.test(bone.name)) pad.push(i);
    }
  }
  function clearance() {
    let low = Infinity;
    for (const i of pad) low = Math.min(low, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
    return low;
  }

  prepare(g, t, G.tick);
  g.pipeline.render = () => {};
  const api = installAstraCast(g);
  let src;
  api.onPose = () => {
    if (!src) return;
    const pose = points(g);
    for (const key of ['mouth', 'wristL', 'wristR', 'palmL', 'palmR']) near(src[key], pose[key], key, 0.0005);
    assert.ok(clearance() > -0.001, 'planted claws clear the floor');
  };
  for (let i = 0; i <= 156; i++) {
    if (i === 6) trigger(g, t);
    if (i === 155) d.debug.stagger();
    G.tick(dt);
    d.object3d.updateMatrixWorld(true);
    src = i === 152 || i === 156 ? points(g) : null;
    const low = src && clearance();
    g.pipeline.render();
    if (src) {
      assert.ok(low < -0.15, 'deep crouch at ' + i + ', lowest vertex ' + low);
      assert.ok(Math.abs(clearance() - low) < 1e-6, 'restored paws');
    }
  }
  api.dispose();
}

function checkBoots(G, t, api) {
  const g = G.game, d = g.dragon, h = d.h, T = h.tripo;
  const boots = T.iFoot.map(i => T.bones[i]);
  const low = () => Math.min(...boots.map(floor));
  const flat = v => [v.x, v.z];
  const toe = () => T.bones[T.iToe[1]].localToWorld(T._toe[1].clone());
  let count = 0, point, footprint, airborne = false, down = false, strike = false;
  let raw = 0, fit = 0;
  d.debug.reset();
  d.debug.startFight();
  prepare(g, t, G.tick);
  const off = g.events.on('dragon:attack', e => {
    if (e.name === 'stomp') count++;
  });
  api.onPose = () => {
    fit = Math.min(fit, low());
    assert.ok(h.P.foot[1].equals(point), t.name + ' cached point');
    near(flat(footprint), flat(toe()), t.name + ' footprint');
    const y = floor(boots[1]);
    if (y > 1) airborne = true;
    if (strike && Math.abs(y) < 0.001) down = true;
  };
  for (let i = 0; i < 125; i++) {
    if (i === 6) trigger(g, t);
    G.tick(dt);
    d.object3d.updateMatrixWorld(true);
    point = h.P.foot[1].clone();
    footprint = toe();
    const y = low();
    raw = Math.min(raw, y);
    strike = !!d.move?.struck?.[0];
    g.pipeline.render();
    assert.ok(Math.abs(low() - y) < 1e-6, t.name + ' restore');
    assert.ok(h.P.foot[1].equals(point));
    if (y < -0.35) {
      g.hitstopTimer = 0.08;
      g.pipeline.render();
      g.hitstopTimer = 0;
    }
  }
  off();
  assert.ok(raw < -0.35 && fit > -0.001, t.name + ' boot clearance');
  if (t.name === 'stomp') assert.ok(airborne && down && count === 1, 'stomp made one ground contact');
}

let total = 0, frames = 0, beats = 0;
const levels = process.argv.slice(3);
for (const t of takes) {
  if (levels.length && !levels.includes(t.level)) continue;
  const G = H.build(t.level), g = G.game, d = g.dragon;
  const cases = [...recipes(g)];
  total += cases.length;
  if (d.kit) for (const r of cases) {
    let i = 0;
    const a = d.kit.realise(r.name, r.phase, () => r.draws[i++] ?? 0.5, r.count ? { count: r.count } : null);
    assert.equal(i, r.draws.length, r.name + ' draw count');
    assert.ok(a?.end > 0 && Number.isFinite(a.end), r.name);
    for (const b of a.beats) {
      assert.ok(b.start <= b.impact && b.impact <= b.end && b.end <= a.end, r.name);
      beats++;
    }
  }

  prepare(g, t, G.tick);
  let calls = 0, draws = 0, posed = 0, inside, info, prev, srcWheel = 0, dstWheel = 0;
  let repeats = 0, sampleSleeve = false, rawGap = Infinity, fitGap = Infinity;
  let crane, gather, stance, amount = 0, srcFold = 0, dstFold = 0;
  const render = g.pipeline.render = () => { draws++; };
  const api = installAstraCast(g);
  assert.equal(installAstraCast(g), api);
  api.onPose = (game, status) => {
    assert.equal(game, g);
    calls++;
    info = status;
    inside = points(g);
    if (sampleSleeve) fitGap = Math.min(fitGap, sleeveClearance(d.rig));
    dstWheel = Math.max(dstWheel, wheelError(d));
    dstFold = Math.max(dstFold, legError(d));
    if (status.applied) posed++;
    if (t.level === 'ash') crane = [arm(d, 'R'), arm(d, 'L')];
  };
  for (let i = 0; i < t.frames; i++) {
    if (i === 6) trigger(g, t);
    G.tick(dt);
    d.object3d.updateMatrixWorld(true);
    const src = points(g);
    const before = t.level === 'ash' ? [arm(d, 'R'), arm(d, 'L')] : null;
    const hp = d.hp, time = g.time, pos = d.position.toArray(), tick = d.brain?.act?.t;
    const skin = d.rig?.root?.userData?.tripoSkin ?? d.rig?.root?.userData?.halSkin;
    const mesh = skin?.parts?.find(p => p.geo?.attributes.position)?.geo.attributes.position;
    const skinAt = mesh?.array.slice(0, 96), count = skin?.frames;
    sampleSleeve = t.level === 'ash' && i >= 91 && i <= 115;
    if (sampleSleeve) rawGap = Math.min(rawGap, sleeveClearance(d.rig));
    srcWheel = Math.max(srcWheel, wheelError(d));
    srcFold = Math.max(srcFold, legError(d));
    g.pipeline.render();
    const after = points(g);
    if (d.h && i === 5) stance = inside;
    if (d.h && i === 6) {
      assert.ok(d.h.tripo.shown && d.h.clip.fwd, 'first fold step still uses the rigid robot');
      for (const side of ['L', 'R']) {
        const knee = 'knee' + side, ankle = 'ankle' + side, palm = 'palm' + side;
        assert.ok(distance(inside[knee], stance[knee]) < 0.24, 'fold knee ' + side);
        near(src[palm], inside[palm], 'fold hand ' + side);
        const flat = ([x, , z]) => [x, z];
        near(flat(src[ankle]), flat(inside[ankle]), 'fold footprint ' + side);
      }
    }
    for (const key in src) {
      const label = t.level + ' ' + key + ' f' + i;
      near(src[key], after[key], label + ' restore');
      const diff = distance(src[key], inside[key]);
      assert.ok(Number.isFinite(diff), label);
      amount = Math.max(amount, diff);
      const gathering = t.level === 'ash' && key === 'palmL' && d.brain.act?.name === 'crane'
        && d.brain.act.t > d.brain.act.beats[1].end && d.anim.gripGap >= 0.12 && d.brain.act.t < d.brain.act.beats[2].at(0.42);
      if (!d.h && !gathering && /^(?:palm[LR]|sole[LR]|ankle[LR]|grip|tip|mouth|sheath|offGrip|muzzle[LR])$/.test(key)) {
        near(src[key], inside[key], label + ' socket', 0.0005);
      }
    }
    assert.equal(d.hp, hp);
    assert.equal(g.time, time);
    assert.deepEqual(d.position.toArray(), pos);
    assert.equal(d.brain?.act?.t, tick);
    if (mesh) assert.deepEqual(mesh.array.slice(0, 96), skinAt);
    assert.equal(skin?.frames, count);
    if (before) {
      if (i === 39) {
        assert.ok(turns(prev.src[0], before[0]) > 150);
        assert.ok(turns(prev.dst[0], crane[0]) < 20);
        assert.ok(prev.dst[0].mid.distanceTo(crane[0].mid) < 0.13);
      }
      if (i === 97) gather = [prev.src[1].mid.distanceTo(before[1].mid), prev.dst[1].mid.distanceTo(crane[1].mid)];
      prev = { src: before, dst: crane };
    }
    if (i === 39 || i === 86 || i === 115) {
      const frozen = inside;
      g.hitstopTimer = 0.10;
      g.pipeline.render();
      assert.ok(info.held && !info.skip);
      for (const key in frozen) near(frozen[key], inside[key], t.name + ' repeat ' + key);
      g.hitstopTimer = 0;
      repeats++;
    }
    frames++;
  }
  assert.equal(calls, t.frames + repeats);
  assert.equal(draws, t.frames + repeats);
  assert.ok(posed && amount > 0.015, t.level + ' visible pose changed');
  if (t.level === 'ash') {
    assert.ok(gather[0] > 0.35 && gather[1] < 0.20);
    assert.ok(rawGap < -0.07 && fitGap > 0 && Number.isFinite(fitGap), 'Crane Spins sleeve cleared the brim');
  }
  if (d.h) {
    assert.ok(srcWheel > 0.20 && dstWheel < 0.001);
    assert.ok(srcFold > 2 && dstFold < 0.001);
  }

  // An inspection failure must leave the game able to draw its stock pose.
  api.enabled = false;
  g.pipeline.render();
  assert.equal(info.skip, 'baseline');
  api.enabled = true;
  g.duelContact = { active: true };
  g.pipeline.render();
  assert.equal(info.skip, 'contact');
  delete g.duelContact;
  g.parryPass = { active: true };
  g.pipeline.render();
  assert.equal(info.skip, 'contact');
  assert.equal(info.applied, false);
  delete g.parryPass;
  g.hitstopTimer = 0.05;
  g.pipeline.render();
  assert.equal(info.held, true);
  assert.equal(info.skip, '');
  g.hitstopTimer = 0;
  if (t.level === 'ash') {
    const option = cases.find(r => r.name === 'hesitate' && r.phase === 1 && r.variant === 2);
    assert.ok(cue(g, option));
    G.run(0.31);
    const saved = points(g);
    api.onPose = () => { throw Error('test observer'); };
    assert.throws(() => g.pipeline.render(), /test observer/);
    assert.deepEqual(points(g), saved);
  }
  if (t.level === 'veil') {
    checkChamber(G, { ...t, name: 'longStep' }, api, 39);
    checkChamber(G, { ...t, name: 'fourSides', phase: 2 }, api, 127);
    checkChamber(G, { ...t, name: 'fiveSides', phase: 3 }, api, 146);
  }
  if (t.level === 'code') {
    checkChamber(G, { ...t, name: 'lowWind', phase: 1, dist: 2.5 }, api, 39);
    checkCrossing(G, { ...t, name: 'craneWater', phase: 1, dist: 4.25 }, api, { 45: 'kneeL', 79: 'kneeR' });
    checkCrossing(G, { ...t, name: 'secondHand', phase: 1 }, api, { 15: 'elbowR' });
  }
  if (d.h) for (const name of ['combo', 'missiles', 'stomp']) {
    checkBoots(G, { ...t, name, dist: name === 'missiles' ? 13 : 3 }, api);
  }
  api.dispose();
  assert.equal(g.pipeline.render, render);
  assert.equal(g.astraCast, undefined);
  if (t.level === 'cinderwood') await checkPaws(t);
  console.log(t.actor, t.name, cases.length, 'cases,', t.frames, 'draws');
}
if (!levels.length) {
  assert.equal(takes.length, 11);
  assert.equal(total, 1589);
  assert.equal(beats, 4792);
}
console.log('astraCast', total, 'cases,', beats, 'duelist beats,', frames, 'featured frames');
