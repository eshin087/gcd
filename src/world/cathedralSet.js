import { range } from '../core/rng.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import {
  NV_COL, buildPew, buildPillar, buildVaultHead, buildNaveWall, buildChandelier, CHANDELIER_FLAMES, buildOilUrn,
  buildUrnWreck, buildOrgan, buildStatue, buildCandleStand, STAND_FLAMES, buildChancelSteps, buildRoodLoft, buildReredos,
} from './naveProps.js';
import { buildRubble, buildFlagstone } from './forest.js';
import { buildGlassWindow, buildAisleVault, buildVault, buildPierShaft, buildUpperWall } from './cathedralProps.js';
import { buildHouseFront, buildHouseBody, buildFarRow, buildGasLamp, buildFountain, buildStall, buildCampanile, buildTree, buildPaving, buildSkyDome, buildBench, buildCart, buildWell, buildPlanter, buildHedge, buildHeadstone, buildCrates, buildTrack } from './townProps.js';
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
    // (the quarter's ground: its houses close it, world/edge.js walk mode; ADR-roam-whole-map)
    edge: { base: Math.min(FOUNDRY.bound, townGround(Math.PI)), walk: { at: townGround, exact: true } },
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

// ---------------------------------------------------------------- the town by day
// (ADR-roam-whole-map, the owner 2026-12-01: "don't ever have the player run into invisible walls ... natural walls
// that stop the player"; "the whole map is the combat zone"; the way in "looks out of place"; the outside "repeats the
// same few props".) The quarter is CLOSED by its houses: the street's row west, and rows of houses north behind the
// apse, east past the park and south past the green, shoulder to shoulder, each with its colliders, so the hero (and
// the boss after him) walks anywhere in the town and stops only against a house front (`townGround`: the ground the
// rows leave, world/edge.js walk mode). The way in is a forecourt of setts across the doors and a footpath of pale
// flags wandering across the green to the bonfire (`cathedralPath`). The green, the park and the churchyard behind
// the apse hold a mix of things that break (benches, carts, a well, planters, hedges, headstones, crates by the
// stalls): what a lived-in quarter has, never the same piece twice in a row.
const STREET_X = [-27, -19], SQUARE_Z = [17.5, 42];
const PATH_STONE = [0.04, 0.038, 0.035];
/** The rows that close the quarter: the inner faces of their colliders (m): west (the street's houses), north, east,
 *  south. The ground ends `pad` m past them (behind the house fronts: what stops him is the house). */
export const TOWN = Object.freeze({ west: -30.5, north: -41.8, east: 45.8, south: 47.8, pad: 0.4, row: 6.2 });
/** The quarter's ground at angle a (m from the centre): the rectangle the rows close, `pad` m behind their fronts. */
export function townGround(a) {
  const T = TOWN, c = Math.cos(a), sn = Math.sin(a);
  let t = Infinity;
  if (c > 1e-6) t = Math.min(t, (T.east + T.pad) / c);
  else if (c < -1e-6) t = Math.min(t, (T.west - T.pad) / c);
  if (sn > 1e-6) t = Math.min(t, (T.south + T.pad) / sn);
  else if (sn < -1e-6) t = Math.min(t, (T.north - T.pad) / sn);
  return t;
}
/** The footpath across the green, from the forecourt to the bonfire: (x at z), a slow S. */
const pathX = (z) => 1.5 * Math.sin(((z - 20) / 13) * Math.PI) + (z > 27 ? (z - 27) * -0.12 : 0);
/** The grass round the cathedral (the set's `grass.density`): none inside, on the street, the forecourt or the path's
 *  flags; a lawn on the green, in the park and round the walls. */
function lawn(x, z) {
  if (Math.abs(x) < 17.5 && z > -36 && z < 15.2) return 0; // (inside)
  if (x > STREET_X[0] && x < STREET_X[1]) return 0; // (the street)
  if (z > 15.2 && z < 19.6 && Math.abs(x) < 13.2) return 0; // (the forecourt)
  if (z > 19.2 && z < 31.8 && Math.abs(x - pathX(z)) < 1.2) return 0; // (the footpath)
  if (x > 19 && x < 44 && Math.abs(z - 2) < 1.4) return 0.05; // (the park's path)
  return 0.95;
}

/**
 * The footpath's flags (lastFoundry.js lays them as the floor's breakable slabs, as the foundry's plates down to the
 * bonfire were): pale limestone of the cathedral's own stone, one to two abreast, of every size, turned every way,
 * some sunk in the grass, wandering from the forecourt to the bonfire. Returns [{ geo, outline, r, x, z, col }].
 */
