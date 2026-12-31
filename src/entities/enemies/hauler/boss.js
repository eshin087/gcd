import * as THREE from 'three';
import { Hauler } from './hauler.js';
import { HaulerFx } from './fx.js';
import { TUNING, TRIPO_FX, TRIPO_GAIT, FLASH, HAULER_SIZE } from './tuning.js';
import { ACTS } from './moves.js';
import { CLIPS } from './fold.js';
import { TELL, RESULT, POSTURE, tellDefaults, isFlare } from '../../../combat/rules.js';
import { DuelFx } from '../duelist/fx.js';
import { CONFIG } from '../../../core/config.js';

// The Hauler as a boss (a PROTOTYPE fight, ADR-hauler-fight; `?boss=hauler` puts it in the level's boss slot).
// It offers the boss slot's surface (ARCHITECTURE.md → Levels and the boss slot: name, state, hp, phase,
// posture, hurtSpheres, bodyCircles, takeHit, onParried, onExecute, reset, update, debug) and drives the
// rig (hauler.js) with a small brain: it walks to the hero and picks a move.
//   The robot fights between its strikes: its fists (a haymaker, a jab and a hammer, a stomp) and its arsenal (an
//   arm cannon, a rain of missiles out of its back). Every `strike.every` s it makes a STRIKE (ADR-hauler-strikes):
//   a quick fold on the move, one pass, and back into the robot: the truck's ram and its drive-by, the tank's big
//   shot, the helicopter's ring of rockets and drop, the jet's bombing run, the bike's drift, the cruise missile, the
//   car's ring of fire. Every move is open in every phase; the later phases chain one into the next.
// Every blow declares its tell; the vehicles' are red (a dodge). The fold back into the robot is its opening
// (`open`, ~0.5 s): blows then are worth TUNING.open more.

const T = TUNING;
const TAU = Math.PI * 2;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const AIR = new Set(['jet', 'heli', 'missile', 'toJet', 'toHeli', 'toMissile', 'jetToRobot', 'heliToRobot', 'missileToRobot']);
const TELL_K = 1.6;

export class HaulerBoss {
  constructor(game) {
    this.game = game;
    this.kind = 'machine';
    this.name = T.name;
    this.T = T;
    this.h = new Hauler(game, { scale: T.scale });
    this.fx = new HaulerFx(game, this.h);
    this.tells = new DuelFx(this);
    this.object3d = this.h.root;
    this.batch = this.h.batch;
    this.position = new THREE.Vector3();
    this.yaw = 0;
    this.maxHp = T.hp;
    this.hp = T.hp;
    this.phase = 1;
    this.phaseAt = T.phaseAt;
    this.maxPosture = T.posture.max[0];
    this.posture = 0;
    this.broken = false;
    this.state = 'sleeping';
    this.execRange = T.execRange;
    this.drawScale = 1;
    this.hurtSpheres = [];
    this.bodyCircles = [];
    this._bc = [{ x: 0, z: 0, r: T.bodyR }, { x: 0, z: 0, r: T.bodyR }];
    this.aiEnabled = true;
    this.open = false;
    this.under = false;
    this.move = null;
    this.cd = {};
    this.time = 0;
    this._pT = 0;
    this._v = new THREE.Vector3();
    this._chest = new THREE.Vector3();
    this.h.onBeat = (n) => this._beat(n);
    // the Tripo body (?haulerBody=tripo, ADR-hauler-tripo): its heavy steps, and the change-over inside a fold
    this.h.onStep = (s, x, z) => this._tripoStep(x, z);
    this.h.onSwap = (show) => this._tripoSwap(show);
    this.debug = this._makeDebug();
    this.reset();
  }

  emit(name, data) {
    this.game.events?.emit?.(name, data);
  }

  get nextPhaseHp() {
    return this.phase < 3 ? this.maxHp * this.phaseAt[this.phase] : 0;
  }

  isTargetable() {
    return this.state !== 'sleeping' && this.state !== 'dying' && this.state !== 'dead' && !this.under;
  }

  attackLabel(id) {
    return T.moves[id]?.label ?? null;
  }

  lockPoint(out) {
    const c = this.hurtSpheres[0];
    if (c) return out.set(c.x, c.y, c.z);
    return out.set(this.position.x, 2, this.position.z);
  }

  hitstop(sec, scale = 0.05) {
    this.game.hitstop?.(sec, scale);
  }

  startIntro() {
    if (this.state !== 'sleeping') return;
    this.state = 'waking';
    this._introT = 0;
    this._roared = false;
    this.h.doAct(ACTS.rise);
    this.emit('dragon:wake');
  }

  reset() {
    const S = CONFIG.world.dragonSleep ?? { x: 0, z: -3, yaw: 0 };
    const h = this.h;
    this.state = 'sleeping';
    this.hp = this.maxHp;
    this.phase = 1;
    this.maxPosture = T.posture.max[0];
    this.posture = 0;
    this.broken = false;
    this.open = false;
    this.under = false;
    this.move = null;
    this.cd = {};
    this._thinkT = T.think.first;
    this._strikeT = T.strike.first;
    this._postureT = 0;
    this.fx.clear();
    this.tells.reset?.();
    h.mode = 'robot';
    h.clip = null;
    h.clipT = 0;
    h.alt = 0;
    h.speed = 0;
    h.pitch = 0;
    h.bank = 0;
    h.turret = 0;
    h.walk = 0;
    h.side = 0;
    h._rotorA = 0;
    h._rotorW = 0;
    h._rotorStop = null;
    h.show(fin(S.x), fin(S.z), fin(S.yaw));
    h.doAct(ACTS.rise); // held at its first key (crouched) while it sleeps
    this.yaw = h.yaw;
    h.update(0);
    this._sync();
  }

  // ---------------------------------------------------------------- the frame
  update(dt) {
    if (!(dt >= 0)) return;
    dt = Math.min(0.1, dt);
    this.time += dt;
    const h = this.h;
    switch (this.state) {
      case 'sleeping':
        if (h.act) h.act.t = 0;
        else h.doAct(ACTS.rise);
        break;
      case 'waking':
        this._introT += dt;
        this._face(dt, 2);
        if (!this._roared && this._introT > 1.3) {
          this._roared = true;
          this.game.cameraRig?.addTrauma?.(0.35);
          this.emit('dragon:roar', { strength: 1 });
        }
        if (this._introT >= T.intro.dur) {
          this.state = 'combat';
          this.emit('dragon:introDone');
        }
        break;
      case 'dying':
        this._dying(dt);
        break;
      case 'dead':
        break;
      default:
        this._brain(dt);
    }
    this._posture(dt);
    // on (or under) the floor it keeps to its ground whatever it does; only the fliers leave it
    if (!AIR.has(h.mode) && h.alt < 1) this._bound();
    this._plough(dt);
    h.update(dt);
    h.cannonVisual?.pose(dt, this.move, this.game.player?.position);
    this.fx.update(dt);
    this.fx.ambient(dt);
    this.tells.updateGlints(dt);
    this.tells.updateFlares(dt);
    this._sync();
  }

  _sync() {
    const h = this.h;
    this.position.set(h.x, 0, h.z);
    this.yaw = h.yaw;
    if (this.under || this.state === 'dead') {
      this.hurtSpheres.length = 0;
      this.bodyCircles.length = 0;
      return;
    }
    h.hurtPoints(this.hurtSpheres);
    this.bodyCircles.length = 0;
    if (h.alt < 0.6 && h.alt > -0.5) {
      const a = this.hurtSpheres[0], b = this.hurtSpheres[2];
      if (a && b) {
        this._bc[0].x = a.x;
        this._bc[0].z = a.z;
        this._bc[1].x = b.x;
        this._bc[1].z = b.z;
        this.bodyCircles.push(this._bc[0], this._bc[1]);
      }
    }
  }

  // ---------------------------------------------------------------- the brain
  _hero() {
    return this.game.player?.position ?? null;
  }

  /** Turn toward the hero at `rate` rad/s; the angle left. */
  _face(dt, rate) {
    const p = this._hero(), h = this.h;
    if (!p) return 0;
    const want = Math.atan2(p.x - h.x, p.z - h.z), d = wrap(want - h.yaw), st = rate * dt;
    h.yaw += Math.abs(d) <= st ? d : Math.sign(d) * st;
    return d;
  }

  _dist() {
    const p = this._hero(), h = this.h;
    return p ? Math.hypot(p.x - h.x, p.z - h.z) : 99;
  }

  _rnd() {
    this._s = (Math.imul(this._s ?? 0x6a09e667, 1664525) + 1013904223) >>> 0;
    return this._s / 4294967296;
  }

  /** How far from the centre it may stand toward (x, z): on a map with a drawn end (world.edge, ADR-roam-whole-map)
   *  the hero's ground less its body, so it follows him anywhere; else its circle (CONFIG.world.dragonBound). */
  _reach(x, z) {
    const E = this.game.world?.edge;
    if (E?.walk && typeof E.heroAt === 'function') {
      const r = E.heroAt(x, z);
      if (Number.isFinite(r) && r > 4) return r - T.edgePad;
    }
    return fin(CONFIG.world.dragonBound, 12);
  }

