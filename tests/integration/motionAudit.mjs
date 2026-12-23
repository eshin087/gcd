// A duelist boss's moves as MOTION, measured on the real rig (the method of duel.mjs MOTION and the
// rig audits of ADR-126 / ADR-203): every move triggered from the same start on a still hero, frame by
// frame. Used by sheath.mjs / fox.mjs `motion` (asserted bars) and their `audit` (a printed table).
//
// Per move:
//   hand      the fastest step of either wrist in his own frame (m a frame; a teleport reads > 0.3)
//   pop       the largest second difference of a wrist, the head, the pelvis or an ankle (m; a pop:
//             a joint that changes its speed in one frame, > ~0.12 m)
//   slide     the planted feet's travel along the ground outside a dash or a leap (m)
//   elbow     the sword arm's smallest interior angle (deg; a straight arm is 180)
// Per beat (a blow, not a feint):
//   tell, W   its tell and windup (s)
//   held      the longest stretch of the windup in which nothing tracked moves faster than STILL m/s
//             (in his frame): the readable held windup pose (s)
//   heldEnd   how long before the impact that stretch ends (s)
//   face      the angle between where he faces and the hero at the impact (deg)
//   faceTell  ... at the beat's start (deg)
//   cock      the pose in that stretch (his frame): pelvis height, the sword hand's height and reach
//
// usage: const A = makeAudit({ THREE, G, DT, place, prep }); A.measure(name, { dist, phase }) → row
export const STILL = 0.9; // m/s: a joint slower than this reads as held at the game camera
export const STILL_REL = 0.2; // the wyrm: a part slower than this part of its own strike reads as held

const TRACK = ['wrR', 'wrL', 'head', 'pelvis', 'anR', 'anL', 'elR', 'elL'];
// (the held pose is the body's: a planted foot moves in his frame while the root closes in under it)
const HOLD = ['wrR', 'wrL', 'head', 'pelvis', 'elR', 'elL'];

export function makeAudit({ THREE, G, DT, place, prep = null }) {
  const V = () => new THREE.Vector3();
  const inv = new THREE.Matrix4(), tmp = V();
  const angle = (a, b, c) => {
    const u = V().subVectors(a, b).normalize(), w = V().subVectors(c, b).normalize();
    return (Math.acos(Math.max(-1, Math.min(1, u.dot(w)))) * 180) / Math.PI;
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function sample(d) {
    const R = d.rig;
    R.root.updateMatrixWorld(true);
    inv.copy(R.root.matrixWorld).invert();
    const L = (o, x = 0, y = 0, z = 0) => tmp.set(x, y, z).applyMatrix4(o.matrixWorld).clone();
    const W = {
      shR: L(R.arms.R.upper), elR: L(R.arms.R.fore), wrR: L(R.arms.R.fore, 0, -0.26, 0),
      shL: L(R.arms.L.upper), elL: L(R.arms.L.fore), wrL: L(R.arms.L.wrist),
      anR: L(R.legs.R.foot), anL: L(R.legs.L.foot),
      head: L(R.head, 0, 0.1, 0), pelvis: L(R.pelvis),
    };
    const B = {};
    for (const k in W) B[k] = W[k].clone().applyMatrix4(inv);
    return { W, B };
  }

  /** Run `name` once and measure it. `opts`: dist (m to the hero), phase, ang (the hero's bearing off his facing), ride: the
   *  held pose is read on his hips (the body layer steps him in through the windup, ADR-boss-body: his hips dip with the step
   *  and the pose with them; how far they rode through the hold is each beat's `rode`, m). */
  function measure(name, { dist = 3, phase = 1, ang = 0, maxFrames = 900, ride = false } = {}) {
    const { game } = G;
    const d = game.dragon, p = game.player;
    p.debug.god = true;
    prep?.(G, { name, phase, dist });
    place(G, dist, ang);
    for (let i = 0; i < 30; i++) { place(G, dist, ang); G.tick(DT); }
    if (!d.debug.trigger(name)) return { name, fail: 'trigger' };
    const F = [];
    let beats = null;
    for (let i = 0; i < maxFrames; i++) {
      G.tick(DT);
      p.debug.heal();
      const a = d.brain.act;
      if (!a || a.name !== name) break;
      beats ??= a.beats.map((b) => ({ start: b.start, impact: b.impact, end: b.end, W: b.W, H: b.H, feint: !!b.feint, tell: b.def.tell ?? null, draw: !!b.def.draw, dash: !!b.def.dash, leap: !!b.def.leap || !!b.def.lift }));
      const s = sample(d);
      s.t = a.t;
      s.yaw = d.yaw;
      s.toHero = Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z);
      s.fast = Math.hypot(d.pilot?.groundVel?.x ?? 0, d.pilot?.groundVel?.z ?? 0) > 6 || d.position.y > 0.03;
      F.push(s);
      const tk = globalThis.process?.env?.GCD_TRACE;
      if (tk && s.B[tk]) { const w = s.W[tk], b = s.B[tk]; globalThis.process.stdout.write(`    t ${a.t.toFixed(3)} ${tk} own [${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)}] world [${w.x.toFixed(2)},${w.y.toFixed(2)},${w.z.toFixed(2)}] root [${d.position.x.toFixed(2)},${d.position.z.toFixed(2)}] yaw ${d.yaw.toFixed(2)} clip ${d.anim?.clip?.name ?? '-'}
`); }
    }
    if (F.length < 4 || !beats) return { name, fail: 'short', frames: F.length };
    let hand = 0, handAt = 0, pop = 0, popAt = 0, popK = '';
    for (let i = 1; i < F.length; i++) {
      for (const k of ['wrR', 'wrL']) {
        const v = F[i].B[k].distanceTo(F[i - 1].B[k]);
        if (v > hand) { hand = v; handAt = F[i].t; }
      }
      if (i > 1) for (const k of TRACK) {
        if (F[i].fast || F[i - 1].fast) continue;
        const a2 = V().copy(F[i].B[k]).addScaledVector(F[i - 1].B[k], -2).add(F[i - 2].B[k]).length();
        if (a2 > pop) { pop = a2; popAt = F[i].t; popK = k; }
      }
    }
    // the feet on the ground (world), outside a dash or a leap
    const lo = { R: 9, L: 9 }, hi = { R: 0, L: 0 }, slide = { R: 0, L: 0 };
    for (const s of F) for (const k of ['R', 'L']) { lo[k] = Math.min(lo[k], s.W['an' + k].y); hi[k] = Math.max(hi[k], s.W['an' + k].y); }
    for (let i = 1; i < F.length; i++) {
      if (F[i].fast || F[i - 1].fast) continue;
      for (const k of ['R', 'L']) {
        const a = F[i].W['an' + k], b = F[i - 1].W['an' + k];
        if (a.y < lo[k] + 0.02 && b.y < lo[k] + 0.02) slide[k] += Math.hypot(a.x - b.x, a.z - b.z);
      }
    }
    let elbow = 180;
    for (const s of F) elbow = Math.min(elbow, angle(s.B.shR, s.B.elR, s.B.wrR));
    // per beat
    const per = [];
    for (const b of beats) {
      if (b.feint) continue;
      const iS = F.findIndex((s) => s.t >= b.start - 1e-6), iI = F.findIndex((s) => s.t >= b.impact - 1e-6);
      if (iS < 0) continue;
      const i1 = iI < 0 ? F.length - 1 : iI;
      let run = 0, best = 0, bestEnd = iS;
      const own = V(), hip = V();
      for (let i = Math.max(iS, 1); i <= i1; i++) {
        let mv = 0;
        if (ride) hip.copy(F[i].B.pelvis).sub(F[i - 1].B.pelvis);
        for (const k of HOLD) mv = Math.max(mv, own.copy(F[i].B[k]).sub(F[i - 1].B[k]).sub(hip).length() / DT);
        run = mv < STILL ? run + 1 : 0;
        if (run > best) { best = run; bestEnd = i; }
      }
      const hold = F.slice(Math.max(0, bestEnd - best), bestEnd + 1).map((s) => s.B.pelvis.y);
      const c = F[Math.max(iS, bestEnd)];
      per.push({
        tell: b.tell, W: +b.W.toFixed(2), H: +(b.H ?? 0).toFixed(2), draw: b.draw,
        held: +(best * DT).toFixed(2), heldEnd: +((i1 - bestEnd) * DT).toFixed(2), rode: +(Math.max(...hold) - Math.min(...hold)).toFixed(3),
        face: Math.round((Math.abs(wrap(F[i1].toHero - F[i1].yaw)) * 180) / Math.PI),
        faceTell: Math.round((Math.abs(wrap(F[iS].toHero - F[iS].yaw)) * 180) / Math.PI),
        cock: { pel: +c.B.pelvis.y.toFixed(2), hand: +c.B.wrR.y.toFixed(2), reach: +c.B.wrR.z.toFixed(2), lhand: +c.B.wrL.y.toFixed(2) },
      });
    }
    return {
      name, frames: F.length,
      hand: +hand.toFixed(3), handAt: +handAt.toFixed(2), pop: +pop.toFixed(3), popAt: +popAt.toFixed(2), popK,
      slide: +(slide.R + slide.L).toFixed(2), lift: +Math.max(hi.R - lo.R, hi.L - lo.L).toFixed(2), elbow: Math.round(elbow),
      beats: per,
    };
  }

  /** One printed row a move, one line a beat. */
  function print(out, r) {
    if (r.fail) { out(`  ${r.name.padEnd(16)} FAIL ${r.fail}`); return; }
    out(`  ${r.name.padEnd(16)} ${String(r.frames).padStart(4)}f  hand ${r.hand.toFixed(2)} @${r.handAt}  pop ${r.pop.toFixed(2)} ${r.popK}@${r.popAt}  slide ${r.slide.toFixed(2)}  lift ${r.lift.toFixed(2)}  elbow ${r.elbow}`);
    for (const b of r.beats) out(`      ${String(b.tell ?? '-').padEnd(7)} W ${b.W.toFixed(2)}${b.H ? '+' + b.H.toFixed(2) : '     '}  held ${b.held.toFixed(2)} (ends ${b.heldEnd.toFixed(2)} before)  face ${String(b.face).padStart(3)}° (at tell ${String(b.faceTell).padStart(3)}°)  cock pel ${b.cock.pel} hand ${b.cock.hand}/${b.cock.reach}${b.draw ? '  DRAW' : ''}`);
  }
  return { measure, print, sample };
}

