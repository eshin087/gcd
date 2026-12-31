// `npm test -- --changed`: which of run.mjs's tasks cover the files a branch changed (ADR-276).
//
// A local pre-check, not the gate: CI runs every task on every PR, and a PR merges only when that is
// green. So these rules aim at the suites a change is most likely to break, and anything they do not
// know (a file under src/ that no rule names, a shared module) runs everything.
//
// RULES: [pattern, tasks]. The FIRST rule whose pattern matches a file decides it, so the specific
// rules sit above the broad ones. tasks: names as in `--only` (a name picks the task of that name and
// every `<name> ...` part: 'lord' is lord, lord pace, lord fxlooks a ...), [] for none, or ALL.
// A new boss or level gets a rule here; tests/changedcheck.mjs fails until it has one.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ALL = 'all';

// where a boss lives: its folder, its level file, its set in src/world, and its suite
export const BOSSES = [
  { enemy: 'ashDisciple', level: 'ashfall', sets: ['courtyard'], suite: 'duel' },
  { enemy: 'starlessLord', level: 'starless', sets: ['throneHall', 'starfallProps'], suite: 'lord' },
  { enemy: 'ascendant', level: 'skybreak', sets: ['skybreakRing'], suite: 'asc' },
  { enemy: 'thousandFox', level: 'foxfire', sets: ['foxTerrace'], suite: 'fox' },
  { enemy: 'sheathed', level: 'grove', sets: ['windlessGrove'], suite: 'sheath' },
  { enemy: 'wokenOne', level: 'scripthall', sets: ['scriptHall'], suite: 'woke' },
  { enemy: 'halcyon', level: 'halcyon', sets: ['halcyonPlaza'], suite: 'city' },
  { enemy: 'untouched', level: 'veil', sets: ['veiledCrossing'], suite: 'veil' },
  { enemy: 'falseSaint', level: 'foundry', sets: ['lastFoundry', 'foundryProps', 'stageProto', 'naveSet', 'naveProps', 'cathedralSet', 'cathedralProps', 'townProps', 'glassArt', 'glassLight'], suite: 'saint' },
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dir = (p) => new RegExp(`^${esc(p)}/`);
const file = (p) => new RegExp(`^${esc(p)}$`);

// the world's shared pieces: what every level stands on
const WORLD = ['world', 'integ', 'life', 'groundfx', 'dpfloor', 'dragonProps', 'dggrass'];
const PRINT = ['dpfloor', 'dragonProps', 'dggrass', 'groundfx', 'world'];
// what runs in the garbage budget's fight on the Ashfall Courtyard (tests/integration/garbage.mjs), of the files the
// rules below give to a few suites only
const GARBAGE_FIGHT = /^src\/((combat|game|audio|dev|entities\/enemies\/ashDisciple)\/|(levels\/ashfall|world\/(colliders|life\/(letterBatch|ship)))\.js$)/;

export const RULES = [
  // docs and repo housekeeping: CI passes a docs-only PR at once; the WHAT'S NEW check reads CHANGELOG.md
  [file('CHANGELOG.md'), ['changelogcheck']],
  // the history's fragments (ADR-history-fragments): changelogcheck reads them all, the dev server serves
  // changes/ to WHAT'S NEW
  [/^(changes|docs\/(devlog|adr|roadmap))\//, ['changelogcheck']],
  [dir('scripts/motion'), ['motioncheck', 'bosslabcheck']],
  // the boss review (scripts/bosses/lab) and what it films and lists them with
  [/^(scripts\/bosses\/(lab\/.*|film\.js|geometry\.js|inventory\.mjs)|tests\/bosslabcheck\.mjs)$/, ['bosslabcheck']],
  [file('tests/motioncheck.mjs'), ['motioncheck']],
  [file('scripts/history.mjs'), ['changelogcheck', 'servecheck', 'pagecheck', 'versioncheck']],
  [/^(scripts\/(version|release)|tests\/versioncheck)\.mjs$/, ['changelogcheck', 'servecheck', 'pagecheck', 'versioncheck']], // the version and the release (ADR-auto-version)
  [/^(scripts\/gcd-sync\.mjs|tests\/synccheck\.mjs|\.claude\/settings\.json|\.codex\/hooks\.json|AGENTS\.md)$/, ['synccheck']],
  [/^(scripts\/serve|scripts\/moves\/(decide|clipServe)|tests\/servecheck)\.mjs$/, ['servecheck']], // the dev server and the decision page's: this PC only, no private files, no crash on a bad range
  [file('vercel.json'), ['gatecheck', 'pagecheck']], // what Vercel builds, and the headers it answers with
  [/^(scripts\/vercel-ignore\.mjs|tests\/gatecheck\.mjs|\.github\/workflows\/deploy-live\.yml)$/, ['gatecheck', 'versioncheck']],
  [/^(scripts\/keep-moving\.mjs|tests\/movecheck\.mjs|\.github\/workflows\/keep-moving\.yml)$/, ['movecheck']], // the bot that keeps PRs up to date
  [file('.github/workflows/ci.yml'), ['movecheck', 'pagecheck']],
  // the release page: its policy, its notice, the site lock, the store build's stand-ins
  [/^(scripts\/(build|page|sitelock)\.mjs|tests\/pagecheck\.mjs|LICENSE|src\/dev\/labStub\.js)$/, ['pagecheck']],
  [/^(docs|\.claude|\.github|scripts)\//, []],
  [/\.md$/, []],
  [/^(\.gitignore|\.gitattributes)$/, []],

  // the move checks (opt-in, report-only, not in run.mjs; moveChecks.README.md): no task runs them, but
  // the grip, duel contact and Wild Forks checks also use the move harness
  [file('tests/integration/moveHarness.mjs'), ['tripohands', 'duelcontact', 'sprintpose', 'runcarry', 'cleanjoin', 'cloak', 'thrust', 'refine', 'wildforks', 'combatink', 'bossbody', 'halmotion', 'clarity', 'anatomy', 'cloth', 'haulermotion', 'bosspractice', 'garbage', 'shotcut']],
  // the wyrm polish pass's tail probe (integ's tailflow scenario imports it)
  [file('tests/integration/tailFlow.mjs'), ['integ']],
  [/^tests\/integration\/move(Checks|Record|Metrics|Wyrm)\.mjs$/, []],
  // the tests themselves: a suite's own file runs that suite, a helper the suites that import it
  // (suiteRule, before these rules); a test file no suite reads falls through to ALL
  [dir('tests/integration/life'), ['life']],
  [file('tests/cost-baseline.json'), ['cost']],
  [file('tests/garbage-baseline.json'), ['garbage']],
  [file('tests/bossmotion-baseline.json'), ['bossmotion']],
  [file('tests/glyphcheck.mjs'), ['glyphcheck']],
  [file('tests/namecheck.mjs'), ['namecheck']],
  [file('tests/changelogcheck.mjs'), ['changelogcheck']],
  [/^tests\/(changed|changedcheck)\.mjs$/, ['changedcheck']],

  // Halcyon's folder: a boss's tasks (below), and his own motions
  [dir('src/entities/enemies/halcyon'), ['city', 'bossmotion', 'whiff', 'standard', 'bossbody', 'halmotion', 'clarity', 'anatomy', 'cloth', 'shotbosses', 'shotfights']],
  // Tian Lei's: a boss's tasks, and the blade against his shots and beams
  [dir('src/entities/enemies/ascendant'), ['asc', 'bossmotion', 'whiff', 'standard', 'bossbody', 'clarity', 'anatomy', 'cloth', 'shotcut', 'shotfights']],
  // one boss: his folder, his level, his set
  ...BOSSES.flatMap((b) => [
    [dir(`src/entities/enemies/${b.enemy}`), [b.suite, 'bossmotion', 'whiff', 'standard', 'bossbody', 'clarity', 'anatomy', 'cloth', 'shotbosses', 'shotfights']], // (whiff: the air meter's bar walks every level, ADR-301)
    [file(`src/levels/${b.level}.js`), [b.suite, 'world']],
    ...b.sets.map((s) => [file(`src/world/${s}.js`), [b.suite, 'world']]),
  ]),
  // the Hauler (ADR-hauler-proto) and its level, the Interchange (ADR-interchange; no suite of its own yet: the world's
  // walk every level, whiff and bossmotion too)
  [dir('src/entities/enemies/hauler'), ['glyphcheck', 'world', 'whiff', 'bossmotion', 'standard', 'haulermotion', 'shotbosses', 'shotfights']],
  [file('scripts/bosses/haulerMeter.mjs'), ['haulermotion']], // (the suite measures with it)
  [file('src/levels/interchange.js'), ['world', 'life', 'whiff']],
  [/^src\/world\/(interchange|haulerArenas)\.js$/, ['world', 'whiff']],
  // the wyrm and Cinderwood
  [dir('src/entities/dragon'), ['integ', 'whiff', 'standard', 'wyrmdrawn', 'shotcut', 'shotfights']],
  [file('scripts/bosses/wyrmStage.mjs'), ['wyrmdrawn']], // (the suite plays him on it)
  [file('src/levels/cinderwood.js'), ['integ', 'world']],
  [/^src\/world\/(forest|forestTuning|undergrowth)\.js$/, ['integ', 'world']],

  // the living world (ADR-163) and what it drives
  [dir('src/world/life'), ['life']],
  [/^src\/world\/hang(Tuning)?\.js$/, ['life']],
  [/^src\/audio\/(air|airTuning|lifeSfx|lifeSfxTuning)\.js$/, ['life']],
  [/^src\/game\/arrival(Tuning)?\.js$/, ['life']],

  // the dragon print (ADR-198): the ground, floors, grass, props and trees
  [/^src\/render\/(dragonPrint|dragonPrintFx|dragonFloor|dragonLeaf|dragonProps|dragonStep)\.js$/, PRINT],
  [/^src\/world\/(dragonGrass|dragonTufts)\.js$/, PRINT],
  [/^src\/world\/groundFx(Tuning)?\.js$/, ['groundfx', 'world']],
  [dir('src/world'), WORLD],

  // smaller areas with suites of their own
  [file('src/render/autoQuality.js'), ['autoq']],
  [/^src\/game\/(records|rank|rankTuning|grade|stats|recorder|eligibility)\.js$/, ['records']],
  [/^src\/combat\/deathblow(Fx|Matrix)\.js$/, ['dbfx', 'dbmatrix', 'dbsfx', 'duel']],
  [file('src/audio/deathblowSfx.js'), ['dbsfx']],
  [file('src/ui/changelog.js'), ['changelogcheck', 'versioncheck']],
  [file('src/ui/changelogPanel.js'), ['changelogcheck']],
  [file('src/dev/astraLessons.js'), ['astrapractice']],
  // the blade against shots (ADR-shot-cut): its rules, its look, its practice range, its sounds
  [/^src\/(combat\/shotcut\/|dev\/shotCut|audio\/shotCutSfx)/, ['shotcut', 'shotbosses', 'shotfights', 'asc', 'integ']],
  [file('src/dev/astraPractice.js'), ['astrapractice', 'integ', 'records']],
  [/^src\/dev\/bossPractice[^/]*\.js$/, ['bosspractice']],
  [dir('src/dev'), ['integ']],

  // everything else under src/ (core, combat, the hero, the duelist engine, render, ui, audio, game,
  // main.js, the level registry), the shared test helpers, the runner, the packages: run all
  [/.*/, ALL],
];

/**
 * A changed file in tests/integration: the tasks that run it, or for a helper (bench, marks,
 * swordAudit ...) the tasks whose suite imports it. shim.mjs is imported by nearly every suite, so it
 * picks nearly all. null: not a suite file, or one no suite reads (then the rules decide: ALL).
 */
export function suiteRule(path, tasks, root = '.') {
  const m = /^tests\/integration\/([^/]+\.mjs)$/.exec(path);
  if (!m) return null;
  const own = tasks.filter((t) => t.file === `tests/integration/${m[1]}`).map((t) => t.name);
  if (own.length) return own;
  const users = tasks.filter((t) => {
    if (!t.file.startsWith('tests/integration/')) return false;
    try { return readFileSync(join(root, t.file), 'utf8').includes(`./${m[1]}`); } catch { return false; }
  }).map((t) => t.name);
  return users.length ? users : null;
}

/**
 * The tasks to run for these changed files.
 * @param {string[]} files  repo-relative paths, forward slashes
 * @param {{name: string, file: string}[]} tasks  run.mjs's tasks (name, the script it runs)
 * @param {string} root  the repo (a changed test helper is looked up in the suites that import it)
 * @returns {{all: boolean, names: Set<string>, why: Map<string, string[]>}}  names: the task names
 *   picked (in --only's sense); why: each picked name -> the files that picked it ('*' for all)
 */
export function pickTasks(files, tasks, root = '.') {
  const names = new Set();
  const why = new Map();
  let all = false;
  const add = (n, f) => { names.add(n); if (!why.has(n)) why.set(n, []); why.get(n).push(f); };
  for (const f of files) {
    const own = suiteRule(f, tasks, root);
    const rule = own ?? RULES.find(([re]) => re.test(f))[1];
    if (rule === ALL) { all = true; add('*', f); continue; }
    for (const n of rule) add(n, f);
    // whatever touches the game's code may change what a level costs (the cost budget, ADR-206), and
    // every source file is read by the glyph check; both take a second or so
    if (f.startsWith('src/')) { add('cost', f); add('glyphcheck', f); }
    // … and any module may name a method twice
    if (/^(src|scripts|tests)\/.*\.m?js$/.test(f)) add('namecheck', f);
    if (GARBAGE_FIGHT.test(f)) add('garbage', f);
  }
  if (files.length) add('changelogcheck', '(always)');
  return { all, names, why };
}

/** The files this branch changed since it left `base` (committed, staged, unstaged and new). */
export function changedFiles(root, base) {
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  let ref = base;
  if (!ref) {
    for (const r of ['origin/main', 'main']) {
      try { git('rev-parse', '--verify', '--quiet', r); ref = r; break; } catch { /* try the next */ }
    }
  }
  if (!ref) throw new Error('no origin/main or main to compare with (pass --base <ref>)');
  const mergeBase = git('merge-base', 'HEAD', ref);
  const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const files = new Set([
    ...lines(git('diff', '--name-only', mergeBase)),
    ...lines(git('ls-files', '--others', '--exclude-standard')),
  ]);
  return { ref, mergeBase, files: [...files].sort() };
}
