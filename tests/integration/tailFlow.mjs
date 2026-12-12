// The tail's flow (`?tailFlow=a`, src/entities/dragon/polish/tail.js), the integ scenario `tailflow`: the same fight
// built four times: the flow off ('0', the tail before it), on ('a', the default) and with the wag ('b', 'c'). Measured on the rig's tail chain (where the hit
// spheres ride): between moves the tail is open (no joint near the bend limit) and moves against the body; in the tail
// blows its far third bends smoothly (no joint bent far past its neighbours: the hooked tip), nothing is NaN, and every
// blow lands on the same frame (within two) with the same result as with the flow off. The wag ('b', 'c') swings the
// standing tail wider than 'a', is gone in the tail blows' active windows (and all but gone 0.4 s into a windup), keeps
// the far tail as smooth and lands every blow as 'a' does.

const deg = (r) => (r * 180) / Math.PI;

export async function tailFlowScenario(h) {
  const { imp, out, assert, build, fightSetup, settle, place, run, DT } = h;
  out('\n== scenario TAILFLOW (?tailFlow: the tail open and moving between moves, a smooth whip, its blows on the same frames; the wag) ==');
  const TF = await imp('src/entities/dragon/polish/tail.js');
  const { ATTACKS } = await imp('src/entities/dragon/attacks.js');
  const { TUNING } = await imp('src/entities/dragon/tuning.js');
  const mode0 = TF.tailFlowMode();
  const MOVES = ['tail', 'tailLash', 'pivotLash'].filter((m) => ATTACKS[m]).sort((a, b) => (TUNING.attacks[a]?.phase ?? 1) - (TUNING.attacks[b]?.phase ?? 1));
  const R = {};
  for (const mode of ['0', 'a', 'b', 'c']) {
    TF.setTailFlow(mode);
    const G = build();
    fightSetup(G);
    const { game } = G;
    const d = game.dragon, p = game.player;
    const tail = d.rig.tail, n = tail.n, P = tail.p;
    const bend = new Float64Array(n + 1);
    // one frame's measures: the far joints' (from the 10th of 15) bend and kink (bend past its neighbours' mean), NaN,
    // the tail's middle heading in the body's frame
    const m = { bendD: 0, kinkD: 0, nan: false, hMin: Infinity, hMax: -Infinity, wagHot: 0 };
    const reset = () => Object.assign(m, { bendD: 0, kinkD: 0, nan: false, hMin: Infinity, hMax: -Infinity, wagHot: 0 });
    const frame = () => {
      for (let j = 1; j < n; j++) {
        const a = P[j], b = P[j - 1], c = P[j + 1];
        const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
        const cs = (ux * vx + uy * vy + uz * vz) / Math.max(1e-9, Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz));
        bend[j] = deg(Math.acos(Math.max(-1, Math.min(1, cs))));
        if (!Number.isFinite(a.x + a.y + a.z)) m.nan = true;
      }
      for (let j = 10; j < n; j++) {
        m.bendD = Math.max(m.bendD, bend[j]);
        const nb = j + 1 < n ? (bend[j - 1] + bend[j + 1]) / 2 : bend[j - 1];
        if (bend[j] - nb > m.kinkD) { m.kinkD = bend[j] - nb; m.at = `j${j} ${d.brain.action?.phase ?? '-'} ${(game.time - (m.t0 ?? 0)).toFixed(2)} [${Array.from(bend.slice(1, n), (x) => x.toFixed(0)).join(' ')}]`; }
      }
      const q = P[Math.round(n / 2)], dx = q.x - d.position.x, dz = q.z - d.position.z, c = Math.cos(d.yaw), s = Math.sin(d.yaw);
      const hd = deg(Math.atan2(dx * c - dz * s, -(dx * s + dz * c)));
      m.hMin = Math.min(m.hMin, hd);
      m.hMax = Math.max(m.hMax, hd);
      // the wag's share in a blow's active window, or past the first 0.4 s of its windup
      const act = d.brain.action, ph = String(act?.phase ?? '');
      if (act && (/^active/.test(ph) || (/^windup/.test(ph) && (act.t ?? act.time ?? 1) >= 0.4))) m.wagHot = Math.max(m.wagHot, d.rig._tailFlow?.wag ?? 0);
    };
    const r = (R[mode] = { idle: null, moves: {}, G });
    // between moves: 4 s standing
    settle(G);
    place(G, 6, 0);
    run(G, 0.5, { passive: true });
    reset();
    // (and the standing tail's own sway never passes the speed at which a tail sphere wrecks the world: dragon.js _wreck)
    const WB = TUNING.world.body, hp0 = d.hurtSpheres.map((s) => ({ x: s.x, y: s.y, z: s.z }));
    let wreck = 0;
    for (let i = 0; i < Math.round(4 / DT); i++) {
      run(G, DT, { passive: true });
      p.hp = p.maxHp;
      frame();
      d.hurtSpheres.forEach((s, k) => {
        const q = hp0[k];
        if (!q) return;
        const v = Math.hypot(s.x - q.x, s.y - q.y, s.z - q.z) / DT;
        if (s.part === 'tail' && v > WB.minSpeed + TF.tailFlowWreckPad(d.rig, s)) wreck = Math.max(wreck, v);
        q.x = s.x;
        q.y = s.y;
        q.z = s.z;
      });
    }
    r.idle = { ...m, range: m.hMax - m.hMin, wreck };
    // the tail blows, the hero behind (the sweep) or in front (the strings), kept alive
    for (const name of MOVES) {
      const ph = TUNING.attacks[name]?.phase ?? 1;
      if (ph > (d.phase ?? 1)) d.enterPhase(ph);
      settle(G);
      place(G, name === 'tail' ? 6 : 4, name === 'tail' ? 3 : 0);
      const h0 = G.hits.length, t0 = game.time;
      reset();
      m.t0 = game.time;
      d.brain.startAction(ATTACKS[name]);
      for (let i = 0; i < Math.round(7 / DT); i++) {
        run(G, DT, { passive: true });
        p.hp = p.maxHp;
        frame();
        if (!d.brain.action) break;
      }
      const hits = G.hits.slice(h0).filter((x) => x.attack === name).map((x) => ({ t: x.t - t0, r: x.r }));
      r.moves[name] = { ...m, hits };
    }
  }
  TF.setTailFlow(mode0);
  const f1 = (x) => x.toFixed(1);
  const A = R.a, O = R['0'];
  out(`  between moves: the far tail's sharpest bend ${f1(O.idle.bendD)}° → ${f1(A.idle.bendD)}°, its middle's heading in the body's frame over 4 s ${f1(O.idle.range)}° → ${f1(A.idle.range)}°`);
  assert(!A.idle.nan && A.idle.bendD <= 20, `the flow: the tail stands open between moves (the far joints bend at most ${f1(A.idle.bendD)}° <= 20; off: ${f1(O.idle.bendD)}°, the hook held at the kink smoother's 26°), no NaN`);
  assert(A.idle.range >= O.idle.range + 2, `the flow: the tail moves against the body while it stands (${f1(A.idle.range)}° of heading >= ${f1(O.idle.range)} + 2)`);
  for (const name of MOVES) {
    const a = A.moves[name], o = O.moves[name];
    const ht = (x) => x.hits.map((q) => `${q.t.toFixed(3)} ${q.r}`).join(', ') || 'none';
    if (process.env.TFDBG) out(`    (at ${o.at} / ${a.at})`);
    out(`  ${name}: the far tail's worst kink ${f1(o.kinkD)}° → ${f1(a.kinkD)}°, sharpest bend ${f1(o.bendD)}° → ${f1(a.bendD)}°; hits ${ht(o)} → ${ht(a)}`);
    assert(!a.nan && a.kinkD <= 10, `${name}: a smooth whip with the flow (no far joint bent more than 10° past its neighbours: ${f1(a.kinkD)}°; off ${f1(o.kinkD)}°), no NaN`);
    const same = a.hits.length === o.hits.length && a.hits.every((q, i) => q.r === o.hits[i].r && Math.abs(q.t - o.hits[i].t) <= 2 * DT + 1e-6);
    assert(o.hits.length > 0 && same, `${name}: its blows land as with the flow off (the same results, within two frames: ${ht(o)} / ${ht(a)})`);
  }
  for (const w of ['b', 'c']) {
    const B = R[w];
    out(`  ${w} (the wag${w === 'c' ? ', lifting' : ''}): the standing tail's heading over 4 s ${f1(A.idle.range)}° → ${f1(B.idle.range)}°, far bend ${f1(A.idle.bendD)}° → ${f1(B.idle.bendD)}°`);
    assert(B.idle.wreck <= O.idle.wreck && A.idle.wreck <= O.idle.wreck, `${w}: the standing tail's own sway wrecks no more than the tail before it (fastest tail sphere over its wreck speed: ${f1(B.idle.wreck)} m/s; a ${f1(A.idle.wreck)}, off ${f1(O.idle.wreck)}, its turn to the hero)`);
    assert(!B.idle.nan && B.idle.bendD <= 20 && B.idle.range >= A.idle.range + 4, `${w}: the standing tail wags wider than a's (${f1(B.idle.range)}° >= ${f1(A.idle.range)} + 4), still open (${f1(B.idle.bendD)}° <= 20), no NaN`);
    for (const name of MOVES) {
      const a = A.moves[name], b = B.moves[name];
      const ht = (x) => x.hits.map((q) => `${q.t.toFixed(3)} ${q.r}`).join(', ') || 'none';
      out(`    ${name}: kink ${f1(a.kinkD)}° → ${f1(b.kinkD)}°, the wag at most ${b.wagHot.toFixed(3)} in the windup (from 0.4 s) and the active window; hits ${ht(b)}${process.env.TFDBG ? ` (at ${b.at} / a ${a.at})` : ''}`);
      assert(!b.nan && b.kinkD <= 10 && b.kinkD <= a.kinkD + 0.5, `${w} ${name}: the far tail as smooth as a's (${f1(b.kinkD)}° <= ${f1(a.kinkD)} + 0.5), no NaN`);
      assert(b.wagHot <= 0.05, `${w} ${name}: no wag in the blow's windup (past 0.4 s) or active window (${b.wagHot.toFixed(3)} <= 0.05)`);
      const same = b.hits.length === a.hits.length && b.hits.every((q, i) => q.r === a.hits[i].r && Math.abs(q.t - a.hits[i].t) <= 2 * DT + 1e-6);
      assert(a.hits.length > 0 && same, `${w} ${name}: its blows land as with a (within two frames: ${ht(a)} / ${ht(b)})`);
    }
  }
  return R.a.G;
}
