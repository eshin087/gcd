import { FIRE_KIND } from '../render/firePalettes.js';

// Round 08. Each brush writes to the existing signature allowance. All
// coordinates below are in metres relative to the released blow. Keep the
// ground, edge and palm separate, especially for the dash and blink moves.
const { steel, fire, void: ki } = FIRE_KIND;
const { sin, cos, max, min, abs, PI, atan2, hypot } = Math;
const gold = [6.5, 3.4, 0.56],
  straw = [3.7, 2.2, 0.68],
  jade = [0.22, 4.3, 1.1];
const pearl = [3.9, 3.8, 3.6],
  leaf = [1.86, 5.37, 0.47],
  rose = [6.2, 0.32, 1.01];
const sat = u => max(0, min(u, 1));
const swell = u => 1 - (1 - sat(u)) ** 3;
const valid = p => p && Number.isFinite(p.x + p.y + p.z);
const strokes = {
  ash: { piercingAsh, lanternKick, emberWhirl, heavenFall },
  grove: { reedCutter, tapStone, lightless, threeAutumns },
  ring: { tiger, piercingPalm, skyHammer, auraBurst },
  code: { stairKick, idleHand, lowWind },
  veil: { axeHeel, palm, crimsonPalm },
};

export function brush(s, d, age) {
  const table = strokes[s.level];
  if (!table || !Object.hasOwn(table, s.fired)) return false;
  if (!valid(d?.position)) return true;

  // A sound event can lead a strike, and the event vectors are reused.
  // Associate each release with its closest non-feint beat, then freeze the
  // actual drawn endpoint on impact so a withdrawal cannot pull a burst back.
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
    if (lag > 0.001 && s.fired !== 'lanternKick') return true;
    s.inkStamp = s.releaseAt;
    s.inkDelay = age;
    s.inkMove = s.fired;
    s.beatIndex = beat;
    s.fxX = sin(d.yaw || 0);
    s.fxZ = cos(d.yaw || 0);
    s.rootX = d.position.x;
    s.rootZ = d.position.z;
    const p = d._tipOk && valid(d._tip) ? d._tip : s.cut;
    s.hitX = p.x;
    s.hitY = max(0.12, p.y);
    s.hitZ = p.z;
    s.hand = d._part === 'footL' || d._part === 'fistL' ? 1 : -1;
    s.lanternAt = -1;
    s.bend = 0;
    s.span = 1.38;
    s.rise = 0.86;
    s.sweepSide = s.hand;
  }
  table[s.fired](s, d, max(0, age - s.inkDelay));
  return true;
}

function dot(s, x, y, z, size, gain, slot = steel) {
  s.mark(s.hitX + s.fxZ * x + s.fxX * z, s.hitY + y, s.hitZ - s.fxX * x + s.fxZ * z, size, gain, slot);
}
function flake(s, x, y, z, vx, vy, vz, ch, tint, gravity = -6) {
  s.dust(
    s.hitX + s.fxZ * x + s.fxX * z,
    s.hitY + y,
    s.hitZ - s.fxX * x + s.fxZ * z,
    s.fxZ * vx + s.fxX * vz,
    vy,
    -s.fxX * vx + s.fxZ * vz,
    ch,
    tint,
    gravity
  );
}
function fromRoot(s, height, reach = 0) {
  s.hitX = s.rootX + s.fxX * reach;
  s.hitZ = s.rootZ + s.fxZ * reach;
  s.hitY = height;
}
function sweepAngle(s, d) {
  if (d._tipOk && valid(d._tip)) {
    const x = d._tip.x - s.rootX,
      z = d._tip.z - s.rootZ;
    s.bend = atan2(x * s.fxZ - z * s.fxX, x * s.fxX + z * s.fxZ);
    s.span = min(1.95, max(0.72, hypot(x, z)));
    s.rise = max(0.15, min(1.7, d._tip.y));
    const prev = d._tipPrev;
    if (valid(prev)) {
      const cross = (x - (prev.x - s.rootX)) * z - (z - (prev.z - s.rootZ)) * x;
      if (abs(cross) > 0.006) s.sweepSide = Math.sign(cross);
    }
  }
}

