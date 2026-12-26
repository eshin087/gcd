// Records the boss review (scripts/bosses/lab/README.md): every take of takes.mjs, in PREVIOUS (the frozen checkout of
// production) and in NEW, each from one run of the fight seen by five cameras at once, as the Motion Lab's own clips
// (scripts/motion/capture.mjs). Stops and starts again where it was: a take whose code, switch and settings are the ones it
// was recorded with is skipped, and a broken take is written down and the rest go on.
//
//   node scripts/bosses/lab/record.mjs --only=ash,fox --takes=plumThrust*,stand --phase=1 --build=new --jobs=2 --force
// Options: --new=<checkout> (default: this one) · --query=anatomy=a (NEW's switches) · --previous=<checkout> (default: the
//   worktree `boss-previous` beside this one) · --previous-query= · --build=previous,new · --out=<folder> (default
//   .moves/lab/review) · --only=levels --takes=patterns --phase= --category= (takes.mjs) · --inventory=<file>
//   --fps=30|60 (every take; default 30, and 60 for the takes the Highlights list will show and for the changes of shape)
//   --changes=<folder,...> (the changes files: what goes in Highlights is said there)
//   --jobs=1 --port=5411 --cdp=9711 · --hold=<file> (waits between two takes while it is there) · --force · --dry (what would be
//   recorded) · --min-free=30 (GB left on the disk)
//   --mind (both builds again, with --force, for a pair that is refused because the fight rolled apart: what he decides by gets dice of
//   its own, stage.js mindApart)
//   --place=lab|arena (the training room, or his own arena; default: the room, and the arena for what needs it: takes.mjs ARENA)
//   --check (play every take without its pictures: what is refused, how long it all is, which are not the same fight in both builds)
//   --prove (each take first, last and alone in a page: the three tables must be the same; --prove=pictures counts the
//   rendered views that are not the same bytes too) · --quality=ascii,body · --verbose
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readClip, saveClip } from '../../motion/capture.mjs';
import { checkPair, validateTake } from '../../motion/pair.js';
import { BOSSES, PICKING, catalogue, choose, inventory, options, run, slip, unknown } from './takes.mjs';
import { apart, blows, foldersOf, listed, readChanges, share } from './changes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..', '..', '..');
export const ANGLES = ['ascii', 'asciiLeft', 'asciiFront', 'asciiRight', 'close', 'bodyFront', 'bodyRight', 'bodyBack', 'bodyLeft'];
/** The bare model's cameras; the others are the game's own letters. */
export const isBody = (angle) => angle.startsWith('body');
export const SIDES = ['previous', 'new'];
/** The pictures (README.md, "What it costs"). 16:9 always: the viewer's markers count on it. */
export const SETTINGS = { ascii: [960, 540], body: [768, 432], type: 'image/webp', quality: { ascii: 0.45, body: 0.6 }, lead: 12 };
/** (The wyrm, head to tail, is as long as seven of the others: at their size his paws would be a few dots.) */
export const sizesFor = (settings, level) => (level === 'cinderwood' ? { ...settings, body: settings.ascii } : settings);
/** The body renderer's own colours (geometry.js), for the viewer's key under a body view. */
const legend = (his) => ({ title: 'Rendered model', colors: [['#5fa4ff', `${his} right arm and leg`], ['#f8a93d', `${his} left arm and leg`], ['#2fb3c4', 'Floor, a mark every 0.5 m'], ['#ff4038', 'Below the floor']] });
/** Staging changed so that old clips no longer answer to it: raise it. */
export const STAGING = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (x) => createHash('sha256').update(x).digest('hex');
export const clipId = (take, angle, side) => `${take}-${angle}-${side}`;

// ---------------------------------------------------------------- what a clip was made from
const git = (root, ...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] });
/** Is this folder a checkout of its own? (A copy of a build can lie inside another one.) */
const checkout = (root) => fs.existsSync(path.join(root, '.git'));
/** The name git gives a file's content. */
function blob(file) {
  let b = fs.readFileSync(file);
  if (!b.includes(0) && b.includes('\r\n')) b = Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'); // (.gitattributes: kept with LF)
  return createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
}
/** What is drawn comes from here: the code, and the wyrm's modelled body. */
const DRAWN = ['src', 'assets/models'];
/** Every file of those with that name. An edit not yet committed has the one it will have, so committing it changes nothing. */
export function sources(root) {
  const files = new Map(), at = (f) => path.join(root, f);
  if (!checkout(root)) {
    for (const d of DRAWN) if (fs.existsSync(at(d))) for (const f of fs.readdirSync(at(d), { recursive: true })) if (fs.statSync(at(d + '/' + f)).isFile()) files.set(d + '/' + f.replaceAll('\\', '/'), blob(at(d + '/' + f)));
    return files;
  }
  for (const l of git(root, 'ls-tree', '-r', '-z', 'HEAD', ...DRAWN).split('\0')) if (l) files.set(l.slice(l.indexOf('\t') + 1), l.split(/[ \t]/)[2]);
  for (const l of git(root, 'status', '--porcelain', '--no-renames', '-uall', '-z', '--', ...DRAWN).split('\0')) {
    const f = l.slice(3);
    if (f && fs.existsSync(at(f))) files.set(f, blob(at(f)));
    else files.delete(f);
  }
  return files;
}
/** One word for a boss's game code in a checkout: all of it but what is the other bosses' own, edits not yet committed
 *  included, so a fix to one boss records that boss again and no other. */
