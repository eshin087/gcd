// TEMP (never committed): film the wyrm polish pass's moves for the decision page, in seven views each
// (the template's six + a close view on the head), one clip per view: .moves/wp/views/<col>/<move>-<view>.mp4.
//   node scripts/moves/film-wyrm.mjs [--only col:move,...]       (skips a job whose clips are all there)
// Needs the template's sheet-six-views.patch applied (never committed).
import path from 'node:path';
import url from 'node:url';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { withRig, captureMove } from './sheet.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const outRoot = path.join(ROOT, '.moves');
const FILM = { clipW: 1920, stampAt: [320, 40], angleSize: 1024, angleSolo: true, keepFrames: true };
const ANGLES = ['right', 'front', 'back', 'left', 'jaws'];
const VIEWS = [['play', 'play', 'frames', true], ['side', 'side', 'frames', true], ...ANGLES.map((a) => [a, 'side', `frames-${a}`, false])];
// [column, URL switches, move, hero distance]
const JOBS = [
  ['today', 'fireMouth=0', 'fanVolley', 12], ['mouth', 'fireMouth=a', 'fanVolley', 12],
  ['today', 'fireMouth=0', 'cinderSpit', 9], ['mouth', 'fireMouth=a', 'cinderSpit', 9],
  ['smokeA', 'wyrmSmoke=a', 'fireball', 12], ['smokeB', 'wyrmSmoke=b', 'fireball', 12],
  ['smokeA', 'wyrmSmoke=a', 'breath', 9], ['smokeB', 'wyrmSmoke=b', 'breath', 9],
  ['tailA', 'tailFlow=a', 'idle', 12], ['tailB', 'tailFlow=b', 'idle', 12], ['tailC', 'tailFlow=c', 'idle', 12],
  ['tailA', 'tailFlow=a', 'walk', 12], ['tailB', 'tailFlow=b', 'walk', 12], ['tailC', 'tailFlow=c', 'walk', 12],
];
const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const only = arg('only')?.split(',');
const KEEP = process.argv.includes('--keep');
// the body cards film in the training room (no trees in the way); the fire and smoke cards in the forest (their look is against it)
const FOREST = new Set(); // (round 2: all in the training room; the owner could not see the jaws against the trees)
const withStage = (move, q) => [FOREST.has(move) ? '' : 'stage=lab', q].filter(Boolean).join('&');
const port = +arg('port', 5340), cdp = +arg('cdp', 9480);
const winOf = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8')).window;
const viewsDir = (col) => path.join(outRoot, 'wp', 'views2', col);
const done = (col, move) => VIEWS.every(([v]) => fs.existsSync(path.join(viewsDir(col), `${move}-${v}.mp4`)));
function cut(side, play, outDir, move) {
  fs.mkdirSync(outDir, { recursive: true });
  const ws = winOf(side), wp = winOf(play), N = Math.max(ws[1] - ws[0], wp[1] - wp[0]) + 1 + 15;
  for (const [name, which, sub, crop] of VIEWS) {
    const dir = which === 'play' ? play : side, w = which === 'play' ? wp : ws;
    const vf = [crop ? 'crop=1920:1080:0:0,scale=1280:720' : null, `tpad=stop_mode=clone:stop=${N}`, 'format=yuv420p'].filter(Boolean).join(',');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '60', '-start_number', String(w[0]), '-i', path.join(dir, sub, '%04d.jpg'),
      '-vf', vf, '-frames:v', String(N), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-g', '4', '-bf', '0',
      '-color_range', 'tv', '-movflags', '+faststart', path.join(outDir, `${move}-${name}.mp4`)], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`ffmpeg ${name}: ${r.stderr}`);
  }
  // the frames and the rig's own clips go: only the cut views stay (the E drive)
  if (!KEEP) for (const dir of [side, play]) fs.rmSync(dir, { recursive: true, force: true });
}
const t0 = Date.now();
await withRig({ outRoot, port, cdp }, async (rig) => {
  for (const [col, q, move, dist] of JOBS) {
    if (only && !only.includes(`${col}:${move}`)) continue;
    if (done(col, move)) { console.log(`skip ${col}:${move} (done)`); continue; }
    const base = path.join('wp', 'raw2', col, move), side = base, play = `${base}-play`;
    try {
      await captureMove(rig, { level: 'cinderwood', subject: 'boss', move, dist, out: side, query: withStage(move, q) || undefined, sides: true, clip: true, angles: ANGLES, ...FILM });
      await captureMove(rig, { level: 'cinderwood', subject: 'boss', move, dist, out: play, query: ['filmFace=up', withStage(move, q)].filter(Boolean).join('&'), sides: false, clip: true, angles: [], ...FILM });
      cut(path.join(outRoot, side), path.join(outRoot, play), viewsDir(col), move);
      console.log(`film ${col}:${move} (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
    } catch (e) {
      console.error(`film ${col}:${move}: ${e.message}`);
    }
  }
});