// Shen Hui. A steel point with a smouldering sheath that opens behind it.
function piercingAsh(s, d, age) {
  const t = age / 0.31;
  if (t >= 1) return;
  const k = swell(t),
    h = 1 - t,
    n = s.astra.low ? 3 : 13;
  dot(s, 0, 0, 0, 0.52, 2.1 * h);
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      z = -u * (1.24 + k * 0.65);
    const w = sin(u * PI),
      x = w * (0.37 + k * 0.88),
      y = w * (0.23 - 0.58 * u);
    dot(s, 0, 0.01, z, 0.34, 1.65 * h * (1 - u * 0.6));
    dot(s, x, y, z, 0.5, h * (0.98 + w), fire);
    dot(s, -x, -y, z, 0.46, h * (0.95 + w), fire);
    if (i % 4 === 1 && t < 0.47) flake(s, x, y, z, 1.7 * x, 1.5, -3.5, '.', gold);
  }
}

// The moving lantern carries its own flare. No mark at its destination
// until the world reports that the piece has actually landed.
function lanternKick(s, d, age) {
  const shot = d.terrain?.shot,
    p = shot?.piece;
  if (!p || shot.attack !== 'lanternKick' || !shot.flashed || shot.quiet) return;
  if (shot.live) {
    s.fxX = shot.dx;
    s.fxZ = shot.dz;
    s.hitX = p.px;
    s.hitZ = p.pz;
    s.hitY = max(0.3, p.py + 0.5 * p.h);
    const n = s.astra.low ? 5 : 16;
    for (let i = 0; i < n && s.limit; i++) {
      const u = (i + 0.5) / n,
        w = 1 - u;
      const x = 0.28 + 0.26 * sin(u * 4.2),
        y = u * (0.53 + 0.16 * sin(u * 11 - 29 * age));
      dot(s, x, y, -1.65 * u, 0.42, 1.6 * w, fire);
      dot(s, -x, y + 0.13 * u, -1.61 * u, 0.43, 1.43 * w, fire);
      if (i % 5 === 2) flake(s, x, y, -u, x, 1.5, -2, '.', gold);
    }
  } else {
    if (s.lanternAt < 0) s.lanternAt = age;
    const t = (age - s.lanternAt) / 0.23,
      k = swell(t);
    if (t >= 1) return;
    s.hitX = shot.tx;
    s.hitZ = shot.tz;
    s.hitY = 0.14;
    const n = s.astra.low ? 5 : 15;
    for (let i = 0; i < n && s.limit; i++) {
      const u = (i + 0.3) / n,
        x = (0.25 + u) * (0.27 + k),
        y = sin(PI * u) * (1 - t) * 0.57;
      dot(s, x, y, -u * 0.51, 0.49, (1 - t) * 1.3, fire);
      dot(s, -x, y, -u * 0.51, 0.49, (1 - t) * 1.3, fire);
      if (i % 3 === 1) flake(s, x * sin(i * 3.5), y, -u, 4 * cos(i), 2 + u, -u, '/', gold, -12);
    }
  }
}

function emberWhirl(s, d, age) {
  const fin = s.beatIndex === 2,
    t = age / (fin ? 0.4 : 0.24);
  if (t >= 1) return;
  if (age < 0.15) sweepAngle(s, d);
  fromRoot(s, 0);
  const n = s.astra.low ? 5 : 20,
    h = 1 - t;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      w = sin(PI * u);
    const theta = s.bend - s.sweepSide * u * (fin ? 3.8 : 2.45);
    const r = s.span + (fin ? 0.9 : 0.32) * swell(t) - 0.25 * u;
    const x = sin(theta),
      z = cos(theta),
      y = (fin ? 0.17 : s.rise) + 0.45 * u * t;
    dot(s, x * r, y, z * r, 0.4, 1.8 * (1 - u * 0.56) * h);
    const outer = r + (0.08 + 0.37 * w) * abs(sin(PI * u * 3));
    dot(s, x * outer, y + 0.2 * w, z * outer, 0.49, (1.5 - 0.53 * u) * h, fire);
    if (i % 4 === 0 && t < 0.54) flake(s, x * r, y, z * r, 1.5 * x, 1.9 + u, 1.5 * z, '.', gold);
  }
}

