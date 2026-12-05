// THE LANCE (?dbLance=0|a|b|c; default 0 = the deathblow as the owner last saw it; ADR-kill-frame). The owner,
// 2026-12-05, on round 5 with their reference clip again: "it still doesn't look clear the sword went into the boss's
// body. also the special effect doesn't look similar to the reference video. i want it to look almost the same vfx
// from 02 - 04 sec mark ... show me 2-3 more variations to make it similar and epic like the video".
//
// What the reference does in those two seconds, frame by frame (12 fps): a red ring spirals in on the target to a
// bright core (the wind-up); a long white-pink LANCE shoots through him along the blow, far past his back (four or
// five times his height), a cross-shaped flare with a thin halo where it passes; the impact frame (white paper, a
// black ink SPLAT of spikes round the hit); then a big burst of red streaks along the same line, both ways, a white
// core, sparks. At our game camera (high, behind the hero) the thrust runs straight up the screen, so a line along
// it at chest height is what makes "through him" read: the fire field's soft depth test hides the part inside him.
//
//   a  the lance: at the contact the line through him and on out of his back, a racing head, the cross flare and
//      its halo; when the world comes back, a burst of streaks out of his back along the line
//   b  a + the wind-up: a ring spiralling in on his chest through the last cut's run-in, a core that brightens,
//      thin crescents; the contact held a little longer
//   c  b + the reference's impact frame and finale: a splat of hot spikes round the wound that the paper frame
//      prints as black ink, and the burst both ways along the line, bigger, in a longer slow motion
//
// Round 7 (the owner, 2026-12-05, with three stills of the clip): "i want the lance effect to show as the character
// is doing his motion (1st picture), the lance showing the impact with the streak coming out behind the boss, and the
// black and white moment to capture the impact during the hit". So the lance is the hero's, from the wind-up on:
//   d  THE CHARGE through the last cut's run-in (a white-hot core on his blade's point, a long streak behind it
//      along his run, a crown of red spikes round it, a fan of hot streaks ahead); at the contact the streak shoots
//      out of his back, a ring round the wound, needle sparks, red smears behind him; then the paper frames (the
//      ring, the streak's lines and a big comet of ink out of his back, its edges rust red); then the burst
//   e  d with the paper frames ON the contact: the hit is the black and white frame, the colour comes after it
//
// All of it is heat in the fire field (the house style's small letters) in the void slot, which the kill frame lends
// the brighter `glare` palette (crimson rim, rose body, white heart: the reference's colours) while a lance variant
// is on; the sparks are glyph particles a cell in size. Driven by the kill frame (combat/killFrame.js): it calls
// lanceContact / lanceSplat / lanceBurst at its beats and lancePrelude every frame. Seeded through the kill frame's
// rng, never Math.random; nothing allocated per frame; never throws.

const OPTS = ['0', 'a', 'b', 'c', 'd', 'e'];
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
export const DBLANCE_DEFAULT = '0';
/** The switch (the Lab cycles it). */
export const DB_LANCE = { opts: OPTS, mode: OPTS.includes(q('dbLance')) ? q('dbLance') : DBLANCE_DEFAULT };
export const setDbLance = (m) => (DB_LANCE.mode = OPTS.includes(m) ? m : DBLANCE_DEFAULT);
export const lanceOn = () => DB_LANCE.mode !== '0';

