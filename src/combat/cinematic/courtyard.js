// Severed masonry, tumbling lamp and kicked flagstones. The prop's pivot
// is the authority here. A flare is an independent gameplay event. Avoid
// treating its location as the moving centre of the projectile.
import { min, max, sat, gate, rand, sin, wave } from './pen.js';
import { CARRY, GOLD, IVORY, IRON, STEEL, FIRE, DUSK, FLAME, CHIP, SHINE, GRAIN, THREAD, MIST } from './strokes.js';

export function courtKind(q) {
  const b = q.source;
  if (q.state === 1) return +(q.move === 'pillarFall' || (b.kind === 'pillar' && !q.move));
  if (q.move === 'lanternKick') return b.kind === 'lantern' ? 2 : 3;
  return q.move === 'flagKick' || q.move === 'flagFan' || q.move === 'flagVolley' ? 4 : 0;
}
function fixture(s, b, side, height) {
  const rot = b.pivot.quaternion,
    r = b.pivot.position;
  const p = s.pt(b.dz * side, height, -b.dx * side).applyQuaternion(rot);
  p.x += b.x + r.x;
  p.z += b.z + r.z;
  p.y = max(0.091, (b.y0 || 0) + r.y + p.y);
  return p;
}
// One pulse climbs a broken arris. It crosses the lower course before
// travelling with the cap. Never put a glowing line across the safe floor.
function lean(s, q) {
  const b = q.source,
    t = sat(b.t / max(0.05, b.T)),
    r = min(1.48, b.r * 1.014);
  const crown = min(11.4, b.h * 0.94),
    dark = 0.91 - 0.39 * gate(t, 0.78, 1);
  const n = s.count(6, 3);
  for (let i = 0; i < n && s.left; i++) {
    const u = (i + 0.65) / n,
      f = gate(t - u * 0.52, -0.13, 0.11),
      m = 0.5 + 0.5 * wave(f);
    if (f < 0.04) continue;
    const near = (i % 2 ? 1 : -1) * r,
      top = fixture(s, b, near, crown * u),
      base = fixture(s, b, near * 0.93, crown * (u - 0.83 / n));
    s.line(top, base, i % 2 ? IVORY : GOLD, CHIP, 0.257, (1.29 + m) * f * dark, 0.174, 0.92 * f * dark, i);
    if (!s.low && s.left && i % 2 === 0) {
      const p = fixture(s, b, -near, crown * (u + 0.16 / n));
      s.line(p, s.at(p, near * 0.32, -0.12, -0.22), IVORY, GRAIN, 0.174, 1.52 * f * dark, 0.15, 0.78 * f, i);
    }
  }
  if (s.left && t > 0.48) {
    const a = fixture(s, b, r, crown),
      c = fixture(s, b, -r, crown);
    s.line(a, c, IVORY, SHINE, 0.21, 1.6 * wave((t - 0.45) / 0.62), 0.159, 0.78);
  }
}
// A lit lantern has a hot centre and a broken, tapering tongue. The
// occasional short pillar he kicks has a cold stone edge instead.
function spark(s, q, lit) {
  const b = q.source,
    p = q.p;
  const slip = sin(q.age * 17.7) * 0.27;
  const a = fixture(s, b, 0, min(b.h * 0.68, 1.63)),
    r = min(0.66, b.r);
  const bright = q.state === 4 ? 1.64 : 1.13,
    hot = lit ? FIRE : STEEL;
  s.line(a, p, lit ? GOLD : IVORY, CARRY + SHINE, 0.315, 1.98, 0.215, 1.49, q.id);
  if (!s.left || q.state !== 4) return;
  // The lamp can be upside down over the last portion of the arc.
  // Lift the gases off the hot side of its actual pivot, even when the
  // bowl has swung below the paving. Let the blue flare occlude the core.
  const hotSide = max(0, b.py + 0.36 - a.y);
  const b0 = s.at(q.to, r * 0.91, 0.138 + hotSide * 0.49, -0.12),
    b1 = s.at(q.tail, -r * 1.14, 0.38 + slip + hotSide * 0.62, -0.23);
  const c = s.at(q.old, r * 0.63 + slip, 0.82 + hotSide * 0.93, -0.53);
  if (lit && s.left) {
    // Tiny sparks embedded in the object, from its back edge. These
    // keep tracking the tumbling lamp behind the native blue flare,
    // where the brush layer yields every cell to the timing cue.
    const tip = s.at(c, 0.19 + slip, 0.39, -0.53);
    const edge = s.at(b0, r * 0.07, 0.06, -0.21);
    if (s.bits && s.tick)
      s.bit(edge, -s.x * 2 + 0.9 * s.z, 1.48, -s.z * 2 - 0.9 * s.x, GOLD, q.id % 2 ? '+' : "'", 0.129, -8);
    if (!s.left) return;
    s.line(b1, tip, FIRE, CARRY + FLAME, 0.274, 1.58, 0.119, 0.77, q.id + 11);
    if (s.left) s.line(b0, c, GOLD, GRAIN, 0.217, 1.42, 0.154, 0.71, q.id + 13);
  }
  s.line(a, b0, hot, CARRY + (lit ? FLAME : CHIP), 0.39, bright, 0.292, 1.44, q.id);
  if (s.left) s.line(b0, c, hot, CARRY + (lit ? FLAME : GRAIN), 0.312, 1.18, 0.11, 0.34, q.id + 1);
  if (s.left) s.line(p, b1, lit ? GOLD : IVORY, CARRY + THREAD, 0.22, 1.69, 0.129, 0.69, q.id);
  if (s.left) s.line(b1, s.at(c, -r * 1.87, 0.42), hot, lit ? FLAME : CHIP, 0.192, 1.32, 0.087, 0.23, q.id + 6);
  if (s.low) return;
  for (let i = -1; i <= 1 && s.left; i += 2) {
    const x = fixture(s, b, r * i, 0.58 * b.h);
    s.line(x, a, IVORY, SHINE, 0.174, 1.49, 0.13, 0.92);
    if (s.left) s.line(x, s.at(q.to, i * r * 1.58, 0.29 + slip, -0.42), hot, CHIP, 0.224, 1.7, 0.12, 0.48, i + 3);
    if (s.left) {
      const y = s.at(q.tail, i * r * 1.38, 0.44 - i * slip, -0.26);
      s.line(y, s.at(y, i * 0.12, 0.078, -0.42), lit ? GOLD : IVORY, CHIP, 0.165, 1.36, 0.074, 0.38);
    }
  }
}
function slab(s, q) {
  const b = q.source,
    p = q.p,
    r = min(0.76, b.r * 0.72),
    air = q.state === 4;
  const t = q.age,
    scuff = sin(t * 12.3 + q.id);
  // A chalk edge and two shearing layers running all the way back
  // to the previous positions, even while the blue tell is live.
  const a = s.at(p, r * 0.87, 0.114 + scuff * 0.096, 0.068 + r * 0.27),
    z = s.at(p, -r * 0.9, 0.094, -0.041);
  s.line(a, z, IVORY, air ? CARRY + CHIP : SHINE, 0.235, air ? 1.83 : 1.25, 0.159, 1.03, q.id);
  const to = air ? q.tail : p;
  if (air && s.bits && s.tick && q.age > 0.31) {
    const side = scuff > 0 ? 1 : -1;
    s.bit(
      side > 0 ? z : a,
      -s.x * 1.69 + 0.76 * s.z * side,
      0.56,
      -s.z * 1.69 - 0.76 * s.x * side,
      IVORY,
      side > 0 ? '/' : '.',
      0.115,
      -9
    );
  }
  if (s.left)
    s.line(
      z,
      s.at(to, -r * (1.07 + scuff * 0.48), 0.19, -0.54),
      GOLD,
      air ? CARRY + CHIP : CHIP,
      0.234,
      1.76,
      0.096,
      0.58,
      q.id
    );
  if (!s.low && s.left) {
    s.line(a, s.at(to, r * 0.64, 0.084, -0.27), IVORY, THREAD, 0.176, 1.48, 0.093, 0.51, q.id);
    if (air && s.left) {
      const off = s.at(q.to, r * 0.39, -0.067, -0.16);
      s.line(off, s.at(q.old, r * 0.11, -0.096, -0.56), STEEL, GRAIN, 0.231, 1.16, 0.123, 0.32, q.id);
    }
    if (air && s.left) {
      const u = s.at(q.tail, -r * 1.44, 0.18 + scuff * 0.1, -0.061);
      s.line(u, s.at(u, r * 0.17, 0.092, -0.42), GOLD, GRAIN, 0.189, 1.28, 0.132, 0.38, q.id);
    }
  }
}
export function courtShadow(s, q, kind) {
  const b = q.source;
  s.axis(b.dx, b.dz);
  if (kind === 1) lean(s, q);
  else if (kind === 4) slab(s, q);
  else spark(s, q, kind === 2);
}

