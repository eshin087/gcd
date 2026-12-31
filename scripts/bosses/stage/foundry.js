// What Anselm's moves are set up with before they can start (film.js, meter.mjs, the review's recorder): a move that takes a piece of
// the arena gets him and the hero where one is in reach, with the hero straight ahead of him; and every move is played in the dress
// of its phase (the tool sets the number alone: his shell, his guns and his skin turn at a change's impact). `before` runs with both
// on their marks, one frame before the move; ctx: { g: the game, d: the boss, tick(n), stand(x, z, yaw): the hero, phase }. No
// imports: the page loads this file by itself.

/** What is left of his bar in the middle of each phase (his shell reads it). */
const LEFT = [1, 0.7, 0.42, 0.12];

function dress(d, phase) {
  if (d.dressPhase === phase) return;
  d.dressPhase = phase;
  d.shell?.setPhase?.(phase);
  if (d.maxHp > 0) d.hp = d.maxHp * (LEFT[phase - 1] ?? 1);
}

/** Both put down with the pieces of the set back in their places: him at (x, z), the hero `ahead` m before him. */
const at = (x, z, ahead) => ({ g, d, tick, stand }) => {
  g.world?.restore?.();
  g.world?.forest?.foundry?.reset?.();
  if (d.parts?.terrain) d.parts.terrain.paced = false;
  for (let i = 0; i < 24; i++) {
    d.position.set(x, 0, z);
    d.yaw = 0;
    stand(x, z + ahead, Math.PI);
    tick(1);
  }
};

const PLACES = {
  offertory: { dist: 7, before: at(4, -6, 7) }, // (a gas tank within a hop of him, none beside the hero)
  crucible: { dist: 7, before: at(3, -3, 7) }, // (a full ladle over the hero's side of the floor)
  relic: { dist: 5 },
  prostration: { dist: 6, before: at(6, -3, 6) }, // (a pier that reaches the hero when it falls)
  diesIrae: { dist: 6, before: at(0, -3, 6) }, // (the organ whole)
};
const REST = ['pentecost', 'aspergill', 'vigil', 'absolution', 'triptych', 'choir', 'passingBell', 'kyrie', 'verdict', 'revelation', 'benediction', 'genuflect', 'layHands', 'layHandsLift', 'longWalk', 'rebuke', 'litany',
  'interdict', 'castOut', 'penance', 'lauds', 'anathema', 'sanctus', 'scourge', 'scourgeReel', 'requiem', 'votiveFist', 'rosary', 'descent', 'censerWheel', 'thurible', 'vespers', 'lastRite'];

export const stages = {};
for (const n of [...Object.keys(PLACES), ...REST]) {
  const P = PLACES[n] ?? {};
  stages[n] = {
    ...(P.dist ? { dist: P.dist } : null),
    before(c) {
      dress(c.d, c.phase);
      P.before?.(c);
    },
  };
}
