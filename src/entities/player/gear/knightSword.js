// THE KNIGHT SWORD (`?sword=knight`, any outfit; ADR-knight-sword). The owner, 2026-12-07: "i created a new sword model
// gcdknightsword.glb. lets test this out with the production model". A Tripo AI model (docs/art/tripo/gcdknightsword.glb,
// not committed): a long pale-blue crystal blade with a painted vein, a silver cross guard whose arms sweep down at the
// ends round a blue crystal, a black grip between silver bands and a faceted silver pommel. Laid in sword space by
// scripts/blender/knight_sword.py (`node scripts/blender/build-knight-sword.mjs`): knightSword.js, its parts by place and
// colour. No texture: the art pass prints shape; the texture's tone is the ink-line field (aPart).
//
// Drawn as modelled (the first look is the model untouched): scaled whole so its point meets the game's drawn point
// (DIM.drawnTip, after `?blade=` / `?bladeLen=`), its grip centred on the sword joint. The hit reach (DIM.bladeTip +
// REACH.tipExt), the trail and the green flame read DIM, so they are the game's as they were. Its crystal is drawn in the
// blade's own materials (M.blade, M.bladeTip), so the blade look (`?blade=`, bladeLook.js) colours it as it colours the
// game's; the silver in the hardware's (M.trim), the grip in M.leather. The glow marker (`gem`: player.js's glow point
// and glints) sits on the guard's crystal.
//
// Measured (sliced, at game size): the blade 59 mm across and 35 mm through the middle, its edges ground to ~2 mm (the
// last sword, scrapped the same day, kept ~10 mm edges and read blunt); today's sword is 90-140 mm across (its barbs the
// widest) and 24 mm through. It ends 0.18 m below the grip's centre (today's 0.21).
//
// Its size (`?knightSize=a|b|c|d`; none: d, b's width 6 cm shorter, the owner's pick of 2026-12-07 after b (ADR-sword-106);
// `0`: as modelled). The
// owner, of the first film: "the blade length and width seems too small. lets make it a bit bigger to scale well with
// the character". The whole blade is drawn SIZE.wide x as wide (its thickness kept, so the edges stay ground thin) and
// SIZE.len m longer: the drawn point (DIM.drawnTip) and the animator's steel point (DIM.steelTip) move out with it, as
// `?bladeLen=` does, so the trail and the flame follow it; the hilt, the guard and the grip keep their size round the
// hand. The hit reach (DIM.bladeTip 1.5 + REACH.tipExt) is not drawn and still reaches past the longest. b: 95 mm
// across, its point 1.05 m from the grip's centre (today's sword 0.93).

import { DIM as HERO_DIM } from '../heroDims.js';
import { partGeometry } from '../heroGeo.js';
import { KNIGHT_SWORD, KNIGHT_SWORD_PARTS } from '../knightSword.js';
import { searchLook } from './gameLook.js';
import { SWORD_PARAM } from './moonblade.js';

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
/** The size options (`?knightSize=`): the blade's width factor and the metres added to its length. */
export const KNIGHT_SIZES = Object.freeze({
  a: Object.freeze({ wide: 1.4, len: 0.06 }),
  b: Object.freeze({ wide: 1.6, len: 0.12 }),
  c: Object.freeze({ wide: 1.8, len: 0.18 }),
  // b's width, 6 cm shorter (ADR-sword-106: the owner, 2026-12-07, "the current new sword model is a bit long"; picked
  // of b and b 6 / 12 / 18 cm shorter, filmed through the combo)
  d: Object.freeze({ wide: 1.6, len: 0.06 }),
  // d's width, 6 cm shorter again, 1.00 m of the crystal blade's measure (ADR-sword-100: the owner tried it on the
  // play link after d and switched to it)
  e: Object.freeze({ wide: 1.6, len: 0 }),
});
/** The knight sword's size when none is asked for: e, b's width 12 cm shorter (the owner's pick, 2026-12-08;
 *  `?knightSize=d|b` the lengths before). */
