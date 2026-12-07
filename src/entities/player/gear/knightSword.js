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

import { DIM as HERO_DIM } from '../heroDims.js';
import { partGeometry } from '../heroGeo.js';
import { KNIGHT_SWORD, KNIGHT_SWORD_PARTS } from '../knightSword.js';

/** Each part's material (knight_sword.py's parts). */
const MATS = Object.freeze({ blade: 'blade', edge: 'bladeTip', gem: 'bladeTip', grip: 'leather', guard: 'trim' });

const DIMS = {
  gripBack: HERO_DIM.gripBack, guard: HERO_DIM.guard, gem: HERO_DIM.gem, forte: HERO_DIM.forte,
  steelTip: HERO_DIM.steelTip, drawnTip: HERO_DIM.drawnTip, bladeBase: HERO_DIM.bladeBase, bladeTip: HERO_DIM.bladeTip,
};

function buildKnightSword({ sword, M, mesh, joint }) {
  const k = HERO_DIM.drawnTip / KNIGHT_SWORD.tip;
  for (const key of Object.keys(KNIGHT_SWORD_PARTS)) {
    const g = partGeometry(key, KNIGHT_SWORD_PARTS);
    g.scale(k, k, k);
    g.computeBoundingSphere();
    mesh(sword, g, M[MATS[key] ?? 'trim']);
  }
  const [gx, gy, gz] = KNIGHT_SWORD.gem;
  return { gem: joint(sword, gx * k, gy * k, gz * k) };
}

export const KNIGHT_SWORD_ITEMS = [
  { id: 'knight.sword', slot: 'weapon', name: 'Knight Crystal Sword', dims: DIMS, build: buildKnightSword },
];
