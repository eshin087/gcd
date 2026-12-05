// The wyrm's look audit (opt-in: integ.mjs `wyrmgaze`; 2026-12-02, the owner: "the dragon boss still has moments
// where it does bad neck twist. one time i noticed is during the perfect dodge flash it seems to track him").
// Every frame of a move or a situation (the hero perfect-dodging and blinking behind it, parrying, standing at its
// side or behind, circling through its back), measured for a neck that whips or wrings:
//   roll    the fastest a neck joint or the head rolls about its own bone (deg/s)
//   twist   the neck joints' own twists summed, off where the move started (deg): a wrung neck
//   lyaw    the fastest the look yaw (the neck's turn toward the hero, rad in the chest frame) changes (deg/s)
//   flip    the look yaw jumping from one side to the other (|before| and |after| > 0.6 rad, < 0.3 s apart)
//   hyaw    the fastest the head's facing turns about the vertical, less the body's own turn (deg/s)
//   gap     the most the drawn neck's end falls short of the head it carries (m; the head is pinned to the measured chain)
//   wingG   the lowest a wing's joint or finger tip goes below the ground (m; 2026-12-05, the slam's wings)
//   snap    the fastest the snout turns in any direction (deg/s, 3-D: no yaw blind spot when it points down; 2026-12-05)
// Each row names when the worst frame happened (s from the start, the action / its phase) so it can be filmed.
export const LOOK_LIMITS = Object.freeze({ roll: 300, twist: 120, lyaw: 400, hyaw: 500, snap: 1500 });

