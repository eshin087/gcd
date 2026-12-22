// Halcyon and the watchers in the plaza. Everything here is driven by a
// hand, an eye, a surviving screen, or a sample of the real flight path.
import { min, max, rand, cos, sin, fract, gate, out, wave, spin } from './pen.js';
import { IVORY, STEEL, EDGE, THREAD, SHINE, CHIP, GRAIN, RAY, MIST, CONTACT, RUSH, CARRY } from './strokes.js';
import { metal } from './sunstrike.js';
import { wick } from './ceremony.js';

function flare(s, eye, tone, w, h) {
  if (h < 0.037 || !s.left) return;
  const a = s.at(eye, -w * 0.42, 0.024);
  s.line(a, s.at(eye, w * 0.37, -0.035), tone, CARRY + SHINE, 0.238, h * 1.56, 0.114, 0.94 * h);
  if (s.left) s.dot(eye, IVORY, 0.277, h * 2.42, CONTACT);
  for (let j = -1; j < 2 && !s.low && s.left; j += 2) {
    const b = s.at(eye, w * 0.3 * j);
    s.line(b, s.at(b, w * 0.48 * j, 0.08 * j, -0.13), tone, THREAD, 0.159, h * 1.53, 0.032, 0.14 * h);
  }
}

// Wet light breaks up on the crowns of the road. The streaks face the
// caster and move with his reflection. No new telegraph on the ground.
function gleam(s, b, tone, t, k, r, len, count) {
  if (k < 0.045) return;
  for (let i = 0; i < count && s.left; i++) {
    const u = fract(1.6 * t + 0.31 * i),
      x = (i % 2 ? -1 : 1) * r * (0.13 + 0.87 * rand(i + 16));
    const a = s.flat(b, x, 0.064, 0.21 + (0.18 + 0.46 * rand(81 + i)) * len);
    const q = s.at(a, 0.14 * sin(i * 0.6 + t * 7), 0.017, len * (0.19 + rand(i) * 0.85) * (0.56 + 0.37 * u));
    const h = k * (0.66 + 0.47 * wave(u));
    s.line(a, q, i % 4 ? tone : STEEL, i % 3 ? GRAIN : SHINE, 0.237, h * 1.34, 0.061, h * 0.29, i);
    if (!s.low && i % 3 === 1 && s.left)
      s.line(s.at(q, -0.16, 0.015, 0.1), s.at(q, 0.26, 0.016, 0.137), IVORY, EDGE, 0.148, h * 0.89);
  }
}

