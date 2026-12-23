// THE REACH AUDIT (ADR-304, `?reach=`): no boss blow lands while what he strikes with is drawn short of the hero.
// Every move of the boss (in every phase he uses it), from the near edge, the middle and the far edge of its
// first blow's zone, on the hero standing (where each blow's knockback leaves him) and blocking. On the frozen
// frame of each landed or blocked MELEE blow (a beat's zone result, not a thrown or cast thing): the gap
// between the drawn striker (his blade's edge, or the fist / foot as the contact pass reads it) and what it
// met (the hero's drawn body; on a block his blade, or the shell before his body), measured as the game's
// contact pass measures it, after it has posed the blow. Under the game's default contact (`b`, the reach)
// and the reach mode asked for (`H.reach`, or the default).
//   rows      one per blow: { move, bi, ph, ans, edge, kind, gap, dist, along, zr, close, dash, prev, kbPrev }
//   along     how far ahead of his root the striker's point nearest the hero is (m, toward the hero)
//   prev      an earlier beat of the same move landed or was blocked (a string's later blow)
// H: the suite's harness { THREE, imp, build, duel, place, run, settle, DT, out, RESULT } and
//   boss (a name for the table), moves (default: every move but the transitions), phases (default: the
//   longest weight list), edges ([0.45, 0.72, 0.97] of the first blow's reach), answers (['stand', 'block']),
//   reach (a ?reach mode, or null: the default), prep(G, ph) (optional, after the phase is set)
export async function reachAudit(H) {
  const { THREE, imp, build, duel, place, run, out, RESULT } = H;
  const settle = H.settle ?? ((G, max = 8) => run(G, max, null, () => G.game.dragon.mode === 'foot' && ['idle', 'run'].includes(G.game.player.state) && G.game.hitstopTimer <= 0));
  const C = await imp('src/combat/contact.js');
  const { DIM } = await imp('src/entities/player/model.js');
  const { closestOnSegments } = await imp('src/combat/clashFx.js');
  let RM = null;
  try {
    RM = await imp('src/combat/reach.js');
  } catch {
    RM = null;
  }
  const m0 = C.contactMode();
  C.setContactMode('b');
  const r0 = RM?.reachMode?.();
  // (the reach asked for, else the game's default: the headless suites run with it off)
  if (RM) RM.setReachMode(H.reach ?? RM.REACH_DEFAULT);
  const G = build();
  duel(G, { dist: 3 });
  const { game, input } = G;
  const d = game.dragon, p = game.player;
  p.debug.god = true;
  const K = d.kit, M = K.MOVES;
  // (the moves a fight can bring: a weight in some phase, a link's target, a counter, a flurry, a riposte; a move
  // the AI never plays (a switch's that is off, a paper self's own blow) is not his blow in the game)
  const linked = new Set();
  for (const L of [d.LINKS, K.LINKS]) for (const list of Object.values(L ?? {})) for (const x of Array.isArray(list) ? list : []) if (typeof x?.to === 'string') linked.add(x.to);
  const played = (n) => {
    const m = M[n], w = m.weight;
    return (Array.isArray(w) ? w.some((x) => x > 0) : w > 0) || linked.has(n) || !!(m.counter || m.streak || m.riposte || m.punish || m.answer);
  };
  const probe = globalThis.process?.env?.GCD_REACH_PROBE;
  const all = (H.moves ?? (probe ? probe.split(',') : K.MOVE_NAMES)).filter((n) => M[n] && !M[n].transition);
  const names = H.every || probe ? all : all.filter(played);
  if (names.length < all.length) out(`   (not played in a fight, left out: ${all.filter((n) => !names.includes(n)).join(', ')})`);
  const nPh = H.phases ?? Math.max(1, ...names.map((n) => (Array.isArray(M[n].weight) ? M[n].weight.length : 1)));
  const usedIn = (n, ph) => {
    const m = M[n], w = m.weight;
    if ((m.phase ?? 1) > ph) return false;
    if (Array.isArray(w)) return w[ph - 1] > 0 || (w.every((x) => !(x > 0)) && ph === (m.phase ?? 1));
    return ph === (m.phase ?? 1) || w > 0;
  };
  const home = { x: d.position.x, z: d.position.z };
  const body = new C.ContactBody(THREE), P = new THREE.Vector3(), G0 = new THREE.Vector3(), G1 = new THREE.Vector3(), Q0 = new THREE.Vector3(), Q1 = new THREE.Vector3();
  const KA = new THREE.Vector3(), KB = new THREE.Vector3(), KS = [new THREE.Vector3(), new THREE.Vector3()];
  const rows = [];
  const PROBE = globalThis.process?.env?.GCD_REACH_PROBE ?? null;
  let cur = null, pending = null, act = null;
  const hp = d.hitPlayer.bind(d);
  d.hitPlayer = (o) => {
    const r = hp(o);
    const b = o?.beat;
    if (b && !o.projectile && !o.crescent && (r === RESULT.HIT || r === RESULT.BLOCKED) && cur) {
      const A = d.brain.act;
      const D = b.def, z = D.zone ?? {};
      // (a line 5 m+ long: a beam, a lance of ki; a held burst of blows, `sustain`, is melee; Xin Yi's pistol fired point
      // blank, `iron: 'point'`: a shot, its flash goes the rest of the way: woke `line` holds the barrel, the arm and the muzzle)
      const ranged = !!(D.cast || D.release || (D.selfHit && !D.flurry) || D.bolt || D.projectile || D.pull || D.grip || D.iron === 'point') || (z.r ?? 0) > 5;
      const area = z.kind === 'ring' || !!D.ring;
      // (the beat's place in the MOVE DATA, as reachTuning.js keys it: a beat left out by its `chance`, a flurry's
      // repeats and a `pick` of alternatives map back to their own entry)
      const bi = A ? A.def.beats.findIndex((x) => x === b.def || (Array.isArray(x.pick) && x.pick.includes(b.def))) : -1;
      const ri = A ? A.beats.indexOf(b) : -1;
      const prevB = A && ri > 0 ? A.beats.slice(0, ri).reverse().find((x) => x._reachMet) : null;
      b._reachMet = true;
      const dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
      const face = Math.abs(Math.atan2(Math.sin(Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z) - d.yaw), Math.cos(Math.atan2(p.position.x - d.position.x, p.position.z - d.position.z) - d.yaw)));
      pending = {
        boss: H.boss, move: A?.name ?? '?', bi, label: D.label ?? '', ph: d.phase, ans: cur.ans, edge: cur.edge, kind: r === RESULT.HIT ? 'hit' : 'block',
        ranged, area, part: d._part ?? 'sword', dist: +dist.toFixed(3), zr: +(z.r ?? 0), fwd: +(z.fwd ?? 0), zk: z.kind ?? 'sector', close: +(b.close ?? 0), dash: +(D.dash?.max ?? 0),
        prev: !!prevB, kbPrev: prevB ? +(prevB.def.knockback ?? 0) : 0, kb: +(D.knockback ?? 0), tell: D.tell ?? 'normal', bpart: D.part ?? null, beat: b, face: Math.round((face * 180) / Math.PI), zang: z.ang != null ? Math.round((z.ang * 180) / Math.PI) : null,
      };
    }
    return r;
  };
  // after the tick: the frozen frame, measured as drawn
  const measure = () => {
    if (!pending) return;
    const R = pending;
    pending = null;
    if (!d._tipOk || !body.fromRig(p.rig, p.drawScale || 1)) return;
    // (the striker of this beat as the game reads it: duelist.strikeSeg, the limb, the blade or the leg that strikes)
    let a = KS[0], b = KS[1], r;
    if (typeof d.strikeSeg === 'function') {
      const k = d.strikeSeg(R.beat, a, b, true);
      r = k === 'foot' ? C.CONTACT.foot : k === 'fist' ? C.CONTACT.fist : C.CONTACT.edge;
      R.part = k === 'edge' ? (R.beat?.def?.left ? 'off blade' : 'blade') : R.bpart ?? d._part ?? k;
    } else {
      const limb = typeof d._part === 'string' && d._part !== 'sword';
      r = limb ? (/foot|feet|knee|leg|shin/i.test(d._part) ? C.CONTACT.foot : C.CONTACT.fist) : C.CONTACT.edge;
      a = limb ? d._tip : d._hilt;
      b = d._tip;
    }
    delete R.beat;
    let g;
    g = body.gap(a, b, r, P);
    if (R.kind === 'block') {
      const s = p.rig.sword;
      G0.set(0, 0, DIM.bladeBase).applyMatrix4(s.matrixWorld);
      G1.set(0, 0, DIM.drawnTip).applyMatrix4(s.matrixWorld);
      const gs = closestOnSegments(a, b, G0, G1, Q0, Q1) - r - C.CONTACT.edge;
      g = Math.min(gs, g - C.CONTACT.guard.shell);
    }
    // (how far toward the hero the striker reaches from his root)
    const hx = p.position.x - d.position.x, hz = p.position.z - d.position.z, hl = Math.hypot(hx, hz) || 1;
    closestOnSegments(a, b, P, P, Q0, Q1);
    R.along = +(((Q0.x - d.position.x) * hx + (Q0.z - d.position.z) * hz) / hl).toFixed(3);
    R.gap = +g.toFixed(3);
    rows.push(R);
  };
  const still = () => {
    input.axis = { x: 0, y: 0 };
  };
  const setPhase = (ph) => {
    if (d.phase === ph && d.mode !== 'dying') return void H.prep?.(G, ph);
    if (d.debug.setForm) d.debug.setForm(ph);
    else if (d.debug.setPhase) d.debug.setPhase(ph);
    else {
      d.brain.startFight?.();
      d.enterPhase?.(ph);
      d.brain._toFoot?.(0.3);
    }
    run(G, 0.3, still);
    H.prep?.(G, ph);
  };
  const edges = H.edges ?? [0.45, 0.72, 0.97], answers = H.answers ?? ['stand', 'block'];
  const pr = p.radius ?? 0.45;
  let n = 0;
  const t0 = Date.now();
  for (let ph = 1; ph <= nPh; ph++) {
    const list = names.filter((x) => usedIn(x, ph));
    if (!list.length) continue;
    setPhase(ph);
    if (d.phase !== ph) {
      out(`   (phase ${ph}: could not be set, at ${d.phase})`);
      continue;
    }
    for (const name of list) {
      const b0 = M[name].beats?.find((b) => !b.feint && b.zone && !b.cast && !b.release);
      if (!b0) continue;
      const reach = (b0.zone.r ?? 2) + Math.max(0, b0.zone.fwd || 0) + pr;
      for (const ans of answers) for (const e of edges) {
        d.position.set(home.x, 0, home.z);
        d.yaw = 0;
        place(G, Math.max(1.0, reach * e));
        // (he was put home on this very frame: his body's circles are still where he stood, and a hero put down on them is
        // shoved up to a metre off the distance asked for: put down again once he is home)
        if (Math.abs(Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z) - Math.max(1.0, reach * e)) > 0.02) {
          run(G, 1 / 60, still);
          place(G, Math.max(1.0, reach * e));
        }
        run(G, 0.25, still);
        if (d.mode !== 'foot' || !d.debug.trigger(name)) {
          settle(G);
          place(G, Math.max(1.0, reach * e));
          if (!d.debug.trigger(name)) continue;
        }
        n++;
        cur = { ans, edge: e };
        if (ans === 'block') input.press(1);
        act = d.brain.act;
        run(G, 6, () => {
          still();
          game.mouseGround.set(d.position.x, 0, d.position.z);
        }, () => {
          measure();
          // (GCD_REACH_PROBE=<move>: every frame near a beat's impact, the striker's gap to the hero's body)
          if (PROBE?.split(',').includes(name) && act === d.brain.act && body.fromRig(p.rig, p.drawScale || 1)) {
            const b = act.beats.filter((x) => !x.feint).sort((x, y) => Math.abs(x.impact - act.t) - Math.abs(y.impact - act.t))[0];
            if (b && Math.abs(b.impact - act.t) <= 0.25) {
              const k = d.strikeSeg?.(b, KS[0], KS[1]) ?? 'edge';
              const g = body.gap(KS[0], KS[1], k === 'edge' ? C.CONTACT.edge : C.CONTACT.fist, P);
              out(`      p${ph} ${ans}/${e} beat ${act.beats.indexOf(b)} t-impact ${(act.t - b.impact).toFixed(3)} gap ${g.toFixed(2)} dist ${Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z).toFixed(2)} part ${d._part ?? '-'} def.part ${b.def.part ?? '-'} pin ${d.brain.pin?.pin ? 'Y' : '-'} done ${b.done ? 'Y' : '-'}`);
            }
          }
          return d.brain.act !== act;
        });
        measure();
        cur = null;
        input.up(1);
        run(G, 0.05);
        settle(G);
        p.debug.heal();
        if (d.phase !== ph) setPhase(ph);
      }
    }
  }
  C.setContactMode(m0);
  if (RM && r0 != null) RM.setReachMode(r0);
  out(`   ${H.boss}: ${n} moves played (${names.length} moves, ${nPh} phase(s)), ${rows.length} melee blows met, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { G, rows };
}

/**
 * The wyrm's reach audit: its melee blows (the bite, the claws, the tail, the wings, the charge) on the hero
 * standing and blocking, from near, middle and far, every attack in its phase. On each landed or blocked blow
 * (d.strike → hitPlayer with its `kind`), the gap between the DRAWN striking part and the hero's drawn body,
 * the least over the frames the freeze holds (the bite's head is drawn onto him over them: pose.headContact):
 *   bite / charge   the head (head joint → snout tip, `R.head` x S thick; the charge also its chest)
 *   swipe           the paw nearest the blow's point: elbow → wrist → toe (`R.paw` x S)
 *   tail            the tail's chain from its 4th link (its drawn radii)
 *   wing            the wing: wrist → each knuckle → each finger's tip (`R.wing` x S)
 * Areas (stomp, slam, roar, dive, nova) are not counted.
 * H: { THREE, imp, G (built, in the fight, its AI off), run(G, s, opts, until), settle(G), place(G, units, ang),
 *      DT, out, RESULT, ATTACKS, TUNING, SCALE, names?, units? ([4, 5.5, 7]), answers? }
 */
export async function wyrmReachAudit(H) {
  const { THREE, imp, G, run, settle, place, out, RESULT, ATTACKS, TUNING, SCALE: S } = H;
  const C = await imp('src/combat/contact.js');
  const { closestOnSegments } = await imp('src/combat/clashFx.js');
  const { DIM } = await imp('src/entities/player/model.js');
  const R = { head: 0.2, paw: 0.1, wing: 0.05, chest: 0.6 };
  const m0 = C.contactMode();
  C.setContactMode('b');
  const RM = await imp('src/combat/reach.js');
  const r0 = RM.reachMode();
  if (H.reach != null) RM.setReachMode(H.reach);
  const { game, input } = G;
  const d = game.dragon, p = game.player;
  p.debug.god = true;
  const names = H.names ?? ['bite', 'swipe', 'snapSwipe', 'clawCombo', 'rendingFlurry', 'hesitantMaw', 'wingBuffet', 'tailLash', 'pounce', 'frenzy', 'stormFlurry', 'cinderFlurry', 'blackMaw', 'wingRend', 'pivotLash', 'rearGuard', 'furnaceMaw', 'cinderRake', 'tail', 'charge'];
  const STRIKE_KINDS = new Set(['bite', 'swipe', 'tail', 'wing', 'charge']);
  const body = new C.ContactBody(THREE), P = new THREE.Vector3(), A0 = new THREE.Vector3(), A1 = new THREE.Vector3(), Q0 = new THREE.Vector3(), Q1 = new THREE.Vector3(), G0 = new THREE.Vector3(), G1 = new THREE.Vector3();
  const rows = [];
  let cur = null, live = null;
  const hp = d.hitPlayer.bind(d);
  d.hitPlayer = (o, a) => {
    const r = hp(o, a);
    if (cur && o && STRIKE_KINDS.has(o.kind) && !o.bullet && (r === RESULT.HIT || r === RESULT.BLOCKED)) {
      const dist = Math.hypot(p.position.x - d.position.x, p.position.z - d.position.z);
      live = { boss: 'wyrm', move: a?.name ?? '?', bi: a?.cur?.hit ?? 0, ph: d.phase, ans: cur.ans, edge: cur.edge, kind: r === RESULT.HIT ? 'hit' : 'block', strike: o.kind, dist: +dist.toFixed(2), gap: Infinity, frames: 0, px: o.point?.x, pz: o.point?.z };
    }
    return r;
  };
  // the gap of a segment list to what it meets (the body; a block: the hero's blade or the shell before him)
  const segGap = (a, b, r, block) => {
    let g = body.gap(a, b, r, P);
    if (block) {
      const s = p.rig.sword;
      G0.set(0, 0, DIM.bladeBase).applyMatrix4(s.matrixWorld);
      G1.set(0, 0, DIM.drawnTip).applyMatrix4(s.matrixWorld);
      g = Math.min(closestOnSegments(a, b, G0, G1, Q0, Q1) - r - C.CONTACT.edge, g - C.CONTACT.guard.shell);
    }
    return g;
  };
  const strikerGap = (L) => {
    const pt = d.rig.pt, blk = L.kind === 'block';
    let g = Infinity;
    if (L.strike === 'bite' || L.strike === 'charge') {
      g = Math.min(g, segGap(pt.head, pt.snout, R.head * S, blk));
      if (L.strike === 'charge') g = Math.min(g, segGap(pt.chest, pt.chest, R.chest * S, blk));
    } else if (L.strike === 'swipe') {
      for (const ap of pt.arms) {
        g = Math.min(g, segGap(ap.elbow, ap.wrist, R.paw * S, blk), segGap(ap.wrist, ap.toe, R.paw * S, blk));
      }
    } else if (L.strike === 'tail') {
      const ch = d.rig.tail, radii = d.model.tailRadii;
      for (let i = 4; i < ch.n; i++) g = Math.min(g, segGap(ch.p[i], ch.p[i + 1], (radii[Math.min(i, radii.length - 1)] ?? 0.2) * S, blk));
    } else if (L.strike === 'wing') {
      // (the membrane: its bones and its edges between the fingers' knuckles and tips)
      for (const w of pt.wings ?? []) for (let i = 0; i < 4; i++) {
        g = Math.min(g, segGap(w.wrist, w.knuckles[i], R.wing * S, blk), segGap(w.knuckles[i], w.tips[i], R.wing * S, blk));
        if (i < 3) g = Math.min(g, segGap(w.knuckles[i], w.knuckles[i + 1], R.wing * S, blk), segGap(w.tips[i], w.tips[i + 1], R.wing * S, blk), segGap(w.knuckles[i], w.tips[i + 1], R.wing * S, blk));
      }
    }
    return g;
  };
  const tick = () => {
    if (!live) return;
    if (body.fromRig(p.rig, p.drawScale || 1)) live.gap = Math.min(live.gap, strikerGap(live));
    live.frames++;
    if (live.frames >= 2 && (game.hitstopTimer <= 0 || live.frames > 14)) {
      live.gap = +live.gap.toFixed(3);
      if (Number.isFinite(live.gap)) rows.push(live);
      live = null;
    }
  };
  const units = H.units ?? [4, 5.5, 7], answers = H.answers ?? ['stand', 'block'];
  const t0 = Date.now();
  let n = 0;
  // (where the AI would throw it: the attack's own weight(d, sense) > 0 on a grid of distances and bearings; the
  // near, middle and far of that band at its middle bearing. An attack without a weight: `units` ahead, or behind)
  const SIZE = H.SIZE ?? S / 1.25;
  const band = (name, def) => {
    if (typeof def.weight !== 'function') return null;
    const ok = [];
    for (let ai = 0; ai <= 24; ai++) {
      const ang = (ai / 24) * Math.PI;
      for (let m = 2; m <= 16; m += 0.5) {
        const s = { dist: m, absAng: ang, ang, yawTo: d.yaw + ang, behind: ang > 2.4, h: 0, front: ang < 0.8, side: ang >= 0.8 && ang <= 2.4 };
        let w = 0;
        try {
          w = Number(def.weight(d, s)) || 0;
        } catch {
          w = 0;
        }
        if (w > 0) ok.push([m, ang]);
      }
    }
    if (!ok.length) return null;
    const angs = [...new Set(ok.map((x) => x[1]))].sort((a, b) => a - b), A = angs[angs.length >> 1];
    const ds = ok.filter((x) => x[1] === A).map((x) => x[0]).sort((a, b) => a - b);
    const q = (f) => ds[Math.min(ds.length - 1, Math.round(f * (ds.length - 1)))];
    return { ang: A, dists: [q(0.1), q(0.5), q(0.9)] };
  };
  for (const name of names) {
    const def = ATTACKS[name];
    if (!def) continue;
    const ph = Math.max(1, TUNING.attacks[name]?.phase ?? def.phase ?? 1);
    if (d.phase !== ph) d.enterPhase(ph);
    const back = ['tail', 'tailLash', 'pivotLash', 'rearGuard'].includes(name);
    const B = band(name, def);
    if (B) out(`      ${name}: placed ${B.dists.map((m) => m.toFixed(1)).join(' / ')} m at ${B.ang.toFixed(2)} rad (its AI band)`);
    for (const ans of answers) for (const [ui, u] of units.entries()) {
      settle(G);
      if (d.phase !== ph) d.enterPhase(ph);
      d.hazards?.clear?.();
      if (B) place(G, B.dists[ui] / SIZE, B.ang * (ui % 2 ? -1 : 1));
      else place(G, back ? u * 0.9 : u, back ? Math.PI * 0.9 : 0);
      run(G, 0.1, { passive: true });
      cur = { ans, edge: u };
      if (ans === 'block') input.press(1);
      d.brain.startAction(def);
      n++;
      let near = Infinity;
      const PR = globalThis.process?.env?.GCD_REACH_PROBE?.split(',').includes(name);
      run(G, 8, { passive: true }, () => {
        tick();
        // (GCD_REACH_PROBE=<attack>: the nearest either paw's toe and the snout come to the hero's axis, xz)
        if (PR) for (const q of [d.rig.pt.arms[0].toe, d.rig.pt.arms[1].toe, d.rig.pt.snout]) near = Math.min(near, Math.hypot(q.x - p.position.x, q.z - p.position.z));
        if (ans === 'block' && !input.buttons[1]) input.press(1);
        return !d.brain.action && !live;
      });
      if (PR) out(`      ${name} ${ans}/${u}: the nearest a toe or the snout came to him ${near.toFixed(2)} m (xz), ${rows.filter((r) => r.move === name && r.ans === ans && r.edge === u).length} met`);
      cur = null;
      live = null;
      input.up(1);
      run(G, 0.05, { passive: true });
      p.debug.heal();
    }
  }
  C.setContactMode(m0);
  RM.setReachMode(r0);
  out(`   wyrm: ${n} attacks played, ${rows.length} melee blows met, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return rows;
}

