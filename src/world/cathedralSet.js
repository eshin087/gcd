import { range } from '../core/rng.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import {
  NV_COL, buildPew, buildPillar, buildVaultHead, buildNaveWall, buildChandelier, CHANDELIER_FLAMES, buildOilUrn,
  buildUrnWreck, buildOrgan, buildStatue, buildCandleStand, STAND_FLAMES, buildChancelSteps, buildRoodLoft, buildReredos,
} from './naveProps.js';
import { buildRubble } from './forest.js';
import { buildGlassWindow, buildAisleVault } from './cathedralProps.js';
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
  piers: Object.freeze({ x: 11, z: Object.freeze([-9, -3, 3, 9]), h: 13, span: 6 }),
  chandeliers: Object.freeze([[-6, -5.6], [6, -5.6], [-6, 6.4], [6, 6.4]].map(([x, z]) => Object.freeze({ x, z, h: 3.3, top: 14 }))),
  urns: Object.freeze([[9.3, -11.8], [-9.3, -11.8], [9.3, 14.0], [-9.3, 14.0], [18.4, -13.8]].map(([x, z]) => Object.freeze({ x, z }))),
  stands: Object.freeze([[13.6, -12.6], [-13.6, -12.6], [13.6, 0.1], [-13.6, 0.1]]),
  statues: Object.freeze([[14.3, -11.4], [14.3, -5.4], [14.3, 5.6], [14.3, 11.4]]),
  // the walls: six bays west (the sun's side: their glass lights the floor), five east (the organ's recess at z -8.4)
  wall: Object.freeze({ x: 16.6, len: 5.6, h: 19, west: Object.freeze([-14, -8.4, -2.8, 2.8, 8.4, 14]), east: Object.freeze([-14, -2.8, 2.8, 8.4, 14]) }),
  apse: Object.freeze([[13.8, -21.6, -Math.PI / 2], [-13.8, -21.6, Math.PI / 2], [13.8, -27.2, -Math.PI / 2], [-13.8, -27.2, Math.PI / 2]]),
});

/** The cutaway's height in the fight (`?fsCut=` m; 0: none, the full height): prop art above it fades out. */
export const cathedralCut = () => {
  const v = Number(lookOf('fsCut', '6.5', '6.5'));
  return Number.isFinite(v) && v > 0 ? v : 0;
};

/** The floor's marks in the cathedral (`?fsMarks=`; ADR-saint-cathedral): 'char' soot burnt into the stone, 'glow' the
 *  stone glows where it was struck and cools to soot, 'fade' the marks as elsewhere but gone in seconds, '0' as
 *  elsewhere (they stay till the reset). */
export const cathedralMarks = () => {
  const o = lookOf('fsMarks', 'char', 'char');
  return o === 'glow' || o === 'fade' || o === '0' ? o : 'char';
};

/**
 * Dress the casting floor as the cathedral. ctx: lastFoundry.js's. Returns what the ambience needs (naveSet's shape:
 * { furnace, windows, flames, lights }) and the windows' light: { glassLight, setup(g), update(dt, g, F, w, standing) }.
 */
