// ADR-astra-cast. Capture helpers for the source page or an unmodified reference game.
// No game imports. Use a fresh page, seeded before game startup, per take.
// Frame zero starts after prepare(). Trigger the move at frame 7 in a 60 Hz capture.
export const takes = [
  ['ash', 'crane', 1, 2.5, 206, 'Shen Hui', 'Crane Spins', 'elbowR'],
  ['cinderwood', 'breath', 1, 9, 276, 'Cinder Wyrm', 'Fire breath', 'elbowL'],
  ['starless', 'redEclipse', 4, 2.5, 260, 'Varr Nihil', 'Crimson Eclipse', 'elbowL'],
  ['ring', 'skyHammer', 2, 3, 226, 'Tian Lei', 'Sky Hammer', 'pelvis'],
  ['fox', 'relay', 2, 3, 231, 'Wen Yao', 'Hand to Hand', 'kneeR'],
  ['grove', 'oneBreath', 1, 4, 220, 'Lu Wusheng', 'One Breath', 'elbowR'],
  ['code', 'ironRain', 2, 6, 234, 'Xin Yi', 'Iron Rain', 'kneeL'],
  ['city', 'flyBy2', 2, 7, 265, 'Halcyon', 'Fly-By', 'elbowL'],
  ['veil', 'kneeShove', 1, 2.5, 175, 'Bai Wuji', 'Knee and Shove', 'elbowL'],
  ['foundry', 'trueFrame', 3, 4, 262, 'Anselm', 'True Frame', 'elbowL'],
  ['interchange', 'charge', 1, 13, 238, 'The Hauler', 'Highway', 'kneeR'],
].map(([level, name, phase, dist, frames, actor, label, point]) => ({ level, name, phase, dist, frames, actor, label, point }));

// These moves need their own set. A plain training floor has no destructibles.
const terrain = new Set([
  'pillarFall', 'lanternKick', 'bellToll', 'swallowReturn', 'flagKick', 'flagVolley', 'flagFan',
  'hurl', 'tailBat', 'fireBrand', 'voidHurl', 'glassRain', 'crownFall', 'plateRupture', 'plateHalo',
  'tileKick', 'ringBreaker', 'stoneStorm', 'unwriting', 'curbside', 'throughTower', 'fallingSky',
  'monument', 'curbPull', 'bringDown', 'theOrbit', 'roadItself', 'overhead', 'castOff',
  'offertory', 'crucible', 'relic', 'prostration', 'diesIrae',
]);

export function needsSet(take) {
  return terrain.has(take.name);
}

// The hero has to be near the appropriate landmark, or the actor can
// refuse the trigger. Reuse the encounters from the level integration tests.
export function positionFor(game, take) {
  const { dragon: d, player: p, world } = game;
  const band = d.kit?.MOVES[take.name]?.band ?? [0, 4];
  const dist = take.dist ?? (d.h ? 13 : d.model ? 9 : Math.min(8, Math.max(1.6, (band[0] + Math.min(band[1], 8)) / 2)));
  function place(x, z, bx, bz) {
    d.position.set(bx, 0, bz);
    d.yaw = Math.atan2(x - bx, z - bz);
    p.debug.teleport(x, z);
    p.yaw = d.yaw === 0 ? Math.PI : d.yaw - Math.PI;
  }
  if (d.h) d.h.show(0, -dist / 2, 0);
  switch (take.name) {
    case 'crownFall': place(8.6, 4.4, 2, -2); break;
    case 'offertory': place(0, 6, 0, -6); break;
    case 'crucible': {
      const l = world.forest.foundry.ladles[1];
      place(l.x - 1.2, l.z, 0, -2);
      break;
    }
    case 'prostration': place(5.5, -2, 0, -6); break;
    case 'castOff': case 'overhead': place(0, 6, 0, -2); break;
    case 'hurl': case 'fireBrand': place(0, 18, 0, 0); break;
    case 'tailBat': {
      const b = world.destructibles.list.find(o => o.kind === 'boulder' && Math.hypot(o.x, o.z) > 12 && Math.hypot(o.x, o.z) < 30);
      if (!b) throw Error('Missing the boulder for Tail Bat');
      const k = 1 - 10 / Math.hypot(b.x, b.z);
      place(-3, 4, b.x * k, b.z * k);
      break;
    }
    default: place(0, dist / 2, 0, -dist / 2);
  }
  game.cameraRig.snap(p.position);
  game.astraCast?.reset();
}

export function prepare(game, take, tick = window.__tick) {
  const { dragon: d, player: p, input, flow } = game;
  if (game.level?.id !== take.level) throw Error('Expected level ' + take.level);
  if (flow.state !== 'boss') flow.debug.toState('boss');
  input.releaseVirtual?.();
  if (game.gamepad) game.gamepad.update = () => game.mouseGround.set(d.position.x, 0, d.position.z);
  d.debug.setAI(false);
  p.debug.god = true;
  const step = () => {
    game.mouseGround.set(d.position.x, 0, d.position.z);
    tick(1 / 60, 1, true);
  };
  for (let i = 0; i < 12; i++) step();
  for (let i = 0; d.phase < take.phase && i < 4; i++) {
    const next = d.phase + 1;
    if (d.debug.setForm) d.debug.setForm(take.phase);
    else d.debug['phase' + next]();
    for (let j = 0; j < 1000; j++) {
      step();
      if (d.phase >= next && !(d.brain?.act || d.brain?.action)) break;
    }
  }
  if (d.phase !== take.phase) throw Error('Could not set phase ' + take.phase);
  if (take.name === 'overhead' || take.name === 'castOff') {
    d.debug.tidy();
    for (let j = 0; j < 250 && game.world.forest.scenes?.morphing; j++) step();
  }
  positionFor(game, take);
  for (let i = 0; i < 50; i++) step();
}

