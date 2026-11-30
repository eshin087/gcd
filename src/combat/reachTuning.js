// THE REACH's move data (combat/reach.js, ADR-304; `?reach=a`, the default): per boss, per move, per beat index (its
// place in the move's `beats`), the geometry that mends a blow the reach audit found landing with its drawn striker
// short of the hero (tests/integration/reachAudit.mjs; the before | after table: docs/COMBAT.md "The reach").
//   close      m he may step in through the windup (the follow-through after a hero the last blow threw back)
//   knockback  m the hero is thrown (lighter where the string's own reach cannot follow it)
//   dash       merged over the beat's dash ({ max, stop, from, to })
//   zone       merged over the beat's zone ({ r, fwd, ang, w }): trimmed to what the limb draws
// With `?reach=0` none of it applies: every beat as it was authored.
export const REACH_FIX = Object.freeze({
  // Shen Hui, the Ash Disciple
  ash: {
    ashFlurry: { 10: { dash: { stop: 1.46 } } },
    // (fitted at r 1.7 / close 1.9, the thrust after it began 1.13 m from the hero and its lunge folded the back
    // knee to 130 deg (duel `ashform` asks 140). Between 1.75 and 1.89 the lunge is so short its front foot is still
    // in the air at the impact. At 1.9 / 1.7: knee 163 deg, the foot down, the cut 0.27 m short at worst (0.38 before))
    ashRain: { 5: { zone: { r: 1.9 }, close: 1.7 } },
    ashString: { 1: { zone: { r: 1.94 }, close: 1.61 } },
    burningCross: { 1: { zone: { r: 1.91 }, close: 1.69 } },
    chaseRain: { 6: { zone: { r: 0.99 }, close: 2.61 } },
    glideKick: { 1: { zone: { r: 1.85 }, close: 1.7 } },
    mirrorFeint: { 1: { zone: { r: 1.98 }, close: 1.62 } },
    petals: { 1: { zone: { r: 1.92 }, close: 1.63 }, 7: { zone: { r: 1.84 }, close: 1.71 }, 9: { dash: { stop: 1.46 } } },
    piercingAsh: { 0: { dash: { stop: 1.46 } } },
    zigzag: { 1: { zone: { r: 1.93 } } },
  },
  // the Starless Lord
  starless: {
    cyclone: { 0: { zone: { r: 2.66 }, close: 3.29 }, 1: { zone: { r: 2.54 }, close: 1.91 } },
    eclipse: { 4: { close: 1.83, zone: { r: 2.42 } } },
    grindingWheel: { 1: { zone: { r: 2.68 }, close: 1.77 }, 4: { zone: { r: 2.42 }, close: 2.03 } },
    hollowCrown: { 2: { zone: { r: 2.36 }, close: 1.44 } },
    judgment: { 5: { dash: { stop: 1.68 } } },
    pinwheel: { 1: { zone: { r: 2.07 }, close: 1.73 }, 2: { zone: { r: 2.02 }, close: 1.78 } },
    rend: { 2: { zone: { r: 2.11 }, close: 1.74 } },
    starHand: { 0: { zone: { r: 2.69 }, close: 3.26 }, 1: { zone: { r: 2.58 }, close: 1.87 }, 6: { zone: { r: 2.68 }, close: 1.82 } },
    streakFlurry2: { 3: { zone: { r: 2.04 }, close: 1.76 } },
    streakFlurry3: { 0: { zone: { r: 2.6 }, close: 3.35 } },
    streakFlurry4: { 2: { zone: { r: 2.38 }, close: 1.72 } },
    tempest: { 5: { zone: { r: 1.94 }, close: 1.86 }, 6: { zone: { r: 1.88 }, close: 1.92 } },
    thunderVerse: { 2: { close: 1.83, zone: { r: 2.5 } } },
    twinCartwheel: { 5: { zone: { r: 1.9 }, close: 1.9 }, 6: { dash: { stop: 1.68 } } },
    undertow: { 2: { close: 1.84 } },
    veiledHand: { 5: { dash: { stop: 1.68 } } },
    voidWaltz: { 2: { zone: { r: 2.27 }, close: 1.53 }, 4: { zone: { r: 2.31 }, close: 1.49 } },
  },
  // Tian Lei
  ring: {
    blastDance: { 4: { zone: { r: 1.17 }, close: 2.03 } },
    gates: { 2: { zone: { r: 0.91 }, close: 1.84 }, 5: { close: 3.12, zone: { r: 0.8 } } },
    goldenGates: { 2: { zone: { r: 1.21 }, close: 1.99 }, 4: { close: 1.82, zone: { r: 1.45 } } },
    heavenEarth: { 0: { zone: { r: 0.84 }, close: 3.86 }, 3: { zone: { r: 0.81 } } },
    riposte2: { 0: { zone: { r: 1.18 }, close: 3.52 } },
    riposteKnee: { 0: { zone: { r: 0.9 }, close: 3.35 } },
    riposteVanish: { 0: { zone: { r: 1.13 }, close: 1.57 } },
    signStep: { 0: { zone: { r: 1.25 }, close: 0.28 }, 1: { zone: { r: 1.02 }, close: 1.73 } },
    skyHammer: { 1: { zone: { r: 0.87 }, close: 2.33 } },
    snapHook: { 0: { close: 1.25, zone: { r: 0.95 } } },
    stormWaltz: { 2: { zone: { r: 1.47 }, close: 1.23 }, 4: { zone: { r: 1.45 }, close: 1.25 } },
    streakFlurry: { 2: { zone: { r: 1.18 }, close: 2.02 }, 3: { zone: { r: 1.38 }, close: 1.82 } },
    streakFlurry2: { 0: { zone: { r: 1.17 }, close: 3.53 }, 1: { zone: { r: 0.92 }, close: 1.83 }, 3: { zone: { r: 1.66 }, close: 1.94 } },
    streakFlurry3: { 3: { zone: { r: 1.45 }, close: 1.75 } },
    thunderGates: { 7: { zone: { r: 0.92 }, close: 1.83 }, 8: { zone: { r: 0.93 }, close: 2.27 } },
  },
  // Wen Yao
  fox: {
    relay: { 1: { zone: { r: 1.24 }, close: 2.86 }, 2: { zone: { r: 0.8 }, close: 1.85 }, 3: { zone: { r: 0.88 }, close: 3.22 } },
    streakFlurry: { 2: { zone: { r: 1.28 }, close: 1.82 }, 3: { zone: { r: 0.8 }, close: 2.3 } },
  },
  // Xin Yi
  code: {
    moonOver: { 0: { zone: { r: 1.68 }, close: 3.22 } },
    streakHands2: { 3: { zone: { r: 1.55 }, close: 2.05 } },
    thousandHandsM: { 1: { zone: { r: 0.98 }, close: 2.42 } },
  },
  // Halcyon
  city: {
    streakFlurry: { 3: { zone: { r: 1.48 }, close: 1.82 } },
  },
  // Bai Wuji
  veil: {
    feintPalm: { 1: { zone: { r: 1.51 }, close: 1.69 } },
    fiveSides: { 4: { zone: { r: 0.95 }, close: 1.9 } },
    fourSides: { 0: { zone: { r: 0.8 }, close: 4 } },
    kneeShove: { 0: { zone: { r: 0.92 }, close: 3.53 } },
    notEvenClose: { 0: { zone: { r: 1.59 }, close: 3.81 } },
    palm: { 0: { zone: { r: 1.56 }, close: 3.84 } },
    risePlant: { 0: { zone: { r: 0.91 }, close: 3.54 } },
    tooSlow: { 3: { zone: { r: 1.07 }, close: 2.23 } },
    twoHands: { 0: { zone: { r: 1.57 }, close: 3.83 } },
  },
  // the False Saint
  foundry: {
    anathema: { 0: { zone: { r: 0.89 }, close: 3.91 } },
    genuflect: { 0: { zone: { r: 1.79 }, close: 3.61 }, 1: { zone: { r: 0.8 } } },
    lauds: { 0: { zone: { r: 1.68 }, close: 3.52 } },
    // (the Long Walk's own step-in is 7.5 m, tuningMelee.js: the trim gives back its 0.19 m on top of that. A fitted
    // `close: 4` cut the walk to 4 m, and the straight stopped 3 m short of a hero 7 m out)
    longWalk: { 0: { zone: { r: 1.91 }, close: 7.69 } },
    penance: { 0: { zone: { r: 1.5 }, close: 3.4 } },
    rebuke: { 0: { zone: { r: 0.81 }, close: 3.99 } },
    rosary: { 0: { close: 1.08, zone: { r: 1.47 } }, 1: { close: 1.26, zone: { r: 1.63 } }, 2: { close: 1.47, zone: { r: 1.58 } }, 3: { close: 1.67, zone: { r: 1.51 } }, 4: { close: 1.47, zone: { r: 1.52 } }, 5: { close: 1.68, zone: { r: 1.5 } }, 6: { close: 1.7, zone: { r: 1.68 } }, 8: { close: 0.96, zone: { r: 1.59 } } },
  },
});
