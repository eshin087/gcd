import { perPhase } from '../duelist/realise.js';
import { lookOf } from '../duelist/lookSwitch.js';

// THE AIR OF HIS BLOWS (ADR-314; the owner: "the bosses's special should send like a shockwave or big slash
// where the trees behind the cut get cut down in a cool way", then "i dont want to see the actual projectiles
// of the sonic waves and it foreshadowing where its going. i want it to show in cool air pulse movement
// cutting down the trees from the power of the sword strike air. do that for all the boss's moves").
//
// A PULSE is the air a blow throws: a front that runs out from him and cuts the wood it passes. Nothing of
// it is drawn before its front reaches a place: no line, no crescent, no mark of where it will go. What
// shows is the air moving (fx.js airFront: a thin band of dim letters trembling along its front; the
// dense grove's material bends the canes away from it as it passes, `uAirWave`, and they spring back) and
// what it cuts: every cane it passes is sliced where the air's plane meets it and falls.
//   fan    from (ox, oz) along (ux, uz), `len` m, `w0` m to each side at its start to `w1` at its end; its
//          front a chevron (the middle `bulge` x the half-width ahead of its ends); one slanting plane (its
//          height `y` on the middle line, rising `tilt` m per m across, either way); each half's pieces fall
//          out to their own side (`splay` rad).
//   ring   from (ox, oz) outward, from `w0` m to `len` m: his sweeps at the ankles and the phase changes.
// Kinds of pulse (TUNING.world.fan, `.pulse`):
//   THE DRAW'S (lay / fall): laid at the cut and HELD, unseen, until the CLICK of the re-sheathe (or the
//          moment it is interrupted; sheathed.js _onClick): the draw's grove still falls on the click (ADR-144).
//          From where he started, `len` [phase] m past the blade's end, `w1` [phase] wide.
//   EVERY OTHER BLOW (blow): at its impact, from him, sized by the blow (its damage x `perDmg`, a red or a
//          black blow more, x the phase's `phaseK`; its zone's shape: a sector a wide fan, a thrust a narrow
//          one, a ring a ring), at its own height (a blow at the feet cuts low).
//   THE HANGING CUTS' (along): phase 3's lines (lateCuts.js) cut, and their air runs along each line.
// On wood only (`only: 'wood'`: the bamboo, the pavilion's posts; all light pieces: nothing cues, hurts or
// holds up a blow; ADR-145). `?fan=0` (or `fan.on: false`): no pulses at all; `?airPulse=0`: the draws' fans
// drawn as before (a bright crescent at the cut, pale lines hanging until the click) and no pulse from the
// other blows. It costs one or two world.destructibles.sweep (or strike) calls a frame per live pulse. Nothing
// here draws from Math.random: the planes are from its own stream.
const POOL = 8;
/** Slots of the dense grove's air waves (render/materials.js `uAirWave`: two vec4 each). */
export const AIR_WAVES = 4;

/** The air's look ('a', the default: unseen until it moves; '0': the lines before). */
export const airPulseOn = () => lookOf('airPulse', 'a') !== '0';

export class GroveFan {
  constructor(d) {
    this.d = d;
    this.list = Array.from({ length: POOL }, () => ({
      state: 0, // 0 free, 1 held (a draw's, laid at the cut, waits for the click), 2 running
      kind: 'fan', ox: 0, oz: 0, ux: 0, uz: 1, len: 0, w0: 0, w1: 0, y: 1, tilt: 0, t: 0, dist: 0, src: -1,
      speed: 30, power: 0.6, amp: 1, splay: 0.55, draw: false, end: 0, slot: -1,
    }));
    this._g = 0x5f3a91c7;
    this._o = { kind: 'cut', by: 'boss', dx: 0, dz: 1, ya: 1, yb: 1, src: -1, only: 'wood' };
    this._ro = { kind: 'cut', by: 'boss', dx: NaN, dz: NaN, y: 1, src: -1, only: 'wood' };
    this.stats = { laid: 0, fell: 0, cut: 0, blows: 0, rings: 0 };
  }

  rnd() {
    this._g = (Math.imul(this._g, 1664525) + 1013904223) >>> 0;
    return this._g / 4294967296;
  }

  reset() {
    for (const f of this.list) f.state = 0;
    this._g = 0x5f3a91c7;
    for (const k in this.stats) this.stats[k] = 0;
    this._writeWaves();
  }

  /** A pulse is held or running. */
  get busy() {
    return this.list.some((f) => f.state !== 0);
  }

  /** The half-width `d` m along a fan. */
  half(f, d) {
    const k = Math.max(0, Math.min(1, d / Math.max(0.01, f.len)));
    return f.w0 + (f.w1 - f.w0) * Math.pow(k, 0.85);
  }

  /** The plane's height `s` m to the right of a fan's middle line. */
  height(f, s) {
    return f.y + f.tilt * s;
  }

