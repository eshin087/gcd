import { Hauler } from '../entities/enemies/hauler/hauler.js';
import { CONFIG } from '../core/config.js';

// The Hauler showcase (a PROTOTYPE, ADR-hauler-proto; `?hauler` on any level, e.g. `?level=ash&hauler`):
// the robot that folds into a truck, at true scale in front of the hero. The level's boss is put to
// sleep out of sight and never wakes. It loops on its own:
//   stand (3 s) -> fold into the truck -> drive a loop round the arena -> come back at the hero, brake and
//   unfold while still sliding -> stand ... ; `?hauler=hold`: it only moves on the T key (fold / unfold,
//   in place). The Lab and the console reach it as `__game.hauler` (`.show`, `.h` the Hauler).
//
// Dev only: nothing here is built without the URL switch, so no level, test or budget sees it.

const DUST = [0.32, 0.29, 0.25], DUST_END = [0.12, 0.11, 0.1];
const TAU = Math.PI * 2;

export function haulerFromSearch(search) {
  try {
    const q = new URLSearchParams(search ?? '');
    if (!q.has('hauler')) return null;
    return { hold: q.get('hauler') === 'hold' };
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
    // (off-centre to the right: its loop to the left then stays inside a 14 m courtyard)
    this.home = { x: (sleep.x ?? 0) + 3.5, z: (sleep.z ?? -3) - 1 };
    CONFIG.world.bossTriggerZ = -1e9;
    CONFIG.world.wakeRadius = 0;
    this.h = new Hauler(game);
    this.h.show(this.home.x, this.home.z, 0);
    this.h.onBeat = (n) => this._beat(n);
    this.phase = 'stand';
    this.pt = 0;
    this.turned = 0;
    this._s = 0x2f6a9e1d;
    this._onKey = (e) => {
      if (e.code !== 'KeyT' || e.repeat) return;
      if (this.h.mode === 'robot') this.h.fold();
      else if (this.h.mode === 'truck') this.h.unfold();
    };
    if (this.hold) window.addEventListener('keydown', this._onKey);
    this._placeHero();
  }

  _rnd() {
    this._s = (Math.imul(this._s, 1664525) + 1013904223) >>> 0;
    return this._s / 4294967296;
  }

  _placeHero() {
    const p = this.game.player;
    try {
      p?.debug?.teleport?.(this.home.x + 1.5, this.home.z + 13);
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
    if (h.speed > 2 && (h.mode === 'truck' || h.mode === 'toRobot')) this._dust(dt);
  }

  // the loop (see the header)
  _direct(dt) {
    const h = this.h;
    this.pt += dt;
    const V = 9, RAD = 5.5;
    switch (this.phase) {
      case 'stand':
        h.speed = 0;
        if (this.pt > 3) this._go('fold'), h.fold();
        break;
      case 'fold':
        if (h.mode === 'truck') this._go('rev');
        break;
      case 'rev': // the engine catches; a beat, then it goes
        if (this.pt > 0.45) this._go('drive'), (this.turned = 0);
        break;
      case 'drive': {
        // accelerate into a full loop to the left, then straighten at the hero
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
        h.speed = V;
        this._move(dt);
        if (this.pt > 0.35) this._go('unfold'), h.unfold();
        break;
      case 'unfold':
        // it brakes through the rear-up and slides to a stop on its feet
        h.speed = Math.max(0, h.speed - 8.5 * dt);
        this._move(dt);
        if (h.mode === 'robot') this._go('back');
        break;
      case 'back':
        // (walk it home unseen: snap back to the start once it has stood a while)
        h.speed = 0;
        if (this.pt > 3) {
          h.x = this.home.x;
          h.z = this.home.z;
          h.yaw = 0;
          this._go('stand');
          this.pt = 3; // fold again at once
        }
        break;
    }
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

  // the beats: the landing on the wheels, the feet planting, the lamps
  _beat(name) {
    const g = this.game, h = this.h;
    if (name === 'land') {
      g.world?.groundBlow?.(h.x, h.z, { kind: 'slam', power: 0.8, r: 3.2, by: 'boss' });
      g.cameraRig?.addTrauma?.(0.32);
      this._puff(h.x, h.z, 3.2, 26);
    } else if (name === 'plant') {
      for (const f of h.P.foot) {
        g.world?.groundBlow?.(f.x, f.z, { kind: 'step', power: 0.9, r: 1.6, by: 'boss' });
        this._puff(f.x, f.z, 1.4, 12);
      }
      g.cameraRig?.addTrauma?.(0.38);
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

  // dust kicked up behind the rear wheels while it drives
  _dust(dt) {
    const A = this.game.fx?.alpha, h = this.h;
    if (!A) return;
    const k = Math.min(1, h.speed / 10) * dt * 40;
    for (const w of h.P.wheel.slice(2)) {
      if (this._rnd() > k) continue;
      A.spawn({
        x: w.x + (this._rnd() - 0.5) * 0.4, y: 0.1, z: w.z + (this._rnd() - 0.5) * 0.4,
        vx: -Math.sin(h.yaw) * 1.5 + (this._rnd() - 0.5), vy: 0.3 + this._rnd() * 0.9, vz: -Math.cos(h.yaw) * 1.5 + (this._rnd() - 0.5),
        life: 0.6 + this._rnd() * 0.5, size: 0.4, sizeEnd: 0.65, color: DUST, colorEnd: DUST_END,
        alpha: 0.55, alphaEnd: 0, glyph: ",.'", drag: 2.5, gravity: 0,
      });
    }
  }
}
