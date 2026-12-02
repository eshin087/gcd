// THE CRYSTAL BLADE (ADR-318): the owner's pick of four, D glacier, is the game's sword (`?blade=a|b|c|d` the
// others, `?blade=0` the dark steel before; the headless suites, with no `location`, build the steel before).
// The owner (2026-11-29): "i also want to make the sword more crystal blue/white looking ... while keeping the
// green outline glow and just a little bit longer. show me 4 variations of the sword", then: "everything about
// the blade itself is crystal/white" (the whole blade, not a stripe down its middle).
//
// What a look changes, on the PLAYER's rig only (a boss's rig keeps HERO_INK; the shared part tables are not
// touched):
// - the steel's colour: `ink` = HERO_INK overrides for `blade` (the flats) and `bladeTip` (the edge band and the
//   point): `fill` (the art source's colour), `glow` (its self-light: 0 lets the letters keep their blue; above
//   ~0.3 the art pass prints them white), `sub` (the far half of the flat, across the ridge, in shadow: a facet),
//   `line` / `rimLine` (part 17's ink lines: at the game camera most of the blade is line, so its hue is here);
// - its brightness at rest: `look` replaces TUNE.bladeLook (player.js) — no longer dark until it cuts;
// - `lit`: the share of a strike's light (TUNE.bladeFlare.strike) the steel takes, so a cut flares about as
//   bright as today's from a brighter rest;
// - `rim`: the silhouette's ink line, when it is not `line` (white edges round a blue body);
// - `sparkle`: tiny white glints on the steel now and then (player.js _crystalSparkle), [every s, size m];
// - `len`: metres added to the drawn blade (DIM.drawnTip and the animator's DIM.steelTip, so the point keeps off
//   the grass); the blade's sculpted parts are stretched past the forte to it (gear/wanderer.js). The hit
//   segment (DIM.bladeTip + REACH.tipExt) is NOT changed: the reach is the same.
// The green flame round the steel (swordMystic.js) is not touched; it reads DIM.drawnTip, so it follows the
// longer blade.
//
// Read once at page load (`?blade=`, `?bladeLen=` metres to override a look's length): the length is build
// time. Without `location` (the headless suites) it is the sword before exactly.

import { DIM } from './heroDims.js';

/** Today's drawn point (heroDims.js) and the forte the stretch starts at. */
export const BASE_DRAWN_TIP = DIM.drawnTip;
export const BASE_STEEL_TIP = DIM.steelTip;
/** The visible blade today, guard to point (m): what a look's `len` is a share of. */
export const BASE_BLADE = BASE_DRAWN_TIP - DIM.guard;

export const BLADE_IDS = Object.freeze(['0', 'a', 'b', 'c', 'd']);
export const BLADE_NAMES = Object.freeze({ 0: 'steel (before)', a: 'moon ice', b: 'frost', c: 'faceted', d: 'glacier' });

const pct = (p) => Math.round(BASE_BLADE * p * 1000) / 1000; // p of today's blade, in m

