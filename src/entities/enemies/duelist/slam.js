import { clamp } from '../../../core/math.js';
import { BLOW } from '../../../world/breakTuning.js';
import { lookOf } from './lookSwitch.js';
import { DUEL_SLAM } from './worldTuning.js';

// THE SLAM (`?slam=0|a`, ADR-arena-throws; on by default, the owner's pick: PICKED.slam). The hero's charged cleave
// (ADR-118) and the last blow of his riposte throw a duelist back a few metres along the blow; a piece of the
// set's `breakables` in the way takes his body (world.destructibles.sweep, a blunt blow at his back's height,
// felled AWAY from the hero, by 'player': a piece he fells never lands on the hero), the floor keeps the furrow
// of his feet and a mark where he struck (world.groundBlow), and he gets a short extra stagger for it. A piece
// that breaks lets him through (he keeps `through` of the rest of the throw); one that holds stops him and he
// rebounds off it.
//
// Fairness (COMBAT.md "The slam"): only a blow that already staggered him throws him (a fresh 'stagger' this
// very hit: his recovery, his footwork or a crushed guard; a windup's armour is untouched, so no tell is cut
// short), and the throw is the stagger's own root motion (it replaces its 0.7 m step back). No camera snap or
// rotation: the crash is a short hit-stop and a shake.
//
//   slamOn()                         is the switch on (read live)
//   slamStart(d, slam, dx, dz)       after takeHit chose his reaction: `slam` 0..1 the blow's strength (the
//                                    cleave's charge; 1 the riposte), (dx, dz) the blow's way (unit). True
//                                    when he was thrown
//   slamStep(d, R, dt)               the brain's reaction step while `R.throw` runs (brain._react)
//
// Nothing of it exists with the switch off: no record, no call into the world, the stagger as before.

/** The slam's option, read live: 'a' (on, the owner's pick) | '0' (off). */
export const slamMode = () => lookOf('slam', '0');
export const slamOn = () => slamMode() !== '0';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const lerp = (a, b, t) => a + (b - a) * t;
const tun = (d) => (d.T?.slam ? (d._slamT ??= Object.freeze({ ...DUEL_SLAM, ...d.T.slam })) : DUEL_SLAM);

/**
 * Throw him (see the header). Only when the switch is on, the blow has a strength, and this hit has just put
 * him into a fresh stagger. Returns true when he was thrown.
 */
export function slamStart(d, slam, dx, dz) {
  if (!(slam > 0) || !slamOn()) return false;
  const B = d.brain, R = B?.react;
  if (d.mode !== 'react' || !R || R.kind !== 'stagger' || R.t > 0 || R.throw) return false;
  if (!Number.isFinite(dx + dz) || dx * dx + dz * dz < 1e-6 || fin(d.position?.y) > 0.2) return false;
  const S = tun(d), k = clamp(slam, 0, 1), l = Math.hypot(dx, dz);
  R.travel = 0; // (the throw is his step back now)
  R.side = 0;
  R.throw = {
    k, dx: dx / l, dz: dz / l, dist: lerp(S.dist[0], S.dist[1], k), T: S.time, t: 0, u: 0,
    x0: d.position.x, z0: d.position.z, src: d.game.world?.destructibles?.swing?.() ?? 0,
    crashed: false, piece: null, broke: false, bounce: false, done: false,
  };
  return true;
}

/** One step of the throw (brain._react calls it before the reaction's own travel; `R.throw` is set). */
export function slamStep(d, R, dt) {
  const Th = R.throw;
  if (!Th || Th.done || !(dt > 0)) return;
  const S = tun(d);
  Th.t += dt;
  const k = clamp(Th.t / Th.T, 0, 1), want = 1 - (1 - k) ** S.ease;
  const step = (want - Th.u) * Th.dist;
  Th.u = want;
  const x0 = d.position.x, z0 = d.position.z;
  let turned = false;
  if (step > 0) {
    const tx = x0 + Th.dx * step, tz = z0 + Th.dz * step;
    turned = !Th.crashed && !Th.bounce && crashTest(d, R, Th, S, x0, z0, tx, tz) && Th.bounce;
    // (a piece that held turned the throw round: this frame's step is spent against it, the bounce starts next)
    if (!turned) d.moveBy(tx - x0, tz - z0);
  }
  if (k >= 1 && !turned && !Th.done) end(d, Th, S);
}

/** The path from (x0, z0) to (tx, tz): a piece of the set on it takes his body. True when he crashed. */
function crashTest(d, R, Th, S, x0, z0, tx, tz) {
  const W = d.game.world, D = W?.destructibles;
  if (!D?.sweep) return false;
  const r = fin(d.T?.radius, 0.6) + S.pad;
  const n = D.sweep(x0, z0, tx, tz, r, lerp(S.power[0], S.power[1], Th.k), {
    kind: BLOW.BLUNT, by: 'player', dx: Th.dx, dz: Th.dz, y: S.y, src: Th.src,
  });
  const st = D.struck;
  if (!(n > 0) || !st || !(st.n > 0)) return false;
  Th.crashed = true;
  Th.piece = st.held ?? st.list?.[0]?.b ?? null;
  Th.broke = !st.held && st.broke > 0;
  // the floor where he struck, the beat of it (a short freeze and a shake: no snap, no turn of the camera)
  W.groundBlow?.(d.position.x, d.position.z, { kind: 'slam', power: S.mark, r: 1.2, dx: Th.dx, dz: Th.dz, by: 'player' });
  d.hitstop?.(S.stop, 0.05);
  d.game.shake?.(S.shake);
  // his body snaps forward off the piece (the react layer: a blow into his back), the stagger starts over
  if (S.jolt > 0 && d.hitReact?.hit) {
    d.hitReact.hit({ k: S.jolt, part: 'body', point: null, cut: { x: -Th.dx, z: -Th.dz }, dir: { x: -Th.dx, z: -Th.dz }, thrust: 0, heavy: true, crit: false, reel: 0, skid: 0, moved: { x: 0, z: 0 } });
  }
  const B = d.brain;
  R.t = 0;
  R.moved = 0;
  R.extra = S.extra;
  B?._play?.(R.clip, S.blend); // (eased into: a quick cut back to the stagger's first key popped his sword arm 27 cm in a frame)
  d.emit?.('dragon:stagger');
  if (Th.broke) {
    // through it: what is left of the throw, shortened
    const done = Th.u * Th.dist;
    Th.dist = done + (Th.dist - done) * S.through;
  } else {
    // it held: he rebounds off it (toward the hero, a short way), the furrow ends here
    skid(d, Th, S);
    Th.bounce = true;
    Th.dx = -Th.dx;
    Th.dz = -Th.dz;
    Th.dist = S.bounce;
    Th.T = S.bounceT;
    Th.t = 0;
    Th.u = 0;
    Th.x0 = d.position.x;
    Th.z0 = d.position.z;
  }
  return true;
}

/** The furrow his feet left from where the throw (or its last leg) started to where he is. */
function skid(d, Th, S) {
  const W = d.game.world, x = d.position.x, z = d.position.z;
  const len = Math.hypot(x - Th.x0, z - Th.z0);
  if (!(len >= S.skidMin) || !(S.skid > 0)) return;
  W?.groundBlow?.(Th.x0, Th.z0, { kind: 'dash', power: S.skid, r: 0.6, dx: (x - Th.x0) / len, dz: (z - Th.z0) / len, len, by: 'player' });
}

function end(d, Th, S) {
  Th.done = true;
  if (!Th.bounce) skid(d, Th, S);
}
