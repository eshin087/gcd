// The move sheet (scripts/moves/README.md): one move of the hero or of a boss turned into pictures to judge
// it by. Starts its own static server for the checkout, a headless GPU browser (Chrome / Edge, as
// scripts/perf.mjs), loads the level with Math.random seeded and the game's own loop held, stages the
// move from a fixed start and steps it with __tick at 1/60 s, three page loads per move:
//   pass 1  the data (joints, phases, events per frame) → the plan (window, key frames, strip, crop)
//   pass 2  the same run again: the film strip tiles, the clip frames, the contact frame, the paths' camera
//   pass 3  the same run again: the three key poses from four sides (the world hidden, game time held)
// then lays out sheet-1.png / sheet-2.png, encodes clip.mp4 (ffmpeg) and writes data.json.
//
//   node scripts/moves/sheet.mjs --list [--actor <hero | level>]
//   node scripts/moves/sheet.mjs --actor hero --move light1 [--out <dir>] [--base <other checkout>]
//   node scripts/moves/sheet.mjs --actor ash --move <move> ...
// Options: --level <id> (the hero's level, default ash) · --dist <m> · --with <boss move> (the hero's
// parry) · --size 1920x1080 · --seed n · --query a=b&c=d (extra URL parameters) · --no-sides · --no-clip
// · --angles right,front,back,left,head,hands,close,body,feet,armsL,armsR | none (feet: both boots close, the eye just above the floor; body: head to feet as close as fits, from ahead and to his right; head: close on the snout, from ahead and to its right; hands: very
//   close on both hands, close: the whole of him close, both from ahead and to his right; armsL / armsR: close on a wyrm's chest and
//   forelegs from ahead and to its left / right; the move's moving clips from other sides, one more run each; default right,front,back;
//   not with --no-sides / --no-clip) · --keep-frames · --port n (5191) · --cdp n (9391)
// · --base-query a=b (the --base film's own URL parameters; with --base . one checkout films a switch off against on)
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import url from 'node:url';
import { HERO_ALIAS } from './moves.js';

const TOOL = path.dirname(url.fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOL, '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ arguments
export function parseArgs(argv) {
  const o = { flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) o.flags.add(k);
    else { o[k] = v; i++; }
  }
  return o;
}

// ------------------------------------------------------------------ the browser
const BROWSERS = [
  process.env.MOVES_BROWSER, process.env.PERF_BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].filter(Boolean);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };

/** A static server for one checkout (as scripts/serve.mjs), plus the tool's own routes:
 *  GET /__moves/<file> from scripts/moves of THIS checkout (so --base needs nothing in the other one),
 *  GET /__moves/out/<path> and POST /__moves/save?f=<path> inside the output root. */
function serve(root, port, outRoot) {
  const nm = fs.existsSync(path.join(root, 'node_modules', 'three')) ? null : path.join(ROOT, 'node_modules');
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(u.pathname);
    if (req.method === 'POST' && p === '/__moves/save') {
      const f = path.normalize(path.join(outRoot, u.searchParams.get('f') ?? 'x.bin'));
      if (!f.startsWith(outRoot)) { res.writeHead(403); return res.end(); }
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, Buffer.concat(chunks));
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('ok');
      });
      return;
    }
    let base = root;
    if (p.startsWith('/__moves/out/')) { base = outRoot; p = p.slice('/__moves/out'.length); }
    else if (p.startsWith('/__moves/')) { base = TOOL; p = p.slice('/__moves'.length); }
    else if (nm && p.startsWith('/node_modules/')) { base = nm; p = p.slice('/node_modules'.length); }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(base, p));
    if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

/** Seeded Math.random and the game's frame loop held from the first script on: the boot's own
 *  animation frames run (the loader steps on them), the game's loop never does once __game exists. */
const PRELUDE = (seed) => `(() => {
  let s = ${seed >>> 0};
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { if (window.__game) return; cb(t); });
})();`;

/** Nobody listens on `port`: a browser that is still closing holds its own for a while after the tool that ran it is done (half a minute on
 *  a busy PC), and one started meanwhile never opens it. Waits up to `ms` for that; false: it is still taken. */
