// Contact sheets of Vaelgrim's sculpture out of node, no browser (wyrmStage.mjs plays, a small software rasteriser draws): the
// bare body from any side in a few seconds, today's (`anatomy=0`) above the drawn body's, frame for frame of the same seeded
// take. What the game itself prints (letters, light, the arena) is scripts/bosses/film.mjs's: look at both.
//
//   node scripts/bosses/wyrmSheet.mjs --moves=bite,swipe --phase=1 --views=right,front --every=6 --out=.moves/overhaul/sheet
//   --states=stand,walk,...  --from= --to= (frames of the take)  --looks=0,a (rows; default both)  --rig (the hidden drake's
//   joints over it)  --half=9 --mid=4.9 --tile=300x200 --cols=6 --sheets=2  --dist= --ang= --seed= --real (the arena's pieces)
//   --root=<checkout>  --query=a=b&c=d (switches)  --follow=body|root|neck|hind|tail (what the picture is centred on)
//   --hide=wing,sail (parts left out, by the start of their name: wyrmStage.mjs partOf)
// His right limbs are blue, his left ones amber; what is under the floor is red; the floor's marks are 1 m apart.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import { makeStage, Skin } from './wyrmStage.mjs';

const PI = Math.PI;
export const VIEWS = {
  front: [0, 0], right: [-PI / 2, 0], back: [PI, 0], left: [PI / 2, 0], fr: [-PI / 4, 0], fl: [PI / 4, 0], br: [(-3 * PI) / 4, 0], bl: [(3 * PI) / 4, 0],
  top: [0, PI / 2 - 0.02], cam: [0, 1.0], camr: [-PI / 2, 1.0], low: [-PI / 5, -0.3], under: [0, -PI / 2 + 0.02],
};
export const INK = {
  body: [176, 186, 200], neck: [201, 206, 216], head: [226, 230, 236], tail: [143, 154, 171],
  shoulderR: [47, 111, 208], foreR: [95, 164, 255], pawR: [169, 210, 255], thighR: [47, 111, 208], shinR: [79, 147, 240], metaR: [120, 180, 250], toeR: [155, 208, 255],
  shoulderL: [201, 119, 27], foreL: [248, 169, 61], pawL: [255, 220, 156], thighL: [201, 119, 27], shinL: [235, 151, 48], metaL: [245, 180, 90], toeL: [255, 208, 131],
  wingR: [74, 120, 184], sailR: [58, 92, 140], wingL: [181, 132, 67], sailL: [138, 100, 54],
};
const BAD = [255, 64, 56], SKY = [20, 25, 32], FLOOR = [47, 179, 196];

