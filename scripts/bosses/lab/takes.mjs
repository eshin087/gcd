// The boss review's catalogue (scripts/bosses/lab/README.md): every movement of every boss that can be recorded, each with
// an id that never changes, its name in plain words, its boss, its phase and its place in the review. The moves come from
// scripts/bosses/inventory.mjs (the game's own tables), the states and reactions from scripts/bosses/film.js's staging, so a
// move added to a boss is in the review without a line here. What cannot be staged is listed too, with the reason.
//
//   node scripts/bosses/lab/takes.mjs [--inventory=file] [--only=ash,fox] [--takes=plumThrust*] [--json=file]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..', '..', '..');

/** The bosses in the review's order. `id`: what a take's id starts with (the level's, but for the two that are not duelists). */
export const BOSSES = [
  { level: 'ash', id: 'ash', name: 'Shen Hui', title: 'The Ash Disciple' },
  { level: 'cinderwood', id: 'wyrm', name: 'Vaelgrim', title: 'The Cinder Wyrm' },
  { level: 'starless', id: 'starless', name: 'Varr Nihil', title: 'The Starless Lord', phase: 'Form' },
  { level: 'ring', id: 'ring', name: 'Tian Lei', title: 'The Last Ascendant', phase: 'Form' },
  { level: 'fox', id: 'fox', name: 'Wen Yao', title: 'The Thousand-Body Fox' },
  { level: 'grove', id: 'grove', name: 'Lu Wusheng', title: 'The Sheathed' },
  { level: 'code', id: 'code', name: 'Xin Yi', title: 'Keeper of the Page' },
  { level: 'city', id: 'city', name: 'Halcyon', title: 'The Last Saviour' },
  { level: 'veil', id: 'veil', name: 'Bai Wuji', title: 'The Untouched' },
  { level: 'foundry', id: 'foundry', name: 'Anselm', title: 'The False Saint' },
  { level: 'interchange', id: 'hauler', name: 'The Hauler', title: 'Iron of Many Shapes' },
];

/** The brief's categories (section 18), in its order. */
export const CATEGORIES = {
  model: 'Model and neutral anatomy', idle: 'Idle and combat stance', locomotion: 'Locomotion', turning: 'Turning and repositioning',
  basic: 'Basic attacks', heavy: 'Heavy attacks', combo: 'Combos', special: 'Special abilities', spell: 'Spellcasting', ultimate: 'Ultimate attacks',
  defence: 'Defensive actions', hit: 'Hit reactions', transform: 'Transformations', phase: 'Phase transitions', death: 'Death and execution',
  transition: 'Animation transitions', problem: 'Previously identified problem areas',
};