// ---------------------------------------------------------------- the wyrm (integ.mjs `wyrmaudit`)
// A creature: its tell is its body. Per blow (each combat:tell of a string): the striking part's and the
// body's (chest + head) held stretch in the windup (in the root's frame, x SCALE: STILL m/s x scale), the
// part's travel through the windup (its draw-back: how far it goes AWAY from where it strikes before the
// blow), the facing at the impact.
export function makeWyrmAudit({ THREE, G, DT, SCALE, place, settle, ATTACKS, kindOf = null }) {
  const V = () => new THREE.Vector3();
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const local = (d, w) => {
    const dx = w.x - d.position.x, dz = w.z - d.position.z, c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    return V().set(dx * c - dz * s, w.y - d.position.y, dx * s + dz * c);
  };
  function measure(name, { units = 6, ang = 0, phase = 1, max = 14 } = {}) {
    const { game } = G;
    const d = game.dragon, p = game.player;
    settle(G);
    if (d.phase !== phase) d.enterPhase(phase);
    d.hazards?.clear?.();
    place(G, (units * SCALE) / (SCALE / 1.25), ang);
    p.debug.god = true;
    const beats = [];
    const at0 = d.announceTell.bind(d);
    d.announceTell = (a, b) => { if (a.name === name) beats.push({ t0: game.time, imp: game.time + b.impactIn, part: b.part, wi: b.wi, tell: b.tell, kind: kindOf?.(name, b, a) ?? b.attack }); return at0(a, b); };
    const F = [];
    d.brain.startAction(ATTACKS[name]);
    for (let i = 0; i < Math.round(max / DT); i++) {
      game.mouseGround.set(d.position.x, 0, d.position.z);
      G.tick(DT);
      p.debug.heal();
      if (!d.brain.action || d.brain.action.name !== name) break;
      const pt = d.rig.pt, tl = d.rig.tail;
      F.push({
        t: game.time, yaw: d.yaw, toHero: Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z),
        snout: local(d, pt.snout), chest: local(d, pt.chest), head: local(d, pt.head),
        claw0: local(d, pt.arms[0].toe), claw1: local(d, pt.arms[1].toe),
        wing0: local(d, pt.wings[0].knuckles[1]), wing1: local(d, pt.wings[1].knuckles[1]),
        tailTip: local(d, tl.p[tl.n]), air: d.position.y > 0.05,
      });
      if (globalThis.process?.env?.GCD_TRACE && F.length > 1) {
        const A = F[F.length - 1], B = F[F.length - 2], sp = (k) => (A[k].distanceTo(B[k]) / DT / SCALE).toFixed(2);
        globalThis.process.stdout.write(`    t ${game.time.toFixed(3)} ${d.brain.action?.phase} snout ${sp('snout')} head ${sp('head')} chest ${sp('chest')} claw0 ${sp('claw0')} claw1 ${sp('claw1')} tail ${sp('tailTip')} yaw ${d.yaw.toFixed(3)}
`);
      }
    }
    d.announceTell = at0;
    const key = (b) => (b.part === 'claw' ? `claw${b.wi ?? 0}` : b.part === 'wing' ? `wing${b.wi ?? 0}` : b.part === 'wings' ? 'wing0' : b.part === 'tailTip' ? 'tailTip' : b.part === 'forefeet' || b.part === 'wrists' ? 'claw0' : ['snout', 'head', 'mouth'].includes(b.part) ? 'snout' : 'chest');
    const still = 0.9 * SCALE;
    const per = beats.map((b) => {
      const k = key(b);
      const i0 = F.findIndex((f) => f.t >= b.t0 - 1e-6), i1 = F.findIndex((f) => f.t >= b.imp - 1e-6);
      if (i0 < 0) return { ...b, k, fail: true };
      const iE = i1 < 0 ? F.length - 1 : i1;
      // (a creature this size is never still: held = slower than STILL_REL of its own strike, or STILL m/s)
      let pk = 0;
      for (let i = Math.max(1, iE - 2); i <= Math.min(F.length - 1, iE + 6); i++) pk = Math.max(pk, F[i][k].distanceTo(F[i - 1][k]) / DT);
      const lim = Math.max(still, STILL_REL * pk);
      const run = (keys) => {
        let r = 0, best = 0, end = i0;
        for (let i = Math.max(1, i0); i <= iE; i++) {
          let mv = 0;
          for (const kk of keys) mv = Math.max(mv, F[i][kk].distanceTo(F[i - 1][kk]) / DT);
          r = mv < lim ? r + 1 : 0;
          if (r > best) { best = r; end = i; }
        }
        return [best * DT, (iE - end) * DT];
      };
      const [hp, hpEnd] = run([k]);
      const [hb, hbEnd] = run([k, 'chest']);
      // the draw-back: the part's greatest distance from where it is at the impact, in the windup,
      // beyond where it started (anticipation)
      const hitAt = F[iE][k];
      let back = 0;
      const d0 = F[i0][k].distanceTo(hitAt);
      for (let i = i0; i <= iE; i++) back = Math.max(back, F[i][k].distanceTo(hitAt) - d0);
      let peak = 0;
      for (let i = Math.max(1, i0); i <= Math.min(F.length - 1, iE + 6); i++) peak = Math.max(peak, F[i][k].distanceTo(F[i - 1][k]) / DT);
      const chestDip = F.slice(i0, iE + 1).reduce((m, f) => Math.min(m, f.chest.y), 9) - F[i0].chest.y;
      return {
        tell: b.tell, kind: b.kind, part: k, W: +(b.imp - b.t0).toFixed(2),
        heldPart: +hp.toFixed(2), heldPartEnd: +hpEnd.toFixed(2), heldBody: +hb.toFixed(2), heldBodyEnd: +hbEnd.toFixed(2),
        back: +(back / SCALE).toFixed(2), peak: +(peak / SCALE).toFixed(1), chestDip: +(chestDip / SCALE).toFixed(2),
        face: Math.round((Math.abs(wrap(F[iE].toHero - F[iE].yaw)) * 180) / Math.PI),
      };
    });
    return { name, frames: F.length, beats: per };
  }
  function print(out, r) {
    out(`  ${r.name.padEnd(14)} ${String(r.frames).padStart(4)}f`);
    for (const b of r.beats) {
      if (b.fail) { out(`      ${String(b.tell).padEnd(7)} ${b.k} FAIL`); continue; }
      out(`      ${String(b.tell).padEnd(7)} ${String(b.kind ?? '').padEnd(10)} ${b.part.padEnd(7)} W ${b.W.toFixed(2)}  held part ${b.heldPart.toFixed(2)} (ends ${b.heldPartEnd.toFixed(2)})  body ${b.heldBody.toFixed(2)} (ends ${b.heldBodyEnd.toFixed(2)})  draw-back ${b.back.toFixed(2)} m  peak ${b.peak} m/s  chest dip ${b.chestDip}  face ${b.face}°`);
    }
  }
  return { measure, print };
}