/** The numbers (m, s; heat as the fire field reads it). */
export const LANCE_LOOK = Object.freeze({
  // the contact's hold and when the impact frames begin, per variant (the kill frame's own: 0.12 / 0.12)
  hold: { a: 0.14, b: 0.22, c: 0.22, d: 0.14, e: 0.02 },
  // the impact frames for the round-7 looks (one letter per 1/30 s, the kill frame's W paper; null: the kill frame's)
  frames: { d: 'WWWWWWWW', e: 'WWWWWWWWWW' },
  // after the frames: [s, scale] of slow motion (the kill frame's own: 0.35 s at 0.4)
  slow: { a: [0.4, 0.4], b: [0.45, 0.38], c: [0.6, 0.32], d: [0.55, 0.34], e: [0.55, 0.34] },
  // the line: from `front` m before his centre to `len` m past it, a blob every `step` m; `core` the white heart
  // just out of his back (`exit` m past his centre), tapering to `tip` at the far end
  line: { front: 0.9, exit: 0.35, step: 0.07, len: { a: 6.5, b: 7.5, c: 8.5, d: 8.5, e: 8.5 }, w: [0.12, 0.55, 0.07], heat: [1.3, 3.0, 0.9], life: [0.22, 0.38] },
  head: { n: 8, speed: 30, size: 0.42, heat: 2.6, life: 0.24 }, // the racing head out of his back
  // the cross flare at the exit, in the picture's plane: long [right, up] rays, short rays, the core, the halo
  flare: { long: [2.6, 1.7], w: 0.28, short: 12, shortLen: [0.4, 0.9], core: 0.8, heat: 2.6, life: 0.16, halo: { r: 0.7, n: 34, grow: 3.2, w: 0.2, life: 0.26 } },
  // the wind-up ring (b, c): radius from r0 to r1 over `dur` s of the last cut, turning `spin` rad/s, an arc of
  // `arc` of the circle; the core on his chest; crescents round him
  ring: { r0: 2.1, r1: 0.55, dur: 0.42, spin: 9, arc: 0.82, n: 30, w: 0.24, heat: [1.5, 2.7], core: [0.18, 0.6], crescents: 3, cresR: [1.2, 1.8] },
  // the paper frame's ink splat (c): spikes round the wound
  splat: { n: 24, len: [0.8, 2.8], w: 0.46, step: 0.07, heat: 2.6, life: 0.42, core: 1.4 },
  // the burst when the world comes back: streaks along the line (`spread` rad off it), sparks
  burst: { n: { a: 26, b: 32, c: 52, d: 46, e: 46 }, seg: 10, speed: [10, 28], spread: 0.26, up: 0.35, w: [0.34, 0.05], heat: 2.1, life: [0.32, 0.6], drag: 2.2, core: 1.1, sparks: { a: 40, b: 50, c: 90, d: 110, e: 110 } },
  // d, e: the charge on the blade's point through the run-in (u: 0 at the last cut's start, 1 at its wind-up's end):
  // the core; the streak behind it (`len` m, a blob every `step`); the crown's spikes (red: low heat); the fan ahead
  // (sized for the game camera, ~28 m off: a 0.1 m blob is ~4 px there, so everything here is big). `path`: the
  // streak the point leaves along its own swing (the last `n` points, ~1/60 s apart), the motion's diagonal on screen
  charge: {
    core: [0.5, 1.5], coreHeat: [2.2, 3.0], life: 0.06,
    trail: { len: [2.0, 7.0], step: 0.12, w: [0.35, 0.9, 0.08], heat: [2.8, 1.0] },
    path: { n: 16, keep: 0.16, step: 0.1, w: [0.6, 0.1], heat: [2.9, 1.2] },
    spikes: { n: 12, len: [1.2, 3.8], step: 0.14, w: [0.5, 0.06], heat: [1.5, 0.6] },
    fan: { n: 6, spread: 0.42, len: [1.5, 4.5], step: 0.15, w: [0.42, 0.05], heat: [2.4, 0.8] },
  },
  // d, e: the ring round the wound at the contact (in the picture's plane; hot to the end of the paper frames: ink)
  iring: { r: 1.8, n: 70, arc: 0.86, w: 0.36, heat: 2.4, heatEnd: 1.4, life: 0.32 },
  // d, e: needle sparks at the contact (glyph particles), both ways along the blow
  needles: { n: 70, speed: [10, 30], fan: 0.9, life: [0.18, 0.42], size: [0.08, 0.12] },
  // d, e: red smears behind him (wide, dull, slow): at the contact and with the burst
  smear: { n: 8, seg: 10, back: 0.9, side: [0.3, 1.6], speed: [3, 9], size: [0.7, 0.25], heat: [0.36, 0.5], life: [0.6, 0.95], drag: 1.6 },
  // d, e: the paper frames' ink: a comet out of his back (from `s0` m past his centre, `len` long, `wide` m at its
  // widest, rounded at the far end, `gap` of its blobs left out: ragged) and the streak's lines back toward the hero,
  // both turned `tilt` rad off the blow so the splash crosses the picture on a diagonal, as on the reference's frame
  comet: { s0: 0.35, len: 4.6, wide: 2.2, tilt: 0.6, gap: 0.22, step: 0.24, size: 0.62, heat: 2.5, heatEnd: 1.6, life: 0.22, edge: 26 },
  lines: { n: 7, len: [3.0, 7.0], side: [0.3, 1.6], step: 0.12, w: 0.24, heat: 2.5, life: 0.22 },
  rim: [0.72, 0.16, 0.03], // d, e: the ink's rust-red edge on the paper (linear)
  spark: { size: [0.07, 0.12], color: [1.0, 0.75, 0.7], colorEnd: [0.45, 0.04, 0.05] },
});

