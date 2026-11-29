// The move checks' metrics (moveChecks.mjs; opt-in, report-only): numbers for the five things the owner sees
// in a move, computed from a RECORD (moveRecord.mjs). No pass / fail bars live here: each metric says only
// which way is worse when that is known (`bad`: 'hi' | 'lo' | null), and the bars are fitted later from the
// owner's ratings (moveChecks.mjs --ratings). Every metric is explained in moveChecks.README.md.
//
// Frames: the WORLD points; "rel" = a point minus the root's position (the body's motion with his turning
// in it, his travel over the ground out of it); "body" = rel turned into the root's facing (his own frame:
// a turn of the whole body is out of it too). Hit-stop frames are dropped before anything is measured.
export const DT = 1 / 60;
const DEG = 180 / Math.PI;
export const STILL = 0.9; // m/s: a joint slower than this reads as held at the game camera (motionAudit.mjs)
export const STILL_REL = 0.2; // the wyrm: a part slower than this part of its own strike reads as held (motionAudit.mjs)
const SNAP = 4.5; // m/s: a hold that ends with a joint this fast within 3 frames ends in a snap
const FROZEN = 0.02; // m: a joint whose whole path in his own frame is shorter than this never moved
const HOLDPTS = ['hand', 'wrL', 'head', 'pelvis', 'elR', 'elL']; // the held pose's points (motionAudit.mjs HOLD)
const POPPTS = ['hand', 'tip', 'wrL', 'elR', 'elL', 'knR', 'knL', 'anR', 'anL', 'head', 'chest', 'pelvis'];

// the GAME camera (src/core/config.js camera, cameraRig.js): fixed yaw looking north (−z), pitched 58° down,
// 36 m from the focus, a 32° vertical field of view, 16:9; read at 720p. The actor stands at the focus.
export function makeCamera(THREE, CONFIG, { height = 720 } = {}) {
  const c = CONFIG.camera;
  const cam = new THREE.PerspectiveCamera(c.fov, 16 / 9, c.near, c.far);
  cam.position.set(0, Math.sin(c.pitch), Math.cos(c.pitch)).multiplyScalar(c.distance);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  const W = (height * 16) / 9, v = new THREE.Vector3();
  const view = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
  const pxPerM = height / (2 * c.distance * Math.tan((c.fov * Math.PI) / 360));
  return {
    pitch: c.pitch, distance: c.distance, fov: c.fov, height, pxPerM, view: [view.x, view.y, view.z],
    /** world [x,y,z] → screen px [x, y] (y down) */
    px(p) { v.set(p[0], p[1], p[2]).project(cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * height]; },
  };
}
// the facings a move is drawn at (his yaw: 0 = facing south, toward the camera). GAME: the hero mostly faces
// north into the arena (his back to the lens), a boss faces south toward him (his front to the lens)
export const FACINGS = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };
export const gameFacing = (actor) => (actor === 'hero' ? 'N' : 'S');

// ------------------------------------------------------------------------------------------ helpers
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist = (a, b) => len(sub(a, b));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ang3 = (a, b, c) => { const u = nrm(sub(a, b)), w = nrm(sub(c, b)); return Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) * DEG; };
const rotY = (p, th) => { const c = Math.cos(th), s = Math.sin(th); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
const r2 = (x, n = 2) => (x == null || !Number.isFinite(x) ? null : +x.toFixed(n));
const median = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => { const s = a.filter(Number.isFinite); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; };
const maxOf = (a) => { const s = a.filter(Number.isFinite); return s.length ? Math.max(...s) : null; };
const minOf = (a) => { const s = a.filter(Number.isFinite); return s.length ? Math.min(...s) : null; };
const pearson = (x, y) => {
  const n = Math.min(x.length, y.length);
  if (n < 4) return null;
  const mx = mean(x.slice(0, n)), my = mean(y.slice(0, n));
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; a += dx * dy; b += dx * dx; c += dy * dy; }
  return b > 1e-12 && c > 1e-12 ? a / Math.sqrt(b * c) : null;
};
// a segment's closest approach to another (sampled, as swordAudit.mjs)
const segSeg = (a0, a1, b0, b1) => {
  let best = 9;
  const ab = sub(b1, b0), L = dot(ab, ab);
  for (let i = 0; i <= 16; i++) {
    const p = add(a0, sub(a1, a0).map((x) => (x * i) / 16));
    const t = L > 1e-9 ? Math.max(0, Math.min(1, dot(sub(p, b0), ab) / L)) : 0;
    best = Math.min(best, dist(p, add(b0, ab.map((x) => x * t))));
  }
  return best;
};
// 2D: convex hull and the signed distance of a point from it (< 0 = inside)
function hull(P) {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function hullDist(H, q) {
  let inside = true, best = Infinity;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length];
    const ex = b[0] - a[0], ey = b[1] - a[1], L = ex * ex + ey * ey;
    const t = L > 1e-9 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / L)) : 0;
    best = Math.min(best, Math.hypot(q[0] - a[0] - ex * t, q[1] - a[1] - ey * t));
    if (ex * (q[1] - a[1]) - ey * (q[0] - a[0]) < 0) inside = false;
  }
  return H.length < 3 ? best : inside ? -best : best;
}

