import { Hauler } from '../entities/enemies/hauler/hauler.js';
import { CONFIG } from '../core/config.js';

// The Hauler showcase (a PROTOTYPE, ADR-hauler-proto; `?hauler` on any level, e.g. `?level=ash&hauler`):
// the robot that folds into a truck, a jet, a tank, a helicopter and a drill, at true scale in front of the hero. The level's boss
// is put to sleep out of sight and never wakes. It loops on its own:
//   stand -> TRUCK: fold, a loop round the courtyard, come back at the hero, brake and unfold while sliding
//   -> stand -> JET: leap into the jet over the hero, a racetrack over the courtyard, dive and land where it
//   started -> stand -> TANK: fold, roll forward, turn on the spot, swing the turret onto a mark and fire
//   both barrels (the shells blow the floor up), turret home, turn back, reverse home and unfold -> stand
//   -> HELICOPTER: jump into it, fly out to its left, strafe forward with a salvo of rockets down a line on
//   the floor, a pedal turn, fly home, turn round, settle and land -> stand -> DRILL: fold onto its tracks, drive
//   off, dive nose-first into the floor, tunnel toward the hero (the floor cracks and spits dust along its way),
//   burst up out of the ground beside him, land, drive home and stand -> stand ...
// `?hauler=hold`: it only moves on keys, in place: T the truck (fold / unfold), J the jet (up / down),
// K the tank (fold / unfold), F fire (in the tank), H the helicopter (up / down), R a rocket (in it),
// D the drill (fold / unfold).
// `?haulerJet=a|b` the wings (swept / long and straight); `?haulerPaint=amber|crimson|steel` its paint;
// `?haulerSize=` its scale (0.43 by default: a ~4 m robot; 0.5 was v3's 4.6 m, 0.7 v2's ~6 m).
// The console reaches it as `__game.hauler` (`.h` the Hauler).
//
// Dev only: nothing here is built without the URL switch, so no level, test or budget sees it.

const DUST = [0.32, 0.29, 0.25], DUST_END = [0.12, 0.11, 0.1];
const TAU = Math.PI * 2;
const FLY = { cruise: 16, alt: 6.5, turnR: 5.5, takeoff: 14 };

export function haulerFromSearch(search) {
  try {
    const q = new URLSearchParams(search ?? '');
    if (!q.has('hauler')) return null;
    const size = Number(q.get('haulerSize'));
    return {
      hold: q.get('hauler') === 'hold', jet: q.get('haulerJet') || 'a', paint: q.get('haulerPaint') || 'amber',
      scale: Number.isFinite(size) && size > 0 ? size : undefined,
    };
  } catch {
    return null;
  }
}

export class HaulerShow {
  constructor(game, opts = {}) {
    this.game = game;
    this.hold = !!opts.hold;
    // the stage: the level's boss spot, the hero in front of it
    const sleep = CONFIG.world.dragonSleep ?? { x: 0, z: -3 };
    // (off-centre to the right: the truck's loop to the left then stays inside a 14 m courtyard)
    this.home = { x: (sleep.x ?? 0) + 3.5, z: (sleep.z ?? -3) - 1 };
    CONFIG.world.bossTriggerZ = -1e9;
    CONFIG.world.wakeRadius = 0;
    this.h = new Hauler(game, { jet: opts.jet, paint: opts.paint, scale: opts.scale });
    this.k = this.h.scale / 0.7; // the effects were sized for v2's 0.7
    this.shells = [];
    this.rockets = [];
    this._vx = 0;
    this._vz = 0;
    this.h.show(this.home.x, this.home.z, 0);
    this.h.onBeat = (n) => this._beat(n);
    this.phase = 'stand';
    this.next = 'truck';
    this.pt = 1;
    this.turned = 0;
    this._s = 0x2f6a9e1d;
    this._onKey = (e) => {
      if (e.repeat) return;
      const h = this.h;
      if (e.code === 'KeyT') h.mode === 'robot' ? h.play('toTruck') : h.play('truckToRobot');
      if (e.code === 'KeyJ') h.mode === 'robot' ? h.play('toJet') : h.play('jetToRobot');
      if (e.code === 'KeyK') h.mode === 'robot' ? h.play('toTank') : h.play('tankToRobot');
      if (e.code === 'KeyF') this._fire((this._side = (this._side ?? 1) ^ 1), null);
      if (e.code === 'KeyH') h.mode === 'robot' ? h.play('toHeli') : h.play('heliToRobot');
      if (e.code === 'KeyR') this._rocket((this._side = (this._side ?? 1) ^ 1), null);
      if (e.code === 'KeyD') h.mode === 'robot' ? h.play('toDrill') : h.play('drillToRobot');
    };
    if (this.hold) window.addEventListener('keydown', this._onKey);
    this._placeHero();
  }

  _rnd() {
    this._s = (Math.imul(this._s, 1664525) + 1013904223) >>> 0;
    return this._s / 4294967296;
  }

