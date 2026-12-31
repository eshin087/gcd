// Films a boss's moves and states in the real game page and measures the body that is drawn (scripts/bosses/README.md):
// the shipped model, the real set, the contact pass and every drawn layer on. For each take: contact sheets (the bare body
// from any side, the game's own picture) and a row of numbers (tests/integration/motionAudit.mjs's bars, plus the soles).
//
//   node scripts/bosses/film.mjs --level=ash --moves=plumThrust --phase=1 --views=front,right,back --ascii
//   node scripts/bosses/film.mjs --level=ash --moves=all --measure --out=.moves/overhaul/film/ash
// Options: --root=<checkout> (its game is filmed; default this one) · --moves=all|a,b|none · --states=all|stand,approach,...
//   --phase=all|1,2 (default: every phase a move is used in; `first`: its first only) · --views=front,right,back,left,fr,fl,br,bl,top,low,cam | none
//   --ascii (the game's own picture as the last row) · --every=n (frames between pictures) · --from= --to= (frames) · --tile=170x200 · --hero (the hero drawn in the game's picture)
//   --cols=8 --strips=2 --sheets=2 · --half=m · --mid=m · --ghost (cloth see-through) · --bare (no cloth, no hair) · --measure · --trace
//   --query=a=b&c=d (switches) · --tag=text · --dist=m · --size=1280x720 · --port= --cdp= · --seed=
// At most three films run at once on this machine, whichever checkout they come from (the slots are in the system's temp folder):
// the owner uses it too.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..', '..');
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const num = (k, d) => (opt[k] === undefined ? d : Number(opt[k]));
const list = (k) => (typeof opt[k] === 'string' ? opt[k].split(',').filter(Boolean) : null);
const pair = (k, d) => (typeof opt[k] === 'string' ? opt[k].split('x').map(Number) : d);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ a turn at the machine
const SLOTS = path.join(os.tmpdir(), 'gcd-film-slots'), MAX = num('slots', 3);
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
export async function slot() {
  fs.mkdirSync(SLOTS, { recursive: true });
  for (;;) {
    for (let i = 0; i < MAX; i++) {
      const f = path.join(SLOTS, String(i));
      try {
        fs.writeFileSync(f, String(process.pid), { flag: 'wx' });
        const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch { /* gone */ } };
        process.on('exit', free);
        return { i, free };
      } catch {
        try { if (!alive(Number(fs.readFileSync(f, 'utf8')))) fs.unlinkSync(f); } catch { /* another took it */ }
      }
    }
    await sleep(700 + (process.pid % 7) * 60);
  }
}

const STATES = {
  duelist: ['stand', 'approach', 'circle', 'chase', 'pass', 'behind', 'crowd', 'hitLight', 'hitHeavy', 'stagger', 'break', 'death'],
  wyrm: ['stand', 'approach', 'circle', 'pass', 'behind', 'stagger', 'break', 'phase2', 'phase3', 'death'],
  machine: ['stand', 'approach', 'circle', 'pass', 'behind', 'break', 'intro', 'death'],
};

