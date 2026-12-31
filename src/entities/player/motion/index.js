// ADR-wild-forks. Temporary hero presentation, after simulation and inside
// duel contact. No pose, deformed surface or FX edit carries over to hit tests.
import { quickActive } from '../combos.js';
import { HeroPose } from './pose.js';
import { BladeEffects } from './bladeEffects.js';
import { BladeTrail } from './trail.js';

export class HeroMotion {
  constructor(game) {
    this.game = game;
    this.action = game.heroAction = {};
    this.meta = {};
    this.intermediate = {};
    this.effects = new BladeEffects();
    // Three allocates UUIDs for the geometry, material and mesh. Keep
    // those draws off the replay stream (as in parrySparks).
    const random = Math.random;
    let id = 0x35e73c9d;
    try {
      Math.random = () => ((id = (Math.imul(id, 1664525) + 1013904223) >>> 0) / 4294967296);
      this.trail = new BladeTrail(game.player);
    } finally {
      Math.random = random;
    }
    this.reset();
  }

  reset() {
    this.pose?.reset();
    this.effects.reset();
    this.trail.reset();
    this.handingBack = false;
    this.releasedAt = NaN;
    this.ahead = 0;
    this.arriving = false;
  }

  // A swing hurried to a shot (combat/shotcut) runs its clock ahead of the
  // game's, `s` seconds of it since the last picture. Pose it as after that
  // much longer a frame, so that its lead-in is over when its blade arrives.
  hurry(s) {
    this.ahead = Math.min(0.06, this.ahead + s);
  }

  // Is he still being eased from the last pose into this action?
  get entering() {
    return !!this.pose?.performance.cross;
  }

  // The blade of a hurried swing meets its shot on this very frame. Show it
  // there, with no joint held to its usual speed on the way.
  arrive() {
    this.arriving = true;
  }

  catchUp() {
    if (this.ahead > 0) this.pose.elapsed -= this.ahead;
    this.ahead = 0;
    this.pose.performance.arriving = this.arriving;
    this.arriving = false;
  }

  accepts(r) {
    return quickActive() && r?.offHand?.gripReach && r.sword?.userData.swordGlove;
  }

  // Catch up the motion filters on long frames. Skip the expensive final
  // skin, fingers and effects until there is a frame to display.
  advance() {
    const { player: p, duelContact } = this.game;
    if (
      this.handingBack ||
      duelContact?.active ||
      !this.accepts(p.rig) ||
      this.releasedAt === p.anim.time ||
      this.pose?.elapsed === p.anim.time
    )
      return;
    if (this.pose?.rig !== p.rig) this.pose = new HeroPose(this.game);
    try {
      p.rig.root.updateMatrixWorld(true);
      this.catchUp();
      this.pose.apply(p, this.intermediate, true, true, true);
    } finally {
      this.pose.restore();
    }
  }

  present() {
    const { player: p, duelContact } = this.game;
    const r = p.rig;
    this.meta.applied = false;
    // A player strike only poses the defender. Keep the player's motion
    // throughout its hit pause. Yield all other crossings to duel contact.
    const contact = duelContact?.active && duelContact.kind !== 'strike';
    if (contact || !this.accepts(r)) {
      if (this.pose) this.reset();
      this.handingBack = !!contact;
      return;
    }
    if (this.handingBack) this.releasedAt = p.anim.time;
    this.handingBack = false;
    if (this.releasedAt === p.anim.time) return;
    if (this.pose?.rig !== r) this.pose = new HeroPose(this.game);
    r.root.updateMatrixWorld(true);
    this.pending = true;
    this.effects.read(p);
    this.catchUp();
    this.pose.apply(p, this.meta, true, true);
    if (!this.meta.applied || this.pose.sprinting) return;
    this.pose.grip.show(p, true);
    this.effects.show(this.game, p);
    if (this.game.shotCut?.stands) {
      // (stopped with his blade in the boss, or on what he threw: nothing of the swing is left hanging in the air)
      this.trail.reset();
      return;
    }
    this.trail.sample(p, this.action);
    this.trail.paint(p);
  }

  restore() {
    if (!this.pending) return;
    this.pending = false;
    try {
      this.trail.restore();
    } finally {
      try {
        this.effects.restore();
      } finally {
        this.pose.restore();
      }
    }
  }
}