// Down through the rain. The boot wakes bow out sideways at the hover.
// The brightest point transfers to his crooked finger as he beckons.
export function overture(s, d, a, q, u, t) {
  s.face(d.yaw);
  const eye = d.glare.eyePoint(s.pt()),
    hue = metal(d),
    age = q.age;
  const high = gate(a.base.y, 0.61, 6);
  const dive = gate(u, 0.033, 0.22) * (1 - gate(u, 0.55, 0.75));
  const invite = gate(u, 0.55, 0.78) * (1 - gate(t, -0.32, 0.034));
  if (invite > 0.012) {
    const v = gate(u, 0.58, 0.998),
      w = out(1 - v);
    const tip = s.at(a.off, 0.014, 0.114, 0.064),
      knuckle = s.at(tip, 0.42 * w, 0.41 * w, 0.22);
    if (s.left) s.dot(tip, IVORY, 0.257, 2.32 * invite, CONTACT);
    s.ribbon(
      s.at(tip, 0.94, 0.06, 0.22),
      knuckle,
      tip,
      gate(v, 0, 0.51),
      gate(v, 0.57, 1),
      hue,
      SHINE,
      0.212,
      1.91 * invite,
      s.count(4, 2),
      0.28
    );
    if (s.left && !s.low)
      s.line(tip, s.at(tip, 0.084, 0.528), STEEL, THREAD, 0.136, invite * 1.9, 0.034, 0.21 * invite);
  }
  const k = dive * 0.81 + invite * 0.53;
  flare(s, eye, hue, 0.79 + 0.4 * high, k);
  if (dive > 0.013) {
    for (let n = 0; n < s.count(9, 2) && s.left; n++) {
      const side = n % 2 ? -1 : 1,
        b = side > 0 ? a.other : a.foot;
      const u = fract(age * 1.38 + 0.295 * n);
      const root = s.at(b, side * 0.11, -0.07, 0.14 * rand(41 + n));
      const spread = (0.52 + rand(n) * 1.31) * u;
      const p = s.at(root, side * spread, high * u * 1.38 - 0.078 * u, -0.25 - 0.47 * u);
      const q = s.at(p, side * 0.36 * u, 0.11 + 0.43 * high, -0.23);
      const light = dive * wave(u);
      s.line(p, q, n % 3 ? STEEL : hue, n % 4 ? RUSH : SHINE, 0.168, 1.29 * light, 0.029, 0.18 * light, n);
    }
  }
  const air = gate(u, 0.329, 0.64),
    wash = wave(gate(u, 0.316, 0.849));
  if (wash > 0.028)
    for (let j = -1; j < 2 && s.left; j += 2) {
      const p = s.flat(a.base, j * 0.34, 0.081, -0.88);
      const b = s.flat(a.base, j * (0.53 + 3.61 * air), 0.12, 0.34);
      const t = s.flat(a.base, j * 1.69 * air, 0.095, 1.31);
      s.ribbon(
        p,
        b,
        t,
        gate(air, 0, 0.957),
        gate(u, 0.58, 0.854),
        STEEL,
        THREAD,
        0.193,
        1.22 * wash,
        s.count(4, 1),
        0.24
      );
    }
  if (k > 0.056) gleam(s, a.base, hue, age, k, 0.54 + 1.14 * high, 1.53 + high * 0.82, s.count(6, 2));
}

// Fold the light on the four real pylons down to a single scanline.
// Their existing state controls the cut to static and the blackout.
// Never light an absent panel, even if a phase was triggered out of turn.
function audience(s, u, hue, dark) {
  const screens = s.g.world.forest?.screens,
    props = s.g.world.destructibles?.list;
  if (!screens || !props || u > (dark ? 0.793 : 0.564)) return;
  const fill = gate(u, 0.04, 0.17) * (1 - gate(u, dark ? 0.58 : 0.34, dark ? 0.791 : 0.54));
  if (fill < 0.048) return;
  for (let i = 0; i < screens.length && s.left; i++) {
    const panel = screens[i];
    if (panel._burnt) continue;
    let upright = false;
    for (let j = 0; j < props.length; j++) {
      if (props[j].def !== panel.def) continue;
      upright = props[j].state === 0;
      break;
    }
    if (!upright) continue;
    const p = s.pt(panel.x, panel.y0 + panel.h * 0.55, panel.z);
    const key = i * 2.4 + u * 46.1,
      v = 0.5 + 0.5 * sin(key);
    const glow = fill * (0.87 + 0.32 * v);
    s.axis(-panel.uz, panel.ux);
    const a = s.at(p, -0.54 * panel.w, 0.33 * (v - 0.5), 0.09);
    s.line(a, s.at(a, panel.w * 1.09), dark ? hue : STEEL, CARRY + EDGE, 0.286, 1.92 * glow, 0.21, 1.31 * glow, i);
    if (!s.low && s.left) {
      const f = gate(u, 0.12, 0.37);
      const q = s.at(p, -0.51 * panel.w, (0.96 - f) * panel.h * 0.47, 0.084);
      s.line(q, s.at(q, panel.w * (0.62 + 0.47 * v)), hue, SHINE, 0.191, glow * 1.67, 0.081, 0.37 * glow);
      if (s.left) gleam(s, p, hue, 2 * u + i, glow, 1.29, 2.32, 2);
    }
  }
}

