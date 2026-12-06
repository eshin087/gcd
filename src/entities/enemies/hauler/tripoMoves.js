// The Tripo body's own attacks (`?haulerBody=tripo`, ADR-hauler-tripo): the boxing and kick clips the model came
// with, played by hauler/tripo.js as the act's clip instead of keyed offsets on the block rig. Content is data:
//   clip   the clip's name (tripoParts.js TRIPO_CLIPS)
//   warp   [[move t, clip t], ...]: the move's clock onto the clip's (linear between keys): it holds the cocked pose
//          and lands each blow on the move's `at` (tuning.js), at least 0.7 s into the first and 0.45 s apart
//          (COMBAT.md rule 2) however fast the clip threw it
//   lean   [[t, rad], ...]: the spine tipped forward (shared down Spine / Spine1 / Spine2): a 3.35 m robot punches
//          DOWN at a 1.8 m hero
//   upright [[t, share], ...]: the pelvis turned back toward upright by that share, pivoting on the lower (standing)
//          foot, so a clip that lays the body over stays standing
//   yaw    [[t, rad], ...]: the whole body turned on its feet (a clip that kicks to its side is turned onto the hero;
//          a blow wound up and snapped through)
//   tracks []: nothing on the block rig (hidden while the Tripo body is drawn); dur: the move's length (move s)
// The clips' contact frames (24 fps, measured from the hand / foot paths: scripts/blender/tripo_hauler.py --report):
//   box_01 the left lunge jab lands at f15 (0.625 s); box_03 the left overhand at f16-18 (0.67-0.75 s);
//   box_02 the string's double push at f20 (0.83), the left at f40 (1.67), the big right at f55 (2.29);
//   front_kick_02 the wheel kick crosses the front at f22 (0.92); front_kick_01 the axe kick's heel down at f42 (1.75).

const PI2 = Math.PI / 2;

export const TRIPO_ACTS = {
  // a lunge jab: the weight gathers, holds, and the left fist snaps out with the front foot
  tJab: {
    clip: 'box_01', dur: 1.8, tracks: [],
    warp: [[0, 0], [0.32, 0.25], [0.62, 0.33], [0.88, 0.625], [1.25, 1.0], [1.8, 2.2]],
    lean: [[0, 0], [0.62, 0.05], [0.88, 0.3], [1.25, 0.22], [1.8, 0]],
  },
  // an overhand: the left fist drops to load, holds low, then comes over the top and down on the hero
  tOverhand: {
    clip: 'box_03', dur: 2.0, tracks: [],
    warp: [[0, 0], [0.45, 0.42], [0.74, 0.5], [0.95, 0.72], [1.35, 1.1], [2.0, 2.5]],
    lean: [[0, 0], [0.74, -0.06], [0.95, 0.42], [1.35, 0.3], [2.0, 0]],
  },
  // the string: two big blows (the owner's pick, 2026-12-05: the three-blow string did not read): the clip from after
  // its double push, the left lands, then the right is drawn back and HELD before it comes over (the clip's 0.2 s
  // chamber stretched to 0.45 move s), the spine thrown into each
  tString: {
    clip: 'box_02', dur: 2.6, tracks: [],
    warp: [[0, 1.2], [0.55, 1.4], [0.9, 1.67], [1.3, 1.85], [1.75, 2.05], [2.0, 2.29], [2.6, 2.8]],
    // the right is loaded by leaning back, then thrown in with the spine
    lean: [[0, 0], [0.55, 0.0], [0.9, 0.5], [1.3, 0.15], [1.75, -0.25], [2.0, 0.7], [2.6, 0]],
    // the whole body wound up and snapped into the left (a blind watcher read the clip's arms alone as a guard and a
    // poke); a twist into the right as well read as the body swinging round to the camera, so the right has none
    yaw: [[0, 0], [0.55, 0.25], [0.9, -0.25], [1.3, -0.1], [1.75, 0], [2.6, 0]],
  },
  // a wheel kick: the body winds round and the right foot sweeps from behind across its front
  tWheel: {
    clip: 'front_kick_02', dur: 1.75, tracks: [],
    warp: [[0, 0], [0.3, 0.25], [0.45, 0.3], [1.0, 0.92], [1.75, 1.42]],
    lean: [[0, 0], [1.0, 0.12], [1.75, 0]],
  },
  // an axe kick: a step to the side, the right leg raised high over the hero and the heel chopped down into the road
  // (the clip kicks to its left: the body is turned a quarter onto the hero)
  tAxe: {
    clip: 'front_kick_01', dur: 2.25, tracks: [],
    warp: [[0, 0], [0.5, 0.62], [1.12, 1.13], [1.3, 1.25], [1.55, 1.75], [2.25, 2.54]],
    yaw: [[0, -PI2], [2.25, -PI2]],
    lean: [[0, 0], [1.3, -0.08], [1.55, 0.22], [2.25, 0]],
    // (?axeUp=a only, the owner kept the tipping kick: the clip lays the pelvis on its side, 86 deg at the chamber;
    // turned 70 % back toward upright on the standing foot, so the leg rises in front and the body stays up; a blind watcher read the flat body as a jump)
    upright: [[0, 0], [0.45, 0], [0.75, 0.7], [1.3, 0.7], [1.55, 0.4], [1.8, 0], [2.25, 0]],
  },
};
