// A CLIP'S TWIN (`?anatomy=poses`; ADR-boss-anatomy): what the body a duelist is drawn with plays in place of a clip, on the
// same clock. The fight goes on being read off the old keys (his hurt spheres are where they were), so a wind-up that shows
// nothing, a cut that turns back at its contact or a guard with a hand through the hat can be posed anew without a number of
// the fight moving. What binds a twin: the hand, foot or blade that strikes is within a few cm of the old one at the contact and
// at a release, and it is as long.
//
// Where to put one, the first that has something wins (realise.js; `drawn` is makeRealise's):
//   drawn.moves[name].beats[i]   i: the beat's place in the move's list; `recovery` for its recoveryKeys
//   beat.drawnKeys               beside the beat's `keys` in the move data
//   twin(keys, drawn)            hung on the keys themselves (the beat's `keys`, or the ones a switch gives instead): a generator
//                                of cuts (spinKeys, thrustKeys ...) does it once for all the moves that use it
//   drawn.each                   asked for every beat that has none of these
// Each is a list of keys [[u, pose], ...] (null: the old ones), or a function (old, beat, beats, phase) of the keys he ships with
// this time that gives one (a recovery's: (old, move, phase)): the way to make a new wind-up and leave the contact as it is is
// (old) => [...mine, ...old.filter(([u]) => u >= 1)].
// A key may name its moment by the clock instead of its u: `s`, seconds from the beat's contact (before it: negative). The beat's
// keys are all given so then: no hold is added to them and nothing moves them (a wind-up that goes on through a bait hold, a
// flight whose moments are gravity's). `up` in a pose is how high he is drawn over the floor (m, linear from key to key; a move
// that gives it at all gives it for every blow that lifts him): the fight's own lift leaves the floor in the hold before the leap
// and is back on it within a tenth of a second.
// And `drawn.set(phase)`: the pose set (poses.js) the twins of that phase are made with, when his guard is another one too; every
// move has a twin then, the untouched ones on their old keys.

/** `keys` for the fight, `drawn` for the eye. */
export function twin(keys, drawn) {
  Object.defineProperty(keys, 'drawn', { value: drawn, enumerable: false, configurable: true, writable: true });
  return keys;
}

/** The twins of a table of clips (a boss's CLIP: guards, reactions, the entrance): `make(name, clip)` gives the clip the drawn body
 *  plays for that one (compiled by the drawn set, as long as the old one), or nothing. Returns the table. */
export function hangTwins(CLIP, make) {
  for (const name of Object.keys(CLIP)) {
    const c = CLIP[name], t = c && make(name, c);
    if (!t) continue;
    if (Math.abs(t.dur - c.dur) > 1e-6) throw new Error(`twin of ${name}: ${t.dur} s for ${c.dur} s`);
    for (const k of Object.keys(c)) if (!(k in t)) t[k] = c[k];
    t.name = c.name;
    c.drawn = t;
  }
  return CLIP;
}
