// How each kind of shot is made (ADR-shot-cut), for what is drawn of it once the blade has had it (pieces.js). `fire`: the fire field's kind it
// burns in (his own colour is the void slot's; K_STEEL: no fire in it at all); `r` m its half's radius, `body` / `heart` the heat of its fire and of its white
// middle, `gobs` how many burning bits a cut throws, `burst` x its landing. `shape`: 'half' a ball | 'arc' a ring | 'bow' a blade of air | 'lump' broken stone.
import { K_FIRE, K_RED, K_STEEL, K_VOID } from './ink.js';

const row = (fire, r, body, heart, gobs, burst, shape = 'half') => Object.freeze({ fire, r, body, heart, gobs, burst, shape });

export const LOOK = Object.freeze({
  // Tian Lei
  blast: row(K_VOID, 0.62, 0.92, 1.2, 0, 0.95),
  disc: row(K_VOID, 0.85, 0.9, 1.2, 0, 0.95, 'arc'),
  // the Cinder Wyrm
  ember: row(K_FIRE, 0.5, 0.9, 0, 4, 0.6),
  redOrb: row(K_RED, 0.66, 0, 0, 0, 0.85), // (letters, as in flight: `_orb`)
  fireball: row(K_FIRE, 0.6, 0.74, 0, 5, 1.3), // (as large as it is seen in flight)
  // the Ash Disciple's sword qi, the Starless Lord's crescents, and the wall of force from his palm
  bow: row(K_STEEL, 0.95, 1.15, 0, 0, 0.6, 'bow'),
  push: row(K_STEEL, 1.7, 1, 0, 0, 0.7, 'bow'),
  // a stone torn out of the floor; a piece of the world
  rock: row(K_STEEL, 0.42, 0.55, 0, 0, 0.9, 'lump'),
  chunk: row(K_STEEL, 0.5, 0.5, 0, 0, 1.1, 'lump'),
  // Xin Yi: a slug of his guns, one of the heavy ones, the bolt out of his palm
  slug: row(K_VOID, 0.3, 0.95, 1.2, 0, 0.5),
  bigSlug: row(K_VOID, 0.42, 0.95, 1.3, 0, 0.8),
  bolt: row(K_VOID, 0.46, 0.92, 1.2, 0, 0.8),
  // the Hauler: a round, a missile, the tank's shell
  round: row(K_FIRE, 0.26, 1, 0, 0, 0.45),
  missile: row(K_FIRE, 0.46, 0.85, 0, 4, 1.1),
  shell: row(K_FIRE, 0.62, 0.85, 0, 6, 1.4),
  // Wen Yao's pearl; Bai Wuji's crimson point
  pearl: row(K_VOID, 0.42, 0.95, 1.3, 0, 0.9),
  cast: row(K_VOID, 0.4, 0.95, 1.3, 0, 0.9),
  // the Lord's own sword (never cut)
  glaive: row(K_STEEL, 0.6, 1, 0, 0, 0.8, 'bow'),
});