async function portFree(port, ms = 60000) {
  let said = false;
  for (const t = Date.now(), end = t + ms; ; await sleep(300)) {
    const ok = await new Promise((r) => {
      const s = net.createServer();
      s.once('error', () => r(false));
      s.listen(port, '127.0.0.1', () => s.close(() => r(true)));
    });
    if (ok || Date.now() > end) return ok;
    if (!said && Date.now() > t + 5000) said = !console.error(`port ${port} is taken: waiting for the browser on it to go`);
  }
}
/** Remove a browser's profile. It holds its files as long as its port: what cannot go yet is left to a helper that tries for two minutes. */
function clear(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    const again = "let n = 0; (function go() { try { require('fs').rmSync(process.argv[1], { recursive: true, force: true }); } catch { if (++n < 60) setTimeout(go, 2000); } })()";
    spawn(process.execPath, ['-e', again, dir], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
}

export class Rig {
  constructor(o = {}) {
    this.port = Number(o.port ?? 5191);
    this.cdpPort = Number(o.cdp ?? 9391);
    this.outRoot = path.resolve(o.outRoot ?? path.join(ROOT, '.moves'));
    this.size = o.size ?? [1920, 1080];
    this.seed = Number(o.seed ?? 1234);
    this.procs = [];
    this.servers = [];
    this.profile = null;
    this.id = 0;
    this.pending = new Map();
    this.roots = new Map(); // checkout root → port
  }

  async start() {
    if (!fs.existsSync(path.join(ROOT, 'node_modules', 'three'))) throw new Error(`no node_modules in ${ROOT}: run npm install first`);
    const browser = BROWSERS.find((p) => fs.existsSync(p));
    if (!browser) throw new Error('no Chrome or Edge found; set MOVES_BROWSER to its path');
    fs.mkdirSync(this.outRoot, { recursive: true });
    if (!(await portFree(this.cdpPort))) throw new Error(`port ${this.cdpPort} is taken: another browser is still on it`);
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-moves-'));
    const [w, h] = this.size;
    const b = spawn(browser, [
      '--headless=new', '--enable-gpu', '--ignore-gpu-blocklist', `--remote-debugging-port=${this.cdpPort}`, `--user-data-dir=${this.profile}`,
      '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-features=msImplicitSignin,Translate', '--mute-audio',
      '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--autoplay-policy=no-user-gesture-required', 'about:blank',
    ], { stdio: 'ignore' });
    this.procs.push(b);
    let tab = null;
    // (up to 45 s: on a PC that is busy with something else a browser takes its time)
    for (let i = 0; i < 225 && !tab; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${this.cdpPort}/json`)).json();
        tab = list.find((t) => t.type === 'page');
      } catch { /* not up yet */ }
      if (!tab) await sleep(200);
    }
    if (!tab) throw new Error(`the browser did not open its debugging port ${this.cdpPort} (is another one on it?)`);
    this.ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r, j) => { this.ws.onopen = r; this.ws.onerror = j; });
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { this.pending.get(d.id)(d); this.pending.delete(d.id); }
      if (d.method === 'Runtime.exceptionThrown') this.lastError = d.params?.exceptionDetails?.exception?.description ?? d.params?.exceptionDetails?.text;
      if (d.method === 'Inspector.targetCrashed') this.lost('the page crashed');
    };
    this.ws.onclose = () => this.lost('the browser is gone');
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: PRELUDE(this.seed) });
    await this.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    return this;
  }

  /** Nothing answers any more: whoever waits is told, and whoever asks from now on. */
  lost(why) {
    this.gone ??= why;
    for (const r of this.pending.values()) r({ error: { message: this.gone } });
    this.pending.clear();
  }

  send(method, params = {}) {
    if (this.gone) return Promise.resolve({ error: { message: this.gone } });
    return new Promise((r) => {
      const i = ++this.id;
      this.pending.set(i, r);
      this.ws.send(JSON.stringify({ id: i, method, params }));
    });
  }

  async eval(expression, timeout = 300000) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout });
    const e = res.result?.exceptionDetails;
    if (e) throw new Error(e.exception?.description ?? e.text ?? 'page exception');
    if (res.error) throw new Error(res.error.message);
    return res.result?.result?.value;
  }

  /** The server for a checkout (started once per root). */
  async portFor(root) {
    root = path.resolve(root);
    if (this.roots.has(root)) return this.roots.get(root);
    const port = this.port + this.roots.size;
    this.servers.push(await serve(root, port, this.outRoot));
    this.roots.set(root, port);
    return port;
  }

  /** Load a level fresh (seeded, held) and import the tool's page module. */
  async load(root, level, query = '') {
    const port = await this.portFor(root);
    const q = new URLSearchParams(query);
    if (level && level !== 'cinderwood') q.set('level', level);
    q.set('autoq', '0');
    q.set('fpscap', '0');
    this.lastError = null;
    await this.send('Page.navigate', { url: `http://127.0.0.1:${port}/?${q}` });
    let ok = false;
    for (let i = 0; i < 200 && !ok; i++) {
      await sleep(150);
      try { ok = await this.eval("!!(window.__game && window.__game.flow && window.__game.pipeline && typeof window.__tick === 'function')", 5000); } catch { /* navigating */ }
      if (this.gone) throw new Error(this.gone);
    }
    if (!ok) throw new Error(`the game did not start on ${level}${this.lastError ? `: ${this.lastError.split('\n')[0]}` : ''}`);
    await this.eval(`(async () => { window.__M = await import('/__moves/page.js?v=${Date.now()}'); return true; })()`);
    return this.eval(`window.__M.prepare(${JSON.stringify({ size: this.size })})`);
  }

  async stop() {
    try { await Promise.race([this.send('Browser.close'), sleep(3000)]); } catch { /* gone */ } // (one that is gone before it answers never does)
    try { this.ws?.close(); } catch { /* gone */ }
    for (const p of this.procs) try { p.kill(); } catch { /* gone */ }
    for (const s of this.servers) try { s.close(); } catch { /* gone */ }
    await sleep(300);
    if (this.profile) clear(this.profile);
  }
}

// ------------------------------------------------------------------ the plan
const HUMAN = ['head', 'chest', 'pelvis', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'ankleL', 'ankleR', 'guard', 'tip'];

/** Gameplay-world position (the upright body, root + facing): from the actor-frame position. */
const gw = (f, k) => {
  const j = f.j[k];
  if (!j) return null;
  const [x, y, z] = j.a, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  return [f.root[0] + x * c + z * s, f.root[1] + y, f.root[2] - x * s + z * c];
};
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unwrap = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Per frame speeds (m/s, deg/s, central differences) and the largest jump of any joint. */
function speeds(frames, names) {
  const n = frames.length, out = frames.map(() => ({}));
  const at = (i, k) => gw(frames[Math.max(0, Math.min(n - 1, i))], k);
  for (let i = 0; i < n; i++) {
    for (const k of names) {
      const a = at(i - 1, k), b = at(i + 1, k);
      out[i][k] = a && b ? (dist3(a, b) * 60) / (i === 0 || i === n - 1 ? 1 : 2) : null;
    }
    // the same in his own frame (a limb's speed with the root's travel taken out: a dash does not make a foot the striker)
    out[i].rel = {};
    for (const k of names) {
      const a = frames[Math.max(0, i - 1)].j[k]?.a, b = frames[Math.min(n - 1, i + 1)].j[k]?.a;
      out[i].rel[k] = a && b ? (dist3(a, b) * 60) / (i === 0 || i === n - 1 ? 1 : 2) : null;
    }
    const f0 = frames[Math.max(0, i - 1)], f1 = frames[Math.min(n - 1, i + 1)], span = (Math.min(n - 1, i + 1) - Math.max(0, i - 1)) / 60 || 1 / 60;
    out[i].hipsTurn = Math.abs(unwrap(f1.hipsYaw - f0.hipsYaw)) * (180 / Math.PI) / span;
    out[i].chestTurn = Math.abs(unwrap(f1.chestYaw - f0.chestYaw)) * (180 / Math.PI) / span;
    // the jolt: the largest second difference of a joint in the actor's own frame (m / frame²) — a pop
    let jolt = 0, by = null;
    if (i > 0 && i < n - 1) {
      for (const k of names) {
        if (k === 'tip' || k === 'guard' || k === 'snout' || k === 'jaw') continue; // (the body's joints: a blade's tip is fast by design)
        const a = frames[i - 1].j[k]?.a, b = frames[i].j[k]?.a, c = frames[i + 1].j[k]?.a;
        if (!a || !b || !c) continue;
        const v = Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1], a[2] - 2 * b[2] + c[2]);
        if (v > jolt) { jolt = v; by = k; }
      }
    }
    out[i].jolt = jolt;
    // the game clock this frame (a hit-stop runs it at a few per cent): speeds per game second, for the key frames
    const dg = i > 0 ? frames[i].gt - frames[i - 1].gt : 1 / 60;
    out[i].frozen = dg < 0.5 / 60;
    out[i].joltBy = by;
  }
  // a spike: a jolt well over its neighbours' (a one-frame jump: a pop or a snap from stillness), not a
  // sustained hard acceleration (the middle of a fast cut)
  for (let i = 0; i < n; i++) {
    const nb = [i - 3, i - 2, i + 2, i + 3].filter((k) => k >= 0 && k < n).map((k) => out[k].jolt);
    out[i].spike = out[i].jolt > 0.04 && out[i].jolt > 2 * Math.max(0, ...nb);
  }
  return out;
}

