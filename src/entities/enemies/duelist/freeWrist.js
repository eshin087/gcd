import { lookOf } from './lookSwitch.js';

// THE FREE WRIST (ADR-311; `?freeWrist=0|a|b`, the Lab's LOOKS row). The owner, 2026-11-30, on the move sheet's
// films of Shen Hui's Plum Thrust and walk and Varr Nihil's Starless Lunge: "the left hand anatomy is wrong and
// clipping through the chest". The cause, shared by the sword duelists: their loose free hand was built on the
// FOREARM joint, so it could only ever continue the forearm's line (no wrist), wherever the arm went: a dead paddle
// raised behind the head, and, at the hip in a run or crossing the flank, the fingers driven into the body (the
// arm solver keeps only the wrist POINT out of the ribs). Now the hand hangs on the rig's wrist joint
// (`arms.L.wrist`, which every buildHero rig has) and the animator turns it (anim.js _bossWrist, the hero's wrist
// range and spring):
//   'a'  the fingertips kept out of the ribs and the hips; otherwise the forearm's line, as before.
//   'b'  'a', and a raised hand cocked toward the foe (the jian's sword-finger hand, the Lord's casting hand): the
//        owner's pick, 2026-12-22.
//   '0'  the hand rigid on the forearm, as before (the walk's path below is also as before).
// The same switch takes the walk's free arm round the shoulder (duelist/poses.js duelLoco): from the guard to a
// run's swing it went in a straight line past the shoulder, through the flank and over to the face in one frame.

/** The free wrist's option, read live: '0' | 'a' | 'b'. */
export const freeWristMode = () => lookOf('freeWrist', '0', 'b');
/** True when the walk's free arm goes round the shoulder (any option but '0'). */
export const freeArcOn = () => freeWristMode() !== '0';

// (three names every Object3D with a uuid drawn from Math.random, and the seeded suites roll on that stream: the
// one mesh this adds per boss is made on a stream of its own, so every seeded fight rolls as before; memory note
// seeded-rng-shifts-with-new-objects; falseSaint/gear.js `quietly` does the same for a whole body)
let QS = 0x7a11e5;
function quietly(fn) {
  const mr = Math.random;
  let s = (QS = (QS + 0x9e3779b1) >>> 0);
  Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = mr;
  }
}

/**
 * Hang a loose free hand (heroGeo.js looseHand built with `len` 0: at the wrist joint's origin) on the rig's wrist
 * (`arms.L.wrist`; the forearm on a rig without one, the hand then shifted down the forearm as before). `cuff`
 * (optional): a bare-wrist piece in the FOREARM's space that stays on the forearm (its own mesh, made quietly).
 * Returns the hand's mesh.
 */
export function hangFreeHand({ arms, DIM, mesh }, handGeo, mat, cuff = null) {
  const w = arms.L.wrist;
  const hand = w ? mesh(w, handGeo, mat) : mesh(arms.L.fore, handGeo.translate(0, -(DIM.foreArm - 0.03), 0), mat);
  if (cuff) quietly(() => mesh(arms.L.fore, cuff, mat));
  return hand;
}
