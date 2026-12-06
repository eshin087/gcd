// Tian Lei's clip blows (ADR-tripo-tian-lei, `?ascModel=tripo` only): the five attacks the Tripo model came with
// (its box_* and front_kick_* clips), as data in the format of moves/melee.js. Each beat carries a `clip`
// ({ name, from, hit, to, rate, yaw, yawIn, travel }: ascendant/tripo.js AscTripo plays the clip over the pose, the
// windup mapped from frame `from` to the contact frame `hit`, then the clip at its own speed x `rate` to `to`) and
// keys built with the shared builders, so the game's own animation still has a pose for the blow under the clip
// (the fallback: the Lab's `clips off`, a film). Their numbers are TUNING.clips (tuning.js). Only merged into MOVES
// with the model on (moves.js): the headless suites and today's Tian Lei never see them.
//
// The clip frames (24 fps) were read off the clips' contact sheets and the hands' / feet's paths
// (scripts/blender/tripo_ascendant.py writes tripoModel.eff.json): box_01 the left hand out at 14; box_03 the left
// hook across at 16; box_02 the right straight at 43, the big right cross at 54 (held); front_kick_01 the turning
// kick out to his left at 23 (turned onto the hero: `yaw`); front_kick_02 the spinning heel round his front at 21.

import { lookOf } from '../../duelist/lookSwitch.js';

/** The Tripo model on: the owner's pick (2026-12-05, PICKED `ascModel: 'tripo'`); `?ascModel=0` today's Tian Lei. The
 *  headless suites, with no `location`, build today's Tian Lei (another rig would move every seeded fight, as the hero's
 *  GAME_LOOK / DEFAULT_LOOK split does; gear/looks.js). */
export const ascModelOn = () => !!globalThis.location && lookOf('ascModel', '0', '0') === 'tripo';

export function tripoMoves(X) {
  const { TELL: { N, B, R }, punch, kick, TUNING } = X;
  const C = TUNING.clips;
  /** A beat of the clip `name`: `beat` (a builder's) with its clip, its zone set from the clip's contact. */
  const clipped = (beat, clip, zone, o = {}) => ({ ...beat, clip, zone, ...o });
  return {
    /** Stepping Jab: the lead hand out on a long step in, the hips driving through and back. */
    clipJab: {
      label: 'Stepping Jab', phase: 1, weight: C.jab.weight, cooldown: C.jab.cooldown, band: [0, C.jab.band], recovery: C.jab.recovery, cat: 'single', tripo: true,
      beats: [clipped(punch('jab', N, C.jab.windup, C.jab.damage), { name: 'box_01', from: 0, hit: 14, to: 40, rate: 1 }, C.jab.zone, { track: 0.85, close: C.jab.close })],
    },
    /** Lead Hook: the left fist swung round flat at the jaw, the hips turned in behind it. */
    clipHook: {
      label: 'Lead Hook', phase: 1, weight: C.hook.weight, cooldown: C.hook.cooldown, band: [0, C.hook.band], recovery: C.hook.recovery, cat: 'single', tripo: true,
      beats: [clipped(punch('hook', N, C.hook.windup, C.hook.damage, { left: true }), { name: 'box_03', from: 0, hit: 16, to: 44, rate: 1 }, C.hook.zone, { track: 0.85, close: C.hook.close })],
    },
    /** Rising Cross: up out of a crouch into his guard, a right straight, then the big right cross held out (a parry). */
    clipCross: {
      label: 'Rising Cross', phase: 1, weight: C.cross.weight, cooldown: C.cross.cooldown, band: [0, C.cross.band], recovery: C.cross.recovery, cat: 'single', tripo: true,
      beats: [
        clipped(punch('cross', N, C.cross.windup, C.cross.damage), { name: 'box_02', from: 15, hit: 43, to: 45, rate: 1 }, C.cross.zone, { track: 0.85, close: C.cross.close }),
        clipped(punch('cross', B, C.cross.windup2, C.cross.damage2, { flare: true }), { name: 'box_02', from: 45, hit: 54, to: 57, rate: 1 }, C.cross.zone2, { track: 0.5, close: 0 }),
      ],
    },
    /** Turning Kick: a step across and a turn, the right heel driven out high at the hero (a parry). */
    clipSideKick: {
      label: 'Turning Kick', phase: 1, weight: C.side.weight, cooldown: C.side.cooldown, band: [0, C.side.band], recovery: C.side.recovery, cat: 'single', tripo: true,
      beats: [clipped(kick('side', B, C.side.windup, C.side.damage, { flare: true }), { name: 'front_kick_01', from: 2, hit: 23, to: 52, rate: 1, yaw: -Math.PI / 2, yawIn: [4, 16], travel: C.side.travel }, C.side.zone, { track: 0.75, close: C.side.close, knockback: 2.2 })],
    },
    /** Spinning Heel: a full turn, the right heel swung round level through his front (red: get out of its way). */
    clipSpinKick: {
      label: 'Spinning Heel', phase: 1, weight: C.spin.weight, cooldown: C.spin.cooldown, band: [0, C.spin.band], recovery: C.spin.recovery, cat: 'single', tripo: true,
      beats: [clipped(kick('round', R, C.spin.windup, C.spin.damage), { name: 'front_kick_02', from: 0, hit: 21, to: 33, rate: 1 }, C.spin.zone, { track: 0.7, close: C.spin.close, knockback: 2.6, knockdown: true })],
    },
  };
}
