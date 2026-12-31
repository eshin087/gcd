import * as THREE from 'three';
import { clamp, damp } from './math.js';
import { CONFIG } from './config.js';

// Fixed-yaw, steep top-down perspective camera: looks north (-Z),
// pitched ~58° down, follows a focus point with damping, trauma-based screen shake.
// Two distance profiles: desktop (CONFIG.camera.distance / min / max, extra zoom unlimited) and
// mobile (setMobile(true): closer default, own zoom range, extra zoom capped so lock-on, boss
// framing and establishing shots never push the phone camera far out).
//
// Keep-in-view (`keep`): modules may ask, every frame, for world spheres to stay on screen — the
// hero riding the wyrm's head through the plunge, a wyrm flying 16 m up. After the usual focus /
// distance damping the rig projects them with the real camera and eases a ground-plane pan (and a
// little extra distance: FIT.wantZoom for any subjects, FIT.maxZoom for `must` ones) until they fit
// inside FIT.box; with nothing asked it eases back to the plain framing. `must` subjects (the
// hero) are never cropped to fit the others. The pan / zoom are damped (FIT.lambda), never
// snapped, and reset by snap().
const FIT = {
  box: [0.9, 0.78, 0.86], // NDC limits: |x|, top, bottom (the boss's rows sit at the top)
  lambda: 5, // 1/s: how fast the fit pans / zooms (and eases back) …
  mustLambda: 12, // … and how fast it pans while a must subject is off the box (a blink up into the air)
  maxPan: 30, // m
  maxZoom: 12, // m of extra distance to fit the must subjects …
  mobileMaxZoom: 3, // … on a phone (the close camera stays close: it pans instead)
  wantZoom: 6, // m of extra distance at most to fit the other subjects too (a flying wyrm) …
  mobileWantZoom: 1.5, // … on a phone
  max: 16, // subjects per frame
  near: 2, // m: a subject closer to the camera plane than this is clamped (never divides by ~0)
};

// a held pull-back (hold()): eased in and out at `lambda` 1/s
const HOLD = { lambda: 4, out: 2.5 }; // (in at `lambda` 1/s, back out at `out`)
// a held push-in (near()): a long struggle, the picture easing in on it and out again, never a snap
const NEAR = { in: 1.5, out: 1.9 }; // 1/s
// the zoom punch (punch()): at most `max` m closer, easing back at `lambda` 1/s
const PUNCH = { max: 6, lambda: 11 };
// the directional kick (kick()): a damped spring (omega rad/s, zeta: one ~12 % overshoot, settled in
// ~0.25 s), at most `max` m off on either screen axis, stepped in `sub` s sub-steps
const KICK = { max: 0.5, omega: 30, zeta: 0.55, sub: 1 / 120 };

/**
 * The vertical field of view (degrees) for a window of this aspect (width / height). Landscape:
 * CONFIG.camera.fov. Portrait: opened until the view is as wide as a square window's would be
 * (the horizontal field of view stays CONFIG.camera.fov), CONFIG.camera.portraitMaxFov at most.
 */
export function fovFor(aspect) {
  const c = CONFIG.camera;
  if (!(aspect > 0) || aspect >= 1) return c.fov;
  const v = (2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) / aspect) * 180) / Math.PI;
  return Math.min(c.portraitMaxFov ?? 68, v);
}

