// The owner's decision page (`scripts/moves/decide.mjs`, the owner's rule 2026-12-02: ADR-review-pages).
//
// Turns comparison films into ONE web page the owner can open on the PC or the phone. Per decision: a heading, a
// plain sentence on what to look at, the clip with a BLINKING YELLOW BOX and a label on the thing to watch (it fades
// after a few seconds so the animation itself is clean), the OTHER ANGLES (from his right, front and behind), and the
// question. Every clip is labelled TODAY (top) / NEW (bottom), plays at real speed and then at 0.4x, and is re-encoded
// so every browser plays and seeks it (the dev server cannot: no range requests, `.mp4` sent as a download). The page
// is served from its own small server that shows nothing but that folder.
//
// The PLAYER'S CAMERA IS NEVER LEFT OUT (the owner's rule: a close-up alone hid how the roll reads as he plays it):
// a decision is made from a `sheet.mjs --base` folder, whose compare.mp4 holds the game camera AND the close shot, and
// whose compare-<angle>.mp4 are the side angles. A bare clip is refused unless it says it has the player's view.
//
//   node scripts/moves/decide.mjs grid <clip.mp4> [--at 2]      pick the box: a frame with a 100 px grid, labelled
//   node scripts/moves/decide.mjs <spec.json> [--port 5260] [--lan] [--no-serve]
//
// spec.json:
//   { "name": "joins-feet",                         // output folder .moves/decide/<name>/ (git-ignored)
//     "title": "Two things to decide",
//     "intro": "optional one line",
//     "items": [ {
//        "compare": ".moves/hero-parry-compare",      // the folder `sheet.mjs --actor hero --move parry --base <checkout>` made
//        "labels": { "today": "TODAY", "new": "joins=c" },   // top / bottom row labels (default TODAY / NEW)
//        "heading": "1. Joins: ...",                  // what this decision is, one line
//        "text": "Watch the sword arm after the parry ends. Top: ... Bottom: ...",   // what to look at, plain words
//        "decide": "Keep today's, or turn on joins=c?",                              // the question
//        "watch": { "box": [1085, 235, 270, 195],     // x, y, w, h in compare.mp4's pixels, FIRST row (use `grid`)
//                   "label": "WATCH THE SWORD ARM",
//                   "seconds": 2.5 },                 // full strength this long, then a 0.5 s fade (default 2.5)
//        "angles": false,                             // only with a reason in "text": hides the other angles
//        "choices": ["Turn on joins=c", "Keep today's"],   // the answer buttons (default: the spec's, else Yes / No)
//        "finding": "what was measured, for Claude"   // optional, copied with the answer (default: "text")
//     } ],
//     "choices": ["Yes, fix it", "No, leave it"],     // optional: every decision's buttons
//     "questions": [ { "q": "How should it react?", "options": ["a (recommended)", "b"], "multi": false } ],
//     "brief": "Everything a fresh Claude session needs to carry on: the worktree, what was built, the tools, the
//               rules that apply.",                // goes first in the copied text (where + branch are added)
//     "next": "optional: what Claude does first" }
//   (a clip from elsewhere: "video": "x.mp4", "playerView": true, "rows": 2, "rowH": 540 instead of "compare")
//
// THE ANSWERS (the owner's rule, 2026-12-03): under every clip the owner taps a choice and may write a note; the
// questions sit at the bottom; one yellow button copies the brief, every decision with its note and source clip,
// and the answers, as one text to paste into any Claude chat. Write "brief" so that paste alone is enough.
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
const text = (t, x, y, size, color) => (font ? `drawtext=fontfile=${fpath(font)}:text='${ftext(t)}':x=${x}:y=${y}:fontsize=${size}:fontcolor=${color}:borderw=2:bordercolor=0x101018` : null);

