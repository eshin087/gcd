// Runs the whole test set (`npm test`): the headless integration suites and the static checks, side
// by side, one process each. They share nothing (no files written, no ports), so the wall time is the
// slowest task instead of the sum. The same checks run as before; none is dropped.
//
//   node tests/run.mjs [root] [--serial] [--jobs N] [--shard I/N] [--list]
//
// --shard I/N runs the I-th of N shares of the tasks (CI runs the N shares as parallel jobs, each on
// its own machine; ADR-153). The shares are dealt from each task's `est` (its seconds on a CI runner),
// longest first, each to the share with the least so far: every task lands in exactly one share, and a
// task added to TASKS is dealt by itself. --list prints the shares and runs nothing.
//
// Each task's output is held and printed whole when the task ends, so two suites never interleave.
// Exit code: 0 when every task passed, 1 otherwise. One suite on its own is still
// `node tests/integration/<suite>.mjs . <scenario>`.
//
// On the owner's machine (no CI env; ADR-205) the run is kept light so the PC stays usable while agents
// test: every worker runs at below-normal priority (a game or the browser gets the CPU first), and all
// runs on the machine share one pool of ABYSS_JOBS slots (default 8): two agents' `npm test` queue in
// it instead of starting 48 processes. --only <names> runs only the tasks whose name starts with one of
// the comma-separated names (`--only integ,life`). On CI none of this applies: it runs as before.
//
// --changed runs only the tasks that cover what this branch changed since it left origin/main
// (committed, staged, unstaged and new files; --base <ref> to compare with another): tests/changed.mjs
// holds the rules, and a file they do not know runs everything. With --list it prints the pick and why,
// and runs nothing. It is the local check before a PR; CI still runs every task (ADR-276).
import { spawn } from 'node:child_process';
import { pickTasks, changedFiles } from './changed.mjs';
import { availableParallelism, constants, setPriority, tmpdir } from 'node:os';
import { mkdirSync, openSync, writeSync, closeSync, readFileSync, unlinkSync, rmdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const VALUED = new Set(['--jobs', '--shard', '--only', '--base']);
const root = resolve(args.find((a, i) => !a.startsWith('--') && !VALUED.has(args[i - 1])) ?? '.');

// integ's TIMING scenario (a grid of placements per wyrm attack) is about two thirds of that suite,
// so it runs beside the rest of integ, in TIMING_PARTS parts: integ.mjs takes every n-th attack of
// its own list (GCD_TM_SHARD), so an attack added there is covered without a change here.
const TIMING_PARTS = 4;
const INTEG = 'tests/integration/integ.mjs';
// The rest of integ is still the longest task, so these scenarios (the hero's model and the world:
// about half of it) run as a second process. `integ` runs `all` without them, so a new scenario
// lands there by itself, and it keeps the checks across scenarios (the event catalogue).
const INTEG_2 = ['hero', 'herolife', 'herolook', 'herohand', 'heroweight', 'heroarms', 'herorun', 'herostance', 'heroidles', 'heroantics', 'heroref', 'looks', 'terrain', 'fire', 'bullets'];
// WRECKAGE (a whole seeded AI fight on the clearing, its bounds on what stands and what burns) in a process of its
// own: after the scenarios before it in `integ` (SFX's audio state: the same seed burnt 24 pieces through after it,
// 12 alone, 2026-11-28), its fight was a different fight. Alone it is the fight its bounds were tuned on.
const INTEG_OWN = ['wreckage'];
// lord's longest scenarios, each a process of its own (`fxlooks` replays SPELLS and TERRAIN under four
// looks: about half the suite; `pace` plays every form for minutes per seed). `lord` runs the rest.
const LORD = 'tests/integration/lord.mjs';
const LORD_OWN = ['fxlooks', 'pace'];
// city's (Halcyon Plaza): the pace meter and the fencing bot's three fights, each a process of its own
const CITY = 'tests/integration/city.mjs';
const CITY_OWN = ['pace', 'win'];
// veil's (the Veiled Crossing): the pace meter, a process of its own, and half of the rest (by CI's scenario seconds), another: as
// one it took 608 - 612 s on CI, past the watchdog's 660 with the drawn bodies on (2026-12-25). A new scenario lands in `veil`.
const VEIL = 'tests/integration/veil.mjs';
const VEIL_OWN = [['pace'], ['downtime', 'polish', 'spellfight', 'motion', 'mix', 'null', 'cast', 'down', 'spent']];
// world's: the wyrm's hazards and what walks every level, a process of their own (as one 362 - 387 s on CI, past the watchdog's
// 402 with the drawn bodies on, 2026-12-25). A new scenario lands in `world`; `budget` is timed alone (ALONE).
const WORLD = 'tests/integration/world.mjs';
const WORLD_OWN = ['hazards', 'sets', 'spread', 'roam', 'bite'];
// saint's (the Last Foundry and the False Saint): its heaviest scenarios, each a process of its own (as one process
// beside three other suites the whole suite ran 676 s on CI and pushed its share past the 20-minute job limit,
// 2026-11-28). Local seconds alone: tunePace 39, v04Shell 29, v04Motion 29, v04Hands 21, tuneTraining 15, arFair 14,
// mllinks 13; the rest 157. `saint` runs `all` without them, so a new scenario lands there by itself.
const SAINT = 'tests/integration/saint.mjs';
const SAINT_CHROME = ['chromeStory', 'chromeHits', 'chromeForms', 'chromeCannon', 'chromeAlloc'];
const SAINT_OWN = ['tunePace', 'v04Shell', 'v04Motion', 'v04Hands', 'tuneTraining', 'arFair', 'mllinks', ...SAINT_CHROME];
// the training room's scenarios (tr*), a process of their own: still the longest task with them in `saint`
// (about 600 s on CI, 2026-11-30; they are about a third of it). ADR-324
const SAINT_TR = ['trData', 'trRefuse', 'trPools', 'trCrucible', 'trRelic', 'trOffertory', 'trProstration', 'trDiesIrae', 'trChange', 'trUse'];
// fxlooks' TERRAIN check (TERRAIN under '0', then under one look) was nearly all of it: about 9 min,
// the whole CI run's wall. Each look is a process of its own (lord.mjs GCD_FX); the main fxlooks task
// leaves those out, so a part added there runs in it by itself. (Each plays TERRAIN under '0' again as its
// reference. 'a' and 'b' in one process would play it once less, but the process peaked at 11.3 GB, against
// 7.6 GB for one look: every replay of the real crater keeps its memory. ADR-324)
const FX_TERRAIN = ['a', 'b', 'ship'].map((l) => `same-terrain@${l}`);
// life's files in three processes (GCD_SKIP leaves the first two groups out of `life`, so a new file
// lands there by itself); as one, it was the longest task after fxlooks (about 7 min)
const LIFE = 'tests/integration/life.mjs';
// (a third group, 2026-11-30: `life` alone was still the longest task, 658 s on CI; ADR-324)
const LIFE_OWN = [['core', 'steps', 'answer', 'hang'], ['weather', 'creatures', 'lamps', 'tremor'], ['air', 'arrival', 'fast']];

// [name, node args, env, est]. est: seconds in a CI share (2026-11-30: the mean of two green runs, PR #242's and
// #249's; a part split off since, its share of the task by local scenario seconds; four tasks beside each other on a
// 4-core runner). It only deals the shares: a stale one costs balance, never coverage (stale ones left one share
// 6 min long and another 18, 2026-11-30; ADR-324). Each task's log ends with its scenarios' seconds, longest first.
const TASKS = [
  ['integ', [INTEG, '.', 'all'], { GCD_SKIP: ['timing', ...INTEG_2, ...INTEG_OWN].join(',') }, 590],
  ['integ wreckage', [INTEG, '.', INTEG_OWN.join(',')], {}, 39],
  ['lord', [LORD, '.', 'all'], { GCD_SKIP: LORD_OWN.join(',') }, 387],
  ['woke', ['tests/integration/woke.mjs', '.', 'all'], {}, 242],
  ['asc', ['tests/integration/asc.mjs', '.', 'all'], {}, 395],
  ...Array.from({ length: TIMING_PARTS }, (_, i) => [`integ timing ${i + 1}/${TIMING_PARTS}`, [INTEG, '.', 'timing'], { GCD_TM_SHARD: `${i + 1}/${TIMING_PARTS}` }, 170]),
  ['duel', ['tests/integration/duel.mjs', '.', 'all'], {}, 378],
  ['fox', ['tests/integration/fox.mjs', '.', 'all'], {}, 256],
  ...FX_TERRAIN.map((k, i) => [`lord fxlooks ${k.split('@')[1]}`, [LORD, '.', 'fxlooks'], { GCD_FX: k }, [209, 241, 294][i] ?? 250]),
  ['life', [LIFE, '.', 'all'], { GCD_SKIP: LIFE_OWN.flat().join(',') }, 372],
  ...LIFE_OWN.map((g, i) => [`life ${g[0]} +`, [LIFE, '.', g.join(',')], {}, [430, 517, 286][i] ?? 300]),
  ['city', [CITY, '.', 'all'], { GCD_SKIP: CITY_OWN.join(',') }, 163],
  ['lord pace', [LORD, '.', 'pace'], {}, 116],
  ['world', [WORLD, '.', 'all'], { GCD_SKIP: ['budget', ...WORLD_OWN].join(',') }, 201],
  [`world ${WORLD_OWN[0]} +`, [WORLD, '.', WORLD_OWN.join(',')], {}, 201],
  ['city pace', [CITY, '.', 'pace'], {}, 121],
  ['integ hero + world', [INTEG, '.', INTEG_2.join(',')], {}, 428],
  ['sheath', ['tests/integration/sheath.mjs', '.', 'all'], {}, 124],
  ['lord fxlooks', [LORD, '.', 'fxlooks'], { GCD_FX: FX_TERRAIN.map((k) => `!${k}`).join(',') }, 72],
  ['city win', [CITY, '.', 'win'], {}, 54],
  ['dbfx', ['tests/integration/dbfx.mjs', '.', 'all'], {}, 1],
  ['dbmatrix', ['tests/integration/dbmatrix.mjs', '.'], {}, 1],
  ['dbsfx', ['tests/integration/dbsfx.mjs', '.'], {}, 1],
  ['veil', [VEIL, '.', 'all'], { GCD_SKIP: VEIL_OWN.flat().join(',') }, 330],
  ['veil pace', [VEIL, '.', VEIL_OWN[0].join(',')], {}, 124],
  [`veil ${VEIL_OWN[1][0]} +`, [VEIL, '.', VEIL_OWN[1].join(',')], {}, 330],
  // saint's (the Last Foundry and the False Saint): the later agents' scenarios run in `saint` too
  ['saint', [SAINT, '.', 'all'], { GCD_SKIP: [...SAINT_OWN, ...SAINT_TR].join(',') }, 414],
  ['saint training room', [SAINT, '.', SAINT_TR.join(',')], {}, 182],
  ['saint pace', [SAINT, '.', 'tunePace'], {}, 144],
  ['saint v04 shell', [SAINT, '.', 'v04Shell'], {}, 74],
  ['saint v04 motion', [SAINT, '.', 'v04Motion'], {}, 112],
  ['saint v04 hands', [SAINT, '.', 'v04Hands'], {}, 54],
  ['saint training', [SAINT, '.', 'tuneTraining'], {}, 58],
  ['saint fair', [SAINT, '.', 'arFair'], {}, 34],
  ['saint links', [SAINT, '.', 'mllinks'], {}, 29],
  ['saint chrome', [SAINT, '.', SAINT_CHROME.join(',')], {}, 95],
  // his terrain moves on the Nave of Glass, the game's default stage (ADR-321); the rest of the suite runs on the Last Foundry
  ['saint nave', [SAINT, '.', 'nave,trCrucible,trRelic,trOffertory,trProstration,trDiesIrae,trChange'], { GCD_FSSTAGE: 'nave' }, 70],
  ['saint cathedral', [SAINT, '.', 'cathedral,trCrucible,trRelic,trOffertory,trProstration,trDiesIrae,trChange'], { GCD_FSSTAGE: 'cathedral' }, 75],
  ['groundfx', ['tests/integration/groundfx.mjs', '.', 'all'], {}, 37],
  ['dragonProps', ['tests/integration/dragonProps.mjs', '.', 'all'], {}, 39],
  ['dggrass', ['tests/integration/dgGrass.mjs', '.'], {}, 1],
  ['dpfloor', ['tests/integration/dpfloor.mjs', '.', 'all'], {}, 16],
  ['astrapractice', ['tests/integration/astraPractice.mjs', '.'], {}, 8],
  // the boss practice (?bossPractice=1, dev/README.md), every boss of the registry in two parts (about 50 s each; est 1 as
  // whiff's: dealt last, they leave the other tasks where they are)
  ['bosspractice 1/2', ['tests/integration/bossPractice.mjs', '.', 'names,boss,dress,arena,switch,page', '1/2'], {}, 1],
  ['bosspractice 2/2', ['tests/integration/bossPractice.mjs', '.', 'names,boss,dress,arena,switch,page', '2/2'], {}, 1],
  ['records', ['tests/integration/records.mjs', '.', 'all'], {}, 1],
  // every boss against the combat standard's floors (ADR-combat-standard)
  ['standard', ['tests/integration/standard.mjs', '.'], {}, 3],
  ['combatink', ['tests/integration/combatInk.mjs', '.'], {}, 18],
  // the blade against shots (ADR-shot-cut): Tian Lei's and the wyrm's shots and beams, cut, sent back, carved
  // (est 1 as whiff's: dealt last, it leaves the other tasks where they are)
  // (four parts: 45 - 70 s each here. In one it was 260 s, and CI's machine did not get through it in the watchdog's 640)
  ...['rules,swats,green,off', 'sweeps,orb', 'beams,clash,wyrm', 'demos'].map((parts, i) => [`shotcut ${i + 1}/4`, ['tests/integration/shotcut.mjs', '.', parts], {}, 1]),
  // ... every other boss's, one by one; and whole fights with it on, all of them
  ['shotbosses', ['tests/integration/shotcut.mjs', '.', 'bosses'], {}, 1],
  ['shotfights', ['tests/integration/shotcut.mjs', '.', 'fights'], {}, 1],
  ['sprintpose', ['tests/integration/sprintPose.mjs', '.'], {}, 22],
  ['runcarry', ['tests/integration/runCarry.mjs', '.'], {}, 22],
  // the hero refinement pass (ADR-hero-refine): no old clip in any join, the cloth cloak, the level thrusts, the fight as it was
  ['cleanjoin combos', ['tests/integration/cleanJoin.mjs', '.', 'combos,held,smooth'], {}, 130],
  ['cleanjoin bosses', ['tests/integration/cleanJoin.mjs', '.', 'rolls,hands,parry,hurt,ash,starless,grove'], {}, 150],
  ['cloak a', ['tests/integration/cloak.mjs', '.', 'a'], {}, 48], // (a .. g: the options the pass's rounds were made of)
  ['cloak b', ['tests/integration/cloak.mjs', '.', 'b'], {}, 67],
  ['cloak c', ['tests/integration/cloak.mjs', '.', 'c'], {}, 110],
  ['thrust a', ['tests/integration/thrust.mjs', '.', 'a'], {}, 52],
  ['thrust b', ['tests/integration/thrust.mjs', '.', 'b'], {}, 69],
  ['thrust c', ['tests/integration/thrust.mjs', '.', 'c'], {}, 69],
  ['thrust d', ['tests/integration/thrust.mjs', '.', 'd'], {}, 80],
  ['thrust e', ['tests/integration/thrust.mjs', '.', 'e'], {}, 90],
  ['thrust f', ['tests/integration/thrust.mjs', '.', 'f'], {}, 105],
  ['thrust g', ['tests/integration/thrust.mjs', '.', 'g'], {}, 115],
  ['refine a', ['tests/integration/refine.mjs', '.', 'a'], {}, 45],
  ['refine b', ['tests/integration/refine.mjs', '.', 'b'], {}, 125],
  ['refine c', ['tests/integration/refine.mjs', '.', 'c'], {}, 135],
  ['refine d', ['tests/integration/refine.mjs', '.', 'd'], {}, 135],
  ['refine e', ['tests/integration/refine.mjs', '.', 'e'], {}, 145],
  ['refine f', ['tests/integration/refine.mjs', '.', 'f'], {}, 160],
  ['refine g', ['tests/integration/refine.mjs', '.', 'g'], {}, 160],
  ['refine h', ['tests/integration/refine.mjs', '.', 'h'], {}, 170],
  ['refine i', ['tests/integration/refine.mjs', '.', 'i', 'blows'], {}, 45], // (h with other joins, which cleanjoin draws)
  ['wildforks', ['tests/integration/wildForks.mjs', '.'], {}, 10],
  ['duelcontact', ['tests/integration/duelContact.mjs', '.'], {}, 32],
  ['autoq', ['tests/integration/autoq.mjs', '.', 'all'], {}, 1],
  ['bosshero', ['tests/integration/bosshero.mjs', '.'], {}, 1],
  // the Tripo hero's hands: every hand and arm bug the owner found, held by a number (ADR-tripo-hands-test)
  ['tripohands', ['tests/integration/tripohands.mjs', '.'], {}, 6],
  ['gripreset', ['tests/integration/reverseGripReset.mjs', '.'], {}, 3], // interrupted finisher, reset and next contact
  ['bodyskin', ['tests/integration/bodyskin.mjs', '.'], {}, 6], // (the Tripo hero's skinned body, ?tripoSkin=b: ADR-tripo-body-skin)
  // every level's boss through its suite's `bossmotion` with the hard bars asserted (ADR-302), in three parts of three
  // bosses so the shares can spread them: as one task (~8 min on a shared CI runner) it pushed a share past the
  // 20-minute job limit. Each part checks the whole level registry. (Check `--shard I/6 --list` when you change an
  // estimate here: one deal put lord, duel and two lord fxlooks tasks side by side and the runner was shut down.)
  ['bossmotion 1/3', ['tests/integration/bossMotionAll.mjs', '.', 'lord,saint,fox'], {}, 164],
  ['bossmotion 2/3', ['tests/integration/bossMotionAll.mjs', '.', 'duel,veil,city'], {}, 94],
  ['bossmotion 3/3', ['tests/integration/bossMotionAll.mjs', '.', 'woke,asc,sheath'], {}, 80],
  // the fights' clarity switches (?face=, ?limbs=, ?straight=): what each does and what it may not touch
  // (est 1 each, on purpose, like whiff below: the deal of the heavy suites stays as it is)
  ['clarity 1/3', ['tests/integration/clarity.mjs', '.', 'switches,ash,ring,veil'], {}, 1],
  ['clarity 2/3', ['tests/integration/clarity.mjs', '.', 'starless,fox,code'], {}, 1],
  ['clarity 3/3', ['tests/integration/clarity.mjs', '.', 'grove,city,foundry'], {}, 1],
  ['cost', ['tests/integration/cost.mjs', '.', 'all'], {}, 24],
  ['glyphcheck', ['tests/glyphcheck.mjs', '.'], {}, 1],
  ['namecheck', ['tests/namecheck.mjs', '.'], {}, 1],
  ['changelogcheck', ['tests/changelogcheck.mjs', '.'], {}, 1],
  ['changedcheck', ['tests/changedcheck.mjs', '.'], {}, 1],
  ['servecheck', ['tests/servecheck.mjs', '.'], {}, 1],
  ['gatecheck', ['tests/gatecheck.mjs', '.'], {}, 1],
  ['versioncheck', ['tests/versioncheck.mjs', '.'], {}, 1],
  ['movecheck', ['tests/movecheck.mjs', '.'], {}, 1],
  ['motioncheck', ['tests/motioncheck.mjs', '.'], {}, 1],
  ['bosslabcheck', ['tests/bosslabcheck.mjs', '.'], {}, 1],
  ['synccheck', ['tests/synccheck.mjs', '.'], {}, 5],
  ['pagecheck', ['tests/pagecheck.mjs', '.'], {}, 1],
  // the reach bar (ADR-304): every boss's blows on the hero, drawn where they land; each suite's `reachbar` on its own
  ...[['duel', 35], ['lord', 32], ['asc', 29], ['fox', 23], ['sheath', 18], ['woke', 25], ['city', 16], ['veil', 36], ['saint', 53]].map(([s, est]) => [`${s} reach`, [`tests/integration/${s}.mjs`, '.', 'reachbar'], {}, est]),
  ['integ reach', [INTEG, '.', 'wyrmreachbar'], {}, 21],
  // the air meter's bar (ADR-301): every level of the registry, a process each, against the runner and the roller
  // (est 1, not its 354 s in a CI share, on purpose: dealt last, it leaves every other task where main's deal puts
  // them. At 200, 280 and 350 the deal moved the heavy suites together (life alone peaks at 6.2 GB, lord all and
  // lord fxlooks beside it) and a 16 GB runner was shut down mid-job four times while every task passed alone;
  // whiff itself peaks at 2.2 GB, a level at a time)
  ['whiff', ['tests/integration/whiff.mjs', '.', 'all', 'bar'], {}, 1],
  // the bosses' body (ADR-boss-body, `?bossBody=`): every duelist with 0, a and b, in four parts (40 - 70 s a boss; in three
  // the first took 242 - 364 s of its 400 on CI, 2026-12-25; est 1 as whiff's: dealt last, they leave the other tasks where they are)
  ['bossbody 1/4', ['tests/integration/bossBody.mjs', '.', 'ash,starless'], {}, 1],
  ['bossbody 2/4', ['tests/integration/bossBody.mjs', '.', 'ring,fox'], {}, 1],
  ['bossbody 3/4', ['tests/integration/bossBody.mjs', '.', 'grove,code'], {}, 1],
  ['bossbody 4/4', ['tests/integration/bossBody.mjs', '.', 'rest'], {}, 1],
  // the duelists' drawn body (`?anatomy=`, ADR-boss-anatomy): the old figure to the last digit when told to copy it, the same
  // fight frame for frame with the switch on and off, a number in every joint, every move laid out under every option of every look
  // switch, and bars on what stands on the floor and how, in every move (est 1 as whiff's: dealt last)
  ...[['1/3', 'ash,starless,ring'], ['2/3', 'fox,grove,code'], ['3/3', 'city,veil,foundry']].map(([n, l]) =>
    [`anatomy fight ${n}`, ['tests/integration/anatomy.mjs', '.', 'fight,options,skin', l], { GCD_SECS: '12', GCD_SEEDS: '3' }, 1]),
  // (every move of every phase, twice: a boss a task. Three together took 200 - 280 s here, and CI takes twice as long: past the
  // watchdog's least, 300 s)
  ...['ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'].map((l) => [`anatomy twin ${l}`, ['tests/integration/anatomy.mjs', '.', 'twin,joints', l], {}, 1]),
  ...[['1/3', 'starless,fox,grove'], ['2/3', 'ring,code,veil'], ['3/3', 'ash,city,foundry']].flatMap(([n, l]) => ['legs', 'walks'].map((k) => [`anatomy ${k} ${n}`, ['tests/integration/anatomy.mjs', '.', k, l], {}, 1])),
  // Halcyon's Backhand and his landing out of the dash (`?halBackhand=`, `?halTouch=`; ADR-hal-backhand, ADR-hal-touch), on his
  // own model: 10 - 30 s and 0.5 GB each (est 1 as whiff's: dealt last, they leave the other tasks where they are)
  ['halmotion 1/3', ['tests/integration/halMotion.mjs', '.', 'backhand'], {}, 1],
  ['halmotion 2/3', ['tests/integration/halMotion.mjs', '.', 'landing'], {}, 1],
  ['halmotion 3/3', ['tests/integration/halMotion.mjs', '.', 'fights'], {}, 1],
  // the Hauler's drawn body (`?anatomy=`, ADR-boss-anatomy): the old figure when told to copy it, the same fight either way,
  // and the bars on his soles, folds and joints in every move and phase and where a fight cuts him short: 25 - 45 s and 0.5 GB
  // each (est 1 as whiff's: dealt last)
  ['haulermotion 1/3', ['tests/integration/haulerMotion.mjs', '.', 'twin,fight'], {}, 1],
  ['haulermotion 2/3', ['tests/integration/haulerMotion.mjs', '.', 'bars'], {}, 1],
  ['haulermotion 3/3', ['tests/integration/haulerMotion.mjs', '.', 'cuts'], {}, 1],
  // Vaelgrim's drawn body (`?anatomy=`, ADR-boss-anatomy), on his own sculpture: what is drawn never reaches what is fought, in a
  // fight, in every move of every phase and with the switch thrown in the middle; switched off, nothing of it is left on him
  ['wyrmdrawn 1/5', ['tests/integration/wyrmDrawn.mjs', '.', 'fight'], {}, 1],
  ['wyrmdrawn 2/5', ['tests/integration/wyrmDrawn.mjs', '.', 'switch,safe'], {}, 1],
  ...[1, 2, 3].map((ph) => [`wyrmdrawn ${ph + 2}/5`, ['tests/integration/wyrmDrawn.mjs', '.', 'moves'], { GCD_PHASES: String(ph) }, 1]),
  // what hangs on the duelists' drawn bodies: a number in every point, off the floor, no longer than it is cut, gone with the switch
  ...[['1/3', 'ash,starless,ring'], ['2/3', 'fox,grove,code'], ['3/3', 'city,veil,foundry']].map(([n, l]) => [`cloth ${n}`, ['tests/integration/cloth.mjs', '.', l], {}, 1]),
  // what one frame leaves for the browser to clean up, counted over a fight (tests/garbage-baseline.json; ADR-206): about 10 s
  // here, two processes side by side (est 1 as whiff's and last in this list: it leaves the other tasks where they are)
  ['garbage', ['tests/integration/garbage.mjs', '.', 'all'], {}, 1],
];
// Run on their own once the tasks above are done, one at a time: checks that read wall-clock time.
// world's `budget` times 3600 frames of the forest's destruction and reads the 99.9th percentile (the
// 4th slowest frame). Beside three other suites on a 4-core CI runner, the OS's scheduling decided it,
// not the code: the same tree read p99.9 0.3 - 0.6 ms alone and 1.65 / 2.53 ms on two CI runs (the
// budget is 1.5), with `destructibles.js` unchanged.
const ALONE = [
  ['world budget', ['tests/integration/world.mjs', '.', 'budget'], {}, 13],
];
// what a task must not inherit from the caller's shell: these narrow what a suite runs
const NARROWING = ['GCD_SKIP', 'GCD_TM', 'GCD_TM_SHARD', 'GCD_FX'];

// The heavy suites' peak memory (GB, maxRSS, measured 2026-11-30 with every task run once; the rest stay under
// 2.2 GB). A share's tasks run four at a time, longest first, so its heavy suites run side by side: dealt on time
// alone, life, lord, fox and a fxlooks look landed in one share (26 GB summed), and a 16 GB runner has been shut down
// by such a mix four times (main's deal, which runs, peaks at 20). So (ADR-324):
//   - the deal keeps each share's heavy suites under SHARE_GB summed (a task goes to the lightest share in seconds
//     that it fits; the lightest of all when none does);
//   - on CI a run starts a heavy task only while the heavy ones running beside it stay under MEM_GB (it starts a
//     lighter task meanwhile; one always runs). ABYSS_MEM_GB sets it; the owner's machine has none unless set.
// A heavy task added later: measure it (process.resourceUsage().maxRSS at exit) and list it here.
// (veil's two halves: 5.5 and 4.1 measured 2026-12-25; it was 9.5 whole)
const PEAK_GB = {
  veil: 6.0, 'veil downtime +': 4.6, lord: 7.9, 'lord fxlooks a': 7.6, 'lord fxlooks b': 7.6, 'lord fxlooks ship': 7.6, saint: 7.9, 'life air +': 6.0, woke: 6.0,
  asc: 5.2, city: 4.9, fox: 4.4, integ: 3.9, 'saint training room': 3.8, duel: 3.1, 'saint v04 shell': 2.9, 'saint v04 motion': 2.9,
  sheath: 2.7, 'saint chrome': 4.0, 'saint nave': 3.2,
};
const SHARE_GB = 24;
const MEM_GB = Number(process.env.ABYSS_MEM_GB) || (process.env.CI ? 18 : Infinity);
// The order a share runs its tasks in: by est, except where the real seconds differ on purpose (whiff's est is 1:
// see TASKS); run last, its seconds are the share's tail. 220 s until 2026-11; past 300 s on CI by 2026-12-01
// (ten levels, the False Saint's the slowest), which the hang watchdog below reads, so keep it honest.
// (shotcut's parts: 45 - 70 s; shotbosses: 150 - 190, 390 on CI; shotfights: 70 - 85, the same there; bossbody: 100 - 140 s here, 0.9 GB; clarity: 75, 0.6 GB; bosspractice: 100, 2 GB; anatomy legs: 110, twin: 50 - 100; CI takes
// about twice as long, too near the watchdog's least, 300 s)
const RUN_SECS = { whiff: 340, 'shotcut 1/4': 170, 'shotcut 2/4': 170, 'shotcut 3/4': 200, 'shotcut 4/4': 170, shotbosses: 390, shotfights: 160, 'bossbody 1/4': 200, 'bossbody 2/4': 200, 'bossbody 3/4': 170, 'bossbody 4/4': 170, 'clarity 1/3': 170, 'clarity 2/3': 170, 'clarity 3/3': 170, 'bosspractice 1/2': 200, 'bosspractice 2/2': 200, 'anatomy legs 1/3': 220, 'anatomy legs 2/3': 220, 'anatomy legs 3/3': 220, 'anatomy twin ash': 180, 'anatomy twin starless': 200, 'anatomy twin ring': 200, 'anatomy twin code': 200, 'anatomy twin foundry': 180 };

// --shard I/N: deal every task (ALONE ones too) to N shares, longest first, each to the lightest share (PEAK_GB)
function deal(n) {
  const shares = Array.from({ length: n }, () => ({ load: 0, mem: 0, tasks: [], alone: [] }));
  const all = [...TASKS.map((t) => [t, 'tasks']), ...ALONE.map((t) => [t, 'alone'])];
  const order = all.map((x, i) => [x, i]).sort((a, b) => (b[0][0][3] ?? 60) - (a[0][0][3] ?? 60) || a[1] - b[1]);
  for (const [[t, kind]] of order) {
    const gb = PEAK_GB[t[0]] ?? 0, byLoad = shares.slice().sort((a, b) => a.load - b.load);
    const s = byLoad.find((x) => x.mem + gb <= SHARE_GB) ?? byLoad[0];
    s.load += t[3] ?? 60;
    s.mem += gb;
    s[kind].push(t);
  }
  const secs = (t) => RUN_SECS[t[0]] ?? t[3] ?? 60;
  for (const s of shares) s.tasks.sort((x, y) => secs(y) - secs(x));
  return shares;
}
let tasks = TASKS, alone = ALONE, label = '';
const shardArg = valueOf('--shard');
if (shardArg !== undefined) {
  const m = /^(\d+)\/(\d+)$/.exec(shardArg);
  const [i, n] = m ? [Number(m[1]), Number(m[2])] : [0, 0];
  if (!m || n < 1 || i < 1 || i > n) { process.stdout.write(`--shard wants I/N with 1 <= I <= N (got ${shardArg})\n`); process.exit(2); }
  const shares = deal(n);
  if (flag('--list')) {
    shares.forEach((s, k) => process.stdout.write(`shard ${k + 1}/${n} (~${s.load} s of tasks): ${[...s.tasks, ...s.alone].map((t) => t[0]).join(', ')}\n`));
    process.exit(0);
  }
  ({ tasks, alone } = shares[i - 1]);
  label = ` (shard ${i}/${n})`;
  process.stdout.write(`shard ${i}/${n}: ${[...tasks, ...alone].map((t) => t[0]).join(', ')}\n`);
} else if (flag('--list') && !flag('--changed')) {
  // --json: each task's name and the script it runs (tests/changedcheck.mjs reads it)
  if (flag('--json')) process.stdout.write(`${JSON.stringify([...TASKS, ...ALONE].map((t) => ({ name: t[0], file: t[1][0] })))}\n`);
  else process.stdout.write(`${[...TASKS, ...ALONE].map((t) => t[0]).join(', ')}\n`);
  process.exit(0);
}

if (flag('--changed')) {
  if (valueOf('--only') !== undefined) { process.stdout.write('--changed and --only pick the tasks two ways: pass one\n'); process.exit(2); }
  let got = null;
  try { got = changedFiles(root, valueOf('--base')); } catch (e) {
    process.stdout.write(`--changed: could not read the branch's changes (${String(e.message).split('\n')[0]}): running everything\n`);
  }
  if (got) {
    const { ref, files } = got;
    const pick = pickTasks(files, [...TASKS, ...ALONE].map((t) => ({ name: t[0], file: t[1][0] })), root);
    const picks = (t) => [...pick.names].some((w) => t[0] === w || t[0].startsWith(`${w} `));
    const some = (by, n) => `${by.slice(0, n).join(', ')}${by.length > n ? ` and ${by.length - n} more` : ''}`;
    process.stdout.write(`--changed: ${files.length} file(s) changed since ${ref}\n`);
    if (pick.all) {
      process.stdout.write(`  everything, for ${some(pick.why.get('*'), 5)} (shared code, or no rule in tests/changed.mjs)\n`);
    } else {
      tasks = tasks.filter(picks);
      alone = alone.filter(picks);
      for (const [n, by] of pick.why) process.stdout.write(`  ${n.padEnd(15)} <- ${some(by, 4)}\n`);
      label += ' (changed)';
    }
    process.stdout.write(`  ${tasks.length + alone.length} of ${TASKS.length + ALONE.length} tasks; CI runs all of them on the PR\n`);
    if (flag('--list')) {
      process.stdout.write(`${[...tasks, ...alone].map((t) => t[0]).join(', ')}\n`);
      process.exit(0);
    }
    if (!tasks.length && !alone.length) { process.stdout.write('nothing to run\n'); process.exit(0); }
  }
}

const onlyArg = valueOf('--only');
if (onlyArg !== undefined) {
  const names = onlyArg.split(',').map((s) => s.trim()).filter(Boolean);
  const pick = (t) => names.some((w) => t[0] === w || t[0].startsWith(`${w} `));
  tasks = tasks.filter(pick);
  alone = alone.filter(pick);
  if (!tasks.length && !alone.length) { process.stdout.write(`--only ${onlyArg}: no task matches (see --list)\n`); process.exit(2); }
  label += ` (only ${names.join(', ')})`;
}

// the owner's machine (ADR-205): low priority and one pool of slots shared by every run; CI: as before
const LOCAL = !process.env.CI;
const POOL = Math.max(1, Math.floor(Number(process.env.ABYSS_JOBS)) || 8);
const SLOTS = join(tmpdir(), 'abyss-test-slots');
const asked = Number(valueOf('--jobs'));
const want = Number.isFinite(asked) && asked > 0 ? Math.floor(asked) : availableParallelism();
const jobs = flag('--serial') ? 1 : Math.max(1, Math.min(Math.max(1, tasks.length), LOCAL ? Math.min(want, POOL) : want));
if (LOCAL) {
  try { setPriority(constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not allowed: run at normal */ }
  mkdirSync(SLOTS, { recursive: true });
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const held = new Set();
// remove a dead run's slot file, under a lock (mkdir is atomic): two waiting runs may both have read the
// same dead pid, so the owner is read again inside the lock, and a file a live run has just made is kept
function reclaim(f, deadPid) {
  const lock = `${f}.reclaim`;
  try { mkdirSync(lock); } catch {
    // a lock left by a run killed mid-reclaim: drop it once it is old
    try { if (Date.now() - statSync(lock).mtimeMs > 10000) rmdirSync(lock); } catch { /* gone */ }
    return false;
  }
  try {
    let pid = 0;
    try { pid = Number(readFileSync(f, 'utf8')); } catch { return true; } // already gone: free to take
    if (pid !== deadPid) return false;
    try { unlinkSync(f); } catch { /* gone */ }
    return true;
  } finally {
    try { rmdirSync(lock); } catch { /* gone */ }
  }
}
// take one of the machine's POOL slots: a slot file names its run's pid; a dead run's slot is taken over
async function acquire() {
  if (!LOCAL) return null;
  let waited = false;
  for (;;) {
    for (let i = 0; i < POOL; i++) {
      const f = join(SLOTS, `slot-${i}`);
      if (held.has(f)) continue;
      try {
        const fd = openSync(f, 'wx');
        writeSync(fd, String(process.pid));
        closeSync(fd);
        held.add(f);
        return f;
      } catch {
        let pid = 0;
        try { pid = Number(readFileSync(f, 'utf8')); } catch { continue; }
        if (pid && pid !== process.pid && !alive(pid) && reclaim(f, pid)) i--;
      }
    }
    if (!waited) { waited = true; process.stdout.write(`(all ${POOL} test slots on this machine are busy: waiting for another run)\n`); }
    await new Promise((r) => setTimeout(r, 1000));
  }
}
function release(f) {
  if (!f) return;
  held.delete(f);
  try { unlinkSync(f); } catch { /* already gone */ }
}
const children = new Set();
// a run that is stopped takes its workers and its slots with it, so nothing is left running
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    for (const c of children) { try { c.kill(); } catch { /* gone */ } }
    for (const f of [...held]) release(f);
    process.exit(130);
  });
}
process.on('exit', () => { for (const f of [...held]) release(f); });

