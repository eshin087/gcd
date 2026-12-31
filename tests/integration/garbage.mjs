// THE GARBAGE BUDGET, headless (ADR-206): what ONE FRAME of the game leaves behind for the browser to clean up.
// Cleaning up stops the game for a moment, so a change that makes a frame leave a lot more fails `npm test` until
// the baseline (tests/garbage-baseline.json) is raised on purpose. PR 372 took the hero's part out; one line of
// per-frame code can bring most of it back (docs/ARCHITECTURE.md "Conventions").
//
// usage: node garbage.mjs <repoRoot> [scenario]
//   scenario: budget (default; also `all`) | update (writes tests/garbage-baseline.json from the tree: the budget moves)
//
// One seeded fight on the Ashfall Courtyard with the hero the player sees (the Tripo look, the knight sword, Quick
// combat), stepped as main.js steps a frame, without the picture: FRAMES to warm up, the next FRAMES counted. Nothing is
// timed. Two meters, side by side, each a process of its own (the second one changes three.js's code):
//   KB           how much the heap grows in a frame while the collector is held off: everything the frame makes,
//                the numbers V8 puts into objects included. V8 runs on one thread for it: its helper threads come
//                late on a busy PC, and until they are done a function makes more garbage.
//   heroObjects  the three.js objects (vectors, matrices, turns ...) made while the hero is updated and drawn: an
//                exact count, and the garbage that every browser has, not only Chrome.
// And one rule, with no baseline, which the second meter counts: no frame hands Vector3.fromArray a plain list. That
// function reads the matrices too, and one plain list with anything but numbers in it is enough for V8 to keep every
// matrix as a list of objects (over 1,000 KB a frame). A list that V8 keeps as numbers does no harm, but the code does
// not show which it is, so the rule is none at all, and the test names the line.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import inspector from 'node:inspector';
import module from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import v8 from 'node:v8';

const ROOT = resolve(process.argv[2] ?? '.');
const SCEN = process.argv[3] || 'budget';
const LEVEL = 'ash';
const FRAMES = 600; // (10 s: the hero's orders below, which repeat)
const BASE_FILE = `${ROOT}/tests/garbage-baseline.json`;
const UPDATE = 'node tests/integration/garbage.mjs . update';
/** How far over its baseline a number may read before the test fails: wide, so ordinary changes pass. */
const ROOM = { KB: 1.45, heroObjects: 1.25 };

const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => {
  if (!c) {
    fails++;
    out('FAIL', m);
  } else out('ok  ', m);
};

// ---------------------------------------------------------------- the fight
/** `frame(i)` steps frame i: the simulation, the boss's drawn body, the hero's drawn pose, his pose put back. */
async function fight() {
  globalThis.location = new URL('http://localhost/'); // (before any import: the page's own defaults)
  const { makeHarness, DT } = await import('./moveHarness.mjs');
  const H = await makeHarness(ROOT);
  const { HeroMotion } = await H.imp('src/entities/player/motion/index.js');
  const G = H.build(LEVEL);
  const { game, input } = G, hero = game.player, boss = game.dragon;
  new H.THREE.Scene().add(game.fx.add.mesh); // (the harness has no pipeline: the particles need a scene)
  const view = (game.heroMotion = new HeroMotion(game));
  // (his sword against shots, wired as main.js has it)
  const { ShotCut } = await H.imp('src/combat/shotcut/shotCut.js'), blade = (game.shotCut = new ShotCut(game)), step = boss.update.bind(boss), heat = game.fx.fire.update.bind(game.fx.fire);
  boss.update = (dt) => (blade.update(dt), step(dt));
  game.fx.fire.update = (dt) => (blade.draw(dt), heat(dt));
  G.run(0.2);
  game.flow.debug.toState('boss');
  hero.debug.god = true;
  const start = () => hero.debug.teleport(boss.position.x + 5, boss.position.z);
  start();
  // what the hero is told to do, by frame (buttons: 0 left, 1 middle, 2 right)
  const orders = {
    20: () => input.click(0), 46: () => input.click(0), 72: () => input.click(0), 98: () => input.click(0), 124: () => input.click(0),
    190: () => input.press(2), 270: () => input.up(2), // a held heavy
    330: () => input.press(1), 380: () => input.up(1), // the guard
    400: () => (input.axis = { x: 0, y: 1 }), 440: () => (input.axis = { x: -Math.SQRT1_2, y: Math.SQRT1_2 }),
    470: () => input.tap('Space'), // a roll out of the run
    520: () => (input.axis = { x: 0, y: 0 }),
    540: () => input.click(2), // a tapped heavy
    598: start,
  };
  const frame = (i) => {
    orders[i % FRAMES]?.();
    game.mouseGround.set(boss.position.x, 0, boss.position.z);
    boss.stepBegin?.(); // (the body he is drawn with, stepped round the fight's as in the page: duelist/drawnBody.js)
    G.tick(DT);
    boss.stepEnd?.();
    hero.rig.root.updateMatrixWorld(true);
    try {
      view.present();
      blade.see();
    } finally {
      view.restore();
    }
  };
  return { game, hero, view, frame };
}