function heavenFall(s, d, age) {
  const t = age / 0.42;
  if (t >= 1) return;
  fromRoot(s, 0.13, 0.38);
  const k = swell(t),
    n = s.astra.low ? 5 : 16;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      r = (0.13 + u) * (0.25 + 1.1 * k);
    const x = r * (0.84 + 0.16 * sin(16 * u)),
      z = 0.86 * r;
    const y = 0.08 + abs(sin(u * PI * 2)) * 0.47 * (1 - t);
    dot(s, x, y, z, 0.61 - u * 0.22, 1.48 * (1 - t), fire);
    dot(s, -x, y, z, 0.61 - u * 0.22, 1.48 * (1 - t), fire);
    if (i % 3 === 1) flake(s, 0, 0.1, z, 3.4 * cos(3 * i), 2.7 + u, u, '*', gold, -14);
  }
  if (t < 0.36)
    for (let i = 0; i < 9 && s.limit; i++) {
      const u = i / 9;
      dot(s, 0, u * 1.94 * (1 - k), 0.85 - u * 0.66, 0.42, (1 - t / 0.36) * 1.73);
    }
}

// Lu Wusheng. Leave the existing blade line legible, even at the widest fan.
function reedCutter(s, d, age) {
  const t = age / 0.41;
  if (t >= 1) return;
  if (age < 0.17) sweepAngle(s, d);
  fromRoot(s, 0.19);
  const n = s.astra.low ? 5 : 21,
    k = swell(t);
  const r = min(2.52, max(1.41, s.span) + k * 0.85);
  // The leading scabbard draws the outer edge. Wind catches the cut reeds
  // and folds them back along a shallower, broken line behind the sweep.
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      theta = s.bend - s.sweepSide * u * 3.41;
    const w = sin(u * PI),
      x = sin(theta),
      z = cos(theta);
    const y = 0.08 + w * (0.2 + t * 0.44),
      h = (1 - t * t) * (1 - u * 0.42);
    dot(s, x * r, y, z * r, 0.54 - u * 0.12, 1.85 * h);
    const inner = r - 0.56 * w;
    dot(s, x * inner, y + 0.32 * w, z * inner, 0.33, 1.28 * h * abs(cos(10 * u)));
    if (i % 4 === 0 && t < 0.73) {
      flake(s, x * r, y, z * r, 1.95 * x - z, 2.3 + w, 1.95 * z + x, i % 8 ? '/' : '-', i % 8 ? gold : leaf);
    }
  }
}

function tapStone(s, d, age) {
  const t = age / 0.35;
  if (t >= 1) return;
  const k = swell(t),
    h = 1 - t * t,
    n = s.astra.low ? 4 : 17;
  // A narrow central gleam. Split the pressure wake laterally on contact
  // so the axial thrust can still be read from directly behind the hero.
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      w = sin(u * PI),
      x = 0.09 + u * (0.57 + 1.26 * k);
    const y = 0.43 * u + 0.12 * w,
      z = -1.34 * u * u + 0.22 * w;
    const r = 0.34 + w * 0.15;
    dot(s, x, y, z, r, 1.78 * h);
    dot(s, -x, -y, z, r, 1.78 * h);
    if (i % 6 === 1 && t < 0.72) {
      flake(s, x, y, z, 2.8 + u, 1.05, -1.1, '/', leaf);
      flake(s, -x, -y, z, -2.8 - u, 1.8, -1.1, '/', gold);
    }
  }
  for (let i = 0; i < 8 && s.limit; i++) dot(s, 0, 0, -0.15 * i, 0.39, (1.85 - 0.14 * i) * h);
}

function lightless(s, d, age) {
  const t = age / 0.34;
  if (t >= 1) return;
  fromRoot(s, d.T?.world?.cutY ?? 1.1, 0.91);
  const n = s.astra.low ? 5 : 21,
    h = 1 - t * t,
    k = swell(t);
  // Two silver lips frame an opening of empty air, then pull apart.
  for (let i = 0; i < n && s.limit; i++) {
    const u = ((i + 0.5) / n) * 2 - 1,
      w = 1 - u * u;
    const x = (1.56 + 1.42 * k) * u,
      y = 0.68 * u,
      z = 0.38 * w;
    const gap = w * (0.14 + 0.52 * k);
    dot(s, x, y + gap, z, 0.54, 2.01 * h);
    dot(s, x, y - gap, z, 0.44, 1.79 * h);
    if (i % 4 === 0 && t > 0.1 && t < 0.76) {
      flake(s, x, y, z, u * 3.2, 1.38 * w, -0.54, '/', i % 8 ? leaf : gold, -4);
    }
  }
}

