import { min, max, abs, cos, sin, wave, gate, fract, sat, out, lerp, rand, tau, empty } from './pen.js';
import {
  BLUE,
  JADE,
  STEEL,
  IVORY,
  RED,
  RUBY,
  IRON,
  SHINE,
  THREAD,
  EDGE,
  CHIP,
  RAY,
  RUSH,
  RIFT,
  GRAIN,
  BEAD,
} from './strokes.js';

// The crossing is built with the pose, yaw and local lean baked into each
// mesh. Fit two diagonals to that mesh once, then only transform the points
// we actually use. This works for the overturned cars and the two skew
// layers of the floating pavement as well as the upright shells.
const skins = new WeakMap();
function cutSurface(b, layer) {
  const v = b.def?.geos?.[layer]?.attributes?.position;
  if (!v || !v.count) return null;
  const tower = b.kind === 'towerTop',
    car = b.kind === 'car' || b.kind === 'floatCar';
  let d = -1,
    ax = 1,
    az = 0;
  const step = max(1, (v.count / 1400) | 0);
  for (let i = 0; i < v.count; i += step) {
    const x = v.getX(i),
      z = v.getZ(i);
    if (x * x + z * z > d) {
      d = x * x + z * z;
      ax = x;
      az = z;
    }
  }
  const pts = new Float32Array(12),
    w = [-Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.count; i += step) {
    const x = v.getX(i),
      z = v.getZ(i),
      y = v.getY(i);
    const u = ax * x + az * z,
      r = az * x - ax * z;
    const bias = y * (tower ? -0.32 : car ? 0.61 : 0.43);
    for (let j = 0; j < 4; j++) {
      const dot = (j === 0 ? u : j === 1 ? r : j === 2 ? -u : -r) + bias;
      if (dot > w[j]) {
        w[j] = dot;
        const j3 = j * 3;
        pts[j3] = x * 1.036;
        pts[j3 + 1] = y + (tower ? -0.045 : 0.062);
        pts[j3 + 2] = z * 1.036;
      }
    }
  }
  return pts;
}
function skin(b) {
  let m = skins.get(b);
  if (!m) {
    m = { outer: cutSurface(b, 0), second: b.kind === 'towerTop' ? null : cutSurface(b, 1) };
    skins.set(b, m);
  }
  return m;
}
function vertex(s, b, points, j, dy = 0) {
  const n = 3 * (j & 3),
    p = s.pt(points[n], points[n + 1] + dy, points[n + 2]);
  p.applyQuaternion(b.pivot.quaternion);
  p.x += b.px;
  p.y += b.py + (b.y0 || 0);
  p.z += b.pz;
  return p;
}
function findPiece(list, b) {
  for (const row of list ?? empty) if (row.live && row.piece === b) return row;
}
export function streetLight(s, q) {
  if (s.id !== 'veil' || q.name !== 'throw') return false;
  const T = s.d.parts?.terrain,
    b = q.source,
    m = q.move;
  if (
    !T ||
    !(
      m === 'curbPull' ||
      m === 'bringDown' ||
      m === 'overhead' ||
      m === 'castOff' ||
      m === 'theOrbit' ||
      m === 'roadItself'
    )
  )
    return false;
  const flight = findPiece(T.fly, b),
    drop = findPiece(T.drops, b);
  const road = m === 'roadItself',
    cast = q.state === 4;
  // Drops from cancelled casts and fairness-suppressed impacts have
  // no red or blue tell. They keep just the material highlight.
  const quiet = road || !!((cast && !flight && !drop) || flight?.quiet || drop?.quiet);
  const crush = flight?.burst > 0 || drop?.fixed;
  q.tone = quiet ? STEEL : crush ? RED : BLUE;
  q.lit =
    (quiet ? 0.86 : cast ? 1.94 : drop?.fixed ? 1.78 : b.kind === 'towerTop' ? 1.68 : 1.44) * (s.quiet > 0 ? 0.76 : 1);
  if (road) {
    const t = b.t / max(0.12, b.T);
    s.axis(b.dx, b.dz);
    const a = s.at(q.p, -0.64, 0.092, 0.34);
    s.line(a, s.at(q.p, 0.61, 0.038, 0.22), STEEL, CHIP, 0.189, 1.36 * (1 - 0.53 * t), 0.138, 0.76);
    return true;
  }
  if (!b.pivot?.quaternion) return false;
  const k = skin(b).outer;
  if (!k) return false;
  // A short hook is the minimum read, even with all three pieces in
  // flight. The two edges meet on a real corner, outside the flash.
  const hot = q.lit,
    head = vertex(s, b, k, 0),
    a = vertex(s, b, k, 1),
    z = vertex(s, b, k, 3);
  const tower = b.kind === 'towerTop';
  s.line(head, s.mix(head, a, tower ? 0.54 : 0.69), q.tone, EDGE, tower ? 0.334 : 0.289, hot, 0.154, 0.55 * hot, q.id);
  if (s.left) s.line(head, s.mix(head, z, tower ? 0.33 : 0.57), q.tone, SHINE, 0.264, hot, 0.119, 0.51 * hot, q.id + 1);
  return true;
}

