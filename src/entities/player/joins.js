// Smooth joins between the hero's clips (`?joins=`, ADR-hero-joins). Plan step 4a, 2026-12-02: the owner
// studied a reference game whose moves run into each other with nothing popping or stopping dead, and picked
// "smoother joins between moves" to bring into gcd.
//
// Today (`0`): play() keeps a snapshot of the pose as the new clip starts (anim.js `this.from`) and every frame
// cross-fades from that FROZEN snapshot to the new clip's pose (smoothstep weight over the clip's blend time).
// The snapshot has no speed: a limb that was moving fast as the clip changed stops dead on the join frame and is
// then pulled along the fade.
//
// Inertialization (Bollo, GDC 2018; Holden, "Spring-Roll-Call"): the new clip's pose is shown, plus an OFFSET that
// starts as (the pose he was in - the new pose), moving at (the speed he was moving at - the new clip's speed), and
// decays to zero. A limb keeps its speed through the join and eases onto the new clip's path; only one pose is
// evaluated a frame. Every curve is evaluated in closed form at its own time, so it is the same at a 42 ms step
// (a slow phone) as at 8 ms.
//   - The new clip's own speed is not known on its first frame. That frame carries the old pose on at its speed
//     (an extrapolation); on the second frame both speeds are known and the curve is fitted from what was drawn.
//   - The blade's direction (P.swD) is an offset of azimuth and elevation round the body, taken the way round the
//     cross-fade takes it (anim.js dirLerp: never through the back-left below the shoulder). Near vertical (no
//     heading) it falls back to the fade's own path.
//   - The body's angles (pitch, yaw, roll) are wrapped (a finished roll is 2π ≡ 0).
//   - Channels a windup path drives itself (`pathCh`) get no offset (as today: they are final), and a clip played
//     with blend 0 (an impact's contact pose, which a freeze holds) gets none either.
//   - Speeds are clamped (a teleport, a freeze or a reset is not a speed).
//   - The feet: the walking planner still re-applies its corrections to whatever the clip wants; the offset is
//     taken from the feet play() fades from (the walking clips' WANTED feet), as the fade is.
// The hero only (an animator built with opts.freeHand); every boss's joins are unchanged.
//
//     a       Bollo's quintic: the offset's speed AND acceleration carry on through the join, and it is gone exactly
//             when today's fade would end (an offset racing home is cut shorter so it never overshoots)
//     b       an exact critically damped spring on the offset (speed carried; the acceleration starts hard: the
//             first measurement showed a harder pop into the guard and the parry than today's fade)
//     c       (the default, the owner's pick 2026-12-02) dead blending (Holden, "Dead Blending", 2023): today's cross-fade, but FROM the old pose carried on at
//             its speed, that speed dying away (halflife a share of the blend). The fade's weight still hides the
//             new clip's own first frames (the hero's clips were authored for a fade: several start abruptly,
//             which a/b show in full: the guard raised out of a swing's recovery jolted harder with a)
//     0       today's old way: the cross-fade from a frozen snapshot (`?joins=0`; the headless suites build it)
//
// With no `location` (the headless suites) it is '0' unless GCD_JOINS is set (moveChecks before / after).
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};

export const JOINS_IDS = Object.freeze(['0', 'a', 'b', 'c']);
export const JOINS_NAMES = Object.freeze({
  0: 'the cross-fade from a frozen snapshot (the old way)',
  a: 'inertialization, quintic: the limbs keep their speed through the join, gone when the fade would end',
  b: 'inertialization, a critically damped spring on the offset',
  c: "dead blending: today's cross-fade, from the old pose carried on at its speed instead of a frozen snapshot",
});
/**
 * kind: 'quintic' | 'spring'. len: the offset's life as a share of the clip's blend time (quintic; `pull`, the most
 * it starts toward the new pose, × offset / life²: 6 is the fade's smoothstep), or hl: the
 * spring's halflife as a share of it, clamped to [hlMin, hlMax] s; vAng / vLin: the most a channel's speed is
 * taken over (rad/s; m/s or unit vectors per s); done: a spring's offset is dropped once every slot is under it.
 */
