// THE HEAVY'S ENTRY (ADR-heavy-entry; the owner, 2026-12-05, of the attack audit on the Tripo model). Both `a` are the
// defaults: the owner picked them from the before / after films the same day ("Use the new grab", "Use the new charge").
// `?heavyGrip=0&chargeIn=0` gives back the motion before. The headless suites (no `location`) keep '0', as lightStep.js's
// switches do: the owner's pick is how the game looks, the sims' fights do not move.
//
// `?heavyGrip=0|a` Piercing Gale's windup (HEAVY[0], a tapped heavy; swings.js heavyThrust / heavyThrustGrip). The owner:
//   "his left hand needs to grab the sword naturally and smooth in a smooth transition before the sword goes back".
//   Measured (the move sheet, 0 .. 0.15 s): the grip goes straight back 46 cm in 0.13 s while the free hand, starting out
//   at his left hip, chases it and closes on it only at 0.15 s, behind his hip: it never takes the sword, it catches up
//   with a hand running away. `a`: a key at u 0.65 where both hands meet on the grip in front of him, the point still at
//   the foe; the draw back to the ribs follows (the same coil, the same timing of the blow).
// `?chargeIn=0|a` the way into the charge (a heavy held, combat.js CHARGE.hold). The owner: "the charge transition looks
//   weird as it looks like gcd is going to do a thrust. it should be a smooth arm and sword motion transition". Measured:
//   a held heavy press IS Piercing Gale's windup until the hold turns it into the charge (player.js `pending`), so for
//   0.3 s the grip goes back to the ribs, the point level at the foe (the thrust's coil), and then the charge cuts in
//   over 0.16 s and stands the blade up beside his head. `a`: a held press runs to the windup's gather (CHARGE_IN: wait, then a creep to cap
//   of the windup: with heavyGrip=a, both hands on the grip in front, the point forward) instead of the thrust's coil,
//   and the charge rises out of it over CHARGE_IN.blend s, one motion. A tap (released before the gather) is unchanged;
//   a press held past the gather and released before the charge gets the rest of the windup after the release.
const urlPick = (key, table, def = '0') => {
  try {
    if (typeof location === 'undefined') return '0';
    const q = new URLSearchParams(location.search).get(key);
    return q != null && Object.hasOwn(table, q) ? q : def;
  } catch {
    return '0';
  }
};
export const HEAVY_GRIP = Object.freeze({ 0: 'heavyThrust', a: 'heavyThrustGrip' });
const grip = urlPick('heavyGrip', HEAVY_GRIP, 'a');
/** Piercing Gale's clip (swings.js). */
export const heavyThrustClip = () => HEAVY_GRIP[grip];

// (wait: the share of the windup a held press runs to at full speed; then it creeps on at `creep` x up to `cap`, so the
// held pose never freezes (a frozen 0.13 s hold at the gather, the first film); a cap past ~0.45 lets the body's coil carry
// the grip back to his hip, the thrust's coil again, only slower (the second film))
export const CHARGE_IN = Object.freeze({ wait: 0.3, creep: 0.15, cap: 0.42, blend: 0.3 });
const chargeIn = urlPick('chargeIn', { 0: 1, a: 1 }, 'a') === 'a';
/** A held heavy press's attack clock after dt (W: its windup); `?chargeIn=0`: it runs to the coil (W) and waits there. */
export function pendingT(t, dt, W) {
  if (!chargeIn) return Math.min(W, t + dt);
  const w = W * CHARGE_IN.wait;
  return Math.min(W * CHARGE_IN.cap, t < w ? t + dt : t + dt * CHARGE_IN.creep);
}
/** The cross-fade into the charge, s (`?chargeIn=0`: 0.16). */
export const chargeBlend = () => (chargeIn ? CHARGE_IN.blend : 0.16);
