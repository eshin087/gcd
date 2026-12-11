// The moves the sheet can film (in-page, imported by page.js). A move:
//   { what, dist, pre, max, tail, setup(ctx), start(ctx) → false when refused, frame(ctx, f), done(ctx, f),
//     focus: { hit } | null }
// `f` counts frames from the start (60 a second). `ctx` = { g, T, actor, other, spec, setAim, frame, ev }.
// The hero's moves press the same virtual buttons the touch controls press (core/input.js); a boss's
// moves go through his Lab hooks (dragon.debug.trigger, brain.startReact). Nothing here changes the game.

const press = (g, code) => g.input.setVirtual(code, true);
const free = (g, code) => g.input.setVirtual(code, false);
const busy = (p) => p.state === 'attack' || p.state === 'heavy' || p.state === 'charge';

// ------------------------------------------------------------------ staging
/** The two fighters side by side across the screen, the subject on the left facing right (east):
 *  the hero west of the boss for his own moves, east of him for the boss's. Held there for 50 frames
 *  so the boss turns to him and the hero settles into his stance. */
//  `?filmFace=up` (scripts/moves/audit.mjs, the player's view): the hero south of the boss instead, his back
//  to the game camera, the boss up the screen, as the game is usually played.
function stage(ctx, dist = 3) {
  const { g, T, actor } = ctx;
  const p = g.player, d = g.dragon;
  const heroSubject = actor === p;
  const bx = d.position.x, bz = d.position.z;
  let up = false;
  try { up = new URLSearchParams(location.search).get('filmFace') === 'up'; } catch { up = false; }
  const hx = up ? bx : heroSubject ? bx - dist : bx + dist;
  const hz = up ? bz + dist : bz; // (TEMP film rig: the hero on the camera's side for the boss's moves too, so its face shows)
  p.debug.teleport(hx, hz);
  g.input.releaseVirtual();
  for (let i = 0; i < 50; i++) {
    p.debug.teleport(hx, hz);
    p.yaw = Math.atan2(bx - hx, bz - hz);
    if (!heroSubject && d.yaw != null) d.yaw = Math.atan2(hx - bx, hz - bz); // (TEMP film rig: the boss faces him, so the player's view sees its face)
    ctx.setAim({ x: bx, z: bz });
    p.hp = p.maxHp;
    T(1);
  }
  for (let i = 0; i < 10; i++) T(1);
}

// ------------------------------------------------------------------ the hero
/** A light chain to hit n (the shipped combo; hit 5 is its ending slash). focus: the sheet shows hit n
 *  only (`from` > 0: from hit `from`, a join). */
function chain(n, from = n, what = '') {
  return {
    what, dist: 5, max: 4.5, tail: 8,
    focus: { from, to: n },
    start: (c) => {
      c.hits = 0;
      c.lastAtk = null;
      c.g.player._buffer('light');
    },
    frame: (c) => {
      if (c.hits < n && (c.g.player.atk || c.hits === 0)) c.g.player._buffer('light');
    },
    // (after the frame's step: the hit this frame belongs to)
    after: (c) => {
      const p = c.g.player;
      if (p.atk && p.atk !== c.lastAtk) {
        c.lastAtk = p.atk;
        c.hits++;
      }
      c.tag = c.hits;
    },
    done: (c) => c.hits >= n && !busy(c.g.player),
  };
}

/** One idle action at ease, by name (anim.js playIdle, the Lab's idle buttons): the stance held at ease
 *  (player.debug.fightStance false, as the Lab's), the action played, filmed through to `secs` s. One that swings the
 *  blade from a high rest goes to a low rest first (playIdle), so `secs` leaves room for that. */
function idleAct(name, secs) {
  return {
    what: `the idle action '${name}' at ease (${secs} s)`, dist: 6, max: secs + 0.2, tail: 0,
    start: (c) => {
      c.g.player.debug.fightStance = false;
      c.g.player.anim.playIdle(name);
      return true;
    },
    frame: (c, f) => {
      // (still standing at ease after 10 frames, the rest settled: start it then if it was refused at once)
      if (f === 10 && !c.g.player.anim.fidget?.name) c.g.player.anim.playIdle(name);
    },
    done: (c, f) => f >= secs * 60,
  };
}

