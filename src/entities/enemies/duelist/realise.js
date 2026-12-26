// A duelist's moves, realised: shared by every boss built on duelist.js (the Ash Disciple, the
// Starless Lord). The data format is the Ash Disciple's (ashDisciple/moves.js header): a MOVE is
// { label, phase, weight [per phase], cooldown, band, recovery, recoveryKeys, beats }, a BEAT one hit,
// feint or cast with its tell, windup, optional bait hold, active frames, zone, root motion and pose
// keys. Two additions for longer, more varied strings:
//   { pick: [beat, beat, ...] }   in place of a beat: one alternative is drawn as the move starts
//   fixed: true                   on a beat: its windup is not scaled by the phase (a cast, a transition)
//   sustain: { dur, tick }        on a beat: it stays lit `dur` s past its active frames (its end and
//                                 everything after it wait; `S` on the realised beat: brain.js)

import { lookOf } from './lookSwitch.js';
import { limbMemoryOn } from './limbMemory.js';
import { followTime, homeBy } from './followTime.js';
import { strikeSteps } from './bodyPieces.js'; // (never bossBody.js: that imports the hero)
import { anatomy } from './anatomy.js';

/** Value for the phase (1-based) from a per-phase array, or the value itself. */
export function perPhase(v, phase) {
  return Array.isArray(v) ? v[Math.min(v.length, Math.max(1, phase)) - 1] : v;
}

/**
 * The realiser for one boss: realise(name, phase, rnd) → a move as it will play this time: phase
 * scaling, drawn alternatives, rolled chances, the bait holds, absolute times per beat ({ start,
 * impact, end, flash, tellAt }) and the compiled clip. `rnd` = a 0..1 source (the game's Math.random,
 * so the seeded sims replay). `compileClip(keys, dur, phase)` → the clip (poses.js).
 * `opts.count` (a `streak` move: his flurry, DEFENSE.foeStreak): that many beats, the move's first
 * and then its others in turn.
 *
 * The POSE keys of a beat past its impact (u 1..2) do not run on the active frames' clock: a blade
 * cannot follow through in the 0.08 s a hit is live for (the hand crossed half a metre in one frame).
 * They run over the beat's FOLLOW (`F` s, b.follow or FOLLOW_MAX at most): FOLLOW_PART of the time
 * the string leaves before the next beat's first pose, never shorter than the active frames. Gameplay (the
 * zone, root motion, `uAt`) keeps the active frames' clock. A key marked `gather` (the first draw
 * toward the cock, authored from the guard) is left out of a beat that follows another: there the
 * follow-through of the last cut IS the draw. A key marked `settle` (the blade easing back after a
 * follow-through) is left out of a beat that another follows: he goes from the follow-through
 * straight into the next cock. A bait hold (`H`) repeats the cocked pose at its end, so the strike
 * out of it is as fast as any other (one long ease from the cock had the blade creep forward through
 * the pause). `completeBeat(keys)` (poses.js) makes each beat's keys whole.
 */
