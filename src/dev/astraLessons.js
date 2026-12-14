export const lessons = [
  { id: 'guard', level: 'ash', move: 'plumThrust', title: 'White · guard', goal: 'blocked',
    cue: 'Face the thrust. Hold {block} early, then release to refill guard.' },
  { id: 'step', level: 'ash', move: 'plumThrust', dist: 6.5, title: 'Footwork · sprint', goal: 'step',
    cue: 'Sprint sideways with {move} + {sprint} as he winds up. Keep moving.' },
  { id: 'parry', level: 'ash', move: 'plumThrust', title: 'White · parry', goal: 'parried',
    cue: 'Tap {block} once just before the point reaches you.' },
  { id: 'trade', level: 'ash', move: 'plumThrust', dist: 2.2, title: 'White · clash', goal: 'clashed',
    cue: 'Press {attack} so your cut meets his blade during the thrust.' },
  { id: 'blue', level: 'ash', move: 'fallingAsh', dist: 1.9, title: 'Blue · counter', goal: 'parried',
    cue: 'Watch the overhead cut. Tap {block} as it falls to trigger the counter.' },
  { id: 'draw', level: 'grove', move: 'oneBreath', dist: 4.5, title: 'Blue · the draw', goal: 'parried',
    cue: 'Tap {block} on the scabbard flash or click. Holding guard breaks it.' },
  { id: 'thrust', level: 'ash', move: 'piercingAsh', dist: 3.2, title: 'Red thrust · Mikiri', goal: 'mikiri',
    cue: 'Aim {move} straight at him and press {dodge} into the point as it lands.' },
  { id: 'dodge', level: 'cinderwood', move: 'tail', title: 'Red · tail sweep', goal: 'perfectDodge',
    cue: 'Guard fails. Press {dodge} just before contact for a perfect dodge.' },
  { id: 'charge', level: 'cinderwood', move: 'blackMaw', title: 'Black · charged bite', goal: 'perfectDodge',
    cue: 'Wait through the hold. Press {dodge} as the jaws snap. Guard breaks.' },
  { id: 'breath', level: 'cinderwood', move: 'breath', wyrmDist: 10, title: 'Fire Breath · guard', goal: 'blocked',
    cue: 'Face the mouth. Hold {block} to reduce damage. Some gets through. No parry.' },
  { id: 'clash', level: 'ring', move: 'heavenTide', dist: 6, title: 'Blue · beam clash', goal: 'lock',
    cue: 'Tap {block} as the beam arrives. In the lock, tap {attack} repeatedly.',
    until: t => t.t > 3 && !t.moving() && t.heroFree() && !t.d.ki?.busy, max: 16 },
  ...[
    ['cinderwood', 'bite', 'Bite', 'Tap {block} just before the jaws close.'],
    ['cinderwood', 'swipe', 'Claw swipe', 'Face the lifted claw. Tap {block} as it sweeps across.', 5],
    ['ash', 'swallow', 'Swallow Flicks', 'Tap {block} separately for each flick and the blue finish.', 2.3],
    ['ash', 'severingWind', 'Severing Wind', 'Watch the blue cut. Tap {block} as it reaches you.', 5],
    ['starless', 'lunge', 'Starless Lunge', 'Wait for the forward lunge and tap {block} at contact.'],
    ['ring', 'meteorStep', 'Meteor Step', 'Tap {block} as the step closes the gap.'],
    ['fox', 'foxBite', 'Fox Bite', 'Face Wen Yao. Tap {block} as his strike lands.'],
    ['grove', 'knock', 'A Knock, Not a Cut', 'Tap {block} as the scabbard reaches you.'],
    ['code', 'brushOff', 'Brushing Dust', 'Tap {block} at the blue strike. A held guard will break.'],
    ['city', 'backhand', 'Backhand', 'Wait for the hand to swing back. Tap {block} on contact.'],
    ['veil', 'palm', 'Open Palm', 'Tap {block} as the palm reaches you. A held guard will break.'],
    ['foundry', 'rebuke', 'Rebuke', 'Tap {block} into the elbow. A held guard will break.'],
    ['interchange', 'haymaker', 'Haymaker', 'Let the fist come forward, then tap {block}.', 3],
  ].map(([level, move, name, cue, dist]) => ({
    id: move, level, move, title: name + ' · parry', cue, dist, wyrmDist: dist, goal: 'parried',
  })),
  ...[
    ['cinderwood', 'stomp', 'Stomp', 'Roll with {dodge} just as the foot lands.', 5],
    ['cinderwood', 'fireball', 'Fireball', 'Watch the landing spot. Roll with {dodge} just before impact.', 11],
    ['cinderwood', 'charge', 'Charge', 'Roll across the rush with {dodge} as the Wyrm reaches you.', 10],
    ['ash', 'lotus', 'Lotus Sweep', 'Roll with {dodge} as the blade sweeps low.', 2],
    ['starless', 'reap', 'Reaping Arc', 'Roll through the arc with {dodge}. Guard fails.', 2],
    ['fox', 'sweepingBrush', 'Sweeping Tail', 'Roll with {dodge} just as the tail sweeps across.', 2],
    ['code', 'lowWind', 'Low Wind', 'Roll with {dodge} as the low kick reaches you.', 2],
    ['city', 'meteor', 'Meteor', 'Roll out with {dodge} just before he lands in the circle.', 6],
    ['veil', 'longStep', 'Long Step', 'Watch the end of the step. Roll with {dodge} on arrival.', 3],
    ['foundry', 'layHands', 'Laying On of Hands', 'Roll through the grab with {dodge} before he catches you.', 2],
    ['interchange', 'charge', 'Highway', 'Roll sideways with {dodge} just before the truck reaches you.', 12],
    ['interchange', 'missiles', 'Missile Rain', 'Move between the marks. Roll with {dodge} on impact.', 8],
  ].map(([level, move, name, cue, dist]) => ({
    id: level + '-' + move, level, move, title: name + ' · perfect dodge', cue, dist, wyrmDist: dist, goal: 'perfectDodge',
  })),
  { id: 'piercingPalm', level: 'ring', move: 'piercingPalm', dist: 3, title: 'Piercing Palm · Mikiri', goal: 'mikiri',
    cue: 'Aim {move} at Tian Lei and tap {dodge} into the palm as it lands.' },
  { id: 'tapStone', level: 'grove', move: 'tapStone', dist: 2.4, title: 'Walking Staff · Mikiri', goal: 'mikiri',
    cue: 'Aim {move} at Lu Wusheng and tap {dodge} into the thrust.' },
];

