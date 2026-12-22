import { FIRE_KIND } from '../render/firePalettes.js';

// Round 09. Draw in the released limb's contact frame. All strokes spend
// the existing heat and glyph allowances, with paired samples on low.
const { steel, fire, void: ki } = FIRE_KIND;
const { sin, cos, abs, max, min, hypot, PI } = Math;
const ember = [6.2, 1.42, 0.2],
  leaf = [1.9, 4.1, 0.5],
  sun = [6.2, 3.6, 0.7],
  jade = [0.2, 4.9, 1.3];
const sets = {
  ash: { fallingStar, windSpin, twinEmbers, glideKick },
  grove: { shutDoor, thousandLi, fordSteps },
  ring: { splitFist, ironMountain, stormWaltz, heavenEarth },
  code: { moonOver, hundredHands, craneWater },
};
const valid = p => p && Number.isFinite(p.x + p.y + p.z);
const open = t => 1 - (1 - t) ** 3;

export function forms(s, d, age) {
  const book = sets[s.level];
  if (!book || !Object.hasOwn(book, s.fired)) return false;
  if (!valid(d?.position)) return true;

  // Reuse the Round 08 impact cache, reset by resetNext(). The sound may
  // arrive before contact. Wait for the actual beat to pin the print.
  if (s.inkStamp !== s.releaseAt || s.inkMove !== s.fired) {
    const a = d.brain?.act;
    let beat = 0,
      nearest = Infinity,
      lag = 0;
    if (a?.name === s.fired && a.beats) {
      for (let i = 0; i < a.beats.length; i++) {
        const b = a.beats[i],
          gap = b.impact - a.t;
        if (b.feint || abs(gap) >= nearest) continue;
        nearest = abs(gap);
        beat = i;
        lag = gap;
      }
    }
    if (lag > 0.001) return true;
    s.inkMove = s.fired;
    s.inkStamp = s.releaseAt;
    s.inkDelay = age;
    s.beatIndex = beat;
    s.fxX = sin(d.yaw || 0);
    s.fxZ = cos(d.yaw || 0);
    s.rootX = d.position.x;
    s.rootZ = d.position.z;
    const p = d._tipOk && valid(d._tip) ? d._tip : valid(s.cut) ? s.cut : d.position;
    s.hitX = p.x;
    s.hitY = max(0.14, p.y);
    s.hitZ = p.z;
  }
  book[s.fired](s, max(0, age - s.inkDelay), d);
  return true;
}

function root(s, height, reach = 0) {
  s.hitX = s.rootX + s.fxX * reach;
  s.hitZ = s.rootZ + s.fxZ * reach;
  s.hitY = height;
}
function ink(s, x, y, z, r, h, kind = steel) {
  s.mark(s.hitX + s.fxZ * x + s.fxX * z, max(0.09, s.hitY + y), s.hitZ - s.fxX * x + s.fxZ * z, r, h, kind);
}
function fleck(s, x, y, z, vx, vy, vz, ch, tint, g = -6) {
  if (!s.sparks) return;
  s.dust(
    s.hitX + s.fxZ * x + s.fxX * z,
    max(0.12, s.hitY + y),
    s.hitZ - s.fxX * x + s.fxZ * z,
    s.fxZ * vx + s.fxX * vz,
    vy,
    s.fxZ * vz - s.fxX * vx,
    ch,
    tint,
    g
  );
}

// Shen Hui. Collapse the descending blade into a low, skipping spray.
function fallingStar(s, age) {
  const t = age / 0.41;
  if (t >= 1) return;
  const k = open(t),
    n = s.astra.low ? 3 : 15;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 1) / n,
      w = sin(PI * u);
    const y = 0.14 - s.hitY + (0.28 + 0.6 * k) * w + t * u * u;
    for (let sign = -1; sign <= 1; sign += 2) {
      const x = sign * (0.68 + 1.33 * k) * u;
      ink(s, x, y, -0.6 * u, 0.56 - u * 0.22, (1 - t * t) * (1.32 + 0.65 * w), fire);
      if (i % 5 === 1 && t < 0.6) fleck(s, x, y, -0.6 * u, 3.1 * sign, 3.1 - u, -1, '*', sun, -12);
    }
  }
  const m = s.astra.low ? 4 : 12;
  for (let i = 0; i < m && t < 0.6 && s.limit; i++) {
    const u = i / m;
    ink(s, -u * 1.15, 0.14 - s.hitY + 2.45 * u, -u * u, 0.57 - 0.3 * u, 2.1 * (1 - t / 0.6));
  }
}

