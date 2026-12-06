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

// How the tail comes to rest after a strike (rig/anim.js TAIL_STRIKE.settle; the owner, 2026-12-06: B "still wiggles
// instead of naturally coming into a stop", then round 7's settle "stops too dead"). `?tailSettle=a|b|dead|0`
// (GCD_TAIL_SETTLE): once nothing drives the tail (its rest shape's tip slower than drive[0] .. drive[1] m/s: the swing
// or the turn is over), in a strike and for `hold` s after it, the drake's tail springs are damped up to `zeta` (from
// 0.5) and the GLB's up to `glbZ`, coming in at `rate` 1/s; `0` no settle (round 6, the wiggle).
//   a     one swing back, then it fades (the default, the owner's pick 2026-12-06)
//   b     softer still: two swings fading (not picked)
//   dead  round 7 (stops without a swing back, "too dead")
export const TAIL_SETTLES = Object.freeze({
  a: Object.freeze({ zeta: 1.1, glbZ: 1.0, drive: [12, 30], hold: 1.5, rate: 8 }),
  b: Object.freeze({ zeta: 0.85, glbZ: 0.8, drive: [12, 30], hold: 1.5, rate: 6 }),
  dead: Object.freeze({ zeta: 2.2, glbZ: 1.8, drive: [12, 30], hold: 1.2, rate: 25 }),
  0: Object.freeze({ zeta: 0.5, glbZ: 0.5, drive: [12, 30], hold: 1.2, rate: 25 }),
});
const pickSettle = () => {
  const q = globalThis.location ? new URLSearchParams(globalThis.location.search).get('tailSettle') : globalThis.process?.env?.GCD_TAIL_SETTLE;
  return q && TAIL_SETTLES[q] ? q : 'a';
};
/** The chosen settle's name ('a' | 'b' | 'dead' | '0'; default 'a', the owner's pick). */
export const TAIL_SETTLE_NAME = pickSettle();
/** The chosen settle (a copy: the Lab / console may tune it live). */
export const TAIL_SETTLE = { ...TAIL_SETTLES[TAIL_SETTLE_NAME] };
