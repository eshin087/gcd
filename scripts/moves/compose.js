// The move sheet's layout (in-page, imported by sheet.mjs after the three passes): reads the pictures
// the passes posted (<out>/parts/*.png) and draws sheet-1.png (the film strip at the game camera, the
// phase timeline, the full contact frame, the paths) and sheet-2.png (the key poses from four sides,
// the speed curves). Plain 2D canvas; posted back through the tool's server.
import { post } from './page.js';

const W = 1600, PAD = 16;
const BG = '#0b0c10', PANEL = '#14161d', INK = '#e6e6e6', DIM = '#9097a6', FAINT = '#2a2e3a';
export const JOLT = 0.04; // m / frame²: a body joint's second difference past this is marked (a jump)
export const KEY = { antic: ['ANTICIPATION', '#f2b33d'], contact: ['CONTACT', '#ff4d4d'], follow: ['FOLLOW-THROUGH END', '#b48cff'] };
const PHASE = (p) => {
  if (/windup|tell/.test(p)) return '#c9962f';
  if (/active|impact|parry|strike|bite|slam|hit/.test(p)) return '#d9463e';
  if (/recover/.test(p)) return '#4f74b3';
  if (/react/.test(p)) return '#2f9c8f';
  if (/roll|dodge/.test(p)) return '#8a5cc7';
  if (/block|guard/.test(p)) return '#5b8c3a';
  return '#5a5f6b';
};
const PATH = { tip: '#ffd84a', hand: '#ff8a3d', free: '#59d98e', pelvis: '#e06cff' };

const img = (src) => new Promise((r) => {
  const i = new Image();
  i.onload = () => r(i);
  i.onerror = () => r(null);
  i.src = src;
});
const cv = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = BG;
  x.fillRect(0, 0, w, h);
  return [c, x];
};
const text = (x, s, px, py, font = '16px monospace', col = INK, align = 'left') => {
  x.font = font;
  x.fillStyle = col;
  x.textAlign = align;
  x.fillText(s, px, py);
  x.textAlign = 'left';
};
const label = (r, L) => {
  const tag = r.tag != null && L.summary.actor === 'hero' && typeof r.tag === 'number' && r.tag > 0 ? `h${r.tag} ` : '';
  const beat = r.beat ? `b${r.beat} ` : '';
  return `${tag}${beat}${r.phase ?? ''}`;
};
const t0 = (L) => L.rows[0].t;
const keyOf = (L, i) => Object.entries(L.keys).filter(([, v]) => v === i).map(([k]) => k);