export class CameraRig {
  constructor(camera) {
    const c = CONFIG.camera;
    this.camera = camera;
    this.pitch = c.pitch;
    this.mobile = false;
    this.portrait = false; // a phone held upright (setMobile): further back, looking `lead` m south of the focus
    this.lead = 0;
    this.defaultDistance = c.distance;
    this.minDistance = c.minDistance;
    this.maxDistance = c.maxDistance;
    this.maxExtraZoom = Infinity;
    this.distance = c.distance;
    this.targetDistance = c.distance;
    // the player's own zoom (the wheel / pinch, targetDistance) eased like the distance, without the
    // framing, cinematics and punches the game adds on top: what the letters follow (?zoomArt)
    this.wheelDistance = c.distance;
    /** The focus the camera looks at this frame (the damped follow focus + the keep-in-view pan). */
    this.focus = new THREE.Vector3();
    this.trauma = 0;
    // the player's settings (game/prefs.js, applied by main.js): the shake's and kicks' strength
    // (0 off .. 1 full) and the camera's distance (x the game's own)
    this.shakeScale = 1;
    this.distScale = 1;
    this.t = 0;
    this.extraZoom = 0; // gameplay may push the camera out (e.g. boss framing), in meters
    // a cinematic moment (flow.cinematic): `zoom` m added to the distance (negative = in close) and
    // the follow focus leaned `w` (0..1) toward (x, z); flow eases them in and out
    this.cine = { zoom: 0, x: 0, z: 0, w: 0 };
    // a held pull-back (hold()): metres of distance (desktop metres, scaled for the phone like a
    // cinematic's) a module asks for every frame it needs it (the Howl's fox and the hero both in frame);
    // `held` eases toward the frame's largest request, back to 0 when nobody asks. Not capped on the phone
    this.held = 0;
    this._holdWant = 0;
    // ... and, with it, the follow focus leaned `w` (0..1) toward (x, z) (eased the same way)
    this.holdLean = { x: 0, z: 0, w: 0 };
    this._holdLean = { x: 0, z: 0, w: 0 };
    this._holdFocus = new THREE.Vector3();
    // a held push-in (near()): metres closer now, the focus leaned `w` toward (x, z); and this frame's request
    this.nearer = { m: 0, x: 0, z: 0, w: 0 };
    this._nearWant = { m: 0, x: 0, z: 0, w: 0 };
    this._nearFocus = new THREE.Vector3();
    // a zoom punch (punch()): metres the camera sits closer right now, springing back
    this.punchZ = 0;
    // a directional kick (kick()): the camera's offset along the screen's right (kickX) and up (kickY)
    // axes (m) and their velocities, springing back to 0
    this.kickX = this.kickY = this.kickVX = this.kickVY = 0;
    // the world translation the kick put on the camera this frame (0 without one): the mouse's ground
    // point is taken from the camera without it (main.js), so aiming never wobbles with a landed cut
    this.kickOff = new THREE.Vector3();
    this._cineFocus = new THREE.Vector3();
    // keep-in-view: this frame's subjects and the eased pan (fitX / fitZ, m) and zoom (fitZoom, m)
    this.fitX = 0;
    this.fitZ = 0;
    this.fitZoom = 0;
    this._subj = Array.from({ length: FIT.max }, () => ({ x: 0, y: 0, z: 0, r: 0, must: false }));
    this._n = 0;
    this._base = new THREE.Vector3(); // the damped follow focus (before the pan)
    this._off = new THREE.Vector3();
    this._look = new THREE.Vector3();
  }

  /** Switch the distance profile (phones: true; `portrait`: the phone is held upright). Resets
   *  the zoom to the profile's default. */
  setMobile(on, portrait = false) {
    on = !!on;
    portrait = on && !!portrait;
    if (on === this.mobile && portrait === this.portrait) return;
    const c = CONFIG.camera, k = portrait ? c.portraitDistance : 1;
    this.mobile = on;
    this.portrait = portrait;
    this.lead = portrait ? c.portraitLead : 0;
    this.defaultDistance = (on ? c.mobileDistance : c.distance) * k;
    this.minDistance = (on ? c.mobileMinDistance : c.minDistance) * k;
    this.maxDistance = (on ? c.mobileMaxDistance : c.maxDistance) * k;
    this.maxExtraZoom = on ? c.mobileMaxExtraZoom : Infinity;
    this.targetDistance = this.defaultDistance;
  }

  snap(focus) {
    this._base.copy(focus);
    this.focus.copy(focus);
    this.fitX = this.fitZ = this.fitZoom = 0;
    this.punchZ = 0;
    this.kickX = this.kickY = this.kickVX = this.kickVY = 0;
    this._n = 0;
    this.nearer.m = this.nearer.w = this._nearWant.m = 0;
    this.distance = (this.targetDistance + this._extra()) * this._dist();
    this.wheelDistance = this.targetDistance;
    this.update(0, focus);
  }

  zoom(steps) {
    if (!Number.isFinite(steps)) return;
    this.targetDistance = clamp(this.targetDistance + steps * 2.5, this.minDistance, this.maxDistance);
  }

