import { range } from '../core/rng.js';
import { mul, buildRubble } from './forest.js';
import { LetterBatch } from './life/letterBatch.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import {
  CT_COL, CT_LIT, buildHouseFront, buildShopWindow, buildHouseBody, buildFarRow, buildLantern, LANTERN_FLAMES, buildOilCart,
  buildCartWreck, buildStall, buildGasLamp, LAMP_FLAMES, buildBarrels, buildFountain, buildScaffold, buildScaffoldTop,
  buildScaffoldDeck, buildCampanile, buildPortal, buildWestTower, buildFrontSteps, buildCable, cityTone, buildMasonryHeap,
} from './cityProps.js';
import { buildPillar, buildVaultHead } from './naveProps.js';

// THE CATHEDRAL SQUARE (`?level=foundry&fsStage=city`, ADR-saint-city): the False Saint's fight in the square before
// the cathedral where he serves, in the middle of an old town at night. The evening mass has just let out: candles
// on the steps, lit windows, a market, feast lanterns strung over the square; the townsfolk run as he rises. It
// stands on the Last Foundry's systems, as the Nave of Glass does (world/lastFoundry.js calls `dressCity` in place of
// the foundry's dressing): the same floor of 400 breakable stones (cobbles here), the same hazards and the same
// roles his terrain moves look for, each in the city's own body. THE ROLES KEEP THE FOUNDRY'S KINDS (ADR-321):
//   'ladle'      a feast lantern of lamp oil hung on a cable over the square (Crucible shoots its chain)
//   'tank'       a handcart of lamp-oil barrels (Offertory kicks it; broken, it burns and bursts)
//   'column'     a scaffold tower against a house or the cathedral, holding 'gantry': its top deck and hoist
//                (Prostration cuts its foot and it comes down across the square); `?fsCity=c`: the arcade's pillars
//   'press'      the bell tower's shaft, holding 'pressHead': its belfry and spire (Dies Irae: each shot tolls the bell,
//                the shock runs out; brought down, the belfry falls ACROSS the square: `fallTo`)
//   'catwalk'    the scaffold's planking across the cathedral's front · 'furnace' the cathedral's portal (hp Infinity)
//   'wall'       a house's FRONT, holding 'window': its shop window. Broken, the front FALLS INTO THE SQUARE
//                (`fallTo`, the world's topple: red-cued on the hero when he brought it down, on him when the hero did)
//   'house'      the house behind its front (its rooms show once the front is down; hp Infinity: it chips)
// and Relic's throwables: 'stall' (market stalls: wood, they burn), 'lamppost' (gas lamps), 'barrel'.
// THE CITY'S OWN DANGERS (this file's `update`, run by the foundry's ambience): THE GAS MAINS under the square: two
// lines of iron covers in the cobbles; a cell on a line whose stone breaks (a blast, a missile, a thrown plate)
// ruptures, and fire runs along the main both ways as the foundry's pools (cued red, they burn whoever stands in them:
// him too); THE CROWD: townsfolk in tiny faint letters (LetterBatch, STYLE.md "The living world") stand about the
// square until the fight starts, then run for their doors and the streets.
// Left whole on purpose: the bonfire, the cathedral's steps (the foundry's pour: nobody walks them), the west towers
// (hp Infinity: they chip), the streets past FOUNDRY.staticR (static scenery). No Math.random: the set's streams.

/** The block-out's layout option (`?fsCity=a|b|c`: a the closed square, b market day, c the arcades). */
export const cityLayoutOf = () => {
  const o = lookOf('fsCity', 'a', 'a');
  return o === 'b' || o === 'c' ? o : 'a';
};

