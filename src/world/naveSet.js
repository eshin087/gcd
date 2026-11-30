import { range } from '../core/rng.js';
import { mul } from './forest.js';
import {
  NV_COL, buildPew, buildPillar, buildVaultHead, buildLancet, buildNaveWall, buildChandelier, CHANDELIER_FLAMES, buildOilUrn,
  buildUrnWreck, buildOrgan, buildStatue, buildCandleStand, STAND_FLAMES, buildChancelSteps, buildRoodLoft, buildReredos,
  buildHeadstone, buildMausoleum, buildMasonryHeap, buildNaveMound, naveTone,
} from './naveProps.js';
import { buildRubble } from './forest.js';

// THE NAVE OF GLASS (`?level=foundry&fsStage=nave`, ADR-321): the False Saint's fight in a cathedral with its roof
// long gone and its windows still whole, candles burning on the chancel steps for no one; built so that what he
// fires wrecks it. It stands on the Last Foundry's systems (world/lastFoundry.js calls `dressNave` in place of the
// foundry's dressing): the same floor of 400 breakable stones, the same hazards and the same roles his terrain
// moves look for, each in the nave's own body. THE ROLES KEEP THE FOUNDRY'S KINDS (the boss's moves, its tests and
// the set's hazard code read them):
//   'ladle'      a great chandelier full of lamp oil (Crucible shoots its chain: it falls and the burning oil pools)
//   'tank'       a bronze oil urn (Offertory kicks it; broken, it burns and bursts)
//   'column'     a clustered pillar of the arcade, holding 'gantry': its arches and a broken rib of the vault
//                (Prostration cuts its foot and it comes down across the nave)
//   'press'      the organ's case, holding 'pressHead': its pipes (Dies Irae: each shot a chord, the shock runs out)
//   'catwalk'    the rood loft over the chancel · 'furnace' the reredos and its rose window (hp Infinity)
//   'wall'       a bay of the wall, holding 'window': its lancet of stained glass (the glass takes the blows first)
// and new throwables for Relic: 'pew', 'statue', 'candles' (tuningTerrain.js relic.kinds / damage).
// Left whole on purpose: the bonfire, the chancel steps (the foundry's pour: nobody walks them), the graveyard past
// FOUNDRY.staticR (static scenery). No Math.random: the set's streams.

/** The nave's layout (the floor is the foundry's: |x|, |z| <= 15; he kneels at (0, -11) before the chancel). */
export const NAVE = Object.freeze({
  pews: Object.freeze({ rows: Object.freeze([-8.4, -6.2, -4.0, -1.8, 3.0, 5.2, 7.4, 9.6, 11.8]), x: Object.freeze([4.55, 7.55]), len: 2.9 }),
  pillars: Object.freeze({ x: 11, z: Object.freeze([-9, -3, 3, 9]), h: 9, span: 6 }),
  chandeliers: Object.freeze([[-6, -5.6], [6, -5.6], [-6, 6.4], [6, 6.4]].map(([x, z]) => Object.freeze({ x, z, h: 3.3, top: 12 }))),
  urns: Object.freeze([[9.3, -11.8], [-9.3, -11.8], [9.3, 14.0], [-9.3, 14.0], [18.4, -13.8]].map(([x, z]) => Object.freeze({ x, z }))),
  stands: Object.freeze([[13.6, -12.6], [-13.6, -12.6], [13.6, 0.1], [-13.6, 0.1]]),
  statues: Object.freeze({ x: -20.4, z: Object.freeze([-13.4, -10.8, -8.2, -5.6]) }),
  fallen: Object.freeze([[-13.4, -6.2, 0.5], [-13.6, 6.0, -0.4], [13.4, 4.4, 2.6]]),
  // the walls: x = ±16.6 along the nave (z), the transepts' south walls (z -3.3), their ends (x ±24), the apse (x ±13.8)
  walls: Object.freeze([
    ...[-0.2, 5.4, 11.0].flatMap((z) => [[16.6, z, -Math.PI / 2], [-16.6, z, Math.PI / 2]]),
    [20.3, -3.3, Math.PI], [-20.3, -3.3, Math.PI],
    ...[-12.6, -7.0].flatMap((z) => [[24, z, -Math.PI / 2], [-24, z, Math.PI / 2]]),
    ...[-21.6, -27.2].flatMap((z) => [[13.8, z, -Math.PI / 2], [-13.8, z, Math.PI / 2]]),
  ]),
  low: Object.freeze([2, 8]), // which bays have already fallen (the index into `walls`)
  heaps: Object.freeze([[-17.6, -18.5, 1.5], [17.8, -19.6, 1.3], [-11.4, 20.6, 1.2], [21.8, 12.4, 1.5]]),
});