  _placeHero() {
    try {
      this.game.player?.debug?.teleport?.(this.home.x + 2.5, this.home.z + 12);
    } catch {
      /* the hero stays where he is */
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(0.1, dt);
    // (the flow puts the hero at the bonfire as play starts: bring him to the stage once it has)
    if (!this._placed && this.game.flow?.state === 'explore') {
      this._placed = true;
      this._placeHero();
    }
    // the level's boss: out of sight
    const b = this.game.dragon;
    const o = b?.object3d ?? b?.root ?? b?.group;
    if (o && o.visible) o.visible = false;
    const h = this.h;
    if (!this.hold) this._direct(dt);
    else h.speed = 0;
    h.update(dt);
    this._shells(dt);
    this._rockets(dt);
    this._fx(dt);
  }

  // ---------------------------------------------------------------- the loop (see the header)
  _direct(dt) {
    const h = this.h;
    this.pt += dt;
    switch (this.phase) {
      case 'stand':
        h.speed = 0;
        if (this.pt > 2.2) {
          if (this.next === 'truck') this._go('fold'), h.play('toTruck');
          else if (this.next === 'jet') this._go('leap'), h.play('toJet');
          else if (this.next === 'tank') this._go('tfold'), h.play('toTank');
          else if (this.next === 'heli') this._go('hfold'), h.play('toHeli'), (this._vx = this._vz = 0);
          else this._go('dfold'), h.play('toDrill');
        }
        break;
      // ---- the truck
      case 'fold':
        if (h.mode === 'truck') this._go('rev');
        break;
      case 'rev': // the engine catches; a beat, then it goes
        if (this.pt > 0.45) this._go('drive'), (this.turned = 0);
        break;
      case 'drive': {
        const V = 9, RAD = 5.5;
        h.speed = Math.min(V, h.speed + 9 * dt);
        const rate = this.turned < TAU ? -h.speed / RAD : 0;
        h.yaw += rate * dt;
        this.turned += Math.abs(rate * dt);
        this._move(dt);
        if (this.turned >= TAU) {
          h.yaw = Math.round(h.yaw / TAU) * TAU;
          this._go('approach');
        }
        break;
      }
      case 'approach':
        h.speed = 9;
        this._move(dt);
        if (this.pt > 0.35) this._go('unfold'), h.play('truckToRobot');
        break;
      case 'unfold':
        // it brakes through the rear-up and slides to a stop on its feet
        h.speed = Math.max(0, h.speed - 8.5 * dt);
        this._move(dt);
        if (h.mode === 'robot') this._go('stand'), (this.next = 'jet');
        break;
      // ---- the jet
      case 'leap': {
        // it springs forward off the ground and is flying by the end of the fold
        const u = h.clipT;
        h.speed = u < 0.3 ? 0 : Math.min(FLY.takeoff, (u - 0.3) * 9);
        h.pitch = u > 0.9 ? 0.25 * Math.sin(Math.min(1, (u - 0.9) / 1.0) * Math.PI) : 0;
        this._move(dt);
        if (h.mode === 'jet') this._go('fly'), (this.leg = 'out'), (this.turned = 0);
        break;
      }
      case 'fly':
        this._fly(dt);
        break;
      case 'land':
        // it brakes in the air as it drops (all its speed gone at the touch-down)
        h.speed = Math.max(0, this._v0 * (1 - h.clipT / 1.1));
        h.bank *= Math.max(0, 1 - dt * 6);
        h.pitch = 0;
        this._move(dt);
        if (h.mode === 'robot') {
          h.speed = 0;
          h.yaw = Math.round(h.yaw / TAU) * TAU;
          this._go('stand');
          this.next = 'tank';
        }
        break;
      // ---- the tank
      case 'tfold':
        if (h.mode === 'tank') this._go('trev');
        break;
      case 'trev':
        if (this.pt > 0.5) this._go('tdrive'), (this._d = 0);
        break;
      case 'tdrive': // a slow heavy roll forward
        h.speed = this._d < 2.6 ? Math.min(3.2, h.speed + 3 * dt) : Math.max(0, h.speed - 6 * dt);
        this._d += h.speed * dt;
        this._move(dt);
        if (this._d > 2.6 && h.speed === 0) this._go('tpivot');
        break;
      case 'tpivot': // it turns on the spot toward the first mark, the tracks running against each other
        if (this._turnTo(this._aimYaw(0) + 0.42, dt) && this.pt > 0.3) this._go('taim'), (this._shot = 0);
        break;
      case 'taim': // the turret swings onto the mark; a beat; fire
        if (this._traverse(this._aimYaw(this._shot) - h.yaw, dt)) {
          if (this._held === undefined) this._held = 0;
          this._held += dt;
          if (this._held > 0.35) {
            this._fire(this._shot, this._target(this._shot));
            this._held = undefined;
            this._shot++;
            if (this._shot >= 2) this._go('tafter');
          }
        }
        break;
      case 'tafter': // the smoke clears; the turret comes home, the hull turns back, it backs up home
        if (this.pt > 1.2 && this._traverse(0, dt) && this._turnTo(0, dt)) this._go('treverse');
        break;
      case 'treverse': {
        const back = h.z - this.home.z;
        h.speed = back > 0.6 ? Math.max(-2.6, h.speed - 3 * dt) : Math.min(0, h.speed + 6 * dt);
        this._move(dt);
        if (back <= 0.6 && h.speed === 0) this._go('tunfold'), h.play('tankToRobot');
        break;
      }
      case 'tunfold':
        if (h.mode === 'robot') this._go('stand'), (this.next = 'heli');
        break;
      // ---- the helicopter
      case 'hfold':
        h.speed = 0;
        h.pitch = 0;
        if (h.mode === 'heli') this._go('hgo');
        break;
      case 'hgo': { // out to the start of its run, off to the hero's left
        const H = this.home;
        const d = this._hover(H.x - 4.5, H.z + 0.5, 5, 5, dt);
        if (d < 0.35 && this.pt > 1) this._go('hstrafe'), (this._shot = 0), (this._st = 0.4);
        break;
      }
      case 'hstrafe': { // forward at a walk, nose down, a rocket from each pod in turn
        this._hover(h.x, h.z + 3, 5, 3.2, dt);
        this._st -= dt;
        if (this._shot < 6 && this._st <= 0) {
          const i = this._shot;
          this._rocket(i % 2, { x: h.x + (i % 2 ? -0.5 : 0.5), z: h.z + 6.5 + i * 0.9 });
          this._shot++;
          this._st = 0.24;
        }
        if (this._shot >= 6 && this._st < -0.9) this._go('hturn');
        break;
      }
      case 'hturn': // a pedal turn on the spot to face home
        this._hover(h.x, h.z, 5, 2, dt);
        if (this._yawTo(Math.PI, dt, 1.5)) this._go('hback');
        break;
      case 'hback': {
        const d = this._hover(this.home.x, this.home.z, 4.2, 5, dt);
        if (d < 0.3) this._go('hspin');
        break;
      }
      case 'hspin': // round to face the hero again, then settle
        this._hover(this.home.x, this.home.z, 3.4, 2, dt);
        if (this._yawTo(TAU, dt, 1.5) && this.pt > 0.8) {
          h.yaw = 0;
          h.pitch = 0;
          h.bank = 0;
          this._go('hland');
          h.play('heliToRobot');
        }
        break;
      case 'hland':
        h.bank *= Math.max(0, 1 - dt * 6);
        h.pitch *= Math.max(0, 1 - dt * 6);
        if (h.mode === 'robot') this._go('stand'), (this.next = 'drill');
        break;
      // ---- the drill
      case 'dfold':
        h.speed = 0;
        if (h.mode === 'drill') this._go('drev');
        break;
      case 'drev': // the bit screams up to speed
        if (this.pt > 0.6) this._go('dgo');
        break;
      case 'dgo': // it rolls off toward the hero and noses down into the floor
        h.speed = Math.min(4.5, h.speed + 6 * dt);
        this._move(dt);
        if (this.pt > 0.7) this._go('ddive'), (this._entered = false);
        break;
      case 'ddive': {
        h.pitch += (-0.55 - h.pitch) * Math.min(1, dt * 5);
        h.alt += Math.sin(h.pitch) * h.speed * dt;
        this._move(dt);
        if (!this._entered && h.alt < -0.1) {
          this._entered = true;
          const t = h.P.drill;
          this.game.world?.groundBlow?.(t.x, t.z, { kind: 'blast', power: 0.8, r: 1.6 * this.k, by: 'boss' });
          this.game.cameraRig?.addTrauma?.(0.2);
          this._puff(t.x, t.z, 1.4, 20);
          this._debris(t.x, t.z, 14);
        }
        if (this._entered) this._spit(dt, 1);
        if (h.alt <= -3.2) this._go('dunder'), (this._trail = 0);
        break;
      }
      case 'dunder': { // under the floor: it steers for a spot beside the hero; the floor cracks over it
        const H = this.home, tx = H.x + 0.3, tz = H.z + 7.0;
        h.pitch += (0 - h.pitch) * Math.min(1, dt * 4);
        h.alt = Math.max(-3.4, h.alt + Math.sin(h.pitch) * h.speed * dt);
        const dl = Math.hypot(tx - h.x, tz - h.z);
        h.speed = Math.min(6, h.speed + 4 * dt, 1.5 + dl * 1.2);
        const want = Math.atan2(tx - h.x, tz - h.z), err = Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw));
        h.yaw += Math.max(-2.5 * dt, Math.min(2.5 * dt, err));
        this._move(dt);
        this._trail += h.speed * dt;
        if (this._trail > 0.7) {
          this._trail = 0;
          this.game.world?.groundBlow?.(h.x, h.z, { kind: 'dash', power: 0.6, r: 1.0 * this.k, dx: Math.sin(h.yaw), dz: Math.cos(h.yaw), len: 0.8, by: 'boss' });
          this._debris(h.x + Math.sin(h.yaw) * 1.2, h.z + Math.cos(h.yaw) * 1.2, 4);
        }
        this._spit(dt, 2.2);
        this.game.cameraRig?.addTrauma?.(dt * 0.25);
        if (dl < 1.0) this._go('derupt'), (this._vy = 10.5), (this._out = false);
        break;
      }
      case 'derupt': { // it bursts up out of the floor nose-first, arcs and slams down level
        h.speed = Math.max(1.5, h.speed - 3 * dt);
        this._vy -= 22 * dt;
        h.alt += this._vy * dt;
        h.pitch += ((this._vy > 0 ? 0.95 : -0.1) - h.pitch) * Math.min(1, dt * (this._vy > 0 ? 9 : 5));
        this._move(dt);
        if (!this._out && h.alt > -1.2) {
          this._out = true;
          const g = this.game;
          g.world?.impact?.(h.x, h.z, 2.4 * this.k, 1.3, { mark: 'blast', by: 'boss' });
          g.cameraRig?.addTrauma?.(0.5);
          this._puff(h.x, h.z, 2.4, 34);
          this._debris(h.x, h.z, 30);
        }
        if (this._out && this._vy < 0 && h.alt <= 0) {
          h.alt = 0;
          h.pitch = 0;
          h.speed = 0;
          this.game.world?.groundBlow?.(h.x, h.z, { kind: 'slam', power: 0.8, r: 2.0 * this.k, by: 'boss' });
          this.game.cameraRig?.addTrauma?.(0.3);
          this._puff(h.x, h.z, 2.0, 20);
          this._go('dhome');
        }
        break;
      }
      case 'dhome': { // it turns on its tracks and drives home, then faces round
        const H = this.home, d = Math.hypot(H.x - h.x, H.z - h.z);
        const spin = (yaw) => {
          const e = Math.atan2(Math.sin(yaw - h.yaw), Math.cos(yaw - h.yaw)), st = 2.0 * dt;
          if (Math.abs(e) <= st) return (h.yaw += e), true;
          h.yaw += Math.sign(e) * st;
          return false;
        };
        if (d > 0.4) {
          const want = Math.atan2(H.x - h.x, H.z - h.z);
          h.speed = 0;
          if (spin(want) || Math.abs(Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw))) < 0.15) {
            h.speed = Math.min(4, d * 2);
            this._move(dt);
          }
        } else if (((h.speed = 0), spin(Math.round(h.yaw / TAU) * TAU))) (h.yaw = 0), this._go('dunfold'), h.play('drillToRobot');
        break;
      }
      case 'dunfold':
        if (h.mode === 'robot') this._go('stand'), (this.next = 'truck');
        break;
    }
  }

  // ---------------------------------------------------------------- the drill's helpers
  /** Earth thrown up where the drill is under the floor (rate: a share of the full spray). */
  _spit(dt, rate) {
    const h = this.h, A = this.game.fx?.alpha;
    if (!A) return;
    const t = h.P.drill, x = h.alt < -1 ? h.x + Math.sin(h.yaw) * 1.2 : t.x, z = h.alt < -1 ? h.z + Math.cos(h.yaw) * 1.2 : t.z;
    const n = dt * 30 * rate;
    for (let i = 0; i < n; i++) {
      if (this._rnd() > n - i) break;
      const a = this._rnd() * TAU, sp = 1 + 2.5 * this._rnd();
      A.spawn({
        x: x + Math.cos(a) * 0.4, y: 0.1, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * sp, vy: 2 + 3 * this._rnd(), vz: Math.sin(a) * sp,
        life: 0.6 + 0.5 * this._rnd(), size: 0.45, sizeEnd: 0.7, color: DUST, colorEnd: DUST_END, alpha: 0.85, alphaEnd: 0, glyph: ",.'`", drag: 1.5, gravity: 9,
      });
    }
  }

  /** Chunks of floor flung out (one-letter debris). */
  _debris(x, z, n) {
    const A = this.game.fx?.alpha;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const a = this._rnd() * TAU, sp = 3 + 5 * this._rnd();
      A.spawn({
        x, y: 0.3, z, vx: Math.cos(a) * sp, vy: 4 + 6 * this._rnd(), vz: Math.sin(a) * sp,
        life: 0.8 + 0.5 * this._rnd(), size: 0.3, sizeEnd: 0.25, color: [0.4, 0.36, 0.3], colorEnd: [0.15, 0.13, 0.11],
        alpha: 0.9, alphaEnd: 0, glyph: '#%*o', drag: 0.6, gravity: 14,
      });
    }
  }

  // ---------------------------------------------------------------- the helicopter's helpers
  /**
   * Fly toward (x, z) at a height, at most `vmax` m/s, with eased speed: it noses down into the way it is
   * going and banks into a sideways drift. Returns the distance left.
   */
  _hover(x, z, alt, vmax, dt) {
    const h = this.h, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
    const sp = Math.min(vmax, d * 1.2), k = Math.min(1, dt * 2);
    this._vx += ((d > 1e-4 ? (dx / d) * sp : 0) - this._vx) * k;
    this._vz += ((d > 1e-4 ? (dz / d) * sp : 0) - this._vz) * k;
    h.x += this._vx * dt;
    h.z += this._vz * dt;
    h.alt += (alt + 0.25 * Math.sin(this.pt * 1.4) - h.alt) * Math.min(1, dt * 1.5);
    h.speed = 0;
    const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw);
    const fwd = this._vx * sy + this._vz * cy, side = -this._vx * cy + this._vz * sy;
    h.pitch += (Math.max(-0.3, Math.min(0.3, -0.06 * fwd)) - h.pitch) * Math.min(1, dt * 3);
    h.bank += (Math.max(-0.3, Math.min(0.3, 0.06 * side)) - h.bank) * Math.min(1, dt * 3);
    return d;
  }

  /** Turn the heading toward `yaw` at `rate` rad/s (true when there; no wrap: the show counts its turns). */
  _yawTo(yaw, dt, rate) {
    const h = this.h, d = yaw - h.yaw, step = rate * dt;
    if (Math.abs(d) <= step) return (h.yaw = yaw), true;
    h.yaw += Math.sign(d) * step;
    return false;
  }

  /** A rocket from pod i toward a mark on the floor (null: straight out of the pod, onto the floor). */
  _rocket(i, at) {
    const h = this.h;
    if (h.mode !== 'heli') return;
    const m = h.P.pod[i], a = h.P.podAim[i];
    const tx = at ? at.x : m.x + a.x * 8, tz = at ? at.z : m.z + a.z * 8;
    const dist = Math.hypot(tx - m.x, m.y, tz - m.z);
    this.rockets.push({ sx: m.x, sy: m.y, sz: m.z, tx, tz, t: 0, T: dist / 24, smoke: 0 });
    this.game.cameraRig?.addTrauma?.(0.06);
    const F = this.game.fx?.fire;
    for (let n = 0; F && n < 6; n++) {
      F.spawn({
        x: m.x, y: m.y, z: m.z, vx: -a.x * 3 + (this._rnd() - 0.5) * 2, vy: (this._rnd() - 0.5) * 1.5, vz: -a.z * 3 + (this._rnd() - 0.5) * 2,
        life: 0.5 + 0.3 * this._rnd(), size: 0.3, sizeEnd: 0.9, heat: 0.5, heatEnd: 0, kind: 'smoke', drag: 2,
      });
    }
  }

  /** The rockets in flight: a burning head, a smoke trail, a blast where they meet the floor. */
  _rockets(dt) {
    const F = this.game.fx?.fire;
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const u0 = r.t / r.T;
      r.t += dt;
      const u1 = Math.min(1, r.t / r.T);
      if (F) {
        for (let n = 0; n < 4; n++) {
          const u = u0 + ((u1 - u0) * (n + 0.5)) / 4;
          const x = r.sx + (r.tx - r.sx) * u, y = r.sy * (1 - u), z = r.sz + (r.tz - r.sz) * u;
          F.spawn({ x, y, z, vx: 0, vy: 0.2, vz: 0, life: 0.09, size: 0.2, sizeEnd: 0.12, heat: 1.0, heatEnd: 0.4, kind: 'fire', drag: 3 });
          if (n % 2 === 0) {
            F.spawn({
              x, y, z, vx: (this._rnd() - 0.5) * 0.4, vy: 0.3, vz: (this._rnd() - 0.5) * 0.4,
              life: 0.9 + 0.4 * this._rnd(), size: 0.18, sizeEnd: 0.7, heat: 0.4, heatEnd: 0, kind: 'smoke', drag: 1.5,
            });
          }
        }
      }
      if (u1 < 1) continue;
      this.rockets.splice(i, 1);
      this._blast(r.tx, r.tz, 0.7);
    }
  }

  // ---------------------------------------------------------------- the tank's helpers
  /** The marks it shoots at: off to its left of the hero, never at him (the show is a showcase). */
  _target(i) {
    const H = this.home;
    return i === 0 ? { x: H.x - 6.5, z: H.z + 7.5 } : { x: H.x - 3.2, z: H.z + 10 };
  }

  _aimYaw(i) {
    const t = this._target(i), h = this.h;
    return Math.atan2(t.x - h.x, t.z - h.z);
  }

  /** Turn the hull toward a heading on the spot (true when there). */
  _turnTo(yaw, dt) {
    const h = this.h, d = Math.atan2(Math.sin(yaw - h.yaw), Math.cos(yaw - h.yaw));
    const step = 0.9 * dt;
    h.speed = 0;
    if (Math.abs(d) <= step) return (h.yaw = yaw), true;
    h.yaw += Math.sign(d) * step;
    return false;
  }

  /** Swing the turret toward an angle on the hull (true when there). */
  _traverse(a, dt) {
    const h = this.h, d = a - h.turret, step = 1.1 * dt;
    if (Math.abs(d) <= step) return (h.turret = a), true;
    h.turret += Math.sign(d) * step;
    return false;
  }

  /** Fire barrel i at a mark (null: straight down the barrel, 9 m out): the flash, the shell, the boom. */
  _fire(i, at) {
    const h = this.h;
    if (!h.fire(i)) return;
    const m = h.P.stack[i], a = h.P.aim[i];
    let tx, tz;
    if (at) (tx = at.x), (tz = at.z);
    else (tx = m.x + a.x * 9), (tz = m.z + a.z * 9);
    this.shells.push({ x: m.x, y: m.y, z: m.z, sx: m.x, sy: m.y, sz: m.z, tx, tz, t: 0, T: Math.hypot(tx - m.x, tz - m.z) / 55 });
    this.game.cameraRig?.addTrauma?.(0.2);
    const F = this.game.fx?.fire;
    if (!F) return;
    // the muzzle flash: a hot burst down the barrel and out of the brake's two sides, then a smoke ring
    const sx = -a.z, sz = a.x;
    for (let n = 0; n < 14; n++) {
      const f = this._rnd(), side = n % 3 === 0 ? (n % 2 ? 1 : -1) : 0;
      const sp = side ? 4 + 3 * f : 9 + 9 * f;
      F.spawn({
        x: m.x, y: m.y, z: m.z,
        vx: (side ? sx * side : a.x) * sp + (this._rnd() - 0.5), vy: a.y * sp + (this._rnd() - 0.3) * 1.2, vz: (side ? sz * side : a.z) * sp + (this._rnd() - 0.5),
        life: 0.12 + 0.14 * this._rnd(), size: 0.55, sizeEnd: 1.1, heat: 1.0, heatEnd: 0.1, kind: 'fire', drag: 6,
      });
    }
    for (let n = 0; n < 8; n++) {
      F.spawn({
        x: m.x + a.x * 0.4, y: m.y, z: m.z + a.z * 0.4,
        vx: a.x * 2.5 + (this._rnd() - 0.5) * 2, vy: 0.6 + this._rnd(), vz: a.z * 2.5 + (this._rnd() - 0.5) * 2,
        life: 1.0 + 0.5 * this._rnd(), size: 0.4 * this.k, sizeEnd: 1.5 * this.k, heat: 0.5, heatEnd: 0, kind: 'smoke', drag: 2, gravity: 0.4,
      });
    }
  }

  /** The shells in flight: a tracer of heat behind each, and the blast where it meets the floor. */
  _shells(dt) {
    const g = this.game, F = g.fx?.fire;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      const u0 = s.t / s.T;
      s.t += dt;
      const u1 = Math.min(1, s.t / s.T);
      // the tracer: heat along the stretch it covered this frame (a falling arc to the mark)
      if (F) {
        for (let n = 0; n < 6; n++) {
          const u = u0 + ((u1 - u0) * (n + 0.5)) / 6;
          F.spawn({
            x: s.sx + (s.tx - s.sx) * u, y: s.sy * (1 - u * u) + 0.2, z: s.sz + (s.tz - s.sz) * u,
            vx: 0, vy: 0.3, vz: 0, life: 0.14, size: 0.22 * this.k, sizeEnd: 0.1, heat: 0.95, heatEnd: 0.2, kind: 'fire', drag: 3,
          });
        }
      }
      if (u1 < 1) continue;
      this.shells.splice(i, 1);
      this._blast(s.tx, s.tz);
    }
  }

  _blast(x, z, k = 1) {
    const g = this.game, F = g.fx?.fire;
    // the world breaks where it lands (the floor's mark, its char and fire, whatever stands near)
    g.world?.impact?.(x, z, 2.2 * k, 1.3 * k, { fire: true, mark: 'blast', by: 'boss' });
    g.cameraRig?.addTrauma?.(0.4 * k);
    this._puff(x, z, 1.6 * k, Math.round(26 * k));
    if (!F) return;
    for (let n = 0; n < Math.round(30 * k); n++) {
      const a = this._rnd() * TAU, up = this._rnd(), sp = 2 + 5 * this._rnd();
      F.spawn({
        x: x + Math.cos(a) * 0.3, y: 0.2, z: z + Math.sin(a) * 0.3,
        vx: Math.cos(a) * sp * (1 - up * 0.6), vy: 2 + 7 * up, vz: Math.sin(a) * sp * (1 - up * 0.6),
        life: 0.35 + 0.45 * this._rnd(), size: 0.45, sizeEnd: 1.0, heat: 1.0, heatEnd: 0.15, kind: 'fire', drag: 3, gravity: 2,
      });
    }
    for (let n = 0; n < 14; n++) {
      const a = this._rnd() * TAU;
      F.spawn({
        x: x + Math.cos(a) * 0.6, y: 0.6 + this._rnd(), z: z + Math.sin(a) * 0.6,
        vx: Math.cos(a) * 1.2, vy: 1.5 + 1.5 * this._rnd(), vz: Math.sin(a) * 1.2,
        life: 1.4 + 0.8 * this._rnd(), size: 0.6, sizeEnd: 2.0, heat: 0.55, heatEnd: 0, kind: 'smoke', drag: 1.5, gravity: 0.3,
      });
    }
    const A = g.fx?.alpha;
    if (A) {
      for (let n = 0; n < 16; n++) {
        const a = this._rnd() * TAU, sp = 4 + 6 * this._rnd();
        A.spawn({
          x, y: 0.3, z, vx: Math.cos(a) * sp, vy: 3 + 5 * this._rnd(), vz: Math.sin(a) * sp,
          life: 0.8 + 0.5 * this._rnd(), size: 0.3, sizeEnd: 0.25, color: [0.4, 0.36, 0.3], colorEnd: [0.15, 0.13, 0.11],
          alpha: 0.9, alphaEnd: 0, glyph: '#%*o', drag: 0.6, gravity: 14,
        });
      }
    }
  }

  // the racetrack: over the hero, a left turn, back up the far side, a left turn, a straight run home
  _fly(dt) {
    const h = this.h, H = this.home;
    h.speed = Math.min(FLY.cruise, h.speed + 6 * dt);
    const rateFull = -h.speed / FLY.turnR;
    let rate = 0;
    if (this.leg === 'out') {
      if (h.z >= H.z + 15) (this.leg = 'turn1'), (this.turned = 0);
    } else if (this.leg === 'turn1' || this.leg === 'turn2') {
      rate = rateFull;
      this.turned += Math.abs(rate * dt);
      if (this.turned >= Math.PI) {
        h.yaw = Math.round(h.yaw / Math.PI) * Math.PI;
        rate = 0;
        this.leg = this.leg === 'turn1' ? 'back' : 'final';
      }
    } else if (this.leg === 'back') {
      if (h.z <= H.z - 15) (this.leg = 'turn2'), (this.turned = 0);
    } else if (this.leg === 'final') {
      // the dive starts where its braking carries it home
      if (H.z - h.z <= h.speed * 0.55 + 0.3) {
        this._v0 = h.speed;
        this._go('land');
        h.play('jetToRobot');
        return;
      }
    }
    h.yaw += rate * dt;
    // it banks into the turn and climbs out of the takeoff to its cruise, a little swell in the air
    const bank = Math.max(-0.9, Math.min(0.9, rate * 0.32));
    h.bank += (bank - h.bank) * Math.min(1, dt * 5);
    const want = FLY.alt + 0.6 * Math.sin(this.pt * 1.3);
    const climb = (want - h.alt) * 1.2;
    h.alt += climb * dt;
    h.pitch += (Math.max(-0.3, Math.min(0.3, climb * 0.06)) - h.pitch) * Math.min(1, dt * 4);
    this._move(dt);
  }

  _go(p) {
    this.phase = p;
    this.pt = 0;
  }

  _move(dt) {
    const h = this.h;
    h.x += Math.sin(h.yaw) * h.speed * dt;
    h.z += Math.cos(h.yaw) * h.speed * dt;
  }

  // ---------------------------------------------------------------- the beats and the effects
  _beat(name) {
    const g = this.game, h = this.h;
    const k = this.k;
    if (name === 'land') {
      g.world?.groundBlow?.(h.x, h.z, { kind: 'slam', power: 0.7, r: 2.4 * k, by: 'boss' });
      g.cameraRig?.addTrauma?.(0.28 * k);
      this._puff(h.x, h.z, 2.4 * k, 22);
    } else if (name === 'touch') {
      g.world?.groundBlow?.(h.x, h.z, { kind: 'step', power: 0.6, r: 1.6 * k, by: 'boss' });
      g.cameraRig?.addTrauma?.(0.18);
      this._puff(h.x, h.z, 1.8 * k, 18);
    } else if (name === 'lock') {
      g.cameraRig?.addTrauma?.(0.12);
    } else if (name === 'plant') {
      for (const f of h.P.foot) {
        g.world?.groundBlow?.(f.x, f.z, { kind: 'step', power: 0.8, r: 1.2 * k, by: 'boss' });
        this._puff(f.x, f.z, 1.1 * k, 10);
      }
      g.cameraRig?.addTrauma?.(0.3 * k);
    } else if (name === 'leap') {
      g.world?.groundBlow?.(h.x, h.z, { kind: 'blast', power: 0.9, r: 2.6 * k, by: 'boss' });
      g.cameraRig?.addTrauma?.(0.3 * k);
      this._puff(h.x, h.z, 2.2 * k, 28);
    } else if (name === 'ignite') {
      g.cameraRig?.addTrauma?.(0.18);
    } else if (name === 'slam') {
      g.world?.groundBlow?.(h.x, h.z, { kind: 'slam', power: 1.3, r: 3.2 * k, by: 'boss' });
      g.cameraRig?.addTrauma?.(0.55 * k);
      this._puff(h.x, h.z, 3.0 * k, 36);
    }
  }

  _puff(x, z, r, n) {
    const A = this.game.fx?.alpha;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const a = this._rnd() * TAU, rr = r * (0.5 + 0.5 * this._rnd()), sp = 2 + 3 * this._rnd();
      A.spawn({
        x: x + Math.cos(a) * rr, y: 0.15, z: z + Math.sin(a) * rr,
        vx: Math.cos(a) * sp, vy: 0.4 + this._rnd() * 1.4, vz: Math.sin(a) * sp,
        life: 0.7 + this._rnd() * 0.6, size: 0.45, sizeEnd: 0.7, color: DUST, colorEnd: DUST_END,
        alpha: 0.75, alphaEnd: 0, glyph: ",.'`", drag: 3, gravity: 0,
      });
    }
  }

  _fx(dt) {
    const h = this.h, g = this.game;
    const fx = g.fx, sin = Math.sin(h.yaw), cos = Math.cos(h.yaw);
    // dust behind the rear wheels while the truck drives
    const tankTurn = h.mode === 'tank' && Math.abs(h.yaw - (this._lastYaw ?? h.yaw)) > 1e-4;
    this._lastYaw = h.yaw;
    if (fx?.alpha && (Math.abs(h.speed) > 1.5 || tankTurn) && (h.mode === 'truck' || h.mode === 'truckToRobot' || h.mode === 'tank')) {
      const k = (tankTurn ? 0.5 : Math.min(1, Math.abs(h.speed) / 10)) * dt * 40;
      for (const w of h.P.wheel.slice(2)) {
        if (this._rnd() > k) continue;
        fx.alpha.spawn({
          x: w.x + (this._rnd() - 0.5) * 0.4, y: 0.1, z: w.z + (this._rnd() - 0.5) * 0.4,
          vx: -sin * 1.5 + (this._rnd() - 0.5), vy: 0.3 + this._rnd() * 0.9, vz: -cos * 1.5 + (this._rnd() - 0.5),
          life: 0.6 + this._rnd() * 0.5, size: 0.4, sizeEnd: 0.65, color: DUST, colorEnd: DUST_END,
          alpha: 0.55, alphaEnd: 0, glyph: ",.'", drag: 2.5, gravity: 0,
        });
      }
    }
    // the rotor's downwash: dust thrown out along the floor under it while it is low
    const ra = h._rotorW / 16;
    if (fx?.alpha && ra > 0.3 && h.alt < 7) {
      const k = ra * (1 - h.alt / 7) * dt * 50;
      for (let n = 0; n < 3; n++) {
        if (this._rnd() > k) continue;
        const a = this._rnd() * TAU, r0 = 0.8 + this._rnd() * 1.2, sp = 4 + 3 * this._rnd();
        fx.alpha.spawn({
          x: h.x + Math.cos(a) * r0, y: 0.1, z: h.z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 0.2 + this._rnd() * 0.5, vz: Math.sin(a) * sp,
          life: 0.5 + this._rnd() * 0.5, size: 0.4, sizeEnd: 0.7, color: DUST, colorEnd: DUST_END, alpha: 0.5, alphaEnd: 0, glyph: ",.'", drag: 3, gravity: 0,
        });
      }
    }
    const F = fx?.fire;
    if (!F) return;
    // the stacks smoke while the truck's engine runs (harder as it pulls away)
    if (h.mode === 'truck' || h.mode === 'toTruck') {
      const k = dt * (4 + Math.min(10, h.speed) * 1.2);
      for (const s of h.P.stack) {
        if (this._rnd() > k) continue;
        F.spawn({
          x: s.x, y: s.y + 0.1, z: s.z, vx: -sin * h.speed * 0.3 + (this._rnd() - 0.5) * 0.4, vy: 1.6 + this._rnd(), vz: -cos * h.speed * 0.3 + (this._rnd() - 0.5) * 0.4,
          life: 1.1, size: 0.35 * this.k, sizeEnd: 1.3 * this.k, heat: 0.55, heatEnd: 0, kind: 'smoke', drag: 1.2, gravity: 0.6,
        });
      }
    }
    // the afterburners: a stream of heat out of each nozzle, white-hot at the root
    const burn = h.burn;
    if (burn > 0.05) {
      const n = 1;
      for (const p of h.P.burner) {
        for (let i = 0; i < n; i++) {
          F.spawn({
            x: p.x + (this._rnd() - 0.5) * 0.15, y: p.y + (this._rnd() - 0.5) * 0.15, z: p.z + (this._rnd() - 0.5) * 0.15,
            vx: -sin * (6 + 4 * this._rnd()), vy: (this._rnd() - 0.5) * 0.6, vz: -cos * (6 + 4 * this._rnd()),
            life: 0.16 + 0.1 * this._rnd(), size: 0.3 * this.k, sizeEnd: 0.7 * this.k, heat: 0.75 * burn, heatEnd: 0.05, kind: 'fire', drag: 2,
          });
        }
      }
    }
  }
}
