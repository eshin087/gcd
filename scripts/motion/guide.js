// One button per review question. Each jump pairs a recorded frame with an
// inspector point on the take's default actor. Keep prompts useful at 1× too.
const cue = (frame, point, text) => ({frame, point, text});
export const takeGuide = {
  brace: [
    cue(12, 'fence', 'Do the hands rise together without the left hand popping up?'),
    cue(38, 'bendL', 'Watch the knees settle. Does gcd look balanced while holding guard?'),
    cue(72, 'fence', 'As the hands lower, do the legs straighten gradually?')
  ],
  guard: [
    cue(48, 'compression', 'Do the hips dip with the first block and rebound smoothly?'),
    cue(84, 'compression', 'Does the second block absorb the blow without a full reset?'),
    cue(104, 'fence', 'Watch the hands drop before the third blow. That hit is intentional.')
  ],
  parry: [
    cue(48, 'turn', 'Does the shoulder turn at contact make the parry feel decisive?'),
    cue(64, 'rollL', 'Step through the left wrist turn. Does it twist too sharply?'),
    cue(66, 'turn', 'Watch the shoulders drive the counter. Look for a sudden snap.')
  ],
  deflect: [
    cue(51, 'flexL', 'Does the left elbow give a little as the parry lands?'),
    cue(60, 'turn', 'Follow the shoulders back to centre. Do they unwind smoothly?'),
    cue(81, 'fence', 'Check the left hand settles at the side without a second twitch.')
  ],
  mistime: [
    cue(16, 'fence', 'Is the early release clear as the hand drops out of guard?'),
    cue(48, 'turn', 'The tap missed. Does the hit read as a stagger with the guard down?')
  ],
  break: [
    cue(48, 'compression', 'Can you see the guard buckle before gcd falls?'),
    cue(56, 'palmL', 'Does the left hand come free without snapping past the elbow?'),
    {...cue(60, 'panel', 'Watch the robe as gcd drops. Does the hem pass through the floor?'), build:'astra'}
  ],
  guardstep: [
    cue(38, 'bendR', 'Watch the right knee take weight. Does the guard stay level?'),
    cue(47, 'bendL', 'As gcd reverses left, look for sliding feet or a sideways pop.'),
    cue(77, 'compression', 'Do the hips settle at the stop while the hands stay raised?')
  ],
  guardlink: [
    cue(51, 'flexL', 'Does the left arm bend with the block before the light attack?'),
    cue(62, 'fence', 'Track the left hand as it leaves guard. Look for a jump.'),
    cue(66, 'turn', 'Does the shoulder lead straight into the cut without a pause?')
  ],

  sprint: [
    cue(56, 'lean', 'Does the last stride carry the chest into the blocked strike?'),
    cue(68, 'ankleL', 'Follow the left foot after contact. Look for a skip or slide.')
  ],
  roll: [
    cue(34, 'turn', 'Do the shoulders unwind smoothly as gcd comes out of the roll?'),
    cue(41, 'compression', 'Does gcd stay low through the block and rise gradually?')
  ],
  sprintmiss: [
    cue(56, 'lean', 'Does the chest keep moving through the miss without a false impact?'),
    cue(74, 'bendL', 'Check the knee bends into the next stride without a stutter.')
  ],
  rollmiss: [
    cue(46, 'turn', 'Does the missed cut carry the shoulders around in one arc?'),
    cue(56, 'bendL', 'Watch the first running step. Do the legs spring out of the crouch?')
  ],
  sprinthit: [
    cue(52, 'bendL', 'Does the knee bend as gcd closes the gap in the last stride?'),
    cue(56, 'lean', 'Watch the chest through the hit. Does the forward drive feel continuous?')
  ],
  rollhit: [
    cue(38, 'compression', 'Do the hips stay low as the roll turns into the cut?'),
    cue(50, 'turn', 'Watch the shoulders resume after the hit. Look for a sudden jerk.')
  ],
  sprintlink: [
    cue(68, 'ankleL', 'Does the passing foot clear the ground before the second cut?'),
    cue(72, 'lean', 'Check for a pause or torso reset between the two strikes.')
  ],
  rolllink: [
    cue(51, 'turn', 'Follow the shoulder turn out of the blocked rolling cut.'),
    cue(56, 'lean', 'Does the chest flow into the next swing without standing upright first?')
  ],

  gale: [
    cue(18, 'compression', 'Can you see the legs gather before the quick dash?'),
    cue(27, 'lean', 'Does the forward lean ease off as the thrust meets the guard?')
  ],
  half: [
    cue(25, 'compression', 'Watch the hips lower into the short charge. Look for a sudden dip.'),
    cue(52, 'lean', 'Does the chest carry that weight forward as the charge releases?')
  ],
  full: [
    cue(79, 'compression', 'Does the low stance hold steady at full charge?'),
    cue(98, 'lean', 'Watch the torso drive through contact. Does the hit feel heavy?'),
    cue(118, 'compression', 'Do the legs absorb the follow-through before gcd stands up?')
  ],
  rise: [
    cue(42, 'compression', 'Is the dip after the first cut clear enough to set up the rise?'),
    cue(51, 'turn', 'Do the shoulders unwind as the legs extend into the rising strike?')
  ],
  horizon: [
    cue(67, 'turn', 'Follow the right shoulder as gcd winds up after the backhand.'),
    cue(75, 'turn', 'Does the turn continue through the blocked sweep without a hitch?')
  ],
  split: [
    cue(94, 'lean', 'Watch the chest lift into the overhead windup. Look for a snap.'),
    cue(102, 'lean', 'Does the whole body follow the downward strike into the low finish?')
  ],
  earth: [
    cue(117, 'compression', 'Does the jump flow out of the fourth thrust without a reset?'),
    cue(125, 'compression', 'After impact, watch the feet touch down and the hips absorb the landing.')
  ],
  cancel: [
    cue(53, 'compression', 'Check the hips stay low until the final moment of the charge.'),
    cue(54, 'compression', 'Does the backstep start smoothly without an upright pose in between?')
  ],

  combo: [
    cue(39, 'fence', 'Watch the free hand reverse direction with the second swing.'),
    cue(85, 'lean', 'Does the flip flow into the thrust without a stop between hits?'),
    cue(132, 'compression', 'After the fifth blow, do the knees take the weight before rising?')
  ],
  whiff: [
    cue(16, 'lean', 'Watch the chest move through empty space. Look for a false recoil.'),
    cue(32, 'compression', 'Do the hips settle into idle without bouncing after the miss?')
  ],
  pair: [
    cue(15, 'lean', 'Does the body check its forward motion on the first block?'),
    cue(38, 'fence', 'Watch the left hand balance the step into the second hit.')
  ],
  third: [
    cue(63, 'lean', 'Can you follow the torso through the third cut without a jerk?'),
    cue(75, 'compression', 'Do the knees soften before gcd returns to standing?')
  ],
  fourth: [
    cue(85, 'lean', 'Does the chest reach forward with the close-range thrust?'),
    cue(99, 'compression', 'Watch the hips settle as gcd pulls back. Look for a second dip.')
  ],
  branch: [
    cue(53, 'lean', 'Does the backhand blend into the heavy windup without a pose reset?'),
    cue(75, 'gripGap', 'Check whether the left hand slips away from the grip during the sweep.')
  ],
  alternate: [
    cue(40, 'lean', 'Does the torso reverse from the falling cut into the rising backhand?'),
    cue(89, 'compression', 'Watch the knees bend into the low sweep. Look for a sudden drop.'),
    cue(119, 'lean', 'Does the body stay balanced through the final spin?')
  ],
  stepcut: [
    cue(44, 'fence', 'Track the free hand as gcd changes from sidestep to windup.'),
    cue(51, 'lean', 'Does the sideways momentum carry into the cut without a hitch?')
  ],

  brake: [
    cue(47, 'ankleR', 'Watch for right heel slide as the walk accelerates into a sprint.'),
    cue(93, 'ankleR', 'Does the right foot catch the stop without skating forward?')
  ],
  reverse: [
    cue(51, 'ankleL', 'Watch the left foot land as gcd reverses from right to left.'),
    cue(93, 'ankleL', 'On the turn back right, does the same foot slide under the hips?')
  ],
  diagonal: [
    cue(40, 'ankleR', 'Watch the right foot as lock-on begins. Does it pivot in place?'),
    cue(106, 'ankleL', 'Check the left foot for a skip as gcd angles backwards.')
  ],
  retreat: [
    cue(47, 'ankleR', 'Does the right foot lift cleanly as the backward steps speed up?'),
    cue(99, 'ankleL', 'Watch the left foot push into the backstep. Look for a slide.')
  ],
  landing: [
    cue(62, 'ankleR', 'Is there a hitch between coming out of the roll and running?'),
    cue(99, 'ankleL', 'Watch the left foot under the hips as the diagonal run slows.')
  ],
  footwork: [
    cue(30, 'ankleR', 'Check the right heel for drift while both feet are down.'),
    cue(161, 'ankleL', 'Watch for left foot slide after the sidestep changes direction.')
  ],
  charge: [
    cue(87, 'gripGap', 'Does the left hand stay on the grip as the charge releases?'),
    cue(98, 'gripGap', 'Check for a visible gap between the palm and the grip on impact.')
  ],
  interrupt: [
    cue(97, 'lean', 'Follow the heavy strike into recovery. Does the weight carry through?'),
    cue(123, 'pelvis', 'Does the return hit break the recovery without a jump in hip position?')
  ],
  crane: [
    cue(79, 'ankleR', 'Watch Shen Hui’s right foot for sliding during the second spin.'),
    cue(131, 'turn', 'Do Shen Hui’s shoulders carry the last spin into the final hit?')
  ],
  crescent: [
    cue(18, 'elbowL', 'Watch Shen Hui’s left elbow just before the cast. Look for a twitch.'),
    cue(19, 'contact', 'Does the wave appear in line with the casting motion at release?')
  ]
};
