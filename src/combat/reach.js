// THE REACH (`?reach=0|a`, the Lab's `reach` row; ADR-304). The owner, 2026-11-29: no boss blow may hit the hero
// while the drawn weapon, fist, foot, jaws, claw or tail is visibly short of him. Measured first (the reach audit,
// tests/integration/reachAudit.mjs: every boss, every move, every beat, every phase, on the hero standing where the
// last blow's knockback left him and blocking, from the near edge, the middle and the far edge of the zone): the
// gap on the frozen frame of each landed blow between the drawn striker and the hero's drawn body. What it found:
//   the wrong striker   the contact pass (combat/contact.js) and its reach read the boss's MAIN blade for every
//                       blow: the Starless Lord's off-hand cuts, his staff's second blade, a swordsman's kicks
//                       were posed and reached for with a blade that was not striking
//   the hero knocked on a string's later blow still hits a hero its first blow threw out of its own reach
//   the zone too big    a hit zone that reaches past the drawn limb by more than the reach pass can close
// With it on (`a`, the default; `b` = `a` and the wyrm's, opt-in): the striker is the one that strikes (duelist.strikeSeg: a kit says which), and the move data
// of each such beat is mended from REACH_FIX (reachTuning.js): a longer follow-through step (`close`) or dash where
// he must carry after the hero, a lighter knockback where the string's own reach cannot follow it, a zone trimmed to
// what the limb draws. `0`: every move and every pose as before. The data is mended in place (the beat objects keep
// their identity) and restored when the mode is switched back, live.
//
// Surface: reachMode(), reachOn() (`a` or `b`), reachWyrm() (`b`), setReachMode(m), REACH_IDS, REACH_DEFAULT; registerReach(boss, MOVES) (each boss's
// moves.js, once per move table it builds); reachFixed(boss) (the beats mended, for the tests).

import { REACH_FIX } from './reachTuning.js';

const IDS = ['0', 'a', 'b'];
export const REACH_IDS = IDS;
export const REACH_DEFAULT = 'a';
// (the game: the default; the headless suites: off, as the contact pass's (ADR-259), unless GCD_REACH or a scenario
// asks: the reach audit and its bars switch it on themselves)
let mode = typeof location !== 'undefined' ? REACH_DEFAULT : '0';
{
  let q = null;
  try {
    q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('reach') : null;
  } catch {
    q = null;
  }
  // (the headless suites: GCD_REACH=0 plays a whole run as before, as motionFix.js reads GCD_NOFIX)
  q ??= globalThis.process?.env?.GCD_REACH ?? null;
  if (q && IDS.includes(q)) mode = q;
}
export const reachMode = () => mode;
export const reachOn = () => mode === 'a' || mode === 'b';
/** `b`: `a`, and the Cinder Wyrm's drawn-size spheres, aimed rakes and drawn tail (dragon/tuningReach.js): opt-in until
 *  its AI throws each attack only where the drawn part reaches (today it picks some further out: they would miss). */
export const reachWyrm = () => mode === 'b';

// the fields a fix may set: numbers, or (zone, dash) objects merged over the beat's own
const NUM = new Set(['close', 'knockback']);
const OBJ = new Set(['zone', 'dash', 'flit', 'blink']);
const tables = []; // { boss, MOVES }
const saved = new Map(); // beat object → { field: its own value (undefined: it had none) }

function apply(boss, MOVES) {
  const F = REACH_FIX[boss];
  if (!F) return 0;
  let n = 0;
  for (const [name, beats] of Object.entries(F)) {
    const def = MOVES?.[name];
    if (!def?.beats) continue;
    for (const [i, fix] of Object.entries(beats)) {
      const raw = def.beats[+i];
      if (!raw) continue;
      for (const b of Array.isArray(raw.pick) ? raw.pick : [raw]) {
        if (saved.has(b)) continue; // (a beat shared by two moves or two tables: mended once)
        const was = {};
        for (const [k, v] of Object.entries(fix)) {
          if (!NUM.has(k) && !OBJ.has(k)) continue;
          was[k] = Object.prototype.hasOwnProperty.call(b, k) ? b[k] : undefined;
          b[k] = OBJ.has(k) ? { ...(b[k] ?? {}), ...v } : v;
        }
        saved.set(b, was);
        n++;
      }
    }
  }
  return n;
}

function restoreAll() {
  for (const [b, was] of saved) {
    for (const [k, v] of Object.entries(was)) {
      if (v === undefined) delete b[k];
      else b[k] = v;
    }
  }
  saved.clear();
}

/** A boss's move table (call once per table, as it is built): mended now if the reach is on. */
export function registerReach(boss, MOVES) {
  if (!MOVES || tables.some((t) => t.MOVES === MOVES)) return;
  tables.push({ boss, MOVES });
  if (reachOn()) apply(boss, MOVES);
}

/** '0' (as before) or 'a'. Re-mends or restores every registered table now. False for an unknown mode. */
export function setReachMode(m) {
  if (!IDS.includes(m)) return false;
  if (m === mode) return true;
  mode = m;
  restoreAll();
  if (reachOn()) for (const t of tables) apply(t.boss, t.MOVES);
  return true;
}

/** How many beats are mended for `boss` now (0 with the reach off). */
export function reachFixed(boss) {
  let n = 0;
  for (const t of tables) {
    if (t.boss !== boss) continue;
    for (const def of Object.values(t.MOVES)) for (const raw of def?.beats ?? []) for (const b of Array.isArray(raw.pick) ? raw.pick : [raw]) if (saved.has(b)) n++;
  }
  return n;
}
