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
 *   mid?           [k0, k1]: each segment split at that share of its length (0: not), its lower part on a joint of its
 *                  own (the record's `mids`), so the animator bends the sheet there (anim.js _capeBend, `capeBend`: the
 *                  sheet's own numbers) instead of turning each half as one plate; the hem's points and what hangs
 *                  under the upper half go on the lower parts (`hemJ` / `hemOff`, `mids[0]` / `midOff`)
 *   rag?           { amp, seed, streaks, fold }: the worn hem's top edge (`hemFrom`) torn unevenly: long and short
 *                  tongues (`amp`, a share of the lower segment), a different line on each sheet, and `streaks` narrow
 *                  tongues of the grey reaching up into the black; `fold` (0..1): that share of it follows the sheet's
 *                  own folds instead, the grey reaching up along each raised fold and the black down each valley
 *   hemJag? (0.008) how ragged the bottom edge is (m)
 *   cloth?         { u, turn, dd }: the cloth billows in the vertex shader (render/materials.js aCloth, anim.js _capeBend):
 *                  every piece tagged with how far down the cloth it is and where across the whole cloak (`u` m: this
 *                  sheet's offset round it), `turn` (rad) how far this sheet's frame is turned from the cloak's middle (the
 *                  billow goes one way for the whole cloak), `dd` m down the cloth where it hangs from (a
 *                  sheet hung under another)
 *   fray?          [m, seed]: its lower half's side edges bitten in row by row, small high up, larger toward the hem
 *   wear?          { from, k }: patches of the hem's grey worn up into the cloth above the hem, along its raised folds,
 *                  thinning out up to `from` (a share of the lower half above `hemFrom`); `k` how much of each fold
 * `mats` = { face, back | null, hem, fade? }: the outer face, the inner face (a BackSide material, or null
 * for a ribbon in a DoubleSide one), the pale hem, the step between them. Returns the streamer record.
 */
export function hangSheet({ joint, mesh }, parent, d, mats) {
  const base = joint(parent, d.at[0], d.at[1], d.at[2]);
  base.rotation.y = d.ry; // local +Z = the sheet's outer face, +X = across it
  const [w0, w1, w2] = d.w, [L0, L1] = d.len, seed = d.seed ?? 1;
  const hf = d.hemFrom ?? 1;
  const s0 = joint(base);
  // (`mid`: the halves split, their lower parts on joints of their own)
  const k0 = d.ribbon ? 0 : d.mid?.[0] ?? 0, k1 = d.ribbon ? 0 : d.mid?.[1] ?? 0;
  const m0 = k0 > 0 ? joint(s0, 0, -k0 * L0, 0) : null;
  const s1 = joint(m0 ?? s0, 0, -(m0 ? 1 - k0 : 1) * L0, 0);
  const m1 = k1 > 0 ? joint(s1, 0, -k1 * L1, 0) : null;
  const put = (j, g, m) => {
    mesh(j, g, m);
    if (mats.back) mesh(j, g, mats.back);
  };
  // (`cloth`: aCloth from the piece's own build coordinates, aGUV (x across, y down its segment): `d0` the segment's top
  // down the cloth)
  const CL = d.cloth;
  const tag = (g, d0) => {
    if (!CL) return g;
    const G = g.attributes.aGUV, n = G.count, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      a[i * 4] = d0 - G.getY(i) + (CL.dd ?? 0);
      a[i * 4 + 1] = G.getX(i) + (CL.u ?? 0);
      a[i * 4 + 2] = 1;
      a[i * 4 + 3] = CL.turn ?? 0;
    }
    g.setAttribute('aCloth', new g.attributes.position.constructor(a, 4));
    return g;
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
    if (d.upper !== false) {
      const up = (a, b) => tag(foldLines(skirtSheet(L0, w0, w1, d.wrap, 0.25, 0, seed, [0.004 * fk * fu * 2, 0.018 * fk * fu, nF, ph, ir], a, b), pleat(0)), 0);
      if (m0) {
        put(s0, up(0, k0), mats.face);
        put(m0, up(k0, 1).translate(0, k0 * L0, 0), mats.face);
      } else put(s0, up(0, 1), mats.face);
    }
    // (the lower segment's folds start as deep as the upper's end, so no step shows where they meet)
    const R1 = d.wrap + 0.25 * L0, fold = [0.018 * fk * fu, 0.04 * fk * Math.max(1, fu * 0.5), nF, ph, ir];
    // the stretches down the lower segment: the face, the fade steps, the hem
    const fm = mats.fade ? [].concat(mats.fade) : [], ff = d.fadeFrom != null && fm.length ? [].concat(d.fadeFrom).slice(0, fm.length).map((f) => Math.min(f, hf)) : [];
    const tj = ff.length ? d.tear ?? 0.03 : 0, cuts0 = [0, ...ff, hf, 1], ms0 = [mats.face, ...fm.slice(0, ff.length), mats.hem];
    // (`mid`: a cut at k1 too, inside a stretch, plain (no torn line, the two parts the same cloth))
    const cuts = [], ms = [], plain = new Set();
    for (let k = 0; k < ms0.length; k++) {
      cuts.push(cuts0[k]);
      ms.push(ms0[k]);
      if (m1 && k1 > cuts0[k] + 1e-6 && k1 < cuts0[k + 1] - 1e-6) {
        cuts.push(k1);
        ms.push(ms0[k]);
        plain.add(k1);
      }
    }
    cuts.push(1);
    const jag = (t) => (!tj || t <= 0 || t >= 1 || plain.has(t) ? 0 : Math.abs(t - hf) < 1e-6 ? tj : 0.014);
    // (`rag`: the hem's top edge moved per column: a few long waves, a different line on each sheet, and narrow
    // streaks of the grey worn up; in t of the lower segment, + down. Both stretches that meet there move alike)
    const RG = d.rag && tj ? d.rag : null;
    // (the lower segment's own fold wave at height tf, as skirtSheet draws it: + a raised fold)
    const fw = Math.PI * 2 * nF;
    const foldWave = (sx, tf) => (ir > 0
      ? (0.55 * Math.sin(sx * fw + ph + 0.9 * Math.sin(sx * 3.1 + tf * 2.2 + ph)) + 0.3 * Math.sin(sx * fw * 1.7 + ph * 2.3 - tf * 1.6) + 0.5 * Math.sin(sx * Math.PI * 1.8 + ph * 0.7) * (0.5 + tf)) * ir + Math.sin(sx * fw + ph) * (1 - ir)
      : Math.sin(sx * fw + ph));
    const rag = RG
      ? (() => {
        const q = (n) => {
          const v = Math.sin((RG.seed ?? seed) * 91.7 + n * 47.3) * 43758.5453;
          return v - Math.floor(v);
        };
        const p1 = q(1) * 6.28, p2 = q(2) * 6.28, p3 = q(3) * 6.28, st = Array.from({ length: RG.streaks ?? 0 }, (_, n) => [0.1 + 0.8 * q(10 + n), 0.025 + 0.03 * q(20 + n), 0.8 + 0.6 * q(30 + n)]);
        const lo = Math.max(ff.length ? ff[ff.length - 1] + 0.06 : 0, k1 > 0 ? k1 + 0.04 : 0) - hf, hi = 0.9 - hf;
        // (`fold`: the fold wave at the hem's line)
        const wave = (sx) => foldWave(sx, hf);
        const fk = RG.fold ?? 0;
        return (sx) => {
          let v = RG.amp * (1 - fk) * (0.5 * Math.sin(sx * 6.28 * 1.15 + p1) + 0.32 * Math.sin(sx * 6.28 * 2.7 + p2) + 0.2 * Math.sin(sx * 6.28 * 5.3 + p3));
          if (fk > 0) {
            const w = wave(sx), n = 0.7 + 0.3 * Math.sin(sx * 6.28 * 1.6 + p2);
            v += RG.amp * fk * n * (w > 0 ? -1.15 * Math.pow(Math.min(1.2, w), 0.8) : 0.55 * Math.min(1, -w));
          }
          for (const [c, w, h] of st) v -= RG.amp * h * Math.max(0, 1 - Math.abs(sx - c) / w);
          return Math.min(hi, Math.max(lo, v));
        };
      })()
      : null;
    const shift = (t0, t1) => (rag && (Math.abs(t0 - hf) < 1e-6 || Math.abs(t1 - hf) < 1e-6) ? [Math.abs(t0 - hf) < 1e-6 ? rag : null, Math.abs(t1 - hf) < 1e-6 ? rag : null] : null);
    // (`vee` { f, u0 }: the cloth longer or shorter column by column, f(m round the whole cloak: u0 - u, a sheet's local +X
    // runs back toward his spine round the cloak) m at the hem, from the
    // lower half's split down (heroGeo skirtSheet `vee`), so a cloak's hem can run to a V without a cut)
    const VE = d.vee ? { f: d.vee.f, u0: d.vee.u0 ?? 0, from: k1 > 0 ? k1 : 0 } : null;
    const cols = rag ? 22 : 16, gopt = d.fray || VE ? { rowsK: d.fray ? 1.6 : 1, fray: d.fray, vee: VE } : null;
    // (`edge`: the stretches above the hem split across their width, a band down the outer edge in the fade's cloth)
    const E = d.edge, eM = E ? E.mat ?? fm[0] : null;
    const bands = E && eM ? (E.s < 0 ? [[0, E.w, eM], [E.w, 1, null]] : [[0, 1 - E.w, null], [1 - E.w, 1, eM]]) : [[0, 1, null]];
    for (let k = 0; k < ms.length; k++) {
      const t0 = Math.max(0, cuts[k]), t1 = Math.min(1, cuts[k + 1]);
      if (!(t1 > t0)) continue;
      const hem = ms[k] === mats.hem;
      const on = m1 && t0 >= k1 - 1e-6 ? m1 : s1, dy = on === m1 ? k1 * L1 : 0;
      for (const [b0, b1, bm] of hem ? [[0, 1, null]] : bands) {
        put(on, tag(foldLines(skirtSheet(L1, w1, w2, R1, 0.25, d.hemJag ?? 0.008, seed + 7, fold, t0, t1, 0, w1, 0, cols, [jag(t0), jag(t1)], b0 === 0 && b1 === 1 ? null : [b0, b1], shift(t0, t1), gopt), pleat(L0)), L0).translate(0, dy, 0), bm ?? ms[k]);
      }
    }
    // (`wear`: the hem's grey worn up in patches along the raised folds: a thin copy of the cloth over that stretch, 3 mm
    // out, kept only where the fold stands high enough, the bar rising with the height above the hem, so the patches
    // thin out upward and the line between the black and the grey breaks up)
    const WR = d.wear;
    if (WR && hf < 1) {
      const ta = Math.max(ff.length ? ff[ff.length - 1] + 0.04 : 0.04, hf - WR.from, m1 ? k1 + 0.01 : 0), tb = Math.min(0.97, hf + 0.12);
      const on = m1 ? m1 : s1, dy = on === m1 ? k1 * L1 : 0;
      const g = foldLines(skirtSheet(L1, w1, w2, R1, 0.25, 0, seed + 7, fold, ta, tb, 0, w1, 0, 26, 0, null, null, { rowsK: 3, vee: VE }), pleat(L0));
      const src = g.index ? g.toNonIndexed() : g, Pp = src.attributes.position, G = src.attributes.aGUV, keep = [];
      const q = (n) => {
        const v = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      for (let t = 0; t < Pp.count / 3; t++) {
        const a = 3 * t, u = (G.getX(a) + G.getX(a + 1) + G.getX(a + 2)) / 3, y = (G.getY(a) + G.getY(a + 1) + G.getY(a + 2)) / 3;
        const yv = VE ? y + VE.f(VE.u0 - u) * Math.max(0, Math.min(1, (-y / (L1 + 0.02) - VE.from) / (1 - VE.from))) : y;
        const tt = Math.min(1, Math.max(0, -yv / (L1 + 0.02))), w = lerp(w1, w2, tt), sx = u / w + 0.5;
        // (the bar: low at the hem's line, out of reach `from` above it; a little noise so the patches' edges wander)
        const up = Math.max(0, (hf + (rag ? rag(sx) : 0) - tt) / WR.from), bar = 0.15 + 1.05 * up + 0.25 * (q(Math.round(sx * 40) + Math.round(tt * 60) * 41) - 0.5);
        if (foldWave(sx, tt) * (WR.k ?? 1) > bar) keep.push(a, a + 1, a + 2);
      }
      if (keep.length) {
        const out = new src.constructor();
        for (const name in src.attributes) {
          const A = src.attributes[name], k = A.itemSize, arr = new A.array.constructor(keep.length * k);
          keep.forEach((v, i) => {
            for (let c = 0; c < k; c++) arr[i * k + c] = A.array[v * k + c];
          });
          out.setAttribute(name, new A.constructor(arr, k, A.normalized));
        }
        out.translate(0, dy, 0.003);
        put(on, tag(out, L0), mats.hem);
      }
    }
  }
  const im = d.inMax;
  return {
    segs: [s0, s1], len: d.len, out: d.out, lag: d.lag ?? 0.5, max: d.max ?? 1.45, w: d.w, arm: d.arm ?? 0,
    wrap: d.ribbon ? 0.02 : d.wrap,
    floor: !!d.floor,
    inMax: im == null ? undefined : typeof im === 'number' ? [im, im] : im,
    stiff: d.stiff, lagS: d.lagS, follow: d.follow, phi: d.phi ?? 0, lagF: d.lagF, runFlap: d.runFlap, side: d.side, wob: d.wob,
    // (`mid`: the parts' joints and how far down their segment each hangs)
    mids: m0 || m1 ? [m0, m1] : undefined, midK: m0 || m1 ? [k0, k1] : undefined, capeBend: d.capeBend,
    hemJ: m1 ?? s1, hemOff: m1 ? k1 * L1 : 0, midOff: m0 ? k0 * L0 : 0,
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
