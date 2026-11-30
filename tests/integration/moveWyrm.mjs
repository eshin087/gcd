// The move checks for the Cinder Wyrm (moveChecks.mjs; opt-in, report-only). The wyrm is a creature on its
// own rig (dragon/rig: points in `rig.pt`, a simulated tail and neck), not the hero's skeleton, so it gets a
// SUBSET of the metrics, the ones that mean the same on four legs: the chain's overlap and order (per striking
// part: claw ← elbow ← shoulder ← chest ← hips; snout ← head ← neck base ← chest; tail tip ← tail middle ←
// hips), the held windup, the draw-back, the follow-through, the contrast, the screen metrics, the pops and the
// planted feet's slide. The rest (elbows, wrists, the blade, the human ranges of the neck) do not apply.
// The method is integ.mjs `wyrmmotion` / motionAudit.mjs makeWyrmAudit: each attack started with the brain's
// startAction from a settled wyrm in its phase, the hero placed where the move wants him, AI off.

const DT = 1 / 60;
const FAR = new Set(['breath', 'fireball', 'charge', 'leap']);
const BACK = new Set(['tail', 'tailLash', 'pivotLash', 'rearGuard']);

let cache = null;
async function mods(H) {
  if (cache) return cache;
  const { ATTACKS } = await H.imp('src/entities/dragon/attacks.js');
  const { TUNING, SCALE } = await H.imp('src/entities/dragon/tuning.js');
  cache = { ATTACKS, TUNING, SCALE };
  return cache;
}
// (moveChecks.mjs awaits this module once before any call; the sync API reads the cache)
export async function prime(H) { await mods(H); }

export function wyrmMoves(H) {
  if (!cache) throw new Error('moveWyrm: prime(H) first');
  const { ATTACKS, TUNING } = cache;
  return Object.keys(ATTACKS).filter((n) => !n.startsWith('__')).map((n) => ({ name: n, form: Math.max(1, TUNING.attacks?.[n]?.phase ?? ATTACKS[n].phase ?? 1) }));
}

export function recordWyrm(H, name) {
  const { ATTACKS, TUNING, SCALE } = cache;
  if (!ATTACKS[name]) return { actor: H.LEVELS[0].id, move: name, fail: 'no such attack' };
  const SIZE = SCALE / 1.25;
  const G = H.build(H.LEVELS[0].id);
  const { game } = G;
  const d = game.dragon, p = game.player;
  G.run(0.3);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  p.debug.noRiposte = true;
  G.run(0.6);
  for (let i = 0; i < 480 && !(!d.brain.action && d.state === 'combat'); i++) G.tick(DT);
  const ph = Math.max(1, TUNING.attacks?.[name]?.phase ?? ATTACKS[name].phase ?? 1);
  if (d.phase !== ph) d.enterPhase(ph);
  d.hazards?.clear?.();
  d.brood?.clear?.();
  const place = () => {
    const a = d.yaw + (BACK.has(name) ? Math.PI * 0.9 : 0.1), r = (FAR.has(name) ? 11 : 5.5) * SIZE;
    p.debug.teleport(d.position.x + Math.sin(a) * r, d.position.z + Math.cos(a) * r);
    p.yaw = Math.atan2(d.position.x - p.position.x, d.position.z - p.position.z);
    game.mouseGround.set(d.position.x, 0, d.position.z);
  };
  place();
  G.tick(DT);
  const beats = [];
  const at0 = d.announceTell.bind(d);
  d.announceTell = (a, b) => { if (a.name === name) beats.push({ t0: game.time, imp: game.time + b.impactIn, part: b.part, wi: b.wi, tell: b.tell }); return at0(a, b); };
  const frames = [];
  const arr = (v) => [v.x, v.y, v.z];
  const push = (label) => {
    const pt = d.rig.pt, tl = d.rig.tail;
    const pts = {
      snout: arr(pt.snout), head: arr(pt.head), neckBase: arr(pt.neckBase), chest: arr(pt.chest), hips: arr(pt.hips),
      tailMid: arr(tl.p[Math.round(tl.n / 2)]), tailTip: arr(tl.p[tl.n]),
    };
    pt.arms.forEach((a, k) => { pts[`shoulder${k}`] = arr(a.shoulder); pts[`elbow${k}`] = arr(a.elbow); pts[`wrist${k}`] = arr(a.wrist); pts[`claw${k}`] = arr(a.toe); });
    pt.legs.forEach((l, k) => { pts[`hip${k}`] = arr(l.hip); pts[`knee${k}`] = arr(l.knee); pts[`ankle${k}`] = arr(l.ankle); pts[`foot${k}`] = arr(l.toe); });
    pt.wings.forEach((w, k) => { pts[`wingElbow${k}`] = arr(w.elbow); pts[`wing${k}`] = arr(w.knuckles[1] ?? w.wrist); });
    frames.push({ t: game.time, label, P: [d.position.x, d.position.y, d.position.z], yaw: d.yaw, pts, air: d.position.y > 0.05, hs: game.hitstopTimer > 0 || game.dt < 0.5 * DT, ground: 0 });
  };
  for (let i = 0; i < 6; i++) { G.tick(DT); push('before'); }
  d.brain.startAction(ATTACKS[name]);
  const iStart = frames.length;
  let iEnd = -1, after = -1;
  for (let i = 0; i < Math.round(18 / DT); i++) {
    game.mouseGround.set(d.position.x, 0, d.position.z);
    G.tick(DT);
    p.debug.heal();
    const inAct = !!d.brain.action && d.brain.action.name === name;
    if (!inAct && after < 0) { after = 0; iEnd = frames.length - 1; }
    if (after >= 0 && after++ >= 24) break;
    push(inAct ? (d.brain.action?.phase ?? 'move') : 'after');
  }
  d.announceTell = at0;
  if (iEnd < 0) iEnd = frames.length - 1;
  const idx = (t) => { const i = frames.findIndex((f) => f.t >= t - 1e-6); return i < 0 ? iEnd : i; };
  const key = (b) => (b.part === 'claw' ? `claw${b.wi ?? 0}` : b.part === 'wing' ? `wing${b.wi ?? 0}` : b.part === 'wings' ? 'wing0' : b.part === 'tailTip' ? 'tailTip' : b.part === 'forefeet' || b.part === 'wrists' ? 'claw0' : ['snout', 'head', 'mouth'].includes(b.part) ? 'snout' : 'chest');
  return {
    actor: H.LEVELS[0].id, move: name, kind: 'wyrm', form: ph, scale: SCALE, frames, iStart, iEnd,
    beats: beats.map((b) => ({ iStart: idx(b.t0), iImpact: idx(b.imp), tell: b.tell, part: key(b) })).filter((b) => b.iImpact > b.iStart),
  };
}