// Each boss's largest blows: the ones the fight is built round (the tables have no flag for it).
const ULTIMATE = {
  ash: ['blackTide', 'heavenFall', 'petals', 'ashFlurry', 'qiStorm'],
  starless: ['nightfall', 'starfall', 'judgment', 'redEclipse', 'starlessNight', 'storm'],
  ring: ['splitFist', 'sunbreaker', 'heavenfall', 'thousand', 'heavenTide', 'thousandTide'],
  fox: ['greatPearl', 'foxVerdict', 'foxRing', 'buryingLeaves'],
  grove: ['oneBreath', 'lightless', 'threeAutumns'],
  code: ['skyTurns', 'diveWithin', 'leaveFloor', 'unwriting'],
  city: ['fallingSky', 'monument', 'meteor', 'throughTower'],
  veil: ['axeHeel', 'violetNull', 'lastNull', 'theOrbit'],
  foundry: ['longWalk', 'lastRite', 'kyrie', 'verdict', 'revelation', 'diesIrae'],
  cinderwood: ['cataclysm', 'skyCataclysm', 'nova', 'firestorm', 'meteorRain', 'skyFurnace'],
};
// What the owner had already pointed at before this overhaul.
const PROBLEM = {
  ash: ['plumThrust'], ring: ['snapJab'], fox: ['foxBite'], grove: ['oneBreath'], code: ['craneWater', 'longLesson', 'stormStep', 'skyTurns'],
  city: ['backhand', 'flyBy', 'flyBy2', 'flyBy3', 'meteor'], veil: ['axeHeel'], foundry: ['litany', 'benediction'],
};
// Moves that need his own set though the tables do not call them terrain: the training room refuses them (record.mjs --check),
// or they come out as nothing (the wyrm looks round for a tree and snorts).
export const ARENA = {
  cinderwood: ['hurl', 'tailBat', 'fireBrand'], code: ['unwriting'], city: ['curbside', 'throughTower', 'fallingSky', 'monument'],
  veil: ['curbPull', 'bringDown', 'theOrbit', 'roadItself', 'overhead', 'castOff'], foundry: ['offertory', 'crucible', 'relic', 'prostration', 'diesIrae'],
};
// What he sends off lands when he is done with the move (a thrown flag, a slab, the paper copies of the Fox): these takes run on
// for so many steps after his last (24 as a rule), so that it is seen to land.
export const AFTER = {
  ash: { flagKick: 48, flagFan: 48, lanternKick: 48, bellToll: 48 }, ring: { sunWheel: 48 }, fox: { allAtOnce: 66, twinFall: 66, pearlRain: 48 },
  starless: { voidHurl: 48, plateHalo: 48, debris: 54, glassRain: 48, plateRupture: 54, glaive: 48 }, code: { unwriting: 54 }, veil: { theOrbit: 54 },
  foundry: { verdict: 54 }, cinderwood: { cinderRake: 54 },
};
// The wyrm's moves by what his body does (his tables name the fire, not the family).
const WYRM = {
  basic: ['bite', 'swipe', 'tail', 'tailLash', 'stomp', 'snapSwipe', 'pivotLash', 'rearGuard', 'cinderRake', 'wingBuffet'],
  heavy: ['charge', 'leap', 'pounce', 'blackMaw', 'wingRend', 'skyHammer', 'furnaceMaw', 'diveBomb', 'roar', 'hurl', 'tailBat'],
  combo: ['clawCombo', 'rendingFlurry', 'hesitantMaw', 'frenzy', 'stormFlurry', 'cinderFlurry'],
  special: ['skyStrafe', 'hoverBarrage', 'skyHunt', 'drakelings', 'wisps', 'fireSerpent', 'fireBrand'],
};

/** film.js's states: [name, title, category, where, 'new']. `where`: every phase, the first, the last, or the phase it leaves.
 *  'new': only once film.js has a staging for it (somebody is at work on it on a branch of his own). */
const STATES = {
  duelist: [
    ['stand', 'Standing', 'idle', 'all'], ['approach', 'Walking in', 'locomotion', 'all'], ['circle', 'You circle him', 'turning', 'all'],
    ['chase', 'Running after you', 'locomotion', 'all'], ['pass', 'You run past him', 'turning', 'all'], ['behind', 'You are behind him', 'turning', 'all'],
    ['crowd', 'You walk into him', 'turning', 'all'], ['hitLight', 'Hit by a light cut', 'hit', 'all'], ['hitHeavy', 'Hit by a heavy cut', 'hit', 'all'],
    ['hitHead', 'Cut across the head', 'hit', 'first', 'new'], ['hitLeg', 'Cut on the leg', 'hit', 'first', 'new'], ['hitSide', 'Cut from his left', 'hit', 'first', 'new'],
    ['hitBack', 'Cut from behind', 'hit', 'first', 'new'], ['hitHeavySide', 'Heavy cut from his right', 'hit', 'first', 'new'],
    ['stagger', 'Staggered', 'hit', 'all'], ['break', 'Posture broken', 'hit', 'all'], ['intro', 'His entrance', 'transition', 'first'], ['death', 'Death', 'death', 'last'],
  ],
  wyrm: [
    ['stand', 'Standing', 'idle', 'all'], ['approach', 'Walking in', 'locomotion', 'all'], ['circle', 'You circle it', 'turning', 'all'],
    ['chase', 'Coming after you', 'locomotion', 'all'], ['pass', 'You run past it', 'turning', 'all'], ['behind', 'You are behind it', 'turning', 'all'],
    ['crowd', 'You walk into it', 'turning', 'all'], ['stagger', 'Staggered', 'hit', 'first'], ['break', 'Posture broken', 'hit', 'first'], ['phase2', 'The second phase begins', 'phase', 'first'], ['phase3', 'The third phase begins', 'phase', 'second'],
    ['intro', 'It wakes', 'transition', 'first'], ['death', 'Death', 'death', 'last'],
  ],
  machine: [
    ['stand', 'Standing', 'idle', 'all'], ['approach', 'Walking in', 'locomotion', 'all'], ['circle', 'You circle it', 'turning', 'all'],
    ['chase', 'Coming after you', 'locomotion', 'all'], ['pass', 'You run past it', 'turning', 'all'], ['behind', 'You are behind it', 'turning', 'all'],
    ['crowd', 'You walk into it', 'turning', 'all'], ['break', 'Posture broken', 'hit', 'first'],
    ['intro', 'It unfolds', 'transition', 'first'], ['death', 'Death', 'death', 'last'],
  ],
};
/** ... and those one boss has to himself. */
const OWN = { code: [['fall', 'Struck down, and he rises', 'phase', 'second', 'new']] };