const HERO = {
  idle: { what: 'standing in the fight stance (3 s)', dist: 5, max: 3.2, start: () => true, done: (c, f) => f >= 180, tail: 0 },
  // (ADR-rest-twist-idle: the idles where the sword twirled; the antics on are the page's defaults, ?antics=)
  idleShoulder: idleAct('shoulder', 5),
  idleEight: idleAct('eight', 4),
  idleToss: idleAct('toss', 4),
  idleSalute: idleAct('salute', 4.5),
  idleStow: idleAct('stow', 6),
  run: {
    what: 'a run to screen-left and the stop', dist: 6, max: 3, freeAim: true, tail: 30,
    start: (c) => { c.setAim(null); c.g.input.setVirtualAxis(-1, 0); },
    frame: (c, f) => { if (f === 75) c.g.input.setVirtualAxis(0, 0); },
    done: (c, f) => f >= 75 && c.g.player.groundVel && Math.hypot(c.g.player.groundVel.x, c.g.player.groundVel.z) < 0.2,
  },
  // (the run as the player sees it most: up the screen, away from the camera, his back to it)
  runFwd: {
    what: 'a run up the screen (away from the camera) and the stop', dist: 6, max: 3, freeAim: true, tail: 30,
    start: (c) => { c.setAim(null); c.g.input.setVirtualAxis(0, 1); },
    frame: (c, f) => { if (f === 75) c.g.input.setVirtualAxis(0, 0); },
    done: (c, f) => f >= 75 && c.g.player.groundVel && Math.hypot(c.g.player.groundVel.x, c.g.player.groundVel.z) < 0.2,
  },
  // (ADR-run-swing: the run down the screen, toward the camera, his front to it (the cursor held 10 m down the screen
  // ahead of him, so he faces his way): where the owner saw the sword sway)
  runDown: {
    what: 'a run down the screen (toward the camera, facing it) and the stop', dist: 6, max: 3, freeAim: true, tail: 30,
    start: (c) => { c.setAim({ x: c.g.player.position.x, z: c.g.player.position.z + 10 }); c.g.input.setVirtualAxis(0, -1); },
    frame: (c, f) => { c.setAim({ x: c.g.player.position.x, z: c.g.player.position.z + 10 }); if (f === 75) c.g.input.setVirtualAxis(0, 0); },
    done: (c, f) => f >= 75 && c.g.player.groundVel && Math.hypot(c.g.player.groundVel.x, c.g.player.groundVel.z) < 0.2,
  },
  // (a walk up the screen: the stick tilted 0.4, 1.8 m/s, under the 2.2 m/s where `?tripoAnim=1` plays the model's walk)
  walkFwd: {
    what: 'a walk up the screen (the stick at 0.4) and the stop', dist: 6, max: 3.5, freeAim: true, tail: 30,
    start: (c) => { c.setAim(null); c.g.input.setVirtualAxis(0, 0.4); },
    frame: (c, f) => { if (f === 120) c.g.input.setVirtualAxis(0, 0); },
    done: (c, f) => f >= 120 && c.g.player.groundVel && Math.hypot(c.g.player.groundVel.x, c.g.player.groundVel.z) < 0.2,
  },
  // (ADR-diag-run: the diagonal run as the owner plays it: W+A, the cursor held 10 m up the screen ahead of him, so
  // he faces up the screen and travels 45 degrees to its left; `runDiag`, `walkDiag` (the stick at 0.4), `sprintDiag`
  // (Shift: he faces his way), each 1.25 s of it and the stop)
  runDiag: diag(1, false, 'a run up-left (W+A) with the cursor ahead, up the screen, and the stop'),
  walkDiag: diag(0.4, false, 'a walk up-left (the stick at 0.4, up-left) with the cursor ahead, and the stop'),
  sprintDiag: diag(1, true, 'a sprint up-left (W+A + Shift) with the cursor ahead, and the stop'),
  // (ADR-diag-run: the guard held, the heavy pressed and held 70 frames in it, released, the guard held on)
  guardCharge: {
    what: 'the guard held 0.6 s, a heavy charged from it (held 70 frames, the guard still held), released', dist: 5, max: 4.5, tail: 24,
    start: (c) => press(c.g, '@block'),
    frame: (c, f) => {
      if (f === 36) press(c.g, '@heavy');
      if (f === 106) free(c.g, '@heavy');
      if (f === 150) free(c.g, '@block');
    },
    done: (c, f) => f > 150 && !busy(c.g.player) && c.g.player.state !== 'block',
  },
  // (the names of the shipped combo's hits, combo a, ADR-240 / ADR-292: shared with tests/integration/moveChecks.mjs)
  hit1_drawCut: chain(1, 1, 'light hit 1 of the shipped combo: the draw cut'),
  hit2_flatBackhand: chain(2, 2, 'light hit 2 (after hit 1): the flat backhand'),
  hit3_risingSlash: chain(3, 3, 'light hit 3: the rising slash'),
  hit4_straightThrust: chain(4, 4, 'light hit 4: the straight thrust'),
  hit5_heavyCrush: chain(5, 5, 'hit 5, the ending slash: the two-handed falling cut'),
  join1to2: chain(2, 1, 'the join: hit 1 into hit 2'),
  join2to3: chain(3, 2, 'the join: hit 2 into hit 3'),
  join3to4: chain(4, 3, 'the join: hit 3 into hit 4'),
  join4to5: chain(5, 4, 'the join: hit 4 into the ending slash'),
  combo: chain(5, 1, 'the whole light combo, mashed'),
  // (the last hit and what follows it, 2.5 s: the way back to the stance, the chiburi after combo A)
  comboRest: { ...chain(5, 5, 'the light combo last hit and his return to rest'), tail: 150 },
  heavy: {
    what: 'a heavy (tapped)', dist: 5, max: 3, tail: 16,
    start: (c) => press(c.g, '@heavy'),
    frame: (c, f) => { if (f === 1) free(c.g, '@heavy'); },
    done: (c, f) => f > 5 && !busy(c.g.player),
  },
  charge: {
    what: 'a heavy held 70 frames (the charge), then released (the cleave)', dist: 5, max: 4, tail: 16,
    start: (c) => press(c.g, '@heavy'),
    frame: (c, f) => { if (f === 70) free(c.g, '@heavy'); },
    done: (c, f) => f > 75 && !busy(c.g.player),
  },
  dodge: {
    what: 'a dodge roll up the screen (away from the camera)', dist: 5, max: 2.5, tail: 16,
    start: (c) => { c.g.input.setVirtualAxis(0, 1); press(c.g, '@dodge'); },
    frame: (c, f) => {
      if (f === 1) free(c.g, '@dodge');
      if (f === 3) c.g.input.setVirtualAxis(0, 0);
    },
    done: (c, f) => f > 5 && c.g.player.state !== 'roll',
  },
  backstep: {
    what: 'the backstep (dodge with no direction)', dist: 5, max: 2, tail: 16,
    start: (c) => press(c.g, '@dodge'),
    frame: (c, f) => { if (f === 1) free(c.g, '@dodge'); },
    done: (c, f) => f > 5 && c.g.player.state !== 'roll',
  },
  guard: {
    what: 'the guard raised, held 1 s, lowered', dist: 5, max: 2.5, tail: 24,
    start: (c) => press(c.g, '@block'),
    frame: (c, f) => { if (f === 60) free(c.g, '@block'); },
    done: (c, f) => f > 60 && c.g.player.state !== 'block',
  },
  guardHeld: {
    what: 'the guard held 2 s (its PEAK key frame: the middle, the held pose)', dist: 5, max: 3, tail: 0, middle: true,
    start: (c) => press(c.g, '@block'),
    done: (c, f) => f >= 120,
  },
  parry: parry(0.1, 'a parry of the boss\'s first normal / blue blow'),
  parryString: parryString(0.1, 'every blow of a boss string parried (the block tapped 0.1 s before each)'),
  // (ADR-hero-joins / ADR-hero-feet-plant: the joins and turns those switches are about)
  turns: {
    ...chain(5, 1, 'the light combo, the aim swung 70 degrees to his left before each hit (the feet through the turns)'),
    start: (c) => {
      c.hits = 0;
      c.lastAtk = null;
      c.aimA = 0;
      c.turnAim = () => {
        const p = c.g.player;
        c.aimA += 1.22;
        c.setAim({ x: p.position.x + 8 * Math.cos(c.aimA), z: p.position.z - 8 * Math.sin(c.aimA) });
      };
      c.turnAim();
      c.g.player._buffer('light');
    },
    frame: (c) => {
      const a = c.g.player.atk;
      if (c.hits < 5 && a && a !== c.turned && a.t >= (a.def.windup ?? 0) + (a.def.active ?? 0)) {
        c.turned = a;
        c.turnAim();
        c.g.player._buffer('light');
      }
    },
    focus: null,
  },
  runCut: {
    what: 'a run toward the boss, hit 1 out of it, the stick let go (the run, swing and stand joins)', dist: 9, max: 3, tail: 30,
    start: (c) => { c.g.input.setVirtualAxis(1, 0); },
    frame: (c, f) => {
      if (f === 40) c.g.player._buffer('light');
      if (f === 46) c.g.input.setVirtualAxis(0, 0);
    },
    done: (c, f) => f > 60 && !busy(c.g.player),
  },
  cutGuard: {
    what: 'hit 1, the guard raised in its recovery, held 0.6 s (a swing cancelled into the guard)', dist: 5, max: 2.5, tail: 24,
    start: (c) => { c.blockAt = -1; c.g.player._buffer('light'); },
    frame: (c, f) => {
      const a = c.g.player.atk;
      if (c.blockAt < 0 && a && a.t >= (a.def.windup ?? 0) + (a.def.active ?? 0) + 0.04) { press(c.g, '@block'); c.blockAt = f; }
      if (c.blockAt >= 0 && f === c.blockAt + 36) free(c.g, '@block');
    },
    done: (c, f) => c.blockAt >= 0 && f > c.blockAt + 36 && c.g.player.state !== 'block' && !busy(c.g.player),
  },
  perfectParry: parry(0.04, 'a perfect parry (the press 0.04 s before the blow)'),
  // (the same with 1.5 s after it: what the world does after the parry, a ring of air or dust, is in the clip)
  perfectParryAfter: { ...parry(0.04, 'a perfect parry and the 1.5 s after it'), tail: 90 },
  // (the trade clash, combat:clash: his cut meets the boss's blow in the air; the cut 0.15 s before the impact)
  trade: { ...parry(0.15, 'the trade clash: his cut meets the blow in the air, and the 1.5 s after it', '@attack'), dist: 2.2, tail: 90 },

  // (the move audit, scripts/moves/audit.mjs: every attack and every way he moves. Directions here are
  // relative to the boss, not the screen, so the side film and the player's view, ?filmFace=up, show one move)
  branch1_risingCrescent: branch(1, 'L then H: Rising Crescent, the heavy after hit 1'),
  branch2_horizonCleave: branch(2, 'L L then H: Horizon Cleave, the heavy after hit 2'),
  branch3_mountainSplitter: branch(3, 'L L L then H: Mountain Splitter, the heavy after hit 3'),
  branch4_earthbreaker: branch(4, 'L L L L then H: Earthbreaker, the heavy after hit 4'),
  chargeHalf: charge(40, 'the heavy held 0.67 s and let go: the dashing cleave, half charged'),
  chargeFull: charge(80, 'the heavy held 1.33 s (full) and let go: the dashing cleave, fully charged'),
  sprintSlash: {
    what: 'a sprint at the boss from 11 m, light pressed out of it: the bounding sprint slash', dist: 11, max: 3, tail: 16,
    start: (c) => { c.dir = rel(c, 1, 0); faceRun(c); press(c.g, '@sprint'); c.g.input.setVirtualAxis(c.dir.x, c.dir.y); },
    frame: (c, f) => {
      faceRun(c);
      if (f === 42) { press(c.g, '@attack'); c.cut = true; }
      if (f === 43) { free(c.g, '@attack'); free(c.g, '@sprint'); c.g.input.setVirtualAxis(0, 0); }
    },
    done: (c, f) => f > 46 && !busy(c.g.player),
  },
  rollCut: {
    what: 'a roll at the boss, light pressed in the roll: the low rising roll cut', dist: 6, max: 2.5, tail: 16,
    start: (c) => { c.dir = rel(c, 1, 0); c.g.input.setVirtualAxis(c.dir.x, c.dir.y); press(c.g, '@dodge'); },
    frame: (c, f) => {
      if (f === 1) free(c.g, '@dodge');
      if (f === 3) c.g.input.setVirtualAxis(0, 0);
      if (f === 14) press(c.g, '@attack');
      if (f === 15) free(c.g, '@attack');
    },
    done: (c, f) => f > 16 && !busy(c.g.player) && c.g.player.state !== 'roll',
  },
  runAttack: {
    what: 'a run at the boss from 9 m, hit 1 out of it, the stick let go (runCut, toward the boss from either staging)', dist: 9, max: 3, tail: 30,
    start: (c) => { c.dir = rel(c, 1, 0); faceRun(c); c.g.input.setVirtualAxis(c.dir.x, c.dir.y); },
    frame: (c, f) => {
      if (f < 40) faceRun(c);
      else if (f === 40) { c.setAim({ x: c.g.dragon.position.x, z: c.g.dragon.position.z }); c.g.player._buffer('light'); }
      if (f === 46) c.g.input.setVirtualAxis(0, 0);
    },
    done: (c, f) => f > 60 && !busy(c.g.player),
  },
  rollForward: roll(1, 0, 'a dodge roll toward the boss'),
  rollBackward: roll(-1, 0, 'a dodge roll away from the boss (the stick held back)'),
  rollLeft: roll(0, -1, 'a dodge roll to his left'),
  rollRight: roll(0, 1, 'a dodge roll to his right'),
  rollRun: {
    what: 'a dodge roll to his left with the stick held: the roll straight into the run, then the stop', dist: 5, max: 3, tail: 24,
    start: (c) => { c.dir = rel(c, 0, -1); faceRun(c); c.g.input.setVirtualAxis(c.dir.x, c.dir.y); press(c.g, '@dodge'); },
    frame: (c, f) => {
      faceRun(c);
      if (f === 1) free(c.g, '@dodge');
      if (f === 70) c.g.input.setVirtualAxis(0, 0);
    },
    done: (c, f) => f > 70 && c.g.player.state !== 'roll' && speed(c) < 0.2,
  },
  runAway: runMove('a run away from the boss (facing where he runs), the stick let go: the start, the run and the stop', [[0, -1, 0], [75, 0, 0]], 75),
  turnaround: runMove('a run away from the boss, the stick swung back at him (the turn round), then let go', [[0, -1, 0], [50, 1, 0], [100, 0, 0]], 100),
  sprintStop: runMove('a sprint away from the boss, the stick let go: the sprint and its stop', [[0, -1, 0, true], [80, 0, 0]], 80),
  strafe: {
    what: 'a run to his right with the aim kept on the boss (lock-on or mouse aim): the sideways run, then the stop', dist: 5, max: 3, tail: 24,
    start: (c) => { c.dir = rel(c, 0, 1); c.g.input.setVirtualAxis(c.dir.x, c.dir.y); },
    frame: (c, f) => { if (f === 70) c.g.input.setVirtualAxis(0, 0); },
    done: (c, f) => f > 70 && speed(c) < 0.2,
  },
};

