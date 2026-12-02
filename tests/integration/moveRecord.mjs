// The move checks' recorder (moveChecks.mjs; opt-in, report-only): plays one move of one actor frame by
// frame on the real rig, headless, and returns a RECORD: every tracked point in the world each frame, the
// root, the joints' facings, and the move's beats (windup start, contact, end). The metrics (moveMetrics.mjs)
// read only records, so the same numbers come out of any actor.
//
// The method is the audits' (motionAudit.mjs / swordAudit.mjs): a duelist boss's move is triggered through the
// Lab hook (d.debug.trigger) with his AI off and the hero standing still at the middle of the move's band; the
// hero's moves are played through the real input (clicks, Space, the guard button, the stick).
//
// A record: { actor, move, kind: 'humanoid' | 'wyrm', scale, bladeLen, frames: [F], iStart, iEnd, beats: [B], joins: [J] }
//   F: { t, label, air, hs, P: [x,y,z] root, yaw, pts: { name: [x,y,z] world }, pel, ch (world yaws, rad),
//        headYaw / headPitch (the head off the chest, rad), elz / knz (the elbow's / knee's bend side, R and L) }
//   B: { iStart, iImpact, iEnd, tell, feint }   J: { i, from, to } (a chained hit's first frame)
export const PTS = ['pelvis', 'chest', 'head', 'shR', 'elR', 'hand', 'guard', 'tip', 'shL', 'elL', 'wrL', 'hipR', 'knR', 'anR', 'hipL', 'knL', 'anL'];
export const PRE = 6; // frames recorded before a move starts (its blend in)
export const POST = 24; // ... and after it ends (its blend back to the ready stance)

