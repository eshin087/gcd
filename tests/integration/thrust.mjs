// The hero's thrusts go straight ahead (`?thrust=a|b|c|d|e|f|g`, src/entities/player/motion/level.js; ADR-hero-refine), headless: the
// blade as it is DRAWN, tick by tick, in his own upright axes. The camera's lean is taken out, so no angle here is a
// matter of perspective.
//   the rolling light, the charged heavy (standing and out of a run) and the first heavy: the blade within 3 degrees of
//   level from the moment it points at the boss until the hand is on its way home, the point at one height
//   the running light: a cut across him, level from the wind-up to the end of the swing
//   a second heavy, a second charge: out of the level hold, with no hop on the way
//   out of it into a run, a sprint or a step back: his ribs come up out of the lunge, and take neither the hand nor the point
//   up with them (`e`)
//   the boss wards the blow: the blade is turned aside, not up
//   the wrist never bends past what a wrist does on the way
//   the sleeve does not turn round the arm while the blade is held (`b`: to the owner the arm of `a` twisted too much)
//   the blade is held on its edge, its flat to his sides, and the point stays on the boss (`c`, `d`, `e`)
//   the body is the one he had: his trunk, his legs, his left arm and the reach of the thrust as with the switch off (`d`)
//   and so is the sword arm, from the shoulder to the way the palm faces: only the sword is turned, in the fist (`e`), and the
//   fingers it leans on still close round the outside of the hilt
//   from the launch until he draws it back that arm does not turn: not the hand on the hilt, not the forearm, not the cloth of the
//   upper arm as it is seen, and the forearm goes out level behind the blade (`f`)
//   the rolling light's arm no steeper than the running charge's, its fist no higher than his shoulder (`g`)
//   nothing of the fight moves by it: his place, his state and the simulated blade are as they are with it off
// usage: node thrust.mjs <repoRoot> [a|b|c|d|e|f|g] [open|chain|leave|ward|same|sleeve|body|quiet|even]   (`g` and every part, unless told)
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeHarness, DT } from './moveHarness.mjs';

// (`cleanJoin`: a warded blow is drawn from the take. Without it the frame goes back to the clip the hits are read from.)
const args = process.argv.slice(3), id = args.find((a) => /^[a-g]$/.test(a)) ?? 'g', only = args.find((a) => a !== id);
globalThis.location = new URL(`http://localhost/?refine=0&cleanJoin=${id === 'g' ? 'b' : 'a'}&thrust=${id}`); // (the joins of the last round with that table)
const { build, imp, THREE, errors } = await makeHarness(path.resolve(process.argv[2] ?? '.'));
const { HeroMotion } = await imp('src/entities/player/motion/index.js');
const { DuelContact } = await imp('src/combat/duelContact.js');
const { setRefined } = await imp('src/entities/player/refine.js');
const D = 180 / Math.PI, TIP = 0.93;
const RUN = [[0, 'fwd'], [0, '+ShiftLeft']];
/** [tick, what]: +/- a button (0 light, 2 heavy) or a key, or the stick. */
const BLOWS = {
  'rolling light': ['Roll', [[0, 'fwd'], [30, '+Space'], [32, '-Space'], [52, '+0'], [55, '-0'], [60, 'stop']]],
  'charged heavy': ['C', [[30, '+2'], [84, '-2']]],
  'running charge': ['C', [...RUN, [50, '+2'], [100, '-2'], [104, 'stop'], [104, '-ShiftLeft']]],
  'first heavy': ['H', [[30, '+2'], [33, '-2']]],
  'running light': ['RL', [...RUN, [50, '+0'], [53, '-0'], [58, 'stop'], [58, '-ShiftLeft']]],
};
const FORE = [-0.060243, -0.215106, -0.007788]; // where the sleeve ends on the forearm
/** How far off the middle of the hilt (m) his first finger closes round it on the side the sword leans to in his fist; null: it does not lean. */
function closes(sword) {
  const { swordGlove: glove } = sword.userData, to = sword.matrixWorld.clone().invert().multiply(glove.matrixWorld), a = new THREE.Vector3(0, 0, 1).transformDirection(to);
  const lean = Math.hypot(a.x, a.y), skin = glove.geometry.attributes.position, p = new THREE.Vector3();
  if (lean < 0.17) return null;
  let far = 0;
  for (let i = 0; i < skin.count; i++) {
    p.fromBufferAttribute(skin, i).applyMatrix4(to);
    const up = p.z - to.elements[14], out = -(p.x * a.x + p.y * a.y) / lean;
    if (up > 0.045 && up < 0.058 && out > 0.7 * Math.hypot(p.x, p.y)) far = Math.max(far, out);
  }
  return far * 1.08;
}
/** How far a turn goes round an axis, degrees, the short way. */
const round = (t, a) => ((((2 * Math.atan2(t.x * a.x + t.y * a.y + t.z * a.z, t.w) * D) % 360) + 540) % 360) - 180;