/** The diagonal run (ADR-diag-run): the stick up-left at `mag`, Shift held when `sprint`, the cursor kept 10 m up the
 *  screen (world −Z) ahead of him every frame; 75 frames, then the stick let go. */
function diag(mag, sprint, what) {
  const k = mag * Math.SQRT1_2;
  const ahead = (c) => {
    const p = c.g.player.position;
    c.setAim({ x: p.x, z: p.z - 10 });
  };
  return {
    what, dist: 6, max: mag < 0.6 ? 3.5 : 3, freeAim: true, tail: 30,
    start: (c) => {
      ahead(c);
      if (sprint) press(c.g, '@sprint');
      c.g.input.setVirtualAxis(-k, k);
    },
    frame: (c, f) => {
      ahead(c);
      if (f === 75) {
        c.g.input.setVirtualAxis(0, 0);
        if (sprint) free(c.g, '@sprint');
      }
    },
    done: (c, f) => f >= 75 && c.g.player.groundVel && Math.hypot(c.g.player.groundVel.x, c.g.player.groundVel.z) < 0.2,
  };
}

/** The stick for `f` toward the boss and `r` to the hero's right, as the virtual stick (x right, y up the screen). */
function rel(c, f, r) {
  const p = c.g.player.position, d = c.g.dragon.position;
  let fx = d.x - p.x, fz = d.z - p.z;
  const L = Math.hypot(fx, fz) || 1;
  fx /= L;
  fz /= L;
  // (facing (fx, fz), his right is (-fz, fx); the stick's y is −z: up the screen is north)
  const wx = f * fx - r * fz, wz = f * fz + r * fx;
  return { x: wx, y: -wz };
}
const speed = (c) => Math.hypot(c.g.player.groundVel?.x ?? 0, c.g.player.groundVel?.z ?? 0);
/** The aim on the hero himself: no aim point to face, so he faces where he runs (as with a pad). */
const faceRun = (c) => c.setAim({ x: c.g.player.position.x, z: c.g.player.position.z });