// ------------------------------------------------------------------------------------------ the metrics
/** The metric catalogue: key → { group, unit, bad: 'hi' | 'lo' | null, what }. moveChecks.README.md explains each. */
export const METRICS = {
  // 1 stiff or robotic
  peakSpread: { group: 'stiff', unit: 's', bad: 'lo', what: 'spread of the chain links’ peak-speed times in a strike (hips turn, chest turn, shoulder, elbow, hand, tip)' },
  curveSim: { group: 'stiff', unit: 'r', bad: 'hi', what: 'how alike the links’ speed curves are in a strike (mean Pearson r)' },
  holdSnap: { group: 'stiff', unit: 'share', bad: null, what: 'share of the move held dead still that ends in a snap' },
  stillShare: { group: 'stiff', unit: 'share', bad: null, what: 'share of the move with every tracked joint slower than 0.9 m/s (his frame)' },
  elbowRange: { group: 'stiff', unit: 'deg', bad: 'lo', what: 'the sword elbow’s range of bend through the move' },
  kneeRange: { group: 'stiff', unit: 'deg', bad: 'lo', what: 'the smaller of the two knees’ range of bend' },
  frozen: { group: 'stiff', unit: 'joints', bad: 'hi', what: 'tracked points that never move (path < 2 cm in his own frame)' },
  // 2 no weight or power
  order: { group: 'weight', unit: '0-1', bad: 'lo', what: 'peaks in the order hips, chest, hand, tip (share of the three pairs in order)' },
  lead: { group: 'weight', unit: 's', bad: 'lo', what: 'the hips’ peak ahead of the tip’s (s; < 0 = the tip first)' },
  sink: { group: 'weight', unit: 'm', bad: 'lo', what: 'the pelvis lower at the contact than in his ready stance' },
  shift: { group: 'weight', unit: 'm', bad: 'lo', what: 'the pelvis carried toward the target from the windup start to the contact (world)' },
  antic: { group: 'weight', unit: 'm', bad: 'lo', what: 'the tip drawn back against the strike before it (m)' },
  anticT: { group: 'weight', unit: 's', bad: 'lo', what: 'time the tip spends moving against the strike in the windup' },
  follow: { group: 'weight', unit: 'm', bad: 'lo', what: 'the tip’s path past the contact until it slows to a quarter of its contact speed' },
  contrast: { group: 'weight', unit: 'x', bad: 'lo', what: 'tip speed at the contact over its mean speed in the windup' },
  tipV: { group: 'weight', unit: 'm/s', bad: null, what: 'the tip’s speed at the contact (body motion, travel out)' },
  planted: { group: 'weight', unit: 'feet', bad: 'lo', what: 'feet planted at the contact (0-2)' },
  // 3 hard to read (the game camera, 720p)
  held: { group: 'read', unit: 's', bad: 'lo', what: 'the longest held stretch of the windup (motionAudit.mjs `held`)' },
  clearTip: { group: 'read', unit: 'px', bad: 'lo', what: 'the tip’s distance outside the body’s outline on screen at the contact (< 0 = in front of / behind the body)' },
  clearHand: { group: 'read', unit: 'px', bad: 'lo', what: 'the sword hand’s distance outside the body’s outline at the contact' },
  clearHeld: { group: 'read', unit: 'px', bad: 'lo', what: 'the tip’s distance outside the outline in the held windup pose' },
  bladePx: { group: 'read', unit: 'px', bad: 'lo', what: 'the blade’s on-screen length at the contact' },
  bladeFore: { group: 'read', unit: '0-1', bad: 'lo', what: 'that length over the blade’s length laid flat to the screen (1 = full, 0 = a dot)' },
  bladeVert: { group: 'read', unit: 'deg', bad: null, what: 'the blade’s on-screen angle from upright at the contact (0 = an upright bar, 90 = level)' },
  depth: { group: 'read', unit: 'share', bad: 'hi', what: 'share of the tip’s strike motion along the lens’ line (invisible)' },
  strokePx: { group: 'read', unit: 'px', bad: 'lo', what: 'the tip’s on-screen path in the strike (held end, or windup start, to 0.1 s past the contact)' },
  // 4 broken anatomy
  elbowWrong: { group: 'anatomy', unit: 'deg', bad: 'hi', what: 'the worst bend of either elbow the wrong way (past straight)' },
  kneeWrong: { group: 'anatomy', unit: 'deg', bad: 'hi', what: 'the worst bend of either knee the wrong way' },
  wrist: { group: 'anatomy', unit: 'deg', bad: 'hi', what: 'the widest forearm-to-blade angle (the hero’s rule: ≤ 60)' },
  wristOver: { group: 'anatomy', unit: 'share', bad: 'hi', what: 'share of the move with that angle past 60°' },
  armReach: { group: 'anatomy', unit: 'x', bad: null, what: 'the sword arm’s shoulder-to-hand span over its bones’ length, smallest (a collapsed arm)' },
  bone: { group: 'anatomy', unit: 'x', bad: 'hi', what: 'the worst change of an arm or leg bone’s length from the first frame (rigid bones: 0)' },
  gapHead: { group: 'anatomy', unit: 'm', bad: 'lo', what: 'the blade’s closest pass to his head, minus its radius (< 0 = through it)' },
  gapBody: { group: 'anatomy', unit: 'm', bad: 'lo', what: 'the blade’s closest pass to his torso, minus its radius' },
  freeIn: { group: 'anatomy', unit: 'm', bad: 'hi', what: 'the free hand’s deepest point inside the torso' },
  cross: { group: 'anatomy', unit: 'm', bad: 'lo', what: 'the feet’s side-by-side gap along his hips at the worst (< 0 = crossed)' },
  neckYaw: { group: 'anatomy', unit: 'deg', bad: 'hi', what: 'the head turned off the chest, worst' },
  neckPitch: { group: 'anatomy', unit: 'deg', bad: 'hi', what: 'the head tipped up or down off the chest, worst' },
  twist: { group: 'anatomy', unit: 'deg', bad: 'hi', what: 'the chest turned off the hips, worst' },
  slide: { group: 'anatomy', unit: 'm', bad: 'hi', what: 'planted feet sliding over the ground (summed, outside dashes and leaps)' },
  // 5 joins
  popIn: { group: 'joins', unit: 'mm/f²', bad: 'hi', what: 'the largest pop (a point’s second difference) in the move’s first frames (its blend in)' },
  popOut: { group: 'joins', unit: 'mm/f²', bad: 'hi', what: '... in its last frames and the blend back to the ready stance' },
  popJoin: { group: 'joins', unit: 'mm/f²', bad: 'hi', what: '... at the joins between its beats (a string’s blow into the next, a chained hit into the next)' },
  popMax: { group: 'joins', unit: 'mm/f²', bad: 'hi', what: 'the largest pop anywhere in the move (and where)' },
  jumpV: { group: 'joins', unit: 'm/s', bad: 'hi', what: 'the worst one-frame change of the sword hand’s velocity at the joins and the ends' },
};
export const GROUPS = ['stiff', 'weight', 'read', 'anatomy', 'joins'];

