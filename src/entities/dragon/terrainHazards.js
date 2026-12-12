import { HAZARDS, hazardOn, pitLook } from './tuningHazards.js';
import { TELL } from '../../combat/rules.js';
import { STATE, fallHint } from '../../world/destructibles.js';
import { WRECK } from '../../world/wreckage.js';
import { BREAK, BLOW } from '../../world/breakTuning.js';
import { mulberry32 } from '../../core/rng.js';

// The terrain fights too (ADR-terrain-hazards; tuning and the switch in tuningHazards.js): the clearing
// round the Cinder Wyrm helps the hero and hurts him. dragon.terrainHaz (class TerrainHazards):
//
//   fall   trees at the clearing's edge come down when the wyrm shakes them (2026-12-01: never on a clock): its
//          roar (any edge tree), a heavy step or a landing (one near where it struck); the tree goes over
//          AWAY from what shook it: a creak (the tree shudders and leans, its leaves and the grit at its foot
//          shake off: creak s), then the world's own topple (world/destructibles.js: its red tell from the moment
//          it goes, its flash, the strip marked on the ground, the blow under it, the trunk left lying).
//          The log it leaves is cover and a wall: circles in the colliders along it (soft: the wyrm's
//          body ploughs through), and it takes the wyrm's bullets and breath for the hero behind it
//   burn   a burning tree near the hero sheds flaming branches (each a red circle of the wyrm's hazards,
//          hazards.js: the ground glows under it, it tells and flashes, one blow) and, part way through
//          its burn, may go over toward him; where its crown lands, burning splinters fly
//   cover  blocks(...) (bullets.js: a bullet meets a log) / shields(...) (the breath: a piece or a log
//          between the maw and the hero takes the tick, and catches) / chargeCrash(d, a) (attacks.js: the
//          charge's snout meets a big tree, a boulder or a log: it bursts away from the hero, the wyrm reels)
//   quake  a heavy slam or a landing (dragon:step heavy, dragon:land) cracks the floor (world.groundBlow)
//          and throws rocks up (red circles again); in the last phase the same slam may split the burning
//          ground: a crack runs from where it struck toward the hero and the ground caves in to a burning pit
//          at its end (1.8 s warning: the crack runs and glows, the ground heats; the cave-in a red blow), then
//          contact burns (blockable ticks, none while rolling) until the reset
//
// Pieces in the air are this module's (a pooled shot each: drawn as glyph particles and heat in the fire
// field), their blows the wyrm's hazards'. Never two answers at once: nothing cued here lands within
// HAZARDS.sep of a cued blow of the wyrm's needing the other answer (brain._clash; a piece that would
// is thrown harmless and uncued, a tree waits, a pit waits); the wyrm's own picks read the hazard
// circles back (ai.js _clash), and a falling tree asks at its flash (brain.worldClash).
// Seeded (its own stream, reset with the fight); no per-frame allocation (pooled records, reused
// scratch); never throws (update is guarded); everything is cleared on the reset, death and (the
// pieces in the air) a phase change.

const { INTACT, FALLING, BROKEN } = STATE;
const H = HAZARDS;
const FIGHT = new Set(['combat', 'staggered', 'airborne']);
const LEAVES = 'o0O8@&';
const WOOD_CHIPS = BREAK.mats.wood.chips;
const STONE_CHIPS = BREAK.mats.stone.chips;
const DUST = ",.`:'";
const CRACK = '/\\|-';
const SPARKS = '*+x.';
const LEAF_COL = [0.16, 0.2, 0.1], LEAF_END = [0.08, 0.1, 0.05];
const DUST_COL = [0.32, 0.27, 0.2], DUST_END = [0.12, 0.1, 0.08];
const STONE_COL = [0.42, 0.39, 0.35], STONE_END = [0.2, 0.19, 0.17];
const WOOD_COL = [0.4, 0.29, 0.18], WOOD_END = [0.16, 0.11, 0.07];
const EMBER_COL = [3.2, 1.1, 0.3], EMBER_END = [0.9, 0.12, 0.03];
const CRACK_COL = [2.6, 0.7, 0.16], CRACK_END = [0.9, 0.12, 0.03];
const G = 22; // m/s^2 the pieces in the air fall at (BREAK.thrown.gravity)
const MAX_SHOTS = 32, MAX_LOGS = 12, MAX_PITS = 6, MAX_CREAKS = 3, MAX_WATCH = 6, MAX_BURNS = 16;
const SHOT = Object.freeze({ ROCK: 0, BRANCH: 1, SPLINTER: 2, SHARD: 3 });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

/** Distance from (px, pz) to the segment a → b; `out.t` = where along it (0..1). */
function segDist(px, pz, ax, az, bx, bz, out) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 1e-9 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  if (out) out.t = t;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** Do the segments a → b and c → d cross (2D)? */
function crosses(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  const d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx);
  const d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Distance between two segments (2D; 0 when they cross). */
function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {
  if (crosses(ax, az, bx, bz, cx, cz, dx, dz)) return 0;
  return Math.min(segDist(ax, az, cx, cz, dx, dz, null), segDist(bx, bz, cx, cz, dx, dz, null), segDist(cx, cz, ax, az, bx, bz, null), segDist(dx, dz, ax, az, bx, bz, null));
}

const blankShot = () => ({
  on: false, kind: 0, t: 0, T: 1, x0: 0, y0: 0, z0: 0, vx: 0, vy: 0, vz: 0, tx: 0, tz: 0, x: 0, y: 0, z: 0,
  ang: 0, w: 0, acc: 0, fire: false, power: 0,
});
const blankLog = () => ({ on: false, e: null, x: 0, z: 0, dx: 1, dz: 0, len: 1, r: 0.5, hp: 1, cols: [], igniteT: 0 });
const blankPit = () => ({ on: false, x: 0, z: 0, r: 2, t: 0, warn: 1.8, open: false, tickT: 0, acc: 0, acc2: 0, a0: 0, cracked: false });
const blankCreak = () => ({ on: false, b: null, t: 0, dx: 0, dz: 1, held: 0, leafAcc: 0, shT: 0, why: '' });
const blankWatch = () => ({ on: false, b: null, burning: false, t: 0 });
const blankBurn = () => ({ on: false, b: null, next: 0, at: -1 });