// ---------------------------------------------------------------- the meters
/** three.js's small classes, whose constructors `heroObjects` counts. */
const KINDS = ['Vector2', 'Vector3', 'Vector4', 'Matrix3', 'Matrix4', 'Quaternion', 'Euler', 'Box3', 'Color', 'Sphere', 'Ray', 'Triangle', 'Plane', 'Line3'];
const PATCHES = KINDS.length + 3; // (and three places round Vector3.fromArray)

/** The nearest function of the game above this call. */
const caller = () => {
  const at = /at (?:(?:new )?(\S+)(?: \[as \S+\])? \()?.*\/src\/([^:]+):(\d+)/.exec(new Error().stack.split('\n').find((l) => l.includes('/src/')) ?? '');
  return at ? { who: `${at[1] ?? '(a callback)'} ${at[2]}`, line: at[3] } : { who: '(three.js)', line: 0 };
};
/** The eight biggest of a count by name. */
const top = (by) => [...by].sort((a, b) => b[1] - a[1]).slice(0, 8);

const METERS = {
  KB: {
    flags: ['--single-threaded', '--expose-gc', '--min-semi-space-size=128', '--max-semi-space-size=128'],
    async read() {
      const F = await fight();
      for (let i = 0; i < FRAMES; i++) F.frame(i);
      const used = () => v8.getHeapStatistics().used_heap_size;
      let own = Infinity; // what a reading makes itself
      for (let i = 0; i < 400; i++) own = Math.min(own, -used() + used());
      let bytes = 0, lost = 0;
      for (let i = 0; i < FRAMES; i++) {
        if (i % 10 === 0) globalThis.gc({ type: 'minor' }); // (between frames, so that it never has to run inside one)
        const before = used();
        F.frame(FRAMES + i);
        const grown = used() - before - own;
        if (grown < 0) lost++; // (it ran all the same)
        else bytes += grown;
      }
      return { KB: Math.round(bytes / (FRAMES - lost) / 1024), lost };
    },
  },
  heroObjects: {
    flags: [],
    async read() {
      let patched = 0;
      module.registerHooks({
        load(url, context, next) {
          const file = next(url, context);
          if (!/three\.core\.js$/.test(url)) return file;
          let source = Buffer.from(file.source).toString();
          const patch = (from, to) => (source = source.replace(from, (...m) => (patched++, to(...m))));
          for (const k of KINDS) patch(new RegExp(`\\nclass ${k} \\{[\\s\\S]*?\\n\\tconstructor\\([^\\n]*\\) \\{\\n`), (m) => `${m}\t\tglobalThis.__made?.();\n`);
          // Vector3.fromArray tells of a plain list. (The two that hand it a matrix read the column themselves here.)
          patch(/\nclass Vector3 \{[\s\S]*?\n\tfromArray\( array, offset = 0 \) \{\n/, (m) => `${m}\t\tif ( Array.isArray( array ) ) globalThis.__list?.();\n`);
          patch(/return this\.fromArray\( m\.elements, index \* ([34]) \);/g, (_, n) => `const e = m.elements, i = index * ${n}; return this.set( e[ i ], e[ i + 1 ], e[ i + 2 ] );`);
          return { ...file, source };
        },
      });
      const early = new Map(), framed = new Map(); // who hands over a plain list: before the counted frames, and in them
      let lists = early;
      globalThis.__list = () => {
        const { who, line } = caller();
        lists.set(`${who}:${line}`, (lists.get(`${who}:${line}`) ?? 0) + 1);
      };
      const F = await fight();
      for (let i = 0; i < FRAMES; i++) F.frame(i);
      let inHero = false, made = 0, others = 0;
      const mark = (o, name) => {
        const f = o[name].bind(o);
        o[name] = (...a) => {
          inHero = true;
          try { return f(...a); } finally { inHero = false; }
        };
      };
      mark(F.hero, 'update');
      mark(F.view, 'present');
      mark(F.view, 'restore');
      const from = new Map(); // who makes them: every 53rd one's nearest function of the game
      globalThis.__made = () => {
        if (!inHero) { others++; return; }
        if (made++ % 53) return;
        const { who } = caller();
        from.set(who, (from.get(who) ?? 0) + 53);
      };
      lists = framed;
      let drawn = 0, cutting = 0;
      for (let i = 0; i < FRAMES; i++) {
        F.frame(FRAMES + i);
        if (F.view.meta?.applied) drawn++;
        if (F.hero.atk) cutting++;
      }
      globalThis.__made = globalThis.__list = undefined;
      return {
        heroObjects: +(made / FRAMES).toFixed(1), others: +(others / FRAMES).toFixed(1), most: top(from).map(([who, n]) => [who, Math.round(n / FRAMES)]),
        listed: [...framed.values()].reduce((a, b) => a + b, 0), lists: top(framed), early: top(early),
        patched, drawn, cutting, state: F.game.state,
      };
    },
  },
  // where the KB come from, by the nearest function of the game: sampled, and run only once KB is over
  where: {
    flags: ['--single-threaded', '--min-semi-space-size=128', '--max-semi-space-size=128'],
    async read() {
      const F = await fight();
      for (let i = 0; i < FRAMES; i++) F.frame(i);
      const session = new inspector.Session();
      session.connect();
      const post = (m, p) => new Promise((ok, no) => session.post(m, p, (e, r) => (e ? no(e) : ok(r))));
      await post('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
      for (let i = 0; i < FRAMES; i++) F.frame(FRAMES + i);
      const { profile } = await post('HeapProfiler.stopSampling');
      const by = new Map();
      const walk = (n, who) => {
        const at = /\/src\/(.*)$/.exec(n.callFrame.url);
        if (at) who = `${n.callFrame.functionName || '(a callback)'} ${at[1]}`;
        by.set(who, (by.get(who) ?? 0) + n.selfSize);
        n.children.forEach((c) => walk(c, who));
      };
      walk(profile.head, '(the test and V8)');
      return { most: top(by).map(([who, b]) => [who, Math.round(b / FRAMES / 1024)]) };
    },
  },
};

/** One meter's reading, from a process of its own (null when it died: its error is on stderr). */
const read = (name) => new Promise((done) => {
  const child = spawn(process.execPath, [...METERS[name].flags, fileURLToPath(import.meta.url), ROOT, `meter:${name}`], { stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  child.stdout.on('data', (c) => (text += c));
  child.on('error', () => done(null));
  child.on('close', () => {
    const line = text.trim().split('\n').pop();
    try { done(JSON.parse(line)); } catch { out(text); done(null); }
  });
});

if (SCEN.startsWith('meter:')) {
  const got = await METERS[SCEN.slice(6)].read();
  process.stdout.write(`${JSON.stringify(got)}\n`, () => process.exit(0));
  await new Promise(() => {});
}

// ---------------------------------------------------------------- the budget
/** Both numbers, once it is sure that they were read off the fight they are meant for. */
async function measure() {
  if (!module.registerHooks) {
    assert(false, `the garbage budget needs node 22.15 or newer (this is ${process.version})`);
    return null;
  }
  const [kb, objects] = await Promise.all([read('KB'), read('heroObjects')]);
  assert(kb && objects, 'both meters ran to the end');
  if (!kb || !objects) return null;
  assert(objects.patched === PATCHES, `three.js: ${objects.patched} of ${PATCHES} counters are in its code${objects.patched === PATCHES ? '' : ' (its code changed: mend the patterns in garbage.mjs, or the counts read low)'}`);
  assert(objects.state === 'boss' && objects.drawn > FRAMES * 0.9 && objects.cutting > FRAMES * 0.1, `the fight ran: the hero drawn in ${objects.drawn} of ${FRAMES} frames, attacking in ${objects.cutting}, the game in '${objects.state}'`);
  assert(kb.lost <= FRAMES * 0.02, `the collector stayed out of the counted frames (it ran in ${kb.lost})`);
  // (the FAIL lines stay under 300 letters: the runner's summary cuts them there)
  assert(!objects.listed, objects.listed
    ? `${LEVEL}: a frame hands Vector3.fromArray a plain list (none is allowed; ${objects.listed} in ${FRAMES} frames): ${objects.lists[0][0]}. Read the row by hand: new Vector3(row[0], row[1], row[2]). See docs/ARCHITECTURE.md "Conventions"`
    : `${LEVEL}: no frame hands Vector3.fromArray a plain list`);
  if (objects.listed) out(`     It reads the matrices too: one plain list with anything but numbers in it makes every matrix product in the game\n     leave garbage. Who hands it one, and how often in ${FRAMES} frames:\n${list(objects.lists, 'times')}`);
  return { KB: kb.KB, heroObjects: objects.heroObjects, objects };
}

const list = (most, unit) => most.map(([who, n]) => `       ${String(n).padStart(5)} ${unit}  ${who}`).join('\n');
const SCENARIOS = {
  async budget() {
    out(`\n== the garbage budget (tests/garbage-baseline.json): ${FRAMES} frames of a seeded fight, level ${LEVEL}`);
    const base = existsSync(BASE_FILE) ? JSON.parse(readFileSync(BASE_FILE, 'utf8'))[LEVEL] : null;
    assert(base, `tests/garbage-baseline.json has a row for ${LEVEL} (\`${UPDATE}\` writes it)`);
    const now = await measure();
    if (!base || !now) return;
    const limit = { KB: Math.round(base.KB * ROOM.KB), heroObjects: Math.round(base.heroObjects * ROOM.heroObjects) };
    const over = (m) => now[m] > limit[m];
    assert(!over('KB'), over('KB')
      ? `${LEVEL}: a frame leaves ${now.KB} KB of garbage, the limit is ${limit.KB} (baseline ${base.KB}). Usual cause, in code that runs every frame: a plain list handed to Vector3.fromArray, or a three-number Math.hypot in a loop over points. See docs/ARCHITECTURE.md "Conventions"`
      : `${LEVEL}: a frame leaves ${now.KB} KB of garbage (baseline ${base.KB}, limit ${limit.KB})`);
    if (over('KB')) {
      const { lists, early } = now.objects, handed = (lists.length ? lists : early).map(([who]) => who);
      out('     - Vector3.fromArray also reads the matrices. Once it has taken one plain list with anything but numbers in it, V8 keeps');
      out('       every matrix as a list of objects, and each matrix product leaves garbage: over 1,000 KB a frame.');
      out(`       ${handed.length ? `Handed over by: ${handed.join(', ')}` : 'In this run nobody handed it one, so look for the other cause.'}`);
      out('     - Math.hypot(x, y, z) makes an object of its result: over 1,000 KB a frame in one loop over the points of the hero\'s');
      out('       model. Use Math.sqrt(x * x + y * y + z * z).');
      const where = await read('where');
      if (where) out(`     Where it is made now (sampled, so a hint; after a plain list it only shows where matrices are multiplied):\n${list(where.most, 'KB')}`);
    }
    assert(!over('heroObjects'), over('heroObjects')
      ? `${LEVEL}: the hero's code makes ${now.heroObjects} three.js objects a frame, the limit is ${limit.heroObjects} (baseline ${base.heroObjects}). Usual cause: a new Vector3, Matrix4 or Quaternion, or a clone(), in a loop that runs every frame. See docs/ARCHITECTURE.md "Conventions"`
      : `${LEVEL}: the hero's code makes ${now.heroObjects} three.js objects a frame (baseline ${base.heroObjects}, limit ${limit.heroObjects}); all other code ${now.objects.others}`);
    if (over('heroObjects')) out(`     Make them once, outside the loop, and reuse them. Who makes most of them now:\n${list(now.objects.most, 'a frame')}`);
    if (over('KB') || over('heroObjects')) out(`     A frame that is meant to make more: \`${UPDATE}\` moves the baseline; commit it and say why in the PR.`);
    const under = Object.keys(ROOM).filter((m) => now[m] < base[m] * 0.8);
    if (under.length) out(`     note: ${LEVEL} is under its baseline by over 20 % in ${under.join(', ')}: run \`${UPDATE}\` to lock the gain in`);
  },
  async update() {
    const now = await measure();
    if (!now || fails) return;
    writeFileSync(BASE_FILE, JSON.stringify({ [LEVEL]: { KB: now.KB, heroObjects: now.heroObjects } }, null, 2) + '\n');
    out(`\nwrote ${BASE_FILE}: ${now.KB} KB and ${now.heroObjects} of the hero's objects a frame`);
  },
};

const run = SCENARIOS[SCEN === 'all' ? 'budget' : SCEN];
if (!run) {
  out(`unknown scenario ${SCEN} (budget | update | all)`);
  process.exit(2);
}
await run();
out(fails ? `\n${fails} FAILED` : '\nGARBAGE OK');
process.exit(fails ? 1 : 0);
