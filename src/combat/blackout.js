import { TELL, TELL_STYLE } from './rules.js';

// THE BLACKOUT (?black=0|a|b|c|d|e; default d, the owner's pick 2026-12-02 (b before, their pick of 2026-11-27);
// 0 = the violet charge before; ADR-271, ADR-black-blow-d). The owner's Phantom Blade
// Zero reference (2026-11-27): while a boss charges a BLACK blow the whole picture drains toward dark
// grey and dims, the boss stays lit and readable, a white glint sits on the striking part, and colour
// snaps back on the strike. The owner's one exception to "no background colour change": black blows
// only, never red, blue or normal ones.
//   0  before: the eclipse with violet strokes on the striking part, the body darkened violet, the flare
//      dyed violet, the screen's edges dimming (ui/tells.js).
//   a  the film: the dark drops in over the last 0.3 s before the cue, holds through it, snaps back on
//      the strike.
//   b  as a, but the dark builds through the whole charge (~1.5 s). The default from 2026-11-27 to 2026-12-02.
//   c  as a, but darker.
//   d  THE DEFAULT, the cut (ADR-black-blow-d, the owner's pick 2026-12-02): nothing through the charge; the dark drops in AT ONCE on
//      the cue (no ramp), holds through the strike, colour fades back over 0.3 s (eased) instead of
//      snapping. A blow that comes while it fades keeps the dark it has (no lightening, no re-flash).
//   e  as d, but the dark drops in at once when the charge BEGINS and holds through all of it.
//   d and e share a flash budget (photosensitivity): at most 3 drops from light a second; one past it
//   eases in over 0.2 s instead of cutting (TELL_STYLE.black.out.budget).
// In a - e the violet goes (TELL_STYLE.black.pale): the flare undyed (a white-hot streak), the
// charge a white point with pale motes drawn in, no darkened body, no dark screen edges.
//
// Driven by the events that already carry the charge: `combat:charge` (its start and length), every
// frame of it a `beat()` from what draws it (DuelFx.charge: every duelist and the wyrm; the fox's Howl,
// thousandFox/beam.js), then the black `combat:flash` (the cue: it holds `hold` s, then the strike). A
// charge whose beats stop (stagger, posture break, parry recoil, a Lab interrupt replacing the attack,
// death) lets go over `drop` s; a reset, a retry or a change of state clears it at once (ui/tells.js).
// Game time: slow-mo and the Lab's time scale stretch it with the blow; a pause freezes it. Colour
// comes back on real time (a hit-stop on the strike must not hold the picture half dark).
// The grade itself is the final pass's uBlack / uBlackK (render/pipeline.js): the boss's pixels (and
// `hero` of the hero's) are read off the scene's ASCII flag and kept; bright letters keep their light.
// No allocation per frame; never throws.

const OPTS = ['0', 'a', 'b', 'c', 'd', 'e'];
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
export const BLACK_DEFAULT = 'd'; // the owner's pick (2026-12-02, on film): the dark cuts in on the cue, fades back over 0.3 s
/** The switch (the Lab cycles it; read every frame). */
export const BLACK = { opts: OPTS, mode: OPTS.includes(q('black')) ? q('black') : BLACK_DEFAULT };
export const getBlack = () => BLACK.mode;
export const setBlack = (m) => (BLACK.mode = OPTS.includes(m) ? m : BLACK_DEFAULT);
/** Is the blackout on (a - e)? */
export const blackOn = () => BLACK.mode !== '0';
/** d, e: where the dark cuts in ('cue' / 'charge'); null for the ramps (a - c). */
const cutAt = () => TELL_STYLE.black.out[BLACK.mode]?.at ?? null;
/** The flare's colours for a tell: TELL_STYLE[tell].flare, the black one undyed in the blackout. */
export const flareStyle = (tell) => (tell === TELL.BLACK && blackOn() ? TELL_STYLE.black.pale.flare : TELL_STYLE[tell]?.flare ?? TELL_STYLE.red.flare);
/** How much a black blow darkens the boss's body (TELL_STYLE.black.warn): 1 today, 0 in the blackout. */
export const blackBody = () => (blackOn() ? 0 : 1);

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (t) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};
const BEAT_GAP = 0.15; // s of game time without a beat before a charge counts as cancelled

export class Blackout {
  constructor(game) {
    this.game = game;
    this.phase = 0; // 0 none, 1 charging, 2 cued (holding to the strike), 3 letting go
    this.t0 = 0; // game time the charge began
    this.dur = 1.5; // ... its length to the cue
    this.beatAt = -1; // game time of the last beat
    this.cueAt = 0; // game time of the cue
    this.k = 0; // the grade now 0..1
    this.k0 = 0; // ... as it was when it began to let go
    this.goAt = 0; // real time it began to let go, and over how long
    this.goDur = 0.1;
    this.mode = BLACK.mode; // the variant that drew the last frame
    // d, e (the cut): the drop in, on real time: began at `inAt` from `inK0` over `inDur` s (0: at once)
    this.inAt = 0;
    this.inK0 = 0;
    this.inDur = 0;
    this.drops = [-1e9, -1e9, -1e9, -1e9, -1e9, -1e9, -1e9, -1e9]; // real times of the last drops from light (the budget)
    this.dropI = 0;
    this.stats = { drops: 0, eased: 0 };
    const ev = game?.events;
    ev?.on('combat:charge', (d) => this.start(d?.dur));
    ev?.on('combat:flash', (d) => {
      if (d && d.tell === TELL.BLACK && !d.hazard) this.cue();
    });
  }

