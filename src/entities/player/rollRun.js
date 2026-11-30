// The roll's hand-over to the run (`?rollRun=`, ADR-roll-run). The owner (2026-11-30): "after the roll ends,
// theres a slight pause before the player enters the running animation. make it enter the running animation
// a bit faster".
//
// Measured (stick held through a forward roll, the fight stance): the ROOT never stops (it carries 4.6-6 m/s
// from the landing on, the run's own 4.6 after), so the pause is the pose alone. From ~0.40 s the roll lands in
// its sliding kneel (the pelvis ~0.51 m, the run's ~0.84-0.90) and holds it until the input lock lets the
// run in at 0.52 s (the state changes on the frame after: 0.533 s); the run then cross-fades in over 0.12 s
// from that frozen kneel, and the pelvis is back in the run's band at ~0.63 s. About 0.23 s on screen in which
// he neither rolls nor runs, while the ground slides by at run speed.
//
// The fix is visual only: the roll's timings (its i-frames, attackAfter, rollAfter, moveAfter: gameplay,
// docs/COMBAT.md) are unchanged. With the stick held as the roll lands, the run's own pose (anim.js loco, at
// the gait phase that matches the feet he lands on: the left planted ahead, the right behind) is blended over
// the roll's tail, so by the time the state lets him run he is already running; the run then takes over with
// no cross-fade and the foot planner picks the feet up mid-stride (the stance foot planted where it stands,
// the swinging one on the cycle's path). Released, the roll's tail is today's (the kneel, the settle to the
// stand).
//     b       the owner's pick (2026-11-30, from films of the three; the default in a page): from the end of
//             the turn (0.34 - 0.46 s), the kneel skipped: out of the ball into the stride, ~165 ms sooner
//     a       the run blends in over the kneel (0.40 - 0.52 s): he rises out of the landing into the stride
//     0       before: the kneel, then the run cross-fades in after the lock
//
// With no `location` (the headless suites) it stays '0', so the suites' measured motion does not move; the
// integ scenario `rollrun` plays b.
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};

export const ROLL_RUN_IDS = Object.freeze(['0', 'a', 'b']);
export const ROLL_RUN_NAMES = Object.freeze({
  0: 'the kneel, then the run fades in after the lock (before)',
  a: 'the run blends in over the kneel: up out of the landing into the stride',
  b: "from the end of the turn, the kneel skipped (the owner's pick, the default)",
});
/**
 * Each: the roll's clock (s) over which the run's pose comes in [t0, t1] (smoothstep), the gait phase set as
 * the blend begins (`ph`: the left foot's; 0 = its heel strike, so ~0.85 lands it as the blend is half in),
 * how fast the blend follows the stick (`rate`, 1/s: released early, the roll's own pose comes back) and from
 * how far in the blend is kept when the stick is let go (`commit`, of the [t0, t1] smoothstep: he stops out of
 * the run instead of sinking back into the kneel).
 */
export const ROLL_RUN = Object.freeze({
  a: Object.freeze({ t0: 0.4, t1: 0.52, ph: 0.86, rate: 14, commit: 0.3 }),
  b: Object.freeze({ t0: 0.34, t1: 0.46, ph: 0.84, rate: 14, commit: 0.3 }),
});
/** In a page: the owner's pick, b (2026-11-30). */
export const ROLL_RUN_DEFAULT = 'b';
const pick = (v, d) => (ROLL_RUN_IDS.includes(String(v)) ? String(v) : d);
const S = { mode: typeof location !== 'undefined' ? pick(q('rollRun'), ROLL_RUN_DEFAULT) : '0' };
export const rollRunMode = () => S.mode;
/** The numbers of the mode now set, or null (today). */
export const rollRunTune = () => ROLL_RUN[S.mode] ?? null;
/** Lab / tests: switch live. Returns the id now set. */
export function setRollRun(id) {
  S.mode = pick(id, '0');
  return S.mode;
}
