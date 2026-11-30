// Blind copies of a move sheet, for the blind watcher (.claude/agents/move-watcher.md, the animate-move skill).
//
// The watcher judges a move from its sheet alone, without its name, its intent or the code. A sheet tells
// all three: the header names the actor and the move, every strip tile carries the game's phase ("h1
// windup", "b1 impact"), the key frames are boxed and labelled, the timeline and the curves mark them, the
// legends name the striking limb. This writes copies of sheet-1.png / sheet-2.png with those painted out,
// under a random id, so the watcher sees the motion and the measurements but not what the move is meant to
// be. Pure node (zlib); no dependency; nothing in the source folder is changed except a one-line
// `blind.json` naming the copy.
//
//   node scripts/moves/blind.mjs .moves/hero-hit1_drawCut [.moves/ash-plumThrust ...] [--out-root <dir>]
//
// Prints one line per move: `<id>  <folder of the blind copy>`. The folder holds `sheet-1.png`,
// `sheet-2.png` and `legend.txt` (the colours, which the masked legends no longer say). The key (id → move)
// is in each source folder's `blind.json` and in `<out-root>/../.blind-key.json`: never hand those to the
// watcher. Default out-root: `.moves/blind/`.
//
// What is painted out (sheet geometry from compose.js, W 1600):
//   sheet 1  the header (actor, move, what it is, contact time, effector); on every tile the coloured key
//            box, the badge band at its top (the same band on every tile, so a masked tile does not mark a
//            key), the phase colour bar and the phase name (the time stamp stays); the whole timeline (phase
//            bar, key markers, event names such as "hurt"); the panel headings ("CONTACT FRAME", "on the
//            contact frame"); the paths legend (it names the effector); the key-frame rings on the paths are
//            recoloured to a dim grey.
//   sheet 2  the header; the row labels of the three poses (ANTICIPATION / CONTACT ... and their times);
//            in the curves the phase names, the phase boundaries and the dashed key-frame lines, and the
//            legend with the peak order (it names the effector). Curves, peak dots, the time axis and the
//            jolt bars stay.
// Not hidden: the pictures themselves, the time stamps, the shape of the paths. A `--base` compare sheet
// has another layout and is not supported.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const PANEL = [0x14, 0x16, 0x1d];
const BG = [0x0b, 0x0c, 0x10];
const KEYC = [[0xf2, 0xb3, 0x3d], [0xff, 0x4d, 0x4d], [0xb4, 0x8c, 0xff]]; // anticipation, contact, follow (compose.js KEY)
const BOUNDARY = [0x3a, 0x3f, 0x4d]; // the curves' phase boundaries
const RING_TO = [0x3a, 0x3f, 0x4d];

// ------------------------------------------------------------------ PNG (8-bit RGB / RGBA, not interlaced)
function readPng(file) {
  const b = fs.readFileSync(file);
  let p = 8, w = 0, h = 0, ct = 0;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9];
      if (d[8] !== 8 || (ct !== 2 && ct !== 6) || d[12] !== 0) throw new Error(`${file}: only 8-bit RGB / RGBA non-interlaced PNGs`);
    } else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(w * h * 4);
  const prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      px[o] = cur[x * bpp]; px[o + 1] = cur[x * bpp + 1]; px[o + 2] = cur[x * bpp + 2]; px[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    cur.copy(prev);
  }
  return { w, h, px };
}

function writePng(file, { w, h, px }) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    const o = y * (w * 4 + 1);
    raw[o] = 1; // sub filter: the sheets are mostly flat panels
    for (let i = 0; i < w * 4; i++) raw[o + 1 + i] = (px[y * w * 4 + i] - (i >= 4 ? px[y * w * 4 + i - 4] : 0)) & 255;
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}

// ------------------------------------------------------------------ painting
function fill(img, x, y, w, h, c) {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(img.w, Math.ceil(x + w)), y1 = Math.min(img.h, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
    const o = (yy * img.w + xx) * 4;
    img.px[o] = c[0]; img.px[o + 1] = c[1]; img.px[o + 2] = c[2]; img.px[o + 3] = 255;
  }
}

