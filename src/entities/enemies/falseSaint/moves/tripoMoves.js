import { TUNING_TRIPO as TT } from '../tuningTripo.js';

// THE TRIPO MODELS' CLOSE BLOWS (`?saintModel=tripo` only; ADR-tripo-saint). The owner's models came with their own
// boxing and kick clips; with the switch on they are four more close moves of his (moves/melee.js spreads them in, so
// FsMelee's `fsBlow` handler deals their world hits; with the switch off nothing here exists and his kit is as it
// ships). Each move twice: the man's (phases 1-2) and the machine's (`...M`, phases 3-4, harder), on the same clips:
//   tpJab        the lead hand on a step (normal)
//   tpRise       the man only: up out of a crouch into the guard, lead, cross, cross (normal, normal, blue)
//   tpFrontKick  a step and the right foot driven up at the face (blue: parry it)
//   tpSpinKick   a full turn and the heel swung round at head height (red: roll it)
// The game times every beat (its windup, the cue, the hit) from the data below; the pose keys are his own melee
// fragments (what the gameplay points and the plain body read). What is DRAWN on the Tripo model is the clip
// (`fsClip`: tripoClip.js TripoAct stretches it onto the beats: the clip's contact frame lands on the impact).
//
// `H`: moves/melee.js's helpers (S, fr, blow, keysOf, LINE), so these blows are built exactly as his own.
export function tripoMoves(X, H) {
  const { N, B, R } = X.TELL;
  const { fr, blow, keysOf, LINE } = H;
  const W12 = (w) => w;
  const sect = (r, ang) => ({ kind: 'sector', r, ang, fwd: 0.3 });

  const jab = (machine) => {
    const J = TT.jab;
    return {
      label: machine ? 'Lead Hand (the frame)' : 'Lead Hand', phase: machine ? 3 : 1, weight: W12(machine ? J.weightM : J.weight),
      cooldown: J.cooldown, band: J.band, recovery: J.recovery, cat: 'single', fsClip: machine ? J.clipM : J.clip,
      beats: [blow({
        tell: N, windup: J.windup, damage: machine ? J.damageM : J.damage, knockback: J.knockback, zone: LINE(J.reach, 0.9),
        part: 'fistL', cock: 0.74, close: J.close, keys: keysOf({ coil: fr('mlPalmLCoil'), hit: fr('mlPalmL'), cock: 0.74 }),
      })],
    };
  };

  const RS = TT.rise;
  const rise = {
    label: 'Rising Hands', phase: 1, weight: RS.weight, cooldown: RS.cooldown, band: RS.band, recovery: RS.recovery, cat: 'string',
    fsClip: RS.clip,
    beats: [
      blow({
        tell: N, windup: RS.windup[0], damage: RS.damage[0], knockback: RS.knockback[0], zone: LINE(RS.reach, 0.9), part: 'fistL',
        cock: 0.8, close: RS.close, keys: keysOf({ coil: fr('mlPalmLCoil'), hit: fr('mlPalmL'), cock: 0.8, held: true }),
      }),
      blow({
        tell: N, windup: RS.windup[1], damage: RS.damage[1], knockback: RS.knockback[1], zone: LINE(RS.reach, 0.9), part: 'fistR',
        cock: 0.7, close: 0.3, keys: keysOf({ coil: fr('mlB1Coil'), hit: fr('mlLunge'), cock: 0.7 }),
      }),
      blow({
        tell: B, flare: true, windup: RS.windup[2], damage: RS.damage[2], knockback: RS.knockback[2], zone: LINE(RS.reach + 0.1, 0.9),
        part: 'fistR', cock: 0.72, close: 0.35, keys: keysOf({ coil: fr('mlB1Coil'), hit: fr('mlLunge'), cock: 0.72 }),
      }),
    ],
  };

  const frontKick = (machine) => {
    const K = TT.frontKick;
    return {
      label: machine ? 'Rising Heel (the frame)' : 'Rising Heel', phase: machine ? 3 : 1, weight: machine ? K.weightM : K.weight,
      cooldown: K.cooldown, band: K.band, recovery: K.recovery, cat: 'single', fsClip: K.clip,
      beats: [blow({
        tell: B, flare: true, windup: K.windup, damage: machine ? K.damageM : K.damage, knockback: machine ? K.knockbackM : K.knockback,
        zone: sect(K.reach, 0.7), part: 'footR', cock: 0.78, close: K.close,
        ...(machine ? { groundMark: { kind: 'slam', fwd: 0.5 } } : {}),
        keys: keysOf({ coil: fr('mlKneeCoil'), hit: fr('mlKnee'), cock: 0.78, held: true }),
      })],
    };
  };

  const spinKick = (machine) => {
    const K = TT.spinKick;
    return {
      label: machine ? 'Turning Heel (the frame)' : 'Turning Heel', phase: machine ? 3 : 1, weight: machine ? K.weightM : K.weight,
      cooldown: K.cooldown, band: K.band, recovery: K.recovery, cat: 'single', fsClip: K.clip,
      beats: [blow({
        tell: R, windup: K.windup, active: 0.14, damage: machine ? K.damageM : K.damage, knockback: machine ? K.knockbackM : K.knockback,
        knockdown: true, zone: sect(K.reach, K.ang), part: 'footR', cock: 0.7, close: K.close,
        keys: keysOf({ coil: fr('mlSweepCoil'), hit: fr('mlLowKick'), cock: 0.7, held: true }),
      })],
    };
  };

  return {
    tpJab: jab(false), tpJabM: jab(true), tpRise: rise,
    tpFrontKick: frontKick(false), tpFrontKickM: frontKick(true),
    tpSpinKick: spinKick(false), tpSpinKickM: spinKick(true),
  };
}
