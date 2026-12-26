import * as THREE from 'three';
import { clamp, listOf } from '../../../core/math.js';
import { sheetOffset } from '../../player/heroGeo.js';

// WHAT THE DRAWN CLOTH HANGS ON AND IS CUT FROM (drawnCloth.js): his joints, his limbs as cloth meets them, and the sheets that
// hang on him: the build's own panels and streamers (Sheet), or what hangs of a model that ships whole (Cut), its net measured
// off the model's own vertices, so that at rest every one of them is where the owner has it.

const lerp = (a, b, t) => a + (b - a) * t;
const _v = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _n3 = new THREE.Matrix3();
/** Points all over a triangle (three [x, y, z]), `step` m apart; a smaller one: its middle. */
function spread(a, b, c, step, to) {
  const far = (p, q) => Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2), on = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  let l = far(a, b), m = far(b, c), n = far(c, a);
  // (a, b: its longest side)
  if (m >= l && m >= n) [a, b, c, l, m, n] = [b, c, a, m, n, l];
  else if (n > l) [a, b, c, l, m, n] = [c, a, b, n, l, m];
  if (l <= step) return void to.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]);
  const s = (l + m + n) / 2, high = (2 * Math.sqrt(Math.max(0, s * (s - l) * (s - m) * (s - n)))) / l, rows = Math.max(1, Math.ceil(high / step));
  for (let r = 0; r <= rows; r++) {
    const p = on(a, c, r / rows), q = on(b, c, r / rows), k = Math.ceil((l * (1 - r / rows)) / step);
    for (let i = 0; i <= k; i++) to.push(k ? on(p, q, i / k) : p);
  }
}

// ---------------------------------------------------------------- where his joints are
/** The joints asked for and all above them, in his root's space (metres of the model, the floor level): position and turn. The
 *  scene's own matrices carry the camera's lean and his size. */
export class Bones {
  constructor(root) {
    this.root = root;
    this.list = [];
    this.of = new Map();
  }

  add(j) {
    if (!j || j === this.root) return null;
    let b = this.of.get(j);
    if (b) return b;
    const p = this.add(j.parent);
    b = { j, p, m: new Float64Array(12), self: j.updateMatrix !== THREE.Object3D.prototype.updateMatrix };
    this.of.set(j, b);
    this.list.push(b);
    return b;
  }

  /** Halfway between two of them (his thighs, right and left): what is sewn to both, the seat of his trousers. As they part it is
   *  stretched from one to the other: `half` m wide each side when they hang side by side. */
  mid(a, c, half) {
    const b = { j: a, of: [this.add(a), this.add(c)], half, apart: c.position.distanceTo(a.position), m: new Float64Array(12) };
    this.list.push(b);
    return b;
  }

  pose() {
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const b = L[i], m = b.m;
      if (b.of) {
        const p = b.of[0].m, q = b.of[1].m, D = 0.15;
        let u = p[1] + q[1], v = p[5] + q[5], w = p[9] + q[9], l = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
        u *= l; v *= l; w *= l;
        // (from the one to the other, a hand's length down them)
        let x = q[3] - p[3] - D * (q[1] - p[1]), y = q[7] - p[7] - D * (q[5] - p[5]), z = q[11] - p[11] - D * (q[9] - p[9]);
        const d = x * u + y * v + z * w;
        x -= u * d; y -= v * d; z -= w * d;
        const g = Math.sqrt(x * x + y * y + z * z) || 1e-6;
        x /= g; y /= g; z /= g;
        l = b.half / (b.half + Math.max(0, g - b.apart) / 2);
        m[0] = x * l; m[4] = y * l; m[8] = z * l;
        m[1] = u; m[5] = v; m[9] = w;
        m[2] = y * w - z * v; m[6] = z * u - x * w; m[10] = x * v - y * u;
        for (let k = 3; k < 12; k += 4) m[k] = (p[k] + q[k]) / 2;
        continue;
      }
      const q = b.j.quaternion, t = b.j.position;
      if (b.self) b.j.updateMatrix(); // (a joint between two others: it poses itself)
      const x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const a0 = 1 - yy - zz, a1 = xy - wz, a2 = xz + wy, a4 = xy + wz, a5 = 1 - xx - zz, a6 = yz - wx, a8 = xz - wy, a9 = yz + wx, a10 = 1 - xx - yy;
      if (!b.p) {
        m[0] = a0; m[1] = a1; m[2] = a2; m[3] = t.x;
        m[4] = a4; m[5] = a5; m[6] = a6; m[7] = t.y;
        m[8] = a8; m[9] = a9; m[10] = a10; m[11] = t.z;
        continue;
      }
      const P = b.p.m;
      for (let r = 0; r < 12; r += 4) {
        const u = P[r], v = P[r + 1], k = P[r + 2];
        m[r] = u * a0 + v * a4 + k * a8;
        m[r + 1] = u * a1 + v * a5 + k * a9;
        m[r + 2] = u * a2 + v * a6 + k * a10;
        m[r + 3] = u * t.x + v * t.y + k * t.z + P[r + 3];
      }
    }
  }
}

// ---------------------------------------------------------------- his limbs, as cloth meets them
const NK = 11, NQ = 15, DIRS = 24, SECT = 16, FINE = 128, REACH = 0.4; // (how fine, and how far out, its outline is measured)
const EX = Float64Array.from({ length: DIRS }, (_, i) => Math.sin((i / DIRS) * Math.PI * 2));
const EZ = Float64Array.from({ length: DIRS }, (_, i) => Math.cos((i / DIRS) * Math.PI * 2));
/** The direction a sheet hangs in (rad round him, 0 his front, + his left), as one of DIRS. */
const dirOf = (a) => ((Math.round((a / (Math.PI * 2)) * DIRS) % DIRS) + DIRS) % DIRS;

/**
 * One limb of his, measured off the mesh that is drawn: seen from each direction a sheet can hang in, how far out it stands (T:
 * by direction, how far along the bone, how far to the side). A point of cloth over it lies at least that far out.
 */