const OWN = {
  ash: 'ashDisciple', starless: 'starlessLord', ring: 'ascendant', fox: 'thousandFox', grove: 'sheathed', code: 'wokenOne', city: 'halcyon', veil: 'untouched', foundry: 'falseSaint', interchange: 'hauler',
};
export function digest(root, level, files = sources(root)) {
  const others = [...Object.entries(OWN).filter(([l]) => l !== level).map(([, f]) => `src/entities/enemies/${f}/`), 'src/dev/bossPractice']; // (the practice page is never open here)
  if (level !== 'cinderwood') others.push('src/entities/dragon/', 'assets/models/');
  const mine = [...files].filter(([f]) => !others.some((o) => f.startsWith(o))).sort(([a], [b]) => (a < b ? -1 : 1));
  return sha(mine.map(([f, b]) => b + f).join('\n')).slice(0, 16);
}
/** The commit a build is from, or null. A plain copy of a commit has no git of its own: it may say it in a file named `.commit`. */
export function revision(root) {
  if (checkout(root)) return git(root, 'rev-parse', 'HEAD').trim();
  try { return /^[0-9a-f]{40}\b/.exec(fs.readFileSync(path.join(root, '.commit'), 'utf8'))?.[0] ?? null; } catch { return null; }
}
/** What a take's own set-up says (scripts/bosses/stage/<level>.js), if it is named there: change it and the take is taken again. */
export function setUp(take, dir = path.join(REPO, 'scripts/bosses/stage')) {
  const f = path.join(dir, take.level + '.js');
  if (take.kind !== 'move' || !fs.existsSync(f)) return null;
  const src = fs.readFileSync(f, 'utf8');
  return new RegExp(`\\b${take.name}\\b`).test(src) ? sha(src).slice(0, 16) : null;
}

const receiptAt = (dir, id, side) => path.join(dir, '.record', `${id}-${side}.json`);
export const receipt = (dir, id, side) => { try { return JSON.parse(fs.readFileSync(receiptAt(dir, id, side), 'utf8')); } catch { return null; } };
function putReceipt(dir, id, side, row) {
  const f = receiptAt(dir, id, side);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + '.part', JSON.stringify(row) + '\n');
  fs.renameSync(f + '.part', f);
}
const present = (dir, id, side) => ANGLES.every((a) => fs.existsSync(path.join(dir, clipId(id, a, side) + '.json.gz')) && fs.existsSync(path.join(dir, clipId(id, a, side) + '.frames')));

// ---------------------------------------------------------------- the page
/** film.js with its staging named for stage.js: the same source, so a boss stands here exactly as he does on a film. */
export const STAGING_OF_FILM = ['drive', 'home', 'tick', 'stand', 'place', 'family', 'beatsOf', 'busy', 'gone'];
export function filmModule(src) {
  for (const n of STAGING_OF_FILM) if (!new RegExp(`(function|const|let) ${n}\\b`).test(src)) throw Error(`film.js has no ${n} any more: lab/stage.js stages with it`);
  for (const n of ['onFrame', 'lit']) if (!new RegExp(`^let ${n} =`, 'm').test(src)) throw Error(`film.js has no ${n} any more`);
  return src.replace("'./geometry.js'", "'./__geometry.js'") + `\nexport { ${STAGING_OF_FILM.join(', ')} };\nexport const wire = (f) => { onFrame = f; };\nexport const light = (on) => { lit = on; };\n`;
}
function mount(dir) {
  const put = (from, to, change = (s) => s) => fs.writeFileSync(path.join(dir, to), change(fs.readFileSync(path.join(REPO, from), 'utf8')));
  put('scripts/bosses/film.js', '__film.js', filmModule);
  put('scripts/bosses/geometry.js', '__geometry.js');
  put('scripts/bosses/lab/stage.js', '__stage.js');
  put('scripts/bosses/lab/draws.js', 'draws.js');
  for (const f of ['rig', 'detail', 'surface', 'review', 'timeline']) put(`scripts/motion/${f}.js`, `${f}.js`);
  // (the moves somebody set up by hand: scripts/bosses/stage/<level>.js, the film tool's)
  const by = path.join(REPO, 'scripts/bosses/stage');
  if (fs.existsSync(by)) for (const f of fs.readdirSync(by)) if (f.endsWith('.js')) put(`scripts/bosses/stage/${f}`, `__set-${f}`);
}