const FOLLOW_MAX = 0.24; // s: the longest follow-through of a blow
const FOLLOW_RING = 0.3; // … of a spin (a ring zone): its whole turn runs on this clock, 0.18 s was a blur
const FOLLOW_PART = 0.72; // of the time to the next beat's first pose: the rest is his way into it
// `keysOf(beat)` (optional): what a beat plays THIS time, read as each move is realised: its pose keys (a
// boss whose blows have a second set behind a live look switch: Tian Lei's and Halcyon's motion, ADR-225,
// ascendant/motion.js, halcyon/motion.js; Shen Hui's and Varr Nihil's held tell poses, `motionKeys`,
// ADR-226), or { keys, hold }: `hold` s more of the cocked pose, added to the beat's bait hold (the held
// tells, ADR-223, duelist/heldTells.js: Lu Wusheng and Wen Yao); null or undefined = `beat.keys`, no more hold.
// `recoveryKeysOf(move)` (optional, the same for a move's `recoveryKeys`: the Starless Lord's end-of-string
// shake); null or undefined = `move.recoveryKeys`. Timings never depend on it.
// `pace` (optional, TUNING.pace: { first, gap, flashLead }; ADR-combat-standard): THE READABLE PACE, the shared
// form of Tian Lei's ADR-248 layer for a boss that has no pace.js of his own. COMBAT.md rule 10: a move's first
// real blow lands at least `first` s (x the phase's windupScale) after the move starts, every later real blow at
// least `gap` s after the one before (feints and spells between them count), and the cue comes `flashLead` s
// before the impact. The time added is a HOLD of the blow's cocked pose (as a bait hold: the strike out of the cock
// as fast as before), computed from what this realisation drew, so a held tell's hold counts toward it. Left alone
// (paceExempt / paceOwn): transitions, counters, flurries, quick / snap blows, a move's own cast, draw, throw or
// hazard (each keeps its own timing and cue). `?pace=0` gives back the pace each boss shipped with.
/** A move the readable pace leaves alone. */
// (a move that also fells, cracks or raises something, a deja vu replay, a move only linked to: paced like any
// other; only their spell beats keep their own timing)
export const paceExempt = (def) => !!(def.transition || def.counter || def.riposte || def.answer || def.punish || def.streak
  || def.quick || def.snap || def.motionOnly);
/** A beat that keeps its own timing and cue under the pace (a spell, a draw, a thrown thing, a quick blow). */
export const paceOwn = (b) => !!(b.quick || b.cast || b.release || b.bolt || b.pull || b.grip || b.beam || b.shot || b.shots
  || b.ki || b.spell || b.throw || b.draw || b.hazard || b.missile || b.laser || b.artillery || b.gun);
/** Is the shared readable pace on (read live; `?pace=0` turns it off). */
export const sharedPaceOn = () => lookOf('pace', 'a') !== '0';

const CUE_AFTER = 0.05; // s: a string's next cue comes no sooner than this after the blow before it lands
const CUE_FIRST = 0.04; // s: a move's first cue comes no sooner than this after its start (a quick blow: just after its tell)
const TELL_LEAD = 0.02; // s: a cue that comes before its beat's start has its tell this much before it
/** Put a realised beat's cue `lead` s before its impact, never before its `cueFloor` (the move's first real blow:
 *  CUE_FIRST after its own start, so a quick blow shorter than the lead glints just after its tell; a later one:
 *  CUE_AFTER after the blow before it lands, so two glints never stand at once, a string's cue may come while the
 *  last blow's follow-through is still running), and its tell before its cue (brain.js announces at `tellAt`,
 *  glints at `flash`). Every boss's pace layer cues through it (ADR-combat-standard). */
export function cueBeat(b, lead) {
  if (!b || !Number.isFinite(b.impact) || !Number.isFinite(lead)) return b;
  b.flash = Math.min(b.impact, Math.max(b.cueFloor ?? b.start, b.impact - lead));
  b.tellAt = b.flash > b.start ? b.start : b.flash - TELL_LEAD;
  return b;
}

