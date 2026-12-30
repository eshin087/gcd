// ADR-duel-contact. Keep the contact on the *drawn* edges (the hit volumes are longer).
// Only the particle origin and upper-body presentation use this result.
// The hit, damage, audio, timers and event coordinates resolve as usual.
import * as THREE from 'three';
import { contactOn } from './contact.js';
import { ContactPose } from './contactPose.js';
import { impactK } from './impact.js';
import { DEFENSE } from './rules.js';
import { refined } from '../entities/player/refine.js';

const { smoothstep } = THREE.MathUtils;
const copy = v => v && { x: v.x, y: v.y, z: v.z };

// The FX parameters can be scratch vectors reused later in this step.
// A second impact should not erase the first burst.
export function crossingFx(game, attacker, kind, x, y, z, options, draw) {
  const view = game.duelContact;
  if (!view?.accepts(attacker)) return draw(x, y, z, options);
  if (view.pending) view.flush(false);
  const o = options && { ...options, e1: copy(options.e1), e2: copy(options.e2), spray: copy(options.spray) };
  view.pending = { kind, x, y, z, o, draw };
}

export class DuelContact {
  static for(game) {
    // The other actors have their own limb, projectile and terrain contacts.
    return game.dragon?.T?.weapon === 'sword' ? new DuelContact(game) : null;
  }

  constructor(game) {
    this.game = game;
    this.pose = new ContactPose();
    this.high = false;
    this.active = false;
    this.lift = 0;
    this.pending = null;
    this.axis = new THREE.Vector3();
    this.facing = new THREE.Matrix4();
    this.up = new THREE.Vector3(0, 1, 0);
    this.heroEdge = new THREE.Vector3();
    this.foeEdge = new THREE.Vector3();
  }

  accepts(d) {
    const g = this.game;
    return d === g.dragon && d?._tipOk && d.T?.weapon === 'sword' && contactOn() &&
      (typeof d._part !== 'string' || d._part === 'sword') &&
      g.state === 'boss' && g.player.alive && d.hp > 0 && d.rig.sword.visible &&
      g.player.rig.sword.visible && d.kit.blade.tip > d.kit.blade.guard;
  }

  // A brief response through the chest on grounded hits. The feet,
  // root and head animation remain under the actor's existing controller.
  hit(target, x, z, heavy) {
    const g = this.game;
    if (this.pending || !this.accepts(g.dragon) || target.position.y > 0.12) return;
    const hero = target === g.player;
    const strength = hero ? impactK('react') : impactK('react', 'duelist');
    if (!(strength > 0) || !Number.isFinite(x + z) || x * x + z * z < 1e-6) return;
    this.start(hero ? 'hurt' : 'strike');
    this.axis.set(x, 0, z).normalize();
    this.strength = strength * (heavy ? 0.122 : 0.077);
  }

  start(kind) {
    this.kind = kind;
    this.high = kind === 'parry' && this.lift > 0.7;
    this.lift = 0;
    this.active = this.fresh = true;
    this.age = 0;
    this.weight = 0;
    this.release = -1;
  }

  flush(aligned) {
    const { kind, x, y, z, o, draw } = this.pending;
    this.pending = null;
    if (!aligned) return draw(x, y, z, o);
    const { point, hero, foe } = this.pose;
    if (o) {
      this.heroEdge.subVectors(hero.end, hero.start);
      this.foeEdge.subVectors(foe.end, foe.start);
      o.e1 = kind === 'ward' ? this.foeEdge : this.heroEdge;
      o.e2 = kind === 'ward' ? this.heroEdge : this.foeEdge;
    }
    draw(point.x, point.y, point.z, o);
  }

  approach(g, p, d, staged = false) {
    const previous = this.active ? this.lift : 0;
    this.lift = 0;
    this.active = false;
    // During a guard, keep an approaching silhouette outside the
    // sleeves. No crossing or spark before the game awards one.
    if (d.mode !== 'act' || !(p.state === 'block' || (p.state === 'idle' && p.time - p.rmb.parryT <= DEFENSE.parryWindow)) ||
      p.position.distanceToSquared(d.position) > 9 || !this.accepts(d)) return;
    if (staged) this.approaching(g, p, d, previous);
    else this.stage(false, () => this.approaching(g, p, d, previous));
  }

