import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import { registerItem } from '../../player/gear/index.js';
import { buildFreeHand } from '../../player/gear/hands.js';
import { panelSkirt } from '../../player/gear/sheet.js';
import {
  gridGeometry, shellGeometry, bandGeometry, mergeGeometries, sub, foldLines, lerp, limb, gripFist, orient, orientTo, clumpGeometry,
  partGeometry,
} from '../../player/heroGeo.js';
import { HAIR_CLUSTERS } from '../../player/model.js';
import { wjLookNow, wjHairNow, wjHeadNow, dressOf, at } from './look.js';

// Bai Wuji's gear: the hero's skeleton (buildHero(U, loadout), the same animator) in the hero's
// INK-LINE art, printed the hero's way (bossPrint, ADR-194: lit letter cloth, the pale hem below the
// knee), bare-handed (no weapon: the right fist hangs on the sword joint, WJ_FIST). At ~40 px tall the
// homage is the SILHOUETTE: white hair standing up over a dark band across the eyes, a tall lean man in
// a dark coat with a high stand collar, hands in his pockets, long dark legs. No emblem, no letter, no
// sign on him anywhere (ADR-160's line on the homage).
//
// One `wj.*` item per slot:
//   wj.head    the hair (white: up in phase 1, `?wjHair=a|b` a tall swept crown / a shorter spiky burst of
//              clumps; fallen from phase 2: the hero's sculpted mop clusters in white, a longer / b
//              shorter), the band (over the eyes in phase 1, round the neck from phase 2), the
//              eyes (two points of ice-blue light, phases 2 - 3)
//   wj.coat    the coat's torso and its high stand collar (chest slot)
//   wj.arms    the coat's slim sleeves to the wrist, bare hands (the right fist on the sword joint)
//   wj.legs    slim dark trousers, dark shoes
//   wj.skirt   the coat's skirt: six panels from the waist (sheet.js panelSkirt, the animator's coat
//              springs): two front panels closed (they part a little in phase 3), two sides, two back
//              panels split by a vent. Knee length (a, c) or to the ankle (b: the robe). Waist slot
// The outfits (`?wjLook=a|b|c`, look.js; read when his rig is built): a the black coat and black band,
// b a long indigo-black robe with a crossed front and a white cloth band, c a bone-white coat with a
// dark collar and a dark band. Same body and hair in all three.
//
// His materials are his own instances (look.js tintUntouched writes the colours): `coat` / `collar` the
// coat (part 6), `lining` its inside (4), `pants` the trousers (5), `armor` the shoes (12: no pale hem),
// `skin` the face and hands (1), `hair` / `hairTip` the white hair (11: look.js writes its ink white),
// `eye` the dark band (2: keeps its own dark fill under the boss print), `facing` the white band of b
// (7), `leather` b's sash (10), `flask` the eyes' light (19). Every piece that changes with his phase
// is kept out of the static merge and registered with the phases it shows in (look.js `at`).
//
// BODY POINTS (head space, before BODY.headScale; look.js eyePoint / handPoint read the rig):
//   the eyes at (+-0.033, 0.128, 0.104) (they grow with the camera's distance: look.js EYE_FAR), the
//   band's middle at y 0.131 (phase 1); the right fist on the sword joint, the left hand on arms.L.wrist

//
// THE BODY CONTRACT (what the rules, the fx and the moves read; kept from wave 0, names unchanged):
//   gear.js   WJ_LOADOUT   the loadout (player/gear slots → item ids; weapon null: bare-handed)
//             WJ_FIST      his "blade": { guard, tip } along the sword joint's +Z (the right fist)
//   look.js   tintUntouched(M)          his colours, once after the rig is built (the kit's _tint)
//             dressUntouched(d, dt)     every frame (the kit's dress): reads d.dressPhase and d.eyesK
//             eyePoint(d, out)          his eyes as drawn (world; out a Vector3; finite even with no rig)
//             handPoint(d, side, out)   his right ('R') / left ('L') hand as drawn (world)
//             wjLettersOn()             his letters follow his size as the hero's (the kit's `letters`)
//             WJ_LOOKS, wjLook(name)    his look switches (`?wj...=`: duelist/lookSwitch.js lookOf)
//   poses.js  WJ_POSES ({ loco, duel }), GUARD, compileClip, completeBeat, CLIPS / REACT / OPEN (merged
//             with the three moves' pose files: poses.js header); FRAGS (STAND, KNEEL, UNVEIL, SIGN,
//             POCKETS ...: poses.js lists them)
//   the actor (untouched.js) carries:
//             d.dressPhase   1 | 2 | 3: the dress shown (core sets it at a transition's impact: 2 = the
//                            band off the eyes and the hair down; 3 = the void)
//             d.eyesK        0..1 how far his eyes burn (0 behind the band; the moves and the
//                            transition set it; look.js / fx.js draw it)
//             d.eyePoint(out), d.handPoint(side, out)   the same points through the actor