export function cathedralPath(rng, BF) {
  const out = [];
  const tone = (k) => (px, py, pz) => {
    const n = 0.78 + 0.3 * Math.sin(px * 2.3 + pz * 1.9 + Math.sin(px * 0.7 - pz * 1.1) * 2);
    return [0.46 * k * n, 0.42 * k * n, 0.35 * k * n];
  };
  for (let z = 20.1; z < BF.z - 1.5; z += range(rng, 0.85, 1.15)) {
    const cx = pathX(z), two = rng() < 0.55;
    for (let j = 0; j < (two ? 2 : 1); j++) {
      const x = cx + (two ? (j ? 0.5 : -0.5) : 0) + range(rng, -0.2, 0.2);
      const w = range(rng, two ? 0.75 : 1.0, two ? 1.0 : 1.45), d = range(rng, 0.65, 1.0);
      const f = buildFlagstone(rng, x, z + range(rng, -0.15, 0.15), w, d, rng() * Math.PI * 2);
      out.push({ geo: f.geo, outline: f.outline, r: Math.max(w, d) * 0.6, x, z, col: tone(range(rng, 0.85, 1.12)) });
    }
  }
  return out;
}

// (all of the old town past FOUNDRY.staticR, 30 m: no blow reached it before the boss could follow the hero there)
const PAST = 30.5;
// (the houses and the street, the forecourt and the lawns are static (no blow breaks a house: the precedent of the
// foundry's wreck field and the nave's graveyard); what stands about in the quarter is breakable, `piece`)
function town({ sceneryGeos, colliders, sr, piece, br }) {
  const T = TOWN;
  /** a breakable of the quarter: prop art, its rubble in its own stuff */
  const thing = (kind, x, z, r, geos, mat, extra = {}) =>
    piece(kind, x, z, r, geos, { mat, hp: mat === 'stone' ? 2.2 : 0.9, weight: 0.8, topples: false, cover: r > 0.6, lift: 0, wreck: false, broken: { geos: buildRubble(br, x, z, Math.max(0.25, r * 0.6), { col: mat === 'stone' ? [0.2, 0.19, 0.17] : NV_COL.woodDark, h: 0.18 }), r: 0 }, ...extra });

  // the street west: paving, a row of tall houses facing the cathedral across it (shoulder to shoulder from the north
  // row to the south one), gas lamps
  sceneryGeos.push(...buildPaving(STREET_X[0], T.north - 1, STREET_X[1], T.south + 1, PATH_STONE));
  for (let z = -42, k = 0; z < 50; z += 5.8, k++) {
    const x = -31.2, yaw = Math.PI / 2, h = range(sr, 9, 12.5), w = 5.6;
    const f = buildHouseFront(sr, x, z, yaw, { w, h, style: ['timber', 'plaster', 'stone'][k % 3], tint: k });
    sceneryGeos.push(...f.geos, ...buildHouseBody(sr, x, z, yaw, { w, d: 7, h, roof: k % 3 === 1 ? 'tile' : 'slate' }).geos);
    colliders.add(x - 1.5, z - 1.4, 2.2, 'stone');
    colliders.add(x - 1.5, z + 1.4, 2.2, 'stone');
  }
  for (let z = -36; z < 46; z += 11.6) if (Math.hypot(19.6, z) > PAST) sceneryGeos.push(...buildGasLamp(sr, -19.6, z));
  // the rows that close the quarter north, east and south: fronts facing in, colliders close along them (their inner
  // faces on TOWN's lines)
  const row = (x0, x1, line, axis) => {
    // axis 'z': a row along x at z = line (north: faces +z; south: faces -z); 'x': along z at x = line (east: faces -x)
    const n = Math.ceil((x1 - x0) / T.row), w = (x1 - x0) / n, mid = (x0 + x1) / 2;
    const yaw = axis === 'x' ? -Math.PI / 2 : line < 0 ? 0 : Math.PI;
    const front = axis === 'x' ? line + 0.2 : line + (line < 0 ? -0.2 : 0.2);
    sceneryGeos.push(...(axis === 'x' ? buildFarRow(sr, front, mid, yaw, n, w) : buildFarRow(sr, mid, front, yaw, n, w)));
    const out = line < 0 ? -1 : 1;
    for (let u = x0 + 1.2; u <= x1 - 1.2 + 1e-6; u += 2.4) {
      const c = line + out * 1.6;
      if (axis === 'x') colliders.add(c, u, 1.6, 'stone');
      else colliders.add(u, c, 1.6, 'stone');
    }
  };
  row(-34, 49.5, T.north, 'z');
  row(-34, 49.5, T.south, 'z');
  row(T.north - 3.6, T.south + 3.6, T.east, 'x');

  // the forecourt across the doors (setts), then the green: the footpath's flags are the floor's (cathedralPath)
  sceneryGeos.push(...buildPaving(-13.2, 15.2, 13.2, 19.6, PATH_STONE));
  // ... and the footpath worn across the green to the bonfire, its flags on it (cathedralPath)
  {
    const pts = [];
    for (let z = 19.4; z <= 31.6; z += 1.1) pts.push([pathX(z), z]);
    sceneryGeos.push(...buildTrack(sr, pts, 1.9, PATH_STONE));
  }
  // the market on the green: stalls (each its own awning), crates of goods by them, carts
  for (const [x, z, yaw, k] of [[-13, 30, 0.3, 0], [-8.5, 34.5, 0.2, 1], [13, 29, -0.3, 2], [15, 36, -0.6, 3]]) {
    sceneryGeos.push(...buildStall(sr, x, z, yaw + Math.PI, k));
    colliders.add(x, z, 1.1, 'trunk');
  }
  thing('crates', -11.2, 31.6, 0.7, buildCrates(sr, -11.2, 31.6, 2.8, 1), 'wood');
  thing('crates', 14.6, 30.8, 0.7, buildCrates(sr, 14.6, 30.8, -0.4, 3), 'wood');
  thing('cart', -15.5, 38.5, 1.1, buildCart(sr, -15.5, 38.5, 0.9, 0), 'wood', { cr: 1.0 });
  thing('cart', 19.5, 40.5, 1.1, buildCart(sr, 19.5, 40.5, -2.3, 2), 'wood', { cr: 1.0 });
  // the fountain and the well; benches round the green, planters at the forecourt's ends
  sceneryGeos.push(...buildFountain(sr, 9, 37));
  colliders.add(9, 37, 1.8, 'stone');
  thing('well', -6.5, 42, 1.1, buildWell(sr, -6.5, 42), 'stone', { cr: 1.05 });
  for (const [x, z, yaw] of [[5.2, 23.5, -Math.PI / 2], [-4.6, 26.5, Math.PI / 2], [12.2, 40.5, Math.PI], [3.5, 43.5, Math.PI], [-20.5, 30, Math.PI / 2]]) thing('bench', x, z, 0.9, buildBench(sr, x, z, yaw), 'wood', { cr: 0.55 });
  for (const [x, z, k] of [[-14.6, 18.2, 0], [14.6, 18.2, 2], [-14.6, 24, 1], [14.6, 24, 3]]) thing('planter', x, z, 0.9, buildPlanter(sr, x, z, Math.PI / 2, k), 'stone', { cr: 0.6 });
  // the park east: lawns, trees, hedges along its path, benches, a fountain
  for (let k = 0; k < 24; k++) {
    const x = range(sr, 21, 42), z = range(sr, -38, 44);
    if (Math.abs(z - 2) < 2.4 || Math.hypot(x, z) < PAST + 1 || Math.hypot(x - 36, z - 2) < 4) continue;
    const s = range(sr, 0.8, 1.25);
    sceneryGeos.push(...buildTree(sr, x, z, s));
    colliders.add(x, z, 0.4 * s, 'trunk');
  }
  sceneryGeos.push(...buildFountain(sr, 36, 2));
  colliders.add(36, 2, 1.8, 'stone');
  for (const x of [23.5, 29, 41.5]) for (const s of [-1, 1]) thing('hedge', x, 2 + s * 2.1, 1.6, buildHedge(sr, x, 2 + s * 2.1, 0, 3.6, range(sr, 0.9, 1.2)), 'wood', { cs: [colliders.add(x - 1.1, 2 + s * 2.1, 0.6, 'trunk'), colliders.add(x + 1.1, 2 + s * 2.1, 0.6, 'trunk')] });
  for (const [x, z, yaw] of [[32, 5.6, Math.PI], [40, -1.6, 0], [26, -14, 0.4], [30, 24, -0.6]]) thing('bench', x, z, 0.9, buildBench(sr, x, z, yaw), 'wood', { cr: 0.55 });
  thing('cart', 39, -24, 1.1, buildCart(sr, 39, -24, 2.0, 4), 'wood', { cr: 1.0 });
  // behind the apse: the churchyard (headstones in rows, a hedge round it), the bell tower in the corner
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 7; j++) {
      const x = -16 + j * 5.3 + range(sr, -0.5, 0.5), z = -36.2 - i * 1.5 + range(sr, -0.2, 0.2);
      if (Math.abs(x) < 6.2 || sr() < 0.2) continue;
      thing('grave', x, z, 0.4, buildHeadstone(sr, x, z, range(sr, -0.15, 0.15)), 'stone', { cr: 0.32, hp: 1.2 });
    }
  }
  for (const x of [-15.5, -9.5, 9.5, 15.5]) thing('hedge', x, -33.4, 2.2, buildHedge(sr, x, -33.4, 0, 5.2, 0.95), 'wood', { cs: [colliders.add(x - 1.6, -33.4, 0.6, 'trunk'), colliders.add(x, -33.4, 0.6, 'trunk'), colliders.add(x + 1.6, -33.4, 0.6, 'trunk')] });
  for (const [x, z] of [[-17, -38], [17, -38], [20.5, -33]]) {
    sceneryGeos.push(...buildTree(sr, x, z, 1.05));
    colliders.add(x, z, 0.42, 'trunk');
  }
  const bell = buildCampanile(sr, -27.5, -36, Math.PI / 2, { w: 4.6, headY: 16, headH: 11 });
  sceneryGeos.push(...bell.base, ...bell.head);
  colliders.add(-27.5, -36, 3, 'stone');
  thing('crates', -24.5, -27, 0.7, buildCrates(sr, -24.5, -27, 1.2, 2), 'wood');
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