async function main() {
  const level = opt.level ?? 'ash', root = path.resolve(opt.root ?? REPO);
  const outRoot = path.resolve(opt.out ?? path.join('.moves', 'overhaul', 'film', level));
  fs.mkdirSync(outRoot, { recursive: true });
  const turn = await slot();
  // (a port of its own per slot, so two films never meet)
  const { Rig } = await import(url.pathToFileURL(path.join(REPO, 'scripts', 'moves', 'sheet.mjs')));
  try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* as it is */ }
  const size = pair('size', opt.ascii ? [1920, 1080] : [640, 360]);
  const rig = new Rig({ port: num('port', 5610 + turn.i * 10), cdp: num('cdp', 9610 + turn.i * 10), size, outRoot, seed: num('seed', 633) });
  const rows = [], bad = [];
  const t0 = Date.now();
  try {
    for (const f of ['film.js', 'geometry.js']) fs.copyFileSync(path.join(HERE, f), path.join(outRoot, '__' + f));
    // (what a move that needs a piece of the arena is set up with: stage/<level>.js)
    const staged = path.join(HERE, 'stage', level + '.js');
    if (fs.existsSync(staged)) fs.copyFileSync(staged, path.join(outRoot, '__stage.js'));
    fs.writeFileSync(path.join(outRoot, '__film.js'), fs.readFileSync(path.join(outRoot, '__film.js'), 'utf8').replace("'./geometry.js'", "'./__geometry.js'"));
    await rig.start();
    const load = async () => {
      await rig.load(root, level, String(opt.query ?? ''));
      return rig.eval("(async () => { window.__F = await import('/__moves/out/__film.js?v=" + Date.now() + "'); return window.__F.open(" + (fs.existsSync(path.join(HERE, 'stage', level + '.js')) ? "'./__stage.js'" : '') + "); })()");
    };
    const info = await load();
    let fresh = true;
    const want = list('moves') ?? ['all'];
    const ph = typeof opt.phase === 'string' ? opt.phase : 'all';
    const phasesOf = (m) => (ph === 'all' ? m.phases : ph === 'first' ? m.phases.slice(0, 1) : ph.split(',').map(Number).filter((p) => m.transition || p >= Math.min(...m.phases)));
    const jobs = [];
    if (want[0] !== 'none') for (const m of info.moves) if (want[0] === 'all' || want.includes(m.name)) for (const p of phasesOf(m)) jobs.push({ kind: 'move', name: m.name, label: `${m.label} (${m.name})`, phase: p, alone: !!m.transition });
    const st = opt.states === undefined ? [] : opt.states === true || opt.states === 'all' ? [...STATES[info.kind === 'human' ? 'duelist' : info.kind], ...(opt.states === 'all' && info.react ? info.react.filter((r) => !['stagger'].includes(r)) : [])] : list('states');
    const phs = ph === 'all' ? Array.from({ length: info.phases }, (_, i) => i + 1) : ph === 'first' ? [1] : ph.split(',').map(Number);
    for (const s of st) for (const p of s === 'death' ? phs.slice(-1) : ['intro', 'phase2'].includes(s) ? [1] : s === 'phase3' ? [2] : phs) jobs.push({ kind: 'state', name: s, label: s, phase: p, alone: ['death', 'intro', 'phase2', 'phase3'].includes(s) });
    jobs.sort((a, b) => a.phase - b.phase || Number(a.alone) - Number(b.alone));
    if (!jobs.length) throw new Error(`nothing to film: ${want.join()} / ${st.join()}`);
    const views = opt.views === 'none' ? [] : list('views') ?? ['front', 'right'];
    let at = 1;
    for (const j of jobs) {
      const o = {
        kind: j.kind, name: j.name, label: j.label, phase: j.phase, views, ascii: !!opt.ascii, every: num('every', 5), from: num('from'), to: num('to'), tile: pair('tile', [170, 200]), hero: !!opt.hero,
        cols: num('cols', 8), strips: num('strips', 2), sheets: num('sheets', 2), half: num('half'), mid: num('mid'), ghost: !!opt.ghost, bare: !!opt.bare, measure: !!opt.measure, trace: !!opt.trace, dist: num('dist'),
        ang: num('ang'), crop: num('crop'), secs: num('secs'), tail: num('tail'), tag: opt.tag, out: `${j.name}-P${j.phase}${opt.suffix ? '-' + opt.suffix : ''}`,
      };
      for (const k of Object.keys(o)) if (o[k] === undefined || Number.isNaN(o[k])) delete o[k];
      let r = null;
      try {
        // (a later phase on a page that has not been past it; a change of phase, a death: a page of their own)
        if (!fresh && (j.alone || j.phase < at)) { await load(); fresh = true; at = 1; }
        r = await rig.eval(`window.__F.take(${JSON.stringify(o)})`, 240000);
        fresh = false;
        at = j.phase;
        if (j.alone) at = 9;
        if (!r.ok) bad.push(`${j.name} P${j.phase}: refused`);
      } catch (e) {
        bad.push(`${j.name} P${j.phase}: ${String(e.message ?? e).split('\n')[0]}`);
        await load();
        fresh = true;
        at = 1;
        continue;
      }
      if (r.row) rows.push({ boss: level, kind: j.kind, name: j.name, ph: j.phase, ...r.row });
      if (opt.trace && r.trace) fs.writeFileSync(path.join(outRoot, `${o.out}.trace.json`), JSON.stringify({ beats: r.beats, dist: r.dist, frames: r.trace }));
      if (!opt.quiet) console.log(`${j.name} P${j.phase} · ${r.frames} f · ${r.files.join(' ')}${r.row?.flags?.length ? ' · ' + r.row.flags.join(',') : ''}${r.row ? ` · sole under ${r.row.under} skate ${r.row.skate} (${r.row.skateF} f, ${r.row.skateMax} m/s) float ${r.row.float}${r.row.hipSwing !== undefined ? ` · hips ${r.row.hipSwing} chest ${r.row.chestSwing} head ${r.row.headSwing} counter ${r.row.counter}` : ''}` : ''}`);
    }
  } finally {
    await rig.stop();
    turn.free();
    for (const f of ['__film.js', '__geometry.js', '__stage.js']) try { fs.unlinkSync(path.join(outRoot, f)); } catch { /* none */ }
  }
  if (rows.length) fs.writeFileSync(path.join(outRoot, `measure${opt.suffix ? '-' + opt.suffix : ''}.json`), JSON.stringify(rows));
  console.log(`${level}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${rows.length} measured, ${bad.length} failed${bad.length ? '\n  ' + bad.join('\n  ') : ''}`);
  if (bad.length) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