  /** Keep the root on its ground (`_reach`). */
  _bound() {
    const h = this.h, R = this._reach(h.x, h.z);
    const r = Math.hypot(h.x, h.z);
    if (r > R) {
      h.x *= R / r;
      h.z *= R / r;
      return true;
    }
    return false;
  }

  /** A point brought onto its ground (k: a share of the reach). */
  _inside(p, k = 1) {
    const R = this._reach(p.x, p.z) * k, r = Math.hypot(p.x, p.z), f = r > R ? R / r : 1;
    return { x: p.x * f, z: p.z * f };
  }

  /**
   * Its body meets the world (ADR-interchange): on (or near) the floor, whatever it drives or walks into takes a
   * blow by its speed and its form's mass, a brush when it is slow (it shoves, it chips) and a blow when it is fast (a
   * car in a lane it drives down is broken open). A frame that moved it more than `jump` m is a teleport: skipped.
   */
  _plough(dt) {
    const h = this.h, D = this.game.world?.destructibles, P = T.plough;
    const st = (this._pl ??= { x: h.x, z: h.z, o: { kind: 'blunt', by: 'boss', dx: 0, dz: 0, y: 0.8, incidental: true, brush: true } });
    const dx = h.x - st.x, dz = h.z - st.z, d = Math.hypot(dx, dz);
    const ax = st.x, az = st.z;
    st.x = h.x;
    st.z = h.z;
    if (!D?.sweep || !(dt > 0) || d < 1e-3 || d > P.jump || this.under || h.alt > P.maxAlt || h.alt < -0.5) return;
    if (this.state !== 'combat' && this.state !== 'broken') return;
    const speed = d / dt;
    if (speed < P.minSpeed) return;
    const mass = P.mass[h.mode] ?? 1, power = Math.min(P.max, (speed - P.minSpeed) * P.perSpeed * mass);
    if (power < 0.04) return;
    const o = st.o;
    o.dx = dx;
    o.dz = dz;
    o.brush = speed < P.blowSpeed;
    // (the front of it: its root is its middle; what is in front of it is what it meets)
    const ux = dx / d, uz = dz / d, f = P.front[h.mode] ?? 1;
    D.sweep(ax + ux * f, az + uz * f, h.x + ux * f, h.z + uz * f, P.width[h.mode] ?? 1, power, o);
  }

  _brain(dt) {
    const h = this.h;
    for (const k in this.cd) this.cd[k] -= dt;
    // (the strikes' clock is real time, from one strike's start to the next's: the robot's own moves run back to back, so
    // a clock that waited for a gap between moves would hardly ever run)
    this._strikeT -= dt;
    if (this.broken) {
      h.walk = 0;
      this._brokenT -= dt;
      if (this._brokenT <= 0) this._endBreak();
      return;
    }
    if (this.move) {
      this.state = AIR.has(h.mode) || h.alt > 1 ? 'airborne' : 'combat';
      try {
        this._run(dt);
      } catch (err) {
        console.error('[hauler] move', err);
        this._endMove();
      }
      return;
    }
    this.state = 'combat';
    if (this._recoilT > 0) {
      this._recoilT -= dt;
      h.walk = 0;
      return;
    }
    const d = this._dist();
    const turn = this._face(dt, T.walk.turn);
    // walk in to its range, back off when the hero is under its feet
    let want = 0;
    // (the Tripo body: runs in from nearer, and walks only at its walk clip's pace: TRIPO_GAIT)
    const tg = !!h.tripo;
    const boost = d > (tg ? T.walk.near + TRIPO_GAIT.runFrom : T.boost.from);
    if (boost) want = T.boost.speed * Math.max(0.3, Math.cos(turn));
    else if (d > T.walk.near) want = (tg ? TRIPO_GAIT.walk : T.walk.speed) * Math.max(0, Math.cos(turn));
    else if (d < 2.0 * HAULER_SIZE) want = -T.walk.back;
    this._v0 = (this._v0 ?? 0) + (want - (this._v0 ?? 0)) * Math.min(1, dt * (boost ? 6 : 8));
    // (skating on the thrusters the legs do not step: the rig crouches into it instead; the Tripo body runs in on
    // its own run clip, the owner's call 2026-12-05: "i want him to use the walk or run motion")
    h.skate += ((boost && !h.tripo ? 1 : 0) - h.skate) * Math.min(1, dt * 8);
    h.walk = this._v0 * (1 - h.skate);
    h.x += Math.sin(h.yaw) * this._v0 * dt;
    h.z += Math.cos(h.yaw) * this._v0 * dt;
    this._bound();
    if (!this.aiEnabled) {
      h.walk = 0;
      return;
    }
    this._thinkT -= dt;
    if (this._thinkT > 0) return;
    const name = this._choose(d);
    if (name) this._start(name);
  }

  _choose(d) {
    // a strike when its time has come (and one is in range), else the robot's own moves
    const strikeDue = this._strikeT <= 0;
    for (const pool of strikeDue ? [true, false] : [false]) {
      let total = 0;
      const pick = [];
      for (const [name, def] of Object.entries(T.moves)) {
        if (!!def.strike !== pool) continue;
        if (def.tripo && !this.h.tripo) continue; // (the Tripo body's own clips: ?haulerBody=tripo only)
        if ((this.cd[name] ?? 0) > 0) continue;
        if (d < def.range[0] || d > def.range[1]) continue;
        if (name === this._lastMove) continue; // (never the same move twice running)
        const w = Array.isArray(def.weight) ? def.weight[this.phase - 1] : def.weight;
        if (!(w > 0)) continue;
        pick.push([name, w]);
        total += w;
      }
      if (!total) continue;
      let r = this._rnd() * total;
      for (const [name, w] of pick) if ((r -= w) <= 0) return name;
      return pick[pick.length - 1][0];
    }
    return null;
  }

  _start(name) {
    const def = T.moves[name];
    if (!def || (def.tripo && !this.h.tripo)) return false;
    this.h.walk = 0;
    this.h.skate = 0;
    this._v0 = 0;
    this.h.clipRate = T.foldRate[this.phase - 1];
    this.cd[name] = def.cd;
    this._lastMove = name;
    // (the next strike: `every` s from this one's start)
    if (def.strike) this._strikeT = T.strike.every[0] + this._rnd() * (T.strike.every[1] - T.strike.every[0]);
    // (its clock: move time runs `rate` x real time; the cue's lead stays real time)
    // (a strike runs on real time: its rate is 1)
    this.move = { name, def, t: 0, stage: 'start', st: 0, rate: def.strike ? 1 : T.rate[this.phase - 1], told: [], flashed: [], struck: [], shot: 0, last: -1 };
    this.emit('dragon:windup', { name });
    return true;
  }

  _endMove() {
    const h = this.h;
    this.move = null;
    this.open = false;
    this.under = false;
    h.speed = 0;
    h.walk = 0;
    h.pitch = 0;
    h.bank = 0;
    h.turret = 0;
    h.lidWant = 0;
    if (h.mode === 'robot') h.alt = 0;
    if (h.act?.def.dur >= 99) h.doAct(null); // (a held pose: the cannon, the launch)
    // the later phases go straight into the next move more often than not
    const p = this.phase - 1;
    this._thinkT = this._rnd() < T.chain[p] ? 0 : T.think.pause[p] + this._rnd() * 0.25;
  }

  _run(dt) {
    const m = this.move;
    m.t += dt * m.rate;
    m.st += dt * m.rate;
    m.rt = (m.rt ?? 0) + dt; // (real time: what a cue's lead is counted in)
    switch (m.def.kind) {
      case 'melee':
        return this._melee(m, dt);
      case 'cannon':
        return this._cannon(m, dt);
      case 'missiles':
        return this._missiles(m, dt);
      case 'ram':
        return this._ram(m, dt);
      case 'driveby':
        return this._driveBy(m, dt);
      case 'bigshot':
        return this._bigShot(m, dt);
      case 'rotor':
        return this._rotor(m, dt);
      case 'flyby':
        return this._flyby(m, dt);
      case 'bike':
        return this._bike(m, dt);
      case 'cruise':
        return this._cruise(m, dt);
      case 'drift':
        return this._drift(m, dt);
    }
    this._endMove();
  }

  _stage(m, s) {
    m.stage = s;
    m.st = 0;
  }

  // ---------------------------------------------------------------- tells and blows
  /** A part's place in the world: a fist, a foot, its centre on the floor, or a point the beat carries. */
  _part(part, out, at = null) {
    const P = this.h.P;
    if (part === 'fistL') return out.copy(P.fist[0]);
    if (part === 'fistR') return out.copy(P.fist[1]);
    if (part === 'ring') return out.copy(P.foot[1]);
    if (part === 'footR') return out.copy(P.foot[1]);
    if (part === 'heelR') return out.copy(P.heel?.[1] ?? P.foot[1]);
    if (part === 'point' && at) return out.set(at.x, at.y ?? 0.4, at.z);
    if (part === 'front') return out.copy(P.chest);
    return out.copy(P.chest);
  }