/** Both sheets. L: sheet.mjs layoutData(). */
export async function compose(L) {
  // the key frames' names: a blow's (anticipation, contact, follow-through) or a motion's (start, peak, end)
  for (const k of Object.keys(KEY)) KEY[k][0] = L.summary.keyNames?.[k] ?? KEY[k][0];
  const base = `/__moves/out/${L.out}/parts/`;
  const regions = {};
  // ---------------------------------------------------------------- sheet 1
  const tile = 216, gap = 10, cols = 7, lab = 52;
  const rowsN = Math.ceil(L.strip.length / cols);
  const H1 = 104 + 34 + rowsN * (tile + lab + gap) + 146 + 34 + 600 + 60;
  const [c1, x1] = cv(W, H1);
  header(x1, L, 1);
  let y = 104;
  text(x1, `FILM STRIP · game camera, a fixed crop round the pelvis at contact (${L.summary.cropM ?? ''}), ${L.strip.length} of ${L.rows.length} frames`, PAD, y + 20, 'bold 17px monospace', DIM);
  y += 34;
  const tiles = await Promise.all(L.strip.map((i) => img(`${base}strip-${i}.png`)));
  regions.strip = [0, y - 34, W, rowsN * (tile + lab + gap) + 34];
  L.strip.forEach((i, k) => {
    const cx = PAD + (k % cols) * (tile + gap), cy = y + Math.floor(k / cols) * (tile + lab + gap);
    const r = L.rows.find((q) => q.i === i);
    x1.fillStyle = PANEL;
    x1.fillRect(cx, cy, tile, tile + lab);
    if (tiles[k]) x1.drawImage(tiles[k], cx, cy, tile, tile);
    const ks = keyOf(L, i);
    if (ks.length) {
      x1.lineWidth = 4;
      x1.strokeStyle = KEY[ks[0]][1];
      x1.strokeRect(cx + 2, cy + 2, tile - 4, tile + lab - 4);
    }
    x1.fillStyle = PHASE(r?.phase ?? '');
    x1.fillRect(cx, cy + tile, tile, 6);
    text(x1, `${(r.t).toFixed(2)} s`, cx + 6, cy + tile + 25, 'bold 18px monospace', INK);
    text(x1, `#${k + 1}`, cx + tile - 6, cy + tile + 25, '15px monospace', DIM, 'right');
    text(x1, label(r, L).slice(0, 22), cx + 6, cy + tile + 46, '16px monospace', PHASE(r.phase) === '#5a5f6b' ? DIM : lighten(PHASE(r.phase)));
    if (ks.length) {
      x1.fillStyle = KEY[ks[0]][1];
      x1.fillRect(cx + 4, cy + 4, x1.measureText(KEY[ks[0]][0]).width + 14, 24);
      text(x1, ks.map((k) => KEY[k][0]).join(' + ').slice(0, 24), cx + 10, cy + 22, 'bold 15px monospace', '#000');
    }
  });
  y += rowsN * (tile + lab + gap) + 6;
  timeline(x1, L, PAD, y, W - 2 * PAD, 134);
  regions.timeline = [0, y, W, 138];
  y += 146;
  text(x1, 'CONTACT FRAME, full game camera (true size, ½ scale)', PAD, y + 20, 'bold 17px monospace', DIM);
  text(x1, `PATHS over the whole window, on the contact frame · one dot a frame: wide spacing = fast`, PAD + 960 + 16, y + 20, 'bold 15px monospace', DIM);
  y += 34;
  const full = await img(`${base}full.png`);
  if (full) {
    x1.drawImage(full, PAD, y, 960, 540);
    const P = L.pathCam;
    if (P) {
      // the paths panel's crop drawn on the full frame
      const s = 600 / P.k;
      x1.strokeStyle = '#ffffff88';
      x1.lineWidth = 1;
      x1.strokeRect(PAD + P.ox * (960 / P.w), y + P.oy * (540 / P.h), s * (960 / P.w), s * (540 / P.h));
    }
  }
  const paths = await img(`${base}paths.png`);
  const px = PAD + 960 + 16;
  if (paths) {
    x1.globalAlpha = 0.55;
    x1.drawImage(paths, px, y, 600, 600);
    x1.globalAlpha = 1;
  }
  drawPaths(x1, L, px, y);
  y += 606;
  legend(x1, L, px, y);
  text(x1, `t = 0 at the trigger; window ${t0(L).toFixed(2)} → ${L.rows[L.rows.length - 1].t.toFixed(2)} s`, PAD, y + 18, '15px monospace', DIM);
  await post(c1, `${L.out}/sheet-1.png`);

  // ---------------------------------------------------------------- sheet 2
  const st = 320, lc = 150, sg = 12;
  const H2 = 70 + 3 * (st + sg) + 40 + 560;
  const [c2, x2] = cv(W, H2);
  header(x2, L, 2);
  y = 70;
  const VIEWS = ['front', 'right', 'back', 'left'];
  const SV = { front: 'FRONT (facing us)', right: 'HIS RIGHT', back: 'BACK', left: 'HIS LEFT' };
  VIEWS.forEach((v, k) => text(x2, SV[v], PAD + lc + k * (st + sg) + st / 2, y + 16, 'bold 16px monospace', DIM, 'center'));
  y += 24;
  regions.sides = [0, y, W, 3 * (st + sg)];
  for (const [ki, kn] of ['antic', 'contact', 'follow'].entries()) {
    const fy = y + ki * (st + sg);
    const i = L.keys[kn], r = L.rows.find((q) => q.i === i);
    x2.fillStyle = KEY[kn][1];
    x2.fillRect(PAD, fy, 6, st);
    const kw = KEY[kn][0].split(' ');
    text(x2, kw[0], PAD + 14, fy + 26, 'bold 17px monospace', KEY[kn][1]);
    if (kw.length > 1) text(x2, kw.slice(1).join(' '), PAD + 14, fy + 46, 'bold 17px monospace', KEY[kn][1]);
    text(x2, `${r ? r.t.toFixed(2) : '?'} s`, PAD + 14, fy + 74, 'bold 20px monospace', INK);
    text(x2, label(r ?? {}, L).slice(0, 14), PAD + 14, fy + 98, '15px monospace', DIM);
    const pics = await Promise.all(VIEWS.map((v) => img(`${base}side-${kn}-${v}.png`)));
    pics.forEach((p, k) => {
      const sx = PAD + lc + k * (st + sg);
      x2.fillStyle = PANEL;
      x2.fillRect(sx, fy, st, st);
      if (p) x2.drawImage(p, sx, fy, st, st);
      else text(x2, '(not captured)', sx + st / 2, fy + st / 2, '15px monospace', DIM, 'center');
    });
  }
  y += 3 * (st + sg) + 8;
  regions.curves = [0, y, W, 560];
  curves(x2, L, PAD, y, W - 2 * PAD, 552);
  await post(c2, `${L.out}/sheet-2.png`);
  await fetch(`/__moves/save?f=${encodeURIComponent(`${L.out}/layout.json`)}`, { method: 'POST', body: JSON.stringify({ regions, h1: H1, h2: H2 }) });
  return { regions };
}

