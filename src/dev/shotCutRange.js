// THE PRACTICE RANGE of the blade against shots (ADR-shot-cut), in the Lab's Training menu ("BLADE VS SHOTS")
// and by link (`?show=cut-volley`). Two of each: free practice (the boss throws the same thing again and again,
// the hero is the player's) and a demonstration (`-demo`: dev/shotCutBot.js plays him). They turn the rule on
// for themselves (training.js `shotcut: true`) and never end (■ or Esc). Kept out of SITUATIONS, as the dummy is.
import { ShotCutBot } from './shotCutBot.js';

const DOWN = new Set(['dying', 'dead', 'sleeping']);

// what each one throws, by boss: [move, the phase it needs]; `far`: m between them; `stands`: he throws nothing and takes
// what the sword has stored; `demo`: the bot's ways, in turn
const RANGE = [
  {
    id: 'single', name: 'One shot', ring: { moves: [['spiritShot', 1]], far: 11 }, wyrm: { moves: [['fireball', 1]], far: 13 }, gap: 0.7,
    desc: 'One shot at a time. Light cuts it in two as it reaches you. Heavy goes out to meet it and swats it back; charged, far harder.',
    demo: [{ mode: 'light' }, { mode: 'heavy' }, { mode: 'charged' }, { mode: 'flow', hoard: 3, strike: 'light' }],
  },
  {
    id: 'red', name: 'Red shots', ring: { moves: [['stormCage', 3]], far: 7 }, wyrm: { moves: [['emberStorm', 1]], far: 11 }, gap: 1,
    desc: 'Red shots break a guard. The sword answers them all the same.',
    demo: [{ mode: 'light' }, { mode: 'flow', hoard: 6 }],
  },
  {
    id: 'volley', name: 'The onslaught', ring: { moves: [['goldenRain', 2], ['scatter', 2], ['rainingSuns', 2]], far: 9 },
    wyrm: { moves: [['emberStorm', 2], ['fanVolley', 2], ['cinderSpit', 2], ['emberRain', 2]], far: 15 }, gap: 0.5,
    desc: 'Volley after volley. Every shot you cut makes the green fire on your sword stronger. The next hit you land on him lets it all go, through his guard. Get hit and you lose it.',
    demo: [{ mode: 'flow', hoard: 12 }],
  },
  {
    id: 'green', name: 'Let the green out', ring: { stands: true, far: 3.4 }, wyrm: { stands: true, far: 5 }, gap: 0.7,
    desc: 'He stands still and your sword is always full. One light or one heavy that lands lets it all out on him, then it fills again and he is back in front of you. Flip GREEN below to compare its four looks.',
    demo: [{ mode: 'flow', hoard: 1 }],
  },
  {
    id: 'disc', name: 'The sun wheel', ring: { moves: [['sunWheel', 2]], far: 9 }, gap: 0.8,
    desc: 'A disc that comes back. Cut it, or send it home early.', demo: [{ mode: 'heavy' }, { mode: 'charged' }, { mode: 'light' }],
  },
  {
    id: 'orb', name: 'The great orb', ring: { moves: [['skyLantern', 2]], far: 10 }, gap: 1.2,
    desc: 'Too big for one hit. Guard, light or heavy as it reaches you, and it stays on your blade. Light cuts each bright surge that runs into it. After your third cut, or as soon as you use a heavy on a surge, he throws in all he has left: hit that, and the whole orb goes back.',
    demo: [{ mode: 'light' }, { mode: 'light', beam: 'guard' }, { mode: 'light', calls: 2 }],
  },
  {
    id: 'beam', name: 'His beams', ring: { moves: [['risingTide', 1], ['tideSweep', 2], ['twinTide', 3], ['thousandTide', 3]], far: 9 }, gap: 1,
    desc: 'His smaller beams take one hit. Light as it reaches you cuts it off. Heavy sends it back into him; charged, far harder.',
    demo: [{ mode: 'light' }, { mode: 'light', beam: 'heavy' }, { mode: 'light', beam: 'charged' }],
  },
  {
    id: 'ultimate', name: 'The ultimate beam', ring: { moves: [['heavenTide', 3]], far: 11 }, gap: 1.4,
    desc: 'Heaven-Splitting Tide. Guard, light or heavy just as it reaches you starts the clash. Light cuts each bright surge that comes down it and takes you a step closer, faster every time. After your fifth cut, or as soon as you use a heavy on a surge, he throws all he has left: hit that, and it all goes back into him, harder the more you cut. Miss one and it breaks over you.',
    demo: [{ mode: 'light' }, { mode: 'light', beam: 'guard' }, { mode: 'light', beam: 'heavy', calls: 3 }],
  },
  {
    id: 'all', name: 'Everything', ring: { moves: [['spiritShot', 3], ['goldenRain', 3], ['risingTide', 3], ['scatter', 3], ['skyLantern', 3], ['rainingSuns', 3], ['heavenTide', 3], ['stormCage', 3]], far: 9 },
    wyrm: { moves: [['fireball', 2], ['emberStorm', 2], ['fanVolley', 2], ['cinderSpit', 2], ['emberRain', 2]], far: 15 }, gap: 0.6,
    desc: 'All of it, one after another.', demo: [{ mode: 'flow', hoard: 10 }, { mode: 'flow', hoard: 10, calls: 3 }],
  },
];

