// The boss review's tools (scripts/bosses/lab): every move, phase and reaction of every boss has a take or a stated reason
// why not, the ids a review is saved under never change, a change's words and moments arrive in the library, and that library
// is one the Motion Lab's viewer opens. No browser: the recorder's own proof is `record.mjs --prove`.
//   node tests/bosslabcheck.mjs [.]
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AFTER, ARENA, BOSSES, CATEGORIES, PICKING, catalogue, choose, inventory, matches, options, unknown } from '../scripts/bosses/lab/takes.mjs';
import { PLAYLISTS, apart, belongs, blows, check, foldersOf, jointOf, listed, pictureOf, readChanges, share, takesOf } from '../scripts/bosses/lab/changes.mjs';
import { drawing, drawn } from '../scripts/bosses/lab/draws.js';
import { ANGLES, Hand, Recorder, SETTINGS, align, clipId, digest, filmModule, isBody, nextJob, outdated, pairOf, rateOf, revision, sameFight, setUp, sizesFor, sources, unlike } from '../scripts/bosses/lab/record.mjs';
import { LABELS, PICKS, review, stopsOf } from '../scripts/bosses/lab/collect.mjs';
import { faults, found } from '../scripts/bosses/lab/measured.mjs';
import { readClip, saveClip } from '../scripts/motion/capture.mjs';
import { Rig } from '../scripts/moves/sheet.mjs';
import { cameras } from '../scripts/motion/record.js';
import { createReview } from '../scripts/motion/serve.mjs';
import { pickLabels } from '../scripts/motion/reviewTools.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const inv = inventory(ROOT), cat = catalogue(inv), byId = new Map(cat.takes.map((t) => [t.id, t]));

test('every move of every boss is a take in each of its phases, or says why it is not', () => {
  assert.deepEqual(cat.takes.map((t) => t.level).filter((l, i, a) => a.indexOf(l) === i).sort(), inv.roster.map((r) => r.level).sort());
  for (const r of inv.roster) for (const m of r.moves) for (const p of m.phases) {
    const t = cat.takes.find((x) => x.level === r.level && x.kind === 'move' && x.name === m.id && x.phase === p);
    assert.ok(t || cat.missing.some((x) => x.level === r.level && x.name === m.id && x.why), `${r.level} ${m.id} phase ${p}`);
  }
  for (const m of cat.missing) assert.ok(m.why, m.name);
  for (const r of inv.roster) for (const n of ['stand', 'approach', 'break', 'death', 'intro']) assert.ok(cat.takes.some((t) => t.level === r.level && t.name === n), `${r.level} ${n}`);
  // (a move that needs his arena is filmed in it; one that was renamed would be refused in the training room)
  for (const l in ARENA) for (const n of ARENA[l]) assert.ok(cat.takes.some((t) => t.level === l && t.name === n && t.arena), `${l} ${n}`);
  // (and one that runs on until what he threw has landed is a move he still has)
  for (const l in AFTER) for (const n in AFTER[l]) assert.ok(cat.takes.some((t) => t.level === l && t.name === n && t.tail === AFTER[l][n]), `${l} ${n}`);
});

test('an id is a file name, is used once and never changes', () => {
  assert.equal(byId.size, cat.takes.length);
  for (const t of cat.takes) {
    assert.match(clipId(t.id, 'bodyFront', 'previous'), /^[a-z0-9_-]+$/i);
    assert.ok(t.title && CATEGORIES[t.category], t.id);
    assert.match(t.do, /^(move|state|react|seq):[\w-]+$/);
  }
  // (picks, notes and links are saved under these)
  for (const id of ['ash-plumThrust-P1', 'ash-approach-P1', 'ash-ward-P1', 'ash-execute-P1', 'wyrm-bite-P1', 'wyrm-phase2-P1', 'wyrm-fall-P1', 'ring-snapJab-P1', 'fox-foxBite-P1', 'grove-oneBreath-P1',
    'veil-axeHeel-P2', 'hauler-robot-jet', 'hauler-jet-robot', 'hauler-death-P3']) assert.ok(byId.has(id), id);
});

test("the wyrm's moves are in the phase he has them from, under the names the player is shown", () => {
  for (const [id, title] of [['wyrm-bite-P1', 'Bite'], ['wyrm-hurl-P1', 'Uproot and hurl'], ['wyrm-leap-P2', 'Leap slam'], ['wyrm-meteorRain-P2', 'Armageddon'], ['wyrm-skyCataclysm-P3', 'Cataclysm flight']]) assert.equal(byId.get(id)?.title, title, id);
});

test('no two takes of a boss have the same name in the same phase, and a mirrored move is in the phase he uses it in', () => {
  const seen = new Map();
  for (const t of cat.takes) {
    const k = `${t.boss}: ${t.title}, phase ${t.phase}`;
    assert.ok(!seen.has(k), `${k} is ${seen.get(k)} and ${t.id}`);
    seen.set(k, t.id);
  }
  assert.deepEqual(cat.takes.filter((t) => t.name === 'lessonM').map((t) => [t.id, t.title]), [['code-lessonM-P3', 'The First Lesson, mirrored']]);
});

test('the two that are no swordsmen have their footwork, their execution and their parried blow too, and a clip nobody stages is named', () => {
  for (const B of BOSSES) assert.ok(byId.has(`${B.id}-execute-P1`), B.name);
  for (const id of ['wyrm', 'hauler']) for (const n of ['approach', 'chase', 'circle', 'pass', 'behind', 'crowd']) assert.ok(byId.has(`${id}-${n}-P3`), `${id} ${n}`);
  assert.equal(byId.get('hauler-recoil-P1').title, 'Its blow is parried');
  const more = structuredClone(inv), of = (l) => more.roster.find((r) => r.level === l);
  of('cinderwood').clips.push('sneeze');
  of('interchange').acts.push('salute');
  const { missing } = catalogue(more);
  for (const [l, n] of [['cinderwood', 'sneeze'], ['interchange', 'salute'], ['cinderwood', 'face']]) assert.ok(missing.some((m) => m.level === l && m.name === n && m.why), n);
});

test('a stance that waits for a cut is filmed twice: left alone, and with the hero cutting into it', () => {
  const waits = inv.roster.flatMap((r) => r.moves.filter((m) => m.beats?.some((b) => b.stance)).flatMap((m) => m.phases.map((p) => [r.level, m.id, p])));
  assert.ok(waits.length > 0);
  for (const [level, name, phase] of waits) {
    const two = cat.takes.filter((t) => t.level === level && t.kind === 'move' && t.name === name && t.phase === phase);
    assert.deepEqual(two.map((t) => !!t.cut), [false, true], `${level} ${name} P${phase}`);
    assert.equal(two[1].id, two[0].id + '-cut');
    assert.notEqual(two[1].title, two[0].title);
  }
  assert.equal(cat.takes.filter((t) => t.cut).length, waits.length);
});

test('a state that film.js cannot stage yet is named, and is a take as soon as it can', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/bosses/film.js'), 'utf8').replace(/\bhitHead: \{/g, 'gone: {'), without = catalogue(inv, src), then = catalogue(inv, src + "\nconst HITS = { hitHead: { h: 1.62, part: 'head' } };\n");
  assert.ok(without.missing.some((m) => m.level === 'ash' && m.name === 'hitHead' && m.why) && !without.takes.some((t) => t.name === 'hitHead'));
  assert.ok(then.takes.some((t) => t.id === 'ash-hitHead-P1' && t.category === 'hit') && !then.missing.some((m) => m.name === 'hitHead'));
  // (a blade lock is staged for him whose blows can end in one)
  assert.deepEqual(['ash', 'grove'].map((l) => byId.has(l + '-lock-P1')), [true, false]);
  assert.ok(cat.missing.some((m) => m.level === 'grove' && m.name === 'lock' && m.why));
  // (one of them alone is struck down flat into his last phase)
  assert.deepEqual([...cat.takes, ...cat.missing].filter((x) => x.kind !== 'seq' && x.name === 'fall').map((x) => x.level), ['code']);
});