// A belt of heat trails the *turn*, above the player's head, rather than
// cutting a new line across the street. Bright slivers skip along its lip.
function wild(s, b, a, hue, hot) {
  const start = a.p,
    end = a.to;
  const v = gate(b.t, 0.006, 0.147),
    tail = 1 - gate(b.t, 1.12, 1.26);
  const light = v * tail * hot;
  if (light < 0.026) return;
  const time = b.t + (a.c === 'lit' ? 0 : b.fadeT);
  for (let i = 0; i < s.count(5, 2) && s.left; i++) {
    const u = fract(time * 0.681 + i * 0.394);
    const g = light * wave(u);
    const p = s.mix(start, end, 0.064 + u * 0.85);
    const r = rand(i + 41);
    const w = (0.41 + 2.53 * u) * (0.473 + 0.637 * r);
    const y = (i === 1 ? 0.49 : -0.21) * u;
    const q = s.at(p, -w * 0.56, y * 0.71, -w * 0.19);
    const endKnot = s.at(p, -w, y, -w * (0.63 + r));
    s.bend(
      s.at(p, -0.046 * w),
      q,
      endKnot,
      i % 3 ? hue : STEEL,
      i % 2 ? THREAD : CARRY + SHINE,
      0.226,
      1.46 * g,
      s.count(3, 1),
      0.19,
      0.077,
      i
    );
    if (!s.low && s.left) {
      const chip = s.at(endKnot, -0.096 * w, y * 0.37, -0.16);
      s.line(chip, s.at(chip, -0.21, 0.079, -0.38), hue, CHIP, 0.144, 1.38 * g, 0.038, 0.32 * g, i);
      if (i % 2 && s.left) {
        const wake = s.mix(q, endKnot, 0.66);
        s.line(s.at(p, -0.11, -0.17), s.at(wake, 0.212, -0.41), IVORY, RUSH, 0.127, 1.14 * g, 0.071, 0.26 * g, i);
      }
    }
  }
}

// A brief white star inside the cut. Two uneven waterfalls of glass
// tumble out on either side. The actual prop sends its own toppling
// and ground-contact events separately.
function burn(s, b, a, hue, hot) {
  const t = b.t + (a.c === 'lit' ? 0 : b.fadeT);
  // The gaze stays on the recorded sight line. Once it has cut through
  // the pylon, the last splash belongs to its moving glass face.
  let p = a.to;
  const panels = s.g.world.destructibles?.list;
  if (panels && t > 0.17) {
    for (let j = 0; j < panels.length; j++) {
      const e = panels[j];
      if (e.kind !== 'screen' || (p.x - e.x) ** 2 + (p.z - e.z) ** 2 > 0.25) continue;
      if (e.state === 1 && e.pivot) {
        const v = e.pivot.position;
        const q = s.pt(p.x - e.x, p.y - e.y0, p.z - e.z).applyQuaternion(e.pivot.quaternion);
        p = s.off(q, e.x + v.x, e.y0 + v.y, e.z + v.z);
      } else if (e.state !== 0) return;
      break;
    }
  }
  const pulse = gate(t, 0.016, 0.173) * (1 - gate(t, 0.26, 0.46));
  const k = hot * (0.89 + 0.26 * pulse);
  if (s.left) s.dot(p, IVORY, 0.473, 2.55 * k, CARRY + CONTACT);
  const n = s.count(10, 3);
  for (let i = 0; i < n && s.left; i++) {
    const side = i % 2 ? -1 : 1,
      r = rand(i + 12);
    const u = fract(i * 0.243 + 2.53 * t);
    const h = wave(u) * k,
      reach = out(u) * (0.69 + 1.81 * r);
    const b = s.at(p, side * reach, wave(u) * (0.57 + 1.13 * rand(i + 52)) - 2.88 * u * u, -u * (0.74 + r));
    const q = s.at(b, -side * (0.14 + 0.38 * r), 0.94 * u - 0.21, 0.071);
    s.line(b, q, i % 3 ? STEEL : hue, CARRY + CHIP, 0.241, 1.93 * h, 0.061, h * 0.53, i);
    if (!s.low && s.left) {
      if (i % 3 === 1) s.line(q, s.at(q, 0.22 * side, 0.47 * u), IVORY, EDGE, 0.153, 1.35 * h);
      else s.line(p, s.mix(p, b, 0.74), hue, THREAD, 0.198, h * 1.21, 0.048, 0.53 * h);
    }
  }
  if (!s.low && s.left && pulse > 0.1) {
    const x = 0.91 + pulse * 0.893;
    s.line(s.at(p, -x, 0.086), s.at(p, x, -0.086), STEEL, SHINE, 0.237, 1.66 * pulse, 0.144, pulse);
    if (s.left) s.line(p, s.at(p, 0.27, 1.86 * pulse), IVORY, SHINE, 0.196, 2.04 * pulse);
  }
}