export function dressCathedral(ctx) {
  const { piece, breakables, colliders, ladles, tanks, beacons, press, vents, stoneGeos, sceneryGeos, pr, br, T, FOUNDRY } = ctx;
  const N = CATHEDRAL;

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
        const head = { kind: 'gantry', mat: 'stone', look: 'prop', x, z, r: P.span / 2, y0: P.h, h: 3.8, geos: buildVaultHead(pr, x, z, P.h, P.span, -side), colliders: [], hp: 2.2, weight: 1.8, topples: true, cover: false, lift: 0, fallOff: 0.6, fallT: 1.3, wreck: true };
        piece('column', x, z, 0.62, buildPillar(pr, x, z, P.h), { cr: 0.55, ctag: 'trunk', mat: 'stone', hp: 3.2, weight: 2, topples: true, cover: true, holds: head, fallT: 1.4, broken: { geos: buildPillar(br, x, z, P.h, { stub: range(br, 1.0, 1.8) }), r: 0.5 } });
        breakables.push(head);
        beacons.push({ x, z, y: P.h + 1.05, def: head });
        sceneryGeos.push(...buildAisleVault(x, z, P.h + 2.2, N.wall.x - P.x - 0.4, side, P.span));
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

  // ---- the organ in its recess in the east wall (Dies Irae's press)
  {
    const { x, z } = FOUNDRY.press;
    const o = buildOrgan(pr, x, z, { yaw: -Math.PI / 2 });
    const head = { kind: 'pressHead', mat: 'metal', look: 'prop', x, z, r: 2.1, y0: 2.9, h: 8.2, geos: o.head, colliders: [], hp: 4.5, weight: 3, topples: true, cover: true, lift: 0, fallOff: 1, fallT: 1.5, blocks: 3, wreck: true };
    const base = piece('press', x, z, 2.3, o.base, { cr: 2.1, mat: 'wood', hp: 6, weight: 3, topples: false, cover: true, holds: head, broken: { geos: o.ruin, r: 1.8 } });
    breakables.push(head);
    press.push({ x, y: 1.9, z, def: base, head });
  }

  // ---- saints on their plinths along the east aisle (Relic's), iron candle stands
  for (const [x, z] of N.statues) piece('statue', x, z, 0.45, buildStatue(pr, x, z, -Math.PI / 2), { cr: 0.4, mat: 'stone', hp: 1.4, weight: 1.1, topples: true, cover: true, fallT: 0.8, lift: 1, wreck: true });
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
    breakables.push(win);
    if (west) lightWins.push({ z, y0: w.window.y0, w: w.window.w, hs: w.window.hs, fig, def: win });
  };
  N.wall.west.forEach((z, i) => bay(-N.wall.x, z, Math.PI / 2, i, true));
  N.wall.east.forEach((z, i) => bay(N.wall.x, z, -Math.PI / 2, 6 + i, false));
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

  // ---- the windows' light: the west wall's glass in the sun
  const W = N.wall;
  const glassLight = createGlassLight({ x: -W.x, z0: -W.len * 3 - 0.2, z1: W.len * 3 + 0.2, h: W.h, windows: lightWins });
  const tint = [0, 0, 0];
  return {
    furnace,
    windows,
    flames: { chancel: steps.flames, altar: rer.flames, stands: standFlames },
    lights: [],
    markStyle: cathedralMarks(),
    glassLight,
    setup(g) {
      glassLight.apply(g?.U);
    },
    /** Each frame (the foundry's ambience): the light's tint and strength by his phase (CATHEDRAL_LIGHT's `glass`,
     *  blended by the ambience's weights `w`), a broken window dark on the floor. */
    update(dt, g, F, w, standing) {
      let k = 0;
      tint[0] = tint[1] = tint[2] = 0;
      for (let i = 0; i < 4; i++) {
        const G = CATHEDRAL_LIGHT[i].glass;
        tint[0] += G[0] * w[i];
        tint[1] += G[1] * w[i];
        tint[2] += G[2] * w[i];
        k += G[3] * w[i];
      }
      // (phase 4: the fire outside flickers in the glass)
      const t = g?.time ?? 0;
      k *= 1 + w[3] * 0.12 * Math.sin(t * 9.1) * Math.sin(t * 3.7);
      glassLight.set(g?.U, tint, k);
      // the cutaway while the fight is on (the piers' and walls' tops dithered away: they lay across the fight)
      const cut = g?.U?.uCut?.value;
      if (cut) {
        const want = cathedralCut() > 0 && g.state === 'boss' && !g.viewOverride ? 1 : 0;
        cut.x = cathedralCut();
        cut.y = cut.x + 2.5;
        cut.w += (want - cut.w) * Math.min(1, dt * 3);
        if (cut.w < 0.002 && !want) cut.w = 0;
      }
      for (let i = 0; i < lightWins.length; i++) {
        const up = standing(lightWins[i].def);
        if (!up && glassLight.lit(i)) glassLight.kill(i);
        else if (up && !glassLight.lit(i)) glassLight.restore(i);
      }
    },
  };
}

/** The cathedral's light by his phase [P1 the low sun through the glass, P2 it sinks (the pools stretch east), P3 a
 *  red sky, P4 the town burning outside]; `dir` is the sun (the windows' light comes along it, glassLight.js);
 *  `glass` [r, g, b, strength] the windows' light; the foundry's fields ('furnace': the altar's glow, 'pour': the
 *  chancel's candles). The sun's own light inside is weak: the walls and the vault keep it out but for the glass. */
export const CATHEDRAL_LIGHT = Object.freeze([
  { moon: [0.3, 0.25, 0.19], dir: [-0.55, 0.82, 0.08], ambient: [0.07, 0.062, 0.058], fogColor: [0.03, 0.024, 0.02], fogNear: 34, fogFar: 72, furnace: 1.0, pour: 0.8, alarm: 0, lamps: 0, glass: [1, 0.92, 0.8, 4.5] },
  { moon: [0.3, 0.22, 0.15], dir: [-0.68, 0.7, 0.12], ambient: [0.06, 0.05, 0.048], fogColor: [0.03, 0.02, 0.016], fogNear: 32, fogFar: 68, furnace: 0.95, pour: 0.8, alarm: 0, lamps: 0, glass: [1, 0.8, 0.6, 4.2] },
  { moon: [0.5, 0.14, 0.12], dir: [-0.75, 0.62, 0.12], ambient: [0.08, 0.03, 0.035], fogColor: [0.034, 0.008, 0.01], fogNear: 28, fogFar: 60, furnace: 1.1, pour: 1.0, alarm: 0.8, lamps: 0, glass: [1, 0.42, 0.34, 3.6] },
  { moon: [0.7, 0.36, 0.16], dir: [-0.8, 0.55, 0.1], ambient: [0.12, 0.065, 0.04], fogColor: [0.05, 0.02, 0.008], fogNear: 26, fogFar: 56, furnace: 2.0, pour: 1.3, alarm: 0.4, lamps: 0, glass: [1, 0.62, 0.3, 3.2] },
]);