/** A run: steps [frame, forward, right, sprint?] (the stick from that frame on), done once he stands after `last`. */
function runMove(what, steps, last) {
  return {
    what, dist: 5, max: 3.5, tail: 30,
    start: (c) => { c.dirs = steps.map(([f, fw, r, s]) => ({ f, s, ...rel(c, fw, r) })); faceRun(c); apply(c, 0); },
    frame: (c, f) => { faceRun(c); apply(c, f); },
    done: (c, f) => f >= last && speed(c) < 0.2,
  };
  function apply(c, f) {
    const st = c.dirs.find((d) => d.f === f);
    if (!st) return;
    c.g.input.setVirtualAxis(st.x, st.y);
    c.g.input.setVirtual('@sprint', !!st.s);
  }
}

/** A dodge roll with the stick `f` toward the boss and `r` to his right, the aim kept on the boss. */
function roll(f, r, what) {
  return {
    what, dist: 5, max: 2.5, tail: 20,
    start: (c) => { c.dir = rel(c, f, r); c.g.input.setVirtualAxis(c.dir.x, c.dir.y); press(c.g, '@dodge'); },
    frame: (c, fr) => {
      if (fr === 1) free(c.g, '@dodge');
      if (fr === 3) c.g.input.setVirtualAxis(0, 0);
    },
    done: (c, fr) => fr > 5 && c.g.player.state !== 'roll',
  };
}

