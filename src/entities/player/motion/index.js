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
    this.deferBlade = false;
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

  reset(keepFlame = false) {
    this.pose?.reset();
    this.effects.reset(keepFlame);
    this.trail.reset();
    this.handingBack = false;
    this.releasedAt = NaN;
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
    const accepted = this.accepts(r);
    const carry = accepted && p.anim.tripoClip?.sw?.carry;
    if (contact || !accepted) {
      if (this.pose) this.reset(!!carry);
      this.handingBack = !!contact;
      if (carry) this.followContact(p);
      return;
    }
    if (this.handingBack) this.releasedAt = p.anim.time;
    this.handingBack = false;
    if (this.releasedAt === p.anim.time) {
      if (carry) this.followContact(p);
      return;
    }
    if (this.pose?.rig !== r) this.pose = new HeroPose(this.game);
    r.root.updateMatrixWorld(true);
    this.pending = true;
    this.effects.read(p);
    this.pose.apply(p, this.meta, true, true);
    const posed = this.meta.applied && !this.pose.sprinting;
    if (posed) this.pose.grip.show(p, true);
    if (!this.deferBlade) this.projectBlade();
    if (!posed) return;
    this.trail.sample(p, this.action);
    this.trail.paint(p);
  }

  // Duel contact owns the pose through the clash and its release frame.
  // Follow that blade without running a second grip or impact pass.
  followContact(p) {
    this.flameOnly = true;
    this.effects.read(p);
    if (!this.deferBlade) this.projectBlade();
  }

  // The carried sword moves on the native sprint path, even though it
  // needs neither an attack trail nor a second finger solve. A camera
  // override also changes the flame grid and the actor's camera lean.
  projectBlade() {
    if (this.flameOnly) return this.effects.show(this.game, this.game.player, true);
    if (!this.pending) return;
    if (this.pose.sprinting) {
      if (!this.pose.carry?.active && !this.deferBlade) return;
    } else if (!this.meta.applied) return;
    this.effects.show(this.game, this.game.player);
  }

  restore() {
    if (this.flameOnly) {
      this.flameOnly = false;
      this.effects.restore();
      return;
    }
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