const W = Math.PI / 2;
/** The square's layout (the floor is the foundry's: |x|, |z| <= 15; he kneels at (0, -11) before the steps). */
export const CITY = Object.freeze({
  // the house fronts: [x, z, yaw, w, h, style, tint]; west row facing +x, east row facing -x (the lane at z -9)
  fronts: Object.freeze([
    [-16.6, -12.0, W, 5.6, 9.6, 'timber', 0], [-16.6, -6.2, W, 5.6, 10.4, 'plaster', 1], [-16.6, -0.4, W, 5.6, 9.0, 'stone', 0],
    [-16.6, 5.4, W, 5.6, 10.0, 'timber', 2], [-16.6, 11.2, W, 5.6, 8.8, 'plaster', 0],
    [16.6, -14.4, -W, 4.4, 9.2, 'plaster', 2], [16.6, -3.4, -W, 5.6, 10.2, 'timber', 1], [16.6, 2.4, -W, 5.6, 9.0, 'plaster', 0],
    [16.6, 8.2, -W, 5.6, 9.8, 'stone', 0], [16.6, 14.0, -W, 5.6, 8.8, 'timber', 2],
  ].map(Object.freeze)),
  bell: Object.freeze({ x: 20.5, z: -9, w: 4.2, headY: 12, headH: 10, fall: Object.freeze([-1, 0]) }),
  portal: Object.freeze({ x: 0, z: -26.4, w: 14 }),
  towers: Object.freeze([[-10.8, -29.6], [10.8, -29.6]]),
  lanterns: Object.freeze([[-6, -5.6], [6, -5.6], [-6, 6.4], [6, 6.4]].map(([x, z]) => Object.freeze({ x, z, h: 3.3, top: 11.2 }))),
  carts: Object.freeze([[9.3, -11.8, 0.4], [-9.3, -11.8, -0.4], [9.8, 12.8, 2.6], [-9.8, 12.8, -2.6], [14.2, -9.4, W]]),
  scaffolds: Object.freeze([[-13.4, -8.0, W], [-13.4, 3.8, W], [13.4, -0.4, -W], [13.4, 11.2, -W], [-8.4, -15.6, 0], [8.4, -15.6, 0]]),
  stalls: Object.freeze([[-11.6, 8.4, 2.2], [-4.8, 12.0, 3.0], [4.8, 12.0, -3.0], [11.6, 8.4, -2.2], [-12.4, -2.8, W], [12.2, 5.2, -W]]),
  market: Object.freeze([[-8.5, -6.4, 0.2], [-3.2, -6.0, 0], [3.2, -6.0, 0], [8.5, -6.4, -0.2], [-8.8, 0.6, 0.1], [8.8, 0.6, -0.1], [-8.8, 6.8, 0.3], [8.8, 6.8, -0.3]]),
  lamps: Object.freeze([[-9.4, -14.8], [9.4, -14.8], [-14.3, 8.4], [14.3, 5.3], [-2.8, 14.4], [2.8, 14.4]]),
  barrels: Object.freeze([[-13.8, 13.6, 0.3], [13.9, 12.6, -0.6], [-6.6, -13.6, 1.1], [6.2, -13.4, 0.2]]),
  fountain: Object.freeze({ x: 0, z: 3.6, r: 1.75 }),
  arcade: Object.freeze({ x: 13.6, z: Object.freeze([-9, -3, 3, 9]), h: 6, span: 6 }),
  // the gas mains: a row of floor cells (j: z index) and a column (i: x index), cells 1.5 m (the foundry's grid)
  gas: Object.freeze({ row: 11, col: 5, cover: 3 }),
  // the crowd: where they stand after mass; where they run (their doors, the lane, the streets)
  crowd: 34,
  exits: Object.freeze([[0, 31], [24.5, -9], [-15.2, -17.5], [15.6, -17.8], [-16.2, 17.5], [16.4, 18.6]]),
});

/** A floor stone's tone for the foundry's grid (lastFoundry.js asks): cobbles; the gas mains' cells carry covers. */
export function cityFloorTone(i, j, x, z) {
  const G = CITY.gas;
  const onMain = j === G.row || i === G.col;
  return cityTone(i, j, x, z, onMain && (i + j) % G.cover === 0 ? 'gas' : 'cobble');
}

/**
 * Dress the casting floor as the cathedral square. ctx: lastFoundry.js's (piece, breakables, colliders, ladles,
 * tanks, beacons, press, vents, stoneGeos, sceneryGeos, pr, br, sr, T, FOUNDRY). Returns what the ambience needs:
 * { furnace, windows, flames: { chancel, altar, stands }, lights, glass, update(dt, g, F), reset(), setVisible(on) }.
 */
