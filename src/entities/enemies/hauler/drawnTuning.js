// The numbers of the Hauler's drawn body (drawnRobot.js, drawnFold.js; `?anatomy=`, the piece `hauler`). Content is data.
// Lengths in metres of the game at his size (scale 0.774, 6 m tall), angles in degrees where a name says so, else radians.
// x is to his left, z ahead of him, both from the point his root stands on, in the heading he is drawn at.

/** His feet: the point under the ankle with the sole flat is a foot's place; what it rolls on, measured from there. */
export const FOOT = {
  ankle: 0.577, // the ankle's height over a flat sole
  toe: [0.2, 0.42], // the toe joint (height, ahead): the heel comes up round it
  heel: -0.36, // the back edge of the heel: the toes come up round it
  ball: 0.62, // what he turns on: on the road with the heel a little up too
  front: 0.585, // the front edge of the foot's own plates, `edge` over the road (it dips as the heel rises: the foot is lifted
  edge: 0.015, // by that less `dip`)
  tip: 0.98, // the tip of the toe plates
  dip: 0.025,
  out: 0.11, // the way the foot's own plates point off the bone's axis (toes out)
};

/** The stand: where a foot wants to be, and when it takes a step to get there. */
export const STAND = {
  half: 0.66, // half the stance
  stagger: 0.14, // the left foot ahead by this, the right behind
  toe: 0.2, // toes out
  far: 0.46, // a foot this far off its place takes a step ...
  turn: 0.5, // ... or this much turned off it (rad)
  near: 0.26, // how far behind its place (and half as much again ahead) a foot may be set down when he stops in his stride
  secs: 0.36, // a step's time, down to `quick` when he is far out of place
  quick: 0.21,
  catch: 0.1, // ... of the foot that has to hold him when a blow, a break or his death finds both in the air
  high: 0.7, // m: a foot this high up as a kick is cut short comes down before he does anything else ...
  swift: 11, // ... no faster than this on the whole (m/s)
  lead: 0.18, // ... and what he does next begins this long before it is down (s)
  before: 0.6, // m: dying, the foot that is this far ahead of the other goes back first
  fast: 14, // ... and a step of his own no faster than this
  over: 0.02, // s: it is over its place this long before it is down
  run: 0.27, // ... and in a run, where he is off the road between two
  lift: 0.17, // how high a step passes, and more for a long one (`hop` of it, for a foot that is caught on its way down)
  hop: 0.2,
  liftFar: 0.13,
  clear: 0.06, // ... and the least that any of the foot does
  glide: 0.35, // a foot cut short in his stride goes on by this much of its speed as it comes down: he brakes on it ...
  stride: 1.35, // ... no farther ahead of him than this (m)
  touch: 0.04, // s: ... and one that would have been down by then is down
  settle: 0.9, // m: an attack over, he steps straight to his stand from this far off it (from farther his leg is too short as it lands, and lets go again)
  reach: 1.45, // the most a foot turns out past the one it stands on, in one step (rad) ...
  inward: 0.6, // ... and in
  ahead: 0.11, // s: how far into a turn a foot is set down
  twist: 0.8, // rad: his hips turn past the foot he stands on by this, then it comes round on its ball
  gap: 0.68, // a foot on its way passes the one he stands on this far to its own side
  past: [0.3, 2.2], // ... while it is this near it along his way: all of it, and none
};

/** The walk and the run (tripoParts.js `walk`, `run`: loops of two cycles). The run is read `shift` of its loop ahead, so the two
 *  have the same foot on the road at the same time. Down: from the landing to the toe leaving, in shares of the loop. */
export const GAIT = {
  shift: 0.275,
  down: {
    walk: [[[-0.134, 0.146], [0.384, 0.646]], [[0.13, 0.405], [0.643, 0.905]]],
    run: [[[-0.085, 0.095], [0.415, 0.598]], [[0.185, 0.342], [0.682, 0.832]]],
  },
  short: [22, 14], // the run's loop lacks a frame: where it makes room for it (drawnLoop.js)
  flat: 6, // deg: the clips' flat sole stands this much on its heel
  slack: 4, // deg: a sole within this of flat is flat
  from: 0.3, // m/s: he walks from here
  stop: 1.1, // ... and stops stepping below this
  clear: 0.1, // m: the least a sole passes over the road on its way
  keep: 6, // 1/s: how fast the clips' clock comes back to the foot he goes over
  late: 0.05, // of a loop: a foot is down this long before the old body's step is told (its mark, its dust, its thud)
  time: 7, // how hard his steps are drawn into time with those: so much shorter or longer at the most
  shorter: 0.18,
  longer: 0.07,
  ease: 20, // 1/s: and how fast that changes
  first: 0.45, // of its swing: how far on the first step may begin, to be in time
  gains: 0.14, // of a loop: what his clock gains on theirs while he gathers speed for a run: he sets off that much late
};