/** The reactions a duelist's clips hold (duelist/brain.js startReact): [title, category]. A boss may have some of his own. */
const REACTS = {
  ward: ['Guard, his left', 'defence'], wardR: ['Guard, his right', 'defence'], wardHigh: ['Guard, high', 'defence'], clash: ['Blades meet', 'defence'],
  deflect: ['Beats your blade away', 'defence'], backstep: ['Steps back', 'defence'], sidestep: ['Steps aside', 'defence'],
  recoil: ['His blow is parried', 'hit'], reeling: ['Loses the blade lock', 'hit'], trampled: ['Knocked back', 'hit'],
  caught: ['Caught after One Breath', 'hit'], bend: ['Bends under your blade', 'defence'], stop: ['Stops your blade', 'defence'],
  crashed: ['Thrown down out of the air', 'hit'], blinded: ['Blinded', 'hit'], surprised: ['Touched for the first time', 'hit'],
};
// (clips a review sees inside another take, or that need the player's half of an exchange)
const INSIDE = {
  wardHold: 'held at the end of every guard', flinch: 'the light and heavy cuts', stagger: 'its own state', broken: 'the broken posture', death: 'its own state', meditate: 'the entrance', intro: 'the entrance', executed: 'the execution', orbHold: 'inside his pearls', liftHold: 'inside his throws', brace: 'inside his throws',
  // (the wyrm's, and the Hauler's acts that are no move of its own)
  postureBreak: 'the broken posture', phase2: 'its own state', phase3: 'its own state', rise: 'the entrance', fall: 'the death', aim: 'inside the cannon', launch: 'inside the missiles',
};
const NEVER = { lock: 'none of his blows ends in a blade lock', face: 'the tools turn it round with this before a move they ask for: the fight never does' };

const FORMS = { truck: 'Truck', jet: 'Jet', tank: 'Tank', heli: 'Helicopter', bike: 'Motorbike', missile: 'Missile', car: 'Car' };
const MACHINE_STRIKES = new Set(['ram', 'driveby', 'bigshot', 'rotor', 'flyby', 'bike', 'cruise', 'drift']);
const MACHINE_SEQ = { recoil: ['Its blow is parried', 'hit'] };
const WYRM_SEQ = { recoil: ['Its bite is parried', 'hit'], plunged: ['You plunge onto its head', 'hit'], fall: ['Knocked out of the air', 'hit'], taunt: ['It roars over you', 'idle'] };

/** wingBuffet → Wing Buffet */
export const plain = (id) => id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

function duelistCategory(level, m) {
  if (m.kind === 'transition') return 'phase';
  if (ULTIMATE[level]?.includes(m.id)) return 'ultimate';
  if (m.kind === 'counter') return m.beats.length > 2 && /streak|Rain|leaves/i.test(m.id) ? 'combo' : 'defence';
  if (m.kind === 'flurry') return 'combo';
  if (m.kind === 'terrain') return 'special';
  if (m.kind === 'spell') return 'spell';
  // (the blows one is drawn from stand one after the other in the inventory: they are one blow)
  const real = m.beats.filter((b) => !b.feint), others = (m.draws ?? []).reduce((n, k) => n + k - 1, 0);
  if (real.length - others > 1) return 'combo';
  const b = real[0] ?? m.beats[0];
  if (m.beats.length && !real.length) return 'special'; // (a move that is all feint: he changes places, he walks through)
  return ['red', 'black'].includes(b.tell) || b.windup >= 0.8 || b.leap ? 'heavy' : 'basic';
}
function wyrmCategory(m) {
  if (ULTIMATE.cinderwood.includes(m.id)) return 'ultimate';
  for (const k in WYRM) if (WYRM[k].includes(m.id)) return k;
  return 'spell';
}

