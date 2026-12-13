// Read after the draw pose has updated matrixWorld. Never re-pose, advance time,
// unlean the actor, or retain references to its mutable vectors in a take.
// Shared buildHero dimensions (heroDims.js) and HeroAnimator channels (anim.js).
const DIM = { upperArm: 0.28, foreArm: 0.27, thigh: 0.43, shin: 0.42, ankle: 0.07,
  shoulderSpan: 0.356, hipSpan: 0.21 };
const DRAWN_TIP = 0.93; // heroDims.drawnTip with the review loadout (knight size e)
export const TWO_HAND = 45;
const OFF_AT = 52;
const SIDES = ['L', 'R'];
const BONES = [
  ['shoulder', 'elbow', 'upperArm'], ['elbow', 'palm', 'foreArm'],
  ['hip', 'knee', 'thigh'], ['knee', 'ankle', 'shin'],
];
const xyz = (x, y, z) => [x, y, z].every(Number.isFinite) ? [x, y, z] : null;
const vector = v => v ? xyz(v.x, v.y, v.z) : null;
const delta = (a, b) => a.map((v, i) => v - b[i]);
const length = a => Math.hypot(...a);
const planar = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const middle = (a, b) => a && b ? a.map((x, i) => (x + b[i]) / 2) : null;

// Column-major affine matrices. Include the camera-facing shear in displayed points.
function at(node, y = 0, z = 0) {
  const e = node?.matrixWorld?.elements;
  if (!e) return null;
  const c = i => e[i + 12] + e[i + 4] * y + e[i + 8] * z;
  return xyz(c(0), c(1), c(2));
}

function garments(rig) {
  const nodes = {};
  for (const [prefix, chains] of [['coat', rig?.coat], ['streamer', rig?.streamers]]) {
    chains?.forEach?.((c, i) => {
      if (c.anchor) nodes[prefix + i + 'Anchor'] = c.anchor;
      c.segs?.forEach((seg, j) => { nodes[prefix + i + 'Joint' + j] = seg; });
    });
  }
  return nodes;
}

function familyOf(a) {
  if (a?.kind === 'machine' || a?.h?.J) return 'machine';
  if (a?.model?.legs && a.model.tail || (a?.rig?.neck && a.rig.tail)) return 'dragon';
  if (a?.rig?.arms && a.rig.legs) return 'humanoid';
  return 'unsupported';
}

function hasBlade(a) {
  // Every buildHero has a sword transform, including bare-hand rigs.
  return !!a.rig.sword && (!a.kit || (typeof a._part !== 'string' && !!a.kit.blade));
}

function offGrip(a, palm) {
  const pose = a.anim?.cur;
  if (!palm || !(pose?.[TWO_HAND] >= 0.95)) return null;
  const hand = a.rig.offHand;
  if (hand?.gripReach) {
    // For a fitted glove the intended wrist lies off the centreline.
    // The animator records solved minus target with draw scale and shear off.
    const miss = hand.gripMiss;
    if (!miss) return null;
    const l = a.lean, k = l?.on ? l.k * miss.y : 0, scale = a.drawScale ?? 1;
    return xyz(palm[0] - (miss.x + k * (l?.dx ?? 0)) * scale,
      palm[1] - miss.y * scale, palm[2] - (miss.z + k * (l?.dz ?? 0)) * scale);
  }
  return at(a.rig.sword, 0, (pose[OFF_AT] ?? 0) - (hand?.gripAt ?? 0.08));
}

function landmarks(a, family) {
  const r = a?.rig, human = family === 'humanoid';
  const p = { root: at(r?.root ?? a?.object3d) };
  for (const key of ['pelvis', 'spine', 'chest', 'head']) p[key] = human ? at(r[key]) : null;
  for (const s of SIDES) {
    const arm = human && r.arms[s], leg = human && r.legs[s];
    p['shoulder' + s] = at(arm?.upper);
    p['elbow' + s] = at(arm?.fore);
    p['palm' + s] = at(arm?.fore, -DIM.foreArm); // solved endpoint, independent of the grip
    p['hip' + s] = at(leg?.thigh);
    p['knee' + s] = at(leg?.shin);
    p['ankle' + s] = at(leg?.foot);
    p['sole' + s] = at(leg?.foot, -DIM.ankle); // flat-foot reference, not the mesh minimum
  }
  const blade = human && hasBlade(a);
  p.grip = blade ? at(r.sword) : null;
  p.offGrip = blade ? offGrip(a, p.palmL) : null;
  p.tip = !blade ? null : !a.kit ? at(r.blade ?? r.sword, 0, DRAWN_TIP)
    : a._tipOk ? vector(a._tip) : null;
  if (human) for (const [key, node] of Object.entries(garments(r))) p[key] = at(node);
  return p;
}