export class Limb {
  constructor(bone, name, pts, top, bot, hips = []) {
    // (every limb the same fields in the same order: they are read a few thousand times a frame)
    this.bone = bone;
    this.name = name;
    this.shin = name.startsWith('shin');
    this.foot = name.startsWith('foot');
    this.m = bone.m;
    this.top = this.bot = this.far = this.far2 = this.ks = this.qs = this.flat = this.s = 0.5;
    this.top = top;
    this.bot = bot;
    this.T = null;
    this.ok = false;
    this.up = null; // a shin's thigh
    this.up1 = 0;
    const trunk = /pelvis|spine|chest/.test(name);
    // its outline at NK heights: how far out in SECT directions about its middle there
    const cx = new Float64Array(NK), cz = new Float64Array(NK), R = new Float64Array(NK * SECT), step = (top - bot) / (NK - 1), has = [];
    const box = Array.from({ length: NK }, () => [9, -9, 9, -9, 0]), count = new Uint16Array(NK * SECT * FINE), all = new Uint16Array(NK * SECT);
    /** The heights a point is near: f(k). */
    const at = (y, f) => {
      const e = (top - y) / step;
      for (let k = Math.max(0, Math.ceil(e - 0.6)); k <= e + 0.6 && k < NK; k++) f(k);
    };
    for (const [x, y, z] of pts) at(y, (k) => {
      const b = box[k];
      if (x < b[0]) b[0] = x;
      if (x > b[1]) b[1] = x;
      if (z < b[2]) b[2] = z;
      if (z > b[3]) b[3] = z;
      b[4]++;
    });
    // (what turns in it: discs, as far as they reach before and behind)
    const turn = hips.flatMap(([x, y0, z, r]) => box.map((_, k) => [k, x, z, r * r - (top - k * step - y0) ** 2])).filter((q) => q[3] > 0);
    for (const [k, x, z, q] of turn) {
      const b = box[k], r = Math.sqrt(q);
      b[0] = Math.min(b[0], x);
      b[1] = Math.max(b[1], x);
      b[2] = Math.min(b[2], z - r);
      b[3] = Math.max(b[3], z + r);
      b[4] += 6;
    }
    box.forEach((b, k) => ((cx[k] = (b[0] + b[1]) / 2), (cz[k] = (b[2] + b[3]) / 2)));
    for (const [x, y, z] of pts) at(y, (k) => {
      const u = x - cx[k], v = z - cz[k], s = k * SECT + sectorOf(u, v);
      count[s * FINE + Math.min(FINE - 1, (Math.sqrt(u * u + v * v) / REACH) * FINE | 0)]++;
      all[s]++;
    });
    for (let k = 0; k < NK; k++) {
      if (box[k][4] < 6) continue;
      for (let s = k * SECT; s < (k + 1) * SECT; s++) {
        // (all but the furthest few hairs of it; a jacket is in layers)
        let left = Math.floor((all[s] - 1) * (trunk ? 0.015 : 0.025)) + 1, f = FINE;
        while (all[s] && left > 0) left -= count[s * FINE + --f];
        R[s] = all[s] ? ((f + 0.5) / FINE) * REACH : 0;
      }
      for (const [j, x, z, q] of turn) if (j === k) for (let n = -8; n <= 8; n++) {
        const u = x - cx[k], v = z + (Math.sqrt(q) * n) / 8 - cz[k], s = k * SECT + sectorOf(u, v);
        R[s] = Math.max(R[s], Math.sqrt(u * u + v * v));
      }
      // (a direction nothing of it lies in: between its neighbours)
      for (let n = 0; n < SECT; n++) for (let s = 0; s < SECT; s++) if (!R[k * SECT + s]) {
        const a = R[k * SECT + ((s + 1) % SECT)], b = R[k * SECT + ((s + SECT - 1) % SECT)];
        if (a && b) R[k * SECT + s] = (a + b) / 2;
        else if (n > 4 && (a || b)) R[k * SECT + s] = (a || b) * 0.9;
      }
      has.push(k);
    }
    this.ok = has.length > 1;
    if (!this.ok) return;
    for (let k = 0; k < NK; k++) if (!has.includes(k)) {
      // (a gap: between its neighbours; past its ends: a round end)
      const a = Math.max(-1, ...has.filter((q) => q < k)), b = Math.min(99, ...has.filter((q) => q > k)), in2 = a >= 0 && b < 99, n = a >= 0 ? a : b, m = in2 ? b : n;
      const t = in2 ? (k - a) / (b - a) : 0, f = in2 ? 1 : Math.max(0.35, 1 - 0.3 * Math.abs(n - k));
      cx[k] = lerp(cx[n], cx[m], t);
      cz[k] = lerp(cz[n], cz[m], t);
      for (let s = 0; s < SECT; s++) R[k * SECT + s] = lerp(R[n * SECT + s], R[m * SECT + s], t) * f;
    }
    let far = 0;
    for (let k = 0; k < NK; k++) for (let s = 0; s < SECT; s++) far = Math.max(far, R[k * SECT + s] + Math.hypot(cx[k], cz[k]));
    this.far = far += 0.03;
    this.far2 = far * far;
    this.ks = (NK - 1) / (top - bot);
    this.qs = (NQ - 1) / (2 * far);
    const T = (this.T = new Float64Array(DIRS * NK * NQ)), A = new Float64Array(SECT + 1), E = new Float64Array(SECT + 1);
    for (let d = 0; d < DIRS; d++) for (let k = 0; k < NK; k++) {
      for (let s = 0; s <= SECT; s++) {
        // (its outline from there: to the side, out)
        const r = R[k * SECT + (s % SECT)], x = cx[k] + SX[s % SECT] * r, z = cz[k] + SZ[s % SECT] * r;
        A[s] = x * EZ[d] - z * EX[d];
        E[s] = x * EX[d] + z * EZ[d];
      }
      for (let q = 0; q < NQ; q++) {
        const l = -far + (2 * far * q) / (NQ - 1);
        let h = -9, gap = 9, edge = 0;
        for (let s = 0; s < SECT; s++) {
          const a = A[s] - l, b = A[s + 1] - l, c = a < 0 ? -a : a;
          if (a * b <= 0 && a !== b) {
            const e = E[s] - ((E[s + 1] - E[s]) * a) / (b - a);
            if (e > h) h = e;
          }
          if (c < gap) (gap = c), (edge = E[s]);
        }
        // (beside it: nothing holds the cloth there)
        T[(d * NK + k) * NQ + q] = h > -9 ? h : edge - 4 * gap;
      }
      // (over a shin, a foot or a forearm, no wider than two columns of a net are apart, cloth stands like a tent: it slopes
      // off to both sides)
      if (/shin|foot|fore/.test(name)) {
        const o = (d * NK + k) * NQ, was = T.slice(o, o + NQ);
        for (let q = 0; q < NQ; q++) for (let r = 0; r < NQ; r++) if (was[r] > 0) T[o + q] = Math.max(T[o + q], was[r] - (0.6 * Math.abs(q - r)) / this.qs);
      }
    }
  }

  /** The same limb of another body in the same clothes (a paper self). */
  on(bone) {
    return Object.assign(Object.create(Limb.prototype), this, { bone, m: bone.m });
  }
}
const SX = Float64Array.from({ length: SECT }, (_, s) => Math.cos(((s + 0.5) / SECT) * Math.PI * 2)), SZ = Float64Array.from({ length: SECT }, (_, s) => Math.sin(((s + 0.5) / SECT) * Math.PI * 2));
const sectorOf = (x, z) => Math.floor((((Math.atan2(z, x) / (Math.PI * 2)) % 1) + 1) % 1 * SECT) % SECT;

export const Q = new Float64Array(9);
/** (what `clear` is asked with goes in Q as well, and its answer: a number handed over in a call is an object made, some thousands a frame) */
export const AT = 3, PAD_OFF = 6, MOST = 7, DEEP = 8;
/** (the two flat sides of a foot that stands on its toes: a sheet behind it lies over its sole, one before it over its instep) */
export const SOLE = 30, INSTEP = 31;
const EASE = 1.5; // m a metre: at its ends a limb lets go of the cloth little by little
/** Brings Q (a point of cloth, from Q[AT] on in his root's space) out of a limb the way its sheet hangs, but for how deep it lies there
 *  as he is built (`gives[g]`), Q[PAD_OFF] m off it, Q[MOST] m in one go. Q[DEEP]: how deep it was (m; under 0: how far off it is, or -9). */
export function clear(b, dir, gives, g) {
  const m = b.m, dx = Q[0] + Q[AT] - m[3], dy = Q[1] + Q[AT + 1] - m[7], dz = Q[2] + Q[AT + 2] - m[11], give = gives[g], pad = Q[PAD_OFF], most = Q[MOST];
  const y = m[1] * dx + m[5] * dy + m[9] * dz;
  if (dir === SOLE || dir === INSTEP) {
    Q[DEEP] = through(b, m[0] * dx + m[4] * dy + m[8] * dz, y, m[2] * dx + m[6] * dy + m[10] * dz, dir, give - pad, most);
    return;
  }
  Q[DEEP] = -9;
  if (y > b.top || y < b.bot) return;
  const x = m[0] * dx + m[4] * dy + m[8] * dz, z = m[2] * dx + m[6] * dy + m[10] * dz;
  if (x * x + z * z > b.far2) return;
  if (dir > DIRS) dir = dirOf(Math.atan2(x, z));
  const ex = EX[dir], ez = EZ[dir], e = x * ex + z * ez, l = x * ez - z * ex, T = b.T;
  let fk = (b.top - y) * b.ks, fq = (l + b.far) * b.qs;
  const k = fk >= NK - 1 ? NK - 2 : fk | 0, q = fq >= NQ - 1 ? NQ - 2 : fq | 0, o = (dir * NK + k) * NQ + q;
  fk -= k;
  fq -= q;
  let h = (T[o] * (1 - fq) + T[o + 1] * fq) * (1 - fk) + (T[o + NQ] * (1 - fq) + T[o + NQ + 1] * fq) * fk - e + pad;
  if (!(h > give)) {
    Q[DEEP] = h - give;
    return;
  }
  // (behind a shin whose knee is bent is his thigh, not the shin's own far side)
  if (b.shin && h - give > 0.1) {
    const r = ((dir + DIRS / 2) % DIRS) * NK, far = T[(r + k) * NQ + NQ - 2 - q] * fq + T[(r + k) * NQ + NQ - 1 - q] * (1 - fq);
    if (e < -far - 0.03) return;
  }
  const end = (y - b.bot < b.top - y ? y - b.bot : b.top - y) * EASE;
  h = (h < end ? h : end) - give;
  Q[DEEP] = h;
  if (!(h > 0)) return;
  const p = h < most ? h : most;
  Q[0] += (m[0] * ex + m[2] * ez) * p;
  Q[1] += (m[4] * ex + m[6] * ez) * p;
  Q[2] += (m[8] * ex + m[10] * ez) * p;
}
/** Q out of a foot the short way, through its sole or its instep; (x, y, z) is where it is in the foot's own space. */
function through(b, x, y, z, side, give, most) {
  let h = (side === SOLE ? y - b.bot : b.top - y) - give;
  if (!(h > 0)) return h;
  const past = side === SOLE ? y - b.top : b.bot - y;
  if (past > 0.03 || x * x + z * z > b.far2) return -9;
  // (as far as its outline goes there, from the toes and from the heel; at its edge it lets go little by little)
  const T = b.T, r = clamp((b.top - y) * b.ks, 0, NK - 1), k = r >= NK - 1 ? NK - 2 : r | 0, fk = r - k, u = (x + b.far) * b.qs, q = u >= NQ - 1 ? NQ - 2 : u | 0, fq = u - q;
  const o = k * NQ + q, a = o + (DIRS / 2) * NK * NQ - q + NQ - 2 - q;
  const fore = (T[o] * (1 - fq) + T[o + 1] * fq) * (1 - fk) + (T[o + NQ] * (1 - fq) + T[o + NQ + 1] * fq) * fk - z;
  const back = (T[a + 1] * (1 - fq) + T[a] * fq) * (1 - fk) + (T[a + NQ + 1] * (1 - fq) + T[a + NQ] * fq) * fk + z;
  h = Math.min(h, 2 * Math.min(fore, back), (0.03 - past) * 4);
  if (!(h > 0)) return h;
  const p = (h < most ? h : most) * (side === SOLE ? -1 : 1), m = b.m;
  Q[0] += m[1] * p;
  Q[1] += m[5] * p;
  Q[2] += m[9] * p;
  return h;
}