/** The game's own list of moves: a file written by inventory.mjs, or made now (about ten seconds). */
export function inventory(root = REPO, file = null) {
  const at = file ?? path.join(os.tmpdir(), `gcd-inventory-${process.pid}.json`);
  if (!file) {
    const r = spawnSync(process.execPath, [path.join(REPO, 'scripts/bosses/inventory.mjs'), root, '--json=' + at], { cwd: root, encoding: 'utf8', windowsHide: true });
    if (r.status !== 0) throw Error('inventory: ' + (r.stderr || r.stdout).slice(0, 400));
  }
  try {
    if (!fs.existsSync(at)) throw slip(`no inventory at ${at} (scripts/bosses/inventory.mjs . --json=<file> writes one)`);
    return JSON.parse(fs.readFileSync(at, 'utf8'));
  } finally {
    if (!file) fs.rmSync(at, { force: true });
  }
}

const read = (f) => { try { return fs.readFileSync(path.join(REPO, f), 'utf8'); } catch { return ''; } };
/**
 * Every take, and what there is no take of: { takes: [{ id, title, level, boss, phase, kind, name, category, problem, do,
 * arena, draw, draws, cut, tail }], missing: [{ level, boss, name, title, why }] }. `arena`: it is filmed in his own arena, not the training
 * room. `cut`: the hero cuts into his stance. `tail`: steps it runs on after his last one (`AFTER`). `draw`: a move that draws some of its blows by chance has a take for each it may draw (`draws` of them): the first has the
 * move's plain id, the next end in -b and -c. `film`: film.js's source (what it can stage).
 */
export function catalogue(inv, film = read('scripts/bosses/film.js')) {
  const takes = [], missing = [];
  for (const B of BOSSES) {
    const R = inv.roster.find((r) => r.level === B.level);
    if (!R) continue;
    const phases = Array.from({ length: R.phases }, (_, i) => i + 1);
    const add = (kind, name, phase, title, category, o = {}) => {
      const id = `${B.id}-${name}-P${phase}`;
      takes.push({
        id: o.id ?? id, title, level: B.level, boss: B.name, phase, kind, name, category, do: `${kind}:${name}`,
        ...(PROBLEM[B.level]?.includes(name) ? { problem: true } : null), ...(o.arena || ARENA[B.level]?.includes(name) ? { arena: true } : null),
        ...(o.draws ? { draw: o.draw, draws: o.draws } : null), ...(o.cut ? { cut: true } : null), ...(o.fresh ? { fresh: true } : null), ...(kind === 'move' && AFTER[B.level]?.[name] ? { tail: AFTER[B.level][name] } : null),
      });
    };
    const none = (name, title, why) => missing.push({ level: B.level, boss: B.name, name, title, why });
    for (const [name, title, category, where, fresh] of [...STATES[R.rig], ...(OWN[B.level] ?? [])]) {
      if (fresh && !new RegExp(`\\b${name}: \\{`).test(film)) {
        none(name, title, 'film.js cannot stage it yet');
        continue;
      }
      const at = where === 'all' ? phases : where === 'last' ? phases.slice(-1) : where === 'second' ? [2] : [1];
      for (const p of at) add('state', name, p, title, name === 'stand' && p === 1 ? 'model' : category, { fresh });
    }
    for (const m of R.moves) {
      const label = (m.label === m.id ? plain(m.id) : String(m.label).replace(/ \((phase|form) \d\)$/, '')) + (m.mirrorOf ? ', mirrored' : '');
      const cat = R.rig === 'wyrm' ? wyrmCategory(m) : R.rig === 'machine' ? (MACHINE_STRIKES.has(m.kind) ? 'special' : m.kind === 'melee' ? (m.hits?.length > 1 ? 'combo' : m.hits?.some((h) => h.tell !== 'normal') ? 'heavy' : 'basic') : 'special') : duelistCategory(B.level, m);
      if (m.hidden && m.unweighted) {
        // (a paper body's move, the second half of another: seen inside the move that uses it)
        none(m.id, label, 'a hidden half of another move: it is seen inside that move');
        continue;
      }
      const arena = m.kind === 'terrain', draws = m.draws && Math.max(1, ...m.draws);
      for (const p of m.phases) {
        add('move', m.id, p, label, cat, { arena, draw: 0, draws });
        for (let k = 1; k < draws; k++) add('move', m.id, p, `${label}, variant ${k + 1}`, cat, { arena, draw: k, draws, id: `${B.id}-${m.id}-P${p}-${'abcdef'[k]}` });
        // (a stance that waits for a cut: left alone he only stands down, so it is filmed again with the hero cutting into it)
        if (m.beats?.some((b) => b.stance)) add('move', m.id, p, `${label}, when you cut into it`, cat, { arena, cut: true, id: `${B.id}-${m.id}-P${p}-cut` });
      }
    }
    if (R.rig === 'duelist') {
      // (his guard and his reactions change with what he holds: the Starless Lord takes a new weapon in every form)
      const guards = B.level === 'starless' ? phases : [1];
      for (const c of new Set([...R.clips, ...(R.react ?? [])])) {
        if (REACTS[c]) for (const p of guards) add('react', c, p, REACTS[c][0], REACTS[c][1]);
        else if (c === 'lock' && R.moves.some((m) => m.beats.some((b) => b.lock))) add('seq', c, 1, 'The blade lock, lost by you', 'defence', { fresh: true });
        else if (NEVER[c]) none(c, plain(c), NEVER[c]);
        else if (!INSIDE[c]) none(c, plain(c), 'no staging of its own yet');
      }
    } else {
      // (its clips, and the acts of the Hauler that are no move: each a take, or inside one, or named)
      const big = R.rig === 'wyrm' ? WYRM_SEQ : MACHINE_SEQ, own = (R.clips ?? R.acts).filter((c) => !R.moves.some((m) => m.id === c));
      for (const n of Object.keys(big)) if (own.includes(n === 'fall' ? 'plunged' : n)) add('seq', n, 1, ...big[n]);
      for (const c of own) if (!big[c] && !INSIDE[c] && !STATES[R.rig].some(([n]) => n === c)) none(c, plain(c), NEVER[c] ?? 'no staging of its own yet');
      for (const f of R.forms ?? []) {
        if (f === 'robot') continue;
        add('seq', `robot-${f}`, 1, `Robot to ${FORMS[f] ?? plain(f)}`, 'transform', { id: `${B.id}-robot-${f}` });
        add('seq', `${f}-robot`, 1, `${FORMS[f] ?? plain(f)} to Robot`, 'transform', { id: `${B.id}-${f}-robot` });
      }
    }
    add('seq', 'execute', 1, 'The execution', 'death');
  }
  const seen = new Set();
  for (const t of takes) if (seen.has(t.id)) throw Error('two takes named ' + t.id);
  else seen.add(t.id);
  return { takes, missing };
}