/** From pass 1: the window the sheet shows, its key frames, the strip's frames, the crop. */
export function makePlan(run, mv) {
  const F = run.frames;
  const names = Object.keys(F[0].j).filter((k) => F[0].j[k]);
  const sp = speeds(F, names);
  // the window: from 0.1 s before the move (or the focused hit) to the end of the run
  let i0 = Math.max(0, run.pre - 6), i1 = F.length - 1;
  if (mv.focus) {
    const a = F.findIndex((f) => (f.tag ?? 0) >= mv.focus.from);
    if (a >= 0) i0 = Math.max(0, a - 6);
  }
  const win = [];
  for (let i = i0; i <= i1; i++) win.push(i);
  // the effector: the blade's tip, or (bare hands, the wyrm) the fastest of the fists, feet and snout in his
  // own frame round the first impact (over the window when there is none: a step in a dash is not the blow)
  let eff = run.effector;
  if (!eff || !names.includes(eff)) {
    // at the first impact, the limb that reaches furthest forward (a jab is out and still when it lands);
    // with no impact, the fastest over the window
    const hit = win.find((i) => F[i].phase === 'impact' || F[i].phase === 'active');
    const cand = ['tip', 'wristR', 'wristL', 'ankleR', 'ankleL', 'snout'].filter((k) => names.includes(k));
    if (names.includes('snout')) eff = 'snout';
    else if (hit != null) eff = cand.sort((a, b) => (F[hit].j[b]?.a[2] ?? -9) - (F[hit].j[a]?.a[2] ?? -9))[0];
    else eff = cand.sort((a, b) => Math.max(...win.map((i) => sp[i].rel[b] ?? 0)) - Math.max(...win.map((i) => sp[i].rel[a] ?? 0)))[0];
  }
  // (the key frames follow the effector in his own frame; a motion's peak the pelvis in the world)
  const sv = (i, k = eff) => sp[i]?.rel?.[k] ?? 0;
  const argmax = (list, f) => list.reduce((m, i) => (f(i) > f(m) ? i : m), list[0]);
  const argmin = (list, f) => list.reduce((m, i) => (f(i) < f(m) ? i : m), list[0]);
  // contact: the first impact frame of the move (the boss's beat, the hero's cut, an answered parry),
  // else the effector's (or the pelvis's) fastest frame
  let contact = -1, kind = 'attack';
  const focusHit = (f) => !mv.focus || (f.tag ?? 0) === mv.focus.to;
  const active = win.filter((i) => focusHit(F[i]) && (F[i].phase === 'active' || F[i].phase === 'impact'));
  const parryAt = win.find((i) => F[i].ev?.includes('player:parry') || F[i].ev?.includes('player:block'));
  const wyrmHit = win.filter((i) => /strike|bite|slam|hit|active|swipe|lunge|snap|impact|lash|sweep/i.test(F[i].phase ?? ''));
  if (parryAt !== undefined && /parry/i.test(run.move)) contact = parryAt;
  else if (active.length) contact = run.subject === 'hero' ? argmax(active, (i) => sv(i)) : active[0];
  else if (run.kind === 'wyrm' && wyrmHit.length) contact = wyrmHit[0];
  else {
    kind = 'motion';
    const moving = win.filter((i) => i > run.pre);
    contact = /idle/.test(run.move) || mv.middle || !moving.length ? win[Math.floor(win.length / 2)] : argmax(moving, (i) => sp[i].pelvis ?? 0);
  }
  // anticipation: the stillest frame of the effector in the second half of the way from the move's (or the
  // focused hit's) start to contact: the coil, the cocked hold of a tell
  const s0 = mv.focus ? F.findIndex((f) => (f.tag ?? 0) >= mv.focus.to) : run.pre;
  const from = Math.max(s0, contact - 60, Math.round(s0 + 0.5 * (contact - s0)));
  const before = win.filter((i) => i < contact && i >= from);
  const antic = kind === 'attack' ? (before.length ? argmin(before, (i) => sv(i)) : Math.max(win[0], contact - 1)) : Math.min(run.pre, contact - 1);
  // the end of the follow-through: after the fastest frame from contact on, the first frame under 20 % of it
  const after = win.filter((i) => i >= contact);
  const pk = argmax(after.slice(0, 30), (i) => sv(i));
  // (a hit-stop's frames are still on the game clock, not slow: they never end the follow-through)
  let follow = sv(pk) > 0.5 ? after.find((i) => i > pk && !sp[i].frozen && sv(i) < 0.2 * sv(pk)) : after[Math.min(after.length - 1, 12)];
  if (follow === undefined || kind !== 'attack') follow = kind === 'attack' ? after[after.length - 1] : win[win.length - 1 - Math.min(6, win.length - 1)];
  const keys = { antic, contact, follow };
  // the strip: 14 frames evenly over the window, the key frames snapped in
  const N = Math.min(14, win.length);
  let strip = Array.from({ length: N }, (_, k) => win[Math.round((k * (win.length - 1)) / Math.max(1, N - 1))]);
  for (const kf of Object.values(keys)) {
    if (strip.includes(kf)) continue;
    const near = argmin(strip.map((_, k) => k), (k) => (Object.values(keys).includes(strip[k]) ? 1e9 : Math.abs(strip[k] - kf)));
    strip[near] = kf;
  }
  strip = [...new Set(strip)].sort((a, b) => a - b);
  // the crop: a fixed square in the world, round the middle of everything tracked over the window
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const i of win) for (const k of names) {
    const j = F[i].j[k];
    if (j) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], j.w[a]); hi[a] = Math.max(hi[a], j.w[a]); }
  }
  const anchor = lo.map((v, a) => +((v + hi[a]) / 2).toFixed(3));
  const half = Math.max(...lo.map((v, a) => (hi[a] - v) / 2));
  const metres = Math.min(run.kind === 'wyrm' ? 40 : 12, Math.max(run.kind === 'wyrm' ? 14 : 2.6, half * 2 * 1.12));
  // (a motion has no blow: its key frames are its start, its fastest frame and its end)
  const keyNames = kind === 'motion' ? { antic: 'START', contact: 'PEAK', follow: 'END' } : { antic: 'ANTICIPATION', contact: 'CONTACT', follow: 'FOLLOW-THROUGH END' };
  return { win: [i0, i1], keys, strip, anchor, metres, eff, speeds: sp, kind, names, keyNames };
}