export class Recorder {
  constructor({ port, cdp, settings = SETTINGS }) {
    Object.assign(this, { port, cdp, settings, at: null, pages: 0 });
  }
  async start() {
    const { Rig } = await import(pathToFileURL(path.join(REPO, 'scripts/moves/sheet.mjs')));
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-boss-lab-'));
    this.rig = new Rig({ port: this.port, cdp: this.cdp, size: this.settings.ascii, outRoot: this.dir, seed: 633 });
    try {
      mount(this.dir);
      await this.rig.start();
    } catch (e) {
      await this.stop();
      throw hopeless(e.message ?? 'the browser did not answer');
    }
    // (nothing of the owner's own saves is read or written, and an error the game only logs is a failed take)
    await this.rig.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      for (const name of ['localStorage', 'sessionStorage']) {
        const data = new Map();
        Object.defineProperty(window, name, { value: { get length() { return data.size; }, key: (i) => [...data.keys()][i] ?? null, clear: () => data.clear(),
          removeItem: (k) => data.delete(String(k)), setItem: (k, v) => data.set(String(k), String(v)), getItem: (k) => data.get(String(k)) ?? null } });
      }
      window.captureFailures = [];
      const say = console.error.bind(console);
      console.error = (...a) => { captureFailures.push(a.map((x) => String(x?.stack ?? x)).join(' ').slice(0, 350)); say(...a); };
      // (a body that is only drawn never stops the fight: what goes wrong in it is said once, as a warning, and he goes on in the last pose)
      const warn = console.warn.bind(console);
      console.warn = (...a) => { if (/drawn|paper self|tripo clip|shots:|bone slots/.test(String(a[0]))) captureFailures.push(a.map((x) => String(x?.stack ?? x)).join(' ').slice(0, 350)); warn(...a); };` });
    return this;
  }
  /** Why nothing answers any more: the browser went down, its page did, or it stands still. */
  get gone() {
    return this.rig.gone ?? null;
  }
  /** Wait for `work`, but not for ever: a page that says nothing for `minutes` is given up like one that went down. */
  async within(minutes, work) {
    const late = setTimeout(() => this.rig.lost(`the page said nothing for ${minutes} minutes`), minutes * 60000);
    try {
      return await work();
    } finally {
      clearTimeout(late);
    }
  }
  /** A page of its own for a checkout, a level and its switches. (One that started without the web font the game's letters are drawn
   *  from is loaded again: the browser has it by then.) */
  async open(root, level, query) {
    const t = Date.now();
    for (let i = 0; ; i++) {
      await this.load(root, level, query);
      if (this.info.letters) break;
      if (i === 2) throw hopeless("the game's letters did not come: they are drawn from a web font (is there no network?)");
    }
    this.at = { root, level, query, takes: 0, ended: false };
    this.pages++;
    this.loadMs = Date.now() - t;
    return this.info;
  }
  async load(root, level, query) {
    this.at = null;
    try {
      await this.within(10, () => this.rig.load(root, level, query));
    } catch (e) {
      throw e.code === 'EADDRINUSE' ? hopeless(`port ${e.port} is taken: another program is on it (--port=)`) : e;
    }
    this.info = await this.within(10, () => this.rig.eval(`(async () => { window.__L = await import('/__moves/out/__stage.js?v=${Date.now()}'); return window.__L.open(${JSON.stringify({ ...sizesFor(this.settings, level), set: fs.existsSync(path.join(this.dir, `__set-${level}.js`)) ? `./__set-${level}.js` : null })}); })()`));
    if (this.info.level !== level) throw Error(`${level} opened ${this.info.level}`);
  }
  /** Does the page that is open still serve? (every take starts from the same moment, a death and a change of phase put back:
   *  stage.js `fresh`, --prove; a page is left after an error, and after a few hundred takes for its memory's sake) */
  serves(root, level, query) {
    const a = this.at;
    return !!a && a.root === root && a.level === level && a.query === query && !a.ended && a.takes < 250;
  }
  /** Record one take; its pictures and table stay in this.dir until `keep` files them. */
  async take(take, o) {
    await this.rig.eval('captureFailures.length = 0; if (window.__game?.dragon?.drawn) __game.dragon.drawn.warned = false; 0');
    this.rig.lastError = null;
    const job = { id: take.id, kind: take.kind, name: take.name, phase: take.phase, arena: !!take.arena, draw: take.draw, cut: take.cut, tail: take.tail, every: o.every, lead: this.settings.lead, out: 'take', pictures: o.pictures };
    if (o.views) {
      fs.writeFileSync(path.join(this.dir, 'views.json'), JSON.stringify(o.views));
      job.views = '@';
    }
    this.at.takes++;
    let r;
    try {
      r = await this.within(15, () => this.rig.eval(`(async () => { const o = ${JSON.stringify(job)}; if (o.views) o.views = await (await fetch('/__moves/out/views.json')).json(); return window.__L.record(o); })()`));
    } catch (e) {
      this.at.ended = true; // (whatever it broke off in is not the next take's start)
      throw e;
    }
    const failed = await this.rig.eval('captureFailures');
    if (this.rig.lastError || failed.length) throw Error('the game reported: ' + [this.rig.lastError, ...failed].filter(Boolean).join(' | ').slice(0, 300));
    return r;
  }
  table() {
    return JSON.parse(fs.readFileSync(path.join(this.dir, 'take.json'), 'utf8'));
  }
  /** File the take just recorded as clips of the lab's format, one a camera. */
  keep(dir, take, side, o) {
    const { views, eyes, heroes, sizes, frames, ...head } = this.table(), camera = o.views ? align(frames, o.views.ascii, this.settings.ascii) : null, size = sizesFor(this.settings, take.level);
    let bytes = 0;
    const clips = {};
    for (const angle of ANGLES) {
      const file = path.join(this.dir, `take-${angle}.bin`), data = fs.readFileSync(file);
      const images = [];
      let at = 0;
      for (const n of sizes[angle]) images.push(data.subarray(at, (at += n)));
      const body = isBody(angle), seen = views[angle];
      const { surface, ...rest } = head;
      const clip = {
        ...rest, spec: { name: take.id, build: side === 'new' ? 'after' : 'before', angle, actor: 'boss', size: body ? size.body : size.ascii, revision: o.revision },
        ...(body ? { surface, legend: legend(surface === 'skin' ? 'His' : 'Its') } : null), query: o.query, images, frames: seen ? frames.map((f, i) => ({ ...f, view: seen[i], ...(eyes[angle] ? { eye: eyes[angle][i], ...(heroes?.[angle]?.[i] ? { player: heroes[angle][i] } : null) } : null) })) : frames,
      };
      validateTake(clip);
      saveClip(dir, clipId(take.id, angle, side), clip);
      const { images: _, ...light } = clip;
      clips[angle] = light;
      bytes += fs.statSync(path.join(dir, clipId(take.id, angle, side) + '.frames')).size + fs.statSync(path.join(dir, clipId(take.id, angle, side) + '.json.gz')).size;
      fs.rmSync(file, { force: true });
    }
    return { bytes, clips, camera };
  }
  async stop() {
    await this.rig.stop();
    fs.rmSync(this.dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
/** No browser, or no port for its pages: that says nothing about the take, and the next would fare no better. */
const hopeless = (words) => Object.assign(slip(words), { hopeless: true });
/** One worker's browser: started when it is wanted, and a new one for one that went down. */
export class Hand {
  constructor(settings, make = (o) => new Recorder(o).start()) {
    Object.assign(this, { settings, make, rec: null });
  }
  /** Do a take with it. A browser that goes down under one says nothing about the take: it is done once more, in a new one. */
  async take(job) {
    for (let n = 0; ; n++) {
      this.rec ??= await this.make(this.settings);
      try {
        return await job(this.rec);
      } catch (e) {
        this.rec.at = null;
        if (!this.rec.gone) throw e;
        await this.stop();
        if (n) throw e;
      }
    }
  }
  async stop() {
    const { rec } = this;
    this.rec = null;
    await rec?.stop();
  }
}

/** The cameras of a PREVIOUS take, picture by picture: NEW's body is seen through the same ones. */
const viewsOf = (dir, id) => {
  const of = (a, k = 'view') => readClip(dir, clipId(id, a, 'previous')).frames.map((f) => f[k]);
  return { ...Object.fromEntries(ANGLES.map((a) => [a, of(a)])), eyes: Object.fromEntries(ANGLES.filter((a) => a !== 'ascii' && !isBody(a)).map((a) => [a, of(a, 'eye')])) };
};
/**
 * How far NEW's own game camera is from PREVIOUS's: the most any joint of the two fighters moves in the picture, in pixels.
 * (A black blow shakes the picture by how near its crater is, and the crater is where the drawn blade comes down.) The viewer
 * takes a pair with one camera only, so less than HAIR is written as PREVIOUS's; more is left as it is, and does not match.
 */
export const HAIR = 1;
export function align(frames, ref, [w, h]) {
  const px = (v, [x, y, z]) => {
    const k = v[3] * x + v[7] * y + v[11] * z + v[15], a = (v[0] * x + v[4] * y + v[8] * z + v[12]) / k, b = (v[1] * x + v[5] * y + v[9] * z + v[13]) / k;
    return k > 0 && Math.abs(a) < 1.2 && Math.abs(b) < 1.2 ? [(a * w) / 2, (b * h) / 2] : null;
  };
  let off = 0, moved = 0;
  frames.forEach((f, i) => {
    if (!ref[i] || f.view.every((x, k) => x === ref[i][k])) return;
    moved++;
    for (const who of [f.boss, f.player]) for (const p of Object.values(who.points)) {
      const a = p && px(f.view, p), b = p && px(ref[i], p);
      if (a && b) off = Math.max(off, Math.hypot(a[0] - b[0], a[1] - b[1]));
    }
  });
  if (moved && off < HAIR) frames.forEach((f, i) => { f.view = ref[i] ?? f.view; });
  return { off: Math.round(off * 100) / 100, moved };
}

const HIS = ['health', 'posture', 'state', 'phase', 'clock', 'x', 'y', 'z', 'yaw'], YOURS = ['health', 'guard', 'state', 'clock', 'swing', 'safe', 'safe for', 'x', 'y', 'z', 'yaw'];
/** What checkPair compares, with a word for each number: what is not the same between two versions is said with it. */
const fight = ({ time, steps, combat: { player, boss, ...rest }, events, player: P, boss: B }) => ({
  time, steps, boss: Object.fromEntries(HIS.map((k, i) => [k, boss[i]])), you: Object.fromEntries(YOURS.map((k, i) => [k, player[i]])), ...rest, events,
  play: { boss: [B.phase, B.clip], you: [P.phase, P.clip] },
});
const differs = (e, a, b) => `${e.message ?? e}${/^Unmatched (combat|time|steps|events|boss|player)/.test(e.message) ? ` (${unlike(a.map(fight), b.map(fight))})` : ''}`;
/** Are the two versions of a take the same fight, picture by picture, through the same cameras? null, or what is not. */
export function pairOf(dir, id, clips = null) {
  let a = null, b = null;
  try {
    for (const angle of ANGLES) checkPair((a = readClip(dir, clipId(id, angle, 'previous'))), (b = clips?.[angle] ?? readClip(dir, clipId(id, angle, 'new'))));
    return null;
  } catch (e) {
    return differs(e, a?.frames ?? [], b?.frames ?? []);
  }
}
/** The same of two tables that have no pictures. */
export function sameFight(id, a, b, size) {
  const clip = (t, build) => ({ fps: t.fps, seed: t.seed, spec: { name: id, build, angle: 'ascii', actor: 'boss', size }, frames: t.frames });
  align(b.frames, a.frames.map((f) => f.view), size);
  try {
    checkPair(clip(a, 'before'), clip(b, 'after'));
    return null;
  } catch (e) {
    return differs(e, a.frames, b.frames);
  }
}

// ---------------------------------------------------------------- the run
/** Pictures a second: 60 for what is looked at closest, the takes in Highlights and the changes of shape, 30 for the rest. A take that
 *  was once recorded at 60 stays there (`was`: PREVIOUS's receipt), so a list that changes does not record PREVIOUS again. */
export const rateOf = (t, highlight, was = null) => (t.category === 'transform' || highlight || was?.fps === 60 ? 60 : 30);
/** Was that take staged by another film.js than the one (`film`: its digest) that would stage it now? */
export const outdated = (r, film) => !!r?.ok && r.film !== film;
/** The next of `jobs` that can start beside the `busy` ones: a NEW one waits for every PREVIOUS take it is paired with. */
export function nextJob(jobs, busy) {
  const due = new Set([...jobs, ...busy].filter((j) => j.side === 'previous').flatMap((j) => j.takes.map((t) => t.id)));
  const i = jobs.findIndex((j) => j.side === 'previous' || !j.takes.some((t) => due.has(t.id)));
  return i < 0 ? null : jobs.splice(i, 1)[0];
}
export function free(dir) {
  let at = path.resolve(dir);
  while (!fs.existsSync(at)) at = path.dirname(at);
  const s = fs.statfsSync(at);
  return (s.bavail * s.bsize) / 1e9;
}
const hms = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const KNOWN = {
  ...PICKING, new: 'text', query: 'switches', previous: 'text', 'previous-query': 'switches', build: 'sides', out: 'text', changes: 'text', place: 'place', fps: 'rate', quality: 'quality',
  jobs: 'count', port: 'port', cdp: 'port', 'min-free': 'gb', hold: 'text', force: 'flag', mind: 'flag', dry: 'flag', check: '?text', prove: '?proof', verbose: 'flag',
};
async function main() {
  const opt = options(process.argv.slice(2), KNOWN);
  const out = path.resolve(opt.out ?? path.join(REPO, '.moves/lab/review'));
  const build = {
    previous: { root: path.resolve(opt.previous ?? path.join(REPO, '..', 'boss-previous')), query: String(opt['previous-query'] ?? '') },
    new: { root: path.resolve(opt.new ?? REPO), query: String(opt.query ?? 'anatomy=a') },
  };
  const sides = SIDES.filter((s) => !opt.build || opt.build.split(',').includes(s));
  for (const s of sides) if (!fs.existsSync(path.join(build[s].root, 'src/main.js'))) throw slip(`no game in ${build[s].root} (--${s}=<checkout>)`);
  const settings = structuredClone(SETTINGS);
  if (opt.quality) [settings.quality.ascii, settings.quality.body] = opt.quality.split(',').map(Number);
  if (opt.mind) settings.mind = true;
  const cat = catalogue(inventory(build.new.root, opt.inventory && path.resolve(opt.inventory)));
  const takes = choose(cat.takes, opt), lost = unknown(cat.takes, opt);
  if (lost.length) console.log(`no take answers to ${lost.join(', ')}`);
  if (!takes.length) throw slip(lost.length ? 'nothing to record' : 'no take answers to all of that together');
  const changes = readChanges(foldersOf(opt.changes, REPO), cat.takes);
  // (the ones the list shows, not the hundreds an entry may name)
  const lit = new Set(share(listed(changes, cat.takes, 'highlights')).map((r) => r.t.id)), rates = new Map(), fps = (t) => {
    if (!rates.has(t.id)) rates.set(t.id, opt.fps ? Number(opt.fps) : rateOf(t, lit.has(t.id), receipt(out, t.id, 'previous')));
    return rates.get(t.id);
  };
  try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* as it is */ }
  // (the training room: one floor with its metres marked under every boss, nothing between him and the camera, half the size)
  const queryOf = (t, s) => [(opt.place ?? (t.arena ? 'arena' : 'lab')) === 'lab' ? 'stage=lab' : '', build[s].query].filter(Boolean).join('&');
  if (opt.prove) return prove(takes, sides, build, settings, opt, queryOf);
  if (opt.check) return check(takes, sides, build, settings, opt, queryOf);

  const code = {}, files = {}, rev = {}, film = sha(fs.readFileSync(path.join(REPO, 'scripts/bosses/film.js'), 'utf8').replace(/\r\n/g, '\n')).slice(0, 16);
  for (const s of SIDES) if (sides.includes(s) || fs.existsSync(build[s].root)) rev[s] = revision(build[s].root);
  const keyOf = (t, s, word = (code[s + t.level] ??= digest(build[s].root, t.level, (files[s] ??= sources(build[s].root))))) => {
    const own = setUp(t);
    return sha(JSON.stringify([STAGING, word, queryOf(t, s), sizesFor(settings, t.level), fps(t), t.kind, t.name, t.phase, ...(t.draw === undefined ? [] : ['draw ' + t.draw]), ...(t.tail ? ['tail ' + t.tail] : []), ...(t.cut ? ['cut'] : []), ...(own ? [own] : [])])).slice(0, 16);
  };
  /** A page of the build as it is now, and the word for what it holds: somebody may be at work on it while this records. */
  const open = async (rec, s, level, query) => {
    for (let n = 0; n < 3; n++) {
      const word = digest(build[s].root, level);
      await rec.open(build[s].root, level, query);
      rec.word = word;
      if (digest(build[s].root, level) === word) return;
    }
    rec.word = null; // (it changed under every try: taken, and taken again the next time)
  };
  const order = BOSSES.map((b) => b.level), redo = new Set();
  let restaged = 0;
  const wanted = (s) => takes.filter((t) => {
    const r = receipt(out, t.id, s);
    // (NEW is seen through PREVIOUS's cameras: it is taken again whenever PREVIOUS is)
    const still = !opt.force && r?.ok && r.key === keyOf(t, s) && present(out, t.id, s) && (s === 'previous' || (r.previous === receipt(out, t.id, 'previous')?.digest && !redo.has(t.id)));
    if (!still && s === 'previous') redo.add(t.id);
    if (still && outdated(r, film)) restaged++;
    return !still;
  });
  // PREVIOUS first (NEW is seen through its cameras), a boss at a time
  const sort = (list) => list.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level) || Number(!!a.arena) - Number(!!b.arena) || a.phase - b.phase || a.id.localeCompare(b.id));
  const jobs = [];
  for (const s of SIDES) if (sides.includes(s)) {
    const list = sort(wanted(s));
    const skipped = takes.length - list.length;
    console.log(`${s === 'new' ? 'NEW' : 'PREVIOUS'}: ${list.length} to record${skipped ? `, ${skipped} as they were` : ''} · ${path.basename(build[s].root)} ${rev[s]?.slice(0, 8) ?? ''}${build[s].query ? ' ?' + build[s].query : ''}`);
    // (a chunk is one page's worth, so two browsers can share a boss)
    let chunk = null;
    for (const t of list) {
      if (!chunk || chunk.level !== t.level || chunk.arena !== !!t.arena || chunk.takes.length >= 40) jobs.push((chunk = { side: s, level: t.level, takes: [], arena: !!t.arena }));
      chunk.takes.push(t);
    }
  }
  if (restaged) console.log(`${restaged} of those that stay were staged by another scripts/bosses/film.js. One that no longer matches its other half is taken again in both versions; to have the rest as it stages them now: --force`);
  for (const b of changes.bad) console.log('note: ' + b);
  if (opt.dry) {
    for (const j of jobs) console.log(`  ${j.side} ${j.level}: ${j.takes.map((t) => t.id).join(' ')}`);
    console.log(`  at 60 pictures a second: ${takes.filter((t) => fps(t) === 60).map((t) => t.id).join(' ') || 'none'}`);
    return;
  }
  const min = Number(opt['min-free'] ?? 30), had = free(out);
  if (had < min) throw slip(`only ${had.toFixed(0)} GB free on the disk, ${min} wanted (--min-free)`);
  fs.mkdirSync(out, { recursive: true });

  const t0 = Date.now(), n = Math.max(1, Number(opt.jobs ?? 1));
  let done = 0, bytes = 0, stop = null, all = jobs.reduce((n, j) => n + j.takes.length, 0);
  const bad = new Map(), busy = [], made = [];
  process.on('SIGINT', () => {
    if (stop) process.exit(130);
    stop = 'stopped by hand';
    console.log('stops after the take that is running (again: at once)');
  });
  /** The PC is wanted for something else (a game): it waits between two takes for as long as that file is there. */
  const waits = async () => {
    if (!opt.hold || stop || !fs.existsSync(opt.hold)) return;
    console.log(`  waits for ${opt.hold} to go`);
    while (!stop && fs.existsSync(opt.hold)) await sleep(3000);
  };
  await Promise.all(Array.from({ length: n }, async (_, w) => {
    const hand = new Hand({ port: Number(opt.port ?? 5411) + w * 2, cdp: Number(opt.cdp ?? 9711) + w, settings });
    try {
      while (!stop) {
        const j = nextJob(jobs, busy);
        if (!j) {
          if (!jobs.length) break;
          await sleep(500);
          continue;
        }
        busy.push(j);
        const stale = [];
        for (const t of j.takes) {
          await waits();
          if (stop) break;
          if (free(out) < min) { stop = `the disk is down to ${free(out).toFixed(0)} GB`; break; }
          const b = build[j.side], started = Date.now(), query = queryOf(t, j.side);
          const row = { id: t.id, side: j.side, key: null, query, revision: rev[j.side], film, fps: fps(t) };
          const once = async (rec) => {
            if (!rec.serves(b.root, j.level, query)) await open(rec, j.side, j.level, query);
            row.key = rec.word && keyOf(t, j.side, rec.word);
            const views = j.side === 'new' && receipt(out, t.id, 'previous')?.ok ? viewsOf(out, t.id) : null;
            if (j.side === 'new' && !views) throw Error('PREVIOUS was not recorded');
            const r = await rec.take(t, { every: 60 / fps(t), views });
            // (from here on the old clips go: a run that ends among them has to find no receipt that speaks for them)
            fs.rmSync(receiptAt(out, t.id, j.side), { force: true });
            const k = rec.keep(out, t, j.side, { query: Object.fromEntries(new URLSearchParams(query)), revision: rev[j.side], views });
            const pair = j.side === 'new' ? pairOf(out, t.id, k.clips) : null;
            return { r, k, pair: pair && k.camera?.off >= HAIR ? `${pair} (the game's camera is ${k.camera.off} pixels off)` : pair };
          };
          try {
            let x = await hand.take(once);
            // (not the same fight: once more on a page nothing has run in, both of them)
            if (x.pair) {
              const first = x.pair;
              hand.rec.at = null;
              x = await hand.take(once);
              if (!x.pair) row.note = 'matched on a fresh page: ' + first;
            }
            const ids = ANGLES.map((a) => readClip(out, clipId(t.id, a, j.side)).digest).join('');
            Object.assign(row, { ok: !x.pair, pair: x.pair, digest: sha(ids).slice(0, 16), frames: x.r.frames, bytes: x.k.bytes, ms: Date.now() - started, took: x.r.took });
            if (j.side === 'new') {
              const after = x.k.clips.ascii;
              if (x.k.camera?.moved) row.camera = x.k.camera; // (written as PREVIOUS's when it is less than HAIR)
              Object.assign(row, { previous: receipt(out, t.id, 'previous')?.digest, apart: apart(readClip(out, clipId(t.id, 'ascii', 'previous')), after), blows: blows(after) });
            }
            bytes += x.k.bytes;
            if (x.pair) bad.set(`${t.id} ${j.side}`, x.pair);
            else bad.delete(`${t.id} ${j.side}`);
          } catch (e) {
            const why = String(e.message ?? e).split('\n')[0].slice(0, 300);
            if (opt.verbose) console.error(e.stack ?? e);
            if (e.hopeless) { stop = why; break; }
            Object.assign(row, { ok: false, error: why });
            bad.set(`${t.id} ${j.side}`, why);
          }
          putReceipt(out, t.id, j.side, row);
          if (row.ok) made.push([t, row]);
          else if (j.side === 'new' && sides.includes('previous') && outdated(receipt(out, t.id, 'previous'), film)) stale.push(t);
          done++;
          const s = (Date.now() - t0) / 1000;
          console.log(`${String(done).padStart(4)}/${all} ${j.side === 'new' ? 'NEW ' : 'PREV'} ${t.id} · ${row.ok ? `${row.frames} pictures, ${(row.bytes / 1e6).toFixed(1)} MB, ${(row.ms / 1000).toFixed(1)} s` : row.error ?? 'NOT MATCHED ' + row.pair} · ${hms(((all - done) * s) / done)} left`);
        }
        busy.splice(busy.indexOf(j), 1);
        // (no match, and PREVIOUS is from before a change of the staging: both again by the one there is now)
        if (stale.length && !stop) {
          console.log(`  PREVIOUS was staged by another scripts/bosses/film.js, both again: ${stale.map((t) => t.id).join(' ')}`);
          for (const s of SIDES) jobs.push({ ...j, side: s, takes: [...stale] });
          all += stale.length * 2;
        }
      }
    } finally {
      await hand.stop();
    }
  }));
  const s = (Date.now() - t0) / 1000;
  console.log(`${done} of ${all} recorded in ${hms(s)} (${(s / Math.max(1, done)).toFixed(1)} s each), ${(bytes / 1e9).toFixed(2)} GB, ${bad.size} failed${stop ? ' · ' + stop : ''}`);
  for (const [b, why] of bad) console.log(`  ${b}: ${why}`);
  for (const seen of [code, files]) for (const k in seen) delete seen[k];
  const old = made.filter(([t, r]) => r.key !== keyOf(t, r.side)).length;
  if (old) console.log(`${old} of them are from before an edit of the code made meanwhile: the same command takes them again`);
  if (bad.size || stop) process.exitCode = 1;
}