export function drillFor(level, attack) {
  return lessons.find(l => l.level === level && l.move === attack);
}

export function adviceFor(level, { attack, tell, stream, kind }) {
  if (attack === 'burn') return 'Burn keeps ticking. Get clear and heal with {flask}.';
  if (attack === 'bladeLock') return 'In the lock, tap {attack} repeatedly to push back.';
  if (attack === 'burningGround') return 'Get off the burning ground before it ticks again.';
  if (level === 'grove' && attack === 'oneBreath') return 'Tap {block} at the scabbard flash. Holding breaks guard.';
  if (level === 'ring' && attack === 'heavenTide') return 'Parry the beam with {block}, then tap {attack} rapidly.';
  if (level === 'interchange' && attack === 'charge') return 'Sprint sideways with {sprint} to clear the truck.';
  if (level === 'interchange' && attack === 'missiles') return 'Keep moving away from the marked landing spots.';
  if (level === 'city' && attack === 'meteor') return 'Leave the landing circle before he hits the ground.';
  if (level === 'foundry' && attack === 'molten') return 'Leave the molten patch. Guard cannot stop the heat.';
  if (level === 'fox' && attack === 'foxVerdict') return 'Move out of the beam. Hold {block} to reduce damage. No parry.';
  if (level === 'city' && attack === 'stare') return 'Tap {block} at the first blue contact. Move clear if you miss it.';
  if (level === 'city' && attack === 'redGlare') return 'Move across his gaze. Roll with {dodge} as the red beam fires.';
  if (kind === 'beam') return tell === 'blue' ? 'Tap {block} as the beam first reaches you.' : 'Move across the beam and roll with {dodge} as it fires.';
  if (level === 'cinderwood') {
    if (attack === 'quakeRock') return 'Watch the ground ring. Move clear before the rock lands.';
    if (attack === 'breath') return 'Step out. Face it and hold {block} to take less. No parry.';
    if (stream && kind === 'fire') return 'Move out of the flame stream. A roll only covers part of it.';
    if (attack === 'fireball') return 'Leave the landing spot or roll with {dodge} at impact.';
    if (attack === 'tail') return 'Roll through the sweeping tail with {dodge}. Guard fails.';
    if (attack === 'blackMaw') return 'Wait for the jaws to snap, then roll with {dodge}.';
  }
  if (tell === 'red' && ['piercingAsh', 'piercingPalm', 'tapStone'].includes(attack))
    return 'Move toward the thrust and tap {dodge} for Mikiri.';
  // A string can change tells mid-move. Never prescribe the opener for a different finish.
  const drill = drillFor(level, attack);
  if (drill && drill.goal !== 'mikiri' && (!['red', 'black'].includes(tell) || drill.goal === 'perfectDodge'))
    return drill.cue;
  if (stream) return 'Move clear before the next hit lands.';
  return {
    normal: 'Face the blow and hold {block}, or dodge with {dodge}.',
    blue: 'Face the heavy blow. Tap {block} just before impact.',
    red: 'Guard fails. Leave the danger zone or dodge with {dodge}.',
    black: 'Guard breaks. Wait for the release and dodge with {dodge}.',
  }[tell];
}

