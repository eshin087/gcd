// THE MOVE CHECKS (opt-in, report-only; not in tests/run.mjs): every move of the hero and of every boss played
// frame by frame on the real rig, headless, and measured for the five things the owner sees in a bad move:
// stiff or robotic, no weight or power, hard to read at the game camera, broken anatomy, pops at the joins.
// No pass / fail: each number is shown against the spread over today's cast and the moves the owner has
// approved (the provisional good set), and the bars are fitted later from the owner's ratings (--ratings).
// Read moveChecks.README.md for every metric, the commands and the JSON schema.
//
// usage: node tests/integration/moveChecks.mjs <repoRoot> <scenario> [move] [flags]
//   scenario: list | all | good | show | <actor> | <actor> <move>
//   flags: --json <file>  --base <other checkout>  --ratings <file> [--rows <file>]  --cast <file>  --moves a,b
//          --query a=b&c=d (switches, as in the page's URL)  --headless (the test suites' build, not the game's)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const flags = {}, pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { const k = a.slice(2); const nx = argv[i + 1]; if (nx != null && !nx.startsWith('--') && !['quiet', 'noCast', 'progress', 'child', 'headless'].includes(k)) { flags[k] = nx; i++; } else flags[k] = true; } else pos.push(a);
}
const ROOT = path.resolve(pos[0] ?? '.');
const SCEN = pos[1] ?? 'list';
const MOVE = pos[2] ?? null;
const out = (...a) => { if (!flags.quiet) process.stdout.write(a.join(' ') + '\n'); };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CAST = flags.cast ?? path.join(os.tmpdir(), 'gcd-moveChecks-cast.json');

// THE GAME'S HERO (ADR-move-checks-game-hero; the owner, 2026-12-10: "make the checks watch the real hero"). About a
// hundred switches in src/ pick the browser's default only when `location` exists (the Tripo look's fixes, its arm,
// its clips, the stance held while locked on, the hold, the light step ...) and the test suites' build otherwise, so
// these checks measured a hero no player sees: the Tripo outfit raw, on the old stance and arm. Here the run is given
// a page address before the game is imported, so every switch takes what the game takes with a bare URL, plus any the
// `--query` names (`--query tripoSkin=1`). `--headless`: the test suites' build, as these checks measured before.
// (Nothing in src/ navigates while a move is measured: the Lab's and main.js's uses of `location` are click handlers.)
const AS_GAME = !flags.headless;
const QUERY = typeof flags.query === 'string' ? flags.query.replace(/^\?/, '') : '';
if (AS_GAME && typeof globalThis.location === 'undefined') {
  const u = new URL(`http://localhost:5173/${QUERY ? `?${QUERY}` : ''}`);
  globalThis.location = {
    href: u.href, search: u.search, hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin,
    pathname: u.pathname, protocol: u.protocol, assign() {}, replace() {}, reload() {},
  };
}
/** The flags a child run or a --base run needs to build the same hero. */
const BUILD = AS_GAME ? `game${QUERY ? `?${QUERY}` : ''}` : 'headless';
const buildFlags = () => [...(flags.headless ? ['--headless'] : []), ...(QUERY ? ['--query', QUERY] : [])];

// the game's own console noise stays out of the report (counted)
let noise = 0;
console.error = () => { noise++; };
console.warn = () => { noise++; };
console.log = () => { noise++; };

const { makeHarness } = await import(pathToFileURL(path.join(HERE, 'moveHarness.mjs')).href);
const { makeRecorder } = await import(pathToFileURL(path.join(HERE, 'moveRecord.mjs')).href);
const MX = await import(pathToFileURL(path.join(HERE, 'moveMetrics.mjs')).href);
const { METRICS, GROUPS, measureRecord, spread, makeCamera } = MX;
const WY = await import(pathToFileURL(path.join(HERE, 'moveWyrm.mjs')).href);

const H = await makeHarness(ROOT);
const R = makeRecorder(H);
await WY.prime(H);
const cam = makeCamera(H.THREE, H.CONFIG);
const ACTORS = ['hero', ...H.LEVELS.map((L) => L.id)];
const WYRM = H.LEVELS[0].id; // Cinderwood: the wyrm (a creature: its own rig, moveWyrm.mjs)