export const KNIGHT_SIZE_DEFAULT = 'e';
// (`?knightSize=0`: the model as it came)
// It is the Tripo hero's own sword (TRIPO_LOADOUT, ADR-tripo-guard-run; the owner, 2026-12-07: "lets replace the current
// sword with the new sword model ... that i chose"), so the size is on whenever the page draws it: `?sword=knight`, or the
// Tripo look (the game's, GAME_LOOK) with no other `?sword=` asked for (`?sword=today`: the crystal blade before). Read
// once at load, as the blade look is: the Lab's OUTFIT row switching to or from the Tripo look keeps the load's length.
// No location (the headless suites): never, so their sword keeps its numbers.
const ASKED = q('sword');
const DRAWN = typeof location !== 'undefined' && (ASKED === 'knight' || (!SWORD_PARAM[ASKED] && searchLook(location.search) === 'tripo'));
const SIZE = DRAWN ? KNIGHT_SIZES[q('knightSize') ?? KNIGHT_SIZE_DEFAULT] ?? null : null;
// (the drawn point and the steel point out with the longer blade, before anything reads them: the hilt's scale keeps
// the length before, HILT_TIP)
const HILT_TIP = HERO_DIM.drawnTip;
if (SIZE) {
  HERO_DIM.drawnTip += SIZE.len;
  HERO_DIM.steelTip += SIZE.len;
}

/** Each part's material (knight_sword.py's parts). */
const MATS = Object.freeze({ blade: 'blade', edge: 'bladeTip', gem: 'bladeTip', grip: 'leather', guard: 'trim' });

const DIMS = {
  gripBack: HERO_DIM.gripBack, guard: HERO_DIM.guard, gem: HERO_DIM.gem, forte: HERO_DIM.forte,
  steelTip: HERO_DIM.steelTip, drawnTip: HERO_DIM.drawnTip, bladeBase: HERO_DIM.bladeBase, bladeTip: HERO_DIM.bladeTip,
};

/** The size on the blade (sword space, metres, in place). Every vertex wider by SIZE.wide, so the edges stay parallel
 *  (the model's blade is one long prism whose foot sits 4.5 cm inside the guard: widening only what lay past the guard
 *  flared it from 59 mm at the guard to 1.8x that at the point; the owner, 2026-12-07: "it looks like from bottom to tip
 *  the tip gets wider"). The point (from its shoulders, `shoulder`, to the tip) grows by the same factor as the width, so
 *  it keeps the model's angle; the straight blade between the guard (`from`) and the shoulders takes the rest of the
 *  length, so the point meets the drawn point. The normals by the inverse stretch. */
function grow(g, from, shoulder) {
  const a = g.attributes.position, n = g.attributes.normal;
  const sx = SIZE.wide, tip = HERO_DIM.drawnTip;
  const sh = tip - (HILT_TIP - shoulder) * sx; // (the shoulders' new place)
  const sBlade = (sh - from) / (shoulder - from);
  for (let i = 0; i < a.count; i++) {
    const z = a.getZ(i);
    const sz = z < from ? 1 : z < shoulder ? sBlade : sx;
    const nz0 = z < from ? z : z < shoulder ? from + (z - from) * sBlade : sh + (z - shoulder) * sx;
    a.setXYZ(i, a.getX(i) * sx, a.getY(i), nz0);
    if (n) {
      const nx = n.getX(i) / sx, ny = n.getY(i), nz = n.getZ(i) / sz, l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(i, nx / l, ny / l, nz / l);
    }
  }
  a.needsUpdate = true;
  if (n) n.needsUpdate = true;
}

/** Where the point's shoulders are (m): the highest vertex of the blade still at nine tenths of its full width. */
function shoulderOf(geos) {
  let half = 0, z = 0;
  for (const g of geos) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) half = Math.max(half, Math.abs(a.getX(i))); }
  for (const g of geos) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) > half * 0.9) z = Math.max(z, a.getZ(i)); }
  return z;
}

function buildKnightSword({ sword, M, mesh, joint }) {
  const k = HILT_TIP / KNIGHT_SWORD.tip;
  const geos = {};
  for (const key of Object.keys(KNIGHT_SWORD_PARTS)) {
    geos[key] = partGeometry(key, KNIGHT_SWORD_PARTS);
    geos[key].scale(k, k, k);
  }
  const blade = [geos.blade, geos.edge].filter(Boolean);
  if (SIZE) {
    const shoulder = shoulderOf(blade);
    for (const g of blade) grow(g, KNIGHT_SWORD.blade * k, shoulder);
  }
  for (const [key, g] of Object.entries(geos)) {
    g.computeBoundingSphere();
    mesh(sword, g, M[MATS[key] ?? 'trim']);
  }
  const [gx, gy, gz] = KNIGHT_SWORD.gem;
  return { gem: joint(sword, gx * k, gy * k, gz * k) };
}

export const KNIGHT_SWORD_ITEMS = [
  { id: 'knight.sword', slot: 'weapon', name: 'Knight Crystal Sword', dims: DIMS, build: buildKnightSword },
];