// ------------------------------------------------------------------ one move
/** Capture one move into outDir (relative to the rig's output root). Returns its summary. */
export async function captureMove(rig, o) {
  const { root = ROOT, level, subject, out, query = '', sides = true, clip = true, dist, withMove, follow, angles = [] } = o;
  let move = o.move;
  const outDir = path.join(rig.outRoot, out);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const t0 = Date.now();
  const log = (s) => process.stdout.write(s);
  log(`moves: ${subject === 'hero' ? 'hero' : level} ${move} → ${outDir}\n  pass 1 (data) ...`);
  await rig.load(root, level, query);
  const meta = await rig.eval('window.__M.info()');
  if (subject === 'hero') move = meta.heroAlias?.[move] ?? move;
  if (!(subject === 'hero' ? meta.hero : meta.moves).includes(move)) throw new Error(`'${move}' is not a move of ${subject === 'hero' ? 'the hero' : meta.boss} on ${meta.level}; --list shows them`);
  const spec = { subject, move, dist: dist != null ? Number(dist) : undefined, with: withMove };
  const mvMeta = await rig.eval(`import('/__moves/moves.js').then((m) => { const d = ${JSON.stringify(subject)} === 'hero' ? m.heroMoves()[${JSON.stringify(move)}] : m.bossMoves(window.__game.dragon)[${JSON.stringify(move)}]; return { what: d.what, focus: d.focus ?? null, middle: !!d.middle }; })`);
  const r1 = await rig.eval(`window.__M.take(${JSON.stringify(spec)})`);
  if (!r1.started) throw new Error(`the move did not start (${move}: busy, refused, or no blow to parry)`);
  r1.move = move;
  r1.subject = subject;
  const plan = makePlan(r1, mvMeta);
  log(` ${r1.frames.length} frames, window ${(plan.win[1] - plan.win[0] + 1)} frames\n  pass 2 (strip, clip, contact) ...`);
  const P2 = { out, anchor: plan.anchor, crop: { metres: plan.metres }, strip: plan.strip, full: plan.keys.contact, keys: plan.keys, clip, clipFrom: plan.win[0], clipTo: plan.win[1], sides: false, follow: follow ? Number(follow) : 0 };
  await rig.load(root, level, query);
  const r2 = await rig.eval(`window.__M.take(${JSON.stringify(spec)}, ${JSON.stringify(P2)})`);
  const pathCam = await rig.eval('window.__movesPathCam ?? null');
  // the four sides: one more run per key frame, stopped there (the camera going round touches nothing
  // the run reads, but a run stopped at its key frame cannot carry anything on to the next one)
  const r3 = [];
  if (sides) {
    log(' done\n  pass 3 (four sides) ');
    const at = [...new Set(Object.values(plan.keys))].sort((a, b) => a - b);
    for (const k of at) {
      await rig.load(root, level, query);
      r3.push(await rig.eval(`window.__M.take(${JSON.stringify(spec)}, ${JSON.stringify({ ...P2, strip: [], full: -1, clip: false, sides: true, stopAt: k })})`));
      log('.');
    }
  }
  // the angle clips: the same run once more per angle, the camera at a fixed bearing round him (a clip's frames, 540 x 540)
  const angleOk = [];
  if (clip && sides) {
    for (const ang of angles) {
      log(` done
  angle ${ang} `);
      await rig.load(root, level, query);
      await rig.eval(`window.__M.take(${JSON.stringify(spec)}, ${JSON.stringify({ ...P2, strip: [], full: -1, clip: false, sides: false, angle: ang, stopAt: plan.win[1] })})`);
      if (encodeClip(outDir, plan.win, o.keepFrames, `frames-${ang}`, `clip-${ang}.mp4`)) angleOk.push(ang);
    }
  }
  const det = determinism(r1, r2, r3, plan);
  log(` done\n  layout ...`);
  const commit = gitHead(root).slice(0, 48);
  const summary = {
    actor: subject === 'hero' ? 'hero' : meta.level, boss: meta.boss, level: meta.level, move, what: mvMeta.what, commit, root: path.resolve(root),
    kind: r1.kind, blade: r1.blade, effector: plan.eff, keyKind: plan.kind, keyNames: plan.keyNames, window: plan.win, keys: plan.keys, strip: plan.strip, size: rig.size, seed: rig.seed,
    determinism: det, beats: r1.beats, query,
  };
  summary.cropM = `${plan.metres.toFixed(1)} m across`;
  const layout = layoutData(r1, plan, pathCam, summary);
  layout.out = out.split(path.sep).join('/');
  layout.pathCam = pathCam;
  await rig.eval(`import('/__moves/compose.js?v=${Date.now()}').then((m) => m.compose(${JSON.stringify(layout)}))`);
  writeData(outDir, r1, plan, summary);
  let clipOk = null;
  if (clip) {
    log(' done\n  clip ...');
    clipOk = encodeClip(outDir, plan.win, o.keepFrames);
  }
  log(` ${clipOk === false ? 'ffmpeg missing: frames kept in frames/' : 'done'} (${((Date.now() - t0) / 1000).toFixed(0)} s)\n`);
  if (!o.keepParts) fs.rmSync(path.join(outDir, 'parts'), { recursive: true, force: true });
  return { ...summary, outDir, clip: clipOk ? path.join(outDir, 'clip.mp4') : null, angles: angleOk };
}