const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : NaN);

// THE BAR (`npm test`: each boss suite's `reachbar`, tests/run.mjs): every level's boss is covered by its suite
// here, so a new level fails until it has one (reachBar checks this against the level registry).
/** Levels whose boss has no reach audit yet (its own suite is open), named here so the bar says so. */
export const REACH_NONE = Object.freeze(['interchange']);
export const REACH_SUITES = Object.freeze({ cinderwood: 'integ', ash: 'duel', starless: 'lord', ring: 'asc', fox: 'fox', grove: 'sheath', code: 'woke', city: 'city', veil: 'veil', foundry: 'saint' });
export const REACH_BAR = Object.freeze({ short: 0.25, median: 0.1 });
// The wyrm, until its tail, its wings and the far end of its rakes are mended (its spheres are the drawn parts' size,
// its rakes aimed; what is left is its AI bands and its poses: docs/COMBAT.md "The reach"): a bar on its totals, so it
// can only get better. Its blows land in a different order run to run, so no per-blow list.
export const WYRM_BAR = Object.freeze({ median: 0.15, share: 0.4, worst: 1.6 });
// Blows the reach pass cannot mend inside its own data (the pose is the cause: the motion pass's), each with why.
// An entry that no longer falls short fails the bar too, so the list only shrinks.
//   boss: { 'move#beat': 'why' }
const ARC = 'the cut\'s drawn arc does not come in to a hero at 1.1 - 1.8 m, where his zone stands him (the pose)';
const SHORT_LIMB = 'the limb is drawn short of a hero with the bodies touching (0.87 - 1.1 m): nothing can step him closer (the pose)';
const DRAW = 'the draw has no pose between the held cock and the follow-through (ADR-144: the cut is never drawn on him)';
export const REACH_OPEN = Object.freeze({
  starless: { 'veiledHand#5': ARC, 'eclipse#4': ARC, 'grindingWheel#4': ARC, 'grindingWheel#6': ARC, 'streakFlurry3#3': ARC, 'judgment#4': ARC, 'redEclipse#3': ARC },
  ring: { 'heavenEarth#0': SHORT_LIMB },
  // (2026-12-04, ADR-combat-standard: at the readable pace the blow before pushes him back during the held cock; more
  // step-in (close 1.65 / 1.9) changed nothing, 0.26 - 0.27 m short: the pose)
  ash: { 'ashRain#5': 'the held cock lets the blow before push him back; more step-in changed nothing (the pose)', 'petals#3': 'the same' },
  fox: { 'snapJab#0': 'a snap from his guard with no step: its zone is the band his AI throws it from (trimmed, it whiffed there: fox timing)', 'snapKnee#0': SHORT_LIMB, 'streakFlurry#3': SHORT_LIMB },
  grove: { 'lightless#0': DRAW, 'moonRise#0': DRAW, 'refusalDraw#3': DRAW, 'answerDraw#1': DRAW, 'threeAutumns#0': DRAW },
  veil: { 'fourSides#0': SHORT_LIMB },
  foundry: { 'thurible#0': SHORT_LIMB, 'thurible#1': SHORT_LIMB, 'requiem#0': 'kept as authored: mended, his phase 4 asked fewer cues than its floor (saint tunePace)' }, // (Thurible and Requiem kept as authored: mended, phase 4 asked fewer cues than its floor, saint tunePace)
});