// the other bosses: what each of them throws, `[name, what it is, { moves, far, gap, demo }]` by the same ids. (What is not for a sword stays as it was: what
// comes up out of the floor or down from the sky, rings, thunder, pulls, bare hands.)
const L = { mode: 'light' }, H = { mode: 'heavy' }, X = { mode: 'charged' }, FLOW = (hoard, more) => ({ mode: 'flow', hoard, ...more });
const SMALL = [L, { mode: 'light', beam: 'heavy' }, { mode: 'light', beam: 'charged' }], GREAT = [L, { mode: 'light', beam: 'guard' }, { mode: 'light', beam: 'heavy', calls: 3 }];
const HIS = {
  ash: {
    single: ['His sword qi', 'Blades of air off his sword. Light cuts one in two. Heavy sends it back into him; charged, far harder.', { moves: [['ashCrescent', 1]], far: 9, gap: 0.7, demo: [L, H, X] }],
    volley: ['The onslaught', 'Volley after volley. Every shot you cut feeds the green on your sword.', { moves: [['emberFan', 2], ['qiStorm', 3]], far: 9, gap: 0.5, demo: [FLOW(10)] }],
    piece: ['Kicked stones', 'A lantern, a flagstone: a piece of the yard. Cut it in two, or send it back at him.', { moves: [['flagKick', 1], ['lanternKick', 1], ['flagVolley', 2], ['flagFan', 3]], far: 10, gap: 0.9, demo: [L, H, X] }],
  },
  lord: {
    single: ['The Void off his blade', 'His crescents and the push of his palm. Light cuts them, heavy sends them back.', { moves: [['pushOpening', 1], ['voidPush', 1]], far: 9, gap: 0.7, demo: [L, H, X] }],
    volley: ['Torn stones', 'Stones ripped out of his hall, one after another.', { moves: [['debris', 3], ['stoneWheel', 3]], far: 10, gap: 0.6, demo: [L, FLOW(6), H] }],
    disc: ['His thrown sword', 'It is a sword: no cut goes through it. Light knocks it aside. Heavy sends it home into him.', { moves: [['glaive', 2]], far: 8, gap: 0.8, demo: [L, H, X] }],
  },
  fox: {
    volley: ['The onslaught', 'Three pearls at once. Every one you cut feeds the green on your sword.', { moves: [['pearlRain', 2]], far: 9, gap: 0.6, demo: [FLOW(8)] }],
    ultimate: ['The Howl', 'The ultimate beam: meet it in time any way, climb it cut by cut, send it back.', { moves: [['foxVerdict', 3]], far: 11, gap: 1.4, demo: GREAT }],
  },
  woke: {
    volley: ['His guns', 'Light, again and again: cut the bullets out of the air. Heavy sends one back.', { moves: [['ironRain', 2], ['ironLeap', 2], ['twoThunders', 2]], far: 9, gap: 0.6, demo: [FLOW(12), L, H] }],
  },
  halcyon: {
    piece: ['What he throws', 'A car. Cut it in two, or send it back at him.', { moves: [['curbside', 1], ['monument', 3]], far: 11, gap: 1, demo: [L, H, X] }],
    beam: ['His stare', 'One hit. Light as it reaches you cuts it off. Heavy sends it back into his eyes.', { moves: [['stare', 1]], far: 9, gap: 1, demo: SMALL }],
  },
  untouched: {
    single: ['The crimson point', 'Light cuts it in two. Heavy sends it back through his barrier.', { moves: [['crimsonCast', 2]], far: 9, gap: 0.8, demo: [L, H, X] }],
    piece: ['What circles him', 'Pieces of the crossing. Cut them, or send them back at him.', { moves: [['curbPull', 1], ['theOrbit', 2]], far: 10, gap: 0.9, demo: [L, H, X] }],
    ultimate: ['The Null', 'The ultimate beam: meet it in time any way, climb it cut by cut, send it back.', { moves: [['violetNull', 2], ['lastNull', 3]], far: 11, gap: 1.4, demo: GREAT }],
  },
  saint: {
    volley: ['His bolts', 'Three at a time. Light cuts them out of the air, heavy sends one back.', { moves: [['triptych', 3]], far: 9, gap: 0.6, demo: [FLOW(6), H, X] }],
    piece: ['What he throws', 'The tank and the relic. Cut it in two, or send it back at him.', { moves: [['offertory', 2], ['relic', 3]], far: 10, gap: 1, demo: [L, H, X] }],
    beam: ['Absolution', 'One hit. Light as it reaches you cuts it off. Heavy sends it back up his arm.', { moves: [['absolution', 2]], far: 9, gap: 1, demo: SMALL }],
    ultimate: ['Revelation', 'The ultimate beam: meet it in time any way, climb it cut by cut, send it back.', { moves: [['revelation', 4]], far: 11, gap: 1.4, demo: GREAT }],
  },
  hauler: {
    volley: ['His guns', 'Light, again and again: cut the rounds out of the air.', { moves: [['cannon', 1], ['convoy', 1]], far: 13, gap: 0.6, demo: [FLOW(10)] }],
    red: ['Missiles', 'Red breaks a guard. The sword answers it all the same.', { moves: [['missiles', 1]], far: 13, gap: 0.8, demo: [L, H] }],
    piece: ['The Big Shot', "The tank's shell, faster than anything else in the game. Watch the barrel. Charged, it goes back down it.", { moves: [['barrage', 1]], far: 14, gap: 1, demo: [L, H, X] }],
  },
};
for (const [boss, rows] of Object.entries(HIS)) {
  const all = [];
  for (const [id, [name, desc, R]] of Object.entries(rows)) {
    all.push(...R.moves);
    RANGE.push({ id, name, desc, gap: R.gap, demo: R.demo, [boss]: R });
  }
  all.sort((a, b) => a[1] - b[1]);
  RANGE.push({ ...RANGE.find((r) => r.id === 'green'), [boss]: { stands: true, far: boss === 'hauler' ? 5 : 3.4 }, ring: null, wyrm: null });
  RANGE.push({ id: 'all', name: 'Everything', desc: 'All of it, one after another.', gap: 0.8, demo: [FLOW(8), FLOW(8, { calls: 3 })], [boss]: { moves: all, far: 10 } });
}
const SIDES = ['ring', 'wyrm', ...Object.keys(HIS)];