/** A flat picture of the skin's triangles: a depth buffer, one light, no smoothing. */
export class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.rgb = new Uint8Array(w * h * 3);
    this.z = new Float32Array(w * h);
  }

  view({ center, yaw = 0, pitch = 0, half = 9 }) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    this.right = [c, 0, -s];
    this.back = [s * cp, sp, c * cp];
    const b = this.back, r = this.right;
    this.up = [b[1] * r[2] - b[2] * r[1], b[2] * r[0] - b[0] * r[2], b[0] * r[1] - b[1] * r[0]];
    this.k = this.h / (2 * half);
    this.c = center;
    const l = [r[0] * -0.45 + this.up[0] * 0.75 + b[0] * 0.5, r[1] * -0.45 + this.up[1] * 0.75 + b[1] * 0.5, r[2] * -0.45 + this.up[2] * 0.75 + b[2] * 0.5];
    const n = Math.hypot(...l);
    this.l = l.map((x) => x / n);
    for (let i = 0; i < this.w * this.h; i++) this.rgb.set(SKY, i * 3);
    this.z.fill(-1e9);
    return this;
  }

  at(x, y, z) {
    const dx = x - this.c[0], dy = y - this.c[1], dz = z - this.c[2], r = this.right, u = this.up, b = this.back;
    return [this.w / 2 + (dx * r[0] + dy * r[1] + dz * r[2]) * this.k, this.h / 2 - (dx * u[0] + dy * u[1] + dz * u[2]) * this.k, dx * b[0] + dy * b[1] + dz * b[2]];
  }

  line(a, b, col, over = true) {
    const p = this.at(...a), q = this.at(...b), n = Math.max(1, Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]))));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = Math.round(p[0] + (q[0] - p[0]) * t), y = Math.round(p[1] + (q[1] - p[1]) * t), z = p[2] + (q[2] - p[2]) * t;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
      const o = y * this.w + x;
      if (!over && this.z[o] > z) continue;
      this.rgb.set(col, o * 3);
    }
  }

  /** The floor: its edge in a level view, 1 m marks that stay where they are in the world. */
  floor(R = 14) {
    const x0 = Math.floor(this.c[0]), z0 = Math.floor(this.c[2]), dim = FLOOR.map((v) => v * 0.45);
    if (this.back[1] < 0.2) {
      this.line([this.c[0] - this.right[0] * 60, 0, this.c[2] - this.right[2] * 60], [this.c[0] + this.right[0] * 60, 0, this.c[2] + this.right[2] * 60], FLOOR);
      for (let i = -R; i <= R; i++) {
        const [x, z] = Math.abs(this.right[0]) > 0.7 ? [x0 + i, this.c[2]] : [this.c[0], z0 + i];
        this.line([x, 0, z], [x, -0.18, z], FLOOR);
      }
      return;
    }
    for (let i = -R; i <= R; i += 2) {
      this.line([x0 + i, 0, z0 - R], [x0 + i, 0, z0 + R], dim, false);
      this.line([x0 - R, 0, z0 + i], [x0 + R, 0, z0 + i], dim, false);
    }
  }

  mesh(V, T, part, hide = null) {
    const { w, h, rgb, z: Z, l } = this, r = this.right, u = this.up, b = this.back, c = this.c, k = this.k;
    const n = V.length / 3, S = (this._s?.length === n * 3 ? this._s : (this._s = new Float32Array(n * 3)));
    for (let i = 0, a = 0; i < n; i++, a += 3) {
      const dx = V[a] - c[0], dy = V[a + 1] - c[1], dz = V[a + 2] - c[2];
      S[a] = w / 2 + (dx * r[0] + dy * r[1] + dz * r[2]) * k;
      S[a + 1] = h / 2 - (dx * u[0] + dy * u[1] + dz * u[2]) * k;
      S[a + 2] = dx * b[0] + dy * b[1] + dz * b[2];
    }
    for (let t = 0; t < T.length; t += 3) {
      if (hide?.test(part[T[t]])) continue;
      const A = T[t] * 3, B = T[t + 1] * 3, C = T[t + 2] * 3;
      const ax = S[A], ay = S[A + 1], bx = S[B], by = S[B + 1], cx = S[C], cy = S[C + 1];
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      if (x0 > x1 || y0 > y1) continue;
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < 1e-9) continue;
      const ux = V[B] - V[A], uy = V[B + 1] - V[A + 1], uz = V[B + 2] - V[A + 2], vx = V[C] - V[A], vy = V[C + 1] - V[A + 1], vz = V[C + 2] - V[A + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      if (nx * b[0] + ny * b[1] + nz * b[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const li = 0.42 + 0.62 * Math.max(0, (nx * l[0] + ny * l[1] + nz * l[2]) / nl), ink = INK[part[T[t]]] ?? INK.body;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const p = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, q = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, s = 1 - p - q;
          if (p < 0 || q < 0 || s < 0) continue;
          const zz = p * S[A + 2] + q * S[B + 2] + s * S[C + 2], o = y * w + x;
          if (zz <= Z[o]) continue;
          Z[o] = zz;
          const low = p * V[A + 1] + q * V[B + 1] + s * V[C + 1] < -0.03, I = low ? BAD : ink, m = low ? 1 : li;
          rgb[o * 3] = Math.min(255, I[0] * m);
          rgb[o * 3 + 1] = Math.min(255, I[1] * m);
          rgb[o * 3 + 2] = Math.min(255, I[2] * m);
        }
      }
    }
  }
}