/** The wyrm's bar: wyrmReachAudit standing, where its AI throws each attack; the same limits and REACH_OPEN.cinderwood. */
export async function wyrmReachBar(H) {
  const { out, assert } = H;
  // (the wyrm's reach is `?reach=b`, opt-in: its bar holds that option to its totals)
  const rows = await wyrmReachAudit({ ...H, reach: H.reach ?? 'b', answers: H.answers ?? ['stand'] });
  const S = reachTable(rows, out, REACH_BAR.short, 12);
  const share = rows.length ? S.over / rows.length : 1;
  assert(rows.length > 20 && share <= WYRM_BAR.share, `the wyrm: at most ${WYRM_BAR.share * 100} % of its blows land more than ${REACH_BAR.short} m short of the hero (${S.over} of ${rows.length}, ${Math.round(share * 100)} %; before the reach pass 77 %)`);
  assert(S.med < WYRM_BAR.median, `the wyrm: the median blow meets him (${(S.med * 100).toFixed(1)} cm, under ${WYRM_BAR.median * 100} cm; before 104 cm)`);
  assert(S.worst <= WYRM_BAR.worst, `the wyrm: no blow lands more than ${WYRM_BAR.worst} m short (worst ${S.worst.toFixed(2)} m; before 9.07 m)`);
  return H.G;
}