  _on() {
    const F = this.d.T.world?.fan;
    return F && (F.on ?? true) && lookOf('fan', 'a') !== '0' ? F : null;
  }

  /** A free record, set up as a fan or a ring; null if none. */
  _take(kind, ox, oz, ux, uz, len, w0, w1, y, tilt, speed, power, amp) {
    if (!Number.isFinite(ox + oz + ux + uz + len + w0 + w1 + y + tilt) || !(len > 0.5)) return null;
    const f = this.list.find((x) => x.state === 0);
    if (!f) return null;
    Object.assign(f, { kind, ox, oz, ux, uz, len, w0, w1, y, tilt, speed, power, amp, t: 0, dist: kind === 'ring' ? w0 : 0, src: -1, draw: false, end: 0, slot: -1 });
    f.splay = this.d.T.world.fan.splay ?? 0.55;
    return f;
  }

  _run(f) {
    f.state = 2;
    f.src = this.d.game.world?.destructibles?.swing?.() ?? -1;
  }

  /**
   * THE DRAW'S: lay a fan at the cut, from (ox, oz) along (ux, uz), `lead` m more than its phase's length (the
   * cut's own length: it starts where he started). Held, unseen, until fall(). Returns it, or null.
   */
  lay(ox, oz, ux, uz, lead = 0) {
    const d = this.d, F = this._on();
    if (!F) return null;
    const ph = d.phase ?? 1;
    const y = F.y[0] + this.rnd() * (F.y[1] - F.y[0]);
    const tilt = (F.tilt[0] + this.rnd() * (F.tilt[1] - F.tilt[0])) * (this.rnd() < 0.5 ? -1 : 1);
    const f = this._take('fan', ox, oz, ux, uz, perPhase(F.len, ph) + (Number.isFinite(lead) && lead > 0 ? lead : 0), F.w0, perPhase(F.w1, ph), y, tilt, F.speed, F.power, (F.pulse?.amp ?? 1.4) * 1.1);
    if (!f) return null;
    f.state = 1;
    f.draw = true;
    this.stats.laid++;
    if (!airPulseOn()) d.fx?.fanFly?.(f, this);
    return f;
  }

  /** The click: every held fan runs. */
  fall() {
    let n = 0;
    for (const f of this.list) {
      if (f.state !== 1) continue;
      this._run(f);
      this.stats.fell++;
      n++;
    }
    return n;
  }

  /**
   * EVERY OTHER BLOW: the air of beat `b` at its impact (sheathed.js onImpact), from him along his facing,
   * sized by the blow and shaped by its zone. Returns the pulse, or null (a feint, no zone, the switch off).
   */
  blow(b) {
    const d = this.d, F = this._on(), P = F?.pulse, D = b?.def;
    if (!F || !P || !airPulseOn() || !D || b.feint || !D.zone || D.draw) return null;
    const z = D.zone, red = D.tell === 'red' || D.tell === 'black';
    const ph = d.phase ?? 1, k = perPhase(P.phaseK, ph);
    const reach = Math.min(P.max, Math.max(P.min, (D.damage ?? 10) * P.perDmg * (red ? P.redK : 1))) * k;
    const low = D.part === 'feet';
    const y = low ? P.lowY[0] + this.rnd() * (P.lowY[1] - P.lowY[0]) : F.y[0] + this.rnd() * (F.y[1] - F.y[0]);
    const px = d.position.x, pz = d.position.z, fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
    let f;
    if (z.kind === 'ring') {
      // (a ring goes every way at once: a fraction of a fan's reach, `ringK`, at most `ringMax` m past its zone)
      const rr = Math.min(P.ringMax, reach * P.ringK);
      f = this._take('ring', px, pz, 0, 0, (z.r ?? 3) + rr, Math.max(0.5, (z.r ?? 3) * 0.4), 0, y, 0, P.ringSpeed, F.power, P.amp * Math.min(1, reach / 8));
      if (f) this.stats.rings++;
    } else {
      const len = (z.r ?? 2) + reach;
      const line = z.kind === 'line';
      const w1 = line ? P.lineW : Math.min(P.wideMax, len * Math.tan(Math.min(1.1, z.ang ?? 0.8)) * P.wideK);
      const tilt = (F.tilt[0] + this.rnd() * (F.tilt[1] - F.tilt[0])) * (this.rnd() < 0.5 ? -1 : 1);
      f = this._take('fan', px, pz, fx, fz, len, line ? 0.5 : 0.8, w1, y, low ? tilt * 0.3 : tilt, P.speed, F.power, P.amp * Math.min(1, reach / 8));
    }
    if (!f) return null;
    this._run(f);
    this.stats.blows++;
    return f;
  }