/** How far a limb lies rather than stands (b.flat, 0..1), and which side of it is up: once a frame. */
export function lies(b) {
  const m = b.m, s = 1 - m[5] * m[5];
  b.flat = smooth(0.4, 0.7, s);
  if (b.flat > 0) (b.s = Math.sqrt(s)), (b.up1 = dirOf(Math.atan2(m[4], m[6])));
  return b.flat > 0;
}
/** How high such a limb reaches over (x, z) of his root's space (m), or -9: what comes down on it from above turns out before it is
 *  there, as it does over the floor. */
export function topOf(b, x, z) {
  const m = b.m, { s, T, up1: dir } = b, rx = x - m[3], rz = z - m[11], ex = EX[dir], ez = EZ[dir];
  const y = ((rx * m[1] + rz * m[9]) / s + 0.08 * m[5]) / s, l = rx * (m[0] * ez - m[2] * ex) + rz * (m[8] * ez - m[10] * ex), past = y > b.top ? y - b.top : y < b.bot ? b.bot - y : 0;
  // (its two sides are steep, no step)
  const wide = l > b.far ? l - b.far : l < -b.far ? -b.far - l : 0;
  if (past > 0.12 || wide > 0.07) return -9;
  let fk = clamp((b.top - y) * b.ks, 0, NK - 1), fq = clamp((l + b.far) * b.qs, 0, NQ - 1);
  const k = fk >= NK - 1 ? NK - 2 : fk | 0, q = fq >= NQ - 1 ? NQ - 2 : fq | 0, o = (dir * NK + k) * NQ + q;
  fk -= k;
  fq -= q;
  let h = (T[o] * (1 - fq) + T[o + 1] * fq) * (1 - fk) + (T[o + NQ] * (1 - fq) + T[o + NQ + 1] * fq) * fk;
  h -= 3 * wide;
  // (its two ends are round)
  if (past > 0) h = past < h ? Math.sqrt(h * h - past * past) : Math.min(h, 0) - 4 * Math.max(0, past - Math.max(0, h));
  return m[7] + y * m[5] + h * s;
}

// ---------------------------------------------------------------- a sheet of the build's
const _f = [0, 0];
/** One sheet of cloth as it is built: a stretch of a cone (heroGeo.js skirtSheet) hung from `base`, its upper and its lower
 *  half on the old joints `segs`. (s, d): how far across (0..1), how far down (m). */
class Sheet {
  constructor(o) {
    Object.assign(this, { skew: 0, slant: 0, ext: 0, cone: 0.25, strips: null, cols: 3 }, o);
    this.w0 = this.w[0];
    this.L0 = this.len[0];
    this.L = this.len[0] + this.len[1];
    this.M = [new Float64Array(12), new Float64Array(12)];
    if (this.lanes) this.cols = this.lanes.length; // (ribbons side by side: a strip each, { x, w, len })
  }

  width(d, c = 0) {
    const { w, L0, L } = this;
    if (this.lanes) return this.lanes[c].w;
    return d < L0 ? lerp(w[0], w[1], Math.max(0, d) / L0) : lerp(w[1], w[2], Math.min(1, (d - L0) / (L - L0)));
  }

  /** How far down the column at `s` goes. */
  deep(s) {
    if (this.lanes) return this.lanes[Math.round(clamp(s, 0, 1) * (this.cols - 1))].len;
    return this.L + this.ext + this.slant * (this.skew < 0 ? 1 - s : s);
  }

  /** The angle round the cone at (s, d). */
  angle(s, d) {
    const w = this.width(d);
    return ((s - 0.5) * w + sheetOffset(w, this.w0, this.skew)) / (this.R0 + this.cone * d);
  }

  /** The way column `c` faces, round his joint (rad, 0 his front, + his left). */
  way(c) {
    if (this.lanes) return this.az;
    const s = this.cols > 1 ? c / (this.cols - 1) : 0.5;
    return this.az + this.angle(s, this.deep(s) * 0.6);
  }

  /** Its net's points at (column c, N stretches), each in the space of the half it hangs on. */
  net(N) {
    const n = (N + 1) * this.cols;
    this.N = N;
    this.lo = new Float64Array(n * 3);
    this.half = new Uint8Array(n);
    for (let c = 0; c < this.cols; c++) for (let j = 0; j <= N; j++) {
      const s = this.cols > 1 ? c / (this.cols - 1) : 0.5, d = (this.deep(s) * j) / N, i = j * this.cols + c, h = d > this.L0 ? 1 : 0, R = this.R0 + this.cone * d, t = this.lanes ? this.lanes[c].x / R : this.angle(s, d);
      this.half[i] = h;
      this.lo[i * 3] = Math.sin(t) * R;
      this.lo[i * 3 + 1] = -(d - (h ? this.L0 : 0));
      this.lo[i * 3 + 2] = (Math.cos(t) - 1) * R;
    }
  }

  /** The net at rest, into P (the joint's space, C columns a row): the def's flare now, the sheet where a look has it. */
  lay(P, C, still, time) {
    const { lo, half, cols, M, c0 } = this;
    this.pose(still, time);
    for (let i = 0; i < half.length; i++) {
      const m = M[half[i]], x = lo[i * 3], y = lo[i * 3 + 1], z = lo[i * 3 + 2], o = (((i / cols) | 0) * C + c0 + (i % cols)) * 3;
      P[o] = m[0] * x + m[1] * y + m[2] * z + m[3];
      P[o + 1] = m[4] * x + m[5] * y + m[6] * z + m[7];
      P[o + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
    }
  }

  /** Its two halves where they hang at rest (M: each one's space -> the joint's). */
  pose(still, time) {
    const f = this.flare(still, time), B = this.base.position, q = this.base.quaternion, k = this.joint.scale.x, L0 = this.L0;
    // (a sheet is turned about its own upright only)
    const sy = 2 * (q.w * q.y + q.x * q.z), cy = 1 - 2 * (q.y * q.y + q.x * q.x), l = 1 / (Math.hypot(sy, cy) || 1), sn = sy * l, cs = cy * l;
    for (let h = 0; h < 2; h++) {
      const m = this.M[h], s = -Math.sin(f[h]), c = Math.cos(f[h]), y = h ? -L0 * Math.cos(f[0]) : 0, z = h ? L0 * Math.sin(f[0]) : 0;
      m[0] = cs * k; m[1] = s * sn * k; m[2] = c * sn * k; m[3] = (B.x + z * sn) * k;
      m[4] = 0; m[5] = c * k; m[6] = -s * k; m[7] = (B.y + y) * k;
      m[8] = -sn * k; m[9] = s * cs * k; m[10] = c * cs * k; m[11] = (B.z + z * cs) * k;
    }
  }

  /** The resting turn of its two halves off hanging (rad, + out), as the old solver has it: `still` 1 standing, 0 going. */
  flare(still, time) {
    const D = this.def, S = this.stream, i = this.i, o = _f;
    if (D) {
      const b = (D.breeze ?? BREEZE[i] ?? 0.03) * still, f = D.flare ?? 0.3, g = (D.idleFlare ?? IDLE[i] ?? 0) * still;
      o[0] = Math.atan(f + b + g);
      o[1] = Math.atan(f + b + g * 0.7);
    } else {
      const bz = S.breeze, r = S.ripple;
      const f = (S.out ?? 0.36) + (bz ? bz[0] * still * (0.5 + 0.5 * Math.sin(time * bz[1] + i * 1.3)) : 0);
      for (let s = 0; s < 2; s++) {
        o[s] = Math.atan(f + (r ? r[0] * (0.5 + 0.5 * Math.sin(time * r[2] + i * 1.3 - s * r[3])) : 0));
        if (S.inMax) o[s] = Math.max(o[s], -S.inMax[s]);
      }
    }
    return o;
  }

  /** What is drawn of it: { mesh, shape (its geometry, a board's in stretches), n, key, list (null: all of it is cloth),
   *  each(f): f(i, its place at rest, its normal, s, r) }. */
  pieces() {
    const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), cut = new Map();
    return this.meshes.map(({ mesh, half, to, key }) => [mesh, half, to, mesh.geometry.id + ':' + half + ':' + key]).map(([mesh, half, to, key]) => {
      const shape = cut.get(key) ?? cut.set(key, this._fine(mesh.geometry, half, to)).get(key);
      return { mesh, shape, key, n: shape.attributes.position.count,
      each: (f) => {
        const P = shape.attributes.position, R = shape.attributes.normal, m = this.M[half];
        nm.getNormalMatrix(to);
        for (let i = 0; i < P.count; i++) {
          p.fromBufferAttribute(P, i).applyMatrix4(to);
          if (R) n.fromBufferAttribute(R, i).applyMatrix3(nm);
          else n.set(0, 0, 1);
          const { x, y, z } = p, d = -y + (half ? this.L0 : 0), Rd = Math.max(0.02, this.R0 + this.cone * d), w = this.width(d);
          let s = clamp((Math.atan2(x, z + Rd) * Rd - sheetOffset(w, this.w0, this.skew)) / w + 0.5, -0.25, 1.25), l = 0;
          if (this.lanes) {
            this.lanes.forEach((t, k) => (l = Math.abs(x - t.x) < Math.abs(x - this.lanes[l].x) ? k : l));
            const t = this.lanes[l];
            s = (2 * l + clamp((x - t.x) / t.w + 0.5, 0, 0.999)) / (2 * this.cols - 1);
          }
          f(i, m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11],
            m[0] * n.x + m[1] * n.y + m[2] * n.z, m[4] * n.x + m[5] * n.y + m[6] * n.z, m[8] * n.x + m[9] * n.y + m[10] * n.z, s, d / (this.lanes ? this.lanes[l].len : this.deep(clamp(s, 0, 1))));
        }
      } };
    });
  }

  /** A board of the build's (nothing of it between its two ends) cut across at every stretch, so that it can bend; the rest is
   *  left as it is. Its own vertices come first. */
  _fine(geo, half, to) {
    const P = geo.attributes.position, y = Float32Array.from({ length: P.count }, (_, i) => _v.fromBufferAttribute(P, i).applyMatrix4(to).y), rows = [...new Set(Array.from(y, (v) => Math.round(v * 200)))].sort((a, b) => a - b), step = (this.L + this.ext) / this.N;
    if (!rows.some((v, i) => i && (v - rows[i - 1]) / 200 > 2 * step)) return geo;
    const A = Object.entries(geo.attributes).map(([name, a]) => ({ name, k: a.itemSize, v: Array.from({ length: P.count * a.itemSize }, (_, i) => a.getComponent((i / a.itemSize) | 0, i % a.itemSize)) })), h = Array.from(y), mid = new Map();
    let T = Array.from(geo.index?.array ?? Array.from({ length: P.count }, (_, i) => i));
    for (let k = 1; k < this.N; k++) {
      const at = (half ? this.L0 : 0) - k * step, next = [];
      /** The vertex where the edge a-b goes through it. */
      const on = (a, b) => {
        const key = a < b ? a + ':' + b : b + ':' + a;
        if (!mid.has(key)) {
          const t = (at - h[a]) / (h[b] - h[a]);
          mid.set(key, h.length);
          h.push(at);
          for (const { k: n, v } of A) for (let q = 0; q < n; q++) v.push(v[a * n + q] + (v[b * n + q] - v[a * n + q]) * t);
        }
        return mid.get(key);
      };
      for (let t = 0; t < T.length; t += 3) {
        const V = [T[t], T[t + 1], T[t + 2]], up = V.map((i) => h[i] - at > 1e-4), lo = V.map((i) => at - h[i] > 1e-4), n = up.filter(Boolean).length, m = lo.filter(Boolean).length;
        if (!n || !m) {
          next.push(...V);
          continue;
        }
        // (the corner alone on its side, or the one that lies on the cut, first)
        const i = n + m === 2 ? up.findIndex((u, q) => !u && !lo[q]) : n === 1 ? up.indexOf(true) : lo.indexOf(true), [a, b, c] = [V[i], V[(i + 1) % 3], V[(i + 2) % 3]];
        if (n + m === 2) {
          const e = on(b, c);
          next.push(a, b, e, a, e, c);
        } else {
          const e = on(a, b), f = on(a, c);
          next.push(a, e, f, e, b, c, e, c, f);
        }
      }
      T = next;
    }
    const g = new THREE.BufferGeometry();
    for (const { name, k, v } of A) g.setAttribute(name, new THREE.Float32BufferAttribute(v, k));
    return g.setIndex(T);
  }
}
/** The old solver's own breeze and idle flare of a panel that names none (player/anim.js). */
const BREEZE = [0.02, 0.025, 0.035, 0.035, 0.06, 0.05], IDLE = [0.01, 0.02, 0.07, 0.1, 0.09, 0.12];