function throwNext(T, S, R) {
  const [move, phase] = R.moves[S.i++ % R.moves.length], d = T.d;
  if (phase > fin(d.phase, 1)) {
    if (typeof d.enterPhase === 'function') d.enterPhase(phase);
    else if (d.debug?.phase2 && phase === 2 && !S.asked) {
      S.asked = true;
      d.debug.phase2();
      S.i--;
      return false;
    }
  }
  return d.debug?.trigger?.(move) !== false;
}
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** The sword full again, once he is on his feet and the last of it is over; thrown far, he is back in front of the hero. */
function refill(T, S, dt, gap) {
  const d = T.d, p = T.p.position, sc = T.game.shotCut, q = d.position, far = T._dist();
  S.free = T._bossFree() && !sc.power.n && !sc.loose.on && !sc.fx.green.on ? S.free + dt : 0;
  if (S.free < gap) return;
  S.free = 0;
  let x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z) || 1;
  if (l > far * 1.5) {
    if (Math.hypot(p.x + (x / l) * far, p.z + (z / l) * far) > 11) { // (never up against the edge of the floor)
      x = -p.x;
      z = -p.z;
      l = Math.hypot(x, z) || 1;
    }
    q.x = p.x + (x / l) * far;
    q.z = p.z + (z / l) * far;
    d.yaw = Math.atan2(p.x - q.x, p.z - q.z);
  }
  sc.power.add(sc.T.power.at.at(-1));
}

