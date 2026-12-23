// Lu Wusheng, the Sheathed: his numbers (COMBAT.md → "The Sheathed"; ADR-144, ADR-145). Per-phase
// values are [P1, P2, P3]. Times in seconds, distances in metres. Guard, hit stun and footwork start
// from Shen Hui's (ashDisciple/tuning.js); what is his own is commented.
export const TUNING = {
  name: 'LU WUSHENG, THE SHEATHED',
  // (the bots, 2026-11-22, sheath.mjs STRATEGY: the god-mode mixed bot wins in 32 - 39 s, as on Shen Hui (33 - 39,
  // COMBAT.md "The reward order"); the parry bot 41 - 43 s, the dodge bot 66 - 76 s, the block-only bot 49 - 57 s)
  hp: 3000,
  // the Sheath / A Thumb's Width / the Held Breath
  phaseAt: [1, 0.66, 0.36],
  radius: 0.42,
  bound: 12.5,

  // ---- the form (ADR-252, `?sheathForm=a`; form.js): his arms' soft reach (anim.js armSoft, through kit.motion):
  // a thrust and a draw's cut end on an open arm (ARM_SOFT held every elbow under ~145°)
  form: { armSoft: [0.9, 0.99] },
  // ---- the readable pace (ADR-252, `?sheathPace=a`; pace.js): COMBAT.md rule 10's floor as held cocks
  pace: { first: 0.7, gap: 0.45, flashLead: 0.35 },

  // ---- tells (COMBAT.md "Core rules")
  weapon: 'sword', // what his blows sound like through the air (duelist/attackSound.js: dragon:attack)
  flashLead: 0.35, // (was 0.3: the cue 0.35 s before every blow, ADR-combat-standard)
  minFirstWindup: 0.42,
  minHitGap: 0.32,
  // the quick blow (`?sheathQuick=a`, ADR-223): snapped out of the carry with no gather, the stance its
  // tell; a white blow, its windup `fixed` (no phase makes it shorter) and never under flashLead (its glint
  // shows as it starts); exempt from minFirstWindup, close range only, never a link
  quick: { windup: 0.32, damage: 9, knockback: 0.6, band: [0, 2.2], cooldown: [6, 5, 4], weight: [1.1, 1.2, 1.3] },
  // harder means more pressure and more kinds of draw, never more damage: the draws are `fixed`
  windupScale: [1, 0.94, 0.92],
  recoveryScale: [0.95, 0.85, 0.8],
  close: { first: 3.0, next: 1.4, speed: 12 },

  posture: {
    max: [300, 340, 340],
    hit: { light: 5, heavy: 16 },
    guard: { light: 8, heavy: 20 },
    regenDelay: 2.5,
    regenRate: 20,
    breakTime: 3.2,
    breakCritMult: 1.5,
  },

  // ---- his guard: the scabbard (the engine's wards and deflects, drawn as lacquered wood)
  guard: {
    arc: 1.31,
    raiseDelay: 0.18,
    windupOpen: 0.55,
    counterChance: [0, 0.35, 0.7, 1],
    countWindow: 2.5,
    crushPoise: 48,
    clashStop: 0.07,
    deflectStop: 0.1,
    // (a draw's recovery, the re-sheathe, is open the whole way: its move's own `recoverOpen: 1`)
    recoverOpen: 0.5,
    evade: 0.45,
    wardLinger: 0.6,
  },
  trade: { posture: 1.5, push: 0.5 },
  camera: { within: 6.5, fade: 4, zoom: -6 },
  flinch: { breakOff: 2, window: 1.6, hitStun: 0.22 },
  hitStun: { light: { stop: 0.065, jolt: 0.65, push: 0.14, shudder: 0.045 }, heavy: { stop: 0.1, jolt: 1, push: 0.32, shudder: 0.07 }, critStop: 0.12, joltDecay: 5 },
  parts: { head: 1.3, body: 1, leg: 0.9 },
  execRange: 3.2,
  ghostepBehind: 1.5,
  execution: { damage: 260 },

  move: {
    walk: 2.0, // (a little slower than Shen Hui: he walks like a man with time)
    run: 5.6,
    sprint: 8.6,
    turn: [8, 9.5, 9.5],
    trackTurn: [14, 16, 16],
    band: [2.2, 4.4], // (he keeps a draw's distance)
    sprintAt: 6.5,
    near: 1.1,
    backChance: 0.3,
    backstep: { dist: 2.0, time: 0.36 },
    strafeSwitch: [0.9, 2.0],
  },
  idleGap: [[0.45, 0.85], [0.1, 0.26], [0.02, 0.08]],
  openingGap: [[0.12, 0.38], [0.08, 0.26], [0.08, 0.26]],
  chain: [0.4, 0.68, 0.9],
  // the director (duelist/brain.js header; COMBAT.md "The duelists' pressure"). He is deliberately slower
  // in cues a minute than Shen Hui (the draws' long windups): measured in sheath.mjs PACE
  pressure: {
    chainDepth: [4, 5, 7],
    chainRest: [[0.45, 0.75], [0.3, 0.5], [0.2, 0.4]],
    linkCut: 0.5,
    chainCut: 0.5,
    near: 3.3, far: 6, front: 0.9, behind: 2.2, away: 1.2,
    maxRun: [2, 3, 3], overRun: 0.1, sameCat: 0.7,
    floorAfter: [16, 13, 10], floorBoost: 1.8, floorForce: 2,
    seek: { max: 2.5, every: 9 },
    farDist: 6, closerBoost: 1.8,
    maxLive: [1, 1, 2],
    bias: { string: [1.4, 1.5, 1.6] },
    density: [1, 1.4, 1.6],
    mixed: 0.1,
    holdGap: 5,
    guard: { sep: 0.3, margin: 0.06, maxHold: 0.5, maxDelay: 0.9, horizon: 1.4, pad: 0.12 },
    // what sheath.mjs PACE asserts (a steady defender that guards white and blue, rolls red, black and the
    // draws; the hero roaming 2.5 - 9 m; 60 s a phase). Measured 2026-11-22, seeds 4242 / 7 / 99 / 1337 / 2024:
    // P1 52.9 - 58.5 cues a minute (mean 56.2), P2 64.7 - 76.3 (71.2), P3 71.0 - 84.8 (77.3); P2 / P1 1.13 -
    // 1.35 per seed, P3 / P2 0.93 - 1.28 per seed and 1.09 in the mean; longest gap 3.30 / 2.97 / 2.77 s; 0
    // conflicts. Slower than Shen Hui (77 / 92 / 100) on purpose: the draws' long windups. At 60 s a phase one
    // seed's phase 3 can dip under its phase 2 (a run of draws and their caught recoils): the per-seed ramp
    // floor is 0.9, the mean's 1.04
    // (2026-11-29, ADR-316, the dense grove `e`: the meter fights in the real grove, and the dense grove has no
    // colliders (a body walks through the bamboo), so the seeded fights changed: the defender roams further and in
    // phase 3 he draws more (12.0 draws a minute against 6.7 in the grove before; each a long windup). Seeds 4242 /
    // 7 / 99: P1 56.0 / 60.9 / 53.9 (mean 56.9, was 50.9), P2 62.6 / 71.6 / 66.2 (66.8, was 72.2), P3 65.4 / 70.0 /
    // 69.8 (68.4, was 79.1); longest gap 3.05 s. The mean's phase 3 ramp 1.04 -> 1.02 (it reads 1.024); every
    // other floor as before)
    // (2026-12-22, ADR-boss-body, as Shen Hui's: thirty fights of 60 s a phase without the body behind his blows and with
    // it: 52.4 -> 52.5, 65.3 -> 63.8, 66.9 -> 67.8 cues a minute, one fight 4 either way; phase 3 over phase 2 x1.03 -> x1.06;
    // the longest gap 4.3 / 4.15 / 3.4 s. One fight's floors and ceilings are the worst of the sixty; `meanRate` and
    // `rampMean` hold the three fights' mean, two and a half of its own swings under the thirty's (phase 1 four: the three
    // fixed fights are slow ones, 47.0 without the body, 46.1 with it))
    meter: { ramp: [1, 0.99, 0.87], rampMean: [1, 1.05, 0.93], meanRate: [44, 58, 62], minRate: [40, 54, 58], maxGap: [4.4, 4.2, 3.5] }, // (2026-12-04, ADR-combat-standard: re-read at the readable pace; was rampMean P3 1.02, minRate [49, 59, 65])
  },
  punish: { weight: 4 },

  fullDeflect: { minHits: 4, posture: 70 },
  // (no blade lock: a scabbard does not lock; kept for the engine's shape, no beat is marked `lock`)
  lock: { start: 0.5, push: 0.085, decay: [0.32, 0.38, 0.38], dur: 2.6, hold: 0.6, posture: 110, shove: { damage: 12, knockback: 2.6 }, camera: { zoom: -7, weight: 0.55 } },
  mikiri: { posture: 130 },
  cinematic: { zoom: -10, weight: 0.6, slowmo: 0.28, dur: 0.9 },
  damageScale: 1,

  // ---- the transitions: one red ring blow each
  transition: { ringRadius: 6, damage: 10, knockback: 6 },
  heldBreath: { ringRadius: 6.5 },

  // ---- THE DRAW (ADR-144): one rule for the whole fight (COMBAT.md "The Sheathed")
  draw: {
    // (2026-11-29, ADR-316: the owner, "remove the 1 shot attacks from this boss as its not fun") an unanswered
    // draw is his heaviest blow and a knockdown, not a kill. `lethal: true` (the Lab's switch) gives back the
    // kill: maxHp × 1.5
    lethal: false,
    damage: 75, // of the hero's 160: about half
    knockdown: true,
    caught: 1.5, // s a parried draw recoils him (a parried blow: 1.0)
    wait: 0.6, // s a draw waits at the cock for a hero who cannot answer (knocked down, staggered, guard-open), then feints
    afterBlock: 1.1, // s: no draw is cued sooner than this after a blocked one
    // the sheath's thresholds on a draw beat (u of the windup, 1..2 past the impact): the right hand
    // takes the hilt at `grip`, the blade is out at `out`; the re-sheathe's click at `home` of the
    // recovery, the sword passed back to the right hand at `handOff`
    grip: 0.3,
    out: 0.995,
    home: 0.8,
    handOff: 0.95,
  },
  // the cut's line and the grove (fx.js; read where DUEL_WORLD is): power in POWER units
  world: {
    per: 40, red: 1.25, crescent: 0.35, bolt: 1.5, grip: 3,
    draw: 1.2, // the blade's own part: fells wood, chips stone
    wake: 0.55, // the pale line past the hero: it cuts bamboo, not the hero
    wakeLen: 10,
    wakeW: 0.5,
    cutY: 1.15,
    ring: 1.0, // The Held Breath: every stalk within ringR falls on the click
    ringR: 9,
    late: 0.8, // the hanging cuts
    mark: 1.1, // the cut's gash on the floor (world.groundBlow `cut`: one clean line the length of the cut)
    // THE FAN (ADR-316, fan.js; the owner: every sword draw throws the big slash that cuts down the bamboo
    // behind it, and most of the grove is down by the end of a fight). Past the blade's end the cut flies on
    // `len` m as a crescent `w0` m to each side at its start and `w1` at its end (by phase: lanes in phase
    // 1, wide swaths in 2, the grove laid open in 3). On the click the wood inside it is cut along one
    // slanting plane (`y` m at its middle line, `tilt` m per m across, either way), the front running out
    // at `speed` m/s as a chevron (its ends `bulge` x its half-width behind its middle), each half falling
    // `splay` rad out to its own side. `power` on wood only; `step` m of front a sweep at most
    fan: {
      on: true, len: [15, 20, 25], w0: 0.9, w1: [2.6, 4.4, 6.4], speed: 30, y: [0.8, 1.6], tilt: [0.1, 0.2], bulge: 0.35, splay: 0.55, power: 0.6, step: 1.1,
      // THE AIR OF EVERY OTHER BLOW (ADR-316, the owner: "do that for all the boss's moves"; fan.js blow): a pulse
      // past the blow's zone of its damage x `perDmg` m (a red or black blow x `redK`), within `min` .. `max`,
      // x `phaseK`; a sector's fan opens to `wideK` x its angle's spread (at most `wideMax` m a side), a thrust's
      // is `lineW` a side; a ring runs out at `ringSpeed`, `ringK` of a fan's reach past its zone (at most `ringMax` m). A blow at the feet cuts at `lowY` m. `amp`: how far
      // the dense grove's canes bend as it passes (m, at a blow that reaches 8 m or more)
      pulse: { perDmg: 0.42, redK: 1.3, min: 3.5, max: 15, phaseK: [1, 1.2, 1.4], wideK: 0.7, wideMax: 4.5, lineW: 1.2, speed: 26, ringSpeed: 22, ringK: 0.35, ringMax: 4.5, lowY: [0.3, 0.6], amp: 1.4 },
    },
  },
  // the hanging cuts (lateCuts.js, phase 3's The Sound Arrives Late): lines of heat across the arena
  late: { len: 14, w: 1.0, count: [3, 4], first: 1.0, gap: 0.7, damage: 24, knockback: 2.2, lead: 0.3 },

  wakeRadius: 9,
};

/** Value for the phase (1-based) from a per-phase array, or the value itself. */
export function perPhase(v, phase) {
  return Array.isArray(v) ? v[Math.min(v.length, Math.max(1, phase)) - 1] : v;
}
