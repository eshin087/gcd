// The owner's clip-rating page (scripts/moves/README.md → "The rating page"): films the moves below with
// sheet.mjs (each also gets its sheets and data.json in .moves/<actor>-<move>/), cuts each clip into the
// game-camera view and the close crop, and writes ONE self-contained page, .moves/rate/index.html, that
// works opened straight from disk: every clip loops at true speed, Good / Bad, reason chips, a note, and
// one Submit that saves ratings.json (download + a copyable block), keyed "<actor>/<move>".
//
//   node scripts/moves/rate.mjs              film what is missing, then write the page
//   node scripts/moves/rate.mjs --refilm     film every clip again
//   node scripts/moves/rate.mjs --page-only  only rewrite the page from what is filmed
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { spawnSync } from 'node:child_process';
import { withRig, captureMove, parseArgs, resolveActor } from './sheet.mjs';

const TOOL = path.dirname(url.fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOL, '..', '..');

// actor (hero or a level id), move, title, when it plays in the game
export const CLIPS = [
  ['hero', 'hit1_drawCut', 'Light attack, hit 1', 'The first cut when you tap light attack: the draw cut of the light combo.'],
  ['hero', 'hit2_flatBackhand', 'Light attack, hit 2', 'Tapping light again: the flat backhand, hit 2 of 5.'],
  ['hero', 'hit3_risingSlash', 'Light attack, hit 3', 'Hit 3: the rising slash with a small hop.'],
  ['hero', 'hit4_straightThrust', 'Light attack, hit 4', 'Hit 4: a straight thrust, level at the foe.'],
  ['hero', 'hit5_heavyCrush', 'The ending slash (hit 5)', 'Hit 5 ends the light combo: a two-handed falling cut, the ending slash.'],
  ['hero', 'join1to2', 'Join: hit 1 into hit 2', 'Keep tapping light: how hit 1 flows into hit 2 (the join between two moves).'],
  ['hero', 'dodge', 'Dodge roll', 'Dodge with a direction held: the roll (here up the screen, away from the camera).'],
  ['hero', 'guard', 'Guard up, hold, down', 'Holding block: the guard comes up, holds for a second, and drops when you let go.'],
  ['hero', 'parry', 'Parry', "Tapping block just before a boss's blow lands: the parry (here against Shen Hui's first blow)."],
  ['hero', 'run', 'Run and stop', 'Running, then letting go of the stick / keys: the run and the stop.'],
  ['hero', 'idle', 'Fight stance (idle)', 'Standing still in a boss fight: the fight stance and its small idle motion.'],
  ['ash', 'plumThrust', 'Shen Hui: Plum Thrust', 'Ashfall Courtyard. One of his opening moves: a lunging thrust with a normal (white) tell.'],
  ['ash', 'walk', 'Shen Hui: closing in', 'Ashfall Courtyard. Between attacks, when you are far away: he walks / runs in at you.'],
  ['starless', 'lunge', 'Varr Nihil: Starless Lunge', 'Obsidian Throne, form 1: a lunge with a normal tell.'],
  ['starless', 'react:stagger', 'Varr Nihil: staggered', 'Obsidian Throne: his stagger, after your heavy hits or when his guard gives.'],
  ['ring', 'snapJab', 'Tian Lei: Snap Jab', 'Skybreak Ring: a quick bare-handed jab with a normal tell.'],
  ['ring', 'circle', 'Tian Lei: circling', 'Skybreak Ring: between attacks, in reach, he circles you with his guard up.'],
  ['fox', 'foxBite', 'Wen Yao: Fox Bite', 'Foxfire Terrace, phase 1: a strike with a normal tell.'],
  ['fox', 'react:flinch', 'Wen Yao: flinch', 'Foxfire Terrace: his flinch when your cut lands.'],
  ['city', 'backhand', 'Halcyon: Backhand', 'Halcyon Plaza: a blue-tell blow (parry it).'],
  ['city', 'walk', 'Halcyon: closing in', 'Halcyon Plaza: between attacks, when you are far away, he closes in.'],
  ['cinderwood', 'bite', 'The Cinder Wyrm: Bite', 'Cinderwood Hollow: the jaws lunge at you, a blue tell.'],
];