/** Pixels in the box that are a blend of `bg` and one of `cols` (antialiased edges included, down to
 *  `minA` of the colour) become `to` blended by the same amount. Other colours (the curves) are kept. */
function recolor(img, x, y, w, h, cols, bg, to, tol = 14, minA = 0.2) {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(img.w, Math.ceil(x + w)), y1 = Math.min(img.h, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
    const o = (yy * img.w + xx) * 4;
    const p = [img.px[o] - bg[0], img.px[o + 1] - bg[1], img.px[o + 2] - bg[2]];
    for (const c of cols) {
      const d = [c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]];
      const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      let a = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / dd;
      if (a < minA) continue;
      a = Math.min(1, a);
      const r = Math.hypot(p[0] - a * d[0], p[1] - a * d[1], p[2] - a * d[2]);
      if (r > tol) continue;
      for (let k = 0; k < 3; k++) img.px[o + k] = Math.round(bg[k] + a * (to[k] - bg[k]));
      break;
    }
  }
}

// ------------------------------------------------------------------ the two sheets
const W = 1600, PAD = 16;

function blindSheet1(img, data, layout) {
  fill(img, 0, 0, W, 100, BG); // header
  const tile = 216, gap = 10, cols = 7, lab = 52, y0 = 138;
  data.strip.forEach((_, k) => {
    const cx = PAD + (k % cols) * (tile + gap), cy = y0 + Math.floor(k / cols) * (tile + lab + gap);
    fill(img, cx, cy, tile, 30, PANEL); // the badge band (every tile)
    for (const [x, y, w, h] of [[cx, cy, tile, 6], [cx, cy + tile + lab - 6, tile, 6], [cx, cy, 6, tile + lab], [cx + tile - 6, cy, 6, tile + lab]]) fill(img, x, y, w, h, PANEL); // the key box
    fill(img, cx, cy + tile, tile, 7, PANEL); // the phase colour bar
    fill(img, cx + 2, cy + tile + 31, tile - 4, 21, PANEL); // the phase name
  });
  const tl = layout.regions.timeline;
  fill(img, tl[0], tl[1], tl[2], tl[3], BG); // the timeline
  const yh = tl[1] + 146;
  fill(img, 0, yh, W, 32, BG); // "CONTACT FRAME ..." / "PATHS ... on the contact frame"
  const py = yh + 34, px = PAD + 960 + 16;
  recolor(img, px, py, 600, 600, KEYC, [0, 0, 0], RING_TO, 40, 0.3); // the key-frame rings, to a dim grey
  fill(img, px, py + 606, 624, 52, BG); // the paths legend (it names the effector)
}

function blindSheet2(img, data, layout) {
  fill(img, 0, 0, W, 66, BG); // header
  const st = 320, sg = 12, y = 94;
  for (let ki = 0; ki < 3; ki++) fill(img, 0, y + ki * (st + sg), PAD + 148, st, BG); // the pose rows' labels
  const Y = layout.regions.curves[1], h = 552, top = Y + 34, ph = h - 34 - 200, left = PAD + 8, cw = W - 2 * PAD - 16;
  fill(img, left, top, cw, 17, PANEL); // the phase names over the curves
  recolor(img, left, top + 17, cw, ph - 17, [...KEYC, BOUNDARY], PANEL, PANEL, 14, 0.15); // key lines, phase boundaries
  fill(img, PAD, top + ph + 28, W - 2 * PAD, 105, PANEL); // the legend and the peak order (they name the effector)
}