const handName = (L) => (L.kind === 'wyrm' ? 'right fore paw' : L.blade === 'sword' ? 'sword hand' : 'right hand');
const freeName = (L) => (L.kind === 'wyrm' ? 'left fore paw' : L.blade === 'sword' ? 'free hand' : 'left hand');

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.min(255, Math.round(v + (255 - v) * 0.45));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function header(x, L, n) {
  const S = L.summary;
  const who = S.actor === 'hero' ? 'gcd (the hero)' : `${S.boss} · ${S.level}`;
  text(x, `${who} · ${S.move}`, PAD, 34, 'bold 28px monospace', INK);
  text(x, `sheet ${n}/2`, W - PAD, 34, '17px monospace', DIM, 'right');
  if (n === 1) {
    text(x, S.what ?? '', PAD, 60, '17px monospace', INK);
    const c = L.rows.find((r) => r.i === L.keys.contact);
    const det = S.determinism?.pass2;
    text(x, `contact ${c ? c.t.toFixed(2) : '?'} s · window ${(L.rows.length / 60).toFixed(2)} s (${L.rows.length} frames at 60 fps) · effector ${L.effName} · ${S.commit} · repeat gap ${det ? `${(det.maxGap * 1000).toFixed(1)} mm` : '-'}`, PAD, 86, '15px monospace', DIM);
  } else {
    text(x, `the three key poses, close, the world hidden, game time held (frames from a third identical run) · then the speeds over the window`, PAD, 58, '15px monospace', DIM);
  }
}

/** The phases as coloured spans over the window; hit-stop shaded; the strip's frames, the key frames,
 *  the events, the spikes (a joint's one-frame jump, see JOLT). */