/** The same run three times on fresh pages: the largest joint gap between them (actor frame, m). */
function determinism(r1, r2, r3, plan) {
  const cmp = (a, b) => {
    if (!b) return null;
    let m = 0;
    const n = Math.min(a.frames.length, b.frames.length);
    for (let i = plan.win[0]; i <= Math.min(plan.win[1], n - 1); i++) {
      for (const k of plan.names) {
        const x = a.frames[i].j[k]?.w, y = b.frames[i].j[k]?.w;
        if (x && y) m = Math.max(m, dist3(x, y));
      }
    }
    return { maxGap: +m.toFixed(5), frames: [a.frames.length, b.frames.length] };
  };
  // (each side run is compared up to its own stop: the key frame its pictures are of)
  const p3 = r3.map((r) => cmp(r1, r)).filter(Boolean);
  return { pass2: cmp(r1, r2), pass3: p3.length ? { maxGap: Math.max(...p3.map((p) => p.maxGap)), runs: p3.length } : null };
}

function gitHead(root) {
  const r = spawnSync('git', ['-C', root, 'log', '-1', '--format=%h %s'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim().slice(0, 90) : 'unknown';
}

/** What compose.js needs: the window's frames (phases, speeds), the paths projected, the labels. */
function layoutData(run, plan, pathCam, summary) {
  const F = run.frames, sp = plan.speeds;
  const rows = [];
  for (let i = plan.win[0]; i <= plan.win[1]; i++) {
    const f = F[i], s = sp[i];
    rows.push({ i, t: f.t, phase: f.phase, tag: f.tag ?? null, beat: f.beat ?? null, tell: f.tell ?? null, ev: f.ev, hips: s.hipsTurn, chest: s.chestTurn, hand: s[run.hand] ?? null, free: s[run.free] ?? null, eff: s[plan.eff] ?? null, pelvis: s.pelvis ?? null, jolt: s.jolt, joltBy: s.joltBy, spike: s.spike, frozen: s.frozen });
  }
  const paths = {};
  const track = { tip: plan.eff, hand: run.hand, free: run.free, pelvis: 'pelvis' };
  if (pathCam) {
    for (const [name, k] of Object.entries(track)) {
      if (!plan.names.includes(k)) continue;
      paths[name] = { joint: k, pts: rows.map((r) => projectPath(pathCam, F[r.i].j[k]?.w)) };
    }
  }
  return { summary, rows, paths, out: summary.outRel ?? null, dir: plan.dir, keys: plan.keys, strip: plan.strip, win: plan.win, eff: plan.eff, effName: { tip: run.blade === 'fist' ? 'right fist' : 'blade tip', wristR: 'right hand', wristL: 'left hand', ankleR: 'right foot', ankleL: 'left foot', snout: 'snout' }[plan.eff] ?? plan.eff, blade: run.blade, hand: run.hand, free: run.free, beats: run.beats, pre: run.pre, kind: run.kind };
}

function projectPath(P, w) {
  if (!w) return null;
  const m = P.m;
  const x = m[0] * w[0] + m[4] * w[1] + m[8] * w[2] + m[12];
  const y = m[1] * w[0] + m[5] * w[1] + m[9] * w[2] + m[13];
  const ww = m[3] * w[0] + m[7] * w[1] + m[11] * w[2] + m[15];
  if (!(ww > 0)) return null;
  const sx = ((x / ww) * 0.5 + 0.5) * P.w, sy = (1 - ((y / ww) * 0.5 + 0.5)) * P.h;
  return [+((sx - P.ox) * P.k).toFixed(1), +((sy - P.oy) * P.k).toFixed(1)];
}

/** data.json: every frame of the run (the window marked), README.md → "data.json". */
function writeData(outDir, run, plan, summary) {
  const frames = run.frames.map((f) => ({
    i: f.i, t: f.t, gameTime: f.gt, phase: f.phase, state: f.state, tag: f.tag ?? null, beat: f.beat ?? null, tell: f.tell ?? null,
    events: f.ev, root: f.root, yaw: f.yaw, hipsYaw: f.hipsYaw, chestYaw: f.chestYaw,
    joints: Object.fromEntries(Object.entries(f.j).map(([k, v]) => [k, v ? { world: v.w, actor: v.a } : null])),
    inWindow: f.i >= plan.win[0] && f.i <= plan.win[1],
  }));
  const data = { schema: 'gcd-move-sheet/1', ...summary, fps: 60, preRoll: run.pre, joints: plan.names, frames };
  fs.writeFileSync(path.join(outDir, 'data.json'), JSON.stringify(data) + '\n');
}

/** clip.mp4: the window's frames (the full frame beside the close crop) at 60 fps, played three times. */
function encodeClip(outDir, win, keep, sub = 'frames', name = 'clip.mp4') {
  const fdir = path.join(outDir, sub);
  const n = win[1] - win[0] + 1;
  const ff = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (ff.status !== 0) return false;
  const args = ['-y', '-loglevel', 'error', '-framerate', '60', '-start_number', String(win[0]), '-i', path.join(fdir, '%04d.jpg'),
    '-vf', `loop=loop=2:size=${n}:start=0,pad=ceil(iw/2)*2:ceil(ih/2)*2`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(outDir, name)];
  const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stderr); return false; }
  if (!keep) fs.rmSync(fdir, { recursive: true, force: true });
  return true;
}

