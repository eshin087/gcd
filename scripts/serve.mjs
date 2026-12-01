// Zero-dependency static server for development: `npm run dev`
//
// It answers THIS PC only (127.0.0.1 and ::1). `--lan` (`npm run dev -- --lan`, or LAN=1) also answers
// the home network, for the owner's phone, and prints the links to open there. On every address it
// refuses the private files a checkout can hold (PRIVATE below). tests/servecheck.mjs holds it to that.
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import { WHATS_NEW_PATH, whatsNewModule } from './history.mjs';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const realRoot = fs.realpathSync.native(root);
const port = Number(process.env.PORT) || 5173;
const lan = process.argv.includes('--lan') || process.env.LAN === '1';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.map': 'application/json',
  '.mp3': 'audio/mpeg',
};

// Never served, whatever the address: secrets and the repository's own data. A name is matched per
// path part, without its case and without the trailing dots and spaces Windows drops when it opens a file.
const PRIVATE = [/^\.env/, /^\.git$/, /^\.vercel$/, /^\.npmrc$/, /^settings\.local\.json$/, /^\.review$/]; // (.review: the owner's review notes, ADR-review-links)
const isPrivate = (p) =>
  p.split(/[\\/]+/).some((part) => {
    const name = part.toLowerCase().replace(/[. ]+$/, '');
    return PRIVATE.some((re) => re.test(name));
  });

// The owner's verdict on a review link (ADR-review-links; src/dev/reviewBar.js): `POST /__review` with
// `{ verdict: 'approve' | 'changes', note, label, show, level, url }` from a page of THIS server (same
// origin, JSON only), at most 8 KB. Written to `.review/verdict.json` (the latest, with `at` / `t`) and
// appended to `.review/log.jsonl`; `node scripts/review-wait.mjs` waits on it. Nothing else is written.
const REVIEW_PATH = '/__review';
const REVIEW_DIR = process.env.GCD_REVIEW_DIR || path.join(root, '.review'); // (the test points it elsewhere)
const review = (req, res, deny) => {
  if (req.method !== 'POST') return deny(405);
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}`) return deny(403);
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return deny(415);
  let body = '';
  let over = false;
  req.setEncoding('utf8');
  req.on('data', (c) => {
    body += c;
    if (body.length > 8192) {
      over = true;
      req.destroy();
    }
  });
  req.on('end', () => {
    if (over) return;
    let v;
    try {
      v = JSON.parse(body);
    } catch {
      return deny(400);
    }
    if (!v || (v.verdict !== 'approve' && v.verdict !== 'changes')) return deny(400);
    const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : null);
    const t = Date.now();
    const rec = { verdict: v.verdict, note: str(v.note, 2000) ?? '', label: str(v.label, 200) ?? '', show: str(v.show, 200), level: str(v.level, 60), url: str(v.url, 2000), at: new Date(t).toISOString(), t };
    try {
      fs.mkdirSync(REVIEW_DIR, { recursive: true });
      fs.writeFileSync(path.join(REVIEW_DIR, 'verdict.json'), `${JSON.stringify(rec, null, 2)}\n`);
      fs.appendFileSync(path.join(REVIEW_DIR, 'log.jsonl'), `${JSON.stringify(rec)}\n`);
    } catch (e) {
      console.error(`review: ${e.message}`);
      return deny(500);
    }
    console.log(`review: ${rec.verdict.toUpperCase()} ${rec.label}${rec.note ? ` · "${rec.note}"` : ''}`);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, t }));
  });
};

const handler = (req, res) => {
  const deny = (code) => {
    res.writeHead(code);
    res.end(code === 404 ? 'not found' : '');
  };
  let p;
  try {
    p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return deny(400);
  }
  if (p === REVIEW_PATH) return review(req, res, deny);
  // a ':' is no part of a file's name here: on Windows it reaches a file's other streams (`x::$DATA`)
  if (p.includes('\0') || p.includes(':') || isPrivate(p)) return deny(404);
  // the WHAT'S NEW entries from changes/ (scripts/history.mjs; ADR-history-fragments): made on each
  // request, never written to disk; on a malformed fragment the game lists the others
  if (p === WHATS_NEW_PATH) {
    let js;
    try {
      js = whatsNewModule(root);
    } catch (e) {
      console.error(`whatsNew.gen.js: ${e.message}`);
      js = 'export const ENTRIES = [];\n';
    }
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(js);
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (file !== root && !file.startsWith(root + path.sep)) return deny(403);
  // the name the disk really has (a link followed, a Windows short name spelled out), checked again
  fs.realpath.native(file, (err, real) => {
    if (err) return deny(404);
    const rel = path.relative(realRoot, real);
    if (isPrivate(rel.startsWith('..') || path.isAbsolute(rel) ? real : rel)) return deny(404);
    fs.readFile(real, (err2, data) => {
      if (err2) return deny(404);
      res.writeHead(200, {
        'Content-Type': types[path.extname(real)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    });
  });
};

const taken = () => {
  console.error(`gcd dev server: port ${port} is taken (another checkout's server?). Pick another: PORT=${port + 1}`);
  process.exit(1);
};

const listen = (host) =>
  new Promise((resolve) => {
    const server = http.createServer(handler);
    server.on('error', (e) => {
      if (e.code === 'EADDRINUSE') return taken();
      // a PC without IPv6 has no ::1 to listen on: 127.0.0.1 alone is enough
      if (host === '::1') return resolve(false);
      throw e;
    });
    server.listen(port, host, () => resolve(true));
  });

// Windows lets one server listen on 127.0.0.1 while another holds every address on the same port, and
// the browser then reaches one of the two. So ask first whether anything answers here.
const answers = () =>
  new Promise((resolve) => {
    const s = net.connect({ port, host: '127.0.0.1' });
    s.setTimeout(400, () => {
      s.destroy();
      resolve(false);
    });
    s.on('connect', () => {
      s.destroy();
      resolve(true);
    });
    s.on('error', () => resolve(false));
  });

if (await answers()) taken();
if (lan) {
  await listen(undefined);
} else {
  await listen('127.0.0.1');
  await listen('::1');
}
console.log(`gcd dev server: http://localhost:${port}`);
if (lan) {
  // the PC's addresses on real networks (not a virtual machine's or WSL's adapter)
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (/^(vEthernet|VMware|VirtualBox)/i.test(name)) continue;
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  on the home network (${name}): http://${a.address}:${port}`);
    }
  }
} else {
  console.log('  this PC only. For the phone on the home network: --lan');
}