/** A floor stone's tone for the foundry's grid (lastFoundry.js asks; `grate` cells are tomb slabs in the aisles). */
export function naveFloorTone(i, j, x, z, grate) {
  return naveTone(i, j, x, z, grate && Math.abs(x) > 10.2 ? 'tomb' : 'stone');
}

/**
 * Dress the casting floor as the nave. ctx: { piece, breakables, colliders, ladles, tanks, beacons, press, vents,
 * stoneGeos, sceneryGeos, pr, br, sr, T (FOUNDRY_TUNING), FOUNDRY }. Returns what the ambience needs:
 * { furnace, windows, flames: { chancel, altar, stands }, lights }.
 */
export function dressNave(ctx) {
  const { piece, breakables, colliders, ladles, tanks, beacons, press, vents, stoneGeos, sceneryGeos, pr, br, sr, T, FOUNDRY } = ctx;
  const N = NAVE;

  // ---- the pews (Relic's throwables: he lifts one and throws it)
  for (const z of N.pews.rows) {
    for (const side of [-1, 1]) {
      for (const px of N.pews.x) {
        const x = side * px;
        const cs = [colliders.add(x - 0.9, z, 0.42, 'trunk'), colliders.add(x + 0.9, z, 0.42, 'trunk')];
        piece('pew', x, z, N.pews.len / 2, buildPew(pr, x, z, 0, N.pews.len), { cs, mat: 'wood', hp: 1.2, weight: 0.9, topples: false, cover: false, lift: 1, wreck: true, broken: { geos: buildRubble(br, x, z, 0.6, { col: NV_COL.woodDark, h: 0.18 }), r: 0 } });
      }
    }
  }

  // ---- the arcade: pillars holding their arches and the vault's broken ribs (Prostration's columns)
  {
    const P = N.pillars;
    for (const side of [-1, 1]) {
      for (const z of P.z) {
        const x = side * P.x;
        const head = { kind: 'gantry', mat: 'stone', look: 'prop', x, z, r: P.span / 2, y0: P.h, h: 3.8, geos: buildVaultHead(pr, x, z, P.h, P.span, -side), colliders: [], hp: 2.2, weight: 1.8, topples: true, cover: false, lift: 0, fallOff: 0.6, fallT: 1.2, wreck: true };
        piece('column', x, z, 0.62, buildPillar(pr, x, z, P.h), { cr: 0.55, ctag: 'trunk', mat: 'stone', hp: 3.2, weight: 2, topples: true, cover: true, holds: head, fallT: 1.3, broken: { geos: buildPillar(br, x, z, P.h, { stub: range(br, 1.0, 1.8) }), r: 0.5 } });
        breakables.push(head);
        beacons.push({ x, z, y: P.h + 1.05, def: head });
      }
    }
  }

  // ---- the chandeliers (Crucible's ladles: full of lamp oil, hung from the dark where the vault was)
  for (const L of N.chandeliers) {
    const c = buildChandelier(pr, L.x, L.z, L.h, L.top);
    // (raised: its body starts at the finial's foot, so a blow along the floor (a shock's front, a pew struck under it)
    // passes under it, as the foundry's ladles hang over theirs; a falling pillar, a shot, a missile still reach it)
    const y0 = L.h - 0.97;
    const def = { kind: 'ladle', mat: 'metal', look: 'prop', x: L.x, z: L.z, r: 1.2, y0, h: L.top + 0.1 - y0, geos: c.geos, colliders: [], hp: T.ladle, weight: 1.2, topples: false, cover: false, lift: 0, wreck: false, broken: { geos: c.stub, r: 0 } };
    breakables.push(def);
    ladles.push({ x: L.x, z: L.z, h: L.h, def, piece: undefined, full: true, jib: null, post: null, skip: false, pourT: 0, pourAcc: 0, flames: CHANDELIER_FLAMES });
  }

  // ---- the oil urns (Offertory's tanks: broken, they burn and burst)
  for (const { x, z } of N.urns) {
    const yaw = Math.atan2(-x, -z);
    tanks.push(piece('tank', x, z, 0.68, buildOilUrn(pr, x, z, yaw), { cr: 0.58, mat: 'metal', hp: T.tankHp, weight: 1, topples: false, cover: true, lift: 1, broken: { geos: buildUrnWreck(br, x, z, yaw), r: 0 }, wreck: false }));
  }

  // ---- the organ in the east transept (Dies Irae's press: the case holds the pipes)
  {
    const { x, z } = FOUNDRY.press;
    const o = buildOrgan(pr, x, z, { yaw: -Math.PI / 2 });
    const head = { kind: 'pressHead', mat: 'metal', look: 'prop', x, z, r: 2.1, y0: 2.9, h: 8.2, geos: o.head, colliders: [], hp: 4.5, weight: 3, topples: true, cover: true, lift: 0, fallOff: 1, fallT: 1.5, blocks: 3, wreck: true };
    const base = piece('press', x, z, 2.3, o.base, { cr: 2.1, mat: 'wood', hp: 6, weight: 3, topples: false, cover: true, holds: head, broken: { geos: o.ruin, r: 1.8 } });
    breakables.push(head);
    press.push({ x, y: 1.9, z, def: base, head });
  }

  // ---- the west chapel's saints on their plinths, and three fallen in the aisles (Relic's)
  for (const z of N.statues.z) {
    const x = N.statues.x;
    piece('statue', x, z, 0.45, buildStatue(pr, x, z, Math.PI / 2), { cr: 0.4, mat: 'stone', hp: 1.4, weight: 1.1, topples: true, cover: true, fallT: 0.8, lift: 1, wreck: true });
  }
  for (const [x, z, yaw] of N.fallen) {
    piece('statue', x, z, 0.85, buildStatue(pr, x, z, yaw, { lie: 1 }), { cr: 0, mat: 'stone', hp: 1.2, weight: 1, topples: false, cover: false, lift: 1, wreck: false });
  }

  // ---- iron candle stands in the aisles (Relic's; their candles burn)
  const standFlames = [];
  for (const [x, z] of N.stands) {
    const def = piece('candles', x, z, 0.4, buildCandleStand(pr, x, z), { cr: 0.25, ctag: 'trunk', mat: 'metal', hp: 0.6, weight: 0.5, topples: true, cover: false, fallT: 0.6, lift: 1, stub: false, wreck: false });
    for (const f of STAND_FLAMES) standFlames.push({ x: x + f[0], y: f[1], z: z + f[2], def });
  }

  // ---- the walls, each bay holding its window of stained glass
  const windows = [];
  N.walls.forEach(([x, z, yaw], k) => {
    const low = N.low.includes(k);
    const w = buildNaveWall(pr, x, z, yaw, 5.6, 8.6, low);
    const cs = [-1.45, 1.45].map((d) => colliders.add(x + Math.cos(yaw) * d, z - Math.sin(yaw) * d, 1.25, 'stone'));
    let win = null;
    if (w.window) {
      const L = buildLancet(pr, x, z, yaw, w.window.w, w.window.hs, w.window.y0, k);
      win = { kind: 'window', mat: 'stone', look: 'prop', x, z, r: w.window.w / 2, y0: w.window.y0, h: w.window.hs + (w.window.w / 2) * Math.sqrt(3), geos: L.geos, colliders: [], hp: 0.3, weight: 0.4, topples: false, cover: false, lift: 0, wreck: false, broken: { geos: L.frame, r: 0 } };
      windows.push({ def: win, x, z, y: w.window.y0 + w.window.hs * 0.6, hue: k, yaw });
    }
    piece('wall', x, z, 2.8, w.geos, { cs, mat: 'stone', hp: 4.5, weight: 2.2, topples: false, cover: true, wreck: false, holds: win ?? undefined, broken: { geos: w.ruin, r: 0 } });
    if (win) breakables.push(win);
  });

  // ---- the chancel: its steps and their candles (left whole: the foundry's pour), the rood loft over it, the altar
  // and the reredos with its rose window (the furnace's role: it chips, never breaks)
  const P = FOUNDRY.pour;
  const steps = buildChancelSteps(pr, P.x0, P.x1, P.z0, P.z1);
  stoneGeos.push(...steps.geos);
  {
    const cz = P.z0 - 1.6, w = (P.x1 - P.x0) / 4;
    for (let k = 0; k < 4; k++) {
      const x = P.x0 + (k + 0.5) * w;
      piece('catwalk', x, cz, w / 2, buildRoodLoft(pr, x, cz, w - 0.2, 3.2), { cr: 0, mat: 'wood', hp: T.catwalk, weight: 1.2, topples: false, cover: false, wreck: true });
    }
    for (let k = 1; k < 4; k++) colliders.add(P.x0 + k * w, P.z0 - 0.75, 0.9, 'trunk');
  }
  const furnace = FOUNDRY.furnace;
  const rer = buildReredos(pr, furnace.x, furnace.z);
  breakables.push({ kind: 'furnace', mat: 'stone', look: 'prop', x: furnace.x, z: furnace.z, r: furnace.r * 1.06, h: 16, geos: rer.geos, colliders: [colliders.add(furnace.x, furnace.z, furnace.r * 1.08, 'stone')], hp: Infinity, topples: false, cover: true, lift: 0, wreck: false, broken: null });
  colliders.add(furnace.x, P.z0 - 2.6, 1.0, 'stone');
  // (incense: the altar's candles smoke; two censers hang by the loft)
  vents.push({ x: 0, y: 2.8, z: furnace.z + 2.3, k: 0.7, def: null, smoke: true });
  for (const s of [-1, 1]) vents.push({ x: s * 3.4, y: 3.6, z: P.z0 - 3.4, k: 0.5, def: null, smoke: true });

  // ---- fallen masonry round the walls (breakable heaps)
  for (const [x, z, rr] of N.heaps) {
    piece('heap', x, z, rr, buildMasonryHeap(pr, x, z, rr), { cr: rr * 0.7, mat: 'stone', hp: 1.6, weight: 1.2, topples: false, cover: false, wreck: false, broken: { geos: buildRubble(br, x, z, rr * 0.6, { col: mul(NV_COL.stone, 0.8), h: 0.25 }), r: 0 } });
  }

  // ---- the graveyard past the walls (static: no blow reaches it), with colliders where the hero can walk
  {
    for (let k = 0; k < 46; k++) {
      const a = sr() * Math.PI * 2, rr = range(sr, FOUNDRY.staticR + 0.5, FOUNDRY.staticR + 9);
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      if (z > 24 && Math.abs(x) < 8) continue; // (the yard by the bonfire stays open)
      sceneryGeos.push(...buildHeadstone(sr, x, z, a + Math.PI + range(sr, -0.3, 0.3)));
      colliders.add(x, z, 0.35, 'stone');
    }
    for (const [x, z, yaw, s] of [[-32, -10, 0.6, 1], [33, 6, -1.1, 0.9], [-34, 14, 2.2, 1.1], [31, -19, 0.3, 1], [-30, -25, -0.9, 0.85], [34, 22, 1.4, 1]]) {
      sceneryGeos.push(...buildMausoleum(sr, x, z, yaw, s));
      colliders.add(x, z, 2.3 * s, 'stone');
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + sr() * 0.3, rr = range(sr, FOUNDRY.staticR + 2, FOUNDRY.staticR + 8);
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      if (z > 24 && Math.abs(x) < 8) continue;
      const m = range(sr, 0.8, 1.6);
      sceneryGeos.push(...buildNaveMound(sr, x, z, m));
      colliders.add(x, z, m * 0.9, 'stone');
    }
    // the apse's outer wall behind the reredos, broken in places
    for (let k = 0; k < 5; k++) {
      const x = -12 + k * 6, z = -35.5;
      if (k === 3) continue;
      sceneryGeos.push(...buildNaveWall(sr, x, z, Math.PI, 5.6, range(sr, 6, 9), k === 1).geos);
      for (const dx of [-2, 0, 2]) colliders.add(x + dx, z, 1.25, 'stone');
    }
  }

  return {
    furnace,
    windows,
    flames: { chancel: steps.flames, altar: rer.flames, stands: standFlames },
    // (the moon through the glass: low lights, they take only the slots the fight leaves free)
    lights: [
      { x: 14.6, y: 2.2, z: 2.6, color: [0.3, 0.42, 1], intensity: 0.7, radius: 6.5 },
      { x: -14.6, y: 2.2, z: 8.2, color: [1, 0.25, 0.22], intensity: 0.6, radius: 6.5 },
      { x: -14.6, y: 2.2, z: 2.6, color: [0.9, 0.7, 0.2], intensity: 0.55, radius: 6 },
      { x: 14.6, y: 2.2, z: 8.2, color: [0.45, 0.3, 0.9], intensity: 0.6, radius: 6 },
    ],
  };
}