  /** A zoom punch: jump `m` metres closer (at the desktop distance; scaled for the phone's closer
   *  camera), springing back in ~0.25 s. Stacks up to PUNCH.max. A blade's clash, a heavy hit. */
  punch(m) {
    m *= this._shake();
    if (!(m > 0)) return;
    this.punchZ = Math.min(PUNCH.max, this.punchZ + m);
  }

  /**
   * A directional kick: the picture is thrown `m` metres (at the desktop distance; scaled for the
   * phone's closer camera like the punch) along world direction (dx, dy, dz) as seen on screen, and
   * springs back (one ~12 % overshoot, settled in ~0.25 s). Real time: it plays through a freeze.
   * Stacks, clamped to KICK.max per axis. A landed cut (player.js). Non-finite or degenerate input
   * does nothing.
   */
  kick(dx, dy, dz, m) {
    m *= this._shake();
    if (!(m > 0) || !Number.isFinite(dx + dy + dz + m)) return;
    const sx = dx, sy = dy * Math.cos(this.pitch) - dz * Math.sin(this.pitch), l = Math.hypot(sx, sy);
    if (!(l > 1e-6)) return;
    const k = (Math.min(m, KICK.max) * (this.defaultDistance / CONFIG.camera.distance)) / l;
    this.kickX = clamp(this.kickX - sx * k, -KICK.max, KICK.max); // the camera moves against the blow …
    this.kickY = clamp(this.kickY - sy * k, -KICK.max, KICK.max); // … so the picture is thrown along it
  }