/** One blow played through: a row a tick of what is drawn, and of what the fight reads. */
function play(script, { gap = 14, on = true, lock = false } = {}) {
  setRefined('thrust', on ? id : '0');
  const G = build('ash'), { game, input } = G, p = game.player, d = game.dragon;
  new THREE.Scene().add(game.fx.add.mesh);
  const view = (game.heroMotion = new HeroMotion(game));
  const duel = (game.duelContact = DuelContact.for(game));
  const update = d.update.bind(d);
  d.update = (dt) => { update(dt); duel?.step(); };
  G.run(0.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  p.debug.teleport(0, 0);
  p.yaw = Math.PI;
  G.allowHitstop = true;
  const inv = new THREE.Matrix4(), m = new THREE.Matrix4(), v = () => new THREE.Vector3();
  const rows = [], sim = [], arm = { up: 0, low: 0, cloth: 0 };
  // a part of the arm as it stands, and how far it has turned about its own length since the last tick, seen from outside
  const turned = (node, along, was) => {
    place(node);
    const [x, y, z] = [0, 1, 2].map((k) => v().setFromMatrixColumn(m, k).normalize());
    const now = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    return [now, was ? round(was.clone().invert().multiply(now), along) : 0];
  };
  const place = (node) => m.multiplyMatrices(inv, node.matrixWorld);
  const act = (w) => {
    if (w === 'fwd') input.axis = { x: 0, y: 1 };
    else if (w === 'right') input.axis = { x: 1, y: 0 };
    else if (w === 'stop') input.axis = { x: 0, y: 0 };
    else {
      const b = w.slice(1), button = /^\d$/.test(b);
      if (w[0] === '+') button ? input.press(+b) : input.hold(b);
      else button ? input.up(+b) : input.release(b);
    }
  };
  const tick = () => {
    d.position.set(0, 0, -gap);
    game.mouseGround.set(p.position.x, 0, p.position.z - 60);
    G.tick(DT);
  };
  if (lock) p.takeLock();
  for (let i = 0; i < 40; i++) tick();
  for (let i = 0; i < script.at(-1)[0] + 90; i++) {
    for (const [at, what] of script) if (at === i) act(what);
    tick();
    const { rig } = p;
    rig.root.updateMatrixWorld(true);
    sim.push([...p.position.toArray(), p.yaw, p.state, p.hp, ...rig.sword.matrixWorld.elements].join());
    const met = duel?.active && duel.kind !== 'strike' ? duel.kind : ''; // (a crossing is posed around the frame)
    const draw = () => {
      try {
        view.present();
        rig.root.updateMatrixWorld(true);
        inv.copy(rig.root.matrixWorld).invert(); // (his own axes: the lean away from the camera is in his root)
        const blade = v().setFromMatrixColumn(place(rig.sword), 2).normalize(), fist = v().setFromMatrixPosition(m), flat = v().setFromMatrixColumn(m, 1).normalize();
        place(view.pose.right.lower.node);
        const elbow = v().setFromMatrixPosition(m), wrist = v().fromArray(FORE).applyMatrix4(m);
        const fore = wrist.clone().sub(elbow).normalize();
        const shoulder = v().setFromMatrixPosition(place(view.pose.right.upper.node)).y;
        const { upper, lower } = view.pose.right, palm = turned(view.pose.right.glove.node)[0], a = turned(upper.node, lower.node.position.clone().normalize(), arm.qu), b = turned(lower.node, v().fromArray(FORE).normalize(), arm.ql);
        const c = turned(p.anim.tripoGrip.twistMeshes[0].o, lower.node.position.clone().normalize(), arm.qc); // (the sleeve of it, as it is shown)
        Object.assign(arm, { qu: a[0], ql: b[0], qc: c[0], up: arm.up + a[1], low: arm.low + b[1], cloth: arm.cloth + c[1] });
        const { take: token, refIndex: frame, status: stage } = game.heroAction;
        rows.push({
          i, token, frame, stage, met, elbow, wrist, palm, shoulder,
          pitch: Math.asin(blade.y) * D, yaw: Math.atan2(blade.x, blade.z) * D,
          fist: fist.y, tip: fist.y + blade.y * TIP, bend: fore.angleTo(fist.clone().sub(wrist).normalize()) * D,
          fore: fist.z, body: [rig.pelvis, rig.chest, rig.head, view.pose.left.wrist.node, ...view.pose.feet.flatMap((l) => [l.lower.node, l.foot.node])].map((n) => v().setFromMatrixPosition(place(n))),
          closes: closes(rig.sword), edge: Math.acos(Math.min(1, Math.abs(flat.x))) * D, up: arm.up, low: arm.low, cloth: arm.cloth, rise: Math.asin(fore.y) * D, step: Math.max(Math.abs((id < 'f' || token === 'RL' ? a : c)[1]), Math.abs(b[1])),
        });
      } finally {
        view.restore();
      }
    };
    if (duel?.active) duel.render({ render: draw });
    else draw();
  }
  return { rows, sim };
}
/** The frame of each take where the thrust is over and the hand turns for home (`e`). */
const HOME = { Roll: 112, C: 94, H: 61 };
const range = (rows, key) => [Math.min(...rows.map((r) => r[key])), Math.max(...rows.map((r) => r[key]))];
/** The frames of one blow, from where its point has come round to the boss (the cut: from the wind-up) to where it ends. */
function held(rows, token, name) {
  const mine = rows.filter((r) => r.token === token && r.stage);
  assert(mine.length > 25, `${name}: ${mine.length} frames of ${token} drawn`);
  const [out, until] = { Roll: [80, 118], C: [70, 116], H: [40, 90], RL: [88, 112] }[token];
  const from = mine.findIndex((r) => r.frame >= out && (token === 'RL' || (Math.abs(r.yaw) < 12 && Math.abs(r.pitch) < 5)));
  const blow = from < 0 ? [] : mine.slice(from).filter((r) => r.frame <= until);
  assert(blow.length >= 12, `${name}: ${blow.length} frames of the blow`);
  return blow;
}
const say = (...a) => console.log('ok  ', ...a);

const PARTS = {
  // in the open: level from the first frame it points at him to the last, at one height
  open() {
    for (const [name, [token, script]] of Object.entries(BLOWS)) {
      const blow = held(play(script).rows, token, name), cut = token === 'RL';
      const [low, high] = range(blow, 'pitch'), [t0, t1] = range(blow, 'tip'), [, bend] = range(blow, 'bend');
      // (`e`: level until the hand turns for home; from there the point goes to his left with it and up a little, as the hand does in the take)
      const home = id >= 'e' && !cut ? HOME[token] : Infinity;
      assert(low > -5 && high < (id >= 'e' ? 10 : 5), `${name}: the blade points ${low.toFixed(1)} to ${high.toFixed(1)} degrees off level`);
      const still = (cut ? blow.filter((r) => r.frame >= 98) : blow.slice(3)).filter((r) => r.frame < home);
      const [h0, h1] = range(still, 'pitch'), [p0, p1] = range(still, 'tip');
      assert(h0 > -3 && h1 < 3.5, `${name}: held, it points ${h0.toFixed(1)} to ${h1.toFixed(1)} degrees off level`);
      // (`c`: the hand comes home level and lower, the elbow under it; `d`, `e`: his trunk comes up under it, as it did: 25 cm in the take's first heavy)
      assert(p1 - p0 < (cut ? 0.12 : id >= 'd' ? 0.15 : id === 'c' ? 0.1 : 0.08), `${name}: the point travels ${((p1 - p0) * 100).toFixed(0)} cm up or down in the blow`);
      if (!cut) assert(still.length > 8 && range(still, 'yaw').every((a) => Math.abs(a) < 18), `${name}: the point leaves the boss (${range(still, 'yaw').map((a) => a.toFixed(0))})`);
      // (the running light is a cut, and stays `b`'s)
      const out = still.filter((r) => cut || r.frame >= { Roll: 92, C: 75, H: 45 }[token]), edge = range(out, 'edge')[1], side = range(out, 'yaw').map((a) => a.toFixed(0)).join('..');
      if (id >= 'c' && !cut) assert(edge < 8 && range(out, 'yaw').every((a) => Math.abs(a) < 8), `${name}: held, its flat is ${edge.toFixed(0)} degrees off his sides and its point ${side} to his left`);
      assert(bend < 48, `${name}: the wrist bends ${bend.toFixed(0)} degrees`);
      say(`${name}: ${low.toFixed(1)} to ${high.toFixed(1)} degrees off level over ${blow.length} frames${home < Infinity ? ` (${h0.toFixed(1)} to ${h1.toFixed(1)} until his hand turns for home)` : ''}, the point ${t0.toFixed(2)} to ${t1.toFixed(2)} m up, the wrist ${bend.toFixed(0)} at most, held ${side} to his left and its flat ${edge.toFixed(0)} off his sides`);
    }
  },
  // the next blow starts in this one's hold (its take opens with a copy of it)
  chain() {
    for (const [name, token, last, script] of [
      ['a second heavy', 'HH', 66, [[30, '+2'], [33, '-2'], [62, '+2'], [65, '-2']]],
      ['a second charge', 'CC', 100, [[30, '+2'], [84, '-2'], [110, '+2'], [180, '-2']]],
    ]) {
      const { rows } = play(script), at = rows.findIndex((r) => r.token === token);
      assert(at > 0, `${name}: ${token} is never drawn`);
      const join = rows.slice(at - 6).filter((r, k) => k < 6 || (r.token === token && r.frame <= last));
      const [low, high] = range(join, 'pitch'), [t0, t1] = range(join, 'tip');
      assert(low > -3 && high < 3, `${name}: on the way out of the hold the blade points ${low.toFixed(1)} to ${high.toFixed(1)} degrees off level`);
      assert(t1 - t0 < 0.08, `${name}: the point hops ${((t1 - t0) * 100).toFixed(0)} cm`);
      say(`${name}: ${low.toFixed(1)} to ${high.toFixed(1)} degrees off level over the ${join.length} frames of the join, the point ${t0.toFixed(2)} to ${t1.toFixed(2)} m up`);
    }
  },
  // he leaves it before it has come home: the arm folds and the hand goes down to where the next move has it. With his ribs it
  // went up to his ear first, and the point 35 to 50 degrees up, over his head on the player's screen
  leave() {
    if (id < 'e') return;
    setRefined('lockRun', 'd'); // (the run round a foe before it holds the sword 24 to 31 degrees up itself)
    const heavy = [[30, '+2'], [33, '-2']], charge = [[30, '+2'], [84, '-2']];
    for (const [name, script, lock] of [
      ['a heavy into a run', [...heavy, [66, 'fwd'], [106, 'stop']], true],
      ['a heavy into a run to his right', [...heavy, [66, 'right'], [106, 'stop']], true],
      ['a heavy into a run, no foe locked on', [...heavy, [66, 'right'], [106, 'stop']], false],
      ['a heavy into a sprint', [...heavy, [66, 'fwd'], [66, '+ShiftLeft'], [106, 'stop'], [106, '-ShiftLeft']], false],
      ['a charged heavy into a run', [...charge, [112, 'fwd'], [152, 'stop']], true],
      ['a heavy into a step back', [...heavy, [66, '+Space'], [68, '-Space']], true],
    ]) {
      const go = script.find(([at]) => at > (script === charge ? 84 : 33) && at !== 84)[0], { rows } = play(script, { lock });
      const from = rows.find((r) => r.i === go - 1), way = rows.filter((r) => r.i >= go && r.i < go + 20);
      const [, high] = range(way, 'pitch'), back = name.endsWith('step back'), up = (range(way.slice(0, back ? 8 : 20), 'fist')[1] - from.fist) * 100;
      assert(from.token && Math.abs(from.pitch) < 10, `${name}: he is not in the thrust any more when he leaves it (${from.token}, ${from.pitch.toFixed(0)} degrees)`);
      assert(high < (back ? 30 : 16), `${name}: on the way the point goes ${high.toFixed(0)} degrees up`);
      assert(up < 14, `${name}: on the way the hand goes ${up.toFixed(0)} cm up`);
      say(`${name}: the point ${high.toFixed(0)} degrees up at most on the way, the hand ${up.toFixed(0)} cm`);
    }
    setRefined('lockRun', '0');
  },
  // the boss's blade turns it: aside, a little up, never over his head
  ward() {
    for (const [name, [token, script]] of Object.entries(BLOWS)) {
      if (name === 'running charge') continue; // (the same take as the standing one)
      let seen = 0;
      const all = [];
      for (const gap of token === 'RL' ? [7, 9] : [3.2, 5]) {
        const { rows } = play(script, { gap }), met = rows.filter((r) => r.met === 'ward' && r.token === token);
        if (met.length) seen++;
        all.push(...met);
      }
      assert(seen, `${name}: his blade never met the boss's`);
      const [low, high] = range(all, 'pitch'), [, tip] = range(all, 'tip');
      assert(low > -8 && high < 8, `${name}, warded: the blade points ${low.toFixed(1)} to ${high.toFixed(1)} degrees off level`);
      assert(tip < 1.25, `${name}, warded: the point is ${tip.toFixed(2)} m up`);
      say(`${name}, warded: ${low.toFixed(1)} to ${high.toFixed(1)} degrees off level over ${all.length} frames, the point ${tip.toFixed(2)} m up at most`);
    }
  },
  // the blade is held and so is the arm: what each part of it turns about its own length, as it is seen
  sleeve() {
    if (id === 'a') return;
    for (const [name, [token, script]] of Object.entries(BLOWS)) {
      // (the cut goes round him, and his forearm with it: his arm is held from where the blade has stopped)
      const part = (rows, from, to) => rows.filter((r) => r.token === token && r.stage && r.frame >= from && r.frame <= to);
      const { rows } = play(script), mine = token === 'RL' ? part(rows, 104, 126) : held(rows, token, name);
      const before = part(play(script, { on: false }).rows, mine[0].frame, mine.at(-1).frame);
      const turn = (blow, k) => range(blow, k)[1] - range(blow, k)[0], step = range(mine, 'step')[1];
      const seen = id < 'f' || token === 'RL' ? 'up' : 'cloth'; // (`f` draws the sleeve apart from the arm in it)
      const [up, low] = [turn(mine, seen), turn(mine, 'low')], out = mine.filter((r) => r.frame >= { Roll: 93, C: 80, H: 52, RL: 104 }[token] && (id < 'e' || token === 'RL' || r.frame < HOME[token])), rest = turn(out, seen);
      // (`c`: the blade comes onto its edge as the arm goes out, and the forearm with it)
      const c = id === 'c' && token !== 'RL';
      // (`e`: the arm is where the take has it, and its sleeve turns as far as that asks, on the way out and on the way home, and rests between)
      const own = id >= 'e' && token !== 'RL';
      if (own) assert(up < turn(before, seen) * 0.8, `${name}: the sleeve turns ${up.toFixed(0)} degrees round his upper arm (${turn(before, seen).toFixed(0)} in the take)`);
      assert(up < (own ? 95 : 60) && low < (c ? 60 : 45), `${name}: the sleeve turns ${up.toFixed(0)} degrees round his upper arm and ${low.toFixed(0)} round his forearm`);
      // (`d`, `e`: the elbow is where the take has it, and it sinks as the hand comes home: half a degree in a frame)
      assert(rest < (id >= 'd' ? 30 : 20), `${name}: with the arm out the sleeve turns ${rest.toFixed(0)} degrees round his upper arm`);
      assert(step < (c ? 15 : id >= 'e' && token === 'Roll' ? range(before, 'step')[1] + 1 : 9), `${name}: the sleeve turns ${step.toFixed(0)} degrees in a frame`);
      say(`${name}: over ${mine.length} frames the sleeve turns ${up.toFixed(0)} degrees round his upper arm (${turn(before, seen).toFixed(0)} in the take), ${rest.toFixed(0)} of them with the arm out, and ${low.toFixed(0)} round his forearm (${turn(before, 'low').toFixed(0)}), ${step.toFixed(1)} in a frame at most`);
    }
  },
  // `d`: nothing of him is redrawn but the sword arm; it reaches as far, no higher, and its blade is level. `e`: nor is the arm
  body() {
    if (id < 'd') return;
    for (const [name, [token, script]] of Object.entries(BLOWS)) {
      if (token === 'RL') continue; // (`b`'s, the body under it too)
      const now = held(play(script).rows, token, name), was = play(script, { on: false }).rows;
      let moved = 0, reach = 0, over = -9, arm = 0, palm = 0;
      const f = id >= 'f'; // (the elbow comes in behind the blade, and the hand keeps the turn it has at the end of the thrust)
      for (const r of now) {
        const o = was.find((x) => x.i === r.i);
        r.body.forEach((p, k) => (moved = Math.max(moved, p.distanceTo(o.body[k]))));
        reach = Math.max(reach, Math.abs(r.fore - o.fore));
        over = Math.max(over, r.fist - o.fist);
        arm = Math.max(arm, r.elbow.distanceTo(o.elbow), r.wrist.distanceTo(o.wrist));
        palm = Math.max(palm, r.palm.angleTo(o.palm) * D);
      }
      const level = Math.max(...range(id >= 'e' ? now.filter((r) => r.frame < HOME[token]) : now, 'pitch').map(Math.abs)), before = range(was.filter((r) => r.token === token && r.stage && r.frame >= now[0].frame && r.frame <= now.at(-1).frame), 'pitch')[1];
      assert(moved < 0.001, `${name}: a joint of his body, his legs or his left hand is ${(moved * 100).toFixed(1)} cm off the take's`);
      // (`e`: what is measured is the sword's own hilt, and it turns about the middle of the fist)
      assert(reach < 0.12 && over < (id >= 'e' ? 0.05 : 0.03), `${name}: the fist is ${(reach * 100).toFixed(0)} cm short of the take's or ahead of it, and ${(over * 100).toFixed(0)} over it`);
      assert(level < (f ? 4 : id === 'e' ? 3 : 2) && before > 14, `${name}: the blade is ${level.toFixed(1)} degrees off level (it was ${before.toFixed(0)})`);
      if (id >= 'e') {
        assert(f ? arm < (id >= 'g' && token === 'Roll' ? 0.13 : 0.1) : arm < 0.06 && palm < 8, `${name}: his elbow or his cuff is ${(arm * 100).toFixed(1)} cm off the take's, his palm turned ${palm.toFixed(0)} degrees from it`);
        // (the hilt is 2.6 cm thick there from its middle: leaning in the fist it came out through that finger's knuckle)
        const leant = now.filter((r) => r.closes !== null), least = Math.min(...leant.map((r) => r.closes)) * 100;
        assert(leant.length > 8 && least > 3, `${name}: his first finger closes round the hilt ${least.toFixed(1)} cm off its middle (${leant.length} frames)`);
        say(`${name}: the elbow and the cuff within ${(arm * 100).toFixed(1)} cm of the take's, the palm within ${palm.toFixed(0)} degrees, the first finger ${least.toFixed(1)} cm off the middle of the hilt`);
      }
      say(`${name}: his body the take's own, the fist within ${(reach * 100).toFixed(0)} cm of its reach, the blade ${level.toFixed(1)} degrees off level at most (it was ${before.toFixed(0)})`);
    }
  },
  // `f`: from the launch on nothing of the sword arm turns, what is seen of its sleeve neither, and it goes out behind the blade
  quiet() {
    if (id < 'f') return;
    for (const [name, [token, script]] of Object.entries(BLOWS)) {
      if (token === 'RL') continue;
      const { rows } = play(script), old = play(script, { on: false }).rows, of = (all, from, to) => all.filter((r) => r.token === token && r.stage && r.frame >= from && r.frame <= to);
      const go = { Roll: 90, C: 76, H: 45 }[token], coil = { Roll: 72, C: 60, H: 26 }[token], turn = (a, k) => range(a, k)[1] - range(a, k)[0];
      const out = of(rows, go, HOME[token] - 1), was = of(old, go, HOME[token] - 1), all = of(rows, coil, HOME[token] - 1), before = of(old, coil, HOME[token] - 1);
      const palms = (a) => Math.max(...a.map((r) => r.palm.angleTo(a.at(-1).palm) * D)), hop = (a) => Math.max(...a.slice(1).map((r, i) => Math.abs(r.cloth - a[i].cloth)));
      const line = `the sleeve turns ${turn(out, 'cloth').toFixed(0)} degrees (${turn(was, 'cloth').toFixed(0)} in the take), ${turn(all, 'cloth').toFixed(0)} from the wind-up on (${turn(before, 'cloth').toFixed(0)}) and ${hop(all).toFixed(0)} in a frame (${hop(before).toFixed(0)}), the forearm ${turn(out, 'low').toFixed(0)} (${turn(was, 'low').toFixed(0)}), the hand ${palms(out).toFixed(0)} (${palms(was).toFixed(0)}), the forearm rises ${range(out, 'rise').map((x) => x.toFixed(0)).join(' to ')} degrees (${range(was, 'rise').map((x) => x.toFixed(0)).join(' to ')})`;
      assert(turn(was, 'cloth') > 60 && turn(before, 'cloth') > 95, `${name}: the sleeve lay still before it was made to (${line})`);
      assert(turn(out, 'cloth') < 6 && turn(all, 'cloth') < 45 && hop(all) < 12, `${name}: the sleeve turns while he thrusts (${line})`);
      assert(turn(out, 'low') < 8 && palms(out) < 12, `${name}: the forearm or the hand turns while he thrusts (${line})`);
      assert(range(out, 'rise')[0] > -4 && range(out, 'rise')[1] < 14, `${name}: the forearm does not go out behind the blade (${line})`);
      say(`${name}, out: ${line}`);
    }
  },
  // `g`: the rolling light goes out on the arm of the running charge
  even() {
    if (id < 'g') return;
    const arm = (name, from) => {
      const [token, script] = BLOWS[name], rows = play(script).rows.filter((r) => r.token === token && r.stage && r.frame >= from && r.frame < HOME[token]);
      const up = rows.map((r) => r.rise), over = rows.map((r) => (r.fist - r.shoulder) * 108);
      return { up: Math.max(...up), low: Math.min(...up), over: Math.max(...over), under: Math.min(...over) };
    };
    const roll = arm('rolling light', 91), run = arm('running charge', 80), say2 = (a) => `the forearm rises ${a.low.toFixed(1)} to ${a.up.toFixed(1)} degrees, the fist ${a.under.toFixed(0)} to ${a.over.toFixed(0)} cm over the shoulder`;
    assert(roll.up <= run.up && roll.low > -5, `the rolling light: ${say2(roll)}; the running charge: ${say2(run)}`);
    // (it stays on its line as the shoulder comes up over it out of the lunge)
    assert(roll.over < 0 && roll.under > -12, `the fist is not at the height of his shoulder: ${say2(roll)} (the running charge ${say2(run)})`);
    say(`rolling light: ${say2(roll)}; running charge: ${say2(run)}`);
  },
  // only what is drawn: the fight is the one it was, and the switch does something
  same() {
    for (const name of ['rolling light', 'charged heavy']) {
      const script = BLOWS[name][1], one = play(script), two = play(script, { on: false });
      assert.deepEqual(one.sim, two.sim, `${name}: the level take moved the fight`);
      const most = (o) => range(o.rows.filter((r) => r.token && r.stage && Math.abs(r.yaw) < 25), 'pitch')[1];
      assert(most(two) > 12, `${name}: the take before it was level already (${most(two).toFixed(1)})`);
      say(`${name}: ${one.sim.length} ticks of the same fight, ${most(two).toFixed(0)} degrees up at worst before and ${most(one).toFixed(0)} now`);
    }
  },
};
assert(!only || PARTS[only], `no part called ${only}`);
for (const [name, part] of Object.entries(PARTS)) if (!only || only === name) part();
assert.deepEqual(errors, [], 'an error in a frame');
console.log(`The thrusts go straight ahead (?thrust=${id})`);
process.exit(0);