export const JOINS = Object.freeze({
  a: Object.freeze({ kind: 'quintic', len: 1, pull: 6, vAng: 24, vLin: 9 }),
  b: Object.freeze({ kind: 'spring', hl: 0.3, hlMin: 0.018, hlMax: 0.09, vAng: 24, vLin: 9, done: 1e-3 }),
  // (dead: the old pose's speed decays with a halflife of hl × the blend time, [hlMin, hlMax] s)
  c: Object.freeze({ kind: 'dead', hl: 0.5, hlMin: 0.03, hlMax: 0.09, vAng: 24, vLin: 9 }),
});
export const JOINS_DEFAULT = 'c'; // the owner's pick, 2026-12-02 (the headless suites build '0')
const pick = (v, d) => (JOINS_IDS.includes(String(v)) ? String(v) : d);
const S = {
  mode: typeof location !== 'undefined' ? pick(q('joins'), JOINS_DEFAULT) : pick(globalThis.process?.env?.GCD_JOINS, '0'),
};
export const joinsMode = () => S.mode;
export const joinsTune = () => JOINS[S.mode] ?? null;
/** Lab / tests: switch live. Returns the id now set. */
export function setJoins(id) {
  S.mode = pick(id, '0');
  return S.mode;
}

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
const clampAbs = (v, m) => (v > m ? m : v < -m ? -m : v);
const HEAD = 0.3; // a blade more horizontal than this (of its length) has a heading
// (two scratch records: both ends of a join held at once without allocating per frame)
const _A = { az: 0, el: 0, h: 0, len: 1 }, _B = { az: 0, el: 0, h: 0, len: 1 };
function azEl(x, y, z, o) {
  const L = Math.hypot(x, y, z) || 1, h = Math.hypot(x, z);
  o.az = Math.atan2(x, z);
  o.el = Math.atan2(y, h);
  o.h = h / L;
  o.len = L;
  return o;
}

/**
 * One animator's inertializer. Slots 0..n-1 are the pose's channels, n and n+1 the blade's azimuth and elevation.
 * `swD` the blade's channel, `angles` the wrapped ones, `dirPath(out, i, a, b, t, mem)` the cross-fade's blade path
 * (anim.js dirLerp between two poses). All state preallocated.
 */
export class Joins {
  constructor(n, swD, angles, dirPath) {
    const m = n + 2;
    this.n = n;
    this.swD = swD;
    this.ang = new Uint8Array(m);
    for (const i of angles) this.ang[i] = 1;
    this.ang[n] = 1; // (the blade's azimuth)
    this.dirPath = dirPath;
    this.x = new Float32Array(m); // the offset now (shown - target), its speed (spring)
    this.v = new Float32Array(m);
    this.co = new Float32Array(m * 6); // quintic per slot: A, B, C, a0/2, v0, x0 (τ from the fit)
    this.T = new Float32Array(m); // and its length (s)
    this.prev = new Float32Array(m); // last frame's shown pose (before the feet), and its speed
    this.vel = new Float32Array(m);
    this.t0 = new Float32Array(m); // the new clip's targets on its first frames (its speed, its acceleration)
    this.skip = new Uint8Array(m); // 1: no offset (a windup path's own channel; the blade's xyz, done by n, n+1)
    this.src = new Float32Array(n); // the start pose (the blade's fallback path)
    this.tmp = new Float32Array(n);
    this.mem = { d: 0, ok: false };
    this.bs = new Float32Array(2); // the blade's start azimuth (on the fade's branch) and elevation
    this.c0 = new Float32Array(m); // c: the speed the fade's start pose is carried on at, and the carried pose
    this.ext = new Float32Array(n);
    this.cOk = this.cB = false;
    this.hasPrev = this.velOk = this.bHas = false;
    this.on = false; // an offset is live
    this.stage = 0; // 1: fitted on the first frame (the clip's speed taken as 0); 2: fitted again on the second
    this.tau = 0; // s along the curve now fitted
    this.age = 0; // s since the join began
    this.dtNow = 0;
    this.blend = 0;
    this.hl = 0.04;
    this.bOk = false; // the blade has a heading at both ends (else: the fade's path, `bW`)
    this.bW = 0;
    this.pending = false;
  }

  reset() {
    this.on = this.pending = false;
    this.hasPrev = this.velOk = this.bHas = false;
  }