// The crash event is emitted at the centre of the fallen piece. Release
// a seam of debris along that length. The hit is instantaneous, these
// light and dark chips move away from the new floor mark, never into it.
export function courtyardBreak(s, q, b, p, h) {
  if (q.name === 'crash' && (q.move === 'pillarFall' || q.piece === 'pillar' || q.piece === 'stele')) {
    const col = s.g.world.destructibles.list[q.id];
    if (!col || col.h < 1.25) return;
    const slots = s.count(9, 3),
      len = min(col.h, 21) / slots;
    for (let j = 0; j < slots && s.left > b; j++) {
      const f = (j + 0.5) / slots,
        side = j % 2 ? -1 : 1;
      const t = q.age - 0.079 * f;
      if (t < 0 || t > 0.49) continue;
      const u = t / 0.49,
        hop = wave(u),
        fly = sat(1 - (1 - u) * (1 - u)),
        roll = rand(q.id * 13 + j);
      const radius = side * (0.15 + 0.62 * fly * (1 + roll)),
        distance = (f - 0.5) * slots * len;
      const a = s.flat(p, radius, 0.14 + hop * (0.39 + 0.69 * roll), distance + 0.34 * fly);
      const z = s.flat(p, radius * 0.74, 0.097 + 0.29 * hop, distance - len * 0.32);
      const k = h * (1 - gate(u, 0.21, 0.92));
      s.line(a, z, j % 3 ? IVORY : IRON, CHIP, 0.269, k * 1.93, 0.153, k * 0.74, j);
      if (!s.low && s.left > b && j % 2 === 0) {
        const dust = s.flat(p, -radius, 0.27 + 0.24 * hop, distance);
        s.line(dust, s.at(dust, radius * 0.41, -0.13, 0.24), STEEL, MIST, 0.49, 0.83 * k, 0.26, 0.49 * k, j);
      }
    }
  }
  if (q.piece !== 'lantern' || (q.name !== 'break' && q.name !== 'crash') || q.age > 0.61) return;
  // A split wick pulled out of the bowl. The lower strand whips down
  // while the last bit of heat twists up the other side.
  const v = sat(q.age / 0.61),
    h0 = h * (1 - gate(v, 0.26, 0.96)),
    u = 1 - (1 - v) ** 3;
  const root = s.flat(p, 0, 0.22 + 0.25 * u),
    hot = s.at(root, 0.18 * sin(v * 9), 0.21 + 0.65 * u, 0.16 * u);
  if (s.left > b) s.line(root, hot, FIRE, FLAME, 0.337, h0 * 1.91, 0.237, h0 * 1.56);
  if (s.left > b) {
    const tip = s.at(hot, -0.38 + 0.45 * sin(v * 8.31), 0.33 + 0.64 * u, 0.23 * u);
    s.line(hot, tip, FIRE, FLAME, 0.28, h0 * 1.55, 0.124, h0 * 0.47);
  }
  if (s.left > b)
    s.line(root, s.at(root, 0.64 * u, 0.51 * wave(v), -0.26), GOLD, SHINE, 0.205, h0 * 1.68, 0.126, h0 * 0.42);
  if (!s.low && s.left > b) {
    const drift = s.at(hot, -0.26 * u, 0.82 * u, 0.44 * u);
    s.line(drift, hot, STEEL, MIST, 0.54, 0.58 * h * wave(v), 0.256, 0.42 * h * wave(v));
  }
}
export function ashGust(s, p, t) {
  const radius = 1 - (1 - sat(t / 0.49)) ** 2;
  if (radius < 0.019 || t > 0.46) return;
  const gain = 1 - gate(t, 0.083, 0.45);
  for (let i = 0; i < s.count(6, 2) && s.left; i++) {
    const sign = i % 2 ? -1 : 1,
      r = rand(i + 13),
      count = i >> 1;
    const k = count === 0 ? 0.21 : count === 1 ? -0.32 : 0.68;
    const reach = sign * (0.76 + (1.38 + r * 1.29) * radius);
    const y = 0.11 + 0.29 * r * wave(radius);
    const edge = s.flat(p, reach, y, k * radius);
    const inner = s.flat(p, reach * 0.52, 0.098, k * radius - 0.39 * radius);
    s.line(
      edge,
      inner,
      i === 2 || i === 5 ? IVORY : DUSK,
      i < 2 ? CHIP : GRAIN,
      0.203,
      gain * 1.18,
      0.13,
      gain * 0.42,
      i + 1
    );
    if (s.left && i < 2) {
      const bank = s.at(edge, -reach * 0.12, 0.084, 0.48);
      s.line(bank, inner, DUSK, MIST, 0.409, gain * 1.32, 0.233, gain * 0.76, i);
    }
    if (!s.low && s.left) {
      s.line(
        edge,
        s.at(edge, sign * 0.19, 0.21 * r, 0.18),
        i % 2 ? DUSK : STEEL,
        GRAIN,
        0.123,
        0.86 * gain,
        0.074,
        0.21 * gain,
        i
      );
    }
  }
}