export function trigger(game, take) {
  const d = game.dragon;
  if (!d.debug.trigger(take.name)) throw Error('Move refused ' + take.name);
  const a = d.brain?.act ?? d.brain?.action ?? d.move;
  return {
    name: a?.name ?? take.name,
    end: a?.end ?? null,
    beats: a?.beats?.map(b => ({
      start: b.start, flash: b.flash, impact: b.impact, end: b.end, feint: !!b.feint,
      part: b.def?.part ?? (d.T?.weapon === 'sword' ? 'sword' : null), tell: b.def?.tell,
    })) ?? [],
  };
}

// Drawn world coordinates from the actual bones, in metres. Sample inside
// game.astraCast.onPose while the renderer owns the pose, never after __tick.
export function points(game) {
  const d = game.dragon, r = d.rig;
  const data = {}, v = new game.THREE.Vector3();
  const at = (key, o, y = 0, z = 0) => { if (o?.matrixWorld) data[key] = v.set(0, y, z).applyMatrix4(o.matrixWorld).toArray(); };
  if (r?.arms) {
    at('pelvis', r.pelvis);
    at('spine', r.spine);
    at('chest', r.chest, 0.12);
    at('head', r.head, 0.13);
    for (const s of ['L', 'R']) {
      const a = r.arms[s], l = r.legs[s];
      at('shoulder' + s, a.upper);
      at('elbow' + s, a.fore);
      at('wrist' + s, a.fore, -0.24);
      at('palm' + s, a.fore, -0.27);
      at('hip' + s, l.thigh);
      at('knee' + s, l.shin);
      at('ankle' + s, l.foot);
      at('sole' + s, l.foot, -0.07);
    }
    if (d.sheathParts?.off?.visible) at('sheath', d.sheathParts.off);
    if (d.blades?.off?.visible) at('offGrip', d.blades.off);
    const guns = r.root.userData?.dress?.guns;
    if (guns) for (const [key, mesh] of [['muzzleR', guns[1]], ['muzzleL', guns[3]]]) {
      if (!mesh?.visible || !mesh.geometry?.attributes?.position) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      data[key] = mesh.geometry.boundingBox.getCenter(v).applyMatrix4(mesh.matrixWorld).toArray();
    }
    if (d.T.weapon === 'sword') {
      at('grip', r.sword);
      at('tip', r.sword, 0, d.kit.blade.tip);
    }
  } else if (d.h) {
    const { tripo: t, J } = d.h;
    const part = (name, fallback) => t?.shown ? t.bones[t.index[name]] : J[fallback];
    at('pelvis', part('Hips', 'hips'));
    at('chest', part('Spine2', 'waist'));
    at('head', part('Head', 'neck'));
    for (const s of ['L', 'R']) {
      const side = s === 'L' ? 'Left' : 'Right';
      at('shoulder' + s, part(side + 'Arm', 'sh' + s));
      at('elbow' + s, part(side + 'ForeArm', 'el' + s));
      at('palm' + s, part(side + 'Hand', 'fist' + s));
      at('hip' + s, part(side + 'UpLeg', 'hip' + s));
      at('knee' + s, part(side + 'Leg', 'kn' + s));
      at('ankle' + s, part(side + 'Foot', 'an' + s));
      if (!t?.shown) {
        for (const [label, id] of [['wheelFront', 'wf'], ['wheelMid', 'w1'], ['wheelRear', 'w2']]) {
          const wheel = J[id + s];
          if (wheel.scale.y > 0.7) at(label + s, wheel);
        }
      }
    }
  } else if (d.model) {
    const m = d.model, bones = {};
    if (d.glb?.ready) d.glb.holder.traverse(o => { if (o.isBone) bones[o.name.replace(/^tripo(:{2})?/, '')] = o; });
    at('pelvis', bones.Spine_0 ?? m.hips);
    at('chest', bones.Spine_2 ?? m.chest);
    at('spine', bones.Spine_1 ?? m.torso);
    at('head', bones.bone_5 ?? m.head);
    at('neck', bones.bone_4 ?? m.neckBase);
    at('mouth', m.mouth);
    at('tail', bones.wyrmTail_4 ?? m.tail[4]);
    for (const s of ['L', 'R']) {
      const side = s === 'L' ? 1 : -1, sign = s === 'L' ? 'Left' : 'Right';
      const arm = m.arms.find(a => a.side === side), leg = m.legs.find(a => a.side === side);
      const hand = '0_' + sign + '_Limb_', foot = '1_' + sign + '_Limb_';
      at('shoulder' + s, bones[hand + 1] ?? arm.humerus);
      at('elbow' + s, bones[hand + 2] ?? arm.forearm);
      at('wrist' + s, bones[hand + 3] ?? arm.hand);
      at('palm' + s, arm.paw);
      at('hip' + s, bones[foot + 1] ?? leg.thigh);
      at('knee' + s, bones[foot + 2] ?? leg.shin);
      at('ankle' + s, bones[foot + 3] ?? leg.meta);
      at('sole' + s, bones[foot + 4] ?? leg.toe);
    }
  }
  return data;
}
