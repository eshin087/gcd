// The boss review's in-page half (scripts/bosses/lab/README.md; record.mjs loads the game, holds its loop and calls in here).
// One take: a boss put in a phase and on his mark by film.js's own staging, one move, state, reaction or sequence played at
// 60 steps a second, and every picture's moment seen by all the review's cameras at once: the game's own picture behind the
// hero, the same letters from near him (`Near`), and his bare model from four sides (geometry.js). What comes out is the Motion Lab's own format: a frame table
// (scripts/motion/record.js's row) and one compressed picture per moment and camera.
//
// Many takes run in one page, so each starts from the same moment: the game's own reset, then every number the two fighters
// and the camera hold put back to what it was when the page opened, then the clocks and the dice. record.mjs --prove records
// a take first, last and alone and compares the tables.
import * as film from './__film.js'; // (film.js with its staging exported: record.mjs mounts it)
import { createViews, viewFor, leanOf, bodyOf } from './__geometry.js';
import { sampleRig, profileFor } from './rig.js';
import { details } from './detail.js';
import { actionPhase, watchEvents } from './timeline.js';
import { drawing, drawn } from './draws.js';
import { createGlyphAtlas } from '/src/render/glyphs.js';
import { SEQ } from '/src/entities/dragon/ai.js';
import { TERRAIN_MOVES } from '/src/entities/dragon/terrainAttacks.js';
import { TUNING as HAULER } from '/src/entities/enemies/hauler/tuning.js';

const g = window.__game, T = g.THREE, DT = 1 / 60, SEED = 633;
export const BODY = { bodyFront: 0, bodyRight: -Math.PI / 2, bodyBack: Math.PI, bodyLeft: Math.PI / 2 };
const round = (v, k = 1e4) => (typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * k) / k : null) : v);
const sides = ['L', 'R'];

// ---------------------------------------------------------------- the dice
/** The page's Math.random, thrown anew at every step: the same step of the same take rolls the same whatever ran before it,
 *  and an ember more in the background (or a second animator's own roll) moves nothing after it. */