// ---------------------------------------------------------------- what hangs of a model that ships whole
/**
 * The cloth of the shipped models, by kit: which of their vertices hang (their ink; `ring`: all round, from / to deg about the
 * joint's upright at rest, 0 his front, + his left; `arc`: only those there; `bits`: small loose pieces there of another ink;
 * `apart`: its long pieces are a strip each; `box`: x, y, z from / to, whole loose pieces inside it), from what height down (`top`, m on
 * the joint `on`; it takes over from his body over `ease` m), closed down to `tie`. `stray`: the ink of a part of that joint with
 * loose pieces nowhere near him (his model's fingertips, left hanging beside his knees): they are not drawn. `patch`: small loose
 * pieces down there, so many deg off his front to either side, are his trousers', cut out of them: they go with that thigh.
 */
const MODELS = {
  // the tunic's skirt, slit in front; his sash's two tails
  ascendant: [
    { kind: 'coat', on: 'spine', ink: /coat/, top: 0.03, ease: 0.08, ring: [-2.5, 357.5], tie: -0.13, cols: 17 },
    { kind: 'tail', on: 'spine', ink: /leather/, bits: /pants/, top: 0.05, ease: 0.05, arc: [8, 90], in: 0.1, cols: 1, apart: true },
  ],
  // the robe behind his trouser legs, and its flap between them
  sheathed: [
    { kind: 'coat', on: 'pelvis', part: 'pelvis', ink: /coat|lining/, top: 0.02, ease: 0.08, arc: [105, 255], cols: 9, patch: [40, 100] },
    { kind: 'coat', on: 'pelvis', part: 'pelvis', ink: /coat|lining/, top: 0.02, ease: 0.08, arc: [-39, 39], cols: 5 },
  ],
  halcyon: [{ kind: 'cape', on: 'chest', top: 0.19, cols: 13 }],
  // the tassels at his belt
  thousandFox: [
    { kind: 'tassel', on: 'pelvis', ink: /facing|hem|coat|shirt|skin/, box: [0.06, 0.16, -0.2, 0.08, 0.065, 0.15], top: 0.06, ease: 0.04, cols: 1, stray: /skin/ },
    { kind: 'tassel', on: 'pelvis', ink: /facing|hem|coat|shirt|skin/, box: [-0.2, -0.085, -0.23, 0.06, -0.21, -0.12], top: 0.04, ease: 0.03, cols: 1 },
  ],
};
const DEG = Math.PI / 180;
/** In a list sorted by `k`: the first of them not under `v`. */
function from(L, v, k) {
  let a = 0, b = L.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (L[m][k] < v) a = m + 1;
    else b = m;
  }
  return a;
}

/** Cloth of such a model: its net measured off its vertices. `parts`: [{ mesh or geo, n, list, p, q (its vertices' places and
 *  normals at rest, the joint's space), c (how far each is cloth), tris }]. */
class Cut {
  constructor(o, joint, parts) {
    Object.assign(this, { tie: 9, i: 0 }, o, { joint, parts });
    const pts = (this.pts = []);
    for (const { tris, p, c } of parts) for (let t = 0; t < tris.length; t += 3) {
      const [a, b, e] = [tris[t], tris[t + 1], tris[t + 2]];
      if (Math.min(c[a], c[b], c[e]) > 0.4) spread(p.subarray(a * 3, a * 3 + 3), p.subarray(b * 3, b * 3 + 3), p.subarray(e * 3, e * 3 + 3), this.cols === 1 ? 0.015 : 0.025, pts);
    }
    this.ok = pts.length > 20;
    if (!this.ok) return;
    pts.sort((a, b) => a[1] - b[1]);
    this.low = pts[0][1];
    if (this.cols === 1) this._cord();
    else this._sheet();
    this.L = Math.max(...this.hem);
  }

  /** Its middle line, by height. */
  _cord() {
    const { pts, top, low } = this, H = 12;
    this.hem = [top - low];
    this.crown = [top];
    this.mid = Array.from({ length: H + 1 }, (_, k) => {
      const y = top + ((low - top) * k) / H;
      let near = pts.slice(from(pts, y - 0.02, 1), from(pts, y + 0.02, 1));
      if (!near.length) near = [pts.reduce((a, b) => (Math.abs(a[1] - y) < Math.abs(b[1] - y) ? a : b))];
      return [near.reduce((a, p) => a + p[0], 0) / near.length, near.reduce((a, p) => a + p[2], 0) / near.length];
    });
    this.az = Math.atan2(this.mid[0][0], this.mid[0][1]);
  }

  /** Its two edges by height, each column's hem, and how far out it hangs everywhere. */
  _sheet() {
    const { pts, top, low, cols, ring } = this, H = 16;
    let sx = 0, sz = 0;
    for (const p of pts) {
      const r = Math.sqrt(p[0] * p[0] + p[2] * p[2]) || 1;
      sx += p[0] / r;
      sz += p[2] / r;
    }
    this.turn = ring ? ((ring[0] + ring[1]) / 2) * DEG : Math.atan2(sx, sz);
    const A = pts.map((p) => ({ a: this._round(Math.atan2(p[0], p[2])), y: p[1], r: Math.sqrt(p[0] * p[0] + p[2] * p[2]), s: 0 }));
    this.edge = Array.from({ length: H + 1 }, (_, k) => {
      if (ring) return [ring[0] * DEG, ring[1] * DEG];
      const y = top + ((low - top) * k) / H, h = Math.max(0.03, (0.7 * (top - low)) / H), L = A.slice(from(A, y - h, 'y'), from(A, y + h, 'y')).map((q) => q.a).sort((a, b) => a - b);
      return L.length > 3 ? [L[Math.floor(L.length * 0.01)], L[Math.floor(L.length * 0.99)]] : null;
    });
    for (let k = 1; k <= H; k++) this.edge[k] ??= this.edge[k - 1];
    for (let k = H - 1; k >= 0; k--) this.edge[k] ??= this.edge[k + 1];
    if (this.kind === 'cape') {
      // (over his shoulders it is as wide as below them: its edges start lower there)
      const k = Math.round(H * 0.2), [l, h] = this.edge[k];
      for (let i = 0; i < k; i++) this.edge[i] = [Math.min(l, this.edge[i][0]), Math.max(h, this.edge[i][1])];
    }
    for (const q of A) q.s = this._across(q.a, q.y);
    // (what is near each column, lowest first)
    const d = 1 / (cols - 1), near = (L, c, w) => L.filter((q) => Math.abs(q.s - c * d) < d * w || (ring && Math.abs(Math.abs(q.s - c * d) - 1) < d * w));
    this.A = Array.from({ length: cols }, (_, c) => near(A, c, 1.4));
    this.crown = [];
    this.hem = [];
    for (let c = 0; c < cols; c++) {
      const L = near(this.A[c], c, 0.6), some = L.length > 6;
      this.crown.push(some && this.kind === 'cape' ? Math.min(top, L[L.length - 1].y) : top);
      this.hem.push(some ? this.crown[c] - L[0].y : 0);
    }
    // (nothing of it hangs there: as long as its neighbours)
    for (let n = 0; n < cols; n++) for (let c = 0; c < cols; c++) if (!this.hem[c]) this.hem[c] = this.hem[(c + 1) % cols] || this.hem[(c + cols - 1) % cols];
  }