function shock(s, c, hue, t, dark) {
  const p = c.pin.base;
  const gain = 1 - gate(t, 0.054, 0.452);
  if (gain < 0.04) return;
  // Flash through wet asphalt only *after* his mechanical ring lands.
  // The widening rim itself remains the game's one true shock front.
  for (let i = 0; i < s.count(11, 3) && s.left; i++) {
    const a = spin(i),
      w = rand(i + 12),
      u = gate(t, 0, 0.32 + 0.17 * w),
      r = out(u);
    const b = s.polar(s.flat(p), a, 1.19 + r * (1.27 + 2.08 * w));
    const start = s.polar(b, a, -0.34 - w * 0.91, 0.112 * wave(u));
    const end = s.polar(b, a + 0.39 * (w - 0.5), 0.13 + 0.37 * w, 0.06);
    s.line(
      start,
      end,
      i % 3 === 1 ? hue : dark ? STEEL : IVORY,
      dark ? CHIP : GRAIN,
      0.229,
      1.53 * gain,
      0.096,
      0.37 * gain,
      i
    );
    if (!s.low && s.left && i % 2 === 0) {
      const h = s.polar(end, a, 0.21, (0.31 + w * 0.89) * wave(u));
      s.line(
        h,
        s.off(h, 0.036, 0.31 - 0.77 * u, 0.071),
        dark ? STEEL : hue,
        RUSH,
        0.164,
        1.65 * gain,
        0.054,
        gain * 0.29,
        i
      );
    }
  }
}

// The first turn climbs from lip to eyes. The second looks away at the
// wall of faces. A blackout is meaningful only while the screens exist.
export function afterimage(s, c, d, n, u, t) {
  const p = c.pose,
    a = s.sig.beams.latest(),
    b = d.glare.B;
  const eye = d.glare.eyePoint(s.pt()),
    dark = n === 3,
    hue = metal(d);
  const fire = a.live && a.tag === (dark ? 'burnScreens' : 'wildGlare') && b.attack === a.tag;
  const hot = fire ? a.b * (1 - gate(a.age, 0.016, 0.076)) : 0;
  s.face(d.yaw);
  if (t < 0) {
    const h = gate(u, 0.043, 0.27) * (1 - gate(u, dark ? 0.22 : 0.53, dark ? 0.39 : 0.69));
    const hand = dark ? p.head : p.off;
    if (h > 0.04) {
      const take = gate(u, dark ? 0.11 : 0.36, dark ? 0.32 : 0.62);
      const v = s.mix(hand, eye, take);
      s.line(s.at(v, -0.71 * h, 0.042), s.at(v, 0.46 * h, -0.036), hue, SHINE, 0.188, h * 1.67, 0.116, 0.71 * h);
      if (s.left) s.dot(v, IVORY, 0.237, 1.97 * h, CONTACT);
      if (!s.low)
        for (let i = 0; i < 6 && s.left; i++) {
          const side = i % 2 ? -1 : 1,
            a = fract(u * 3.8 + i * 0.267);
          const b = s.at(v, side * (0.69 + rand(12 + i)), 0.82 - 0.37 * i, -0.48);
          const q = s.mix(b, v, out(a));
          s.line(q, s.mix(q, b, 0.27), i % 2 ? hue : STEEL, RUSH, 0.175, h * wave(a) * 1.56, 0.023, 0.16 * h);
        }
    }
    if (!dark) {
      const g = wave(gate(u, 0.44, 0.738));
      flare(s, eye, hue, 1.13, g);
      if (g > 0.06 && !s.low) gleam(s, p.base, hue, u * 2, g, 0.84, 1.2, 4);
    }
  }
  if (hot > 0.046 && s.left) {
    const x = a.p,
      y = a.to;
    s.axis(y.x - x.x, y.z - x.z);
    s.line(x, y, IVORY, RAY, 0.17, 1.46 * hot, 0.12, 1.21 * hot);
    if (s.left) s.dot(x, hue, 0.246, hot * 1.66, SHINE);
  }
  // Leave the core of each laser intact even on the impact frame.
  if (t >= 0 && c.hasPin) shock(s, c, hue, t, dark);
  if (hot > 0.046 && s.left) {
    if (dark) burn(s, b, a, hue, hot);
    else wild(s, b, a, hue, hot);
  }
  if (t < 0 && s.left) audience(s, u, hue, dark);
  if (!dark || t < 0.025 || !s.left || !c.hasPin) return;
  // Smoke from a torn cape. Two short edges go cold as he rises.
  s.face(d.yaw);
  for (let i = 0; i < s.count(7, 3) && s.left; i++) {
    const side = i % 2 ? -1 : 1;
    const u = gate(t, 0.024 + 0.039 * i, 0.63 + 0.031 * i);
    const base = s.at(p.spine, side * 0.42, -0.19, -0.36);
    const q = s.at(base, side * u * (0.81 + rand(i)), u * (1.45 - 1.39 * u), -u * 1.82);
    s.line(
      q,
      s.at(q, -0.12 * side, 0.34 - 0.66 * u, -0.34),
      i % 4 ? STEEL : hue,
      i % 3 ? CHIP : MIST,
      0.184,
      1.14 * wave(u),
      0.086,
      0.38 * wave(u),
      i
    );
  }
}

