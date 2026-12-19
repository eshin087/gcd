// Non-human rigs have their own landmarks and units. A vehicle changing
// shape is a cut between meshes. Compare neither skeleton across that cut.
import { surfaceReader } from './surface.mjs';
const DT = 1 / 60;
const STATES = ['idle', 'stagger', 'postureBreak', 'kill'];

export function otherMoves(d, phases = false) {
  const moves = [];
  for (const ability of d.debug.abilities()) {
    const first = ability.phase ?? 1;
    // The Hauler's fold and attack rates and the Wyrm's attack variations
    // change by phase. Forced playback does not imply an AI selection.
    for (let phase = first; phase <= (phases ? 3 : first); phase++)
      moves.push({ name: ability.name, phase, kind: 'move' });
  }
  const states = [...STATES, ...(d.h ? [] : ['phase2', 'phase3', 'chase'])];
  return [...moves, ...states.map(name => ({ name, phase: 1, kind: 'state' }))];
}

function pointAt(game, distance, turn) {
  const d = game.dragon, p = d.position, t = d.yaw + turn;
  game.player.debug.teleport(p.x + distance * Math.sin(t), p.z + distance * Math.cos(t));
}

export async function recordOther(H, id, take) {
  const G = H.build(id), { game } = G, d = game.dragon;
  G.run(.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  game.player.debug.god = game.player.debug.noRiposte = true;
  if (take.phase > 1) d.enterPhase(take.phase);
  pointAt(game, 8, 0);
  G.run(.75);
  if (d.phase !== take.phase) throw Error('wanted phase ' + take.phase + ', reached ' + d.phase);
  if (d.h) return machine(H, G, take);
  const { makeWyrmMotion } = await H.imp('tests/integration/wyrmMotion.mjs');
  const { SCALE } = await H.imp('src/entities/dragon/tuning.js');
  const { ATTACKS } = await H.imp('src/entities/dragon/attacks.js');
  const { name, kind } = take;
  const far = ['breath', 'fireball', 'charge', 'leap'].includes(name);
  const back = ['tail', 'tailLash', 'pivotLash', 'rearGuard'].includes(name);
  const chase = name === 'chase';
  pointAt(game, far ? 11 : 5.5, back ? Math.PI * .9 : .1);
  const audit = makeWyrmMotion({ THREE: H.THREE, G, SCALE, DT, settle() {} });
  const stages = new Set();
  let frames = 0;
  const row = audit.measure(name, () => {
    if (kind === 'move') {
      d.brain.startAction(ATTACKS[name]);
      if (d.brain.action?.name !== name) throw Error('move refused');
    }
    else if (chase) d.debug.setAI(true);
    else if (name !== 'idle' && d.debug[name]() === false) throw Error('state refused');
  }, {
    secs: kind === 'move' ? 17 : 7,
    done: () => name !== 'idle' && !chase && name !== 'kill' && !d.brain.action,
    each(i) {
      frames++;
      if (chase) pointAt(game, 15, .9 * i * DT);
      stages.add(d.brain.action?.name ?? d.state);
    }
  });
  if (kind === 'move' && d.brain.action) throw Error('move did not finish');
  return { kind: 'wyrm-rig', frames, stages: [...stages], ...row };
}

function machine(H, G, take) {
  const { game } = G, d = game.dragon, h = d.h, P = h.P;
  const { name, kind } = take;
  const surfaces = [], switches = [], peaks = {};
  const sole = surfaceReader(H.THREE);
  const measure = (k, v, i, part) => {
    if (!Number.isFinite(v)) throw Error('nonfinite ' + k + ' at ' + i);
    if (!peaks[k] || v > peaks[k].v) peaks[k] = { v, i, part };
  };
  let last = null, end = -1;
  const local = new H.THREE.Matrix4();
  for (let i = 0; i < 1500; i++) {
    if (i === 6) {
      const ok = kind === 'move' ? d.debug.trigger(name) : name === 'idle' || d.debug[name]();
      if (ok === false || (kind === 'move' && d.move?.name !== name)) throw Error('trigger refused');
    }
    G.tick(DT);
    const robot = !!h.tripo?.shown;
    const surface = robot ? 'tripo' : 'block';
    const form = h.clip ? 'fold' : h.mode;
    const label = form + '/' + surface;
    if (surfaces.at(-1)?.form !== label) surfaces.push({ i, form: label });
    const bones = robot ? h.tripo.bones : Object.values(h.J);
    const q = bones.map(o => o.quaternion.clone());
    h.root.updateMatrixWorld(true);
    local.copy(h.root.matrixWorld).invert();
    const points = [P.head, P.chest, ...P.fist, ...P.foot].map(p => p.clone().applyMatrix4(local));
    if (last && last.robot !== robot) switches.push({ i, form, surface });
    if (last && last.robot === robot) {
      const base = robot ? 'robot' : 'mechanism';
      for (let k = 0; k < q.length; k++) {
        const metric = h.wheels.includes(bones[k]) ? 'wheelSpinDeg' : base + 'JointDeg';
        measure(metric, q[k].angleTo(last.q[k]) * 180 / Math.PI, i, bones[k].name);
      }
      for (let j = 0; j < points.length; j++) {
        const part = ['head', 'chest', 'fistL', 'fistR', 'toeL', 'toeR'][j];
        // Apply today's scale to both local points. The helper landmarks
        // can retract into the mechanism during a fold or wheelie.
        const a = last.points[j].clone().applyMatrix4(h.root.matrixWorld);
        const b = points[j].clone().applyMatrix4(h.root.matrixWorld);
        measure(base + 'TravelCm', b.distanceTo(a) * 100, i, part);
      }
    }
    if (robot && form === 'robot') {
      const heights = h.tripo.iFoot.map(j => sole(h.tripo.bones[j])?.point.y);
      const height = Math.min(...heights);
      measure('robotFloorDepthCm', Math.max(0, -100 * height), i, 'foot mesh');
      measure('bothFeetAboveCm', Math.max(0, 100 * height), i, 'foot mesh');
    }
    last = { robot, q, points };
    if (i >= 6 && end < 0 && (kind === 'state' ? i >= 246 : !d.move)) end = i;
    if (end >= 0 && i >= end + 24)
      return { kind: 'hauler', frames: i + 1, surfaces, switches, peaks };
  }
  throw Error('move did not finish');
}