// The hang watchdog (CI only; ADR-ci-cancel-retry). Share 4 sometimes ran 30+ minutes where it takes 13
// (#285, #287, #290 on 2026-12-01; the same commits passed in 13 on a rerun): some task hung now and then, the
// job hit its time limit, GitHub kept no log, and nothing said which task. A task past HANG_LIMIT(est) is
// killed, reported as HUNG with its last lines, and run once more: a second hang (or a failure) fails it, a
// pass lets the run go green with the hang still listed in the summary, so the culprit can be found and fixed.
// Not on the owner's machine: there tasks queue behind other agents' runs at low priority and run slower.
// A task's usual seconds are RUN_SECS where it has one (whiff's est is 1 on purpose: its first run here
// killed it at 300 s on its last level, slow, not hung), else its est.
const HANG_LIMIT = (secs) => Math.round(Math.min(1200, Math.max(300, 2 * (secs ?? 60))));
const usualSecs = (task) => RUN_SECS[task[0]] ?? task[3];
const hung = [];
async function run(task) {
  const slot = await acquire();
  try {
    if (LOCAL) return await runTask(task);
    const limit = HANG_LIMIT(usualSecs(task));
    const first = await runTask(task, limit);
    if (!first.hung) return first;
    hung.push(task[0]);
    process.stdout.write(`\n##[warning]${task[0]} HUNG: killed after ${limit} s (it takes ~${usualSecs(task) ?? 60} s); running it once more\n`);
    const again = await runTask(task, limit);
    return again.hung ? { ...again, why: [`hung twice (killed after ${limit} s each time)`, ...again.why] } : again;
  } finally { release(slot); }
}

