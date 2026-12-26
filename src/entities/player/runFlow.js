// THE RUN, AND THE WAY IN AND OUT OF IT (`?runFlow=a`, ADR-run-flow; no parameter: as it shipped before, until the owner
// picks). The owner, 2026-12-26: "see if there's anything else to improve gcd's run animation to look good natural high
// quality and works well in transition to all input options (light, heavy, charge heavy while running) afterwards".
// Pictures only: speeds, windups, contact frames, reach and damage are as they were, and so is every blow's own pose from
// the frame it lands (the sprint's light is still 5 cm off on its second and third). The Tripo hero's (tripoClip.js, motion/).
// Measured on him as drawn, the most any one frame changes, before > a:
//   heavy   frames for the running pose to become a heavy's, or its charge's (3.2 before): his chest stood up 25° in one
//           frame > 9, his head went 22 - 25 cm > 7 - 14. legs: the legs' own (with the body's 10 he stood in the charge
//           with one foot straight behind the other)
//   hold    frames, held, for the sprint's heavy to sink into the charge's coil behind him (motion/clock.js sink). It waited for the
//           charge with the sword up and a foot in the air, then fell there within four: the blade 35° in one frame > 15, his head
//           12 cm > 8
//   light   the same for a light (4.9 before): the chest 16° > 11, its turn 38° > 28
//   slash   the same for the sprint's light (7 before): its turn 50° > 39. At 11 the running pose was still in the blow
//           (all three also when the stick was let go just before the press: he snapped upright first, 24° > 10)
//   out     frames, at least, for a cut to become the run again with the stick held (7 - 12 before), the sword hand led
//           round the outside of his hip (performance.js roundHip): out of the second light the blade went a full turn
//           past his back, the hand 38 cm > 19
//   solver  how many times as soon the run's clip has the sword arm back from the elbow solver after a cut: with half of
//           each the solver changed sides, and flicked the blade 25 - 40° aside
//   drift   rad/s, and settle, 1/s of the way: how the rules that keep the running sword arm off his thigh and ribs come
//           on (within one frame before)
//   sleeve  1/s: how the free arm lets go of the push that clears it of the coat (in and out in two frames, twice a stride)
//   mix     1/s: how the walk's and the run's mix follows his speed (at once before: turning right round he dropped the
//           run's lean and took it up again within four frames, the head 27 cm > 7)
//   seam    frames over which a clip's end is led into its start (every second stride it jumped 9 cm at the hips, 44° at the
//           free forearm); centre, 0..1: his hips over the line he runs on (they went 8 cm to its right); round, 0..1: how
//           far the corners of the clip's 24 poses a second are rounded (the free hand, run 16 cm > 10, sprint 29 > 16)
//   land    1: the footfall below
//   guard   s: how soon the guard has both arms of a man who was running, and gives them back; brace, 0..1: how much of its
//           dip he comes in with. (Raised out of a run the blade turned over 47° in one frame > 17, the free hand jumped
//           36 cm onto the grip > 13; let go on the move the blade went 96° > 23, that hand 48 cm > 23, his head 20 > 5)
export const RUN_FLOW = Object.freeze({
  a: Object.freeze({ heavy: 10, legs: 5, hold: 22, light: 8, slash: 9, out: 12, solver: 3, drift: 2.5, settle: 8, sleeve: 2, mix: 10, seam: 5, centre: 1, round: 0.5, land: 1, guard: 0.18, brace: 0.2 }),
});
// THE RUN'S FOOTFALL (`land`). The clip has the left foot flat on the floor at the top of his bounce, a tenth of a second
// before the hips come down on it, so it skidded along with him first (7 cm in one frame of the run, 10 of the sprint). Each
// foot is held off the floor as it comes down: up, m, at most, over the phases of a step pair from, top (most) and down
// (tripoClip.js landing, TripoFeet): it touches the floor with the hips, 3.5 and 3.8 cm.
export const RUN_LAND = Object.freeze({
  L: Object.freeze({ from: 0.15, top: 0.37, down: 0.48, up: 0.068 }),
  R: Object.freeze({ from: 0.8, top: 0.9, down: 0.965, up: 0.025 }),
});
const id = (() => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get('runFlow') : null;
  } catch {
    return null;
  }
})();
/** The option in use ('0': the run and its joins as before). */
export const RUN_FLOW_ID = Object.hasOwn(RUN_FLOW, id ?? '') ? id : '0';
/** Its numbers, or null. */
export const runFlow = () => RUN_FLOW[RUN_FLOW_ID] ?? null;
