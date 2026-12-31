import { createDuelPoses } from '../duelist/poses.js';
import { GUARD, CLIPS } from './poses.js';
import { boostLoco } from './posesBoost.js';
import { reachedAll, whole, OPEN } from './drawnPose.js';
import { meleeKeys } from './drawnMelee.js';
import { boostKeys } from './drawnBoost.js';
import { arsenalKeys } from './drawnArsenal.js';
import { terrainKeys, bothHands } from './drawnTerrain.js';
import { Errands } from './drawnFeet.js';
import { changeKeys } from './drawnChanges.js';
import { entranceKeys } from './drawnEntrance.js';
import { Strides } from './drawnWalk.js';
import { Flight } from './drawnFlight.js';
import { Guns } from './drawnGuns.js';
import { LeftHand } from './drawnHands.js';

// ANSELM, DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): the guard and the keys of the body he is drawn with. The fight
// reads the old ones, so nothing here moves a number of it. The keys themselves are in the files beside this one, by move file:
// drawnMelee.js, drawnBoost.js, drawnArsenal.js, drawnTerrain.js; how they are worked out, drawnPose.js.
//
// His arms: the fight's animator gives way past 78 % of an arm's length, so no blow of his ever had a straighter elbow than ~130
// degrees. The drawn arms open (`OPEN`), and every key that is not drawn anew has its hands put where the old arms had them
// (`reached`).

/** His guard: the same stance and the same hands, the elbows down and in under them, the wrists straight, a fist's grip upright. */
export const GUARD_D = Object.freeze(whole(GUARD, { rP: [-0.5, -0.85, -0.15], lP: [0.5, -0.85, -0.1], hdY: GUARD.hdY, hdX: GUARD.hdX, rK: GUARD.rK, lK: GUARD.lK }));

const D = createDuelPoses(GUARD_D, { breath: { k: 0.5, period: 4.6 }, run: { hand: [0.06, -0.2, 0.1], pole: [-0.8, -0.5, -0.3], blade: [0, 0.3] } });

/** The pose table of the drawn body (the kit's `drawnPoses`). */
export const DRAWN_POSES = Object.freeze({
  loco: (p, A) => {
    D.duelLoco(p, A);
    if (A.flight) A.flight.pose(p, A);
    else boostLoco(p, A?.player);
  },
  duel: (p, A) => {
    D.POSES.duel(p, A);
    A.longWalk?.pose(p);
    A.errands?.pose(p);
    A.guns?.pose(p);
  },
});

const MELEE = meleeKeys(GUARD_D), BOOST = boostKeys(GUARD_D, MELEE.tools), ARSENAL = arsenalKeys(GUARD_D, MELEE.tools, BOOST.tools);
const TERRAIN = terrainKeys(GUARD_D, MELEE.tools, BOOST.tools, ARSENAL.tools), CHANGES = changeKeys(GUARD_D, MELEE.tools, BOOST.tools);
const DRAWN_CLIPS = { intro: entranceKeys(GUARD_D, MELEE.tools) };

/** realise.js `drawn` for the table of moves `MOVES`: the moves drawn anew, every other key with its hands where they were. */
export function drawnFor(MOVES) {
  const own = { ...MELEE.moves, ...BOOST.moves, ...ARSENAL.moves, ...TERRAIN.moves, ...CHANGES }, moves = {};
  for (const [name, def] of Object.entries(MOVES)) {
    const m = own[name] ?? {}, beats = { ...m.beats }, n = def.beats.length - 1;
    // (a move whose beats are one kind: `each`, and `last` for the one that ends it)
    if (m.each) for (let i = 0; i <= n; i++) beats[i] ??= i === n && m.last ? m.last : m.each;
    moves[name] = { beats, recovery: m.recovery ?? (def.recoveryKeys ? (k) => reachedAll(k) : null) };
  }
  return { set: () => D, each: (old) => reachedAll(old), moves };
}

/** The drawn twin of a reaction clip. */
export function drawnClip(name, clip) {
  const c = CLIPS[name];
  if (!c) return null;
  return D.compileClip((DRAWN_CLIPS[name] ?? reachedAll(c.keys)).map(([t, k]) => ({ t, ...k })), clip.dur, { hold: !!c.hold });
}

/** What the drawn animator has of its own (Duelist._drawnKit): its arms' soft end, unless the move asks for one, the strides of the
 *  Long Walk (drawnWalk.js), his jets between moves (drawnFlight.js) and what his guns do to him (drawnGuns.js). `D`: the drawn body. */
export function drawnOwn(D) {
  const B = D.B;
  let own = B.armSoft;
  B.longWalk = new Strides(D);
  B.flight = new Flight(D, BOOST.tools.STOP);
  B.guns = new Guns(D);
  B.handL = new LeftHand(D, B.guns);
  bothHands(D);
  B.errands = new Errands(D);
  Object.defineProperty(B, 'armSoft', { configurable: true, enumerable: true, get: () => (B.pieces?.poses ? own ?? OPEN : own), set: (v) => (own = v) });
}