const ySp = (h) => h - 1.035; // world idle height → spine space (REST.spine)
const yCh = (h) => h - 1.225; // → chest space (REST.chest)

// ================================================================= the head: hair, band, eyes
// Head space: the scalp is the ellipsoid BODY.head (c [0, 0.154, -0.007], r [0.105, 0.118, 0.112]);
// the face looks down +Z; his left is +X.
const SC = [0, 0.154, -0.007], SR = [0.105, 0.118, 0.112];
const scalp = (az, el, k = 0.94) => [SC[0] + Math.sin(az) * Math.cos(el) * SR[0] * k, SC[1] + Math.sin(el) * SR[1] * k, SC[2] + Math.cos(az) * Math.cos(el) * SR[2] * k];
const outAt = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
const nrm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const mix3 = (...terms) => nrm(terms.reduce((s, [v, k]) => [s[0] + v[0] * k, s[1] + v[1] * k, s[2] + v[2] * k], [0, 0, 0]));
const UP = [0, 1, 0], BACK = [0, 0, -1], DOWN = [0, -1, 0], FWD = [0, 0, 1], LEFT = [1, 0, 0];

/** A head of locks → { mass, tips }: each lock a flattened clump from `at` along `dir`, its tip
 *  curling toward `bend`; the root 45 % in the mass material, the rest in the tips'. */
function lockGeometry(locks) {
  const mass = [], tips = [];
  locks.forEach((l, k) => {
    const th = l.th ?? l.w * 0.5;
    for (const [t0, t1, out] of [[0, 0.45, mass], [0.45, 1, tips]]) {
      const g = clumpGeometry(l.L, l.w, th, { t0, t1, curl: l.curl ?? 0.15, taper: l.taper ?? 0.8, cols: 6, rows: 2 });
      out.push(sub(orientTo(g, l.at, l.dir, l.bend ?? BACK), k & 1));
    }
  });
  return { mass: mergeGeometries(mass), tips: mergeGeometries(tips) };
}
/** A list of locks on his left, mirrored to his right too. */
const both = (list) => list.flatMap((l) => [l, { ...l, at: [-l.at[0], l.at[1], l.at[2]], dir: [-l.dir[0], l.dir[1], l.dir[2]], bend: l.bend ? [-l.bend[0], l.bend[1], l.bend[2]] : undefined }]);
/** A lock rooted on the scalp at (az, el) (az 0 = his front, + his left), pointing along a mix of the
 *  scalp's outward (o), up (u; < 0 down), back (b), his left (s) and forward (f). */
const lock = (az, el, { o = 0, u = 0, b = 0, s = 0, f = 0 }, L, w, opt = {}) => ({
  at: scalp(az, el), dir: mix3([outAt(az, el), o], [UP, u], [BACK, b], [LEFT, s], [FWD, f]), L, w, th: w * 0.6, curl: 0.05, taper: 1.1, ...opt,
});

// --- the hair UP (phase 1): white, standing up out of the band
// a  a tall swept crown: broad blades rising from the whole scalp above the band, the front swept up
//    and back, the sides out and up, the tallest at the crown: one white flame shape above the band
function hairUpA() {
  const sharp = { taper: 1.25, curl: 0.06, bend: mix3([UP, 1], [BACK, 0.3]) };
  const one = [
    lock(0.22, 0.62, { u: 1, b: 0.08, s: 0.1, f: 0.12 }, 0.23, 0.088, sharp),
    lock(0.62, 0.55, { u: 1, s: 0.38, b: 0.06, o: 0.2 }, 0.221, 0.086, sharp),
    lock(1.08, 0.45, { u: 1, s: 0.55, b: 0.1 }, 0.204, 0.084, { ...sharp, bend: [0.3, 0.5, -0.6] }),
    lock(1.55, 0.38, { u: 0.9, s: 0.68, b: 0.2 }, 0.178, 0.08, { ...sharp, bend: [0.4, 0.5, -0.6] }),
    lock(2.05, 0.42, { u: 0.9, s: 0.45, b: 0.4 }, 0.17, 0.08, sharp),
    lock(2.6, 0.5, { u: 0.9, s: 0.18, b: 0.5 }, 0.17, 0.08, sharp),
    lock(0.42, 1.05, { u: 1, s: 0.15, b: 0.1 }, 0.272, 0.09, sharp),
    lock(1.3, 0.95, { u: 1, s: 0.32, b: 0.15 }, 0.246, 0.086, sharp),
    lock(2.3, 0.95, { u: 1, s: 0.18, b: 0.3 }, 0.221, 0.084, sharp),
  ];
  return [
    ...both(one),
    lock(0, 0.75, { u: 1, b: 0.05, f: 0.15 }, 0.255, 0.092, sharp),
    lock(0, 1.3, { u: 1, b: 0.08 }, 0.297, 0.095, sharp),
    lock(Math.PI, 0.75, { u: 0.9, b: 0.5 }, 0.204, 0.084, sharp),
    lock(Math.PI, 0.3, { u: 0.6, b: 0.9 }, 0.136, 0.078, sharp),
  ];
}
// b  a shorter, spikier burst: more and thinner spikes, standing out from the head on every side
//    (about two thirds of a's height), sharp-pointed
function hairUpB() {
  const sharp = { taper: 1.45, curl: 0.03, bend: mix3([UP, 1], [BACK, 0.4]) };
  const one = [];
  const rows = [[0.5, [0.2, 0.7, 1.2, 1.7, 2.2, 2.7], 0.13, { u: 0.75, o: 0.9, b: 0.1 }], [0.95, [0.35, 1.05, 1.8, 2.55], 0.15, { u: 1, o: 0.6, b: 0.12 }]];
  for (const [el, azs, L, d] of rows) for (const az of azs) one.push(lock(az, el, d, L, 0.06, sharp));
  return [
    ...both(one),
    lock(0, 0.65, { u: 0.8, o: 0.6, f: 0.2 }, 0.14, 0.066, sharp),
    lock(0, 1.35, { u: 1, b: 0.1 }, 0.16, 0.068, sharp),
    lock(Math.PI, 0.6, { u: 0.6, o: 0.8, b: 0.4 }, 0.13, 0.062, sharp),
  ];
}