test('a move that draws its blows by chance has a take for each it may draw, the same every time', async (t) => {
  const DIR = { ash: 'ashDisciple', starless: 'starlessLord', ring: 'ascendant', code: 'wokenOne', veil: 'untouched', foundry: 'falseSaint' }, page = new URL('http://localhost:5173/');
  const was = globalThis.location, log = console.log;
  t.after(() => { globalThis.location = was; });
  globalThis.location = { href: page.href, search: '', hash: '', host: page.host, hostname: page.hostname, port: page.port, origin: page.origin, pathname: '/', protocol: 'http:' };
  const by = new Map();
  for (const x of cat.takes) if (x.draws) by.set(x.level + ' ' + x.name, [...(by.get(x.level + ' ' + x.name) ?? []), x]);
  assert.deepEqual([...new Set([...by.values()].map(([x]) => x.level))].sort(), Object.keys(DIR).sort());
  for (const level in DIR) {
    const { MOVES, realise } = await import(pathToFileURL(path.join(ROOT, 'src/entities/enemies', DIR[level], 'moves.js')).href);
    for (const [k, takes] of by) if (k.startsWith(level + ' ')) {
      const { name } = takes[0], table = MOVES[name].beats, picks = table.filter((b) => b.pick).map((b) => new Set(b.pick).size), seen = picks.map(() => new Set());
      for (const x of takes) {
        const roll = () => drawing(realise, x.draw)(name, x.phase, Math.random), act = roll(), is = drawn(act);
        assert.deepEqual(is, picks.map((n) => x.draw % n), x.id);
        assert.equal(new Set(act.beats.map((b) => b.index)).size, table.length, x.id + ': a blow was left out');
        assert.deepEqual(roll().beats.map((b) => [b.index, b.start, b.impact, b.end]), act.beats.map((b) => [b.index, b.start, b.impact, b.end]), x.id);
        is.forEach((i, j) => seen[j].add(i));
      }
      assert.deepEqual(seen.map((l) => l.size), picks, `${k}: each of its blows is in a take`);
    }
  }
  console.log = log;
  // (the first keeps the move's plain id; a pattern with the phase takes them all)
  const three = cat.takes.filter((x) => x.level === 'starless' && x.name === 'judgment' && x.phase === 4);
  assert.deepEqual(three.map((x) => [x.id, x.title]), [['starless-judgment-P4', 'Judgment'], ['starless-judgment-P4-b', 'Judgment, variant 2'], ['starless-judgment-P4-c', 'Judgment, variant 3']]);
  assert.deepEqual([['judgment-P4'], ['judgment-P4-b'], ['starless-judgment-P4']].map((p) => takesOf({ level: 'starless', takes: p }, cat.takes).length), [3, 1, 1]);
});

test('takes are chosen by boss, pattern, phase and category', () => {
  assert.ok(matches(byId.get('ash-plumThrust-P1'), ['plum*']) && matches(byId.get('ash-plumThrust-P1'), ['ash-*-P1']) && !matches(byId.get('ash-plumThrust-P1'), ['plum']));
  assert.deepEqual([['judgment-P4'], ['judgment-P4-b'], ['robot-jet']].map((p) => cat.takes.filter((t) => matches(t, p)).length), [3, 1, 1]);
  const some = choose(cat.takes, { only: 'ash,wyrm', takes: 'stand', phase: '1' });
  assert.deepEqual(some.map((t) => t.id), ['ash-stand-P1', 'wyrm-stand-P1']);
  assert.ok(choose(cat.takes, { category: 'transform' }).every((t) => t.level === 'interchange'));
  const earlier = choose(cat.takes, { category: 'problem' });
  assert.ok(earlier.length && earlier.every((t) => t.problem) && earlier.some((t) => t.id === 'ash-plumThrust-P1'));
  assert.deepEqual(unknown(cat.takes, { only: 'ash,wyrm,ahs', takes: 'stand,plumTrust*', category: 'problem,heavy,havy', phase: '1,9' }), ['ahs', 'plumTrust*', 'havy', 'phase 9']);
});

test('a slip on the command line ends it, and does not record the whole library', () => {
  const known = { ...PICKING, jobs: 'count', fps: 'rate', quality: 'quality', check: '?text', prove: '?proof', force: 'flag', play: 'link', query: 'switches', build: 'sides' };
  assert.deepEqual(options(['--only=ash,fox', '--takes=plumThrust*', '--phase=1,2', '--jobs=2', '--quality=0.45,0.6', '--check', '--force', '--play=0', '--query=', '--build=new'], known),
    { only: 'ash,fox', takes: 'plumThrust*', phase: '1,2', jobs: '2', quality: '0.45,0.6', check: true, force: true, play: '0', query: '', build: 'new' });
  assert.deepEqual(options(['--check=a b.json', '--query=anatomy=a&life=off'], known), { check: 'a b.json', query: 'anatomy=a&life=off' });
  for (const [line, says] of [
    [['--take=stand'], /no option --take: --takes\?/], [['--phases=1'], /--phase\?/], [['--colour=red'], /There are --only --takes/], [['only=ash'], /--only=ash/], [['--only', 'ash'], /--only= takes a value/], [['stand'], /belongs to no option/],
    [['--takes='], /takes a value/], [['--phase=one'], /not one/], [['--jobs=0'], /not 0/], [['--fps=abc'], /not abc/], [['--quality=900'], /two numbers/], [['--force=1'], /stands alone/], [['--prove=picture'], /not picture/],
    [['--build=neu'], /not neu/], [['--query=anatomy'], /switches/], [['--only=ash', '--only=fox'], /twice/],
  ]) assert.throws(() => options(line, known), (e) => e.slip && says.test(e.message), line.join(' '));
});

test('a browser that goes down under a take has it taken once more in a new one, and holds nobody up', async () => {
  // (who waits for an answer is told, and who asks after that)
  const rig = new Rig();
  rig.ws = { send() {} };
  const waits = rig.eval('1');
  rig.lost('the browser is gone');
  await assert.rejects(waits, /the browser is gone/);
  await assert.rejects(rig.eval('2'), /the browser is gone/);

  let made = 0, stopped = 0;
  const hand = () => new Hand({}, async () => {
    made++;
    return { gone: null, at: 'a page', stop: async () => { stopped++; } };
  }), dies = (n) => { let k = 0; return async (rec) => { if (k++ < n) { rec.gone = 'the browser is gone'; throw Error(rec.gone); } return 'taken'; }; };
  const one = hand();
  assert.equal(await one.take(dies(1)), 'taken');
  assert.deepEqual([made, stopped], [2, 1]);
  // (twice: the take is broken, and the next one has a new browser again)
  await assert.rejects(one.take(dies(2)), /gone/);
  assert.equal(await one.take(dies(0)), 'taken');
  assert.deepEqual([made, stopped], [4, 3]);
  // (a take the game breaks is broken: the browser stays, its page is left)
  await assert.rejects(one.take(async () => { throw Error('refused'); }), /refused/);
  assert.deepEqual([made, one.rec.at], [4, null]);
  // (no browser at all: that is not the take's fault, and is not tried for every take)
  let asked = 0;
  await assert.rejects(new Hand({}, async () => { asked++; throw Object.assign(Error('port 9711 is taken'), { hopeless: true }); }).take(dies(0)), (e) => e.hopeless);
  assert.equal(asked, 1);
});