function threeAutumns(s, d, age) {
  const t = age / 0.41;
  if (t >= 1) return;
  const wake = d._wake;
  if (Number.isFinite(wake?.ax + wake?.az + wake?.dx + wake?.dz)) {
    s.hitX = wake.ax;
    s.hitY = d.T.world.cutY;
    s.hitZ = wake.az;
    s.fxX = wake.dx;
    s.fxZ = wake.dz;
  }
  const n = s.astra.low ? 3 : 14,
    k = swell(t),
    side = s.beatIndex === 1 ? -1 : 1;
  const tint = s.beatIndex === 0 ? leaf : s.beatIndex === 1 ? straw : gold;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      w = sin(u * PI);
    for (let j = -1; j <= 1; j++) {
      const x = side * j * (0.21 + 1.96 * k) * u + side * 0.58 * w;
      const y = (0.63 - 0.35 * j) * w - 0.56 * t * t - 0.32 * j * u;
      const z = 0.18 + u * (2.19 - 0.5 * abs(j)) + k * 0.41;
      dot(s, x, y, z, 0.37 + 0.12 * w, (1.13 + 0.71 * w) * (1 - t * t));
      if ((i === 6 || i === n - 1) && t < 0.76) {
        flake(s, x, y, z, 1.92 * x, 1.54 + w, 1.35, '/', j ? tint : gold, -8);
      }
    }
  }
}

// Tian Lei. First form hits in threes. His second form throws the gold
// into the direction of each launch, then back into the ring on landing.
function tiger(s, d, age) {
  const heel = s.beatIndex === 2,
    t = age / (heel ? 0.3 : 0.22);
  if (t >= 1) return;
  const n = s.astra.low ? 3 : 13,
    k = swell(t),
    h = 1 - t;
  const sign = s.beatIndex ? -1 : 1;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      w = u * (1.24 + 0.42 * k);
    for (let j = -1; j <= 1; j++) {
      const x = heel ? j * (0.14 + w * 0.19) : sign * w * 0.61;
      const y = heel ? w : j * (0.13 + w * 0.17) + u * 0.32;
      const z = -w * (heel ? 0.25 : 0.7) + 0.24 * sin(u * PI);
      dot(s, x, y, z, 0.45 - 0.2 * u, (1.65 - u) * h, j ? ki : steel);
      if (i === 1) flake(s, x, y, z, j * 3, heel ? 2 : j, 1.3, '/', gold);
    }
  }
}

function piercingPalm(s, d, age) {
  const t = age / 0.26;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 19,
    k = swell(t);
  dot(s, 0, 0, 0, 0.54, 2 * (1 - t));
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      r = u * (0.49 + k * 0.93);
    const angle = u * 5.4 + 2.45 * k,
      x = r * sin(angle),
      y = r * cos(angle);
    const z = -1.28 * u,
      h = (1 - t) * (1.77 - 0.68 * u);
    dot(s, x, y, z, 0.48, h, ki);
    dot(s, -x, -y, z, 0.45, h, ki);
    if (i % 5 === 1) flake(s, x, y, z, x, y, -3, '-', gold, -3);
  }
}

function skyHammer(s, d, age) {
  const beat = s.beatIndex,
    t = age / (beat === 0 ? 0.17 : 0.34);
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 17,
    k = swell(t),
    h = 1 - t;
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      w = sin(PI * u);
    const x = beat === 2 ? 0.1 + u * (0.21 + k * 1.24) : w * (beat === 1 ? 0.38 : 0.24);
    const y = beat === 0 ? 0.2 * u : beat === 1 ? k * 0.75 - u * 1.38 : 0.16 - s.hitY + h * 0.59 * w;
    const z = beat === 2 ? 0.4 * w : -u * (beat === 0 ? 1 : 0.45);
    dot(s, x, y, z, 0.48, h * (1.63 - u * 0.64), ki);
    dot(s, -x, y + 0.08 * w, z, 0.46, h * (1.64 - u * 0.65), ki);
    if (i % 4 === 1) flake(s, 0, y, z, beat === 2 ? 3.4 * sin(i) : cos(i), beat === 1 ? 4.6 : 2, 1.1, '|', gold);
  }
  if (beat === 2 && t < 0.39)
    for (let i = 0; i < 8 && s.limit; i++) {
      dot(s, 0, 0.18 - s.hitY + 0.24 * i * h, 0, 0.48, h * 1.57);
    }
}