// --- the hair FALLEN (phases 2 - 3): the same white hair down, soft, lower and rounder in outline: a
// fringe over the brow (it stops above the eyes), the sides over the ears, the back to the nape
const HAIR_UP = { a: hairUpA, b: hairUpB };
/** The fallen mop's clusters scaled (x, y, z) from the hero's: a the fringe and the nape a little
 *  longer; b shorter and a little wider. */
const DROP = {
  a: { fringe: [1.05, 1.15, 1.0], nape: [1.05, 1.15, 1.05], left: [1.05, 1.08, 1.0], right: [1.05, 1.08, 1.0], crown: [1.0, 0.9, 1.0] },
  b: { fringe: [1.12, 0.8, 1.05], nape: [1.12, 0.78, 1.1], left: [1.15, 0.8, 1.05], right: [1.15, 0.8, 1.05], crown: [1.1, 0.85, 1.05] },
};

/**
 * The band over his eyes (head space): a strip round the head, its middle at height `y`, `h` tall,
 * a little off the face in front and off the skull behind, rising toward the back of the head (a band
 * tied tight round it). The front face outward.
 */
function headBand(y = 0.131, h = 0.058, rise = 0.02) {
  return gridGeometry(32, 2, (s, t, o) => {
    const a = (s - 0.5) * Math.PI * 2; // 0 = his front
    const back = 0.5 - 0.5 * Math.cos(a); // 0 in front ... 1 behind
    const yy = y + (t - 0.5) * h * (1 - 0.15 * back) + rise * back;
    // the cranium's ellipse at this height (the hair cap's), a cm off; the face in front is under it
    const k = Math.sqrt(Math.max(0.2, 1 - ((yy - SC[1]) / SR[1]) ** 2));
    o[0] = Math.sin(a) * (SR[0] * k + 0.012);
    o[1] = yy;
    o[2] = SC[2] + Math.cos(a) * (SR[2] * k + 0.016);
    o[3] = a * 0.11;
    o[4] = yy;
  });
}
/** The band pulled down (chest space): a loose loop resting on the collar's top, sagging in front. */
function neckBand(top = 1.62) {
  return gridGeometry(28, 2, (s, t, o) => {
    const a = (s - 0.5) * Math.PI * 2;
    const front = 0.5 + 0.5 * Math.cos(a);
    const yy = top - 0.02 - 0.035 * front * front + (t - 0.5) * 0.04;
    o[0] = Math.sin(a) * (0.104 + 0.012 * front);
    o[1] = yCh(yy);
    o[2] = Math.cos(a) * (0.094 + 0.016 * front) - 0.012;
    o[3] = a * 0.11;
    o[4] = o[1];
  });
}

// ================================================================= the visor head (?wjHead=a|b)
// The owner's own sheet (docs/art/bai-wuji-reference-v02): white hair swept back in layers with a small
// low tie at the nape (no standing crown), and in place of the cloth band ONE broad smoked-black
// wraparound visor from temple to temple on a woven band, fastened behind with two short ribbon tails.
// Phase 2 (the unveiling): a the visor pushed up onto his brow, b the visor pulled down to hang at his
// neck on its band, a few locks fallen loose over the brow. Phase 3 as 2. The eyes as today (phase 2 on).
/** The swept-back hair (head space): locks from the hairline laid back over the skull, the sides back
 *  over the ears, the back gathered down to the nape; `loose`: a few locks fallen forward over the brow. */