export function makeRecorder(H) {
  const { THREE, build } = H;
  const DT = 1 / 60;
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), s3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const arr = (x) => [x.x, x.y, x.z];
  const at = (o, x = 0, y = 0, z = 0) => arr(v.set(x, y, z).applyMatrix4(o.matrixWorld));
  const yawOf = (o) => { o.getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
  const clipOf = (p) => { const a = p.atk, def = a?.def; if (!def || (p.state !== 'attack' && p.state !== 'heavy')) return null; return (p.anim.atkDef === def && p.anim.atkAnim ? p.anim.atkAnim : def.anim)?.clip ?? null; };

  /** One frame of a humanoid rig (the hero's skeleton: the hero and every duelist boss share it). The
   *  skeleton is read with the drawn lean OFF (model.js installLean: the drawn root is T · lean shear · R ·
   *  draw scale; gameplay, the IK and the hits read it off), so lengths and angles are the 1.85 m body's in
   *  metres; `dpts` are the same points as DRAWN (lean and draw scale on): the screen metrics read those. */
  function sampleHumanoid(rig, blade, posY, lean) {
    const R = rig;
    const read = () => {
      R.root.updateMatrixWorld(true);
      return {
        pelvis: at(R.pelvis), chest: at(R.chest, 0, 0.12, 0), head: at(R.head, 0, 0.13, 0),
        shR: at(R.arms.R.upper), elR: at(R.arms.R.fore), hand: at(R.sword),
        guard: at(R.sword, 0, 0, blade.guard), tip: at(R.sword, 0, 0, blade.tip),
        shL: at(R.arms.L.upper), elL: at(R.arms.L.fore), wrL: R.arms.L.wrist ? at(R.arms.L.wrist) : at(R.arms.L.fore, 0, -0.26, 0),
        hipR: at(R.legs.R.thigh), knR: at(R.legs.R.shin), anR: at(R.legs.R.foot),
        hipL: at(R.legs.L.thigh), knL: at(R.legs.L.shin), anL: at(R.legs.L.foot),
        foreEnd: at(R.arms.R.fore, 0, -0.27, 0), // (model.js DIM.foreArm: elbow → grip centre)
      };
    };
    const on = lean ? lean.on : false;
    const dpts = read();
    if (lean) lean.on = false;
    const pts = read();
    R.root.getWorldPosition(v);
    const P = [v.x, v.y, v.z];
    R.root.getWorldQuaternion(q);
    v.set(0, 0, 1).applyQuaternion(q);
    const yaw = Math.atan2(v.x, v.z);
    // the head off the chest, and the chest off the pelvis (each in the lower one's frame): yaw and pitch
    const off = (lower, upper) => {
      lower.getWorldQuaternion(qi).invert();
      upper.getWorldQuaternion(q);
      v.set(0, 0, 1).applyQuaternion(q).applyQuaternion(qi);
      return [Math.atan2(v.x, v.z), Math.asin(Math.max(-1, Math.min(1, v.y)))];
    };
    const [headYaw, headPitch] = off(R.chest, R.head);
    const [twist] = off(R.pelvis, R.chest);
    // a hinge's side: the lower bone's direction against the upper bone's own +z (front) axis
    const side = (upper, a, b) => {
      upper.getWorldQuaternion(q);
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      return d.dot(f);
    };
    // the sword in the hand: its grip at the forearm's end (a sheathed or a thrown blade is not: Lu Wusheng's
    // scabbard, Xin Yi's guns; the blade metrics skip those frames)
    const inHand = Math.hypot(pts.hand[0] - pts.foreEnd[0], pts.hand[1] - pts.foreEnd[1], pts.hand[2] - pts.foreEnd[2]) < 0.1;
    const s = {
      P, yaw, pts, dpts, inHand, pel: yawOf(R.pelvis), ch: yawOf(R.chest), headYaw, headPitch, twist,
      elz: [side(R.arms.R.upper, pts.elR, pts.foreEnd), side(R.arms.L.upper, pts.elL, pts.wrL)],
      knz: [side(R.legs.R.thigh, pts.knR, pts.anR), side(R.legs.L.thigh, pts.knL, pts.anL)],
      ground: posY,
    };
    if (lean) { lean.on = on; R.root.updateMatrixWorld(true); }
    return s;
  }

  // ------------------------------------------------------------------------------------------- bosses
  /** The duelist harness's opening (swordAudit's): the flow in the fight, his AI off, in his form. */
  function duelStage(G, { dist, form }) {
    const { game } = G;
    const d = game.dragon, p = game.player;
    G.run(0.2);
    game.flow.debug.toState('boss');
    d.debug.setAI(false);
    p.debug.god = true;
    // his form: through the boss's own Lab hook (setForm / setPhase: some play their transitions, one phase at
    // a time; wait for each to end), else straight in (enterPhase: the gear of a transition is then not worn)
    for (let tries = 0; form > 1 && d.phase !== form && tries < 4; tries++) {
      if (d.debug.setForm) d.debug.setForm(form);
      else if (d.debug.setPhase) d.debug.setPhase(form);
      else d.enterPhase(form);
      G.run(0.1);
      for (let i = 0; i < 1500 && d.mode !== 'foot'; i++) { p.hp = p.maxHp; G.tick(DT); }
    }
    G.run(0.6);
    d.position.set(0, 0, 0);
    d.yaw = Math.PI; // facing north (−z), the hero north of him: the camera sees his back; any facing is
    // projected afterwards (moveMetrics.mjs FACINGS), this one only fixes the world the move plays in
    p.debug.teleport(0, -dist);
    p.yaw = 0;
    G.run(0.7, () => { p.debug.teleport(0, -dist); game.mouseGround.set(0, 0, 0); });
  }

  function bladeOf(d) {
    const B = d.kit?.blade ?? {};
    const tip = B.tip ?? 1, guard = B.guard ?? 0.1;
    return { tip, guard, len: tip - guard };
  }

  /** Every move a duelist boss has (the Lab's list plus his transitions), with its form. */
  function bossMoves(levelId) {
    const G = build(levelId);
    const d = G.game.dragon;
    if (!d.kit?.MOVES) return { kind: d.constructor.name, moves: [] };
    const M = d.kit.MOVES;
    const names = d.kit.MOVE_NAMES.filter((n) => !M[n].hidden);
    return { kind: d.constructor.name, moves: names.map((n) => ({ name: n, form: Math.max(1, M[n].phase ?? 1), transition: !!M[n].transition, label: M[n].label })) };
  }

  function recordBoss(levelId, name, { maxSec = 25, real = false } = {}) {
    const G = build(levelId, { real });
    const { game } = G;
    const d = game.dragon, p = game.player;
    const def = d.kit.MOVES[name];
    if (!def) return { fail: 'no such move' };
    const form = def.transition ? Math.max(1, (def.phase ?? 2) - 1) : Math.max(1, def.phase ?? 1);
    const band = def.band ?? [0, 4];
    const dist = Math.min(7, Math.max(1.6, (band[0] + Math.min(band[1], 8)) / 2));
    duelStage(G, { dist, form });
    const blade = bladeOf(d);
    const frames = [];
    const keep = () => { p.hp = p.maxHp; p.debug.teleport(p.position.x, p.position.z); };
    const push = (label, t) => {
      const s = sampleHumanoid(d.rig, blade, d.position.y, d.lean);
      s.t = t;
      s.label = label;
      s.hs = game.hitstopTimer > 0 || game.dt < 0.5 * DT;
      frames.push(s);
      return s;
    };
    for (let i = 0; i < PRE; i++) { keep(); G.tick(DT); push('before', -(PRE - i) * DT); }
    const ok = d.debug.trigger(name);
    if (!ok) {
      // a terrain move needs the level's pieces: again on the real set
      if (!real) return recordBoss(levelId, name, { maxSec, real: true });
      return { fail: `trigger refused (form ${form}, phase ${d.phase}, mode ${d.mode}${def.needs ? ', needs ' + def.needs : ''}${def.terrain ? ', terrain ' + def.terrain : ''})` };
    }
    const A = d.brain.act;
    if (!A) return { fail: 'no act after trigger' };
    const iStart = frames.length;
    let after = -1, px = d.position.x, pz = d.position.z, iEnd = -1;
    const beats = A.beats.map((b) => ({ start: b.start, impact: b.impact, end: b.end, tell: b.def?.tell ?? null, feint: !!b.feint, dash: !!(b.def?.dash || b.def?.flit || b.def?.blink || b.def?.leap || b.def?.lift), iStart: -1, iImpact: -1, iEnd: -1 }));
    for (let i = 0; i < Math.round(maxSec / DT); i++) {
      keep();
      G.tick(DT);
      const inAct = d.brain.act === A;
      if (!inAct && after < 0) { after = 0; iEnd = frames.length - 1; }
      if (after >= 0 && after++ >= POST) break;
      const s = push(inAct ? 'move' : 'after', inAct ? A.t : (A.end ?? A.t) + after * DT);
      const jump = Math.hypot(d.position.x - px, d.position.z - pz) > 0.4;
      px = d.position.x;
      pz = d.position.z;
      const gv = Math.hypot(d.pilot?.groundVel?.x ?? 0, d.pilot?.groundVel?.z ?? 0);
      // jump: a one-frame teleport (a blink: the body's pops across it are not motion); air: off the ground or
      // carried (a leap, a dash, a flier's hover: the root's own jolt and the feet's slide are not read)
      s.jump = jump;
      s.air = jump || d.position.y > 0.05 || !!d.brain.leap || gv > 6 || (inAct && beats.some((b) => b.dash && A.t >= b.start && A.t <= b.end + 0.1));
      if (inAct) for (const b of beats) {
        if (b.iStart < 0 && A.t >= b.start - 1e-6) b.iStart = frames.length - 1;
        if (b.iImpact < 0 && A.t >= b.impact - 1e-6) b.iImpact = frames.length - 1;
        if (b.iEnd < 0 && A.t >= b.end - 1e-6) b.iEnd = frames.length - 1;
      }
    }
    if (iEnd < 0) iEnd = frames.length - 1;
    const ok2 = beats.filter((b) => b.iStart >= 0 && b.iImpact >= 0);
    for (const b of ok2) if (b.iEnd < 0) b.iEnd = iEnd;
    return {
      actor: levelId, move: name, kind: 'humanoid', form, real, dist: +dist.toFixed(2), scale: d.drawScale ?? 1, bladeLen: blade.len, hasBlade: blade.len > 0.3,
      drawScale: d.drawScale ?? 1, frames, iStart, iEnd, beats: ok2.map((b) => ({ iStart: b.iStart, iImpact: b.iImpact, iEnd: b.iEnd, tell: b.tell, feint: b.feint })), joins: [],
    };
  }

  // --------------------------------------------------------------------------------------------- hero
  // The hero's moves on the Ashfall Courtyard (a duelist foe, AI off, standing 14 m north of him unless the
  // move needs him near): each recipe drives the real input and says when the move starts and ends.
  const HERO_FOE = 'ash';
  async function heroDims() {
    const { DIM } = await H.imp('src/entities/player/model.js');
    return DIM;
  }

  function heroStage(G, { foeDist = 14, explore = false } = {}) {
    const { game } = G;
    const d = game.dragon, p = game.player;
    G.run(0.2);
    game.flow.debug.toState(explore ? 'explore' : 'boss');
    d.debug.setAI?.(false);
    p.debug.god = true;
    p.debug.infiniteFlasks = true;
    d.position.set(0, 0, -foeDist);
    d.yaw = 0;
    p.debug.teleport(0, 0);
    p.yaw = Math.PI;
    G.aim = () => game.mouseGround.set(p.position.x, 0, p.position.z - 60);
    G.run(1.0, () => { G.aim(); d.position.set(0, 0, -foeDist); });
  }

  /** The hero's recipes. Each: (G, rec) => drives input and calls rec.frame() every tick. */
  const HERO = {
    combo: { label: 'the shipped light combo (combo a: five hits, the ending slash last)' },
    single: { label: 'hit 1 from rest (the hold), back to the hold' },
    dodge: { label: 'a roll forward from the hold' },
    guard: { label: 'the braced guard raised from the hold, held 1 s, let go' },
    parry: { label: 'a real parry of the Ash Disciple\'s falling cut (blue), tapped 0.1 s before the impact' },
    stand: { label: 'the explore stand, 3 s' },
    hold: { label: 'the fight hold near a foe, 3 s' },
    run: { label: 'a steady run north toward the foe, 1.6 s (after 0.8 s to get going)' },
    strafe: { label: 'a steady run east, across the foe 14 m north (not in the good set)' },
    // (ADR-hero-joins / ADR-hero-feet-plant: the joins and the turns the plan's films are about; not in the good set)
    turns: { label: 'the light combo, the aim swung 70° to his left before each hit (the feet through the turns)' },
    runCut: { label: 'a run north, hit 1 out of it, the stick let go (the run → swing → stand joins)' },
    cutGuard: { label: 'hit 1, the guard raised in its recovery (a swing cancelled into the guard)' },
    shoved: { label: 'a blow taken unguarded from the front: 20 damage, knockback 6 (the flinch and the shove)' },
  };

  async function recordHero(kind) {
    const DIM = await heroDims();
    const blade = { tip: DIM.drawnTip, guard: DIM.guard, len: DIM.drawnTip - DIM.guard };
    const G = build(HERO_FOE);
    const { game, input } = G;
    const p = game.player, d = game.dragon;
    heroStage(G, { explore: kind === 'stand', foeDist: kind === 'parry' ? 2.4 : kind === 'run' || kind === 'runCut' ? 40 : 14 });
    let aimYaw = Math.PI; // (turns: the aim swung round before each hit)
    if (kind === 'turns') G.aim = () => game.mouseGround.set(p.position.x + 60 * Math.sin(aimYaw), 0, p.position.z + 60 * Math.cos(aimYaw));
    const frames = [];
    let label = 'before';
    let px = p.position.x, pz = p.position.z;
    const step = (each) => {
      each?.();
      if (kind !== 'parry' && kind !== 'stand') d.position.set(0, 0, kind === 'run' || kind === 'runCut' ? -40 : -14);
      G.aim();
      G.tick(DT);
      p.hp = p.maxHp;
      const s = sampleHumanoid(p.rig, blade, p.position.y, p.lean);
      s.t = frames.length * DT;
      s.label = label;
      s.hs = game.hitstopTimer > 0 || game.dt < 0.5 * DT;
      s.state = p.state;
      s.atk = p.atk;
      s.atkT = p.atk?.t ?? null; // (the attack object lives on: its clock now, not at this frame)
      s.clip = clipOf(p);
      const jump = Math.hypot(p.position.x - px, p.position.z - pz) > 0.4;
      px = p.position.x;
      pz = p.position.z;
      s.jump = jump;
      s.air = jump || p.position.y > 0.05;
      frames.push(s);
      return s;
    };
    const go = (sec, each) => { for (let i = 0, n = Math.round(sec / DT); i < n; i++) step(each); };
    for (let i = 0; i < PRE; i++) step();
    const iStart = frames.length;
    const beats = [], joins = [];
    let iEnd = -1;
    if (kind === 'combo' || kind === 'single' || kind === 'turns') {
      label = 'move';
      const nHits = kind === 'single' ? 1 : 5;
      let clicked = new Set(), hits = 0, lastAtk = null, done = -1;
      if (kind === 'turns') aimYaw += 1.22;
      input.click(0);
      for (let i = 0; i < 600; i++) {
        const s = step(() => {
          const a = p.atk;
          if (a && a !== lastAtk) { lastAtk = a; hits++; }
          // the next click as this hit's recovery begins (inside its chain window)
          if (a && hits < nHits && !clicked.has(a) && a.t >= (a.def.windup ?? 0) + (a.def.active ?? 0)) { clicked.add(a); if (kind === 'turns') aimYaw += 1.22; input.click(0); }
        });
        if (done < 0 && hits >= nHits && !s.atk) done = frames.length - 1;
        if (done >= 0 && frames.length - 1 - done >= POST) break;
      }
      iEnd = done < 0 ? frames.length - 1 : done;
      // the hits: each attack's frames, its contact = the tip's fastest frame inside its active frames
      let cur = null;
      for (let i = iStart; i <= iEnd; i++) {
        const a = frames[i].atk;
        if (a && (!cur || cur.atk !== a)) {
          if (cur) { cur.iEnd = i - 1; joins.push({ i, from: beats.length - 1, to: beats.length }); }
          cur = { atk: a, iStart: i, iEnd: -1, clip: frames[i].clip, tell: null, feint: false, windup: a.def.windup ?? 0, active: a.def.active ?? 0 };
          beats.push(cur);
        }
      }
      if (cur) cur.iEnd = iEnd;
      for (const b of beats) {
        const t0 = frames[b.iStart].t;
        let best = -1, bi = b.iStart;
        for (let i = Math.max(b.iStart, 1); i <= b.iEnd; i++) {
          const at = frames[i].atkT ?? (frames[i].t - t0);
          if (at < b.windup - 1e-6 || at > b.windup + b.active + 1e-6) continue;
          const A0 = frames[i - 1].pts.tip, A1 = frames[i].pts.tip, P0 = frames[i - 1].P, P1 = frames[i].P;
          const sp = Math.hypot(A1[0] - P1[0] - A0[0] + P0[0], A1[1] - P1[1] - A0[1] + P0[1], A1[2] - P1[2] - A0[2] + P0[2]);
          if (sp > best) { best = sp; bi = i; }
        }
        b.iImpact = bi;
        b.clip ??= frames[b.iStart + 1]?.clip ?? null;
        delete b.atk;
      }
      for (const f of frames) { delete f.atk; }
    } else if (kind === 'runCut') {
      input.axis = { x: 0, y: 1 };
      go(0.8);
      label = 'move';
      const i0 = frames.length;
      input.click(0);
      let a0 = null;
      for (let i = 0; i < 120; i++) { const s = step(); a0 ??= p.atk; if (a0 && (p.atk !== a0 || s.state !== 'attack')) break; }
      input.axis = { x: 0, y: 0 };
      go(0.6);
      iEnd = frames.length - 1;
      go(POST * DT);
      return finish({ iStart: i0, iEnd, beats: [], joins: [] });
    } else if (kind === 'cutGuard') {
      label = 'move';
      input.click(0);
      let held = false;
      for (let i = 0; i < 90 && !held; i++) step(() => { const a = p.atk; if (a && a.t >= (a.def.windup ?? 0) + (a.def.active ?? 0) + 0.04) { input.press(1); held = true; } });
      go(0.6);
      input.up(1);
      go(0.1);
      iEnd = frames.length - 1;
      go(POST * DT);
    } else if (kind === 'shoved') {
      label = 'move';
      p.debug.god = false;
      step(() => p.takeHit({ damage: 20, knockback: 6, kind: 'blow', attack: 'probe', tell: 'normal', from: { x: 0, z: -2 }, nx: 0, nz: 1 }));
      p.debug.god = true;
      go(1.2);
      iEnd = frames.length - 1;
      go(POST * DT);
    } else if (kind === 'dodge') {
      label = 'move';
      input.axis = { x: 0, y: 1 };
      step(() => input.tap('Space'));
      input.axis = { x: 0, y: 0 };
      let i0 = -1;
      for (let i = 0; i < 200; i++) {
        const s = step();
        if (s.state !== 'roll' && i > 3 && i0 < 0) i0 = frames.length - 1;
        if (i0 >= 0 && frames.length - 1 - i0 >= POST) break;
      }
      iEnd = i0 < 0 ? frames.length - 1 : i0;
    } else if (kind === 'guard') {
      label = 'move';
      input.press(1);
      go(1.0);
      input.up(1);
      go(0.05);
      iEnd = frames.length - 1;
      go(POST * DT);
    } else if (kind === 'parry') {
      // the disciple 2.4 m north, his falling cut (blue): the tap 0.1 s before its impact
      const A = (() => { d.debug.trigger('fallingAsh'); return d.brain.act; })();
      if (!A) return { fail: 'the foe would not swing' };
      const b0 = A.beats.find((b) => !b.feint);
      let tapped = -1;
      for (let i = 0; i < 400; i++) {
        p.debug.teleport(0, -0.0);
        const s = step(() => { if (tapped < 0 && d.brain.act === A && A.t >= b0.impact - 0.1) { input.click(1); tapped = frames.length; label = 'move'; } });
        if (tapped >= 0 && frames.length - tapped > 50) break;
        if (tapped < 0) s.label = 'before';
      }
      if (tapped < 0) return { fail: 'never tapped' };
      // the move: the tap to the hero back in his hold (state idle), at most 1.2 s
      const i1 = frames.findIndex((f, i) => i > tapped + 3 && f.state !== 'parry' && f.state !== 'block');
      iEnd = i1 < 0 ? frames.length - 1 : i1;
      go(POST * DT);
      frames.parried = frames.some((f) => f.state === 'parry');
      return finish({ iStart: tapped, iEnd, beats: [], joins: [], note: frames.parried ? 'parried' : 'NOT parried (blocked or hit)' });
    } else if (kind === 'stand' || kind === 'hold') {
      label = 'move';
      go(3.0);
      iEnd = frames.length - 1;
      go(POST * DT);
    } else if (kind === 'run' || kind === 'strafe') {
      // (run: north, toward the foe 40 m off, the run of a fight, his back to the lens; strafe: east)
      input.axis = kind === 'run' ? { x: 0, y: 1 } : { x: 1, y: 0 };
      go(0.8);
      label = 'move';
      const i0 = frames.length;
      go(1.6);
      iEnd = frames.length - 1;
      input.axis = { x: 0, y: 0 };
      go(POST * DT);
      return finish({ iStart: i0, iEnd, beats: [], joins: [] });
    }
    return finish({ iStart, iEnd, beats, joins });

    function finish(o) {
      for (const f of frames) { delete f.atk; }
      return { actor: 'hero', move: kind, kind: 'humanoid', form: 1, scale: p.drawScale, drawScale: p.drawScale, bladeLen: blade.len, hasBlade: true, frames, ...o };
    }
  }

  return { recordBoss, recordHero, bossMoves, HERO, PTS };
}