// Joint offsets are local to a shared parent. Read them before camera
// projection so fitted models can have their own shoulder and hip widths.
function neutralLengths(rig, scale) {
  const span = (l, r, base) => (r?.position && l?.position?.distanceTo?.(r.position)) || base;
  const dims = { ...DIM,
    shoulderSpan: span(rig.arms.L?.upper, rig.arms.R?.upper, DIM.shoulderSpan),
    hipSpan: span(rig.legs.L?.thigh, rig.legs.R?.thigh, DIM.hipSpan),
  };
  return Object.fromEntries(Object.entries(dims).map(([k, v]) => [k, v * scale]));
}

// Lengths and offsets in metres at neutral draw scale.
export function profileFor(actor) {
  const family = familyOf(actor), human = family === 'humanoid';
  const scale = actor?.drawScale ?? 1;
  const p = landmarks(actor, family);
  const id = actor?.kit?.id ?? (human ? 'gcd' : family);
  return {
    id, family, scale, controls: Object.keys(p).filter(k => p[k] || (p.grip && (k === 'offGrip' || k === 'tip'))),
    lengths: human ? neutralLengths(actor.rig, scale) : null,
    grip: p.grip ? { primary: 'R', secondary: 'L', offsetZ: -(actor.rig.offHand?.gripAt ?? 0.08) * scale || 0,
      tipZ: (actor.kit?.blade?.tip ?? DRAWN_TIP) * scale } : null,
    limits: human ? { elbowMinDeg: 40, kneeMinDeg: 32,
      gripMaxDeg: actor.anim?.gripMax > 0 ? actor.anim.gripMax * 180 / Math.PI : null } : null,
  };
}

function contact(kind, point, label) {
  return { kind, point, label };
}

function casting(a, p, beat, act) {
  const d = beat.def;
  // DuelFx advances each live crescent linearly. Undo its age to recover
  // the emitted origin even if the owner has already stepped away. y=0.7
  // is the hit-event plane. Never invent a release for a fizzled wave.
  if (d.release && !beat.cut) {
    const waves = a.fx?.crescents?.filter(c => c.alive && c.attack === act.name &&
      act.t >= beat.impact && Math.abs(act.t - beat.impact - c.age) < 0.06) ?? [];
    if (waves.length) {
      const c = waves[Math.floor(waves.length / 2)];
      const travel = c.age * (c.speed ?? a.T?.crescent?.speed);
      return contact('cast', xyz(c.x - c.dx * travel, 0.7, c.z - c.dz * travel), 'Wave origin');
    }
  }
  const part = d.part;
  const point = d.cast?.kind === 'lantern' ? p.ankleR :
    part === 'hand' ? vector(a._hand) :
    part === 'palms' ? middle(p.palmL, p.palmR) :
    part === 'feet' ? middle(p.soleL, p.soleR) :
    part === 'eyes' && a.glare?.eyePoint && a.position?.clone ? vector(a.glare.eyePoint(a.position.clone())) :
    /^(palm|fist)[LR]$/.test(part) ? p['palm' + part.at(-1)] : null;
  return contact('cast', point, point ? 'Cast · ' + (part ?? 'right ankle') : 'Cast · no origin sampled');
}