function timeline(x, L, X, Y, w, h) {
  const R = L.rows, n = R.length;
  const tx = (k) => X + (k / Math.max(1, n - 1)) * w;
  const fw = w / Math.max(1, n - 1);
  x.fillStyle = PANEL;
  x.fillRect(X, Y, w, h);
  // the phase spans
  let a = 0;
  for (let k = 1; k <= n; k++) {
    if (k < n && label(R[k], L) === label(R[a], L)) continue;
    const xa = Math.max(X, tx(a) - 0.5 * fw), xb = k < n ? tx(k) - 0.5 * fw : X + w;
    x.fillStyle = PHASE(R[a].phase ?? '');
    x.fillRect(xa, Y + 30, xb - xa, 22);
    x.save();
    x.beginPath();
    x.rect(xa, Y + 30, xb - xa, 22);
    x.clip();
    text(x, label(R[a], L), xa + 4, Y + 47, 'bold 14px monospace', '#000');
    x.restore();
    a = k;
  }
  // hit-stop: the game clock nearly still (a freeze-frame), hatched over the spans
  R.forEach((r, k) => {
    if (!r.frozen) return;
    x.fillStyle = 'rgba(255,255,255,0.35)';
    for (let yy = 0; yy < 22; yy += 4) x.fillRect(tx(k) - 0.5 * fw, Y + 30 + yy, fw, 2);
  });
  // the strip's frames
  for (const i of L.strip) {
    const k = R.findIndex((r) => r.i === i);
    x.fillStyle = '#cfd3dc';
    x.fillRect(tx(k) - 1, Y + 54, 2, 8);
  }
  // the key frames (labels staggered so close ones do not overlap)
  let lastX = -1e9, row = 0;
  for (const [kn, i] of Object.entries(L.keys).sort((p, q) => p[1] - q[1])) {
    const k = R.findIndex((r) => r.i === i);
    if (k < 0) continue;
    x.fillStyle = KEY[kn][1];
    x.fillRect(tx(k) - 2, Y + 4 + (row ? 0 : 0), 4, 58);
    row = tx(k) - lastX < 150 ? 1 - row : 0;
    const s = `${KEY[kn][0][0]} ${R[k].t.toFixed(2)}`;
    text(x, s, Math.min(X + w - 90, tx(k) + 5), Y + (row ? 27 : 14), 'bold 13px monospace', KEY[kn][1]);
    lastX = tx(k);
  }
  // events
  const EV = /hitDragon|parry|perfectDodge|hurt|block|guardBreak|flash|roll|dodge|bounced|counter/;
  let evx = -1e9;
  R.forEach((r, k) => {
    for (const e of r.ev ?? []) {
      if (!EV.test(e)) continue;
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(tx(k), Y + 70, 3.5, 0, 7);
      x.fill();
      if (tx(k) - evx > 110) {
        text(x, e.replace(/^\w+:/, ''), tx(k) + 6, Y + 74, '13px monospace', INK);
        evx = tx(k);
      }
    }
  });
  // the spikes
  const spikes = R.filter((r) => r.spike);
  for (const r of spikes) {
    const k = R.indexOf(r);
    x.fillStyle = '#ff3b3b';
    x.fillRect(tx(k) - 2, Y + 80, 4, 10);
  }
  const worst = spikes.slice().sort((p, q) => q.jolt - p.jolt)[0];
  text(x, `${Object.values(KEY).map((v) => `${v[0][0]} ${v[0].toLowerCase()}`).join(' · ')} · hatched: hit-stop · dots: events`, X + 6, Y + 124, '13px monospace', DIM);
  text(x, spikes.length ? `spikes (red): ${spikes.length} frame(s) where a body joint jumps (2nd difference > ${JOLT * 100} cm/frame² and 2x its neighbours'); worst ${(worst.jolt * 100).toFixed(0)} cm, ${worst.joltBy} at ${worst.t.toFixed(2)} s` : 'no spikes (no body joint jumps in one frame)', X + 6, Y + 106, '13px monospace', spikes.length ? '#ff8080' : DIM);
}

function drawPaths(x, L, X, Y) {
  x.save();
  x.beginPath();
  x.rect(X, Y, 600, 600);
  x.clip();
  for (const [name, P] of Object.entries(L.paths ?? {})) {
    const col = PATH[name];
    const pts = P.pts;
    x.strokeStyle = col + '55';
    x.lineWidth = 1;
    x.beginPath();
    let on = false;
    for (const p of pts) {
      if (!p) { on = false; continue; }
      if (on) x.lineTo(X + p[0], Y + p[1]);
      else x.moveTo(X + p[0], Y + p[1]);
      on = true;
    }
    x.stroke();
    pts.forEach((p, k) => {
      if (!p) return;
      x.fillStyle = col;
      x.beginPath();
      x.arc(X + p[0], Y + p[1], 2.6, 0, 7);
      x.fill();
      const ks = keyOf(L, L.rows[k].i);
      if (ks.length) {
        x.strokeStyle = KEY[ks[0]][1];
        x.lineWidth = 2.5;
        x.beginPath();
        x.arc(X + p[0], Y + p[1], 7, 0, 7);
        x.stroke();
      }
    });
    const first = pts.find(Boolean);
    if (first) text(x, 'S', X + first[0] + 6, Y + first[1] - 4, 'bold 14px monospace', col);
  }
  x.restore();
  x.strokeStyle = FAINT;
  x.strokeRect(X + 0.5, Y + 0.5, 600, 600);
}

function legend(x, L, X, Y) {
  const names = { tip: L.effName, hand: handName(L), free: freeName(L), pelvis: 'pelvis' };
  let px = X;
  for (const [k, col] of Object.entries(PATH)) {
    if (!L.paths?.[k]) continue;
    x.fillStyle = col;
    x.fillRect(px, Y + 8, 14, 14);
    text(x, names[k], px + 20, Y + 20, '14px monospace', INK);
    px += 26 + x.measureText(names[k]).width + 14;
  }
  text(x, 'rings: key frames · S: start', X, Y + 42, '13px monospace', DIM);
}

