// THE TRIPO MODEL THE HERO WEARS (`?tripoModel=<id>`; ADR-tripo-model-fist). The owner, 2026-12-07, of new outfits made in
// Tripo: try each in game "without any changes first to get a feel before we make any changes". With an id the hero
// wears that model's own cut and plays its own walk and run (TRIPO_CLIPS), and every fix made for gcd.glb is OFF
// (docs/tripo-hero-tweaks.md sections 1-3: the widening, the borrowed cloak, the hood lift, the trims, the dimmed ink, the
// grey trousers, the grip roll, the elbow, the hand at rest, the segmented arm and hand); the game's picks for every look
// (section 4) stay, and an open sword hand is closed into a fist round the grip (gear/tripo.js TRIPO_MODEL_FIST). Without
// one: gcd.glb, as the game ships.
//
// To try a new model: put its .glb in docs/art/tripo/ (not committed), cut it into a parts file of its own
//   node scripts/blender/build-tripo-hero.mjs docs/art/tripo/<model>.glb --raw [--no-sword] --out src/entities/player/tripoParts<Id>.js
// (`--no-sword` when its hands hold no sword: an A pose), and add one line below, e.g.
//   gcd2: () => import('./tripoPartsGcd2.js'),
// The parts load only with the switch on (a few hundred kB each).
const MODELS = Object.freeze({});

/** The model's id (`?tripoModel=`), or null: gcd.glb. Headless (no `location`): null. */
export const TRIPO_MODEL = (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tripoModel') : null;
    return v && Object.hasOwn(MODELS, v) ? v : null;
  } catch {
    return null;
  }
})();

/** Its parts file's exports (TRIPO_PARTS, TRIPO_CLIPS, TRIPO_CLIP_JOINTS, TRIPO_PIVOTS, TRIPO_SWORD_HAND), or null. */
export const TRIPO_MODEL_PARTS = TRIPO_MODEL ? await MODELS[TRIPO_MODEL]() : null;