test("a page whose letters came in another font is loaded again, and nothing is recorded in it", async () => {
  const page = (...came) => {
    const r = Object.assign(Object.create(Recorder.prototype), { pages: 0, loads: 0 });
    r.load = async () => { r.loads++; r.info = { letters: came.shift() ?? false }; };
    return r;
  }, late = page(false, true), never = page();
  await late.open('here', 'ash', '');
  assert.deepEqual([late.loads, late.serves('here', 'ash', '')], [2, true]);
  await assert.rejects(never.open('here', 'ash', ''), (e) => e.hopeless && /web font/.test(e.message));
  assert.deepEqual([never.loads, never.serves('here', 'ash', '')], [3, false]);
});

test('film.js still has the staging the recorder borrows', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/bosses/film.js'), 'utf8');
  assert.match(filmModule(src), /export \{ drive, home/);
  assert.throws(() => filmModule(src.replace(/function home\b/g, 'function moved')), /film\.js has no home/);
});

test('an edit records his boss again and no other, and committing it records nothing', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-boss-lab-test-')), root = path.join(dir, 'build'), copy = path.join(root, 'kept', 'copy');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const put = (f, text, at = root) => { fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), text); };
  const git = (...a) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@test.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: root, stdio: 'pipe', windowsHide: true });
  const words = (at = root, files = sources(at)) => ['ash', 'grove', 'cinderwood', 'code'].map((l) => digest(at, l, files)), changed = (a, b) => a.map((x, i) => (x === b[i] ? '' : 'x')).join('-');
  const ash = 'src/entities/enemies/ashDisciple/moves.js', grove = 'src/entities/enemies/sheathed/moves.js', wyrm = 'src/entities/dragon/body.js', all = 'src/combat/hit.js', model = 'assets/models/wyrm.glb';
  for (const f of [ash, grove, wyrm, all, model]) put(f, `// ${f}\nexport const a = 1;\n`);
  put('docs/a.md', 'one\n');
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'one');
  let was = words();
  assert.equal(new Set(was).size, 4);
  const step = (what, said) => {
    what();
    const now = words();
    assert.equal(changed(was, now), said, String(what));
    git('add', '-A', 'src', 'assets');
    git('commit', '-qm', 'next', '--allow-empty');
    assert.deepEqual(words(), now, 'committed: ' + what);
    was = now;
  };
  step(() => put(ash, 'export const a = 2;\n'), 'x---');
  step(() => { put('docs/a.md', 'two\n'); fs.rmSync(path.join(root, grove)); }, '-x--');
  step(() => { put(all, 'export const a = 2;\n'); put('src/combat/a new one.js', 'export {};\n'); }, 'x-x-x-x');
  step(() => put(model, 'another body\n'), '--x-');
  step(() => put('src/dev/bossPracticeMoves.js', '3\n'), '---'); // (the practice page is not what is recorded)
  // (a copy of the build is the same build, though it lies in another checkout and has the other line ends)
  for (const f of [ash, wyrm, all, model, 'src/combat/a new one.js']) put(f, fs.readFileSync(path.join(root, f), 'utf8').replace(/\n/g, '\r\n'), copy);
  assert.deepEqual(words(copy), was);
  // (it does not pass for the checkout it lies in: it has no commit until it names its own)
  const head = String(git('rev-parse', 'HEAD')).trim();
  assert.deepEqual([revision(root), revision(copy)], [head, null]);
  put('.commit', head + '\n', copy);
  assert.equal(revision(copy), head);
});

test('the wyrm has larger body views, and his marked joints are bones of his model', () => {
  assert.deepEqual([sizesFor(SETTINGS, 'cinderwood').body, sizesFor(SETTINGS, 'ash').body], [[960, 540], [768, 432]]);
  const glb = fs.readFileSync(path.join(ROOT, 'assets/models/wyrm-tripo.glb')), { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  const name = (n) => n.name?.replace(/^tripo:*/, ''), up = new Map(nodes.flatMap((n) => (n.children ?? []).map((c) => [name(nodes[c]), name(n)])));
  const his = /function wyrmPoints[\s\S]*?\n\}/.exec(fs.readFileSync(path.join(ROOT, 'scripts/bosses/lab/stage.js'), 'utf8'))[0];
  const bone = (k, side = '') => new RegExp(`p\\.?\\[?'?${k}'?[^=;]*?= (?:p\\['palm' \\+ s\\] = )?B\\([\`']([^\`']+)`).exec(his)[1].replace('${S}', side);
  for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head']) assert.ok(up.has(bone(k)), k);
  for (const side of ['Left', 'Right']) for (const chain of [['shoulder', 'elbow', 'wrist'], ['hip', 'knee', 'ankle', 'sole']]) {
    // (each hangs on the one before it, and the first on the bone out to it from the middle of the body)
    chain.reduce((above, k) => (assert.equal(up.get(bone(k, side)), above, `${side} ${k}`), bone(k, side)), bone(chain[0], side).replace(/_1$/, '_0'));
  }
});

test("Lu Wusheng's scabbard is marked on the parts his model still has", () => {
  const src = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8'), his = 'src/entities/enemies/sheathed/';
  assert.match(src('scripts/bosses/lab/stage.js'), /function scabbard\(\{ carry, off \}\)[\s\S]*'sheathOffScabbard'/);
  assert.match(src(his + 'sheathed.js'), /sheathParts = \{ carry: list\('sheathCarry'\)[^}]* off: off\.root/);
  assert.match(src(his + 'tripo.js'), /'sheathOffScabbard'/);
  // (the scabbard itself is the first of what he carries: the hilt behind it comes after)
  for (const f of ['tripo.js', 'gear.js']) assert.match(src(his + f), /const carry = \[mesh\(sword, sc\.body/, f);
});

test('a move that somebody set up by hand is recorded again when its set-up changes', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-boss-lab-test-')), take = (id) => byId.get(id);
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const put = (dist) => fs.writeFileSync(path.join(dir, 'ash.js'), `export const stages = { lanternKick: { dist: ${dist} } };\n`);
  assert.equal(setUp(take('ash-lanternKick-P1'), dir), null);
  put(4);
  const was = setUp(take('ash-lanternKick-P1'), dir);
  assert.ok(was);
  assert.deepEqual(['ash-plumThrust-P1', 'ash-stand-P1', 'fox-foxBite-P1'].map((id) => setUp(take(id), dir)), [null, null, null]);
  put(5);
  assert.notEqual(setUp(take('ash-lanternKick-P1'), dir), was);
});

test("a game camera a hair off PREVIOUS's is written as PREVIOUS's, one further off is not", () => {
  const view = (x) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, x, 0, 0, 5], same = [view(0), view(0)];
  const rows = (x) => [0, x].map((v) => ({ view: view(v), boss: { points: { head: [0, 1, 0], tail: null } }, player: { points: { head: [1, 0, 2], away: [900, 0, 0] } } }));
  const hair = rows(0.005), far = rows(0.05);
  assert.deepEqual(align(hair, same, [960, 540]), { off: 0.48, moved: 1 });
  assert.deepEqual(hair.map((f) => f.view), same);
  assert.deepEqual(align(far, same, [960, 540]), { off: 4.8, moved: 1 });
  assert.deepEqual(far[1].view, view(0.05));
  assert.deepEqual(align(rows(0), same, [960, 540]), { off: 0, moved: 0 });
});