export class TerrainHazards {
  constructor(d) {
    this.d = d;
    this.game = d.game;
    this.rng = mulberry32(H.seed);
    this.shots = Array.from({ length: MAX_SHOTS }, blankShot);
    this.logs = Array.from({ length: MAX_LOGS }, blankLog);
    this.pits = Array.from({ length: MAX_PITS }, blankPit);
    this.creaks = Array.from({ length: MAX_CREAKS }, blankCreak);
    this.watch = Array.from({ length: MAX_WATCH }, blankWatch);
    this.burns = Array.from({ length: MAX_BURNS }, blankBurn);
    this._near = [];
    this._seg = { t: 0 };
    this._p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 0.4, sizeEnd: 0.4, glyph: '.', color: null, colorEnd: null, alpha: 1, alphaEnd: 0, gravity: 0, drag: 0, spin: 0, rot: 0, flicker: 0 };
    this._blob = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0.5, size: 1, sizeEnd: 1.6, heat: 0.8, heatEnd: 0.2, kind: 'fire', drag: 1, gravity: 2 };
    this._from = { x: 0, z: 0 };
    this._pt = { x: 0, y: 0.5, z: 0 };
    this._tick = { damage: 0, from: this._from, knockback: 0, knockdown: false, kind: 'fire', burn: 0, tell: TELL.NORMAL, parryable: false, blockable: true, attack: 'caveIn', plunge: false, point: this._pt };
    this._circle = { kind: 'rock', attack: 'quakeRock', x: 0, z: 0, r: 1, delay: 1, damage: 0, burn: 0, knockback: 0, knockdown: false, announce: true, noBlow: false };
    this._blow = { kind: BLOW.BLUNT, by: 'boss', dx: 0, dz: 0, y: 0.6, src: -1 };
    this._mark = { kind: 'slam', power: 1, r: 2, dx: 0, dz: 0, len: 0, by: 'boss', hot: false };
    this._wear = { kind: 'wear', mat: 'wood', x: 0, y: 0, z: 0, power: 3, by: 'world', id: -1 };
    this._crashEv = { kind: 'crash', mat: 'wood', x: 0, y: 0.4, z: 0, power: 1, by: 'boss', id: -1 };
    // what the events asked for (handled in update: the handlers only note it)
    this._slamX = 0;
    this._slamZ = 0;
    this._slam = false;
    this._roar = false;
    this._land = false;
    // (what shook the ground this frame, for the falls: a heavy step or a landing, the quake's switch or not)
    this._shake = false;
    this._shakeX = 0;
    this._shakeZ = 0;
    this._roarPend = 0; // s a roar heard before the fight began is still waiting for it (the wake's roar)
    this._cause = { x: 0, z: 0, reach: 0 };
    this.stats = { falls: 0, branches: 0, collapses: 0, rocks: 0, splinters: 0, pits: 0, blocked: 0, shielded: 0, crashes: 0, held: 0 };
    const ev = this.game.events;
    if (ev?.on) {
      ev.on('dragon:step', (e) => {
        if (e?.heavy) this._onSlam(e.x, e.z);
      });
      ev.on('dragon:land', (e) => {
        this._land = true;
        this._onSlam(e?.x, e?.z);
      });
      ev.on('dragon:roar', () => {
        this._roar = true;
        this._roarPend = 2;
      });
    }
    this.reset();
  }

  /** Is any piece on? (off: nothing here runs, nothing is drawn) */
  get active() {
    const O = H.on;
    return O.fall || O.burn || O.cover || O.quake;
  }

  _onSlam(x, z) {
    if (!fin(x) || !fin(z)) return;
    this._shake = true;
    this._shakeX = x;
    this._shakeZ = z;
    if (!hazardOn('quake')) return;
    this._slam = true;
    this._slamX = x;
    this._slamZ = z;
  }

  get W() {
    const W = this.game.world?.destructibles;
    return W && Array.isArray(W.list) ? W : null;
  }

  get now() {
    return this.game.time ?? 0;
  }

  _r(a, b) {
    return a + (b - a) * this.rng();
  }

  /** Would a cued blow landing `inS` s from now stack with one of the wyrm's needing the other answer? */
  _clash(inS) {
    const B = this.d.brain;
    if (!B?._clash) return false;
    try {
      return !!B._clash(this.now + inS, 'dodge', H.sep, null);
    } catch {
      return false;
    }
  }

  _hero() {
    const p = this.game.player;
    const pp = p?.position;
    return pp && fin(pp.x) && fin(pp.z) && p.alive !== false ? pp : null;
  }

  // ------------------------------------------------------------------ the frame
  update(dt) {
    if (!(dt > 0)) return;
    if (!this.active) {
      if (this._busy) this.reset();
      return;
    }
    try {
      this._update(dt);
    } catch (err) {
      console.error('[dragon] terrain hazards update failed', err);
      this.reset();
    }
  }

  _update(dt) {
    const d = this.d;
    if (d.state === 'dying' || d.state === 'dead' || d.state === 'sleeping') {
      if (this._busy) this.reset();
      this._slam = this._roar = this._land = this._shake = false;
      return;
    }
    if (d.phase !== this._phase) {
      // (the wyrm's hazards clear on a phase change: what is in the air of ours goes with their blows)
      this._phase = d.phase;
      for (const s of this.shots) s.on = false;
      for (const c of this.creaks) this._dropCreak(c);
      this._pitsThisPhase = 0;
    }
    this._busy = true;
    const fighting = FIGHT.has(d.state);
    if (fighting) this.fightT += dt;
    const hero = this._hero();
    if (hazardOn('fall')) this._fallDirector(dt, fighting, hero);
    this._creaks(dt, hero);
    this._watching();
    if (hazardOn('burn') && fighting && hero) this._burning(dt, hero);
    if (hazardOn('quake') && this._slam && fighting) this._quake(hero);
    this._slam = this._roar = this._land = this._shake = false;
    if (fighting) this._roarPend = 0;
    else if (this._roarPend > 0) this._roarPend -= dt;
    this._shots(dt);
    this._pitsStep(dt, hero);
    this._logsStep(dt);
  }

  // ------------------------------------------------------------------ 1. trees fall
  _fallDirector(dt, fighting, hero) {
    const F = H.fall, d = this.d;
    if (!fighting || !hero) return;
    // what shook a tree this frame: the roar (from the wyrm's maw: any edge tree) or a heavy step / a landing
    // (from where it struck: one near it). Nothing else fells one
    const roar = this._roar || this._roarPend > 0;
    if (!roar && !this._shake) return;
    const early = this.fightT < F.early.secs && this._open < F.early.falls;
    let want = false, why = '';
    if (early) {
      if (this.now - this._lastFall >= F.early.gap) {
        if (roar) want = true, (why = 'roar');
        else if (this.rng() < F.early.slam) want = true, (why = this._land ? 'land' : 'slam');
      }
    } else if (this._after < F.after.max && this.now - this._lastFall >= F.after.gap) {
      if (roar && this.rng() < F.after.roar) want = true, (why = 'roar');
      else if (this._land && this.rng() < F.after.land) want = true, (why = 'land');
      else if (this._shake && !this._land && this.rng() < F.after.slam) want = true, (why = 'slam');
    }
    this._roarPend = 0;
    if (!want) return;
    let c = null;
    for (const k of this.creaks) if (!k.on) c = k;
    if (!c) return;
    const C = this._cause;
    if (why === 'roar') {
      const m = d.rig?.pt?.mouth;
      C.x = fin(m?.x) ? m.x : d.position.x;
      C.z = fin(m?.z) ? m.z : d.position.z;
      C.reach = F.roarReach;
    } else {
      C.x = this._shakeX;
      C.z = this._shakeZ;
      C.reach = F.slamReach;
    }
    let b = this._pickTree(hero, false, C), miss = false;
    if (!b && early) {
      b = this._pickTree(hero, true, C);
      miss = true;
    }
    if (!b) return;
    if (early) this._open++;
    else this._after++;
    this._lastFall = this.now;
    // (one that does not reach him comes down straight over the clearing)
    const R = Math.hypot(b.x, b.z) || 1;
    if (miss) this._startCreak(c, b, hero, why, -b.x / R, -b.z / R);
    else this._startCreak(c, b, hero, why);
  }

  /**
   * The tree at the clearing's edge that would come down nearest the hero (null: none can). `any`: none
   * reaches him (he keeps to the middle): the edge tree nearest him, falling his way (the moment, not a blow).
   */
  _pickTree(hero, any = false, cause = null) {
    const W = this.W;
    if (!W) return null;
    const F = H.fall, d = this.d;
    const near = this._near;
    // (with a cause: the trees it reaches, going over away from it)
    const n = cause ? W.around(cause.x, cause.z, cause.reach, near, 256) : W.around(hero.x, hero.z, any ? 22 : 14, near, 256);
    let best = null, bs = Infinity;
    const wx = d.position.x, wz = d.position.z;
    for (let i = 0; i < n; i++) {
      const b = near[i];
      if (b.mat !== 'wood' || b.wall || b.lightPiece || !(b.h >= F.minH) || b.burn > 0 || b.y0 > 0) continue;
      if (b.kind !== 'tree' && b.kind !== 'deadTree') continue;
      if (this._creaking(b)) continue;
      const R = Math.hypot(b.x, b.z);
      if (R < F.ring[0] || R > F.ring[1]) continue;
      const dh = Math.hypot(hero.x - b.x, hero.z - b.z);
      if (cause) {
        // shaken loose by what reached it, it comes down the way it leans: over the clearing (an edge tree
        // grows out toward the open light). Toward the hero if he is within `inward` of that and within its
        // reach (a blow); `any`: over the clearing, the nearest line to him (the moment, not a blow)
        const cl = Math.hypot(b.x - cause.x, b.z - cause.z);
        if (cl > cause.reach || dh < F.near) continue;
        const ix = -b.x / R, iz = -b.z / R;
        const toward = (hero.x - b.x) / dh * ix + (hero.z - b.z) / dh * iz;
        const hit = toward >= Math.cos(F.inward) && dh <= b.h * F.reach + 1.5;
        if (!any && !hit) continue;
        const ux = hit ? (hero.x - b.x) / dh : ix, uz = hit ? (hero.z - b.z) / dh : iz;
        if (segDist(wx, wz, b.x, b.z, b.x + ux * b.h, b.z + uz * b.h, null) < F.clearWyrm) continue;
        const s = (hit ? Math.abs(dh - b.h * 0.55) : segDist(hero.x, hero.z, b.x, b.z, b.x + ux * b.h, b.z + uz * b.h, null) + 20) + this.rng() * 1.5;
        if (s < bs) {
          bs = s;
          best = b;
        }
        continue;
      }
      if (dh < F.near || (!any && dh > b.h * F.reach + 1.5)) continue;
      // its line toward the hero must keep off the wyrm's root
      const ux = (hero.x - b.x) / dh, uz = (hero.z - b.z) / dh;
      if (segDist(wx, wz, b.x, b.z, b.x + ux * b.h, b.z + uz * b.h, null) < F.clearWyrm) continue;
      // nearer the middle of its reach is better (the trunk lands across him, not with its tip)
      const s = (any ? dh : Math.abs(dh - b.h * 0.55)) + this.rng() * 1.5;
      if (s < bs) {
        bs = s;
        best = b;
      }
    }
    return best;
  }

  _creaking(b) {
    for (const c of this.creaks) if (c.on && c.b === b) return true;
    return false;
  }

  _startCreak(c, b, hero, why, awayX = NaN, awayZ = NaN) {
    const F = H.fall;
    // (given a way: that way, as it is; else toward the hero, turned off him a little)
    const away = fin(awayX) && fin(awayZ);
    let dx = away ? awayX : hero.x - b.x, dz = away ? awayZ : hero.z - b.z;
    const l = Math.hypot(dx, dz) || 1;
    const a = away ? 0 : (this.rng() - 0.5) * 2 * F.aim;
    const ca = Math.cos(a), sa = Math.sin(a);
    dx /= l;
    dz /= l;
    c.on = true;
    c.b = b;
    c.t = 0;
    c.held = 0;
    c.dx = dx * ca - dz * sa;
    c.dz = dx * sa + dz * ca;
    c.leafAcc = 0;
    c.shT = 0;
    c.why = why;
    // the creak's sound: the world's own lean (world:impact 'wear' stage 3: audio/sfx.js, the living
    // world's tremor plays its treeCreak)
    const e = this._wear;
    e.x = b.x;
    e.y = b.h * 0.6;
    e.id = b.id ?? -1;
    e.z = b.z;
    this.game.events?.emit?.('world:impact', e);
  }

  _dropCreak(c) {
    if (c.on && c.b && c.b.state === INTACT && this.W?.lean) this.W.lean(c.b, 0, 0, 0);
    c.on = false;
    c.b = null;
  }

  _creaks(dt, hero) {
    const F = H.fall, W = this.W;
    for (const c of this.creaks) {
      if (!c.on) continue;
      const b = c.b;
      if (!W || !b || b.state !== INTACT) {
        c.on = false;
        c.b = null;
        continue;
      }
      c.t += dt;
      const u = clamp(c.t / F.creak, 0, 1);
      W.lean?.(b, F.lean * u * u, c.dx, c.dz);
      c.shT -= dt;
      if (c.shT <= 0) {
        c.shT = 0.16;
        W.shudder?.(b, F.shudder * (0.5 + 0.5 * u), c.dx, c.dz);
      }
      this._creakFx(c, b, dt, u);
      if (u > 0.45 && fallHint() === 'b') this._barkCrack(c, b, dt, u);
      if (c.t < F.creak) continue;
      // it goes: unless a blow of the wyrm's needing the other answer would land with it (then it holds)
      const T = clamp(BREAK.topple.time * Math.sqrt(b.h / 5), 0.55, 1.5);
      if (this._clash(T) && c.held < F.hold) {
        c.held += dt;
        this.stats.held++;
        continue;
      }
      if (c.held >= F.hold) {
        this._dropCreak(c);
        continue;
      }
      // (it goes on from its lean: destructibles' _fall hands the lean over to the fall)
      if (W.topple(b, c.dx, c.dz, 'world')) {
        this.stats.falls++;
        this._watchFall(b, false);
      }
      c.on = false;
      c.b = null;
    }
  }

  /**
   * The bark splitting at its foot over the creak's second half (?fallHint=b: the chips that peel off the
   * falling trunk start here): flakes spring off the back of the trunk, low, the side away from its fall,
   * where the wood is tearing (glyph particles in the bark's hue).
   */
  _barkCrack(c, b, dt, u) {
    const fx = this.game.fx?.alpha;
    if (!fx) return;
    c.barkAcc = (c.barkAcc ?? 0) + dt * 14 * (u - 0.3);
    const p = this._p, r = Math.max(0.15, (b.r ?? 0.4) * 0.55);
    while (c.barkAcc >= 1) {
      c.barkAcc -= 1;
      const a = (this.rng() - 0.5) * 1.6; // round the back of the trunk
      const bx = -c.dx * Math.cos(a) - c.dz * Math.sin(a), bz = -c.dz * Math.cos(a) + c.dx * Math.sin(a);
      p.x = b.x + bx * r;
      p.y = 0.3 + 1.4 * this.rng();
      p.z = b.z + bz * r;
      p.vx = bx * (0.8 + 1.2 * this.rng());
      p.vy = 0.6 + 1.0 * this.rng();
      p.vz = bz * (0.8 + 1.2 * this.rng());
      p.life = 0.45 + 0.2 * this.rng();
      p.size = p.sizeEnd = 0.26 + 0.1 * this.rng();
      p.glyph = WOOD_CHIPS;
      p.color = WOOD_COL;
      p.colorEnd = WOOD_END;
      p.gravity = -9;
      p.drag = 0.4;
      p.spin = (this.rng() - 0.5) * 10;
      p.rot = this.rng() * 6.283;
      p.alpha = 1;
      p.alphaEnd = 0.8;
      p.flicker = 0;
      fx.spawn(p);
    }
  }

  /** Leaves off the crown, grit at its foot (glyph particles; the leaves in the crown's own letters). */
  _creakFx(c, b, dt, u) {
    const F = H.fall, fx = this.game.fx?.alpha;
    if (!fx) return;
    const q = this.W?.q ?? 1;
    c.leafAcc += dt * ((F.leaves + F.dust) / F.creak) * q * (0.4 + u);
    const p = this._p;
    while (c.leafAcc >= 1) {
      c.leafAcc -= 1;
      const leaf = this.rng() < F.leaves / (F.leaves + F.dust);
      const a = this.rng() * 6.283;
      if (leaf) {
        const rr = b.r * 3 * Math.sqrt(this.rng());
        p.x = b.x + Math.cos(a) * rr + c.dx * b.h * 0.12 * u;
        p.y = b.h * (0.6 + 0.35 * this.rng());
        p.z = b.z + Math.sin(a) * rr + c.dz * b.h * 0.12 * u;
        p.vx = Math.cos(a) * 0.6 + c.dx * 0.8;
        p.vy = -0.2 - this.rng() * 0.6;
        p.vz = Math.sin(a) * 0.6 + c.dz * 0.8;
        p.life = 1.2 + this.rng() * 0.6;
        p.size = 0.3 + this.rng() * 0.1;
        p.sizeEnd = 0.18;
        p.glyph = LEAVES;
        p.color = LEAF_COL;
        p.colorEnd = LEAF_END;
        p.gravity = -3;
        p.drag = 1.6;
        p.spin = (this.rng() - 0.5) * 4;
      } else {
        const rr = b.r + 0.2 + this.rng() * 0.5;
        p.x = b.x + Math.cos(a) * rr;
        p.y = 0.08;
        p.z = b.z + Math.sin(a) * rr;
        p.vx = Math.cos(a) * 0.5;
        p.vy = 0.8 + this.rng() * 1.4;
        p.vz = Math.sin(a) * 0.5;
        p.life = 0.5 + this.rng() * 0.3;
        p.size = 0.26;
        p.sizeEnd = 0.14;
        p.glyph = DUST;
        p.color = DUST_COL;
        p.colorEnd = DUST_END;
        p.gravity = -12;
        p.drag = 0.6;
        p.spin = 0;
      }
      p.alpha = 1;
      p.alphaEnd = 0;
      p.rot = this.rng() * 6.283;
      p.flicker = 0;
      fx.spawn(p);
    }
  }

  _watchFall(b, burning) {
    for (const w of this.watch) {
      if (w.on) continue;
      w.on = true;
      w.b = b;
      w.burning = burning;
      w.t = this.now;
      return;
    }
  }

  /** A tree of ours came down: its floor mark, its log (cover, colliders), a burning one's splinters. */
  _watching() {
    for (const w of this.watch) {
      if (!w.on) continue;
      const b = w.b;
      if (!b || b.state === INTACT) {
        w.on = false; // (the reset stood it up again)
        continue;
      }
      if (b.state === FALLING) continue;
      w.on = false;
      if (b.state !== BROKEN) continue;
      const dx = b.dx, dz = b.dz, len = b.h, off = b.fallOff || 0;
      const M = H.fall.mark, m = this._mark;
      m.kind = M.kind;
      m.power = M.power * clamp(b.weight ?? 1, 0.6, 1.3);
      m.r = M.r;
      m.dx = dx;
      m.dz = dz;
      m.len = len * 0.9;
      m.by = 'boss';
      m.hot = w.burning;
      this.game.world?.groundBlow?.(b.x + dx * off, b.z + dz * off, m);
      this._takeLogs(b, w.t);
      if (w.burning) this._splinters(b);
    }
  }

  /** The logs the wreckage laid for felled `b` (since time t0) become cover and a wall. */
  _takeLogs(b, t0) {
    const R = this.W?.wreck;
    if (!R?.live) return;
    const L = R.live, F = H.fall.log;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!e.on || (e.kind !== WRECK.LOG && e.kind !== WRECK.CHAR) || !(e.t >= t0 - 0.05) || e.pitch > 0.8) continue;
      // (laid along its fall, from its stump)
      if (segDist(e.x, e.z, b.x, b.z, b.x + b.dx * (b.h + 1), b.z + b.dz * (b.h + 1), null) > 1.6) continue;
      if (this._hasLog(e)) continue;
      this._addLog(e, F);
    }
  }

  _hasLog(e) {
    for (const g of this.logs) if (g.on && g.e === e) return true;
    return false;
  }

  _addLog(e, F) {
    let g = null, live = 0;
    for (const k of this.logs) {
      if (k.on) live++;
      else if (!g) g = k;
    }
    if (!g || live >= H.fall.maxLogs) return;
    g.on = true;
    g.e = e;
    g.x = e.x;
    g.z = e.z;
    g.dx = e.dx;
    g.dz = e.dz;
    g.len = Math.max(0.5, e.len);
    g.r = Math.max(F.r, e.r);
    g.hp = F.hp;
    g.igniteT = 0;
    const C = this.game.world?.colliders;
    g.cols.length = 0;
    if (C?.add) {
      for (let s = F.colliders * 0.5; s < g.len; s += F.colliders) {
        const c = C.add(g.x + g.dx * s, g.z + g.dz * s, g.r * 0.9, 'trunk');
        c.soft = true; // (the wyrm's body ploughs through wood)
        g.cols.push(c);
      }
    }
  }

  _dropLog(g, crumble) {
    if (!g.on) return;
    g.on = false;
    const C = this.game.world?.colliders;
    for (const c of g.cols) C?.remove?.(c);
    g.cols.length = 0;
    if (crumble && g.e?.on) this.W?.wreck?.crumble?.(g.e);
    g.e = null;
  }

  _logsStep(dt) {
    for (const g of this.logs) {
      if (!g.on) continue;
      // (the wreckage took it back: its pool's oldest sinks, the reset)
      if (!g.e?.on || g.e.sink > 0) this._dropLog(g, false);
      else if (g.igniteT > 0) g.igniteT -= dt;
    }
  }

  /** A log takes `power` (a bullet, the breath): chips; worn through, it bursts and its wall goes. */
  _hurtLog(g, power, x, y, z, fire) {
    g.hp -= power;
    const fx = this.game.fx?.alpha;
    if (fx) {
      const p = this._p;
      for (let i = 0; i < 4; i++) {
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = (this.rng() - 0.5) * 3;
        p.vy = 1 + this.rng() * 2.5;
        p.vz = (this.rng() - 0.5) * 3;
        p.life = 0.5 + this.rng() * 0.3;
        p.size = 0.3;
        p.sizeEnd = 0.16;
        p.glyph = WOOD_CHIPS;
        p.color = WOOD_COL;
        p.colorEnd = WOOD_END;
        p.alpha = 1;
        p.alphaEnd = 0;
        p.gravity = -15;
        p.drag = 0.4;
        p.spin = (this.rng() - 0.5) * 9;
        p.rot = this.rng() * 6.283;
        p.flicker = 0;
        fx.spawn(p);
      }
    }
    if (fire && g.igniteT <= 0) {
      g.igniteT = 1.5;
      this.W?.wreck?.ignite?.(x, z, g.r + 0.4, 0.4);
    }
    if (g.hp <= 0) {
      const e = this._crashEv;
      e.mat = 'wood';
      e.x = g.x + g.dx * g.len * 0.5;
      e.z = g.z + g.dz * g.len * 0.5;
      e.power = 0.6;
      e.by = 'boss';
      this.game.events?.emit?.('world:impact', e);
      this._dropLog(g, true);
    }
  }

  // ------------------------------------------------------------------ 2. burning debris
  _burning(dt, hero) {
    const W = this.W;
    if (!W) return;
    const B = H.burn;
    this._scanT -= dt;
    if (this._scanT <= 0) {
      this._scanT = 0.3;
      const near = this._near;
      const n = W.around(hero.x, hero.z, Math.max(B.reach, B.collapse.reach), near, 256);
      for (let i = 0; i < n; i++) {
        const b = near[i];
        if (!(b.burn > 0) || b.mat !== 'wood' || !(b.h >= 2.5) || b.lightPiece) continue;
        let have = false, free = null;
        for (const r of this.burns) {
          if (r.on && r.b === b) have = true;
          else if (!r.on && !free) free = r;
        }
        if (have || !free) continue;
        free.on = true;
        free.b = b;
        free.next = this.now + this._r(B.every[0], B.every[1]) * 0.6;
        const dh = Math.hypot(hero.x - b.x, hero.z - b.z);
        free.at = b.h >= BREAK.topple.minH && !b.wall && dh <= B.collapse.reach && this.rng() < B.collapse.chance ? this._r(B.collapse.at[0], B.collapse.at[1]) : -1;
      }
    }
    let air = 0;
    for (const s of this.shots) if (s.on && s.kind === SHOT.BRANCH) air++;
    for (const r of this.burns) {
      if (!r.on) continue;
      const b = r.b;
      if (!b || b.state !== INTACT || !(b.burn > 0)) {
        r.on = false;
        r.b = null;
        continue;
      }
      const dh = Math.hypot(hero.x - b.x, hero.z - b.z);
      const u = b.burnLife > 0 ? 1 - b.burn / b.burnLife : 0;
      if (r.at > 0 && u >= r.at) {
        // it goes over (toward the hero if he is within its reach), burning
        const T = clamp(BREAK.topple.time * Math.sqrt(b.h / 5), 0.55, 1.5);
        if (this._clash(T)) {
          r.at += 0.04; // (a moment later)
          continue;
        }
        let dx = hero.x - b.x, dz = hero.z - b.z;
        if (dh > b.h + 2 || dh < 0.5) {
          const a = this.rng() * 6.283;
          dx = Math.cos(a);
          dz = Math.sin(a);
        }
        if (W.topple(b, dx, dz, 'world')) {
          this.stats.collapses++;
          this._watchFall(b, true);
        }
        r.on = false;
        r.b = null;
        continue;
      }
      if (this.now < r.next || dh > B.reach || air >= B.maxAir) continue;
      r.next = this.now + this._r(B.every[0], B.every[1]);
      if (this._branch(b, hero, dh)) air++;
    }
  }

  _branch(b, hero, dh) {
    const B = H.burn;
    const s = this._shot();
    if (!s) return false;
    const crown = Math.max(1, b.r * 3);
    const a = this.rng() * 6.283;
    const x0 = b.x + Math.cos(a) * crown * 0.6, z0 = b.z + Math.sin(a) * crown * 0.6, y0 = b.h * (0.55 + 0.3 * this.rng());
    // where it lands: round the crown, pulled toward the hero
    const ux = (hero.x - b.x) / (dh || 1), uz = (hero.z - b.z) / (dh || 1);
    const pull = Math.min(dh, B.spread) * this._r(0.3, 1);
    const j = this.rng() * 6.283, jr = 0.8 * this.rng();
    const tx = b.x + ux * pull + Math.cos(j) * jr, tz = b.z + uz * pull + Math.sin(j) * jr;
    const T = this._r(B.fallT[0], B.fallT[1]);
    this._launch(s, SHOT.BRANCH, x0, y0, z0, tx, tz, T, true);
    const c = this._circle;
    c.kind = 'branch';
    c.attack = 'burningBranch';
    c.r = B.r;
    c.damage = B.damage;
    c.burn = B.burn;
    c.knockback = B.knockback;
    c.knockdown = false;
    this._cued(c, tx, tz, T);
    this.stats.branches++;
    return true;
  }

  /** Where a burning tree's crown came down: splinters thrown burning round it. */
  _splinters(b) {
    const S = H.burn.splinters;
    const len = b.h * 0.8;
    const cx = b.x + b.dx * len, cz = b.z + b.dz * len;
    this.game.world?.ignite?.(cx, cz, 1.8, 0.6);
    for (let i = 0; i < S.n; i++) {
      const s = this._shot();
      if (!s) return;
      const a = (i / S.n) * 6.283 + this.rng() * 1.2, dist = this._r(S.dist[0], S.dist[1]);
      const tx = clamp(cx + Math.cos(a) * dist, -40, 40), tz = clamp(cz + Math.sin(a) * dist, -40, 40);
      const T = this._r(S.t[0], S.t[1]);
      this._launch(s, SHOT.SPLINTER, cx, 0.8, cz, tx, tz, T, true);
      this.stats.splinters++;
      const c = this._circle;
      c.kind = 'splinter';
      c.attack = 'burningSplinter';
      c.r = S.r;
      c.damage = S.damage;
      c.burn = S.burn;
      c.knockback = S.knockback;
      c.knockdown = false;
      this._cued(c, tx, tz, T);
    }
  }

  /** A red circle of the wyrm's hazards for a piece of ours landing at (x, z) in T s (harmless and uncued if it would stack). */
  _cued(c, x, z, T) {
    c.x = x;
    c.z = z;
    c.delay = T;
    c.noBlow = this._clash(T);
    c.announce = !c.noBlow;
    this.d.hazards?.circle?.(c);
  }

  // ------------------------------------------------------------------ the pieces in the air
  _shot() {
    for (const s of this.shots) if (!s.on) return s;
    return null;
  }

  _launch(s, kind, x0, y0, z0, tx, tz, T, fire) {
    s.on = true;
    s.kind = kind;
    s.t = 0;
    s.T = Math.max(0.2, T);
    s.x0 = s.x = x0;
    s.y0 = s.y = y0;
    s.z0 = s.z = z0;
    s.tx = tx;
    s.tz = tz;
    s.vx = (tx - x0) / s.T;
    s.vz = (tz - z0) / s.T;
    s.vy = (0.5 * G * s.T * s.T - y0) / s.T;
    s.ang = this.rng() * 6.283;
    s.w = (this.rng() - 0.5) * 14;
    s.acc = 0;
    s.fire = fire;
  }

  _shots(dt) {
    for (const s of this.shots) {
      if (!s.on) continue;
      s.t += dt;
      const t = Math.min(s.t, s.T);
      s.x = s.x0 + s.vx * t;
      s.z = s.z0 + s.vz * t;
      s.y = Math.max(0, s.y0 + s.vy * t - 0.5 * G * t * t);
      s.ang += s.w * dt;
      this._drawShot(s, dt);
      if (s.t >= s.T) {
        s.on = false;
        this._landShot(s);
      }
    }
  }

  _drawShot(s, dt) {
    const fx = this.game.fx, p = this._p, q = this._blob;
    const vy = s.vy - G * s.t;
    if (s.kind === SHOT.ROCK || s.kind === SHOT.SHARD) {
      if (!fx?.alpha) return;
      // the piece: one letter riding its arc (it lives two frames: drawn again each frame)
      p.x = s.x;
      p.y = s.y + 0.15;
      p.z = s.z;
      p.vx = s.vx;
      p.vy = vy;
      p.vz = s.vz;
      p.life = Math.max(0.03, dt * 1.6);
      p.size = s.kind === SHOT.ROCK ? 0.6 : 0.42;
      p.sizeEnd = p.size;
      p.glyph = s.kind === SHOT.ROCK ? '#' : s.power > 0 ? STONE_CHIPS : WOOD_CHIPS;
      p.color = s.kind === SHOT.SHARD && !(s.power > 0) ? WOOD_COL : STONE_COL;
      p.colorEnd = p.color;
      p.alpha = 1;
      p.alphaEnd = 1;
      p.gravity = 0;
      p.drag = 0;
      p.spin = 0;
      p.rot = s.ang;
      p.flicker = 0;
      fx.alpha.spawn(p);
      // a thread of grit behind it
      s.acc += dt * 30;
      while (s.acc >= 1) {
        s.acc -= 1;
        p.vx = s.vx * 0.1 + (this.rng() - 0.5);
        p.vy = (this.rng() - 0.5);
        p.vz = s.vz * 0.1 + (this.rng() - 0.5);
        p.life = 0.35 + this.rng() * 0.2;
        p.size = 0.24;
        p.sizeEnd = 0.1;
        p.glyph = DUST;
        p.color = DUST_COL;
        p.colorEnd = DUST_END;
        p.alphaEnd = 0;
        p.gravity = -6;
        p.drag = 1;
        fx.alpha.spawn(p);
      }
      return;
    }
    // a branch or a splinter, burning: heat strung along its length in the fire field, sparks off it
    if (fx?.fire) {
      const len = s.kind === SHOT.BRANCH ? 1.3 : 0.5;
      const ca = Math.cos(s.ang) * len * 0.5, sa = Math.sin(s.ang) * len * 0.5;
      // (a few soft blobs a frame: they overlap along its path into a streak; more and the heat adds up
      // to a white-hot smear, 2026-11-30 stills)
      const n = s.kind === SHOT.BRANCH ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const k = n > 1 ? i / (n - 1) - 0.5 : 0;
        q.x = s.x + ca * k * 2;
        q.y = s.y + sa * k * 2 + 0.2;
        q.z = s.z + ca * k * 0.6;
        q.vx = s.vx * 0.2;
        q.vy = 0.8;
        q.vz = s.vz * 0.2;
        q.life = 0.13;
        q.size = s.kind === SHOT.BRANCH ? 0.6 : 0.42;
        q.sizeEnd = q.size * 1.3;
        q.heat = s.kind === SHOT.BRANCH ? 0.42 : 0.36;
        q.heatEnd = 0.08;
        q.kind = 'fire';
        q.drag = 1;
        q.gravity = 2;
        fx.fire.spawn(q);
      }
    }
    if (fx?.add && this.rng() < 0.5) {
      p.x = s.x;
      p.y = s.y;
      p.z = s.z;
      p.vx = (this.rng() - 0.5) * 1.5;
      p.vy = 0.5 + this.rng();
      p.vz = (this.rng() - 0.5) * 1.5;
      p.life = 0.4;
      p.size = 0.2;
      p.sizeEnd = 0.06;
      p.glyph = SPARKS;
      p.color = EMBER_COL;
      p.colorEnd = EMBER_END;
      p.alpha = 1;
      p.alphaEnd = 0;
      p.gravity = 2;
      p.drag = 0.8;
      p.spin = 0;
      p.rot = 0;
      p.flicker = 0.5;
      fx.add.spawn(p);
    }
  }

  _landShot(s) {
    const w = this.game.world;
    const x = s.tx, z = s.tz;
    const b = this._blow;
    b.kind = BLOW.BLUNT;
    b.by = 'boss';
    b.dx = s.vx;
    b.dz = s.vz;
    b.y = 0.4;
    const l = Math.hypot(b.dx, b.dz) || 1;
    b.dx /= l;
    b.dz /= l;
    if (s.kind === SHOT.ROCK || s.kind === SHOT.SHARD) {
      w?.impact?.(x, z, 0.7, s.kind === SHOT.ROCK ? 0.35 : 0.25, b);
      this._burst(x, z, s.kind === SHOT.ROCK ? 10 : 5, STONE_CHIPS, STONE_COL, STONE_END);
    } else {
      w?.ignite?.(x, z, s.kind === SHOT.BRANCH ? 1.0 : 0.6, s.kind === SHOT.BRANCH ? 0.45 : 0.3);
      this._burst(x, z, 6, WOOD_CHIPS, WOOD_COL, WOOD_END);
      const fx = this.game.fx?.fire, q = this._blob;
      if (fx) {
        for (let i = 0; i < 5; i++) {
          q.x = x + (this.rng() - 0.5);
          q.y = 0.5;
          q.z = z + (this.rng() - 0.5);
          q.vx = (this.rng() - 0.5) * 2;
          q.vy = 1.5 + this.rng() * 2;
          q.vz = (this.rng() - 0.5) * 2;
          q.life = 0.4 + this.rng() * 0.3;
          q.size = 0.8;
          q.sizeEnd = 1.4;
          q.heat = 0.9;
          q.heatEnd = 0.2;
          q.kind = 'fire';
          q.drag = 1;
          q.gravity = 2;
          fx.spawn(q);
        }
      }
    }
  }

  _burst(x, z, n, glyph, col, end) {
    const fx = this.game.fx?.alpha;
    if (!fx) return;
    const p = this._p;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * 6.283, sp = 1 + this.rng() * 3;
      p.x = x;
      p.y = 0.15;
      p.z = z;
      p.vx = Math.cos(a) * sp;
      p.vy = 1.5 + this.rng() * 3;
      p.vz = Math.sin(a) * sp;
      p.life = 0.5 + this.rng() * 0.4;
      p.size = 0.3 + this.rng() * 0.1;
      p.sizeEnd = 0.14;
      p.glyph = this.rng() < 0.4 ? DUST : glyph;
      p.color = col;
      p.colorEnd = end;
      p.alpha = 1;
      p.alphaEnd = 0;
      p.gravity = -15;
      p.drag = 0.5;
      p.spin = (this.rng() - 0.5) * 8;
      p.rot = this.rng() * 6.283;
      p.flicker = 0;
      fx.spawn(p);
    }
  }

  // ------------------------------------------------------------------ 3. cover
  /**
   * bullets.js: a bullet's step a → b (radius r, height y) meets a fallen log of ours? The log takes it
   * (chips; worn through, it bursts) and true is returned (the caller ends the bullet). Standing pieces
   * are the world's own cover (destructibles.stop), already asked before this.
   */
  blocks(ax, az, bx, bz, r, y, fire = true) {
    if (!hazardOn('cover') || !fin(ax + az + bx + bz)) return false;
    const F = H.fall.log;
    for (const g of this.logs) {
      if (!g.on || (fin(y) && y > F.cover)) continue;
      const ex = g.x + g.dx * g.len, ez = g.z + g.dz * g.len;
      if (segSeg(ax, az, bx, bz, g.x, g.z, ex, ez) > g.r + (r || 0)) continue;
      this.stats.blocked++;
      this._hurtLog(g, H.cover.logBullet, bx, Math.min(fin(y) ? y : 0.6, 0.9), bz, fire);
      return true;
    }
    return false;
  }

  /**
   * The breath (attacks.js): does a piece standing between the maw (mx, mz) and the hero at (px, pz) --
   * or a log he lies behind -- take this tick? The piece catches (wood), a log is worn; true: no hit.
   */
  shields(mx, mz, px, pz) {
    if (!hazardOn('cover') || !fin(mx + mz + px + pz)) return false;
    const W = this.W;
    const C = H.cover;
    if (W?.coverAt) {
      const b = W.coverAt(mx, mz, px, pz, 0, 1.0);
      // (one he stands in, or the far side of: not cover)
      if (b && Math.hypot(b.x - px, b.z - pz) > b.r + 0.2) {
        this.stats.shielded++;
        if (b.mat === 'wood' && !(b.burn > 0)) W.ignite?.(b.x, b.z, b.r + 0.2, C.breathIgnite);
        return true;
      }
    }
    for (const g of this.logs) {
      if (!g.on) continue;
      const ex = g.x + g.dx * g.len, ez = g.z + g.dz * g.len;
      // (a log shades only the hero who hugs it: the breath comes down at him)
      if (segDist(px, pz, g.x, g.z, ex, ez, null) > g.r + 2.2) continue;
      if (segSeg(mx, mz, px, pz, g.x, g.z, ex, ez) > g.r) continue;
      this.stats.shielded++;
      this._hurtLog(g, C.logBreath, px, 0.6, pz, true);
      return true;
    }
    return false;
  }

  /**
   * The charge (attacks.js, its run): did its snout meet a big tree, a boulder or a log just now? Then
   * the piece bursts away from the hero (its pieces flung that way), the run stops and the wyrm reels
   * for crash.stagger s (a punish window). Returns true when it crashed.
   */
  chargeCrash(d, a) {
    if (!hazardOn('cover') || !a) return false;
    try {
      return this._crash(d, a);
    } catch (err) {
      console.error('[dragon] charge crash failed', err);
      return false;
    }
  }

  _crash(d, a) {
    const C = H.cover.crash, W = this.W;
    const sn = d.rig?.pt?.snout;
    if (!sn || !fin(sn.x + sn.z)) return false;
    const fx = d.fwd?.x ?? Math.sin(d.yaw), fz = d.fwd?.z ?? Math.cos(d.yaw);
    let hit = null, log = null;
    if (W?.around) {
      const near = this._near;
      const n = W.around(sn.x, sn.z, C.reach + 1.5, near, 16);
      let bd = Infinity;
      for (let i = 0; i < n; i++) {
        const b = near[i];
        if (b.y0 > 0 || b.lightPiece || b.floor) continue;
        const big = b.mat === 'wood' ? (b.kind === 'tree' || b.kind === 'deadTree') && b.h >= C.minH && b.r >= C.minR - 0.05 : (b.kind === 'boulder' || b.kind === 'stone') && b.h >= C.stoneH;
        if (!big) continue;
        // ahead of its chest, and within reach of the snout
        if ((b.x - d.position.x) * fx + (b.z - d.position.z) * fz <= 0) continue;
        const dd = Math.hypot(b.x - sn.x, b.z - sn.z) - b.r;
        if (dd <= C.reach && dd < bd) {
          bd = dd;
          hit = b;
        }
      }
    }
    if (!hit) {
      for (const g of this.logs) {
        if (!g.on) continue;
        if (segDist(sn.x, sn.z, g.x, g.z, g.x + g.dx * g.len, g.z + g.dz * g.len, this._seg) > g.r + C.reach * 0.6) continue;
        log = g;
        break;
      }
    }
    if (!hit && !log) return false;
    const hero = this._hero();
    // away from the hero (from the piece's side): its pieces fly that way
    let ox, oz, px, pz, mat;
    if (hit) {
      px = hit.x;
      pz = hit.z;
      mat = hit.mat;
    } else {
      const t = this._seg.t;
      px = log.x + log.dx * log.len * t;
      pz = log.z + log.dz * log.len * t;
      mat = 'wood';
    }
    if (hero) {
      ox = px - hero.x;
      oz = pz - hero.z;
    } else {
      ox = -fx;
      oz = -fz;
    }
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol;
    oz /= ol;
    if (hit) {
      if (hit.mat === 'wood' && hit.h >= BREAK.topple.minH) {
        // it goes over away from the hero, across the wyrm's shoulders
        const tw = (this.rng() < 0.5 ? -1 : 1) * (0.4 + 0.4 * this.rng());
        const c = Math.cos(tw), s = Math.sin(tw);
        W.topple(hit, ox * c - oz * s, ox * s + oz * c, 'world');
        this._watchFall(hit, hit.burn > 0);
      } else {
        const b = this._blow;
        b.kind = BLOW.BLUNT;
        b.by = 'boss';
        b.dx = fx;
        b.dz = fz;
        b.y = 1.0;
        W.strike(hit.x, hit.z, hit.r + 0.1, C.power, b);
      }
    } else {
      const e = this._crashEv;
      e.mat = 'wood';
      e.x = px;
      e.z = pz;
      e.power = 1;
      e.by = 'boss';
      this.game.events?.emit?.('world:impact', e);
      this._dropLog(log, true);
    }
    for (let i = 0; i < C.shards; i++) {
      const s = this._shot();
      if (!s) break;
      const ang = Math.atan2(oz, ox) + (this.rng() - 0.5) * 1.8, dist = this._r(C.shardDist[0], C.shardDist[1]);
      this._launch(s, SHOT.SHARD, px, 1 + this.rng() * 1.5, pz, px + Math.cos(ang) * dist, pz + Math.sin(ang) * dist, this._r(C.shardT[0], C.shardT[1]), false);
      s.power = mat === 'wood' ? 0 : 1;
    }
    this.game.shake?.(C.shake);
    this.stats.crashes++;
    // the run stops here, and it reels (ai.js SEQ.stagger reads d._staggerT once)
    d._staggerT = C.stagger;
    a.bonk = true;
    a.stopped = true;
    a.t = a.dur;
    return true;
  }

  // ------------------------------------------------------------------ 4. the ground breaks
  _quake(hero) {
    const Q = H.quake;
    if (this.now - this._lastQuake < Q.gap || this.rng() >= Q.chance) return;
    this._lastQuake = this.now;
    const x0 = this._slamX, z0 = this._slamZ;
    const m = this._mark;
    m.kind = Q.mark.kind;
    m.power = Q.mark.power;
    m.r = Q.mark.r;
    m.dx = m.dz = 0;
    m.len = 0;
    m.by = 'boss';
    m.hot = false;
    this.game.world?.groundBlow?.(x0, z0, m);
    const n = Math.round(this._r(Q.rocks[0], Q.rocks[1])) + Math.max(0, this.d.phase - 1);
    const aimN = hero && Math.hypot(hero.x - x0, hero.z - z0) < Q.to[1] + 4 ? Math.round(n * Q.aimHero) : 0;
    for (let i = 0; i < n; i++) {
      const s = this._shot();
      if (!s) return;
      const a = this.rng() * 6.283, f = this._r(Q.from[0], Q.from[1]);
      const sx = x0 + Math.cos(a) * f, sz = z0 + Math.sin(a) * f;
      let tx, tz;
      if (i < aimN) {
        const j = this.rng() * 6.283, jr = 0.7 * this.rng();
        tx = hero.x + Math.cos(j) * jr;
        tz = hero.z + Math.sin(j) * jr;
      } else {
        const b = a + (this.rng() - 0.5) * 1.2, dist = this._r(Q.to[0], Q.to[1]);
        tx = sx + Math.cos(b) * dist;
        tz = sz + Math.sin(b) * dist;
      }
      const R = Math.hypot(tx, tz), lim = 29;
      if (R > lim) {
        tx *= lim / R;
        tz *= lim / R;
      }
      const T = this._r(Q.t[0], Q.t[1]);
      this._launch(s, SHOT.ROCK, sx, 0.3, sz, tx, tz, T, false);
      const c = this._circle;
      c.kind = 'rock';
      c.attack = 'quakeRock';
      c.r = Q.r;
      c.damage = Q.damage;
      c.burn = 0;
      c.knockback = Q.knockback;
      c.knockdown = false;
      this._cued(c, tx, tz, T);
      this.stats.rocks++;
    }
    // what bursts out of the floor at the slam
    this._burst(x0, z0, 14, STONE_CHIPS, STONE_COL, STONE_END);
    // in the last phase the slam may split the burning ground: a crack runs toward him, a pit at its end
    if (hero) this._slamPit(x0, z0, hero);
  }

  /** The last phase's slam splits the ground (H.quake.pit): the crack from (x0, z0) toward the hero, the pit at its end. */
  _slamPit(x0, z0, hero) {
    const P = H.quake.pit, d = this.d;
    if (d.phase < P.phase || this.now - this._lastPit < P.gap || this.rng() >= P.chance) return;
    let live = 0, slot = null;
    for (const p of this.pits) {
      if (p.on) live++;
      else if (!slot) slot = p;
    }
    if (!slot || live >= P.max || this._pitsThisPhase >= P.total || this._clash(P.warn)) return;
    const D = Math.hypot(hero.x - x0, hero.z - z0);
    if (!(D > 0.5)) return;
    // (too close for the shortest crack to stop short of him: no pit, never one on or past him)
    if (D - P.short < P.run[0]) return;
    const run = Math.min(D - P.short, P.run[1]);
    const ux = (hero.x - x0) / D, uz = (hero.z - z0) / D;
    const r = this._r(P.r[0], P.r[1]);
    const x = x0 + ux * run, z = z0 + uz * run;
    if (Math.hypot(x, z) > P.arena - r) return;
    for (const q of this.pits) if (q.on && Math.hypot(q.x - x, q.z - z) < P.apart + q.r + r) return;
    this._openPit(slot, x, z, r, x0, z0);
    this._pitsThisPhase++;
    this._lastPit = this.now;
    // the ground splits along the crack at once (the dragon print's mark: the line it will glow along)
    const m = this._mark;
    m.kind = 'dash';
    m.power = 1.2;
    m.r = 0.7;
    m.dx = ux;
    m.dz = uz;
    m.len = run;
    m.by = 'boss';
    m.hot = true;
    this.game.world?.groundBlow?.(x0, z0, m);
  }

  _openPit(p, x, z, r, sx = x, sz = z) {
    const P = H.quake.pit;
    p.on = true;
    p.x = x;
    p.z = z;
    p.r = r;
    p.sx = sx; // where the crack it opens at the end of starts (the slam)
    p.sz = sz;
    p.t = 0;
    p.warn = P.warn;
    p.open = false;
    p.tickT = 0;
    p.acc = p.acc2 = 0;
    p.a0 = this.rng() * 6.283;
    p.cracked = false;
    const c = this._circle;
    c.kind = 'cavein';
    c.attack = 'caveIn';
    c.r = r;
    c.damage = P.damage;
    c.burn = P.burn;
    c.knockback = P.knockback;
    c.knockdown = false;
    this._cued(c, x, z, P.warn);
    // the floor splits at once (its mark: the cracks that will glow)
    const m = this._mark;
    m.kind = 'slam';
    m.power = 1.1;
    m.r = r * 1.3;
    m.dx = m.dz = 0;
    m.len = 0;
    m.by = 'boss';
    m.hot = false;
    this.game.world?.groundBlow?.(x, z, m);
    this.stats.pits++;
  }

  _pitsStep(dt, hero) {
    const P = H.quake.pit;
    for (const p of this.pits) {
      if (!p.on) continue;
      p.t += dt;
      if (!p.open) {
        this._crackFx(p, dt, clamp(p.t / p.warn, 0, 1));
        if (p.t >= p.warn) this._caveIn(p);
        continue;
      }
      if (p.t - p.warn > P.life) {
        p.on = false;
        continue;
      }
      this._pitFx(p, dt);
      // standing in it burns (blockable contact ticks; never while rolling)
      p.tickT -= dt;
      if (p.tickT <= 0 && hero) {
        p.tickT = P.tick;
        const pl = this.game.player;
        if (Math.hypot(hero.x - p.x, hero.z - p.z) <= p.r * 0.85 + (pl.radius ?? 0.45) && pl.state !== 'roll' && !pl.isInvulnerable?.()) {
          const o = this._tick;
          o.damage = P.tickDamage;
          o.burn = P.tickBurn;
          this._from.x = p.x;
          this._from.z = p.z;
          this._pt.x = hero.x;
          this._pt.z = hero.z;
          this.d.hitPlayer?.(o, null);
        }
      }
    }
  }

  /** The warning: cracks run out from its middle and glow hotter as it comes (glyph particles + heat). */
  _crackFx(p, dt, u) {
    const P = H.quake.pit, fx = this.game.fx;
    const n = P.cracks, len = p.r * (0.5 + 1.0 * u);
    p.acc += dt * 60 * (0.4 + u);
    const e = this._p;
    // the crack from the slam: it runs out to the pit over the first 40 % of the warning and glows on
    const cl = Math.hypot(p.x - p.sx, p.z - p.sz);
    if (cl > 0.5 && fx?.add) {
      const reach = clamp(u / 0.4, 0, 1), cx = (p.x - p.sx) / cl, cz = (p.z - p.sz) / cl;
      p.runAcc = (p.runAcc ?? 0) + dt * 150 * (0.5 + u);
      while (p.runAcc >= 1) {
        p.runAcc -= 1;
        const s = cl * reach * Math.sqrt(this.rng());
        const w = Math.sin(s * 2.3 + p.a0) * 0.35;
        e.x = p.sx + cx * s - cz * w;
        e.y = 0.06;
        e.z = p.sz + cz * s + cx * w;
        e.vx = e.vz = 0;
        e.vy = 0.08 * u;
        e.life = 0.22;
        e.size = 0.5;
        e.sizeEnd = 0.42;
        e.glyph = CRACK;
        e.color = CRACK_COL;
        e.colorEnd = CRACK_END;
        e.alpha = 0.6 + 0.4 * u;
        e.alphaEnd = 0;
        e.gravity = 0;
        e.drag = 0;
        e.spin = 0;
        e.rot = Math.atan2(cz, cx);
        e.flicker = 0.3;
        fx.add.spawn(e);
      }
    }
    if (u < 0.3) return; // (the pit's own cracks once the run has reached it)
    while (p.acc >= 1 && fx?.add) {
      p.acc -= 1;
      const k = Math.floor(this.rng() * n);
      const a = p.a0 + (k / n) * 6.283 + Math.sin(k * 7.1) * 0.25;
      const s = len * Math.sqrt(this.rng());
      // (a crack wanders a little)
      const w = Math.sin(s * 3 + k) * 0.18;
      e.x = p.x + Math.cos(a + w) * s;
      e.y = 0.06;
      e.z = p.z + Math.sin(a + w) * s;
      e.vx = e.vz = 0;
      e.vy = 0.1 * u;
      e.life = 0.18;
      e.size = 0.34;
      e.sizeEnd = 0.3;
      e.glyph = CRACK;
      const hot = 0.35 + 0.65 * u;
      e.color = CRACK_COL;
      e.colorEnd = CRACK_END;
      e.alpha = hot;
      e.alphaEnd = 0;
      e.gravity = 0;
      e.drag = 0;
      e.spin = 0;
      e.rot = a;
      e.flicker = 0.3;
      fx.add.spawn(e);
    }
    // heat rising in the cracks over the last half
    if (u > 0.5 && fx?.fire) {
      p.acc2 += dt * 18 * u;
      const q = this._blob;
      while (p.acc2 >= 1) {
        p.acc2 -= 1;
        const a = this.rng() * 6.283, s = len * Math.sqrt(this.rng()) * 0.8;
        q.x = p.x + Math.cos(a) * s;
        q.y = 0.25;
        q.z = p.z + Math.sin(a) * s;
        q.vx = q.vz = 0;
        q.vy = 0.6;
        q.life = 0.3;
        q.size = 0.5;
        q.sizeEnd = 0.7;
        q.heat = 0.45 * u;
        q.heatEnd = 0.1;
        q.kind = 'fire';
        q.drag = 1;
        q.gravity = 1;
        fx.fire.spawn(q);
      }
    }
  }

  _caveIn(p) {
    p.open = true;
    p.tickT = 0.4;
    const w = this.game.world;
    // the floor's mark (a charred crater, kept till the reset) and the ground under it black and hot
    const m = this._mark;
    m.kind = 'blast';
    m.power = 2;
    m.r = p.r;
    m.dx = m.dz = 0;
    m.len = 0;
    m.by = 'boss';
    m.hot = true;
    w?.groundBlow?.(p.x, p.z, m);
    w?.scorch?.burnCircle?.(p.x, p.z, p.r, 1, 0.8);
    const b = this._blow;
    b.kind = BLOW.BLAST;
    b.by = 'boss';
    b.dx = b.dz = 0;
    b.y = 0.3;
    w?.impact?.(p.x, p.z, p.r, 0.9, b);
    this._burst(p.x, p.z, 18, STONE_CHIPS, STONE_COL, STONE_END);
    this.game.shake?.(0.22);
  }

  /** An open pit: (a) a black hole with fire licking round its rim; (b) a pool of fire. */
  _pitFx(p, dt) {
    const fx = this.game.fx?.fire;
    if (!fx) return;
    const b = pitLook() === 'b';
    const q = this._blob;
    p.acc2 += dt * (b ? 40 : 26);
    while (p.acc2 >= 1) {
      p.acc2 -= 1;
      const a = this.rng() * 6.283;
      const s = b ? p.r * 0.85 * Math.sqrt(this.rng()) : p.r * (0.78 + 0.22 * this.rng());
      q.x = p.x + Math.cos(a) * s;
      q.y = b ? 0.35 : 0.3;
      q.z = p.z + Math.sin(a) * s;
      q.vx = (this.rng() - 0.5) * 0.4;
      q.vy = 1.2 + this.rng() * 1.6;
      q.vz = (this.rng() - 0.5) * 0.4;
      q.life = 0.35 + this.rng() * 0.35;
      q.size = b ? 1.1 : 0.8;
      q.sizeEnd = q.size * 1.5;
      q.heat = b ? 0.75 : 0.65;
      q.heatEnd = 0.15;
      q.kind = 'fire';
      q.drag = 1;
      q.gravity = 2;
      fx.spawn(q);
    }
  }

  // ------------------------------------------------------------------ the Lab / the tests
  /** Make one happen now: 'fall' | 'branch' | 'collapse' | 'quake' | 'pit'. Returns whether it did. */
  force(what) {
    const hero = this._hero();
    if (!hero) return false;
    try {
      if (what === 'fall') {
        const c = this.creaks.find((k) => !k.on);
        const b = c && (this._pickTree(hero, false) ?? this._pickTree(hero, true));
        if (!b) return false;
        this._startCreak(c, b, hero, 'lab');
        return true;
      }
      if (what === 'quake') {
        this._lastQuake = -1e9;
        this._slamX = this.d.position.x;
        this._slamZ = this.d.position.z;
        const ch = H.quake.chance;
        H.quake.chance = 1;
        try {
          this._quake(hero);
        } finally {
          H.quake.chance = ch;
        }
        return true;
      }
      if (what === 'pit') {
        const p = this.pits.find((k) => !k.on);
        if (!p) return false;
        const r = H.quake.pit.r[1], wx = this.d.position.x, wz = this.d.position.z;
        const D = Math.hypot(hero.x - wx, hero.z - wz) || 1, run = clamp(D - H.quake.pit.short, H.quake.pit.run[0], H.quake.pit.run[1]);
        this._openPit(p, wx + ((hero.x - wx) / D) * run, wz + ((hero.z - wz) / D) * run, r, wx, wz);
        return true;
      }
      const W = this.W;
      if (!W) return false;
      const near = this._near;
      const n = W.around(hero.x, hero.z, 12, near, 256);
      let b = null;
      // (one already alight first, else the nearest tall tree, lit now)
      // (a standing tree only: one already going over, or down, is not the Lab's to send)
      for (let i = 0; i < n && !b; i++) if (near[i].state === INTACT && near[i].mat === 'wood' && near[i].h >= 4 && !near[i].wall && near[i].kind !== 'cinderBough' && near[i].burn > 0) b = near[i];
      for (let i = 0; i < n && !b; i++) if (near[i].state === INTACT && near[i].mat === 'wood' && near[i].h >= 4 && !near[i].wall && near[i].kind !== 'cinderBough') b = near[i];
      if (!b) return false;
      if (!(b.burn > 0)) W.ignite(b.x, b.z, b.r + 0.1, 1);
      if (!(b.burn > 0)) return false; // (it did not catch)
      if (what === 'branch') return this._branch(b, hero, Math.hypot(hero.x - b.x, hero.z - b.z));
      if (what === 'collapse') {
        for (const r of this.burns) if (r.on && r.b === b) r.on = false;
        const r = this.burns.find((k) => !k.on);
        if (!r) return false;
        r.on = true;
        r.b = b;
        r.next = this.now + 10;
        r.at = 0.001;
        return true;
      }
    } catch (err) {
      console.error('[dragon] terrain hazards force failed', err);
    }
    return false;
  }

  /** Everything goes: what is in the air, the pits, the logs' walls, the director's clock. */
  reset() {
    for (const s of this.shots) s.on = false;
    for (const c of this.creaks) {
      if (c.on && c.b && c.b.state === INTACT) this.W?.lean?.(c.b, 0, 0, 0);
      c.on = false;
      c.b = null;
    }
    for (const w of this.watch) {
      w.on = false;
      w.b = null;
    }
    for (const r of this.burns) {
      r.on = false;
      r.b = null;
    }
    for (const p of this.pits) p.on = false;
    for (const g of this.logs) this._dropLog(g, false);
    this.rng = mulberry32(H.seed);
    this.fightT = 0;
    this._open = 0;
    this._after = 0;
    this._lastFall = -1e9;
    this._lastQuake = -1e9;
    this._scanT = 0;
    this._lastPit = -1e9;
    this._pitsThisPhase = 0;
    this._roarPend = 0;
    this._shake = false;
    this._phase = this.d.phase ?? 1;
    this._slam = this._roar = this._land = false;
    this._busy = false;
    this.d._staggerT = 0;
  }
}

