import { lookOf } from './lookSwitch.js';

// A PUNCH THAT GOES STRAIGHT (`?straight=0|a`, the Lab's LOOKS row; ADR-straight-punch). The owner (2026-11-30) of Tian
// Lei's Snap Jab: "needs to be a straight attack, right now its an angle attack"; of Wen Yao's Fox Bite: "make the right
// arm be straight more, not so curved". Measured 2026-12-22 on what ships: both arms were straightened at the contact
// key alone (ADR-248, ADR-249), so
//   - the jab's fist bowed 13 cm to his right on the way in and swung 36 cm out to his left on the way back: what the
//     contact had been turned by was added to the keys after it too, though his chest had turned back by then;
//   - the bite ended its dash 1.0 m from the hero, closer than his arm is long, so the fist met him with the elbow at
//     119 degrees; then it carried on across his own centre line and stood there bent (124 degrees) for a fifth of a
//     second, the pose the eye keeps. Every cross, jab and palm of his held that same bend.
// `a`: the fist goes out and comes back along one line, his to the hero; a straight blow is held long before it is drawn
// back; the bite stops at arm's length. Windups, impacts, zones and damage as they are. '0' = as before; `a` is the owner's
// pick ("Cleaner moves", 2026-12-22).
export const straightOn = () => lookOf('straight', '0') === 'a';

export const LINE = Object.freeze({
  // Tian Lei's Snap Jab: where the fist is at each key [u, up, z] (m: `up` over the shoulder, `z` ahead of him, on his
  // centre line; u 1 = the contact, the straight limbs' own): a hand's breadth of draw, out, and back the way it came
  jab: Object.freeze([Object.freeze([0.5, 0.05, 0.41]), Object.freeze([0.75, 0.03, 0.6]), Object.freeze([1.6, 0.02, 0.66]), Object.freeze([2.0, 0.05, 0.5])]),
  elbow: Object.freeze([0.45, -0.9, -0.2]), // the way its elbow points: under the fist, not out to the side
  // Wen Yao's straight blows: x the arm's length from the shoulder after the contact [until u, length]: long through the
  // hold, then drawn back
  hold: Object.freeze([Object.freeze([1.7, 1.03]), Object.freeze([9, 0.92])]),
  biteStop: 1.24, // m from the hero the Fox Bite's dash ends (was 1.0)
});