function wall(s, q, k) {
  const b = q.source,
    fall = q.state === 4,
    tone = q.tone,
    hot = q.lit;
  for (let i = 0; i < 4 && s.left; i++) {
    const a = vertex(s, b, k, i),
      u = fract(q.age * 1.63 + i * 0.358);
    const r = vertex(s, b, k, i, b.h * (0.34 + 0.39 * wave(u)));
    // Iron corner posts glow from the break upwards. Stop on the
    // shattered part of each wall, preserving the irregular roofline.
    s.line(a, r, tone, RIFT, 0.306, hot, 0.132, 0.28 * hot, 5 + i);
    if (!s.left || s.low) continue;
    const foot = vertex(s, b, k, i + 1);
    if (i !== 0) s.line(foot, s.mix(foot, a, 0.65), tone, EDGE, 0.214, hot * 0.85, 0.148, hot * 0.46, i + 9);
    if (!s.left) continue;
    const h = b.h * (0.19 + 0.096 * cos(2.8 * q.age + i));
    const window = vertex(s, b, k, i, h),
      next = vertex(s, b, k, i + 1, h);
    s.line(
      window,
      s.mix(window, next, 0.23 + u * 0.19),
      i & 1 ? tone : STEEL,
      THREAD,
      0.158,
      0.94 * hot * wave(u),
      0.096,
      0.34 * hot * wave(u),
      i
    );
    if (!s.left) continue;
    const bar = s.mix(a, foot, 0.11 + 0.141 * i);
    const dy = (fall ? 1 : -1) * (0.56 + u * (fall ? 2.28 : 1.09));
    s.line(
      bar,
      s.off(bar, 0.14 * sin(i), dy, 0.15 * cos(i)),
      tone,
      SHINE,
      0.235,
      hot * wave(u),
      0.091,
      0.24 * hot * wave(u),
      i + 5
    );
  }
}

function tail(s, q, edge, hot, j) {
  const p = q.p,
    to = q.old;
  const x = edge.x - p.x,
    y = edge.y - p.y,
    z = edge.z - p.z;
  const follow = s.off(q.to, x * 0.84, y * 0.84, z * 0.84);
  const tail = s.off(to, x * 0.39, y * 0.39, z * 0.39);
  s.bend(edge, follow, tail, q.tone, j ? RAY : RUSH, 0.265, hot, s.count(3, 1), 0.28, 0.19, q.id + j);
}
export function streetWake(s, q) {
  if (s.id !== 'veil' || q.name !== 'throw') return false;
  const b = q.source,
    m = q.move;
  if (m === 'roadItself') return true;
  if (!(m === 'curbPull' || m === 'bringDown' || m === 'overhead' || m === 'castOff' || m === 'theOrbit')) return false;
  if (!b.pivot?.quaternion) return false;
  const { outer: k, second } = skin(b);
  if (!k) return false;
  if (b.kind === 'towerTop') {
    wall(s, q, k);
    return true;
  }
  const hot = q.lit,
    tone = q.tone,
    cast = q.state === 4;
  const c = vertex(s, b, k, 2),
    a = vertex(s, b, k, 1),
    d = vertex(s, b, k, 3);
  const u = fract(q.age * 1.67 + q.id * 0.317);
  // A second, contrasting bevel on the far edge. Fade the two ends
  // differently so the flying plate has a roll even edge-on.
  s.line(c, s.mix(c, d, 0.67), tone, SHINE, 0.242, hot, 0.135, 0.61 * hot, 5);
  if (cast && s.left) tail(s, q, c, hot * 0.93, 0);
  if (s.left) s.line(c, s.mix(c, a, 0.55 + 0.26 * wave(u)), tone, EDGE, 0.181, hot, 0.111, 0.32 * hot, 6);
  if (!s.low && cast && s.left) tail(s, q, vertex(s, b, k, 0), hot * 0.69, 1);
  if (!s.left || !second) return true;
  // The underside rolls across a flying slab. On the car the second
  // mesh is the cabin. Pick up its roof and reflect it in the sill.
  const car = b.kind === 'car' || b.kind === 'floatCar';
  for (let j = 0; j < 4 && s.left; j++) {
    if (s.low && j > 0) break;
    const p = vertex(s, b, second, j),
      k = vertex(s, b, second, j + 1);
    const v = fract(u + j * 0.224);
    s.line(
      p,
      s.mix(p, k, car ? 0.66 : 0.39),
      tone,
      j & 1 ? EDGE : SHINE,
      0.212,
      hot * (0.44 + 0.46 * wave(v)),
      0.147,
      hot * 0.38,
      j
    );
    if (!s.low && s.left && car) {
      const ledge = s.mix(p, k, v);
      s.line(
        ledge,
        s.mix(ledge, k, 0.28),
        j & 1 ? STEEL : tone,
        THREAD,
        0.172,
        hot * wave(v),
        0.107,
        hot * 0.42 * wave(v),
        8 + j
      );
    }
  }
  return true;
}