// the provisional good set: the moves the owner has approved (the shipped combo and its ending slash, the
// default stand, the fight hold, the braced guard, the run; their joins)
const GOOD = (r) => r.actor === 'hero' && (/^hit\d_/.test(r.move) || /^join\d/.test(r.move) || /^single_/.test(r.move) || ['stand', 'hold', 'guard', 'run'].includes(r.move));

function movesOf(actor) {
  if (actor === 'hero') return Object.keys(R.HERO).map((n) => ({ name: n, label: R.HERO[n].label }));
  if (actor === WYRM) return WY.wyrmMoves(H);
  return R.bossMoves(actor).moves;
}

async function rowsFor(actor, names) {
  const rows = [];
  for (const n of names) {
    const t0 = Date.now();
    let rec;
    try {
      rec = actor === 'hero' ? await R.recordHero(n) : actor === WYRM ? WY.recordWyrm(H, n) : R.recordBoss(actor, n);
    } catch (e) {
      rec = { actor, move: n, fail: `threw: ${String(e?.message ?? e).slice(0, 120)}` };
    }
    rec.actor ??= actor;
    rec.move ??= n;
    let rs;
    try { rs = rec.kind === 'wyrm' ? WY.measureWyrm(rec, cam, MX) : measureRecord(rec, cam); } catch (e) { rs = [{ actor, move: n, fail: `measure threw: ${String(e?.message ?? e).slice(0, 120)}` }]; }
    for (const r of rs) { r.ms = Date.now() - t0; rows.push(r); }
    if (flags.progress) process.stderr.write(`  ${actor}/${n} ${Date.now() - t0} ms\n`);
  }
  return rows;
}