function resolveContact(a, p, family) {
  const none = contact('none', null, 'No strike');
  if (family !== 'humanoid') return none;
  if (!a.kit) return ['attack', 'heavy', 'plunge', 'flurry'].includes(a.state)
    ? contact('edge', p.tip, 'Drawn tip') : none;
  const act = a.brain?.act;
  const beat = act?.beats?.find(b => b.start <= act.t && act.t < b.end);
  if (!beat || beat.feint) return none;
  const d = beat.def;
  if (d.cast || (d.release && !beat.cut) || d.projectile || d.bolt || d.sustain || d.selfHit ||
      d.pull || d.grip || ['eyes', 'hand'].includes(d.part)) return casting(a, p, beat, act);
  if (!d.zone && !d.fsForm) return none;
  if (d.part === 'palms') return contact('palms', middle(p.palmL, p.palmR), 'Between palms');
  if (d.part === 'hilt') return contact('hilt', vector(a._mouth ?? a._hilt), a._mouth ? 'Scabbard mouth' : 'Hilt');
  // Use the same striking end as contact.js, including kicks, left-hand
  // strikes and staff reversals. Keep the engine's scratch caches private.
  if (a.strikeSeg && a._tipOk && a.position?.clone) {
    const reader = Object.create(a);
    reader._sgLeg = reader._sgBack = null;
    const end = a.position.clone();
    const kind = reader.strikeSeg(beat, a.position.clone(), end);
    const part = typeof a._part === 'string' ? a._part : d.part;
    if (kind !== 'edge' || !/foot|feet|knee|calf|shin|fist|palm|shoulder/i.test(part)) {
      return contact(kind, vector(end), kind === 'edge' ? 'Drawn tip' : part ?? kind);
    }
  }
  if (d.part && d.part !== 'tip') return contact(d.part, null, d.part + ' unavailable');
  return p.tip ? contact('edge', p.tip, 'Drawn tip') : none;
}

function angle(a, b) {
  const den = length(a) * length(b);
  if (den < 1e-10) return null;
  const dot = a.reduce((sum, v, i) => sum + v * b[i], 0);
  return Math.acos(Math.min(1, Math.max(-1, dot / den))) * 180 / Math.PI;
}

export function sampleRig(actor, previousSample = null, dt = 1 / 60) {
  const family = familyOf(actor);
  const points = landmarks(actor, family);
  const metrics = { plantL: false, plantR: false, driftL: 0, driftR: 0,
    gripGap: null, stretch: null, peakTurn: null };
  const issues = [];
  const result = { points, contact: resolveContact(actor, points, family), metrics, issues };
  if (family !== 'humanoid') return result;
  const scale = actor.drawScale ?? 1;
  const prev = dt > 0 && Number.isFinite(dt) ? previousSample : null;
  const flag = (label, point, value, unit) => issues.push({ label, point, value, unit });
  // Undo the drawing shear only for segment lengths. A change of camera
  // must not count as bone stretch. Direction rates use drawn endpoints.
  const inv = actor.rig.root?.matrixWorld?.clone?.().invert().elements;
  let longest = null, fastest = null;
  for (const s of SIDES) {
    const foot = 'ankle' + s, ankle = points[foot], key = 'plant' + s;
    // Ground candidate on the level floor. Drift is per sample, no integration
    // across a lifted foot, missing frame, or scrubbing discontinuity.
    metrics[key] = !!ankle && Math.abs(ankle[1] - DIM.ankle * scale) <= 0.015 * scale;
    if (metrics[key] && prev?.metrics?.[key] && prev.points?.[foot]) {
      const drift = metrics['drift' + s] = planar(ankle, prev.points[foot]);
      if (drift / dt > 0.6 * scale) flag('Low ankle travel', foot, drift, 'm');
    }
    for (const [from, to, segment] of BONES) {
      const a = from + s, b = to + s;
      if (!points[a] || !points[b]) continue;
      const axis = delta(points[b], points[a]);
      const local = inv ? [0, 1, 2].map(i => inv[i] * axis[0] + inv[i + 4] * axis[1] + inv[i + 8] * axis[2])
        : axis.map(v => v / scale);
      const ratio = length(local) / DIM[segment];
      if (Number.isFinite(ratio) && ratio > (metrics.stretch ?? -1)) {
        metrics.stretch = ratio;
        longest = b;
      }
      if (!prev?.points?.[a] || !prev.points[b]) continue;
      const turn = angle(axis, delta(prev.points[b], prev.points[a]));
      if (turn != null && turn / dt > (metrics.peakTurn ?? -1)) {
        metrics.peakTurn = turn / dt;
        fastest = b;
      }
    }
  }
  if (points.grip && actor.anim?.cur?.[TWO_HAND] >= 0.95 && Number.isFinite(actor.anim.gripGap)) {
    metrics.gripGap = actor.anim.gripGap * scale;
    if (metrics.gripGap > 0.035 * scale) flag('Secondary grip gap', 'palmL', metrics.gripGap, 'm');
  }
  if (metrics.stretch > 1.03) flag('Segment stretch', longest, metrics.stretch, '×');
  if (metrics.peakTurn > 1800) flag('Fast limb turn', fastest, metrics.peakTurn, '°/s');
  return result;
}