/** n light hits, then the heavy pressed in the n-th hit's recovery: that hit's heavy branch (combat.js
 *  heavyAfter). focus: the heavy only (the sheet's hit n + 1). */
function branch(n, what) {
  const base = chain(n, n, what);
  return {
    ...base, max: 5, tail: 12,
    focus: { from: n + 1, to: n + 1 },
    start: (c) => { base.start(c); c.heavyAt = -1; },
    frame: (c, f) => {
      const p = c.g.player, a = p.atk;
      if (c.hits < n && (a || c.hits === 0)) p._buffer('light');
      if (c.hits === n && c.heavyAt < 0 && a && a.t >= (a.def.windup ?? 0) + (a.def.active ?? 0)) { press(c.g, '@heavy'); c.heavyAt = f; }
      if (c.heavyAt >= 0 && f === c.heavyAt + 1) free(c.g, '@heavy');
    },
    done: (c, f) => c.hits > n && !busy(c.g.player),
  };
}

/** The heavy held `frames` and let go: the charge, then the dashing cleave. */
function charge(frames, what) {
  return {
    what, dist: 5, max: 4, tail: 16,
    start: (c) => press(c.g, '@heavy'),
    frame: (c, f) => { if (f === frames) free(c.g, '@heavy'); },
    done: (c, f) => f > frames + 4 && !busy(c.g.player),
  };
}

