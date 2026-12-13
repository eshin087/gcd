// ADR-hero-motion. Play the same inputs twice with real hit-stop,
// including each buffered branch and movement into and out of guard.
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness } from './moveHarness.mjs';

globalThis.location = new URL('http://localhost/');
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { simSteps } = await imp('src/core/timestep.js');
const { DuelContact } = await imp('src/combat/duelContact.js');
const { Training } = await imp('src/dev/training.js');
const { ContactBody, CONTACT } = await imp('src/combat/contact.js');
const { HeroMotion } = await imp('src/entities/player/motion/heroMotion.js');
const { DIM } = await imp('src/entities/player/heroDims.js');
const { closestOnSegments } = await imp('src/combat/clashFx.js');
const { TRIPO_WRIST, tripoGripRoll } = await imp('src/entities/player/tripoClip.js');
const v = () => new THREE.Vector3(), z = v().setZ(1);
const rest = new THREE.Quaternion(...TRIPO_WRIST).normalize()
  .multiply(new THREE.Quaternion().setFromAxisAngle(z, -tripoGripRoll()));
const box = new ContactBody(THREE);
const at = (n, y = 0, z = 0) => v().set(0, y, z).applyMatrix4(n.matrixWorld);
const gap = (a, b, c, d) => closestOnSegments(a, b, c, d, v(), v());
const moves = new Set(), poses = new Set();
let paired = 0, drawn = 0, contacts = 0, drift = 0, widest = 0, bend = 0;

function snapshot(r) {
  const hand = r.offHand;
  const nodes = [r.body, r.spine, r.head, r.sword, r.sword.userData.swordGlove,
    hand.open, hand.fingers, hand.grip, r.arms.L.wrist];
  for (const s of ['L', 'R']) {
    const arm = r.arms[s], leg = r.legs[s];
    nodes.push(arm.upper, arm.fore, leg.thigh, leg.shin, leg.foot);
  }
  return nodes.flatMap(n => [...n.position, ...n.quaternion, ...n.scale, n.visible]);
}

function check(g, name, frame, landed) {
  const p = g.player, r = p.rig, h = p.heroMotion, foe = g.dragon;
  if (!h.visible) return;
  drawn++;
  const label = name + ' frame ' + frame;
  const a = r.arms, legs = r.legs;
  const sight = n => at(n);
  const lower = s => at(a[s].fore, -DIM.foreArm);
  const point = at(r.blade ?? r.sword, 0, DIM.drawnTip);
  assert.ok(point.toArray().every(Number.isFinite), label);
  if (h.legs) {
    assert.ok(gap(sight(legs.R.shin), sight(legs.R.foot), sight(legs.L.shin), sight(legs.L.foot)) > 0.13, label + ' shin overlap');
    if (p.anim.key === 'roll') {
      assert.ok(Math.min(sight(legs.R.foot).y, sight(legs.L.foot).y) >= 0.04, label + ' heel below ground');
    }
    poses.add('stride');
  }
  if (!h.arms) return;
  poses.add(p.anim.key);
  const sw = r.sword.userData, hand = r.offHand;
  const grip = sw.gripAnchor.clone().applyMatrix4(sw.swordGlove.matrixWorld);
  drift = Math.max(drift, grip.distanceTo(lower('R')));
  if (hand.grip.visible) {
    paired++;
    const end = r.skins.find(s => s.hand === hand).end;
    drift = Math.max(drift, end.clone().applyMatrix4(hand.grip.matrixWorld).distanceTo(lower('L')));
  }
  assert.ok(drift < 0.001, label + ' visible grip miss ' + drift);
  assert.ok(gap(sight(a.R.fore), lower('R'), sight(a.L.fore), lower('L')) > 0.09, label + ' forearm overlap');
  if (p.anim.key === 'roll') assert.ok(point.y > -0.005, label + ' point below ground');

  // Measure the mesh frame relative to the forearm with the common
  // camera shear cancelled. A fixed wrist position alone misses flips.
  const delta = a.R.fore.matrixWorld.clone().invert().multiply(sw.swordGlove.matrixWorld);
  const glove = new THREE.Quaternion().setFromRotationMatrix(delta.extractRotation(delta));
  const angle = glove.angleTo(rest);
  bend = Math.max(bend, angle);
  assert.ok(angle < Math.PI * 0.60, label + ' hand turn ' + angle);
  if (!landed) return;
  contacts++;
  moves.add(p.atk.def.name);
  assert.ok(box.fromRig(foe.rig, foe.drawScale));
  const d = box.gap(at(r.blade ?? r.sword, 0, DIM.bladeBase), point, CONTACT.edge);
  widest = Math.max(widest, d);
  assert.ok(d < 0.075, label + ' daylight at hit ' + d);
  assert.ok(point.distanceTo(v().setZ(DIM.drawnTip).applyMatrix4(h.edge)) < 0.001, label + ' line and point disagree');
}