function hairSwept(loose = false) {
  // layers over the top: rooted at the hairline, laid back along the skull (a hard curl down onto it)
  const lie = { taper: 0.9, curl: 0.75, bend: mix3([DOWN, 1], [BACK, 0.2]) };
  const one = [
    lock(0.28, 0.62, { b: 1, u: 0.55, o: 0.1 }, 0.17, 0.07, lie),
    lock(0.8, 0.5, { b: 1, u: 0.35, o: 0.12 }, 0.15, 0.066, { ...lie, bend: mix3([DOWN, 1], [LEFT, -0.4]) }),
    lock(1.35, 0.42, { b: 1, u: 0.1, o: 0.12 }, 0.12, 0.06, { ...lie, curl: 0.5, bend: mix3([DOWN, 1], [LEFT, -0.6]) }),
  ];
  const list = [
    ...both(one),
    lock(0, 0.72, { b: 1, u: 0.6, o: 0.1 }, 0.18, 0.074, lie),
    // the tail under the tie
    lock(Math.PI, -0.05, { u: -1, b: 0.6 }, 0.11, 0.04, { taper: 1.2, curl: 0.1, bend: [0, 0, -1] }),
  ];
  if (loose) {
    const fall = { taper: 1.3, curl: 0.35, bend: [0, -0.3, 1] };
    list.push(
      lock(0.22, 0.68, { f: 0.75, u: -0.6, o: 0.3, s: 0.1 }, 0.12, 0.032, fall),
      lock(-0.4, 0.62, { f: 0.7, u: -0.7, o: 0.3, s: -0.15 }, 0.11, 0.03, fall),
      lock(1.0, 0.5, { f: 0.3, u: -1, o: 0.35 }, 0.11, 0.03, fall),
    );
  }
  return list;
}
/** The swept head's sculpted clusters (the hero's, at their pivots, scaled): no fringe, the crown laid
 *  low and long toward the back, the sides and the nape close. */
const SWEPT = { left: [0.95, 0.7, 1.0], right: [0.95, 0.7, 1.0], crown: [0.95, 0.42, 1.06], nape: [0.85, 0.6, 0.9] };
/** The visor (head space): one broad lens round the front of the head from temple to temple (`span`
 *  rad either side of his front), its middle at `y`, `h` tall, tapering at the corners (the lower edge
 *  rising toward the temples), `pad` m off the face. */
function visorGeometry(y = 0.13, h = 0.062, pad = 0.03, span = 1.75) {
  return gridGeometry(24, 2, (s, t, o) => {
    const a = (s - 0.5) * 2 * span, e = Math.abs(a) / span;
    const hh = h * (1 - 0.42 * e * e);
    const yy = y + (t - 0.5) * hh + 0.22 * h * e * e - 0.004 * (1 - e);
    const k = Math.sqrt(Math.max(0.2, 1 - ((yy - SC[1]) / SR[1]) ** 2));
    const p = pad * (1 - 0.35 * e); // (hugging the temples)
    o[0] = Math.sin(a) * (SR[0] * k + p);
    o[1] = yy;
    o[2] = SC[2] + Math.cos(a) * (SR[2] * k + p);
    o[3] = a * 0.11;
    o[4] = yy;
  });
}
/** The visor's woven band (head space): the back of the loop from temple to temple, over the hair. */
function visorBand(y = 0.14, h = 0.026, pad = 0.042, span = 1.7) {
  return gridGeometry(20, 1, (s, t, o) => {
    const a = span + s * (Math.PI * 2 - 2 * span);
    const back = 0.5 - 0.5 * Math.cos(a);
    const yy = y + (t - 0.5) * h + 0.018 * back;
    const k = Math.sqrt(Math.max(0.2, 1 - ((yy - SC[1]) / SR[1]) ** 2));
    o[0] = Math.sin(a) * (SR[0] * k + pad * back + 0.02 * (1 - back));
    o[1] = yy;
    o[2] = SC[2] + Math.cos(a) * (SR[2] * k + pad * back + 0.02 * (1 - back));
    o[3] = a * 0.11;
    o[4] = yy;
  });
}
/** The two short flat ribbon tails behind the knot (head space), hanging down and back, splayed. */
function visorTails(y = 0.162, z = -0.172) {
  const strips = [-1, 1].map((sd) => gridGeometry(1, 5, (s, t, o) => {
    const w = 0.024 * (1 - 0.3 * t), len = 0.13;
    o[0] = sd * (0.012 + 0.03 * t) + (s - 0.5) * w;
    o[1] = y - len * t + 0.01 * Math.sin(t * 3 + sd);
    o[2] = z - 0.06 * t - 0.012 * t * t;
    o[3] = o[0];
    o[4] = o[1];
  }));
  // the knot
  strips.push(ellipsoidGeometry(0.018, 0.014, 0.012, { widthSegs: 6, heightSegs: 4 }).translate(0, y + 0.004, z + 0.004));
  return mergeGeometries(strips);
}
/** The visor hung at his neck (chest space): the band a loop on the collar, the lens hanging in front. */
function visorNeckLens(top = 1.625) {
  return gridGeometry(16, 2, (s, t, o) => {
    const a = (s - 0.5) * 1.9, e = Math.abs(a) / 0.95;
    const yy = top - 0.07 + (t - 0.5) * 0.05 * (1 - 0.4 * e * e) + 0.02 * e * e;
    o[0] = Math.sin(a) * 0.13;
    o[1] = yCh(yy);
    o[2] = Math.cos(a) * 0.125 + 0.012;
    o[3] = a * 0.11;
    o[4] = o[1];
  });
}