// ------------------------------------------------------------------ before / after
/** --base: the same move from another checkout, laid beside this one (compare.png, compare.mp4). */
async function compare(rig, outDir, here, base) {
  const rel = path.relative(rig.outRoot, outDir).split(path.sep).join('/');
  await rig.load(ROOT, here.level === 'cinderwood' ? null : here.level);
  await rig.eval(`import('/__moves/compose.js?v=${Date.now()}').then((m) => m.compare(${JSON.stringify({ dir: rel, here: { commit: here.commit, root: here.root }, base: { commit: base.commit, root: base.root }, move: here.move, actor: here.actor })}))`);
  if (here.clip && base.clip) {
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base.clip, '-i', here.clip, '-filter_complex', '[0:v][1:v]vstack=inputs=2', '-c:v', 'libx264', '-crf', '25', '-pix_fmt', 'yuv420p', path.join(outDir, 'compare.mp4')]);
  }
  // the angle clips, today over new, the same way (compare-<angle>.mp4: scripts/moves/decide.mjs shows them)
  for (const ang of here.angles ?? []) {
    if (!base.angles?.includes(ang)) continue;
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(base.outDir, `clip-${ang}.mp4`), '-i', path.join(here.outDir, `clip-${ang}.mp4`), '-filter_complex', '[0:v][1:v]vstack=inputs=2', '-c:v', 'libx264', '-crf', '25', '-pix_fmt', 'yuv420p', path.join(outDir, `compare-${ang}.mp4`)]);
  }
}

