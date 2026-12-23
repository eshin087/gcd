import { clamp } from '../../../core/math.js';
import { DEFENSE } from '../../../combat/rules.js';
import { lookOf } from './lookSwitch.js';

// A STRAIGHT BLOW KEEPS ITS LINE (`?commit=0|a`, the Lab's LOOKS row; ADR-straight-line). Measured 2026-12-22 on 124
// openers of the nine duelists: a hero who runs aside was hit by 81 - 85 % of the thrusts and by 82 % of the sweeps, one
// as surely as the other, because each blow is aimed where he will BE (brain.js _lead) until its last moment. So where a
// blow goes told the player nothing, and the only answers were the guard, the parry and the roll. With 'a':
//   up to the glint   he faces the hero himself, not the place the hero is running to. One who backs away or runs in is still
//                     led along that line (a dash goes as far as he will be), but never past the boss: led that far, he turned
//                     his back on a hero who ran in, in the middle of his own warning
//   from the glint    he goes for THE SPOT THE HERO STOOD ON as it flashed, wherever he strikes from: a hero who stands
//                     still is hit exactly as before, one who steps aside is not. How far along that line the hero is, is
//                     still followed: a step-in, a lunge or a dash goes as deep as before, so running straight away saves
//                     no one (the owner, 2026-11-12: "instead of the player able to kite it out easily")
// The spot and not the heading: a heading held from the glint on sent Xin Yi's Turning Wheel, fired at the end of a
// cartwheel to the side, past a hero who had not moved.
// Only his AIM is this (his facing, his step-in, a dash): a beat's own motion (`d.beatMotion`: a vanish, a strafe, a beam's
// mouth) is handed the hero as he really is, and asks `b._spot` where it aims a straight blow itself.
// Every blow whose zone is a LINE (a thrust, a straight kick, a charge, a bolt or a shot along the floor), a move's first or
// the last of a string: one rule, so that a thrust means the same thing wherever it comes. Arcs, rings, leaps and thrown
// things are aimed as before: a wide swing still catches a hero who circles.
// Nothing a player does today stops working: stepping aside is one answer more.
//   a guard or a parry   means to meet the blow, so it comes to him (`meet`): the boss turns onto him over the time that is
//                        left. Held on its line, parries out of a run round him fell from 79 to 10 %. The same for a hero
//                        the blow before has staggered: being thrown aside is no step aside
//   a roll at the last moment   still earns its perfect dodge (`rolledOut`): a blow that no longer follows him would pass
//                        a hero who rolls aside without ever asking him, and the best answer in the game would earn nothing
// Its timing, reach and damage never change. Read live.
export const COMMIT = Object.freeze({
  /** m: the nearest a hero is taken to stand along the line (one who has run past his shoulder is behind it). */
  near: 0.2,
  /** m: closer than this to the spot he turns no more (he would spin round as he steps over it). */
  over: 0.6,
});

export const commitOn = () => lookOf('commit', '0') === 'a';

/** Does beat `b` keep its line? (Asked once per beat, kept on it.) */
export function keepsLine(b) {
  const D = b.def;
  return (b._straight ??= D.zone?.kind === 'line' && !D.leap && !D.cast && !D.release && !b.feint);
}

/** Does the blow come to him: his guard up, a parry press still live, or the blow before still throwing him about? */
const meets = (p) => p.blocking || p.state === 'stagger' || p.state === 'knockdown' || p.time - (p.rmb?.parryT ?? -Infinity) <= DEFENSE.parryWindow;

/**
 * The hero as beat `b` aims at him at time `t`: `s` (brain._sense) written into `out`. Before the glint his own spot, with
 * only his speed towards or away from the boss; from it on he is moved onto the line to the spot he stood on at the glint,
 * his distance along it kept. For a hero who stands still that is `s` itself. `p`: the hero, when the blow may come to his
 * guard (`b._spot.meet`; left out, nothing on the beat changes).
 */
export function lineSense(b, t, s, out, p = null) {
  const read = t < b.flash;
  let a = s.ang;
  if (read) b._spot = undefined;
  else {
    const S = (b._spot ??= { x: s.p.x, z: s.p.z, ang: a, meet: false });
    if (p && (S.meet = meets(p))) {
      S.x = s.p.x;
      S.z = s.p.z;
    }
    const x = S.x - s.p.x + s.dx, z = S.z - s.p.z + s.dz; // (that spot as he sees it from where he is now)
    if (Math.hypot(x, z) > COMMIT.over) S.ang = Math.atan2(x, z);
    a = S.ang;
  }
  const fx = Math.sin(a), fz = Math.cos(a), al = read ? s.dist : Math.max(COMMIT.near, s.dx * fx + s.dz * fz);
  // (his speed along the line: at most what brings him to the boss by the blow; brain._lead looks 0.5 s ahead and no further)
  const v = Math.max(s.vx * fx + s.vz * fz, Math.min(0, COMMIT.near - al) / clamp(b.impact - t, 0.05, 0.5));
  out.p = s.p;
  out.ang = a;
  out.dx = read ? s.dx : fx * al;
  out.dz = read ? s.dz : fz * al;
  out.dist = al;
  out.vx = fx * v;
  out.vz = fz * v;
  return out;
}

const OUT = {};
/** Is he untouchable in a roll that was under way as the blow landed, `ago` s ago? (One begun after it has gone by earns nothing.) */
const rolling = (p, ago) => p?.state === 'roll' && !!p.isInvulnerable?.() && !(p.stateT < ago);
/**
 * Has the hero `p` rolled out of the way of beat `b`, which had him on its line at its glint? Then where the blow still counts him
 * (on that line, as far along it as he is now), else null: it is judged there, and the roll's own rules say what it is
 * worth (a perfect dodge begun in the last 0.2 s, else a plain one). Only while the roll makes him untouchable, so it can
 * never hurt him.
 */
export function rolledOut(b, t, s, p) {
  return s && b._spot && t >= b.flash && rolling(p, t - b.impact) ? lineSense(b, t, s, OUT) : null;
}
/** The same for a beam, whose own code judges it: lit `ago` s ago, from (x, z) along (dx, dz), `len` m long. One it could not
 *  have reached (he rolls behind the cover that stops it) earns him nothing. */
export function rolledOff(b, p, ago, x, z, dx, dz, len) {
  return commitOn() && !!b?._spot && rolling(p, ago) && (p.position.x - x) * dx + (p.position.z - z) * dz <= len + (p.radius ?? 0.45);
}