/** A recorded take without its pictures: `n` of them at 30 a second, `lead` steps before the move, a hit-stop of `held` pictures. */
function clip(take, side, { n = 40, move = (k, i) => [0, 0, 0], held = 0 } = {}) {
  const lead = 12, every = 2, clock = (i) => Math.max(0, (Math.min(i, 20) + Math.max(0, i - 20 - held)) * every - lead) / 60;
  const frames = Array.from({ length: n }, (_, i) => {
    const points = Object.fromEntries(['pelvis', 'kneeL', 'palmR', 'tip'].map((k, j) => [k, [j, 1 + i / 100, 0].map((v, a) => v + (side === 'new' ? move(k, i)[a] : 0))]));
    const pose = (p) => ({ points: p, metrics: {}, contact: { point: null }, issues: [], rootInverse: null, phase: { label: 'Windup', name: take.name }, clip: null });
    return {
      frame: i, time: i / 30, steps: every, events: [], view: Array.from({ length: 16 }, (_, k) => (k % 5 ? 0 : 1)), player: pose({ pelvis: [0, 1, 2] }), boss: pose(points),
      combat: { player: [100, 100, 'idle', 0, null, false, 0, 0, 0, 0, 0], boss: [100, 0, 'attack', 1, i * every < lead ? null : clock(i), 0, 0, 0, 0], pause: 0, clock: null },
    };
  });
  return {
    fps: 30, seed: 633, profiles: { player: { family: 'humanoid' }, boss: { family: 'humanoid' } }, frames, spec: { name: take.id, build: side === 'new' ? 'after' : 'before', angle: 'ascii', actor: 'boss', size: SETTINGS.ascii },
    stage: { kind: take.kind, name: take.name, phase: take.phase, every, lead, end: 60, beats: [{ impact: 0.5 }, { impact: 0.8, feint: true }, { impact: 0.9 }] },
  };
}

test('a take is filed as one clip a camera, and those the game draws once more keep where they stood', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-keep-')), out = path.join(dir, 'out'), t = byId.get('wyrm-breath-P1'), c = clip(t, 'previous', { n: 3 });
  const view = (k) => c.frames.map((_, i) => Array.from({ length: 16 }, (_, j) => (j % 5 ? 0 : 1 + k + i / 10)));
  const views = Object.fromEntries(ANGLES.filter((a) => a !== 'ascii').map((a, k) => [a, view(k)])), again = ANGLES.filter((a) => a !== 'ascii' && !isBody(a));
  const eyes = Object.fromEntries(again.map((a, k) => [a, c.frames.map((_, i) => [i, 2, 3, k, 1, 0])]));
  const heroes = Object.fromEntries(again.map((a, k) => [a, c.frames.map((f) => ({ ...f.player, points: { pelvis: [9 + k, 1, 2] } }))])), { spec, ...head } = c;
  const sizes = Object.fromEntries(ANGLES.map((a) => [a, [2, 3, 4]]));
  fs.writeFileSync(path.join(dir, 'take.json'), JSON.stringify({ ...head, surface: 'wyrm', views, eyes, heroes, sizes }));
  for (const a of ANGLES) fs.writeFileSync(path.join(dir, `take-${a}.bin`), a.padEnd(9, '.').slice(0, 9));
  const rec = Object.assign(Object.create(Recorder.prototype), { dir, settings: SETTINGS }), { clips } = rec.keep(out, t, 'previous', { query: {}, revision: 'x', views: null });
  assert.deepEqual(Object.keys(clips), ANGLES);
  const of = (a) => readClip(out, clipId(t.id, a, 'previous'), true), near = of('close'), game = of('ascii'), front = of('bodyFront');
  assert.deepEqual(again, ['asciiLeft', 'asciiFront', 'asciiRight', 'close']); // (the cameras the Motion Lab's guide asks for, and the close one)
  again.forEach((a, k) => {
    const c = of(a);
    assert.deepEqual(c.frames.map((f) => f.eye), eyes[a]);
    assert.deepEqual(c.frames.map((f) => f.view), views[a]);
    assert.deepEqual(c.frames[1].player.points.pelvis, [9 + k, 1, 2]); // (the hero, whom this camera does not lean as the game's does)
    assert.deepEqual([c.spec.size, c.surface], [SETTINGS.ascii, undefined]);
  });
  assert.deepEqual(game.frames[1].player.points.pelvis, [0, 1, 2]);
  assert.equal(near.images[1].toString(), 'ose');
  assert.ok(!game.frames[0].eye);
  assert.ok(!near.surface && front.surface === 'wyrm' && !front.frames[0].eye);
  assert.deepEqual([near.spec.size, game.spec.size], [SETTINGS.ascii, SETTINGS.ascii]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a stop finds its picture by film step, by clock and by blow, through a hit-stop', () => {
  const t = byId.get('ash-plumThrust-P1'), c = clip(t, 'previous'), slow = clip(t, 'previous', { held: 5, n: 60 });
  assert.equal(pictureOf({ frame: 0 }, c), 6);
  assert.equal(pictureOf({ frame: 28 }, c), 20);
  assert.equal(pictureOf({ frame: 9999 }, c), 39);
  assert.equal(pictureOf({ time: 0.5 }, c), 21);
  assert.equal(pictureOf({ beat: 1 }, c), 21);
  assert.equal(pictureOf({ beat: 2 }, c), 33); // (the feint is not a blow)
  assert.equal(pictureOf({ beat: 99 }, c), 33); // (the last, however many there are)
  assert.equal(pictureOf({ beat: 3 }, c), null); // (he strikes twice: what is told of a third blow is not of this take)
  assert.equal(pictureOf({ beat: 2 }, slow), 38);
  assert.equal(pictureOf({ beat: 1, after: 0.1 }, c), 24);
  assert.deepEqual(blows(c), [21, 33]);
  assert.equal(pictureOf({ beat: 1 }, { ...c, stage: { ...c.stage, beats: null } }), null);
});

test("a blow's stop never shows the picture before its contact, nor one before it a picture after", () => {
  const c = clip(byId.get('ash-plumThrust-P1'), 'previous');
  c.stage.beats = [{ impact: 0.515 }]; // (F21 is at 0.5 and nearer, F22 at 0.533)
  assert.equal(pictureOf({ beat: 1 }, c), 22);
  assert.equal(pictureOf({ beat: 1, after: 0.01 }, c), 22);
  assert.equal(pictureOf({ beat: 1, after: -0.01 }, c), 21);
  assert.deepEqual(blows(c), [22]);
});

test("the dragon's and the machine's blows are read off what was heard: a flash under the move's own name, then the hit", () => {
  const w = clip(byId.get('wyrm-blackMaw-P1'), 'previous');
  Object.assign(w.stage, { beats: null, kind: 'move', name: 'blackMaw' });
  const say = (i, ...labels) => (w.frames[i].events = labels.map((label) => ({ type: label.split(' ')[0].toLowerCase(), label, target: 'player' })));
  w.frames.forEach((f) => (f.events = []));
  assert.equal(pictureOf({ beat: 1 }, w), null); // (nothing was heard)
  say(6, 'Tell · Black Maw'), say(8, 'Flash · Quake Rock'), say(12, 'Flash · Black Maw'), say(17, 'Hit · Quake Rock'), say(22, 'Hit · Black Maw'), say(27, 'Flash · Black Maw');
  assert.deepEqual(blows(w), [22, 37]); // (the second met nobody: a third of a second after its flash)
  assert.equal(pictureOf({ beat: 1, after: -0.1 }, w), 19);
  assert.equal(pictureOf({ beat: 99 }, w), 37);
});

test('a blow his clock never came to is none: a stance nobody cut into has no stop at its answer', () => {
  const c = clip(byId.get('ash-plumThrust-P1'), 'previous'), end = Math.max(...c.frames.map((f) => f.combat.boss[4] ?? 0));
  c.stage.beats = [{ impact: 0.2, feint: true }, { impact: end + 0.3 }];
  assert.equal(pictureOf({ beat: 1 }, c), null);
  assert.equal(pictureOf({ beat: 99 }, c), null);
  assert.deepEqual(blows(c), []);
});

