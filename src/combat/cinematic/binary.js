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
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
import { cutting, obsidian } from './obsidian.js';
import { backEdge, guardLight } from './aphelion.js';

// The two flying blades use different collision rules. A thrown glaive can
// strike again after the wait at its turning point. The wheeling blade's
// homeward arc is harmless. Both stay visible right through the handoff.
function spinning(s, q, wheel) {
  const back = q.phase === 'back';
  const quiet = wheel ? back || q.quiet || q.recall : q.done;
  const wait = back && !wheel && q.wait > 0;
  const k = quiet ? 0.61 : wait ? 0.97 : 1.3;
  const tone = quiet ? STEEL : back ? VOID : RED;
  const p = s.pt(q.x, q.y, q.z);
  s.axis(q.dx, q.dz);
  const v = s.pt(cos(q.spin) * 0.95, 0, sin(q.spin) * 0.95);
  const a = s.off(p, v.x, 0, v.z),
    b = s.off(p, -v.x, 0, -v.z);
  s.line(a, b, tone, EDGE, 0.183, 1.24 * k, 0.178, 1.23 * k);
  if (s.left) s.dot(p, quiet ? DUSK : IVORY, 0.176, k * 1.31, SHINE);
  for (let j = 0; j < 2 && s.left; j++) {
    const a0 = q.spin + PI * j;
    let from = j ? b : a;
    const n = s.count(7, 3);
    for (let i = 1; i <= n && s.left; i++) {
      const u = i / n,
        w = 1 - 0.69 * u,
        angle = a0 - u * (quiet ? 0.92 : 1.96);
      const end = s.off(p, cos(angle) * 0.95, -0.046 * u, sin(angle) * 0.95);
      s.line(
        from,
        end,
        i <= 2 && !quiet ? IVORY : tone,
        j ? EDGE : SHINE,
        0.183 * w,
        k * (1.43 - u),
        0.164 * w,
        k * (1.31 - u),
        j
      );
      from = end;
    }
  }
  if (quiet) return;
  if (wait) {
    // No travel while the shot is held. Draw inward at the actual stop.
    if (s.left) wick(s, s.off(p, 0, 0.76), p, fract(q.spin * 0.073), VOID, 0.171, 1.31, 0.53);
    return;
  }
  if (s.left) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const start = s.at(p, 0.41 * j, 0.076, -0.24);
      const b = s.at(p, 0.26 * j, 0.14 * (j === 1 ? 1 : -1), wheel ? -1.14 : -0.94);
      s.bend(start, s.at(start, 0.25 * j, 0.07, -0.54), b, tone, RUSH, 0.151, 1.47, s.count(4, 1), 0.24, 0.12);
    }
  }
}
export function returnFlight(s, c, d) {
  const wheel = d.spells?.wheel;
  if (wheel?.alive && s.left && s.app.allows(wheel.attack)) spinning(s, wheel, true);
  for (const q of d.fx?.shots ?? empty) {
    if (q.kind === 'glaive' && q.alive && s.left && s.app.allows(q.attack)) spinning(s, q, false);
  }
}
function shadow(s, c, e) {
  const q = e.displaced.latest(),
    t = c.after;
  if (!q.live || q.name !== c.name || q.age > 0.282 || t > -0.112) return;
  const u = q.age / 0.29,
    h = 1 - gate(u, 0.064, 0.93);
  for (let j = 0; j < s.count(6, 3) && s.left; j++) {
    const a = spin(j),
      r = 0.49 + 0.28 * rand(j);
    const p = j % 2 ? q.to : q.p;
    const end = s.polar(p, a, r * (j % 2 ? 0.63 + u : 0.95 - u * 0.54), 0.12);
    const tip = s.polar(p, a + 0.38, r * (1 - u * 0.47), 0.84 + 1.01 * rand(j + 6));
    const b = s.polar(p, a + 0.29, r + 0.31, 0.83);
    s.bend(tip, b, end, j % 2 ? RED : VOID, RIFT, 0.173, h * 1.46, s.count(4, 1), 0.31, 0.21, j);
  }
}
function blades(s, c, d, e) {
  const b = c.b,
    t = c.after;
  if (b.bolt || b.release?.style === 'push') return obsidian.voidVerse(s, c, d, e);
  if (b.flit) shadow(s, c, e);
  const twin = c.name === 'scissor' || (c.name === 'twinCartwheel' && (c.b.mikiri || c.last));
  const blade = c.name === 'wheelingBlade' || c.name === 'glaive';
  if (blade && b.cast) {
    if (c.form && !d.glaiveOut) {
      wick(s, c.pose.inner, c.pose.tip, gate(c.u, 0.37, 0.96), VOID, 0.231, 1.56, 0.61, SHINE);
      cutting(s, c, d, e, 1.19);
    }
    return;
  }
  if (c.feint) {
    if (b.catch && !d.glaiveOut && c.u > 0.11) {
      const p = c.pose.inner;
      catchLight(s, p, c.u, VOID, 0.86, 0.94);
      wick(s, c.pose.tip, p, c.u, IVORY, 0.194, 1.22, 0.36);
    }
    return;
  }
  const left = c.part === 'off' || b.left;
  if (d.glaiveOut && !left) return;
  const k = gate(t, -0.194, -0.031) * (1 - gate(t, 0.043, 0.223));
  const sweep = c.name === 'reap' || c.name === 'reap2';
  const bright = c.last || c.b.lift;
  cutting(s, c, d, e, twin ? 1.16 : sweep ? 1.27 : bright ? 1.17 : 1.02);
  if (c.phase === 3 && s.left) backEdge(s, c, d, 1.17);
  if (c.phase === 4 && s.left) guardLight(s, c, d, k * 1.18);
  if (k < 0.062 || !s.left) return;
  if (c.phase === 2 && twin) {
    const a = c.pose.off,
      p = c.pose.second;
    s.line(a, p, VOID, EDGE, 0.211, k * 1.61, 0.115, 0.51 * k);
    bevel(s, c, 'off', 'second', VOID, RED, RIFT, 1.42 * k, 0.227, 0.192, 0.68);
    if (s.left && a.distanceTo(c.pose.tip) < 0.67)
      catchLight(s, s.mix(a, c.pose.tip, 0.5), gate(t, -0.06, 0.103), IVORY, 1.14, 1.09);
  }
  const bend = left ? 'off' : 'tip',
    p = c.pose[bend],
    hue = left ? VOID : RED;
  if (s.left && b.lift) {
    follow(s, c, 'foot', VOID, THREAD, 0.166, k, 0.188, 0.28, 6, 0.31);
    if (s.left && c.hasPin) footfall(s, c.pin.base, t, RED, 1.09, -1, 0.94, RIFT);
  }
  if (b.dash && s.left) {
    const v = s.mix(c.pose.inner, p, 0.36);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const end = s.at(v, j * 0.42, j * 0.14, -0.73);
      s.bend(
        p,
        s.at(s.mix(p, end, 0.43), j * 0.31, 0.31 * j),
        end,
        j < 0 ? VOID : RED,
        RIFT,
        0.207,
        k * 1.44,
        s.count(4, 1)
      );
    }
  }
  if (!s.left) return;
  if (sweep) {
    // Strokes follow the edge even when the compass of the swing changes.
    follow(s, c, 'tip', VOID, RIFT, 0.252, k * 1.39, 0.213, 0.31, 9, 0, 5.31);
    if (c.hasPin && s.left) footfall(s, s.flat(c.pin.tip), t, hue, 1.41, c.i ? 1 : -1, 0.89, THREAD);
  } else if (!twin) {
    const l = c.load[bend],
      side = left ? -1 : 1;
    if (!b.flit && c.form && l.distanceToSquared(p) < 6.1) {
      const st = s.at(l, 0.39 * side, 0.11);
      wick(s, st, p, gate(t, -0.196, -0.01), hue, 0.159, 1.24, 0.52, RIFT);
    }
    if (bright && s.left) whisk(s, c, bend, hue, k, '*', -5, 0.314);
    if (c.name === 'litany' && s.left) follow(s, c, 'tip', RED, THREAD, 0.158, k * 1.28, 0.19, 0.16, 6, side * 0.29);
  }
}
export const binary = {
  litany: blades,
  cadence: blades,
  dirge: blades,
  lunge: blades,
  reap: blades,
  riposte: blades,
  scissor: blades,
  glaive: blades,
  reap2: blades,
  riposte2: blades,
  wheelingBlade: blades,
  twinCartwheel: blades,
  riposte3: blades,
  riposte4: blades,
  streakFlurry: blades,
  streakFlurry2: blades,
  streakFlurry3: blades,
  streakFlurry4: blades,
};