// A target response cannot mask damage from the same string or from a second source.
export function passed(lesson, attempt) {
  if (!attempt.fired || attempt.answers.some(a => a.result === 'hit')) return false;
  const focus = attempt.answers.filter(a => a.attack === lesson.move);
  switch (lesson.goal) {
    case 'replay': return false;
    case 'step': return attempt.stepped && !attempt.rolled && !focus.length;
    case 'lock': return attempt.lock === 'won';
    case 'clashed': return attempt.clash || focus.some(a => a.result === 'clashed');
    case 'mikiri': return attempt.mikiri;
    default: return focus.length >= (lesson.move === 'swallow' ? 3 : 1) && focus.every(a => a.result === lesson.goal);
  }
}

// A quake rock can land before a perfectly answered sweep. Show both outcomes.
export function verdict(lesson, attempt) {
  const focus = attempt.answers.filter(a => a.attack === lesson.move);
  const extra = attempt.answers.find(a => a.attack !== lesson.move && a.result === 'hit');
  const result = response(lesson, attempt, focus);
  if (!extra) return result;
  return result + (extra.attack === 'quakeRock' ? ' · hit by debris' : ' · another hit landed');
}

function response(lesson, { mikiri, stepped, rolled, fired, lock, clash }, answers) {
  if (lesson.goal === 'lock' && lock === 'won') return 'Beam clash won';
  if (lesson.goal === 'lock' && lock === 'lost') return 'Lock lost · tap attack faster';
  if (!fired) return 'Move unavailable · retry or choose a drill';
  if (answers.some(a => a.result === 'hit')) return 'Hit · try again';
  if (lesson.goal === 'replay') {
    if (!answers.length) return 'No contact · check spacing';
    return answers.map(a => a.result).filter((v, i, all) => all.indexOf(v) === i).join(' · ');
  }
  if (lesson.goal === 'clashed' && clash) return 'Blades clashed';
  if (lesson.goal === 'step') return stepped && !rolled && !answers.length ? 'Clear sidestep' : 'Try moving sideways';
  if (lesson.goal === 'mikiri') return mikiri ? 'Mikiri' : 'Roll straight in';
  const result = answers[0]?.result;
  if (lesson.move === 'swallow' && (answers.length < 3 || answers.some(a => a.result !== 'parried')))
    return 'Tap for all three strikes';
  if (result === lesson.goal && !answers.every(a => a.result === lesson.goal)) return 'Mixed responses · try again';
  if (result === lesson.goal) return { clashed: 'Blades clashed', blocked: 'Guard held', parried: 'Parried', perfectDodge: 'Perfect dodge' }[result];
  if (lesson.goal === 'lock') return 'Parry the first contact';
  if (result === 'blocked' && lesson.id === 'draw') return 'Blocked · tap on the flash';
  if (result === 'blocked' && lesson.id === 'charge') return 'Guard broken · roll instead';
  if (result === 'perfectDodge') return 'Perfect dodge · try the target response';
  return { blocked: 'Blocked · tap later', parried: 'Parried · hold earlier', dodged: 'Dodged · try later' }[result] || 'No contact';
}
