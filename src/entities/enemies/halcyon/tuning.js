import { PLAYER_SCALE } from '../../player/model.js';
import { DUEL_WORLD } from '../duelist/worldTuning.js';
import { BEAM_TUNING } from '../ascendant/tuningBeam.js';

// Halcyon, the Last Saviour's numbers (ADR-160; COMBAT.md → "Halcyon"). Started from Tian Lei's (the
// closest relative: a bare-handed fighter with beams and thrown terrain; ascendant/tuning.js says why
// each shared number is what it is) and the Thousand-Body Fox's one-bar structure; changed where he is
// someone else: one bar, three phases, flight, his eyes, the city.
// Per-phase values are [P1, P2, P3]. Times in seconds, distances in metres.
export const TUNING = {
  name: 'HALCYON, THE LAST SAVIOUR',
  // the bar: sized so the fencing bot wins in about 150 - 210 s (tests/integration/city.mjs WIN); halved for the
  // owner's ceiling (2026-11-30: "beat a boss in 3 mins when played well"): 14000 took the bench's good human 351 - 354 s
  hp: 7000,
  phaseAt: [1, 0.66, 0.33],
  radius: 0.45,
  scale: PLAYER_SCALE * 1.12,
  bound: 13.5,

  // ---- tells (PBZ pace; Tian Lei's)
  flashLead: 0.35, // (was 0.26: the cue 0.35 s before every blow, ADR-combat-standard)
  minFirstWindup: 0.45,
  minHitGap: 0.34,
  windupScale: [1, 0.93, 0.86],
  // the readable pace (ADR-254, `?halPace=a`, pace.js): a move's first blow >= `first` s (x windupScale),
  // its later blows >= `gap` s apart, the cue `flashLead` s before the impact; the time is a held cock
  pace: { first: 0.7, gap: 0.45, flashLead: 0.35 },
  recoveryScale: [0.95, 0.88, 0.78],
  close: { first: 3.2, next: 1.6, speed: 14 },
  // (the strike builders' reach: ascendant/moves.js reads ITS tuning's; these are his for his own zones)
  reach: { fist: 1.7, kick: 2.1, line: 2.2, lineW: 0.8 },
  // ---- his reworked motion (ADR-225, `?halMotion=a`; halcyon/motion.js): a builder's blow is aimed down
  // at the hero (the striking hand `aim.hand` m lower, the body pitched `aim.pitch` rad over it) and his
  // root dips from the hover to `dip` m through the strike (from `from` of the windup, back up by the
  // follow-through's end: flight.js _want); his arms open at the end of a blow as Tian Lei's
  // (`armSoft`, ADR-162: at ~130° the elbow read as a short, crooked arm), his kicks keep a little bend
  // ---- the snap blows (ADR-225, with `?halMotion=a`): white, from his guard, a short unscaled windup
  // (ascendant/tuning.js snap says why each number is what it is)
  snap: { windup: 0.3, damage: 8, close: 0.6, band: 2.4, cooldown: 5, recovery: 0.5, min: 0.28, maxDamage: 10 },
  motion: {
    dip: 0.2, from: 0.45, aim: { hand: -0.12, pitch: 0.1 }, armSoft: [0.93, 0.99], legSoft: [0.9, 0.985],
    // ---- the flier's limbs (ADR-254, `?halMotion=b`; limbs.js says why each is what it is). A straight
    // blow's hand `reach` x the arm out on the line from its shoulder to `aim` (his model space at the dip:
    // the hero's upper chest before him), a kick's foot `leg` x the leg, a hook / uppercut's hand `bent` x
    // the arm; the legs `k` x the leg from the hip, `trail` rad back from straight down (+ the body's
    // pitch), right / left; the pass level at `fly.pitch`, his root at `passY` m through it; the animator
    // opened further (armSoft / legSoft in place of the two above; kickStretch: Xin Yi's, ADR-221)
    b: {
      reach: 1.08, leg: 1.05, bent: { hook: 0.8, uppercut: 0.82 }, aim: { y: 0.86, z: 1.4 },
      legs: { coil: { k: [0.9, 0.95], trail: [0.14, 0.3] }, hit: { k: [0.95, 0.985], trail: [0.32, 0.5] } },
      hover: { k: [0.9, 0.985], trail: [0.1, 0.26] },
      fly: { pitch: 1.35, k: [0.96, 0.99] }, launch: { k: [0.8, 0.88], trail: [0.25, 0.5] }, passY: 0.3,
      armSoft: [0.96, 0.998], legSoft: [0.95, 0.998], kickStretch: [0.62, 0.86, 0.3, 0.28, 0.5],
    },
  },

  // ---- posture
  posture: {
    max: [1100, 1250, 1400],
    hit: { light: 5, heavy: 16 },
    guard: { light: 8, heavy: 20 },
    regenDelay: 2.4,
    regenRate: 20,
    breakTime: 3.4,
    breakCritMult: 1.5,
  },
  guard: {
    arc: 1.31, raiseDelay: 0.16, windupOpen: 0.55, counterChance: [0, 0.35, 0.7, 1], countWindow: 2.5,
    crushPoise: 48, clashStop: 0.07, deflectStop: 0.1, recoverOpen: 0.55, evade: 0.4, wardLinger: 0.6,
  },
  trade: { posture: 1.5, push: 0.5 },
  camera: { within: 6.5, fade: 4, zoom: -6 },
  flinch: { breakOff: 2, window: 1.6, hitStun: 0.22 },
  hitStun: { light: { stop: 0.065, jolt: 0.65, push: 0.14, shudder: 0.045 }, heavy: { stop: 0.1, jolt: 1, push: 0.32, shudder: 0.07 }, critStop: 0.12, joltDecay: 5 },
  parts: { head: 1.3, body: 1, leg: 0.9 },
  execRange: 3.2,
  ghostepBehind: 1.5,
  execution: { damage: 260 },

  // ---- (ADR-295, `?halZip=a`) SUPER SPEED: his footwork's glide much faster (a blur between his blows,
  // the hero's sprint is 7.2 m/s), and on a long dash at him he rises off the street in an arc (`rise` m at
  // most, from `riseFrom` m/s, only while he is further than `far` m past his band: out of sword reach only
  // when he could not be reached anyway), flown pitched along his line like a flier (poses.js hoverLoco).
  // His blows, their windups, cues and zones are untouched; the circling stays inside his band.
  zip: {
    walk: 7, run: 22, sprint: 34, sprintAt: 4.2, turn: [14, 15, 16], trackTurn: [20, 22, 24],
    rise: 2.4, riseFrom: 12, riseK: 0.12, far: 1.2, lift: 7, fly: { from: 9, full: 22, pitch: 0.75 },
  },

  // ---- footwork: FLIGHT. He glides, he never walks (flight.js holds him at fly.hover between moves)
  move: {
    walk: 3.4, run: 8.5, sprint: 12, // (gliding: faster than the hero's 7.2 m/s sprint; kiting does not work)
    turn: [9, 10, 11], trackTurn: [14, 16, 17],
    band: [1.6, 2.8], // he hovers this close: within sword reach (the flight rule, ADR-160)
    sprintAt: 5, near: 1.1, backChance: 0.3, backstep: { dist: 2.2, time: 0.32 }, strafeSwitch: [0.7, 1.6],
  },
  idleGap: [[0.1, 0.3], [0.06, 0.2], [0.03, 0.1]],
  openingGap: [[0.12, 0.38], [0.08, 0.26], [0.08, 0.26]],
  chain: [0.55, 0.68, 0.78],
  pressure: {
    chainDepth: [4, 5, 7],
    chainRest: [[0.4, 0.7], [0.25, 0.45], [0.12, 0.28]],
    linkCut: 0.5, chainCut: 0.5,
    near: 3.3, far: 6, front: 0.9, behind: 2.2, away: 1.2,
    maxRun: [2, 3, 3], overRun: 0.1, sameCat: 0.7,
    floorAfter: [16, 13, 11], floorBoost: 1.8, floorForce: 2,
    seek: { max: 2.5, every: 9 },
    farDist: 6, closerBoost: 1.8,
    maxLive: [1, 2, 2],
    bias: { string: [1.5, 1.6, 1.6] },
    density: [1, 1.4, 1.9],
    mixed: 0.1,
    holdGap: 5,
    guard: { sep: 0.3, margin: 0.06, maxHold: 0.5, maxDelay: 0.9, horizon: 1.4, pad: 0.12 },
    // what tests/integration/city.mjs PACE asserts (the steady defender in god mode, the hero roaming
    // 2.5 - 9 m on the real plaza). Set from the first measure, 2026-11-22 (COMBAT.md "Halcyon").
    // 2026-11-23: phase 3 ran at x0.90 of phase 2 (its long beam moves); with its weights, recoveries,
    // density, chains and gaps above it runs at x1.04 in the mean (x1.03 - 1.07 per seed): phase 3
    // must never be the slower one
    // (P1 48.1, P2 61.2, P3 63.9 cues a minute; seeds 4242, 7, 99 x 120 s)
    // (2026-12-23, ADR-face-the-hero, as Shen Hui's: thirty fights of 120 s a phase without his aim round his own body and the
    // cleaner limbs, thirty with them: 48.2 -> 48.3, 56.3 -> 58.0, 58.7 -> 59.4 cues a minute, one fight 3 - 4 either way; the longest
    // gap 5.40 / 4.57 / 3.80 s. One fight's ceilings are the worst of the sixty (they were three fixed fights' luck); `meanRate` holds
    // the three fights' mean, two and a half of its own swings under the thirty's)
    meter: { ramp: [1, 0.95, 0.85], rampMean: [1, 1.0, 0.9], meanRate: [44, 53, 54], minRate: [41, 46, 46], maxGap: [5.4, 4.6, 4.4] },
  },
  punish: { weight: 4 },
  fullDeflect: { minHits: 5, posture: 70 },
  lock: { start: 0.5, push: 0.085, decay: [0.32, 0.38, 0.38], dur: 2.6, hold: 0.6, posture: 110, shove: { damage: 12, knockback: 2.6 }, camera: { zoom: -7, weight: 0.55 } },
  mikiri: { posture: 130 },
  cinematic: { zoom: -10, weight: 0.6, slowmo: 0.28, dur: 0.9 },
  damageScale: 1.1,
  transition: { ringRadius: 6, damage: 10, knockback: 6 },
  // struck out of the air he drops (brain.js T.airFall)
  airFall: { g: 26 },

  // ---- FLIGHT (flight.js; ADR-160's rule: every hurt sphere in sword reach between moves)
  fly: {
    hover: 0.5, // m off the floor in footwork (the engine tests zones and body circles only up to 0.6 m)
    ease: 6, // 1/s toward the hover height
    bob: 0.06, bobHz: 0.7,
    reach: 3.9, // above this he is out of sword reach (only inside a move: tests FLIGHT)
    // the out-of-reach stretch a move may make (tests FLIGHT): at most this long per phase
    maxOut: [2.6, 2.2, 2.2],
    recover: [0.8, 0.7, 0.6], // a move that leaves reach ends back at hover in at least this
  },
  // ---- LANDING (flight.js land; `?halLand=a` on the Tripo model, ADR-hal-tripo; the owner, 2026-12-05: "land him on
  // the floor between some moves"): after a punch or a kick that no move follows straight on (with at least
  // `minLeft` s of its recovery left), or in footwork, gliding no faster than `speed` m/s within `near` m of the hero
  // for `after` s, he settles to the floor and stands or walks (the model's own walk and run, tripoClip.js); faster
  // than `speed` x `lift`, or a move begun, and he is off again, rising at `liftEase` /s (a windup starts from the hover).
  land: { speed: 3.6, near: 4.5, after: 0.35, lift: 1.3, liftEase: 12, minLeft: 0.3 },
  // ---- THE LANDING OUT OF HIS DASH (touch.js; `?halTouch=a|b` with `?halLand=a`, ADR-hal-touch; 'b' the owner's pick; '0': none of
  // this). Shared: he gathers speed at `start` m/s² (his 34 m/s in 0.05 s) and turns in the air at `turn`; a dash that
  // reached `from` m/s ends in a landing, `flare` s [least, most] from the start of the brake to the first foot (`settle`: out
  // of the hover beside the hero); `lean` rad/s how fast his body follows [in the air, in the flare]; `rise` rad/s how
  // fast his root climbs into a dash; `settleIn` s from the air's pose to his feet's; `feet` s both are down after.
  // Going round the hero his hips turn up to `hips` rad to the way he goes, at `hipsAt` rad/s. Stopped dead by a wall or
  // a car, his stride runs down at `bump` m/s2.
  // Each: `end` m/s left at the touch-down, `in` m inside his band, `brake` m/s²; `fall` m/s his root comes down at, `give`
  // m/s his hips go on down at and `sink` rad/s the spring under them (give / (sink x e) m deep); `fold` rad of his trunk a
  // metre of that; `back` rad he leans back to land; `hold` s he stands planted, braking at `stop`; then `walk` m/s round
  // the hero, gathered at `push` m/s²; `run` m/s to close a step or two on foot; `wide` 1 = both feet set wide; `arms` s
  // [out for balance, coming in].
  touch: {
    start: 680, turn: 90, from: 9, flare: [0.18, 0.25], settle: 0.25, lean: [24, 23], rise: 13, settleIn: 0.1, feet: 0.2, hips: 1.05, hipsAt: 14, bump: 60,
    a: { end: 7, in: 0.45, brake: 140, fall: 3, give: 2.7, sink: 8.5, fold: 1.3, back: -0.1, hold: 0, stop: 0, walk: 7, push: 95, run: 9, wide: 0, arms: [0.08, 0.35] },
    b: { end: 2.4, in: 0.5, brake: 160, fall: 3.6, give: 3.7, sink: 6.5, fold: 1.5, back: -0.14, hold: 0.32, stop: 26, walk: 3, push: 9, run: 8, wide: 1, arms: [0.22, 0.45] },
  },
  // ---- his boxing and kicks (`?halClips=a` with the model, ADR-hal-tripo; moves.js HAL_CLIP_MOVES): Tian Lei's model's five
  // fighting clips, thrown on the floor. Tian Lei's numbers (ascendant/tuning.js clips on his branch: the same clips on the
  // same rig at the same 1.8 m, zones measured there on the drawn model): windups >= COMBAT.md's 0.7 s for a first blow and
  // 0.45 s between two; `close` m of step-in at most (the clip's own step is drawn); weights [phase 1, 2, 3].
  clips: {
    jab: { windup: 0.75, damage: 12, weight: [1.3, 1.0, 0.8], cooldown: 5, band: 2.6, recovery: 0.75, close: 0.6, zone: { kind: 'sector', r: 0.9, ang: 0.6, fwd: 1.15 } },
    hook: { windup: 0.72, damage: 13, weight: [1.1, 1.0, 0.8], cooldown: 5, band: 2.2, recovery: 0.75, close: 0.5, zone: { kind: 'sector', r: 0.9, ang: 0.9, fwd: 0.86 } },
    cross: {
      windup: 1.0, damage: 12, windup2: 0.46, damage2: 20, weight: [1.0, 1.1, 1.0], cooldown: 7, band: 2.4, recovery: 0.8,
      close: 0.5, zone: { kind: 'sector', r: 0.9, ang: 0.6, fwd: 0.4 }, zone2: { kind: 'sector', r: 0.9, ang: 0.6, fwd: 0.72 },
    },
    side: { windup: 0.9, damage: 20, weight: [0.9, 1.0, 1.0], cooldown: 7, band: 3.2, recovery: 0.85, travel: 1, close: 0.6, zone: { kind: 'sector', r: 0.9, ang: 0.5, fwd: 1.67 } },
    spin: { windup: 0.85, damage: 24, weight: [0.6, 0.9, 1.1], cooldown: 8, band: 2.6, recovery: 0.8, close: 0.4, zone: { kind: 'sector', r: 1.75, ang: 1.2 } },
  },
  // ---- the pass (Fly-By) and THE CRASH (flight.js): what a good answer buys
  pass: {
    back: [14, 18], // he backs off this far before he comes through
    speed: 40, // m/s through the hero at chest height
    y: 1.2,
    over: 6, // m past the hero he carries on
  },
  crash: {
    look: 12, // m along the deflected line: the first standing cover there takes him
    slide: 0.25, // s into it
    stun: [1.7, 1.4, 1.2], // s buried in it
    damage: 60, posture: 30,
    skid: 8, skidK: 0.6, // nothing on the line: he skids this far and is stunned x skidK
    power: 3.2, // BLUNT on the cover (his body through it)
  },
  // ---- his eyes (glare.js): heat from two points at his eyes
  glare: {
    tick: 0.18, active: 0.1, maxTicks: 3, thrown: 4,
    // cover: what the cover at the beam's end takes each world tick (a car holds the whole lit window
    // of a Stare: 6 x 0.3 x its metal's 0.9 under its 2.4, and burns)
    world: { every: 0.15, sweep: 1.4, cover: 0.3, trench: 0.6, trenchR: 0.6, step: 1.4, ignite: 0.7 },
    // The Stare: blue first contact; fixed at 0.76 of the windup; 22 x 1.0 m; lit 0.9 s
    stare: { windup: 1.0, len: 22, w: 1.0, lit: 0.9, fix: 0.76, first: { damage: 20, knockback: 4 }, tick: 7, push: 0.45 },
    // its perfect parry goes back into his eyes
    returned: { damage: 50, posture: 34, reel: 1.6 },
    // White Glare: level at y 1.15, lit at the cue, an arc of 110 deg, 30 m long
    sweep: { windup: 1.1, len: 30, w: 1.2, y: 1.15, arc: 110, lit: 0.9, safe: 2.2, first: { damage: 24, knockback: 5 } },
    // Scorched Avenue (phase 2): up to 6 m, the line through the hero marked 0.6 s before, the foot runs at 16 m/s
    high: { windup: 1.3, rise: 6, mark: 0.6, speed: 16, r: 1.3, len: 24, damage: 26, knockback: 4 },
    // the transition's wild turn of the beam (3 m and above: nothing on the hero)
    wild: { y: 3.2, len: 22, turn: 1, dur: 1.2 },
    // phase 3: one short beam at each standing screen
    burn: { dur: 0.35, power: 6 },
  },
  // ---- the beam's drawing borrows Tian Lei's (fxBeam.js reads d.T.beam.look)
  beam: { ...BEAM_TUNING },

  // ---- terrain (terrain.js): cars thrown, towers, the falling sky, the statue's arm
  curb: { lift: 1.0, speed: 22, time: [0.5, 1.0], lead: 0.2, maxDelay: 0.4, hit: 1.8, find: 9, minFlight: 0.45, parryPosture: 10, power: 1.6, radius: 2.4, halves: 4 },
  tower: { flare: 0.9, every: 0, skid: 1.1, rise: 9 },
  sky: { carry: 2.2, mark: 1.6, r: 5.5, damage: 45, knockback: 6, every: 20, power: 4, crater: 3.2 },
  monument: { r: 5, power: 2.2 },
  grab: { up: 0.6, hold: 0.5, down: 0.3, height: 9, damage: 30, knockback: 3, cap: 1.6 },
  clap: { r: 7, power: 1.2, push: 9 },
  meteor: { from: 9, crater: 2.4, power: 2.6 },

  // ---- what his blows do to the world (POWER: 1 fells a tree)
  world: { ...DUEL_WORLD, pass: 2.4, dive: 2.6, throw: 1.6 },

  wakeRadius: 9,
};

/** Value for the phase (1-based) from a per-phase array, or the value itself. */
export function perPhase(v, phase) {
  return Array.isArray(v) ? v[Math.min(v.length, Math.max(1, phase)) - 1] : v;
}