// ---------------------------------------------------------------- every boss's body (ADR-302, `bossmotion`)
// The owner, 2026-11-29: "i still see a lot of bosses with weird stiff angles and movement". What that is
// on this rig (every duelist wears the hero's skeleton: root → body → pelvis → spine → chest → head, the
// arms upper → fore (a hinge), the legs thigh → shin (a hinge) → foot, the weapon joint posed in body
// space), measured every frame in his own frame, hit-stop frames dropped (a frozen frame then a full one
// reads as a snap):
//   elbow / knee   the smallest interior angle (deg; 180 = straight): below BAR.*Fold the limb folds
//                  through its own flesh
//   elbowFwd       a wrong-way elbow: the arm below the shoulder, bent, and its elbow pointing ahead of him
//                  (the forearm then runs back behind the upper arm: the shoulder cannot turn that far), deg
//                  of the elbow's point ahead of his side plane
//   legTwist       the thigh's turn about its own length off the stand (the minimal swing from the leg
//                  down; deg): past the bar the knee points where the hip cannot turn it (a wrong-way knee)
//   spine / neck   the chest against the pelvis, the head against the chest: twist about the spine and the
//                  bend off it (deg)
//   wrist          the sword forearm (elbow → grip) against the blade (0 = one line; the hero holds ≤ 60)
//   through        how deep a limb (a forearm, a hand, a knee, a shin) or the drawn blade is inside his
//                  own torso, head, thighs or the other leg (m)
//   pop            a one-frame excursion of a tracked point: it jumps off its path and back, or jumps and
//                  stays (the smaller of two opposed second differences in a row, m a frame²; a cut that
//                  starts fast and runs on is not one); inside the take, at its first frames (in: from the
//                  stand into the move) and its last (out: back to the stand)
//   wristRange     how far the sword wrist (as above) turns through the take (deg; ~0 = welded)
//   spike          a joint's angular speed in one frame above both its neighbours (deg/s: a snap)
//   frozen         the longest stretch in which nothing moves (s), outside a windup (a dead stop) and
//                  inside one (a held tell that is a frozen frame, not a moving hold)
//   locked         a limb dead straight (> 175°) through a whole blow
//   slide          planted feet sliding outside a dash / a leap (m)
// `bossMotion(H)` runs every move in every phase it is used in, the stand, the footwork, a stagger, a
// posture break and the death, ranks them by a score (each measure over its bar, summed), prints the
// table; bossMotionAll.mjs holds the bars across the level registry.
export const BAR = Object.freeze({
  elbowFold: 30, kneeFold: 28, elbowFwd: 60, legTwist: 75,
  spineTwist: 70, spineBend: 75, neckTwist: 85, neckBend: 70,
  wrist: 135, through: 0.09, pop: 0.12, popIn: 0.12, popOut: 0.12, spike: 3000,
  frozenOut: 0.6, frozenIn: 0.5, slide: 0.3, locked: 1,
});
// the hard defects: no one disputes these (a joint through itself, a wrong-way bend, a snap, skating)
export const HARD = Object.freeze(['elbowFold', 'kneeFold', 'elbowFwd', 'legTwist', 'spineTwist', 'neckTwist', 'through', 'popIn', 'popOut', 'spike', 'slide']);
const INVERSE = new Set(['elbowFold', 'kneeFold']); // smaller = worse
const clampN = (x, a, b) => Math.min(b, Math.max(a, x));