let KILLFX_MODE = () => 'b';
/** The kill frame tells the lance how to read its own switch (no import cycle). */
export const lanceBind = (fn) => (KILLFX_MODE = fn);
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const V = (k) => (k !== '0' && OPTS.includes(k) ? k : 'a');
const REF = () => DB_LANCE.mode === 'd' || DB_LANCE.mode === 'e'; // (the round-7 looks)
const PRE = { armed: false, t0: -1, last: -1, path: new Float32Array(3 * 32), pt: new Float32Array(32), pn: 0 }; // (+ the charge's point path, pooled) // the wind-up: the last cut's start (real time)

/** The kill frame's contact hold for the switch (null: the kill frame's own). */
export const lanceHold = () => (lanceOn() ? LANCE_LOOK.hold[V(DB_LANCE.mode)] : null);
/** The slow motion after the frames (null: the kill frame's own). */
export const lanceSlow = () => (lanceOn() ? LANCE_LOOK.slow[V(DB_LANCE.mode)] : null);

/** The impact frames for the switch (null: the kill frame's own). */
export const lanceFrames = () => (lanceOn() ? LANCE_LOOK.frames[DB_LANCE.mode] ?? null : null);
/** The paper's ink edge colour for the switch (null: none). */
export const lanceRim = () => (REF() ? LANCE_LOOK.rim : null);

/** A point at the boss's chest `s` m along the blow from his centre. */
function along(kf, s, out) {
  const b = kf.game?.dragon?.position, d = kf.d;
  out.x = fin(b?.x) + d.x * s;
  out.y = fin(b?.y) + 1.15;
  out.z = fin(b?.z) + d.z * s;
  return out;
}
const P0 = { x: 0, y: 0, z: 0 }, P1 = { x: 0, y: 0, z: 0 };

/** The contact (the kill frame's start): the line through him, the racing head, the cross flare and its halo. */
export function lanceContact(kf) {
  try {
    if (!lanceOn() || !kf?.blood) return;
    const F = kf.game?.fx?.fire, L = LANCE_LOOK.line, k = V(DB_LANCE.mode), d = kf.d;
    if (!F) return;
    const len = L.len[k], n = Math.round((L.front + len) / L.step);
    for (let i = 0; i <= n; i++) {
      const s = -L.front + (L.front + len) * (i / n);
      // (thin before him, the white heart just out of his back, tapering to the far end)
      let u, w, h;
      if (s < L.exit) {
        u = (s + L.front) / (L.front + L.exit);
        w = L.w[0] + (L.w[1] - L.w[0]) * u * u;
        h = L.heat[0] + (L.heat[1] - L.heat[0]) * u * u;
      } else {
        u = (s - L.exit) / Math.max(0.01, len - L.exit);
        w = L.w[1] + (L.w[2] - L.w[1]) * Math.sqrt(u);
        h = L.heat[1] + (L.heat[2] - L.heat[1]) * u;
      }
      along(kf, s, P0);
      F.spawn({ x: P0.x, y: P0.y + kf._r(-0.015, 0.015), z: P0.z, life: L.life[0] + (L.life[1] - L.life[0]) * (1 - u), size: w, sizeEnd: w * 0.3, heat: h, heatEnd: 0.25, kind: 'void' });
    }
    // the head: a few hot blobs racing on out of his back along the blow
    const H = LANCE_LOOK.head;
    along(kf, L.exit + 0.2, P0);
    for (let i = 0; i < H.n; i++) {
      const sp = H.speed * (0.7 + 0.3 * (i / Math.max(1, H.n - 1)));
      F.spawn({ x: P0.x, y: P0.y, z: P0.z, vx: d.x * sp, vy: 0, vz: d.z * sp, life: H.life, size: H.size * (1 - 0.1 * i), sizeEnd: 0.05, heat: H.heat, heatEnd: 0.4, kind: 'void', drag: 1.2 });
    }
    flare(kf, F);
    if (REF()) {
      impactRing(kf, F);
      needles(kf);
      smears(kf, F, 1);
    }
  } catch (err) {
    console.error('[lance] contact failed', err);
  }
}