function buildVisorHead(ctx, D, put, kind) {
  const { head, chest, M, mesh } = ctx;
  mesh(head, partGeometry('hair.cap'), M.hair);
  // the hair: swept back in every phase; b's few locks fall loose over the brow once the visor is down
  for (const c of HAIR_CLUSTERS) {
    const L = SWEPT[c.name];
    if (!L) continue;
    for (const [k, m] of [['mass', M.hair], ['tip', M.hairTip]]) {
      const x = put(head, partGeometry(`hair.${c.name}.${k}`), m, 1, 3, 'wj.hairSwept');
      x.position.set(...c.pivot);
      x.scale.set(L[0], L[1], L[2]);
    }
  }
  const swept = lockGeometry(hairSwept(false));
  put(head, swept.mass, M.hair, 1, kind === 'b' ? 1 : 3, 'wj.hairLayers');
  put(head, swept.tips, M.hairTip, 1, kind === 'b' ? 1 : 3, 'wj.hairLayers');
  if (kind === 'b') {
    const loose = lockGeometry(hairSwept(true));
    put(head, loose.mass, M.hair, 2, 3, 'wj.hairLoose');
    put(head, loose.tips, M.hairTip, 2, 3, 'wj.hairLoose');
  }
  // the tie at the nape (dark), in every phase
  put(head, sub(ellipsoidGeometry(0.022, 0.02, 0.016, { widthSegs: 8, heightSegs: 4 }).translate(0, 0.1, -0.13), 0), M.leather, 1, 3, 'wj.tie');
  // phase 1: the visor over the eyes, the band, the tails
  put(head, sub(visorGeometry(), 0), M.eye, 1, 1, 'wj.visor');
  put(head, sub(visorBand(), 1), M.leather, 1, 1, 'wj.visor');
  put(head, sub(visorTails(), 1), M.leather, 1, 1, 'wj.visor');
  if (kind === 'a') {
    // the visor pushed up onto his brow: the same lens higher on the head, over the hair's front
    put(head, sub(visorGeometry(0.212, 0.056, 0.034, 1.6), 0), M.eye, 2, 3, 'wj.visorUp');
    put(head, sub(visorBand(0.215, 0.024, 0.05, 1.55), 1), M.leather, 2, 3, 'wj.visorUp');
    put(head, sub(visorTails(0.232, -0.155), 1), M.leather, 2, 3, 'wj.visorUp');
  } else {
    put(chest, sub(neckBand(1.625), 1), M.leather, 2, 3, 'wj.visorNeck');
    put(chest, sub(visorNeckLens(1.625), 0), M.eye, 2, 3, 'wj.visorNeck');
  }
  // the eyes (as today: shown from phase 2)
  for (const ex of [0.033, -0.033]) {
    const e = put(head, ellipsoidGeometry(0.02, 0.011, 0.007, { widthSegs: 8, heightSegs: 4 }), M.flask, 2, 3, 'wj.eye');
    e.position.set(ex, 0.128, 0.104);
    D.eyes.push(e);
  }
}