// Two broken attempts to get up. The second one can lift only the
// reflection on his armour. The pupils in the actual model go dark
// at 1.6 s. Don't relight them. Collapse along his final bow.
export function blackout(s, a, d, q, t, f) {
  const eye = d.glare.eyePoint(s.pt()),
    hue = metal(d);
  const knee = s.flat(a.base),
    down = gate(t, 0.035, 0.357),
    heat = 1 - gate(t, 0.13, 0.48);
  const first = wave(gate(t, 0.358, 1.34)),
    last = wave(gate(t, 1.34, 2.31));
  const ashen = 1 - gate(t, 1.21, 1.61);
  const k = heat + 0.89 * first + 0.56 * last;
  if (t < 1.61) flare(s, eye, hue, 1.32 * heat + 0.64 * first, (heat + 0.91 * first) * ashen);
  // A doubled reflection splays out under his knees on the first drop.
  // Each later attempt draws a shorter, colder version toward him.
  if (k > 0.029) {
    const len = 0.31 + 1.79 * k;
    gleam(s, knee, ashen > 0.16 ? hue : STEEL, t, k, 0.32 + 0.97 * k, len, s.count(6, 2));
    for (let j = -1; j < 2 && s.left; j += 2) {
      const p = j < 0 ? a.wing : a.left,
        b = j < 0 ? a.hand : a.off;
      const effort = first > 0.01 ? first : last;
      const light = first > 0.01 ? hue : STEEL;
      if (effort > 0.07 && s.left) {
        const c = s.at(p, 0.24 * j, -0.16, -0.21);
        const shoulder = s.at(p, 0.31 * j, 0.097, 0.031);
        s.ribbon(
          shoulder,
          c,
          b,
          gate(effort, 0, 0.71),
          gate(effort, 0.63, 1),
          light,
          SHINE,
          0.197,
          1.56 * effort,
          s.count(3, 1),
          0.336
        );
        if (s.left) s.dot(p, light, 0.19, 1.53 * effort, SHINE);
        // One pulse crosses first the raised shoulder, then the wrist.
        // The step on one side lags the other by a fraction of a beat.
        const time = first > 0.01 ? t - 0.452 : t - 1.434;
        const u = gate(time, 0.071 * j, 0.646 + 0.026 * j);
        const palm = s.at(b, 0.137 * j, -0.038, 0.063);
        const point = s.mix(shoulder, palm, u);
        if (!s.low && s.left)
          s.line(point, s.mix(point, p, 0.56), light, SHINE, 0.189, wave(u) * 1.78, 0.091, 0.81 * wave(u));
        if (s.left) s.dot(point, STEEL, 0.172, 1.65 * wave(u), CONTACT);
        if (!s.low && s.left && u > 0.28) {
          const r = gate(u, 0.28, 1);
          const p = s.flat(b, j * 0.31, 0.089, 0.19);
          const q = s.mix(b, p, r);
          s.line(q, s.at(q, -0.024 * j, 0.23, 0.013), light, THREAD, 0.173, wave(r) * 1.81);
        }
      }
      if (t < 0.72 && s.left) {
        const split = s.at(knee, j * 2.79, 0.17, 0.21);
        const tip = s.at(knee, j * 1.38, 0.084, -1.44);
        s.ribbon(
          knee,
          split,
          tip,
          down,
          gate(t, 0.181, 0.702),
          hue,
          SHINE,
          0.257,
          1.76 * wave(t / 0.721),
          s.count(4, 1),
          0.236
        );
      }
    }
  }
  if (t < 0.738)
    for (let i = 0; i < s.count(11, 2) && s.left; i++) {
      const u = gate(t, 0.01 + 0.014 * i, 0.49 + 0.17 * rand(i));
      const r = out(u) * (0.89 + 1.53 * rand(i + 4)),
        a = spin(i);
      const b = s.polar(knee, a, r, (0.54 + 0.71 * rand(i + 11)) * wave(u));
      const end = s.polar(b, a, -0.33, 0.22 - 0.48 * u);
      s.line(b, end, i % 3 ? hue : IVORY, CHIP, 0.171, 1.72 * wave(u), 0.053, 0.54 * wave(u), i);
    }
  // Eye smoke rises a little way before the falling rain takes over.
  if (t > 1.17 && t < 2.39 && s.left) {
    const cooling = wave(gate(t, 1.17, 2.39));
    for (let i = 0; i < s.count(7, 2) && s.left; i++) {
      const side = i % 2 ? -1 : 1;
      const v = fract((t - 1.17) * 1.06 + i * 0.286);
      const p = s.at(eye, 0.31 * v + side * (0.113 + v * 0.252), v * 1.37, -0.21 * v);
      const q = s.at(p, 0.202, 0.338, -0.114);
      s.line(p, q, STEEL, MIST, 0.227, 0.94 * cooling * wave(v), 0.139, 0.27 * cooling, i);
    }
  }
  if (f > 0.015 && s.left) {
    const u = gate(f, 0.071, 0.98),
      intensity = wave(u);
    const last = gate(f, 0.06, 0.39) * (1 - gate(f, 0.39, 0.858));
    const exit = s.flat(a.head, 0.061, 0.091, 0.24);
    // Sheet of water over the asphalt. A broken strip runs backwards
    // toward his hand and contracts in the same direction as the bow.
    if (last > 0.019) {
      for (let i = 0; i < s.count(8, 3) && s.left; i++) {
        const side = i % 2 ? -1 : 1,
          dim = 1 - gate(u, 0.18 + 0.019 * i, 0.59 + 0.047 * i);
        const x = 0.13 + rand(i + 42) * 1.29;
        const z = 0.075 + rand(i + 7) * 1.21;
        const p = s.at(exit, side * x * dim, 0.023, z - 0.48);
        const b = s.at(p, -side * 0.53 * dim, 0.016, 0.74 * dim);
        const m = s.at(p, -side * (0.29 + 0.531 * rand(i)), 0.031, 0.26);
        const h = last * (1.37 + 0.39 * sin(i + u * 13));
        s.bend(
          p,
          m,
          b,
          i % 3 ? hue : STEEL,
          i % 3 === 1 ? GRAIN : SHINE,
          0.242,
          h * dim,
          s.count(2, 1),
          0.266,
          0.313,
          i
        );
      }
    }
    for (let i = 0; i < s.count(14, 4) && s.left; i++) {
      const side = i % 2 ? -1 : 1,
        m = rand(i + 15),
        r = rand(7 + i);
      const fall = gate(u, 0.34 * m, 0.647 + 0.31 * m);
      const b = s.at(exit, side * (0.26 + 1.49 * r), 0, 0.61 - 0.39 * m);
      const top = s.at(b, 0.25 * (r - 0.5), 1.24 + 2.18 * m, -0.19);
      const p = s.mix(top, b, fall);
      const h = intensity * wave(fall);
      s.line(p, s.at(p, 0, 0.48 + 0.37 * m, -0.08), i % 4 ? STEEL : hue, RUSH, 0.139, 1.54 * h, 0.039, 0.13 * h, i);
      if (!s.low && s.left && fall > 0.7) {
        const hit = wave((fall - 0.7) / 0.31) * intensity;
        s.line(b, s.at(b, side * (0.17 + 0.38 * r), 0.027, 0.15), IVORY, CHIP, 0.181, 1.74 * hit, 0.071, 0.44 * hit);
      }
    }
  }
}