const LEGEND = `Blind move sheet. Two pictures of ONE move of ONE character in a 3D action game drawn in ASCII letters.
Nothing on them says what the move is meant to be; read the motion.

sheet-1.png
  FILM STRIP: 14 frames of the move at the game camera (high, ~58 degrees down), each tile stamped with its
    time in seconds (t = 0 is when the move was started) and its number. The acting character starts on the
    LEFT of the tiles facing RIGHT; another fighter stands to his right. (Phase names and key-frame boxes are
    painted out on purpose.)
  Middle left: one full game frame at true size (half scale), from somewhere in the move; the small box is
    the crop the paths panel shows.
  Middle right, PATHS: the whole move's paths, one dot per frame (wide spacing = fast), drawn over that frame:
    yellow  = the striking point the tool guessed (a blade's tip, or a fist / foot / snout; may be wrong)
    orange  = the right hand (the sword hand)
    green   = the left hand (the free hand)
    violet  = the pelvis
    'S' marks where each path starts. Dim grey rings mark frames the tool picked; ignore them.

sheet-2.png
  Top: three poses from the move, in time order (top row earliest), each from four sides: front (facing
  us), his right, his back, his left; the world hidden, close up. Which moments they are is not said.
  SPEED CURVES (time in seconds along the bottom), each curve scaled to its own peak, a dot on its peak:
    violet       = the hips' turn rate
    light blue   = the chest's turn rate
    orange       = the right (sword) hand's speed
    yellow       = the striking point's speed (the tool's guess, as above)
    dashed green = the left (free) hand's speed
  The order of the peaks shows what leads: hips, then chest, then hand, then tip is a body-thrown blow;
  everything peaking on the same frame is a body moving as one piece.
  JOLT BARS (under the curves): per frame, the largest one-frame jump of a body joint; red bars are spikes
  (a joint jumping in one frame: a pop, or a snap out of stillness).

Things on the pictures that are NOT the body (do not judge the move by them)
  - The FRONT and BACK views of the poses can show the whole body tilted 30-40 degrees to one side as one
    straight plank. That is the drawing's lean toward the game camera, not the pose. Judge balance and
    feet from the two side views.
  - Flashes, stars and bright sparks are the game's effects: a warning light shown BEFORE a blow, or a
    spark where a blow lands. A flash alone does not tell you which: look at where the limb is.
  - The other fighter does not move (he is held still), so he does not react to being hit.
`;

// ------------------------------------------------------------------ main
const args = process.argv.slice(2);
let outRoot = path.join(ROOT, '.moves', 'blind');
const dirs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out-root') outRoot = path.resolve(args[++i]);
  else dirs.push(path.resolve(args[i]));
}
if (!dirs.length) {
  console.error('usage: node scripts/moves/blind.mjs <move folder> [...] [--out-root <dir>]');
  process.exit(1);
}
const keyFile = path.join(path.dirname(outRoot), '.blind-key.json');
let key = {};
try { key = JSON.parse(fs.readFileSync(keyFile, 'utf8')); } catch { /* none yet */ }
for (const dir of dirs) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'));
    const layout = JSON.parse(fs.readFileSync(path.join(dir, 'layout.json'), 'utf8'));
    const id = crypto.randomBytes(4).toString('hex');
    const out = path.join(outRoot, id);
    fs.mkdirSync(out, { recursive: true });
    const s1 = readPng(path.join(dir, 'sheet-1.png'));
    blindSheet1(s1, data, layout);
    writePng(path.join(out, 'sheet-1.png'), s1);
    const s2 = readPng(path.join(dir, 'sheet-2.png'));
    blindSheet2(s2, data, layout);
    writePng(path.join(out, 'sheet-2.png'), s2);
    fs.writeFileSync(path.join(out, 'legend.txt'), LEGEND);
    fs.writeFileSync(path.join(dir, 'blind.json'), JSON.stringify({ id, folder: out }) + '\n');
    key[id] = { source: dir, actor: data.actor, move: data.move, what: data.what, when: new Date().toISOString() };
    console.log(`${id}  ${out}`);
  } catch (e) {
    console.error(`${dir}: ${e.message}`);
    process.exitCode = 1;
  }
}
fs.mkdirSync(path.dirname(keyFile), { recursive: true });
fs.writeFileSync(keyFile, JSON.stringify(key, null, 2) + '\n');
