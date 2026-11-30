import { lookOf } from './lookSwitch.js';

// THE BOSS MOTION AUDIT'S FIXES (ADR-302; `?bossMotion=0|a`, the Lab's LOOKS row). The owner, 2026-11-29: "audit
// all the bosses moves ... i still see a lot of bosses with weird stiff angles and movement". The audit
// (tests/integration/motionAudit.mjs `bossMotion`, every suite's opt-in `bossmotion` scenario) measured every
// boss's every move, stand, footwork, reaction and death on the rig; these are the repairs of what it found
// that no one would dispute (a joint that snaps in one frame, a foot that jumps or skates, a joint bent past
// where it turns, a limb through the body). Each move keeps its design, timing, silhouette and contacts: only
// joints and easing change. 'a' the repairs (the owner kept it as the default, 2026-11-29, from the films); 'b' the
// repairs and the overlap (not the default: its plain form adds a few joint defects); '0' every boss as before.
export const bossMotionOn = () => lookOf('bossMotion', 'a') !== '0';
/** 'b': the repairs and the overlap (duelist/poses.js evalClip): the body reads its clip with the hips leading. */
export const overlapOn = () => lookOf('bossMotion', 'a') === 'b';

/** s: how far ahead (+) of the clip's clock a group of channels is read with the overlap on (ANIMATION.md 3: the
 *  hero's swings lead the hips 0.033 s and the chest 0.017 s; a boss's windup is longer, so a little more). */
export const BOSS_OVERLAP = Object.freeze({ hip: 0.06, chest: 0.03, head: -0.05, free: -0.04 });

export const BOSS_MOTION = Object.freeze({
  // rad/s: the most the sword forearm's side of the blade turns (anim.js _gripAlign, a duelist with gripMax).
  // Near the blade's back line the forearm flipped to the blade's other side in one frame and the sword hand
  // jumped 0.25 - 0.35 m (Shen Hui's Hesitating Blade 0.31 m, the Starless Lord's strings).
  // At 25 rad/s it comes round the blade in ~0.13 s (8 frames); 10 - 18 rad/s smoothed Hesitating Blade fully but
  // was still turning through the Lord's held blue cock in Scissor (0.13 - 0.26 m: lord `swordmotion`: a held
  // tell must not move), so a one-frame forearm snap stays in Hesitating Blade, its hand jump 0.31 -> 0.07 m
  gripRate: 25,
  // rad: the furthest ahead of his side an elbow points while its upper arm hangs below the shoulder (anim.js
  // _elbowAhead): Shen Hui's and the Starless Lord's sword elbows pointed 60 - 80° ahead with the arm down, the
  // forearm then behind the upper arm (the approved hero's worst is 52°)
  elbowAhead: 45 * (Math.PI / 180),
  // rad: the most a duelist's head turns on his chest (anim.js _neckYaw; a man turns his head ~70 - 80°): clips
  // that keep the eyes on the hero through a spin turned it 170 - 175° (Wen Yao's sweeps, Xin Yi's Idle Hand)
  neckMax: 75 * (Math.PI / 180),
  // rad/s: the most a knee swings round its hip → ankle line (anim.js _hingeRate; a spin turns a planted knee
  // ~21 rad/s): on a folded leg the knee flipped to the leg's other side in one frame, 0.5 - 0.8 m (Xin Yi's Low
  // Wind, Wen Yao's sweeps, Bai Wuji's kicks); a turn past 100° goes round through his front
  kneeRate: 30,
});

/** A duelist's animator options with the audit's feet (HeroAnimator opts; read live, so the switch flips them from
 *  the next frame): a boss that eases a foot its clip lifts off the spot it stood on (`liftEase`: Shen Hui and
 *  the Lord 0.05 s, Lu Wusheng and Wen Yao 0.12 s, Anselm 0.2 s) eases one the planner is still STEPPING too
 *  (`liftFromStep`: only Wen Yao and Anselm had it; Shen Hui's Twin Embers jumped a foot 0.66 m in a frame, the
 *  Lord's Leaping Spin 0.52 m). A boss with no ease of its own gets none: a default 0.08 s made a hop that swaps
 *  the feet fast (Tian Lei's Golden Rain) lag and then snap. With the switch at '0' exactly the boss's own options. */
export function bossAnimOpts(own) {
  const O = own ?? {};
  const ease = typeof O.liftEase === 'function' ? O.liftEase : null;
  const fromStep = typeof O.liftFromStep === 'function' ? O.liftFromStep : () => !!O.liftFromStep;
  return {
    ...O,
    liftEase: () => (ease ? Number(ease()) || 0 : 0),
    liftFromStep: () => bossMotionOn() || fromStep(),
  };
}