/** He stands to the hero's right, not beyond him: from the game's camera the one hides nothing of the other. */
function aside(T) {
  const d = T.d, p = T.p, far = T._dist(), c = Math.cos(0.32), s = Math.sin(0.32);
  d.position.x = (c * far) / 2;
  d.position.z = (-s * far) / 2;
  d.yaw = Math.atan2(-c, s);
  p.debug?.teleport?.((-c * far) / 2, (s * far) / 2);
  p.yaw = Math.atan2(c, -s);
}

/** Nothing of his arena between the two (what he throws would end at it): if there is, he stands as near as may be to where he stood, in the clear. */
function inTheClear(T) {
  const d = T.d, p = T.p.position, q = d.position, D = T.game.world?.destructibles;
  if (!D?.coverAt?.(p.x, p.z, q.x, q.z, 0.6)) return;
  const x = q.x - p.x, z = q.z - p.z;
  for (let i = 1; i <= 24; i++) {
    const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12), nx = p.x + x * Math.cos(a) + z * Math.sin(a), nz = p.z + z * Math.cos(a) - x * Math.sin(a);
    if (Math.hypot(nx, nz) > 11 || D.coverAt(p.x, p.z, nx, nz, 0.6)) continue;
    q.x = nx;
    q.z = nz;
    d.yaw = Math.atan2(p.x - nx, p.z - nz);
    return;
  }
}