function buildHead(ctx) {
  const { head, chest, M, mesh } = ctx;
  const look = wjLookNow(), hair = wjHairNow(), visor = wjHeadNow();
  const D = dressOf(ctx.root, look);
  const keep = [];
  const put = (parent, g, m, from, to, name) => {
    const x = mesh(parent, g, m);
    x.name = name;
    at(D, x, from, to);
    keep.push(x);
    return x;
  };
  if (visor) {
    buildVisorHead(ctx, D, put, visor);
    return { keep };
  }
  // the scalp: white in every phase (the hair cap)
  mesh(head, partGeometry('hair.cap'), M.hair);
  // the hair up (phase 1), the hair fallen (phases 2 - 3)
  const up = lockGeometry(HAIR_UP[hair]());
  put(head, up.mass, M.hair, 1, 1, 'wj.hairUp');
  put(head, up.tips, M.hairTip, 1, 1, 'wj.hairUp');
  // fallen: a soft mop (the hero's sculpted clusters, heroParts.js, at their pivots, in white): a longer
  // at the fringe and the nape, b shorter and wider (a choppier mop)
  for (const c of HAIR_CLUSTERS) {
    for (const [k, m] of [['mass', M.hair], ['tip', M.hairTip]]) {
      const x = put(head, partGeometry(`hair.${c.name}.${k}`), m, 2, 3, 'wj.hairDown');
      x.position.set(...c.pivot);
      const L = DROP[hair][c.name];
      if (L) x.scale.set(L[0], L[1], L[2]);
    }
  }
  // the band: over the eyes (phase 1), down round his neck on the collar (phases 2 - 3); a dark band
  // (the `eye` part: it keeps its own dark fill under the boss print) or b's white cloth (`facing`)
  const bandMat = look === 'b' ? M.facing : M.eye;
  put(head, sub(headBand(), 0), bandMat, 1, 1, 'wj.bandEyes');
  put(chest, sub(neckBand(look === 'b' ? 1.6 : 1.625), 1), bandMat, 2, 3, 'wj.bandNeck');
  // the eyes: two points of ice-blue light (the `flask` part glows; look.js dressUntouched), shown when
  // the band comes off
  // (one mesh each, centred on its eye: look.js grows them with the camera's distance, so at the game
  // camera each still fills a letter cell)
  for (const ex of [0.033, -0.033]) {
    const e = put(head, ellipsoidGeometry(0.02, 0.011, 0.007, { widthSegs: 8, heightSegs: 4 }), M.flask, 2, 3, 'wj.eye');
    e.position.set(ex, 0.128, 0.104);
    D.eyes.push(e);
  }
  return { keep };
}

// ================================================================= the coat's torso and its collar
/** The torso shell (world idle heights), leaner than the hero's: a narrower chest and waist. */
const SHELL = [
  { y: 1.09, rx: 0.138, rz: 0.104 },
  { y: 1.21, rx: 0.126, rz: 0.096 },
  { y: 1.3, rx: 0.148, rz: 0.104, cz: 0.006 },
  { y: 1.37, rx: 0.174, rz: 0.114, cz: 0.01 },
  { y: 1.43, rx: 0.188, rz: 0.112, cz: 0.008 },
  { y: 1.475, rx: 0.166, rz: 0.1, cz: 0.003 },
  { y: 1.505, rx: 0.094, rz: 0.076 },
];
/** … as his coat lies over it (its rings, spine space; drawnSkin.js sews it). */
export const coatRings = () => SHELL.map((r) => ({ ...r, rx: r.rx + 0.01, rz: r.rz + 0.01, gap: 0, y: ySp(r.y) }));
/** The coat's seams: down each side and a closed front edge down the middle. */
const coatSeams = (x, y, z) => (z > 0.04 ? 0.5 + 9 * Math.abs(x) - 0.55 : 0.5 + 0.7 * Math.sin(Math.atan2(x, z) * 2 + 0.6));
/** b: the robe's crossed front (the left lapel over the right, down to the waist). */
const crossFold = (x, y, z) => (z > 0 ? 0.5 + 10 * (x - 0.02 + (ySp(1.5) - y) * 0.55) : 0.5);
export const coatFold = (look) => (look === 'b' ? crossFold : coatSeams);

/**
 * The high stand collar (chest space): a band standing round the neck from the collar line up beside
 * the jaw, open in front by `open` (half-angle, rad), `top` its height (world). Both faces the coat's
 * cloth (`flip` the inner one).
 */
function collarGeometry(top, open, flare = 0.012, fall = 0.03, flip = false) {
  const y0 = 1.485;
  return gridGeometry(22, 3, (s, t, o) => {
    const a = open + s * (Math.PI * 2 - 2 * open);
    const h = lerp(y0, top, t);
    const rx = lerp(0.098, 0.086 + flare, t) + 0.004 * Math.sin(t * Math.PI);
    const rz = lerp(0.082, 0.08 + flare * 0.8, t);
    const dip = t * fall * Math.pow(0.5 + 0.5 * Math.cos(a), 1.6);
    o[0] = Math.sin(a) * rx;
    o[1] = yCh(h - dip);
    o[2] = Math.cos(a) * rz - 0.012;
    o[3] = (a - Math.PI) * 0.09;
    o[4] = o[1];
  }, flip);
}

function buildChest(ctx) {
  const { spine, chest, M, mesh } = ctx;
  const look = wjLookNow();
  mesh(spine, foldLines(shellGeometry(coatRings(), { sub: 3, cols: 28 }), coatFold(look)), M.coat);
  // the high stand collar to the jaw, nearly closed in front (c: a dark collar on the pale coat)
  const args = look === 'b' ? [1.6, 0.34, 0.01, 0.06] : [1.63, 0.2, 0.012, 0.03];
  mesh(chest, sub(collarGeometry(...args), 0), M.collar);
  mesh(chest, sub(collarGeometry(args[0], args[1], args[2], args[3], true), 0), M.collar);
  if (look === 'b') {
    // the robe's sash: a dark cloth band at the waist
    mesh(spine, sub(bandGeometry(SHELL[0].rx + 0.02, SHELL[0].rz + 0.02, 0.07, 28).translate(0, ySp(1.1), 0.002), 1), M.leather);
  }
  return { keep: [] };
}