let dice = SEED, count = 0;
const roll = () => {
  dice = (dice + 0x6d2b79f5) | 0;
  let t = Math.imul(dice ^ (dice >>> 15), 1 | dice);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let look = SEED;
const lookRoll = () => ((look = (Math.imul(1664525, look) + 1013904223) >>> 0) / 4294967296);
let thrown = roll;
/** For a pair that rolled apart (record.mjs --mind): a burn on the ground takes a die for every letter it lights, in the middle of his mind's
 *  own step, and where a beam ends is SEEN, so how many it takes is not the same in both builds. What the fight rolls comes from one stream
 *  then and what is only seen from the other, as in scripts/bosses/parity.mjs. */
function mindApart() {
  const d = g.dragon;
  let deep = 0;
  const as = (n) => (o, k) => {
    if (typeof o?.[k] !== 'function') return;
    const f = o[k];
    o[k] = function (...a) {
      const was = deep;
      deep = n;
      try {
        return f.apply(this, a);
      } finally {
        deep = was;
      }
    };
  };
  const mind = as(1), seen = as(0);
  mind(d.brain ?? d.ai, 'update');
  mind(g.player, 'update');
  mind(g.flow, 'update');
  mind(d.debug, 'trigger');
  for (const o of [d.fx, g.world?.scorch]) {
    const names = new Set();
    for (let P = o; P && P !== Object.prototype; P = Object.getPrototypeOf(P)) for (const k of Object.getOwnPropertyNames(P)) if (k !== 'constructor' && 'value' in Object.getOwnPropertyDescriptor(P, k)) names.add(k);
    for (const k of names) seen(o, k);
  }
  thrown = () => (deep ? roll() : lookRoll());
}
function reroll(n = 0) {
  count = n;
  dice = (SEED + Math.imul(n, 0x9e3779b1)) | 0;
  look = dice >>> 0;
  Math.random = thrown;
}
const tickOf = window.__tick;
window.__tick = (dt, n) => {
  reroll(count + 1);
  return tickOf(dt, n);
};
/** Drawing rolls on a stream of its own, and a step nobody pictures leaves every body's matrices as its picture would (the next step
 *  reads a paper man's fist off them; in the game a picture follows each step): how many pictures are taken never moves the fight. */
function drawApart() {
  const pl = g.pipeline, render = pl.render;
  if (pl.__apart) return;
  pl.__apart = true;
  pl.render = function (...a) {
    const was = Math.random;
    Math.random = lookRoll;
    try {
      return render.apply(this, a);
    } finally {
      g.scene.updateMatrixWorld();
      Math.random = was;
    }
  };
}

// ---------------------------------------------------------------- the same start
/** Everything the objects under `roots` hold (numbers, flags, lists, maps, small arrays), to be put back later. What `stop`
 *  names is not entered: the world, the picture, sounds, meshes' buffers. */
function snapshot(roots, stop) {
  const saved = new Map(), seen = new Set(), queue = [...roots];
  while (queue.length) {
    const o = queue.pop();
    if (!o || typeof o !== 'object' || seen.has(o) || stop(o)) continue;
    seen.add(o);
    if (Object.isFrozen(o) && !ArrayBuffer.isView(o)) { // (a table of the game: only what it points at can change)
      queue.push(...Object.values(o));
      continue;
    }
    if (ArrayBuffer.isView(o)) {
      if (!(o instanceof DataView) && o.length <= 4096) saved.set(o, o.slice());
      continue;
    }
    if (o instanceof Map) {
      const list = [...o];
      saved.set(o, list);
      for (const [k, v] of list) queue.push(k, v);
    } else if (o instanceof Set) {
      const list = [...o];
      saved.set(o, list);
      queue.push(...list);
    } else if (Array.isArray(o)) {
      const list = o.slice();
      saved.set(o, list);
      for (const v of list) if (v && typeof v === 'object') queue.push(v);
    } else {
      const own = [];
      own.keys = Object.keys(o);
      for (const k of own.keys) {
        const d = Object.getOwnPropertyDescriptor(o, k);
        if (!d || !('value' in d) || typeof d.value === 'function') continue;
        if (d.writable) own.push(k, d.value); // (three's position, quaternion ... are not: what is in them is)
        if (d.value && typeof d.value === 'object') queue.push(d.value);
      }
      saved.set(o, own);
    }
  }
  const back = () => {
    for (const [o, was] of saved) {
      if (ArrayBuffer.isView(o)) o.set(was);
      else if (o instanceof Map) {
        o.clear();
        for (const [k, v] of was) o.set(k, v);
      } else if (o instanceof Set) {
        o.clear();
        for (const v of was) o.add(v);
      } else if (Array.isArray(o)) {
        o.length = was.length;
        for (let i = 0; i < was.length; i++) o[i] = was[i];
      } else {
        // (a key it did not have then goes, functions too: what a fight makes on first use is made anew, all of it together)
        const now = Object.keys(o);
        if (now.length !== was.keys.length) {
          const had = new Set(was.keys);
          for (const k of now) if (!had.has(k) && Object.getOwnPropertyDescriptor(o, k)?.configurable) delete o[k];
        }
        for (let i = 0; i < was.length; i += 2) if (o[was[i]] !== was[i + 1]) o[was[i]] = was[i + 1];
      }
    }
  };
  back.size = saved.size;
  return back;
}

function outside(o) {
  if (o === g || o === window || o === g.scene || o === g.world || o === g.renderer || o === g.pipeline || o === g.audio || o === g.hud || o === g.events || o === T) return true;
  if (o.isBufferGeometry || o.isBufferAttribute || o.isInterleavedBuffer || o.isMaterial || o.isTexture || o.isScene || o.isWebGLRenderer || o.isRenderTarget || o.isLight) return true;
  return o instanceof Node || o instanceof Promise || o instanceof WeakMap || o instanceof ArrayBuffer || o instanceof Date || o instanceof RegExp;
}

let restore = null, clocks = null;
/** The loose numbers of the game and of what flickers behind the fight (its clocks, the hit-stop, the lamps, the smoke). */
const loose = () => [g, g.lights, ...(g.lights?.lights ?? []), g.world?.atmosphere, g.pipeline?.timeRip, g.fx?.streak].filter(Boolean).map((o) => [o, Object.keys(o).filter((k) => {
  const d = Object.getOwnPropertyDescriptor(o, k);
  return d && 'value' in d && d.writable && ['number', 'boolean', 'string'].includes(typeof d.value);
}).map((k) => [k, o[k]])]).concat(g.world?.groundFx ? [[g.world.groundFx, ['_cx', '_cz'].map((k) => [k, g.world.groundFx[k]])]] : []); // (and where the clouds are that dim the floor)

const calm = () => {
  g.dragon.debug.setAI(false);
  g.player.debug.god = true;
};
/** The game's own way back to a fight's start: both fighters, the world's broken pieces, the floor's marks, the effects. */
function again() {
  g.flow.debug.toState('explore');
  g.flow.debug.toState('boss');
  calm();
}

/** The wyrm's skin keeps its tail's springs and its sway's clock to itself (dragon/glbModel.js): the springs let go in a step
 *  of no time, and the clock is run on to the same moment of the sway, whose two waves (the second 0.73 of the first) meet
 *  again every hundred turns. The clock is read where it is used: in the sines of one step. */
function calmSkin() {
  const h = g.dragon.glb, TAU = Math.PI * 2, sin = Math.sin;
  if (!h?.sync) return;
  const wave = () => {
    const x = [];
    Math.sin = (v) => (x.push(v), sin(v));
    try {
      h.sync(0);
    } finally {
      Math.sin = sin;
    }
    for (let i = 0; i < x.length; i++) for (let j = i + 1; j < Math.min(x.length, i + 6); j++) if (Math.abs(x[j] - 0.73 * x[i] - 1.1) < 1e-9) return x[i];
    return NaN;
  };
  h.body?.back?.(); // (NEW's second body leaves the bones where it stood him: dragon/drawn/body.js)
  const a = wave();
  h.sync(0.1);
  const b = wave(), perSec = (b - a) * 10, turns = 100 * TAU;
  if (!(perSec > 0)) return;
  let left = (turns - (b % turns)) / perSec;
  for (; left > 0.1; left -= 0.1) h.sync(0.1);
  h.sync(left);
  h.sync(0);
}

/** NEW's second body (duelist/drawnBody.js, hauler/drawn.js, the fox's paper men) keeps things no one else can reach (a model's
 *  clips laid over it): it is thrown away before every take, and the next step makes it anew from the first one. */
function bare() {
  const d = g.dragon;
  for (const on of [d.kit ? d : d.h, d.clones]) {
    if (!on?.drawn?.dispose) continue;
    on.drawn.dispose();
    on.drawn = null;
  }
}
/** What is done to him between two steps is done to the body the fight is played on, as in the game (main.js, duelist.js
 *  stepBegin): the one he is seen in has a height of its own, and what is written on it is gone when the next step begins. */
function between() {
  const tick = window.__tick;
  window.__tick = (...a) => {
    const r = tick(...a);
    g.dragon.stepBegin?.();
    return r;
  };
}

function fresh() {
  reroll();
  again();
  bare();
  if (!restore) {
    film.tick(30);
    calm();
    bare();
    const roots = [g.dragon, g.player, g.cameraRig, g.input, g.mouseGround, g.duelContact, g.heroMotion, g.camera, g.dirLight].filter(Boolean);
    restore = snapshot(roots, outside);
    clocks = loose();
  }
  restore();
  for (const [o, list] of clocks) for (const [k, v] of list) o[k] = v;
  calmSkin();
  reroll();
  film.tick(1);
}

// ---------------------------------------------------------------- his phase
/** He wears the phase he is in, as the fight leaves him in it: film.js sets the number alone, and these four put their eyes, shell,
 *  mantle or light on at the impact of the change. (Bai Wuji's third phase is fought in his void.) */
function dress() {
  const d = g.dragon, n = d.phase, id = d.kit?.id, set = g.world?.forest;
  if (n < 2) return;
  if (id === 'thousandFox') d.mantleK = n >= 3 ? 1 : 0;
  if (!['halcyon', 'untouched', 'saint'].includes(id)) return;
  d.dressPhase = n;
  if (id !== 'saint') d.eyesK = 1;
  d.shell?.setPhase?.(n);
  set?.setPhase?.(n);
  if (id === 'untouched' && n >= 3 && d.domain && !d.domain.inVoid) {
    d.domain.toVoid();
    d.domain.state = 'inside';
    set?.scenes?.snap?.('void');
  }
}

// ---------------------------------------------------------------- a place with something in it
/** What a move of his arena takes hold of has to be in his reach: the place nearest the middle where his own weighing of the
 *  move finds a piece (0: none there) and nothing of the set stands in either's way. null: nowhere, he stays in the middle. */
function placeFor(name, dist) {
  const d = g.dragon, K = d.kit, h = d.position, s = d.sense, p = K ? g.player.position : s.pos, half = dist / 2;
  const q = { x: 0, y: 0, z: 0 }, open = (x, z) => {
    q.x = x;
    q.z = z;
    g.world.resolve(q, 0.6, Infinity);
    return Math.hypot(q.x - x, q.z - z) < 0.25;
  };
  const spots = [];
  for (let x = -12; x <= 12; x += 3) for (let z = -12; z <= 12; z += 3) spots.push([x, z]);
  if (name === 'tailBat') for (const b of g.world.destructibles.list) if (b.kind === 'boulder') spots.push([b.x - 10, b.z + half], [b.x + 10, b.z + half]); // (the tail wants it at its side)
  spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const was = [h.x, h.z, d.yaw, p.x, p.z, s?.dist], phase = d.phase;
  let found = null;
  if (!K) d.phase = 3; // (its last phase weighs all of them; what it reaches is the same in each)
  for (const [x, z] of spots) {
    if (!open(x, z - half) || !open(x, z + half)) continue;
    [h.x, h.z, d.yaw, p.x, p.z] = [x, z - half, 0, x, z + half];
    if (!K) s.dist = dist;
    if ((K ? d.weigh?.(name, K.MOVES[name], 1, dist) ?? 1 : TERRAIN_MOVES[name]?.weight(d, s) ?? 1) > 0) {
      found = [x, z];
      break;
    }
  }
  [h.x, h.z, d.yaw, p.x, p.z] = was;
  if (!K) [s.dist, d.phase] = [was[5], phase];
  return found;
}
/** The two moved there from the middle, and a moment to come to rest (film.js home). */
function settle([x, z], dist, ang) {
  const d = g.dragon, Z = z - dist / 2, put = () => {
    d.position.x = x;
    d.position.z = Z;
    d.yaw = 0;
  };
  put();
  for (let i = 0; i < 45; i++) {
    if (d.kit) put();
    film.stand(x + Math.sin(ang) * dist, Z + Math.cos(ang) * dist, ang + Math.PI);
    g.player.debug.heal?.();
    film.tick();
  }
  g.cameraRig?.snap?.(g.player.position);
}
/** What a move needs to have happened first. */
const BEFORE = { sentBack: (d) => d.source.holdDebug(3) }; // (three of your bolts hang before him: he sends them back)

// ---------------------------------------------------------------- the joints
const at = (o) => {
  const e = o?.matrixWorld?.elements;
  return e && Number.isFinite(e[12] + e[13] + e[14]) ? [e[12], e[13], e[14]] : null;
};
const xyz = (v) => (v && Number.isFinite(v.x + v.y + v.z) ? [v.x, v.y, v.z] : null);
let glbBones = null;
/** The wyrm's joints off the skin that is drawn (glbModel.js): its forelegs are its arms, its hind legs its legs. Each chain starts
 *  with a bone from the middle of the body out to the shoulder or the hip (`_0`): the joint a limb turns in is the next one's. */
function wyrmPoints(d) {
  if (!glbBones) {
    glbBones = {};
    d.glb.holder.traverse((o) => { if (o.isBone) glbBones[o.name.replace(/^tripo:*/, '')] ??= o; });
  }
  const B = (n) => at(glbBones[n]), p = {};
  p.pelvis = B('Spine_0'); p.spine = B('Spine_1'); p.chest = B('Spine_2'); p.neck = B('bone_5') ?? B('bone_4'); p.head = B('bone_6') ?? xyz(d.rig?.pt?.head);
  p.mouth = xyz(d.rig?.pt?.mouth);
  const tail = Object.keys(glbBones).filter((n) => /tail/i.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
  p.tail = B(tail) ?? xyz(d.rig?.pt?.tailTip);
  for (const s of sides) {
    const S = s === 'L' ? 'Left' : 'Right';
    p['shoulder' + s] = B(`0_${S}_Limb_1`); p['elbow' + s] = B(`0_${S}_Limb_2`); p['wrist' + s] = p['palm' + s] = B(`0_${S}_Limb_3`);
    p['hip' + s] = B(`1_${S}_Limb_1`); p['knee' + s] = B(`1_${S}_Limb_2`); p['ankle' + s] = B(`1_${S}_Limb_3`); p['sole' + s] = B(`1_${S}_Limb_4`);
  }
  return p;
}
const M4 = new T.Matrix4(), V4 = new T.Vector3();
/** The Hauler's: the sculpted robot's while it is the one drawn, else the folding body's; its wheels in every other form. NEW hangs its
 *  plates on a second set of the same joints (hauler/drawn.js): the points are those, and what the fight has beside them (a
 *  fist's front, a muzzle) is carried over. */
function machinePoints(h) {
  const t = h.tripo, D = h.drawn, J = D?.J ?? h.J, p = {}, robot = !!t?.shown;
  /** Is it the robot's plates that show there? (In NEW's fold both bodies are out for a while, limb by limb.) */
  const his = (bone, joint) => {
    if (!D) return robot;
    if (!D.robot.visible || !D.block.visible) return D.robot.visible;
    const seen = (a) => (a?.art?.visible ? a.art.scale.x : 0);
    return seen(D.bones[t.index[bone]]) >= seen(D.J[joint]);
  };
  const B = (n) => at((D ?? t).bones[t.index[n]]);
  /** A point of the fight, `there` where he has it (on the joint `a`: the robot's or the folding body's). */
  const over = (v, a, there) => {
    if (!there || !xyz(v)) return null;
    const to = D?.twin(a);
    return to ? xyz(V4.copy(v).applyMatrix4(M4.copy(a.matrixWorld).invert()).applyMatrix4(to.matrixWorld)) : xyz(v);
  };
  if (his('Spine2', 'waist')) {
    p.pelvis = B('Hips'); p.spine = B('Spine1'); p.chest = B('Spine2'); p.neck = B('Neck');
  } else {
    p.pelvis = at(J.hips); p.spine = at(J.waist); p.neck = at(J.neck); p.chest = over(h.P?.chest, h.J.waist, !robot) ?? at(J.waist);
  }
  p.head = his('Head', 'head') ? B('Head') : at((D ?? h).head ?? J.head);
  for (const s of sides) {
    const S = s === 'L' ? 'Left' : 'Right', i = s === 'L' ? 0 : 1;
    if (his(S + 'Arm', 'sh' + s)) {
      p['shoulder' + s] = B(S + 'Arm'); p['elbow' + s] = B(S + 'ForeArm'); p['wrist' + s] = B(S + 'Hand'); p['palm' + s] = over(h.P?.fist?.[i], t.bones[t.index[S + 'Hand']], robot) ?? B(S + 'Hand');
    } else {
      p['shoulder' + s] = at(J['sh' + s]); p['elbow' + s] = at(J['el' + s]); p['palm' + s] = at(J['fist' + s]);
    }
    if (his(S + 'UpLeg', 'hip' + s)) {
      p['hip' + s] = B(S + 'UpLeg'); p['knee' + s] = B(S + 'Leg'); p['ankle' + s] = B(S + 'Foot'); p['sole' + s] = B(S + 'ToeBase');
    } else {
      p['hip' + s] = at(J['hip' + s]); p['knee' + s] = at(J['kn' + s]); p['ankle' + s] = at(J['an' + s]); p['sole' + s] = over(h.P?.foot?.[i], h.J['an' + s], !robot) ?? at(J['an' + s]);
    }
    if (h.mode === 'robot' || (D ? !D.block.visible : robot)) continue;
    p['wheelFront' + s] = at(J['wf' + s]); p['wheelMid' + s] = at(J['w1' + s]); p['wheelRear' + s] = at(J['w2' + s]);
    if (h.mode === 'tank') p['muzzle' + s] = over(h.P?.stack?.[i], h.J['bar' + s], true);
    if (h.mode === 'jet' || h.mode === 'heli') p['muzzle' + s] = over(h.P?.gun?.[i], h.J['gun' + s], true);
  }
  return p;
}
/** What happened, a round of the Hauler's where the fight has it: it is cued where it is SEEN to be, and it is seen to leave the drawn
 *  barrel (hauler/fx.js `_at`), which NEW holds 6 cm from PREVIOUS's: the two were refused as not the same fight. The flash stays where
 *  the game draws it. */
function watchFight(d) {
  const watch = watchEvents(g), fx = d.fx, at = fx?._at, cues = [];
  if (typeof at !== 'function') return watch;
  fx._at = function (s, u, out, drawn) {
    const p = at.call(this, s, u, out, drawn);
    if (drawn && s.visualX !== undefined) cues.push([p.x, p.y, p.z, at.call(this, s, u, {})]);
    return p;
  };
  return {
    drain() {
      const events = watch.drain();
      for (const e of events) {
        const c = e.type === 'flash' && e.point && cues.find((x) => x[0] === e.point[0] && x[1] === e.point[1] && x[2] === e.point[2]);
        if (c) e.point = [c[3].x, c[3].y, c[3].z];
      }
      cues.length = 0;
      return events;
    },
    dispose() {
      delete fx._at;
      watch.dispose();
    },
  };
}
/** The mouth of Lu Wusheng's scabbard, the end his blade goes in: in the hand that carries it, or at his hip with a hand on the hilt
 *  (sheathed.js `_looks`: two pieces, one of them shown). */
function scabbard({ carry, off }) {
  const m = off.visible ? off.children.find((c) => c.name === 'sheathOffScabbard') ?? off.children[0] : carry[0];
  if (!m?.geometry) return null;
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  return xyz(V4.set(0, 0, m.geometry.boundingBox.min.z).applyMatrix4(m.matrixWorld));
}
/** The points off the drawn soles (geometry.js): where the skin is lowest, which no joint tells. */
function lowPoints(kind, S, p) {
  for (const s of sides) {
    const f = S[s];
    if (!f?.low) continue;
    if (kind === 'human') p['bootLow' + s] = f.low;
    else if (kind === 'wyrm') p['hindPad' + s] = f.low;
    else p['bootLow' + s] = f.low;
    if (kind === 'wyrm' && S['f' + s]?.low) p['forePad' + s] = S['f' + s].low;
  }
}

/** One fighter's row (record.js performer). */
function performer(actor, kind) {
  const history = {};
  let prev = null;
  return (dt, soles) => {
    const pose = sampleRig(actor, prev, dt);
    prev = pose;
    const root = actor.rig?.root ?? actor.object3d;
    pose.rootInverse = root?.matrixWorld?.clone().invert().toArray() ?? null;
    if (kind === 'wyrm') Object.assign(pose.points, wyrmPoints(actor));
    else if (kind === 'machine') Object.assign(pose.points, machinePoints(actor.h));
    else if (actor.sheathParts) pose.points.sheath = scabbard(actor.sheathParts);
    details(actor, pose, T, history);
    if (soles) lowPoints(kind, soles, pose.points);
    if (actor === g.player) {
      pose.travel = { grounded: actor.anim.key === 'loco' && ['idle', 'run', 'sprint'].includes(actor.state), velocity: [round(actor.groundVel.x), round(actor.groundVel.z)], locked: !!actor.lockOn };
      if (actor.atk?.def && ['attack', 'heavy'].includes(actor.state)) {
        const { def, t } = actor.atk;
        pose.clip = { name: actor.anim.atkAnim?.clip ?? def.name, move: def.name, t, variant: actor.anim.atkVar ?? 0 };
      }
    }
    return pose;
  };
}
/** A tenth of a millimetre is enough for a marker; the cloth's joints are nobody's marker. */
function lighten(pose) {
  const { points, metrics, rootInverse } = pose, p = {}, m = {};
  for (const k in points) if (!/^(coat|streamer)\d/.test(k)) p[k] = points[k] ? points[k].map((x) => round(x)) : null;
  for (const k in metrics) m[k] = round(metrics[k]);
  return { ...pose, points: p, metrics: m, rootInverse: rootInverse && rootInverse.map((x) => round(x, 1e6)), contact: pose.contact && { ...pose.contact, point: pose.contact.point ? pose.contact.point.map((x) => round(x)) : null }, issues: pose.issues.map((i) => ({ ...i, value: round(i.value) })) };
}

function combat() {
  const p = g.player, d = g.dragon;
  return {
    player: [p.hp, p.guard, p.state, p.stateT, p.atk?.t, p.isInvulnerable(), p.iframeT, p.position.x, p.position.y, p.position.z, p.yaw],
    boss: [d.hp, d.posture, d.mode ?? d.state, d.phase, d.brain?.act?.t, d.position.x, d.position.y, d.position.z, d.yaw],
    flow: g.state, level: g.level.id, flasks: p.flasks,
    clock: d.brain?.action?.t ?? d.move?.t ?? null, pause: g.hitstopTimer,
  };
}

// ---------------------------------------------------------------- the pictures
/** The pictures are read back and compressed by a few threads of their own while the fight goes on. */
const crew = Array.from({ length: 8 }, () => {
  const w = new Worker(URL.createObjectURL(new Blob([`
    let c = null, x = null, line = Promise.resolve();
    onmessage = ({ data: { id, pic, w, h, type, quality } }) => { line = line.then(async () => {
      if (c?.width !== w || c?.height !== h) x = (c = new OffscreenCanvas(w, h)).getContext('2d', { alpha: false });
      x.drawImage(pic, 0, 0, w, h);
      pic.close();
      const b = await c.convertToBlob({ type, quality });
      postMessage(b.type === type ? { id, b } : { id, why: 'this browser makes no ' + type });
    }).catch((e) => postMessage({ id, why: String(e) })); };`], { type: 'text/javascript' })));
  w.onmessage = ({ data: { id, b, why } }) => {
    const [good, bad] = waiting.get(id);
    waiting.delete(id);
    if (b) good(b);
    else bad(Error(why));
  };
  return w;
});
const waiting = new Map(), MOST = 120; // (pictures on their way at once: they lie in the graphics card's memory until then)
let nth = 0;
/** One camera's pictures, each taken off the drawing at once. */
class Reel {
  constructor([w, h], type, quality) {
    Object.assign(this, { w, h, type, quality, blobs: [] });
  }
  shoot(src) {
    const id = ++nth, { w, h, type, quality } = this, pic = new VideoFrame(src, { timestamp: id, alpha: 'discard' });
    crew[id % crew.length].postMessage({ id, pic, w, h, type, quality }, [pic]);
    const done = new Promise((good, bad) => waiting.set(id, [good, bad]));
    done.catch(() => {}); // (told when the reel is closed)
    this.blobs.push(done);
  }
  async close() {
    const list = await Promise.all(this.blobs);
    return { sizes: list.map((b) => b.size), blob: new Blob(list) };
  }
}
const port = new MessageChannel();
/** Let the finished ones in, and wait when too many are on their way. */
async function breathe() {
  do await new Promise((r) => { port.port1.onmessage = r; port.port2.postMessage(0); }); while (waiting.size > MOST);
}

let V = null, size = null, SET = {};
/** Are the game's letters the ones a player sees? They are drawn from a web font as the game starts, and it does not wait long for it:
 *  a page that gave up shows another font in every picture. */
async function letters() {
  await Promise.race([document.fonts.load('700 50px "JetBrains Mono"'), new Promise((r) => setTimeout(r, 15000))]).catch(none);
  if (![...document.fonts].some((f) => /JetBrains/.test(f.family) && f.status === 'loaded')) return false;
  const px = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data, now = createGlyphAtlas(g.renderer), was = px(g.U.uGlyphAtlas.value.image);
  now.texture.dispose();
  return px(now.canvas).every((v, i) => v === was[i]);
}
export async function open(o) {
  size = o;
  if (o.set) SET = (await import(o.set)).stages ?? {};
  const info = await film.open();
  const [w, h] = o.ascii;
  g.applyQuality?.();
  g.pipeline.setSize(w, h, 1);
  g.camera.aspect = w / h;
  g.camera.updateProjectionMatrix();
  drawApart();
  if (o.mind) mindApart();
  between();
  V = createViews(g, { width: o.body[0], height: o.body[1] });
  fresh();
  return { ...info, letters: await letters(), state: restore.size, size: [g.renderer.domElement.width, g.renderer.domElement.height] };
}

const none = () => {};
/** A guard, a parry, a hit: the clip his brain plays for it (duelist/brain.js startReact), without the blow that asks for it. As
 *  film.js plays it (the jolt his guard takes with a blow), and what it has no staging for by the clip alone. */
function reaction(name) {
  const d = g.dragon;
  let his = null;
  try { his = film.drive({ kind: 'state', name }); } catch { /* (not one of its names) */ }
  return { tail: 24, dist: 2, start: () => d.brain.startReact(name) !== false, alive: (i) => i < 6 || (i < 300 && d.mode === 'react'), hero: none, ...his, clock: () => d.brain.react?.t ?? null };
}
/** Start it. A move that draws some of its blows by chance starts with the `n`th of each (draws.js). */
function started(D, n) {
  const b = g.dragon.brain, K = b?.K;
  if (n == null || !K?.realise) return D.start() !== false;
  b.K = Object.create(K, { realise: { value: drawing(K.realise, n) } }); // (the kit itself is frozen)
  try {
    return D.start() !== false;
  } finally {
    b.K = K;
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Sequences film.js has no name for: the execution, the Hauler's folds and its parried blow, the wyrm's own reactions, the blade lock. */
function sequence(name) {
  const d = g.dragon;
  if (name === 'execute') return execution(d);
  if (d.h && name === 'recoil') {
    // (a blow of its own, met as it lands: the step before its contact)
    const at = HAULER.moves.haymaker.hits[0].at, met = () => !d.move && d._recoilT > 0.06;
    let done = false;
    return {
      tail: 24, dist: 3.6, start: () => d.debug.trigger('haymaker') !== false, clock: none, alive: (i) => i < 300 && (!done || met()),
      hero() {
        if (done || !d.move || d.move.t < at - 2 * DT * d.move.rate) return;
        done = true;
        d.onParried({ attack: 'haymaker', tell: 'blue', last: true });
      },
    };
  }
  if (d.h) {
    // (a fold on the spot, at the rate the fight's first phase plays it: `robot-jet`, `jet-robot`)
    const [from, to] = name.split('-'), out = to !== 'robot', form = out ? to : from, rate = HAULER.foldRate[0];
    const still = () => { d.move = null; d._strikeT = d._thinkT = 99; };
    const play = (clip) => {
      still();
      d.h.clipRate = rate;
      return d.h.play(clip);
    };
    return {
      tail: 30, dist: 9,
      before() {
        if (out) return;
        if (!play('to' + cap(form))) throw Error('no form ' + form);
        for (let i = 0; i < 300 && d.h.mode !== form; i++) { still(); film.tick(); }
        for (let i = 0; i < 20; i++) { still(); film.tick(); }
      },
      start: () => play(out ? 'to' + cap(form) : form + 'ToRobot'),
      each: still, after: still, alive: (i) => i < 400 && (i < 4 || !!d.h.clip), clock: () => d.h.clipT ?? null, hero: none,
    };
  }
  if (!d.kit) {
    const b = d.brain, high = () => d.rig.s.alt, go = {
      recoil: () => b.recoil(), plunged: () => b.plunged({ air: false, alt: 0, heavy: false }), taunt: () => b.startAction(SEQ.taunt),
      fall: () => b.plunged({ air: true, alt: high(), heavy: false }),
    }[name];
    // (a plunge onto its head in flight: it is up there first, on wings of its own)
    const up = () => {
      d.debug.trigger('hoverBarrage');
      for (let i = 0; i < 300 && high() < 6; i++) film.tick();
      if (high() < 6) throw Error('it did not take off');
    };
    return go && { tail: 24, dist: name === 'plunged' ? 7 : 9, before: name === 'fall' ? up : null, start: () => (go(), !!b.action), alive: (i) => i < 6 || (i < 600 && !!b.action), clock: () => b.action?.T ?? null, hero: none };
  }
  // (a perfect parry of the right blow crosses the blades and both push: the hero only holds, and loses)
  if (name === 'lock') return {
    tail: 40, dist: 1.7, start: () => d.brain.startLock() !== false, alive: (i) => i < 20 || (i < 420 && (!!g.player.bladeLock || d.mode === 'react')), clock: () => d.brain.react?.t ?? null, hero: none,
  };
  return null;
}
/** His posture breaks; a second later the hero's own execution, what the attack button gives beside a broken boss: the thrust through a man
 *  or the Hauler, the plunge onto the wyrm's head. */
function execution(d) {
  let done = false;
  return {
    tail: 50, dist: d.kit ? 2.6 : d.h ? 3.4 : 6, start: () => (d.debug.postureBreak(), true), clock: none,
    alive: (i) => i < 70 || (i < 480 && (d.broken || d.mode === 'react' || (!d.kit && film.busy(d)))),
    hero(i) {
      if (done || i < 60 || !d.broken) return;
      done = g.player._tryExecution();
      if (!done && i > 200) throw Error('the execution was refused');
    },
  };
}

/** Half the height a body view shows and its middle over the floor (m). film.js's own are for sheets of a man's legs and a wyrm's
 *  paws; here all of him is in the picture, so the wyrm's are his: 31 m wide, his head never out of it, the end of his tail seldom. */
const FRAME = { human: [1.3, 1.08], machine: [4.4, 3.1], wyrm: [8.8, 6] };
/** Where the body camera looks this picture: his root, and past a slack his hips, the shear of the game camera taken out. */
function centre(kind, scale, mid) {
  const d = g.dragon, lean = leanOf(d), pt = V3.set(0, 0, 0);
  if (kind === 'wyrm') pt.copy(d.rig.pt.hips);
  else {
    const hip = d.rig?.pelvis ?? d.h?.J?.hips;
    if (hip) pt.setFromMatrixPosition(hip.matrixWorld);
    else pt.copy(d.position);
  }
  const x = pt.x + lean[0] * pt.y, z = pt.z + lean[1] * pt.y;
  const rx = d.position.x, rz = d.position.z, off = Math.hypot(x - rx, z - rz), slack = kind === 'human' ? 0.45 * scale : kind === 'machine' ? 1.2 : 0;
  const k = kind === 'wyrm' ? 1 : off > slack ? 1 - slack / off : 0;
  return { at: [rx + (x - rx) * k, mid + Math.max(0, pt.y - (kind === 'human' ? 1.3 * scale : kind === 'machine' ? mid * 1.5 : 5.2)), rz + (z - rz) * k], lean };
}
const V3 = new T.Vector3();

/**
 * The close-up in the game's own letters (the Motion Lab's `close`, scripts/motion/record.js `cameraFor`): he is drawn a second time in the
 * same moment, from his right, a little in front and a little above his hips. The camera and the lean it gives the two figures go back where they
 * were, and so does what a draw leaves for the next one (the size of their letters, the last flames, the grid's anchor), so the game's own
 * picture is the same with it and without. `view` is for the pointers: their points are his as the game's camera leans him. (The hero
 * beside the wyrm or the Hauler, whom it does not lean, has points of his own for this camera: `hero`.)
 */
const NEAR = { yaw: -1.2, lift: 0.28, room: { human: 1.15, machine: 1.05, wyrm: 1.4 }, soft: 3 };
/** The game's own camera carried round the place it follows (scripts/motion/record.js `orbitGameplay`): the same picture from the left, from the
 *  front and from the right, drawn the way the close one is. */
const ORBIT = { asciiLeft: -Math.PI / 2, asciiFront: Math.PI, asciiRight: Math.PI / 2 }, AGAIN = ['close', ...Object.keys(ORBIT)];
class Near {
  constructor() {
    this.busy = false;
    this.pt = new T.Vector3();
    this.fwd = new T.Vector3();
    this.up = new T.Vector3(0, 1, 0);
    this.q = new T.Quaternion();
    this.floor = null;
    this.flat = [new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1)].map((value) => ({ value }));
  }
  /** The letters a room keeps on its floor (the training room's lit grid): they turn to the camera like every spark, which from above looks
   *  painted and from down here stood them up as posts in front of his feet. They lie flat for this camera, and fainter. */
  floorLetters() {
    return (this.floor ??= (g.pipeline.fxParticleMaterials ?? []).filter((s) => {
      const n = s.count, w = s.data?.length / s.max;
      if (!(n > 200) || !(w > 8) || !s.uniforms?.uCamRight) return false;
      let low = 0;
      for (let i = 0; i < n; i++) if (s.data[i * w + 1] < 0.15 && s.data[i * w + 7] > 1e6) low++;
      return low > 0.6 * n;
    }));
  }
  /** Where it stands: [the eye, the point it looks at], from what the body cameras look at (`centre`). */
  eye(at, half, yaw, kind) {
    const r = (half * NEAR.room[kind]) / Math.tan(((g.camera.fov / 2) * Math.PI) / 180), a = yaw + NEAR.yaw, c = Math.cos(NEAR.lift);
    return [at[0] + r * c * Math.sin(a), Math.max(0.5, at[1] + r * Math.sin(NEAR.lift)), at[2] + r * c * Math.cos(a), ...at].map((x) => round(x, 1e5));
  }
  /** The game's camera as it stands now, carried round by `turn`: [its place, its quaternion]. */
  orbit(turn) {
    const cam = g.camera, about = g.cameraRig.focus, q = this.q.setFromAxisAngle(this.up, turn);
    return [...this.pt.copy(cam.position).sub(about).applyQuaternion(q).add(about).toArray(), ...q.multiply(cam.quaternion).toArray()].map((x) => round(x, 1e7));
  }
  /** Run `f(view)` with the game's camera at `eye` (of `eye` or of `orbit`); `draw`: with the picture drawn from there. */
  from(eye, draw, f) {
    const close = eye.length === 6;
    const cam = g.camera, pl = g.pipeline, U = g.U, A = pl.asciiMat.uniforms, fire = pl.fire, { pt, fwd } = this;
    const two = [g.player, g.dragon].filter((a) => a.lean && a._updateLean), was = [g.dragon, g.player].map(leanOf);
    const undo = [];
    const hold = (o, ...ks) => { for (const k of ks) if (o && k in o) { const v = o[k]; undo.push(() => { o[k] = v; }); } };
    const still = (v) => { if (v?.clone) { const c = v.clone(); undo.push(() => v.copy(c)); } };
    still(cam.position);
    still(cam.quaternion);
    for (const k of ['uCamPos', 'uFocus', 'uCamRight', 'uCamUp', 'uBladeUp', 'uPlayerScreen', 'uBossScreen']) still(U[k]?.value);
    for (const a of two) { const L = { ...a.lean }; undo.push(() => { Object.assign(a.lean, L); a.object3d.updateMatrixWorld(true); }); }
    hold(pl, 'seenRoot', 'seenHold', '_bossBase', '_bossOn');
    for (const k of ['bossCell', 'selfCell']) still(pl[k]);
    for (const k of ['tSelfArt', 'uSelfPx', 'uHeroCell', 'tHeroArt']) hold(A[k], 'value');
    hold(A.uHeroPx?.value, 'x');
    still(A.uWyrmAnchor?.value);
    hold(fire, '_warm', '_stale', 'active');
    hold(fire?.mesh, 'visible');
    for (const { uniforms: u } of close ? this.floorLetters() : []) {
      hold(u, 'uCamRight', 'uCamUp');
      hold(u.uSoft, 'value');
      [u.uCamRight, u.uCamUp] = this.flat;
      u.uSoft.value *= NEAR.soft;
    }
    this.busy = true;
    try {
      cam.position.set(eye[0], eye[1], eye[2]);
      if (close) cam.lookAt(eye[3], eye[4], eye[5]);
      else cam.quaternion.fromArray(eye, 3);
      cam.updateMatrixWorld();
      for (const a of two) { a._updateLean(); a.object3d.updateMatrixWorld(true); }
      if (draw) {
        U.uCamPos.value.copy(cam.position);
        if (close) U.uFocus.value.set(eye[3], eye[4], eye[5]);
        U.uCamRight.value.setFromMatrixColumn(cam.matrixWorld, 0).normalize();
        U.uCamUp.value.setFromMatrixColumn(cam.matrixWorld, 1).normalize();
        U.uBladeUp.value.set(0, 1, 0).lerp(U.uCamUp.value, 0.55).normalize();
        cam.getWorldDirection(fwd);
        const screen = (a, u, h) => {
          pt.copy(a.position);
          pt.y += h;
          const z = pt.dot(fwd) - cam.position.dot(fwd);
          pt.project(cam);
          u.set(0.5 * pt.x + 0.5, 0.5 * pt.y + 0.5, z, h ? 0 : 1);
        };
        screen(g.player, U.uPlayerScreen.value, 1);
        screen(g.dragon, U.uBossScreen.value, 0);
        // (nobody is seen through what covers him here, and flames that go out after this picture are still in it)
        pl.seenRoot = null;
        if (fire?.active) fire._warm = Math.max(1, fire._warm);
        pl.render();
      }
      // (a point the game's camera leans, stood up again and leaned for this one)
      const [his, hers] = [g.dragon, g.player].map((a, i) => leanOf(a).map((v, k) => was[i][k] - v));
      const m = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), e = m.elements;
      for (let i = 0; i < 4; i++) e[4 + i] += his[0] * e[i] + his[1] * e[8 + i];
      f(m.toArray().map((v) => round(v, 1e7)), hers.map((v, k) => v - his[k]));
    } finally {
      this.busy = false;
      for (const u of undo.reverse()) u();
      cam.updateMatrixWorld();
    }
  }
}
const near = new Near();
/** The hero's row with his points set over by `by` a metre of height, for a camera that leans him otherwise than the row says. */
function over(row, by) {
  if (Math.abs(by[0]) + Math.abs(by[1]) < 1e-6) return null;
  const points = Object.fromEntries(Object.entries(row.points).map(([k, p]) => [k, p && [round(p[0] + by[0] * p[1]), p[1], round(p[2] + by[1] * p[1])]]));
  const m = row.rootInverse?.slice();
  if (m) for (let i = 0; i < 4; i++) m[4 + i] = round(m[4 + i] - by[0] * m[i] - by[1] * m[8 + i], 1e7);
  return { ...row, points, ...(m ? { rootInverse: m } : null) };
}

/**
 * Play and record one take. o: { id, kind: 'move' | 'state' | 'react' | 'seq', name, phase, arena (it uses a piece of the set),
 * draw (which of the blows it draws by chance: draws.js), dist, ang, every (steps a picture), lead (steps before it), tail, secs,
 * views (the PREVIOUS take's cameras: { angle: [16 numbers a picture], eyes: { angle: [where that camera stood] } }), pictures: false for the table alone, out }.
 * Returns the table; the pictures are posted.
 */
export async function record(o) {
  const t0 = performance.now(), d = g.dragon, K = d.kit, kind = bodyOf(d)?.kind, scale = d.drawScale ?? 1;
  fresh();
  const D = o.kind === 'seq' ? sequence(o.name) : o.kind === 'react' ? reaction(o.name) : film.drive({ kind: o.kind, name: o.name, phase: o.phase });
  if (!D) throw Error('no sequence ' + o.name);
  const set = o.kind === 'move' ? SET[o.name] : null; // (scripts/bosses/stage/<level>.js: { dist, before })
  const mv = K?.MOVES?.[o.name], band = mv?.band ?? [0, 4], top = (v, a, b) => Math.min(b, Math.max(a, v));
  const dist = o.dist ?? set?.dist ?? D.dist ?? (K ? top((band[0] + Math.min(band[1], 8)) / 2, 2, 6) : kind === 'machine' ? 7 : 9);
  if (o.phase) film.setPhase(o.phase);
  dress();
  film.home(dist, o.ang ?? 0);
  const place = o.arena && o.kind === 'move' && !set?.before ? placeFor(o.name, dist) : null;
  if (place?.some(Boolean)) settle(place, dist, o.ang ?? 0);
  D.before?.();
  if (set?.before) set.before({ g, d, tick: film.tick, stand: film.stand, phase: o.phase });
  else if (o.kind === 'move') BEFORE[o.name]?.(d);
  // (what a set-up of its own puts there is for the move's first step, so such a take has no steps before it)
  const every = o.every ?? 2, lead = set?.before ? 0 : Math.ceil((o.lead ?? 12) / every) * every, tail = o.tail ?? D.tail ?? 24;
  const [half, mid] = FRAME[kind].map((m) => (kind === 'human' ? m * scale : m));
  const aspect = size.body[0] / size.body[1], yaw0 = d.yaw, angles = Object.keys(BODY);
  const reel = Object.fromEntries(['ascii', ...AGAIN].map((a) => [a, new Reel(size.ascii, size.type, size.quality.ascii)]));
  for (const a of angles) reel[a] = new Reel(size.body, size.type, size.quality.body);
  const frames = [], views = Object.fromEntries([...AGAIN, ...angles].map((a) => [a, []])), took = { sim: 0, body: 0, ascii: 0, again: 0 }, shot = o.pictures !== false;
  const [eyes, heroes] = [0, 0].map(() => Object.fromEntries(AGAIN.map((a) => [a, []]))), lean = {};
  const boss = performer(d, kind), hero = performer(g.player, 'human'), watch = watchFight(d), M = new T.Matrix4();
  const profiles = { player: profileFor(g.player), boss: profileFor(d) };
  let want = false, row = null, err = null, steps = 0, beats = null, unseen = 0;
  film.wire(() => {
    if (!want || near.busy) return;
    try {
      const i = frames.length, t0 = performance.now();
      if (shot) reel.ascii.shoot(g.renderer.domElement);
      const t = performance.now();
      took.ascii += t - t0;
      if (!V.collect()) unseen++; // (gone for a moment: a step through the void, the end of his death)
      const c = o.views ? null : centre(kind, scale, mid);
      for (const a of angles) {
        const v = o.views ? o.views[a]?.[i] : viewFor({ center: c.at, yaw: yaw0 + BODY[a], half, aspect, lean: c.lean }).map((x) => round(x, 1e7));
        if (!v) throw Error('PREVIOUS has no picture ' + i);
        views[a].push(v);
        if (shot) reel[a].shoot(V.draw(v));
      }
      row = {
        frame: i, time: g.time, steps, view: M.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse).toArray().map((x) => round(x, 1e7)),
        player: lighten(hero(every * DT)), boss: lighten(boss(every * DT, V.soles)), combat: null,
      };
      const t1 = performance.now();
      took.body += t1 - t;
      for (const a of AGAIN) {
        const eye = o.views ? o.views.eyes?.[a]?.[i] : a === 'close' ? near.eye(c.at, half, yaw0, kind) : near.orbit(ORBIT[a]);
        if (!eye) throw Error(`PREVIOUS has no picture ${i} of ${a}`);
        near.from(eye, shot, (v, by) => {
          if (shot) reel[a].shoot(g.renderer.domElement);
          eyes[a].push(eye);
          views[a].push(o.views ? o.views[a][i] : v);
          lean[a] = by;
        });
      }
      took.again += performance.now() - t1;
    } catch (e) {
      err ??= e;
    }
  });
  /** One step of the fight; every `every`-th is a picture. */
  const step = (n) => {
    want = (((n + lead) % every) + every) % every === 0;
    film.light(want && shot);
    row = null;
    const t = performance.now(), seen = () => took.body + took.ascii + took.again, b = seen();
    film.tick();
    steps += g.simSteps ?? 1;
    took.sim += performance.now() - t - (seen() - b);
    if (err) throw err;
    if (!want) return;
    if (!row) throw Error('the picture was not drawn');
    row.steps = steps;
    // (where the fight has them, read on the body it is played on, see `between`: his guard asks how high he is)
    row.combat = combat();
    for (const who of ['player', 'boss']) row[who].phase = actionPhase(who === 'boss' ? d : g.player, g);
    row.events = watch.drain();
    steps = 0;
    frames.push(row);
    for (const a of AGAIN) heroes[a].push(over(row.player, lean[a]));
  };
  let n = -lead, ok = true, last = 0, shown = null, cut = o.cut ? 1 : 0;
  try {
    for (; n < 0; n++) {
      g.player.debug.heal?.();
      step(n);
    }
    ok = started(D, o.draw);
    if (!ok) throw Error('refused');
    if (o.draw != null) shown = drawn(d.brain.act);
    const max = (o.secs ?? 16) * 60;
    for (n = 0; n < max; n++) {
      D.hero(n);
      // (his stance is open: the hero's light cut, once, as the attack button gives it)
      if (cut === 1 && d.brain.catching()) cut = g.player._buffer('light') ?? 2;
      D.each?.(n);
      g.player.debug.heal?.();
      step(n);
      beats ??= film.beatsOf(d);
      last = n;
      if (n % 16 === 15) await breathe();
      if (!D.alive(n)) break;
    }
    for (let i = 0; i < tail; i++) {
      n++;
      D.after?.(n);
      g.player.debug.heal?.();
      step(n);
    }
  } finally {
    film.wire(null);
    film.light(false);
    watch.dispose();
    d.debug.setAI(false);
  }
  if (unseen === frames.length) throw Error('nothing of him is drawn in any picture');
  if (o.cut && !beats?.some((b) => !b.feint && b.impact <= Math.max(...frames.map((f) => f.combat?.boss?.[4] ?? 0)))) throw Error('the cut did not reach his stance');
  const t2 = performance.now(), sizes = {};
  if (shot) {
    for (const a in reel) {
      const r = await reel[a].close();
      sizes[a] = r.sizes;
      await fetch(`/__moves/save?f=${encodeURIComponent(`${o.out}-${a}.bin`)}`, { method: 'POST', body: r.blob });
    }
  }
  const out = {
    fps: 60 / every, seed: SEED, profiles, frames, views, eyes, ...(AGAIN.some((a) => heroes[a].some(Boolean)) ? { heroes } : null), sizes, surface: kind === 'human' ? 'skin' : kind === 'machine' ? 'hauler' : 'wyrm',
    stage: { kind: o.kind, name: o.name, phase: d.phase, from: o.phase ?? 1, every, lead, end: last, dist: round(dist, 100), ...(place ? { place } : null), ...(unseen ? { unseen } : null), ...(shown ? { drawn: shown } : null), beats: beats?.map((b) => ({ ...b, start: round(b.start), impact: round(b.impact), end: round(b.end) })) ?? null },
  };
  await fetch(`/__moves/save?f=${encodeURIComponent(o.out + '.json')}`, { method: 'POST', body: JSON.stringify(out) });
  return { frames: frames.length, bytes: Object.values(sizes).flat().reduce((a, b) => a + b, 0), ms: Math.round(performance.now() - t0), took: { ...Object.fromEntries(Object.entries(took).map(([k, v]) => [k, Math.round(v)])), save: Math.round(performance.now() - t2) }, dist };
}
