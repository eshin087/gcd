// The blade against shots (ADR-shot-cut): every number of it. Times in seconds, distances in metres.
// The Lab's sliders write into SHOTCUT.window / dmgK / duel.beatK (dev/shotCutPanel.js); the rest is edited here.
//
// The rule: a swing MEETS a shot when the BLADE crosses the shot's way as the shot gets there. The blade is
// there for one instant of a swing (`cross`), so a press that is close is helped: the swing hurries to a shot
// that would beat it, or waits a breath for one a little behind it, and the steel and the shot come together.
// Too early or too late and the shot lands as ever.
export const SHOTCUT = {
  window: 0.16, // the kindness of it (Lab: strict 0.10, normal 0.16, easy 0.24)
  after: 0.75, // x window: s after the blade has crossed that a shot running into its cut still counts (and how long a swing waits for one)
  carry: 0.22, // s longer for the shots right behind one it has met
  flow: 0.05, // s after its cut is through that a light which met a shot may be followed by the next, with more shots close behind
  lean: 1.3, // m to a side at most that a swing finds a shot (the cut itself is always on the steel that is seen)
  near: 0.55, // m at most that a second shot in the same swing is moved to where the blade went by it
  graze: 0.4, // m between the steel and the skin of a shot, at most, for the blade to go through it in passing
  hurry: { light: 2.2, heavy: 2.6, charged: 2.2 }, // x at most: a swing already begun quickens to a shot that would beat it
  tarry: 0.4, // x at least: and slows to one a little behind it
  // s after the end of the windup that the blade passes straight ahead of him, for a swing whose way is not in the
  // measured table (sweeps.js: the thrusts, another hero), and m from him that it meets the shot
  cross: { light: 0.045, slam: 0.09, heavy: 0.035, charged: 0.1 },
  meet: { light: 1.95, heavy: 2.6, charged: 2.2, edge: 0.75 }, // (`edge`: of the way from hilt to point that a light takes it at, when the way is known: far enough out that the shot is seen whole beside him, not on him)
  // the heavy at a shot (`lead` s from him at most; still in the boss's hand: `room` m between them) is a lunging swing
  // (combat.js SWAT), and so is the charged one: all of the lunge if there is time for it with the swing at `k` x its speed,
  // else as much of it as there is
  swat: { lead: 0.95, k: 2.1, room: 2.6, beam: 0.7, aside: 0.9 },
  // what a swing is going for comes to the very place its blade will be at: over the last `from` s, bent `far` m at most
  // (`by`: and what flies by is bent this far, at most, to where the blade goes past it: a swing into the thick of them goes
  // through one after the other)
  draw: { from: 0.3, far: 1.4, by: 1 },
  // pressing on and on is not timing: a swing begun within `gap` s of one that met nothing (no shot, no
  // foe) has its window x `k`, and no help. A breath between two presses and it is whole again.
  mash: { gap: 0.35, k: 0.25 },
  dmgK: 1, // x every returned shot, beam and green blow (Lab)
  reach: { light: 1.9, heavy: 2.7, charged: 3.1, top: 3.2, slack: 0.45 }, // m from his chest (the shot's radius added); `slack`: m past the point of a swing that goes out to its shot
  arc: 1.9, // rad either side of his facing the blade covers
  // a light or heavy press turns him to the shot about to arrive (within `lead` s), whatever he aims at
  aim: { lead: 0.55, near: 7 },

  // a perfect LIGHT: cut in two; the halves go on past him
  light: { stop: 0.06, guard: 6, gain: 3, hail: 0.42 }, // gain: at most, the green a swing earns (a clump of embers); hail: s after one of a gun's rounds that the next of them find his blade there too
  // a perfect HEAVY: the shot itself, sent back. `min` m/s at least, else x `speedK` its own; damage x its weight; `shove` m it
  // knocks him back
  heavy: { stop: 0.1, shove: 1.3, damage: 80, posture: 26, min: 34, speedK: 1.7, guard: 8 },
  // a perfect CHARGED heavy ([a tap of a charge, a full one]): held on the steel `stop` s, giving `slide` m of ground to it, then
  // off at once at full speed; time slows where it lands (`moment.back`), and one thrown by `falls` of a charge ends on a knee
  charged: { stop: [0.13, 0.2], slide: [0.1, 0.24], falls: 0.6, damage: [125, 215], posture: [44, 75], min: [46, 62], speedK: 2.4, guard: 14 },
  extra: 0.5, // x each further shot one swing sends back

  // THE GREEN: every shot answered feeds the flame on his sword. It grows by `at` (a level at each), stays
  // until the next light or heavy that lands on the boss, and goes into him with it. A blow that hurts him puts
  // it out.
  power: {
    at: [1, 3, 5, 8, 12], cap: 15,
    damage: [20, 20], // [once, a shot]
    posture: [8, 5],
    kind: { light: 1, heavy: 1.25, charged: 1.5 }, // x, by the blow that lets it go
    look: 'a', // what it does in him (green.js; `?greenHit=`, the Lab's GREEN row)
  },

  // A BEAM. One of his smaller ones is done with in one hit: a light cuts it off, a heavy sends all of it back. His
  // ultimate, and his giant orb, are too big for that: met in time (a guard, a light or a heavy, just as they get to him),
  // they start THE CLASH. He holds it split on his sword; bright surges run down it, faster and faster; a light in time cuts
  // one and takes him a step closer, into another guard; a heavy on any of them calls for the end of it, and so does the last
  // cut: all the boss has left comes at once, and the one big swing that meets it sends it home, the harder the more he had cut.
  // One surge missed, and it breaks over him.
  duel: {
    ahead: 1.22, // m from his chest to where a swing goes through it
    beatK: 1, // x the time between surges (Lab: 1.25 slow .. 0.8 fast)
    cuts: { great: 5, orb: 3 }, // lights that it takes to its end: one for each of his holds (hold.js)
    beats: [0.9, 0.78, 0.68, 0.6, 0.54], // s to the first surge, and from each to the next
    flare: 0.18, lead: 0.42, // s it swells in the boss's hands, then s it takes to the blade: the cue
    early: 0.07, lateBy: 0.2, // s: the blade's crossing round its arrival
    wait: 0.18, // s a beam's head waits on a swing already in its windup
    comes: 0.07, // s its head takes from his hands to the steel then, to the eye: there as the blade is, not before
    // m from the one who pours it: any nearer, and it drives him out to there, `shoved` m at most [a small one, the great ones]
    room: [3.2, 7.5], shoved: [2, 3.5],
    climb: { close: 6, top: 1.2, orb: 0.2, first: 0.2 }, // m from him that the last cut is made at; m at most a cut carries him [and against the orb, that goes with him]; s the first step takes
    gives: [0.12, 0.55], // m he gives before a surge that gets to him [the beam, the orb: that is a weight, and it leans on him all the way from one cut to the next]
    gain: 2, // the green a cut earns
    guard: 5,
    stop: 0.085,
    near: 7, // m closer the camera holds while the clash with a beam lasts (the orb: not at all, or it would grow to the eye)
    split: { up: 0.9, out: 0.85, tilt: 0.4, throws: 0.85, wide: -0.15, flat: [0.35, 0.3], rise: [0.12, 1.15] }, // (`rise`: ... at least and at most: one that lay dead level over the picture would be ruled in the rows of its letters) its two halves, off the blade: m up, and out to either side, for each m on past him; (a small one) how much of that the steel aslant takes from one and gives the other
    // the last of it. s all he has left takes to go into the beam (as he holds it off, `swell` x as thick by then); s that takes down it to
    // the blade; s before that that an attack may be asked for (x moment.last, to the eye), to meet it: begun `lateBy` s after it is there
    // at most. x the beam's thickness, behind its front. As it swells it drives gcd back, to `apart` m from the one
    // who pours it, `skid` m at most, in `skids` s
    last: { pour: 0.5, run: 0.42, drop: 0.32, lateBy: 0.03, swell: 1.35, thick: 2, apart: 9.6, skid: 3.8, skids: 0.5 },
    // all of it on the steel (the great ones: while the world stands still): s; x as thick as it came; m it drives him back [a heavy, a full charge, the great ones]
    pile: { stop: [0.018, 0.034, 0.36], wide: [2.5, 2.9, 2.3], shoves: [0.08, 0.12, 0.4] },
    // met by nothing: s his hands still pour it onto him; m/s its end runs in after that; m/s it carries him off (that would die away by `decay`
    // 1/s), and m it throws him down
    over: { pours: 0.18, speed: 45, carries: 12, to: 7, decay: 6, throws: 5 },
    // sent back [the least, the most], by the cuts made (a small one: by the charge): m/s; m he is driven back; s he reels
    home: {
      great: { damage: [140, 320], posture: [90, 220], reel: [2.4, 4.2], back: [2, 4.6], speed: [46, 58] },
      small: { damage: [110, 260], posture: [45, 110], reel: [2, 2.6], back: [2.2, 3.4], speed: [50, 68] },
      heave: [0.02, 0.1], // s he heaves at it, the steel in the end of it, before it goes [a small one, a great one]
      rides: [0.24, 0.18], // s the front of a great one takes, from the blade to him, once that goes through: at full speed at once (shotCut.js `flung`)
      after: 0.1, goes: 34, // s its end comes after its front; m/s that runs on into him once the front is there
      step: [0.45, 0.95], steps: 0.18, // m he steps in behind that, and s that takes [as above]
      pins: 0.36, // s he is bent back over it from when it meets him, by the same clock: it has gone in, and out of his back
      star: [2.3, 3.4], // m of the star behind him as it meets him [as above]
      blades: [3.4, 5.4], broad: [0.22, 0.34], // m the longest of what comes out of his back, and half as broad as that is
    },
    out: 0.09, // s what is left of a small one takes to run in onto the cut
    off: 110, // m/s its two halves go on past him, each half as thick as it was
    missK: 0.7, // x the beam's first blow, when a surge is missed
  },

  // the big moments only (flow.cinematic)
  moment: {
    back: { slowmo: 0.5, dur: 0.26, zoom: 0, weight: 0 }, // a charged return, as it lands (never on its way: that is all speed)
    last: { slowmo: 0.35, dur: 0.6, zoom: 0, weight: 0 }, // the last of a clash on its way to him
    home: { slowmo: 0.42, dur: 0.5, zoom: 0, weight: 0 }, // ... as it lands (the camera is there already: `duel.near`)
  },
};

/** What a shot weighs (x the damage it goes back with), and how big its cut is drawn, by kind. */
export const SHOT_KINDS = {
  blast: { weight: 1, size: 1 },
  disc: { weight: 1.2, size: 1.2 },
  ember: { weight: 0.45, size: 0.7 },
  redOrb: { weight: 1.2, size: 1.1 },
  fireball: { weight: 1.6, size: 1.7 },
  bow: { weight: 1, size: 1 },
  push: { weight: 1.3, size: 1.4 },
  rock: { weight: 0.8, size: 0.9 },
  chunk: { weight: 1.5, size: 1.2 },
  slug: { weight: 0.4, size: 0.6 },
  bigSlug: { weight: 1, size: 0.8 },
  bolt: { weight: 1, size: 0.85 },
  round: { weight: 0.35, size: 0.55 },
  missile: { weight: 1, size: 1 },
  shell: { weight: 1.9, size: 1.5 },
  pearl: { weight: 1.2, size: 0.95 },
  cast: { weight: 1.3, size: 0.95 },
  glaive: { weight: 1.3, size: 1.1 },
};