function auraBurst(s, d, age) {
  const t = age / 0.43;
  if (t >= 1) return;
  fromRoot(s, 0.16);
  const k = swell(t),
    h = 1 - t,
    n = s.astra.low ? 5 : 10,
    count = s.astra.low ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const theta = i * ((2 * PI) / n);
    for (let j = 0; j < count && s.limit; j++) {
      const u = j / count,
        r = 0.32 + (2.1 - u) * k;
      const a = theta + u * 0.36;
      const x = r * sin(a),
        z = r * cos(a),
        y = u * h * (1.68 + 0.68 * cos(3 * theta));
      dot(s, x, y, z, 0.7 - 0.31 * u, (1.68 - u * 0.77) * h, ki);
      if (!j && t < 0.37 && !(i % 2)) flake(s, x, y, z, x * 1.25, 3.67, z * 1.25, '|', gold, -8);
    }
  }
}

// Xin Yi. The mint strokes break into separate falling binary characters.
function stairKick(s, d, age) {
  const t = age / 0.31;
  if (t >= 1) return;
  const steps = s.astra.low ? 5 : 7 + s.beatIndex,
    k = swell(t);
  // Open two staircases away from the moving heel. The quicker leg
  // sends its steps up and the other side prints a falling echo.
  const n = s.astra.low ? 1 : 2;
  for (let j = 0; j < steps; j++) {
    const u = (j + 0.5) / steps,
      h = (1 - t * t) * (1.86 - 0.36 * u);
    const x = s.hand * (0.19 + u * (1.02 + k * 1.05));
    const z = -u * (0.63 + 0.56 * u),
      y = 0.17 + 1.13 * u - 0.27 * t * t;
    const r = 0.53 - 0.08 * u;
    for (let i = 0; i < n && s.limit; i++) {
      const v = (i / n - 0.5) * 0.37;
      dot(s, x + v, y, z, r, h, ki);
      dot(s, -x - v, 0.69 - y * 0.57, z, r, h, ki);
    }
    if (!(j % 3) && t < 0.64) {
      flake(s, x, y, z, 0.47 * x, -1.19, 0, j % 2 ? '1' : '0', jade, -7);
      flake(s, -x, 0.69 - y * 0.57, z, -0.47 * x, -1.19, 0, j % 2 ? '0' : '1', jade, -7);
    }
  }
}

function idleHand(s, d, age) {
  const heel = s.beatIndex === 3,
    t = age / (heel ? 0.32 : 0.21);
  if (t >= 1) return;
  const k = swell(t),
    n = s.astra.low ? 3 : 8,
    cols = s.astra.low ? 3 : 5;
  const sign = s.beatIndex === 1 ? -1 : 1;
  for (let j = 0; j < cols; j++) {
    const v = (2 * j) / (cols - 1) - 1,
      x = sign * v * (0.19 + 0.39 * k);
    const z = heel ? -0.12 * v * v : -abs(v) * k * 0.44;
    const y = (heel ? 1.43 : 0.56) - 0.17 * v * v - k * (heel ? 0.79 : 0.42);
    const len = (heel ? 1 : 0.68) * (1 + 0.27 * sin(3.9 * j));
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n;
      dot(s, x, y - len * u, z, 0.31, (0.67 + u) * (1 - t), ki);
    }
    flake(s, x, y - len, z, 0.29 * v, -1.8, -0.18, j % 2 ? '0' : '1', jade, -5);
  }
}

