// Capture the solved graph after simulation. An optional viewer can supply a
// draw callback. Read inside that callback, before temporary poses revert.
import { makeReader } from './measure.mjs';
import { heroTakes, playHero } from './hero.mjs';
import { duelTakes, playDuel } from './duels.mjs';
import { otherMoves, recordOther } from './other.mjs';

export async function makeReplay(H, { install, phases = false } = {}) {
  const { makeRecorder } = await H.imp('tests/integration/moveRecord.mjs');
  const { DIM } = await H.imp('src/entities/player/model.js');
  const { DEFAULT_COMBO, setCombo } = await H.imp('src/entities/player/combos.js');
  const { read, metrics } = makeReader(H.THREE, DIM);
  const base = makeRecorder(H);
  const levels = ['hero', ...H.LEVELS.map(l => l.id)];

  async function inventory(id) {
    if (id === 'hero') return heroTakes(H, base);
    if (id === 'foundry') {
      const { tripoLoad, saintModelOn } = await H.imp('src/entities/enemies/falseSaint/tripo.js');
      if (saintModelOn?.()) await tripoLoad();
    }
    const d = H.build(id).game.dragon;
    if (d.kit?.MOVES) return duelTakes(d, phases);
    if (d.h || d.rig?.pt) return otherMoves(d, phases);
    throw Error('unknown skeleton for ' + id);
  }

  async function replay(id, take) {
    if (id === 'cinderwood' || id === 'interchange') return recordOther(H, id, take);
    const hero = id === 'hero';
    let original, proposed, frames, recorderResult;
    const h = {
      ...H,
      build(...args) {
        const G = H.build(...args), { game, tick } = G;
        const actor = hero ? game.player : game.dragon;
        if (take.variant != null) actor.anim.forceVariant = take.variant;
        original = [];
        proposed = [];
        frames = 0;
        let compare;
        if (install) {
          game.pipeline.render = () => {};
          compare = install(game, id);
          compare.onPose = () => proposed.push(read(actor, proposed.at(-1)));
        }
        G.tick = dt => {
          tick(dt);
          original.push(read(actor, original.at(-1)));
          if (compare) game.pipeline.render();
        };
        return G;
      }
    };
    const count = () => { frames++; };
    let info;
    if (hero && take.base) {
      setCombo(take.combo ?? DEFAULT_COMBO);
      try {
        recorderResult = await makeRecorder(h).recordHero(take.base);
        if (recorderResult.fail) throw Error(recorderResult.fail);
        frames = recorderResult.frames.length;
        info = { driver: take.driver, impacts: recorderResult.beats.map(b => b.iImpact) };
      } finally { setCombo(DEFAULT_COMBO); }
    } else if (hero) info = await playHero(h, take, count);
    else info = playDuel(h, id, take, count);
    if (!frames || original.length < frames) throw Error('missing frames');
    if (install && proposed.length !== original.length) throw Error('draw did not match ticks');
    const source = original.slice(-frames);
    if (info.frames && info.frames !== frames) throw Error('staging frames changed');
    const result = { kind: 'human', ...info, frames, original: series(source, metrics) };
    if (install) result.proposed = series(proposed.slice(-frames), metrics);
    return result;
  }
  return { levels, inventory, replay };
}

function series(frames, metrics) {
  return frames.map((f, i) => {
    const prev = frames[i - 1];
    const travel = prev ? f.root.distanceTo(prev.root) : 0;
    const dYaw = prev ? f.yaw - prev.yaw : 0;
    const yawStep = Math.atan2(Math.sin(dYaw), Math.cos(dYaw)) * 180 / Math.PI;
    const jump = travel > .4;
    return {
      i, key: f.key, state: f.state, clip: f.clip, phase: f.phase, clock: f.t, yaw: f.yaw,
      fidget: f.fidget, lockR: f.R.lock, lockL: f.L.lock,
      grip: f.grip, open: f.open, closed: f.closed, toss: f.toss, visible: f.visible, jump,
      travel, yawStep, lift: f.root.y, hipHeight: f.hips.y,
      surface: f.L.surface && f.R.surface ? f.R.surface.method : null,
      m: prev ? metrics(prev, f) : {}
    };
  });
}
