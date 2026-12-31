// THE BOSSES' BODY, its numbers (bossBody.js; `?bossBody=`; ADR-boss-body). Angles in radians, lengths in
// model metres, times in seconds of game time. Signs: yaw + turns his front to his left, pitch + leans him
// forward, sink + lowers his hips, shift + carries them toward where he faces.
//
// A blow's `turn` (-1..1) is the way its striker travels round him (+ from his right to his left; a thrust or
// a punch turns by the side that throws it), `fwd` (0..1) how much of it goes straight out, `down` (-1..1) how
// much of it falls (+) or rises (-): read off the move's own clip, so no move carries data of its own here.
export const BODY = Object.freeze({
  // how much of the layer each boss takes: his weight and his manner (Bai Wuji is untouched and shows little; Lu
  // Wusheng's draw is one still man and one cut)
  kits: Object.freeze({
    ashDisciple: 1, starlessLord: 1.1, ascendant: 0.9, thousandFox: 0.95, sheathed: 0.6,
    wokenOne: 0.9, halcyon: 0.9, untouched: 0.6, saint: 1,
  }),
  // the drawn body: his lean goes out of the sword arm as the point it digs into the floor comes round, over so much of its height (m)
  round: 0.3,
  // how far the body goes behind a blow (nobody changes size): `a` close to the moves as they are, `b` the same movement, so far that it reads
  // from the game's camera (58 degrees down: a lean, a shift and a drop show there, a twist hardly). x of `chain`'s
  // turns, leans, drops and shifts, and the most each may come to (`tilt` rad, `drop` and `far` m); `kick`: behind a kick,
  // which stands on one leg: the hips go no further than with `a`
  how: Object.freeze({
    a: Object.freeze({ turn: 1, lean: 1, sink: 1, shift: 1, tilt: 0.42, drop: 0.14, far: 0.14 }),
    b: Object.freeze({
      turn: 1.2, lean: 2.2, sink: 1.7, shift: 2.1, tilt: 0.62, drop: 0.2, far: 0.24,
      kick: Object.freeze({ turn: 1.1, lean: 1.6, sink: 1, shift: 1, tilt: 0.55, drop: 0.14, far: 0.14 }),
    }),
  }),
  // both hands belong to one thing whatever the pose says (Lu Wusheng: the hilt and the scabbard)
  bothHands: Object.freeze(new Set(['sheathed'])),

  // the springs that carry each part: [rad/s, damping]. `drive`: a step is 70 % done in 0.1 s. `home` (`?anatomy=trunk`): `by` over
  // the time the hips, the chest take to go home (trunk.js), rad/s, no less than `least`, no more than `most`
  spring: Object.freeze({ coil: [10, 1], drive: [25, 1], through: [16, 0.72], rest: [7.5, 0.85], home: Object.freeze({ by: 3.9, least: 11, most: 24 }), off: [15, 1], pin: [26, 1], land: [36, 1] }),

  // ---- `chain`, first half: the move's own turn read ahead, s: the hips, then the chest, then the hand on the move's
  // clock. `most`: the furthest that takes them (rad: the hips' turn, the chest's, the chest's lean)
  ahead: Object.freeze({ hip: 0.07, chest: 0.035, most: [0.5, 0.35, 0.22] }),

  // ---- `chain`, second half: the body throws the blow. It winds away from it, the hips go first, the chest a moment
  // after them, the hand and the blade stay exactly where the move has them; past the contact the body carries on
  chain: Object.freeze({
    // the wind-up: turned away from the blow, the weight sunk over the back foot
    coil: { hip: 0.3, chest: 0.5, sink: 0.05, shift: -0.085, pitch: -0.05, creep: 0.3 },
    // the drive: the hips ahead of the chest, up out of the legs and forward
    drive: { hip: 0.36, chest: 0.16, sink: -0.008, shift: 0.065, pitch: 0.05 },
    // past the contact the body carries on: the chest over the line, the weight dropped onto the front leg
    carry: { hip: 0.3, chest: 0.42, sink: 0.075, shift: 0.085, pitch: 0.12 },
    // a falling blow (x down): stretched up and back first, then folded over it
    fall: { coilPitch: -0.16, coilSink: -0.05, pitch: 0.2, sink: 0.025, roll: 0.12 },
    // a rising one (x -down): sunk under it first, then opened up
    rise: { coilPitch: 0.16, coilSink: 0.045, pitch: -0.16, sink: -0.07 },
    // a straight one (x fwd): over the front foot
    out: { pitch: 0.05, shift: 0.025 },
    // a cue'd blow (blue, red, black) is read by a pose that is held: the body is in it by `u` of the wind-up, as the move is
    // (tellPose.js; a spring of `by` / that time, rad/s, `most` at the most), and only his weight goes on sinking. The blow
    // before it is let go of after `share` of the time between the two at the most, or its follow-through runs into the pose;
    // `size`: with little time to wind up ([s, s] -> [least, 1]) he winds up less, or he is still moving when it should stand
    held: { u: 0.36, by: 4.6, most: 34, share: 0.22, size: [0.4, 0.9, 0.1] },
    // when: the drive starts `lead` of the wind-up before the contact ([least, most] s), the chest `lag` s after the
    // hips; the body carries on through the contact for `through` s (at most `share` of the time to the next blow)
    lead: 0.42, leadS: [0.09, 0.155], lag: 0.035, through: 0.17, share: 0.42,
    // how big, by the time it has to wind up ([s, s] -> [k, 1]), a quick blow's and a cue'd blow's factor
    size: [0.24, 0.6, 0.5], quick: 0.8, heavy: 1.15, feint: 0.8,
    // what a clip already does counts: this much of a turn (hips, chest, rad), of a lean (rad) and of a drop (m) is a
    // whole one, and at least `least` of the layer is always added
    whole: [0.55, 0.85, 0.6, 0.2], least: 0.3,
    // how much of the way the striking hand and its blade are drawn back with the chest in the wind-up, and how long
    // before the contact (s) they are home on the move's own path
    free: 0.75, home: 0.025,
    // a blade whose point is on the hero keeps its line while the hand is drawn back (cos of the angle off his front: from,
    // whole at): a thrust is read by its point
    aim: Object.freeze([0.55, 0.95]),
    // how much the hand that does not strike keeps to its own path (it trails the chest); the other hand is on the blow too
    // where it goes out with it at this much of its speed
    trail: 0.35, pair: 0.5,
    // a blow turned by the hero's guard: the body is thrown back the way it came
    rebound: { hip: -0.08, chest: -0.2, sink: 0.02, shift: -0.05, pitch: -0.09 },
    // a blow whose hand hardly moves (a spell, a stare): how fast (m/s) counts as nothing and as a whole blow
    speed: [1.2, 5],
    // a blow played from the model's own clip keeps that clip's body
    clip: 0,
  }),

  // ---- `hold`: nobody stands dead still. A breath under his footwork, a hard one through a long recovery and
  // while he is open (from `from` s of recovery on: nothing .. all of it; he is up again `up` s before it ends); the
  // wind-up keeps gathering (chain.coil.creep)
  hold: Object.freeze({
    breath: { period: 2.7, sink: 0.02, pitch: 0.034 },
    spent: { period: 1.25, sink: 0.032, pitch: 0.08, slump: [0.022, 0.05], from: [0.55, 1.0], ramp: 0.22, after: 0.3, up: 0.25 },
  }),

  // ---- `turn`: he turns to the hero like a man with weight. The root still snaps onto him (the blow's aim is the game's);
  // what is drawn follows it on a critically damped spring of `w` rad/s (90 % round in 3.9 / w s), at most `most` rad
  // behind: the chest, the hips and the head that much of the way behind, so the eyes lead and the hips come last. All of
  // it is gone `home` s before a contact. A root carried further than `jump` m in one frame is placed there, not turned
  turn: Object.freeze({
    w: Object.freeze({ ashDisciple: 15, starlessLord: 12.5, ascendant: 17, thousandFox: 18, sheathed: 13, wokenOne: 16, halcyon: 15, untouched: 15, saint: 12.5 }),
    most: 1.3, chest: 0.8, hips: 1.1, head: 0.45, home: 0.14, jump: 0.8,
  }),

  // ---- `joins`: one clip runs into the next with the speed he had (joins.js `c`, the owner's pick for the hero), and a
  // move takes over from the pose he was in across `share` of its first wind-up, `least` .. `most` s (0.1 s before: six
  // frames for a whole turn of the body). A blow stopped dead on a guard (`stop`) keeps none of its speed. `follow`: after
  // the hold on what the last blow of a move met, the pose shown catches up with its clip in `k` times the time it fell
  // behind, `most` s at the most (0.07 s flat before: a kick's foot was home in a frame)
  joins: Object.freeze({ share: 0.24, least: 0.1, most: 0.2, follow: Object.freeze({ k: 2.6, most: 0.18 }), stop: new Set(['recoil', 'caught', 'lock', 'reeling']) }),

  // ---- `lunge`: the step into a blow. As far as before and there at the same moment, but he gathers, springs and is
  // planted as it lands (bossBody.js `stride`); a way of `two` m (model: from .. whole) he takes at an even pace, two steps
  // long. His feet carry him there (BossBody.step): the one that is in front at the contact takes one long low step to its
  // place in the stance he strikes from and is down `land` s before the blow; it leaves the ground `front` of the wind-up
  // before that ([least, most] s); if the way is longer than the other leg can be left behind (`gather` m, model) that
  // one comes up first, to `slack` m short of its place. Under `least` m (model) of way there is no such step. How high
  // it goes: `how.step`, [flat, x its size].
  //   hop     a kick whose leg is up before he sets off: the leg he stands on skips after him, `air` s in the air and down
  //           `down` s before the blow, his hips `up` m higher on the way
  //   sweep   a foot that strikes low over the floor at more than `fast` m/s (in the clip's own frame) is a sweep: the
  //           clip's own from when it leaves its place until it is slower than `slow` again (`most` s to either side); a
  //           kick or a knee is on the clip's path within `join` of the time from there to the blow
  //   dash    the front foot takes one long step into it, down in its place as the blow lands: `air` s ([least, most], by
  //           how far it goes) off the floor, up to `pace` times as fast as any other step. Further than that, with a kick
  //           at the end of it, or in a dash of under `least` s (a draw), both feet go along with him off the floor and come
  //           down in their places for the blow within the last `touch` s: the front one with it, the other `after` s after
  //           it (the one he kicks from `land` s before). A wind-up that holds still for over `hold` s in the middle of its
  //           dash, less than `edge` of the way done: he edges in over the hold instead of a lurch and a freeze
  //   settle  the stance he strikes from, however he came to it: a foot further than `off` m (model: the front one, the other one
  //           of a lunge) from its place in it takes a quick step there, `pace` s a metre long, `air` s ([least, most]), if there
  //           are `least` s left; `long`: how straight (of its length) the back leg of a lunge is at the least, and that
  //           foot is set down `back` m further back than the clip has it
  //   carry   the drawn body is eased onto the hero at no more than this (m/s), however late the gap is found
  //   how     any other step goes to where he will be: as CLIP_STEP (anim.js), with `look` s of the way still to come. A foot
  //           he carries faster than `glide` m/s, or his move swings across the floor, is held `skim` m off it (up in `rise`
  //           s; one that sweeps `low` m: he strikes over a foot that is all but down) instead of gliding over it, and comes
  //           down in `down` s at least; carried `jump` m in one frame he is placed there, his feet with him. A foot in the
  //           air follows a spot that moves at `quick` m/s at most; one its clip lifts leaves from where it is drawn, `ease`
  //           s. `pivot`: his body turning over a standing foot takes it round on its ball once the toes point this far out,
  //           in (rad) from his hips. `whirl`: in a spin faster than this (rad/s), past this far round (rad), he steps round:
  //           the foot is not wound up under him. `stand`: he steps under himself: with the other foot in front of him too,
  //           this one comes down no further than this (m) ahead of his hips, or he would hang back over both his heels
  lunge: Object.freeze({
    two: [0.45, 0.9], least: 0.2, early: 0.8, gather: 0.42, slack: 0.3, land: 0.035, after: 0.035, touch: 0.11, front: 0.46, times: [0.22, 0.36], carry: 4.5,
    hop: Object.freeze({ air: 0.2, down: 0.1, up: 0.045 }),
    dash: Object.freeze({ air: Object.freeze([0.16, 0.24]), pace: 1.6, least: 0.06, hold: 0.08, edge: 0.55 }),
    sweep: Object.freeze({ fast: 6, slow: 2.5, most: 0.7, join: 0.6 }),
    settle: Object.freeze({ off: Object.freeze([0.16, 0.06]), pace: 0.3, air: Object.freeze([0.1, 0.22]), least: 0.06, long: 0.95, back: 0.05 }),
    how: Object.freeze({ at: 0.16, drag: 0.55, dur: [0.09, 0.12, 0.2], lift: [0.03, 0.09], cool: 0.02, air: 0.035, free: 13, look: 0.18, reach: 0.06, roll: 0.09, stand: 0.05, step: [0.04, 0.05], ease: 0.07, quick: 6, skim: 0.09, low: 0.045, glide: 3, rise: 0.06, down: 0.1, jump: 0.8, pivot: Object.freeze([1.15, 0.9]), whirl: Object.freeze([8, 1.9]) }),
  }),

  // ---- `ground`: a foot he stands on stays on the floor. A leg that would not reach its spot was drawn straight, its
  // foot hanging in the air (up to 20 cm, 4-8 % of the frames of a planted foot). The heel comes up over the ball
  // instead (`heel` rad at most, down again at `down` rad/s), from `first` rad on the hips come down to it as well, and
  // past both the toe drags. It comes up too where his ankle would bend more than `ankle` rad over a flat sole: driving
  // forward he leant his shin 50 - 90 degrees over a back foot glued to the floor (21 - 45 % of its frames). `ball`:
  // where he rolls, from the ankle (m); `leg`: how straight a standing leg gets; `flat`: how fast (1/s) the sole of a foot
  // set down lies on the floor (the clips' own point up to 25 degrees up or into it); `ahead`: how long before the leg
  // runs out the heel starts up (s); `out`, `inn`: how far his toes may point away from his hips, out and in (rad), before
  // the foot turns on its ball. The back foot of a lunge (`drive`) stays down that much longer as he strikes. In the air his
  // legs go with his hips until he is `lands` s off the floor. Rising to his full height (`tall`, of his leg) he goes up on
  // his toes, `toes` rad, the front foot too
  ground: Object.freeze({ ankle: 0.75, drive: 0.35, lands: 0.2, toes: 0.6, tall: [0.9, 0.98], ahead: 0.06, out: 1.08, inn: 0.52, flat: 14, heel: 1.05, first: 0.45, up: 16, down: 9, leg: 0.985, last: 0.9985, ball: [0, -0.066, 0.13], reach: 0.06, roll: 0.09 }),

  // ---- `steps`: a man knocked back steps back. CLIP_STEP's numbers (anim.js) for the reactions, and `look` s of
  // the travel still to come: the foot goes where he will be (the rest as `lunge.how`)
  steps: Object.freeze({
    kinds: Object.freeze(new Set(['flinch', 'stagger', 'recoil', 'caught', 'reeling', 'ward', 'wardR', 'wardHigh', 'deflect', 'trampled', 'backstep', 'sidestep'])),
    // left as they are: rated good by the owner (2026-11-30), or played from the model's own hit clips, their pick (ADR-sheath-tripo)
    leave: Object.freeze({
      starlessLord: Object.freeze(new Set(['stagger'])), thousandFox: Object.freeze(new Set(['flinch'])), sheathed: Object.freeze(new Set(['flinch', 'stagger'])),
    }),
    how: Object.freeze({ reach: 0.06, roll: 0.09, at: 0.13, drag: 0.62, dur: [0.11, 0.13, 0.19], lift: [0.035, 0.1], cool: 0.01, air: 0.05, free: 9, look: 0.17, ease: 0.07, quick: 6, skim: 0.09, glide: 3, rise: 0.06, down: 0.1, jump: 0.8, pivot: Object.freeze([1.15, 0.9]), whirl: Object.freeze([8, 1.9]) }),
  }),

  // ---- `foot`: he gets under way and turns round like a man with weight: s from a stand to his walking pace (twice it to
  // turn round), to a run, and from the run back to a walk (it starts early enough to end where he wants to be)
  foot: Object.freeze({ walk: 0.2, run: 0.26, brake: 0.2 }),

  // how far a joint may be asked: the bend of a striking arm's elbow and of a kicking leg's knee changed at most this
  // much by the layer (rad: in the wind-up, at the contact), but from the contact on that elbow bent at most `long` more
  // than the move has it: his trunk stays back for it, `back` m at most (at `backV` m/s, on and off; at once for the
  // contact), and past it the hand goes on ahead of him; an arm's and a standing leg's reach (of their length), the hips
  // lowered at most `drop` m to keep a long stance's feet down (at `dropV` m/s, and what the limbs allow changes by `ease`
  // a second: never a step in one frame; hips over a leg folded shorter than `fold` m: nothing .. all of theirs), the twist
  // between the hips and the chest, the clip's own counted, of the head on the chest (`neck`) and of a thigh about its own
  // length (`thigh`), the bend of the wrist that holds a blade (`wrist`; rad), how near a forearm comes to the line from his
  // hips to his neck (`rib`, m) and his thighs to each other (`apart`, m), all of them or as far as the move has it, and the layer's own turn of either (its lean and travel: `how`).
  // Both feet on the floor, the layer carries his hips no further than over the ball of the front one and `heel` m behind the
  // ankle of the back one; what that allows changes at `over` m/s. Over a foot in front of him they come no further than where
  // its ankle bends `toe` rad (his knee just past his toes), met softly from `toeSoft` m before it, at most `toeV` m/s (on, off)
  limit: Object.freeze({ bend: [0.6, 0.45], long: 0.05, back: 0.2, backV: [2.5, 1.5], kick: [0.6, 0.12], arm: 0.985, leg: 0.994, drop: 0.08, dropV: 1, ease: 8, heel: 0.05, over: 0.8, toe: 0.62, toeSoft: 0.05, toeV: [2.5, 0.8], fold: [0.26, 0.5], twist: 1.05, neck: 1.36, thigh: 1.05, wrist: 0.98, rib: 0.075, apart: 0.055, turn: 0.8 }),
  head: 0.22, // of the chest's turn the head takes (it keeps his eyes on the hero)
  hipPitch: 0.3, // of the chest's lean the hips take
});
