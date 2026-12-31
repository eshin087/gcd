// The blade against shots (ADR-shot-cut): its sounds, played by combat/shotcut/shotCut.js `sound(name)`. Steel
// through fire, air torn, weight: no bells, no notes that climb with the streak (the owner's ear). A cut is
// short and dry (there can be ten a second); the big ones have the low end.
import { ping, burst, swish, thump } from './sfx.js';
import { glide, num, rnd } from './dsp.js';

/** Struck steel, dull and short: a few inharmonic partials. */
function steel(v, t, f, a, d) {
  for (const [r, k, l] of [[1, 1, 1], [2.41, 0.6, 0.7], [3.86, 0.35, 0.5]]) ping(v, t, 'triangle', f * r * rnd(0.985, 1.015), a * k, d * l, 0.001);
}
/** Air torn by something fast: from f0 to f1 Hz over d s. */
function tear(v, t, f0, f1, a, d, q = 1.4) {
  const f = swish(v, t, 'white', 'bandpass', f0, q, [[0, 0], [d * 0.12, a], [d * 0.45, a * 0.5], [d, 0]]);
  glide(f.frequency, t, f0, f1, d);
}

export const SHOTCUT_SFX = {
  shot_cut: {
    prio: 5, rev: 0.14, gap: 0.03,
    play(v, t, o) {
      const k = 0.75 + 0.3 * Math.min(1.6, num(o.k, 1));
      burst(v, t, 'white', 'highpass', 3600, 0.8, 0.32 * k, 0.045, 0.0006);
      tear(v, t, 5600, 1300, 0.3 * k, 0.15);
      thump(v, t, 165, 58, 0.07, 0.54 * k, 0.15);
      steel(v, t, 510, 0.045 * k, 0.12);
      burst(v, t + 0.02, 'pink', 'bandpass', 700, 0.8, 0.22 * k, 0.2, 0.01); // the shot going out
    },
  },
  shot_cutMore: {
    prio: 3, rev: 0.1, gap: 0.035,
    play(v, t) {
      burst(v, t + rnd(0, 0.03), 'white', 'bandpass', rnd(2600, 3600), 1.1, 0.14, 0.05, 0.001);
      burst(v, t + 0.02, 'pink', 'bandpass', 800, 0.8, 0.1, 0.14, 0.008);
    },
  },
  shot_deflect: {
    prio: 6, rev: 0.22, gap: 0.05,
    play(v, t, o) {
      const k = 1 + 0.3 * num(o.k, 0);
      burst(v, t, 'white', 'bandpass', 2700, 0.9, 0.55 * k, 0.06, 0.0006);
      steel(v, t, 392, 0.11 * k, 0.2);
      thump(v, t, 180, 46, 0.1, 0.85 * k, 0.26);
      tear(v, t + 0.05, 1500, 4200, 0.2, 0.26, 1.8); // away
    },
  },
  shot_reflect: {
    prio: 8, rev: 0.32, gap: 0.08,
    play(v, t, o) {
      const k = 0.85 + 0.3 * num(o.k, 0);
      burst(v, t, 'white', 'bandpass', 2200, 0.7, 0.75 * k, 0.09, 0.0006);
      burst(v, t, 'pink', 'lowpass', 900, 0.7, 0.6 * k, 0.3, 0.002);
      steel(v, t, 318, 0.14 * k, 0.3);
      thump(v, t, 150, 34, 0.16, 1.05 * k, 0.5);
      tear(v, t + 0.06, 900, 5200, 0.34 * k, 0.42, 1.3);
    },
  },
  shot_returnHit: {
    prio: 6, rev: 0.2, gap: 0.05,
    play(v, t) {
      burst(v, t, 'white', 'bandpass', 1700, 0.8, 0.45, 0.07, 0.001);
      thump(v, t, 150, 45, 0.1, 0.8, 0.24);
      burst(v, t + 0.01, 'pink', 'lowpass', 1100, 0.7, 0.35, 0.2, 0.003);
    },
  },
  shot_returnBig: {
    prio: 8, rev: 0.36, gap: 0.08,
    play(v, t) {
      burst(v, t, 'white', 'bandpass', 1300, 0.6, 0.7, 0.12, 0.001);
      thump(v, t, 120, 30, 0.2, 1.15, 0.65);
      burst(v, t + 0.01, 'pink', 'lowpass', 700, 0.6, 0.75, 0.55, 0.004);
      tear(v, t, 3800, 260, 0.26, 0.55, 0.9);
    },
  },
  shot_carve: {
    prio: 7, rev: 0.2, gap: 0.05,
    play(v, t, o) {
      const u = num(o.k, 0);
      burst(v, t, 'white', 'highpass', 3000, 0.8, 0.4, 0.06, 0.0006);
      tear(v, t, 4600, 700, 0.42, 0.28, 1.1);
      thump(v, t, 150, 46, 0.1, 0.8 + 0.15 * u, 0.24);
      steel(v, t, 430, 0.07, 0.16);
    },
  },
  shot_carved: {
    prio: 9, rev: 0.4, gap: 0.1,
    play(v, t) {
      burst(v, t, 'white', 'highpass', 2400, 0.7, 0.6, 0.1, 0.0006);
      tear(v, t, 6200, 220, 0.55, 0.75, 0.8);
      thump(v, t, 130, 28, 0.24, 1.15, 0.8);
      steel(v, t, 286, 0.1, 0.35);
    },
  },
  // a cut half meets the floor behind him
  shot_land: {
    prio: 3, rev: 0.2, gap: 0.06,
    play(v, t, o) {
      const k = 0.6 + 0.6 * num(o.k, 0.5);
      thump(v, t, 125, 42, 0.09, 0.5 * k, 0.24);
      burst(v, t, 'pink', 'lowpass', 900, 0.7, 0.34 * k, 0.26, 0.003);
    },
  },
  // a surge on its way down a beam: air driven ahead of it, loudest as it reaches the blade (0.42 s: tuning.js duel.lead)
  shot_rush: {
    prio: 6, rev: 0.16, gap: 0.1,
    play(v, t) {
      const f = swish(v, t, 'white', 'bandpass', 420, 1.1, [[0, 0], [0.14, 0.08], [0.34, 0.36], [0.41, 0.42], [0.5, 0]]);
      glide(f.frequency, t, 420, 1900, 0.41);
      swish(v, t, 'pink', 'lowpass', 320, 0.7, [[0, 0], [0.34, 0.5], [0.42, 0.6], [0.54, 0]]);
    },
  },
  // the sword bites into a beam and holds it: the hit, then the grind of it
  shot_lock: {
    prio: 9, rev: 0.28, gap: 0.2,
    play(v, t, o) {
      const T = 0.55 + 0.5 * num(o.k, 1);
      burst(v, t, 'white', 'bandpass', 2400, 0.7, 0.7, 0.1, 0.0006);
      thump(v, t, 140, 36, 0.16, 1, 0.45);
      steel(v, t, 300, 0.11, 0.3);
      for (let i = 0, n = Math.round(T / 0.045); i < n; i++) burst(v, t + 0.06 + i * 0.045 * rnd(0.85, 1.15), 'white', 'bandpass', rnd(1700, 3900), 1.6, 0.13 + 0.12 * (i / n), 0.06, 0.004);
      swish(v, t, 'pink', 'bandpass', 210, 0.8, [[0, 0], [0.05, 0.5], [T * 0.8, 0.75], [T, 0.2], [T + 0.08, 0]]);
    },
  },
  // the last blow of a clash (tuning.js duel.last): the air drawn in to his hands, lower and fuller, and held (0.8 s) ...
  shot_gather: {
    prio: 8, rev: 0.24, gap: 0.3,
    play(v, t, o) {
      const k = 0.75 + 0.3 * num(o.k, 0.5);
      const f = swish(v, t, 'white', 'bandpass', 2600, 1, [[0, 0], [0.2, 0.05 * k], [0.62, 0.3 * k], [0.76, 0.36 * k], [0.8, 0]]);
      glide(f.frequency, t, 2600, 380, 0.78);
      swish(v, t, 'pink', 'lowpass', 240, 0.8, [[0, 0], [0.3, 0.16 * k], [0.74, 0.8 * k], [0.8, 0]]);
      for (let i = 0; i < 12; i++) burst(v, t + 0.1 + 0.62 * (1 - (1 - i / 12) ** 1.6) * rnd(0.96, 1.04), 'white', 'bandpass', rnd(900, 2600), 2, (0.05 + 0.012 * i) * k, 0.04, 0.003);
    },
  },
  // ... all of it let go at once, and on its way (0.7 s, slowed) ...
  shot_throw: {
    prio: 9, rev: 0.34, gap: 0.3,
    play(v, t) {
      burst(v, t, 'white', 'bandpass', 1500, 0.6, 0.6, 0.1, 0.001);
      thump(v, t, 118, 27, 0.2, 1.1, 0.6);
      const f = swish(v, t, 'white', 'bandpass', 300, 0.8, [[0, 0], [0.05, 0.3], [0.5, 0.4], [0.66, 0.62], [0.72, 0]]);
      glide(f.frequency, t, 300, 1500, 0.68);
      swish(v, t, 'pink', 'lowpass', 300, 0.7, [[0, 0], [0.06, 0.6], [0.6, 0.85], [0.72, 0]]);
    },
  },
  // ... and on the steel: one hard dull knock, and the strain of it for as long as nothing moves (0.15 .. 0.3 s)
  shot_pile: {
    prio: 10, rev: 0.3, gap: 0.1,
    play(v, t, o) {
      const u = num(o.k, 1), k = 0.7 + 0.35 * u, T = 0.14 + 0.16 * u;
      burst(v, t, 'white', 'bandpass', 1900, 0.6, 0.75 * k, 0.08, 0.0006);
      thump(v, t, 132, 31, 0.12, 1.15 * k, 0.4);
      steel(v, t, 262, 0.12 * k, 0.22);
      for (let i = 0, n = Math.round(T / 0.022); i < n; i++) burst(v, t + 0.04 + i * 0.022 * rnd(0.85, 1.15), 'white', 'bandpass', rnd(1300, 3000), 1.8, (0.1 + 0.14 * (i / n)) * k, 0.03, 0.002);
      swish(v, t, 'pink', 'lowpass', 190, 0.9, [[0, 0], [0.04, 0.5 * k], [T, 0.8 * k], [T + 0.05, 0]]);
    },
  },
  // the green on the sword leaps: a breath of flame, the same at every size, only fuller
  shot_grow: {
    prio: 4, rev: 0.16, gap: 0.12,
    play(v, t, o) {
      const k = 0.55 + 0.55 * num(o.k, 0.5);
      const f = swish(v, t, 'pink', 'bandpass', 520, 0.8, [[0, 0], [0.05, 0.4 * k], [0.16, 0.22 * k], [0.34, 0]]);
      glide(f.frequency, t, 340, 760, 0.12);
      thump(v, t, 92, 54, 0.12, 0.34 * k, 0.2);
    },
  },
  // the four ways the green works in him (combat/shotcut/green.js): cracks running through him, dry and faster and faster ...
  shot_crack: {
    prio: 7, rev: 0.16, gap: 0.12,
    play(v, t, o) {
      const k = 0.6 + 0.5 * num(o.k, 0.5), T = 0.1 + 0.24 * num(o.k, 0.5);
      burst(v, t, 'white', 'highpass', 3000, 0.8, 0.4 * k, 0.05, 0.0006);
      for (let i = 0; i < 9; i++) burst(v, t + T * (1 - (1 - i / 9) ** 2) * rnd(0.94, 1.06), 'white', 'bandpass', rnd(1500, 4200), 2.6, (0.12 + 0.02 * i) * k, 0.03, 0.0006);
      swish(v, t, 'pink', 'lowpass', 260, 0.8, [[0, 0], [T * 0.3, 0.2 * k], [T, 0.7 * k], [T + 0.06, 0]]);
    },
  },
  // ... one strike straight through him ...
  shot_pierce: {
    prio: 8, rev: 0.26, gap: 0.12,
    play(v, t, o) {
      const k = 0.65 + 0.5 * num(o.k, 0.5);
      burst(v, t, 'white', 'highpass', 4200, 0.8, 0.6 * k, 0.035, 0.0006);
      tear(v, t, 8200, 900, 0.5 * k, 0.12, 2.2);
      thump(v, t, 170, 52, 0.05, 0.6 * k, 0.16);
    },
  },
  // ... lightning: a hard crack, and the buzz of it going to ground
  shot_zap: {
    prio: 6, rev: 0.2, gap: 0.04,
    play(v, t, o) {
      const k = 0.5 + 0.6 * num(o.k, 0.5);
      burst(v, t, 'white', 'highpass', rnd(2400, 3400), 0.8, 0.42 * k, 0.03, 0.0005);
      for (let i = 0; i < 5; i++) burst(v, t + 0.012 + i * 0.013 * rnd(0.7, 1.3), 'white', 'bandpass', rnd(900, 3600), 1.8, 0.22 * k * (1 - i / 6), 0.014, 0.0005);
      thump(v, t, 120, 44, 0.06, 0.45 * k, 0.14);
    },
  },
  // he is thrown by it
  shot_release: {
    prio: 9, rev: 0.4, gap: 0.15,
    play(v, t, o) {
      const k = 0.7 + 0.45 * num(o.k, 0.5);
      burst(v, t, 'white', 'highpass', 2600, 0.7, 0.55 * k, 0.09, 0.0006);
      tear(v, t, 6000, 240, 0.52 * k, 0.4 + 0.35 * k, 0.8);
      thump(v, t, 135, 28, 0.22, 1.15 * k, 0.7);
      swish(v, t, 'pink', 'lowpass', 620, 0.6, [[0, 0], [0.03, 0.7 * k], [0.3, 0.35 * k], [0.75, 0]]);
      steel(v, t, 300, 0.09 * k, 0.3);
    },
  },
  shot_lost: {
    prio: 4, rev: 0.18, gap: 0.2,
    play(v, t) {
      for (let i = 0; i < 5; i++) burst(v, t + i * 0.045 * rnd(0.7, 1.3), 'white', 'bandpass', rnd(1500, 3000), 3, 0.09, 0.05, 0.001);
      thump(v, t, 110, 50, 0.1, 0.3, 0.2);
    },
  },
};