/** The clip attacks' feet, in frames of the clip (24 a second; tripoMoves.js has the clips and their warps). Per foot its swings:
 *  { up, down } leaves and lands; `at` the frame whose place it lands on (the clip's own foot drags after it), `by` how far off
 *  that; `to` a place of its own [x, z, heading]; `turn` from this frame on it turns on its ball with the clip while it stands;
 *  `heel` it lands on its ball and stays on it, the heel up by this (rad);
 *  `until` the frame from which the feet come home on steps of their own. */
export const CLIP_FEET = {
  tJab: { until: 25, L: [{ up: 4, down: 13, at: 18 }], R: [] },
  tOverhand: { until: 28.5, L: [{ up: 6, down: 15.2, at: 22, late: 17.5 }], R: [] },
  tString: { until: 60, L: [{ up: 28.9, down: 31.2, at: 40 }], R: [{ up: 31.6, down: 36.4, at: 38.5 }, { up: 42, down: 46, at: 47 }, { up: 49, down: 53.4, at: 57 }] },
  tWheel: { until: 33, L: [{ up: 0.8, down: 5.4, at: 10, by: [0.45, 0], turn: 8, heel: 0.3 }], R: [{ up: 5.5, down: 9.6, at: 10 }, { up: 10.3, down: 33, to: [-1.1, -0.1, -0.2] }] },
  tAxe: { until: 43, L: [{ up: 2, down: 11.6, at: 27, turn: 11.6 }], R: [{ up: 8.5, down: 42, to: [-0.62, 3.15, -0.2] }] },
};

/** The keyed attacks' feet (moves.js ACTS), in seconds of the act: { up, down, to } as above. */
export const ACT_FEET = {
  haymaker: { L: [{ up: 0.42, down: 0.81, to: [0.72, 0.56, 0.1] }], R: [{ up: 0.98, down: 1.24, to: [-0.66, -0.36, -0.35] }] },
  combo: { L: [{ up: 0.4, down: 0.79, to: [0.7, 0.55, 0.05] }], R: [{ up: 1.02, down: 1.32, to: [-0.68, -0.42, -0.4] }] },
  recoil: { L: [], R: [{ up: 0.02, down: 0.2, to: [-0.72, -0.86, -0.3] }] },
  // (`rig`: the foot goes the way the keyed leg does, and lands where `to` says; `hold`: neither foot leaves its spot until then)
  stomp: { L: [], R: [{ up: 0.34, down: 1.45, to: [-0.62, 0.64, -0.15], rig: true }], hold: 1.75 },
  // (`heel`: it comes down on its toes, the heel that far up, and its knee goes to the road; `stay`: he stays there; `alone`: up
  // from then on if the other knee is on the road already)
  broken: { L: [{ up: 0.3, down: 0.58, to: [0.7, 1.2, 0.12] }], R: [{ up: 0.04, down: 0.28, to: [-0.62, -1.8, -0.1], heel: 1.1 }], stay: true },
  fall: { L: [{ up: 0.24, alone: 0.14, down: 0.48, to: [0.62, -1.45, 0.1], heel: 1.1 }], R: [{ up: 0.02, down: 0.23, to: [-0.62, -1.65, -0.1], heel: 1.1 }], stay: true },
};