// ------------------------------------------------------------------ letters (3 x 5) and the PNG
const FONT = {
  ' ': '00000', '.': '00002', ':': '02020', '-': '00700', '/': '11244', '+': '02720', '=': '07070', ',': '00024', '_': '00007', '·': '00200', '(': '24442', ')': '21112', '>': '42124', '|': '22222', '%': '51245', '?': '71202',
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717',
  a: '25755', b: '65656', c: '34443', d: '65556', e: '74647', f: '74644', g: '34553', h: '55755', i: '72227', j: '11152', k: '55655', l: '44447', m: '57755', n: '65555', o: '25552', p: '65644', q: '25573', r: '65655', s: '34216', t: '72222', u: '55557', v: '55552', w: '55775', x: '55255', y: '55222', z: '71247',
};
export class Page {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.rgb = new Uint8Array(w * h * 3).fill(8);
  }

  text(s, x, y, col = [235, 235, 235], k = 2) {
    for (const ch of String(s).toLowerCase()) {
      const g = FONT[ch] ?? FONT['?'];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if ((parseInt(g[r], 16) >> (2 - c)) & 1) this.box(x + c * k, y + r * k, k, k, col);
      x += 4 * k;
    }
  }

  box(x, y, w, h, col) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.rgb.set(col, (j * this.w + i) * 3);
  }

  put(tile, x, y) {
    for (let j = 0; j < tile.h && y + j < this.h; j++) this.rgb.set(tile.rgb.subarray(j * tile.w * 3, (j + 1) * tile.w * 3), ((y + j) * this.w + x) * 3);
  }

  png() {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) Buffer.from(this.rgb.buffer, y * this.w * 3, this.w * 3).copy(raw, y * (this.w * 3 + 1) + 1);
    const chunk = (t, d) => {
      const b = Buffer.alloc(12 + d.length);
      b.writeUInt32BE(d.length, 0);
      b.write(t, 4, 'latin1');
      d.copy(b, 8);
      b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)) >>> 0, 8 + d.length);
      return b;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.w, 0);
    head.writeUInt32BE(this.h, 4);
    head[8] = 8;
    head[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
  }
}

/** The hidden drake's bones over the picture (what the fight reads). */
function bonesOf(d, R) {
  const pt = d.rig.pt, a = (v) => [v.x, v.y, v.z], seg = (p, q, c) => R.line(a(p), a(q), c);
  const blue = [255, 60, 255], amber = [80, 255, 120], mid = [255, 240, 80];
  const N = d.rig.neck.p, T = d.rig.tail.p;
  for (let i = 0; i + 1 < N.length; i++) seg(N[i], N[i + 1], mid);
  for (let i = 0; i + 1 < T.length; i++) seg(T[i], T[i + 1], mid);
  seg(pt.hips, pt.chest, mid);
  seg(pt.head, pt.mouth, [255, 90, 60]);
  pt.arms.forEach((A, k) => { const c = k ? blue : amber; seg(A.shoulder, A.elbow, c); seg(A.elbow, A.wrist, c); seg(A.wrist, A.toe, c); });
  pt.legs.forEach((L, k) => { const c = k ? blue : amber; seg(L.hip, L.knee, c); seg(L.knee, L.ankle, c); seg(L.ankle, L.toe, c); });
}

