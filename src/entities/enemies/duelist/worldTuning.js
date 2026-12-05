// What a duelist's blows do to the world (ADR-107; world/breakTuning.js POWER scale: 1 fells a
// tree). Shared by the Ash Disciple and the Starless Lord; an actor's `T.world` overrides fields.
export const DUEL_WORLD = Object.freeze({
  per: 40, // a blade's blow: its damage / per (a cut of 12 → 0.3, an overhead of 24 → 0.6)
  red: 1.25, // a red blow bites harder
  crescent: 0.35, // a crescent of sword qi / red light stopped by cover
  push: 0.6, // the wall of force goes through: what it meets is thrown down ahead of it
  stone: 0.7, // a torn stone stopped by cover
  bigStone: 1.6, // the great stone breaks through
  glaive: 0.5, // the returning blade cuts through
  bolt: 1.5, // Void lightning on the cover the hero stands behind
  grip: 3, // the Crushing Dark closes on the cover instead: it is crushed
  strike: 1.2, // a called bolt / the Dark Star where it lands
  crush: 1.0, // the grip's crush on the floor under the hero
});

/**
 * The mark a duelist's blow leaves on the FLOOR (world.groundBlow → scars.mark; brain.js _groundOf).
 * A beat's own `groundMark: { kind, power, len, r, fwd, side, arc }` wins (`groundMark: false`: none);
 * else it is read from the beat's shape: a landing (a leap, a dive, a lift that comes down at the
 * impact) a slam (a cut when the blade ends low), a heavy ring a slam (at his feet's reach: an ankle
 * sweep a scuffed arc round him), a big ring (>= `bigRing` m: a form's shock) a blast, a blade that
 * ends low (its pose's blade elevation <= `low` rad at or after the impact) a gash, a long dash
 * (>= `dash` m) a furrow behind him. Power = the blow's world power (damage / per, a red x red) x the
 * kind's factor here. An actor's `T.marks` overrides fields.
 */
export const DUEL_MARK = Object.freeze({
  low: -0.55,
  bigRing: 4,
  dash: 3.5,
  slam: 1.7,
  cut: 1.6,
  sweep: 1.2,
  blast: 1.2,
  skid: 0.7,
  thrust: 1.6,
  cutLen: [1.1, 2.4], // m: a gash, by the blow's reach
  skidLen: [1.0, 2.4], // m: a dash's furrow (its last stretch)
  sweepArc: 0.7, // of a full turn: an ankle sweep's scuffed arc
});

/**
 * THE SLAM (`?slam=a`, ADR-arena-throws; duelist/slam.js): the hero's charged cleave and his riposte's last
 * blow throw a duelist back, and a piece of the set in his way takes his body. An actor's `T.slam` overrides
 * fields. Every distance in metres, every time in game seconds.
 *   dist     [m at slam 0, m at slam 1]: how far the blow throws him (the cleave: its charge 0 .. 1; the
 *            riposte: 1)
 *   time     s the throw takes (fast out, easing to a stop: `ease` the power of the ease-out)
 *   pad      m past his body's radius that the path is swept with (he meets a piece where its collider
 *            stops him)
 *   y        m: the height his body strikes the piece at (its bites land on his back's height)
 *   power    [POWER at slam 0, at slam 1]: his body on the piece (1 fells a tree, 2.5 the dive's crash; a full
 *            charge breaks a courtyard pillar, hp 2.4; a colossus's upper half has 6: it chips and holds)
 *   through  share of the rest of the throw he keeps after breaking through a piece
 *   bounce   m he rebounds off a piece that held, over `bounceT` s
 *   extra    s more he stays open after a crash (his stagger starts over at the crash, plus this)
 *   blend    s the cross-fade back into the stagger's start at the crash
 *   stop     s the crash's hit-stop (the hero's blow already had its own)
 *   shake    the crash's camera shake (a shake only: no snap, no rotation; the hit-feel camera layers were scrapped 2026-12-02)
 *   jolt     his body snapped forward off the piece (react.js strength, 0 none)
 *   skid     POWER of the furrow his feet leave (world.groundBlow 'dash'; under `skidMin` m of travel, none)
 *   mark     POWER of the mark where he hits a piece (world.groundBlow 'slam' at his feet)
 */
export const DUEL_SLAM = Object.freeze({
  dist: Object.freeze([1.6, 3.0]),
  time: 0.42,
  ease: 2.2,
  pad: 0.2,
  y: 1.0,
  power: Object.freeze([1.4, 2.6]),
  through: 0.45,
  bounce: 0.35,
  bounceT: 0.22,
  extra: 0.25,
  blend: 0.16,
  stop: 0.07,
  shake: 0.35,
  jolt: 1,
  skid: 0.6,
  skidMin: 0.8,
  mark: 0.8,
});
