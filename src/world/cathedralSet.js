import { range } from '../core/rng.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import {
  NV_COL, buildPew, buildPillar, buildVaultHead, buildNaveWall, buildChandelier, CHANDELIER_FLAMES, buildOilUrn,
  buildUrnWreck, buildOrgan, buildStatue, buildCandleStand, STAND_FLAMES, buildChancelSteps, buildRoodLoft, buildReredos,
} from './naveProps.js';
import { buildRubble } from './forest.js';
import { buildGlassWindow, buildAisleVault, buildVault, buildPierShaft, buildUpperWall } from './cathedralProps.js';
import { buildHouseFront, buildHouseBody, buildFarRow, buildGasLamp, buildFountain, buildStall, buildCampanile, buildTree, buildPaving, buildSkyDome } from './townProps.js';
import { glassFigure } from './glassArt.js';
import { createGlassLight } from './glassLight.js';

// THE CATHEDRAL (`?level=foundry&fsStage=cathedral`, ADR-saint-cathedral): the False Saint's fight INSIDE a great
// cathedral in the late afternoon. The owner (2026-11-30): "inside a big cathedral church with huge beautiful stained
// glasses with random religion art figure and columns"; a vault cut away over the fight (the camera looks down from
// high above), the low sun through the glass, saints and angels in it. The camera sees the floor far more than the
// walls, so the glass is shown where it looks: the sun behind the west wall's six great windows lays their figures
// across the floor in colour (world/glassLight.js; the shared lighting's `glassAt`), and a window he breaks goes dark
// there. It stands on the Last Foundry's systems as the Nave of Glass does (world/lastFoundry.js calls
// `dressCathedral`), with the nave's roles under the foundry's kinds (naveSet.js's header): 'ladle' a chandelier,
// 'tank' an oil urn, 'column' a pier holding its arches ('gantry'), 'press' the organ holding its pipes, 'catwalk' the
// rood loft, 'furnace' the reredos, 'wall' a bay holding its great 'window'; Relic's 'pew', 'statue', 'candles'.
// Left whole on purpose: the bonfire, the chancel steps (the foundry's pour), the vault's ribs over the aisles (they
// rise out of every blow's reach: static), the walls (they chip: their glass breaks). No Math.random: the set's streams.

/** The cathedral's layout (the floor is the foundry's: |x|, |z| <= 15; he kneels at (0, -11) before the chancel). */
export const CATHEDRAL = Object.freeze({
  pews: Object.freeze({ rows: Object.freeze([-8.4, -6.2, -4.0, -1.8, 3.0, 5.2, 7.4, 9.6, 11.8]), x: Object.freeze([4.55, 7.55]), len: 2.9 }),
  // (giant: a clustered pier's section `scale` x the nave's)
  // (`brick`: its masonry's blocks 1.5 m, not 0.8: cut to 0.8 m bricks the eight were 90k triangles)
  piers: Object.freeze({ x: 11, z: Object.freeze([-9, -3, 3, 9]), h: 16, span: 6, scale: 1.75, brick: 1.5 }),
  // the ceiling, above the highest the camera goes (CONFIG.camera.maxDistance 54 + the fit's 12 m at 58 degrees: ~56 m),
  // so no clipping is needed: the piers and walls rise to it out of the frame (the owner: "make the pillars go all
  // the way up to the ceiling")
  vault: Object.freeze({ y: 62, z0: -16.8, z1: 16.8, bay: 5.6 }),
  chandeliers: Object.freeze([[-6, -5.6], [6, -5.6], [-6, 6.4], [6, 6.4]].map(([x, z]) => Object.freeze({ x, z, h: 3.3, top: 20 }))),
  urns: Object.freeze([[9.3, -11.8], [-9.3, -11.8], [9.3, 14.0], [-9.3, 14.0], [18.4, -13.8]].map(([x, z]) => Object.freeze({ x, z }))),
  stands: Object.freeze([[13.6, -12.6], [-13.6, -12.6], [13.6, 0.1], [-13.6, 0.1]]),
  statues: Object.freeze([[14.3, -11.4], [14.3, -5.4], [14.3, 5.6], [14.3, 11.4]]),
  // the walls: six bays west (the sun's side: their glass lights the floor; broken, they open on the street); the east
  // side an open arcade of great arches onto the park (`arcade`: its piers' z); the south open on the square
  wall: Object.freeze({ x: 16.6, len: 5.6, h: 19, west: Object.freeze([-14, -8.4, -2.8, 2.8, 8.4, 14]) }),
  arcade: Object.freeze({ x: 16.9, z: Object.freeze([-16.8, -11.2, -5.6, 0, 5.6, 11.2, 16.8]), h: 12, span: 5.6 }),
  organ: Object.freeze({ x: 12.8, z: -23.6, yaw: -Math.PI * 0.8 }),
  apse: Object.freeze([[13.8, -21.6, -Math.PI / 2], [-13.8, -21.6, Math.PI / 2], [13.8, -27.2, -Math.PI / 2], [-13.8, -27.2, Math.PI / 2]]),
});