export function dressCity(ctx) {
  const { piece, breakables, colliders, ladles, tanks, beacons, press, vents, stoneGeos, sceneryGeos, pr, br, sr, T, FOUNDRY } = ctx;
  const N = CITY, layout = cityLayoutOf();
  const standFlames = [], windows = [], doors = [];

  // ---- the houses round the square: each a FRONT (falls into the square) holding its shop window, and the house
  // behind it (its rooms, its roof)
  N.fronts.forEach(([x, z, yaw, w, h, style, tint], k) => {
    const f = buildHouseFront(pr, x, z, yaw, { w, h, style, tint });
    const inX = Math.sin(yaw), inZ = Math.cos(yaw); // (its face: into the square)
    const along = (d) => [x + Math.cos(yaw) * d, z - Math.sin(yaw) * d];
    const cs = [-w / 4, w / 4].map((d) => colliders.add(...along(d), w / 4 + 0.2, 'stone'));
    let win = null;
    if (f.window) {
      const L = buildShopWindow(pr, x, z, yaw, f.window, k);
      const [wx, wz] = along(f.window.x);
      win = { kind: 'window', mat: 'stone', look: 'prop', x: wx, z: wz, r: f.window.w / 2, y0: f.window.y0, h: f.window.h, geos: L.geos, colliders: [], hp: 0.3, weight: 0.3, topples: false, cover: false, lift: 0, wreck: false, broken: null };
      windows.push({ def: win, x: wx + inX * 0.2, z: wz + inZ * 0.2, y: f.window.y0 + f.window.h * 0.5, hue: k, yaw });
    }
    piece('wall', x, z, w / 2, f.geos, { cs, mat: 'stone', hp: 3.6, weight: 2.2, topples: true, fallTo: [inX, inZ], fallT: 1.5, cover: true, wreck: true, holds: win ?? undefined, broken: { geos: f.ruin, r: 0 } });
    if (win) breakables.push(win);
    // the house behind (static colliders: its walls hold the hero out once the front is down)
    const d = 6.6, body = buildHouseBody(pr, x, z, yaw, { w, d, h, roof: k % 3 === 1 ? 'tile' : 'slate' });
    const bx0 = x - inX * (d / 2 + 0.3), bz0 = z - inZ * (d / 2 + 0.3);
    const bcs = [-w / 4, w / 4].map((dd) => colliders.add(bx0 + Math.cos(yaw) * dd, bz0 - Math.sin(yaw) * dd, Math.min(w / 4 + 0.6, d / 2), 'stone'));
    // (it chips, it never breaks (hp Infinity, as the cathedral's front): cut to bricks, its walls, floors and roof were
    // 12.9k triangles a house, 128k for the ten; whole they are 317 each. Its front is what falls)
    piece('house', bx0, bz0, Math.max(w, d) / 2, body.geos, { cs: bcs, mat: 'stone', hp: Infinity, weight: 2.4, topples: false, cover: true, wreck: false, broken: null });
    // its door: where its folk run to (just inside the front's doorway)
    const [dx, dz] = along(w / 2 - 1.05);
    doors.push([dx + inX * 0.6, dz + inZ * 0.6]);
  });

  // ---- the bell tower in the lane (Dies Irae's press: the shaft holds the belfry; the belfry falls across the square)
  {
    const B = N.bell;
    const c = buildCampanile(pr, B.x, B.z, -W, { w: B.w, headY: B.headY, headH: B.headH });
    const head = { kind: 'pressHead', mat: 'stone', look: 'prop', x: B.x, z: B.z, r: B.w / 2 + 0.2, y0: B.headY, h: B.headH + 1.2, geos: c.head, colliders: [], hp: 4.5, weight: 3, topples: true, fallTo: B.fall, cover: true, lift: 0, fallOff: 1.2, fallT: 1.8, blocks: 4, wreck: true };
    const cs = [colliders.add(B.x, B.z, B.w * 0.62, 'stone')];
    const base = piece('press', B.x, B.z, B.w / 2 + 0.3, c.base, { cs, mat: 'stone', hp: 7, weight: 3, topples: true, fallTo: B.fall, fallT: 1.9, cover: true, holds: head, wreck: true, broken: { geos: c.ruin, r: B.w / 2 } });
    breakables.push(head);
    press.push({ x: B.x, y: 1.9, z: B.z, def: base, head });
  }

  // ---- the feast lanterns on their cables (Crucible's ladles: full of lamp oil)
  for (const z of [...new Set(N.lanterns.map((L) => L.z))]) sceneryGeos.push(...buildCable(-16.4, 16.4, z, N.lanterns[0].top + 0.3));
  for (const L of N.lanterns) {
    const c = buildLantern(pr, L.x, L.z, L.h, L.top);
    // (raised: its body starts at its finial's foot, so a blow along the floor passes under it: ADR-321)
    const y0 = L.h - 1.25;
    const def = { kind: 'ladle', mat: 'metal', look: 'prop', x: L.x, z: L.z, r: 0.8, y0, h: L.top + 0.1 - y0, geos: c.geos, colliders: [], hp: T.ladle, weight: 1.0, topples: false, cover: false, lift: 0, wreck: false, broken: { geos: c.stub, r: 0 } };
    breakables.push(def);
    ladles.push({ x: L.x, z: L.z, h: L.h, def, piece: undefined, full: true, jib: null, post: null, skip: false, pourT: 0, pourAcc: 0, flames: LANTERN_FLAMES });
  }

  // ---- the oil carts (Offertory's tanks: broken, they burn and burst)
  for (const [x, z, yaw] of N.carts) {
    tanks.push(piece('tank', x, z, 0.85, buildOilCart(pr, x, z, yaw), { cr: 0.75, mat: 'wood', hp: T.tankHp, weight: 1, topples: false, cover: true, lift: 1, broken: { geos: buildCartWreck(br, x, z, yaw), r: 0 }, wreck: false }));
  }

  // ---- the scaffolds (Prostration's columns: each holds its top deck), or the arcades' pillars (`?fsCity=c`)
  const scaffold = (x, z, yaw, h = 9) => {
    const head = { kind: 'gantry', mat: 'wood', look: 'prop', x, z, r: 1.3, y0: h, h: 1.9, geos: buildScaffoldTop(pr, x, z, yaw, h), colliders: [], hp: 1.6, weight: 1.2, topples: true, cover: false, lift: 0, fallOff: 0.4, fallT: 1.1, wreck: true };
    piece('column', x, z, 0.95, buildScaffold(pr, x, z, yaw, h), { cr: 0.75, ctag: 'trunk', mat: 'wood', hp: 2.4, weight: 1.6, topples: true, cover: false, holds: head, fallT: 1.2, wreck: true, broken: { geos: buildScaffold(br, x, z, yaw, h, { stub: range(br, 0.6, 1.4) }), r: 0 } });
    breakables.push(head);
    beacons.push({ x, z, y: h + 1.2, def: head });
  };
  if (layout === 'c') {
    const A = N.arcade;
    for (const side of [-1, 1]) for (const z of A.z) {
      const x = side * A.x;
      const head = { kind: 'gantry', mat: 'stone', look: 'prop', x, z, r: A.span / 2, y0: A.h, h: 3.4, geos: buildVaultHead(pr, x, z, A.h, A.span, -side), colliders: [], hp: 2.2, weight: 1.8, topples: true, cover: false, lift: 0, fallOff: 0.6, fallT: 1.2, wreck: true };
      piece('column', x, z, 0.62, buildPillar(pr, x, z, A.h), { cr: 0.55, ctag: 'trunk', mat: 'stone', hp: 3.2, weight: 2, topples: true, cover: true, holds: head, fallT: 1.3, broken: { geos: buildPillar(br, x, z, A.h, { stub: range(br, 1.0, 1.8) }), r: 0.5 } });
      breakables.push(head);
      beacons.push({ x, z, y: A.h + 1.05, def: head });
    }
    for (const [x, z, yaw] of N.scaffolds.slice(4)) scaffold(x, z, yaw);
  } else for (const [x, z, yaw] of N.scaffolds) scaffold(x, z, yaw);

  // ---- the market (Relic's stalls: wood and cloth, they burn), the gas lamps, the barrels, the fountain
  const stalls = layout === 'b' ? [...N.stalls, ...N.market] : N.stalls;
  stalls.forEach(([x, z, yaw], k) => {
    piece('stall', x, z, 1.15, buildStall(pr, x, z, yaw, k), { cr: 0.7, ctag: 'trunk', mat: 'wood', hp: 0.9, weight: 0.8, topples: true, cover: true, fallT: 0.7, lift: 1, wreck: true, broken: { geos: buildRubble(br, x, z, 0.6, { col: CT_COL.woodDark, h: 0.18 }), r: 0 } });
  });
  for (const [x, z] of N.lamps) {
    const def = piece('lamppost', x, z, 0.3, buildGasLamp(pr, x, z), { cr: 0.22, ctag: 'trunk', mat: 'metal', hp: 0.7, weight: 0.5, topples: true, cover: false, fallT: 0.6, lift: 1, stub: false, wreck: false });
    for (const f of LAMP_FLAMES) standFlames.push({ x: x + f[0], y: f[1], z: z + f[2], def });
  }
  for (const [x, z, yaw] of N.barrels) {
    piece('barrel', x, z, 0.55, buildBarrels(pr, x, z, yaw), { cr: 0.45, mat: 'wood', hp: 0.6, weight: 0.5, topples: false, cover: true, lift: 1, wreck: false, broken: { geos: buildRubble(br, x, z, 0.4, { col: CT_COL.woodDark, h: 0.12 }), r: 0 } });
  }
  if (layout !== 'b') {
    const Fn = N.fountain;
    piece('fountain', Fn.x, Fn.z, Fn.r, buildFountain(pr, Fn.x, Fn.z), { cr: Fn.r * 0.95, mat: 'stone', hp: 4, weight: 2, topples: false, cover: true, wreck: false, broken: { geos: buildRubble(br, Fn.x, Fn.z, Fn.r * 0.8, { col: mul(CT_COL.stone, 0.85), h: 0.45 }), r: Fn.r * 0.7 } });
  }

  // ---- the cathedral: its steps and their candles (left whole: the foundry's pour), the landing, the scaffold's
  // planking across its front (the catwalk), the portal (the furnace's role: it chips, never breaks), its two towers
  const P = FOUNDRY.pour;
  const steps = buildFrontSteps(pr, P.x0, P.x1, P.z0, P.z1);
  stoneGeos.push(...steps.geos);
  {
    const cz = P.z0 - 1.6, w = (P.x1 - P.x0) / 4;
    for (let k = 0; k < 4; k++) {
      const x = P.x0 + (k + 0.5) * w;
      piece('catwalk', x, cz, w / 2, buildScaffoldDeck(pr, x, cz, w - 0.2, 3.8), { cr: 0, mat: 'wood', hp: T.catwalk, weight: 1.2, topples: false, cover: false, wreck: true });
    }
    for (let k = 1; k < 4; k++) colliders.add(P.x0 + k * w, P.z0 - 0.75, 0.9, 'trunk');
  }
  const Po = N.portal, furnace = { x: Po.x, z: Po.z - 0.6, r: 5 };
  const por = buildPortal(pr, Po.x, Po.z, { w: Po.w });
  breakables.push({ kind: 'furnace', mat: 'stone', look: 'prop', x: furnace.x, z: furnace.z, r: furnace.r * 1.3, h: 30, geos: por.geos, colliders: [colliders.add(furnace.x, furnace.z - 0.6, furnace.r * 1.08, 'stone')], hp: Infinity, topples: false, cover: true, lift: 0, wreck: false, broken: null });
  for (const [x, z] of N.towers) {
    breakables.push({ kind: 'spire', mat: 'stone', look: 'prop', x, z, r: 4, h: 46, geos: buildWestTower(pr, x, z), colliders: [colliders.add(x, z, 4.2, 'stone')], hp: Infinity, topples: false, cover: true, lift: 0, wreck: false, broken: null });
  }
  colliders.add(0, P.z0 - 2.6, 1.0, 'stone');
  // (incense from the open door; the steps' candles smoke)
  vents.push({ x: 0.6, y: 3.6, z: Po.z + 1.0, k: 0.5, def: null, smoke: true });

  // ---- the streets past the square (static: no blow reaches them), the nave's roof behind the front, rubble heaps
  {
    for (const [x, z, yaw, n] of [[-30.5, -8, W, 5], [-30.5, 16, W, 3], [30.5, -18, -W, 3], [30.5, 6, -W, 5], [-13.5, 33.5, Math.PI, 3], [13.5, 33.5, Math.PI, 3], [-22, -24, 0, 2], [22, -26, 0, 2]]) {
      sceneryGeos.push(...buildFarRow(sr, x, z, yaw, n));
      for (let k = 0; k < n; k++) {
        const d = (k - (n - 1) / 2) * 5.4;
        colliders.add(x + Math.cos(yaw) * d - Math.sin(yaw) * 3, z - Math.sin(yaw) * d - Math.cos(yaw) * 3, 3, 'stone');
      }
    }
    // the low walls of the street to the bonfire, the yard round it kept open
    for (const s of [-1, 1]) for (let z = 18; z < 30; z += 4) colliders.add(s * 7.2, z, 0.9, 'stone');
  }
  for (const [x, z, rr] of layout === 'b' ? [] : [[-14.2, 15.0, 0.9], [14.6, -16.4, 1.0]]) {
    piece('heap', x, z, rr, buildMasonryHeap(pr, x, z, rr), { cr: rr * 0.7, mat: 'stone', hp: 1.6, weight: 1.2, topples: false, cover: false, wreck: false, broken: { geos: buildRubble(br, x, z, rr * 0.6, { col: mul(CT_COL.stone, 0.8), h: 0.25 }), r: 0 } });
  }

  // ---- the gas mains: their cells (the floor's grid), and the fire that runs along one that ruptures
  const H = FOUNDRY.half, Cc = FOUNDRY.cell, n = Math.round((2 * H) / Cc), G = N.gas;
  const cells = [];
  for (let k = 0; k < n; k++) {
    cells.push({ i: k, j: G.row, x: -H + (k + 0.5) * Cc, z: -H + (G.row + 0.5) * Cc, ax: 1, az: 0, piece: undefined, burst: false });
    if (k !== G.row) cells.push({ i: G.col, j: k, x: -H + (G.col + 0.5) * Cc, z: -H + (k + 0.5) * Cc, ax: 0, az: 1, piece: undefined, burst: false });
  }
  const gas = createGas(cells, N, doors);
  return {
    furnace,
    windows,
    glass: CT_LIT,
    flames: { chancel: steps.flames, altar: por.flames, stands: standFlames },
    // (the gas lamps' warm light, low: they take only the slots the fight leaves free)
    lights: N.lamps.slice(0, 4).map(([x, z]) => ({ x, y: 3.9, z, color: [1, 0.72, 0.4], intensity: 0.75, radius: 7 })),
    layout,
    gas: cells,
    crowd: gas.crowd,
    update: gas.update,
    reset: gas.reset,
    setVisible: gas.setVisible,
  };
}