// A broken helix wraps each spin. The third beat cuts across its axis.
function windSpin(s, age) {
  const t = age / 0.35;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 21,
    k = open(t),
    b = s.beatIndex;
  root(s, 1);
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / (n - 1),
      a = (b === 1 ? -1 : 1) * (k * 2.8 - 4.55 * u);
    const x = b === 2 ? (u - 0.5) * 3.3 : sin(a) * (1.61 + 0.47 * k);
    const z = b === 2 ? 1.88 - 1.1 * x * x * 0.35 : cos(a) * 1.77;
    const y = b === 2 ? -0.52 * x : 0.65 * (u - 0.5) + 0.21 * sin(a);
    const h = (1 - t * t) * (1 - 0.57 * u);
    ink(s, x, y, z, 0.48, 1.9 * h);
    ink(s, x * 0.87, y + (0.2 + t * 0.49) * sin(PI * u), z * 0.87, 0.45, h * (1.3 + 0.59 * sin(19 * u)), fire);
    if (!(i % 4) && t < 0.66) fleck(s, x, y, z, z, 1.6, -x, '/', ember);
  }
}

function twinEmbers(s, age) {
  const t = age / 0.43;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 21,
    k = open(t),
    spin = s.beatIndex > 0;
  root(s, spin ? 0.32 : 1.04);
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      r = spin ? 1.53 + 1.32 * k - u * 0.56 : 1.95;
    for (let j = 0; j < 2; j++) {
      const a = spin ? 3.97 * k + PI * j - u * 2.89 : 1.49 * k - 2.7 * u - 0.25 * j;
      const x = sin(a) * r,
        z = cos(a) * r,
        y = spin ? u * u * 0.69 : 0.13 * x + j * 0.36;
      ink(s, x, y, z, 0.66 - u * 0.38, (2.1 - u * 1.48) * (1 - t * t), i === 0 ? steel : fire);
      if (i % 7 === 0 && t < 0.69) fleck(s, x, y, z, z, 1.64 + u, -x, '*', ember);
    }
  }
}

function glideKick(s, age) {
  const t = age / 0.29;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 18,
    k = open(t),
    b = s.beatIndex;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      w = sin(PI * u);
    for (let side = -1; side <= 1; side += 2) {
      const x = side * (b < 2 ? 1.76 * u : b === 2 ? 1.5 * k * w : u * (1.5 - 0.36 * k));
      const y = b < 2 ? x * (b ? -0.24 : 0.21) : b === 2 ? -0.46 * cos(PI * u) : 0.35 * side * w;
      const z = b < 2 ? -u * u : b === 2 ? k * 0.54 : -2.1 * u;
      ink(s, x, y, z, 0.37 + 0.18 * w, (1.89 - u * 0.62) * (1 - t * t), b === 2 || i % 3 === 2 ? fire : steel);
      if (i % 6 === 2 && t < 0.52) fleck(s, x, y, z, 2.2 * side, 1.07, -1.8, '-', ember);
    }
  }
}

// Lu Wusheng. White pressure ridges and loose leaves.
function shutDoor(s, age) {
  const t = age / 0.33;
  if (t >= 1) return;
  root(s, 1.16, 0.74);
  const k = open(t),
    n = s.astra.low ? 5 : 20;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (2 * (i + 0.5)) / n - 1,
      w = 1 - u * u;
    for (let j = -1; j <= 1; j += 2) {
      const x = j * (0.35 + k * (0.65 + 0.59 * w)),
        z = k - 0.76 * w;
      ink(s, x, u, z, 0.33 + w * 0.23, (1.32 + w * 0.6) * (1 - t));
      if (i % 7 === 2 && t < 0.68) fleck(s, x, u, z, j * 3, 1.3 + u, 2.6, '/', i % 2 ? leaf : sun);
    }
  }
}