test('a stop told in seconds is counted as the film tool counts them: his clock, and from the first step without one', () => {
  // (a duelist whose move ends at F18, 0.4 s in: its hit is after that, and what his mind does next has a clock of its own)
  const c = clip(byId.get('ash-plumThrust-P1'), 'previous');
  c.frames.slice(19).forEach((f, i) => (f.combat.boss[4] = i < 10 ? null : i / 30));
  assert.equal(pictureOf({ time: 0.4 }, c), 18);
  assert.equal(pictureOf({ time: 0.7 }, c), 27);
  assert.equal(pictureOf({ time: 1 }, c), 36);
  // (told from a blow it is his own clock that goes on, though a hit-stop had held it)
  const slow = clip(byId.get('ash-plumThrust-P1'), 'previous', { held: 5, n: 60 });
  slow.frames.slice(39).forEach((f) => (f.combat.boss[4] = null));
  assert.equal(pictureOf({ beat: 2, after: 0.2 }, slow), 44);
  // (the wyrm: every stage of his move starts his clock again)
  const w = clip(byId.get('wyrm-bite-P1'), 'previous');
  w.frames.forEach((f, i) => Object.assign(f.combat, { boss: f.combat.boss.with(4, null), clock: i < 6 ? null : ((i - 6) % 9) / 30 }));
  assert.equal(pictureOf({ time: 0.2 }, w), 12);
  assert.equal(pictureOf({ time: 0.8 }, w), 30);
});

test("a deathblow's stops are counted from the blow, not from the break before it", () => {
  const c = clip(byId.get('ash-execute-P1'), 'previous');
  c.frames.forEach((f, i) => (f.combat.boss = f.combat.boss.with(2, i < 6 ? 'foot' : i < 20 ? 'broken' : 'react').with(4, null)));
  assert.equal(pictureOf({ time: 0 }, c), 20);
  assert.equal(pictureOf({ time: 0.3 }, c), 29);
  assert.equal(pictureOf({ frame: 10 }, c), 25);
  // (the wyrm and the Hauler have no such state: it is where it costs them health)
  const w = clip(byId.get('hauler-execute-P1'), 'previous');
  w.frames.forEach((f, i) => (f.combat.boss = f.combat.boss.with(2, i < 6 ? 'combat' : 'staggered').with(0, i < 24 ? 100 : 60).with(4, null)));
  assert.equal(pictureOf({ time: 0 }, w), 24);
});

test('two stops of one change on the same picture, joint and side are shown once', () => {
  const clip = { frames: [0, 1, 2, 3, 4, 5].map((frame) => ({ frame, time: frame / 30, combat: { boss: [100, 0, 'attack', 1, frame / 30] } })), stage: { every: 2, lead: 0, beats: [{ impact: 2 / 30 }] } };
  const stops = [{ beat: 1, text: 'The first blow.' }, { beat: 99, text: 'The last blow.' }, { beat: 99, text: 'Its foot.', joint: 'soleL' }, { beat: 99, text: 'From the front.', angle: 'bodyFront' }, { frame: 8, text: 'Home.' }];
  assert.deepEqual(stopsOf({ joint: 'palmR', angle: 'bodyRight', stops }, clip).map((s) => [s.frame, s.point, s.cam, s.text]),
    [[2, 'palmR', 'bodyRight', 'The first blow.'], [2, 'soleL', 'bodyRight', 'Its foot.'], [2, 'palmR', 'bodyFront', 'From the front.'], [4, 'palmR', 'bodyRight', 'Home.']]);
  // (a stop that names its takes is one of those only)
  const take = (id) => cat.takes.find((t) => t.id === id), own = [{ frame: 2, text: 'Down.', takes: ['plumThrust-P1'] }, { frame: 6, text: 'Down.', takes: ['plumThrust-P2'] }];
  assert.deepEqual(['ash-plumThrust-P1', 'ash-plumThrust-P2'].map((id) => stopsOf({ stops: own }, clip, null, take(id)).map((s) => s.frame)), [[1], [3]]);
});

test('a change says what is wrong with it, and its takes may be patterns', () => {
  const mine = cat.takes.filter((t) => t.level === 'ash');
  const good = { takes: ['plumThrust*'], part: 'Left knee', wrong: 'a', cause: 'b', corrected: 'c', look: 'd', angle: 'bodyLeft', joint: 'kneeL', stops: [{ beat: 1, text: 'e' }], playlists: ['legs'] };
  assert.deepEqual(check(good, mine), []);
  const bad = check({ ...good, takes: ['plumThrust*', 'nothing'], cause: '', angle: 'left', joint: 'knee', kind: 'seen', playlists: ['best'], stops: [{ beat: 1, frame: 2, text: '' }] }, mine).join('\n');
  assert.ok(check({ ...good, stops: [{ beat: 1, text: 'e', takes: ['none'] }] }, mine).join().includes('stop 1: no take answers to "none"'));
  for (const x of ['"nothing"', 'no "cause"', 'no camera "left"', 'no joint "knee"', 'kind is', 'no playlist "best"', 'one of frame, time or beat', 'stop 1: no text']) assert.ok(bad.includes(x), x + '\n' + bad);
  assert.deepEqual(takesOf({ level: 'ash', takes: ['plumThrust-P2', 'ash-stand-P1'] }, cat.takes).map((t) => t.id).sort(), ['ash-plumThrust-P2', 'ash-stand-P1']);
});

test("a change may use the film tool's names for its takes and everyday names for its joints", () => {
  const of = (level, ...takes) => takesOf({ level, takes }, cat.takes).map((t) => t.id.slice(level.length + 1));
  assert.deepEqual(of('ash', 'state-stand'), ['stand-P1', 'stand-P2', 'stand-P3']);
  assert.deepEqual(of('ash', 'state-stand-P2', 'react:ward', 'state-executed', 'move-plumThrust-P3'), ['stand-P2', 'plumThrust-P3', 'ward-P1', 'execute-P1']);
  // (the change into a phase, whatever the game calls it)
  assert.deepEqual([of('veil', 'state-phase2'), of('veil', 'state-phase3')], [['unveil-P1'], ['measureless-P2']]);
  assert.deepEqual(takesOf({ level: 'cinderwood', takes: ['state-phase3'] }, cat.takes).map((t) => t.id), ['wyrm-phase3-P2']);
  assert.deepEqual([of('ash', 'state-plumThrust'), of('ash', 'move-stand')], [[], []]);
  for (const [said, key] of [['rightKnee', 'kneeR'], ['kneeR', 'kneeR'], ['Right knee', 'kneeR'], ['his left foot', 'ankleL'], ['leftHand', 'palmL'], ['hips', 'pelvis'], ['left hip', 'hipL'], ['swordTip', 'tip'], ['left hind paw', 'hindPadL'], ['Front left wheel', 'wheelFrontL'], ['knee', null], ['nose', null], [undefined, null]]) assert.equal(jointOf(said), key, said);
});

test('a take once recorded at 60 pictures a second stays there when it leaves the Highlights', () => {
  const t = byId.get('ash-plumThrust-P1');
  assert.deepEqual([rateOf(t, false), rateOf(t, true), rateOf(t, false, { fps: 60 }), rateOf(t, false, { fps: 30 }), rateOf(byId.get('hauler-robot-jet'), false)], [30, 60, 60, 30, 60]);
});

test('a take staged by another film.js is known as one', () => {
  assert.deepEqual([{ ok: true, film: 'a' }, { ok: true, film: 'b' }, { ok: true }, { ok: false, film: 'b' }, null].map((r) => outdated(r, 'a')), [false, true, true, false, false]);
});

test('NEW waits for the PREVIOUS takes it is paired with, and only for those', () => {
  const a = { id: 'a' }, b = { id: 'b' }, P = (...takes) => ({ side: 'previous', takes }), N = (...takes) => ({ side: 'new', takes });
  const jobs = [P(a), P(b), N(a), N(b)], one = nextJob(jobs, []), two = nextJob(jobs, [one]);
  assert.deepEqual([one.takes[0].id, two.takes[0].id], ['a', 'b']);
  assert.equal(nextJob(jobs, [one, two]), null);
  assert.equal(nextJob(jobs, [two]).takes[0].id, 'a');
  assert.equal(nextJob(jobs, []).takes[0].id, 'b');
  assert.equal(nextJob([], []), null);
});