  _round(a) {
    return a - Math.PI * 2 * Math.round((a - this.turn) / (Math.PI * 2));
  }

  _edges(y) {
    const f = clamp((this.top - y) / (this.top - this.low), 0, 1) * (this.edge.length - 1), k = Math.min(this.edge.length - 2, f | 0), t = f - k, [a, b] = [this.edge[k], this.edge[k + 1]];
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  }

  _across(a, y) {
    const [l, h] = this._edges(y);
    return (a - l) / (h - l);
  }

  deep(s, of = this.hem) {
    const f = clamp(s, 0, 1) * (this.cols - 1), k = Math.min(this.cols - 2, f | 0);
    return this.cols === 1 ? of[0] : lerp(of[k], of[k + 1], f - k);
  }

  way(c) {
    if (this.cols === 1) return this.az;
    const [l, h] = this._edges(this.crown[c] - this.hem[c] * 0.6);
    return lerp(l, h, c / (this.cols - 1));
  }

  width() {
    return 0.05;
  }

  net(N) {
    const { cols, top } = this, n = (N + 1) * cols, k = this.joint.scale.x, P = (this.lo = new Float64Array(n * 3));
    if (cols === 1) {
      for (let j = 0; j <= N; j++) {
        const f = (j / N) * (this.mid.length - 1), a = Math.min(this.mid.length - 2, f | 0), t = f - a;
        P.set([lerp(this.mid[a][0], this.mid[a + 1][0], t) * k, (top - (this.hem[0] * j) / N) * k, lerp(this.mid[a][1], this.mid[a + 1][1], t) * k], j * 3);
      }
      return;
    }
    // how far out it hangs: the middle of what is there; where nothing is, between what is
    const R = new Float64Array(n), d = 1 / (cols - 1), at = (j, c) => R[j * cols + c];
    for (let c = 0; c < cols; c++) for (let j = 0; j <= N; j++) {
      const y = this.crown[c] - (this.hem[c] * j) / N, h = this.hem[c] / N;
      for (let w = 0.55; w < 1.4 && !at(j, c); w += 0.4) {
        const A = this.A[c], L = [];
        for (let i = from(A, y - h * w, 'y'); i < A.length && A[i].y < y + h * w; i++) {
          const e = Math.abs(A[i].s - c * d);
          if (e < d * w || (this.ring && Math.abs(e - 1) < d * w)) L.push(A[i].r);
        }
        if (L.length > 5) R[j * cols + c] = L.sort((a, b) => a - b)[Math.floor(L.length * 0.5)];
      }
    }
    this.A = this.pts = null;
    for (const j of [0, N]) for (let n2 = 0; n2 < cols; n2++) for (let c = 0; c < cols; c++) if (!at(j, c)) {
      const a = at(j, (c + 1) % cols), b = at(j, (c + cols - 1) % cols);
      if (a && b) R[j * cols + c] = (a + b) / 2;
      else if (n2 > 3 && (a || b)) R[j * cols + c] = a || b;
    }
    for (let c = 0; c < cols; c++) for (let j = 1; j < N; j++) if (!at(j, c)) {
      let e = j;
      while (e < N && !at(e, c)) e++;
      R[j * cols + c] = lerp(at(j - 1, c), at(e, c), 1 / (e - j + 1));
    }
    // (its folds are the vertices' own: the net goes through the middle of them)
    const T = R.slice();
    for (let c = 0; c < cols; c++) for (let j = 1; j <= N; j++) {
      const l = this.ring ? (c + cols - 2) % (cols - 1) : Math.max(0, c - 1), r = this.ring ? (c + 1) % (cols - 1) : Math.min(cols - 1, c + 1);
      const own = T[j * cols + c], up = T[(j - 1) * cols + c], dn = T[Math.min(N, j + 1) * cols + c];
      R[j * cols + c] = 0.4 * own + 0.15 * (up + dn) + 0.15 * (T[j * cols + l] + T[j * cols + r]);
    }
    for (let c = 0; c < cols; c++) for (let j = 0; j <= N; j++) {
      const y = this.crown[c] - (this.hem[c] * j) / N, [l, h] = this._edges(y), a = lerp(l, h, c * d), r = at(j, c);
      P.set([Math.sin(a) * r * k, y * k, Math.cos(a) * r * k], (j * cols + c) * 3);
    }
  }

  lay(P, C) {
    const { lo, cols, c0 } = this;
    for (let i = 0; i < lo.length / 3; i++) for (let k = 0; k < 3; k++) P[(((i / cols) | 0) * C + c0 + (i % cols)) * 3 + k] = lo[i * 3 + k];
  }