const CHAIN = (part) => {
  if (/^claw(\d)/.test(part)) { const k = part.slice(-1); return ['hips', 'chest', `shoulder${k}`, `elbow${k}`, `claw${k}`]; }
  if (part === 'snout') return ['chest', 'neckBase', 'head', 'snout'];
  if (part === 'tailTip') return ['hips', 'tailMid', 'tailTip'];
  if (/^wing(\d)/.test(part)) { const k = part.slice(-1); return ['chest', `wingElbow${k}`, `wing${k}`]; }
  return ['hips', 'chest', 'neckBase', 'head'];
};

/** The wyrm's rows (one per attack): the metrics that apply to it, the same keys as the humanoids'. */
export function measureWyrm(rec, cam, MX) {
  if (rec.fail) return [{ actor: rec.actor, move: rec.move, fail: rec.fail }];
  const F = rec.frames.filter((f) => !f.hs);
  const near = (i) => { const t = rec.frames[Math.min(i, rec.frames.length - 1)].t; const k = F.findIndex((f) => f.t >= t - 1e-6); return k < 0 ? F.length - 1 : k; };
  const i0 = near(rec.iStart), i1 = near(rec.iEnd), n = F.length;
  const S = rec.scale;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = (a) => { const l = len(a) || 1; return a.map((x) => x / l); };
  const rotY = (p, th) => { const c = Math.cos(th), s = Math.sin(th); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
  const rel = (i, k) => sub(F[i].pts[k], F[i].P);
  const sp = (i, k) => (i > 0 ? len(sub(rel(i, k), rel(i - 1, k))) / DT : 0);
  const r2 = (x, d = 2) => (x == null || !Number.isFinite(x) ? null : +x.toFixed(d));
  const yaw0 = F[i0].yaw;
  const row = { actor: rec.actor, move: rec.move, kind: 'wyrm', form: rec.form, frames: i1 - i0 + 1, secs: r2((i1 - i0 + 1) * DT), beats: rec.beats.length, scale: r2(S), blade: false, note: 'the wyrm: a subset of the metrics', m: {}, at: {} };
  const M = row.m;
  // pops (mm a frame², on the wyrm's scale: divided by SCALE so a 1.9x creature reads like a man)
  const PP = ['snout', 'head', 'chest', 'hips', 'claw0', 'claw1', 'foot0', 'foot1', 'tailTip'];
  const pop = (i) => {
    if (i < 2 || i >= n || F[i].air || F[i - 1].air) return [0, ''];
    let b = 0, kk = '';
    for (const k of PP) { const a = rel(i, k), c = rel(i - 1, k), e = rel(i - 2, k); const j = (len([a[0] - 2 * c[0] + e[0], a[1] - 2 * c[1] + e[1], a[2] - 2 * c[2] + e[2]]) * 1000) / S; if (j > b) { b = j; kk = k; } }
    return [b, kk];
  };
  const popIn = (lo, hi) => { let b = 0, k = '', at = 0; for (let i = Math.max(2, lo); i <= Math.min(n - 1, hi); i++) { const [j, kk] = pop(i); if (j > b) { b = j; k = kk; at = i; } } return [b, k, at]; };
  const lab = (i) => `${F[i]?.label ?? ''} @${r2((i - i0) * DT)}s`;
  { const [a, k, at] = popIn(i0 - 2, i0 + 3); M.popIn = r2(a, 1); row.at.popIn = `${k} ${lab(at)}`; }
  { const [a, k, at] = popIn(i1 - 3, Math.min(n - 1, i1 + 20)); M.popOut = r2(a, 1); row.at.popOut = `${k} ${lab(at)}`; }
  { const [a, k, at] = popIn(i0, i1); M.popMax = r2(a, 1); row.at.popMax = `${k} ${lab(at)}`; }
  const bs = rec.beats.map((b) => ({ ...b, iStart: near(b.iStart), iImpact: near(b.iImpact) }));
  if (bs.length > 1) { let b = 0, kk = '', at = 0; for (const x of bs.slice(1)) { const [j, k, a] = popIn(x.iStart - 3, x.iStart + 3); if (j > b) { b = j; kk = k; at = a; } } M.popJoin = r2(b, 1); row.at.popJoin = `${kk} ${lab(at)}`; } else M.popJoin = null;
  // stillness (a creature this size is never still: STILL m/s x its scale, as wyrmAudit)
  const STILL = MX.STILL * S;
  let still = 0;
  for (let i = i0; i <= i1; i++) { let m = 0; for (const k of ['snout', 'chest', 'claw0', 'claw1', 'tailTip']) m = Math.max(m, sp(i, k)); if (m < STILL) still++; }
  M.stillShare = r2(still / (i1 - i0 + 1));
  // the planted feet's slide, as wyrmMotion.mjs: a toe under 0.12 m this frame and the last, carried slower than
  // 2.5 m/s; the worst foot, summed; in m / SCALE
  let slide = 0;
  for (const k of ['foot0', 'foot1', 'claw0', 'claw1']) {
    let sum = 0;
    for (let i = i0 + 1; i <= i1; i++) { const a = F[i].pts[k], b = F[i - 1].pts[k]; const dx = Math.hypot(a[0] - b[0], a[2] - b[2]); if (a[1] < 0.12 && b[1] < 0.12 && dx / DT < 2.5 && dx > 0.002) sum += dx; }
    slide = Math.max(slide, sum);
  }
  M.slide = r2(slide / S);
  // per strike
  const strikes = [];
  for (const b of bs) {
    const iS = b.iStart, iI = b.iImpact, part = b.part, chain = CHAIN(part);
    let pk = 0;
    for (let i = Math.max(1, iI - 2); i <= Math.min(n - 1, iI + 6); i++) pk = Math.max(pk, sp(i, part));
    const lim = Math.max(STILL, MX.STILL_REL * pk);
    let run = 0, best = 0, end = iS;
    for (let i = Math.max(1, iS); i <= iI; i++) { let m = 0; for (const k of [part, 'chest']) m = Math.max(m, sp(i, k)); run = m < lim ? run + 1 : 0; if (run > best) { best = run; end = i; } }
    const iH = best >= 3 ? end : iS;
    const w0 = iH, w1 = Math.min(n - 1, iI + 9);
    const curves = {}, peakT = {};
    for (const k of chain) { const c = []; for (let i = w0; i <= w1; i++) c.push(sp(i, k)); curves[k] = c; let m = -1, mi = 0; c.forEach((x, j) => { if (x > m) { m = x; mi = j; } }); peakT[k] = m > 0.5 * S ? (mi + w0 - iI) * DT : null; }
    const ts = Object.values(peakT).filter((x) => x != null);
    const ks = chain.filter((k) => peakT[k] != null);
    const rs = [];
    const pear = (x, y) => { const N = x.length, mx = x.reduce((a, c) => a + c, 0) / N, my = y.reduce((a, c) => a + c, 0) / N; let a = 0, bb = 0, c = 0; for (let i = 0; i < N; i++) { a += (x[i] - mx) * (y[i] - my); bb += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return bb > 1e-12 && c > 1e-12 ? a / Math.sqrt(bb * c) : null; };
    for (let a = 0; a < ks.length; a++) for (let c = a + 1; c < ks.length; c++) { const r = pear(curves[ks[a]], curves[ks[c]]); if (r != null) rs.push(r); }
    const pairs = [];
    for (let k = 0; k + 1 < chain.length; k++) if (peakT[chain[k]] != null && peakT[chain[k + 1]] != null) pairs.push(peakT[chain[k]] < peakT[chain[k + 1]] - 1e-6 ? 1 : Math.abs(peakT[chain[k]] - peakT[chain[k + 1]]) < 1e-6 ? 0.5 : 0);
    const vAt = sub(rel(Math.min(n - 1, iI + 1), part), rel(Math.max(0, iI - 1), part));
    const u = nrm(vAt);
    let antic = 0, anticT = 0;
    const p0 = rel(iS, part);
    for (let i = iS + 1; i <= iI; i++) { antic = Math.max(antic, -dot(sub(rel(i, part), p0), u)); if (dot(sub(rel(i, part), rel(i - 1, part)), u) < 0) anticT += DT; }
    let tipV = 0;
    for (let i = Math.max(1, iI - 2); i <= Math.min(n - 1, iI + 2); i++) tipV = Math.max(tipV, sp(i, part));
    let follow = 0;
    for (let i = iI + 1; i < Math.min(n, i1 + 20); i++) { const s = sp(i, part); if (s < 0.25 * tipV) break; follow += s * DT; }
    let ws = 0, wn = 0;
    for (let i = iS + 1; i < iI; i++) { ws += sp(i, part); wn++; }
    const fy = MX.FACINGS.S;
    let stroke = 0, along = 0, tot = 0;
    for (let i = w0 + 1; i <= Math.min(n - 1, iI + 6); i++) {
      const a = cam.px(rotY(rel(i, part), fy - yaw0)), c = cam.px(rotY(rel(i - 1, part), fy - yaw0));
      stroke += Math.hypot(a[0] - c[0], a[1] - c[1]);
      const d3 = rotY(sub(rel(i, part), rel(i - 1, part)), fy - yaw0);
      along += Math.abs(dot(d3, cam.view));
      tot += len(d3);
    }
    strikes.push({ tell: b.tell, part, held: best * DT, peakSpread: ts.length >= 3 ? Math.max(...ts) - Math.min(...ts) : null, curveSim: rs.length ? rs.reduce((a, c) => a + c, 0) / rs.length : null, order: pairs.length ? pairs.reduce((a, c) => a + c, 0) / pairs.length : null, lead: peakT[chain[0]] != null && peakT[part] != null ? peakT[part] - peakT[chain[0]] : null, antic: antic / S, anticT, follow: follow / S, contrast: wn ? tipV / Math.max(0.05, ws / wn) : null, tipV: tipV / S, strokePx: stroke, depth: tot > 1e-6 ? along / tot : null, peakT });
  }
  const agg = (k) => { const v = strikes.map((s) => s[k]).filter((x) => x != null && Number.isFinite(x)); if (!v.length) return null; const bad = MX.METRICS[k].bad; return bad === 'hi' ? Math.max(...v) : bad === 'lo' ? Math.min(...v) : v.sort((a, b) => a - b)[v.length >> 1]; };
  for (const k of ['peakSpread', 'curveSim', 'order', 'lead', 'antic', 'anticT', 'follow', 'contrast', 'tipV', 'held', 'strokePx', 'depth']) M[k] = r2(agg(k), k === 'strokePx' ? 0 : 2);
  row.strikes = strikes.map((s) => ({ tell: s.tell, part: s.part, held: r2(s.held), peakT: Object.fromEntries(Object.entries(s.peakT).map(([k, x]) => [k, r2(x)])), tipV: r2(s.tipV, 1), antic: r2(s.antic), follow: r2(s.follow), order: r2(s.order), depth: r2(s.depth) }));
  return [row];
}
