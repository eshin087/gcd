// What Xin Yi's moves are set up with before they start (film.js, meter.mjs, the review's recorder), so that each is seen as the
// fight plays it: phase 1's gear (one hand behind his back, or both out: neither tool sets it), a bolt hung before him for Sent
// Back, a side for the strafes, one of the two endings of a move that draws one, an upright within his reach for Borrowed Wall.
// `?pick=` on the page (film.mjs --query=...&pick=) or GCD_PICK for the meter asks for an ending or a side: kick | heel (the wall; with
// -floor behind it: none in reach), fist | pass (the flight), left | right (the strafes).
// ctx: { g: the game, d: the boss, tick(n), stand(x, z, yaw): the hero, phase }. No imports: the page loads this file by itself.
const pick = () => new URLSearchParams(globalThis.location?.search ?? '').get('pick') ?? globalThis.process?.env?.GCD_PICK ?? '';
const wait = (tick, n) => { for (let i = 0; i < n; i++) tick(1); };

/** Phase 1's gear, taken up before the move (his guard needs a moment to change). */
const gear = (g) => ({ d, tick, phase }) => {
  if (phase !== 1 || !d.debug.setGear || d.gear === g) return;
  d.debug.setGear(g, true);
  wait(tick, 30);
};
/** The next `trigger` of this move asks for the ending wanted (`ask`), once. */
const ending = (d, ask) => {
  const own = d.debug.trigger;
  d.debug.trigger = () => { d.debug.trigger = own; return ask(); };
};
/** A strafe goes toward the middle of the hall from where he starts: `left` has him start 3 m to his own right. */
const side = ({ g, d, stand }) => {
  if (pick() !== 'left') return;
  const lx = Math.cos(d.yaw), lz = -Math.sin(d.yaw), p = g.player.position;
  const hx = p.x - 3 * lx, hz = p.z - 3 * lz;
  d.position.x -= 3 * lx;
  d.position.z -= 3 * lz;
  stand(hx, hz, d.yaw + Math.PI);
};
/** An upright beside them (a tool with no arena has none: he plays it off the floor there). */
const upright = ({ g, d, stand }) => {
  const near = (b) => Math.hypot(b.x, b.z);
  const all = (g.world?.destructibles?.list ?? []).filter((b) => b.state === 0 && !b.absent && !b.floor && b.h > 1.6 && b.r > 0 && b.r < 0.8);
  const b = all.sort((p, q) => near(p) - near(q))[0];
  if (!b || /floor/.test(pick())) return;
  const s = Math.sign(b.x) || 1, hx = b.x - s * 4.9;
  d.position.x = b.x - s * 2.9;
  d.position.z = b.z - 3;
  d.yaw = Math.atan2(hx - d.position.x, b.z - d.position.z);
  stand(hx, b.z, d.yaw + Math.PI);
};

const one = { before: gear(1) }, two = { before: gear(2) };
export const stages = {
  lesson: one, stairKick: one, idleHand: one, threeOnAir: one, skyTurns: one, craneWater: one, moonOver: one, oneRoof: one, brushOff: one,
  lowWind: one, snapHands: one, quickFoot: one, answer: one, streakHands: one, secondHand: one,
  // (these three belong to the second gear in phase 1: wokenOne.js)
  hundredHands: two, longLesson: two, stormStep: two,
  wallStep: { before: (c) => { gear(1)(c); upright(c); if (/kick|heel/.test(pick())) ending(c.d, () => c.d.debug.wall(/heel/.test(pick()) ? 'heel' : 'kick')); } },
  leaveFloor: { before: ({ d }) => { if (/fist|pass/.test(pick())) ending(d, () => d.debug.flight(pick())); } },
  ironRain: { before: side },
  ironLeap: { before: side },
  // (refused until a bolt he stopped hangs before him)
  sentBack: { before: ({ d }) => { d.debug.hold(3); } },
};