export function makeBodyAudit({ THREE, DIM, DT, P = null }) {
  const PN = P ? Object.entries(P).filter(([, v]) => Number.isInteger(v)).sort((a, b) => a[1] - b[1]) : [];
  const chan = (i) => { let n = '?'; for (const [k, v] of PN) if (v <= i) n = k + (i - v ? '+' + (i - v) : ''); return n; };
  let prevCur = null;
  const DEG = 180 / Math.PI;
  const V = () => new THREE.Vector3();
  const clamp = clampN;
  const inv = new THREE.Matrix4(), qInv = new THREE.Quaternion(), tmp = V(), tq = new THREE.Quaternion();
  const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), ID = new THREE.Quaternion();
  const sw = new THREE.Quaternion(), ref = new THREE.Quaternion(), tw = new THREE.Quaternion(), a = V(), fr = V();
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  /** the turn of `q` about its own `axis` (q's local frame) off the reference `base` carried by the minimal swing (deg) */
  const twistOff = (q, axis, base) => {
    a.copy(axis).applyQuaternion(q);
    fr.copy(axis).applyQuaternion(base);
    sw.setFromUnitVectors(fr, a);
    ref.copy(sw).multiply(base);
    tw.copy(ref).invert().multiply(q);
    const d = tw.x * axis.x + tw.y * axis.y + tw.z * axis.z;
    return Math.abs(wrap(2 * Math.atan2(d, tw.w))) * DEG;
  };
  // the elbow's point ahead of his side plane (chest frame), with the upper arm below the shoulder and the elbow bent
  const eu = V(), ew = V(), ee = V();
  const elbowFwd = (sh, el, wr, cq) => {
    eu.subVectors(el, sh).applyQuaternion(cq).normalize();
    ew.subVectors(wr, sh).applyQuaternion(cq);
    const L = ew.length();
    if (!(L > 1e-4) || eu.y > -0.3 || ang3(sh, el, wr) > 150) return 0;
    ew.multiplyScalar(1 / L);
    ee.subVectors(el, sh).applyQuaternion(cq).addScaledVector(ew, -ew.dot(ee.subVectors(el, sh).applyQuaternion(cq)));
    ee.subVectors(el, sh).applyQuaternion(cq);
    ee.addScaledVector(ew, -ew.dot(ee));
    if (!(ee.lengthSq() > 1e-8)) return 0;
    ee.normalize();
    return Math.max(0, Math.asin(clamp(ee.z, -1, 1)) * DEG);
  };
  const bendOff = (q, axis) => a.copy(axis).applyQuaternion(q).angleTo(axis) * DEG;
  const ang3 = (p, b, c) => {
    const u = V().subVectors(p, b).normalize(), w = V().subVectors(c, b).normalize();
    return Math.acos(clamp(u.dot(w), -1, 1)) * DEG;
  };
  // the closest two segments come (sampled; a centimetre at these sizes)
  const sp0 = V(), sq0 = V(), sab = V();
  const segSeg = (a0, a1, b0, b1) => {
    let best = 9;
    sab.subVectors(b1, b0);
    const L = sab.lengthSq();
    for (let i = 0; i <= 12; i++) {
      sp0.copy(a0).lerp(a1, i / 12);
      const t = L > 1e-9 ? clamp(sq0.subVectors(sp0, b0).dot(sab) / L, 0, 1) : 0;
      sq0.copy(b0).addScaledVector(sab, t);
      best = Math.min(best, sp0.distanceTo(sq0));
    }
    return best;
  };
  const BALL = [0, -0.066, 0.13]; // the ball of a foot, in the foot's own frame (m, model)
  const R_TORSO = 0.11, R_HEAD = 0.085, R_THIGH = 0.065, R_SHIN = 0.045, R_FORE = 0.032, R_BLADE = 0.008;
  const lerpV = (p, q, t) => V().lerpVectors(p, q, t);

  function sample(d) {
    const R = d.rig;
    R.root.updateMatrixWorld(true);
    inv.copy(R.root.matrixWorld).invert();
    R.root.getWorldQuaternion(qInv).invert();
    const P = (o, x = 0, y = 0, z = 0) => tmp.set(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(inv).clone();
    const Q = (o) => o.getWorldQuaternion(new THREE.Quaternion()).premultiply(qInv);
    const K = d.kit?.blade;
    let shown = !!K && !!R.sword;
    for (let o = R.sword; shown && o; o = o.parent) if (o.visible === false) shown = false;
    const B = {
      shR: P(R.arms.R.upper), elR: P(R.arms.R.fore), wrR: P(R.arms.R.fore, 0, -DIM.foreArm, 0),
      shL: P(R.arms.L.upper), elL: P(R.arms.L.fore), wrL: P(R.arms.L.fore, 0, -DIM.foreArm, 0),
      hipR: P(R.legs.R.thigh), knR: P(R.legs.R.shin), anR: P(R.legs.R.foot),
      hipL: P(R.legs.L.thigh), knL: P(R.legs.L.shin), anL: P(R.legs.L.foot),
      head: P(R.head, 0, 0.1, 0), neck: P(R.head), pelvis: P(R.pelvis), chest: P(R.chest),
      grip: P(R.sword), guard: shown ? P(R.sword, 0, 0, K.guard ?? DIM.guard) : null, tip: shown ? P(R.sword, 0, 0, K.tip ?? 1) : null,
    };
    const q = {
      pelvis: Q(R.pelvis), chest: Q(R.chest), head: Q(R.head), upR: Q(R.arms.R.upper), upL: Q(R.arms.L.upper),
      foreR: Q(R.arms.R.fore), foreL: Q(R.arms.L.fore), thR: Q(R.legs.R.thigh), thL: Q(R.legs.L.thigh), shR: Q(R.legs.R.shin), shL: Q(R.legs.L.shin),
    };
    const rel = (p, c) => tq.copy(q[p]).invert().multiply(q[c]).clone();
    const W = { anR: tmp.set(0, 0, 0).applyMatrix4(R.legs.R.foot.matrixWorld).clone(), anL: tmp.set(0, 0, 0).applyMatrix4(R.legs.L.foot.matrixWorld).clone(), baR: tmp.set(...BALL).applyMatrix4(R.legs.R.foot.matrixWorld).clone(), baL: tmp.set(...BALL).applyMatrix4(R.legs.L.foot.matrixWorld).clone(), root: tmp.set(0, 0, 0).applyMatrix4(R.root.matrixWorld).clone() };
    const sp = rel('pelvis', 'chest'), nk = rel('chest', 'head'), cq = q.chest.clone().invert();
    const J = {
      elbowR: ang3(B.shR, B.elR, B.wrR), elbowL: ang3(B.shL, B.elL, B.wrL),
      kneeR: ang3(B.hipR, B.knR, B.anR), kneeL: ang3(B.hipL, B.knL, B.anL),
      elbowFwdR: elbowFwd(B.shR, B.elR, B.wrR, cq), elbowFwdL: elbowFwd(B.shL, B.elL, B.wrL, cq),
      // (a leg raised past 50° off the stand is a kick or a leap: the chart is read only on a leg he stands or steps
      // on, and only with the knee bent: turning a straight leg about itself shows nothing)
      legTwistR: bendOff(rel('pelvis', 'thR'), DOWN) < 50 && ang3(B.hipR, B.knR, B.anR) < 160 ? twistOff(rel('pelvis', 'thR'), DOWN, ID) : 0,
      legTwistL: bendOff(rel('pelvis', 'thL'), DOWN) < 50 && ang3(B.hipL, B.knL, B.anL) < 160 ? twistOff(rel('pelvis', 'thL'), DOWN, ID) : 0,
      spineTwist: twistOff(sp, UP, ID), spineBend: bendOff(sp, UP),
      neckTwist: twistOff(nk, UP, ID), neckBend: bendOff(nk, UP),
      wrist: shown ? V().subVectors(B.grip, B.elR).angleTo(V().subVectors(B.tip, B.guard)) * DEG : 0,
    };
    // how deep a limb or the blade is inside his own body
    let th = 0, thK = '';
    const torso0 = B.pelvis, torso1 = B.neck;
    const into = (label, a0, a1, r, b0, b1, rb) => { const g = rb + r - segSeg(a0, a1, b0, b1); if (g > th) { th = g; thK = label; } };
    for (const s of ['R', 'L']) {
      const o = s === 'R' ? 'L' : 'R';
      const fa0 = lerpV(B['el' + s], B['wr' + s], 0.25);
      into(`fore${s}>torso`, fa0, B['wr' + s], R_FORE, torso0, torso1, R_TORSO);
      into(`fore${s}>head`, fa0, B['wr' + s], R_FORE, B.head, B.head, R_HEAD);
      into(`hand${s}>thigh${s}`, B['wr' + s], B['wr' + s], R_FORE, lerpV(B['hip' + s], B['kn' + s], 0.2), B['kn' + s], R_THIGH);
      into(`hand${s}>thigh${o}`, B['wr' + s], B['wr' + s], R_FORE, lerpV(B['hip' + o], B['kn' + o], 0.2), B['kn' + o], R_THIGH);
      into(`knee${s}>torso`, B['kn' + s], B['kn' + s], R_THIGH, lerpV(torso0, torso1, 0.35), torso1, R_TORSO);
    }
    into('shin>shin', lerpV(B.knR, B.anR, 0.1), B.anR, R_SHIN, lerpV(B.knL, B.anL, 0.1), B.anL, R_SHIN);
    into('thigh>thigh', lerpV(B.hipR, B.knR, 0.45), B.knR, R_THIGH, lerpV(B.hipL, B.knL, 0.45), B.knL, R_THIGH);
    if (shown) {
      const g0 = lerpV(B.guard, B.tip, 0.08);
      into('blade>torso', g0, B.tip, R_BLADE, torso0, torso1, R_TORSO);
      into('blade>head', g0, B.tip, R_BLADE, B.head, B.head, R_HEAD);
      for (const s of ['R', 'L']) into(`blade>thigh${s}`, g0, B.tip, R_BLADE, lerpV(B['hip' + s], B['kn' + s], 0.15), B['kn' + s], R_THIGH);
      into('blade>foreL', g0, B.tip, R_BLADE, B.elL, B.wrL, R_FORE);
    }
    return { B, W, q, J, through: th, throughK: thK, sword: shown };
  }

  // (the body in his own frame; the feet and the root in the world: a planted foot stays put while the root moves)
  const POP = ['wrR', 'wrL', 'elR', 'elL', 'head', 'pelvis', 'knR', 'knL', 'chest'];
  const POPW = ['anR', 'anL', 'root'];
  const STILLPTS = ['wrR', 'wrL', 'elR', 'elL', 'head', 'pelvis', 'knR', 'knL', 'chest'];
  const SPIN = ['pelvis', 'chest', 'head', 'upR', 'upL', 'foreR', 'foreL', 'thR', 'thL', 'shR', 'shL'];

  /** Drive one take and measure it. `drive`: { start(G) → bool, alive(G, i) → bool, beats() → [{start, impact, end, feint}] | null,
   *  clock() → the take's own time (s) }; `pre` frames sampled before the start, `post` after the take ends. */
  function take(G, label, drive, { pre = 8, post = 24, maxFrames = 1200, who = null } = {}) {
    const { game } = G;
    const d = who ?? game.dragon, p = game.player;
    const F = [];
    const rec = (phase) => {
      const s = sample(d);
      s.dt = game.dt ?? DT;
      s.ph = phase;
      s.t = phase === 'take' ? drive.clock?.() ?? game.time : game.time;
      s.fast = Math.hypot(d.pilot?.groundVel?.x ?? 0, d.pilot?.groundVel?.z ?? 0) > 6 || d.position.y > 0.03 || !!drive.fast?.();
      s.root = new THREE.Vector3(d.position.x, d.position.y, d.position.z);
      s.yaw = d.yaw;
      F.push(s);
      const tr = globalThis.process?.env?.GCD_BM_TRACE;
      if (tr && label.startsWith(tr) && globalThis.process.env.GCD_BM_CHAN && d.anim?.cur) {
        const c = d.anim.cur, lim = +globalThis.process.env.GCD_BM_CHAN || 0.08;
        if (prevCur) { const j = []; for (let i = 0; i < c.length; i++) if (Math.abs(c[i] - prevCur[i]) > lim) j.push(chan(i) + ' ' + prevCur[i].toFixed(2) + '>' + c[i].toFixed(2)); if (j.length) globalThis.process.stdout.write(`    ${phase} t ${s.t.toFixed(3)} clip ${d.anim?.clip?.name ?? d.anim?.clipName ?? '-'} ${j.join(' | ')}
`); }
        prevCur = Float32Array.from(c);
      } else if (tr && label.startsWith(tr) && globalThis.process.env.GCD_BM_FEET) { const f = (v) => `[${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}]`, Ft = d.anim?.feet ?? []; globalThis.process.stdout.write(`    ${phase} t ${s.t.toFixed(3)} dt ${s.dt.toFixed(4)} root ${f(s.W.root)} yaw ${d.yaw.toFixed(2)} gv ${Math.hypot(d.pilot?.groundVel?.x ?? 0, d.pilot?.groundVel?.z ?? 0).toFixed(1)} anR ${f(s.W.anR)} m${Ft[0]?.mode}${Ft[0]?.lock ? 'L' : ''} anL ${f(s.W.anL)} m${Ft[1]?.mode}${Ft[1]?.lock ? 'L' : ''} clip ${d.anim?.clip?.name ?? '-'}
`); } else if (tr && label.startsWith(tr)) { const f = (v) => v ? `[${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}]` : '-'; globalThis.process.stdout.write(`    ${phase} t ${s.t.toFixed(2)} eFwR ${s.J.elbowFwdR.toFixed(0)} eFwL ${s.J.elbowFwdL.toFixed(0)} kR ${s.J.kneeR.toFixed(0)} kL ${s.J.kneeL.toFixed(0)} hipL ${f(s.B.hipL)} knL ${f(s.B.knL)} anL ${f(s.B.anL)} knR ${f(s.B.knR)} elbR ${s.J.elbowR.toFixed(0)} elbL ${s.J.elbowL.toFixed(0)} wr ${s.J.wrist.toFixed(0)} shR ${f(s.B.shR)} elR ${f(s.B.elR)} wrR ${f(s.B.wrR)} | shL ${f(s.B.shL)} elL ${f(s.B.elL)} wrL ${f(s.B.wrL)}
`); }
    };
    for (let i = 0; i < pre; i++) { G.tick(DT); p.debug.heal(); rec('pre'); }
    if (!drive.start(G)) return { label, fail: 'start' };
    let beats = null, n = 0;
    for (; n < maxFrames; n++) {
      G.tick(DT);
      p.debug.heal();
      if (!drive.alive(G, n)) break;
      beats ??= drive.beats?.() ?? null;
      rec('take');
    }
    for (let i = 0; i < post; i++) { G.tick(DT); p.debug.heal(); rec('post'); }
    return { label, ...reduce(F, beats, drive.kind) };
  }

  function reduce(F0, beats, kind = 'move') {
    // (hit-stop: a frame of a few percent of a step is dropped, the motion read on the sim's own clock)
    const F = F0.filter((s) => s.dt > 0.5 * DT);
    const iIn = F.findIndex((s) => s.ph === 'take'), iOut = F.findIndex((s, i) => i > iIn && s.ph === 'post');
    const r = { frames: F.filter((s) => s.ph === 'take').length };
    if (r.frames < 3) return { fail: 'short', frames: r.frames };
    const worst = (key, pick, inverse = false) => {
      let v = inverse ? 999 : 0, at = 0, k = '';
      for (const s of F) if (s.ph === 'take') for (const kk of pick) {
        const x = s.J[kk];
        if (inverse ? x < v : x > v) { v = x; at = s.t; k = kk; }
      }
      r[key] = +v.toFixed(1); r[key + 'At'] = +at.toFixed(2); r[key + 'K'] = k;
    };
    worst('elbowFold', ['elbowR', 'elbowL'], true);
    worst('kneeFold', ['kneeR', 'kneeL'], true);
    worst('elbowFwd', ['elbowFwdR', 'elbowFwdL']);
    worst('legTwist', ['legTwistR', 'legTwistL']);
    worst('spineTwist', ['spineTwist']); worst('spineBend', ['spineBend']);
    worst('neckTwist', ['neckTwist']); worst('neckBend', ['neckBend']);
    worst('wrist', ['wrist']);
    {
      const ws = F.filter((s) => s.ph === 'take' && s.sword).map((s) => s.J.wrist);
      r.wristRange = ws.length ? +(Math.max(...ws) - Math.min(...ws)).toFixed(1) : null;
    }
    {
      let v = 0, at = 0, k = '';
      for (const s of F) if (s.ph === 'take' && s.through > v) { v = s.through; at = s.t; k = s.throughK; }
      r.through = +v.toFixed(3); r.throughAt = +at.toFixed(2); r.throughK = k;
    }
    // pops: the second difference of a point in his frame (a frame at 60 fps), inside the take and at its joins
    let pop = 0, popAt = 0, popK = '', popIn = 0, popInK = '', popOut = 0, popOutK = '';
    // (a draw beat's cut is one frame at the cock and the next at the end of the cut, by design: Lu Wusheng's
    // iaido, ADR-144; its frames are left out of the pops and the snaps)
    const inDraw = (t) => !!beats?.some((b) => b.draw && t >= b.impact - 0.06 && t <= b.impact + 0.1);
    // (the change of velocity over a frame, on the sim's own clock: a frame after a hit-stop is shorter)
    const va = V(), vb = V();
    const acc = (i, k, o, w) => {
      const X = w ? 'W' : 'B';
      va.subVectors(F[i][X][k], F[i - 1][X][k]).multiplyScalar(DT / Math.max(1e-4, F[i].dt));
      vb.subVectors(F[i - 1][X][k], F[i - 2][X][k]).multiplyScalar(DT / Math.max(1e-4, F[i - 1].dt));
      return o.subVectors(va, vb);
    };
    const g1 = V(), g2 = V();
    for (let i = 2; i < F.length - 1; i++) {
      if (F[i + 1].fast || F[i].fast || F[i - 1].fast || F[i - 2].fast) continue;
      if (F[i + 1].dt < 0.95 * DT || F[i].dt < 0.95 * DT || F[i - 1].dt < 0.95 * DT) continue;
      const nearIn = Math.abs(i - iIn) <= 3, nearOut = iOut > 0 && Math.abs(i - iOut) <= 3;
      if (inDraw(F[i].t)) continue;
      for (const k of [...POP, ...POPW]) {
        const w = POPW.includes(k);
        acc(i, k, g1, w); acc(i + 1, k, g2, w);
        const l1 = g1.length(), l2 = g2.length();
        if (w && Math.max(l1, l2) > 1.5) continue; // (a blink: he is put somewhere else on purpose)
        const a2 = l1 > 1e-6 && l2 > 1e-6 && g1.dot(g2) < -0.5 * l1 * l2 ? Math.min(l1, l2) : 0;
        if (nearIn && a2 > popIn) { popIn = a2; popInK = k; }
        if (nearOut && a2 > popOut) { popOut = a2; popOutK = k; }
        if (!nearIn && !nearOut && F[i].ph === 'take' && a2 > pop) { pop = a2; popAt = F[i].t; popK = k; }
      }
    }
    Object.assign(r, { pop: +pop.toFixed(3), popAt: +popAt.toFixed(2), popK, popIn: +popIn.toFixed(3), popInK, popOut: +popOut.toFixed(3), popOutK });
    // spikes: a joint's angular speed (his frame) above both its neighbours, in one frame
    {
      let sp = 0, spAt = 0, spK = '', top = 0, topK = '';
      const w = (i, k) => (2 * Math.acos(clamp(Math.abs(F[i].q[k].dot(F[i - 1].q[k])), 0, 1)) * DEG) / Math.max(1e-4, F[i].dt);
      for (let i = 2; i < F.length - 1; i++) {
        if (F[i].ph === 'pre') continue;
        if (inDraw(F[i].t)) continue;
        for (const k of SPIN) {
          const w0 = w(i - 1, k), w1 = w(i, k), w2 = w(i + 1, k);
          if (w1 > top && F[i].ph === 'take') { top = w1; topK = k; }
          const s = w1 - Math.max(w0, w2);
          if (s > sp) { sp = s; spAt = F[i].t; spK = k; }
        }
      }
      Object.assign(r, { spike: Math.round(sp), spikeAt: +spAt.toFixed(2), spikeK: spK, spin: Math.round(top), spinK: topK });
      // the chain (successive breaking of joints): per blow, when the hips, the chest, the upper arm and the
      // striking hand reach their top speed in the last 0.4 s before the impact; a body that leads its arm
      // peaks the hips first. lead = the hand's peak minus the hips' / the chest's (s; ~0: all together)
      const lead = { hip: [], chest: [], arm: [] };
      for (const b of beats ?? []) {
        if (b.feint) continue;
        const idx = [];
        for (let i = 2; i < F.length; i++) if (F[i].ph === 'take' && F[i].t >= b.impact - 0.4 && F[i].t <= b.impact + 0.02) idx.push(i);
        if (idx.length < 8) continue;
        const peak = (f) => { let v = -1, at = 0; for (const i of idx) { const x = f(i); if (x > v) { v = x; at = F[i].t; } } return at; };
        const tH = peak((i) => Math.max(F[i].B.wrR.distanceTo(F[i - 1].B.wrR), F[i].B.wrL.distanceTo(F[i - 1].B.wrL)) / F[i].dt);
        lead.hip.push(tH - peak((i) => w(i, 'pelvis')));
        lead.chest.push(tH - peak((i) => w(i, 'chest')));
        lead.arm.push(tH - peak((i) => Math.max(w(i, 'upR'), w(i, 'upL'))));
      }
      const med = (a) => (a.length ? +[...a].sort((x, y) => x - y)[Math.floor(a.length / 2)].toFixed(3) : null);
      r.leadHip = med(lead.hip); r.leadChest = med(lead.chest); r.leadArm = med(lead.arm); r.leadN = lead.hip.length;
    }
    // frozen: nothing moving (his frame, and his root)
    const inWind = (t) => !!beats?.some((b) => !b.feint && t >= b.start - 1e-6 && t <= b.impact + 1e-6);
    {
      let run = 0, runIn = false, bo = 0, bi = 0;
      for (let i = 1; i < F.length; i++) {
        if (F[i].ph !== 'take') { run = 0; continue; }
        let mv = F[i].root.distanceTo(F[i - 1].root) / F[i].dt + (Math.abs(wrap(F[i].yaw - F[i - 1].yaw)) / F[i].dt) * 0.5;
        for (const k of STILLPTS) mv = Math.max(mv, F[i].B[k].distanceTo(F[i - 1].B[k]) / F[i].dt);
        const wi = inWind(F[i].t);
        if (mv < 0.012 && (run === 0 || wi === runIn)) { run += F[i].dt; runIn = wi; } else run = 0;
        if (runIn) bi = Math.max(bi, run); else bo = Math.max(bo, run);
      }
      r.frozenOut = +bo.toFixed(2); r.frozenIn = +bi.toFixed(2);
    }
    // locked: a limb dead straight through a whole blow
    {
      const L = [];
      for (const b of beats ?? []) {
        if (b.feint) continue;
        const S = F.filter((s) => s.ph === 'take' && s.t >= b.start - 1e-6 && s.t <= b.end + 1e-6);
        if (S.length < 6) continue;
        for (const k of ['elbowR', 'elbowL', 'kneeR', 'kneeL']) if (S.every((s) => s.J[k] > 175)) L.push(`${k}@${b.impact.toFixed(2)}`);
      }
      r.locked = L.length; r.lockedK = L.slice(0, 3).join(' ');
    }
    // slide: planted feet (world) outside a dash or a leap
    {
      const lo = { R: 9, L: 9 };
      for (const s of F) for (const k of ['R', 'L']) lo[k] = Math.min(lo[k], s.W['an' + k].y);
      let sl = 0;
      for (let i = 1; i < F.length; i++) {
        if (F[i].ph !== 'take' || F[i].fast || F[i - 1].fast) continue;
        if (F[i].root.distanceTo(F[i - 1].root) > 0.5) continue; // (a blink: he is put somewhere else, feet and all)
        if (beats?.some((b) => b.dash && F[i].t >= b.dash[0] && F[i].t <= b.dash[1])) continue; // (a dash: a lunge's feet skid)
        for (const k of ['R', 'L']) {
          const a1 = F[i].W['an' + k], b1 = F[i - 1].W['an' + k];
          if (!(a1.y < lo[k] + 0.02 && b1.y < lo[k] + 0.02)) continue;
          // (by the ankle or the ball of the foot, whichever goes less: a foot turned on its ball, his hips coming round over
          // it, stands. Read at the ankle alone it skated 3 cm for every 13 degrees)
          const a2 = F[i].W['ba' + k], b2 = F[i - 1].W['ba' + k];
          sl += Math.min(Math.hypot(a1.x - b1.x, a1.z - b1.z), Math.hypot(a2.x - b2.x, a2.z - b2.z));
        }
      }
      r.slide = +sl.toFixed(2);
    }
    r.sword = F.some((s) => s.sword);
    return score(r, kind);
  }

  /** the score: each measure over its bar, summed from 70 % of the bar (a hard one counts double) */
  function score(r, kind = 'move') {
    let sc = 0;
    const flags = [];
    for (const k of Object.keys(BAR)) {
      const v = r[k];
      if (!Number.isFinite(v)) continue;
      const ratio = INVERSE.has(k) ? BAR[k] / Math.max(1, v) : v / BAR[k];
      const hard = HARD.includes(k) && !(k === 'slide' && (kind === 'react' || kind === 'death'));
      if (ratio > 0.7) sc += (ratio - 0.7) * (hard ? 20 : 10);
      if (ratio >= 1) flags.push(k);
      if (ratio >= 1 && hard) (r.hard ??= []).push(k);
    }
    r.score = +sc.toFixed(1);
    r.flags = flags;
    r.hard ??= [];
    return r;
  }

  /** One line a take. */
  function line(r) {
    if (r.fail) return `  ${r.label.padEnd(28)} FAIL ${r.fail}`;
    const f = (k, dg = 0) => (r.flags.includes(k) ? '*' : ' ') + (typeof r[k] === 'number' ? r[k].toFixed(dg) : r[k]);
    return `  ${r.label.padEnd(28)} ${String(r.score).padStart(6)}  elb${f('elbowFold')} kne${f('kneeFold')} eFw${f('elbowFwd')} twL${f('legTwist')} sp${f('spineTwist')}/${f('spineBend')} nk${f('neckTwist')}/${f('neckBend')} wr${f('wrist')}/${r.wristRange ?? '-'} thr${f('through', 2)}${r.through > 0.02 ? '(' + r.throughK + ')' : ''} pop${f('pop', 2)}${r.pop > 0.08 ? r.popK + '@' + r.popAt : ''} in${f('popIn', 2)}${r.popIn > 0.08 ? r.popInK : ''} out${f('popOut', 2)}${r.popOut > 0.08 ? r.popOutK : ''} spk${f('spike')}${r.spike > 700 ? r.spikeK + '@' + r.spikeAt : ''} frz${f('frozenOut', 2)}/${f('frozenIn', 2)} lck${f('locked')} sl${f('slide', 2)}${r.flags.length ? '  [' + r.flags.join(',') + ']' : ''}`;
  }
  return { sample, take, reduce, score, line };
}