// ================================================================= the arms
/** The coat's slim sleeves to the wrist, bare hands: the right fist on the sword joint, the free hand. */
function buildArms(ctx) {
  const { arms, sword, M, DIM, BODY, mesh } = ctx;
  const [ua0, ua1] = BODY.upperArm, [fa0, fa1] = BODY.foreArm, HK = BODY.hand;
  const look = wjLookNow();
  for (const side of [-1, 1]) {
    const { upper, fore } = arms[side < 0 ? 'R' : 'L'];
    mesh(upper, mergeGeometries([
      sub(limb({ length: DIM.upperArm, r0: ua0 - 0.002, r1: ua1 + 0.002, bulge: 0.006 }), 1),
      sub(ellipsoidGeometry(BODY.deltoid[0] - 0.002, BODY.deltoid[1], BODY.deltoid[2] - 0.002, { widthSegs: 12, heightSegs: 8 }).translate(side * 0.006, -0.018, 0), 0),
    ]), M.coat);
    // the forearm's sleeve, ending in a plain cuff above the wrist (b: a wider robe sleeve)
    const y1 = -DIM.foreArm + 0.06, wide = look === 'b' ? 0.014 : 0;
    mesh(fore, mergeGeometries([
      sub(limb({ length: 0.09, r0: ua1 + 0.002, r1: ua1 - 0.002 }), 1),
      sub(limb({ length: -y1 - 0.03, r0: fa0 + 0.004, r1: fa1 + 0.008 + wide, radial: 12, rings: 3, bulge: 0.003 }).translate(0, -0.05, 0), 0),
      sub(limb({ length: 0.03, r0: fa1 + 0.012 + wide, r1: fa1 + 0.011 + wide, radial: 12, rings: 1, capSegs: 1 }).translate(0, y1 + 0.03, 0), 1),
    ]), M.coat);
  }
  // the right fist on the sword joint, the wrist under it (kept apart: look.js hides a hand that is
  // in its pocket, so the sleeve ends at the coat)
  const F = gripFist(HK);
  const fist = mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), M.skin);
  const wrist = mesh(arms.R.fore, ellipsoidGeometry(0.03 * HK, 0.04 * HK, 0.034 * HK, { widthSegs: 10, heightSegs: 6 }), M.skin, 0, -DIM.foreArm + 0.025, 0.004);
  const free = buildFreeHand(ctx, M.skin);
  const D = dressOf(ctx.root, look);
  D.handR = [fist, wrist];
  D.handK = HK; // (his drawn hands' size: drawnHands.js)
  return { offHand: free.offHand, keep: [fist, wrist, ...free.keep] };
}

// ================================================================= the legs
/** Slim dark trousers, plain dark shoes (part 12: they never take the pale hem). */
function buildLegs(ctx) {
  const { pelvis, legs, M, DIM, BODY, mesh } = ctx;
  const [hx, hy, hz] = BODY.hips.r;
  mesh(pelvis, orient.up(ellipsoidGeometry(hx - 0.008, hz - 0.006, hy + 0.006)), M.pants, ...BODY.hips.c);
  const [th0, th1] = BODY.thigh, [sh0, sh1] = BODY.shin, Ft = BODY.foot;
  for (const side of [-1, 1]) {
    const { thigh, shin, foot } = legs[side < 0 ? 'R' : 'L'];
    mesh(thigh, limb({ length: DIM.thigh, r0: th0 - 0.008, r1: th1 - 0.004, bulge: 0.004 }), M.pants);
    mesh(shin, limb({ length: DIM.shin - 0.05, r0: th1 - 0.004, r1: sh1 + 0.004, bulge: 0.004 }), M.pants);
    // the trouser's end over the shoe, then the shoe
    mesh(shin, sub(limb({ length: 0.05, r0: sh1 + 0.006, r1: sh1 + 0.006, radial: 12, rings: 1, capSegs: 1 }).translate(0, -DIM.shin + 0.1, 0), 1), M.pants);
    mesh(foot, ellipsoidGeometry(Ft.r[0] * 0.92, Ft.r[1] * 0.82, Ft.r[2] * 1.02, { widthSegs: 10, heightSegs: 6 }).translate(Ft.c[0], Ft.c[1] - 0.004, Ft.c[2] + 0.008), M.armor);
  }
  return {};
}