  /** THE HANGING CUTS': air along the line a → b, `w` m to each side (lateCuts.js, as each line cuts). */
  along(ax, az, bx, bz, w = 0.6) {
    const F = this._on(), P = F?.pulse;
    if (!F || !P || !airPulseOn()) return null;
    const ex = bx - ax, ez = bz - az, l = Math.hypot(ex, ez);
    if (!(l > 0.5)) return null;
    const f = this._take('fan', ax, az, ex / l, ez / l, l, w, w, 1.05, 0, P.speed * 1.4, F.power, P.amp * 0.7);
    if (f) this._run(f);
    return f;
  }

  /** A ring of air out from (x, z), `r0` to `r1` m (The Held Breath's click). */
  ring(x, z, r0, r1, y = 1.15, power = null) {
    const F = this._on(), P = F?.pulse;
    if (!F || !P) return null;
    const f = this._take('ring', x, z, 0, 0, r1, r0, 0, y, 0, P.ringSpeed, power ?? F.power, P.amp);
    if (f) {
      this._run(f);
      this.stats.rings++;
    }
    return f;
  }

  /** One slab of a running fan, d0 .. d1 m along it: both halves of the chevron swept. */
  _slab(f, d0, d1, Dz) {
    const F = this.d.T.world.fan, o = this._o;
    const m = (d0 + d1) * 0.5, hw = this.half(f, m), r = (d1 - d0) * 0.5 + 0.12;
    const nx = f.uz, nz = -f.ux; // (to the right of its way)
    const cx = f.ox + f.ux * m, cz = f.oz + f.uz * m;
    const back = hw * (F.bulge ?? 0.3), cs = Math.cos(f.splay), sn = Math.sin(f.splay);
    o.src = f.src;
    let n = 0;
    for (let side = -1; side <= 1; side += 2) {
      const ex = cx - f.ux * back + nx * side * hw, ez = cz - f.uz * back + nz * side * hw;
      o.ya = this.height(f, 0);
      o.yb = this.height(f, side * hw);
      // (each half falls out to its own side of the cut's way)
      o.dx = f.ux * cs + nx * side * sn;
      o.dz = f.uz * cs + nz * side * sn;
      n += Dz.sweep(cx, cz, ex, ez, r, f.power, o);
    }
    return n;
  }

  frame(dt) {
    if (!(dt > 0)) return;
    const d = this.d, F = d.T.world?.fan;
    if (!F) return;
    if (d.mode === 'dying' || d.mode === 'dead') {
      for (const f of this.list) f.state = 0;
      this._writeWaves();
      return;
    }
    const Dz = d.game.world?.destructibles, fx = d.fx, air = airPulseOn();
    for (const f of this.list) {
      if (f.state === 0) continue;
      f.t += dt;
      if (f.state === 1) {
        if (!air) fx?.fanHang?.(f, this);
        continue;
      }
      // (the front runs on a little past its end, unseen, so the canes it bent at its end spring back)
      if (f.dist >= f.len) {
        f.end += dt;
        f.dist += f.speed * dt;
        if (f.end > 0.35) f.state = 0;
        continue;
      }
      const d0 = f.dist, d1 = Math.min(f.len, d0 + f.speed * dt);
      f.dist = d1;
      if (Dz) {
        if (f.kind === 'ring') {
          if (Dz.strike) {
            const o = this._ro;
            o.src = f.src;
            o.y = f.y;
            this.stats.cut += Dz.strike(f.ox, f.oz, d1, f.power, o);
          }
        } else if (Dz.sweep) {
          const step = Math.max(0.3, F.step ?? 1.1), n = Math.max(1, Math.ceil((d1 - d0) / step));
          for (let i = 0; i < n; i++) this.stats.cut += this._slab(f, d0 + ((d1 - d0) * i) / n, d0 + ((d1 - d0) * (i + 1)) / n, Dz);
        }
      }
      if (air) fx?.airFront?.(f, this, d0, d1);
      else if (f.kind === 'fan') fx?.fanFront?.(f, this, d1);
    }
    this._writeWaves();
  }

  /** The running pulses into the dense grove's material (`uAirWave`, made on the shared uniforms on demand):
   *  per slot (ox, oz, ux, uz) [ux = uz = 0: a ring], (front m, half-width at its start, its growth per m, amp m). */
  _writeWaves() {
    const U = this.d.game?.U;
    if (!U?.uAirWave) return;
    const W = U.uAirWave.value;
    let s = 0;
    for (const f of this.list) {
      if (s >= AIR_WAVES) break;
      if (f.state !== 2 || !airPulseOn()) continue;
      const fade = f.dist >= f.len ? Math.max(0, 1 - f.end / 0.35) : 1;
      W[s * 2].set(f.ox, f.oz, f.kind === 'ring' ? 0 : f.ux, f.kind === 'ring' ? 0 : f.uz);
      W[s * 2 + 1].set(f.dist, f.kind === 'ring' ? 0 : f.w0, f.kind === 'ring' ? 0 : (f.w1 - f.w0) / Math.max(0.5, f.len), f.amp * fade);
      s++;
    }
    for (; s < AIR_WAVES; s++) W[s * 2 + 1].w = 0;
  }
}