/** The floor's marks in the cathedral (`?fsMarks=`; ADR-saint-cathedral): 'glow' (the owner's pick, 2026-12-01) the
 *  stone glows where it was struck and cools to soot, 'char' soot only, 'fade' the marks as elsewhere but gone in
 *  seconds, '0' as elsewhere (dotted letters that stay till the reset: the owner, "it looks really ugly"). */
export const cathedralMarks = () => {
  const o = lookOf('fsMarks', 'glow', 'glow');
  return o === 'char' || o === 'fade' || o === '0' ? o : 'glow';
};

/**
 * Dress the casting floor as the cathedral. ctx: lastFoundry.js's. Returns what the ambience needs (naveSet's shape:
 * { furnace, windows, flames, lights }) and the windows' light: { glassLight, setup(g), update(dt, g, F, w, standing) }.
 */
export function dressCathedral(ctx) {
  const { piece, breakables, colliders, ladles, tanks, beacons, press, vents, stoneGeos, sceneryGeos, pr, br, T, FOUNDRY } = ctx;
  const N = CATHEDRAL;
  const noShadow = []; // (static scenery that casts no shadow: the vault, the arcade's arches, the upper walls)
  const pierTops = []; // ({ top, col }: a pier's shaft above its arcade, and the pier it stands on)
  const CEIL = N.vault.y;

  // ---- the pews (Relic's throwables)
  for (const z of N.pews.rows) {
    for (const side of [-1, 1]) {
      for (const px of N.pews.x) {
        const x = side * px;
        const cs = [colliders.add(x - 0.9, z, 0.42, 'trunk'), colliders.add(x + 0.9, z, 0.42, 'trunk')];
        piece('pew', x, z, N.pews.len / 2, buildPew(pr, x, z, 0, N.pews.len), { cs, mat: 'wood', hp: 1.2, weight: 0.9, topples: false, cover: false, lift: 1, wreck: true, broken: { geos: buildRubble(br, x, z, 0.6, { col: NV_COL.woodDark, h: 0.18 }), r: 0 } });
      }
    }
  }

  // ---- the arcade: tall piers holding their arches (Prostration's columns), the aisles' vault on them (static)
  {
    const P = N.piers;
    for (const side of [-1, 1]) {
      for (const z of P.z) {
        const x = side * P.x;
        const head = { kind: 'gantry', mat: 'stone', look: 'prop', x, z, r: P.span / 2, y0: P.h, h: 3.8, geos: buildVaultHead(pr, x, z, P.h, P.span, -side), colliders: [], hp: 2.2, weight: 1.8, topples: true, cover: false, lift: 0, fallOff: 0.6, fallT: 1.35, wreck: true };
        // (the pier and its arches come down together: a roll at the arches' flash must clear the pier too; 1.6 s
        // for the pier left it landing 0.3 s after a roll's i-frames, saint.mjs trProstration)
        const big = (geos) => {
          for (const g of geos) {
            g.translate(-x, 0, -z);
            g.scale(P.scale, 1, P.scale);
            g.translate(x, 0, z);
          }
          return geos;
        };
        const colDef = piece('column', x, z, 0.62 * P.scale, big(buildPillar(pr, x, z, P.h)), { cr: 0.55 * P.scale, ctag: 'trunk', mat: 'stone', hp: 4.2, weight: 2.4, topples: true, cover: true, holds: head, fallT: 1.45, brick: P.brick, broken: { geos: big(buildPillar(br, x, z, P.h, { stub: range(br, 1.0, 1.8) })), r: 0.5 * P.scale } });
        breakables.push(head);
        beacons.push({ x, z, y: P.h + 1.05, def: head });
        noShadow.push(...buildAisleVault(x, z, N.vault.y - 5, N.wall.x - P.x - 0.4, side, P.span));
        // its shaft on up to the ceiling (chips only; it goes from the frame when the pier under it is felled)
        const top = { kind: 'pierTop', mat: 'stone', look: 'prop', x, z, r: 0.7 * P.scale, y0: P.h + 0.3, h: N.vault.y - P.h - 0.3, geos: buildPierShaft(x, z, P.h + 0.3, N.vault.y, P.scale), colliders: [], hp: Infinity, topples: false, cover: false, lift: 0, wreck: false, broken: null };
        breakables.push(top);
        pierTops.push({ top, col: colDef });
      }
    }
  }

  // ---- the chandeliers (Crucible's ladles), hung from the dark of the vault
  for (const L of N.chandeliers) {
    const c = buildChandelier(pr, L.x, L.z, L.h, L.top);
    const y0 = L.h - 0.97;
    const def = { kind: 'ladle', mat: 'metal', look: 'prop', x: L.x, z: L.z, r: 1.2, y0, h: L.top + 0.1 - y0, geos: c.geos, colliders: [], hp: T.ladle, weight: 1.2, topples: false, cover: false, lift: 0, wreck: false, broken: { geos: c.stub, r: 0 } };
    breakables.push(def);
    ladles.push({ x: L.x, z: L.z, h: L.h, def, piece: undefined, full: true, jib: null, post: null, skip: false, pourT: 0, pourAcc: 0, flames: CHANDELIER_FLAMES });
  }

  // ---- the oil urns (Offertory's tanks)
  for (const { x, z } of N.urns) {
    const yaw = Math.atan2(-x, -z);
    tanks.push(piece('tank', x, z, 0.68, buildOilUrn(pr, x, z, yaw), { cr: 0.58, mat: 'metal', hp: T.tankHp, weight: 1, topples: false, cover: true, lift: 1, broken: { geos: buildUrnWreck(br, x, z, yaw), r: 0 }, wreck: false }));
  }

  // ---- the organ in the apse's east corner (Dies Irae's press)
  {
    const { x, z, yaw } = N.organ;
    const o = buildOrgan(pr, x, z, { yaw });
    const head = { kind: 'pressHead', mat: 'metal', look: 'prop', x, z, r: 2.1, y0: 2.9, h: 8.2, geos: o.head, colliders: [], hp: 4.5, weight: 3, topples: true, cover: true, lift: 0, fallOff: 1, fallT: 1.5, blocks: 3, wreck: true };
    const base = piece('press', x, z, 2.3, o.base, { cr: 2.1, mat: 'wood', hp: 6, weight: 3, topples: false, cover: true, holds: head, broken: { geos: o.ruin, r: 1.8 } });
    breakables.push(head);
    press.push({ x, y: 1.9, z, def: base, head });
  }

  // ---- saints on their plinths along the east aisle (Relic's), iron candle stands
  for (const [x, z] of N.statues) piece('statue', x, z, 0.45, buildStatue(pr, x, z, -Math.PI / 2, { tone: DAY_STONE }), { cr: 0.4, mat: 'stone', hp: 1.4, weight: 1.1, topples: true, cover: true, fallT: 0.8, lift: 1, wreck: true });
  const standFlames = [];
  for (const [x, z] of N.stands) {
    const def = piece('candles', x, z, 0.4, buildCandleStand(pr, x, z), { cr: 0.25, ctag: 'trunk', mat: 'metal', hp: 0.6, weight: 0.5, topples: true, cover: false, fallT: 0.6, lift: 1, stub: false, wreck: false });
    for (const f of STAND_FLAMES) standFlames.push({ x: x + f[0], y: f[1], z: z + f[2], def });
  }

  // ---- the walls: each bay holding its great window (a saint or an angel); the west windows' light on the floor
  const windows = [], lightWins = [];
  const bay = (x, z, yaw, k, west, h = N.wall.h) => {
    const w = buildNaveWall(pr, x, z, yaw, N.wall.len, h, false);
    const cs = [-1.45, 1.45].map((d) => colliders.add(x + Math.cos(yaw) * d, z - Math.sin(yaw) * d, 1.25, 'stone'));
    const fig = glassFigure(k);
    const L = buildGlassWindow(pr, x, z, yaw, w.window, fig);
    const win = { kind: 'window', mat: 'stone', look: 'prop', x, z, r: w.window.w / 2, y0: w.window.y0, h: w.window.hs + (w.window.w / 2) * Math.sqrt(3), geos: L.geos, colliders: [], hp: 0.45, weight: 0.4, topples: false, cover: false, lift: 0, wreck: false, broken: { geos: L.frame, r: 0 } };
    windows.push({ def: win, x, z, y: w.window.y0 + w.window.hs * 0.4, hue: k, yaw });
    // (the wall chips, it never breaks (hp Infinity, as the reredos): 19 m bays cut to bricks were 87k triangles; its
    // glass is what goes, and its light on the floor with it)
    piece('wall', x, z, 2.8, w.geos, { cs, mat: 'stone', hp: Infinity, weight: 2.2, topples: false, cover: true, wreck: false, holds: win, broken: null });
    // (its upper storey up to the ceiling: static, out of every blow's reach)
    noShadow.push(...buildUpperWall(x, z, yaw, N.wall.len, h, CEIL));
    breakables.push(win);
    if (west) lightWins.push({ z, y0: w.window.y0, w: w.window.w, hs: w.window.hs, fig, def: win });
  };
  N.wall.west.forEach((z, i) => bay(-N.wall.x, z, Math.PI / 2, i, true));
  // the east arcade: great open arches onto the park (static: they rise out of reach; their piers chip, hp Infinity)
  {
    const A = N.arcade;
    for (const z of A.z) {
      breakables.push({ kind: 'spire', mat: 'stone', look: 'prop', x: A.x, z, r: 1.1, h: A.h + 3.4, geos: buildPillar(pr, A.x, z, A.h), colliders: [colliders.add(A.x, z, 1.0, 'stone')], hp: Infinity, topples: false, cover: true, lift: 0, wreck: false, broken: null });
      noShadow.push(...buildPierShaft(A.x, z, A.h + 0.3, CEIL, 1.2));
    }
    // over the arches, the wall goes on up to the ceiling (static)
    for (let k = 0; k < A.z.length - 1; k++) noShadow.push(...buildUpperWall(A.x + 0.2, (A.z[k] + A.z[k + 1]) / 2, -Math.PI / 2, A.span, A.h + 3.6, CEIL));
    for (let k = 0; k < A.z.length - 1; k++) noShadow.push(...buildVaultHead(pr, A.x, (A.z[k] + A.z[k + 1]) / 2 - A.span / 2, A.h, A.span, -1));
  }
  N.apse.forEach(([x, z, yaw], i) => bay(x, z, yaw, 11 + i, false, 13));

  // ---- the chancel: its steps and candles (left whole), the rood loft, the altar and the reredos (it chips)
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
  vents.push({ x: 0, y: 2.8, z: furnace.z + 2.3, k: 0.7, def: null, smoke: true });
  for (const s of [-1, 1]) vents.push({ x: s * 3.4, y: 3.6, z: P.z0 - 3.4, k: 0.5, def: null, smoke: true });

  // ---- the vault over it all (static, no shadow: the fight's cutaway takes it out of the fight's frame)
  {
    const V = N.vault, px = N.piers.x, wx = N.wall.x;
    noShadow.push(...buildVault([[-wx, -px, false], [-px, px, true], [px, wx, false]], V.z0, V.z1, V.bay, V.y));
  }

  // ---- the town round it by day: a street of big houses west, a park east, the square before its doors south, more
  // houses behind the apse (static scenery: no blow reaches it; colliders where the hero can walk)
  town(ctx);
  noShadow.push(...buildSkyDome());

  // ---- the windows' light: the west wall's glass in the sun
  const W = N.wall;
  const glassLight = createGlassLight({ x: -W.x, z0: -W.len * 3 - 0.2, z1: W.len * 3 + 0.2, h: W.h, windows: lightWins });
  const tint = [0, 0, 0];
  let pierMap = null;
  return {
    furnace,
    windows,
    flames: { chancel: steps.flames, altar: rer.flames, stands: standFlames },
    lights: [],
    noShadow,
    markStyle: cathedralMarks(),
    // (by day: green lawns in the park and round the walls, none on the paving inside, the street or the square)
    grass: { ash: 0, height: 0.42, density: lawn },
    glassLight,
    setup(g) {
      glassLight.apply(g?.U);
    },
    /** Each frame (the foundry's ambience): the light's tint and strength by his phase (CATHEDRAL_LIGHT's `glass`,
     *  blended by the ambience's weights `w`), a broken window dark on the floor. */
    update(dt, g, F, w, standing) {
      let k = 0;
      tint[0] = tint[1] = tint[2] = 0;
      const LT = cathedralLight();
      for (let i = 0; i < 4; i++) {
        const G = LT[i].glass;
        tint[0] += G[0] * w[i];
        tint[1] += G[1] * w[i];
        tint[2] += G[2] * w[i];
        k += G[3] * w[i];
      }
      // (phase 4: the fire outside flickers in the glass)
      const t = g?.time ?? 0;
      k *= 1 + w[3] * 0.12 * Math.sin(t * 9.1) * Math.sin(t * 3.7);
      glassLight.set(g?.U, tint, k);
      // a pier felled takes its shaft above it out of the world (the reset puts it back)
      const D = g?.world?.destructibles;
      if (D?.list && D.present) {
        if (!pierMap) {
          pierMap = new Map();
          for (const b of D.list) if (b.def) pierMap.set(b.def, b);
        }
        for (const P of pierTops) {
          const col = pierMap.get(P.col), top = pierMap.get(P.top);
          if (col && top && col.state !== 0 && !top.absent) D.present(top, false);
        }
      }
      for (let i = 0; i < lightWins.length; i++) {
        const up = standing(lightWins[i].def);
        if (!up && glassLight.lit(i)) glassLight.kill(i);
        else if (up && !glassLight.lit(i)) glassLight.restore(i);
      }
    },
  };
}

