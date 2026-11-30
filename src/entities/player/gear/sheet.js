import { skirtSheet, tatterStrip, foldLines, ribbonCrease, lerp, sheetOffset, sheetEdge, mergeGeometries } from '../heroGeo.js';

// Cloth builders the outfits share (gear/README.md): one streamer sheet (hangSheet) and a skirt of
// coat panels on the pelvis (panelSkirt). Each returns the handle the animator springs (anim.js
// _streamers / _coat), so an item only describes its cloth as data. Build-time only (they allocate).

/**
 * One cloth sheet on the streamer springs, hung from `parent` (any joint: the chest, an upper arm,
 * the head). `ctx` = the item's build context ({ joint, mesh }). `d`:
 *   at [x, y, z]   the root, in parent space
 *   ry             the outer face's direction (rad about Y: 0 = his front, π = straight back)
 *   w [root, seam, hem], len [upper, lower] (m)
 *   out            the resting outward flare (tan of the angle; anim.js _streamers)
 *   wrap           the radius the sheet curves round at its root (sheet mode)
 *   lag (0.5), max (1.45 rad), arm? (1 / 2: hung on the right / left upper arm)
 *   inMax?         how far a segment may swing IN toward the wearer (rad; a number or [root, tip];
 *                  negative = always at least that far out). Not applied lying (anim.js)
 *   hemFrom? (1)   0..1 down the lower segment where `mats.hem` takes over from `mats.face`
 *   fadeFrom?      0..hemFrom (or a rising list): from here to hemFrom the lower segment is in `mats.fade` (a
 *                  material, or a list as long: steps between the face and the hem); the change to the hem
 *                  runs along a torn line (`tear`, m: 0.03), the ones into the steps barely ragged (a torn edge
 *                  there read as another layer's hem)
 *   ribbon?        a narrow ribbon (tatterStrip) instead of a curved sheet; `fork` splits its tip;
 *                  `crease` = the drawn crease's phase (default seed × 0.7)
 *   floor?         rolling or falling, its ends stay over the grass (anim.js; a head ribbon, a long scarf)
 *   pleat? (1), foldK? (1)  the drawn pleats' strength and the folds' depth (a smoother drape below 1)
 *   foldW? (0.11)  a fold's width at the hem (m): fewer, broader folds above it
 *   foldMid? (0.5) the drawn folds' middle: lower, the lit side of each fold is the broader and its shadow the narrower
 *   edge?          { s: -1 | 1, w: 0..1, mat? }: down that edge of the lower segment (its local -X / +X), a band `w`
 *                  of its width in `mats.fade` (or the fade's first), above the hem: the worn grey reaching up the
 *                  sheet's outer edge
 *   foldUp? (1)    the upper segment's folds deeper by this (and twice that at the root)
 *   irr? (0)       0..1: irregular folds and fold lines (different widths and depths, wandering and fanning down the
 *                  sheet, a broad billow), as cloth hangs, not even pleats
 *   upper? (true)  false: the upper segment not drawn (a sheet hung under another, only its lower half seen)
 *   stiff?, lagS?  [upper, lower]: the segments' spring stiffness and trail (× anim.js's; a heavy top, a free hem)
 *   follow?, phi?  the index (in the outfit's streamers, an earlier one) of a sheet whose swing this one takes: panels
 *                  of one cloak that move as one cloth (anim.js), `phi` (rad, + = his left) how far round the cloak's
 *                  curve from that sheet this one hangs; `lagF` (1/s) its lower half eased toward that swing at this rate
 *                  (a little behind it) instead of taking it at once
 *   seed           the folds' and the tears' seed
 * `mats` = { face, back | null, hem, fade? }: the outer face, the inner face (a BackSide material, or null
 * for a ribbon in a DoubleSide one), the pale hem, the step between them. Returns the streamer record.
 */