function make(C, side, demo) {
  const R = C[side], S = { i: 0, free: 0, bot: null, turn: 0, was: false, asked: false, coming: false };
  const sit = {
    id: `cut-${C.id}${demo ? '-demo' : ''}`, cat: 'BLADE VS SHOTS', name: demo ? `${C.name}: watch` : C.name,
    boss: side === 'ring' ? 'asc' : side, free: true, god: true, clear: true, shotcut: true, dist: R.far, wyrmDist: R.far, tail: 0, max: Infinity,
    answer: 'none', expect: [], desc: demo ? `${C.desc} (He plays it for you.)` : C.desc, demo,
    go(T) {
      S.i = S.turn = 0;
      S.free = 0;
      S.was = S.asked = S.coming = false;
      S.bot?.reset();
      S.bot = demo ? new ShotCutBot(T.game, (code, down) => T._key(code, down)) : null;
      if (S.bot) S.bot.room = R.far;
      T.game.shotCut?.reset();
      if (!R.stands) return;
      T._guardDown(true); // (his idle guard would take the blow)
      if (side !== 'wyrm') aside(T);
      T.game.shotCut?.power.add(T.game.shotCut.T.power.at.at(-1));
    },
    tick(T, dt) {
      const d = T.d, sc = T.game.shotCut, p = T.p;
      if (!d || !sc) return;
      if (DOWN.has(d.state) || DOWN.has(d.mode)) {
        T.run(sit);
        return;
      }
      if (d.debug?.aiEnabled) d.debug.setAI?.(false);
      if (d.hp < d.maxHp * 0.3) d.hp = d.maxHp;
      if (d.posture > d.maxPosture * 0.85 && !d.broken) {
        d.posture = d.maxPosture * 0.4;
        d.emitPosture?.(true);
      }
      if (R.stands) {
        if (d.terrainHaz) d.terrainHaz._lastQuake = d.terrainHaz.now; // (the wyrm's step throws no rocks here: one would put the green out)
        refill(T, S, dt, C.gap);
        S.bot?.step(dt, C.demo[0], false);
        if (demo && T.game.mouseGround?.set) T.game.mouseGround.set(d.position.x, 0, d.position.z);
        return;
      }
      // his next throw, once the last is over and nothing of either is left in the air
      const busy = !T._bossFree() || sc.shots.n > 0 || sc.holding || sc.sends.some((s) => s.on) || d.ki?.busy || d.move || S.bot?.going || S.bot?.out > 0; // (on his way in with a full sword, or out again: that first)
      S.free = busy ? 0 : S.free + dt;
      // (yours to answer: never on the same beat twice, so it is the shot you read and not the rhythm)
      const gap = demo ? C.gap + 0.35 : C.gap * (0.6 + 1.1 * ((S.turn * 0.618034 + 0.31) % 1));
      if (S.free > gap) {
        // (a move that carried him off: back in front of the hero, and the hero to his distance)
        const dx = p.position.x - d.position.x, dz = p.position.z - d.position.z, l = Math.hypot(dx, dz);
        const far = T._dist(), off = Math.hypot(p.position.x, p.position.z) > 9 || l < far * 0.75 || l > far * 1.5;
        if (demo && off && T.heroFree()) {
          d.position.x = 0;
          d.position.z = -far / 2;
          d.yaw = 0;
          p.debug.teleport(0, far / 2);
          p.yaw = Math.PI;
        }
        if (side !== 'wyrm') inTheClear(T);
        if (throwNext(T, S, R)) {
          S.free = 0;
          S.turn++;
          S.coming = true;
        }
      }
      if (demo) {
        const w = C.demo[Math.max(0, S.turn - 1) % C.demo.length];
        S.bot.then = C.demo[S.turn % C.demo.length].mode;
        S.bot.lull = gap - 0.5;
        if (sc.shots.n > 0 || S.free > 0.2) S.coming = false; // (asked for a move, the wyrm begins it a step or two later)
        S.bot.step(dt, w, S.coming);
        if (T.game.mouseGround?.set) T.game.mouseGround.set(d.position.x, 0, d.position.z);
      }
    },
    until: () => false,
  };
  return Object.freeze(sit);
}

const ALL = [];
for (const C of RANGE) for (const side of SIDES) if (C[side]) ALL.push(make(C, side, false), make(C, side, true));

/** The range's situations for the boss loaded (`kinds`: training.js bossKinds). */
export function shotCutSituations(kinds) {
  return ALL.filter((s) => kinds.has(s.boss));
}

/** What such a boss throws: [move, the phase it needs, m between them] (the headless test plays each of them). */
export const HIS_MOVES = (kinds) => RANGE.filter((r) => r.id !== 'all').flatMap((r) => SIDES.filter((s) => HIS[s] && kinds.includes(s) && r[s]?.moves).flatMap((s) => r[s].moves.map(([m, ph]) => [m, ph, r[s].far])));