  approaching(g, p, d, previous) {
    const { hero, foe } = this.pose;
    hero.level = '';
    this.pose.read(p, d);
    // An incoming thrust on a raised guard can otherwise turn
    // overhead in one frame. Ease up over the last few frames of
    // the wind-up, only for a real close approach along the centre.
    const act = d.brain.act;
    // (`?heroStance=`: along the way he faces: a guard with his shoulder at the foe has its chest turned from him)
    const ahead = refined('heroStance') !== 'a' ? hero.inverse : this.facing.copy(p.rig.root.matrixWorld).invert();
    const dir = foe.to.subVectors(foe.end, foe.start).transformDirection(ahead);
    if (act && !foe.pair && dir.z < -0.94 && p.time - p.rmb.parryT <= DEFENSE.parryWindow) {
      for (const beat of act.beats) {
        if (beat.done || beat.feint || !beat.def?.zone || beat.def.cast || beat.def.projectile) continue;
        this.lift = 1 - smoothstep(beat.impact - act.t, 0.023, 0.126);
        break;
      }
    }
    const delta = g.timeScale === 0 || g.debugTimeScale === 0 ? 0 : g.realDt * 15;
    this.lift = THREE.MathUtils.clamp(this.lift, previous - delta, previous + delta);
    if (this.lift > 0) {
      this.pose.prepare(this.lift);
      this.active = true;
    }
    for (let i = 0; i < 4; i++) {
      const moved = hero.clear(foe);
      if (!foe.clear(hero) && !moved) break;
      this.active = true;
    }
    this.kind = 'approach';
    this.weight = 1;
  }

  // `?cleanJoin=a` (player/refine.js): the blades cross on the figure that will be drawn. Before, a crossing was solved on
  // the simulated pose and shown on it, and a cut the boss warded or traded turned back into the old clip for its length.
  // `arriving` (a parry): his sword may still be on its way there for two or three frames of the freeze. That contact is
  // found on the pose he arrives at, and what it turns comes on with him.
  stage(arriving, solve) {
    const view = this.game.heroMotion;
    const staged = view?.stage?.(arriving) === true;
    try {
      return solve();
    } finally {
      if (staged) view.unstage();
    }
  }

  // Run after both actors and before the particle and light pools advance.
  step() {
    const g = this.game, p = g.player, d = g.dragon;
    this.recovering = false;
    if (!this.pending && (!this.active || this.kind === 'approach')) return this.approach(g, p, d);
    if (!this.accepts(d)) {
      if (this.pending) this.flush(false);
      this.active = false;
      return;
    }
    if (this.pending) this.start(this.pending.kind);
    const paused = g.timeScale === 0 || g.debugTimeScale === 0;
    const dt = this.fresh || paused ? 0 : g.realDt;
    this.fresh = false;
    this.age += dt;
    this.stage(this.kind === 'parry', () => this.crossing(g, p, d, dt));
  }

  crossing(g, p, d, dt) {
    const pose = this.pose;
    if (this.kind === 'hurt' || this.kind === 'strike') {
      if (this.age >= 0.146) { this.active = false; return; }
      pose.read(p, d);
      const h = this.kind === 'hurt' ? pose.hero : pose.foe;
      const axis = h.to.copy(this.axis).transformDirection(h.inverse);
      axis.crossVectors(this.up, axis).normalize();
      h.lean.setFromAxisAngle(axis, this.strength);
      this.weight = smoothstep(this.age, 0, 0.03) * (1 - smoothstep(this.age, 0.03, 0.146));
      return;
    }

    pose.hero.level = g.heroMotion?.level || ''; // (`?thrust=a`: turned aside, not up)
    const first = this.release < 0;
    if (p.state === 'flurry' && this.high && !this.pending) {
      // The answer owns the hero immediately. Give the opponent a
      // brief return from the high guard as the answer passes.
      if (this.release < 0) this.release = this.age - dt;
      pose.hero.lean.identity();
      pose.hero.lift.identity();
    } else if (p.state === 'flurry' || p.state === 'roll' || p.state === 'lock' || p.state === 'dead') {
      if (this.pending) this.flush(false);
      this.active = false;
      return;
    }
    if (this.release < 0 && this.age > 0 && (g.hitstopTimer <= 0 || this.age > 0.115)) this.release = this.age - dt;
    if (this.release >= 0) {
      // Carry the last correction out on the live animation. Chasing
      // separating actors after the pause would pull their arms back.
      this.weight = 1 - smoothstep(this.age - this.release, 0, 0.083);
      if (this.weight <= 0) {
        this.active = false;
        return this.approach(g, p, d, true);
      }
      pose.read(p, d, false);
      if (p.state === 'flurry') {
        pose.hero.hold();
        pose.foe.hold();
      } else {
        pose.recover(this.weight, first);
        this.recovering = true;
      }
    } else {
      const gap = pose.solve(p, d, !!this.pending, this.kind, this.high);
      this.active = gap <= 0.065;
      this.weight = this.active ? (this.kind === 'parry' ? (g.heroMotion?.arrived ?? 1) : 1) : 0;
    }
    if (this.pending) this.flush(this.active);
  }

  /** How much of the correction is drawn now. */
  get share() {
    return this.recovering ? 1 : this.weight;
  }

  render(pipeline) {
    try {
      this.pose.apply(this.share, this.game.heroMotion?.crosses === true);
      pipeline.render();
    } finally {
      this.pose.restore();
    }
  }
}