const REASONS = ['stiff or robotic', 'no weight or power', 'hard to read', 'broken anatomy', 'pops at the join', 'fine'];
// the chips as tags in ratings.json (the names tests/integration/moveChecks.mjs accepts)
const TAGS = { 'stiff or robotic': 'stiff', 'no weight or power': 'no-weight', 'hard to read': 'hard-to-read', 'broken anatomy': 'broken-anatomy', 'pops at the join': 'pops', fine: 'fine' };
const idOf = (actor, move) => `${actor}-${move.replace(/[^a-zA-Z0-9_-]+/g, '_')}`;

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const outRoot = path.resolve(a['out-root'] ?? path.join(ROOT, '.moves'));
  const rateDir = path.join(outRoot, 'rate');
  const clipDir = path.join(rateDir, 'clips');
  fs.mkdirSync(clipDir, { recursive: true });
  const todo = a.flags.has('page-only') ? [] : CLIPS.filter(([actor, move]) => a.flags.has('refilm') || !fs.existsSync(path.join(outRoot, idOf(actor, move), 'clip.mp4')));
  if (todo.length) {
    await withRig({ outRoot, port: a.port, cdp: a.cdp }, async (rig) => {
      for (const [actor, move] of todo) {
        const { subject, level } = await resolveActor(actor);
        try {
          await captureMove(rig, { level, subject, move, out: idOf(actor, move), sides: !a.flags.has('no-sides'), clip: true });
        } catch (e) {
          console.error(`rate: ${actor} ${move}: ${e.message}`);
        }
      }
    });
  }
  const cards = [];
  for (const [actor, move, title, when] of CLIPS) {
    const id = idOf(actor, move);
    const dir = path.join(outRoot, id);
    const clip = path.join(dir, 'clip.mp4');
    if (!fs.existsSync(clip)) { console.error(`rate: no clip for ${actor} ${move}: left out of the page`); continue; }
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
    split(clip, clipDir, id);
    cards.push({ key: `${actor}/${move}`, id, actor, move, title, when, level: data.level, boss: data.boss, commit: data.commit, sheet: fs.existsSync(path.join(dir, 'sheet-1.png')) ? `../${id}/sheet-1.png` : null, secs: +((data.window[1] - data.window[0] + 1) / 60).toFixed(2) });
  }
  fs.writeFileSync(path.join(rateDir, 'index.html'), page(cards));
  console.log(`rate: ${cards.length} clips → ${path.join(rateDir, 'index.html')}`);
}

/** clip.mp4 (the full frame beside the close crop, three loops) → <id>-game.mp4 and <id>-close.mp4, one loop
 *  each (the page loops them). */