function play(name, on, hz = 60) {
  const step = simSteps(1 / hz);
  const inputFrame = i => Math.ceil(i * hz / 60);
  const G = build('ash'), g = G.game, { player: p, dragon: d, input } = g;
  const contact = g.duelContact = DuelContact.for(g);
  const h = on ? new HeroMotion(p) : null;
  if (h) p.heroMotion = h;
  G.allowHitstop = true;
  g.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  p.debug.teleport(0, 0);
  p.yaw = Math.PI;
  const trace = [];
  let lastStep = null, prevFeet = null;
  let deform = 0;
  const cloth = p.rig.skins.find(s => s.joints);
  const update = cloth.update.bind(cloth);
  cloth.update = () => { deform++; update(); };
  let hit = false;
  G.watch = (key, data) => {
    if (key === 'player:hitDragon') hit = true;
    if (/^(player|combat|dragon):/.test(key)) trace.push([key, data?.damage, data?.result]);
  };
  function tick() {
    g.mouseGround.set(p.position.x, 0, p.position.z - 60);
    d.brain.raiseT = 99;
    hit = false;
    for (let i = 0; i < step.n; i++) {
      g.visualStep = i === step.n - 1;
      G.tick(step.dt);
      if (h) h.contact(contact);
      else contact.step();
      trace.push([p.state, p.anim.key, p.atk?.def?.name, d.mode, g.hitstopTimer, p.hp, d.hp, ...p.position, ...d.position]);
    }
  }
  const turn = name === 'turn' || name === 'feint' || name === 'reverse';
  const distance = turn ? 14 : name === 'running' ? 6 : name === 'rolling' ? 5.9 : 2.4;
  for (let i = 0; i < hz; i++) {
    d.position.set(0, 0, -distance);
    tick();
  }
  const move = x => { input.axis.x = x; };
  const branch = name.startsWith('heavy') ? Number(name.slice(-1)) : 5;
  let next = 0;
  for (let frame = 0; frame < (turn ? 1.35 : 3) * hz; frame++) {
    while (inputFrame(next) <= frame) {
      const i = next++;
      if (name === 'reverse') {
        if (i === 3) {
          input.hold('ShiftLeft');
          input.axis.y = 1;
        }
        if (i === 39) input.axis.y = -1;
        if (i === 75) {
          input.release('ShiftLeft');
          input.axis.y = 0;
        }
      } else if (turn) {
        if (i === 6) input.axis.y = 1;
        if (i === 33) {
          input.axis.y = 0;
          move(1);
        }
        if (name === 'feint') {
          if (i === 36) move(0);
          if (i === 38) move(-1);
          if (i === 58) move(0);
        } else if (i === 43) move(0);
      } else if (name === 'stride') {
        if (i === 4) move(1);
        if (i === 31) input.press(1);
        if (i === 43) move(-1);
        if (i === 54) move(0);
        if (i === 75) input.up(1);
        if (i === 106) move(1);
        if (i === 121) input.tap('Space');
        if (i === 129) move(0);
        if (i === 163) input.tap('Space');
      } else if (name === 'running' || name === 'rolling') {
        const sprint = name === 'running';
        if (i === 3 && sprint) input.hold('ShiftLeft');
        if (i === (sprint ? 3 : 4)) input.axis.y = 1;
        if (!sprint && i === 10) input.tap('Space');
        if (i === (sprint ? 34 : 35)) input.click(0);
        if (i === (sprint ? 36 : 30)) {
          input.axis.y = 0;
          input.release('ShiftLeft');
        }
      } else if (name === 'charged') {
        if (i === 6) input.press(2);
        if (i === 95) input.up(2);
      } else if ((i - 6) % 24 === 0 && i >= 6 && i <= 102) {
        const n = (i - 6) / 24;
        if (n <= branch) input.click(n === branch ? 2 : 0);
      }
    }
    deform = 0;
    tick();
    if (!h) continue;
    const before = snapshot(p.rig), sword = d.rig.sword.matrixWorld.clone();
    h.draw({ render() {
      check(g, name + ' at ' + hz + ' Hz', frame, hit);
      // The ankle that was supporting a run should lift before it
      // travels across the floor. Include the original pose on return.
      if (turn) {
        const { R, L } = p.rig.legs;
        const feet = [at(R.foot), at(L.foot)];
        const pivot = name === 'reverse' ? 39 : 33;
        if (frame >= inputFrame(pivot)) {
          const step = name + ' ' + frame + ' at ' + hz + ' Hz';
          assert.ok(gap(at(R.shin), feet[0], at(L.shin), feet[1]) > .13, step + ' shin overlap');
          // A raised ankle can still put the toe through the floor.
          if (h.footwork.active) {
            for (const shoe of [R.foot, L.foot]) shoe.traverseVisible(part => {
              if (!part.geometry) return;
              const e = part.matrixWorld.elements, a = part.geometry.attributes.position.array;
              let floor = Infinity;
              for (let j = 0; j < a.length; j += 3) {
                floor = Math.min(floor, e[1] * a[j] + e[5] * a[j + 1] + e[9] * a[j + 2] + e[13]);
              }
              assert.ok(floor >= p.rig.root.matrixWorld.elements[13] - .004, step + ' toe below floor ' + floor);
            });
          }
          for (const [i, foot] of feet.entries()) {
            const prev = prevFeet[i];
            if (h.footwork.active) assert.ok(foot.distanceTo(prev) * hz < 21, step + ' snapped ankle');
            if (frame < inputFrame(pivot + 5) && Math.max(foot.y, prev.y) < .092) {
              assert.ok(Math.hypot(foot.x - prev.x, foot.z - prev.z) * hz < 6, step + ' sliding boot');
            }
          }
        }
        prevFeet = feet;
        return;
      }
      // Relative ankle travel catches the single-frame pop after hit pause.
      // Sample the release on the drawn rig, including the step after impact.
      const a = p.atk;
      if (p.anim.key !== 'attack' || a?.def.name !== 'cleave') {
        lastStep = null;
        return;
      }
      const { legs, root } = p.rig;
      const local = root.matrixWorld.clone().invert();
      const foot = at(legs.L.foot).applyMatrix4(local);
      if (lastStep) {
        const speed = foot.distanceTo(lastStep) * hz;
        assert.ok(speed < 25, name + ' ankle jump at ' + frame + ' at ' + hz + ' Hz, ' + speed);
      }
      assert.ok(foot.y > .052, 'low leading ankle at frame ' + frame);
      lastStep = foot;
    } }, contact);
    assert.equal(deform, 1, name + ' expected one cloth pass per draw');
    assert.deepEqual(snapshot(p.rig), before, 'motion leaked into the next tick');
    assert.ok(d.rig.sword.matrixWorld.equals(sword), 'opposing grip moved outside draw');
  }
  return trace;
}