/** Speeds over the window, each curve scaled to its own peak (the peak's value in the legend): the order
 *  of the peaks shows what leads. Phase boundaries solid, key frames dashed, the jolt track under it. */
function curves(x, L, X, Y, w, h) {
  const R = L.rows, n = R.length;
  const CUR = [
    ['hips', 'hips turn', '#e06cff', 'deg/s'],
    ['chest', 'chest turn', '#6cc3ff', 'deg/s'],
    ['hand', handName(L), '#ff8a3d', 'm/s'],
    ['eff', L.effName, '#ffd84a', 'm/s'],
    ['free', freeName(L), '#59d98e', 'm/s'],
  ];
  const top = Y + 34, ph = h - 34 - 200, left = X + 8, cw = w - 16;
  x.fillStyle = PANEL;
  x.fillRect(X, Y, w, h);
  text(x, 'SPEED CURVES · each scaled to its own peak (value at the right) · the order of the peaks = what leads', X + 8, Y + 22, 'bold 16px monospace', DIM);
  const tx = (k) => left + (k / Math.max(1, n - 1)) * cw;
  // phase boundaries
  for (let k = 1; k < n; k++) {
    if (label(R[k], L) === label(R[k - 1], L)) continue;
    x.strokeStyle = '#3a3f4d';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(tx(k), top);
    x.lineTo(tx(k), top + ph);
    x.stroke();
    text(x, label(R[k], L).slice(0, 18), tx(k) + 3, top + 14, '12px monospace', DIM);
  }
  for (const [kn, i] of Object.entries(L.keys)) {
    const k = R.findIndex((r) => r.i === i);
    if (k < 0) continue;
    x.strokeStyle = KEY[kn][1];
    x.setLineDash([6, 5]);
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(tx(k), top);
    x.lineTo(tx(k), top + ph);
    x.stroke();
    x.setLineDash([]);
  }
  // the time axis
  x.strokeStyle = '#555b69';
  x.beginPath();
  x.moveTo(left, top + ph);
  x.lineTo(left + cw, top + ph);
  x.stroke();
  const T0 = R[0].t, T1 = R[n - 1].t;
  for (let t = Math.ceil(T0 * 10) / 10; t <= T1 + 1e-6; t += 0.1) {
    const k = ((t - T0) / Math.max(1e-6, T1 - T0)) * (n - 1);
    x.fillStyle = '#555b69';
    x.fillRect(tx(k), top + ph, 1, 6);
    text(x, t.toFixed(1), tx(k), top + ph + 20, '13px monospace', DIM, 'center');
  }
  text(x, 's', left + cw, top + ph + 20, '13px monospace', DIM, 'right');
  // the curves
  const peaks = [];
  for (const [k, name, col, unit] of CUR) {
    const vals = R.map((r) => r[k]);
    if (!vals.some((v) => v != null && v > 0)) continue;
    const mx = Math.max(...vals.map((v) => v ?? 0));
    const kp = vals.indexOf(mx);
    peaks.push({ name, t: R[kp].t, mx, unit, col, kp });
    x.strokeStyle = col;
    x.lineWidth = k === 'free' ? 1.5 : 2.5;
    if (k === 'free') x.setLineDash([4, 4]);
    x.beginPath();
    vals.forEach((v, j) => {
      const yy = top + ph - ((v ?? 0) / (mx || 1)) * (ph - 24);
      if (j) x.lineTo(tx(j), yy);
      else x.moveTo(tx(j), yy);
    });
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = col;
    x.beginPath();
    x.arc(tx(kp), top + ph - (ph - 24), 5, 0, 7);
    x.fill();
  }
  // the legend + the order of the peaks
  let ly = top + ph + 46;
  let lx = left;
  for (const p of peaks) {
    x.fillStyle = p.col;
    x.fillRect(lx, ly - 12, 14, 14);
    const s = `${p.name}: peak ${p.mx.toFixed(p.unit === 'm/s' ? 1 : 0)} ${p.unit} at ${p.t.toFixed(2)} s`;
    text(x, s, lx + 20, ly, '14px monospace', INK);
    lx += 40 + x.measureText(s).width;
    if (lx > left + cw - 300) { lx = left; ly += 22; }
  }
  const main = peaks.filter((p) => !/free/.test(p.name)).sort((a, b) => a.kp - b.kp);
  if (main.length > 1) {
    let s = `${main[0].name} ${main[0].t.toFixed(2)}`;
    for (let k = 1; k < main.length; k++) s += `${main[k].kp - main[k - 1].kp <= 1 ? ' = ' : ' → '}${main[k].name} ${main[k].t.toFixed(2)}`;
    const same = main.every((p) => Math.abs(p.kp - main[0].kp) <= 1);
    text(x, `peak order: ${s}   ('=' within a frame)${same ? '   ALL ON ONE FRAME: nothing leads' : ''}`, left, ly + 26, 'bold 15px monospace', same ? '#ff8080' : INK);
  }
  // the jolt track
  const jy = Y + h - 46, jh = 38;
  const jm = Math.max(0.03, ...R.map((r) => r.jolt ?? 0));
  text(x, `jolt per frame: the largest 2nd difference of a body joint in his own frame (bar top = ${(jm * 100).toFixed(0)} cm/frame²; red: a spike, see the timeline)`, left, jy - 8, '13px monospace', DIM);
  R.forEach((r, k) => {
    const v = r.jolt ?? 0;
    x.fillStyle = r.spike ? '#ff3b3b' : r.frozen ? '#2a2e3a' : '#4b5161';
    const bh = (v / jm) * jh;
    x.fillRect(tx(k) - Math.max(1, cw / n / 2 - 1), jy + jh - bh, Math.max(2, cw / n - 2), bh);
  });
}