// ------------------------------------------------------------------------------------------ printing
const fmt = (x, w = 6) => (x == null ? '-' : typeof x === 'number' ? String(Math.abs(x) >= 100 ? Math.round(x) : +x.toFixed(2)) : String(x)).padStart(w);
const COLS = [
  ['stiff', 'peakSpread', 'spread'], ['stiff', 'curveSim', 'sim'], ['stiff', 'elbowRange', 'elbR'], ['stiff', 'frozen', 'frz'],
  ['weight', 'order', 'order'], ['weight', 'antic', 'antic'], ['weight', 'follow', 'follow'], ['weight', 'sink', 'sink'],
  ['read', 'held', 'held'], ['read', 'clearTip', 'clrTip'], ['read', 'bladeVert', 'bVert'], ['read', 'depth', 'depth'], ['read', 'strokePx', 'strkPx'],
  ['anatomy', 'wrist', 'wrist'], ['anatomy', 'gapBody', 'gapB'], ['anatomy', 'elbowWrong', 'elbW'], ['anatomy', 'slide', 'slide'],
  ['joins', 'popIn', 'popIn'], ['joins', 'popOut', 'popOut'], ['joins', 'popJoin', 'popJn'],
];
function flagOf(S, r, k) {
  const s = S[k], v = r.m[k], bad = METRICS[k].bad;
  if (!s || v == null) return ' ';
  if (s.outliers.includes(`${r.actor}/${r.move}`)) return '!';
  if (s.good && bad === 'hi' && v > s.good[2]) return '·';
  if (s.good && bad === 'lo' && v < s.good[0]) return '·';
  return ' ';
}
function printTable(rows, S) {
  out(`  ${'actor/move'.padEnd(30)} ${COLS.map(([, , h]) => h.padStart(7)).join('')}`);
  out(`  ${''.padEnd(30)} ${COLS.map(([g], i) => (i === 0 || COLS[i - 1][0] !== g ? `[${g}`.padEnd(7) : '       ')).join('')}`);
  for (const r of rows) {
    if (r.fail) { out(`  ${`${r.actor}/${r.move}`.padEnd(30)} FAIL ${r.fail}`); continue; }
    out(`  ${`${r.actor}/${r.move}`.slice(0, 30).padEnd(30)} ${COLS.map(([, k]) => fmt(r.m[k]) + flagOf(S, r, k)).join('')}`);
  }
  out('  (! = an outlier of the whole cast on the bad side (Tukey fence); · = past the good set’s range on the bad side)');
}
function printSpread(S) {
  out(`\n  ${'metric'.padEnd(12)} ${'unit'.padEnd(8)} ${'bad'.padEnd(4)} ${'min'.padStart(7)} ${'median'.padStart(7)} ${'max'.padStart(7)}   good set (min / med / max)   outliers (n: worst first)`);
  for (const g of GROUPS) {
    out(`  -- ${g}`);
    for (const [k, d] of Object.entries(METRICS)) {
      if (d.group !== g || !S[k]) continue;
      const s = S[k];
      const good = s.good ? `${fmt(s.good[0], 6)} ${fmt(s.good[1], 6)} ${fmt(s.good[2], 6)}` : '      -';
      out(`  ${k.padEnd(12)} ${d.unit.padEnd(8)} ${String(d.bad ?? '-').padEnd(4)} ${fmt(s.min, 7)} ${fmt(s.med, 7)} ${fmt(s.max, 7)}   ${good.padEnd(26)}   ${s.outliers.length}: ${s.outliers.slice(0, 6).join(' ')}${s.outliers.length > 6 ? ' ...' : ''}`);
    }
  }
}
/** Per symptom: the actors with the largest share of their moves flagged, and the moves with the most flags.
 *  Two counts: `!` outliers of the whole cast (Tukey), which miss a fault the whole cast shares, and `·` past the
 *  good set's range on the bad side, which shows it (and says nothing where the good set itself is extreme:
 *  the hero's cuts pop by design). */
function printWorst(rows, S) {
  out('\n  == by symptom: per actor, the share of its moves with at least one ! (cast outlier) / · (past the good set) on that symptom’s metrics ==');
  for (const g of GROUPS) {
    const keys = Object.keys(METRICS).filter((k) => METRICS[k].group === g && METRICS[k].bad);
    const per = new Map(), byMove = [];
    for (const r of rows) {
      if (r.fail || GOOD(r)) continue;
      const ex = keys.filter((k) => flagOf(S, r, k) === '!'), past = keys.filter((k) => flagOf(S, r, k) !== ' ');
      const a = per.get(r.actor) ?? { n: 0, o: 0, p: 0 };
      a.n++;
      if (ex.length) a.o++;
      if (past.length) a.p++;
      per.set(r.actor, a);
      if (past.length) byMove.push([`${r.actor}/${r.move}`, ex, past]);
    }
    byMove.sort((a, b) => b[1].length - a[1].length || b[2].length - a[2].length);
    const actors = [...per.entries()].sort((a, b) => b[1].p / b[1].n - a[1].p / a[1].n);
    out(`  ${g.padEnd(8)} ${actors.map(([k, v]) => `${k} ${Math.round((v.o / v.n) * 100)}%! ${Math.round((v.p / v.n) * 100)}%·`).join(', ')}`);
    out(`  ${''.padEnd(8)} most flagged: ${byMove.slice(0, 8).map(([m, ex, p]) => `${m} [${p.map((k) => (ex.includes(k) ? k + '!' : k)).join(',')}]`).join('  ')}`);
  }
}
function printOne(r, S, base = null) {
  if (r.fail) { out(`  ${r.actor}/${r.move}: FAIL ${r.fail}`); return; }
  out(`\n== ${r.actor}/${r.move} (form ${r.form ?? 1}, ${r.secs} s, ${r.beats} strike${r.beats === 1 ? '' : 's'}${r.note ? ', ' + r.note : ''}${r.kind === 'wyrm' ? ', the wyrm: a subset' : ''}) ==`);
  out(`  ${'metric'.padEnd(12)} ${'value'.padStart(8)}${base ? '    base    Δ'.padEnd(22) : ''}   ${'cast min / med / max'.padEnd(26)} ${'good set'.padEnd(22)} where / note`);
  for (const g of GROUPS) {
    out(`  -- ${g}`);
    for (const [k, d] of Object.entries(METRICS)) {
      if (d.group !== g || !(k in r.m)) continue;
      const v = r.m[k], s = S?.[k];
      const fl = S ? flagOf(S, r, k) : ' ';
      const b = base?.m?.[k];
      const dl = base ? (b == null || v == null ? '      -' : fmt(+(v - b).toFixed(3), 7)) : '';
      const bad = d.bad === 'hi' ? '(high is worse)' : d.bad === 'lo' ? '(low is worse)' : '';
      out(`  ${k.padEnd(12)} ${fmt(v, 8)}${fl}${base ? `${fmt(b, 8)} ${dl}      ` : ''}  ${s ? `${fmt(s.min, 7)} ${fmt(s.med, 7)} ${fmt(s.max, 7)}`.padEnd(26) : ''.padEnd(26)} ${s?.good ? `${fmt(s.good[0], 6)} ${fmt(s.good[2], 6)}`.padEnd(22) : ''.padEnd(22)} ${r.at?.[k] ?? ''} ${bad}`);
    }
  }
  if (r.strikes?.length) {
    out('  -- strikes (peak times relative to the contact, s: hips chest shoulder elbow hand tip)');
    r.strikes.forEach((s, i) => out(`   ${String(i + 1).padStart(2)} ${String(s.tell ?? '-').padEnd(7)} held ${fmt(s.held, 5)}  peaks ${['hips', 'chest', 'shoulder', 'elbow', 'hand', 'tip'].map((k) => fmt(s.peakT[k], 6)).join('')}  tipV ${fmt(s.tipV, 5)}  antic ${fmt(s.antic, 5)}  follow ${fmt(s.follow, 5)}  sink ${fmt(s.sink, 5)}  clearTip ${fmt(s.clearTip, 4)}px  bladeVert ${fmt(s.bladeVert, 3)}°  depth ${fmt(s.depth, 4)}`));
  }
  out('  (! outlier of the cast on the bad side; · past the good set’s range on the bad side; no bar is a pass / fail)');
}

// ------------------------------------------------------------------------------------------ ratings
const TAGS = { stiff: 'stiff', robotic: 'stiff', 'no-weight': 'weight', 'no weight': 'weight', weight: 'weight', 'hard-to-read': 'read', 'hard to read': 'read', read: 'read', 'broken-anatomy': 'anatomy', 'broken anatomy': 'anatomy', anatomy: 'anatomy', pops: 'joins', 'pops at the join': 'joins', joins: 'joins', pop: 'joins' };
function readRatings(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (/made up/i.test(String(j._comment ?? '')) && !readRatings.noted) (readRatings.noted = true) && out(`  NOTE: ${file} says it is MADE UP (not the owner's ratings): the numbers below only test the path`);
  const list = Array.isArray(j.ratings) ? j.ratings : Array.isArray(j) ? j : Object.entries(j).flatMap(([actor, mv]) => (typeof mv === 'object' && mv ? Object.entries(mv).map(([move, v]) => ({ actor, move, ...(typeof v === 'string' ? { rating: v } : v) })) : []));
  // (the rating page, scripts/moves, gcd-move-ratings/1: `rating` null = not rated yet; `idle` = the fight hold;
  // its old names light1..light5 / join12.. are the hit / join rows; `fine` is not a symptom)
  const HERO_ALIAS = { idle: 'hold', light1: 'hit1_drawCut', light2: 'hit2_flatBackhand', light3: 'hit3_risingSlash', light4: 'hit4_straightThrust', light5: 'hit5_heavyCrush', join12: 'join1to2', join23: 'join2to3', join34: 'join3to4', join45: 'join4to5' };
  return list
    .filter((x) => x && x.rating != null && x.rating !== '')
    .map((x) => ({ actor: String(x.actor), move: String(x.actor) === 'hero' ? HERO_ALIAS[x.move] ?? String(x.move) : String(x.move), rating: String(x.rating ?? x.verdict ?? '').toLowerCase(), tags: (x.tags ?? x.reasons ?? []).map((t) => TAGS[String(t).toLowerCase()] ?? String(t).toLowerCase()).filter((t) => t !== 'fine'), note: x.note ?? '' }));
}
/** How well a metric separates the moves rated good from those rated bad on a tag: the AUC (the chance a
 *  random bad move is worse on it than a random good one; 0.5 = no use, 1 = perfect) and the best single cut. */
function separation(goodV, badV, bad) {
  if (!goodV.length || !badV.length) return null;
  const worse = (b, g) => (bad === 'lo' ? b < g : b > g);
  let s = 0;
  for (const b of badV) for (const g of goodV) s += worse(b, g) ? 1 : b === g ? 0.5 : 0;
  let auc = s / (goodV.length * badV.length);
  let dir = bad;
  if (!bad) { dir = auc >= 0.5 ? 'hi' : 'lo'; auc = Math.max(auc, 1 - auc); } // (no known side: either way)
  const vals = [...new Set([...goodV, ...badV])].sort((a, b) => a - b);
  let best = null;
  for (let i = 0; i + 1 < vals.length; i++) {
    const cut = (vals[i] + vals[i + 1]) / 2;
    const ok = goodV.filter((g) => !(dir === 'lo' ? g < cut : g > cut)).length + badV.filter((b) => (dir === 'lo' ? b < cut : b > cut)).length;
    const acc = ok / (goodV.length + badV.length);
    if (!best || acc > best.acc) best = { cut, acc };
  }
  return { auc, dir, cut: best?.cut ?? null, acc: best?.acc ?? null, nGood: goodV.length, nBad: badV.length };
}
function printRatings(ratings, rows) {
  const key = (a, m) => `${a}/${m}`;
  const byKey = new Map(rows.filter((r) => !r.fail).map((r) => [key(r.actor, r.move), r]));
  const missing = ratings.filter((x) => !byKey.has(key(x.actor, x.move)));
  out(`\n== ratings: ${ratings.length} rated moves (${ratings.filter((x) => x.rating === 'good').length} good, ${ratings.filter((x) => x.rating === 'bad').length} bad), ${missing.length} without a measured row${missing.length ? ': ' + missing.map((x) => key(x.actor, x.move)).join(' ') : ''} ==`);
  out('  per symptom tag: every metric, AUC (0.5 = no use, 1.0 = the metric alone sorts them), the best cut and its accuracy; the bad moves are those rated bad WITH that tag, the good ones those rated good');
  const goodRows = ratings.filter((x) => x.rating === 'good').map((x) => byKey.get(key(x.actor, x.move))).filter(Boolean);
  for (const g of GROUPS) {
    const badRows = ratings.filter((x) => x.rating === 'bad' && x.tags.includes(g)).map((x) => byKey.get(key(x.actor, x.move))).filter(Boolean);
    out(`  -- ${g}: ${badRows.length} bad with this tag vs ${goodRows.length} good`);
    if (!badRows.length || !goodRows.length) continue;
    const res = [];
    for (const [k, d] of Object.entries(METRICS)) {
      const gv = goodRows.map((r) => r.m[k]).filter((x) => x != null && Number.isFinite(x)), bv = badRows.map((r) => r.m[k]).filter((x) => x != null && Number.isFinite(x));
      const s = separation(gv, bv, d.bad);
      if (s) res.push([k, d, s]);
    }
    res.sort((a, b) => b[2].auc - a[2].auc);
    for (const [k, d, s] of res) out(`   ${(d.group === g ? '*' : ' ')}${k.padEnd(12)} AUC ${s.auc.toFixed(2)}  ${s.cut == null ? 'one value for all  ' : (s.dir === 'hi' ? 'worse above' : 'worse below') + ' ' + fmt(+s.cut.toFixed(3), 7)}  accuracy ${s.acc != null ? s.acc.toFixed(2) : '-'}  (n ${s.nGood} good / ${s.nBad} bad)${d.bad && s.auc < 0.5 ? '  (the wrong way round)' : ''}`);
  }
  out('  (* = a metric of this symptom’s own group; a bar is only worth fitting when its AUC holds up on more ratings)');
}

// ------------------------------------------------------------------------------------------ scenarios
function selection() {
  if (SCEN === 'list') return null;
  if (SCEN === 'all') return ACTORS.map((a) => [a, null]);
  if (SCEN === 'good') return [['hero', null]];
  if (ACTORS.includes(SCEN)) return [[SCEN, MOVE ? MOVE.split(',') : flags.moves ? flags.moves.split(',') : null]];
  return undefined;
}
function heroRecipeOf(m) {
  if (/^hit\d_|^join\d/.test(m)) return 'combo';
  if (/^single_/.test(m)) return 'single';
  return m;
}
/** One actor in a child process (one after another, never two at once): every build allocates large particle
 *  and geometry buffers, and a whole cast in one process grows past 1.5 GB per big boss (a segfault once). */
function measureChild(actor, names) {
  const tmp = path.join(os.tmpdir(), `gcd-moveChecks-${process.pid}-${actor}.json`);
  const args = [fileURLToPath(import.meta.url), ROOT, actor, '--json', tmp, '--quiet', '--noCast', '--child', ...buildFlags()];
  if (names) args.push('--moves', names.join(','));
  if (flags.progress) args.push('--progress');
  const r = spawnSync(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status === 0 && fs.existsSync(tmp)) { const rows = JSON.parse(fs.readFileSync(tmp, 'utf8')).rows; fs.rmSync(tmp, { force: true }); return rows; }
  fs.rmSync(tmp, { force: true });
  return [{ actor, move: '*', fail: `the child process for ${actor} ended with ${r.status ?? r.signal}` }];
}
async function measureSel(sel) {
  const rows = [];
  if (!flags.child && sel.length > 1) {
    for (const [actor, names] of sel) rows.push(...measureChild(actor, names));
    return rows;
  }
  for (const [actor, names] of sel) {
    let list = names ?? movesOf(actor).map((m) => m.name);
    if (actor === 'hero') list = [...new Set(list.map(heroRecipeOf))];
    const rs = await rowsFor(actor, list);
    rows.push(...(actor === 'hero' && names ? rs.filter((r) => names.some((n) => n === r.move || heroRecipeOf(n) === n && heroRecipeOf(r.move) === n)) : rs));
  }
  return rows;
}

async function main() {
  if (flags.ratings && flags.rows) {
    printRatings(readRatings(flags.ratings), JSON.parse(fs.readFileSync(flags.rows, 'utf8')).rows);
    return;
  }
  if (SCEN === 'show') {
    // the table, the spread and the worst of an earlier run's rows (--rows <file>, default: the last `all`), no simulation
    const file = flags.rows ?? CAST;
    const rows = JSON.parse(fs.readFileSync(file, 'utf8')).rows;
    const S = spread(rows, GOOD);
    out(`== move checks: ${rows.length} rows from ${file} ==`);
    printTable(rows, S);
    printSpread(S);
    printWorst(rows, S);
    return;
  }
  if (SCEN === 'list') {
    for (const a of ACTORS) {
      const ms = movesOf(a);
      out(`${a.padEnd(11)} ${String(ms.length).padStart(3)}  ${ms.map((m) => m.name + (m.form > 1 ? `(${m.form})` : '')).join(' ')}`);
    }
    out('\n(hero rows: combo → hit1_<clip> .. hit5_<clip> and join1to2 .. join4to5; single → single_<clip>)');
    return;
  }
  let sel = selection();
  if (flags.ratings) {
    const rt = readRatings(flags.ratings);
    const by = new Map();
    for (const x of rt) { if (!by.has(x.actor)) by.set(x.actor, new Set()); by.get(x.actor).add(x.move); }
    sel = [...by.entries()].map(([a, s]) => [a, [...s]]);
    if (!by.has('hero')) sel.unshift(['hero', null]);
  }
  if (sel === undefined) { out(`unknown scenario '${SCEN}': list | all | good | <actor> [move] (actors: ${ACTORS.join(' ')})`); process.exitCode = 2; return; }
  const t0 = Date.now();
  const rows = await measureSel(sel);
  // the hero's good set is always part of the comparison (and the cast spread from the last `all`, if any)
  let ref = rows;
  if (SCEN !== 'all' && SCEN !== 'good' && !flags.child) {
    const have = new Set(rows.map((r) => `${r.actor}/${r.move}`));
    const g = (await measureSel([['hero', ['combo', 'single', 'guard', 'stand', 'hold', 'run']]])).filter((r) => GOOD(r) && !have.has(`${r.actor}/${r.move}`));
    ref = rows.concat(g);
  }
  let castNote = '';
  if (SCEN !== 'all' && !flags.noCast && fs.existsSync(CAST)) {
    try {
      const c = JSON.parse(fs.readFileSync(CAST, 'utf8'));
      if (path.resolve(c.root) === ROOT && (c.build ?? 'headless') === BUILD) {
        const have = new Set(ref.map((r) => `${r.actor}/${r.move}`));
        ref = ref.concat(c.rows.filter((r) => !have.has(`${r.actor}/${r.move}`)));
        castNote = `the cast spread from the last \`all\` (${c.when}, ${c.rows.length} rows: ${CAST})`;
      }
    } catch { /* a broken cache is ignored */ }
  }
  const S = spread(ref, GOOD);
  let baseRows = null;
  if (flags.base) {
    const tmp = path.join(os.tmpdir(), `gcd-moveChecks-base-${process.pid}.json`);
    // (--base-query: the base run's own switches, so one checkout can measure a switch off against on)
    const bq = typeof flags['base-query'] === 'string' ? ['--query', flags['base-query']] : buildFlags();
    const args = [fileURLToPath(import.meta.url), path.resolve(flags.base), ...pos.slice(1), '--json', tmp, '--quiet', '--noCast', ...(flags.headless ? ['--headless'] : []), ...bq.filter((a) => a !== '--headless')];
    if (flags.moves) args.push('--moves', flags.moves);
    const r = spawnSync(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] });
    if (r.status === 0 && fs.existsSync(tmp)) { baseRows = JSON.parse(fs.readFileSync(tmp, 'utf8')).rows; fs.rmSync(tmp, { force: true }); }
    else out(`  --base: the run in ${flags.base} failed (exit ${r.status})`);
  }
  const baseOf = (r) => baseRows?.find((b) => b.actor === r.actor && b.move === r.move) ?? null;
  if (flags.ratings) {
    printRatings(readRatings(flags.ratings), rows);
  } else if (SCEN === 'all' || !MOVE || rows.length > 3) {
    out(`== move checks: ${rows.length} rows in ${((Date.now() - t0) / 1000).toFixed(1)} s (root ${ROOT}; the ${BUILD === 'headless' ? 'test suites\' build (--headless)' : `game's hero (${BUILD})`}; the game camera: ${cam.pxPerM.toFixed(1)} px/m at 720p; combo ${H.combo}) ==`);
    if (castNote) out(`  compared with ${castNote}`);
    printTable(rows, S);
    printSpread(S);
    printWorst(rows, S);
    if (baseRows) {
      out('\n  == against --base: the rows whose headline numbers changed (this checkout − base) ==');
      for (const r of rows) {
        const b = baseOf(r);
        if (!b || r.fail || b.fail) { if (!b) out(`  ${r.actor}/${r.move}: not in base`); continue; }
        const ch = COLS.map(([, k]) => k).filter((k) => r.m[k] != null && b.m[k] != null && Math.abs(r.m[k] - b.m[k]) > 1e-6);
        if (ch.length) out(`  ${`${r.actor}/${r.move}`.padEnd(30)} ${ch.map((k) => `${k} ${fmt(b.m[k], 0).trim()}→${fmt(r.m[k], 0).trim()}`).join('  ')}`);
      }
    }
  } else {
    if (castNote) out(`  compared with ${castNote}`);
    else out(`  compared with the hero's good set only (run \`all\` once for the whole cast's spread: it is kept in ${CAST})`);
    for (const r of rows) printOne(r, S, baseOf(r));
  }
  if (noise) out(`\n  (${noise} console lines from the game were muted)`);
  if (flags.json) fs.writeFileSync(flags.json, JSON.stringify({ root: ROOT, build: BUILD, when: new Date().toISOString(), scenario: SCEN, combo: H.combo, camera: { pitch: cam.pitch, distance: cam.distance, fov: cam.fov, height: cam.height, pxPerM: cam.pxPerM }, metrics: METRICS, spread: S, rows }, null, 1));
  if (SCEN === 'all' && !flags.quiet) fs.writeFileSync(CAST, JSON.stringify({ root: ROOT, build: BUILD, when: new Date().toISOString(), rows }));
}
await main();