  /** play(): a new clip over `blend` s (0: none; the contact pose shown at once and held). */
  start(blend, J) {
    if (J && J.kind === 'dead') {
      // (c: the fade runs as today, from the start pose carried on: keep the speed it starts with)
      this.on = this.pending = false;
      this.cOk = blend > 0 && this.velOk;
      this.hl = Math.min(J.hlMax, Math.max(J.hlMin, blend * J.hl));
      if (this.cOk) {
        for (let i = 0; i < this.n; i++) this.c0[i] = clampAbs(fin(this.vel[i]), this.ang[i] ? J.vAng : J.vLin);
        this.c0[this.n] = clampAbs(fin(this.vel[this.n]), J.vAng);
        this.c0[this.n + 1] = clampAbs(fin(this.vel[this.n + 1]), J.vAng);
        this.cB = this.bHas;
      }
      return;
    }
    this.pending = !!(J && blend > 0 && this.hasPrev);
    if (!this.pending) this.on = false;
    this.blend = blend;
  }

  _target(tgt, i) {
    return i < this.n ? tgt[i] : i === this.n ? _B.az : _B.el;
  }

  /** The first frame: the offset (the pose he was in - the new target) at his speed, fitted from the last frame
   *  (τ = 0) and drawn at τ = dt. The new clip's own speed is taken as 0 until the second frame (_refit). */
  _begin(src, tgt, pathCh, J) {
    const n = this.n, m = n + 2, sk = this.skip, sw = this.swD;
    sk.fill(0);
    if (pathCh) for (const c of pathCh) sk[c] = 1;
    const bladeFree = !sk[sw];
    sk[sw] = sk[sw + 1] = sk[sw + 2] = 1;
    azEl(src[sw], src[sw + 1], src[sw + 2], _A);
    this.bOk = bladeFree && _A.h > HEAD && _B.h > HEAD && this.bHas;
    if (this.bOk) {
      // the cross-fade's way round (dirLerp with a memory: mem.d is its azimuth step from the start to the target)
      this.mem.ok = false;
      this.dirPath(this.tmp, sw, src, tgt, 0.5, this.mem);
      this.bs[0] = _B.az - (this.mem.ok ? this.mem.d : wrap(_B.az - _A.az)); // (the start on the fade's branch)
      this.bs[1] = _A.el;
    } else {
      sk[n] = sk[n + 1] = 1;
      this.src.set(src);
      this.mem.ok = false;
      this.bW = bladeFree ? 0 : 1;
    }
    const quin = J.kind === 'quintic', len = Math.max(0.03, this.blend * fin(J.len, 1));
    this.pull = fin(J.pull, 20);
    this.hl = Math.min(fin(J.hlMax, 0.09), Math.max(fin(J.hlMin, 0.018), this.blend * fin(J.hl, 0.3)));
    for (let i = 0; i < m; i++) {
      if (sk[i]) {
        this.x[i] = 0;
        continue;
      }
      const s0 = i < n ? src[i] : this.bs[i - n], t0 = this._target(tgt, i);
      const vm = this.ang[i] ? J.vAng : J.vLin;
      const v0 = this.velOk ? clampAbs(fin(this.vel[i]), vm) : 0;
      let d = s0 - t0;
      if (this.ang[i] && i < n) d = wrap(d); // (the blade's azimuth keeps the fade's branch)
      this.x[i] = fin(d);
      this.v[i] = v0;
      this.t0[i] = t0;
      if (quin) this._quintic(i, this.x[i], v0, len, null);
    }
    this.stage = 1;
    this.on = true;
    this.pending = false;
    this.tau = this.age = 0;
  }

