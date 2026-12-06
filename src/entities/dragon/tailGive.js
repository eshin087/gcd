// How much give the wyrm's tail has in its strikes (ADR-wyrm-glb, the owner's reviews 2026-12-05/06): the strike lays it
// out almost straight (rig/anim.js TAIL_STRIKE); these say how stiff that straight tail is. `?tailGive=a|b|c`
// (GCD_TAIL_GIVE in the headless suites): `b` the default, the owner's pick 2026-12-06 ("looks about right"); `a` round 5
// ("still too stiff"), `c` looser still (not picked). Each looser one has more of a whip:
// the tip may lag further behind the straight line (`grow`: the bend limit grows toward the tip, to at most `cap` rad),
// the drake's springs are softer in the strike (`stiff`, x the move's tailStiff) and the GLB's own tail spring is
// let go further from the drake's (`glbF`, `glbDev`: glbModel.js TAIL.weapon).
//   dev   [soft, max] rad a segment may swing from the straight rest shape, at the root (TAIL_STRIKE.dev)
//   curl  share of the move's coil kept in the rest shape (TAIL_STRIKE.curl)
//   flash s the tail blows' flash moves (TUNING.tailStrikeFlash is `a`'s; integ timing with GCD_TAIL_STRIKE=1)

export const TAIL_GIVES = Object.freeze({
  a: Object.freeze({ dev: [0.2, 0.45], curl: 0.25, grow: 0, cap: Infinity, stiff: 1, glbF: 1.6, glbDev: 0.45 }),
  b: Object.freeze({ dev: [0.2, 0.45], curl: 0.25, grow: 1.2, cap: 1.1, stiff: 0.65, glbF: 1.2, glbDev: 0.7 }),
  c: Object.freeze({ dev: [0.22, 0.5], curl: 0.3, grow: 2, cap: 1.3, stiff: 0.45, glbF: 1, glbDev: 1 }),
});

const pick = () => {
  const q = globalThis.location ? new URLSearchParams(globalThis.location.search).get('tailGive') : globalThis.process?.env?.GCD_TAIL_GIVE;
  return q && TAIL_GIVES[q] ? q : 'b';
};

/** The chosen give's name ('a' | 'b' | 'c'; default 'b'). */
export const TAIL_GIVE_NAME = pick();
/** The chosen give. */
export const TAIL_GIVE = TAIL_GIVES[TAIL_GIVE_NAME];