/** Play every take, no pictures: what the game refuses, how many pictures the library is, and with both builds which takes are not
 *  the same fight in the two. */
async function check(takes, sides, build, settings, opt, queryOf) {
  let n = 0, bad = 0, apart = 0;
  const t0 = Date.now(), rows = [], hand = new Hand({ port: Number(opt.port ?? 5411), cdp: Number(opt.cdp ?? 9711), settings });
  try {
    // (a boss at a time, those in his arena last: a page is one boss in one place)
    for (const level of new Set(takes.map((t) => t.level))) {
      const mine = takes.filter((t) => t.level === level).sort((a, b) => Number(!!a.arena) - Number(!!b.arena)), was = new Map();
      for (const side of sides) for (const t of mine) {
        const b = build[side], query = queryOf(t, side);
        try {
          const { r, table } = await hand.take(async (rec) => {
            if (!rec.serves(b.root, t.level, query)) await rec.open(b.root, t.level, query);
            return { r: await rec.take(t, { every: 2, pictures: false }), table: rec.table() };
          });
          const { stage } = table;
          n += r.frames;
          const pair = side === 'new' && was.has(t.id) ? sameFight(t.id, was.get(t.id), table, settings.ascii) : null;
          if (side === 'previous' && sides.includes('new')) was.set(t.id, table);
          else was.delete(t.id);
          rows.push({ id: t.id, side, frames: r.frames, unseen: stage.unseen, phase: stage.phase, ...(pair ? { pair } : null) });
          if (pair) {
            apart++;
            console.log(`${t.id}: ${pair}`);
          }
        } catch (e) {
          if (e.hopeless) throw e;
          bad++;
          const why = String(e.message ?? e).split('\n')[0].slice(0, 200);
          rows.push({ id: t.id, side, why });
          console.log(`${side} ${t.id}: ${why}`);
        }
      }
    }
  } finally {
    await hand.stop();
  }
  if (typeof opt.check === 'string') fs.writeFileSync(opt.check, JSON.stringify(rows, null, 1) + '\n');
  console.log(`${rows.length} takes, ${bad} refused or broken${sides.length > 1 ? `, ${apart} not the same fight in both` : ''}, ${n} pictures at 30 a second, ${hms((Date.now() - t0) / 1000)}`);
  if (bad || apart) process.exitCode = 1;
}