/**
 * The asserted bar: reachAudit from the middle and the far edge of each move's zone, the hero standing (where each
 * blow's knockback leaves him), every phase. No melee blow lands more than REACH_BAR.short short (but the listed open
 * ones), the median under REACH_BAR.median. H: the suite's harness as reachAudit's, `assert`, and `boss` as in
 * REACH_SUITES' values' suites (its id in the level registry: `level`).
 */
export async function reachBar(H) {
  const { out, assert, imp } = H;
  const { LEVELS } = await imp('src/levels/index.js');
  // (REACH_NONE: a level whose boss no reach audit reads yet: the Hauler, a machine on its own rig, ADR-interchange)
  const missing = LEVELS.map((L) => L.id).filter((id) => !REACH_SUITES[id] && !REACH_NONE.includes(id));
  assert(!missing.length, `every level's boss has a reach bar (REACH_SUITES): ${missing.length ? 'missing ' + missing.join(', ') : LEVELS.length + ' levels'}`);
  const R = await reachAudit({ ...H, edges: H.edges ?? [0.72, 0.97], answers: H.answers ?? ['stand'] });
  const S = reachTable(R.rows, out, REACH_BAR.short, 12);
  const open = REACH_OPEN[H.level] ?? {};
  const melee = R.rows.filter((r) => !r.ranged && !r.area);
  const short = melee.filter((r) => r.gap > REACH_BAR.short && !open[`${r.move}#${r.bi}`]);
  const keys = [...new Set(short.map((r) => `${r.move}#${r.bi}`))];
  assert(melee.length > 20 && !short.length, `${H.boss}: no blow lands more than ${REACH_BAR.short} m short of the hero (${melee.length} blows${short.length ? `; ${short.length} short: ${keys.slice(0, 8).join(', ')}` : ''})`);
  assert(S.med < REACH_BAR.median, `${H.boss}: the median blow meets him (${(S.med * 100).toFixed(1)} cm, under ${REACH_BAR.median * 100} cm)`);
  for (const [k, why] of Object.entries(open)) {
    const L = melee.filter((r) => `${r.move}#${r.bi}` === k);
    assert(L.some((r) => r.gap > REACH_BAR.short), `${H.boss} ${k} is still listed open (${why}) and still falls short (${L.length ? Math.max(...L.map((r) => r.gap)).toFixed(2) : 'not met'} m)`);
  }
  return R.G;
}