/** A record's rows: one for the move (a hero combo: one per hit, and one per join). */
export function measureRecord(rec, cam) {
  if (rec.fail) return [{ actor: rec.actor, move: rec.move, fail: rec.fail }];
  if (rec.actor === 'hero' && rec.move === 'combo') {
    const rows = rec.beats.map((b, k) => {
      const sub = { ...rec, move: `hit${k + 1}_${b.clip}`, iStart: b.iStart, iEnd: k === rec.beats.length - 1 ? rec.iEnd : b.iEnd, beats: [b], joins: [] };
      return measure(sub, cam);
    });
    for (const j of rec.joins) {
      const a = rec.beats[j.from], b = rec.beats[j.to];
      const sub = { ...rec, move: `join${j.from + 1}to${j.to + 1}`, iStart: a.iImpact, iEnd: b.iImpact, beats: [], joins: [{ i: j.i }], joinOnly: true };
      rows.push(measure(sub, cam));
    }
    return rows;
  }
  if (rec.actor === 'hero' && rec.move === 'single') return [measure({ ...rec, move: `single_${rec.beats[0]?.clip ?? 'hit'}` }, cam)];
  return [measure(rec, cam)];
}

function measure(rec, cam) {
  // hit-stop frames out (a freeze frame's tiny dt fakes speeds); index maps kept
  const keep = [], map = new Map();
  rec.frames.forEach((f, i) => { if (!f.hs) { map.set(i, keep.length); keep.push(f); } });
  const near = (i) => { for (let k = i; k < rec.frames.length; k++) if (map.has(k)) return map.get(k); for (let k = i; k >= 0; k--) if (map.has(k)) return map.get(k); return 0; };
  const F = keep;
  const i0 = near(rec.iStart), i1 = near(rec.iEnd);
  const beats = rec.beats.filter((b) => !b.feint).map((b) => ({ ...b, iStart: near(b.iStart), iImpact: near(b.iImpact), iEnd: near(b.iEnd) }));
  const joins = rec.joins.map((j) => near(j.i));
  const n = F.length;
  const yaw0 = F[i0].yaw;
  const rel = (i, k) => sub(F[i].pts[k], F[i].P);
  const body = (i, k) => rotY(rel(i, k), -F[i].yaw);
  const speedRel = (i, k) => (i > 0 ? dist(rel(i, k), rel(i - 1, k)) / DT : 0);
  const speedBody = (i, k) => (i > 0 ? dist(body(i, k), body(i - 1, k)) / DT : 0);
  const air = (i) => F[i].air || (i > 0 && F[i - 1].air);
  const jumped = (i) => F[i].jump || F[i - 1].jump || (i > 1 && F[i - 2].jump);
  const row = { actor: rec.actor, move: rec.move, form: rec.form, frames: i1 - i0 + 1, secs: r2((i1 - i0 + 1) * DT), beats: beats.length, scale: r2(rec.scale), blade: !!rec.hasBlade, note: rec.note ?? null, m: {}, at: {} };
  const M = row.m;
  // the ready stance: the frame before the move (its pelvis height, its pose)
  const ready = Math.max(0, i0 - 1);

  // ---------------------------------------------------------------- joins (every row)
  const pop = (i) => {
    // the largest second difference (mm a frame²) of a tracked point (rel) or the root (world), at frame i
    if (i < 2 || i >= n || jumped(i)) return [0, ''];
    let best = 0, k0 = '';
    for (const k of POPPTS) {
      const a = rel(i, k), b = rel(i - 1, k), c = rel(i - 2, k);
      const j = len([a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1], a[2] - 2 * b[2] + c[2]]) * 1000;
      if (j > best) { best = j; k0 = k; }
    }
    if (air(i) || F[i - 2].air) return [best, k0]; // (the root's own jolt only on the ground)
    const a = F[i].P, b = F[i - 1].P, c = F[i - 2].P;
    const jr = len([a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1], a[2] - 2 * b[2] + c[2]]) * 1000;
    if (jr > best) { best = jr; k0 = 'root'; }
    return [best, k0];
  };
  const popIn = (lo, hi) => { let b = 0, k = '', at = 0; for (let i = Math.max(2, lo); i <= Math.min(n - 1, hi); i++) { const [j, kk] = pop(i); if (j > b) { b = j; k = kk; at = i; } } return [b, k, at]; };
  const vJump = (i) => {
    if (i < 2 || i >= n || jumped(i)) return 0;
    const a = rel(i, 'hand'), b = rel(i - 1, 'hand'), c = rel(i - 2, 'hand');
    return len([a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1], a[2] - 2 * b[2] + c[2]]) / DT;
  };
  const vJumpIn = (lo, hi) => { let b = 0; for (let i = Math.max(2, lo); i <= Math.min(n - 1, hi); i++) b = Math.max(b, vJump(i)); return b; };
  const label = (i) => `${F[i]?.label ?? ''} @${r2((i - i0) * DT)}s`;
  if (rec.joinOnly) {
    const j = joins[0];
    const [pj, pk, pat] = popIn(j - 3, j + 3);
    M.popJoin = r2(pj, 1);
    M.jumpV = r2(vJumpIn(j - 3, j + 3), 1);
    row.at.popJoin = `${pk} ${label(pat)}`;
    const [pm, pmk, pmat] = popIn(i0, i1);
    M.popMax = r2(pm, 1);
    row.at.popMax = `${pmk} ${label(pmat)}`;
    return row;
  }
  {
    const [a, ak, aat] = popIn(i0 - 2, i0 + 3);
    const [b, bk, bat] = popIn(i1 - 3, Math.min(n - 1, i1 + 20));
    const [c, ck, cat] = popIn(i0, i1);
    M.popIn = r2(a, 1); row.at.popIn = `${ak} ${label(aat)}`;
    M.popOut = r2(b, 1); row.at.popOut = `${bk} ${label(bat)}`;
    M.popMax = r2(c, 1); row.at.popMax = `${ck} ${label(cat)}`;
    let pj = 0, pjk = '', pjat = 0, jv = Math.max(vJumpIn(i0 - 2, i0 + 3), vJumpIn(i1 - 3, Math.min(n - 1, i1 + 20)));
    const js = [...joins, ...beats.slice(1).map((b) => b.iStart)];
    for (const j of js) { const [x, xk, xat] = popIn(j - 3, j + 3); if (x > pj) { pj = x; pjk = xk; pjat = xat; } jv = Math.max(jv, vJumpIn(j - 3, j + 3)); }
    M.popJoin = js.length ? r2(pj, 1) : null;
    if (js.length) row.at.popJoin = `${pjk} ${label(pjat)}`;
    M.jumpV = r2(jv, 1);
  }

  // ---------------------------------------------------------------- stiff (move-wide)
  {
    let still = 0, holdSnap = 0, run = 0;
    const mv = [];
    for (let i = i0; i <= i1; i++) { let m = 0; for (const k of HOLDPTS) m = Math.max(m, speedBody(i, k)); mv.push(m); }
    for (let k = 0; k < mv.length; k++) {
      if (mv[k] < STILL) { still++; run++; continue; }
      if (run >= 6 && mv.slice(k, k + 3).some((x) => x > SNAP)) holdSnap += run;
      run = 0;
    }
    M.stillShare = r2(still / mv.length);
    M.holdSnap = r2(holdSnap / mv.length);
    let eMin = 180, eMax = 0, kR = [180, 0], kL = [180, 0];
    for (let i = i0; i <= i1; i++) {
      const p = F[i].pts;
      const e = ang3(p.shR, p.elR, p.foreEnd ?? p.hand);
      eMin = Math.min(eMin, e); eMax = Math.max(eMax, e);
      const a = ang3(p.hipR, p.knR, p.anR), b = ang3(p.hipL, p.knL, p.anL);
      kR = [Math.min(kR[0], a), Math.max(kR[1], a)]; kL = [Math.min(kL[0], b), Math.max(kL[1], b)];
    }
    M.elbowRange = r2(eMax - eMin, 0);
    M.kneeRange = r2(Math.min(kR[1] - kR[0], kL[1] - kL[0]), 0);
    row.at.elbowRange = `${Math.round(eMin)}-${Math.round(eMax)}`;
    const PT = ['pelvis', 'chest', 'head', 'shR', 'elR', 'hand', 'tip', 'shL', 'elL', 'wrL', 'knR', 'anR', 'knL', 'anL'];
    const fz = [];
    for (const k of PT) { let path = 0; for (let i = i0 + 1; i <= i1; i++) path += dist(body(i, k), body(i - 1, k)); if (path < FROZEN) fz.push(k); }
    M.frozen = fz.length;
    if (fz.length) row.at.frozen = fz.join(',');
  }

  // ---------------------------------------------------------------- anatomy (move-wide)
  {
    let bladeN = 0, elW = 0, knW = 0, wr = 0, wrO = 0, reach = 9, bone = 0, gh = 9, gb = 9, fin = -9, cross = 9, ny = 0, np = 0, tw = 0, slide = 0;
    const L0 = (() => { const p = F[i0].pts; return [dist(p.shR, p.elR), dist(p.elR, p.foreEnd ?? p.hand), dist(p.shL, p.elL), dist(p.hipR, p.knR), dist(p.knR, p.anR), dist(p.hipL, p.knL), dist(p.knL, p.anL)]; })();
    let lo = [9, 9];
    for (let i = i0; i <= i1; i++) { lo[0] = Math.min(lo[0], F[i].pts.anR[1] - F[i].ground); lo[1] = Math.min(lo[1], F[i].pts.anL[1] - F[i].ground); }
    for (let i = i0; i <= i1; i++) {
      const f = F[i], p = f.pts;
      // (a hinge's wrong way: the lower bone on the wrong side of the upper's front; bend = 180 − interior)
      const eb = [180 - ang3(p.shR, p.elR, p.foreEnd ?? p.hand), 180 - ang3(p.shL, p.elL, p.wrL)];
      if (f.elz[0] < -0.05) elW = Math.max(elW, eb[0]);
      if (f.elz[1] < -0.05) elW = Math.max(elW, eb[1]);
      const kb = [180 - ang3(p.hipR, p.knR, p.anR), 180 - ang3(p.hipL, p.knL, p.anL)];
      if (f.knz[0] > 0.05) knW = Math.max(knW, kb[0]);
      if (f.knz[1] > 0.05) knW = Math.max(knW, kb[1]);
      if (rec.hasBlade && f.inHand !== false) {
        bladeN++;
        const w = Math.acos(Math.max(-1, Math.min(1, dot(nrm(sub(p.foreEnd ?? p.hand, p.elR)), nrm(sub(p.tip, p.guard)))))) * DEG;
        wr = Math.max(wr, w);
        if (w > 60) wrO++;
        gh = Math.min(gh, segSeg(p.guard, p.tip, p.head, p.head) - 0.15);
        gb = Math.min(gb, segSeg(p.guard, p.tip, p.pelvis, p.chest) - 0.16);
      }
      reach = Math.min(reach, dist(p.shR, p.foreEnd ?? p.hand) / (L0[0] + L0[1]));
      const Ls = [dist(p.shR, p.elR), dist(p.elR, p.foreEnd ?? p.hand), dist(p.shL, p.elL), dist(p.hipR, p.knR), dist(p.knR, p.anR), dist(p.hipL, p.knL), dist(p.knL, p.anL)];
      Ls.forEach((l, k) => { bone = Math.max(bone, Math.abs(l / L0[k] - 1)); });
      fin = Math.max(fin, 0.14 - segSeg(p.wrL, p.wrL, p.pelvis, p.chest));
      // the feet: the left's side minus the right's along the hips' left axis (the pelvis' facing turned 90°)
      const lx = [Math.cos(f.pel), 0, -Math.sin(f.pel)];
      cross = Math.min(cross, dot(sub(p.anL, p.anR), lx));
      ny = Math.max(ny, Math.abs(f.headYaw) * DEG);
      np = Math.max(np, Math.abs(f.headPitch) * DEG);
      tw = Math.max(tw, Math.abs(f.twist) * DEG);
      if (i > i0 && !air(i)) for (const [k, j] of [['anR', 0], ['anL', 1]]) {
        const a = p[k], b = F[i - 1].pts[k];
        const step = Math.hypot(a[0] - b[0], a[2] - b[2]);
        // (planted: near its lowest and slower than 1.5 m/s; a foot carried faster is in a step or a roll)
        if (a[1] - f.ground < lo[j] + 0.03 && b[1] - F[i - 1].ground < lo[j] + 0.03 && step / DT < 1.5) slide += step;
      }
    }
    M.elbowWrong = r2(elW, 0); M.kneeWrong = r2(knW, 0);
    M.wrist = bladeN ? r2(wr, 0) : null; M.wristOver = bladeN ? r2(wrO / bladeN) : null;
    if (rec.hasBlade && bladeN < i1 - i0 + 1) row.at.wrist = `sword in hand ${bladeN} of ${i1 - i0 + 1} frames`;
    M.armReach = r2(reach); M.bone = r2(bone, 3);
    M.gapHead = bladeN ? r2(gh) : null; M.gapBody = bladeN ? r2(gb) : null;
    M.freeIn = r2(Math.max(0, fin)); M.cross = r2(cross);
    M.neckYaw = r2(ny, 0); M.neckPitch = r2(np, 0); M.twist = r2(tw, 0); M.slide = r2(slide);
  }

  // ---------------------------------------------------------------- per strike: stiff / weight / read
  const strikes = [];
  // (the screen reads the DRAWN body: the lean and the draw scale on; moveRecord.mjs dpts)
  const drel = (i, k) => sub(F[i].dpts?.[k] ?? F[i].pts[k], F[i].P);
  const pxRel = (i, k, fy) => cam.px(rotY(drel(i, k), fy - yaw0));
  const outline = (i, fy) => hull(['head', 'shL', 'shR', 'chest', 'pelvis', 'hipL', 'hipR'].map((k) => pxRel(i, k, fy)));
  const girth = 0.12 * (rec.drawScale || 1) * cam.pxPerM; // the body's half-girth beyond its joints (px)
  const facing = gameFacing(rec.actor);
  for (const b of beats) {
    if (b.iImpact <= b.iStart) continue;
    const iS = b.iStart, iI = b.iImpact;
    // the held stretch of the windup (motionAudit.mjs: HOLD points slower than STILL in his frame)
    let run = 0, best = 0, bestEnd = iS;
    for (let i = Math.max(iS, 1); i <= iI; i++) {
      let m = 0;
      for (const k of HOLDPTS) m = Math.max(m, speedBody(i, k));
      run = m < STILL ? run + 1 : 0;
      if (run > best) { best = run; bestEnd = i; }
    }
    const iH = best >= 3 ? bestEnd : iS; // the strike from the held pose's end (or the windup's start)
    const nextStart = beats.find((x) => x.iStart > iS)?.iStart ?? Math.min(n - 1, i1 + 12);
    const w0 = iH, w1 = Math.min(n - 1, iI + 9, Math.max(iI, nextStart));
    // the chain's links: angular (hips, chest: yaw rate in the world) and linear (rel)
    const links = {
      hips: (i) => (i > 0 ? (Math.abs(wrap(F[i].pel - F[i - 1].pel)) / DT) * DEG : 0),
      chest: (i) => (i > 0 ? (Math.abs(wrap(F[i].ch - F[i - 1].ch)) / DT) * DEG : 0),
      shoulder: (i) => speedRel(i, 'shR'), elbow: (i) => speedRel(i, 'elR'), hand: (i) => speedRel(i, 'hand'), tip: (i) => speedRel(i, 'tip'),
    };
    const MIN = { hips: 40, chest: 40, shoulder: 0.4, elbow: 0.6, hand: 0.8, tip: 1.0 }; // below: the link did not move in this strike
    const curves = {}, peakT = {};
    for (const [k, f] of Object.entries(links)) {
      const c = [];
      for (let i = w0; i <= w1; i++) c.push(f(i));
      curves[k] = c;
      let m = -1, mi = 0;
      c.forEach((x, j) => { if (x > m) { m = x; mi = j; } });
      peakT[k] = m >= MIN[k] ? (mi + w0 - iI) * DT : null; // s relative to the contact
    }
    const ts = Object.values(peakT).filter((x) => x != null);
    const peakSpread = ts.length >= 3 ? Math.max(...ts) - Math.min(...ts) : null;
    const ks = Object.keys(curves).filter((k) => peakT[k] != null);
    const rs = [];
    for (let a = 0; a < ks.length; a++) for (let c = a + 1; c < ks.length; c++) { const r = pearson(curves[ks[a]], curves[ks[c]]); if (r != null) rs.push(r); }
    const pairs = [['hips', 'chest'], ['chest', 'hand'], ['hand', 'tip']].filter(([a, c]) => peakT[a] != null && peakT[c] != null);
    const order = pairs.length ? pairs.reduce((s, [a, c]) => s + (peakT[a] < peakT[c] - 1e-6 ? 1 : Math.abs(peakT[a] - peakT[c]) < 1e-6 ? 0.5 : 0), 0) / pairs.length : null;
    const lead = peakT.hips != null && peakT.tip != null ? peakT.tip - peakT.hips : null;
    // weight: the pelvis' sink and its carry toward the target
    const fwd = [Math.sin(F[iS].yaw), 0, Math.cos(F[iS].yaw)];
    const sink = F[ready].pts.pelvis[1] - F[ready].P[1] - (F[iI].pts.pelvis[1] - F[iI].P[1]);
    const shift = dot(sub(F[iI].pts.pelvis, F[iS].pts.pelvis), fwd);
    // the strike's direction: the tip's velocity at the contact (rel)
    const vAt = (i) => sub(rel(Math.min(n - 1, i + 1), 'tip'), rel(Math.max(0, i - 1), 'tip')).map((x) => x / (2 * DT));
    const u = nrm(vAt(iI));
    let antic = 0, anticT = 0;
    const tip0 = rel(iS, 'tip');
    for (let i = iS + 1; i <= iI; i++) {
      antic = Math.max(antic, -dot(sub(rel(i, 'tip'), tip0), u));
      if (dot(sub(rel(i, 'tip'), rel(i - 1, 'tip')), u) < 0) anticT += DT;
    }
    let tipV = 0;
    for (let i = Math.max(1, iI - 2); i <= Math.min(n - 1, iI + 2); i++) tipV = Math.max(tipV, speedRel(i, 'tip'));
    let follow = 0;
    for (let i = iI + 1; i < Math.min(n, nextStart + 1, i1 + 20); i++) { const sp = speedRel(i, 'tip'); if (sp < 0.25 * tipV) break; follow += sp * DT; }
    let wsum = 0, wn = 0;
    for (let i = iS + 1; i < iI; i++) { wsum += speedRel(i, 'tip'); wn++; }
    const contrast = wn ? tipV / Math.max(0.05, wsum / wn) : null;
    // feet planted at the contact: an ankle near its lowest and slow
    let planted = 0;
    for (const k of ['anR', 'anL']) {
      let lo = 9;
      for (let i = i0; i <= i1; i++) lo = Math.min(lo, F[i].pts[k][1] - F[i].ground);
      const y = F[iI].pts[k][1] - F[iI].ground;
      const sp = iI > 0 ? Math.hypot(F[iI].pts[k][0] - F[iI - 1].pts[k][0], F[iI].pts[k][2] - F[iI - 1].pts[k][2]) / DT : 0;
      if (y < lo + 0.04 && sp < 0.6) planted++;
    }
    // read: on screen, at the game facing and the four
    const read = {};
    for (const [fk, fy] of Object.entries(FACINGS)) {
      const H0 = outline(iI, fy);
      const cTip = hullDist(H0, pxRel(iI, 'tip', fy)) - girth, cHand = hullDist(H0, pxRel(iI, 'hand', fy)) - girth;
      const cHeld = hullDist(outline(iH, fy), pxRel(iH, 'tip', fy)) - girth;
      const g = pxRel(iI, 'guard', fy), t = pxRel(iI, 'tip', fy);
      const bp = Math.hypot(t[0] - g[0], t[1] - g[1]);
      const bvert = Math.abs(Math.atan2(t[0] - g[0], -(t[1] - g[1]))) * DEG;
      let stroke = 0, along = 0, tot = 0;
      for (let i = w0 + 1; i <= Math.min(n - 1, iI + 6); i++) {
        const a = pxRel(i, 'tip', fy), c = pxRel(i - 1, 'tip', fy);
        stroke += Math.hypot(a[0] - c[0], a[1] - c[1]);
        const d3 = rotY(sub(drel(i, 'tip'), drel(i - 1, 'tip')), fy - yaw0);
        along += Math.abs(dot(d3, cam.view));
        tot += len(d3);
      }
      const bl = rec.hasBlade && F[iI].inHand !== false;
      read[fk] = { clearTip: cTip, clearHand: cHand, clearHeld: cHeld, bladePx: bl ? bp : null, bladeFore: bl ? bp / (rec.bladeLen * (rec.drawScale || 1) * cam.pxPerM) : null, bladeVert: bl ? (bvert > 90 ? 180 - bvert : bvert) : null, depth: tot > 1e-6 ? along / tot : null, strokePx: stroke };
    }
    strikes.push({ tell: b.tell, peakSpread, curveSim: rs.length ? mean(rs) : null, order, lead, sink, shift, antic, anticT, follow, contrast, tipV, planted, held: best * DT, peakT, read });
  }
  // a move's strike numbers: its worst strike for a metric whose bad side is known, else the median
  const agg = (k, get) => {
    const vals = strikes.map(get).filter((x) => x != null && Number.isFinite(x));
    if (!vals.length) return null;
    const bad = METRICS[k].bad;
    return bad === 'hi' ? Math.max(...vals) : bad === 'lo' ? Math.min(...vals) : median(vals);
  };
  for (const k of ['peakSpread', 'curveSim', 'order', 'lead', 'sink', 'shift', 'antic', 'anticT', 'follow', 'contrast', 'tipV', 'planted', 'held']) M[k] = r2(agg(k, (s) => s[k]), k === 'planted' ? 0 : 2);
  for (const k of ['clearTip', 'clearHand', 'clearHeld', 'bladePx', 'bladeFore', 'bladeVert', 'depth', 'strokePx']) {
    M[k] = r2(agg(k, (s) => s.read[facing][k]), ['clearTip', 'clearHand', 'clearHeld', 'bladePx', 'strokePx', 'bladeVert'].includes(k) ? 0 : 2);
    // ... and its worst over the four facings (JSON only)
    row.four ??= {};
    row.four[k] = r2(agg(k, (s) => { const xs = Object.values(s.read).map((r) => r[k]).filter((x) => x != null); if (!xs.length) return null; const bad = METRICS[k].bad; return bad === 'hi' ? Math.max(...xs) : bad === 'lo' ? Math.min(...xs) : median(xs); }), 2);
  }
  row.strikes = strikes.map((s) => ({ tell: s.tell, held: r2(s.held), peakT: Object.fromEntries(Object.entries(s.peakT).map(([k, x]) => [k, r2(x)])), tipV: r2(s.tipV, 1), antic: r2(s.antic), follow: r2(s.follow), order: r2(s.order), sink: r2(s.sink), clearTip: r2(s.read[facing].clearTip, 0), bladeVert: r2(s.read[facing].bladeVert, 0), depth: r2(s.read[facing].depth) }));
  return row;
}

