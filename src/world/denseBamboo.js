import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { range, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { FLAG } from '../render/materials.js';

// THE DENSE GROVE (ADR-314; the Windless Grove's bamboo, looks e / f of `?bamboo=`). The owner, shown thick
// timber canes (c / d, turned down: "C and D made everything thicker and not look like bamboo"), and a photo of
// a grove of thin canes standing close: "i want it to be thin and clear its bamboo and meant bundled up close
// together ... make the pattern of bamboo and placement not have a pattern or look identical. i want a dense
// bamboo real lookin forest for the player and boss to be cutting down as the fight happens"; "i like the
// current bamboo look". His answers: the bamboo stands right up to the fight (the open middle is the paving),
// a full canopy that turns see-through near the fighters, and canes that sway aside from a body walking in
// (only a blade or a draw cuts them).
//
// The canes are TODAY'S (windlessGrove.js bambooStalkOf: the five kinds, thin, jointed, bowed, leaf sprays near
// the top), built a little cheaper (fewer sides and rows: a cane under one letter prints as strokes whatever its
// sides). What is new is WHERE they stand:
//   STANDS   a noise field over the ground (two scales) decides where the forest is thick, thin or open: its
//            top `cover` share is forest, the rest open ground with a few stragglers. Stands come out every
//            shape and size; no two alike, no grid.
//   BUNDLES  inside a stand, bundles of 1 - 7 canes almost touching (a hand apart), their spacing tighter in a
//            stand's core than at its edge. A bundle is ONE breakable piece (one stump per cane, cut on one
//            plane, falling as one sheaf); bundles are placed by dart throwing with that varying spacing.
//   VARIETY  every cane its own height (a height field over the grove, then per bundle and per cane), kind (a
//            kind field: patches of gold, of black, of green, mixed at the seams, a few odd canes in every
//            bundle), thickness, lean (out of the stand at its edge, out of the bundle, a dead cane across
//            the others), crown (more sprays at a stand's lit edge, fewer in its core); young canes, shoots,
//            and canes lying where they fell.
// Nothing collides (a body walks through: the material bends the canes away from the pushers, ADR-314), so a
// draw, a swing and a roll all keep working inside the forest. The static wall past `out` is far canes in a
// mesh of their own that casts no shadow. Never Math.random: the set's own seeded stream.

/** The two looks: e stands with clearings between them, f a near-continuous forest with narrow gaps. */
export const DENSE = Object.freeze({
  e: { cover: 0.56, spacing: [1.2, 0.74], canes: [[1, 3], [3, 7]], straggle: 0.05 },
  f: { cover: 0.76, spacing: [1.1, 0.68], canes: [[1, 3], [3, 7]], straggle: 0.04 },
});

/** Shared numbers (world metres). */
export const DENSE_GROVE = Object.freeze({
  r0: 6.7, // the forest starts here (the paving is 6 m round)
  out: 23, // ... and ends here; the static wall beyond
  field: { f1: 0.075, f2: 0.26, mix: 0.32 }, // the stands' field: a broad scale and a finer one that ragged their edges
  height: { f: 0.06, h: [5, 9.5] }, // the canopy's height over the grove (lower than the old grove's 6 - 12.5 m: a tall cane south of a cut lays its height up the screen over it)
  kind: { f: 0.055, odd: [0.2, 0.08] }, // the kind field; the share of odd bundles, of odd canes in a bundle
  thin: [0.6, 1.05], // a cane's radius x its kind's range (today's grove: 0.75 - 1.45)
  sides: 3, segK: 0.75, sprays: [[2, 4], [3, 6]], // a cane's prism, rows a metre, sprays (core, edge)
  sprayAt: [0.7, 0.99],
  leaf: { flag: FLAG.LEAF, k: 0.9 }, cane: 1.25, // the sprays printed as a crown's leaves (no outline: soft masses), the stems a little brighter // where on a cane its sprays grow (x its height): the top third, so the stems show bare below
  young: 0.14, dead: 0.04, shoots: 0.3, // a young cane in a bundle, a dead leaning one, a bundle with shoots
  fallen: 26, // canes lying on the ground
  wall: { out: 50, n: 680 },
  trail: 1.15, // m each side of the footpath from the bonfire's path to the paving, left open
});

/**
 * Build the dense grove into the set's collectors (windlessGrove.js ctx): C (GROVE), bf, stalkAt, onPath,
 * nearProp, onTrail, bamboo, stumps (Runs), breakables, colliders, wallGeos, and today's builders
 * bambooStalkOf, bambooStump, SPECIES, pickSpecies. Returns its counts.
 */
export function denseBamboo(rng, br, L, look, ctx) {
  const { C, bf, stalkAt, onPath, nearProp, onTrail, bamboo, stumps, breakables, colliders, wallGeos, bambooStalkOf, bambooStump, SPECIES, pickSpecies } = ctx;
  const P = DENSE[look] ?? DENSE.e, G = DENSE_GROVE;
  const stats = { bundles: 0, canes: 0, stragglers: 0, fallen: 0, wall: 0 };
  const lerp = (a, b, t) => a + (b - a) * t;
  // the fields, offset by the seed (so a seed is a grove of its own)
  const o = [rng() * 500, rng() * 500, rng() * 500, rng() * 500, rng() * 500, rng() * 500, rng() * 500, rng() * 500];
  const F = G.field;
  const field = (x, z) => fbm2(x * F.f1 + o[0], z * F.f1 + o[1], 3) * (1 - F.mix) + fbm2(x * F.f2 + o[2], z * F.f2 + o[3], 2) * F.mix;
  const heightAt = (x, z) => lerp(G.height.h[0], G.height.h[1], Math.min(1, Math.max(0, (fbm2(x * G.height.f + o[4], z * G.height.f + o[5], 2) - 0.25) / 0.5)));
  // (the fields are not uniform: their quantiles, sampled over the ground, turn them into shares)
  const q = (fn, n = 2400) => {
    const v = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU * 7.31, r = Math.sqrt((i + 0.5) / n) * G.out;
      v.push(fn(Math.cos(a) * r, Math.sin(a) * r));
    }
    return v.sort((a, b) => a - b);
  };
  const fieldQ = q(field), cut = fieldQ[Math.floor((1 - P.cover) * fieldQ.length)];
  const kindRaw = (x, z) => fbm2(x * G.kind.f + o[6], z * G.kind.f + o[7], 2);
  const kindQ = q(kindRaw);
  const uOf = (Q, v) => {
    let lo = 0, hi = Q.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (Q[m] < v) lo = m + 1;
      else hi = m;
    }
    return lo / Q.length;
  };
  const KEYS = Object.keys(SPECIES);
  const kindAt = (x, z) => {
    let u = uOf(kindQ, kindRaw(x, z));
    for (const k of KEYS) if ((u -= SPECIES[k].share) <= 0) return k;
    return 'green';
  };
  // how deep into a stand a point is (0 at its edge, 1 in its thickest core); < 0 outside
  const coreAt = (x, z) => (field(x, z) - cut) / Math.max(0.05, fieldQ[fieldQ.length - 1] - cut);
  const free = (x, z) => !onPath(x, z) && !onTrail(x, z) && !nearProp(x, z);

  // ---- the bundles' spots: dart throwing with the spacing of the stand at that point
  const cell = 1.2, grid = new Map(), spots = [];
  const key = (i, j) => i * 4096 + j;
  const near = (x, z, sp) => {
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    for (let i = ci - 2; i <= ci + 2; i++) {
      for (let j = cj - 2; j <= cj + 2; j++) {
        const L2 = grid.get(key(i, j));
        if (!L2) continue;
        for (const s of L2) if (Math.hypot(s.x - x, s.z - z) < (sp + s.sp) * 0.5) return true;
      }
    }
    return false;
  };
  const put = (s) => {
    const k = key(Math.floor(s.x / cell), Math.floor(s.z / cell));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(s);
    spots.push(s);
  };
  const A0 = G.r0 * G.r0, A1 = G.out * G.out;
  for (let i = 0, miss = 0; i < 90000 && miss < 9000; i++) {
    const a = rng() * TAU, r = Math.sqrt(A0 + rng() * (A1 - A0));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const c = coreAt(x, z);
    let sp;
    if (c >= 0) sp = lerp(P.spacing[0], P.spacing[1], Math.min(1, c * 1.6)) * range(rng, 0.9, 1.15);
    else if (rng() < P.straggle) sp = 2.4;
    else continue;
    if (!free(x, z) || near(x, z, sp)) {
      miss++;
      continue;
    }
    miss = 0;
    put({ x, z, sp, core: c });
  }

  // ---- each spot a bundle: canes a hand apart, their own heights, kinds, leans, crowns
  const thinK = () => range(rng, G.thin[0], G.thin[1]);
  for (const s of spots) {
    const c = Math.max(0, s.core), straggler = s.core < 0;
    const nr = straggler ? [1, 2] : c < 0.35 ? P.canes[0] : P.canes[1];
    const n = Math.round(range(rng, nr[0] - 0.49, nr[1] + 0.49));
    const foot = 0.05 + 0.075 * Math.sqrt(n);
    const sp0 = rng() < G.kind.odd[0] ? pickSpecies(rng) : kindAt(s.x, s.z);
    // its lean: out of the stand at the stand's edge (down the field's slope), and a little of its own
    const e = 0.6, gx = coreAt(s.x + e, s.z) - coreAt(s.x - e, s.z), gz = coreAt(s.x, s.z + e) - coreAt(s.x, s.z - e), gl = Math.hypot(gx, gz) || 1;
    const edge = straggler ? 1 : 1 - Math.min(1, c * 2);
    const la = rng() * TAU, lk = range(rng, 0.005, 0.03);
    const blx = (-gx / gl) * 0.05 * edge + Math.cos(la) * lk, blz = (-gz / gl) * 0.05 * edge + Math.sin(la) * lk;
    const hTop = heightAt(s.x, s.z) * range(rng, 0.84, 1.08) * (straggler ? 0.85 : 1);
    const canes = [], leaves = [], stubs = [], feet = [];
    for (let k = 0, tries = 0; k < n && tries < 40; tries++) {
      const a = rng() * TAU, d = k === 0 ? 0 : foot * Math.sqrt(rng());
      const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
      const dead = rng() < G.dead, young = !dead && k > 0 && rng() < G.young;
      const sp = dead ? 'dry' : rng() < G.kind.odd[1] ? pickSpecies(rng) : sp0;
      const S = SPECIES[sp], r = range(rng, S.r[0], S.r[1]) * thinK() * (young ? 0.8 : 1);
      if (feet.some((f) => Math.hypot(f.x - x, f.z - z) < (f.r + r) * 1.35 + 0.025)) continue;
      feet.push({ x, z, r });
      const out = d / foot;
      const h = hTop * (1 - 0.14 * out) * range(rng, 0.9, 1.05) * (young ? range(rng, 0.5, 0.72) : dead ? 0.85 : 1);
      // (fanning a little out of the bundle; a dead cane leaning across the others)
      const fan = range(rng, 0.008, 0.035) * out;
      const da = rng() * TAU, dk = dead ? range(rng, 0.12, 0.26) : 0;
      const lean = [blx + Math.cos(a) * fan + Math.cos(da) * dk, blz + Math.sin(a) * fan + Math.sin(da) * dk];
      const sr = G.sprays[edge > 0.5 ? 1 : 0];
      const sprays = dead || S.dry ? Math.round(range(rng, 0.6, 2.4)) : young ? 2 : Math.round(range(rng, sr[0] - 0.49, sr[1] + 0.49));
      const geos = bambooStalkOf(rng, x, z, h, L, sp, { r, lean, sides: G.sides, segK: G.segK, sprays, sprayAt: G.sprayAt, leafFlag: G.leaf.flag, leafK: G.leaf.k, caneK: G.cane });
      canes.push(geos[0]);
      for (let i = 1; i < geos.length; i++) leaves.push(geos[i]);
      stubs.push(...bambooStump(br, x, z, L, r, S.cane, 3, 1)); // (12 triangles: the stump mesh draws whole once one shows)
      stats.canes++;
      k++;
    }
    // shoots at its foot (part of the bundle: they fall with it)
    if (!straggler && rng() < G.shoots) {
      for (let k = 0, m = 1 + Math.floor(rng() * 2); k < m; k++) {
        const a = rng() * TAU, d = foot + range(rng, 0.1, 0.45);
        const geos = bambooStalkOf(rng, s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, range(rng, 0.8, 2.4), L, sp0, { shoot: true, sides: G.sides, segK: 1, sprays: 1 });
        canes.push(geos[0]);
        for (let i = 1; i < geos.length; i++) leaves.push(geos[i]);
      }
    }
    if (!canes.length) continue;
    stalkAt.push([s.x, s.z]);
    const geos = [mergeGeometries(canes)];
    if (leaves.length) geos.push(mergeGeometries(leaves));
    breakables.push({
      kind: 'bamboo', species: sp0, canes: feet.length, mat: 'wood', look: 'range', light: true, slice: true, x: s.x, z: s.z, r: foot + 0.1, h: hTop,
      range: bamboo.add(geos, (i) => i > 0), colliders: [], broken: { range: stumps.add([mergeGeometries(stubs)]), r: 0 },
      leafy: 0.5, lift: 0, hp: 0.5, cover: false, topples: true, wreck: false,
    });
    stats.bundles++;
    if (straggler) stats.stragglers++;
  }

  // ---- canes lying where they fell (light pieces that break where they lie)
  for (let i = 0, made = 0; i < 4000 && made < G.fallen; i++) {
    const a = rng() * TAU, r = range(rng, G.r0 + 1, G.out - 1);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    const len = range(rng, 3.5, 8), sp = rng() < 0.65 ? 'dry' : pickSpecies(rng), S = SPECIES[sp];
    const geos = bambooStalkOf(rng, 0, 0, len, L, sp, { r: range(rng, S.r[0], S.r[1]) * thinK(), lean: [0, 0], sides: G.sides, segK: G.segK, sprays: Math.round(rng() * 1.4) });
    const yaw = rng() * TAU, up = range(rng, 0, 0.08);
    for (const g of geos) {
      g.rotateZ(-(Math.PI / 2 - up));
      g.rotateY(yaw);
      g.translate(x, 0.05, z);
      g.computeVertexNormals();
      g.attributes.aSway.array.fill(0);
      g.attributes.aAO.array.fill(0.62);
    }
    const cx = x + Math.cos(yaw) * len * 0.5, cz = z - Math.sin(yaw) * len * 0.5;
    breakables.push({
      kind: 'bambooLitter', species: sp, mat: 'wood', look: 'range', light: true, x: cx, z: cz, r: Math.min(1.1, len * 0.3), h: 0.3,
      range: bamboo.add(geos, (k) => k > 0), colliders: [], leafy: 0.1, lift: 0, hp: 0.5, cover: false, topples: false, wreck: false,
    });
    stats.fallen++;
    made++;
  }

  // ---- the static wall beyond (its own mesh, no shadow; colliders at its inner edge keep the hero in)
  const W = G.wall, wcell = 1.5, wgrid = new Set();
  for (let i = 0, made = 0; i < 30000 && made < W.n; i++) {
    const a = rng() * TAU, r = G.out + Math.pow(rng(), 1.25) * (W.out - G.out);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const k = Math.floor(x / wcell) * 4096 + Math.floor(z / wcell);
    if (onPath(x, z) || Math.hypot(x - bf.x, z - bf.z) < 4 || wgrid.has(k)) continue;
    wgrid.add(k);
    stalkAt.push([x, z]);
    const sp = pickSpecies(rng), S = SPECIES[sp];
    wallGeos.push(...bambooStalkOf(rng, x, z, heightAt(x, z) * range(rng, 0.9, 1.1), L, sp, { r: range(rng, S.r[0], S.r[1]) * thinK(), far: true, sides: 3 }));
    if (r < 26) colliders.add(x, z, 0.3, 'trunk');
    stats.wall++;
    made++;
  }
  return stats;
}