  /** The second frame: the new clip's speed is known now. The curve is fitted again from where it stood on the
   *  first frame (offset, speed and acceleration kept as drawn), less the clip's speed. */
  _refit(tgt, J) {
    const m = this.n + 2, d1 = Math.max(1e-3, this.tau), dt2 = Math.max(1e-3, this.dtNow);
    const quin = J.kind === 'quintic', C = this.co, t = this.tau;
    for (let i = 0; i < m; i++) {
      if (this.skip[i]) continue;
      let dT = this._target(tgt, i) - this.t0[i];
      if (this.ang[i]) dT = wrap(dT);
      const vm = this.ang[i] ? J.vAng : J.vLin;
      const vT = clampAbs(fin(dT / dt2), vm);
      if (quin) {
        let x0 = 0, v0 = 0, a0 = 0;
        if (t < this.T[i]) {
          const o = i * 6, A = C[o], B = C[o + 1], Cc = C[o + 2], h = C[o + 3];
          x0 = ((((A * t + B) * t + Cc) * t + h) * t + C[o + 4]) * t + C[o + 5];
          v0 = (((5 * A * t + 4 * B) * t + 3 * Cc) * t + 2 * h) * t + C[o + 4];
          a0 = ((20 * A * t + 12 * B) * t + 6 * Cc) * t + 2 * h;
        }
        this._quintic(i, x0, clampAbs(v0 - vT, 2 * vm), Math.max(0.03, this.T[i] - t), clampAbs(a0, vm * 60));
      } else this.v[i] = clampAbs(this.v[i] - vT, 2 * vm);
    }
    void d1;
    this.stage = 2;
    this.tau = 0;
  }

  /** Bollo's quintic for slot i: from x0 at speed v0 to rest at zero in t1 s (cut short if it races home), its
   *  first acceleration Bollo's (the smoothest start, null) or `acc`. */
  _quintic(i, x0, v0, t1, acc) {
    const s = x0 < 0 ? -1 : 1, X = Math.abs(x0), C = this.co, o = i * 6;
    let V = s * v0, T = t1;
    if (V < 0 && X > 1e-5) T = Math.max(0.02, Math.min(T, (-5 * X) / V));
    // (Bollo's own start pulls at 20 X / T² from rest, over three times the fade's smoothstep (6 X / T²): a joint at
    // rest jerked away harder than today. `pull` caps how hard it starts toward the new pose)
    const a0 = acc == null ? Math.max((-8 * V * T - 20 * X) / (T * T), (-fin(this.pull, 20) * X) / (T * T)) : s * acc;
    const T2 = T * T, T3 = T2 * T;
    C[o] = (s * -(a0 * T2 + 6 * V * T + 12 * X)) / (2 * T3 * T2);
    C[o + 1] = (s * (3 * a0 * T2 + 16 * V * T + 30 * X)) / (2 * T3 * T);
    C[o + 2] = (s * -(3 * a0 * T2 + 12 * V * T + 20 * X)) / (2 * T3);
    C[o + 3] = s * a0 * 0.5;
    C[o + 4] = s * V;
    C[o + 5] = s * X;
    this.T[i] = T;
  }

  /**
   * After the clip's target pose (and before the feet): cur = target + the offset. `from` holds the pose the clip
   * started from (play()). Returns true if it drew cur (the cross-fade is skipped this frame).
   */
  step(cur, from, tgt, dt, pathCh, J) {
    // (the blade's target heading: the slots n, n + 1 and the fits read it)
    azEl(tgt[this.swD], tgt[this.swD + 1], tgt[this.swD + 2], _B);
    this.dtNow = dt;
    if (this.pending) this._begin(from, tgt, pathCh, J);
    else if (this.on && this.stage === 1 && dt > 1e-4) this._refit(tgt, J);
    if (!this.on) return false;
    const m = this.n + 2, x = this.x;
    if (dt > 0) {
      this.tau += dt;
      this.age += dt;
      let live = false;
      if (J.kind === 'quintic') {
        const C = this.co, t = this.tau;
        for (let i = 0; i < m; i++) {
          if (this.skip[i]) continue;
          if (t >= this.T[i]) {
            x[i] = 0;
            continue;
          }
          const o = i * 6;
          x[i] = ((((C[o] * t + C[o + 1]) * t + C[o + 2]) * t + C[o + 3]) * t + C[o + 4]) * t + C[o + 5];
          live = true;
        }
      } else {
        const y = (2 * Math.LN2) / this.hl, e = Math.exp(-y * dt);
        for (let i = 0; i < m; i++) {
          if (this.skip[i]) continue;
          const j0 = x[i], j1 = this.v[i] + j0 * y;
          x[i] = e * (j0 + j1 * dt);
          this.v[i] = e * (this.v[i] - j1 * y * dt);
          if (Math.abs(x[i]) > J.done || Math.abs(this.v[i]) > 10 * J.done) live = true;
        }
      }
      // (the blade's fallback path: the fade's weight, a smootherstep over the clip's blend time)
      if (!this.bOk && this.bW < 1) {
        const u = Math.min(1, this.age / Math.max(1e-3, this.blend));
        this.bW = u * u * u * (u * (u * 6 - 15) + 10);
        if (this.bW < 1) live = true;
      }
      if (!live && this.stage === 2) this.on = false;
    }
    const n = this.n, sk = this.skip;
    for (let i = 0; i < n; i++) cur[i] = sk[i] ? tgt[i] : tgt[i] + x[i];
    const sw = this.swD;
    if (pathCh && pathCh.includes(sw)) return true; // (the windup path's blade is final)
    if (this.bOk) {
      if (_B.h > HEAD) {
        const az = _B.az + x[n], el = Math.max(-1.5, Math.min(1.5, _B.el + x[n + 1])), c = Math.cos(el), L = _B.len;
        cur[sw] = L * c * Math.sin(az);
        cur[sw + 1] = L * Math.sin(el);
        cur[sw + 2] = L * c * Math.cos(az);
      }
    } else if (this.bW < 1) this.dirPath(cur, sw, this.src, tgt, this.bW, this.mem);
    return true;
  }