/** The cross flare at the exit, in the picture's plane: two long rays each way, short ones, a core, a halo. */
function flare(kf, F) {
  const FL = LANCE_LOOK.flare, cr = kf.cr, cu = kf.cu;
  along(kf, LANCE_LOOK.line.exit, P1);
  const ray = (ax, ay, az, len, w, life) => {
    const n = Math.max(3, Math.round(len / 0.07));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      F.spawn({ x: P1.x + ax * len * t, y: P1.y + ay * len * t, z: P1.z + az * len * t, life: life * (1 - 0.4 * t), size: w * (1 - 0.8 * t), sizeEnd: 0.02, heat: FL.heat - 1.4 * t, heatEnd: 0.2, kind: 'void' });
    }
  };
  for (const sg of [1, -1]) {
    ray(cr.x * sg, cr.y * sg, cr.z * sg, FL.long[0], FL.w, FL.life);
    ray(cu.x * sg, cu.y * sg, cu.z * sg, FL.long[1], FL.w, FL.life);
  }
  for (let i = 0; i < FL.short; i++) {
    const a = kf._r(0, Math.PI * 2), c = Math.cos(a), s = Math.sin(a);
    ray(cr.x * c + cu.x * s, cr.y * c + cu.y * s, cr.z * c + cu.z * s, kf._r(FL.shortLen[0], FL.shortLen[1]), FL.w * 0.6, FL.life * 0.8);
  }
  F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: FL.life, size: FL.core, sizeEnd: FL.core * 1.4, heat: 3.0, heatEnd: 0, kind: 'void' });
  const HA = FL.halo;
  for (let i = 0; i < HA.n; i++) {
    const a = (i / HA.n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const ox = cr.x * c + cu.x * s, oy = cr.y * c + cu.y * s, oz = cr.z * c + cu.z * s;
    F.spawn({ x: P1.x + ox * HA.r, y: P1.y + oy * HA.r, z: P1.z + oz * HA.r, vx: ox * HA.grow, vy: oy * HA.grow, vz: oz * HA.grow, life: HA.life, size: HA.w, sizeEnd: 0.03, heat: 1.7, heatEnd: 0.2, kind: 'void', drag: 3 });
  }
}

/** The impact frames begin (c): a splat of hot spikes round the wound, printed as black ink on the paper. */
export function lanceSplat(kf) {
  try {
    if ((DB_LANCE.mode !== 'c' && !REF()) || !kf?.blood) return;
    const F = kf.game?.fx?.fire, S = LANCE_LOOK.splat, cr = kf.cr, cu = kf.cu;
    if (!F) return;
    if (REF()) return inkComet(kf, F); // (d, e: the comet of ink out of his back and the streak's lines)
    along(kf, LANCE_LOOK.line.exit * 0.5, P1);
    F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: S.life, size: S.core, sizeEnd: S.core * 0.8, heat: S.heat + 0.4, heatEnd: 0.5, kind: 'void' }); // (the blot's body)
    for (let i = 0; i < S.n; i++) {
      const a = (i / S.n) * Math.PI * 2 + kf._r(-0.18, 0.18), c = Math.cos(a), s = Math.sin(a);
      const ox = cr.x * c + cu.x * s, oy = cr.y * c + cu.y * s, oz = cr.z * c + cu.z * s;
      // (the reference's splat: longer spikes along the blow's line on screen, the rest short and ragged)
      const len = kf._r(S.len[0], S.len[1]) * (i % 3 === 0 ? 1 : 0.55), n = Math.max(3, Math.round(len / S.step));
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        F.spawn({ x: P1.x + ox * len * t, y: P1.y + oy * len * t, z: P1.z + oz * len * t, life: S.life * (1 - 0.3 * t), size: S.w * (1 - 0.85 * t), sizeEnd: 0.03, heat: S.heat, heatEnd: 0.3, kind: 'void' });
      }
    }
  } catch (err) {
    console.error('[lance] splat failed', err);
  }
}