/** Does what was played before a take show in it? Each take alone, then all of them in one page, then each again in it. */
async function prove(takes, sides, build, settings, opt, queryOf) {
  const rec = await new Recorder({ port: Number(opt.port ?? 5411), cdp: Number(opt.cdp ?? 9711), settings }).start(), pictures = opt.prove === 'pictures';
  let wrong = 0;
  try {
    // (a page is one boss in one room: those that need his arena are proven there)
    for (const side of sides) for (const page of new Set(takes.map((t) => t.level + ' ' + queryOf(t, side)))) {
      const mine = takes.filter((t) => t.level + ' ' + queryOf(t, side) === page), { level } = mine[0], b = build[side], word = digest(b.root, level);
      const table = async (t) => {
        await rec.take(t, { every: 2, pictures });
        const { frames, views, sizes } = rec.table(), seen = [];
        if (pictures) for (const a of ANGLES) if (isBody(a)) {
          const data = fs.readFileSync(path.join(rec.dir, `take-${a}.bin`));
          let at = 0;
          for (const n of sizes[a]) seen.push(sha(data.subarray(at, (at += n))));
        }
        return { said: JSON.stringify({ frames, views }), n: frames.length, seen };
      };
      const lone = new Map();
      for (const t of mine) {
        await rec.open(b.root, level, queryOf(t, side));
        lone.set(t, await table(t));
      }
      await rec.open(b.root, level, queryOf(mine[0], side));
      const say = (t, when, x) => {
        const one = lone.get(t), same = x.said === one.said, other = x.seen.filter((h, i) => h !== one.seen[i]).length;
        if (!same) wrong++;
        // (seen once, in Shen Hui's death after a take of phase 1: a few dots along an edge, the pose the same to the last digit)
        const seen = pictures ? `, ${other ? `${other} of ${x.seen.length} rendered views not the same bytes` : 'the rendered views too'}` : '';
        console.log(`${side} ${t.id} ${when}: ${same ? `the same table as alone (${x.n} pictures${seen})` : 'NOT the same: ' + (unlike(JSON.parse(one.said).frames, JSON.parse(x.said).frames) || 'only the cameras')}`);
      };
      for (const [i, t] of mine.entries()) say(t, i ? `after ${mine[i - 1].id}` : 'first', await table(t));
      for (const t of mine) say(t, 'again, after all of them', await table(t));
      if (digest(b.root, level) !== word) console.log(`(${side}'s code was edited while this ran: what is not the same may be that)`);
    }
  } finally {
    await rec.stop();
  }
  if (wrong) process.exitCode = 1;
}
/** The first things two tables disagree on, and by how much. */
export function unlike(a, b, most = 4) {
  if (a.length !== b.length) return `${a.length} and ${b.length} pictures`;
  const out = new Map();
  const walk = (x, y, at, i) => {
    if (typeof x === 'number' && typeof y === 'number') {
      if (x !== y) { const k = at.replace(/\[\d+\]/g, ''), was = out.get(k); if (!was || Math.abs(x - y) > was.by) out.set(k, { first: was?.first ?? i, by: Math.abs(x - y) }); }
    } else if (x && y && typeof x === 'object' && typeof y === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${at}${Array.isArray(x) ? `[${k}]` : '.' + k}`, i);
    else if (x !== y && !(x == null && y == null)) out.set(at, { first: out.get(at)?.first ?? i, by: `${x} / ${y}`.slice(0, 60) });
  };
  a.forEach((r, i) => walk(r, b[i], '', i));
  return [...out].sort((p, q) => p[1].first - q[1].first).slice(0, most).map(([k, v]) => `${k} from picture ${v.first} by ${typeof v.by === 'number' ? v.by.toPrecision(2) : v.by}`).join('; ') + (out.size > most ? ` and ${out.size - most} more` : '');
}

run(import.meta, main);