  get now() {
    return fin(this.game?.time);
  }

  /** Real time: colour comes back on it, so a hit-stop on the strike does not hold the dark. */
  get realNow() {
    return fin(this.game?.realTime, this.now);
  }

  /** A black blow begins to charge, `dur` s to its cue. */
  start(dur) {
    if (!blackOn()) return;
    if (this.phase !== 1 && this.phase !== 2 && cutAt() === 'charge') this._drop();
    this.phase = 1;
    this.t0 = this.now;
    this.dur = Math.max(0.2, fin(dur, 1.5));
    this.beatAt = this.t0;
  }

  /** Every frame of a charge, from what draws it: the charge is still on. */
  beat() {
    if (!blackOn()) return;
    if (this.phase !== 1) this.start(1.5);
    this.beatAt = this.now;
  }

  /** The black cue: the dark holds to the strike (a cue with no charge before it drops in at once). */
  cue() {
    if (!blackOn()) return;
    const at = cutAt();
    if (at === 'cue' ? this.phase !== 2 : at === 'charge' && this.phase !== 1 && this.phase !== 2) this._drop();
    if (this.phase !== 1 && this.phase !== 2) {
      this.t0 = this.now;
      this.dur = 0.01;
    }
    this.phase = 2;
    this.cueAt = this.now;
  }

  /** d, e: the dark drops in at once (from where it is: a fade in progress keeps its dark), unless the
   *  flash budget is spent, then it eases in. */
  _drop() {
    const B = TELL_STYLE.black.out.budget, t = this.realNow;
    this.inAt = t;
    this.inK0 = this.k;
    this.inDur = 0;
    if (!(this.k < B.from)) {
      // (already dark, e.g. a fade the blow before left running: no flash, nothing spent; it rises to full from
      // where it is, over `ease`, never a jump)
      this.inDur = B.ease;
      return;
    }
    let n = 0;
    for (let i = 0; i < this.drops.length; i++) if (t - this.drops[i] < B.per) n++;
    if (n >= B.n) {
      this.inDur = B.ease;
      this.stats.eased++;
      return;
    }
    this.drops[this.dropI] = t;
    this.dropI = (this.dropI + 1) % this.drops.length;
    this.stats.drops++;
  }

  /** d, e: the dark now on the drop's curve (1 at once, or eased over the budget's `ease`). */
  _in() {
    return this.inDur > 0 ? this.inK0 + (1 - this.inK0) * ss((this.realNow - this.inAt) / this.inDur) : 1;
  }

  /** Let go: colour comes back over `over` s (the strike's snap, a cancel's drop). */
  release(over) {
    if (this.phase === 0 || this.phase === 3) return;
    this.phase = 3;
    this.k0 = this.k;
    this.goAt = this.realNow;
    this.goDur = Math.max(0.01, fin(over, 0.1));
  }

  /** At once (a reset, a retry, a new state, the switch turned off). */
  clear() {
    this.phase = 0;
    this.k = 0;
    this.k0 = 0;
  }

  /** The grade 0..1 this frame (writes nothing). */
  step() {
    const O = TELL_STYLE.black.out, V = O[BLACK.mode];
    if (!V) {
      this.clear();
      return 0;
    }
    const now = this.now;
    const at = V.at; // (d, e: the cut; a - c: undefined, the ramps)
    if (this.phase === 1) {
      if (!(now - this.beatAt <= BEAT_GAP)) this.release(O.drop);
      else if (at === 'charge') this.k = this._in();
      else if (at === 'cue') {
        // nothing through the charge; a fade still running (the blow before) keeps going, never re-lit
        const f = clamp01((this.realNow - this.goAt) / this.goDur);
        this.k = this.k0 > 0 && f < 1 ? this.k0 * (1 - ss(f)) : 0;
      } else {
        const age = now - this.t0;
        this.k = V.over == null ? ss(age / this.dur) : ss((age - (this.dur - V.over)) / Math.max(0.01, V.over));
      }
    }
    if (this.phase === 2) {
      // (a cue straight after a charge's start, or none at all: the dark is all there by the cue)
      this.k = at ? this._in() : Math.max(this.k, ss((now - this.cueAt) / 0.06));
      if (now - this.cueAt >= O.hold) this.release(at ? V.fade : O.snap);
    }
    if (this.phase === 3) {
      const f = clamp01((this.realNow - this.goAt) / this.goDur);
      this.k = this.k0 * (1 - (at ? ss(f) : f));
      if (f >= 1) this.clear();
    }
    if (!(this.k >= 0)) this.k = 0;
    return this.k;
  }

  /** Step and write the final pass's uniforms (paused: the dark holds, like game time). */
  update() {
    const k = this.step();
    const u = this.game?.pipeline?.finalMat?.uniforms;
    if (!u || !u.uBlack) return;
    const O = TELL_STYLE.black.out, V = O[BLACK.mode];
    u.uBlack.value = k;
    if (V && u.uBlackK) u.uBlackK.value.set(1 - V.depth, V.grey, O.hero, O.reach);
    if (u.uBlackKeep) u.uBlackKeep.value.set(O.keep[0], O.keep[1]);
  }
}