/** The world comes back: streaks along the line out of his back (c: both ways), a core, sparks. */
export function lanceBurst(kf) {
  try {
    if (!lanceOn() || !kf?.blood) return;
    const F = kf.game?.fx?.fire, A = kf.game?.fx?.add, B = LANCE_LOOK.burst, k = V(DB_LANCE.mode), d = kf.d, both = k === 'c' || REF();
    if (!F) return;
    along(kf, LANCE_LOOK.line.exit, P1);
    F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: 0.16, size: B.core * (both ? 1.3 : 1), sizeEnd: 0.2, heat: 3.0, heatEnd: 0, kind: 'void' });
    const n = B.n[k];
    for (let i = 0; i < n; i++) {
      const back = both && i % 3 === 2 ? -1 : 1; // (c: a third of them back along the line, through him toward the hero)
      const fan = kf._r(-B.spread, B.spread), c = Math.cos(fan), sn = Math.sin(fan);
      const ux = (d.x * c - d.z * sn) * back, uz = (d.z * c + d.x * sn) * back, uy = kf._r(-B.up, B.up) * 0.5;
      const top = kf._r(B.speed[0], B.speed[1]), life = kf._r(B.life[0], B.life[1]);
      const ox = back < 0 ? -LANCE_LOOK.line.exit * 2 * d.x : 0, oz = back < 0 ? -LANCE_LOOK.line.exit * 2 * d.z : 0;
      for (let j = 0; j < B.seg; j++) {
        const f = j / (B.seg - 1), sp = top * (0.35 + 0.65 * f); // (the fast head, the slow tail: a streak)
        F.spawn({
          x: P1.x + ox, y: P1.y + kf._r(-0.08, 0.08), z: P1.z + oz, vx: ux * sp, vy: uy * sp, vz: uz * sp,
          life: life * (0.6 + 0.4 * f), size: B.w[0] * (0.5 + 0.5 * f), sizeEnd: B.w[1], heat: B.heat * (0.7 + 0.3 * f), heatEnd: 0.2, kind: 'void', drag: B.drag,
        });
      }
    }
    const SP = LANCE_LOOK.spark;
    if (A) {
      for (let i = 0, m = B.sparks[k]; i < m; i++) {
        const back = both && i % 3 === 2 ? -1 : 1, fan = kf._r(-0.6, 0.6), c = Math.cos(fan), sn = Math.sin(fan), sp = kf._r(4, 16);
        A.spawn({
          x: P1.x, y: P1.y + kf._r(-0.2, 0.2), z: P1.z, vx: (d.x * c - d.z * sn) * sp * back, vy: kf._r(-1, 3), vz: (d.z * c + d.x * sn) * sp * back,
          life: kf._r(0.25, 0.6), size: kf._r(SP.size[0], SP.size[1]), sizeEnd: 0.03, glyph: ".'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 1.5, gravity: -4,
        });
      }
    }
    if (REF()) smears(kf, F, 1.2);
  } catch (err) {
    console.error('[lance] burst failed', err);
  }
}

/** Every frame (b, c): through the deathblow's last cut, before it lands, a ring spirals in on his chest. */
export function lancePrelude(kf) {
  try {
    const k = DB_LANCE.mode;
    if (k !== 'b' && k !== 'c' && !REF()) return (PRE.armed = false);
    if (KILLFX_MODE() === '0') return (PRE.armed = false);
    const g = kf?.game, P = g?.player, S = P?.db, F = g?.fx?.fire;
    const live = !!F && !kf.on && !!P?.atk?.rip?.db && !!S && S.n >= 1 && S.i >= S.n - 1;
    const now = kf.realNow;
    if (!live) {
      if (PRE.armed && !kf.on) kf._giveBack?.(); // (a last cut that never landed: the slot back)
      return (PRE.armed = false);
    }
    if (!PRE.armed) {
      kf._lend?.(); // (the ring is the void slot's: the brighter glare, lent until the kill frame gives it back)
      PRE.armed = true;
      PRE.t0 = now;
      PRE.last = -1;
      PRE.pn = 0;
    }
    if (now - PRE.last < 1 / 60) return; // (once a frame, whatever the steps)
    PRE.last = now;
    const R = LANCE_LOOK.ring, u = Math.min(1, (now - PRE.t0) / R.dur), e = u * u * (3 - 2 * u);
    const r = R.r0 + (R.r1 - R.r0) * e, rot = (now - PRE.t0) * R.spin, cam = g.camera;
    if (cam?.matrixWorld) {
      const m = cam.matrixWorld.elements;
      kf.cr.x = m[0]; kf.cr.y = m[1]; kf.cr.z = m[2];
      kf.cu.x = m[4]; kf.cu.y = m[5]; kf.cu.z = m[6];
    }
    if (REF()) return charge(kf, g, F, P); // (d, e: the charge on his blade's point, not the ring)
    const cr = kf.cr, cu = kf.cu, b = g.dragon?.position;
    if (!b) return;
    const cx = fin(b.x), cy = fin(b.y) + 1.15, cz = fin(b.z), h = R.heat[0] + (R.heat[1] - R.heat[0]) * e;
    for (let i = 0; i < R.n; i++) {
      const a = rot + (i / R.n) * Math.PI * 2 * R.arc, c = Math.cos(a), s = Math.sin(a), t = i / R.n;
      F.spawn({ x: cx + (cr.x * c + cu.x * s) * r, y: cy + (cr.y * c + cu.y * s) * r, z: cz + (cr.z * c + cu.z * s) * r, life: 0.07, size: R.w * (0.4 + 0.6 * t), sizeEnd: R.w * 0.3, heat: h * (0.5 + 0.5 * t), heatEnd: 0.2, kind: 'void' });
    }
    // thin crescents a little further out, turning the other way
    for (let j = 0; j < R.crescents; j++) {
      const rr = R.cresR[0] + (R.cresR[1] - R.cresR[0]) * (j / Math.max(1, R.crescents - 1)), a0 = -rot * 0.7 + (j / R.crescents) * Math.PI * 2;
      for (let i = 0; i < 7; i++) {
        const a = a0 + i * 0.12, c = Math.cos(a), s = Math.sin(a);
        F.spawn({ x: cx + (cr.x * c + cu.x * s) * rr, y: cy + (cr.y * c + cu.y * s) * rr, z: cz + (cr.z * c + cu.z * s) * rr, life: 0.05, size: 0.07 * (1 - Math.abs(i - 3) / 4), sizeEnd: 0.02, heat: 1.2 * e + 0.4, heatEnd: 0.1, kind: 'void' });
      }
    }
    const cs = R.core[0] + (R.core[1] - R.core[0]) * e;
    F.spawn({ x: cx, y: cy, z: cz, life: 0.05, size: cs, sizeEnd: cs, heat: 1.2 + 1.4 * e, heatEnd: 0.6, kind: 'void' });
  } catch (err) {
    console.error('[lance] prelude failed', err);
  }
}

