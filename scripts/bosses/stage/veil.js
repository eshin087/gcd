// What some of Bai Wuji's moves are set up with before they can start (film.js, meter.mjs, the review's recorder): the terrain moves
// take a piece of the crossing, one of them in 12 s, and two of them only what floats in his void. `before` runs with both on their
// marks, one frame before the move; ctx: { g: the game, d: the boss, tick(n), stand(x, z, yaw): the hero, phase }. No imports: the
// page loads this file by itself.
const free = ({ d }) => {
  const T = d.parts?.terrain;
  if (T) T.paced = false;
};
/** The void round them, its pieces come up out of the road. */
const inVoid = (c) => {
  free(c);
  c.d.domain?.toVoid?.();
  for (let i = 0; i < 200; i++) c.tick(1);
};
/** `?pick=last`: the last of the blows a beat is drawn from (behindYou, threeCount: the axe heel, red). */
const pick = ({ d }) => {
  if (!/[?&]pick=last/.test(globalThis.location?.search ?? '')) return;
  for (const name of ['behindYou', 'threeCount']) for (const b of d.kit.MOVES[name].beats) if (b.pick?.length > 1) b.pick.splice(0, b.pick.length - 1);
};
export const stages = {
  behindYou: { before: pick },
  threeCount: { before: pick },
  curbPull: { before: free },
  bringDown: { dist: 6, before: free },
  theOrbit: { dist: 6, before: free },
  roadItself: { dist: 6, before: free },
  overhead: { dist: 6, before: inVoid },
  castOff: { dist: 6, before: inVoid },
};