export const DRAWN = {
  root: 13, // 1/s: how fast the body comes back over his root after the root starts, stops or turns in one frame
  start: 7, // ... and after a root that runs from one frame to the next
  lag: 0.9, // m: ... and the farthest it is off it
  over: 0.35, // s: killed where his body is not over his root (the salvo's way out) he comes over it in this
  above: 0.35, // m: on one leg, the other still up in the air, his hips stay this near over its foot
  yaw: 12,
  spun: 1.25, // rad: a kick cut short with his hips turned this far: he has it to turn back on his feet ...
  spin: 8, // rad/s: ... at the speed he has from the kick, up to this, and gathers it so fast (rad/s2) if he has less
  turn: 55,
  hinge: 21, // rad/s: the most a knee's hinge comes round its leg
  hips: 9, // the hips' turn after the heading, held to what the feet allow
  hipsMax: 0.62, // rad: the most the hips turn past the feet
  chest: 13,
  chestMax: 0.65, // ... the chest past the hips
  head: 10,
  headMax: 0.9, // ... the head past the chest
  headDown: 0.7, // ... and down at the hero
  blend: 9, // 1/s: how fast one motion gives way to the next (the offset between them, taken off as a spring) ...
  far: 120, // ... with no more pull than this on any joint (rad/s2)
  slack: 0.012, // the least a leg stays short of straight
  soft: 0.13, // the last of its reach (m) the shin takes on, out of its sleeve: a knee never locks
  slide: 0.05, // ... and how much farther it runs out for a foot that is down
  heelUp: 0.75, // rad: how far a heel comes off the road for a leg to reach, before the body comes down ...
  heelOne: 0.22, // ... and of the only foot that is down: he does not stand on his toes
  sinkMax: 0.34, // m: how far the body comes down for a foot to reach (in the walk less) ...
  sinkGait: 0.24,
  hold: 0.55, // ... and how far its hips wait for one
  knee: 0.35, // m: the knee joint over the road when its plates lie on it
  rise: 6.5, // 1/s: how fast he gets up off his knees (`blend` for that) ...
  up: 0.34, // ... and how long before a break is over he begins to (s)
  push: 0.15, // s: he pushes himself up over the foot ahead of him before the one he knelt on leaves the road ...
  bear: 0.5, // m: ... this near over it (`onto`, 1/s: how fast), and between the two again once that foot is down
  onto: 10,
  near: 0.5, // m: killed in a kick, his hips are this far off the root he goes down over
  knelt: 0.76, // s of `fall`: he is on both knees by then, and goes on from there if he was on them already
};

/** The body over the feet in a keyed attack, on top of the block rig's own keys: metres ahead (z), up (y) and to his left (x),
 *  the hips' own nod (rx, rad), over the act's seconds. It loads onto the rear foot first, then drives onto the front one. `own`: these keys alone, not the
 *  rig's (he goes down on his knees as fast as he would fall, and stays there). */
export const ACT_HIPS = {
  haymaker: { z: [[0, 0], [0.4, -0.24], [0.62, -0.18], [0.85, 0.34], [0.98, 0.3], [1.15, 0.05]], y: [[0, 0], [0.4, -0.12], [0.66, -0.14], [0.85, -0.34], [0.98, -0.3], [1.15, 0]] },
  combo: { z: [[0, 0], [0.4, -0.2], [0.6, -0.14], [0.85, 0.28], [1.05, 0.2], [1.45, -0.1], [1.7, 0.3], [1.95, 0]], y: [[0, 0], [0.4, -0.1], [0.85, -0.24], [1.1, -0.12], [1.45, 0], [1.7, -0.3], [1.95, 0]] },
  broken: { own: true, z: [[0, 0], [0.24, -0.4], [0.6, 0.05], [0.85, 0]], y: [[0, 0], [0.1, -0.12], [0.3, -0.62], [0.6, -1.86], [0.7, -1.75], [0.88, -1.86]] },
  fall: {
    own: true,
    z: [[0, 0], [0.18, -0.35], [0.56, 0.42], [0.85, 0.42], [1.1, 0.72], [1.32, 1.2], [1.6, 1.14]],
    y: [[0, 0], [0.1, -0.15], [0.3, -0.75], [0.56, -1.82], [0.66, -1.74], [0.82, -1.82], [1.1, -1.86], [1.32, -2.0], [1.6, -1.98]],
    rx: [[0, 0], [0.3, 0.1], [0.56, 0.14], [0.7, 0.02], [0.85, 0.04], [1.1, 0.34], [1.32, 0.94], [1.42, 0.84], [1.6, 0.9]],
  },
};

/** Where a keyed act puts his hands (the wrist, m, in his frame; `from` .. `to` s of the act), flat on the road with the fingers
 *  turned out by `out` rad, and how far his trunk goes down after them (`lean`). */
export const ACT_ARMS = {
  fall: { from: 0.8, to: 1.3, L: [0.92, 0.2, 2.62], R: [-0.88, 0.2, 2.36], out: 0.3, lean: [[0, 0], [0.85, 0], [1.32, 0.24], [1.6, 0.2]] },
};

/** The lunges: the body goes with the front foot, ahead of the root's own step (tuning.js `step`), and is there by the blow. */
export const LUNGE = {
  haymaker: { from: 0.5, to: 0.86 },
  combo: { from: 0.47, to: 0.84 },
};