/** d, e, every frame of the last cut's run-in: the charge on the hero's blade point (the owner's first still). */
function charge(kf, g, F, P) {
  const C = LANCE_LOOK.charge, sw = P.sweep, a = P.atk, b = g.dragon?.position;
  if (!sw?.valid || !sw.b || !a?.def || !b) return;
  const u = Math.min(1, Math.max(0, fin(a.t) / Math.max(0.05, fin(a.def.windup, 0.3)))), e = u * u * (3 - 2 * u);
  const tx = fin(sw.b.x), ty = fin(sw.b.y), tz = fin(sw.b.z);
  if (!Number.isFinite(tx + ty + tz)) return;
  let dx = fin(b.x) - fin(P.position?.x), dz = fin(b.z) - fin(P.position?.z);
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  const cr = kf.cr, cu = kf.cu, life = C.life;
  // the point's own path: kept, and drawn as a streak tapering back along it
  const PA = C.path, pp = PRE.path, cap = Math.min(PA.n, pp.length / 3);
  const now = kf.realNow;
  let old = 0; // (points older than `keep` s drop off: the streak shrinks back to the point when the blade stops)
  while (old < PRE.pn && now - PRE.pt[old] > PA.keep) old++;
  if (PRE.pn - old >= cap) old = PRE.pn - cap + 1;
  if (old > 0) { pp.copyWithin(0, old * 3, PRE.pn * 3); PRE.pt.copyWithin(0, old, PRE.pn); PRE.pn -= old; }
  pp[PRE.pn * 3] = tx; pp[PRE.pn * 3 + 1] = ty; pp[PRE.pn * 3 + 2] = tz;
  PRE.pt[PRE.pn] = now;
  PRE.pn++;
  let walked = 0;
  for (let i = PRE.pn - 1; i > 0; i--) {
    const ax = pp[i * 3], ay = pp[i * 3 + 1], az = pp[i * 3 + 2], bx = pp[i * 3 - 3], by = pp[i * 3 - 2], bz = pp[i * 3 - 1];
    const seg = Math.hypot(bx - ax, by - ay, bz - az), m = Math.max(1, Math.round(seg / PA.step));
    for (let j = 0; j < m; j++) {
      const f = j / m, t = Math.min(1, (PRE.pn - 1 - i + f) / Math.max(1, cap - 1));
      const w = (PA.w[0] + (PA.w[1] - PA.w[0]) * t) * (0.5 + 0.5 * e);
      F.spawn({ x: ax + (bx - ax) * f, y: ay + (by - ay) * f, z: az + (bz - az) * f, life, size: w, sizeEnd: w * 0.6, heat: PA.heat[0] + (PA.heat[1] - PA.heat[0]) * t, heatEnd: 0.3, kind: 'void' });
      if (++walked > 220) break; // (a wild swing never floods the field)
    }
  }
  const cs = C.core[0] + (C.core[1] - C.core[0]) * e;
  F.spawn({ x: tx, y: ty, z: tz, life, size: cs, sizeEnd: cs * 0.8, heat: C.coreHeat[0] + (C.coreHeat[1] - C.coreHeat[0]) * e, heatEnd: 0.8, kind: 'void' });
  // the streak behind the point, back along his run (thick at the point, a thread at the far end)
  const T = C.trail, len = T.len[0] + (T.len[1] - T.len[0]) * e, n = Math.max(2, Math.round(len / T.step)), wk = 0.4 + 0.6 * e;
  for (let i = 1; i <= n; i++) {
    const t = i / n, w = (t < 0.1 ? T.w[0] + (T.w[1] - T.w[0]) * (t / 0.1) : T.w[1] + (T.w[2] - T.w[1]) * Math.sqrt((t - 0.1) / 0.9)) * wk;
    F.spawn({ x: tx - dx * len * t, y: ty, z: tz - dz * len * t, life, size: w, sizeEnd: w * 0.5, heat: T.heat[0] + (T.heat[1] - T.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
  }
  // the crown: red spikes round the point in the picture's plane, new every frame (a flicker)
  const S = C.spikes;
  for (let j = 0; j < S.n; j++) {
    const ang = kf._r(0, Math.PI * 2), c = Math.cos(ang), s = Math.sin(ang);
    const ox = cr.x * c + cu.x * s, oy = cr.y * c + cu.y * s, oz = cr.z * c + cu.z * s;
    const L = kf._r(S.len[0], S.len[1]) * (0.35 + 0.65 * e), m = Math.max(2, Math.round(L / S.step));
    for (let i = 1; i <= m; i++) {
      const t = i / m;
      F.spawn({ x: tx + ox * L * t, y: ty + oy * L * t, z: tz + oz * L * t, life, size: S.w[0] + (S.w[1] - S.w[0]) * t, sizeEnd: 0.02, heat: (S.heat[0] + (S.heat[1] - S.heat[0]) * t) * (0.6 + 0.4 * e), heatEnd: 0.1, kind: 'void' });
    }
  }
  // the fan of hot streaks ahead of the point, along the blow
  const FA = C.fan;
  for (let j = 0; j < FA.n; j++) {
    const f = (FA.n > 1 ? j / (FA.n - 1) - 0.5 : 0) * 2 * FA.spread + kf._r(-0.08, 0.08), c = Math.cos(f), s = Math.sin(f);
    const ux = dx * c - dz * s, uz = dz * c + dx * s, uy = kf._r(-0.15, 0.15);
    const L = (FA.len[0] + (FA.len[1] - FA.len[0]) * e) * kf._r(0.7, 1), m = Math.max(2, Math.round(L / FA.step));
    for (let i = 1; i <= m; i++) {
      const t = i / m;
      F.spawn({ x: tx + ux * L * t, y: ty + uy * L * t, z: tz + uz * L * t, life, size: FA.w[0] + (FA.w[1] - FA.w[0]) * t, sizeEnd: 0.02, heat: FA.heat[0] + (FA.heat[1] - FA.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
    }
  }
}

/** d, e, the contact: a crescent ring round the wound in the picture's plane, hot to the end of the paper frames. */
function impactRing(kf, F) {
  const R = LANCE_LOOK.iring, cr = kf.cr, cu = kf.cu, a0 = kf._r(0, Math.PI * 2);
  along(kf, LANCE_LOOK.line.exit * 0.5, P1);
  for (let i = 0; i < R.n; i++) {
    const t = i / R.n, a = a0 + t * Math.PI * 2 * R.arc, c = Math.cos(a), s = Math.sin(a), w = R.w * (0.35 + 0.65 * Math.sin(Math.PI * t));
    F.spawn({ x: P1.x + (cr.x * c + cu.x * s) * R.r, y: P1.y + (cr.y * c + cu.y * s) * R.r, z: P1.z + (cr.z * c + cu.z * s) * R.r, life: R.life, size: w, sizeEnd: w * 0.8, heat: R.heat, heatEnd: R.heatEnd, kind: 'void' });
  }
}

/** d, e, the contact: needle sparks (glyph particles) thrown both ways along the blow. */
function needles(kf) {
  const A = kf.game?.fx?.add, N = LANCE_LOOK.needles, SP = LANCE_LOOK.spark, d = kf.d;
  if (!A) return;
  along(kf, LANCE_LOOK.line.exit * 0.5, P1);
  for (let i = 0; i < N.n; i++) {
    const back = i % 3 === 2 ? -1 : 1, f = kf._r(-N.fan, N.fan), c = Math.cos(f), s = Math.sin(f), sp = kf._r(N.speed[0], N.speed[1]);
    A.spawn({
      x: P1.x, y: P1.y + kf._r(-0.15, 0.15), z: P1.z, vx: (d.x * c - d.z * s) * sp * back, vy: kf._r(-2, 4), vz: (d.z * c + d.x * s) * sp * back,
      life: kf._r(N.life[0], N.life[1]), size: kf._r(N.size[0], N.size[1]), sizeEnd: 0.03, glyph: "'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 2.5, gravity: -3,
    });
  }
}

/** d, e: wide dull red smears drifting out behind him, spreading to the sides. */
function smears(kf, F, k) {
  const M = LANCE_LOOK.smear, d = kf.d;
  along(kf, LANCE_LOOK.line.exit + M.back, P1);
  for (let i = 0; i < M.n; i++) {
    const side = (i % 2 ? 1 : -1) * kf._r(M.side[0], M.side[1]), sx = -d.z * side, sz = d.x * side;
    const top = kf._r(M.speed[0], M.speed[1]) * k, life = kf._r(M.life[0], M.life[1]), h = kf._r(M.heat[0], M.heat[1]), y = kf._r(-0.35, 0.25);
    for (let j = 0; j < M.seg; j++) {
      const f = j / (M.seg - 1), sp = top * (0.3 + 0.7 * f), sk = 0.6 * (0.3 + 0.7 * f);
      F.spawn({
        x: P1.x + sx * 0.4 + d.x * f * 0.9, y: P1.y + y, z: P1.z + sz * 0.4 + d.z * f * 0.9, vx: d.x * sp + sx * sk, vy: 0.2, vz: d.z * sp + sz * sk, // (laid out along the smear: no pile of heat at its root)
        life: life * (0.7 + 0.3 * f), size: M.size[0] * (0.6 + 0.4 * f) * k, sizeEnd: M.size[1], heat: h, heatEnd: 0.15, kind: 'void', drag: M.drag,
      });
    }
  }
}

/** d, e, the paper frames: a comet of hot heat out of his back and the streak's lines back toward the hero, all
 *  of it printed as black ink on the paper (and gone as the colour comes back). */
function inkComet(kf, F) {
  const C = LANCE_LOOK.comet, Ln = LANCE_LOOK.lines, b = kf.game?.dragon?.position;
  const ct = Math.cos(C.tilt), st = Math.sin(C.tilt), d = { x: kf.d.x * ct - kf.d.z * st, z: kf.d.z * ct + kf.d.x * st }, px = -d.z, pz = d.x;
  const cx = fin(b?.x), cy = fin(b?.y) + 1.15, cz = fin(b?.z);
  const life = ((lanceFrames() ?? 'WWWWWWWW').length / 30) * 0.6 + 0.005; // (the paper frames' length in fx time: CONFIG.render.fxLive)
  const half = (t) => C.wide * 0.5 * Math.pow(t, 0.6) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 6))) + 0.12;
  for (let s = 0; s <= C.len; s += C.step) {
    const t = s / C.len, h = half(t), m = Math.max(1, Math.round((2 * h) / C.step)), at = C.s0 + s;
    for (let j = 0; j <= m; j++) {
      const o = -h + 2 * h * (j / m) + kf._r(-0.05, 0.05);
      if (kf._r(0, 1) < C.gap * (0.3 + t)) continue; // (ragged: more holes toward the far end)
      F.spawn({ x: cx + d.x * at + px * o, y: cy + kf._r(-0.08, 0.08), z: cz + d.z * at + pz * o, life, size: C.size * kf._r(0.8, 1.15), sizeEnd: C.size * 0.9, heat: C.heat, heatEnd: C.heatEnd, kind: 'void' });
    }
  }
  // its ragged rim: short spikes off the sides
  for (let i = 0; i < C.edge; i++) {
    const t = kf._r(0.1, 0.95), sg = i % 2 ? 1 : -1, at = C.s0 + t * C.len, h = half(t), L = kf._r(0.2, 0.75);
    for (let j = 1; j <= 4; j++) {
      const o = sg * (h + (L * j) / 4);
      F.spawn({ x: cx + d.x * (at + 0.12 * j) + px * o, y: cy, z: cz + d.z * (at + 0.12 * j) + pz * o, life, size: 0.2 * (1 - j / 5), sizeEnd: 0.05, heat: C.heat, heatEnd: C.heatEnd, kind: 'void' });
    }
  }
  // the streak's lines from his front back toward the hero, spreading a little
  for (let i = 0; i < Ln.n; i++) {
    const off = (i % 2 ? 1 : -1) * kf._r(Ln.side[0], Ln.side[1]), L = kf._r(Ln.len[0], Ln.len[1]), m = Math.max(2, Math.round(L / Ln.step));
    for (let j = 0; j <= m; j++) {
      const t = j / m, at = -0.1 - L * t, o = off * (1 + 0.4 * t);
      F.spawn({ x: cx + d.x * at + px * o, y: cy, z: cz + d.z * at + pz * o, life, size: Ln.w * (1 - 0.6 * t), sizeEnd: Ln.w * 0.5, heat: Ln.heat, heatEnd: 1.4, kind: 'void' });
    }
  }
}