// During the thrust the air behind the body splinters like safety glass.
// Keep the entry point white, then let the contact go dark before the
// returning blade sweeps across the same space. No forks toward the player.
// Interleave the high, low and crossing pieces so the crown separates
// from the tip even looking along the point. The first four form the
// whole fan on reduced effects.
const chips = [
  [-0.64, 1.31, 2.32],
  [1.71, 0.29, 3.41],
  [-2.25, -0.53, 1.83],
  [0.74, 1.74, 1.55],
  [0.29, -0.31, 3.89],
  [-1.92, 1.59, 3.15],
  [2.53, 0.65, 2.26],
  [-1.11, 0.19, 2.77],
  [0.82, 0.61, 3.22],
  [-0.77, 0.79, 1.29],
];
export function splinterlight(s, q) {
  const t = q.age,
    base = q.p,
    metallic = metal(s.d);
  if (t > 0.639) return;
  const h = gate(t, 0.009, 0.072) * (1 - gate(t, 0.194, 0.481));
  if (t < 0.286 && s.left) {
    const edge = s.at(base, 0, 0.09, 0.21),
      m = gate(t, 0.018, 0.209);
    const b = s.at(edge, -0.37, 0.36, 1.04);
    const tail = s.at(edge, -0.43, 0.39, 2.48);
    s.ribbon(edge, b, tail, m, gate(t, 0.081, 0.285), IVORY, RUSH, 0.226, h * 1.86, s.count(4, 2), 0.33);
  }
  for (let i = 0; i < s.count(10, 4) && s.left; i++) {
    const side = i % 2 ? -1 : 1,
      r = rand(i + 48),
      w = rand(i + 17);
    const v = gate(t, 0.013 + 0.028 * i, 0.381 + 0.181 * r),
      j = out(v);
    const chip = chips[i],
      turn = sin(1.71 * i + 6.91 * v);
    const p = s.at(base, chip[0] * j, chip[1] * j - 1.41 * v * v, 0.364 + chip[2] * j);
    const a = s.at(p, -0.237 * turn, 0.089 + 0.24 * w - 0.29 * v, -0.281 - 0.221 * r);
    const b = s.at(p, 0.12 * side, 0.16 - 0.33 * v, -0.13);
    const k = wave(v) * (1 - gate(t, 0.192, 0.448));
    s.line(
      p,
      a,
      i % 3 ? metallic : STEEL,
      i % 2 ? CHIP : CARRY + SHINE,
      i < 2 ? 0.154 : 0.167,
      1.42 * k,
      0.037,
      0.31 * k,
      i
    );
    if (s.left && (!s.low || i < 2)) s.line(p, b, IVORY, THREAD, 0.127, (1.37 + 0.41 * turn) * k, 0.049, 0.36 * k, i);
    if (!s.low && s.left && i % 3 === 1) s.line(b, a, STEEL, EDGE, 0.134, 1.14 * k, 0.051, 0.28 * k);
    if (i % 2 === 1 && s.left && chip[1] < 0.51) {
      const r = s.flat(p, 0, 0.096, 0.21);
      s.line(r, s.at(r, -0.194 * side, 0.013, 0.33), metallic, GRAIN, 0.177, k * 1.12, 0.093, 0.42 * k);
    }
  }
}
