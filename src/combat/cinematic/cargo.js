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

// Movable scenery participates in the flight budget, ahead of dust. The
// endpoints lie on the model, never on the chord between caster and target.
// For volleys, pay for every leading facet before adding one wake.
const home = {
  ash: IVORY,
  cinderwood: FIRE,
  ring: GOLD,
  veil: BLUE,
  city: STEEL,
  foundry: SAINT,
  starless: VOID,
  fox: PEARL,
  grove: JADE,
  code: CODE,
};
import { fixture } from './fixtures.js';
import { reed } from './jointed.js';
function belongs(s, q) {
  if (q.name === 'topple') {
    const material = fixture[q.source.kind];
    if (material) return s.app.responds(material);
  }
  if (!q.move)
    return s.app.responds(
      q.source.kind === 'tile' ? 'world-tile' : q.name === 'topple' ? 'world-pillar' : 'world-rock'
    );
  return s.app.allows(q.move);
}
import { courtKind, courtShadow } from './courtyard.js';
export function trace(s, q) {
  const b = q.source,
    a = b?.state;
  if ((a !== 1 && a !== 3 && a !== 4) || (q.name === 'throw' && a === 1) || (q.name === 'topple' && a !== 1)) {
    q.live = false;
    return false;
  }
  // The tower and the statue already have both edges tracked against
  // their displayed mesh in city.js. The generic trail would otherwise
  // print a second projectile at the statue's old plinth height.
  if (
    s.id === 'city' &&
    q.name === 'throw' &&
    (q.move === 'fallingSky' || q.move === 'monument' || (q.move === 'curbside' && b.kind === 'car' && b.def?.carSide))
  )
    return false;
  const bend = b.pivot?.quaternion,
    k = a === 1 ? 0.74 : 0.54;
  const dy = b.floor ? 0.1 : min(a === 1 ? 8.4 : 1.35, b.h * k);
  const u = s.pt(0, dy, 0);
  if (bend) u.applyQuaternion(bend);
  const posed = (s.id === 'ash' || b.kind === 'bamboo') && a === 1 && b.pivot?.position;
  const x = posed ? b.x + posed.x : a === 1 ? b.x : b.px,
    y = (posed ? posed.y : a === 1 ? 0 : b.py) + (b.y0 || 0),
    z = posed ? b.z + posed.z : a === 1 ? b.z : b.pz;
  if (!validNumber(x + y + z)) return false;
  q.old.copy(q.tail);
  q.tail.copy(q.to);
  q.to.copy(q.p);
  q.p.set(x + u.x, max(0.117, y + u.y), z + u.z);
  if (q.first || q.p.distanceToSquared(q.to) > 14) {
    q.old.copy(q.p);
    q.tail.copy(q.p);
    q.to.copy(q.p);
  }
  q.first = false;
  const id = s.id,
    shot = a === 4,
    fall = a === 1,
    wood = b.mat === 'wood',
    glass = b.kind === 'screen';
  const hot = shot ? 1.37 : fall ? 0.63 : 0.88;
  q.tone =
    id === 'veil'
      ? shot || q.move === 'castOff'
        ? RED
        : BLUE
      : id === 'city'
        ? shot
          ? GLARE
          : STEEL
        : id === 'starless'
          ? shot
            ? RUBY
            : VOID
          : fall
            ? glass
              ? BLUE
              : wood
                ? JADE
                : IRON
            : (home[id] ?? IVORY);
  q.lit = hot * (s.quiet > 0 ? 0.71 : 1);
  q.form = glass
    ? SHINE
    : fall
      ? CHIP
      : id === 'ring'
        ? SHINE
        : id === 'cinderwood'
          ? FLAME
          : id === 'starless'
            ? RIFT
            : id === 'veil'
              ? RAY
              : EDGE;
  q.r = min(fall ? 0.3 : 0.51, max(0.17, b.r * (b.floor ? 0.21 : 0.47)));
  q.state = a;
  const v = s.g.cameraRig?.focus ?? s.p.position;
  return (v.x - q.p.x) ** 2 + (v.z - q.p.z) ** 2 < (fall ? 15 : 24) ** 2 && belongs(s, q);
}
import { streetLight, streetWake } from './facets.js';
import { goldRim, fringe } from './cutStone.js';
function crown(s, q) {
  if (reed(s, q)) return;
  if (s.id === 'ring' && goldRim(s, q)) return;
  if (streetLight(s, q)) return;
  const b = q.source,
    p = q.p,
    fall = q.state === 1;
  if (b.dx * b.dx + b.dz * b.dz > 0.01) s.axis(b.dx, b.dz);
  else s.face(q.id * 0.971);
  const hot = q.lit,
    r = q.r;
  const mid = s.at(p, (q.id & 1 ? -1 : 1) * r * 0.61, fall ? 0.06 : r * 0.41, r * 0.23);
  if (q.state === 4) s.line(mid, q.to, q.tone, q.form, r * 0.77, hot * 1.24, r * 0.63, hot * 0.89, q.id);
  else s.line(mid, s.at(mid, -r * 0.79, 0.091, -r * 0.39), q.tone, q.form, r * 0.61, hot, r * 0.37, 0.35 * hot, q.id);
}
// Trace a broken specular edge on the spinning prop itself. The two tank
// bands run across its local axis. Lifted iron gets a long bevel and a
// single strip of furnace scale flaking off the fast side.
function hardware(s, q) {
  const b = q.source,
    rot = b.pivot?.quaternion;
  if (!rot || !s.left) return;
  const length = min(2.31, 0.45 * b.h),
    r = min(0.61, max(0.16, b.r * 0.78));
  const h = q.state === 4 ? 1.55 : 1.14,
    p = q.p;
  const axis = s.pt(0, length, 0).applyQuaternion(rot);
  const edge = s.pt(r, 0, 0).applyQuaternion(rot);
  const l = s.off(p, axis.x, axis.y, axis.z),
    u = s.off(p, -axis.x, -axis.y, -axis.z);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = s.off(l, j * edge.x, j * edge.y, j * edge.z),
      b = s.off(u, j * edge.x, j * edge.y, j * edge.z);
    if (q.move === 'relic') {
      s.line(a, b, j > 0 ? SAINT : IRON, SHINE, 0.181, h, 0.139, 0.73 * h);
      if (!s.low && s.left) {
        s.line(b, u, IRON, SHINE, 0.157, h * 0.78, 0.118, h * 0.43);
        if (q.state === 4 && s.left)
          s.line(a, s.off(q.tail, a.x - p.x, a.y - p.y, a.z - p.z), IRON, GRAIN, 0.163, 0.71 * h, 0.08, 0.19 * h);
      }
    } else {
      const pos = j === 1 ? l : u;
      const across = s.off(pos, edge.x, edge.y, edge.z),
        down = s.off(pos, -edge.x, -edge.y, -edge.z);
      const turn = s
        .pt(0, 0, r * 1.47)
        .applyQuaternion(rot)
        .add(pos);
      s.bend(across, turn, down, j === 1 ? SAINT : IRON, EDGE, 0.176, h, s.count(3, 1), 0.61, 0.56);
      if (!s.low && s.left) s.line(a, b, IRON, THREAD, 0.143, h * 0.76);
    }
  }
}
function shadow(s, q) {
  if (reed(s, q, true)) return;
  if (s.id === 'ring' && fringe(s, q)) return;
  if (streetWake(s, q)) return;
  if (s.id === 'ash') {
    const kind = courtKind(q);
    if (kind && s.left) {
      courtShadow(s, q, kind);
      return;
    }
  }
  const b = q.source,
    p = q.p,
    fall = q.state === 1,
    flying = q.state === 4;
  const tone = q.tone,
    r = q.r,
    h = q.lit;
  const twist = 0.63 * sin(q.age * 9 + q.id);
  if (s.id === 'foundry' && !fall && (q.move === 'offertory' || q.move === 'relic')) hardware(s, q);
  if (flying) {
    if (s.left) s.line(q.to, q.tail, tone, q.form, r * 0.59, h * 0.86, r * 0.41, h * 0.53, q.id);
    if (s.left && !s.low) s.line(q.tail, q.old, tone, q.form, r * 0.39, h * 0.54, r * 0.13, h * 0.11, q.id);
    if (s.left) {
      s.axis(b.dx, b.dz);
      const skid = s.flat(p, twist * r, 0.1, -r);
      s.line(skid, s.flat(q.tail, twist * r, 0.092, -r), tone, GRAIN, 0.139, 0.55 * h, 0.067, 0.13 * h, q.id);
    }
    if (s.bits && s.tick && (s.now * 11) % 1 < 0.3)
      s.bit(q.tail, -0.56 * b.dx, 0.8 + twist, -0.56 * b.dz, tone, b.floor ? '-' : '*', 0.31, -6);
  } else if (fall) {
    if (s.left) s.line(p, q.tail, q.tone, CHIP, 0.146, h, 0.089, h * 0.22, q.id);
    if (s.bits && s.tick && (s.now * 9) % 1 < 0.36) s.bit(p, twist, twist * 0.5, -twist, tone, '.', 0.47, -8);
  } else {
    const a = spin(q.id) + q.age * 3.17,
      radius = min(0.91, r * 1.67);
    const h0 = s.polar(p, a, radius, 0.32 * twist),
      h1 = s.polar(p, a + 1.8, radius, -0.31 * twist);
    if (s.left) s.line(h0, h1, tone, q.form, 0.132, h * 0.94, 0.08, h * 0.31, q.id);
    if (s.left && !s.low)
      s.line(h1, s.polar(p, a + 3.32, radius, 0.26 * twist), tone, THREAD, 0.13, h * 0.61, 0.06, 0.18 * h, q.id);
    if (!s.low && s.left && p.y > 0.47) {
      const g = s.flat(p, 0, 0.088);
      s.line(g, s.polar(g, a, 0.39), tone, GRAIN, 0.128, h * 0.58);
    }
  }
}
export function cargo(s, e) {
  let mask = 0;
  const n = e.cargo.n;
  for (let i = 0; i < n; i++) {
    const q = e.cargo.latest(i);
    if (q.live && trace(s, q)) mask |= 1 << i;
  }
  if (!mask) return;
  let count = 0,
    primary = 0;
  for (let a = 4; a >= 1 && s.left; a--) {
    for (let i = 0; i < n && s.left; i++) {
      if (!(mask & (1 << i))) continue;
      const q = e.cargo.latest(i);
      if (q.state !== a || (a === 1 && count >= s.count(5, 2))) continue;
      crown(s, q);
      primary |= 1 << i;
      count++;
    }
  }
  if (s.id === 'ring') {
    for (let state = 4; state >= 1 && s.left; state--)
      for (let i = 0; i < n && s.left; i++) {
        if (primary & (1 << i)) {
          const q = e.cargo.latest(i);
          if (q.state === state) shadow(s, q);
        }
      }
  } else for (let i = 0; i < n && s.left; i++) if (primary & (1 << i)) shadow(s, e.cargo.latest(i));
  const record = s.app.extra.flight;
  record.pieces = max(record.pieces ?? 0, count);
  record.carry = (record.carry ?? 0) + 1;
}