  /** The kick's spring over dt (real s): semi-implicit Euler in KICK.sub sub-steps. */
  _stepKick(dt) {
    let T = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.1);
    const w = KICK.omega, z = KICK.zeta;
    while (T > 1e-9) {
      const h = Math.min(KICK.sub, T);
      T -= h;
      this.kickVX += (-w * w * this.kickX - 2 * z * w * this.kickVX) * h;
      this.kickVY += (-w * w * this.kickY - 2 * z * w * this.kickVY) * h;
      this.kickX += this.kickVX * h;
      this.kickY += this.kickVY * h;
    }
    if (!Number.isFinite(this.kickX + this.kickY + this.kickVX + this.kickVY)) this.kickX = this.kickY = this.kickVX = this.kickVY = 0;
    else if (Math.max(Math.abs(this.kickX), Math.abs(this.kickY), Math.abs(this.kickVX), Math.abs(this.kickVY)) < 1e-5) this.kickX = this.kickY = this.kickVX = this.kickVY = 0;
  }

  /** The player's shake strength, 0..1 (SETTINGS: screen shake). */
  _shake() {
    const s = this.shakeScale;
    return Number.isFinite(s) ? Math.max(0, Math.min(1, s)) : 1;
  }

  /** The player's camera distance factor (SETTINGS: camera distance). */
  _dist() {
    const s = this.distScale;
    return Number.isFinite(s) && s > 0.5 && s < 2 ? s : 1;
  }

  /** amount 0..1; stacks and decays. ~0.25 light hit, ~0.6 big slam. */
  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount * this._shake());
  }

  /**
   * Keep the world sphere (x, y, z, radius r m) on screen this frame (the request lasts one
   * update). `must`: never crop it to fit the others, and the rig may pull back a little for it.
   */
  keep(x, y, z, r = 1, must = false) {
    if (this._n >= FIT.max || !Number.isFinite(x + y + z + r)) return;
    const s = this._subj[this._n++];
    s.x = x;
    s.y = y;
    s.z = z;
    s.r = Math.max(0, r);
    s.must = !!must;
  }

  /**
   * Hold the camera `m` metres further back this frame (desktop metres: scaled for the phone's closer
   * camera like a cinematic's zoom). The largest request of a frame wins; it eases in and out (HOLD),
   * and lets go when nobody asks. A module framing something big for seconds (thousandFox/beam.js).
   * `x, z, w`: the follow focus is also leaned `w` (0..1) toward (x, z) while it holds.
   */
  hold(m, x = NaN, z = NaN, w = 0) {
    if (Number.isFinite(x + z + w) && w > 0) {
      const L = this._holdLean;
      if (w >= L.w) {
        L.x = x;
        L.z = z;
        L.w = Math.min(1, w);
      }
    }
    if (!(m > 0) || !Number.isFinite(m)) return;
    this._holdWant = Math.max(this._holdWant, m);
  }

  /**
   * Held closer: `m` metres of distance off (at the desktop distance), the focus leaned `w` of the way to (x, z).
   * Ask every frame while it lasts; it eases in and out slowly (NEAR). For a long struggle seen whole (a beam held on
   * the hero's blade, combat/shotcut): the subjects are still kept in the picture by keep().
   */
  near(m, x = NaN, z = NaN, w = 0) {
    if (!(m > 0) || !Number.isFinite(m)) return;
    const N = this._nearWant;
    if (m < N.m) return;
    N.m = m;
    N.w = 0;
    if (!Number.isFinite(x + z + w)) return;
    N.x = x;
    N.z = z;
    N.w = Math.min(1, Math.max(0, w));
  }

  _extra() {
    const e = Number.isFinite(this.extraZoom) ? this.extraZoom : 0;
    // a cinematic's zoom is given at the desktop distance: scaled for the phone's closer camera like
    // the punch (unscaled, a duel's -9 m moment took the phone's 20 m camera in to ~9 m: knees only)
    const k = Number.isFinite(this.cine.zoom) ? this.cine.zoom * (this.defaultDistance / CONFIG.camera.distance) : 0;
    const h = this.held > 0 ? this.held * (this.defaultDistance / CONFIG.camera.distance) : 0;
    const n = this.nearer.m > 0 ? this.nearer.m * (this.defaultDistance / CONFIG.camera.distance) : 0;
    return Math.min(e, this.maxExtraZoom) + k + h - n;
  }

  update(dt, desiredFocus) {
    const c = CONFIG.camera;
    this.t += dt;
    const C = this.cine;
    if (C.w > 0 && Number.isFinite(C.x + C.z + C.w)) {
      desiredFocus = this._cineFocus.copy(desiredFocus);
      desiredFocus.x += (C.x - desiredFocus.x) * Math.min(1, C.w);
      desiredFocus.z += (C.z - desiredFocus.z) * Math.min(1, C.w);
    }
    // the held pull-back: toward this frame's request (0 without one); its lean of the focus
    this.held = damp(this.held, this._holdWant, this._holdWant > this.held ? HOLD.lambda : HOLD.out, dt);
    if (!Number.isFinite(this.held) || (this._holdWant <= 0 && this.held < 1e-3)) this.held = 0;
    this._holdWant = 0;
    const HL = this.holdLean, HW = this._holdLean;
    if (HW.w > 0) {
      HL.x = HL.w > 0.01 ? damp(HL.x, HW.x, HOLD.lambda, dt) : HW.x;
      HL.z = HL.w > 0.01 ? damp(HL.z, HW.z, HOLD.lambda, dt) : HW.z;
    }
    HL.w = damp(HL.w, HW.w, HW.w > HL.w ? HOLD.lambda : HOLD.out, dt);
    if (!Number.isFinite(HL.x + HL.z + HL.w) || (HW.w <= 0 && HL.w < 1e-3)) HL.w = 0;
    HW.w = 0;
    if (HL.w > 0) {
      desiredFocus = this._holdFocus.copy(desiredFocus);
      desiredFocus.x += (HL.x - desiredFocus.x) * HL.w;
      desiredFocus.z += (HL.z - desiredFocus.z) * HL.w;
    }
    // the held push-in, the same way
    const N = this.nearer, NW = this._nearWant, nl = NW.m > 0 ? NEAR.in : NEAR.out;
    if (NW.m > 0) {
      N.x = N.w > 0.01 ? damp(N.x, NW.x, HOLD.lambda, dt) : NW.x;
      N.z = N.w > 0.01 ? damp(N.z, NW.z, HOLD.lambda, dt) : NW.z;
    }
    N.m = damp(N.m, NW.m, nl, dt);
    N.w = damp(N.w, NW.m > 0 ? NW.w : 0, nl, dt);
    if (!Number.isFinite(N.m + N.w + N.x + N.z) || (NW.m <= 0 && N.m < 1e-3)) N.m = N.w = N.x = N.z = 0;
    NW.m = 0;
    if (N.w > 0) {
      desiredFocus = this._nearFocus.copy(desiredFocus);
      desiredFocus.x += (N.x - desiredFocus.x) * N.w;
      desiredFocus.z += (N.z - desiredFocus.z) * N.w;
    }
    const b = this._base;
    b.x = damp(b.x, desiredFocus.x, c.followLambda, dt);
    b.y = damp(b.y, desiredFocus.y, c.followLambda, dt);
    b.z = damp(b.z, desiredFocus.z, c.followLambda, dt);
    this.distance = damp(this.distance, (this.targetDistance + this._extra()) * this._dist(), 4, dt);
    this.wheelDistance = damp(this.wheelDistance, this.targetDistance, 4, dt);
    if (!Number.isFinite(this.wheelDistance)) this.wheelDistance = this.targetDistance;
    this._fit(dt);
    this.focus.set(b.x + this.fitX, b.y, b.z + this.fitZ + this.lead);
    this.punchZ = damp(this.punchZ, 0, PUNCH.lambda, dt);
    if (!(this.punchZ > 1e-3)) this.punchZ = 0;
    const D = this.distance + this.fitZoom - this.punchZ * (this.defaultDistance / c.distance);

    const s = this.trauma * this.trauma;
    const t = this.t * 38;
    const sx = (Math.sin(t * 1.13) + Math.sin(t * 2.71 + 1.3) * 0.5) * s * 0.55;
    const sz = (Math.sin(t * 1.31 + 2.1) + Math.sin(t * 2.37 + 0.4) * 0.5) * s * 0.55;

    this._off.set(0, Math.sin(this.pitch), Math.cos(this.pitch)).multiplyScalar(D);
    this.camera.position.copy(this.focus).add(this._off);
    this.camera.position.x += sx;
    this.camera.position.z += sz;
    this._look.copy(this.focus);
    this._look.x += sx * 0.6;
    this._look.z += sz * 0.6;
    // the kick: a translation along the screen's right / up axes (camera and look point together, so
    // the view direction, and with it the figures' lean, is unchanged). This frame's offset is drawn
    // before the spring steps: the kick's frame shows the whole throw
    const K = this.kickOff;
    K.set(0, 0, 0);
    if (this.kickX || this.kickY) {
      const cpi = Math.cos(this.pitch), spi = Math.sin(this.pitch);
      K.set(this.kickX, this.kickY * cpi, -this.kickY * spi);
      this.camera.position.add(K);
      this._look.add(K);
    }
    this.camera.lookAt(this._look);
    this.camera.updateMatrixWorld();
    // for the letters that follow the zoom (pipeline.js, ?zoomArt): how far the player has zoomed out
    // from the default (the game's own framing does not count: the fight's look at the default zoom
    // is the owner's pick, whatever the boss framing adds), and none on a phone (its letters are
    // already the smallest)
    const ud = this.camera.userData;
    if (ud) {
      ud.zoomRatio = this.wheelDistance / this.defaultDistance;
      ud.zoomArtOff = this.mobile;
    }
    this._stepKick(dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this._n = 0; // keep() requests last one frame
  }

  /**
   * Keep-in-view: project this frame's subjects with the camera the current focus / distance /
   * fit gives (no shake), find the pan that brings them all inside FIT.box (or, if they cannot all
   * fit, the `must` ones, centred on the rest), plus extra distance when even the must subjects
   * span more than the box, then ease toward it. With no subjects (or slack) it eases back to 0.
   * A proportional controller: re-solved every frame from where the camera is now.
   */
  _fit(dt) {
    let tx = 0, tz = 0, tzoom = 0, lambda = FIT.lambda;
    const n = this._n, cam = this.camera;
    if (n > 0 && cam) {
      const sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
      const D = this.distance + this.fitZoom;
      const fx = this._base.x + this.fitX, fy = this._base.y, fz = this._base.z + this.fitZ + this.lead;
      const cx = fx, cy = fy + sp * D, cz = fz + cp * D;
      const tanV = Math.tan(((Number.isFinite(cam.fov) ? cam.fov : CONFIG.camera.fov) * Math.PI) / 360);
      const asp = Number.isFinite(cam.aspect) && cam.aspect > 0.1 ? cam.aspect : 16 / 9;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      let mx0 = Infinity, mx1 = -Infinity, my0 = Infinity, my1 = -Infinity;
      let depthSum = 0, mDepth = 0, nm = 0;
      for (let i = 0; i < n; i++) {
        const S = this._subj[i];
        const qx = S.x - cx, qy = S.y - cy, qz = S.z - cz;
        const depth = Math.max(FIT.near, -sp * qy - cp * qz);
        const up = cp * qy - sp * qz;
        const ny = up / (depth * tanV), nx = qx / (depth * tanV * asp);
        const ry = S.r / (depth * tanV), rx = ry / asp;
        x0 = Math.min(x0, nx - rx);
        x1 = Math.max(x1, nx + rx);
        y0 = Math.min(y0, ny - ry);
        y1 = Math.max(y1, ny + ry);
        depthSum += depth;
        if (S.must) {
          mx0 = Math.min(mx0, nx - rx);
          mx1 = Math.max(mx1, nx + rx);
          my0 = Math.min(my0, ny - ry);
          my1 = Math.max(my1, ny + ry);
          mDepth += depth;
          nm++;
        }
      }
      const dAvg = depthSum / n;
      const [LX, LT, LB] = FIT.box;
      // the NDC shift (subjects move by +δ) that undoes the current pan: the relaxed choice
      const k = dAvg * tanV;
      const relaxY = (-this.fitZ * sp) / k, relaxX = (this.fitX) / (k * asp);
      const dy = pick(relaxY, -LB - y0, LT - y1, nm ? -LB - my0 : -Infinity, nm ? LT - my1 : Infinity);
      const dx = pick(relaxX, -LX - x0, LX - x1, nm ? -LX - mx0 : -Infinity, nm ? LX - mx1 : Infinity);
      // subjects shift by δ (NDC) when the focus moves by Δz = δ·k / sp (south +), Δx = −δ·k·asp
      tz = this.fitZ + (dy * k) / sp;
      tx = this.fitX - dx * k * asp;
      // extra distance when the subjects span more than the box: up to wantZoom for all of them,
      // up to maxZoom for the must ones (the hero stays readable: the rest pans or crops first)
      const spanAll = Math.max((y1 - y0) / (LT + LB), (x1 - x0) / (2 * LX));
      tzoom = clamp(this.fitZoom + dAvg * (spanAll - 0.92), 0, this.mobile ? FIT.mobileWantZoom : FIT.wantZoom);
      if (nm) {
        const span = Math.max((my1 - my0) / (LT + LB), (mx1 - mx0) / (2 * LX));
        const zoomMax = this.mobile ? FIT.mobileMaxZoom : FIT.maxZoom;
        tzoom = Math.max(tzoom, clamp(this.fitZoom + (mDepth / nm) * (span - 0.92), 0, zoomMax));
        if (my1 > LT || my0 < -LB || mx1 > LX || mx0 < -LX) lambda = FIT.mustLambda;
      }
    }
    const P = FIT.maxPan;
    tx = clamp(tx, -P, P);
    tz = clamp(tz, -P, P);
    this.fitX = damp(this.fitX, tx, lambda, dt);
    this.fitZ = damp(this.fitZ, tz, lambda, dt);
    this.fitZoom = damp(this.fitZoom, tzoom, FIT.lambda * 0.6, dt);
    if (!Number.isFinite(this.fitX + this.fitZ + this.fitZoom)) this.fitX = this.fitZ = this.fitZoom = 0;
  }
}

/**
 * One axis of the keep-in-view solve: the shift closest to `relax` inside [lo, hi] (every subject
 * inside the box); if the subjects can't all fit, the middle of their span pulled inside
 * [mlo, mhi] (the must subjects inside); if not even those fit, the middle of theirs.
 */
function pick(relax, lo, hi, mlo, mhi) {
  if (lo <= hi) return clamp(relax, lo, hi);
  const mid = (lo + hi) * 0.5;
  if (mlo <= mhi) return clamp(mid, mlo, mhi);
  return Number.isFinite(mlo + mhi) ? (mlo + mhi) * 0.5 : mid;
}
