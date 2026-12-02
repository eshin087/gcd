// The boss motion bar across the level registry (ADR-302): every level's boss through its suite's `bossmotion`
// scenario (motionAudit.mjs bossMotion: every move in every phase, the stand, the footwork, a stagger, a break and
// the death, on the rig, with today's switches) and its takes held to two bars:
//   - ABSOLUTE: no take past a bar the repairs cleared for every boss (ZERO below: an owl's neck);
//   - A RATCHET, as the cost budget (ADR-206): for each boss and each hard measure (motionAudit.mjs HARD: a joint
//     folded through itself or bent the wrong way, a limb or the blade through his own body, a pop, a one-frame
//     snap, a planted foot skating outside a dash), no more takes past its bar than tests/bossmotion-baseline.json
//     holds. A change that adds one fails; one that removes some passes and says so (lower the file on purpose:
//     `node tests/integration/bossMotionAll.mjs . update`, and commit it).
// A level whose boss has no audit fails: a new boss gets its suite's `bossmotion` line and a row in tests/changed.mjs
// BOSSES. The wyrm (Cinderwood) has its own audit (integ.mjs `wyrmmotion`, wyrmMotion.mjs).
//
// usage: node tests/integration/bossMotionAll.mjs <repoRoot> [suite,suite | update [suite,suite]]
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.argv[2] || '.';
const arg = process.argv[3] ?? '';
const UPDATE = arg === 'update';
const only = UPDATE ? (process.argv[4] ? process.argv[4].split(',') : null) : arg ? arg.split(',') : null;
const { LEVELS } = await import(pathToFileURL(`${ROOT}/src/levels/index.js`).href);
const { BOSSES } = await import(pathToFileURL(`${ROOT}/tests/changed.mjs`).href);
const { HARD } = await import(pathToFileURL(`${ROOT}/tests/integration/motionAudit.mjs`).href);
const BASE = path.join(ROOT, 'tests', 'bossmotion-baseline.json');
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
// the bars every boss clears since the repairs (ADR-302): a take past one fails outright
const ZERO = ['neckTwist'];

// the levels' bosses: the level file that declares the level's id names the boss (tests/changed.mjs BOSSES)
const WYRM = new Set(['cinderwood']);
// (the Hauler's level: a machine on its own rig, not a duelist's: motionAudit.mjs cannot read it; its own audit is
// open, ADR-interchange. hauler/fold.js's folds were audited frame by frame when it was built, ADR-hauler-pit-viper)
const NO_AUDIT = new Set(['interchange']);
const suites = [];
for (const L of LEVELS) {
  if (WYRM.has(L.id)) continue;
  if (NO_AUDIT.has(L.id)) {
    out(`ok   level '${L.id}': its boss is on its own rig, no motion audit yet (NO_AUDIT)`);
    continue;
  }
  const B = BOSSES.find((b) => {
    try { return fs.readFileSync(path.join(ROOT, 'src', 'levels', `${b.level}.js`), 'utf8').includes(`id: '${L.id}'`); } catch { return false; }
  });
  assert(!!B, `level '${L.id}' has a boss with a motion audit (tests/changed.mjs BOSSES, its suite's bossmotion)`);
  if (B && !suites.includes(B.suite)) suites.push(B.suite);
}
const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {};
const next = { ...base };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bossmotion-'));
for (const s of suites) {
  if (only && !only.includes(s)) continue;
  const t0 = Date.now(), file = path.join(tmp, `${s}.json`);
  const r = spawnSync(process.execPath, [`tests/integration/${s}.mjs`, ROOT, 'bossmotion'], { cwd: ROOT, env: { ...process.env, GCD_BM_OUT: file }, encoding: 'utf8', maxBuffer: 64 << 20 });
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (r.status !== 0 || !fs.existsSync(file)) {
    assert(false, `${s}: bossmotion runs (${secs} s)\n${(r.stdout ?? '').split('\n').filter((l) => /FAIL|Error/.test(l)).slice(0, 8).join('\n')}\n${(r.stderr ?? '').slice(-800)}`);
    continue;
  }
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (process.env.GCD_BM_KEEP) fs.copyFileSync(file, path.join(process.env.GCD_BM_KEEP, `${s}.json`)); // (the rows kept, for a before / after table)
  const boss = rows[0]?.boss ?? s;
  // (a take that cannot play here: a counter that needs a returned shot, footwork he skips by attacking at once;
  // held to the baseline's count like the bars, and named)
  const failed = rows.filter((x) => x.fail);
  if (failed.length) out(`  ${boss}: not played here: ${failed.map((x) => x.label + ' ' + x.fail).join(', ')}`);
  const ok = rows.filter((x) => !x.fail);
  for (const k of ZERO) {
    const bad = ok.filter((x) => x.flags.includes(k));
    assert(!bad.length, `${boss}: no take past the ${k} bar (${bad.map((x) => `${x.label} ${x[k]}`).join(' | ')})`);
  }
  const count = {};
  for (const k of HARD) count[k] = ok.filter((x) => x.hard.includes(k)).length;
  count.unplayed = failed.length;
  const was = base[boss] ?? null;
  const KEYS = [...HARD, 'unplayed'];
  const worse = was ? KEYS.filter((k) => count[k] > (was[k] ?? 0)) : [];
  const better = was ? KEYS.filter((k) => count[k] < (was[k] ?? 0)) : [];
  const show = (k) => `${k} ${was?.[k] ?? '-'}→${count[k]}`;
  if (UPDATE) out(`  ${boss}: baseline ${KEYS.map((k) => `${k} ${count[k]}`).join(' ')}`);
  else assert(!!was && !worse.length, `${boss}: no more takes past a hard bar than the baseline (${was ? (worse.length ? worse.map(show).join(', ') : 'held' + (better.length ? '; fewer: ' + better.map(show).join(', ') + ' (lower the baseline: update)' : '')) : 'no baseline row: run update'}) (${secs} s)`);
  next[boss] = count;
}
fs.rmSync(tmp, { recursive: true, force: true });
if (UPDATE) {
  fs.writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.keys(next).sort().map((k) => [k, next[k]])), null, 1) + '\n');
  out(`wrote ${BASE}`);
}
out(fails ? `\nBOSSMOTION: ${fails} FAILED` : '\nBOSSMOTION: ALL PASSED');
process.exit(fails ? 1 : 0);