/** The hero parries a boss blow: the boss's first normal (or blue) move at him, the block tapped
 *  `lead` s before its first real beat lands. */
function parry(lead, what, key = '@block') {
  return {
    what, dist: 2.6, max: 4, tail: 20,
    setup: (c) => {
      const ab = c.g.dragon.debug.abilities?.() ?? [];
      const ph = c.g.dragon.phase ?? 1;
      const pick = c.spec.with ?? (ab.find((a) => a.tell === 'normal' && (a.phase ?? 1) <= ph) ?? ab.find((a) => a.tell === 'blue' && (a.phase ?? 1) <= ph))?.name;
      c.withMove = pick;
    },
    start: (c) => {
      c.pressed = -1;
      c.parried = -1;
      holdCam(c);
      return !!c.withMove && c.g.dragon.debug.trigger(c.withMove);
    },
    frame: (c, f) => {
      const d = c.g.dragon, a = d.brain?.act;
      const b = a?.beats?.find((x) => !x.feint);
      if (c.pressed < 0 && b && b.impact - a.t <= lead) {
        press(c.g, key);
        c.pressed = f;
      }
      if (c.pressed >= 0 && f === c.pressed + 3) free(c.g, key);
      if (c.parried < 0 && (c.ev.includes('player:parry') || c.ev.includes('combat:clash'))) c.parried = f;
      c.tag = c.withMove;
    },
    done: (c, f) => c.pressed >= 0 && f > c.pressed + 10 && c.g.player.state !== 'parry' && c.g.dragon.mode !== 'act',
  };
}

/** The hero parries EVERY blow of a boss string (`--with`, default the boss's first normal move): the block
 *  tapped `lead` s before each real beat lands. */
function parryString(lead, what) {
  return {
    what, dist: 2.6, max: 7, tail: 40,
    setup: (c) => {
      const ab = c.g.dragon.debug.abilities?.() ?? [];
      c.withMove = c.spec.with ?? ab.find((a) => a.tell === 'normal')?.name;
      toPhase(c, ab.find((a) => a.name === c.withMove)?.phase ?? 1); // (a later phase's string: the boss in that phase first)
    },
    start: (c) => {
      c.pressed = -1;
      c.done = new Set();
      c.up = -1;
      holdCam(c);
      return !!c.withMove && c.g.dragon.debug.trigger(c.withMove);
    },
    frame: (c, f) => {
      const d = c.g.dragon, a = d.brain?.act;
      const b = a?.beats?.find((x) => !x.feint && !c.done.has(x) && x.impact - a.t <= lead && x.impact - a.t > -0.05);
      if (b) {
        c.done.add(b);
        free(c.g, '@block');
        press(c.g, '@block');
        c.pressed = f;
        c.up = f + 3;
      }
      if (f === c.up) free(c.g, '@block');
      c.tag = c.withMove;
    },
    done: (c, f) => c.pressed >= 0 && f > c.pressed + 30 && c.g.dragon.mode !== 'act' && c.g.player.state !== 'parry',
  };
}

/** `?filmHold=1`: the camera held where the game camera is as the move starts (a review aid: a slide or a push
 *  then shows as movement across a still floor instead of the camera following him). */
function holdCam(c) {
  let on = false;
  try {
    on = new URLSearchParams(location.search).get('filmHold') === '1';
  } catch {
    on = false;
  }
  const cam = c.g.camera;
  if (!on || !cam) return;
  cam.updateMatrixWorld();
  const e = cam.matrixWorld.elements, P = cam.position, D = 30; // (column 2: the camera's back axis)
  c.g.viewOverride = { pos: { x: P.x, y: P.y, z: P.z }, target: { x: P.x - e[8] * D, y: P.y - e[9] * D, z: P.z - e[10] * D } };
}