// ------------------------------------------------------------------------------------------ the spread
/** Per metric over `rows`: min / median / max, the provisional good set's range, Tukey outliers on the bad side. */
export function spread(rows, isGood) {
  const out = {};
  for (const [k, d] of Object.entries(METRICS)) {
    const all = rows.filter((r) => !r.fail && r.m[k] != null && Number.isFinite(r.m[k]));
    const v = all.map((r) => r.m[k]).sort((a, b) => a - b);
    if (!v.length) continue;
    const q = (p) => { const x = (v.length - 1) * p, lo = Math.floor(x), hi = Math.ceil(x); return v[lo] + (v[hi] - v[lo]) * (x - lo); };
    const q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1;
    const loF = q1 - 1.5 * iqr, hiF = q3 + 1.5 * iqr;
    const good = all.filter(isGood).map((r) => r.m[k]);
    const out1 = all.filter((r) => (d.bad === 'hi' ? r.m[k] > hiF : d.bad === 'lo' ? r.m[k] < loF : r.m[k] > hiF || r.m[k] < loF) && iqr > 0);
    out[k] = { n: v.length, min: v[0], med: q(0.5), max: v[v.length - 1], q1, q3, fence: d.bad === 'hi' ? hiF : d.bad === 'lo' ? loF : [loF, hiF], good: good.length ? [Math.min(...good), median(good), Math.max(...good)] : null, outliers: out1.map((r) => `${r.actor}/${r.move}`) };
  }
  return out;
}
