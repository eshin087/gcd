// The dev server (scripts/serve.mjs) answers this PC only unless asked (`--lan`), and never hands out
// the private files a checkout can hold. Runs the real server on a free port: `node tests/servecheck.mjs .`
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || '.');
const SECRET = path.join(ROOT, '.env.servecheck'); // matched by .gitignore's `.env*`
// the owner's review notes (ADR-review-links) live in .review/ under the served tree: never handed out
const REVIEW_HOME = path.join(ROOT, '.review');
const REVIEW_PROBE = path.join(REVIEW_HOME, 'servecheck.json'); // (not verdict.json: an agent may be waiting on it)
const madeReviewHome = !fs.existsSync(REVIEW_HOME);
const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
};

const freePort = () =>
  new Promise((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

// the status a GET gets, or 'refused' when nothing listens on that address
const get = (host, port, urlPath) =>
  new Promise((resolve) => {
    const req = http.get({ host, port, path: urlPath, timeout: 3000 }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve('refused'));
  });

// the review verdicts the test posts land here, never in the checkout's own .review/ (an agent may be waiting on it)
const REVIEW_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-servecheck-review-'));

// the status a POST to /__review gets (ADR-review-links)
const post = (port, body, headers = {}) =>
  new Promise((resolve) => {
    const data = typeof body === 'string' ? body : JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, path: '/__review', method: 'POST', timeout: 3000,
      headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${port}`, Host: `localhost:${port}`, ...headers } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve('refused'));
    req.end(data);
  });

const start = async (args) => {
  const port = await freePort();
  const proc = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs'), ...args], {
    env: { ...process.env, PORT: String(port), LAN: '', GCD_REVIEW_DIR: REVIEW_DIR },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    if ((await get('127.0.0.1', port, '/index.html')) === 200) return { port, proc };
    await new Promise((r) => setTimeout(r, 50));
  }
  proc.kill();
  throw new Error(`the dev server did not start (${args.join(' ') || 'no arguments'})`);
};

// an address of this machine on a real network, as the phone would use (none on a machine with no network)
const outside = Object.values(os.networkInterfaces())
  .flat()
  .find((a) => a && a.family === 'IPv4' && !a.internal)?.address;

const PRIVATE = [
  '/.env.servecheck',
  '/.ENV.servecheck', // Windows opens it whatever the case
  '/.env.servecheck.', // ... and drops a trailing dot
  '/.env.servecheck::$DATA', // ... and reads a file's other stream
  '/%2eenv.servecheck',
  '/.git',
  '/.git/config',
  '/.git/HEAD',
  '/.vercel/project.json',
  '/.claude/settings.local.json',
  '/src/../.env.servecheck',
  '/..%2f..%2f.env.servecheck',
  '/.review/servecheck.json',
  '/.REVIEW/servecheck.json',
];
const PUBLIC = ['/', '/index.html', '/package.json', '/src/main.js', '/.gitignore', '/src/ui/whatsNew.gen.js']; // (the last: WHAT'S NEW from changes/, made by the server)

const procs = [];
try {
  fs.writeFileSync(SECRET, 'SERVECHECK=1\n');
  fs.mkdirSync(REVIEW_HOME, { recursive: true });
  fs.writeFileSync(REVIEW_PROBE, '{"note":"servecheck"}\n');

  const local = await start([]);
  procs.push(local.proc);
  for (const p of PUBLIC) check((await get('127.0.0.1', local.port, p)) === 200, `this PC: ${p} is served`);
  for (const p of PRIVATE) {
    const got = await get('127.0.0.1', local.port, p);
    check(got !== 200, `this PC: ${p} is refused (got ${got})`);
  }
  if (outside) check((await get(outside, local.port, '/index.html')) === 'refused', `without --lan nothing answers on ${outside}`);
  // a second server on the same port stops instead of sharing it
  const second = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs')], {
    env: { ...process.env, PORT: String(local.port), LAN: '' },
    stdio: 'ignore',
  });
  const code = await new Promise((resolve) => {
    const t = setTimeout(() => {
      second.kill();
      resolve('still running');
    }, 5000);
    second.on('exit', (c) => {
      clearTimeout(t);
      resolve(c);
    });
  });
  check(code === 1, `a second server on a taken port exits 1 (got ${code})`);

  // the review bar's endpoint: a verdict from the page is stored; another site, a bad verdict, a form post are not
  const P = local.port;
  check((await post(P, { verdict: 'approve', label: 'servecheck', note: 'ok' })) === 200, 'review: an approve from this page is stored');
  const rec = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(REVIEW_DIR, 'verdict.json'), 'utf8'));
    } catch {
      return null;
    }
  })();
  check(rec?.verdict === 'approve' && rec.label === 'servecheck' && Number.isFinite(rec.t), 'review: verdict.json holds it');
  check((await post(P, { verdict: 'approve' }, { Origin: 'https://evil.example' })) === 403, 'review: another site is refused');
  check((await post(P, { verdict: 'ship it' })) === 400, 'review: an unknown verdict is refused');
  check((await post(P, 'verdict=approve', { 'Content-Type': 'application/x-www-form-urlencoded' })) === 415, 'review: a form post is refused');
  check((await post(P, { verdict: 'changes', note: 'x'.repeat(9000) })) !== 200, 'review: a body over 8 KB is refused');
  check((await get('127.0.0.1', P, '/__review')) === 405, 'review: a GET is refused');

  const lan = await start(['--lan']);
  procs.push(lan.proc);
  check((await get('127.0.0.1', lan.port, '/index.html')) === 200, '--lan: this PC is still served');
  if (outside) {
    check((await get(outside, lan.port, '/index.html')) === 200, `--lan: ${outside} is served`);
    for (const p of PRIVATE) {
      const got = await get(outside, lan.port, p);
      check(got !== 200, `--lan: ${p} is refused on ${outside} (got ${got})`);
    }
  }
} finally {
  for (const p of procs) p.kill();
  fs.rmSync(SECRET, { force: true });
  fs.rmSync(REVIEW_PROBE, { force: true });
  if (madeReviewHome) fs.rmSync(REVIEW_HOME, { recursive: true, force: true });
  fs.rmSync(REVIEW_DIR, { recursive: true, force: true });
}

if (fails.length) {
  console.error(`servecheck: ${fails.length} failed`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`servecheck: ok (${outside ? `checked from ${outside} too` : 'no outside address on this machine: this PC only'})`);
