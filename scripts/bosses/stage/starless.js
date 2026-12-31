// What Varr Nihil's moves are set up with before they can start (film.js, meter.mjs, the review's recorder): the ones that take a piece
// of the crater get it whole again, and him and the hero where one is in reach (src/dev/training.js TERRAIN, tests/integration/lord.mjs):
// a tall shard whose fall would reach the hero, or floor all round him with nothing on it. `before` runs with both on their marks, one frame
// before the move; ctx: { g: the game, d: the boss, tick(n), stand(x, z, yaw): the hero, phase }. No imports: the page loads this file by
// itself.

/** Him at (bx, bz), the hero at (hx, hz) and in front of him, the crater put back whole. */
const at = (bx, bz, hx, hz) => ({
  dist: Math.hypot(hx - bx, hz - bz),
  before({ g, d, tick, stand }) {
    g.world?.restore?.();
    const yaw = Math.atan2(hx - bx, hz - bz);
    for (let i = 0; i < 24; i++) {
      d.position.set(bx, 0, bz);
      d.yaw = yaw;
      stand(hx, hz, yaw + Math.PI);
      tick(1);
    }
  },
});

export const stages = {
  voidHurl: at(0, -4, 0, 4.5), // (the stones that hang in the air are all there)
  glassRain: at(0, -4, 0, 4.5),
  crownFall: at(2, -2, 8.6, 4.4), // (2 m from a shard as tall as two of him)
  plateHalo: at(0, -4, 0, 4.5), // (four whole plates round the hero)
  plateRupture: at(0, -4, 0, 5),
};