// ------------------------------------------------------------------ the bosses
/** A boss's moves: every Lab ability, plus a walk, circling, standing, and each reaction clip. */
function bossList(d) {
  const out = {};
  const kind = d.rig?.pt ? 'wyrm' : d.kit ? 'duelist' : 'other';
  for (const a of d.debug?.abilities?.() ?? []) {
    out[a.name] = {
      what: `${a.label ?? a.name} (${a.tell} tell, phase ${a.phase ?? 1})`, dist: kind === 'wyrm' ? 11 : 3, max: kind === 'wyrm' ? 7 : 6, tail: 20,
      setup: (c) => toPhase(c, a.phase ?? 1),
      start: (c) => c.g.dragon.debug.trigger(a.name),
      done: (c, f) => f > 2 && (kind === 'wyrm' ? !c.g.dragon.brain?.action : c.g.dragon.mode !== 'act'),
    };
  }
  if (kind === 'wyrm') Object.assign(out, wyrmBetween());
  if (kind === 'wyrm') {
    // (the wyrm polish pass, agent hind: its stand and its turns, the AI off: it turns to watch the hero)
    out.wyrmIdle = { what: 'standing and watching (6 s)', dist: 11, max: 6.2, start: () => true, done: (c, f) => f >= 360, tail: 0 };
    const turnTo = (deg, what) => ({
      what, dist: 11, max: 3.6, tail: 0,
      start: (c) => {
        const d = c.g.dragon, a = d.yaw + (deg * Math.PI) / 180, r = 11;
        c.g.player.debug.teleport(d.position.x + Math.sin(a) * r, d.position.z + Math.cos(a) * r);
        return true;
      },
      done: (c, f) => f >= 200,
    });
    out.wyrmTurn = turnTo(150, 'the hero put 150 degrees round to its left: it turns to face him (the AI off)');
    out.wyrmTurn90 = turnTo(-90, 'the hero put 90 degrees round to its right: it turns to face him (the AI off)');
  }
  if (kind !== 'duelist') return out;
  out.idle ={ what: 'his guard, standing (3 s)', dist: 3, max: 3.2, start: () => true, done: (c, f) => f >= 180, tail: 0 };
  // his footwork with the AI on and no move chosen (brain.gapT held off): a walk in from 9 m, circling at 3 m
  const foot = (dist, secs, what) => ({
    what, dist, max: secs + 0.5, tail: 0,
    start: (c) => { c.g.dragon.debug.setAI(true); hold(c); },
    frame: (c) => hold(c),
    done: (c, f) => {
      if (f >= secs * 60) { c.g.dragon.debug.setAI(false); return true; }
      return false;
    },
  });
  out.walk = foot(9, 2.2, 'his approach from 9 m (the AI on, no move chosen)');
  out.circle = foot(3, 3, 'circling in reach (the AI on, no move chosen)');
  // THE SLAM (?slam=a, ADR-arena-throws): the hero's full-charge cleave lands with a piece of the set at his back
  // (`--query slam=a` against `--base-query slam=0`). He is put `gap` m in front of the nearest standing piece
  // that stands up (a pillar, a colossus, a car ...), the hero east of him; his guard held down so the cut lands.
  out['slam:cleave'] = {
    what: 'the hero full-charge cleave lands with a piece of the set at his back (?slam=a throws him into it)', dist: 3.2, max: 4.5, tail: 45,
    setup: (c) => slamStage(c),
    start: (c) => { slamHold(c); press(c.g, '@heavy'); },
    frame: (c, f) => {
      slamHold(c);
      if (f === 75) free(c.g, '@heavy');
    },
    done: (c, f) => f > 90 && c.g.dragon.mode !== 'react' && !busy(c.g.player),
  };
  // the riposte's throw: his first blue blow parried (a plain parry, as the training's 'deathblowBlue': four
  // perfect parries behind the hero), the planted combo answers it and its last blow throws him into the piece
  out['slam:riposte'] = {
    what: 'a blue blow parried, the planted combo, its last blow throws him into the piece at his back (?slam=a)', dist: 3.2, max: 8, tail: 45,
    setup: (c) => {
      slamStage(c);
      const ab = c.g.dragon.debug.abilities?.() ?? [];
      c.withMove = ab.find((a) => a.tell === 'blue' && (a.phase ?? 1) <= (c.g.dragon.phase ?? 1))?.name;
    },
    start: (c) => {
      const d = c.g.dragon, p = c.g.player;
      c.pressed = -1;
      p.parryRun = 4;
      if (Number.isFinite(d.posture)) d.posture = 30;
      hold(c);
      return !!c.withMove && d.debug.trigger(c.withMove);
    },
    frame: (c, f) => {
      hold(c);
      const a = c.g.dragon.brain?.act, b = a?.beats?.find((x) => !x.feint);
      if (c.pressed < 0 && b && b.impact - a.t <= 0.2185) {
        press(c.g, '@block');
        c.pressed = f;
      }
      if (c.pressed >= 0 && f === c.pressed + 3) free(c.g, '@block');
      c.tag = c.withMove;
    },
    done: (c, f) => c.pressed >= 0 && f > c.pressed + 60 && !c.g.player.db?.phase && c.g.dragon.mode !== 'react' && c.g.dragon.mode !== 'act' && !busy(c.g.player),
  };
  for (const k of Object.keys(d.brain?.C ?? {})) {
    if (!REACTS.has(k)) continue;
    out[`react:${k}`] = {
      what: `his reaction clip '${k}'`, dist: 3, max: 4, tail: 20,
      start: (c) => c.g.dragon.brain.startReact(k),
      done: (c, f) => f > 2 && c.g.dragon.mode !== 'react',
    };
  }
  return out;
}
/** The wyrm between its moves (the tail's flow, ?tailFlow): standing, walking at a far hero, turning to one behind it.
 *  The AI on where it moves, with no move chosen (its idle timer held). */
