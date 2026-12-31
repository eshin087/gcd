// The green (ADR-shot-cut): what the hero keeps of every shot he answers. It burns on his sword (player/
// swordMystic.js reads `k` and `flare` each frame: the flame that is always there, grown), it only ever
// grows, and it goes out one of two ways: into the boss, all of it, with the next light or heavy that lands on
// him (shotCut.js `_release`), or for nothing when he is hurt.
import { clamp01 } from './ink.js';

export class Power {
  constructor(sc) {
    this.sc = sc;
    this.T = sc.T.power;
    this.n = 0; // shots answered since it was last let go
    this.level = 0; // 0..5
    this.k = 0; // 0..1 how big the flame is drawn
    this.flare = 0; // 1 the moment it grows, gone in ~0.3 s
    this.was = 0; // what the last release held (the Lab)
  }

  levelOf(n) {
    let l = 0;
    for (const a of this.T.at) if (n >= a) l++;
    return l;
  }

  /** `n` more of it. True when it reached a new level. */
  add(n = 1) {
    this.n = Math.min(this.T.cap, this.n + n);
    const l = this.levelOf(this.n), up = l > this.level;
    this.level = l;
    this.flare = up ? 1 : Math.max(this.flare, 0.6);
    return up;
  }

  /** All of it, taken: how much there was. */
  take() {
    const n = this.n;
    this.was = n;
    this.n = this.level = 0;
    return n;
  }

  clear() {
    this.n = this.level = 0;
    this.k = this.flare = 0;
  }


  update(dt) {
    // (up quickly, a size over what it settles to: it leaps as it is fed; out at once)
    const to = this.level ? 0.16 + 0.84 * (this.level / this.T.at.length) : 0;
    this.k += (to - this.k) * (1 - Math.exp(-(to > this.k ? 16 : 11) * dt));
    this.flare = clamp01(this.flare - dt / 0.34);
    if (!this.level && this.k < 0.01) this.k = 0;
  }
}