/** --base: one picture, the other checkout's strip over this one's, then the two curve panels. */
export async function compare(o) {
  const lay = async (side) => (await fetch(`/__moves/out/${o.dir}/${side}/layout.json`)).json();
  const [lb, lh] = await Promise.all([lay('base'), lay('here')]);
  const s1 = await Promise.all(['base', 'here'].map((s) => img(`/__moves/out/${o.dir}/${s}/sheet-1.png`)));
  const s2 = await Promise.all(['base', 'here'].map((s) => img(`/__moves/out/${o.dir}/${s}/sheet-2.png`)));
  const rs = [lb.regions.strip, lh.regions.strip, lb.regions.timeline, lh.regions.timeline];
  const H = 50 + rs.reduce((a, r) => a + r[3] + 30, 0);
  const [c, x] = cv(W, H);
  text(x, `${o.actor} · ${o.move} · before / after`, PAD, 34, 'bold 26px monospace', INK);
  let y = 50;
  const put = (im, r, name) => {
    text(x, name, PAD, y + 20, 'bold 16px monospace', name.startsWith('BEFORE') ? '#f2b33d' : '#59d98e');
    y += 26;
    if (im) x.drawImage(im, r[0], r[1], r[2], r[3], 0, y, r[2], r[3]);
    y += r[3] + 4;
  };
  put(s1[0], lb.regions.strip, `BEFORE · ${o.base.commit} · ${o.base.root}`);
  put(s1[1], lh.regions.strip, `AFTER · ${o.here.commit}`);
  put(s1[0], lb.regions.timeline, 'BEFORE · phases');
  put(s1[1], lh.regions.timeline, 'AFTER · phases');
  await post(c, `${o.dir}/compare.png`);
  const cH = 50 + lb.regions.curves[3] + lh.regions.curves[3] + 70;
  const [c2, x2] = cv(W, cH);
  text(x2, `${o.actor} · ${o.move} · speed curves, before / after`, PAD, 34, 'bold 26px monospace', INK);
  y = 50;
  const put2 = (im, r, name) => {
    text(x2, name, PAD, y + 20, 'bold 16px monospace', name.startsWith('BEFORE') ? '#f2b33d' : '#59d98e');
    y += 26;
    if (im) x2.drawImage(im, r[0], r[1], r[2], r[3], 0, y, r[2], r[3]);
    y += r[3] + 8;
  };
  put2(s2[0], lb.regions.curves, `BEFORE · ${o.base.commit}`);
  put2(s2[1], lh.regions.curves, `AFTER · ${o.here.commit}`);
  await post(c2, `${o.dir}/compare-curves.png`);
  return true;
}