export function hangSheet({ joint, mesh }, parent, d, mats) {
  const base = joint(parent, d.at[0], d.at[1], d.at[2]);
  base.rotation.y = d.ry; // local +Z = the sheet's outer face, +X = across it
  const [w0, w1, w2] = d.w, [L0, L1] = d.len, seed = d.seed ?? 1;
  const hf = d.hemFrom ?? 1;
  const s0 = joint(base);
  const s1 = joint(s0, 0, -L0, 0);
  const put = (j, g, m) => {
    mesh(j, g, m);
    if (mats.back) mesh(j, g, mats.back);
  };
  if (d.ribbon) {
    const cr = d.crease ?? seed * 0.7;
    put(s0, foldLines(tatterStrip(L0 + 0.01, w0, { tip: false, curl: 0.05, seed }), ribbonCrease(w0, cr)), mats.face);
    put(s1, foldLines(tatterStrip(L1, w1, { fork: !!d.fork, tip: true, curl: 0.12, seed: seed + 5 }), ribbonCrease(w1, cr + 1.3)), hf < 1 ? mats.hem : mats.face);
  } else {
    // drawn folds fanning down the sheet (as on the cloak's sheets, shroud.js)
    const nF = Math.max(1, Math.round(w2 / (d.foldW ?? 0.11))) + 0.5, ph = seed * 0.37, pk = d.pleat ?? 1, fk = d.foldK ?? 1;
    const wAt = (dd) => (dd < L0 ? lerp(w0, w1, dd / L0) : lerp(w1, w2, Math.min(1, (dd - L0) / L1)));
    const pleat = (d0) => (x, y, z, u, gy) => {
      const dd = d0 - gy, w = wAt(dd);
      const f = Math.PI * 2 * nF * (u / w + 0.5 + 0.05 * Math.sin(dd * 8 + ph * 1.7)) + ph + Math.PI;
      const ir = d.irr ?? 0, g = f + ir * (1.1 * Math.sin((u / w) * 3.3 + dd * 2.1 + ph) + 0.6 * Math.sin(dd * 5.3 - ph));
      return (d.foldMid ?? 0.5) + 0.62 * pk * (Math.sin(g) + 0.3 * Math.sin(g * 2.3 + 1.7) + 0.35 * ir * Math.sin(g * 0.47 + dd * 3)) - 0.9 * Math.max(0, 1 - dd / 0.14);
    };
    const ir = d.irr ?? 0;
    // (`foldUp`: the upper segment's folds deeper, from the root: a full drape off the shoulders, not a flat back)
    const fu = d.foldUp ?? 1;
    if (d.upper !== false) put(s0, foldLines(skirtSheet(L0, w0, w1, d.wrap, 0.25, 0, seed, [0.004 * fk * fu * 2, 0.018 * fk * fu, nF, ph, ir]), pleat(0)), mats.face);
    // (the lower segment's folds start as deep as the upper's end, so no step shows where they meet)
    const R1 = d.wrap + 0.25 * L0, fold = [0.018 * fk * fu, 0.04 * fk * Math.max(1, fu * 0.5), nF, ph, ir];
    // the stretches down the lower segment: the face, the fade steps, the hem
    const fm = mats.fade ? [].concat(mats.fade) : [], ff = d.fadeFrom != null && fm.length ? [].concat(d.fadeFrom).slice(0, fm.length).map((f) => Math.min(f, hf)) : [];
    const tj = ff.length ? d.tear ?? 0.03 : 0, cuts = [0, ...ff, hf, 1], ms = [mats.face, ...fm.slice(0, ff.length), mats.hem];
    const jag = (t) => (!tj || t <= 0 || t >= 1 ? 0 : Math.abs(t - hf) < 1e-6 ? tj : 0.014);
    // (`edge`: the stretches above the hem split across their width, a band down the outer edge in the fade's cloth)
    const E = d.edge, eM = E ? E.mat ?? fm[0] : null;
    const bands = E && eM ? (E.s < 0 ? [[0, E.w, eM], [E.w, 1, null]] : [[0, 1 - E.w, null], [1 - E.w, 1, eM]]) : [[0, 1, null]];
    for (let k = 0; k < ms.length; k++) {
      const t0 = Math.max(0, cuts[k]), t1 = Math.min(1, cuts[k + 1]);
      if (!(t1 > t0)) continue;
      const hem = ms[k] === mats.hem;
      for (const [b0, b1, bm] of hem ? [[0, 1, null]] : bands) {
        put(s1, foldLines(skirtSheet(L1, w1, w2, R1, 0.25, 0.008, seed + 7, fold, t0, t1, 0, w1, 0, 16, [jag(t0), jag(t1)], b0 === 0 && b1 === 1 ? null : [b0, b1]), pleat(L0)), bm ?? ms[k]);
      }
    }
  }
  const im = d.inMax;
  return {
    segs: [s0, s1], len: d.len, out: d.out, lag: d.lag ?? 0.5, max: d.max ?? 1.45, w: d.w, arm: d.arm ?? 0,
    wrap: d.ribbon ? 0.02 : d.wrap,
    floor: !!d.floor,
    inMax: im == null ? undefined : typeof im === 'number' ? [im, im] : im,
    stiff: d.stiff, lagS: d.lagS, follow: d.follow, phi: d.phi ?? 0, lagF: d.lagF, runFlap: d.runFlap,
  };
}