/** The looks. Colours are linear; see the header for each field. */
export const BLADE_LOOKS = Object.freeze({
  0: null,
  // A, moon ice: near-white crystal with a faint cold blue; smooth; the self-light kept a little (white letters)
  a: {
    len: pct(0.08),
    ink: { blade: { fill: [0.8, 0.9, 1.1], glow: 0.35 }, bladeTip: { fill: [1.0, 1.0, 1.05], glow: 0.45 } },
    line: [0.75, 0.9, 1.35],
    look: { line: 0.45, fill: 1.1, far: 1.0, halo: 0 },
    lit: 0.42,
  },
  // B, frost: pale blue all over, smooth, no self-light (the letters keep their blue)
  b: {
    len: pct(0.1),
    ink: { blade: { fill: [0.4, 0.6, 1.0], glow: 0 }, bladeTip: { fill: [0.4, 0.6, 1.0], glow: 0 } },
    line: [0.35, 0.65, 1.4],
    look: { line: 0.42, fill: 1.0, far: 0.9, halo: 0 },
    lit: 0.55,
  },
  // C, faceted: a cold blue body whose far flat lies in shadow across the ridge, white edges, and small
  // sparkles running on the steel
  c: {
    len: pct(0.12),
    ink: { blade: { fill: [0.08, 0.3, 1.0], glow: 0, sub: 0.55 }, bladeTip: { fill: [0.95, 1.0, 1.05], glow: 0.5 } },
    line: [0.35, 0.62, 1.45],
    rim: [0.9, 0.97, 1.3],
    look: { line: 0.42, fill: 1.0, far: 0.9, halo: 0 },
    lit: 0.55,
    sparkle: [0.4, 0.09],
  },
  // D, glacier: a deeper cold blue, bright enough to glow (a soft blue bloom round the steel). Its length is the
  // sword's before the crystal looks (ADR-sword-b: the owner, 2026-12-01, "the sword seems a bit long or big compared
  // to gcd", picked B of four filmed lengths; it was 14 % longer, `?bladeLen=0.116`; `?bladeLen=-0.12` 1.0 m and
  // `&bladeW=0.75` slimmer, the options turned down)
  d: {
    len: 0,
    ink: { blade: { fill: [0.14, 0.52, 1.7], glow: 0 }, bladeTip: { fill: [0.45, 0.75, 1.8], glow: 0 } },
    line: [0.3, 0.6, 1.5],
    look: { line: 0.5, fill: 1.2, far: 1.2, halo: 0 },
    lit: 0.45,
  },
});

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
// the owner's pick (2026-11-29, of the four filmed): D, glacier, in the game; `?blade=0` is the dark steel before.
// Without `location` (the headless suites) today's sword, so the seeded sims do not move.
export const BLADE_DEFAULT = 'd';
const raw = q('blade');
const PICK = Object.freeze({ id: BLADE_IDS.includes(raw) ? raw : typeof location !== 'undefined' ? BLADE_DEFAULT : '0' });

/** The look drawn this page load ('0' = today's). */
export const bladeId = () => PICK.id;
/** Its data, or null (today's). */
export const bladeLook = () => BLADE_LOOKS[PICK.id] ?? null;

// the length: the look's, or ?bladeLen= (metres added, -0.25 .. 0.3: below 0 shorter than the sword before the
// crystal looks; the owner, 2026-12-01: "the sword seems a bit long or big compared to gcd")
{
  const L = bladeLook();
  const ov = Number.parseFloat(q('bladeLen') ?? '');
  const add = Number.isFinite(ov) ? Math.min(0.3, Math.max(-0.25, ov)) : (L?.len ?? 0);
  if (add !== 0) {
    DIM.drawnTip = BASE_DRAWN_TIP + add;
    DIM.steelTip = BASE_STEEL_TIP + add;
  }
}

/** HERO_INK entry `h` of `name` as the PLAYER's rig wears it (the look's overrides on top); `h` itself otherwise. */
export function bladeInk(name, h) {
  const L = bladeLook();
  if (!L || (name !== 'blade' && name !== 'bladeTip')) return h;
  const rim = L.rim ?? L.line;
  return { ...h, ...L.ink[name], line: L.line ? [...L.line, h.line[3]] : h.line, ...(rim ? { rimLine: [...rim, (h.rimLine ?? h.line)[3]] } : {}) };
}

// the blade's width past the forte: ?bladeW= (a factor, 0.5 .. 1.2; 1 as sculpted). Build time, the PLAYER's sword
// only; the hit segment is not changed
const BW = (() => {
  const v = Number.parseFloat(q('bladeW') ?? '');
  return Number.isFinite(v) ? Math.min(1.2, Math.max(0.5, v)) : 1;
})();
/** The blade's width factor past the forte (1 as sculpted). */
export const bladeWidthK = () => BW;
/** x (sword space) of a point of the sculpted blade at z: narrowed past the forte (eased in over 6 cm). */
export function narrowBladeX(x, z) {
  if (BW === 1) return x;
  const f = DIM.forte, u = Math.min(1, Math.max(0, (z - f) / 0.06));
  return x * (1 + (BW - 1) * u);
}

/** z (sword space) of a point of the sculpted blade, stretched to the drawn point: past the forte only. */
export function stretchBladeZ(z) {
  const f = DIM.forte, k = (DIM.drawnTip - f) / (BASE_DRAWN_TIP - f);
  return z > f ? f + (z - f) * k : z;
}