// ------------------------------------------------------------------ --list
async function list(rig, actor, query) {
  const { LEVEL_IDS } = await levelIds();
  const levels = actor && actor !== 'hero' ? [resolveLevel(actor, LEVEL_IDS)] : actor === 'hero' ? ['ash'] : LEVEL_IDS;
  const out = {};
  for (const lv of levels) {
    await rig.load(ROOT, lv === 'cinderwood' ? null : lv, query);
    const i = await rig.eval('window.__M.info()');
    out[lv] = i;
    if (!actor || actor === 'hero') {
      if (!out.hero) {
        out.hero = { moves: i.hero };
        console.log(`hero (any level; --level ${lv} by default):\n  ${i.hero.join(' ')}\n  (also: ${Object.entries(i.heroAlias ?? {}).map(([a, k]) => `${a} = ${k}`).join(', ')})\n`);
      }
    }
    if (actor !== 'hero') {
      console.log(`${lv}  ${i.boss} (${i.kind}):\n  ${i.moves.join(' ')}\n`);
    }
  }
  return out;
}

async function levelIds() {
  // the level registry without the game: its ids and aliases read from the files
  const dir = path.join(ROOT, 'src', 'levels');
  const ids = [], alias = {};
  for (const f of fs.readdirSync(dir)) {
    if (f === 'index.js') continue;
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    const id = /\bid:\s*'([a-z0-9]+)'/.exec(s)?.[1];
    if (!id) continue;
    ids.push(id);
    const al = /aliases:\s*\[([^\]]*)\]/.exec(s)?.[1];
    if (al) for (const a of al.matchAll(/'([^']+)'/g)) alias[a[1]] = id;
  }
  const order = ['cinderwood', 'ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry'];
  ids.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return { LEVEL_IDS: ids, ALIAS: alias };
}
function resolveLevel(a, ids, alias = {}) {
  const k = String(a).toLowerCase();
  if (ids.includes(k)) return k;
  if (alias[k]) return alias[k];
  throw new Error(`unknown actor '${a}': hero, or a level id (${ids.join(', ')})`);
}