/**
 * A skirt of coat panels hung on the pelvis (the animator's `coat`, anim.js _coat): each panel is
 * an anchor on the pelvis yawed to `az` → an upper and a lower sheet → its torn strips. `PANELS` =
 * panel defs: az, w [top, join, hem], len [upper, lower], strips (lengths), fork, out, flare, edge
 * (piping down that edge: ±1), skew, slant (COAT_PANELS in wanderer.js); and, read here only,
 * `hemFrom` (0..1 down the lower sheet where the pale hem takes over; default none), `fadeFrom` (with the option
 * `fade`, a material: from here to hemFrom a step between the coat and the hem, along torn lines) and `stripHem`
 * (the torn strips in the hem's ink, not the coat's), `mat` (a HERO_INK name: the panel's cloth, not the coat); the animator
 * also reads `breeze` / `idleFlare` (a panel's own idle stir). `seed` varies the folds and tears.
 * Returns { coat }.
 */
export function panelSkirt({ pelvis, M, DIM, mesh, joint }, PANELS, { seed = 0, fade = null } = {}) {
  const coat = [];
  PANELS.forEach((Pn, i) => {
    const sa = Math.sin(Pn.az), ca = Math.cos(Pn.az);
    const R0 = 1 / Math.hypot(sa / DIM.coatR, ca / (DIM.coatR * 0.69)) + Pn.out * 0.5;
    const anchor = joint(pelvis, sa * R0, DIM.coatY, ca * R0);
    anchor.rotation.y = Pn.az; // local +Z = outward, +X = tangent
    const s0 = joint(anchor);
    const sk = Pn.skew ?? 0, w0 = Pn.w[0], sl = Pn.slant ?? 0;
    const nF = Math.max(1, Math.round(Pn.w[2] / 0.09)) + 0.5, fph = i * 2.3 + 0.4;
    const L0 = Pn.len[0], L1 = Pn.len[1];
    const wAt = (d) => (d < L0 ? lerp(Pn.w[0], Pn.w[1], d / L0) : lerp(Pn.w[1], Pn.w[2], Math.min(1, (d - L0) / L1)));
    const pleat = (d0) => (x, y, z, u, gy) => {
      const d = d0 - gy, w = wAt(d);
      const s = (u - sheetOffset(w, w0, sk)) / w + 0.5;
      const ph = Math.PI * 2 * nF * (s + 0.04 * Math.sin(d * 8 + i * 1.3)) + fph + Math.PI;
      return 0.5 + 0.6 * Math.sin(ph) - 0.9 * Math.max(0, 1 - d / 0.1);
    };
    const cone = Pn.cone ?? 0.25; // (how fast the skirt widens down its length: m out per m down; `jag`: the hem's raggedness, m)
    const face = (Pn.mat && M[Pn.mat]) || M.coat; // (`mat`: a panel in another cloth, by HERO_INK name: a tabard)
    const g0 = foldLines(skirtSheet(L0, Pn.w[0], Pn.w[1], R0, cone, 0, 81 + seed + i, [0.002, 0.008, nF, fph], 0, 1, sk, w0), pleat(0));
    mesh(s0, g0, face);
    mesh(s0, g0, M.lining);
    const s1 = joint(s0, 0, -L0, 0);
    const R1 = R0 + cone * L0, hf = Pn.hemFrom ?? 1;
    const ff = Pn.fadeFrom != null && fade ? Math.min(Pn.fadeFrom, hf) : hf, tj = ff < hf ? Pn.tear ?? 0.025 : 0;
    const bjOf = (t0, t1) => [t0 <= ff + 1e-6 ? 0.006 : tj, t1 <= ff + 1e-6 ? 0.006 : tj].map((v) => (tj ? v : 0));
    const lower = (t0, t1) => foldLines(skirtSheet(L1, Pn.w[1], Pn.w[2], R1, cone, Pn.jag ?? 0.006, 91 + seed + i, [0.008, 0.016, nF, fph], t0, t1, sk, w0, sl, 16, bjOf(t0, t1)), pleat(L0));
    for (const [t0, t1, m] of [[0, Math.min(1, ff), face], [Math.max(0, ff), Math.min(1, hf), fade], [Math.max(0, hf), 1, M.hem]]) {
      if (!(t1 > t0)) continue;
      const g1 = lower(t0, t1);
      mesh(s1, g1, m);
      mesh(s1, g1, M.lining);
    }
    if (Pn.edge) {
      mesh(s0, sheetEdge(L0, Pn.w[0], Pn.w[1], R0, Pn.edge, 1, cone, sk, w0), M.piping);
      mesh(s1, sheetEdge(L1, Pn.w[1], Pn.w[2], R1, Pn.edge, 1, cone, sk, w0), M.piping);
    }
    // (`inlay` { mat, off, dashes: [[s0, s1, t0, t1], ...] }: short strokes on the lower sheet in another cloth, on
    // its folds, `off` m out from it; mirrored across it when the panel's edge is on its other side (edge < 0))
    if (Pn.inlay && M[Pn.inlay.mat]) {
      const I = Pn.inlay, mir = (Pn.edge ?? 1) < 0;
      const parts = I.dashes.map(([a0, a1, t0, t1]) => {
        const sr = mir ? [1 - a1, 1 - a0] : [a0, a1];
        return skirtSheet(L1, Pn.w[1], Pn.w[2], R1, cone, 0, 91 + seed + i, [0.008, 0.016, nF, fph], t0, t1, sk, w0, sl, 1, 0, sr).translate(0, 0, I.off ?? 0.004);
      });
      mesh(s1, mergeGeometries(parts), M[Pn.inlay.mat]);
    }
    const strips = [];
    const n = Pn.strips.length, R2 = R1 + cone * L1, wr = Pn.w[2] / Math.max(1, n);
    for (let k = 0; k < n; k++) {
      const sk01 = (k + 0.5) / n;
      const u = (sk01 - 0.5) * Pn.w[2] + sheetOffset(Pn.w[2], w0, sk);
      const a = u / R2;
      const sj = joint(s1, Math.sin(a) * R2, -L1 - sl * (sk < 0 ? 1 - sk01 : sk01), (Math.cos(a) - 1) * R2);
      sj.rotation.y = a;
      const sw = Math.max(0.06, wr * 0.9);
      // (`stripHem`: the torn strips in the pale hem's ink, as the rags of a hem that is pale itself)
      mesh(sj, tatterStrip(Pn.strips[k], sw, { fork: !!Pn.fork[k], curl: 0.2, seed: 3000 + seed + i * 31 + k * 7 }), Pn.stripHem ? M.hem : M.coat);
      strips.push({ joint: sj, len: Pn.strips[k], rest: a, phase: (i * 1.9 + k * 2.1) % (Math.PI * 2) });
    }
    coat.push({ anchor, segs: [s0, s1], def: Pn, strips, len: [L0, L1 + sl + (n ? Math.max(...Pn.strips) * 0.8 : 0)], r0: R0 });
  });
  return { coat };
}
