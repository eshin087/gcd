// The terrain in the wyrm's fight (ADR-terrain-hazards; docs/COMBAT.md "The world breaks" → "The
// terrain fights too"): the clearing helps and hurts. Four pieces, each behind its own switch,
// `?hazards=off | all | fall,burn,cover,quake` (default all in the browser; the headless sims build
// with every piece OFF unless a test turns them on: setHazards, so the seeded suites replay as before).
//
//   fall   trees at the clearing's edge creak, lean and come down in the opening of the fight (and on its
//          roars and heavy landings after): a red blow under the trunk, a log left lying that blocks
//   burn   a burning tree sheds flaming branches (small red blows with a ground cue) and in the end
//          collapses, throwing burning splinters (dodgeable)
//   cover  a standing piece or a fallen log between the wyrm and the hero takes its bullets and its
//          breath (it chips / catches instead); its charge into a big tree, a boulder or a log crashes:
//          the piece bursts away from the hero and the wyrm is staggered (a punish window)
//   quake  its heavy slams crack the ground and throw rocks up (small red blows, cued); in its last
//          phase parts of the clearing cave in to burning pits (a 1.8 s warning; contact burns)
//
// Units: seconds, metres, HP (the hero's). Everything is drawn through the glyph systems the house style
// names (glyph particles, the fire field, the dragon print's floor marks); the logic is in terrainHazards.js.
// Fairness: no cued piece lands within `sep` s of a blow of the wyrm already cued that needs the other
// answer (its brain's _clash, the same guard its own hazards answer to); a falling tree asks at its
// flash (brain.worldClash) like the duelists' world does.

const PIECES = Object.freeze(['fall', 'burn', 'cover', 'quake']);

const parse = (q) => {
  const on = { fall: true, burn: true, cover: true, quake: true };
  if (q == null || q === '' || q === 'all') return on;
  const want = new Set(String(q).split(',').map((s) => s.trim()));
  for (const p of PIECES) on[p] = want.has(p); // 'off' (or any unknown word) leaves every piece off
  return on;
};

const fromUrl = () => {
  try {
    if (typeof location === 'undefined') return parse('off'); // (the headless sims: off unless a test asks)
    return parse(new URLSearchParams(location.search).get('hazards'));
  } catch {
    return parse('off');
  }
};

export const HAZARDS = {
  pieces: PIECES,
  on: fromUrl(),
  // s either side of a cued blow of the wyrm's needing the other answer that nothing of ours may land in
  sep: 0.45,
  // only while the fight runs (these states of the wyrm); a piece never starts on a hero who is down
  seed: 0x7e44a1c3,

  fall: {
    // the opening: falls at these s of fight time (each x 0.85 .. 1.15), then on roars / heavy landings
    opening: [7, 16, 27],
    after: { roar: 0.85, land: 0.4, gap: 11, max: 6 }, // chance per roar / landing; s between; most after the opening
    ring: [17, 31.5], // m from the centre: the trees at the clearing's edge (inside the wall)
    minH: 4, // m: a tree this tall at least
    reach: 0.92, // of its height: how far from its foot it may still reach the hero
    near: 2.4, // m: not one whose foot the hero stands at (it would fall from behind him unseen)
    aim: 0.14, // rad: its line is turned off the hero by up to this (seeded): he is near it, not always under
    clearWyrm: 4, // m: its line keeps this far off the wyrm's root (it does not fall on the boss)
    creak: 1.0, // s of the tell before it goes: it creaks, shudders, leans, sheds leaves and dust
    lean: 0.16, // rad it leans toward its fall through the creak
    shudder: 0.06, // rad of each shudder
    leaves: 26, // leaf letters off its crown through the creak (x quality)
    dust: 18, // grit at its foot
    hold: 1.0, // s it may wait at the end of its creak for a clear moment (sep), else it does not go
    mark: { kind: 'dash', power: 1.1, r: 1.2 }, // the floor's mark along the trunk (world.groundBlow)
    log: { cover: 1.4, r: 0.55, colliders: 0.8, hp: 3.0 }, // the log: cover to this height, its collider circles' r and spacing (m), its hp (POWER units)
    maxLogs: 8,
  },

  burn: {
    reach: 13, // m: a burning tree this near the hero sheds branches (farther: no blow, no cost)
    every: [1.3, 2.4], // s between branches off one tree
    maxAir: 4, // branches in the air at once
    fallT: [0.85, 1.05], // s a branch falls (its cue: tell when it breaks off, flash flashLead before)
    spread: 2.8, // m: where it lands, round the crown, drawn toward the hero by up to this
    r: 1.0, damage: 9, burn: 1.0, knockback: 2,
    collapse: { at: [0.42, 0.62], chance: 0.75, reach: 16 }, // of its burn; the chance it goes over (near the hero)
    splinters: { n: 4, dist: [2, 5.5], t: [0.75, 1.0], r: 0.8, damage: 6, burn: 0.8, knockback: 1.5 },
  },

  cover: {
    breathIgnite: 0.35, // share of a burn the cover takes from a breath tick
    logBullet: 0.12, // POWER a bullet takes off a log
    logBreath: 0.05,
    crash: {
      minH: 3.5, minR: 0.3, // a tree this tall / thick at least (or any boulder / stone at least `stoneH` tall)
      stoneH: 0.9,
      reach: 1.4, // m past the snout's sphere it meets a piece
      power: 6, // on the piece (it bursts)
      stagger: 2.2, // s the wyrm reels (its ordinary stagger is 1.6)
      shards: 9, // pieces flung away from the hero
      shardT: [0.55, 0.95], shardDist: [4, 9],
      shake: 0.35,
    },
  },

  quake: {
    gap: 5.5, // s between two rock bursts
    chance: 0.7, // per heavy slam / landing (after the gap)
    rocks: [2, 4], // how many (phase 1 .. 3 adds one)
    from: [0.8, 2.6], // m from the slam they burst up
    to: [3.5, 9], // m they fly
    aimHero: 0.5, // share of them thrown at where the hero stands (if he is within `to` + 4 m)
    t: [0.85, 1.1], // s in the air
    r: 0.9, damage: 10, knockback: 3,
    mark: { kind: 'slam', power: 1.3, r: 2.4 },
    pit: {
      phase: 3, // the last phase only
      first: 6, every: [11, 16], // s into the phase the first; between
      max: 3, total: 5, // at once; in the whole phase
      warn: 1.8, // s the cracks spread and glow before it caves in
      r: [1.6, 2.1], // m
      fromHero: [4, 9], // m from the hero it opens
      apart: 6, fromWyrm: 5, arena: 22, // m from another pit, from the wyrm's root; within this of the centre
      life: 40, // s it burns (the reset clears it)
      damage: 14, burn: 1.2, knockback: 4, // the cave-in
      tick: 0.3, tickDamage: 4, tickBurn: 0.7, // standing in it
      cracks: 7, // the cracks that run out from it
    },
  },
};

/** Is a piece of the terrain's hazards on? */
export const hazardOn = (piece) => HAZARDS.on[piece] === true;

/** Turn the pieces on / off (the Lab, the tests): 'off' | 'all' | 'fall,burn,...'. */
export function setHazards(q) {
  HAZARDS.on = parse(q);
}

/** The pit's look (`?pit=a|b`; a taste call for the owner): a: a dark hole with a burning rim; b: a pool of fire. */
export function pitLook() {
  try {
    if (typeof location === 'undefined') return 'a';
    const v = new URLSearchParams(location.search).get('pit');
    return v === 'b' ? 'b' : 'a';
  } catch {
    return 'a';
  }
}
