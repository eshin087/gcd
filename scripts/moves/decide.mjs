// The owner's decision page (`scripts/moves/decide.mjs`, the owner's rule 2026-12-02: ADR-review-pages).
//
// Turns comparison clips into ONE web page the owner can open on the PC or the phone: per decision a heading, a
// plain sentence on what to look at, the clip with a BLINKING YELLOW BOX and a label on the thing to watch (it
// fades out after a few seconds so the animation itself is clean), and the question to answer. The clips are
// re-encoded so every browser plays and seeks them (the dev server cannot: no range requests, `.mp4` sent as a
// download), and the page is served from its own small server that shows nothing but that folder.
//
//   node scripts/moves/decide.mjs grid <clip.mp4> [--at 2]      pick the box: a frame with a 100 px grid, labelled
//   node scripts/moves/decide.mjs <spec.json> [--port 5260] [--lan] [--no-serve]
//
// spec.json:
//   { "name": "joins-feet",                         // output folder .moves/decide/<name>/ (git-ignored)
//     "title": "Two things to decide",
//     "intro": "TOP half = today, BOTTOM half = with the switch. Left = game camera, right = close shot.",
//     "items": [ {
//        "video": ".moves/owner/joins-c-parry.mp4",   // a sheet.mjs compare.mp4, or any clip
//        "heading": "1. Joins: ...",                  // what this decision is, one line
//        "text": "Watch the sword arm after the parry ends. Top: ... Bottom: ...",   // what to look at, plain words
//        "decide": "Keep today's, or turn on joins=c?",                              // the question
//        "watch": { "box": [1085, 235, 270, 195],     // x, y, w, h in the clip's pixels, FIRST row (use `grid`)
//                   "label": "WATCH THE SWORD ARM",
//                   "rows": 2, "rowH": 540,           // stacked rows each get the box (sheet compare: 2 x 540)
//                   "seconds": 2.5 }                  // full strength this long, then a 0.5 s fade (default 2.5)
//     } ] }
//
// It prints the links (markdown, one per line) and keeps serving until stopped: run it in the background
// (`run_in_background`), hand the owner the link, stop it (TaskStop) once they have answered. Needs ffmpeg.
// With `--lan` the page also answers the home network (the phone); without, this PC only.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const has = (n) => args.includes(`--${n}`);
const die = (m) => { console.error(`decide: ${m}`); process.exit(1); };
const ff = (a, o = {}) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8', ...o });
const probe = (f) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', f], { encoding: 'utf8' });
  if (r.status !== 0) die(`ffprobe cannot read ${f}: ${r.stderr || r.error}`);
  const j = JSON.parse(r.stdout);
  return { w: j.streams[0].width, h: j.streams[0].height, dur: +j.format.duration };
};
const FONTS = ['C:/Windows/Fonts/arialbd.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'];
const font = FONTS.find((f) => fs.existsSync(f));
// ffmpeg filter escaping: the colon after a drive letter, and quotes / colons / backslashes in a text
const fpath = (p) => `'${p.replace(/\\/g, '/').replace(/:/g, '\\:')}'`;
const ftext = (s) => String(s).replace(/[\\':%]/g, ' ');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- grid: a frame with a labelled 100 px grid, to read the box's pixels off -------------------------------------
if (args[0] === 'grid') {
  const clip = args[1];
  if (!clip || !fs.existsSync(clip)) die('usage: decide.mjs grid <clip.mp4> [--at seconds]');
  const { w, h } = probe(clip);
  const out = path.resolve(flag('out', '.moves/decide/grid.png'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const f = font ? `fontfile=${fpath(font)}:` : '';
  const f2 = ['drawgrid=w=100:h=100:t=1:c=yellow@0.45'];
  for (let x = 0; x < w; x += 100) f2.push(`drawtext=${f}text='${x}':x=${x + 3}:y=3:fontsize=18:fontcolor=yellow:borderw=2:bordercolor=black`);
  for (let y = 100; y < h; y += 100) f2.push(`drawtext=${f}text='${y}':x=3:y=${y + 3}:fontsize=18:fontcolor=yellow:borderw=2:bordercolor=black`);
  const r = ff(['-ss', flag('at', '2'), '-i', clip, '-frames:v', '1', '-vf', f2.join(','), out]);
  if (r.status !== 0) die(r.stderr);
  console.log(`grid frame (${w}x${h}, lines every 100 px, numbers are pixels): ${out}`);
  process.exit(0);
}

// ---- build ------------------------------------------------------------------------------------------------------
const specFile = args.find((a) => a.endsWith('.json'));
if (!specFile || !fs.existsSync(specFile)) die('usage: decide.mjs <spec.json> [--port 5260] [--lan] [--no-serve]   |   decide.mjs grid <clip.mp4>');
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
if (!Array.isArray(spec.items) || !spec.items.length) die('the spec needs items[]');
const name = String(spec.name ?? 'review').replace(/[^\w-]+/g, '-');
const dir = path.resolve(flag('out', path.join('.moves', 'decide', name)));
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

spec.items.forEach((it, i) => {
  if (!it.video || !fs.existsSync(it.video)) die(`item ${i + 1}: video not found: ${it.video}`);
  const { h, w, dur } = probe(it.video);
  const out = path.join(dir, `clip-${i + 1}.mp4`);
  const wt = it.watch;
  let r;
  if (wt?.box) {
    const [x, y, bw, bh] = wt.box.map(Math.round);
    const rows = wt.rows ?? 1, rowH = wt.rowH ?? h;
    const secs = wt.seconds ?? 2.5;
    const f = font ? `fontfile=${fpath(font)}:` : '';
    const parts = [];
    for (let k = 0; k < rows; k++) {
      parts.push(`drawbox=x=${x}:y=${y + k * rowH}:w=${bw}:h=${bh}:color=yellow:t=5`);
      if (wt.label && font) parts.push(`drawtext=${f}text='${ftext(wt.label)}':x=${Math.max(4, x - 10)}:y=${Math.max(4, y + k * rowH - 34)}:fontsize=26:fontcolor=yellow:borderw=2:bordercolor=0x101018`);
    }
    // the layer is opaque black with the box drawn on it, the black keyed out, then faded away: the box cannot be
    // drawn straight onto a transparent layer (drawbox leaves the alpha at 0)
    const fl = `[1:v]${parts.join(',')},colorkey=0x000000:0.01:0,format=yuva420p,fade=t=out:st=${secs}:d=0.5:alpha=1[ov];[0:v][ov]overlay=format=auto,format=yuv420p[o]`;
    r = ff(['-i', it.video, '-f', 'lavfi', '-i', `color=c=black:s=${w}x${h}:r=60:d=${dur.toFixed(2)},format=rgba`, '-filter_complex', fl, '-map', '[o]', '-c:v', 'libx264', '-crf', '20', '-movflags', '+faststart', out]);
  } else {
    r = ff(['-i', it.video, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', '-an', out]);
  }
  if (r.status !== 0) die(`ffmpeg failed on item ${i + 1}: ${r.stderr}`);
});

const items = spec.items.map((it, i) => `
<section><h2>${esc(it.heading ?? `Clip ${i + 1}`)}</h2>
${it.text ? `<p>${esc(it.text)}</p>` : ''}
<video src="clip-${i + 1}.mp4" controls loop playsinline preload="metadata"></video>
${it.decide ? `<p class="d"><b>Decide:</b> ${esc(it.decide)}</p>` : ''}</section>`).join('\n');
fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.title ?? 'Decide')}</title>
<style>body{background:#0b0d12;color:#cfd6e4;font:16px system-ui;margin:auto;padding:14px;max-width:900px}
h1{font-size:21px}h2{font-size:18px;color:#fff;margin:30px 0 4px;border-top:1px solid #2a3245;padding-top:14px}
p{color:#aeb9cc;margin:4px 0 8px}p.d{color:#fff;background:#18202f;border-left:4px solid #ffd33d;padding:8px 10px}video{width:100%;background:#000;border-radius:6px}
.bar{display:flex;gap:8px;position:sticky;top:0;background:#0b0d12;padding:6px 0;z-index:2}
button{background:#1d2535;color:#cfd6e4;border:1px solid #3a4560;border-radius:6px;padding:6px 12px;font:inherit}</style>
<h1>${esc(spec.title ?? 'Decide')}</h1>
${spec.intro ? `<p>${esc(spec.intro)}</p>` : ''}
<p>The <span style="color:#ffd33d">blinking yellow box</span> shows where to look; it fades after a few seconds.</p>
<div class="bar"><button onclick="s(1)">1x</button><button onclick="s(.4)">0.4x slow</button><button onclick="document.querySelectorAll('video').forEach(v=>{v.currentTime=0;v.play()})">restart all</button></div>
${items}
<script>function s(r){document.querySelectorAll('video').forEach(v=>v.playbackRate=r)}</script>
`);
console.log(`decide: built ${spec.items.length} clip(s) + page in ${dir}`);
if (has('no-serve')) process.exit(0);

// ---- serve: only this folder, with range requests and the right types --------------------------------------------
const types = { '.mp4': 'video/mp4', '.html': 'text/html; charset=utf-8' };
const port = +flag('port', 5260);
const lan = has('lan');
http.createServer((q, r) => {
  let n = decodeURIComponent(q.url.split('?')[0]);
  if (n === '/') n = '/index.html';
  const f = path.join(dir, path.basename(n));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end('no'); }
  const size = fs.statSync(f).size, type = types[path.extname(f)] ?? 'application/octet-stream';
  const m = /bytes=(\d*)-(\d*)/.exec(q.headers.range ?? '');
  const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
  if (m) {
    const a = m[1] === '' ? Math.max(0, size - +m[2]) : +m[1];
    const b = m[1] === '' || m[2] === '' ? size - 1 : Math.min(+m[2], size - 1);
    r.writeHead(206, { ...base, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
    fs.createReadStream(f, { start: a, end: b }).pipe(r);
  } else {
    r.writeHead(200, { ...base, 'Content-Length': size });
    fs.createReadStream(f).pipe(r);
  }
}).on('error', (e) => die(e.code === 'EADDRINUSE' ? `port ${port} is taken: pass --port <other>` : e.message))
  .listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`decide: page for this PC: http://127.0.0.1:${port}/`);
    if (lan) {
      for (const [nm, list] of Object.entries(os.networkInterfaces())) {
        if (/^(vEthernet|VMware|VirtualBox)/i.test(nm)) continue;
        for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`decide: for the owner (phone too, home network, ${nm}): [${spec.title ?? 'Decide'}](http://${a.address}:${port}/)`);
      }
    } else console.log('decide: this PC only; add --lan for the phone');
    console.log('decide: serving until stopped; stop it once the owner has answered');
  });