function thousandLi(s, age, d) {
  const t = age / 0.46;
  if (t >= 1) return;
  const W = d._wake,
    n = s.astra.low ? 5 : 21,
    k = open(t);
  let len = 4;
  if (W && hypot(W.bx - W.ax, W.bz - W.az) > 0.1) {
    s.hitX = W.ax;
    s.hitZ = W.az;
    s.hitY = d.T?.world?.cutY ?? 1.1;
    s.fxX = W.dx;
    s.fxZ = W.dz;
    len = hypot(W.bx - W.ax, W.bz - W.az);
  }
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / (n - 1),
      w = sin(PI * u);
    for (let j = -1; j <= 1; j += 2) {
      const x = j * w * (0.23 + k * 1.48),
        y = w * (j * 0.42 - t * t * 0.6),
        z = u * len;
      ink(s, x, y, z, 0.48 + 0.1 * w, (1.86 - 0.55 * w) * (1 - t * t));
      if (i % 7 === 3 && t < 0.6) fleck(s, x, y, z, j * 3.4, 1.5 + j, 2, '/', leaf);
    }
  }
}

function fordSteps(s, age) {
  const t = age / 0.32;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 19,
    k = open(t),
    b = s.beatIndex;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      w = sin(PI * u);
    for (let j = -1; j <= 1; j += 2) {
      const x = j * (0.43 + 1.4 * k) * (b === 2 ? u : w);
      const y = b === 0 ? 0.28 * x : b === 1 ? -0.71 * cos(PI * u) : -0.29 * w;
      const z = b === 0 ? -u * 1.6 : b === 1 ? 0.42 * k : -2.4 * u;
      ink(s, x, y, z, 0.32 + 0.21 * w, (1.28 + 0.56 * w) * (1 - t * t));
      if (i % 7 === 2 && t < 0.6) fleck(s, x, y, z, 2.81 * j, 2 + u, -1.1, '/', b === 2 ? sun : leaf);
    }
  }
}

// Tian Lei. Snap the charged cross into two forked golden fault lines.
function splitFist(s, age) {
  const t = age / 0.39;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 20,
    k = open(t);
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 1) / n,
      x = u * (0.75 + 1.57 * k),
      z = k * 0.6 - u * 1.42;
    const y = 0.47 * u + 0.2 * sin(17 * u) + (i % 2 ? 0.05 : -0.05);
    for (let j = -1; j <= 1; j += 2) {
      ink(s, j * x, j * y, z, 0.64 - 0.32 * u, (2.35 - u) * (1 - t * t), i % 5 === 1 ? steel : ki);
      if (i % 7 === 2 && t < 0.62) fleck(s, j * x, j * y, z, 4 * j, 1 + j * 2, 2, '*', sun);
    }
  }
}

function ironMountain(s, age) {
  const t = age / 0.34;
  if (t >= 1) return;
  const k = open(t),
    n = s.astra.low ? 5 : 21,
    palms = s.beatIndex > 0;
  root(s, 1.14, palms ? 1.07 : 0.68);
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      w = sin(PI * u);
    for (let j = -1; j <= 1; j += 2) {
      const x = j * (0.2 + (palms ? 1.9 : 1.24) * u * (0.53 + k * 0.47));
      const y = palms ? 0.36 * w : 0.49 - 0.96 * u;
      const z = palms ? 2.43 * k - 2.1 * u * u : 0.3 - u;
      ink(s, x, y, z, 0.51 + 0.11 * w, (2 - u * 0.76) * (1 - t * t), ki);
      if (i % 7 === 3 && t < 0.55) fleck(s, x, y, z, j * 2, 1, palms ? 4 : -3, '-', sun);
    }
  }
}

function stormWaltz(s, age) {
  const t = age / 0.32;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 19,
    k = open(t),
    b = s.beatIndex;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      a = b * 1.13 + k * 1.38 - u * (b === 5 ? PI : 1.74);
    const x = cos(a) * (0.48 + k * 1.21),
      y = sin(a) * (0.31 + k * 0.59);
    for (let j = -1; j <= 1; j += 2) {
      ink(s, j * x, j * y, -u, 0.56 - 0.22 * u, (2.19 - 1.4 * u) * (1 - t * t), i === 0 ? steel : ki);
      if (i % 8 === 1 && t < 0.62) fleck(s, j * x, j * y, -u, -j * y * 3, j * x, -1.6, '/', sun);
    }
  }
}