  /** The windup of a blow starts: 'combat:tell' (the HUD's mark, audio, the timing trainer). */
  _tell(attack, b, impactIn, at = null) {
    const p = this._part(b.part, this._v, at);
    this.emit('combat:tell', { source: 'dragon', attack, tell: b.tell, impactIn, x: p.x, z: p.z, flare: isFlare(b.tell, b.flare) });
    // a black blow charges until its cue (the blackout, the HUD's edges, the world's hush; as the duelists do)
    if (b.tell === TELL.BLACK && Number.isFinite(impactIn)) this.emit('combat:charge', { source: 'dragon', attack, dur: Math.max(0.05, impactIn - FLASH), x: p.x, z: p.z });
  }

  /** The cue, FLASH s before the impact: 'combat:flash' and the flash at the striking part. */
  _flash(attack, b, at = null) {
    const p = this._part(b.part, this._v, at);
    const flare = isFlare(b.tell, b.flare);
    this.emit('combat:flash', { source: 'dragon', attack, tell: b.tell, x: p.x, y: p.y, z: p.z, flare });
    this.tells.tellFlash(b.tell, p.x, p.y, p.z, TELL_K, !!b.flare);
  }

  /** A blow reaches the hero (player.takeHit with its tell); 'parried' calls onParried. */
  hitPlayer(o) {
    const p = this.game.player;
    if (!p?.takeHit || p.alive === false || this.state === 'dying' || this.state === 'dead') return RESULT.IGNORED;
    const def = tellDefaults(o.tell);
    let r;
    try {
      r = p.takeHit({
        damage: o.damage,
        from: { x: this.h.x, z: this.h.z },
        knockback: o.knockback ?? 0,
        knockdown: !!o.knockdown,
        kind: 'hit',
        tell: o.tell,
        parryable: def.parryable,
        blockable: def.blockable,
        attack: o.attack,
        attacker: this,
        perfect: o.perfect,
        last: o.last !== false,
        flare: !!o.flare,
        melee: !!o.melee,
        light: !!o.light,
        point: o.point,
      });
    } catch (err) {
      console.error('[hauler] player.takeHit failed', err);
      return RESULT.IGNORED;
    }
    if (r === RESULT.PARRIED) this.onParried({ attack: o.attack, tell: o.tell, hit: o.hit ?? 0, last: o.last !== false, bullet: !!o.bullet });
    return r ?? RESULT.IGNORED;
  }

  /** Does a blow centred at (x, z), radius r, reach the hero on the floor? */
  _reaches(x, z, r) {
    const p = this._hero();
    if (!p) return false;
    return Math.hypot(p.x - x, p.z - z) <= r + 0.35;
  }

  // ---------------------------------------------------------------- the fists
  _melee(m, dt) {
    const def = m.def, h = this.h, act = ACTS[def.act];
    if (m.stage === 'start') {
      h.doAct(act, m.rate);
      m.stage = 'run';
    }
    const t = m.t;
    const nextHit = def.hits.find((b, i) => !m.struck[i]);
    // it tracks the hero through the windup and commits `track` s before each blow
    if (nextHit && t < nextHit.at - def.track) this._face(dt, T.walk.turn * 1.2);
    // the step into the blow (it stops short of the hero)
    if (def.step && t >= def.step.from && t <= def.step.to && this._dist() > 2.2) {
      const v = (def.step.dist / (def.step.to - def.step.from)) * m.rate;
      h.x += Math.sin(h.yaw) * v * dt;
      h.z += Math.cos(h.yaw) * v * dt;
      this._bound();
    }
    def.hits.forEach((b, i) => {
      const from = i === 0 ? 0 : def.hits[i - 1].at;
      if (!m.told[i] && t >= from) {
        m.told[i] = true;
        this._tell(m.name, b, (b.at - t) / m.rate);
      }
      if (!m.flashed[i] && t >= b.at - FLASH * m.rate) {
        m.flashed[i] = true;
        this._flash(m.name, b);
      }
      if (!m.struck[i] && t >= b.at) {
        m.struck[i] = true;
        this._strikeMelee(m, b, i);
      }
    });
    if (!this.move) return; // (a parried last blow ended it)
    if (t >= act.dur) this._endMove();
  }

  _strikeMelee(m, b, i) {
    const h = this.h, g = this.game, last = i === m.def.hits.length - 1;
    const p = this._part(b.part, this._v);
    let reach;
    if (b.part === 'ring') {
      reach = this._reaches(h.x, h.z, b.r);
      g.world?.groundBlow?.(p.x, p.z, { kind: 'slam', power: 1.2, r: b.r * 0.7, by: 'boss' });
      g.cameraRig?.addTrauma?.(0.4);
      this.fx.puff(h.x, h.z, b.r * 0.8, 34);
      this.fx.debris(p.x, p.z, 10);
    } else {
      reach = this._reaches(p.x, p.z, b.r);
      // the fist meets whatever stands there (a pillar, a lantern)
      g.world?.impact?.(p.x, p.z, 1.0, 0.8, { by: 'boss', y: p.y });
      // a heel chopped into the road: its mark, the dust, the shake (the Tripo body's axe kick)
      if (b.ground) {
        g.world?.groundBlow?.(p.x, p.z, { kind: b.ground.kind, power: b.ground.power, r: b.ground.r, by: 'boss' });
        g.world?.impact?.(p.x, p.z, b.ground.r, b.ground.power, { by: 'boss', y: 0.3 });
        g.cameraRig?.addTrauma?.(0.35);
        this.fx.puff(p.x, p.z, b.ground.r, 26);
        this.fx.debris(p.x, p.z, 8);
      }
    }
    this.emit('dragon:attack', { name: m.name, weapon: 'fist', weight: b.tell === 'normal' ? 'light' : 'heavy', shape: b.part === 'ring' || b.part === 'footR' || b.part === 'heelR' ? 'kick' : 'cut', tell: b.tell, impactIn: 0, x: h.x, z: h.z });
    if (!reach) return;
    this.hitPlayer({ attack: m.name, tell: b.tell, flare: b.flare, damage: b.damage, knockback: b.knockback, knockdown: b.knockdown, last, hit: i, melee: true, point: p });
  }

  // ---------------------------------------------------------------- the strikes (ADR-hauler-strikes)
  // Every form move is a STRIKE (the owner, 2026-12-01: "all his transformation moments to be more of a quick epic
  // attack"): it folds ON THE MOVE (`foldIn` s, the fold played that fast), makes one pass, and folds back into the
  // robot as it lands or slides to a stop (`foldOut` s: the opening, `open`). Strikes run on real time (m.rt, dt);
  // every blow is cued FLASH s before it lands; the first blow comes >= 0.7 s after the strike's tell.

  /** The fold's playback rate for a strike's `secs` (the clip's keyed length over the seconds it should take). */
  _rateFor(clip, secs) {
    const c = CLIPS[clip];
    return c && secs > 0 ? c.dur / secs : T.foldRate[this.phase - 1];
  }

  /** Fold into `form` with the strike's own speed (started at its first call); true once it is that form. */
  _strikeIn(m, clip, form) {
    const h = this.h;
    if (m.stage === 'start') {
      h.clipRate = this._rateFor(clip, m.def.foldIn);
      h.play(clip);
      this._stage(m, 'fold');
    }
    return h.mode === form;
  }

  /** Fold back into the robot, fast (the opening); the move ends when it stands. */
  _strikeOut(m) {
    const h = this.h;
    if (m.stage !== 'out') {
      const back = { truck: 'truckToRobot', jet: 'jetToRobot', tank: 'tankToRobot', heli: 'heliToRobot', bike: 'bikeToRobot', missile: 'missileToRobot', car: 'carToRobot' }[h.mode];
      h.clipRate = this._rateFor(back, m.def.foldOut);
      h.unfold();
      this._stage(m, 'out');
      this.open = true;
    }
    if (h.mode === 'robot') {
      h.alt = 0;
      this._endMove();
    }
  }

  /** It runs on along its heading at h.speed. */
  _roll(dt) {
    const h = this.h;
    h.x += Math.sin(h.yaw) * h.speed * dt;
    h.z += Math.cos(h.yaw) * h.speed * dt;
  }

  /** The hero relative to a line (x, z) going (dx, dz): along it and across it. */
  _rel(x, z, dx, dz, out) {
    const p = this._hero();
    if (!p) return null;
    const rx = p.x - x, rz = p.z - z;
    out.along = rx * dx + rz * dz;
    out.across = -rx * dz + rz * dx;
    return out;
  }