async function main() {
  const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
  const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  const num = (k, d) => (opt[k] === undefined ? d : Number(opt[k])), list = (k, d) => (typeof opt[k] === 'string' ? opt[k].split(',').filter(Boolean) : d);
  const out = path.resolve(opt.out ?? path.join('.moves', 'overhaul', 'sheet'));
  fs.mkdirSync(out, { recursive: true });
  const S = await makeStage({ root: path.resolve(opt.root ?? REPO), query: typeof opt.query === 'string' ? opt.query : '' });
  const looks = list('looks', ['0', 'a']), views = list('views', ['right', 'front']).filter((v) => VIEWS[v]);
  const [tw, th] = String(opt.tile ?? '300x200').split('x').map(Number), half = num('half', 9), mid = num('mid', 4.9), every = num('every', 6), cols = num('cols', 6), sheets = num('sheets', 2);
  const jobs = [...list('moves', []).map((name) => ({ name })), ...list('states', []).map((state) => ({ state }))];
  const phases = String(opt.phase ?? '1').split(',').map(Number), hide = list('hide', []).length ? new RegExp(`^(${list('hide', []).join('|')})`) : null;
  // the picture's middle [x, y, z]; `mid` the height it keeps while he is on the ground
  const middle = (d) => {
    const { hips: h, chest: c, head: q } = d.rig.pt, T = d.rig.tail.p, t = T[Math.floor(T.length / 2)];
    if (opt.follow === 'neck') return [(c.x + q.x) / 2, (c.y + q.y) / 2 + 0.8, (c.z + q.z) / 2];
    if (opt.follow === 'hind') return [h.x, Math.max(2.2, h.y - 1.6), h.z];
    if (opt.follow === 'tail') return [t.x, Math.max(2, t.y), t.z];
    const y = h.y * 0.4 + c.y * 0.6, on = opt.follow === 'root' ? [d.position.x, d.position.z] : [h.x * 0.4 + c.x * 0.6, h.z * 0.4 + c.z * 0.6];
    return [on[0], mid + Math.max(0, y - mid * 1.5), on[1]];
  };
  for (const j of jobs) for (const phase of phases) {
    const shots = new Map(); // frame -> { label, rows: { look: { view: tile } } }
    for (const look of looks) {
      S.look('anatomy', look);
      // (the same take as the meter's: its fight, its stand first, its random stream)
      const seed = num('seed', 1), st = await S.open({ seed: seed * 100 + phase, real: !!opt.real }), d = st.d, skin = new Skin(d);
      if (!opt.real) st.play({ state: 'stand', phase });
      const take = `${j.name ?? '=' + j.state}-P${phase}`;
      Math.random = S.mulberry32((seed * 7919 + [...take].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) >>> 0);
      let k = -1, yaw0 = null;
      st.play({ ...j, phase, dist: num('dist'), ang: num('ang', 0), each: (i, label) => {
        if (label === 'pre') return;
        k++;
        yaw0 ??= d.yaw;
        if (k < num('from', 0) || k > num('to', 1e9) || (k - num('from', 0)) % every) return;
        const V = skin.bend(), a = d.brain.action, on = middle(d);
        const s = shots.get(k) ?? { k, label: `f${k} ${(k / 60).toFixed(2)} ${a ? a.phase ?? '' : label}`, rows: {} };
        s.rows[look] = {};
        for (const v of views) {
          const R = new Raster(tw, th), [y, p] = VIEWS[v];
          R.view({ center: [on[0], p > 0.5 && !(opt.follow && opt.follow !== 'root') ? 1 : on[1], on[2]], yaw: yaw0 + y, pitch: p, half });
          R.floor();
          R.mesh(V, skin.tri, skin.part, hide);
          if (opt.rig) bonesOf(d, R);
          R._s = null;
          s.rows[look][v] = R;
        }
        shots.set(k, s);
      } });
    }
    const all = [...shots.values()], rows = looks.length * views.length, per = cols * Math.max(1, num('strips', rows > 2 ? 1 : 2)), cap = per * sheets;
    const pick = all.length > cap ? Array.from({ length: cap }, (_, i) => all[Math.round((i * (all.length - 1)) / (cap - 1))]) : all;
    for (let q = 0; q * per < pick.length; q++) {
      const part = pick.slice(q * per, (q + 1) * per), ns = Math.ceil(part.length / cols), P = new Page(cols * tw, 18 + ns * (14 + rows * th));
      const nm = `${j.name ?? 'state-' + j.state}-P${phase}`;
      P.text(`${nm}   rows ${looks.map((l) => views.map((v) => `${l === '0' ? 'today' : l} ${v}`).join(', ')).join(', ')}${pick.length > per ? '   part ' + (q + 1) : ''}${opt.tag ? '   ' + opt.tag : ''}`, 4, 4);
      part.forEach((s, i) => {
        const x = (i % cols) * tw, y = 18 + Math.floor(i / cols) * (14 + rows * th);
        P.text(s.label, x + 3, y + 2, [160, 200, 255]);
        looks.forEach((l, a) => views.forEach((v, b) => { const t = s.rows[l]?.[v]; if (t) P.put(t, x, y + 14 + (a * views.length + b) * th); }));
        P.box(x, y, 1, 14 + rows * th, [40, 48, 58]);
      });
      const f = path.join(out, `${nm}${opt.suffix ? '-' + opt.suffix : ''}${pick.length > per ? '-' + (q + 1) : ''}.png`);
      fs.writeFileSync(f, P.png());
      process.stdout.write(f + '\n');
    }
  }
  if (S.errors.length) process.stdout.write('errors: ' + S.errors.slice(0, 4).join('\n') + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) await main();