/** Does a take answer to one of these patterns: its id with or without the boss (`ash-*-P1`, `judgment-P4-b`), its name (`plumThrust*`,
 *  `stand`), its name in a phase (`judgment-P4`: all it may draw there)? */
export function matches(take, patterns) {
  if (!patterns?.length) return true;
  const names = [take.id, take.id.slice(take.id.indexOf('-') + 1), take.name, `${take.name}-P${take.phase}`];
  return patterns.some((p) => {
    const re = new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i');
    return names.some((n) => re.test(n));
  });
}
const isOf = (t, c) => t.category === c || (c === 'problem' && !!t.problem);
/** The takes a command line asks for: --only=levels --takes=patterns --phase=1,2 --category=heavy,combo (problem: the earlier problem areas) */
export function choose(takes, opt) {
  const list = (k) => (typeof opt[k] === 'string' ? opt[k].split(',').filter(Boolean) : null);
  const only = list('only'), phase = list('phase')?.map(Number), cat = list('category'), names = list('takes');
  return takes.filter((t) => (!only || only.includes(t.level) || only.includes(t.id.split('-')[0])) && (!phase || phase.includes(t.phase)) && (!cat || cat.some((c) => isOf(t, c))) && matches(t, names));
}
/** What it names that no take answers to: a slip of the pen is said, not passed over. */
export function unknown(takes, opt) {
  const list = (k) => (typeof opt[k] === 'string' ? opt[k].split(',').filter(Boolean) : []);
  return [...list('only').filter((x) => !takes.some((t) => t.level === x || t.id.split('-')[0] === x)), ...list('takes').filter((p) => !takes.some((t) => matches(t, [p]))),
    ...list('category').filter((c) => !takes.some((t) => isOf(t, c))), ...list('phase').filter((n) => !takes.some((t) => t.phase === Number(n))).map((n) => 'phase ' + n)];
}

