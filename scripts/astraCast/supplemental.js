// Supplement the eleven featured takes with the other form changes, difficult
// transitions, the rest of Shen Hui's repertoire and one interrupted move per
// body. Derive real variants and beat times from the running game.
import { takes, needsSet } from './takes.js';
import { recipes, cue } from './recipes.js';

const focus = {
  ash: ['emberWhirl', 'windSpin', 'glideKick', 'zigzag', 'ghostDash', 'lotus', 'twinEmbers', 'flitLotus', 'hesitate', 'streakFlurry'],
  starless: ['gale', 'skyfall', 'stoneWheel', 'eclipse'],
  veil: ['longStep', 'fourSides', 'fiveSides'],
  code: ['lowWind', 'craneWater', 'sentBack'],
  ring: ['ascend2', 'skyVolley', 'heavenfall'],
  foundry: ['vespers', 'thurible', 'censerWheel'],
  fox: ['changingPlaces', 'greatPearl'],
  grove: ['lintel', 'refusals2', 'threeAutumns'],
  city: ['applause', 'flyBy3'],
  cinderwood: ['bite', 'tailLash', 'skyCataclysm'],
  interchange: ['combo', 'missiles', 'stomp', 'barrage', 'drift', 'wheelie', 'salvo', 'cruise', 'dive'],
};
const wyrmFrames = { bite: 164, tailLash: 313, skyCataclysm: 796 };
const knee = new Set(['glideKick', 'lowWind', 'vespers', 'censerWheel', 'thurible', 'stoneWheel']);
const sleeve = new Set(['ascend2', 'ascend3', 'lintel', 'refusals2', 'skyfall']);

export function supplemental(game) {
  const d = game.dragon, level = game.level.id;
  const featured = takes.find(t => t.level === level), priority = focus[level];
  const list = [...recipes(game)], extra = [];
  const first = name => list.find(r => r.name === name);
  function add(name, phase, kind, rank) {
    const options = list.filter(r => r.name === name && r.phase === phase);
    const r = kind === 'short' ? options[0] : options.at(-1);
    let i = 0;
    const a = d.kit?.realise(name, phase, () => r.draws[i++] ?? 0.5, r.count ? { count: r.count } : null);
    const [near, far] = d.kit?.MOVES[name].band ?? [0, 4];
    let dist = Math.max(2.2, Math.min(7.5, (near + Math.min(far, 8)) / 2));
    if (d.h) dist = name === 'combo' || name === 'stomp' ? 3.4 : 13;
    if (d.model) dist = name === 'bite' ? 5 : 9;
    if (name === 'lowWind' || (level === 'veil' && priority.includes(name))) dist = 2.5;
    const cut = kind === 'interrupt';
    const point = d.h || level === 'veil' || knee.has(name) ? 'kneeR' : sleeve.has(name) ? 'elbowL' : 'elbowR';
    // Leave room for recovery and for hit stop on successive beats. The
    // nominal impact frames describe game time before pauses in playback.
    const frames = cut ? (d.h || level === 'foundry' ? 170 : 160)
      : a ? Math.ceil((a.end + 0.72) * 60) + 6 + a.beats.length * 5 : wyrmFrames[name] ?? 412;
    extra.push({
      ...r, kind, rank, actor: featured.actor, point, dist, frames, hz: 60,
      arena: needsSet(r) || d.h ? 'native' : 'lab', triggerAt: 6, interruptAt: cut ? 21 : null,
      impacts: a?.beats.map(b => Math.round(b.impact * 60) + 6) ?? [],
    });
  }
  for (const [i, name] of priority.entries()) {
    const r = first(name);
    const phase = d.h ? 1 + Math.floor(i / 3) : r.phase;
    add(name, phase, r.transition ? 'transition' : 'risk', i < 2 ? 1 : 2);
  }
  for (const name of new Set(list.map(r => r.name))) {
    if (priority.includes(name) || name === featured.name) continue;
    const r = first(name);
    if (r.transition) add(name, r.phase, 'transition', 2);
    else if (level === 'ash') add(name, r.phase, 'other', 4);
  }
  const interrupt = level === 'foundry' ? 'thurible' : d.h ? 'combo' : featured.name;
  add(interrupt, d.h ? 1 : featured.phase, 'interrupt', level === 'ash' ? 1 : 3);
  if (level === 'ash') {
    add('hesitate', 1, 'short', 3);
    add('streakFlurry', 3, 'short', 3);
    add('crane', 3, 'later', 3);
  }
  return extra.sort((a, b) => a.rank - b.rank);
}

// Call immediately before each 60 Hz step after prepare(). A stagger can
// cancel the move without returning a boolean, e.g. on the Hauler.
export function cueFrame(game, take, i) {
  if (i === take.triggerAt && !cue(game, take)) throw Error('Move refused ' + take.name);
  if (i === take.interruptAt) game.dragon.debug.stagger();
}