test('a short list takes a boss at a time in turn', () => {
  const rows = [...Array(9)].map((_, i) => ({ level: 'ash', i })).concat([{ level: 'fox', i: 0 }, { level: 'ring', i: 0 }]);
  assert.deepEqual(share(rows, 5).map((r) => r.level), ['ash', 'ash', 'ash', 'ring', 'fox']);
  assert.equal(share(rows, 50).length, 11);
  // (three bosses who break the same way: one of them does, the others show what else they have)
  const same = ['ash', 'ring', 'fox'].flatMap((level) => ['break', 'death', 'execute', 'break'].map((name) => ({ level, t: { name } })));
  assert.deepEqual(share(same, 4).map((r) => `${r.level} ${r.t.name}`), ['ash break', 'ash death', 'ring death', 'fox execute']);
  // (eleven of them, and no list is too short for the last one)
  assert.deepEqual(share(BOSSES.flatMap(({ level }) => [{ level }, { level }])).map((r) => r.level), BOSSES.map((b) => b.level));
});

test('the changes of a boss may lie in several checkouts, and a folder that is not there is said', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-boss-lab-test-')), at = (n) => path.join(dir, n, '.moves', 'changes');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const put = (n, level, ...changes) => (fs.mkdirSync(at(n), { recursive: true }), fs.writeFileSync(path.join(at(n), level + '.json'), JSON.stringify({ changes })));
  const say = (part, takes) => ({ ...KNEE, part, takes });
  put('ba-ash', 'ash', say('Knee', ['plumThrust*']), say('Hips', ['stand*']));
  put('ba-react', 'ash', say('Feet', ['hitHeavy*']), say('Hips', ['stand*']));
  put('ba-react', 'fox', say('Feet', ['noSuchMove', 'foxBite*', 'norThis']));
  put('ba-city', 'city');
  put('ba-veil', 'veil', say('Hands', ['stand*']));
  put('ba-react', 'veil', say('Feet', ['stand*']));
  fs.mkdirSync(path.join(dir, 'ba-none'));
  const all = foldersOf(path.join(dir, 'ba-*', '.moves', 'changes'), ROOT), c = readChanges(all, cat.takes);
  // (his own agent, who speaks of him alone, before the one who speaks of three)
  assert.deepEqual(all, ['ba-ash', 'ba-city', 'ba-veil', 'ba-react'].map(at));
  assert.deepEqual(c.map((e) => [e.level, e.part, e.order]), [['ash', 'Knee', 0], ['ash', 'Hips', 1], ['ash', 'Feet', 2], ['fox', 'Feet', 0], ['veil', 'Hands', 0], ['veil', 'Feet', 1]]);
  assert.deepEqual(c.bad, [`${path.join('ba-react', '.moves', 'changes', 'fox.json')}, entry 1 (Feet): no take answers to "noSuchMove", "norThis"`]);
  assert.deepEqual(readChanges(foldersOf(`${at('ba-react')},${at('ba-ash')}`), cat.takes).filter((e) => e.level === 'ash').map((e) => e.part), ['Feet', 'Hips', 'Knee']);
  // (named before the star it comes first, and once)
  assert.deepEqual(foldersOf(`${at('ba-react')},${path.join(dir, 'ba-*', '.moves', 'changes')}`), ['ba-react', 'ba-ash', 'ba-city', 'ba-veil'].map(at));
  assert.throws(() => foldersOf(path.join(dir, 'ba-ahs', '.moves', 'changes'), ROOT), /ba-ahs/);
  assert.equal(readChanges(foldersOf(undefined, dir), cat.takes).length, 0);
});

test('a list shows one take an entry, the one its author names first, and only the shown ones are recorded at 60', () => {
  const e = (level, order, ...names) => ({ ...KNEE, level, order, takes: names }), changes = [e('ash', 0, 'plumThrust*', 'stand*', 'ashRain*'), e('ash', 1, 'state-stand'), e('fox', 0, 'foxPearl-P3', 'foxPearl*'), { ...e('ring', 0, 'snapJab*'), playlists: ['legs'] }];
  changes.of = new Map();
  for (const x of changes) for (const t of takesOf(x, cat.takes)) changes.of.set(t.id, [...(changes.of.get(t.id) ?? []), x]);
  assert.deepEqual(listed(changes, cat.takes, 'highlights').map((r) => r.t.id), ['ash-plumThrust-P1', 'ash-stand-P1', 'fox-foxPearl-P3']);
  assert.deepEqual(listed(changes, cat.takes, 'legs').map((r) => r.t.id), ['ash-plumThrust-P1', 'ash-stand-P1', 'fox-foxPearl-P3', 'ring-snapJab-P1']);
  // (not recorded yet: the next one it names stands in)
  assert.deepEqual(listed(changes, cat.takes.filter((t) => t.name !== 'plumThrust'), 'legs').map((r) => r.t.id)[0], 'ash-stand-P1');
  assert.ok([...changes.of.keys()].length > 12, 'an entry may speak of dozens of takes');
});

/** A review of a few takes: its changes files, its receipts and its clips on disk. */
function made(t, ids, told) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-boss-lab-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  fs.mkdirSync(path.join(dir, 'changes'));
  for (const [level, changes] of Object.entries(told)) fs.writeFileSync(path.join(dir, 'changes', level + '.json'), JSON.stringify({ changes }));
  const changes = readChanges(path.join(dir, 'changes'), cat.takes), clips = new Map(), receipts = new Map();
  for (const id of ids) {
    const T = byId.get(id), move = (k, i) => (id.endsWith('stand-P1') ? [0, 0, 0] : k === 'kneeL' && i === 17 ? [0.12, 0, 0] : [0, 0, 0]);
    for (const side of ['previous', 'new']) {
      clips.set(id + side, clip(T, side, { move }));
      for (const angle of ANGLES) {
        const c = clip(T, side, { move });
        saveClip(dir, clipId(id, angle, side), { ...c, spec: { ...c.spec, angle, size: isBody(angle) ? SETTINGS.body : SETTINGS.ascii }, images: c.frames.map((_, i) => Buffer.from(`${side} ${i}`)) });
      }
    }
    const A = clips.get(id + 'previous'), B = clips.get(id + 'new');
    receipts.set(id, { previous: { ok: true, digest: 'd' + id, bytes: 1 }, new: { ok: true, previous: 'd' + id, digest: 'n' + id, bytes: 1, apart: apart(A, B), blows: blows(B) } });
  }
  const run = (o = {}) => review(cat, new Set(cat.takes), changes, (T) => receipts.get(T.id) ?? { previous: null, new: null }, (T, side) => clips.get(T.id + side), { play: { after: 5200, before: 5200 }, ...o });
  return { dir, changes, receipts, run };
}
const KNEE = { takes: ['plumThrust*'], part: 'Left knee', wrong: 'It bent backwards', cause: 'The pole was behind him', corrected: 'It bends forward', look: 'the knee as the thrust lands', angle: 'bodyLeft', joint: 'kneeL', stops: [{ beat: 1, text: 'The knee stays ahead of the ankle.' }], playlists: ['highlights', 'legs'] };