function split(clip, dir, id) {
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_frames', '-of', 'csv=p=0', clip], { encoding: 'utf8' });
  const [w, h, n] = probe.stdout.trim().split(',').map(Number);
  const one = Math.round(n / 3); // sheet.mjs plays the window three times
  const H = h, G = w - H; // the game view is the left part, the close crop the square on the right
  const run = (crop, out) => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', clip, '-vf', `crop=${crop},trim=end_frame=${one},setpts=PTS-STARTPTS`, '-r', '60', '-an', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(dir, out)]);
  run(`${G}:${H}:0:0`, `${id}-game.mp4`);
  run(`${H}:${H}:${G}:0`, `${id}-close.mp4`);
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function page(cards) {
  const made = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const commit = (cards[0]?.commit ?? '').split(' ')[0];
  const items = cards.map((c, n) => `
  <section class="card" data-key="${esc(c.key)}" id="c${n + 1}">
    <header><span class="n">${n + 1}</span><h2>${esc(c.title)}</h2><span class="who">${esc(c.actor === 'hero' ? 'gcd (the hero)' : c.boss ?? c.actor)}</span></header>
    <p class="when">${esc(c.when)}</p>
    <div class="vids">
      <figure class="game"><video src="clips/${c.id}-game.mp4" muted loop playsinline preload="metadata"></video><figcaption>game camera, true size</figcaption></figure>
      <figure class="close"><video src="clips/${c.id}-close.mp4" muted loop playsinline preload="metadata"></video><figcaption>close crop, same frames</figcaption></figure>
    </div>
    <div class="tools"><button type="button" class="speed" aria-pressed="false">½ speed</button><span class="meta">${c.secs} s loop · <code>${esc(c.key)}</code>${c.sheet ? ` · <a href="${c.sheet}" target="_blank">sheet</a>` : ''}</span></div>
    <div class="verdict" role="group" aria-label="verdict">
      <button type="button" class="v good" data-v="good">Good</button>
      <button type="button" class="v bad" data-v="bad">Bad</button>
    </div>
    <div class="chips" role="group" aria-label="reasons">
      ${REASONS.map((r) => `<button type="button" class="chip" data-r="${esc(r)}" aria-pressed="false">${esc(r)}</button>`).join('\n      ')}
    </div>
    <textarea rows="2" placeholder="anything else? (optional)"></textarea>
  </section>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>gcd moves: rate the clips</title>
<style>
  :root { --bg: #0b0c10; --panel: #14161d; --line: #262a35; --ink: #e6e6e6; --dim: #9097a6; --good: #3fbf7f; --bad: #e0524a; --accent: #f2b33d; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.45 ui-monospace, "JetBrains Mono", Consolas, monospace; }
  main { max-width: 1060px; margin: 0 auto; padding: 20px 16px 120px; }
  h1 { font-size: 22px; margin: 6px 0 4px; }
  .intro { color: var(--dim); margin: 0 0 18px; }
  .intro b { color: var(--ink); font-weight: 600; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 14px; margin: 0 0 18px; }
  .card.rated { border-color: #3a4152; }
  .card header { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .n { color: var(--accent); font-weight: 700; }
  h2 { font-size: 17px; margin: 0; }
  .who { color: var(--dim); font-size: 13px; }
  .when { margin: 6px 0 10px; color: #c8ccd6; }
  .vids { display: grid; grid-template-columns: 16fr 9fr; gap: 8px; }
  figure { margin: 0; }
  video { width: 100%; display: block; background: #000; border-radius: 6px; }
  .game video { aspect-ratio: 16 / 9; } .close video { aspect-ratio: 1 / 1; }
  figcaption { color: var(--dim); font-size: 12px; margin-top: 3px; }
  .tools { display: flex; gap: 12px; align-items: center; margin: 8px 0 10px; flex-wrap: wrap; }
  .meta { color: var(--dim); font-size: 12px; } .meta a { color: var(--dim); }
  code { color: var(--dim); }
  button { font: inherit; color: var(--ink); background: #1d2029; border: 1px solid var(--line); border-radius: 999px; padding: 7px 14px; cursor: pointer; min-height: 38px; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .speed[aria-pressed="true"] { border-color: var(--accent); color: var(--accent); }
  .verdict { display: flex; gap: 10px; margin-bottom: 10px; }
  .v { flex: 0 0 auto; min-width: 96px; font-weight: 700; }
  .v.good.on { background: var(--good); border-color: var(--good); color: #04140b; }
  .v.bad.on { background: var(--bad); border-color: var(--bad); color: #1a0402; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .chip[aria-pressed="true"] { background: #2c3242; border-color: #8a93a8; }
  .chip[data-r="fine"][aria-pressed="true"] { border-color: var(--good); color: var(--good); }
  textarea { width: 100%; background: #0f1117; color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px; font: inherit; resize: vertical; }
  .bar { position: fixed; left: 0; right: 0; bottom: 0; background: rgba(11,12,16,0.94); border-top: 1px solid var(--line); padding: 10px 16px; }
  .bar .in { max-width: 1060px; margin: 0 auto; display: flex; gap: 12px; align-items: center; justify-content: space-between; }
  .submit { background: var(--accent); color: #1a1203; border-color: var(--accent); font-weight: 700; }
  #out { display: none; margin-top: 10px; }
  #out textarea { height: 220px; font-size: 12px; }
  #out p { color: var(--dim); }
  @media (max-width: 640px) {
    .vids { grid-template-columns: 1fr; }
    .close video { width: 72%; margin: 0 auto; }
    .close figcaption { text-align: center; }
    h1 { font-size: 19px; }
  }
</style>
</head>
<body>
<main>
  <h1>gcd moves: rate the clips</h1>
  <p class="intro">${cards.length} short clips of moves as the game plays them today (${esc(commit)}, filmed ${made}). Each loops at <b>true speed</b> at the game camera, with a close crop of the same frames beside it. For each one: <b>Good</b> or <b>Bad</b>, tap any reasons that fit, and add a note if you like. Skip any you have no view on. <b>Submit</b> at the bottom saves <code>ratings.json</code>.</p>
${items}
  <section class="card" id="done">
    <h2>Done?</h2>
    <p class="when">Submit saves your answers as <code>ratings.json</code> (a download) and shows the same text below to copy, in case the download does not work on this device.</p>
    <button type="button" class="submit" id="submit">Submit</button>
    <div id="out"><p id="saved"></p><textarea readonly id="json"></textarea><p><button type="button" id="copy">Copy the text</button> <span id="copied"></span></p></div>
  </section>
</main>
<div class="bar"><div class="in"><span id="count">0 / ${cards.length} rated</span><button type="button" class="submit" id="submit2">Submit</button></div></div>
<script>
(() => {
  const KEY = 'gcd.moves.rate.v1';
  const cards = [...document.querySelectorAll('.card[data-key]')];
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  const state = (c) => ({
    verdict: c.querySelector('.v.on')?.dataset.v || null,
    reasons: [...c.querySelectorAll('.chip[aria-pressed="true"]')].map((b) => b.dataset.r),
    note: c.querySelector('textarea').value.trim(),
  });
  const count = () => {
    const n = cards.filter((c) => state(c).verdict).length;
    document.getElementById('count').textContent = n + ' / ' + cards.length + ' rated';
    cards.forEach((c) => c.classList.toggle('rated', !!state(c).verdict));
  };
  const keep = () => {
    const all = {};
    cards.forEach((c) => { all[c.dataset.key] = state(c); });
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* private mode: no draft kept */ }
    count();
  };
  cards.forEach((c) => {
    const s = saved[c.dataset.key];
    if (s) {
      if (s.verdict) c.querySelector('.v[data-v="' + s.verdict + '"]')?.classList.add('on');
      (s.reasons || []).forEach((r) => c.querySelector('.chip[data-r="' + r + '"]')?.setAttribute('aria-pressed', 'true'));
      c.querySelector('textarea').value = s.note || '';
    }
    c.querySelectorAll('.v').forEach((b) => b.addEventListener('click', () => {
      const on = b.classList.contains('on');
      c.querySelectorAll('.v').forEach((x) => x.classList.remove('on'));
      if (!on) b.classList.add('on');
      keep();
    }));
    c.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') === 'true';
      b.setAttribute('aria-pressed', on ? 'false' : 'true');
      // 'fine' and a fault do not go together
      if (!on && b.dataset.r === 'fine') c.querySelectorAll('.chip:not([data-r="fine"])').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      if (!on && b.dataset.r !== 'fine') c.querySelector('.chip[data-r="fine"]').setAttribute('aria-pressed', 'false');
      keep();
    }));
    c.querySelector('textarea').addEventListener('input', keep);
    const sp = c.querySelector('.speed');
    sp.addEventListener('click', () => {
      const half = sp.getAttribute('aria-pressed') !== 'true';
      sp.setAttribute('aria-pressed', half ? 'true' : 'false');
      c.querySelectorAll('video').forEach((v) => { v.playbackRate = half ? 0.5 : 1; });
    });
  });
  count();
  // play only the clips on screen (a phone plays a few videos at once, not forty)
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.querySelectorAll('video').forEach((v) => {
    if (e.isIntersecting) { const p = v.play(); if (p) p.catch(() => {}); } else v.pause();
  })), { threshold: 0.15 });
  cards.forEach((c) => io.observe(c.querySelector('.vids')));
  const TAGS = ${JSON.stringify(TAGS)};
  const CLIPS = ${JSON.stringify(Object.fromEntries(cards.map((c) => [c.key, { actor: c.actor, move: c.move, title: c.title, level: c.level, commit: c.commit }])))};
  const submit = () => {
    // (the shape tests/integration/moveChecks.mjs reads: a list of { actor, move, rating, tags, note })
    const ratings = cards.map((c) => {
      const s = state(c), k = CLIPS[c.dataset.key];
      return { actor: k.actor, move: k.move, rating: s.verdict, tags: s.reasons.map((r) => TAGS[r] || r), note: s.note, title: k.title, level: k.level, commit: k.commit };
    });
    const out = { schema: 'gcd-move-ratings/1', submitted: new Date().toISOString(), page: ${JSON.stringify(made)}, tags: TAGS, ratings };
    const text = JSON.stringify(out, null, 2);
    document.getElementById('json').value = text;
    document.getElementById('out').style.display = 'block';
    const n = ratings.filter((r) => r.rating).length;
    document.getElementById('saved').textContent = n + ' of ' + cards.length + ' rated. ratings.json is downloading; the same text is below.';
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'ratings.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { document.getElementById('saved').textContent = n + ' of ' + cards.length + ' rated. Copy the text below.'; }
    document.getElementById('done').scrollIntoView({ behavior: 'smooth' });
  };
  document.getElementById('submit').addEventListener('click', submit);
  document.getElementById('submit2').addEventListener('click', submit);
  document.getElementById('copy').addEventListener('click', async () => {
    const t = document.getElementById('json');
    let ok = false;
    try { await navigator.clipboard.writeText(t.value); ok = true; } catch (e) {
      t.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    }
    document.getElementById('copied').textContent = ok ? 'copied' : 'select the text and copy it';
  });
})();
</script>
</body>
</html>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`rate: ${e.message}`);
    process.exitCode = 1;
  });
}