// a failed task's reasons, for the summary: its FAIL lines, or (a crash, a throw, a kill) its last lines
function whyFailed(text) {
  const lines = text.split(/\r?\n/);
  const fails = lines.filter((l) => /^FAIL\b/.test(l));
  return (fails.length ? fails : lines.filter((l) => l.trim()).slice(-15)).map((l) => (l.length > 300 ? `${l.slice(0, 300)} ...` : l));
}

// a scenario's header in a suite's output (`== scenario NAME (...)`; life.mjs: `== LIFE FILE.NAME`)
const SCENARIO_HEAD = /== (?:scenario|LIFE) [^(=\n]+/g;

function runTask([name, argv, taskEnv], limitS = 0) {
  return new Promise((done) => {
    let timedOut = false;
    let watchdog = null;
    const t0 = Date.now();
    const chunks = [];
    const env = { ...process.env };
    for (const k of NARROWING) delete env[k];
    // with a watchdog on Linux the task leads its own process group, so a kill takes the processes it started
    // too (whiff runs a process per level; killing whiff alone left its level running)
    const group = limitS > 0 && process.platform !== 'win32';
    const child = spawn(process.execPath, argv, { cwd: root, env: { ...env, ...taskEnv }, stdio: ['ignore', 'pipe', 'pipe'], detached: group });
    children.add(child);
    if (LOCAL && child.pid) { try { setPriority(child.pid, constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not allowed */ } }
    // each scenario's seconds, from when its header arrived (the output is held, so the log's own
    // timestamps cannot tell them): printed after the output as one `scenario seconds` line (ADR-324)
    const marks = [];
    child.stdout.on('data', (c) => {
      chunks.push(c);
      const hit = String(c).match(SCENARIO_HEAD);
      if (hit) for (const h of hit) marks.push([h.replace(/^== (scenario |LIFE )/, '').trim(), Date.now()]);
    });
    child.stderr.on('data', (c) => chunks.push(c));
    if (limitS > 0) {
      watchdog = setTimeout(() => {
        timedOut = true;
        try { if (group) process.kill(-child.pid, 'SIGKILL'); else child.kill('SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch { /* gone */ } }
      }, limitS * 1000);
    }
    let ended = false;
    const end = (code, note) => {
      if (ended) return;
      ended = true;
      if (watchdog) clearTimeout(watchdog);
      if (timedOut) { code = 1; note = `(HUNG: killed after ${limitS} s)`; }
      children.delete(child);
      const secs = (Date.now() - t0) / 1000;
      process.stdout.write(`\n===== ${name} (${secs.toFixed(1)} s) ${code === 0 ? 'passed' : 'FAILED'}${note ? ` ${note}` : ''} =====\n`);
      const output = Buffer.concat(chunks);
      process.stdout.write(output);
      if (marks.length) {
        const now = Date.now();
        const each = marks.map(([n, t], i) => [n, ((marks[i + 1]?.[1] ?? now) - t) / 1000]).sort((a, b) => b[1] - a[1]);
        process.stdout.write(`\n----- ${name}: scenario seconds, longest first (setup before the first ${((marks[0][1] - t0) / 1000).toFixed(1)} s): ${each.map(([n, s]) => `${n} ${s.toFixed(1)}`).join(' · ')}\n`);
      }
      done({ name, code, secs, hung: timedOut, why: code === 0 ? [] : whyFailed(output.toString('utf8')) });
    };
    child.on('error', (e) => end(1, `(could not start: ${e.message})`));
    child.on('close', (code, signal) => end(code ?? 1, signal ? `(signal ${signal})` : ''));
  });
}

const t0 = Date.now();
const queue = tasks.slice();
const results = [];
// the next task in order whose peak fits beside the heavy ones running (PEAK_GB, MEM_GB); none: wait for one to end
let heavyNow = 0;
const waiting = [];
const fits = (t) => !heavyNow || heavyNow + (PEAK_GB[t[0]] ?? 0) <= MEM_GB;
await Promise.all(Array.from({ length: jobs }, async () => {
  while (queue.length) {
    const k = queue.findIndex(fits);
    if (k < 0) { await new Promise((r) => waiting.push(r)); continue; }
    const t = queue.splice(k, 1)[0], gb = PEAK_GB[t[0]] ?? 0;
    heavyNow += gb;
    try { results.push(await run(t)); } finally { heavyNow -= gb; waiting.splice(0).forEach((r) => r()); }
  }
}));
for (const task of alone) results.push(await run(task));

const wall = (Date.now() - t0) / 1000;
const failed = results.filter((r) => r.code !== 0);
process.stdout.write(`\n===== summary${label}: ${jobs} at a time, then ${alone.length} alone, ${wall.toFixed(1)} s =====\n`);
for (const [name] of [...tasks, ...alone]) {
  const r = results.find((x) => x.name === name);
  process.stdout.write(`  ${r.code === 0 ? 'ok  ' : 'FAIL'}  ${name.padEnd(18)} ${r.secs.toFixed(1).padStart(6)} s\n`);
}
// a hang is named even when the second run passed: it is a bug to find (ADR-ci-cancel-retry)
if (hung.length) process.stdout.write(`\n##[warning]HUNG and run again (watchdog): ${hung.join(', ')}\n`);
// what failed, again at the bottom of the log, so a red run names its checks without a search
for (const r of failed) process.stdout.write(`\n----- why ${r.name} failed -----\n${r.why.join('\n')}\n`);
// Exit only once stdout has taken it all. On Linux a pipe takes 64 KiB at once and Node queues the
// rest; process.exit() throws that queue away. On CI the last task to end (often integ, whose output
// is hundreds of KiB) was printed as its first 64 KiB, its FAIL lines and the summary lost: 11 of 38
// red runs (2026-11-26 - 28) showed no reason at all. A write's callback runs once it, and every
// write queued before it, is flushed.
const last = failed.length ? `\n${failed.length} of ${results.length} FAILED: ${failed.map((r) => r.name).join(', ')}\n` : `\nALL ${results.length} PASSED\n`;
process.stdout.write(last, () => process.exit(failed.length ? 1 : 0));