/** The nave's light by his phase [P1 the moon through the glass, P2 colder, P3 red, P4 the nave burning]; the
 *  foundry's fields ('furnace': the altar's glow, 'pour': the chancel's candles). */
export const NAVE_LIGHT = Object.freeze([
  { moon: [0.5, 0.57, 0.82], dir: [-0.4, 0.8, 0.45], ambient: [0.05, 0.056, 0.078], fogColor: [0.012, 0.014, 0.026], fogNear: 30, fogFar: 66, furnace: 1.2, pour: 0.9, alarm: 0, lamps: 0 },
  { moon: [0.42, 0.48, 0.76], dir: [-0.5, 0.75, 0.4], ambient: [0.04, 0.046, 0.072], fogColor: [0.01, 0.012, 0.024], fogNear: 30, fogFar: 62, furnace: 0.95, pour: 0.8, alarm: 0, lamps: 0 },
  { moon: [0.9, 0.2, 0.24], dir: [-0.25, 0.8, 0.5], ambient: [0.09, 0.03, 0.04], fogColor: [0.032, 0.006, 0.01], fogNear: 28, fogFar: 58, furnace: 1.1, pour: 1.0, alarm: 1, lamps: 0 },
  { moon: [1.2, 0.6, 0.32], dir: [0.2, 0.75, 0.6], ambient: [0.12, 0.066, 0.042], fogColor: [0.045, 0.017, 0.007], fogNear: 26, fogFar: 56, furnace: 2.0, pour: 1.3, alarm: 0.45, lamps: 0 },
]);