function wyrmBetween() {
  const still = (c) => {
    const b = c.g.dragon.brain;
    b.idleTimer = 5;
    if (b.seek) b.seek.on = false;
    hold(c);
  };
  const keep = (c, ang, r) => {
    const d = c.g.dragon, a = d.yaw + ang;
    c.g.player.debug.teleport(d.position.x + Math.sin(a) * r, d.position.z + Math.cos(a) * r);
  };
  const end = (secs) => (c, f) => {
    if (f < secs * 60) return false;
    c.g.dragon.debug.setAI(false);
    return true;
  };
  return {
    idle: { what: 'the wyrm standing between its moves (5 s)', dist: 11, max: 5.5, tail: 0, start: () => true, done: (c, f) => f >= 300 },
    walk: {
      what: 'the wyrm walking at a far hero (4 s, the AI on, no move chosen)', dist: 11, max: 4.5, tail: 0,
      start: (c) => { c.g.dragon.debug.setAI(true); still(c); keep(c, 0, 40); },
      frame: (c, f) => { still(c); keep(c, 0.15 * Math.sin(f / 60), 40); },
      done: end(4),
    },
    turn: {
      what: 'the wyrm turning to a hero behind it (4 s, the AI on, no move chosen)', dist: 11, max: 4.5, tail: 0,
      start: (c) => { c.g.dragon.debug.setAI(true); still(c); keep(c, Math.PI * 0.85, 13); c.turnAt = { x: c.g.player.position.x, z: c.g.player.position.z }; },
      frame: (c) => { still(c); if (c.turnAt) c.g.player.debug.teleport(c.turnAt.x, c.turnAt.z); },
      done: end(4),
    },
  };
}
const REACTS = new Set(['flinch', 'stagger', 'recoil', 'parried', 'guardHit', 'block', 'knockdown', 'broken', 'hurt', 'deflect', 'staggerHeavy']);
const hold = (c) => {
  const b = c.g.dragon.brain;
  b.gapT = 1e9;
  if (b.counter) b.counter.pending = false;
};

/** The slam's film: him `gap` m east of a tall piece west of the arena's middle (the hero comes from the east, so
 *  the blow throws him west into it). */
function slamStage(c, gap = 2.7) {
  const g = c.g, d = g.dragon, W = g.world?.destructibles;
  const list = (W?.list ?? []).filter((b) => b.state === 0 && !b.floor && !b.border && !b.top && b.h > 1.6 && b.hp < Infinity && b.x < -4);
  list.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const b = list.find((q) => Math.abs(q.z) < 3) ?? list[0];
  if (!b) return;
  c.piece = b;
  d.position.set(b.x + b.r + gap, 0, b.z);
  d.yaw = Math.PI / 2;
  hold(c);
}
const slamHold = (c) => {
  hold(c);
  c.g.dragon.brain.raiseT = 99; // (his guard down: the cleave lands)
};

/** Put a duelist in phase / form n (the change not played, as the Lab's `_skipToPhase`) before a move of that phase. */
function toPhase(c, n) {
  const d = c.g.dragon;
  if (!(n > (d.phase ?? 1))) return;
  if (typeof d.debug?.setForm === 'function') d.debug.setForm(n);
  else d.enterPhase?.(n);
  c.T(30);
}

/** Other names the hero's moves answer to. */
export const HERO_ALIAS = {
  light1: 'hit1_drawCut', light2: 'hit2_flatBackhand', light3: 'hit3_risingSlash', light4: 'hit4_straightThrust', light5: 'hit5_heavyCrush',
  ending: 'hit5_heavyCrush', join12: 'join1to2', join23: 'join2to3', join34: 'join3to4', join45: 'join4to5', hold: 'idle', single_drawCut: 'hit1_drawCut',
};

export const MOVES = { hero: { stage }, boss: { stage } };
export const heroMoves = () => {
  const out = { ...HERO };
  for (const [a, k] of Object.entries(HERO_ALIAS)) out[a] = HERO[k];
  return out;
};
export const heroNames = () => Object.keys(HERO);
export const bossMoves = (d) => bossList(d);