// ------------------------------------------------------------------ the command
export async function withRig(o, fn) {
  const rig = new Rig(o);
  let done = false;
  const bye = async () => { if (!done) { done = true; await rig.stop(); } };
  const onSig = () => { bye().finally(() => process.exit(130)); };
  process.once('SIGINT', onSig);
  process.once('SIGTERM', onSig);
  try {
    await rig.start();
    return await fn(rig);
  } finally {
    await bye();
    process.off('SIGINT', onSig);
    process.off('SIGTERM', onSig);
  }
}

export async function resolveActor(actor, levelOpt) {
  const { LEVEL_IDS, ALIAS } = await levelIds();
  if (actor === 'hero') return { subject: 'hero', level: levelOpt ? resolveLevel(levelOpt, LEVEL_IDS, ALIAS) : 'ash' };
  return { subject: 'boss', level: resolveLevel(actor, LEVEL_IDS, ALIAS) };
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const size = a.size ? a.size.split('x').map(Number) : undefined;
  const common = { port: a.port, cdp: a.cdp, seed: a.seed, size, outRoot: a['out-root'] };
  if (a.flags.has('list')) {
    await withRig(common, (rig) => list(rig, a.actor, a.query ?? ''));
    return;
  }
  if (!a.actor || !a.move) {
    console.log('usage: node scripts/moves/sheet.mjs --actor <hero | level> --move <name> [--out <dir>] [--base <checkout>]\n       node scripts/moves/sheet.mjs --list [--actor <hero | level>]\n(scripts/moves/README.md)');
    process.exit(2);
  }
  const { subject, level } = await resolveActor(a.actor, a.level);
  const moves = a.move.split(',').map((m) => m.trim()).filter(Boolean).map((m) => (subject === 'hero' ? HERO_ALIAS[m] ?? m : m));
  if (a.out && moves.length > 1) throw new Error("--out names one move's folder; with several moves use --out-root");
  const outRoot = path.resolve(a.out ? path.dirname(path.resolve(a.out)) : a['out-root'] ?? path.join(ROOT, '.moves'));
  const opts = { level, subject, query: a.query ?? '', sides: !a.flags.has('no-sides'), clip: !a.flags.has('no-clip'), dist: a.dist, withMove: a.with, follow: a.follow, angles: a.angles === 'none' ? [] : String(a.angles ?? 'right,front,back').split(',').map((s) => s.trim()).filter(Boolean), keepFrames: a.flags.has('keep-frames'), keepParts: a.flags.has('keep-parts') };
  let failed = 0;
  await withRig({ ...common, outRoot }, async (rig) => {
    for (const move of moves) {
      const out = a.out ? path.basename(path.resolve(a.out)) : `${subject === 'hero' ? 'hero' : level}-${move.replace(/[^a-zA-Z0-9_-]+/g, '_')}${a.base ? '-compare' : ''}`;
      try {
        if (a.base) {
          const base = path.resolve(a.base);
          if (!fs.existsSync(path.join(base, 'index.html'))) throw new Error(`--base ${base}: no index.html there (not a checkout of the game?)`);
          const h = await captureMove(rig, { ...opts, move, out: `${out}/here` });
          // (--base-query: the base film's own URL parameters, so one checkout films a switch off against on)
          const b = await captureMove(rig, { ...opts, move, root: base, out: `${out}/base`, query: a['base-query'] ?? opts.query });
          await compare(rig, path.join(outRoot, out), h, b);
          console.log(`moves: before / after in ${path.join(outRoot, out)} (compare.png, compare-curves.png${h.clip && b.clip ? ', compare.mp4' : ''}; here/ and base/ hold each sheet)`);
          report(h);
          report(b);
        } else report(await captureMove(rig, { ...opts, move, out }));
      } catch (e) {
        failed++;
        console.error(`\nmoves: ${move}: ${e.message}`);
      }
    }
  });
  if (failed) process.exitCode = 1;
}

function report(s) {
  const det = s.determinism;
  const gap = (d) => (d ? `${(d.maxGap * 1000).toFixed(1)} mm` : '-');
  console.log(`  ${s.outDir}\n    sheet-1.png sheet-2.png${s.clip ? ' clip.mp4' : ''} data.json · contact at frame ${s.keys.contact} · repeat gap pass 2 ${gap(det.pass2)}, pass 3 ${gap(det.pass3)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`\nmoves: ${e.message}`);
    process.exitCode = 1;
  });
}
