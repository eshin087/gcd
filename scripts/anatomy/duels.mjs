// The ordinary staging matches moveRecord.mjs (60 Hz, 6 preframes, 24 after).
// Include hidden continuations and special fixtures used by the boss suites.
const DT = 1 / 60;
const spots = {
  crownFall: [8.6, 4.4, 2, -2],
  offertory: [0, 6, 0, -6],
  prostration: [5.5, -2, 0, -6]
};
export function duelTakes(d, phases = false) {
  const list = [];
  for (const [name, m] of Object.entries(d.kit.MOVES)) {
    const phase = Math.max(1, m.phase ?? 1);
    const start = m.transition ? Math.max(1, phase - 1) : phase;
    const weight = m.weight;
    const cap = phases && !m.transition ? d.kit.maxPhase ?? d.T.phaseAt?.length ?? 3 : start;
    for (let form = start; form <= cap; form++) {
      if (form !== start && !m.counter && !m.manual && !((Array.isArray(weight) ? weight[form - 1] : weight) > 0)) continue;
      list.push({ name, form, kind: 'move', hidden: !!m.hidden, transition: !!m.transition });
    }
  }
  for (const name of Object.keys(d.kit.CLIP))
    list.push({ name, form: 1, kind: 'clip' });
  for (const name of ['still', 'footwork', 'stagger', 'postureBreak', 'kill'])
    list.push({ name, form: 1, kind: 'state' });
  return list;
}

export function playDuel(H, id, { name, form, kind }, sample, real = false) {
  if (spots[name] || name === 'crucible') real = true;
  const G = H.build(id, { real });
  const { game } = G, p = game.player, d = game.dragon;
  const def = kind === 'move' ? d.kit.MOVES[name] : null;
  const band = def?.band ?? [0, 4];
  const dist = Math.min(7, Math.max(1.6, (band[0] + Math.min(band[1], 8)) / 2));
  G.run(.2);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  for (let j = 0; form > 1 && form !== d.phase && j < 4; j++) {
    if (d.debug.setForm) d.debug.setForm(form);
    else if (d.debug.setPhase) d.debug.setPhase(form);
    else d.enterPhase(form);
    G.run(.1);
    for (let i = 0; i < 1500 && d.mode !== 'foot'; i++) {
      p.hp = p.maxHp;
      G.tick(DT);
    }
  }
  G.run(.6);
  // The phase-four explosion can consume every target. Restore the test
  // arena only for isolated terrain probes, retaining the actual boss form.
  const resetTerrain = id === 'foundry' && form === 4 &&
    (name === 'offertory' || name === 'crucible');
  if (resetTerrain) {
    game.world.restore();
    game.world.forest.foundry.reset();
    G.run(.2);
  }
  const ladle = game.world.forest?.foundry?.ladles?.[1];
  const spot = name === 'crucible' && ladle ? [ladle.x - 1.2, ladle.z, 0, -2] : spots[name];
  const [px, pz, bx, bz] = real && spot ? spot : [0, -dist, 0, 0];
  d.position.set(bx, 0, bz);
  d.yaw = Math.atan2(px - bx, pz - bz);
  p.debug.teleport(px, pz);
  p.yaw = d.yaw - Math.PI;
  G.run(.7, () => { p.debug.teleport(px, pz); game.mouseGround.set(bx, 0, bz); });
  if (name === 'sentBack') d.debug.hold(3);
  const before = d.phase;
  if (before !== form) throw Error('wanted form ' + form + ', reached ' + before);
  const step = () => {
    p.hp = p.maxHp;
    p.debug.teleport(p.position.x, p.position.z);
    G.tick(DT);
    sample(d, G);
  };
  for (let i = 0; i < 6; i++) step();
  if (kind === 'state') {
    if (name === 'footwork') d.debug.setAI(true);
    else if (name !== 'still') d.debug[name]();
  } else if (kind === 'clip') {
    // Direct clip probe. This deliberately isolates its envelope, independent
    // of whether this boss would select this reaction in this form.
    if (!d.brain.startReact(name)) throw Error('clip refused');
  } else if (!d.debug.trigger(name)) {
    if (!real) return playDuel(H, id, { name, form, kind }, sample, true);
    throw Error('move refused in form ' + d.phase + ' (' + d.mode + ')');
  }
  const act = d.brain.act, reaction = d.brain.react;
  if (def && act?.name !== name) throw Error('expected ' + name + ', started ' + act?.name);
  const states = new Set(), impacts = [];
  let end = -1, beat = 0;
  for (let i = 6; i < 1800; i++) {
    step();
    states.add(d.mode);
    while (act && beat < act.beats.length && act.t >= act.beats[beat].impact - 1e-6) {
      if (!act.beats[beat++].feint) impacts.push(i);
    }
    const finished = kind === 'state' ? i >= (name === 'kill' ? 245 : 155)
      : def ? d.brain.act !== act : d.brain.react !== reaction || i >= 305;
    if (end < 0 && finished) end = i;
    if (end >= 0 && i >= end + 23)
      return { real, resetTerrain, before, after: d.phase, states: [...states], impacts, frames: i + 1 };
  }
  throw Error('move did not finish');
}
