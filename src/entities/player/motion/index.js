// ADR-wild-forks. Temporary hero presentation, after simulation and inside
// duel contact. No pose, deformed surface or FX edit carries over to hit tests.
import { quickActive } from '../combos.js';
import { refined } from '../refine.js';
import { HeroPose } from './pose.js';
import { BladeEffects } from './bladeEffects.js';
import { BladeTrail } from './trail.js';
import { cloakOption } from './cloak.js';
import { LEVEL } from './level.js';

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

  // `?cleanJoin=a`: the fitted figure stays through a crossing of two blades,
  // which is found on it and turned into it (duelContact.js, Graph.show).
  // Handing it back drew the clip the hits are read from for ten frames.
  get crosses() {
    // (the cloak as cloth hangs on this figure alone, so it keeps it through a crossing too)
    if ((refined('cleanJoin') === '0' && !cloakOption()) || !this.accepts(this.game.player.rig)) return false;
    return !(this.pose?.sprinting && !this.pose.bridged); // (that one is drawn as it is simulated)
  }

  /**
   * `?thrust=a|b`: 'thrust' or 'cut' while a level take is on the drawn hero (level.js), else ''. A blade that meets his
   * (combat/duelContact.js) turns a level blow aside; it does not lift it.
   */
  get level() {
    const { take, status } = this.action;
    if (refined('thrust') === '0' || !LEVEL[take] || (status !== 'strike' && status !== 'settle') || !this.crosses) return '';
    return LEVEL[take].blow || '';
  }

  /** Is he drawn anywhere else than he is simulated: in a cut, on his way out of one, an arm on a way of its own (way.js)? */
  get apart() {
    const h = this.pose;
    return !!h && !!(h.performance.last || h.handover.way || h.handover.going);
  }

  /** How far his sword has come on its way onto a blow he parries (0..1). */
  get arrived() {
    return this.pose?.performance.tail?.way?.share ?? 1;
  }

  // The joints that will be drawn, without skin, while a crossing is solved.
  stage(arriving) {
    if (!this.crosses) return false;
    const { player: p } = this.game;
    if (this.pose?.rig !== p.rig) this.pose = new HeroPose(this.game);
    p.rig.root.updateMatrixWorld(true);
    let staged = false;
    try {
      this.pose.apply(p, this.intermediate, true, true, true);
      staged = this.crosses && this.pose.stage(arriving);
    } finally {
      if (!staged) this.pose.restore();
    }
    return staged;
  }

  unstage() {
    this.pose.restore();
  }

  // Catch up the motion filters on long frames. Skip the expensive final
  // skin, fingers and effects until there is a frame to display.
  advance() {
    const { player: p, duelContact } = this.game;
    if (
      this.handingBack ||
      (duelContact?.active && !this.crosses) ||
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
    const crossing = duelContact?.active && duelContact.kind !== 'strike';
    const accepted = this.accepts(r);
    const carry = accepted && p.anim.tripoClip?.sw?.carry;
    const contact = crossing && !this.crosses;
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
    this.pose.graph.contact = crossing ? duelContact : null;
    this.catchUp();
    this.pose.apply(p, this.meta, true, true);
    const posed = this.meta.applied && !this.pose.sprinting;
    if (posed) this.pose.grip.show(p, true);
    if (!this.deferBlade) this.projectBlade();
    if (!posed) return;
    if (this.game.shotCut?.stands) {
      // (stopped with his blade in the boss, or on what he threw: nothing of the swing is left hanging in the air)
      this.trail.reset();
      return;
    }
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