/** What the city's tuning is (content is data): the gas mains' fire, the crowd. */
export const CITY_TUNING = Object.freeze({
  // a rupture: fire runs `run` cells each way along the main, a cell every `step` s; each a pool (FOUNDRY.molten.add:
  // cued red, it burns whoever stands in it) `r` m, `life` s; the jet at the rupture `jet` s; at most `live` at once
  gas: Object.freeze({ run: 1, step: 0.32, r: 1.15, life: 7, jet: 2.4, live: 2 }),
  // the crowd: a person is a few tiny letters; they run at `speed` m/s (and jitter), gone at their exit
  crowd: Object.freeze({ speed: [3.4, 5.2], alpha: 0.85, tone: Object.freeze([0.62, 0.56, 0.48]), lit: Object.freeze([0.95, 0.68, 0.38]), delay: Object.freeze([0, 1.6]) }),
});

const blob = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0.3, size: 0.6, sizeEnd: 1, heat: 0.8, heatEnd: 0, drag: 0, gravity: 0, kind: 'fire' };
const PERSON = ['o', 'A', '|', '^'];

/** The gas mains' ruptures and the crowd: the set's own update (the foundry's ambience runs it each frame). */
function createGas(cells, N, doors) {
  const K = CITY_TUNING.gas, Q = CITY_TUNING.crowd;
  let seed = 0x3c6ef372;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const runs = Array.from({ length: K.live * 2 }, () => ({ alive: false, x: 0, z: 0, ax: 0, az: 0, k: 0, t: 0, jet: 0, sides: 0 }));
  let map = null;
  // the crowd: fixed records; each stands somewhere about the square, then runs to its exit
  const people = [];
  for (let k = 0; k < N.crowd; k++) {
    const nearSteps = k < 14;
    const x = nearSteps ? range(rnd, -10, 10) : range(rnd, -13, 13), z = nearSteps ? range(rnd, -16, -12.5) : range(rnd, -9, 13);
    const ex = [...doors, ...N.exits].reduce((b, e) => (Math.hypot(e[0] - x, e[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? e : b), N.exits[0]);
    people.push({ x0: x, z0: z, x, z, ex: ex[0], ez: ex[1], sp: range(rnd, Q.speed[0], Q.speed[1]), wait: range(rnd, Q.delay[0], Q.delay[1]), ph: rnd() * 6.28, gone: false, lit: rnd() < 0.35 });
  }
  let fled = false, batch = null, cols = null, t = 0;
  const build = (g) => {
    if (batch || !g?.pipeline?.registerParticles || !g?.U) return;
    const mr = Math.random;
    let qs = 0x1f83d9ab;
    const quiet = () => (qs = (Math.imul(qs, 1664525) + 1013904223) >>> 0) / 4294967296;
    Math.random = quiet;
    try {
      batch = new LetterBatch(g, N.crowd * 5, "oA|^/\\'", { additive: false, spawned: 0, rand: quiet });
    } catch (err) {
      console.error('[city] the crowd', err);
      batch = null;
    } finally {
      Math.random = mr;
    }
    if (!batch) return;
    cols = { o: batch.col('o'), A: batch.col('A'), '|': batch.col('|'), '^': batch.col('^'), '/': batch.col('/'), '\\': batch.col('\\') };
    g.pipeline.registerParticles(batch);
  };
  const c = [0, 0, 0];
  const crowd = (dt, g) => {
    build(g);
    if (!batch) return;
    // they flee once the fight is on (and stay gone: the square is empty after)
    if (!fled && g.state === 'boss') fled = true;
    batch.begin();
    const dim = Q.alpha;
    for (const p of people) {
      if (p.gone) continue;
      let run = 0;
      if (fled) {
        if ((p.wait -= dt) <= 0) {
          const dx = p.ex - p.x, dz = p.ez - p.z, l = Math.hypot(dx, dz);
          if (l < 0.4) {
            p.gone = true;
            continue;
          }
          const s = Math.min(l, p.sp * dt);
          p.x += (dx / l) * s;
          p.z += (dz / l) * s;
          run = 1;
        }
      }
      p.ph += dt * (run ? 11 : 1.2);
      const tone = p.lit ? Q.lit : Q.tone;
      const bob = run ? Math.abs(Math.sin(p.ph)) * 0.06 : 0;
      for (let i = 0; i < 4; i++) {
        let ch = PERSON[i];
        if (i === 3 && run) ch = Math.sin(p.ph) > 0 ? '/' : '\\';
        const y = [1.55, 1.15, 0.75, 0.32][i] + bob;
        const k = i === 0 ? 1.15 : 1;
        c[0] = tone[0] * k;
        c[1] = tone[1] * k;
        c[2] = tone[2] * k;
        batch.put(p.x, y, p.z, 1, cols[ch], 0, c, dim);
      }
    }
    batch.end();
  };
  const pieceOf = (g, cell) => {
    if (cell.piece !== undefined) return cell.piece;
    const D = g?.world?.destructibles;
    if (!D?.list) return null;
    if (!map) {
      map = new Map();
      for (const b of D.list) if (b.floor) map.set(`${Math.round(b.x * 10)},${Math.round(b.z * 10)}`, b);
    }
    cell.piece = map.get(`${Math.round(cell.x * 10)},${Math.round(cell.z * 10)}`) ?? null;
    return cell.piece;
  };
  return {
    crowd: people,
    update(dt, g, F) {
      t += dt;
      try {
        crowd(dt, g);
      } catch (err) {
        console.error('[city] the crowd', err);
      }
      // the mains: a cell whose stone is gone ruptures (once); fire runs along the main both ways
      let live = 0;
      for (const r of runs) if (r.alive) live++;
      for (const cell of cells) {
        if (cell.burst) continue;
        const b = pieceOf(g, cell);
        if (!b || b.state === 0) continue;
        cell.burst = true;
        if (live >= K.live) continue;
        const r = runs.find((q) => !q.alive);
        if (!r) continue;
        live++;
        Object.assign(r, { alive: true, x: cell.x, z: cell.z, ax: cell.ax, az: cell.az, k: 0, t: K.step, jet: K.jet });
        F?.molten?.add?.(cell.x, cell.z, { r: K.r, life: K.life, why: 'world' });
      }
      const Fi = g.fx?.fire, q = g.world?.destructibles?.q ?? 1;
      for (const r of runs) {
        if (!r.alive) continue;
        if (r.jet > 0) {
          r.jet -= dt;
          // the jet: a roaring column of fire out of the broken main
          if (Fi) for (let i = 0; i < Math.max(1, Math.round(3 * q)); i++) {
            blob.x = r.x + (rnd() - 0.5) * 0.5;
            blob.y = 0.3 + rnd() * 0.4;
            blob.z = r.z + (rnd() - 0.5) * 0.5;
            blob.vx = (rnd() - 0.5) * 0.6;
            blob.vz = (rnd() - 0.5) * 0.6;
            blob.vy = 5 + rnd() * 4;
            blob.life = 0.35 + rnd() * 0.25;
            blob.size = 0.7 + rnd() * 0.5;
            blob.sizeEnd = 1.4;
            blob.heat = 1.4 + rnd() * 0.5;
            blob.heatEnd = 0;
            Fi.spawn(blob);
          }
        }
        if ((r.t -= dt) <= 0 && r.k < K.run) {
          r.k++;
          r.t = K.step;
          for (const s of [-1, 1]) {
            const x = r.x + r.ax * s * r.k * 1.5, z = r.z + r.az * s * r.k * 1.5;
            if (Math.abs(x) < 15 && Math.abs(z) < 15) F?.molten?.add?.(x, z, { r: K.r, life: K.life - r.k * 0.6, why: 'world' });
          }
        }
        if (r.jet <= 0 && r.k >= K.run) r.alive = false;
      }
    },
    reset() {
      for (const cell of cells) {
        cell.burst = false;
        cell.piece = undefined;
      }
      for (const r of runs) r.alive = false;
      map = null;
    },
    setVisible(on) {
      if (batch?.mesh) batch.mesh.visible = !!on;
    },
  };
}

/** The square's light by his phase [P1 a warm night of lit windows and gas lamps, P2 colder (the lamps gutter), P3
 *  red (the fires), P4 the district burning]; the foundry's fields ('furnace': the portal's glow, 'pour': the steps'
 *  candles). */
export const CITY_LIGHT = Object.freeze([
  { moon: [0.46, 0.5, 0.7], dir: [-0.35, 0.8, 0.5], ambient: [0.062, 0.058, 0.07], fogColor: [0.016, 0.016, 0.026], fogNear: 32, fogFar: 70, furnace: 1.3, pour: 0.7, alarm: 0, lamps: 0 },
  { moon: [0.38, 0.44, 0.7], dir: [-0.45, 0.75, 0.45], ambient: [0.046, 0.05, 0.07], fogColor: [0.012, 0.013, 0.024], fogNear: 30, fogFar: 64, furnace: 1.0, pour: 0.6, alarm: 0, lamps: 0 },
  { moon: [0.9, 0.24, 0.2], dir: [-0.25, 0.8, 0.5], ambient: [0.09, 0.034, 0.036], fogColor: [0.034, 0.008, 0.01], fogNear: 28, fogFar: 60, furnace: 1.1, pour: 1.0, alarm: 0.8, lamps: 0 },
  { moon: [1.25, 0.62, 0.3], dir: [0.2, 0.75, 0.6], ambient: [0.13, 0.07, 0.042], fogColor: [0.05, 0.02, 0.008], fogNear: 26, fogFar: 56, furnace: 2.0, pour: 1.3, alarm: 0.4, lamps: 0 },
]);