/** The reach audit's table: per move and beat, then the boss's line. `bar` (m): a blow further short counts. */
export function reachTable(rows, out, bar = 0.25, top = 30) {
  const melee = rows.filter((r) => !r.ranged && !r.area);
  const by = new Map();
  for (const r of melee) {
    const k = `${r.move}#${r.bi}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(r);
  }
  out('   move#beat              n  hit/blk  gap med   max  >bar  dist  along  zone  close dash  kbPrev');
  for (const [k, L] of [...by].sort()) {
    const g = L.map((r) => r.gap), f = L[0];
    out(`   ${k.padEnd(22)} ${String(L.length).padStart(2)}  ${String(L.filter((r) => r.kind === 'hit').length).padStart(2)}/${String(L.filter((r) => r.kind === 'block').length).padEnd(2)}   ${med(g).toFixed(2).padStart(5)}  ${Math.max(...g).toFixed(2).padStart(5)}  ${String(L.filter((r) => r.gap > bar).length).padStart(3)}  ${med(L.map((r) => r.dist)).toFixed(2)}  ${med(L.map((r) => r.along ?? NaN)).toFixed(2).padStart(5)}  ${((f.zr ?? 0) + Math.max(0, f.fwd ?? 0)).toFixed(2).padStart(4)}  ${(f.close ?? 0).toFixed(2)} ${(f.dash ?? 0).toFixed(1).padStart(4)}  ${f.kbPrev ?? '-'}${f.strike ? ' ' + f.strike : ''}`);
  }
  const g = melee.map((r) => r.gap);
  const over = melee.filter((r) => r.gap > bar);
  // (a ring blow, a stomp's or a heel's shock round him: its own line; it hits where its shock is drawn)
  const areas = rows.filter((r) => r.area && !r.ranged), ga = areas.map((r) => r.gap);
  const byA = new Map();
  for (const r of areas) byA.set(`${r.move}#${r.bi}`, [...(byA.get(`${r.move}#${r.bi}`) ?? []), r.gap]);
  if (areas.length) out(`   rings: ${[...byA].sort().map(([k, L]) => `${k} ${med(L).toFixed(2)}/${Math.max(...L).toFixed(2)}`).join(' · ')}`);
  out(`   ALL: ${melee.length} melee blows, median ${med(g).toFixed(3)} m, ${over.length} more than ${bar} m short (${melee.length ? Math.round((100 * over.length) / melee.length) : 0} %), worst ${g.length ? Math.max(...g).toFixed(2) : '-'} m; rings ${areas.length} (median ${ga.length ? med(ga).toFixed(2) : '-'}, ${areas.filter((r) => r.gap > bar).length} short), ranged ${rows.filter((r) => r.ranged).length} (not counted)`);
  const worst = [...melee].sort((a, b) => b.gap - a.gap).slice(0, top);
  if (worst.length && top) out(`   worst: ${worst.map((r) => `${r.move}#${r.bi} p${r.ph} ${r.ans}/${r.edge} ${r.kind} ${r.gap.toFixed(2)}`).join(' · ')}`);
  return { n: melee.length, med: med(g), over: over.length, worst: g.length ? Math.max(...g) : 0, rings: areas.length, ringsOver: areas.filter((r) => r.gap > bar).length };
}
