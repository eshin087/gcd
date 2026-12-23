import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';

// THE FIGHTERS SET APART (`?apart=0|a|b`, the Lab's LOOKS row; ADR-fighters-apart). The owner, 2026-12-22: "good visual
// and combat clarity". Filmed at the game camera (eleven fights, 2026-12-22), the hero and nine of the bosses print at the
// same brightness and stand on top of each other in reach, so an arm drawn back in front of the other's cloak is lost;
// and the brightest thing on screen is the scenery (the courtyard's pillars, the crossing's kerbs, the parked cars).
// The Cinder Wyrm, the house style's own reference, reads at once: a lit body, a dark hero in front of it.
//   a   the boss lit: his dark letters brighter, in his own colours and with his own shading (a letter that is bright
//       already stays as it was, so nothing of him glows); a dark gap cut into them where the hero stands in front of
//       him (the hero has that gap against the world already), and one round him against the world
//   b   a, and the scenery's light turned down while a boss is fought (the ground, the props, the trees; never fire, a
//       spell, a glint, a spark or a blade's trail: those are drawn after it)
// The hero, the wyrm's own level and every effect print as before. Only the art pass reads this (pipeline.js uApart), so
// nothing the game measures moves. '0' = as before, to the pixel.

/** The options: `edge` how dark the gaps are (0..1), `world` the scenery's light left, `grey` how far its colours drain. */
export const APART = Object.freeze({
  a: Object.freeze({ edge: 0.85, world: 1, grey: 0 }),
  b: Object.freeze({ edge: 0.85, world: 0.6, grey: 0.15 }),
});

/** level id -> its boss's letters: `gain` x the light of the dark ones, `sat` x their own colour. By how dim he prints
 *  beside the hero (measured on held frames): the darkest are lifted most; white hair and gold need little. A level
 *  without a row is left alone: the wyrm's. */
export const APART_BOSS = Object.freeze({
  ash: Object.freeze({ gain: 3.2, sat: 1.35 }),
  starless: Object.freeze({ gain: 2.8, sat: 1.7 }),
  ring: Object.freeze({ gain: 3.4, sat: 1.35 }),
  fox: Object.freeze({ gain: 2.4, sat: 1.3 }),
  grove: Object.freeze({ gain: 3.2, sat: 1.35 }),
  code: Object.freeze({ gain: 3.6, sat: 1.4 }),
  city: Object.freeze({ gain: 2, sat: 1.1 }),
  veil: Object.freeze({ gain: 2.6, sat: 1.35 }),
  foundry: Object.freeze({ gain: 3.6, sat: 1.35 }),
  interchange: Object.freeze({ gain: 1.8, sat: 1 }), // (the Hauler: the creatures' letters)
});

/** The light (0..1) a lifted letter comes up to: at it and over a letter stays as it was. */
const FULL = 0.7;
/** Seconds the light takes to come up as the fight starts, and to go back after it. */
const EASE = [0.7, 1.2];

/** The option drawn now, or null. */
export const apartLook = () => APART[lookOf('apart', '0')] ?? null;

/**
 * Once a frame (main.js, before the picture is drawn), from the art pass's uniforms and the game: the light comes up while a boss
 * is fought and goes back after it. In real time (a hit's freeze never holds it half way), but behind the pause menu it waits as
 * it is: no time passes for it there.
 */
export function apartFrame(st, u, game, id) {
  if (u?.uApart) apartStep(st, u.uApart.value, u.uApart2.value, id, game.state === 'boss', game.state === 'paused' ? 0 : game.frameDt);
}

/**
 * The step itself, `dt` s of it: the art pass's two vectors. `U1` = (his letters' gain, their
 * colour, the gaps' darkness, the scenery's light), `U2` = (the scenery's grey, a creature boss's gain, 1 / FULL, 1 while
 * any of it is up). `st.k` keeps how far the look is in (0..1). With the switch at '0' the shader skips all of it.
 */
export function apartStep(st, U1, U2, id, fighting, dt) {
  const A = apartLook(), B = APART_BOSS[id];
  if (!A || !B) st.k = 0;
  else if (dt > 0) st.k = Math.min(1, Math.max(0, (st.k || 0) + (fighting ? dt / EASE[0] : -dt / EASE[1])));
  const k = st.k * st.k * (3 - 2 * st.k);
  if (!(k > 0)) {
    U1.set(1, 1, 0, 1);
    U2.set(0, 1, 1 / FULL, 0);
    return;
  }
  const gain = 1 + (B.gain - 1) * k;
  U1.set(gain, 1 + (B.sat - 1) * k, A.edge * k, 1 + (A.world - 1) * k);
  U2.set(A.grey * k, id === 'interchange' ? gain : 1, 1 / FULL, 1);
}