function heavenEarth(s, age) {
  const t = age / 0.44;
  if (t >= 1) return;
  const k = open(t),
    b = s.beatIndex,
    n = s.astra.low ? 5 : 21;
  if (b === 1 || b === 2) root(s, 0.18, b === 1 ? 0.81 : 0);
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      w = sin(PI * u),
      r = 1.23 + k * 3.11;
    const x = b === 2 ? sin(PI * u) * r : (0.42 + k * 1.53) * (b === 0 ? w : u);
    const y =
      b === 0
        ? (2.42 * k + 0.6) * u - 0.74
        : b === 1
          ? w * (1 - k * 0.77)
          : b === 2
            ? 0.16 * abs(sin(17 * u))
            : w * 0.25;
    const z = b === 0 ? u * 0.72 : b === 1 ? -u : b === 2 ? cos(PI * u) * r : k * 1.67 - 2.04 * u;
    for (let j = -1; j <= 1; j += 2) {
      ink(s, j * x, y, z, 0.46 + 0.23 * w, (1.28 + 0.68 * w) * (1 - t * t), ki);
      if (i % 7 === 3 && t < 0.64) fleck(s, j * x, y, z, j * 2.4, b === 0 ? 4 : 1.74, z, '*', sun);
    }
  }
}

// Xin Yi. Green glyphs separate from the moving edge and drop under it.
function moonOver(s, age) {
  const t = age / 0.37;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 21,
    k = open(t),
    knee = s.beatIndex > 0;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      a = PI * u;
    const x = (0.66 + k) * (knee ? u : cos(a));
    const y = knee ? 0.82 * u * u - 0.52 : 0.92 * sin(a) - 0.27;
    for (let j = -1; j <= 1; j += 2) {
      const X = knee ? x * j : x,
        Y = knee ? y : y - (j === 1 ? 0.34 * sin(a) : 0);
      const z = knee ? -u * 1.8 : -0.65 * sin(a);
      ink(s, X, Y, z, 0.42, (1 - t * t) * (i % 4 === 1 ? 0.95 : 1.67), ki);
      if (i % 7 === 2 && t < 0.61) fleck(s, X, Y, z, X, -1, 0, j > 0 ? '1' : '0', jade, -10);
    }
  }
}

function hundredHands(s, age) {
  const t = age / 0.28;
  if (t >= 1) return;
  const k = open(t),
    rows = s.astra.low ? 2 : 4,
    n = s.astra.low ? 2 : 5;
  const end = s.beatIndex >= 3;
  for (let row = 0; row < rows && s.limit; row++) {
    const v = row / (rows - 1),
      y = (v - 0.5) * (end ? 1.34 : 0.95);
    for (let j = -1; j <= 1; j += 2) {
      const x = j * (0.45 + k * (end ? 1.24 : 0.74) - 0.21 * abs(y));
      const z = (row % 2 ? 0 : -0.28) + k * (end ? 1.24 : 0.58);
      for (let i = 0; i < n && s.limit; i++) {
        const u = i / n;
        ink(s, x * (1 - 0.46 * u), y, z - u, 0.4 - 0.16 * u, (1.97 - 1.25 * u) * (1 - t), ki);
      }
      if (row < 3 && t < 0.68) fleck(s, x, y, z, j, -1.65, 0.32, row % 2 ? '0' : '1', jade);
    }
  }
}

function craneWater(s, age) {
  const t = age / 0.36;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 20,
    k = open(t),
    b = s.beatIndex;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      w = sin(PI * u);
    for (let j = -1; j <= 1; j += 2) {
      const x = j * (0.38 + 1.48 * k) * u;
      const y = b === 2 ? 0.56 * w - 0.38 * u : x * (b ? -0.42 : 0.42) - 0.23 * sin(8 * u);
      const z = b === 2 ? -1.83 * u : -0.76 * u * u;
      ink(s, x, y, z, 0.36 + 0.19 * w, (1.79 - 0.52 * u) * (1 - t * t), ki);
      if (i % 7 === 2 && t < 0.67) fleck(s, x, y, z, x, 1.83 * w, -1, i % 2 ? '1' : '0', jade, -14);
    }
  }
}