// ---------------------------------------------------------------- the town by day (static scenery)
const STREET_X = [-27, -19], SQUARE_Z = [17.5, 42];
const PATH_STONE = [0.04, 0.038, 0.035];
/** The grass round the cathedral (the set's `grass.density`): none inside, on the street or the square; a lawn in the
 *  park east and round the walls. */
function lawn(x, z) {
  if (Math.abs(x) < 17.5 && z > -36 && z < 17.5) return 0; // (inside)
  if (x > STREET_X[0] && x < STREET_X[1]) return 0; // (the street)
  if (z > SQUARE_Z[0] - 0.5 && z < 31 && Math.abs(x) < 2.4) return 0; // (the path from the bonfire to the doors)
  if (x > 19 && x < 47 && Math.abs(z - 2) < 1.4) return 0.05; // (the park's path)
  return 0.95;
}

// (all of it past FOUNDRY.staticR, 30 m, where no blow reaches: the precedent of the foundry's wreck field and the
// nave's graveyard; the paving and the lawns are ground)
const PAST = 30.5;
function town({ sceneryGeos, colliders, sr }) {
  // the street west: paving, a row of tall houses facing the cathedral across it, gas lamps
  sceneryGeos.push(...buildPaving(STREET_X[0], -48, STREET_X[1], 44, PATH_STONE));
  for (let z = -42, k = 0; z < 40; z += 5.8, k++) {
    const x = -31.2, yaw = Math.PI / 2, h = range(sr, 9, 12.5), w = 5.6;
    const f = buildHouseFront(sr, x, z, yaw, { w, h, style: ['timber', 'plaster', 'stone'][k % 3], tint: k });
    sceneryGeos.push(...f.geos, ...buildHouseBody(sr, x, z, yaw, { w, d: 7, h, roof: k % 3 === 1 ? 'tile' : 'slate' }).geos);
    colliders.add(x - 1.5, z - 1.4, 2.2, 'stone');
    colliders.add(x - 1.5, z + 1.4, 2.2, 'stone');
  }
  for (let z = -36; z < 40; z += 11.6) if (Math.hypot(19.6, z) > PAST) sceneryGeos.push(...buildGasLamp(sr, -19.6, z));
  // the green before the doors (the bonfire is on it): a lawn (the grass), a stone path to the doors, a market, a
  // fountain, the houses round it (the owner: the paving was "this sand"; grass is easier on the eyes)
  sceneryGeos.push(...buildPaving(-2.2, SQUARE_Z[0] - 0.5, 2.2, 30.4, PATH_STONE));
  for (const [x, z, yaw, k] of [[-13, 30, 0.3, 0], [-8.5, 33.5, 0.2, 1], [13, 30, -0.3, 2], [8.5, 37, -0.2, 3], [-14.5, 37, 0.6, 1], [15, 36, -0.6, 0]]) {
    sceneryGeos.push(...buildStall(sr, x, z, yaw + Math.PI, k));
    colliders.add(x, z, 1.1, 'trunk');
  }
  sceneryGeos.push(...buildFountain(sr, 9, 33));
  colliders.add(9, 33, 1.8, 'stone');
  // (the houses south of the square: plain fronts, they stand behind the camera on the way in and in the fight)
  for (const x of [-12, 12]) sceneryGeos.push(...buildFarRow(sr, x, 50, Math.PI, 3, 6));
  for (const x of [-16, -10, 10, 16]) colliders.add(x, 52, 3, 'stone');
  // the park east: lawns (the grass), trees, a path to a fountain, the big houses beyond it
  for (let k = 0; k < 22; k++) {
    const x = range(sr, 21, 45), z = range(sr, -32, 34);
    if (Math.abs(z - 2) < 2.4 || Math.hypot(x, z) < PAST + 1) continue;
    const s = range(sr, 0.8, 1.25);
    sceneryGeos.push(...buildTree(sr, x, z, s));
    colliders.add(x, z, 0.4 * s, 'trunk');
  }
  sceneryGeos.push(...buildFountain(sr, 36, 2));
  colliders.add(36, 2, 1.8, 'stone');
  for (const [z, n] of [[-24, 4], [8, 4], [32, 3]]) sceneryGeos.push(...buildFarRow(sr, 52, z, -Math.PI / 2, n, 7));
  // behind the apse: a row of houses, the bell tower over the roofs
  for (const [x, n] of [[-24, 3], [24, 3]]) sceneryGeos.push(...buildFarRow(sr, x, -46, 0, n, 6.2));
  const bell = buildCampanile(sr, -30, -36, Math.PI / 2, { w: 4.6, headY: 16, headH: 11 });
  sceneryGeos.push(...bell.base, ...bell.head);
  colliders.add(-30, -36, 3, 'stone');
}