// `drawn` (optional: { moves, each, set }): the keys the body he is drawn with plays instead, on the same clock (`clip.drawn`; twin.js)
export function makeRealise({ TUNING, MOVES, compileClip, completeBeat = null, keysOf = null, recoveryKeysOf = null, pace = null, drawn = null }) {
  return function realise(name, phase = 1, rnd = Math.random, opts = null) {
    const def = MOVES[name];
    if (!def) return null;
    const P = pace && !paceExempt(def) && sharedPaceOn() ? pace : null;
    let lastImpact = null; // (the readable pace: the last real blow's impact, s from the move's start)
    const cnt = Math.round(Number(opts?.count));
    const list = def.streak && cnt >= 1 && def.beats.length > 1
      ? Array.from({ length: cnt }, (_, i) => (i === 0 ? def.beats[0] : def.beats[1 + ((i - 1) % (def.beats.length - 1))]))
      : def.beats;
    const ws = perPhase(TUNING.windupScale, phase), rs = perPhase(TUNING.recoveryScale, phase);
    const lead = perPhase(TUNING.flashLead, phase);
    const beats = [];
    const keys = [];
    let t = 0;
    list.forEach((raw, i) => {
      const b = Array.isArray(raw.pick) ? raw.pick[Math.min(raw.pick.length - 1, Math.floor(rnd() * raw.pick.length))] : raw;
      if (b.chance !== undefined && b.chance < 1 && !(rnd() < b.chance)) return;
      const W = b.windup * (b.fixed ? 1 : ws);
      const alt = keysOf ? keysOf(b) : null;
      let H = (Array.isArray(b.hold) ? b.hold[0] + (b.hold[1] - b.hold[0]) * rnd() : 0) + Math.max(0, Number(alt?.hold) || 0);
      const isReal = !b.feint && (b.damage ?? 0) > 0;
      const paced = !!P && isReal && !paceOwn(b);
      if (paced) {
        const want = lastImpact === null ? P.first * ws : lastImpact + P.gap;
        const x = want - (t + W + H);
        if (x > 1e-4) H += x;
      }
      const A = b.active;
      const S = Math.max(0, Number(b.sustain?.dur) || 0);
      const cock = b.cock ?? 0.8;
      const start = t, impact = t + W + H, end = impact + A + S;
      const at = (u) => (u <= 1 ? (u <= cock ? start + u * W : start + cock * W + H + (u - cock) * W) : impact + (u - 1) * (A + S));
      const C = TUNING.close;
      const close = b.close ?? (b.dash || b.leap || b.release || !b.zone ? 0 : beats.length === 0 ? C.first : C.next);
      beats.push({
        def: b, index: i, hit: beats.length, start, impact, end, W, H, A, S, at, close,
        tellAt: start, flash: impact - lead, feint: !!b.feint,
        // (the earliest its cue may come: cueBeat)
        cueFloor: lastImpact === null ? start + CUE_FIRST : Math.min(start, lastImpact + CUE_AFTER),
        announced: false, flashed: false, done: false, landed: false,
      });
      cueBeat(beats[beats.length - 1], paced ? P.flashLead : lead);
      if (isReal) lastImpact = impact;
      t = end;
    });
    // the realised hits (not feints) get their hit index; `last` = the move's last real hit
    let n = 0;
    for (const b of beats) if (!b.feint) b.hit = n++;
    const hits = n;
    for (const b of beats) b.last = !b.feint && b.hit === hits - 1;
    const recovery = def.recovery * rs;
    const recKeys = (recoveryKeysOf ? recoveryKeysOf(def) : null) ?? def.recoveryKeys;
    const end = t + recovery;
    // the pose keys, beat by beat (see the header: the follow-through's own clock); `twinned`: laid on the beats as they are
    const lay = (keysNow, recKeys, completeBeat, keys, twinned) => {
      const own = (b, chained, followed = false) => keysNow(b).filter(([, pose]) => !(chained && pose.gather) && !(followed && pose.settle));
      beats.forEach((b, i) => {
        const nb = beats[i + 1];
        const mine = own(b, i > 0, !!nb);
        // when the next pose after this beat is due: the next beat's first key, else the recovery's
        let next = end, due = null; // (`due`: that pose itself, for followTime)
        if (nb) {
          const nk = own(nb, true);
          next = nk.length ? nb.at(Math.min(...nk.map(([u]) => u))) : nb.impact;
          due = nk.length ? nk.reduce((a, k) => (k[0] < a[0] ? k : a))[1] : null;
        } else if (recKeys?.length) next = t + Math.min(...recKeys.map(([r]) => r)) * recovery;
        else next = t + recovery * 0.75;
        // a sustained beat (a beam held lit): its keys past the impact span the whole lit time
        if (!twinned) {
          b.F = b.S > 0 ? b.A + b.S
            : Math.max(b.A, Math.min(b.def.follow ?? (b.def.zone?.kind === 'ring' ? FOLLOW_RING : FOLLOW_MAX), (next - b.impact) * FOLLOW_PART));
        }
        const clock = twinned && mine.some(([, k]) => k.s !== undefined); // (a twin keyed by the clock: `s`, s from its contact)
        const list = mine.map(([u, { gather, settle, s, ...pose }]) => ({ t: s !== undefined ? b.impact + s : u <= 1 ? b.at(u) : b.impact + (u - 1) * b.F, ...pose }));
        if (b.H > 1e-3 && !clock) {
          // the bait hold: the cocked pose (the last key at or before the cock) again as the hold ends
          const cock = b.def.cock ?? 0.8;
          const held = mine.filter(([u]) => u <= cock + 1e-6).sort((x, y) => y[0] - x[0])[0];
          if (held) {
            const { gather, settle, e, ...pose } = held[1];
            list.push({ t: b.at(held[0]) + b.H, ...pose });
          }
        }
        list.sort((x, y) => x.t - y.t);
        // (the drawn wind-up of the next blow may begin sooner than the fight's: a follow-through still under way then is over by that
        // moment, or his arms set out, go back to it for a frame, and set out again)
        const last = list.at(-1)?.t ?? -Infinity; // (a beat may have no pose of its own)
        const over = twinned && nb && last > next - 1e-6 && last > b.impact + 1e-6 ? (FOLLOW_PART * (next - b.impact)) / (last - b.impact) : 1;
        if (over < 1) for (const k of list) if (k.t > b.impact) k.t = b.impact + (k.t - b.impact) * over;
        if (!nb && recKeys?.length) due = recKeys.reduce((a, k) => (k[0] < a[0] ? k : a))[1];
        // (?limbs=a: the keys after the contact get the time their way needs, followTime.js; a pose held lit, a beam, keeps its clock)
        if (limbMemoryOn() && !(b.S > 0) && !clock) followTime(list, b.impact, nb || due ? next : homeBy(list, next, end), due);
        keys.push(...(completeBeat ? completeBeat(list) : list));
      });
      for (const [r, pose] of recKeys ?? []) keys.push({ t: t + r * recovery, ...pose });
      return keys;
    };
    const keysNow = (b) => { const k = keysOf ? keysOf(b.def) : null; return (Array.isArray(k) ? k : k?.keys) ?? b.def.keys ?? []; };
    const clip = compileClip(lay(keysNow, recKeys, completeBeat, keys, false), end, phase);
    clip.name = name;
    clip.steps = strikeSteps() ?? true; // (anim.js _feetClip: the feet hold their ground and step under the root motion)
    if (anatomy().poses) {
      const set = drawn?.set?.(phase) ?? null, own = drawn?.moves?.[name], ask = (k, ...a) => (typeof k === 'function' ? k(...a) : k) ?? null;
      let any = !!set;
      const theirs = beats.map((b) => {
        const old = keysNow(b), a = [old, b, beats, phase, def];
        const k = ask(own?.beats?.[b.index], ...a) ?? ask(b.def.drawnKeys, ...a) ?? ask(old.drawn, ...a) ?? ask(b.def.keys?.drawn, ...a) ?? ask(drawn?.each, ...a);
        if (k) any = true;
        return k ?? old;
      });
      const rec = ask(own?.recovery, recKeys, def, phase) ?? ask(def.drawnRecovery, recKeys, def, phase) ?? ask(recKeys?.drawn, recKeys, def, phase);
      if (any || rec) {
        const laid = lay((b) => theirs[beats.indexOf(b)], rec ?? recKeys, set?.completeBeat ?? completeBeat, [], true);
        const c = (set?.compileClip ?? compileClip)(laid, end, phase), up = laid.filter((k) => Number.isFinite(k.up));
        if (up.length) c.up = up.sort((x, y) => x.t - y.t).map((k) => [k.t, k.up]); // (how high he is drawn, m: drawnBody.js)
        c.name = name;
        c.steps = clip.steps;
        clip.drawn = c;
      }
    }
    return { name, def, beats, hits, recoveryStart: t, end, clip, phase };
  };
}
