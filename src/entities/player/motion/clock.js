import { settleKnots } from './settle.js';
import { swingFlow } from './flow.js';
// Presentation clock only. No movement distances, input buffers, action definitions,
// contact samples, effects lifetimes or damage parameters are changed here.
import { dance } from './clips.js';
import { refined, since } from '../refine.js';
import { CHARGE_IN } from '../heavyEntry.js';
const limits = (x, a, b) => Math.max(a, Math.min(x, b));
const sat = (x) => limits(x, 0, 1);
const smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
// ADR-sprint-pose. Compare the distance-driven Tripo gait to the
// running-light approach without disabling Quick combat or its effects.
const originalSprint =
  typeof location === 'undefined' || new URLSearchParams(location.search).get('sprintPose') !== 'attack';
export const nativeSprint = (p) => originalSprint && p.state === 'sprint' && !p.anim.toss?.eff;
const titles = {
  L: 'Light 1',
  LL: 'Light 2',
  LLL: 'Light 3',
  LLLL: 'Light 4',
  LLLLL: 'Light 5',
  H: 'Heavy 1',
  HH: 'Heavy 2',
  C: 'Charged 1',
  CC: 'Charged 2',
  RL: 'Running light',
  RH: 'Running heavy',
  Roll: 'Rolling attack',
};
const lights = { fallingCut: 'L', risingCut: 'LL', whirl: 'LLL', stab: 'LLLL', slam: 'LLLLL' };
// The gameplay clock is faster. Keep a near-native sweep across the cue.
// On either side, retime the loaded and planted phases, continuously.
// The approved motion is sampled in its own time. Time savings go
// into the preparation. Ease the rate back to 1 by the active frame.
function lightTime(c, t) {
  const n = c.span,
    w = c.preparation;
  if (n === w) return t;
  if (t >= w) return n + (t - w);
  // Match the approach to the distance travelled. Save most time before
  // the fast arc, preserve the braking through contact and the full exit.
  const u = sat(t / w),
    late = 1 - u;
  return t + (n - w) * (1 - late * late + 0.65 * u * u * late * late);
}
function swingOffset(token, x) {
  const j = token.length - 1;
  const through = [1.8, 0.12, 1.41, 0.55, -0.4][j];
  const spread = [0.35, 0.3, 0.33, 0.33, 0.4][j];
  const u = 1 - smooth((Math.abs(x) - (j === 4 ? 3.7 : 2)) / (j === 4 ? 10 : 11));
  return (through - spread * x) * u;
}
function reach(t, span, left, right, taper = 0) {
  if (t <= 0) return left;
  if (t >= span) return right;
  const v = right - left;
  const speed = Math.min(1.07, v / span);
  const x = t / span;
  const u = taper ? smooth(x) : x * (1.28 + 0.44 * x - 0.72 * x * x);
  return left + t * speed + (v - span * speed) * u;
}
// Spend more of the available startup on rapid turn and less on
// the quiet drift of the wrist between the two changes of direction.
// Measure the whole authored path, independent of display rate.
function loaded(c, t) {
  const { token, start, peak, span } = c;
  const raw = reach(t, span, start, peak);
  const travel = swingFlow[token];
  if (!travel || t <= 0 || t >= span) return raw;
  const count = travel.length;
  const at = (u) => {
    const i = Math.floor(u);
    return travel[i] + (travel[i + 1] - travel[i]) * (u - i);
  };
  const to = at(start) + ((at(peak) - at(start)) * t) / span;
  let i = Math.floor(start);
  while (i + 1 < count && travel[i + 1] < to) i++;
  const warped = i + (to - travel[i]) / (travel[i + 1] - travel[i]);
  return warped;
}
// The two lead-ins show the same first follow-through on different clocks.
// Match by time past that action, including when a provisional tap turns
// into a hold (or a short hold is released) midway through a continuation.
const spacing = dance.CC.peaks[0] - dance.HH.peaks[0];
// `?cleanJoin=c`: a press that is still held where the attack clock all but stops (heavyEntry.js) is on its way into the charge,
// and H and C wind up alike for 26 frames, HH and CC for fifty. So from there on he is drawn in the charge's own take, over
// `over` ticks, and goes on in it when the charge begins. It takes over at the pace the wind-up has, which settles (`ease`, ticks)
// into the one that has him all the way back when the charge is full. Before that he stopped with the clock, went on into the
// launch of the thrust, and was pulled back out of it in four ticks.
// A press that has been down for more than `late` ticks before he was free for it goes there at once.
const LEAN = { over: 9, ease: 3, full: 72, coil: 12, ahead: 1, late: 3 };
const partner = { H: ['C', LEAN.ahead], HH: ['CC', spacing] };
// The second coil brings the sword from in front of him round to his back in 24 of its 95 frames and hardly moves in the others:
// at one pace all through it whips round once and then waits. How much of the time each frame gets, added up; and back.
const share = (f) => 0.45 + 0.8 * smooth((f - 97) / 7) * smooth((127 - f) / 8);
const times = [0];
for (let f = 0; f < 200; f++) times.push(times[f] + share(f + 0.5));
const taken = (f) => times[Math.floor(f)] + (f % 1) * (times[Math.floor(f) + 1] - times[Math.floor(f)]);
function frameAt(time) {
  let f = Math.floor(limits(time / 1.25, 0, 198));
  while (f < 198 && times[f + 1] <= time) f++;
  return f + limits((time - times[f]) / (times[f + 1] - times[f]), 0, 1);
}
/** From `hold` (ticks the button has been down) on: at frame `at`, `rate` frames a tick. */
function pull(c, hold, at, rate) {
  const { ease, full, coil } = LEAN;
  const span = Math.max(4, full - hold),
    lag = ease * (1 - Math.exp(-span / ease));
  let end = c.peak - coil;
  if (c.token === 'CC') {
    rate *= share(at);
    at = taken(at);
    end = taken(end);
  }
  c.pull = { hold, at, rate, pace: (end - at - rate * lag) / (span - lag) };
  c.wait = null;
}
function pulled(c, hold) {
  const { at, rate, pace, hold: from } = c.pull,
    t = Math.max(0, hold - from);
  if (hold >= LEAN.full) return c.peak - LEAN.coil;
  const now = at + pace * t + (rate - pace) * LEAN.ease * (1 - Math.exp(-t / LEAN.ease));
  return c.token === 'CC' ? frameAt(now) : now;
}
/** Into the charge's take, from the frame drawn last. */
function lean(c, hold, frame, rate) {
  const [token, by] = partner[c.token] ?? [c.token, 0];
  if (token !== c.token) c.lean = { token: c.token, by: -by, u: 0 };
  c.via = c.token;
  c.token = token;
  c.peak = dance[token].peaks.at(-1);
  pull(c, hold, frame + by, limits(rate, 0.5, 2.2));
}
/** Let go before it was one: back into the heavy's, which has the rest of its wind-up to go. */
function unlean(c, frame, t) {
  const [token, by] = partner[c.via];
  c.lean = { token, by, u: 1 - (c.lean?.u ?? 1) };
  c.token = c.via;
  c.peak = dance[c.token].peaks.at(-1);
  c.start = frame - by;
  c.fromTap = t;
  c.pull = null;
}
/** Straight into a charge, the button down since before he was free: the coil on the side his last blow has left him on. */
function coil(from, f = 0, rate = 1) {
  rate = limits(rate ?? 1, 0.6, 1.4);
  if (from === 'H') return { token: 'CC', at: Math.min(f + spacing, 100), rate };
  if (from === 'C') return { token: 'CC', at: Math.min(f, 90 + 0.55 * Math.max(0, f - 90), 100), rate };
  if (from === 'RH') return { token: 'C', at: 39, rate: 0.35, way: 18 }; // (his arm has to come round him: way.js)
  if (from === 'HH' || from === 'CC') return { token: 'C', at: 30, rate: 0.5 };
  return { token: 'C', at: 8, rate: 1.6 };
}
function settle(clip, peak, t) {
  // Inside four of the longer returns, following the pose track at a
  // constant multiple compressed the fastest hand movement. Allocate
  // more of the same recovery to travel and less to the final hold.
  const knots = settleKnots[clip];
  if (knots && t > 14) {
    const i = Math.floor(t);
    if (i >= knots.length - 1) return knots.at(-1);
    return knots[i] + (t - i) * (knots[i + 1] - knots[i]);
  }
  const tail = dance[clip].count - 1 - peak;
  const dur = Math.min(tail, clip[0] === 'C' ? 80 : clip[0] === 'H' ? 70 : clip.startsWith('R') ? 68 : 57);
  const x = sat(t / dur);
  return peak + Math.min(dur, t) + (tail - dur) * x * x * (2 - x);
}
// Presentation time is independent of available contact time. In a
// live hit the stock clock can already be in hit pause on the first
// active sample. Place the visible crossing there after the arm filters.
// Units are 60 Hz attack ticks, fitted phase, angular rate multiplier,
// early travel and carry on the first displayed sample. The fourth
// reversal has only six ticks, including its handoff from the third.
// Return monotonically to the ordinary take clock during follow-through.
const marks = {
  L: [7, 11.34, 1.64],
  LL: [7, 7.76, 1.13],
  LLL: [8, 11.76, 1.45],
  LLLL: [6, 9.4, 1.38, 0.42, 1.15],
  LLLLL: [17, 20.55, 1.16],
  H: [18, 26.4, 1],
  HH: [18, 21.8, 1],
  C: [9, 17.42, 1],
  CC: [9, 11.72, 1],
  RL: [8.72, 9.76, 1.19],
  RH: [18, 23.97, 1],
  Roll: [7.65, 12.74, 1.23],
};
// In the shortest attacks a simple time stretch can fit an entire
// follow-through into two frames. Allocate startup by the angular and
// linear travel of both wrists, the arm chain, torso and planted feet.
// The ordinates below are phases of loaded(), not hand-authored poses.
// Monotone Hermite slopes allow substeps at arbitrary refresh rates.
function elastic(points, t) {
  const i = Math.floor(t),
    a = points[i],
    b = points[i + 1],
    v = b - a;
  const start = i ? (2 * v * (a - points[i - 1])) / (b - points[i - 1]) : v;
  const end = i + 2 < points.length ? (2 * v * (points[i + 2] - b)) / (points[i + 2] - a) : 1;
  const x = t - i,
    g = x * (1 - x);
  return a + v * x + g * ((1 - x) * (start - v) - x * (end - v));
}
const fastest = {
  L: { path: [0.81, 2.42, 4.11, 5.55, 7.03, 8.2, 9.69, 11.18], scale: 1.6, enter: 1.27 },
  RL: { path: [0.62, 1.4, 2.37, 3.43, 4.56, 5.72, 6.92, 7.88, 8.77, 9.68], scale: 1.18 },
  // Allocate the turn into Light 3 over all eight steps, including the leg exchange.
  LLL: { path: [0.22, 2.2, 4.2, 5.76, 7.13, 8.24, 9.26, 10.48, 11.76], scale: 1.5, enter: 2.4 },
  LLLL: { path: [1.27, 2.72, 4.09, 5.46, 6.65, 7.84, 9.07], scale: 1.35, enter: 1.94 },
};
function pace(c, t, offset) {
  const k = marks[c.token];
  if (!k || c.atk.pending) return t;
  // Use the longer blend on a restart from walking or an interruption.
  const flex = (c.enter < 2.5 || (c.token === 'LLL' && c.enter <= 3)) && !c.walking && !c.redirect && fastest[c.token];
  if (flex?.enter) c.enter = flex.enter;
  const [beat, through, scale, lead = 0, carry = 0] = flex ? [flex.path.length - 1, flex.path.at(-1), flex.scale] : k;
  const dt = through - beat;
  c.turnScale = 1 + (scale - 1) * smooth(1 - (t - beat) / 3.8);
  if (t < offset) return t;
  if (t < beat) {
    if (flex) return elastic(flex.path, t);
    const x = sat((t - offset) / Math.max(0.1, beat - offset));
    return t + dt * x * (1 + (1 - x) * lead) + carry * (1 - x) ** 2;
  }
  const tail = Math.max(8.75, dt * 2.96);
  return t + dt * (1 - smooth((t - beat) / tail));
}
export class AttackClock {
  constructor(game) {
    this.game = game;
    this.reset();
  }
  reset() {
    this.track = null;
    this.since = 0;
    this.previous = null;
    this.elapsed = NaN;
    const action = this.game.heroAction;
    if (action) Object.assign(action, { take: '', current: '', refIndex: 0, status: '' });
  }
  start(token, stage, time, atk, start) {
    const { track: prev } = this;
    const clip = dance[token],
      peak = clip.peaks.at(-1);
    const span = atk ? (atk.def.windup + 0.5 * atk.def.active) * 60 : 0;
    const old = prev?.frame ?? 5;
    const match = token.length > 1 && token === prev?.token + token[0];
    if (start == null) {
      const prevPeak = clip.peaks.at(-2);
      start = match ? limits(old, prevPeak + 5, prevPeak + (token[0] === 'L' ? 21 : 28)) : prevPeak ? prevPeak + 14 : 5;
    }
    // When interrupting a strike, the hand has to travel around the
    // outside of either the raised knee or the hood. A direct local-space
    // cross-fade through the parent turn can cut across both.
    const redirect =
      stage === 'roll' && prev?.token[0] === 'L'
        ? 'tuck'
        : token === 'L' && ['H', 'C'].includes(prev?.token[0])
          ? 'rise'
          : '';
    // The same normal opening for every accepted heavy. Only the incoming
    // body momentum differs. Remember it through a pending tap or hold.
    const gather = (token === 'H' || token === 'C') && prev?.token[0] === 'L' && !prev.study;
    return (this.track = {
      gather,
      match,
      redirect,
      fromLoad: redirect === 'rise' && prev?.token[0] === 'C',
      swept: redirect === 'rise' && prev?.token === 'CC',
      token,
      stage,
      start,
      frame: start,
      peak,
      span,
      init: time,
      atk,
      age: 0,
      weight: 1,
      enter: gather
        ? 13.6
        : redirect === 'tuck'
          ? 6.56
          : redirect === 'rise'
            ? 5.81
            : match
              ? token === 'LL' || token === 'LLLL'
                ? 2.19
                : 3
              : token === 'RL' && prev?.token === token && Math.abs(start - old) < 4
                ? 1
                : token === 'L' && prev?.stage === 'settle' && prev.token[0] === 'L'
                  ? 6.93
                  : prev
                    ? 4.4
                    : token === 'L'
                      ? 1.88
                      : token === 'H'
                        ? 3.21
                        : 4.35,
      switched: true,
    });
  }
  /** A swing into a beam (combat.js `held`): its take from `from`, faster and faster, its steel in the beam at the end of the
   *  windup; there it stays (`to`), or drives through, slow at first against what it throws back. */
  _into(c, H, t, w) {
    const way = H.cross - H.from;
    if (t < w) {
      const u = sat(t / w);
      return H.from + way * (0.5 * u + 0.5 * u * u);
    }
    if (H.to) {
      const on = H.to - H.cross;
      return H.to - on * Math.exp((-(t - w) * 1.5 * way) / (w * on));
    }
    return this._heaves(c, H.cross, H.heave ?? 1, t - w, H.rate);
  }
  /** ... from frame `from`, `on` 60ths after it was stopped there: leaning on it for `heave` of them, and then it goes, `rate` frames each at most. */
  _heaves(c, from, heave, on, rate = 1.7) {
    const u = Math.min(1, on / heave);
    return Math.min(dance[c.token].count - 1, from + 1.2 * u * u + (on > heave ? (on - heave) * Math.min(rate, 2.4 / heave + 0.28 * (on - heave)) : 0));
  }
  /** He goes on in another take: his feet gather and drive him a step on under it (`legs`). */
  _strides(c, L, t) {
    const S = (c.stands ??= {});
    S.token = L.token;
    S.frame = L.from + (L.frame - L.from) * sat(t / L.in) ** 1.4;
    S.turn = 0;
    S.k = 1;
  }
  /** What he stands in with a beam on his blade (combat/shotcut/duel.js `guard`): a frame of a take, shaking with what is on the steel. */
  /** The stance he comes down in under a blade that goes its own way, `k` of the step there made (1: he stands in it): hips, legs
   *  and feet of a frame of another take, `legs` { token, frame, turn } (performance.js, Reader). */
  _stands(c, legs, k) {
    if (legs) {
      const S = (c.stands ??= {});
      S.token = legs.token;
      S.frame = legs.frame;
      S.turn = legs.turn ?? 0;
      S.k = smooth(k);
    } else c.stands = null;
  }
  sample(p, dt) {
    const time = p.anim.time,
      action = this.game.heroAction;
    const a = p.atk,
      d = a?.def,
      k = d?.name,
      phase = p.state;
    const sim = dt * 60,
      t = a?.t * 60;
    let c = this.track;
    const was = c?.frame ?? 0,
      from = c?.token,
      hold = (p.hb?.t ?? 0) * 60,
      soft = since('cleanJoin', 'c');
    if (c) {
      c.switched = false;
      c.age += sim;
      if (c.lean && (c.lean.u += sim / LEAN.over) >= 1) c.lean = null;
    }
    const lastAttack = () => this.previous?.atk;
    const legit = a && !a.rip && !a.exec && !p.anim.toss?.eff;
    const previous = this.previous;
    let title = '';
    if (!originalSprint && phase === 'sprint' && !p.anim.toss?.eff) {
      if (c?.stage !== 'run') c = this.start('RL', 'run', time, null, 4);
      // A shared approach. Only a real button press selects the exit.
      let idx = c.age * 1.06;
      c.frame = 4 + (idx <= 60 ? idx : 27 + ((idx - 60) % 33));
      c.cycle = idx > 60 && (idx - 60) % 33 < sim * 1.06;
      title = 'Sprint';
    } else if (phase === 'roll' && !p.rollBack && !p.anim.toss?.eff) {
      // (`?cleanJoin=a`: a roll out of a roll is a roll of its own. The take used to jump from
      // his landing back to its first frame, turned to the new way, with nothing in between)
      const again = c?.stage === 'roll' && p.stateT < c.rolled && refined('cleanJoin') !== '0';
      if (c?.stage !== 'roll' || again) c = this.start('Roll', 'roll', time, null, 17);
      c.rolled = p.stateT;
      // Spend the limited roll window on the airborne inversion and the
      // non-axial return of the glove. The approach already contains steps.
      const t = Math.max(0, p.stateT * 60);
      const ramp = (x) => 0.5 * (x + Math.hypot(x, 1.8));
      c.frame = Math.min(72, 17 + 2.047 * t - 0.792 * ramp(t - 15.4) + 1.17 * ramp(t - 22.8));
      title = 'Forward roll';
    } else if (p.anim.key === 'clash') {
      // (a great beam on his blade: anim.js has the pose of it, combat/shotcut/hold.js)
      c = null;
    } else if (legit && (phase === 'attack' || phase === 'heavy') && d.held) {
      const H = d.held, w = d.windup * 60, O = H.out;
      if (c?.atk !== a) {
        c = this.start(O?.take ?? d.take, H.to ? 'hold' : 'strike', time, a, O?.from ?? H.from);
        c.gather = c.fromLoad = c.swept = false;
        c.redirect = '';
        c.enter = O?.enter ?? H.enter;
      }
      if (O) {
        c.frame = c.at = this._heaves(c, O.from, O.heave, Math.max(0, t - w), O.rate);
        this._strides(c, O.legs, Math.max(0, t - w));
      } else {
        c.frame = c.at = this._into(c, H, a.pending ? 0 : t, w);
        this._stands(c, H.legs, a.pending ? 0 : t / w);
      }
      title = d.label;
    } else if (
      legit &&
      phase === 'attack' &&
      (lights[k] || k === 'sprintSlash' || k === 'rollCut' || k === 'piercingGale')
    ) {
      if (c?.atk !== a) {
        let token = lights[k],
          start = null;
        if (k === 'rollCut') {
          token = 'Roll';
          start = limits(c?.stage === 'roll' ? c.frame : 67, 59, 73);
        } else if (k === 'sprintSlash') {
          token = 'RL';
          start = Math.max(62, c?.stage === 'run' ? c.frame : 0);
        } else if (k === 'piercingGale') {
          const running = a.runningHeavy || previous?.state === 'sprint' || c?.stage === 'run';
          const nextHeavy =
            c?.token === 'H' && (previous?.state === 'attack' || (c?.stage === 'settle' && c.elapsed < 10));
          const nextHeld =
            c?.token === 'C' && (previous?.state === 'heavy' || (c?.stage === 'settle' && c.elapsed < 10));
          token = running ? 'RH' : nextHeld ? (a.pending ? 'CC' : 'HH') : nextHeavy ? 'HH' : 'H';
          if (nextHeld && !a.pending) start = limits(c.frame - spacing, dance.HH.peaks[0] + 5, dance.HH.peaks[0] + 28);
          if (running) start = Math.max(62, c?.stage === 'run' ? c.frame : 0);
        }
        // A movement cancel can go directly from an outgoing pose through
        // a single idle sample to a new opener, with no full gait step.
        const restart = token === 'L' && c?.stage === 'settle' && c.token[0] === 'L' && c.elapsed <= 2;
        c = this.start(token, 'strike', time, a, start);
        if (lights[k] && d.motionSpan) {
          c.natural = true;
          c.preparation = d.windup * 60;
          c.span = d.motionSpan;
          if (c.token.length > 1) c.start += sim;
          c.turnScale = 1;
        }
        // A moving entry begins with the legs split and the chest lower.
        if (token === 'L' && (previous?.state === 'run' || restart)) {
          c.walking = true;
          c.enter = 4.89;
        }
      }
      if (soft && a.pending && !c.runGather && !c.pull && c.token !== 'RH') {
        const late = c.switched && hold - t > LEAN.late;
        if (late && c.token === 'H' && (from === 'HH' || from === 'CC')) {
          // (after a second heavy he stands wound up for the first coil already)
          const { at, rate } = coil(from);
          Object.assign(c, { token: 'C', via: 'H', carry: true, frame: at });
          c.peak = dance.C.peaks.at(-1);
          pull(c, hold - sim, at, rate);
        } else if (late) {
          lean(c, hold - sim, c.start, 1);
          c.carry = from === 'Roll';
        } else if (partner[c.token] && previous?.atk === a && previous.tick >= CHARGE_IN.wait * d.windup * 60 - 1e-6)
          lean(c, hold - sim, was, c.rate ?? 1.5);
      }
      if (c.pull && !a.pending) {
        if (partner[c.via]) unlean(c, was, Math.max(0, t - sim));
        else c.pull = null;
      }
      if (c.token === 'CC' && !a.pending) {
        const now = c.frame - spacing;
        c = this.start('HH', 'strike', time, a, now);
        c.fromTap = Math.max(0, t - sim);
        c.enter = 2.48;
      }
      // Stock H is provisional through the hold threshold. CC can start
      // gathering during the previous C's recovery without releasing early.
      if (c.natural) {
        // Keep each beat. Ease a late or early link into the approach when
        // a player pressed the next light ahead of or behind that beat.
        const beat = (c.lightTime = lightTime(c, t));
        const delta = c.peak - c.start - c.span;
        const adjustment = delta * smooth(beat / (c.span * 0.8));
        c.frame = Math.min(dance[c.token].count - 1, c.start + beat + adjustment + swingOffset(c.token, beat - c.span));
      } else if (c.pull) {
        c.frame = pulled(c, hold);
      } else if (c.token === 'CC') {
        c.frame = reach(Math.max(t, p.hb?.t * 60 || 0), 72, c.start, c.peak - 12, true);
      } else {
        const offset = c.fromTap || 0;
        const warp = pace(c, t, offset);
        c.frame =
          warp < c.span
            ? offset
              ? loaded({ ...c, span: c.span - offset }, warp - offset)
              : loaded(c, warp)
            : settle(c.token, c.peak, warp - c.span);
      }
      if (a.pending) {
        title = 'Heavy · gathering';
        if (!c.pull && (c.token === 'H' || c.token === 'HH')) {
          // Stock provisional H can pause its opening while charge time elapses.
          const u = Math.max(t, (p.hb?.t ?? 0) * 49);
          c.wait = reach(u, c.span, c.start, c.peak);
        }
      }
      if (c.wait != null) {
        if (c.gather && !a.pending && c.wait > c.frame) {
          // Resume from the actual held sample on a late tap, without a
          // stationary plateau while the slowed attack clock catches up.
          c.fromTap = Math.min(17, Math.max(0, t - sim));
          c.start = c.wait;
          c.frame = loaded({ ...c, span: c.span - c.fromTap }, pace(c, t, c.fromTap) - c.fromTap);
        }
        if (c.gather && !a.pending) c.wait = null;
        else c.frame = Math.max(c.frame, c.wait);
      }
    } else if (phase === 'charge' && !p.anim.toss?.eff) {
      if (c?.stage !== 'charge' && soft && c?.stage === 'strike' && c.atk?.pending && !c.runGather && (partner[c.token] || c.pull || c.token === 'CC')) {
        // (one motion: the same take goes on, and what he came into it from goes on fading)
        if (!c.pull) lean(c, hold - sim, was, c.rate ?? 1.5);
        if (c.gather) c.slow = c.age;
        Object.assign(c, { stage: 'charge', atk: null, age: 0, from: Math.max(0.3, p.hb?.t ?? 0.3) });
      } else if (c?.stage !== 'charge' && soft && !c?.runGather && !(c && c.token[0] === 'L')) {
        const { token, at, rate, way } = coil(from, was, c?.rate);
        c = this.start(token, 'charge', time, null, at);
        if (way) Object.assign(c, { enter: way, soft: true });
        else c.carry = true;
        c.from = Math.max(0.3, p.hb?.t ?? 0.3);
        pull(c, hold - sim, at, rate);
      } else if (c?.stage !== 'charge') {
        const two = c?.token === 'CC' || c?.token === 'C' || (c?.token === 'HH' && lastAttack());
        const token = two ? 'CC' : 'C';
        const at = two
          ? c?.token === 'CC'
            ? c.frame
            : c?.token === 'HH'
              ? Math.min(c.frame + spacing, 134)
              : 105
          : Math.min(39, Math.max(20, c?.frame ?? 25));
        c = this.start(token, 'charge', time, null, c?.token[0] === 'L' ? 25 : at);
        c.from = Math.max(0.3, p.hb?.t ?? 0.3);
      }
      const held = (p.hb?.t ?? c.from) - c.from;
      c.frame = c.pull ? pulled(c, hold) : reach(held * 60, Math.max(1, (1.2 - c.from) * 60), c.start, c.peak - 12, true);
      if ((p.hb?.t ?? 0) > 1.2) c.frame += 0.65 * Math.sin(Math.min(1.56, (p.hb.t - 1.2) * 4.7));
      title = titles[c.token] + ((p.hb?.t ?? 0) >= 1.2 ? ' · held' : ' · charging');
    } else if (phase === 'heavy' && legit && k === 'cleave') {
      if (c?.atk !== a) {
        // A charge let go at a shot (combat/shotcut) is drawn with the take of a wide swing, from the raise of its blade.
        const take = a.def.take;
        const token = take ?? (c?.token === 'CC' ? 'CC' : 'C'),
          peak = dance[token].peaks.at(-1);
        c = this.start(token, 'strike', time, a, take ? peak - 14 : limits(c?.frame ?? peak - 12, peak - 35, peak - 9));
      }
      const warp = pace(c, t, 0);
      c.frame = warp < c.span ? reach(warp, c.span, c.start, c.peak) : settle(c.token, c.peak, warp - c.span);
    } else if (c && ['strike', 'settle'].includes(c.stage) && phase === 'idle' && !p.anim.toss?.eff) {
      if (c.stage !== 'settle') {
        // The game advances the outgoing attack even on the final update
        // that clears it. Elapse this tick once from the last painted time.
        c.stage = 'settle';
        c.elapsed = 0;
        const last = previous?.atk === c.atk ? previous.tick : (c.atk?.t ?? 0) * 60 - sim;
        c.out = Math.max(0, last - c.span);
      }
      c.elapsed += sim;
      c.frame = c.natural
        ? Math.min(dance[c.token].count - 1, c.frame + sim)
        : Math.max(c.frame, settle(c.token, c.peak, c.out + c.elapsed));
      title = titles[c.token] + ' · recovery';
      c.weight = smooth((dance[c.token].count - 1 - c.frame) / 17);
      if (!c.weight) c = null;
    } else c = null;
    if (c && sim > 0) c.rate = c.switched ? null : (c.frame - was) / sim;
    this.previous = { state: phase, atk: a, tick: t };
    this.track = c;
    if (c && c.stage === 'roll' && p.stateT > 0.434) c.weight = smooth((0.6 - p.stateT) / 0.166);
    if (c && c.stage === 'run') c.weight = Math.min(1, (c.age + 1) / 7);
    if (action) {
      action.current = c ? title || titles[c.token] : '';
      action.take = c?.token ?? '';
      action.status = c?.stage ?? '';
      action.refIndex = c?.frame ?? 0;
    }
    return c;
  }
}