for (const scene of ['chain', 'heavy0', 'heavy1', 'heavy2', 'heavy3', 'heavy4', 'charged', 'running', 'rolling', 'stride', 'turn', 'feint', 'reverse']) {
  const before = play(scene, false);
  assert.deepEqual(play(scene, true), before, scene + ' changed gameplay');
}
for (const hz of [30, 50, 120]) {
  for (const scene of ['heavy2', 'charged', 'turn', 'feint', 'reverse']) {
    const before = play(scene, false, hz);
    assert.deepEqual(play(scene, true, hz), before, scene + ' at ' + hz + ' Hz changed gameplay');
  }
}
// A late guard can become active on this very step. Measure both
// glove meshes on the first approach, before a particle or hit pause.
function guardEntry(id, scene, hz) {
  const G = build(id), g = G.game, p = g.player;
  const training = new Training(g), h = p.heroMotion = new HeroMotion(p);
  const view = g.duelContact = DuelContact.for(g);
  const step = simSteps(1 / hz);
  G.allowHitstop = true;
  assert.ok(training.run(scene));
  let entries = 0;
  let recoil = 0, last = null;
  for (let frame = 0; frame < 3 * hz; frame++) {
    const active = view.active;
    for (let i = 0; i < step.n; i++) {
      g.visualStep = i === step.n - 1;
      training.update(step.dt);
      G.tick(step.dt);
      h.contact(view);
    }
    const before = snapshot(p.rig);
    h.draw({ render() {
      if (p.state === 'bounce') {
        // Work relative to the root, excluding knockback and camera shear.
        assert.ok(h.visible && h.arms, 'lost fitted arms on recoil');
        const r = p.rig, local = r.root.matrixWorld.clone().invert();
        const wrists = ['L', 'R'].map(s => at(r.arms[s].fore, -DIM.foreArm).applyMatrix4(local));
        if (last) {
          for (let i = 0; i < 2; i++) {
            const speed = wrists[i].distanceTo(last[i]) * hz;
            assert.ok(speed < 15, id + ' recoil wrist jump at ' + hz + ' Hz on frame ' + frame);
          }
        }
        last = wrists;
        recoil++;
        check(g, id + ' recoil at ' + hz + ' Hz', frame, false);
        return;
      }
      last = null;
      if (!view.active || !h.visible || !h.arms) return;
      if (!active && view.kind === 'approach') entries++;
      check(g, id + ' ' + scene + ' at ' + hz + ' Hz', frame, false);
    } }, view);
    assert.deepEqual(snapshot(p.rig), before, 'guard pose leaked into gameplay');
  }
  if (scene === 'trade') assert.ok(recoil >= hz * 0.2, 'missing recoil frames');
  return entries;
}

for (const hz of [30, 60, 120]) {
  const n = guardEntry('ash', 'parry', hz) + guardEntry('starless', 'blockString', hz) +
    guardEntry('grove', 'perfectParry', hz);
  assert.ok(n > 0, 'no guard entry at ' + hz + ' Hz');
  guardEntry('starless', 'trade', hz);
}

assert.equal(moves.size, 13, [...moves].join(', '));
for (const key of ['loco', 'block', 'roll', 'backstep', 'stride', 'charge', 'attack']) assert.ok(poses.has(key), key);
assert.ok(paired > 100 && contacts >= 23);
assert.equal(errors.length, 0, errors.join('\n'));
console.log('Hero motion', { drawn, paired, contacts, drift, widest, bend });