  pieces() {
    return [...this.parts, ...this.extra].map((b) => ({
      ...b,
      each: (f) => {
        const k = this.joint.scale.x;
        for (let q = 0; q < b.list.length; q++) {
          const i = q * 3, x = b.p[i], y = b.p[i + 1], z = b.p[i + 2], s = this.cols === 1 ? 0.5 : clamp(this._across(this._round(Math.atan2(x, z)), y), -0.1, 1.1);
          f(q, x * k, y * k, z * k, b.q[i], b.q[i + 1], b.q[i + 2], s, (this.deep(s, this.crown) - y) / this.deep(s));
        }
      },
    }));
  }
}

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** What hangs of the shipped model he wears, if it is one. */
function cutsOf(rig, kit) {
  const A = rig.root.userData.tripoSkin, H = rig.root.userData.halSkin, tween = rig.pelvis.children.some((c) => c.src?.isObject3D);
  if (!MODELS[kit] || !(A?.parts || H || tween)) return [];
  // (Halcyon's cape whole, and nothing of it on his boots or his elbows, before it is read: halcyon/tripo.js)
  if (H && !H.mended) H.mend?.(true), (H.free = false);
  if (H && !H.free) H.loose?.(true);
  const names = new Map(Object.entries(rig.materials ?? {}).map(([k, m]) => [m, k])), out = [];
  for (const o of MODELS[kit]) {
    const joint = rig[o.on], parts = [], extra = [];
    /** One geometry of it: `at(i, p, q)` a vertex's place and normal at rest on the joint, `is(i)` how far it is cloth (0..1). */
    const take = (what, geo, at, is, small) => {
      const n = geo.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n), I = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i);
      for (let i = 0; i < n; i++) {
        at(i, _v, _n);
        _v.toArray(P, i * 3);
        _n.toArray(N, i * 3);
        C[i] = is ? is(i) : smooth(o.top, o.top - o.ease, _v.y);
        const a = Math.atan2(_v.x, _v.z) / DEG;
        if (o.arc && ((((a - o.arc[0]) % 360) + 360) % 360 > o.arc[1] - o.arc[0] || Math.hypot(_v.x, _v.z) < o.in)) C[i] = 0;
      }
      if (o.box || small) {
        const L = loose(P, I), box = o.box;
        for (let i = 0; i < n; i++) {
          const { size, lo, hi } = L[i];
          if (small ? size > 40 || lo[1] < -0.68 : lo[0] < box[0] || hi[0] > box[1] || lo[1] < box[2] || hi[1] > box[3] || lo[2] < box[4] || hi[2] > box[5]) C[i] = 0;
          else if (box) C[i] = 1; // (all of it: its knot too)
        }
      }
      const list = [];
      for (let i = 0; i < n; i++) if (C[i] > 0) list.push(i);
      if (list.length < 8) return;
      parts.push({ ...what, n, list, ...pick(list, P, N, C, I) });
    };
    if (A?.parts) {
      const b = A.binv[A.joints.indexOf(joint)], nm = new THREE.Matrix3().getNormalMatrix(b);
      for (const q of A.parts) if (o.ink.test(q.mesh.name) || o.bits?.test(q.mesh.name)) take({ geo: q.geo, over: q }, q.geo, (i, v, m) => (v.fromArray(q.rest, i * 3).applyMatrix4(b), m.fromArray(q.restN, i * 3).applyMatrix3(nm)), null, !o.ink.test(q.mesh.name));
    } else if (H) {
      // (the cape's share of a vertex: its three joints are the last. From his shoulders down all of it hangs, whatever the model
      // bound it to: its edges went with his forearms, some of its hem with a boot. Of his gold only what is sewn to it)
      const j = H.joints.lastIndexOf(joint), b = H.maps[j], nm = new THREE.Matrix3().getNormalMatrix(b), K = H.wts.length / (H.rest.length / 3), cape = capeOf(H), share = (i) => {
        let c = 0, all = 0;
        for (let k = 0; k < K; k++) (all += H.wts[i * K + k]), (c += H.idx[i * K + k] >= j ? H.wts[i * K + k] : 0);
        return cape[i] ? Math.max(smooth(0.25, 0.75, c / all), smooth(1.38, 1.14, H.rest[i * 3 + 1])) : smooth(0.6, 0.9, c / all);
      };
      for (const q of H.parts) if (q.mat === 'cape' || q.mat === 'gold') take({ geo: q.geo, over: q }, q.geo, (i, v, m) => (v.fromArray(H.rest, q.src[i] * 3).applyMatrix4(b), m.fromArray(q.restN, i * 3).applyMatrix3(nm)), (i) => share(q.src[i]));
    } else {
      const from = restOf(joint, rig.body), legs = o.patch ? patches(rig, o, names) : null;
      rig.pelvis.traverse((m) => {
        if (!m.isMesh || m.userData.rigidBatch || !o.ink.test(names.get(m.material) ?? '')) return;
        const own = m.parent === rig.pelvis || m.parent === rig.spine || m.parent === rig.chest;
        if (!(own || (m.parent.src && [rig.pelvis, rig.spine, rig.chest].includes(m.parent.parent))) || (o.part && m.parent !== rig[o.part])) return;
        m.parent.updateMatrix();
        m.updateMatrix();
        const to = restOf(m.parent, rig.body).sub(from), P = m.geometry.attributes.position, R = m.geometry.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m.matrix);
        if (o.stray?.test(names.get(m.material)) && m.parent === joint) {
          const L = loose(P.array, m.geometry.index?.array ?? Array.from({ length: P.count }, (_, i) => i)), gone = Uint8Array.from(L, (b) => (b.lo[0] > 0.25 || b.hi[0] < -0.25 ? 1 : 0));
          if (gone.includes(1)) extra.push({ mesh: m, part: m.parent, to: m.matrix.clone().elements, n: P.count, list: [], c: [], gone });
        }
        take({ mesh: m, part: m.parent, to: m.matrix.clone().elements, legs: legs?.get(m) }, m.geometry, (i, v, q) => (v.fromBufferAttribute(P, i).applyMatrix4(m.matrix).add(to), q.fromBufferAttribute(R, i).applyMatrix3(nm).normalize()));
      });
    }
    for (const L of o.apart ? strips(parts) : [parts]) {
      const S = L.length ? new Cut(o, joint, L) : null;
      if (!S?.ok) continue;
      S.extra = extra.splice(0);
      // (Halcyon's own cape joints go with it: the letters' box reads them)
      const T = H ? rig.streamers?.find((t) => t.segs[0].parent.parent === joint) : null;
      if (T) Object.assign(S, { segs: T.segs, base: T.segs[0].parent, stream: T, i: rig.streamers.indexOf(T), L0: T.len[0] });
      out.push(S);
    }
  }
  return out;
}
/** Which vertices of his pelvis' cloth are patches of his trousers (MODELS `patch`): by mesh, 0 none, 1 the right leg's, 2 the left's. */
function patches(rig, { ink, patch }, names) {
  const L = rig.pelvis.children.filter((m) => m.isMesh && !m.userData.rigidBatch && ink.test(names.get(m.material) ?? '')), P = [], I = [], at = [];
  for (const m of L) {
    const A = m.geometry.attributes.position, X = m.geometry.index, k = P.length / 3;
    m.updateMatrix();
    for (let i = 0; i < A.count; i++) P.push(...listOf(_v.fromBufferAttribute(A, i).applyMatrix4(m.matrix)));
    for (let i = 0; i < (X ? X.count : A.count); i++) I.push(k + (X ? X.getX(i) : i));
    at.push(k);
  }
  const of = loose(P, I);
  return new Map(L.map((m, k) => [m, Uint8Array.from({ length: m.geometry.attributes.position.count }, (_, i) => {
    const { size, lo, hi } = of[at[k] + i], a = Math.atan2(lo[0] + hi[0], lo[2] + hi[2]) / DEG;
    return size < 80 && hi[1] < -0.3 && Math.abs(a) > patch[0] && Math.abs(a) < patch[1] ? (a < 0 ? 1 : 2) : 0;
  })]));
}
/** The inks of what is wide on a model's legs (Lu Wusheng's trousers): as he kneels it goes a hand's width through the floor. */
const WIDE = { sheathed: /pants|lining|hem|shirt/, thousandFox: /pants/, ascendant: /pants/ };
/** Those meshes of his: { mesh, part (the joint), p, q (its vertices and normals, that joint's space), far (which of them stand out
 *  furthest: the first to go under) }. */
export function widesOf(rig, kit) {
  const names = new Map(Object.entries(rig.materials ?? {}).map(([k, m]) => [m, k])), out = [];
  // (a skinned body's own: laid on the floor where they are written, drawnCloth.js lay)
  out.geos = WIDE[kit] ? (rig.root.userData.tripoSkin?.parts ?? []).filter((q) => WIDE[kit].test(q.mesh.name)).map((q) => q.geo) : [];
  if (!WIDE[kit] || !rig.pelvis.children.some((c) => c.src?.isObject3D)) return out;
  for (const s of ['R', 'L']) rig.legs[s].thigh.traverse((m) => {
    if (!m.isMesh || m.userData.rigidBatch || !WIDE[kit].test(names.get(m.material) ?? '')) return;
    m.updateMatrix();
    const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), far = new Set();
    _n3.getNormalMatrix(m.matrix);
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m.matrix).toArray(p, i * 3);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize().toArray(q, i * 3);
    }
    for (let k = 0; k < 42; k++) {
      const y = 1 - (2 * k + 1) / 42, r = Math.sqrt(1 - y * y), a = k * 2.399963, x = Math.cos(a) * r, z = Math.sin(a) * r;
      let b = 0;
      for (let i = 1; i < n; i++) if ((p[i * 3] - p[b * 3]) * x + (p[i * 3 + 1] - p[b * 3 + 1]) * y + (p[i * 3 + 2] - p[b * 3 + 2]) * z > 0) b = i;
      far.add(b);
    }
    out.push({ mesh: m, part: m.parent, n, p, q, far: Uint16Array.from(far) });
  });
  return out;
}
/** Which of Halcyon's vertices are his cape: what is of its ink, and the gold over his shoulders that it hangs from. */
function capeOf(H) {
  const out = new Uint8Array(H.rest.length / 3);
  for (const { mat, geo, src } of H.parts) {
    if (mat === 'cape') for (const i of src) out[i] = 1;
    if (mat !== 'gold') continue;
    const P = Float32Array.from({ length: src.length * 3 }, (_, i) => H.rest[src[(i / 3) | 0] * 3 + (i % 3)]);
    loose(P, geo.index ? geo.index.array : src.map((_, i) => i)).forEach((t, i) => t.size > 1000 && t.hi[1] > 1.4 && (out[src[i]] = 1));
  }
  return out;
}
/** The vertices `list` of some and the triangles that have all three. */
function pick(list, p, q, c, tris) {
  const at = new Int32Array(c.length).fill(-1), T = [], of = (B, k) => {
    const o = new Float32Array(list.length * k);
    for (let i = 0; i < list.length; i++) for (let n = 0; n < k; n++) o[i * k + n] = B[list[i] * k + n];
    return o;
  };
  for (let i = 0; i < list.length; i++) at[list[i]] = i;
  for (let t = 0; t + 2 < tris.length; t += 3) if (at[tris[t]] >= 0 && at[tris[t + 1]] >= 0 && at[tris[t + 2]] >= 0) T.push(at[tris[t]], at[tris[t + 1]], at[tris[t + 2]]);
  return { p: of(p, 3), q: of(q, 3), c: of(c, 1), tris: T };
}
/** The long pieces of it each by itself, a small bit with the nearest of them. */
function strips(parts) {
  const all = parts.map((b) => loose(b.p, b.tris)), long = [...new Set(all.flat())].filter((t) => t.hi[1] - t.lo[1] > 0.3), at = new Map(long.map((t) => [t, []]));
  parts.forEach((b, k) => all[k].forEach((t, i) => at.get(t)?.push(b.p.subarray(i * 3, i * 3 + 3))));
  const near = (p, t) => Math.min(...at.get(t).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))), of = new Map(long.map((t) => [t, t]));
  parts.forEach((b, k) => {
    const sum = new Map();
    all[k].forEach((t, i) => {
      if (of.has(t)) return;
      const S = sum.get(t) ?? long.map(() => 0);
      sum.set(t, S.map((x, j) => x + near(b.p.subarray(i * 3, i * 3 + 3), long[j])));
    });
    for (const [t, S] of sum) of.set(t, long[S.indexOf(Math.min(...S))]);
  });
  return long.map((t) => parts.map((b, k) => {
    const own = all[k].flatMap((q, i) => (of.get(q) === t ? [i] : []));
    return { ...b, list: own.map((i) => b.list[i]), ...pick(own, b.p, b.q, b.c, b.tris) };
  }).filter((b) => b.list.length));
}
const _n = new THREE.Vector3();
/** Where a joint is with nothing turned, from `top`. */
function restOf(j, top) {
  const v = new THREE.Vector3();
  for (let o = j; o && o !== top; o = o.parent) v.add(o.src ? o.src.position : o.position);
  return v;
}
/** One number for a place, 1 / `n` m fine (within 30 m). */
export const spot = (x, y, z, n) => (Math.round(x * n) * 65536 + Math.round(y * n)) * 65536 + Math.round(z * n);
/** Per vertex, the loose piece it is of: { size (vertices), lo, hi (its box) }. */
export function loose(P, I) {
  const n = P.length / 3, up = new Int32Array(n), key = new Map(), top = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (let i = 0; i < n; i++) {
    const k = spot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], 1000);
    up[i] = key.get(k) ?? i;
    if (!key.has(k)) key.set(k, i);
  }
  for (let t = 0; t + 2 < I.length; t += 3) (up[top(I[t + 1])] = top(I[t])), (up[top(I[t + 2])] = top(I[t]));
  const of = new Map();
  return Array.from({ length: n }, (_, i) => {
    const t = top(i), b = of.get(t) ?? { size: 0, lo: [9, 9, 9], hi: [-9, -9, -9] };
    of.set(t, b);
    b.size++;
    for (let k = 0; k < 3; k++) (b.lo[k] = Math.min(b.lo[k], P[i * 3 + k])), (b.hi[k] = Math.max(b.hi[k], P[i * 3 + k]));
    return b;
  });
}