// ---- grid: a frame with a labelled 100 px grid, to read the box's pixels off -------------------------------------
if (args[0] === 'grid') {
  const clip = args[1];
  if (!clip || !fs.existsSync(clip)) die('usage: decide.mjs grid <clip.mp4> [--at seconds]');
  const { w, h } = probe(clip);
  const out = path.resolve(flag('out', '.moves/decide/grid.png'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const f2 = ['drawgrid=w=100:h=100:t=1:c=yellow@0.45'];
  for (let x = 0; x < w; x += 100) f2.push(text(String(x), x + 3, 3, 18, 'yellow'));
  for (let y = 100; y < h; y += 100) f2.push(text(String(y), 3, y + 3, 18, 'yellow'));
  const r = ff(['-ss', flag('at', '2'), '-i', clip, '-frames:v', '1', '-vf', f2.filter(Boolean).join(','), out]);
  if (r.status !== 0) die(r.stderr);
  console.log(`grid frame (${w}x${h}, lines every 100 px, numbers are pixels): ${out}`);
  process.exit(0);
}

// ---- one clip: labels, real speed then 0.4x, the fading box ------------------------------------------------------
/** src → out. rows: stacked rows (today over new), each rowH px; labels {today, new}; watch: the box (optional). */
function makeClip(src, out, { rows, labels, watch }) {
  const { w, h, dur } = probe(src);
  const rowH = h / rows;
  const sz = Math.round(Math.min(34, Math.max(20, rowH / 16)));
  const lab = [];
  if (rows === 2) {
    lab.push(text(labels.today, 10, 34, sz, '0xffa63d')); // (below the clip's own time stamp)
    lab.push(text(labels.new, 10, Math.round(rowH) + 34, sz, '0x5bff7a'));
  }
  const pre = lab.filter(Boolean).join(',');
  const total = dur * 3.5; // the clip at real speed, then again at 0.4x (2.5 x as long)
  const stamp = (t) => text(t, w - Math.round(sz * 3.2), 8, sz, 'white');
  let fl = `[0:v]${pre ? pre + ',' : ''}split=2[a][b];[a]${[stamp('1x')].filter(Boolean).join(',') || 'null'}[a1];[b]setpts=2.5*PTS,fps=60,${[stamp('0.4x')].filter(Boolean).join(',') || 'null'}[b1];[a1][b1]concat=n=2:v=1:a=0[c]`;
  const inputs = ['-i', src];
  if (watch?.box) {
    const [x, y, bw, bh] = watch.box.map(Math.round);
    const secs = watch.seconds ?? 2.5;
    const parts = [];
    for (let k = 0; k < rows; k++) {
      parts.push(`drawbox=x=${x}:y=${Math.round(y + k * rowH)}:w=${bw}:h=${bh}:color=yellow:t=5`);
      if (watch.label) parts.push(text(watch.label, Math.max(4, x - 10), Math.max(4, Math.round(y + k * rowH) - 34), 26, 'yellow'));
    }
    // the layer is opaque black with the box drawn on it, the black keyed out, then faded away: the box cannot be
    // drawn straight onto a transparent layer (drawbox leaves the alpha at 0)
    inputs.push('-f', 'lavfi', '-i', `color=c=black:s=${w}x${h}:r=60:d=${total.toFixed(2)},format=rgba`);
    fl += `;[1:v]${parts.filter(Boolean).join(',')},colorkey=0x000000:0.01:0,format=yuva420p,fade=t=out:st=${secs}:d=0.5:alpha=1[ov];[c][ov]overlay=format=auto,format=yuv420p[o]`;
  } else fl += ';[c]format=yuv420p[o]';
  const r = ff([...inputs, '-filter_complex', fl, '-map', '[o]', '-c:v', 'libx264', '-crf', '21', '-movflags', '+faststart', '-an', out]);
  if (r.status !== 0) die(`ffmpeg failed on ${src}: ${r.stderr}`);
}

// ---- build ------------------------------------------------------------------------------------------------------
const specFile = args.find((a) => a.endsWith('.json'));
if (!specFile || !fs.existsSync(specFile)) die('usage: decide.mjs <spec.json> [--port 5260] [--lan] [--no-serve]   |   decide.mjs grid <clip.mp4>');
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
if (!Array.isArray(spec.items) || !spec.items.length) die('the spec needs items[]');
const name = String(spec.name ?? 'review').replace(/[^\w-]+/g, '-');
const dir = path.resolve(flag('out', path.join('.moves', 'decide', name)));
// (validate everything before the folder is touched or an encode starts)
const ANGLES = [['head', 'Close on the head'], ['right', 'From his right'], ['front', 'From the front'], ['back', 'From behind'], ['left', 'From his left']];
const plan = spec.items.map((it, i) => {
  const n = `item ${i + 1}`;
  let video, found = [], rows;
  if (it.compare) {
    video = path.join(it.compare, 'compare.mp4');
    if (!fs.existsSync(video)) die(`${n}: ${video} is missing: film it with  node scripts/moves/sheet.mjs --actor <a> --move <m> --base <unchanged checkout>`);
    found = ANGLES.filter(([a]) => fs.existsSync(path.join(it.compare, `compare-${a}.mp4`)));
    rows = 2;
  } else {
    video = it.video;
    if (!video || !fs.existsSync(video)) die(`${n}: needs "compare": "<sheet --base folder>" (or "video")`);
    if (it.playerView !== true) die(`${n}: this clip may be a close-up only. The owner always sees the PLAYER'S CAMERA too: use "compare" with a sheet.mjs --base folder (game camera + close shot + side angles), or set "playerView": true if the clip already shows the game camera.`);
    rows = it.rows ?? 2;
  }
  if (!it.heading || !it.decide) die(`${n}: needs "heading" and "decide" (one line each: what is being decided, and the question)`);
  if (it.angles !== false && found.length === 0 && it.compare) die(`${n}: no side angles in ${it.compare} (compare-right.mp4 ...): sheet.mjs makes them by default, but not with --no-sides / --no-clip / --angles none. Re-film, or set "angles": false and say why in "text".`);
  return { it, video, found, rows };
});
/** The answer buttons of a decision: its own "choices", else the spec's, else Yes / No. */
const choicesOf = (it) => (Array.isArray(it.choices) && it.choices.length ? it.choices : Array.isArray(spec.choices) && spec.choices.length ? spec.choices : ['Yes', 'No']);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

const sections = plan.map(({ it, video, found, rows }, i) => {
  const labels = { today: it.labels?.today ?? 'TODAY', new: it.labels?.new ?? 'NEW' };
  const main = `clip-${i + 1}.mp4`;
  makeClip(video, path.join(dir, main), { rows, labels, watch: it.watch });
  const extra = [];
  if (it.angles !== false) {
    for (const [a, title] of found) {
      const f = `clip-${i + 1}-${a}.mp4`;
      makeClip(path.join(it.compare, `compare-${a}.mp4`), path.join(dir, f), { rows: 2, labels, watch: null });
      extra.push(`<figure><video src="${f}" controls loop playsinline preload="metadata"></video><figcaption>${title}</figcaption></figure>`);
    }
  }
  return `
<section><h2>${esc(it.heading)}</h2>
${it.text ? `<p>${esc(it.text)}</p>` : ''}
<video src="${main}" controls loop playsinline preload="metadata"></video>
<p class="cap">${rows === 2 ? 'Top row = today, bottom row = new. ' : ''}Left: the player's camera, as he plays it. Right: a close-up. Real speed, then 0.4x.</p>
${extra.length ? `<h3>The same move from other sides</h3><div class="grid">${extra.join('')}</div>` : ''}
<p class="d"><b>Decide:</b> ${esc(it.decide)}</p>
<div class="ans" data-n="${i + 1}">${choicesOf(it).map((c, k) => `<button type="button" data-k="${k}">${esc(c)}</button>`).join('')}</div>
<textarea class="note" data-n="${i + 1}" placeholder="Note for Claude (optional): what exactly you see, what you want instead"></textarea></section>`;
}).join('\n');

// ---- the owner's answers (ADR-review-pages): a choice + a note per decision, the questions, and ONE button that
// copies everything a Claude session needs to carry on (the brief, each decision with its note, the answers). Kept
// in the browser (localStorage), so a reload loses nothing
const git =(a) => spawnSync('git', a, { encoding: 'utf8' }).stdout?.trim() ?? '';
const where = `WHERE: ${process.cwd()}${git(['rev-parse', '--abbrev-ref', 'HEAD']) ? ` (branch ${git(['rev-parse', '--abbrev-ref', 'HEAD'])})` : ''}. The page: node scripts/moves/decide.mjs ${path.relative(process.cwd(), path.resolve(specFile)).replace(/\\/g, '/')}.`;
const ITEMS = plan.map(({ it, video }, i) => ({ n: i + 1, heading: it.heading, decide: it.decide, finding: it.finding ?? it.text ?? '', src: path.relative(process.cwd(), path.resolve(it.compare ?? video)).replace(/\\/g, '/'), choices: choicesOf(it) }));
const QS = (spec.questions ?? []).map((q, i) => ({ k: `q${i}`, q: q.q, o: q.options ?? [], multi: !!q.multi }));
const BRIEF = [spec.brief ? String(spec.brief) : 'Carry on with the work these clips show, as the owner decided below.', where].join('\n\n');
const NEXT = spec.next ?? 'Restate in a few lines what you will do for each decision, then start. Ask the owner anything still unclear before building.';
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const answersUi = `
<section id="questions">${QS.length ? `<h2>Questions</h2>${QS.map((q) => `<div class="q" data-k="${q.k}"><b>${esc(q.q)}</b>${q.o.map((o, j) => `<label><input type="${q.multi ? 'checkbox' : 'radio'}" name="${q.k}" value="${j}"> ${esc(o)}</label>`).join('')}<textarea class="note" placeholder="Anything to add (optional)"></textarea></div>`).join('')}` : ''}</section>
<section><h2>Your answers, ready for Claude</h2>
<p>Answer each clip above${QS.length ? ' and the questions' : ''}, then press the yellow button: it copies everything a Claude session needs to carry on. Paste it into any chat. (If your phone blocks copying, open the text below, select all and copy.)</p>
<details id="bd"><summary>Show the text that will be copied</summary><textarea id="brief" readonly></textarea></details></section>
<div id="cbar"><button type="button" class="big" id="copy">Copy everything for Claude</button><span id="stat"></span></div>
<script>
const ITEMS=${json(ITEMS)},QS=${json(QS)},BRIEF=${json(BRIEF)},NEXT=${json(NEXT)},KEY=${json(`decide-${name}`)};
let S={a:{},q:{}};try{S=JSON.parse(localStorage.getItem(KEY))||S}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
function brief(){
  const L=[BRIEF,'',"## THE OWNER'S DECISIONS",''];
  for(const it of ITEMS){const a=S.a[it.n]||{},c=a.k!=null?it.choices[a.k]:'NOT ANSWERED';
    L.push(it.n+'. ['+c+'] '+it.heading+'  ('+it.src+')','   Question: '+it.decide);
    if(a.note)L.push('   Owner note: '+a.note);
    if(it.finding)L.push('   What the clip shows: '+it.finding);}
  if(QS.length){L.push('',"## THE OWNER'S ANSWERS",'');
    for(const q of QS){const a=S.q[q.k]||{},c=q.multi?(a.c||[]).join('; '):(a.c||'');
      L.push('- '+q.q,'  Answer: '+(c||'(not answered)')+(a.note?'\\n  Note: '+a.note:''));}}
  L.push('',NEXT);return L.join('\\n');}
const out=()=>{document.getElementById('brief').value=brief()};
function paint(){document.querySelectorAll('.ans').forEach(el=>{const k=(S.a[el.dataset.n]||{}).k;
  el.querySelectorAll('button').forEach(b=>b.classList.toggle('on',String(k)===b.dataset.k))});out();}
document.querySelectorAll('.ans').forEach(el=>{const n=el.dataset.n;
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>{const a=S.a[n]=S.a[n]||{};a.k=String(a.k)===b.dataset.k?null:+b.dataset.k;save();paint()})});
document.querySelectorAll('textarea.note[data-n]').forEach(t=>{const n=t.dataset.n;t.value=(S.a[n]||{}).note||'';
  t.oninput=()=>{(S.a[n]=S.a[n]||{}).note=t.value;save();out()}});
document.querySelectorAll('.q').forEach(d=>{const q=QS.find(x=>x.k===d.dataset.k),a=S.q[q.k]=S.q[q.k]||{},ins=[...d.querySelectorAll('input')];
  ins.forEach((inp,j)=>{inp.checked=q.multi?(a.c||[]).includes(q.o[j]):a.c===q.o[j];
    inp.onchange=()=>{a.c=q.multi?ins.filter(x=>x.checked).map(x=>q.o[+x.value]):q.o[j];save();out()}});
  const t=d.querySelector('textarea');t.value=a.note||'';t.oninput=()=>{a.note=t.value;save();out()}});
document.getElementById('copy').onclick=async()=>{const txt=brief(),box=document.getElementById('brief'),st=document.getElementById('stat');box.value=txt;let ok=false;
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(txt);ok=true}}catch(e){}
  if(!ok){try{document.getElementById('bd').open=true;box.removeAttribute('readonly');box.focus();box.select();box.setSelectionRange(0,txt.length);ok=document.execCommand('copy');box.setAttribute('readonly','')}catch(e){}}
  if(!ok)document.getElementById('bd').open=true;
  st.textContent=ok?'Copied. Paste it into Claude.':'Copying was blocked: the text is open above, select all and copy it.'};
paint();
</script>`;
fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.title ?? 'Decide')}</title>
<style>body{background:#0b0d12;color:#cfd6e4;font:16px system-ui;margin:auto;padding:14px;max-width:960px}
h1{font-size:21px}h2{font-size:18px;color:#fff;margin:30px 0 4px;border-top:1px solid #2a3245;padding-top:14px}h3{font-size:15px;color:#9fd0ff;margin:16px 0 6px}
p{color:#aeb9cc;margin:4px 0 8px}p.cap{font-size:13px;color:#8392ab}p.d{color:#fff;background:#18202f;border-left:4px solid #ffd33d;padding:8px 10px;margin-top:14px}video{width:100%;background:#000;border-radius:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}figure{margin:0}figcaption{font-size:13px;color:#8392ab;text-align:center;margin-top:2px}
.bar{display:flex;gap:8px;position:sticky;top:0;background:#0b0d12;padding:6px 0;z-index:2}
button{background:#1d2535;color:#cfd6e4;border:1px solid #3a4560;border-radius:6px;padding:6px 12px;font:inherit}
.ans{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 6px}.ans button.on{background:#ffd33d;color:#000;border-color:#ffd33d;font-weight:bold}
textarea{width:100%;box-sizing:border-box;background:#101622;color:#e6ecf7;border:1px solid #3a4560;border-radius:6px;padding:8px;font:16px system-ui}textarea.note{min-height:50px}
.q{background:#121a28;border:1px solid #2a3245;border-radius:8px;padding:10px 12px;margin:10px 0}.q label{display:block;padding:6px 0;color:#e6ecf7}.q input{margin-right:8px;transform:scale(1.3)}
#brief{height:260px;font:13px ui-monospace,Consolas,monospace}#cbar{position:sticky;bottom:0;background:#0b0d12;border-top:1px solid #2a3245;padding:8px 0;margin-top:20px;z-index:3}
#cbar .big{background:#ffd33d;color:#000;border-color:#ffd33d;font-weight:bold;padding:10px 16px}#stat{color:#ffd33d;margin-left:10px}</style>
<h1>${esc(spec.title ?? 'Decide')}</h1>
${spec.intro ? `<p>${esc(spec.intro)}</p>` : ''}
<p>The <span style="color:#ffd33d">blinking yellow box</span> shows where to look; it fades after a few seconds.</p>
<div class="bar"><button onclick="s(1)">1x</button><button onclick="s(.4)">0.4x slow</button><button onclick="document.querySelectorAll('video').forEach(v=>{v.currentTime=0;v.play()})">restart all</button></div>
${sections}
${answersUi}
<script>function s(r){document.querySelectorAll('video').forEach(v=>v.playbackRate=r)}</script>
`);
console.log(`decide: built ${spec.items.length} decision(s), ${fs.readdirSync(dir).filter((f) => f.endsWith('.mp4')).length} clips, in ${dir}`);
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