// ================================================================= the coat's skirt
// Panels (sheet.js panelSkirt; anim.js _coat springs them): az 0 = his front, + his left; from the
// anchor at 1.135 m. a / c: to the knee (~0.55 m: its last few cm print as the pale hem); b: the robe
// to the ankle. `open` = a front panel's az in phase 3 (look.js turns its anchor: the coat parts).
const SKIRT_COAT = [
  { az: 0.34, open: 0.62, w: [0.15, 0.17, 0.2], len: [0.28, 0.3], skew: 1, slant: 0.02, out: 0.006, front: true },
  { az: -0.34, open: -0.62, w: [0.15, 0.17, 0.2], len: [0.28, 0.3], skew: -1, slant: 0.02, out: 0.0, front: true },
  { az: 1.6, w: [0.13, 0.16, 0.2], len: [0.28, 0.3], out: 0.003 },
  { az: -1.6, w: [0.13, 0.16, 0.2], len: [0.28, 0.3], out: 0.003 },
  { az: 2.5, w: [0.15, 0.19, 0.24], len: [0.28, 0.31], skew: -1.2, slant: 0.03, out: 0.008, tail: true },
  { az: -2.5, w: [0.15, 0.19, 0.24], len: [0.28, 0.31], skew: 1.2, slant: 0.03, out: 0.008, tail: true },
];
const SKIRT_ROBE = [
  { az: 0.3, open: 0.5, w: [0.16, 0.19, 0.23], len: [0.47, 0.5], skew: 1, slant: 0.02, out: 0.006, front: true },
  { az: -0.3, open: -0.5, w: [0.16, 0.19, 0.23], len: [0.47, 0.5], skew: -1, slant: 0.02, out: 0.0, front: true },
  { az: 1.6, w: [0.15, 0.18, 0.23], len: [0.47, 0.5], out: 0.003 },
  { az: -1.6, w: [0.15, 0.18, 0.23], len: [0.47, 0.5], out: 0.003 },
  { az: 2.5, w: [0.17, 0.22, 0.3], len: [0.47, 0.51], skew: -1.2, slant: 0.04, out: 0.008, tail: true },
  { az: -2.5, w: [0.17, 0.22, 0.3], len: [0.47, 0.51], skew: 1.2, slant: 0.04, out: 0.008, tail: true },
];

function buildSkirt(ctx) {
  const look = wjLookNow();
  const D = dressOf(ctx.root, look);
  // (fresh defs per rig: look.js writes their flare and stir, and turns the front panels)
  const defs = (look === 'b' ? SKIRT_ROBE : SKIRT_COAT).map((p) => ({ ...p, strips: [], fork: [], flare: 0.05, breeze: 0, idleFlare: 0 }));
  const { coat } = panelSkirt(ctx, defs, { seed: 1200 });
  // heavy cloth: one or two soft folds down each panel instead of the skirt's pleats
  coat.forEach((C, i) => {
    const w = C.def.w[2], ph = i * 1.7 + 0.6;
    const seen = new Set();
    for (const s of C.segs) for (const m of s.children) {
      if (!m.isMesh || seen.has(m.geometry)) continue;
      seen.add(m.geometry);
      foldLines(m.geometry, (x, y, z, u, gy) => 0.5 + 0.6 * Math.sin((u / w) * Math.PI * 2.2 + ph + gy * 1.5));
    }
  });
  coat.forEach((C) => {
    D.panels.push({ def: C.def, tail: !!C.def.tail, front: !!C.def.front });
    if (C.def.front) D.fronts.push({ C, closed: C.def.az, open: C.def.open, R: ctx.DIM });
  });
  return { coat };
}

// ================================================================= the items
/** The set (registered into the hero's gear registry on import: gear/index.js registerItem). */
export const WJ_ITEMS = [
  { id: 'wj.head', slot: 'head', name: 'White Hair and Band', hidesHair: true, build: buildHead },
  { id: 'wj.coat', slot: 'chest', name: 'High-Collared Coat', build: buildChest },
  { id: 'wj.arms', slot: 'arms', name: 'Coat Sleeves', build: buildArms },
  { id: 'wj.legs', slot: 'legs', name: 'Dark Trousers', build: buildLegs },
  { id: 'wj.skirt', slot: 'waist', name: 'Coat Skirt', build: buildSkirt },
];
for (const item of WJ_ITEMS) registerItem(item);

/** What he wears (no `weapon`: bare-handed; the right fist hangs on the sword joint). */
export const WJ_LOADOUT = Object.freeze({
  head: 'wj.head', chest: 'wj.coat', shoulders: null, arms: 'wj.arms', legs: 'wj.legs', waist: 'wj.skirt', back: null, weapon: null,
});

/** His "blade": the right fist along the sword joint's +Z (Tian Lei's measure: the same fist, bare). */
export const WJ_FIST = Object.freeze({ guard: -0.06, tip: 0.075 });