/** What hangs on him, off his rig: his coat's panels, his streamers' sheets, or the cloth of the model he wears. */
export function sheetsOf(rig, kit) {
  const out = [];
  const hung = (segs, strips) => {
    const list = [];
    segs[0].traverse((o) => {
      if (!o.isMesh || o.userData.rigidBatch || !o.geometry?.attributes?.position) return;
      // (its place in the half it hangs on, the torn strips at their rest)
      const to = new THREE.Matrix4();
      let n = o, half = 0;
      for (; n && n !== segs[0] && n !== segs[1]; n = n.parent) {
        const T = strips?.find((q) => q.joint === n);
        if (T) _m4.makeRotationY(T.rest).setPosition(n.position);
        else _m4.compose(n.position, n.quaternion, n.scale);
        to.premultiply(_m4);
      }
      if (n === segs[1]) half = 1;
      list.push({ mesh: o, half, to, key: to.elements.map((x) => x.toFixed(4)).join() });
    });
    return list;
  };
  (rig.coat ?? []).forEach((C, i) => {
    const D = C.def, meshes = hung(C.segs, C.strips);
    if (!meshes.length) return;
    out.push(new Sheet({
      kind: 'coat', joint: C.anchor.parent, base: C.anchor, segs: C.segs, def: D, i, az: D.az, w: D.w, len: D.len, R0: C.r0, cone: D.cone ?? 0.25, skew: D.skew ?? 0, slant: D.slant ?? 0,
      ext: C.strips.length ? Math.max(...C.strips.map((t) => t.len)) * 0.9 : 0.02, meshes, cols: D.w[2] > 0.5 ? 5 : 3,
    }));
  });
  (rig.streamers ?? []).forEach((T, i) => {
    const base = T.segs[0].parent, j = base.parent, meshes = hung(T.segs, null).filter((m) => m.mesh.geometry.attributes.position.count > 3);
    if (!meshes.length) return;
    const on = j === rig.chest || j === rig.spine, wide = on && T.w?.[2] > 0.3;
    out.push(new Sheet({
      kind: wide ? 'cape' : on ? 'tail' : 'tassel', joint: j, base, segs: T.segs, stream: T, i, az: yawOf(base), w: wide ? T.w : flat(meshes), len: T.len,
      R0: wide ? T.wrap ?? roundOf(meshes) : 50, cone: wide ? 0.25 : 0, ext: 0.02, meshes, cols: wide ? (T.w[2] > 0.8 ? 7 : 3) : 1, lanes: wide || !on ? null : lanesOf(meshes, T.len[0]),
    }));
  });
  return [...out, ...cutsOf(rig, kit)];
}
const yawOf = (o) => 2 * Math.atan2(o.quaternion.y, o.quaternion.w);
/** How round a sheet is at its top (m), off its first row's two ends (its folds start inside them). */
function roundOf(meshes) {
  const P = meshes[0].mesh.geometry.attributes.position;
  let top = -9, k = 0;
  for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i));
  for (let i = 0; i < P.count; i++) if (P.getY(i) > top - 1e-4 && Math.abs(P.getX(i)) > Math.abs(P.getX(k))) k = i;
  const x = P.getX(k), z = P.getZ(k);
  return z < -1e-4 ? clamp((x * x + z * z) / (-2 * z), 0.06, 50) : 50;
}
/** Ribbons side by side on one joint (nothing of theirs overlaps): each one's middle, width and length (m), or null: it is one. */
function lanesOf(meshes, L0) {
  const L = [];
  for (const { mesh, to, half } of meshes) {
    const A = mesh.geometry.attributes.position, P = new Float32Array(A.count * 3);
    for (let i = 0; i < A.count; i++) _v.fromBufferAttribute(A, i).applyMatrix4(to).toArray(P, i * 3);
    for (const b of new Set(loose(P, mesh.geometry.index?.array ?? Array.from({ length: A.count }, (_, i) => i)))) {
      const a = { lo: b.lo[0], hi: b.hi[0], len: (half ? L0 : 0) - b.lo[1] }, same = L.filter((q) => q.lo < a.hi - 0.004 && a.lo < q.hi - 0.004);
      for (const q of same) (a.lo = Math.min(a.lo, q.lo)), (a.hi = Math.max(a.hi, q.hi)), (a.len = Math.max(a.len, q.len)), L.splice(L.indexOf(q), 1);
      L.push(a);
    }
  }
  return L.length > 1 ? L.sort((a, b) => a.lo - b.lo).map((q) => ({ x: (q.lo + q.hi) / 2, w: q.hi - q.lo, len: q.len })) : null;
}
/** A narrow strip's width, off what is drawn of it. */
function flat(meshes) {
  let x = 0.01;
  for (const { mesh, to } of meshes) {
    const P = mesh.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) x = Math.max(x, Math.abs(_v.fromBufferAttribute(P, i).applyMatrix4(to).x));
  }
  return [x * 2, x * 2, x * 2];
}