/** H: the suite's harness { THREE, imp, build, duel, place, run, DT, out, assert, boss (a label); optional: phasesOf(name) → [phase],
 *  dist(name) → m, skip(name) → bool }. Env: GCD_MOVES (a comma
 *  list), GCD_BM_OUT (rows as JSON), GCD_BM_STATES=0 (moves only), GCD_BM_PHASES (a comma list). Returns the rows. */
export async function bossMotion(H) {
  const { THREE, imp, build, duel, place, run, DT, out, assert, boss } = H;
  const { DIM } = await imp('src/entities/player/model.js');
  const { P } = await imp('src/entities/player/anim.js');
  // (GCD_LOOKS='bossMotion=0,...': switches set for the run, e.g. the audit before its fixes)
  { const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js'); for (const kv of (globalThis.process?.env?.GCD_LOOKS || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); setLook(k, v); } }
  const A = makeBodyAudit({ THREE, DIM, DT, P });
  const env = globalThis.process?.env ?? {};
  const only = env.GCD_MOVES ? env.GCD_MOVES.split(',') : null;
  const rows = [];
  const G0 = build();
  const D0 = G0.game.dragon, K = D0.kit;
  const NAMES = K.MOVE_NAMES.filter((n) => !only || only.includes(n));
  const nPh = Math.max(1, K.maxPhase ?? D0.T?.phaseAt?.length ?? 3);
  const weightIn = (def, f) => (Array.isArray(def.weight) ? def.weight[f - 1] ?? 0 : def.weight ?? 0);
  const phasesOf = H.phasesOf ?? ((name) => {
    const def = K.MOVES[name];
    if (def.transition) return [Math.max(1, (def.phase ?? 2) - 1)];
    const ph = [];
    for (let f = Math.max(1, def.phase ?? 1); f <= nPh; f++) if (def.counter || def.manual || weightIn(def, f) > 0) ph.push(f);
    return ph.length ? ph : [Math.max(1, def.phase ?? 1)];
  });
  const PH = env.GCD_BM_PHASES ? env.GCD_BM_PHASES.split(',').map(Number) : null;
  const setPhase = (G, ph) => {
    const d = G.game.dragon;
    if (ph <= 1 || d.phase === ph) return;
    if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
  };
  const fresh = (ph, dist) => {
    const G = build();
    duel(G, { dist, form: ph });
    setPhase(G, ph);
    G.game.player.debug.god = true;
    run(G, 0.5);
    return G;
  };
  const home = (G, dist) => {
    const d = G.game.dragon;
    d.position.set(0, 0, -2);
    d.yaw = 0;
    for (let i = 0; i < 40; i++) { place(G, dist, 0); G.tick(DT); G.game.player.debug.heal(); }
  };
  const at = (b, u) => (typeof b.at === 'function' ? b.at(u) : b.start + (b.impact - b.start) * u);
  const beatsOf = (d) => d.brain.act?.beats?.map((b) => ({ start: b.start, impact: b.impact, end: b.end, feint: !!b.feint, draw: !!b.def?.draw, dash: b.def?.dash ? [at(b, b.def.dash.from ?? 0), at(b, b.def.dash.to ?? 1) + 0.12] : null })) ?? null;
  const label = (name, ph) => `${name}${nPh > 1 ? ' P' + ph : ''}`;
  const push = (o) => { rows.push(o); out(A.line(o)); };
  out(`\n== scenario BOSSMOTION (${boss}: every move in every phase, the stand, the footwork, a stagger, a break, the death: joints, twist, through, pops, snaps, holds, slide; ADR-302) ==`);
  for (let ph = 1; ph <= nPh; ph++) {
    if (PH && !PH.includes(ph)) continue;
    // (a move played on a piece of the set (`terrain`) is measured in the suite's own terrain scenarios)
    const names = NAMES.filter((n) => !H.skip?.(n) && !K.MOVES[n].terrain && phasesOf(n).includes(ph));
    const G = fresh(ph, 4);
    const d = G.game.dragon;
    for (const name of names) {
      const def = K.MOVES[name];
      const band = def.band ?? [0, 4];
      const dist = H.dist?.(name) ?? clampN((band[0] + Math.min(band[1], 8)) / 2, 2.0, 6);
      if (def.transition) {
        // (a transition: a fresh fight in the phase before, the phase forced)
        const G2 = fresh(ph, dist);
        home(G2, dist);
        const d2 = G2.game.dragon;
        const r = A.take(G2, label(name, ph), {
          start: () => d2.brain.forcePhase(def.phase ?? ph + 1) !== false && d2.brain.act?.name === name,
          alive: () => d2.brain.act?.name === name, beats: () => beatsOf(d2), clock: () => d2.brain.act?.t ?? 0,
        });
        push({ boss, kind: 'transition', name, ph, ...r });
        continue;
      }
      if (d.mode === 'dying' || d.mode === 'dead') break;
      run(G, 3, null, () => d.mode === 'foot' && !d.brain.act);
      home(G, dist);
      let t0 = 0;
      const r = A.take(G, label(name, ph), {
        start: () => { const ok = d.debug.trigger(name); t0 = G.game.time; return ok !== false && d.brain.act?.name === name; },
        alive: () => d.brain.act?.name === name, beats: () => beatsOf(d), clock: () => d.brain.act?.t ?? G.game.time - t0,
      });
      push({ boss, kind: def.cast || def.spell ? 'spell' : 'move', name, ph, ...r });
    }
    if (env.GCD_BM_STATES === '0' || d.mode === 'dying' || d.mode === 'dead') continue;
    run(G, 3, null, () => d.mode === 'foot' && !d.brain.act);
    // the stand: AI off, the hero 4 m off
    home(G, 4);
    push({ boss, kind: 'stand', name: '(stand)', ph, ...A.take(G, label('(stand)', ph), { start: () => true, alive: (_, i) => i < 150 }) });
    // the footwork: AI on, the hero circling in from 8 m, until his first move
    home(G, 8);
    {
      let ang = 0;
      const r = A.take(G, label('(footwork)', ph), {
        start: () => { d.debug.setAI(true); return true; },
        alive: (_, i) => { ang += 0.012; place(G, 8 - Math.min(4, i * 0.02), ang); return i < 240 && !d.brain.act; },
      }, { post: 0 });
      d.debug.setAI(false);
      push({ boss, kind: 'foot', name: '(footwork)', ph, ...r });
      run(G, 4, null, () => d.mode === 'foot' && !d.brain.act);
    }
    // a stagger, a posture break
    home(G, 3);
    push({ boss, kind: 'react', name: '(stagger)', ph, ...A.take(G, label('(stagger)', ph), { kind: 'react', start: () => { d.debug.stagger(); return true; }, alive: (_, i) => i < 20 || (i < 300 && d.mode !== 'foot') }) });
    run(G, 3, null, () => d.mode === 'foot');
    home(G, 3);
    push({ boss, kind: 'react', name: '(break)', ph, ...A.take(G, label('(break)', ph), { kind: 'react', start: () => { d.debug.postureBreak(); return true; }, alive: (_, i) => i < 20 || (i < 480 && d.mode !== 'foot') }) });
    // the death (the last phase only)
    if (ph === nPh) {
      run(G, 4, null, () => d.mode === 'foot');
      home(G, 3);
      push({ boss, kind: 'death', name: '(death)', ph, ...A.take(G, label('(death)', ph), { kind: 'death', start: () => { d.debug.kill(); return true; }, alive: (_, i) => i < 240 }, { post: 0 }) });
    }
  }
  // the reference: the hero's own combo and turn (the owner approved his motion), on the same measures
  if (env.GCD_BM_HERO === '1') {
    const G = fresh(1, 6);
    const p = G.game.player;
    const who = { rig: p.rig, kit: { blade: { guard: DIM.guard, tip: DIM.drawnTip } }, position: p.position, get yaw() { return p.yaw; }, pilot: { groundVel: p.velocity ?? p.vel ?? null } };
    for (const [lab, every] of [['(hero combo)', 16], ['(hero slow)', 34]]) {
      const r = A.take(G, lab, { start: () => true, alive: (_, i) => { if (i % every === 0) G.input.click(0); return i < 260; } }, { who });
      push({ boss: 'hero', kind: 'hero', name: lab, ph: 1, ...r });
      run(G, 1.5);
    }
  }
  // the ranked table
  const ok = rows.filter((r) => !r.fail).sort((a, b) => b.score - a.score);
  out(`\n  ${boss}: the worst ${Math.min(12, ok.length)} of ${rows.length} takes by score`);
  for (const r of ok.slice(0, 12)) out(`   ${String(r.score).padStart(6)}  ${r.label.padEnd(26)} ${r.flags.join(', ')}`);
  out(`  ${boss}: ${ok.filter((r) => r.hard.length).length} takes with a hard defect (${HARD.join(', ')})`);
  if (env.GCD_BM_OUT) (await import('node:fs')).writeFileSync(env.GCD_BM_OUT, JSON.stringify(rows, null, 1));
  return rows;
}
