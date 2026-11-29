// The neck's twist probe: every frame of a move, the neck joints' and the head's roll about their own
// bones (deg/s), the head off the neck's end, the head's brow off the sky.
export function makeNeckProbe({ THREE, G, DT }) {
  const { game } = G;
  const d = game.dragon;
  const R = d.rig, m = R.m;
  const J = [...m.neck, m.head];
  const deg = (r) => (r * 180) / Math.PI;
  const qp = J.map(() => new THREE.Quaternion());
  const qw = new THREE.Quaternion(), dq = new THREE.Quaternion(), qi = new THREE.Quaternion();
  const ax = new THREE.Vector3(), z = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  /** Twist of a local quaternion about +Z (rad, swing-twist). */
  const twistZ = (q) => 2 * Math.atan2(q.z, q.w);
  function measure(label, start, { secs = 6, done = null, every = 3, print = true } = {}) {
    start?.();
    let have = false;
    const hp = new THREE.Vector3(), sp = new THREE.Vector3(), hv = new THREE.Vector3();
    let hsp = 0, ssp = 0, gsp = 0, rsp = 0, hpLive = false;
    const gp = new THREE.Vector3(), rp = new THREE.Vector3();
    const row = { label, rollMax: J.map(() => 0), rollMaxAt: J.map(() => ''), twistMax: 0, twistAt: '', headRoll: 0, headRollAt: '', series: [], path: J.map(() => 0), fast: 0 };
    const n = Math.round(secs / DT);
    for (let i = 0; i < n; i++) {
      G.tick(DT);
      if ((game.hitstopTimer ?? 0) > 0 && !process.env.GCD_ALLF) { have = false; continue; }
      const x = d.brain.action;
      const ph = x ? `${x.name}/${x.phase}` : d.state;
      const T = (i * DT).toFixed(2);
      let tw = 0;
      const rolls = [];
      J.forEach((j, k) => {
        j.getWorldQuaternion(qw);
        if (have) {
          dq.copy(qw).multiply(qi.copy(qp[k]).invert());
          if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; }
          const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
          const ang = 2 * Math.acos(Math.min(1, dq.w));
          ax.set(dq.x, dq.y, dq.z);
          if (s > 1e-6) ax.multiplyScalar(1 / s); else ax.set(0, 0, 0);
          z.set(0, 0, 1).applyQuaternion(qw);
          const roll = deg((ang * ax.dot(z)) / DT);
          rolls.push(roll);
          row.path[k] += Math.abs(roll) * DT;
          if (Math.abs(roll) > Math.abs(row.rollMax[k])) { row.rollMax[k] = roll; row.rollMaxAt[k] = `${T} ${ph}`; }
        }
        qp[k].copy(qw);
        if (k < J.length) tw += twistZ(j.quaternion);
      });
      if (Math.abs(tw) > Math.abs(row.twistMax)) { row.twistMax = tw; row.twistAt = `${T} ${ph}`; }
      // the head's brow (its +Y) against the sky, about its snout: 0 = upright, 180 = upside down
      m.head.getWorldQuaternion(qw);
      z.set(0, 0, 1).applyQuaternion(qw);
      up.set(0, 1, 0).applyQuaternion(qw);
      side.crossVectors(new THREE.Vector3(0, 1, 0), z);
      let brow = NaN;
      if (side.lengthSq() > 1e-3) { const lv = new THREE.Vector3().crossVectors(z, side.normalize()); brow = deg(Math.atan2(up.clone().cross(lv).dot(z), up.dot(lv))); }
      { const P = d.rig.pt; if (hpLive) { hsp = hv.subVectors(P.head, hp).length() / DT; ssp = sp.distanceTo(P.snout) / DT; gsp = gp.distanceTo(d.pose.headTarget) / DT; rsp = rp.distanceTo(R.headPos) / DT; } hp.copy(P.head); sp.copy(P.snout); gp.copy(d.pose.headTarget); rp.copy(R.headPos); hpLive = true; }
      const hr = rolls[rolls.length - 1] ?? 0;
      if (rolls.some((r) => Math.abs(r) > 120)) row.fast += DT;
      if (Math.abs(hr) > Math.abs(row.headRoll)) { row.headRoll = hr; row.headRollAt = `${T} ${ph}`; }
      if (print && i % every === 0) {
        const pitch = deg(Math.asin(Math.max(-1, Math.min(1, z.y))));
        row.series.push(`${T.padStart(5)} ts ${(game.timeScale ?? 1).toFixed(2)} hs ${(game.hitstopTimer ?? 0).toFixed(2)} gdt ${((game.dt ?? 0) * 1000).toFixed(1)} ${ph.padEnd(18)} goal ${gsp.toFixed(1).padStart(5)} hpos ${rsp.toFixed(1).padStart(5)} hv ${hsp.toFixed(1).padStart(5)} sv ${ssp.toFixed(1).padStart(5)} snoutPitch ${pitch.toFixed(0).padStart(4)} brow ${Number.isFinite(brow) ? brow.toFixed(0).padStart(5) : '  ---'} twist ${deg(tw).toFixed(0).padStart(5)} rolls ${rolls.map((r) => r.toFixed(0).padStart(5)).join('')} lv ${deg(R._lvAng ?? 0).toFixed(0)} rest ${(R.s?.rest ?? 0).toFixed(2)} idle ${(R.s?.idle ?? 0).toFixed(2)} stag ${(R.s?.stagger ?? 0).toFixed(2)} dead ${(R.s?.dead ?? 0).toFixed(2)} lyaw ${(R.s?.lookYaw ?? 0).toFixed(2)} pin ${R._swingAt === R._frame ? 1 : 0} tw ${(R.s?.twist ?? 0).toFixed(2)} p ${(R.s?.pitch ?? 0).toFixed(2)} r ${(R.s?.roll ?? 0).toFixed(2)} yawV ${(R.yawRate ?? 0).toFixed(1)} air ${(R.s?.airborne ?? 0).toFixed(2)} alt ${(R.s?.alt ?? 0).toFixed(1)}`);
      }
      have = true;
      if (done && i * DT > 0.5 && done()) break;
    }
    return row;
  }
  function print(out, r, series = true) {
    out(`  -- ${r.label}`);
    if (series) for (const s of r.series) out(`   ${s}`);
    out(`   max roll deg/s per joint: ${r.rollMax.map((v) => v.toFixed(0)).join(' ')}  (worst @ ${r.rollMaxAt[r.rollMax.reduce((b, v, k, A) => (Math.abs(v) > Math.abs(A[b]) ? k : b), 0)]})`);
    out(`   roll path deg per joint: ${r.path.map((v) => v.toFixed(0)).join(' ')}  |  time any joint > 120°/s: ${r.fast.toFixed(2)} s`);
    out(`   neck twist sum max ${deg(r.twistMax).toFixed(0)}° @ ${r.twistAt}; head roll max ${r.headRoll.toFixed(0)}°/s @ ${r.headRollAt}`);
  }
  return { measure, print };
}