  /**
   * A ram's contact (the truck's, the car's): the front `front` m ahead of its root, `width` m to each side; the cue
   * FLASH s before the front reaches the hero at `speed` (its top: it is still speeding up, so the cue comes early,
   * never late). Returns whether it struck this frame.
   */
  _ramHit(m, def, dx, dz, speed, front = 1.6) {
    const h = this.h, r = this._rel(h.x, h.z, dx, dz, (m._rel ??= {}));
    if (!r) return false;
    const gap = r.along - front, across = Math.abs(r.across);
    const b = { tell: TELL.RED, part: 'front' };
    if (!m.flashed[0] && gap > 0 && gap / Math.max(1, speed) <= FLASH + 0.05 && across < def.width + 0.6) {
      m.flashed[0] = true;
      m.flashAt = m.rt;
      this._flash(m.name, b);
    }
    // (its body's circles shove the hero ahead of it before the front meets him: the contact is the body's extent;
    // it never lands before its cue has led it by the full FLASH: a ram that comes too fast runs on past him)
    if (!m.struck[0] && r.along > -1.4 && r.along < front + T.bodyR && across < def.width && m.flashed[0] && m.rt - m.flashAt >= FLASH - 1e-3) {
      m.struck[0] = true;
      m.hitAt = m.rt;
      this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true, melee: true });
      return true;
    }
    return false;
  }

  /** Its body sweeps the world on a ram (a swing of its own: a piece takes it once). */
  _ramWorld(m, x0, z0, dx, dz, width) {
    const W = this.game.world?.destructibles, h = this.h;
    if (!W?.sweep) return;
    m.src ??= W.swing?.() ?? -1;
    W.sweep(x0, z0, h.x, h.z, width, 1.4, (m._o ??= { kind: 'blunt', by: 'boss', dx, dz, src: m.src }));
  }

  /** A round of the guns at the hero (normal, cued in flight; a near hero gets slower rounds so the lead holds). */
  _round(m, mz, aim, def) {
    const p = this._hero();
    if (!p) return;
    const a = this._rnd() * TAU, r = def.spread * this._rnd();
    const to = { x: p.x + Math.cos(a) * r, y: 1.1, z: p.z + Math.sin(a) * r };
    const len = Math.hypot(to.x - mz.x, to.y - mz.y, to.z - mz.z), speed = Math.min(def.rspeed, len / (FLASH + 0.08));
    const b = { tell: TELL.NORMAL, part: 'point' };
    this._tell(m.name, b, len / speed, to);
    if (aim) this.fx.muzzle(mz, aim);
    this.fx.launch('bullet', mz, to, {
      speed,
      lead: FLASH,
      onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
      onLand: (x, y, z, harmless) => {
        this.fx.spark(x, y, z);
        if (!harmless && this._reaches(x, z, def.rradius)) this.hitPlayer({ attack: m.name, tell: TELL.NORMAL, damage: def.rdamage, knockback: 0.6, light: true, perfect: false, bullet: true, last: false });
      },
    });
    this.game.cameraRig?.addTrauma?.(0.03);
  }

  /** A missile (or a bomb, a rocket) to (x, z): red, cued in its fall; `kind` its look (fx.js). */
  _shell(m, kind, from, x, z, o) {
    const b = { tell: TELL.RED, part: 'point' };
    const c = this._inside({ x, z }, 1.1);
    // (a flight never shorter than the cue's lead and a frame: a near target gets a slower shot)
    const T0 = o.T ?? Math.max(FLASH + 0.08, Math.hypot(c.x - from.x, from.y, c.z - from.z) / o.speed);
    this._tell(m.name, b, T0, { x: c.x, z: c.z });
    this.fx.launch(kind, from, { x: c.x, y: 0, z: c.z }, {
      T: T0,
      arc: o.arc ?? 0,
      lead: FLASH,
      onCue: (qx, qy, qz) => this._flash(m.name, b, { x: qx, y: qy, z: qz }),
      onLand: (qx, qy, qz, harmless) => {
        this.fx.blast(qx, qz, o.k ?? 0.6);
        if (!harmless && this._reaches(qx, qz, o.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: o.damage, knockback: o.knockback ?? 3, knockdown: !!o.knockdown });
      },
    });
  }

  // HIGHWAY (the truck): it folds where it stands (rolling in only from far off), then rams straight through the
  // hero and folds back up into the robot as it slides out of the ram
  _ram(m, dt) {
    const def = m.def, h = this.h;
    if (m.stage === 'start') this._tell(m.name, { tell: TELL.RED, part: 'front' }, def.foldIn + Math.sqrt((2 * Math.max(1, this._dist() - 1.6)) / def.accel));
    if (m.stage === 'start' || m.stage === 'fold') {
      const done = this._strikeIn(m, 'toTruck', 'truck');
      this._face(dt, 4);
      h.speed = Math.min(Math.max(0, (this._dist() - def.near) * 1.5), h.speed + def.accel * 0.5 * dt);
      this._roll(dt);
      this._bound();
      if (!done) return;
      this._stage(m, 'run');
      m.dx = Math.sin(h.yaw);
      m.dz = Math.cos(h.yaw);
      m.run = 0;
    }
    if (m.stage === 'run') {
      h.speed = Math.min(def.speed, h.speed + def.accel * dt);
      const x0 = h.x, z0 = h.z;
      this._roll(dt);
      m.run += h.speed * dt;
      this._ramWorld(m, x0, z0, m.dx, m.dz, def.width);
      this._ramHit(m, def, m.dx, m.dz, def.speed);
      const r = this._rel(h.x, h.z, m.dx, m.dz, (m._r2 ??= {}));
      if ((r && r.along < -def.past) || m.run >= def.run || (m.struck[0] && m.rt - m.hitAt > def.after) || this._bound()) this._strikeOut(m);
      return;
    }
    // out of the ram: it slides on, braking, as it rears up into the robot
    h.speed = Math.max(0, h.speed - def.brake * dt);
    this._roll(dt);
    this._bound();
    this._strikeOut(m);
  }

  // CONVOY (the truck): it folds, swings out and drives past the hero `offset` m to one side with its roof guns
  // walking rounds onto him; as it comes alongside its housings open and a volley goes up to fall round him; past
  // him it folds back into the robot on the slide
  _driveBy(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start') {
      m.side = this._rnd() < 0.5 ? 1 : -1;
      this._tell(m.name, { tell: TELL.NORMAL, part: 'front' }, def.foldIn + 0.3);
    }
    if (p && (m.stage === 'start' || m.stage === 'fold')) {
      // its lane: past the hero, `offset` m to one side of the line from it to him
      const lx = p.x - h.x, lz = p.z - h.z, l = Math.hypot(lx, lz) || 1;
      m.to = { x: p.x + (-lz / l) * def.offset * m.side, z: p.z + (lx / l) * def.offset * m.side };
    }
    if (m.stage === 'start' || m.stage === 'fold') {
      const done = this._strikeIn(m, 'toTruck', 'truck');
      if (m.to) h.yaw += clamp(wrap(Math.atan2(m.to.x - h.x, m.to.z - h.z) - h.yaw), -5 * dt, 5 * dt);
      h.speed = Math.min(def.speed * 0.5, h.speed + 12 * dt);
      this._roll(dt);
      this._bound();
      if (!done) return;
      this._stage(m, 'drive');
      m.dx = Math.sin(h.yaw);
      m.dz = Math.cos(h.yaw);
      m.next = 0;
      m.rounds = 0;
      m.out = 0;
    }
    if (m.stage === 'drive') {
      h.speed = Math.min(def.speed, h.speed + 16 * dt);
      // (a light lean into the line, then it holds it)
      if (m.to && m.st < 0.35) {
        const want = Math.atan2(m.to.x - h.x, m.to.z - h.z);
        h.yaw += clamp(wrap(want - h.yaw), -2 * dt, 2 * dt);
        m.dx = Math.sin(h.yaw);
        m.dz = Math.cos(h.yaw);
      }
      const x0 = h.x, z0 = h.z;
      this._roll(dt);
      this._ramWorld(m, x0, z0, m.dx, m.dz, 1.3);
      m.next -= dt;
      const r = this._rel(h.x, h.z, m.dx, m.dz, (m._r2 ??= {}));
      // the roof guns while he is ahead
      if (r && r.along > 1 && m.rounds < def.rounds && m.next <= 0) {
        const s = m.rounds % 2;
        this._round(m, h.P.gun[s], h.P.gunAim[s], def);
        m.rounds++;
        m.next = def.gap;
      }
      // alongside: the housings open and the volley goes up
      if (r && r.along < def.open && !m.opened) {
        m.opened = true;
        h.lidWant = 1;
        m.vt = -0.12;
      }
      if (m.opened && m.out < def.count) {
        m.vt += dt;
        if (m.vt >= m.out * def.mgap && p) {
          const a = this._rnd() * TAU, rr = m.out === 0 ? 0 : def.mspread * Math.sqrt(this._rnd());
          this._shell(m, 'missile', h.P.cell[(m.out * 5) % 8], p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr, { T: def.flight, arc: def.arc, radius: def.mradius, damage: def.mdamage, k: 0.6 });
          this.game.fx?.fire?.spawn?.({ x: h.x, y: 2, z: h.z, vx: 0, vy: 2.5, vz: 0, life: 0.5, size: 0.3, sizeEnd: 0.9, heat: 0.7, heatEnd: 0, kind: 'smoke', drag: 2 });
          m.out++;
        }
      }
      if ((r && r.along < -def.past && m.out >= def.count) || m.st > def.max || this._bound()) {
        h.lidWant = 0;
        this._strikeOut(m);
      }
      return;
    }
    h.speed = Math.max(0, h.speed - 26 * dt);
    this._roll(dt);
    this._bound();
    this._strikeOut(m);
  }

  // BIG SHOT (the tank): it drops into the tank skidding back, swings the turret onto the hero and fires one huge
  // shell (two in the last phase); the recoil kicks it back up into the robot
  _bigShot(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start') {
      h.speed = -def.skid;
      m.told[0] = true;
      this._tell(m.name, { tell: TELL.RED, part: 'front' }, def.foldIn + def.aim + this._dist() / def.shellSpeed);
    }
    if (m.stage === 'start' || m.stage === 'fold') {
      const done = this._strikeIn(m, 'toTank', 'tank');
      h.speed = Math.min(0, h.speed + def.skid * 2 * dt);
      this._roll(dt);
      this._bound();
      this._face(dt, 3);
      if (!done) return;
      this._stage(m, 'aim');
      m.aimT = 0;
    }
    if (m.stage === 'aim') {
      if (p) {
        const want = wrap(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw);
        h.turret += clamp(want - h.turret, -def.traverse * dt, def.traverse * dt);
      }
      m.aimT += dt;
      const i = m.shot, mz0 = h.P.stack[i % 2];
      const travel = (p ? Math.hypot(p.x - mz0.x, mz0.y, p.z - mz0.z) : this._dist()) / def.shellSpeed - 0.04;
      if (!m.told[i]) {
        m.told[i] = true;
        this._tell(m.name, { tell: TELL.RED, part: 'front' }, Math.max(0.4, def.aim - m.aimT) + travel);
      }
      // (a shell lands sooner than the cue's lead: the cue flashes at the muzzle before it fires)
      if (!m.flashed[i] && m.aimT >= def.aim - Math.max(0, FLASH - travel)) {
        m.flashed[i] = true;
        const mz = h.P.stack[i % 2];
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, { x: mz.x, y: mz.y, z: mz.z });
        m.cueAt = m.rt;
      }
      if (m.aimT >= def.aim && p && m.flashed[i] && m.rt - m.cueAt >= FLASH - travel) {
        const s = i % 2, mz = h.P.stack[s], a = h.P.aim[s];
        h.fire(s);
        this.fx.muzzle(mz, a);
        this.game.cameraRig?.addTrauma?.(0.35);
        const tx = p.x, tz = p.z, cueT = this.game.time - (m.rt - m.cueAt);
        this.fx.launch('shell', mz, { x: tx, y: 0, z: tz }, {
          speed: def.shellSpeed,
          onLand: (x, y, z) => {
            this.fx.blast(x, z, def.k);
            if ((this.game.time ?? 0) - cueT >= FLASH - 0.01 && this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true });
          },
        });
        m.shot++;
        m.aimT = def.aim - def.gap;
        if (m.shot >= (def.shots[this.phase - 1] ?? 1)) {
          // the recoil throws it back and up into the robot
          h.speed = -def.kick;
          this._stage(m, 'kick');
        }
      }
      return;
    }
    if (m.stage === 'kick') {
      h.speed = Math.min(0, h.speed + def.kick * 2.5 * dt);
      this._roll(dt);
      this._bound();
      if (m.st >= 0.08) this._strikeOut(m);
      return;
    }
    h.speed = Math.min(0, h.speed + def.kick * 2.5 * dt);
    this._roll(dt);
    this._bound();
    this._strikeOut(m);
  }

  // ROTOR SALVO (the helicopter): it springs up into the helicopter beside the hero, fires a ring of rockets round
  // him, then drops out of the air onto where he stands and lands as the robot in a stomp
  _rotor(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start' || m.stage === 'fold') {
      if (m.stage === 'start') {
        m.vx = 0;
        m.vz = 0;
        this._tell(m.name, { tell: TELL.RED, part: 'point' }, def.foldIn + 0.5, p ? { x: p.x, z: p.z } : null);
      }
      const done = this._strikeIn(m, 'toHeli', 'heli');
      if (p) {
        let ax = h.x - p.x, az = h.z - p.z;
        const l = Math.hypot(ax, az) || 1;
        this._hover(m, p.x + (ax / l) * def.stand, p.z + (az / l) * def.stand, h.alt, def.closing, dt);
      }
      this._face(dt, 3);
      if (!done) return;
      this._stage(m, 'fire');
      m.a0 = this._rnd() * TAU;
    }
    if (m.stage === 'fire') {
      this._face(dt, 3);
      if (p) this._hover(m, h.x, h.z, def.alt, 2, dt);
      if (p && m.shot < def.rockets && m.st >= m.shot * def.gap) {
        const s = m.shot % 2, a = m.a0 + (m.shot / def.rockets) * TAU;
        this._shell(m, 'rocket', h.P.pod[s], p.x + Math.cos(a) * def.ring, p.z + Math.sin(a) * def.ring, { speed: def.speed, radius: def.radius, damage: def.damage, k: 0.55 });
        this.game.cameraRig?.addTrauma?.(0.05);
        m.shot++;
      }
      if (m.shot >= def.rockets && m.st >= def.rockets * def.gap + def.wait) {
        // the drop: onto where he stands now (cued from here)
        const c = this._inside(p ?? h, 1);
        m.spot = { x: c.x, z: c.z };
        m.from = { x: h.x, z: h.z };
        this._stage(m, 'drop');
        this._tell(m.name, { tell: TELL.RED, part: 'point' }, def.drop, m.spot);
      }
      return;
    }
    if (m.stage === 'drop' || m.stage === 'out') {
      // over the spot, then the fold out times its touch-down ('touch': 1.3 s of its clip) to the drop's end
      const u = Math.min(1, m.st / Math.max(0.05, def.drop - def.touch));
      const e = 1 - (1 - u) * (1 - u);
      h.x = m.from.x + (m.spot.x - m.from.x) * e;
      h.z = m.from.z + (m.spot.z - m.from.z) * e;
      const left = m.stage === 'out' ? def.touch - h.clipT / Math.max(0.1, h.clipRate) : def.drop - m.st;
      if (!m.flashed[0] && left <= FLASH) {
        m.flashed[0] = true;
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, m.spot);
      }
      if (m.stage === 'drop' && m.st >= def.drop - def.touch) {
        h.pitch = 0;
        h.bank = 0;
        this._strikeOut(m);
        h.clipRate = 1.3 / def.touch;
      }
      if (m.stage === 'out' && !m.struck[0] && h.clipT >= 1.3) {
        m.struck[0] = true;
        const g = this.game;
        g.world?.impact?.(h.x, h.z, def.slamR, 1.4, { mark: 'slam', by: 'boss' });
        g.cameraRig?.addTrauma?.(0.5);
        this.fx.puff(h.x, h.z, def.slamR, 34);
        this.fx.debris(h.x, h.z, 16);
        if (this._reaches(h.x, h.z, def.slamR)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.slamDamage, knockback: 5, knockdown: true });
      }
      if (m.stage === 'out') this._strikeOut(m);
    }
  }

  /** Fly toward (x, z) at a height, eased; nose into the way it goes, bank into a drift. */
  _hover(m, x, z, alt, vmax, dt) {
    const h = this.h, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
    const sp = Math.min(vmax, d * 2), k = Math.min(1, dt * 4);
    m.vx += ((d > 1e-4 ? (dx / d) * sp : 0) - m.vx) * k;
    m.vz += ((d > 1e-4 ? (dz / d) * sp : 0) - m.vz) * k;
    h.x += m.vx * dt;
    h.z += m.vz * dt;
    h.alt += (alt - h.alt) * Math.min(1, dt * 2.5);
    const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw);
    const fwd = m.vx * sy + m.vz * cy, side = -m.vx * cy + m.vz * sy;
    h.pitch += (clamp(-0.05 * fwd, -0.35, 0.35) - h.pitch) * Math.min(1, dt * 4);
    h.bank += (clamp(0.05 * side, -0.35, 0.35) - h.bank) * Math.min(1, dt * 4);
  }

  // SKYFALL (the jet): it leaps into the jet straight at the hero, screams low over him dropping a string of bombs
  // along its path, and lands a little past him, folding back into the robot as it touches down
  _flyby(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start' || m.stage === 'fold') {
      if (m.stage === 'start') {
        this.game.world?.groundBlow?.(h.x, h.z, { kind: 'blast', power: 0.9, r: 1.8, by: 'boss' });
        this.fx.puff(h.x, h.z, 1.8, 22);
        this._tell(m.name, { tell: TELL.RED, part: 'point' }, def.foldIn + def.fall + 0.2, p ? { x: p.x, z: p.z } : null);
      }
      const done = this._strikeIn(m, 'toJet', 'jet');
      this._face(dt, 5);
      const u = h.clip ? h.clipT / h.clip.dur : 1;
      h.speed = u < 0.15 ? 0 : Math.min(def.speed, h.speed + def.speed * 3 * dt);
      this._roll(dt);
      if (!done) return;
      this._stage(m, 'pass');
      m.dx = Math.sin(h.yaw);
      m.dz = Math.cos(h.yaw);
      m.next = 0;
      m.out = 0;
    }
    if (m.stage === 'pass') {
      h.speed = def.speed;
      this._roll(dt);
      h.alt += (def.alt - h.alt) * Math.min(1, dt * 3);
      h.pitch += (-0.1 - h.pitch) * Math.min(1, dt * 4);
      const r = this._rel(h.x, h.z, m.dx, m.dz, (m._r2 ??= {}));
      m.next -= dt;
      // the bombs: from `dropFrom` m short of him to just past, each onto the floor ahead under its line
      if (r && r.along < def.dropFrom && r.along > -def.past && m.out < def.bombs && m.next <= 0) {
        const side = (this._rnd() - 0.5) * 2 * def.jitter;
        const tx = h.x + m.dx * def.ahead - m.dz * side, tz = h.z + m.dz * def.ahead + m.dx * side;
        this._shell(m, 'missile', h.P.chest, tx, tz, { T: def.fall, arc: 0.6, radius: def.radius, damage: def.damage, k: 0.6 });
        m.out++;
        m.next = def.every;
      }
      if ((r && r.along < -def.past) || m.st > def.max) {
        m.v0 = h.speed;
        h.pitch = 0;
        this._strikeOut(m);
      }
      return;
    }
    // the touch-down: it brakes in the air and lands a little past him
    const u = h.clip ? Math.min(1, h.clipT / 1.1) : 1;
    h.speed = (m.v0 ?? 0) * Math.max(0, 1 - u);
    this._roll(dt);
    this._strikeOut(m);
  }

  // ROAD RASH (the bike): it drops onto its wheels, guns it at the hero, kicks into a drift beside him so its back
  // end whips through him, and pulls a wheelie up into the robot
  _bike(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start') {
      m.side = this._rnd() < 0.5 ? 1 : -1;
      this._tell(m.name, { tell: TELL.RED, part: 'front' }, def.foldIn + Math.sqrt((2 * Math.max(1, this._dist() - 1)) / def.accel));
    }
    if (m.stage === 'start' || m.stage === 'fold') {
      const done = this._strikeIn(m, 'toBike', 'bike');
      this._face(dt, 5);
      h.speed = Math.min(Math.max(0, (this._dist() - def.near) * 1.5), h.speed + def.accel * 0.4 * dt);
      this._roll(dt);
      this._bound();
      if (!done) return;
      // its line: past the hero `offset` m to one side
      if (p) {
        const lx = p.x - h.x, lz = p.z - h.z, l = Math.hypot(lx, lz) || 1;
        const tx = p.x + (-lz / l) * def.offset * m.side, tz = p.z + (lx / l) * def.offset * m.side;
        h.yaw = Math.atan2(tx - h.x, tz - h.z);
      }
      m.dx = Math.sin(h.yaw);
      m.dz = Math.cos(h.yaw);
      this._stage(m, 'run');
    }
    if (m.stage === 'run' || m.stage === 'drift') {
      h.speed = Math.min(def.speed, h.speed + def.accel * dt);
      const x0 = h.x, z0 = h.z;
      // (it slides on along its line while the drift swings its tail round)
      h.x += m.dx * h.speed * dt;
      h.z += m.dz * h.speed * dt;
      this._ramWorld(m, x0, z0, m.dx, m.dz, 1.0);
      const r = this._rel(h.x, h.z, m.dx, m.dz, (m._r2 ??= {}));
      const b = { tell: TELL.RED, part: 'point' };
      if (r && !m.flashed[0] && r.along / Math.max(1, def.speed) <= FLASH + 0.04) {
        m.flashed[0] = true;
        this._flash(m.name, b, { x: h.x + m.dx * r.along, y: 0.8, z: h.z + m.dz * r.along });
      }
      if (m.stage === 'run' && r && r.along < def.drift) {
        this._stage(m, 'drift');
        m.yaw0 = Math.atan2(m.dx, m.dz);
      }
      if (m.stage === 'drift') {
        // the back end swings out toward the hero's side
        const u = Math.min(1, m.st / 0.22);
        h.yaw = m.yaw0 - m.side * def.swing * Math.sin(u * Math.PI * 0.5);
        h.bank = m.side * 0.45 * u;
        // the tail whip: the rear wheel's sweep (behind its root, out toward his side)
        if (!m.struck[0] && r && r.along < 0.6) {
          m.struck[0] = true;
          if (!m.flashed[0]) (m.flashed[0] = true), this._flash(m.name, b, { x: h.x, y: 0.8, z: h.z });
          // (the hero is on the line's other side from where it aimed: m.side shifted its line away from him)
          const tailX = h.x - m.dx * 0.6 + m.dz * m.side * 1.1, tailZ = h.z - m.dz * 0.6 - m.dx * m.side * 1.1;
          this.game.world?.impact?.(tailX, tailZ, def.radius, 1.1, { by: 'boss', y: 0.6 });
          this.fx.puff(tailX, tailZ, 1.4, 18);
          if (this._reaches(tailX, tailZ, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true, melee: true });
        }
        if ((r && r.along < -def.past) || m.st > 0.6) {
          h.bank = 0;
          this._strikeOut(m);
        }
      }
      if (this._bound()) this._strikeOut(m);
      return;
    }
    // the wheelie up into the robot, sliding to a stop
    h.speed = Math.max(0, h.speed - def.brake * dt);
    h.x += m.dx * h.speed * dt;
    h.z += m.dz * h.speed * dt;
    this._bound();
    this._strikeOut(m);
  }

  // CRUISE MISSILE: it straightens into a missile and launches straight up out of sight; a beat later it comes
  // down nose first on where the hero stands and unfolds in the crater
  _cruise(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start') this._tell(m.name, { tell: TELL.RED, part: 'point' }, def.foldIn + def.top / def.climb + def.hang + def.top / def.fall, p ? { x: p.x, z: p.z } : null);
    if (m.stage === 'start' || m.stage === 'fold') {
      if (!this._strikeIn(m, 'toMissile', 'missile')) return;
      this._stage(m, 'up');
      this.game.world?.groundBlow?.(h.x, h.z, { kind: 'blast', power: 1.0, r: 2.2, by: 'boss' });
      this.fx.puff(h.x, h.z, 2.4, 30);
      this.game.cameraRig?.addTrauma?.(0.3);
    }
    const F = this.game.fx?.fire;
    if (m.stage === 'up') {
      h.alt += def.climb * dt;
      // its exhaust: a column of fire and smoke under it
      for (let i = 0; F && i < 4; i++) {
        F.spawn({ x: h.x + (this._rnd() - 0.5) * 0.5, y: Math.max(0.2, h.alt + h.tail), z: h.z + (this._rnd() - 0.5) * 0.5, vx: 0, vy: -6, vz: 0, life: 0.25, size: 0.5, sizeEnd: 1.0, heat: 1, heatEnd: 0.2, kind: 'fire', drag: 3 });
        if (i % 2 === 0) F.spawn({ x: h.x, y: Math.max(0.5, h.alt + h.tail - 0.5), z: h.z, vx: (this._rnd() - 0.5), vy: 0.3, vz: (this._rnd() - 0.5), life: 1.4, size: 0.6, sizeEnd: 1.8, heat: 0.35, heatEnd: 0, kind: 'smoke', drag: 1.2 });
      }
      if (h.alt >= def.top * 0.4) this.under = true; // (out of the hero's reach: no hurt spheres up there)
      if (h.alt >= def.top) this._stage(m, 'hang');
      return;
    }
    if (m.stage === 'hang') {
      // out of sight: it turns over and picks its spot
      h.pitch = Math.PI;
      if (p) {
        const c = this._inside(p, 1);
        h.x = c.x;
        h.z = c.z;
      }
      if (m.st >= def.hang) {
        m.spot = { x: h.x, z: h.z };
        this._stage(m, 'down');
        m.y = def.top;
      }
      return;
    }
    if (m.stage === 'down') {
      m.y -= def.fall * dt;
      // (turned over, its body hangs below its root: the root rides its length above the tip)
      h.alt = Math.max(0, m.y) + def.len;
      for (let i = 0; F && i < 3; i++) F.spawn({ x: h.x, y: h.alt + h.tail + 0.3, z: h.z, vx: 0, vy: 4, vz: 0, life: 0.3, size: 0.45, sizeEnd: 0.9, heat: 1, heatEnd: 0.2, kind: 'fire', drag: 3 });
      if (!m.flashed[0] && m.y / def.fall <= FLASH) {
        m.flashed[0] = true;
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, { x: m.spot.x, y: 0.4, z: m.spot.z });
      }
      if (m.y < 10) this.under = false;
      if (m.y <= 0) {
        m.struck[0] = true;
        h.pitch = 0;
        h.alt = 0;
        const g = this.game;
        this.fx.blast(m.spot.x, m.spot.z, def.k);
        g.world?.impact?.(m.spot.x, m.spot.z, def.radius, def.power, { kind: 'blast', fire: true, mark: 'blast', by: 'boss' });
        g.cameraRig?.addTrauma?.(0.75);
        if (this._reaches(m.spot.x, m.spot.z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true });
        this._strikeOut(m);
      }
      return;
    }
    this._strikeOut(m);
  }

  // DRIFT KING (the car): it drops into the car and drifts a ring round the hero, a trail of fire behind it, then cuts
  // in straight through him and handbrake-turns up into the robot
  _drift(m, dt) {
    const def = m.def, h = this.h, p = this._hero();
    if (m.stage === 'start') this._tell(m.name, { tell: TELL.RED, part: 'front' }, def.foldIn + def.arc + (def.r - 1.6) / def.cut);
    if (m.stage === 'start' || m.stage === 'fold') {
      const done = this._strikeIn(m, 'toCar', 'car');
      this._face(dt, 4);
      h.speed = Math.min(8, h.speed + 14 * dt);
      this._roll(dt);
      this._bound();
      if (!done) return;
      if (!p) return this._strikeOut(m);
      const c = this._inside(p, 0.85);
      m.c = { x: c.x, z: c.z };
      m.a = Math.atan2(h.z - m.c.z, h.x - m.c.x);
      m.dir = this._rnd() < 0.5 ? 1 : -1;
      this._stage(m, 'ring');
    }
    if (m.stage === 'ring') {
      h.speed = def.speed;
      // round the ring (its radius eased in from wherever it is)
      const w = def.speed / def.r;
      m.a += w * m.dir * dt;
      const rNow = Math.hypot(h.x - m.c.x, h.z - m.c.z), rr = rNow + (def.r - rNow) * Math.min(1, dt * 6);
      const nx = m.c.x + Math.cos(m.a) * rr, nz = m.c.z + Math.sin(m.a) * rr;
      const want = Math.atan2(nx - h.x, nz - h.z);
      // (drifting: its nose turned in toward the centre past the way it goes)
      h.yaw = want + m.dir * def.slip;
      h.x = nx;
      h.z = nz;
      h.bank = -m.dir * 0.12;
      this._bound();
      // the trail: fire on the floor behind its back wheels
      m.trail = (m.trail ?? 0) + h.speed * dt;
      const F = this.game.fx?.fire;
      if (F && m.trail > 0.45) {
        m.trail = 0;
        for (const wi of [3, 5]) {
          const wp = h.P.wheel[wi];
          if (!wp) continue;
          F.spawn({ x: wp.x, y: 0.15, z: wp.z, vx: 0, vy: 1.2, vz: 0, life: 0.9 + 0.4 * this._rnd(), size: 0.5, sizeEnd: 0.2, heat: 0.95, heatEnd: 0.2, kind: 'fire', drag: 2 });
        }
        this.game.world?.ignite?.(h.x, h.z, 0.9, 0.5);
      }
      // the cut's cue: FLASH before it will reach him (the ring's end + the run in at its cut speed)
      const tLeft = def.arc - m.st + (def.r - 1.7 - T.bodyR) / def.cut;
      if (!m.flashed[0] && tLeft <= FLASH + 0.06) {
        m.flashed[0] = true;
        m.flashAt = m.rt;
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, p ? { x: p.x, y: 0.8, z: p.z } : null);
      }
      if (m.st >= def.arc) {
        const q = p ?? m.c;
        h.yaw = Math.atan2(q.x - h.x, q.z - h.z);
        m.dx = Math.sin(h.yaw);
        m.dz = Math.cos(h.yaw);
        h.bank = 0;
        h.speed = def.cut;
        this._stage(m, 'cut');
      }
      return;
    }
    if (m.stage === 'cut') {
      const x0 = h.x, z0 = h.z;
      this._roll(dt);
      this._ramWorld(m, x0, z0, m.dx, m.dz, def.width);
      this._ramHit(m, def, m.dx, m.dz, def.cut, 1.7);
      const r = this._rel(h.x, h.z, m.dx, m.dz, (m._r2 ??= {}));
      if ((r && r.along < -def.past) || m.st > 1 || (m.struck[0] && m.rt - m.hitAt > def.after) || this._bound()) {
        m.spin = h.yaw;
        this._strikeOut(m);
      }
      return;
    }
    // the handbrake turn: it slides on, spinning round, as it rears up into the robot
    h.speed = Math.max(0, h.speed - def.brake * dt);
    const u = h.clip ? Math.min(1, h.clipT / h.clip.dur) : 1;
    h.x += m.dx * h.speed * dt;
    h.z += m.dz * h.speed * dt;
    h.yaw = (m.spin ?? h.yaw) + Math.PI * (1 - (1 - u) * (1 - u));
    this._bound();
    this._strikeOut(m);
  }

  // ---------------------------------------------------------------- the robot's arsenal
  // the arm cannon: the right arm up level, the fist slid back, a burst of rounds at the hero (white: block or
  // parry them; small, so a parry is a light one and a dodge through them is a plain dodge)
  _cannon(m, dt) {
    const def = m.def, h = this.h;
    if (m.stage === 'start') {
      h.doAct(ACTS.aim, m.rate);
      this._stage(m, 'raise');
    }
    this._face(dt, 3.2);
    if (m.stage === 'raise') {
      if (m.st >= def.raise) this._stage(m, 'fire');
      return;
    }
    const p = this._hero();
    if (p && m.shot < def.rounds && m.st >= m.shot * def.gap) {
      const mz = h.P.fist[1], a = this._rnd() * TAU, r = def.spread * this._rnd();
      const to = { x: p.x + Math.cos(a) * r, y: 1.1, z: p.z + Math.sin(a) * r };
      // (a hero who came in close gets slower rounds: every round's flight holds the cue's whole lead)
      const len = Math.hypot(to.x - mz.x, to.y - mz.y, to.z - mz.z), speed = Math.min(def.speed, len / (FLASH + 0.08));
      const travel = len / speed;
      const b = { tell: TELL.NORMAL, part: 'point' };
      this._tell(m.name, b, travel, to);
      this._v.set(to.x - mz.x, to.y - mz.y, to.z - mz.z).normalize();
      this.fx.muzzle(mz, this._v);
      this.fx.launch('bullet', mz, to, {
        speed,
        lead: FLASH,
        onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
        onLand: (x, y, z, harmless) => {
          this.fx.spark(x, y, z);
          const astra = this.game.fx?.astra?.pass('cannon');
          if (astra?.revision >= 7) astra.signatures?.cannonContact(x, y, z);
          if (!harmless && this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.NORMAL, damage: def.damage, knockback: def.knockback, light: true, perfect: false, bullet: true, last: false });
        },
      });
      h.cannonVisual?.fire(this.fx.flying[this.fx.flying.length - 1]);
      this.game.cameraRig?.addTrauma?.(0.04);
      m.shot++;
    }
    if (m.shot >= def.rounds && m.st >= def.rounds * def.gap + def.hold && !this.fx.flying.length) this._endMove();
  }

  // the missile rain: it braces and sends missiles up out of its stacks; they arc over and fall round the hero
  // (red: each one cued in its fall)
  _missiles(m, dt) {
    const def = m.def, h = this.h;
    if (m.stage === 'start') {
      h.doAct(ACTS.launch, m.rate);
      this._stage(m, 'raise');
    }
    this._face(dt, 1.5);
    if (m.stage === 'raise') {
      if (m.st >= def.raise) this._stage(m, 'fire');
      return;
    }
    const p = this._hero();
    if (p && m.shot < def.count && m.st >= m.shot * def.gap) {
      const s = h.P.cell[(m.shot * 5) % 8], a = this._rnd() * TAU, r = m.shot === 0 ? 0 : def.spread * Math.sqrt(this._rnd());
      const c = this._inside({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, 1.15);
      const b = { tell: TELL.RED, part: 'point' };
      this._tell(m.name, b, def.flight, { x: c.x, z: c.z });
      this.fx.launch('missile', s, { x: c.x, y: 0, z: c.z }, {
        T: def.flight,
        arc: def.arc,
        lead: FLASH,
        onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
        onLand: (x, y, z, harmless) => {
          this.fx.blast(x, z, 0.6);
          if (!harmless && this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback });
        },
      });
      // a puff of exhaust as each one leaves
      this.game.fx?.fire?.spawn?.({ x: s.x, y: s.y, z: s.z, vx: 0, vy: 2, vz: 0, life: 0.5, size: 0.3, sizeEnd: 0.9, heat: 0.7, heatEnd: 0, kind: 'smoke', drag: 2 });
      m.shot++;
    }
    if (m.shot >= def.count && m.st >= def.count * def.gap + def.hold && !this.fx.flying.length) this._endMove();
  }

  /** The rig's beats (the folds' landings and plants): dust and marks. */
  _beat(name) {
    const g = this.game, h = this.h;
    if (name === 'land' || name === 'plant' || name === 'touch') {
      g.world?.groundBlow?.(h.x, h.z, { kind: 'step', power: 0.7, r: 1.4, by: 'boss' });
      this.fx.puff(h.x, h.z, 1.6, 16);
      g.cameraRig?.addTrauma?.(0.15);
    }
  }

  /** A foot of the Tripo body's walk / run came down: a print, a puff, a thud (the shake only near the hero). */
  _tripoStep(x, z) {
    const g = this.game, F2 = TRIPO_FX;
    if (!(Number.isFinite(x) && Number.isFinite(z))) return;
    g.world?.groundBlow?.(x, z, { kind: 'step', power: F2.stepPower, r: F2.stepR, by: 'boss' });
    this.fx.puff(x, z, F2.stepR, F2.stepPuff);
    this.emit('dragon:step', { x, z, heavy: true });
    const p = this._hero();
    if (p && Math.hypot(p.x - x, p.z - z) < F2.shakeNear) g.cameraRig?.addTrauma?.(F2.stepShake);
  }

  /** The fold hands the body over (the Tripo body shown or hidden): a burst of sparks and steam over the seams. */
  _tripoSwap() {
    const h = this.h, P = h.P, F = this.game.fx?.fire;
    // (sparks down the whole body: the bulky block body and the slim Tripo one differ in width, so the change-over
    // is dressed as plates shifting, head to feet)
    for (const q of [P.chest, P.head, P.fist?.[0], P.fist?.[1], P.foot?.[0], P.foot?.[1]]) if (q) this.fx.spark(q.x, q.y, q.z);
    if (P.chest) for (let n = 0; n < TRIPO_FX.sparks; n++) this.fx.spark(h.x + (this._rnd() - 0.5) * 1.6, 0.4 + this._rnd() * (P.chest.y + 0.6), h.z + (this._rnd() - 0.5) * 1.6);
    this.fx.puff(h.x, h.z, TRIPO_FX.swapR, TRIPO_FX.swapPuff);
    if (F && P.chest) {
      for (let n = 0; n < TRIPO_FX.steam; n++) {
        const a = this._rnd() * Math.PI * 2, r = 0.4 + this._rnd() * 0.8;
        F.spawn({ x: P.chest.x + Math.cos(a) * r, y: P.chest.y - 0.6 + this._rnd() * 1.2, z: P.chest.z + Math.sin(a) * r, vx: Math.cos(a) * 1.5, vy: 1.2 + this._rnd(), vz: Math.sin(a) * 1.5, life: 0.6, size: 0.35, sizeEnd: 1.1, heat: 0.5, heatEnd: 0, kind: 'smoke', drag: 2.5 });
      }
    }
  }

  // ---------------------------------------------------------------- the hero's blows
  takeHit(o = {}) {
    if (!this.isTargetable()) return 0;
    let dmg = Math.max(0, fin(o.damage));
    if (!o.exact) {
      dmg *= T.partMult[o.part] ?? 1;
      if (this.open) dmg *= T.open.mult;
    }
    const post = o.posture !== undefined ? fin(o.posture) : (o.heavy ? T.posture.hit.heavy : T.posture.hit.light) * (this.open ? T.open.posture : 1);
    this.addPosture(post);
    return this._damage(dmg, o.part ?? 'body', !!o.crit);
  }

  _damage(dmg, part, crit) {
    // the phase gate: the damage stops at the next phase's line, and the next phase starts
    if (this.aiEnabled && this.phase < 3) {
      const gate = this.nextPhaseHp;
      if (this.hp - dmg <= gate) {
        dmg = Math.max(0, this.hp - gate);
        this.hp -= dmg;
        this.emit('dragon:hurt', { damage: dmg, part, hp: this.hp, crit });
        this.enterPhase(this.phase + 1);
        return dmg;
      }
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.emit('dragon:hurt', { damage: dmg, part, hp: this.hp, crit });
    if (this.hp <= 0) this._die();
    return dmg;
  }

  enterPhase(n) {
    this.phase = clamp(n, 1, 3);
    this.maxPosture = T.posture.max[this.phase - 1];
    this.posture = 0;
    this.emit(`dragon:phase${this.phase}`);
    this.emit('dragon:phase', { n: this.phase });
    this.game.cameraRig?.addTrauma?.(0.4);
    this._thinkT = Math.min(this._thinkT, 0.3);
    for (const k in this.cd) this.cd[k] = Math.min(this.cd[k], 1);
  }

  onParried(info = {}) {
    const tell = info.tell === TELL.BLUE ? 'blue' : 'normal';
    this.addPosture(POSTURE.parry[tell] * (info.bullet ? 0.3 : 1));
    this.emit('dragon:parried', { attack: info.attack, tell: info.tell, hit: info.hit ?? 0, last: info.last !== false });
    if (info.last !== false && this.move?.def.kind === 'melee' && !this.broken) {
      // knocked back on its heels: the move ends
      this.move = null;
      this.h.doAct(ACTS.recoil);
      this._recoilT = ACTS.recoil.dur;
      this._thinkT = 0.7;
    }
  }

  /** His own shot back in him (combat/shotcut), worth `reel` s of a man's reeling: a round only rattles his armour; a rocket or the shell rocks him, and
   *  what he was firing stops. */
  rocked(reel) {
    if (!(reel >= 1) || this.broken || this._recoilT > 0 || this.state === 'dying' || this.state === 'dead') return;
    if (this.h.mode !== 'robot' || this.h.alt > 0.1) return;
    this.move = null;
    this.h.doAct(ACTS.recoil);
    this._recoilT = ACTS.recoil.dur;
    this._thinkT = 0.7;
  }

  onExecute(o = {}) {
    if (!this.broken || !this.isTargetable()) return 0;
    const dmg = Math.max(fin(o.damage), T.execution.damage);
    this._brokenT = Math.min(this._brokenT, 0.6);
    this.posture = 0;
    return this._damage(dmg, 'body', true);
  }

  addPosture(v) {
    if (!(v > 0) || this.broken || this.state === 'dying' || this.state === 'dead') return;
    this.posture = Math.min(this.maxPosture, this.posture + v);
    this._postureT = T.posture.regenDelay;
    this.emit('dragon:posture', { posture: this.posture, max: this.maxPosture });
    if (this.posture >= this.maxPosture) {
      // it can only be broken standing as the robot: a vehicle holds on until it unfolds
      if (this.h.mode === 'robot' && !this.under) this._break();
      else this.posture = this.maxPosture - 1;
    }
  }

  _posture(dt) {
    if (this.broken) return;
    if (this._postureT > 0) this._postureT -= dt;
    else if (this.posture > 0) this.posture = Math.max(0, this.posture - T.posture.regenRate * dt);
  }

  _break() {
    this.broken = true;
    this.state = 'staggered';
    this.move = null;
    this.open = false;
    this._brokenT = T.posture.breakTime;
    this.h.walk = 0;
    this.h.doAct(ACTS.broken);
    this.game.cameraRig?.addTrauma?.(0.3);
    this.fx.puff(this.h.x, this.h.z, 1.6, 20);
    this.emit('dragon:postureBreak');
  }

  _endBreak() {
    this.broken = false;
    this.posture = 0;
    this.state = 'combat';
    this.h.doAct(null);
    this._thinkT = 0.5;
  }

  _die() {
    if (this.state === 'dying' || this.state === 'dead') return;
    this.state = 'dying';
    this.move = null;
    this.open = false;
    this.broken = false;
    this._deathT = 0;
    this._fell = false;
    this.fx.clear();
    this.emit('dragon:death');
  }

  _dying(dt) {
    const h = this.h;
    h.walk = 0;
    h.speed = 0;
    // a vehicle (or a missile out of sight) comes back down as the robot to fall
    if (h.mode !== 'robot') {
      if (!h.clip) h.unfold();
      h.alt += (0 - h.alt) * Math.min(1, dt * 3);
      return;
    }
    this.under = false;
    h.alt = 0;
    h.pitch = 0;
    h.bank = 0;
    if (!this._fell) {
      this._fell = true;
      h.doAct(ACTS.fall);
    }
    this._deathT += dt;
    if (this._deathT > 0.55 && !this._thud) {
      this._thud = true;
      this.game.world?.groundBlow?.(h.x, h.z, { kind: 'slam', power: 0.9, r: 2, by: 'boss' });
      this.fx.puff(h.x, h.z, 2.2, 28);
      this.game.cameraRig?.addTrauma?.(0.35);
    }
    if (this._deathT > 3) {
      this.state = 'dead';
      this.emit('dragon:dead');
    }
  }

  // ---------------------------------------------------------------- the Lab
  _makeDebug() {
    const self = this;
    return {
      abilities: () => Object.entries(T.moves).filter(([, d]) => !d.tripo || self.h.tripo).map(([name, d]) => ({ name, label: d.label, tell: d.kind === 'melee' ? d.hits[d.hits.length - 1].tell : d.kind === 'cannon' ? 'normal' : 'red', phase: 1 })),
      trigger(name) {
        if (self.state === 'sleeping' || self.state === 'waking') self.debug.startFight();
        if (self.move || self.broken || self.state === 'dying' || self.state === 'dead') return false;
        return self._start(name);
      },
      setAI(on) {
        self.aiEnabled = !!on;
      },
      get aiEnabled() {
        return self.aiEnabled;
      },
      wake: () => self.startIntro(),
      startFight() {
        if (self.state === 'sleeping' || self.state === 'waking') {
          self.state = 'combat';
          self.h.doAct(null);
          self.emit('dragon:introDone');
        }
      },
      phase2: () => self.enterPhase(2),
      phase3: () => self.enterPhase(3),
      stagger: () => self._break(),
      postureBreak: () => self._break(),
      kill: () => self._die(),
      reset: () => self.reset(),
      setHp(f) {
        self.hp = clamp(fin(f, 1), 0, 1) * self.maxHp;
      },
      hitboxes: () => self.hurtSpheres.map((s) => ({ x: s.x, y: s.y, z: s.z, r: s.r, kind: 'hurt' })),
    };
  }
}