function lowWind(s, d, age) {
  const t = age / 0.36;
  if (t >= 1) return;
  if (age < 0.12) sweepAngle(s, d);
  fromRoot(s, 0.13);
  const n = s.astra.low ? 5 : 10,
    height = s.astra.low ? 2 : 4;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      theta = s.bend - u * 2.72 * s.sweepSide;
    const r = s.span + 0.64 * swell(t),
      x = r * sin(theta),
      z = r * cos(theta);
    const h = (1 - t) * (0.38 + 0.24 * sin(i * 4.19));
    for (let j = 0; j < height; j++) {
      const v = j / height;
      dot(s, x, v * h, z, 0.38 - 0.1 * v, (1 - t) * (1.83 - v), ki);
    }
    if (i % 2 === 0) flake(s, x, h, z, x, 1.6, z, i % 4 ? '0' : '1', jade, -12);
  }
}

// Bai Wuji. The normal strikes use the shell's silver glints. Point Blank
// borrows the red spell's active slot, leaving the level palettes untouched.
function axeHeel(s, d, age) {
  const t = age / 0.4;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 15,
    k = swell(t),
    h = 1 - t * t;
  // Peel a lip of silver out of the stone on either side of the heel.
  // The highest samples are small shards, bright even during a debris burst.
  for (let i = 0; i < n && s.limit; i++) {
    const u = (i + 0.5) / n,
      theta = u * 1.38,
      r = 0.89 + 1.28 * k;
    const x = sin(theta) * r,
      z = (cos(theta) - 0.73) * r;
    const y = 0.21 - s.hitY + 0.39 * sin(PI * u) * h;
    dot(s, x, y, z, 0.55 - 0.09 * u, 1.98 * h);
    dot(s, -x, y, z, 0.55 - 0.09 * u, 1.98 * h);
    if (i % 5 === 1) {
      flake(s, x, y, z, 2.4 * x, 2.8 + u, z, '/', rose, -12);
      flake(s, -x, y, z, -2.4 * x, 2.8 + u, z, '/', rose, -12);
    }
  }
  for (let i = 0; i < 6 && s.limit; i++) {
    const u = i / 6,
      x = 0.26 + (0.6 + k * 1.47) * u;
    const y = 0.26 - s.hitY + h * (0.16 + u * 0.94);
    dot(s, x, y, -u * u, 0.35, 1.8 * h);
    dot(s, -x, y, -u * u, 0.35, 1.8 * h);
  }
}

function palm(s, d, age) {
  const t = age / 0.3;
  if (t >= 1) return;
  const n = s.astra.low ? 5 : 18,
    k = swell(t),
    h = 1 - t;
  // A concave shell split at top and bottom. Its hollow centre keeps the
  // palm, defender and any parry still readable on the player camera.
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n - 0.5,
      r = 0.19 + k * 0.78,
      w = 1 - 3.7 * u * u;
    const x = r * cos(2.63 * u),
      y = r * sin(2.63 * u),
      z = 0.52 * k - w * 0.33;
    dot(s, x, y, z, 0.39, (0.78 + 0.88 * w) * h);
    dot(s, -x, y, z, 0.39, (0.78 + 0.88 * w) * h);
    if (i % 3 === 0 && t < 0.45) {
      const v = (i % 2 ? -1 : 1) * x;
      flake(s, v, y, z, 1.2 * v, 1.4 * y, 3.9, '-', pearl, -2);
    }
  }
}

function crimsonPalm(s, d, age) {
  const t = age / 0.38;
  if (t >= 1) return;
  fromRoot(s, 1.06, d.T?.spells?.palm?.reach ?? 0.9);
  const slot = d.fx?._slot?.void === 'wjPush' ? ki : fire;
  const k = swell(t),
    h = 1 - t,
    n = s.astra.low ? 5 : 10,
    count = s.astra.low ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * ((2 * PI) / n),
      side = i % 2 ? -1 : 1;
    for (let j = 0; j < count && s.limit; j++) {
      const u = j / count,
        r = (0.32 + k * (0.8 + 0.19 * side)) * (1 - u * 0.68);
      const x = sin(a + u * 0.22) * r,
        y = cos(a + u * 0.22) * r;
      const z = 0.74 * k * (1 - u) - 0.21;
      dot(s, x, y, z, 0.57 - 0.18 * u, (1.82 - u * 0.64) * h, slot);
      if (!j && t < 0.39 && side > 0) flake(s, x, y, z, x * 3.1, y * 3.1, 2.31, '*', rose);
    }
  }
}