// ---------------------------------------------------------------- by day (`?fsDay=bright|warm`, the owner: "show me both")
const DAY_STONE = [0.3, 0.28, 0.24];
/** The day's look: 'warm' a golden late afternoon (the owner's pick, 2026-12-01), 'bright' a clear afternoon. Read when
 *  the set is built. */
export const cathedralDayOf = () => (lookOf('fsDay', 'warm', 'warm') === 'bright' ? 'bright' : 'warm');
/** The day's print: the props' gain, the floor's ink (a carved glyph material's own numbers). */
export function cathedralDay() {
  return cathedralDayOf() === 'warm'
    ? { propGain: 1.25, floor: { gain: 2.6, lumScale: 2.6, inkFloor: 0.08 } }
    : { propGain: 1.45, floor: { gain: 3.0, lumScale: 2.9, inkFloor: 0.1 } };
}
/** A floor stone's tone by day: a checker of cream and honey marble in the nave, pale limestone in the aisles, the
 *  tomb slabs a warm grey, the chancel's end warmer by its candles. */
export function cathedralFloorTone(i, j, x, z, grate) {
  const h = (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1, k = 0.88 + 0.2 * Math.abs(h);
  const nave = Math.abs(x) < 10.2 && z > -14.5;
  const tomb = grate && Math.abs(x) > 10.2;
  const base = tomb ? [0.2, 0.19, 0.17] : nave ? ((i + j) % 2 ? [0.42, 0.39, 0.32] : [0.3, 0.24, 0.16]) : [0.34, 0.32, 0.28];
  return (px, py, pz) => {
    const n = 0.8 + 0.22 * Math.sin(px * 3.1 + pz * 1.7 + Math.sin(px * 0.9 - pz * 1.3) * 2);
    return [base[0] * k * n, base[1] * k * n, base[2] * k * n];
  };
}
/** The light table for the day's look (lastFoundry.js reads it as the stage's light by phase). */
export const cathedralLight = () => (cathedralDayOf() === 'warm' ? CATHEDRAL_WARM : CATHEDRAL_LIGHT);

/** The cathedral's light by his phase [P1 a clear afternoon, P2 the sun lower and warmer (the pools stretch east), P3 a
 *  red sky over the town, P4 the town burning]; `dir` is the sun (the windows' light comes along it, glassLight.js:
 *  inside, the walls and the vault keep the sun out but for the glass; the town outside stands in it); `glass` [r, g,
 *  b, strength] the windows' light; `ambient` the sky's fill (by day: nothing is black); the fog a pale haze; the
 *  foundry's fields ('furnace': the altar's glow, 'pour': the chancel's candles). */
export const CATHEDRAL_LIGHT = Object.freeze([
  { moon: [1.35, 1.25, 1.08], dir: [-0.5, 0.85, 0.12], ambient: [0.3, 0.31, 0.34], fogColor: [0.5, 0.56, 0.64], fogNear: 44, fogFar: 130, furnace: 0.8, pour: 0.6, alarm: 0, lamps: 0, glass: [1, 0.95, 0.88, 3.6] },
  { moon: [1.3, 1.1, 0.85], dir: [-0.62, 0.76, 0.14], ambient: [0.27, 0.26, 0.27], fogColor: [0.52, 0.5, 0.5], fogNear: 42, fogFar: 120, furnace: 0.85, pour: 0.7, alarm: 0, lamps: 0, glass: [1, 0.88, 0.7, 3.6] },
  { moon: [1.25, 0.55, 0.4], dir: [-0.7, 0.68, 0.14], ambient: [0.24, 0.13, 0.12], fogColor: [0.46, 0.24, 0.2], fogNear: 36, fogFar: 100, furnace: 1.1, pour: 1.0, alarm: 0.6, lamps: 0, glass: [1, 0.55, 0.42, 3.3] },
  { moon: [1.35, 0.68, 0.32], dir: [-0.76, 0.62, 0.12], ambient: [0.26, 0.15, 0.09], fogColor: [0.42, 0.22, 0.12], fogNear: 32, fogFar: 92, furnace: 2.0, pour: 1.3, alarm: 0.4, lamps: 0, glass: [1, 0.66, 0.36, 3.0] },
]);
/** The warm look's light by phase (a golden late afternoon: lower sun, longer shadows, the glass glowing more). */
export const CATHEDRAL_WARM = Object.freeze([
  { moon: [1.4, 0.95, 0.55], dir: [-0.72, 0.6, 0.18], ambient: [0.22, 0.17, 0.14], fogColor: [0.48, 0.34, 0.24], fogNear: 40, fogFar: 120, furnace: 1.0, pour: 0.9, alarm: 0, lamps: 0, glass: [1, 0.82, 0.58, 4.4] },
  { moon: [1.35, 0.8, 0.45], dir: [-0.8, 0.52, 0.2], ambient: [0.2, 0.14, 0.12], fogColor: [0.46, 0.3, 0.22], fogNear: 38, fogFar: 110, furnace: 1.0, pour: 0.9, alarm: 0, lamps: 0, glass: [1, 0.74, 0.5, 4.2] },
  { moon: [1.25, 0.5, 0.36], dir: [-0.82, 0.5, 0.2], ambient: [0.34, 0.2, 0.17], fogColor: [0.42, 0.18, 0.14], fogNear: 34, fogFar: 96, furnace: 1.1, pour: 1.0, alarm: 0.6, lamps: 0, glass: [1, 0.5, 0.38, 3.8] },
  { moon: [1.35, 0.62, 0.3], dir: [-0.84, 0.48, 0.18], ambient: [0.36, 0.22, 0.14], fogColor: [0.4, 0.2, 0.1], fogNear: 30, fogFar: 90, furnace: 2.0, pour: 1.3, alarm: 0.4, lamps: 0, glass: [1, 0.62, 0.34, 3.4] },
]);