test('the library is one the viewer opens, with a card per boss, the lists and every word of a change', async (t) => {
  const ids = ['ash-plumThrust-P1', 'ash-plumThrust-P2', 'ash-stand-P1', 'ash-approach-P1', 'hauler-robot-jet', 'wyrm-bite-P1'];
  const m = made(t, ids, { ash: [KNEE], interchange: [{ ...KNEE, takes: ['robot-jet'], part: 'Hips', kind: 'proposal', playlists: undefined, stops: undefined, joint: undefined, angle: undefined }] });
  assert.deepEqual(m.changes.bad, []);
  for (const id of ids) assert.equal(pairOf(m.dir, id), null, id);
  const { library: L, coverage, notes } = m.run();
  assert.deepEqual(L.takes.map((x) => x.name).sort(), [...ids].sort());
  assert.deepEqual([L.labels, L.picks], [LABELS, PICKS]);
  assert.deepEqual(Object.keys(L.picks).sort(), Object.keys(pickLabels).sort());
  assert.deepEqual(L.phases.map((p) => p.id), ['ash', 'wyrm', 'hauler']);
  const at = (id) => L.takes.find((x) => x.name === id), plum = at('ash-plumThrust-P1');
  assert.equal(plum.title, 'Shen Hui · Plum Thrust · Phase 1');
  assert.equal(at('hauler-robot-jet').title, 'The Hauler · Robot to Jet');
  assert.deepEqual(Object.keys(plum.angles), ANGLES);
  for (const a in plum.angles) assert.ok(cameras[a]);
  for (const word of [KNEE.part, KNEE.wrong, KNEE.cause, KNEE.corrected, KNEE.look, cameras.bodyLeft, 'F021']) assert.ok(plum.changes.includes(word), `${word}\n${plum.changes}`);
  assert.match(plum.changes, /^Left knee\.\nWas wrong: It bent backwards\.\nCause: /);
  assert.deepEqual(plum.review, [{ frame: 21, point: 'kneeL', text: KNEE.stops[0].text, cam: 'bodyLeft' }]);
  // (no stop given: the moment the two are furthest apart)
  assert.deepEqual(at('hauler-robot-jet').review.map((r) => [r.frame, r.point]), [[17, 'kneeL']]);
  assert.match(at('hauler-robot-jet').changes, /Proposal, not in the game\./);
  assert.match(plum.hint, /^Recorded in the game\./);
  assert.match(at('ash-stand-P1').changes, /^Nothing was changed here\./);
  assert.match(at('ash-approach-P1').changes, /^Nothing was changed for this movement alone\.[^]*left knee, 12 cm, F017/);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(plum.play.new)), { bossPractice: '1', level: 'ash', phase: '1', do: 'move:plumThrust', loop: '1', anatomy: 'a', stage: 'lab' });
  assert.equal(new URLSearchParams(plum.play.previous).get('anatomy'), '0');
  assert.equal(L.first[0], 'ash-plumThrust-P1');
  const list = (id) => L.routes.find((r) => r.id === id)?.items.map((i) => i.name);
  assert.equal(L.routes[0].title, PLAYLISTS.highlights);
  assert.deepEqual(list('list-highlights'), ['ash-plumThrust-P1']); // (one take an entry: its first phase)
  assert.deepEqual(list('list-transformations'), ['hauler-robot-jet']);
  assert.deepEqual(list('list-concerns'), ['hauler-robot-jet']);
  assert.ok(list('boss-ash') && list('boss-wyrm') && list('boss-hauler'));
  assert.ok(L.routes.every((r) => r.items.length <= 16 && r.id !== 'anatomy'));
  const ash = coverage.find((c) => c.level === 'ash');
  assert.deepEqual([ash.recorded, ash.corrected], [4, 2]);
  assert.equal(ash.recorded + ash.failed.length + ash.notRecorded.length, ash.takes);
  assert.ok(ash.notStaged.every((x) => x.why));
  assert.ok(notes.some((n) => n.startsWith(PLAYLISTS.weapon)));
  // the server takes it, and says what a picture is
  fs.writeFileSync(path.join(m.dir, 'library.json'), JSON.stringify(L));
  const server = createReview(m.dir);
  await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok));
  try {
    const got = await (await fetch(`http://127.0.0.1:${server.address().port}/still/${plum.angles.ascii[1]}/21.jpg`)).text();
    assert.equal(got, 'new 21');
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test('a variant says it is one, a scene the game may not know has no link, and a joint he does not have is replaced', (t) => {
  const e = (o) => ({ ...KNEE, playlists: ['anatomy'], ...o }), ids = ['starless-judgment-P4', 'starless-judgment-P4-b', 'starless-lock-P1'];
  const m = made(t, ids, { starless: [
    e({ takes: ['judgment-P4'], joint: 'leftKnee', stops: [{ beat: 1, text: 'one', joint: 'neck' }] }),
    e({ takes: ['judgment-P4'], part: 'Right hand', joint: 'right hand' }),
    e({ takes: ['judgment-P4-b'], part: 'Sword', joint: 'blade', playlists: ['weapon'] }),
  ] });
  assert.deepEqual(m.changes.bad, []);
  const { library: L, notes } = m.run(), at = (id) => L.takes.find((x) => x.name === id), list = (id) => L.routes.find((r) => r.id === id)?.items.map((i) => [i.name, i.point]);
  assert.match(at(ids[0]).hint, /drawn by chance in the game: this is 1 of 3\.$/);
  assert.equal(at(ids[1]).title, 'Varr Nihil · Judgment, variant 2 · Form 4');
  assert.ok(at(ids[0]).play && !at(ids[2]).play);
  assert.deepEqual(at(ids[0]).review.map((r) => r.point), ['pelvis', 'palmR']);
  assert.match(at(ids[0]).changes, /^1 of 2 · Left knee\.\nWas wrong: [^]*\n\n2 of 2 · Right hand\.\nWas wrong: /);
  assert.ok(notes.includes('Varr Nihil has no neck to mark: pelvis stands in'), notes.join('\n'));
  // (the plain one leads; the variant has a place of its own for what only it shows; no correction is left out of his own list)
  assert.deepEqual([list('list-anatomy'), list('list-weapon'), list('boss-starless')], [[[ids[0], 'kneeL']], [[ids[1], 'tip']], [[ids[0], 'kneeL'], [ids[1], 'tip']]]);
});

test('a take that broke, was not matched or lost its PREVIOUS stays out and is named', (t) => {
  const m = made(t, ['ash-plumThrust-P1', 'ash-stand-P1', 'ash-stand-P2', 'ash-stand-P3', 'ash-approach-P1'], {});
  Object.assign(m.receipts.get('ash-stand-P1').new, { ok: false, error: 'refused' });
  Object.assign(m.receipts.get('ash-stand-P2').new, { ok: false, pair: 'Unmatched steps' });
  m.receipts.get('ash-stand-P3').previous.digest = 'again';
  const { library, coverage, notes } = m.run();
  assert.deepEqual(library.takes.map((x) => x.name), ['ash-approach-P1', 'ash-plumThrust-P1']);
  assert.deepEqual(coverage.find((c) => c.level === 'ash').failed.map((f) => f.id).sort(), ['ash-stand-P1', 'ash-stand-P2', 'ash-stand-P3']);
  assert.ok(notes.some((n) => /Highlights/.test(n)));
  assert.ok(!library.routes.some((r) => r.id === 'list-transformations'));
  assert.deepEqual(library.first, ['ash-plumThrust-P1']); // (an earlier problem area stands in)
});

test('the changes of shape have their list before anybody corrected one', (t) => {
  const { library } = made(t, ['hauler-robot-jet', 'wyrm-phase2-P1', 'ash-stand-P1'], {}).run(), r = library.routes.find((x) => x.id === 'list-transformations');
  assert.deepEqual(r.items.map((i) => i.name), ['wyrm-phase2-P1', 'hauler-robot-jet']);
  assert.equal(r.summary, '2 takes: Vaelgrim, The Hauler. Nothing in them was corrected.');
});

test('an entry without lists goes by its body part and its take', () => {
  const knee = { part: 'Left knee', joint: 'kneeL' }, t = byId.get('ash-plumThrust-P1');
  assert.deepEqual(Object.keys(PLAYLISTS).filter((n) => belongs(knee, t, n)), ['legs', 'attacks']);
  assert.deepEqual(Object.keys(PLAYLISTS).filter((n) => belongs({ ...knee, playlists: ['arms'] }, t, n)), ['arms']);
  assert.ok(belongs({ part: 'Sword' }, t, 'weapon') && belongs({ part: 'x' }, byId.get('ash-circle-P1'), 'movement'));
});

test('two versions that are not the same fight say what is not, and where', () => {
  const t = byId.get('city-approach-P1'), lit = (c) => { c.frames[8].events.push({ type: 'flash', point: [0, 2, 0] }); return c; };
  const say = (change) => { const b = lit(clip(t, 'new', { move: () => [0.2, 0.1, 0] })); change?.(b.frames); return sameFight(t.id, lit(clip(t, 'previous')), b, SETTINGS.ascii); };
  assert.equal(say(), null, 'a body that moves otherwise is what the review is about');
  assert.equal(say((f) => { f[7].view[12] = 1e-6; }), null, 'a hair of the camera');
  assert.match(say((f) => { f[7].view[12] = 0.2; }), /^Unmatched view 7/);
  assert.match(say((f) => { for (const x of f.slice(3)) x.combat.boss[6] += 0.001; }), /^Unmatched combat 3 .*\(\.boss\.y from picture 3 by 0\.0010\)$/);
  assert.match(say((f) => { f[9].combat.player[0] = 82; }), /\.you\.health from picture 9 by 18/);
  assert.match(say((f) => { f[5].events.push({ type: 'player:hit' }); }), /^Unmatched events 5 .*\.events/);
  assert.match(say((f) => { f[8].events[0].point[1] = 2.009; }), /^Unmatched events 8 .*\.events\.point from picture 8 by 0\.009/, 'a shot that leaves the jaws he is drawn with');
  assert.match(say((f) => { f[5].boss.clip = 'thrust'; }), /^Unmatched boss move 5 .*\.play\.boss/);
  assert.match(say((f) => { f.pop(); }), /^Unmatched frame count/);
});

test('two tables that differ name the joint, the picture and by how much', () => {
  const t = byId.get('ash-stand-P1'), a = clip(t, 'previous'), b = clip(t, 'new', { move: (k, i) => (k === 'palmR' && i === 9 ? [0, 0.03, 0] : [0, 0, 0]) });
  assert.deepEqual(apart(a, b), { cm: 3, joint: 'palmR', frame: 9 });
  assert.deepEqual(apart(a, b, 'kneeL'), { cm: 0, joint: 'kneeL', frame: 0 });
  // (a sword that is held otherwise by the same body is a difference too, and a body that moved comes before it)
  const held = (k) => (j, i) => (j === 'tip' && i === 7 ? [0.2, 0, 0] : j === k && i === 9 ? [0.01, 0, 0] : [0, 0, 0]);
  assert.deepEqual(apart(a, clip(byId.get('ash-stand-P1'), 'new', { move: held() })), { cm: 20, joint: 'tip', frame: 7 });
  assert.deepEqual(apart(a, clip(byId.get('ash-stand-P1'), 'new', { move: held('kneeL') })), { cm: 1, joint: 'kneeL', frame: 9 });
  assert.match(unlike(a.frames, b.frames), /boss\.points\.palmR from picture 9 by 0\.030/);
  assert.equal(unlike(a.frames, a.frames), '');
  assert.equal(BOSSES.length, 11);
});

test('the recordings say themselves what a body does that no body does, and what is mended', () => {
  // a man who stands, his weight between his feet; `bent(points, i)` breaks him
  const MAN = { root: [0, 0, 0], pelvis: [0, 0.9, 0], chest: [0, 1.2, 0], head: [0, 1.6, 0], shoulderR: [-0.18, 1.4, 0], elbowR: [-0.25, 1.15, 0.05], wristR: [-0.2, 1, 0.2], palmR: [-0.2, 0.95, 0.25],
    hipR: [-0.1, 0.85, 0], kneeR: [-0.1, 0.47, 0.18], ankleR: [-0.12, 0.08, 0.1], soleR: [-0.12, 0, 0.1], bootLowR: [-0.12, 0, 0.2] };
  for (const k of Object.keys(MAN)) if (k.endsWith('R')) MAN[k.slice(0, -1) + 'L'] = [-MAN[k][0], MAN[k][1], MAN[k][2] - (/hip|shoulder|elbow|wrist|palm/.test(k) ? 0 : 0.3)];
  const one = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const take = (bent = () => {}) => ({
    stage: { kind: 'move', every: 1, lead: 0, beats: [{ impact: 0.5, feint: false }] },
    frames: Array.from({ length: 60 }, (_, i) => {
      const points = structuredClone(MAN);
      bent(points, i);
      return { boss: { points, rootInverse: one }, combat: { boss: [1, 0, 'act', 1, i / 60, 0, 0, 0, 0] } };
    }),
  });
  const said = (c) => faults(c, 'ash').list.map((o) => `${o.what} ${o.point}`).sort(), leg = (p, s, x, y, z) => { for (const k of ['knee', 'ankle', 'sole', 'bootLow']) p[k + s] = [p[k + s][0] + x, p[k + s][1] + y, p[k + s][2] + z]; };
  assert.deepEqual(said(take()), [], 'a man who stands');
  const cases = {
    'hang soleL': [(p, i) => { if (i > 24 && i < 34) leg(p, 'L', 0, 0.12, 0); }, /left foot was 12 cm off the floor/],
    'under bootLowR': [(p, i) => { if (i > 20 && i < 40) p.bootLowR[1] = -0.05; }, /right foot went 5\.0 cm into the floor/],
    'slide bootLowL': [(p, i) => leg(p, 'L', 0, 0, 0.01 * Math.min(i, 40)), /left foot slid 40 cm/],
    'jump palmR': [(p, i) => { if (i === 20) p.palmR[1] += 0.3; }, /right hand jumped 30 cm/],
  };
  for (const [name, [bent, words]] of Object.entries(cases)) {
    const bad = take(bent);
    assert.ok(said(bad).includes(name), `${name}: ${said(bad)}`);
    const [e] = found(bad, take(), 'ash').filter((x) => words.test(x.wrong));
    assert.ok(e, `${name}: ${found(bad, take(), 'ash').map((x) => x.wrong)}`);
    for (const k of ['part', 'wrong', 'cause', 'corrected', 'look', 'angle', 'joint']) assert.ok(e[k], `${name}: no ${k}`);
    assert.ok(e.seen[0].frame > 0 && e.seen[0].text.startsWith('PREVIOUS:'));
    assert.deepEqual(found(bad, bad, 'ash'), [], `${name}: nothing is mended when both have it`);
    assert.deepEqual(found(take(), bad, 'ash'), [], `${name}: and a fault of NEW is no correction`);
  }
  // (on his toes a foot points where it touches, not where it leans: a back foot leans out over its edge as well)
  const toes = (turn) => take((p, i) => {
    if (i < 20 || i > 44) return;
    const down = 0.36, out = 0.44, up = [-Math.sin(out), Math.cos(out) * Math.cos(down), Math.cos(out) * Math.sin(down)];
    p.soleR = p.bootLowR.map((v, j) => v - 0.16 * [0, -Math.sin(down), Math.cos(down)][j]);
    p.ankleR = p.soleR.map((v, j) => v + 0.08 * up[j]);
    p.kneeR = [-0.11 + 0.2 * Math.sin(turn), 0.5, 0.05 + 0.2 * Math.cos(turn)];
  });
  const knees = (c) => said(c).filter((x) => x.startsWith('knee'));
  assert.deepEqual(knees(toes(0)), []);
  assert.deepEqual(knees(toes(-1.1)), ['knee kneeR']);
  // (a blink is no slide, a kick no hanging foot, a dragon has no knees to judge)
  assert.deepEqual(said(take((p, i) => { if (i > 30) for (const k in p) p[k] = [p[k][0], p[k][1], p[k][2] + 6]; })), []);
  assert.ok(!said(take((p, i) => { if (i > 24 && i < 36) leg(p, 'R', 0, 0.8, 0.4); })).includes('hang soleR'));
  assert.deepEqual(faults(take((p, i) => { if (i === 20) p.palmR[1] += 0.3; }), 'cinderwood').list, []);
});