/** A slip of the hand: said in one line, without a stack (`run`). */
export const slip = (words) => Object.assign(Error(words), { slip: true });
/** What an option takes. A whole number, one of a few words, or a text; `?` before it: it may stand alone as well. */
const KIND = {
  flag: null, text: [/./, 'a value'], phases: [/^[1-9](,[1-9])*$/, 'phases, as 1 or 1,2'], port: [/^\d{4,5}$/, 'a port'], link: [/^(0|\d{4,5})$/, 'a port, or 0 for no links'], count: [/^[1-9]\d?$/, 'a whole number from 1'],
  rate: [/^(10|12|15|20|30|60)$/, '30 or 60 pictures a second (or 10, 12, 15, 20)'], gb: [/^\d+(\.\d+)?$/, 'a number of GB'], quality: [/^(0?\.\d*[1-9]\d*|1),(0?\.\d*[1-9]\d*|1)$/, 'two numbers up to 1, as 0.45,0.6'],
  place: [/^(lab|arena)$/, 'lab or arena'], sides: [/^(previous|new)(,(previous|new))?$/, 'previous, new or both'], switches: [/^([^=&?]+=[^&]*(&|$))*$/, 'switches, as anatomy=a&b=c'],
  proof: [/^pictures$/, 'pictures, or no value'], off: [/^0$/, '0, to leave it out'],
};
/** The options that say which takes are meant (`choose`), for every command here. */
export const PICKING = { only: 'text', takes: 'text', phase: 'phases', category: 'text', inventory: 'text' };
/**
 * The options of a command line; `known`: { name: kind } (KIND). A name it does not have, a word without its dashes, a value left out
 * or not of its kind ends it there: what is meant to be one take must not become the whole library because of a slip.
 */
export function options(argv, known) {
  const opt = {}, names = Object.keys(known);
  for (const a of argv) {
    const [, k, , v] = /^--([^=]+)(=(.*))?$/s.exec(a) ?? [];
    if (!k) throw slip(names.includes(a.split('=')[0]) ? `${a}: with two dashes, --${a}` : `${a} belongs to no option: a value is written with its option, as --only=ash, and in quotes when there is a space in it`);
    if (!Object.hasOwn(known, k)) {
      const near = names.filter((n) => n.startsWith(k) || k.startsWith(n) || n.replace(/s$/, '') === k.replace(/s$/, ''));
      throw slip(`there is no option --${k}${near.length ? `: --${near.join(' or --')}?` : `. There are --${names.join(' --')}`}`);
    }
    if (Object.hasOwn(opt, k)) throw slip(`--${k} is there twice`);
    const bare = known[k].startsWith('?'), kind = KIND[known[k].replace('?', '')];
    if (v === undefined ? kind && !bare : !kind || !kind[0].test(v)) throw slip(kind ? `--${k}= takes ${kind[1]}${v ? `, not ${v}` : ''}` : `--${k} stands alone, without a value`);
    opt[k] = v ?? true;
  }
  return opt;
}
/** Is this module the command that was given? Then run it: a slip is one line, anything else has its stack. */
export function run(meta, main) {
  if (!process.argv[1] || path.resolve(process.argv[1]) !== fileURLToPath(meta.url)) return;
  Promise.resolve().then(main).catch((e) => {
    console.error(e.slip ? e.message : String(e.stack ?? e));
    process.exitCode = 1;
  });
}

run(import.meta, () => {
  const opt = options(process.argv.slice(2), { ...PICKING, json: 'text' });
  const { takes, missing } = catalogue(inventory(REPO, opt.inventory && path.resolve(opt.inventory)));
  const pick = choose(takes, opt), lost = unknown(takes, opt);
  if (lost.length) console.log(`no take answers to ${lost.join(', ')}`);
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ takes: pick, missing }, null, 1) + '\n');
  for (const B of BOSSES) {
    const mine = pick.filter((t) => t.level === B.level);
    if (!mine.length) continue;
    console.log(`\n${B.name} · ${mine.length} takes`);
    for (const c in CATEGORIES) {
      const of = mine.filter((t) => isOf(t, c));
      if (of.length) console.log(`  ${CATEGORIES[c]}: ${of.map((t) => t.id.slice(t.id.indexOf('-') + 1)).join(', ')}`);
    }
    for (const m of missing.filter((x) => x.level === B.level)) console.log(`  not staged: ${m.name} (${m.why})`);
  }
  console.log(`\n${pick.length} takes, ${missing.length} not staged`);
});
