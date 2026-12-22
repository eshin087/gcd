import {
  sin,
  cos,
  min,
  max,
  hypot,
  abs,
  floor,
  sqrt,
  PI,
  tau,
  atan2,
  rand,
  out,
  gate,
  soft,
  sat,
  wave,
  spin,
  fract,
  empty,
  ok,
  tent,
  lerp,
  v3,
  validNumber,
} from './pen.js';
import {
  FIRE,
  VOID,
  GOLD,
  JADE,
  MOON,
  CODE,
  PEARL,
  IVORY,
  GLARE,
  RUBY,
  BLUE,
  RED,
  SAINT,
  IRON,
  STEEL,
  DUSK,
  EDGE,
  FLAME,
  DIGITS,
  CHIP,
  MIST,
  BEAD,
  RAY,
  RIFT,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';

import { FOUNDRY_TUNING } from '../../world/lastFoundry.js';
// Ordinary fire remains in charge of fuel and char. Several irregular low
// tongues touch the soil. Soot leaves on the updraft only as the tips die.
function tongue(s, x, z, spread, k, m, drift, oil) {
  if (k < 0.065 || !s.left) return;
  const u = fract(s.now * (1.96 + 0.53 * rand(m)) + m * 0.232);
  const lift = (0.34 + 0.51 * rand(m - 3)) * (oil ? 1 : 1.63),
    pulse = wave(u);
  const vx = sin(s.now * 5.56 + m),
    vz = cos(m - s.now * 5.81);
  const p = s.pt(x, 0.078, z),
    root = s.off(p, spread * 0.17 * vx, 0.098, spread * 0.13 * vz);
  const f = s.off(root, spread * 0.085 * vx + 0.12 * drift, u * lift * 0.7, spread * 0.078 * vz);
  const top = s.off(f, spread * vx * (oil ? 0.18 : 0.37) + 0.16 * drift, 0.066 + lift * u * 0.47, spread * 0.19 * vz);
  const h = k * (0.59 + 0.44 * pulse),
    r = spread * (0.29 + 0.08 * vx);
  s.line(p, f, FIRE, FLAME, r, h * (oil ? 1.3 : 1.57), r * 0.74, (oil ? 0.91 : 1.71) * h, m);
  if (s.left && u > 0.06)
    s.line(
      f,
      top,
      oil && m % 3 === 2 ? IRON : FIRE,
      FLAME,
      r * 0.76,
      (oil ? 0.95 : 1.57) * h * pulse,
      0.067,
      0.26 * k * pulse,
      m + 12
    );
  if (!s.low && s.left && m % 3 === 0) {
    const foot = s.off(p, -0.21 * spread, 0.019, 0.083);
    s.line(p, foot, IRON, CHIP, r * 0.76, h, 0.117, 0.44 * h, m);
  }
  if (s.left && pulse > 0.27 && !s.low && m % 4 === 0)
    s.heat(s.off(top, 0.059 * vx, 0.24 + 0.11 * u, 0.075 * vz), 0.24 + 0.24 * u, 0.45 * pulse * k, 'smoke');
  if (s.bits && u > 0.91 && m % 3 === 2)
    s.bit(top, 0.49 * vx + 0.34 * drift, 1.13 + rand(m), 0.29 * vz, FIRE, rand(m) > 0.6 ? '*' : "'", 0.63, -1.37);
}
export function grassFire(s, e) {
  const w = s.g.world.fire,
    lit = w?.count;
  if (!lit || !s.left || !s.app.responds('world-kindling')) return;
  const N = w.size,
    L = w.cell,
    x0 = w.min,
    hero = s.p.position;
  const n = min(lit, s.count(8, 3)),
    stride = max(1, floor(lit / n));
  const a = e.fuel.latest();
  for (let j = 0, i = 0; j < n && s.left; j++, i += stride) {
    const idx = w.cells[i],
      x = x0 + ((idx % N) + 0.5) * L,
      z = x0 + (floor(idx / N) + 0.5) * L;
    if ((x - hero.x) ** 2 + (z - hero.z) ** 2 > 17 * 17) continue;
    const left = w.left[idx],
      v = w.life[idx] - left;
    if (left <= 0) continue;
    const h = (0.62 + 0.38 * gate(v, 0, 0.27)) * gate(left, 0, 0.74);
    const drift = a.live ? sat(abs(x - a.p.x)) * (x > a.p.x ? 0.51 : -0.51) : 0.27;
    tongue(s, x, z, L * 1.29, h, idx % 3589, drift, false);
    if (s.left && left < 0.79 && left > 0.08) {
      const u = 1 - left / 0.8,
        v = s.pt(x + 0.2 * u, 0.213 + u * 0.69, z + 0.13 * u);
      s.heat(v, 0.28 + 0.46 * u, 0.43 * wave(u), 'smoke');
    }
  }
}
// Drive the break in the rim from the real ladle, including the changing
// spread. Never light a cell outside the world hazard.
export function crucible(s) {
  const pools = s.g.world.forest?.foundry?.molten?.pools;
  if (!pools || !s.app.responds('world-oil') || !s.left) return;
  const M = FOUNDRY_TUNING.molten;
  let left = s.count(11, 3);
  for (const q of pools) {
    if (!q.alive || !s.left || !left) continue;
    const t = q.t,
      spread = sat(t / M.spread),
      r = q.r * (0.35 + 0.65 * spread);
    const k = sat((q.life - t) / M.fade) * (1 - (0.58 * t) / q.life);
    const n = min(left, s.count(7, 3));
    left -= n;
    const p = s.pt(q.x, 0.123, q.z);
    for (let i = 0; i < n && s.left; i++) {
      const a = spin(i) + q.id,
        off = r * (0.32 + 0.41 * rand(i + q.id * 7)),
        b = s.polar(p, a, off);
      if (t < 0.78 && s.left) {
        const u = t / 0.78;
        s.line(b, s.mix(p, b, 0.35), IRON, RUSH, 0.173, k * 1.35 * wave(u), 0.102, k * 0.36 * wave(u), i);
      }
      if (s.left) tongue(s, b.x, b.z, 0.78, k, q.id * 11 + i, 0.43 * sin(a), true);
    }
  }
}