const LAST = { key: '', limbs: null }; // the limbs measured last, and off which meshes
/** His limbs and his trunk, measured off what is drawn on each joint (not the cloth). His arms are for a cape only, a hand is its arm's. */
export function limbsOf(rig, bones, sheets) {
  const J = new Map([[rig.pelvis, 'pelvis'], [rig.spine, 'spine'], [rig.chest, 'chest']]);
  for (const s of ['R', 'L']) J.set(rig.legs[s].thigh, 'thigh' + s).set(rig.legs[s].shin, 'shin' + s).set(rig.legs[s].foot, 'foot' + s);
  if (sheets.some((S) => S.kind === 'cape')) for (const s of ['R', 'L']) J.set(rig.arms[s].upper, 'arm' + s).set(rig.arms[s].fore, 'fore' + s);
  const pts = new Map([...J.values()].map((n) => [n, []])), A = rig.root.userData.tripoSkin, H = rig.root.userData.halSkin;
  const { R, L } = rig.legs, fork = R.thigh.position.clone().sub(L.thigh.position).multiplyScalar(0.5), seat = [];
  // (which vertices of what is drawn are cloth)
  const soft = new Map();
  let key = null;
  for (const S of sheets) for (const b of S.parts ?? []) {
    const k = b.geo ?? b.mesh, set = soft.get(k) ?? new Set();
    b.list.forEach((i, q) => b.c[q] > 0.5 && set.add(i));
    soft.set(k, set);
  }
  /** The triangles of a geometry on the limb their three corners are on: `at(i)` its name and place there, or null. */
  const skin = (geo, off, at) => {
    const I = geo.index, n = I ? I.count : geo.attributes.position.count, seen = new Map(), get = (i) => {
      if (!seen.has(i)) seen.set(i, off?.has(i) ? null : at(i));
      return seen.get(i);
    };
    for (let i = 0; i + 2 < n; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => get(I ? I.getX(i + k) : i + k));
      if (x && y && z && x.name === y.name && y.name === z.name) spread(x.p, y.p, z.p, 0.02, pts.get(x.name));
    }
  };
  /** The same of a skinned body: a triangle is a limb's its corners weigh on. `at(i)`: its rest place; `w(i, f)`: f(joint, weight). */
  const skinned = (geo, off, joints, maps, at, w) => {
    const I = geo.index, n = I ? I.count : geo.attributes.position.count, on = joints.map((j) => J.get(j)), sum = new Float64Array(joints.length), R = on.indexOf('thighR'), L = on.indexOf('thighL');
    for (let i = 0; i + 2 < n; i += 3) {
      const c = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k));
      if (c.some((v) => off?.has(v))) continue;
      sum.fill(0);
      for (const v of c) w(v, (j, x) => (sum[j] += x));
      // (the seat of his trousers goes with both legs; where two joints share the skin, at a hip or a knee, it is of both)
      if (sum[R] > 0.45 && sum[L] > 0.45) spread(...c.map((v) => listOf(_v.fromArray(...at(v)).applyMatrix4(maps[R]).add(fork))), 0.02, seat);
      else for (let j = 0; j < sum.length; j++) if (on[j] && sum[j] > 0.8) spread(...c.map((v) => listOf(_v.fromArray(...at(v)).applyMatrix4(maps[j]))), 0.02, pts.get(on[j]));
    }
  };
  if (A?.parts) {
    for (const q of A.parts) skinned(q.geo, soft.get(q.geo), A.joints, A.binv, (i) => [q.rest, i * 3], (i, f) => {
      for (let k = i * 4; k < i * 4 + 4; k++) f(q.ji[k], q.jw[k]);
    });
  } else if (H) {
    const K = H.wts.length / (H.rest.length / 3);
    for (const q of H.parts) skinned(q.geo, soft.get(q.geo), H.joints, H.maps, (i) => [H.rest, q.src[i] * 3], (i, f) => {
      for (let k = q.src[i] * K; k < (q.src[i] + 1) * K; k++) f(H.idx[k], H.wts[k]);
    });
  }
  // (and what is stiff on his joints: under a skin too, a plain body fills it)
  const uses = [], cloth = new Set(sheets.map((S) => S.segs?.[0])), stop = new Set([rig.head, rig.sword, ...(J.has(rig.arms.L.fore) ? [] : [rig.arms.R.upper, rig.arms.L.upper])]);
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4();
  const walk = (o, name) => {
    if (cloth.has(o) || stop.has(o) || /sheath|shoulder/i.test(o.name)) return;
    const own = J.get(o);
    if (own) {
      name = own;
      inv.copy(o.matrixWorld).invert();
    }
    const keep = inv.clone();
    if (name && o.isMesh && !o.userData.rigidBatch && !o.isInstancedMesh && o.visible) uses.push({ o, name, to: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) });
    for (const k of o.children) walk(k, name), inv.copy(keep);
  };
  walk(rig.body, null);
  if (!A?.parts && !H) {
    // (his paper selves wear what he wears: measured once)
    key = uses.map(({ o, name }) => name + o.geometry.id).join();
    if (key === LAST.key) return LAST.limbs.map((b) => {
      const j = [...J].find((q) => q[1] === b.name)[0], l = b.on(bones.add(j));
      if (l.up) l.up = null, (l.of = 'thigh' + b.name.slice(-1));
      return l;
    }).map((l, _, all) => (l.of && (l.up = all.find((t) => t.name === l.of)), l));
  }
  for (const { o, name, to } of uses) {
    const P = o.geometry.attributes.position;
    skin(o.geometry, soft.get(o), (i) => ({ name, p: listOf(_v.fromBufferAttribute(P, i).applyMatrix4(to)) }));
  }
  // (a thigh turns in his hips: raised, it stands out behind as far as it did over and before the joint. Discs across its outer half)
  const hips = [];
  for (const s of ['R', 'L']) {
    const T = rig.legs[s].thigh, by = new Map();
    if (T.parent === rig.pelvis) for (const p of pts.get('thigh' + s)) if (p[1] > -0.02 && p[0] * Math.sign(T.position.x) > -0.03 && Math.hypot(...p) < 0.17) {
      const k = Math.round(p[0] * 80);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(Math.hypot(p[1], p[2]));
    }
    for (const [k, r] of by) if (r.length > 3) hips.push([T.position.x + k / 80, T.position.y, T.position.z, r.sort((a, b) => a - b)[Math.floor(r.length * 0.95)]]);
  }
  const out = [];
  for (const [j, name] of J) {
    const leg = /thigh|shin|arm|fore/.test(name), foot = name.startsWith('foot'), s = name.slice(-1);
    const end = name.startsWith('thigh') ? rig.legs[s].shin.position.y : name.startsWith('shin') ? rig.legs[s].foot.position.y : name.startsWith('arm') ? rig.arms[s].fore.position.y : name.startsWith('fore') ? rig.arms.L.wrist.position.y - 0.12 : foot ? -0.02 : name === 'pelvis' ? -0.16 : name === 'chest' ? -0.12 : -0.06;
    const top = foot ? 0.02 : name.startsWith('shin') ? 0 : leg ? 0.05 : name === 'pelvis' ? 0.14 : name === 'spine' ? 0.2 : 0.26;
    const b = new Limb(bones.add(j), name, pts.get(name).filter((p) => Math.hypot(p[0], p[2]) < (leg ? 0.2 : 0.24)), top, end - (leg || foot ? 0.05 : 0), name === 'pelvis' ? hips : []);
    if (b.ok) out.push(b);
    if (b.shin || foot) b.up = out.find((t) => t.name === 'thigh' + s);
  }
  if (seat.length > 60) {
    const b = new Limb(bones.mid(R.thigh, L.thigh, Math.max(0.03, seat.map((p) => Math.abs(p[0])).sort((x, y) => x - y)[Math.floor(seat.length * 0.9)])), 'seat', seat, 0.05, -0.3);
    if (b.ok) out.push(b);
  }
  if (key) Object.assign(LAST, { key, limbs: out });
  return out;
}

/** A skinned body (ascendant/tripo.js, halcyon/tripo.js) as the cloth has it: nothing of a skirt hangs on an arm or a leg, nothing of a
 *  cape on his boots; it leaves the cloth's own vertices alone (`skip`) and the cloth (`over`) is laid over what it wrote. Gives
 *  the switch for it. */
export function ownSkin(rig) {
  const A = rig.root.userData.tripoSkin, H = rig.root.userData.halSkin, swap = [];
  if (!A?.parts && !H) return null;
  if (A?.parts) {
    const { R, L } = rig.legs, arm = [rig.arms.R, rig.arms.L].flatMap((a) => [a.upper, a.fore, a.wrist]).concat(rig.sword, rig.blade);
    const hip = A.joints.indexOf(rig.pelvis), isArm = A.joints.map((j) => arm.includes(j)), up = A.joints.map((j) => j === rig.arms.R.upper || j === rig.arms.L.upper);
    const leg = A.joints.map((j) => ([R.thigh, R.shin, R.foot].includes(j) ? 1 : [L.thigh, L.shin, L.foot].includes(j) ? -1 : 0));
    for (const q of A.parts) {
      const ink = /coat|leather|pants/.exec(q.mesh.name)?.[0];
      if (!ink) continue;
      const jw = q.jw.slice(), ji = q.ji.slice();
      for (let i = 0; i < jw.length; i += 4) {
        const y = q.rest[(i / 4) * 3 + 1];
        let all = 0, r = 0, l = 0;
        for (let k = i; k < i + 4; k++) {
          const j = ji[k];
          // (his hands hang beside his hips in the model's own pose, and its weights ran together there)
          if ((isArm[j] && !(up[j] && y > 1.3)) || (leg[j] && ink !== 'pants' && y > 0.3)) jw[k] = 0;
          all += jw[k];
        }
        if (all > 0.02) for (let k = i; k < i + 4; k++) jw[k] /= all;
        else (ji[i] = hip), (jw[i] = 1);
        // (his trousers went halfway with each leg a hand's width out from the middle: a web when he stands wide, out through his skirt)
        for (let k = i; k < i + 4; k++) (r += leg[ji[k]] > 0 ? jw[k] : 0), (l += leg[ji[k]] < 0 ? jw[k] : 0);
        if (r > 0 && l > 0) {
          const to = (r + l) * smooth(0.25, 0.75, r / (r + l));
          for (let k = i; k < i + 4; k++) jw[k] *= leg[ji[k]] > 0 ? to / r : leg[ji[k]] < 0 ? (r + l - to) / l : 1;
        }
      }
      swap.push([q, 'jw', q.jw, jw], [q, 'ji', q.ji, ji]);
    }
  } else {
    // (what of a vertex is the cape's goes: the rest of it is his body)
    // (and over his shoulders the cape goes with his upper arms, not with what they carry)
    const n = H.rest.length / 3, K = H.wts.length / n, cape = H.joints.lastIndexOf(rig.chest), wts = H.wts.slice(), idx = H.idx.slice(), own = capeOf(H);
    const up = H.joints.map((j, i) => (j === rig.arms.R.fore ? H.joints.indexOf(rig.arms.R.upper) : j === rig.arms.L.fore ? H.joints.indexOf(rig.arms.L.upper) : i));
    const arm = H.joints.map((j) => [rig.arms.R.upper, rig.arms.R.fore, rig.arms.L.upper, rig.arms.L.fore].includes(j));
    for (let i = 0; i < n * K; i += K) {
      const x = H.rest[(i / K) * 3], y = H.rest[(i / K) * 3 + 1], sleeve = !own[i / K] && Math.abs(x) > 0.2 && y > 0.85 && y < 1.3;
      let all = 0, a = 0;
      if (own[i / K]) for (let k = i; k < i + K; k++) idx[k] = up[idx[k]];
      // (the back of an elbow went halfway with his chest)
      if (sleeve) for (let k = i; k < i + K; k++) if (arm[idx[k]]) a += wts[k];
      for (let k = i; k < i + K; k++) (wts[k] = idx[k] >= cape || (a > 0.02 && !arm[idx[k]]) ? 0 : wts[k]), (all += wts[k]);
      if (all < 0.02) (idx[i] = cape), (wts[i] = 1);
    }
    swap.push([H, 'wts', H.wts, wts], [H, 'idx', H.idx, idx]);
  }
  const S = A?.parts ? A : H;
  let skip = null;
  return (on, cloth = null) => {
    for (const [o, k, was, now] of swap) o[k] = on ? now : was;
    if (cloth && !skip) {
      skip = new Map();
      for (const { over, list, c } of cloth.over) {
        const s = skip.get(over) ?? new Uint8Array(over.geo.attributes.position.count);
        list.forEach((i, q) => c[q] > 0.995 && (s[i] = 1));
        skip.set(over, s);
      }
    }
    for (const [q, s] of skip ?? []) q.skip = on ? s : null;
    S.over = on ? cloth : null;
    H?.pack();
  };
}