  /** `c` (dead blending): play() took the speed he was moving at (start()); the fade's start pose `from` carried on
   *  at it for `t` s, the speed dying away. Returns the pose to fade from (scratch, n channels). */
  carry(from, t, J) {
    const n = this.n, out = this.ext, sw = this.swD;
    if (!this.cOk) return from;
    const lam = (Math.LN2) / this.hl, k = (1 - Math.exp(-lam * Math.max(0, t))) / lam;
    for (let i = 0; i < n; i++) out[i] = from[i] + this.c0[i] * k;
    // the blade: its heading carried round at its turning speed (the fade's dirLerp takes it from there)
    azEl(from[sw], from[sw + 1], from[sw + 2], _A);
    if (_A.h > HEAD && this.cB) {
      const az = _A.az + this.c0[n] * k, el = Math.max(-1.5, Math.min(1.5, _A.el + this.c0[n + 1] * k)), c = Math.cos(el), L = _A.len;
      out[sw] = L * c * Math.sin(az);
      out[sw + 1] = L * Math.sin(el);
      out[sw + 2] = L * c * Math.cos(az);
    } else {
      out[sw] = from[sw];
      out[sw + 1] = from[sw + 1];
      out[sw + 2] = from[sw + 2];
    }
    return out;
  }

  /** End of the frame's pose (before the feet): keep it and its speed for the next join. */
  note(cur, dt) {
    const n = this.n, sw = this.swD;
    azEl(cur[sw], cur[sw + 1], cur[sw + 2], _A);
    if (dt > 1e-3 && this.hasPrev) {
      for (let i = 0; i < n; i++) {
        let d = cur[i] - this.prev[i];
        if (this.ang[i]) d = wrap(d);
        // (smoothed a little: one frame's speed carries the jitter of IK targets)
        this.vel[i] = this.velOk ? this.vel[i] + (d / dt - this.vel[i]) * 0.6 : d / dt;
      }
      if (_A.h > HEAD && this.bHas) {
        const va = wrap(_A.az - this.prev[n]) / dt, ve = (_A.el - this.prev[n + 1]) / dt;
        this.vel[n] = this.velOk ? this.vel[n] + (va - this.vel[n]) * 0.6 : va;
        this.vel[n + 1] = this.velOk ? this.vel[n + 1] + (ve - this.vel[n + 1]) * 0.6 : ve;
      } else this.vel[n] = this.vel[n + 1] = 0;
      this.velOk = true;
    }
    if (dt > 1e-3 || !this.hasPrev) {
      for (let i = 0; i < n; i++) this.prev[i] = cur[i];
      this.bHas = _A.h > HEAD;
      this.prev[n] = _A.az;
      this.prev[n + 1] = _A.el;
    }
    this.hasPrev = true;
  }
}