export function makeLookAudit({ THREE, G, DT }) {
  const AFTER = Number(process.env.GCD_AFTER ?? 1.5); // s measured after done() (the wyrm turning back to him)
  const { game } = G;
  const d = game.dragon;
  const R = d.rig, m = R.m;
  const J = [...m.neck, m.head];
  const deg = (r) => (r * 180) / Math.PI;
  const qp = J.map(() => new THREE.Quaternion());
  const qw = new THREE.Quaternion(), dq = new THREE.Quaternion(), qi = new THREE.Quaternion();
  const ax = new THREE.Vector3(), z = new THREE.Vector3();
  const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  const twistZ = (q) => wrap(2 * Math.atan2(q.z, q.w));

  function measure(label, start, { secs = 8, done = null, each = null, minSecs = 0.5 } = {}) {
    start?.();
    const row = { label, wingG: 0, wingGAt: '', gap: 0, gapAt: '', snap: 0, snapAt: '', roll: 0, rollAt: '', twist: 0, twistAt: '', lyaw: 0, lyawAt: '', flips: [], hyaw: 0, hyawAt: '', ghost: [], frames: 0, flags: [], t0: game.time };
    const zp = new THREE.Vector3(), zn = new THREE.Vector3();
    let have = false, tw0 = NaN, ly0 = 0, hy0 = 0, by0 = 0, doneAt = -1;
    const hist = []; // [t, lookYaw]
    const series = [];
    const n = Math.round(secs / DT);
    for (let i = 0; i < n; i++) {
      each?.(i);
      G.tick(DT);
      const T = i * DT;
      if ((game.hitstopTimer ?? 0) > 0 && !process.env.GCD_ALLF) { have = false; continue; }
      if (process.env.GCD_SERIES) { const x0 = d.brain.action; m.head.getWorldQuaternion(qw); z.set(0, 0, 1).applyQuaternion(qw); const hy = Math.atan2(z.x, z.z); const hw = Math.atan2(game.player.position.x - d.position.x, game.player.position.z - d.position.z); series.push(`${T.toFixed(2)} ${(x0 ? x0.name + '/' + x0.phase : d.state).padEnd(20)} p:${game.player.state.padEnd(8)} hs ${(game.hitstopTimer ?? 0).toFixed(2)} ts ${(game.timeScale ?? 1).toFixed(2)} gdt ${((game.dt ?? 0) * 1000).toFixed(1)} heroAt ${deg(wrap(hw - d.yaw)).toFixed(0).padStart(5)} headYaw ${deg(wrap(hy - d.yaw)).toFixed(0).padStart(5)} pitch ${deg(Math.asin(Math.max(-1, Math.min(1, z.y)))).toFixed(0).padStart(4)} hp ${(() => { const h = R.headPos, c = Math.cos(d.yaw), sn = Math.sin(d.yaw), dx = h.x - d.position.x, dz = h.z - d.position.z; return `${((dx * c - dz * sn)).toFixed(1)},${(h.y).toFixed(1)},${((dx * sn + dz * c)).toFixed(1)}`; })()} lookYaw ${deg(R.s?.lookYaw ?? 0).toFixed(0).padStart(5)} body ${deg(wrap(d.yaw)).toFixed(0).padStart(5)} headW ${deg(wrap(hy)).toFixed(0).padStart(5)} heroW ${deg(wrap(hw)).toFixed(0).padStart(5)}`); }
      const x = d.brain.action;
      const ph = x ? `${x.name}/${x.phase}` : d.state;
      const at = `${T.toFixed(2)} ${ph}`;
      // the joints' roll about their own bones
      let tw = 0;
      J.forEach((j, k) => {
        j.getWorldQuaternion(qw);
        if (have) {
          dq.copy(qw).multiply(qi.copy(qp[k]).invert());
          if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; }
          const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
          const a = 2 * Math.acos(Math.min(1, dq.w));
          ax.set(dq.x, dq.y, dq.z);
          if (s > 1e-6) ax.multiplyScalar(1 / s); else ax.set(0, 0, 0);
          z.set(0, 0, 1).applyQuaternion(qw);
          const roll = Math.abs(deg((a * ax.dot(z)) / DT));
          if (roll > row.roll) { row.roll = roll; row.rollAt = at; }
        }
        qp[k].copy(qw);
        tw += twistZ(j.quaternion);
      });
      if (!Number.isFinite(tw0)) tw0 = tw;
      { const r = deg(wrap(tw - tw0)); if (Math.abs(r) > Math.abs(row.twist)) { row.twist = r; row.twistAt = at; } }
      // the look yaw's speed and its side-to-side flips
      const ly = R.s?.lookYaw ?? 0;
      // the head's facing about the vertical, less the body's turn
      m.head.getWorldQuaternion(qw);
      z.set(0, 0, 1).applyQuaternion(qw);
      const hy = Math.atan2(z.x, z.z), by = d.yaw;
      { const g = R.neck.p[R.neck.n].distanceTo(R._neckSim.p[R._neckSim.n]); if (Number.isFinite(g) && g > row.gap) { row.gap = g; row.gapAt = at; } }
      for (const w of R.pt.wings ?? []) for (const q of [w.wrist, w.elbow, ...(w.tips ?? [])]) if (q && -q.y > row.wingG) { row.wingG = -q.y; row.wingGAt = at; }
      { const e = m.root.matrixWorld.elements; for (const w of m.wings ?? []) { const P = w.membrane?.pos; if (!P) continue; for (let i = 0; i < P.length; i += 3) { const y = e[1] * P[i] + e[5] * P[i + 1] + e[9] * P[i + 2] + e[13]; if (-y > row.wingG) { row.wingG = -y; row.wingGAt = at; } if (y < (row.wingLow ?? 1e9)) { row.wingLow = y; row.wingLowAt = at; } } } }
      zn.copy(z).normalize();
      if (have) {
        const sr = deg(Math.acos(Math.min(1, Math.max(-1, zn.dot(zp)))) / DT);
        if (sr > row.snap) { row.snap = sr; row.snapAt = at; }
      }
      zp.copy(zn);
      if (have) {
        const lr = Math.abs(deg((ly - ly0) / DT));
        if (lr > row.lyaw) { row.lyaw = lr; row.lyawAt = at; }
        const hr = Math.abs(deg(wrap(hy - hy0 - (by - by0)) / DT));
        if (Math.hypot(z.x, z.z) > 0.3 && hr > row.hyaw) { row.hyaw = hr; row.hyawAt = at; }
      }
      hist.push([T, ly]);
      while (hist.length && T - hist[0][0] > 0.3) hist.shift();
      if (Math.abs(ly) > 0.6 && hist.some(([, v]) => Math.abs(v) > 0.6 && Math.sign(v) !== Math.sign(ly))) {
        if (!row.flips.length || T - row.flips[row.flips.length - 1].t > 0.4) row.flips.push({ t: +T.toFixed(2), ph });
      }
      ly0 = ly; hy0 = hy; by0 = by;
      have = true;
      row.frames++;
      if (doneAt < 0 && done && T > minSecs && done()) doneAt = T;
      if (doneAt >= 0 && T - doneAt >= AFTER) break;
    }
    row.series = series;
    const L = LOOK_LIMITS;
    if (row.roll > L.roll) row.flags.push(`roll ${row.roll.toFixed(0)}°/s @${row.rollAt}`);
    if (Math.abs(row.twist) > L.twist) row.flags.push(`twist ${row.twist.toFixed(0)}° @${row.twistAt}`);
    if (row.lyaw > L.lyaw) row.flags.push(`lookYaw ${row.lyaw.toFixed(0)}°/s @${row.lyawAt}`);
    if (row.wingG > 0.15) row.flags.push(`a wing ${row.wingG.toFixed(2)} m under the ground @${row.wingGAt}`);
    if (row.snap > L.snap) row.flags.push(`snout ${row.snap.toFixed(0)}°/s @${row.snapAt}`);
    if (row.hyaw > L.hyaw) row.flags.push(`headYaw ${row.hyaw.toFixed(0)}°/s @${row.hyawAt}`);
    if (row.flips.length) row.flags.push(`flip x${row.flips.length} @${row.flips.map((f) => `${f.t} ${f.ph}`).join(', ')}`);
    return row;
  }

  function print(out, r) {
    out(`  ${r.label.padEnd(30)} roll ${r.roll.toFixed(0).padStart(5)}  twist ${r.twist.toFixed(0).padStart(5)}  lyaw ${r.lyaw.toFixed(0).padStart(5)}  hyaw ${r.hyaw.toFixed(0).padStart(5)}  snap ${r.snap.toFixed(0).padStart(5)}  gap ${r.gap.toFixed(1).padStart(4)}  wingG ${r.wingG.toFixed(2)} (lowest ${(r.wingLow ?? 0).toFixed(2)} @${r.wingLowAt ?? ''})  flips ${r.flips.length}${r.ghost.length ? `  ghost@${r.ghost.join(',')}` : ''}${r.flags.length ? '\n      FLAG ' + r.flags.join(' · ') : ''}`);
  }
  return { measure, print };
}
