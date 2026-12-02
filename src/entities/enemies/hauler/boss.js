import * as THREE from 'three';
import { Hauler } from './hauler.js';
import { HaulerFx } from './fx.js';
import { TUNING, FLASH } from './tuning.js';
import { ACTS } from './moves.js';
import { TELL, RESULT, POSTURE, tellDefaults, isFlare } from '../../../combat/rules.js';
import { DuelFx } from '../duelist/fx.js';
import { CONFIG } from '../../../core/config.js';

// The Hauler as a boss (a PROTOTYPE fight, ADR-hauler-fight; `?boss=hauler` puts it in the level's boss slot).
// It offers the boss slot's surface (ARCHITECTURE.md → Levels and the boss slot: name, state, hp, phase,
// posture, hurtSpheres, bodyCircles, takeHit, onParried, onExecute, reset, update, debug) and drives the
// rig (hauler.js) with a small brain: it walks to the hero and picks a move.
//   The robot: its fists (a haymaker, a jab and a hammer, a stomp) and its arsenal (an arm cannon, a rain of
//   missiles out of its back). The forms: the truck's charge, the tank's barrels, the drill's undermining, the
//   truck's and the driller's batteries (their guns, then the missiles out of their housings),
//   the helicopter's rockets, the jet's strafing pass and dive. Every move is open in every phase; the later
//   phases are faster (TUNING.rate / foldRate), lean to the forms and chain one move into the next.
// Every blow declares its tell; the vehicles' are red (a dodge), and their long tell is the fold. The fold
// back into the robot is its opening (`open`): blows then are worth TUNING.open more.

const T = TUNING;
const TAU = Math.PI * 2;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const AIR = new Set(['jet', 'heli', 'toJet', 'toHeli', 'jetToRobot', 'heliToRobot']);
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
    const boost = d > T.boost.from;
    if (boost) want = T.boost.speed * Math.max(0.3, Math.cos(turn));
    else if (d > T.walk.near) want = T.walk.speed * Math.max(0, Math.cos(turn));
    else if (d < 2.0) want = -T.walk.back;
    this._v0 = (this._v0 ?? 0) + (want - (this._v0 ?? 0)) * Math.min(1, dt * (boost ? 6 : 8));
    // (skating on the thrusters the legs do not step: the rig crouches into it instead)
    h.skate += ((boost ? 1 : 0) - h.skate) * Math.min(1, dt * 8);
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
    let total = 0;
    const pick = [];
    for (const [name, def] of Object.entries(T.moves)) {
      if ((this.cd[name] ?? 0) > 0) continue;
      if (d < def.range[0] || d > def.range[1]) continue;
      if (name === this._lastMove) continue; // (never the same move twice running)
      const w = Array.isArray(def.weight) ? def.weight[this.phase - 1] : def.weight;
      if (!(w > 0)) continue;
      pick.push([name, w]);
      total += w;
    }
    if (!total) return null;
    let r = this._rnd() * total;
    for (const [name, w] of pick) if ((r -= w) <= 0) return name;
    return pick[pick.length - 1][0];
  }

  _start(name) {
    const def = T.moves[name];
    if (!def) return false;
    this.h.walk = 0;
    this.h.skate = 0;
    this._v0 = 0;
    this.h.clipRate = T.foldRate[this.phase - 1];
    this.cd[name] = def.cd;
    this._lastMove = name;
    // (its clock: move time runs `rate` x real time; the cue's lead stays real time)
    this.move = { name, def, t: 0, stage: 'start', st: 0, rate: T.rate[this.phase - 1], told: [], flashed: [], struck: [], shot: 0, last: -1 };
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
      case 'truck':
        return this._truck(m, dt);
      case 'tank':
        return this._tank(m, dt);
      case 'drill':
        return this._drill(m, dt);
      case 'battery':
        return this._battery(m, dt);
      case 'heli':
        return this._heli(m, dt);
      case 'jet':
        return this._jet(m, dt);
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
    if (part === 'point' && at) return out.set(at.x, at.y ?? 0.4, at.z);
    if (part === 'front') return out.copy(P.chest);
    return out.copy(P.chest);
  }

  /** The windup of a blow starts: 'combat:tell' (the HUD's mark, audio, the timing trainer). */
  _tell(attack, b, impactIn, at = null) {
    const p = this._part(b.part, this._v, at);
    this.emit('combat:tell', { source: 'dragon', attack, tell: b.tell, impactIn, x: p.x, z: p.z, flare: isFlare(b.tell, b.flare) });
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
    }
    this.emit('dragon:attack', { name: m.name, weapon: 'fist', weight: b.tell === 'normal' ? 'light' : 'heavy', shape: b.part === 'ring' ? 'kick' : 'cut', tell: b.tell, impactIn: 0, x: h.x, z: h.z });
    if (!reach) return;
    this.hitPlayer({ attack: m.name, tell: b.tell, flare: b.flare, damage: b.damage, knockback: b.knockback, knockdown: b.knockdown, last, hit: i, melee: true, point: p });
  }

  // ---------------------------------------------------------------- the vehicles
  /** Fold into a form and face the hero while it does; true once it is that form. */
  _foldInto(m, clip, form, dt, turn = 1.2) {
    const h = this.h;
    if (m.stage === 'start') {
      h.play(clip);
      this._stage(m, 'fold');
    }
    if (h.mode !== form) {
      if (!AIR.has(clip)) this._face(dt, turn);
      return false;
    }
    return true;
  }

  /** Fold back into the robot: the opening (blows are worth more); the move ends when it stands. */
  _unfold(m, dt) {
    const h = this.h;
    if (m.stage !== 'unfold') {
      h.unfold();
      this._stage(m, 'unfold');
      this.open = true;
    }
    if (h.mode === 'robot') {
      h.alt = 0;
      this._endMove();
    }
  }

  // the truck: it folds, revs and drives straight through where the hero stands, then brakes and unfolds
  _truck(m, dt) {
    const def = m.def, h = this.h, g = this.game;
    if (m.stage === 'start' || m.stage === 'fold') {
      if (m.stage === 'start') this._tell(m.name, { tell: TELL.RED, part: 'front' }, 2.05 / h.clipRate + def.rev / m.rate + this._dist() / def.speed);
      if (!this._foldInto(m, 'toTruck', 'truck', dt)) return;
      this._stage(m, 'rev');
    }
    if (m.stage === 'rev') {
      this._face(dt, 3.5);
      if (m.st > def.rev) {
        this._stage(m, 'run');
        m.run = 0;
        m.src = g.world?.destructibles?.swing?.() ?? -1;
      }
      return;
    }
    if (m.stage === 'run') {
      h.speed = Math.min(def.speed, h.speed + 30 * dt);
      const dx = Math.sin(h.yaw), dz = Math.cos(h.yaw), step = h.speed * dt;
      const x0 = h.x, z0 = h.z;
      h.x += dx * step;
      h.z += dz * step;
      m.run += step;
      // it ploughs through what stands in its way
      const W = g.world?.destructibles;
      if (W?.sweep) W.sweep(x0, z0, h.x, h.z, def.width, 1.4, (m._o ??= { kind: 'blunt', by: 'boss', dx, dz, src: m.src }));
      const p = this._hero();
      if (p) {
        const rx = p.x - h.x, rz = p.z - h.z, along = rx * dx + rz * dz, across = Math.abs(-rx * dz + rz * dx);
        const front = along - 1.6;
        // (time to contact at its top speed: it is still speeding up, so the cue comes early, never late)
        if (!m.flashed[0] && front > 0 && front / def.speed <= FLASH + 0.05 && across < def.width + 0.6) {
          m.flashed[0] = true;
          this._flash(m.name, { tell: TELL.RED, part: 'front' });
        }
        if (!m.struck[0] && along > -1.4 && along < 2.4 && across < def.width) {
          m.struck[0] = true;
          if (!m.flashed[0]) {
            m.flashed[0] = true;
            this._flash(m.name, { tell: TELL.RED, part: 'front' });
          }
          this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true, melee: true });
        }
      }
      if (m.run >= def.run || this._bound()) this._stage(m, 'brake');
      return;
    }
    if (m.stage === 'brake' || m.stage === 'unfold') {
      h.speed = Math.max(0, h.speed - 30 * dt);
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      this._bound();
      this._unfold(m, dt);
    }
  }

  // the tank: it folds, swings the turret onto the hero and fires both barrels at where he stands
  _tank(m, dt) {
    const def = m.def, h = this.h;
    if (m.stage === 'start' || m.stage === 'fold') {
      if (!this._foldInto(m, 'toTank', 'tank', dt)) return;
      this._stage(m, 'aim');
    }
    if (m.stage === 'aim') {
      const p = this._hero();
      if (p) {
        const want = wrap(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw);
        h.turret += clamp(want - h.turret, -1.6 * dt, 1.6 * dt);
      }
      // (the shell's flight from the muzzle it will fire from, with a frame's margin)
      const i = m.shot, mz0 = h.P.stack[i % 2];
      const travel = (p ? Math.hypot(p.x - mz0.x, mz0.y, p.z - mz0.z) : this._dist()) / def.shellSpeed - 0.04;
      if (!m.told[i]) {
        m.told[i] = true;
        this._tell(m.name, { tell: TELL.RED, part: 'front' }, Math.max(0.4, (def.aim - m.st) / m.rate) + travel);
      }
      // (a shell lands sooner than the cue's lead: the cue flashes at the muzzle before it fires)
      if (!m.flashed[i] && m.st >= def.aim - Math.max(0, FLASH - travel) * m.rate) {
        m.flashed[i] = true;
        const mz = h.P.stack[i % 2];
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, { x: mz.x, y: mz.y, z: mz.z });
        m.cueAt = m.rt;
      }
      // (it fires once the aim is done AND its cue has led the shell's landing by the full lead)
      if (m.st >= def.aim && p && m.flashed[i] && m.rt - m.cueAt >= FLASH - travel) {
        const s = i % 2, mz = h.P.stack[s], a = h.P.aim[s];
        h.fire(s);
        this.fx.muzzle(mz, a);
        this.game.cameraRig?.addTrauma?.(0.2);
        const tx = p.x, tz = p.z;
        this.fx.launch('shell', mz, { x: tx, y: 0, z: tz }, {
          speed: def.shellSpeed,
          onLand: (x, y, z) => {
            this.fx.blast(x, z, 1.05);
            if (this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true });
          },
        });
        m.shot++;
        m.st = def.aim - def.gap;
        if (m.shot >= def.shots) this._stage(m, 'hold');
      }
      return;
    }
    if (m.stage === 'hold') {
      h.turret += clamp(-h.turret, -1.2 * dt, 1.2 * dt);
      if (m.st > 0.7 && !this.fx.flying.length) this._stage(m, 'go');
      return;
    }
    this._unfold(m, dt);
  }

  // the drill: it folds, dives into the floor, tunnels to the hero and bursts up under where he stands
  _drill(m, dt) {
    const def = m.def, h = this.h, g = this.game;
    if (m.stage === 'start' || m.stage === 'fold') {
      if (!this._foldInto(m, 'toDrill', 'drill', dt)) return;
      this._stage(m, 'dive');
      m.entered = false;
    }
    if (m.stage === 'dive') {
      h.speed = Math.min(10, h.speed + 18 * dt);
      h.pitch += (-0.55 - h.pitch) * Math.min(1, dt * 5);
      h.alt += Math.sin(h.pitch) * h.speed * dt;
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      this._bound();
      const t = h.P.drill;
      if (!m.entered && h.alt < -0.1) {
        m.entered = true;
        g.world?.groundBlow?.(t.x, t.z, { kind: 'blast', power: 0.8, r: 1.4, by: 'boss' });
        g.cameraRig?.addTrauma?.(0.2);
        this.fx.puff(t.x, t.z, 1.4, 20);
        this.fx.debris(t.x, t.z, 14);
      }
      if (m.entered) this.fx.spit(t.x, t.z, dt, 2);
      if (h.alt <= -1.5) this.under = true;
      if (h.alt <= -3.2) {
        this._stage(m, 'under');
        m.trail = 0;
      }
      return;
    }
    if (m.stage === 'under') {
      const p = this._hero();
      h.pitch += -h.pitch * Math.min(1, dt * 4);
      h.alt = Math.max(-3.4, h.alt + Math.sin(h.pitch) * h.speed * dt);
      if (p) {
        const dl = Math.hypot(p.x - h.x, p.z - h.z);
        h.speed = Math.min(def.under, h.speed + 5 * dt, 1.5 + dl * 1.5);
        const want = Math.atan2(p.x - h.x, p.z - h.z);
        h.yaw += clamp(wrap(want - h.yaw), -2.6 * dt, 2.6 * dt);
        h.x += Math.sin(h.yaw) * h.speed * dt;
        h.z += Math.cos(h.yaw) * h.speed * dt;
        this._bound();
        m.trail += h.speed * dt;
        if (m.trail > 0.7) {
          m.trail = 0;
          g.world?.groundBlow?.(h.x, h.z, { kind: 'dash', power: 0.6, r: 1.0, dx: Math.sin(h.yaw), dz: Math.cos(h.yaw), len: 0.8, by: 'boss' });
          this.fx.debris(h.x, h.z, 3);
        }
        this.fx.spit(h.x, h.z, dt, 2.2);
        g.cameraRig?.addTrauma?.(dt * 0.25);
        // (it comes up under him, or under where he is once it has dug long enough)
        if (dl < 0.9 || m.st > 1.8 * m.rate) {
          this._stage(m, 'tremor');
          // (it comes up inside its circle, under the hero or as near him as it may)
          const c = this._inside(p);
          m.spot = { x: c.x, z: c.z, y: 0.3 };
          h.speed = 0;
          this._tell(m.name, { tell: TELL.RED, part: 'point' }, def.tremor / m.rate, m.spot);
        }
      }
      return;
    }
    if (m.stage === 'tremor') {
      // it sits under the spot, the floor heaving; it comes up exactly there
      const s = m.spot;
      h.x += (s.x - h.x) * Math.min(1, dt * 6);
      h.z += (s.z - h.z) * Math.min(1, dt * 6);
      this.fx.spit(s.x, s.z, dt, 5 + 6 * (m.st / def.tremor));
      g.cameraRig?.addTrauma?.(dt * 0.5);
      if (!m.flashed[0] && m.st >= def.tremor - FLASH * m.rate) {
        m.flashed[0] = true;
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, s);
      }
      if (m.st >= def.tremor) {
        // it breaks the floor the moment the tremor ends (the cue's lead is to this moment)
        this._stage(m, 'erupt');
        h.alt = Math.max(h.alt, -1.3);
        m.vy = 9.5;
        m.out = false;
      }
      return;
    }
    if (m.stage === 'erupt') {
      m.vy -= 22 * dt;
      h.alt += m.vy * dt;
      h.speed = 1.5;
      h.pitch += ((m.vy > 0 ? 0.95 : -0.1) - h.pitch) * Math.min(1, dt * (m.vy > 0 ? 9 : 5));
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      if (!m.out && h.alt > -1.2) {
        m.out = true;
        this.under = false;
        const s = m.spot;
        this.fx.blast(s.x, s.z, 1.15, false);
        if (this._reaches(s.x, s.z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true });
      }
      if (m.out && m.vy < 0 && h.alt <= 0) {
        h.alt = 0;
        h.pitch = 0;
        h.speed = 0;
        g.world?.groundBlow?.(h.x, h.z, { kind: 'slam', power: 0.8, r: 1.6, by: 'boss' });
        g.cameraRig?.addTrauma?.(0.3);
        this.fx.puff(h.x, h.z, 1.8, 18);
        this._stage(m, 'go');
      }
      return;
    }
    this._unfold(m, dt);
  }

  // the battery (the truck's and the driller's arsenal): it folds, faces the hero and creeps in while its twin
  // guns walk rounds onto him (each cued in flight), stops, opens its housings' lids and sends a volley up out of
  // them to fall round him (red, cued in the fall), shuts them and folds back into the robot (the opening)
  _battery(m, dt) {
    const def = m.def, h = this.h, g = this.game;
    if (m.stage === 'start' || m.stage === 'fold') {
      if (!this._foldInto(m, def.clip, def.form, dt)) return;
      this._stage(m, 'guns');
    }
    const p = this._hero();
    if (m.stage === 'guns' || m.stage === 'open' || m.stage === 'volley') {
      this._face(dt, def.turn);
      // (it creeps in on its wheels or tracks while it is further than `near`)
      const want = m.stage === 'guns' && this._dist() > def.near ? def.crawl : 0;
      h.speed += clamp(want - h.speed, -14 * dt, 10 * dt);
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      this._bound();
    }
    if (m.stage === 'guns') {
      if (p && m.shot < def.rounds && m.st >= def.aim + m.shot * def.gap) {
        const s = m.shot % 2, mz = h.P.gun[s], a = this._rnd() * TAU, r = def.spread * this._rnd();
        const to = { x: p.x + Math.cos(a) * r, y: 1.1, z: p.z + Math.sin(a) * r };
        // (every round's flight holds the cue's whole lead: a close hero gets slower rounds)
        const len = Math.hypot(to.x - mz.x, to.y - mz.y, to.z - mz.z), speed = Math.min(def.speed, len / (FLASH + 0.08));
        const b = { tell: TELL.NORMAL, part: 'point' };
        this._tell(m.name, b, len / speed, to);
        this.fx.muzzle(mz, h.P.gunAim[s]);
        this.fx.launch('bullet', mz, to, {
          speed,
          lead: FLASH,
          onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
          onLand: (x, y, z) => {
            this.fx.spark(x, y, z);
            if (this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.NORMAL, damage: def.damage, knockback: def.knockback, light: true, perfect: false, bullet: true, last: false });
          },
        });
        g.cameraRig?.addTrauma?.(0.03);
        m.shot++;
      }
      if (m.shot >= def.rounds && m.st >= def.aim + def.rounds * def.gap) {
        this._stage(m, 'open');
        h.lidWant = 1;
        m.shot = 0;
      }
      return;
    }
    if (m.stage === 'open') {
      if (m.st >= def.open) this._stage(m, 'volley');
      return;
    }
    if (m.stage === 'volley') {
      if (p && m.shot < def.count && m.st >= m.shot * def.mgap) {
        const s = h.P.cell[(m.shot * 5) % 8], a = this._rnd() * TAU, r = m.shot === 0 ? 0 : def.mspread * Math.sqrt(this._rnd());
        const c = this._inside({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, 1.15);
        const b = { tell: TELL.RED, part: 'point' };
        this._tell(m.name, b, def.flight, { x: c.x, z: c.z });
        this.fx.launch('missile', s, { x: c.x, y: 0, z: c.z }, {
          T: def.flight,
          arc: def.arc,
          lead: FLASH,
          onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
          onLand: (x, y, z) => {
            this.fx.blast(x, z, 0.6);
            if (this._reaches(x, z, def.mradius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.mdamage, knockback: def.mknockback });
          },
        });
        g.fx?.fire?.spawn?.({ x: s.x, y: s.y, z: s.z, vx: 0, vy: 2.5, vz: 0, life: 0.5, size: 0.3, sizeEnd: 0.9, heat: 0.7, heatEnd: 0, kind: 'smoke', drag: 2 });
        m.shot++;
      }
      if (m.shot >= def.count && m.st >= def.count * def.mgap + def.hold) {
        h.lidWant = 0;
        this._stage(m, 'close');
      }
      return;
    }
    if (m.stage === 'close') {
      // (the lids shut before the fold stows the housings; it waits for its rounds to land)
      if (m.st < 0.25 || this.fx.flying.length) return;
      this._stage(m, 'go');
    }
    this._unfold(m, dt);
  }

  // the helicopter: it jumps into it, flies off to a stand-off, fires a salvo at the hero and lands
  _heli(m, dt) {
    const def = m.def, h = this.h;
    if (m.stage === 'start' || m.stage === 'fold') {
      if (!this._foldInto(m, 'toHeli', 'heli', dt)) return;
      this._stage(m, 'fly');
      m.vx = 0;
      m.vz = 0;
    }
    const p = this._hero();
    if (m.stage === 'fly' || m.stage === 'fire') {
      // a stand-off on the line from the hero to it, `stand` m out, inside its circle
      if (p) {
        let ax = h.x - p.x, az = h.z - p.z;
        const l = Math.hypot(ax, az) || 1;
        ax /= l;
        az /= l;
        let sx = p.x + ax * def.stand, sz = p.z + az * def.stand;
        const R = fin(CONFIG.world.dragonBound, 12), r = Math.hypot(sx, sz);
        if (r > R) (sx *= R / r), (sz *= R / r);
        this._hover(m, sx, sz, def.alt, m.stage === 'fire' ? 1.5 : 5, dt);
        this._face(dt, 1.6);
      }
      if (m.stage === 'fly' && m.st > def.fly) this._stage(m, 'fire');
      if (m.stage === 'fire') {
        if (p && m.shot < def.rockets && m.st >= m.shot * def.gap) {
          const s = m.shot % 2, pod = h.P.pod[s];
          const spread = m.shot === 0 ? 0 : 1.1;
          const a = this._rnd() * TAU, tx = p.x + Math.cos(a) * spread * this._rnd(), tz = p.z + Math.sin(a) * spread * this._rnd();
          const b = { tell: TELL.RED, part: 'point' };
          const travel = Math.hypot(tx - pod.x, pod.y, tz - pod.z) / def.speed;
          this._tell(m.name, b, travel, { x: tx, z: tz });
          this.fx.launch('rocket', pod, { x: tx, y: 0, z: tz }, {
            speed: def.speed,
            lead: FLASH,
            onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
            onLand: (x, y, z) => {
              this.fx.blast(x, z, 0.65);
              if (this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback });
            },
          });
          this.game.cameraRig?.addTrauma?.(0.05);
          m.shot++;
        }
        if (m.shot >= def.rockets && m.st > def.rockets * def.gap + 0.8 && !this.fx.flying.length) this._stage(m, 'down');
      }
      return;
    }
    if (m.stage === 'down') {
      this._hover(m, h.x, h.z, 1.2, 1, dt);
      if (h.alt < 3.0) {
        h.pitch = 0;
        h.bank = 0;
        this._stage(m, 'go');
      }
      return;
    }
    this._unfold(m, dt);
  }

  /** Fly toward (x, z) at a height, eased; nose into the way it goes, bank into a drift. */
  _hover(m, x, z, alt, vmax, dt) {
    const h = this.h, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
    const sp = Math.min(vmax, d * 1.2), k = Math.min(1, dt * 2);
    m.vx += ((d > 1e-4 ? (dx / d) * sp : 0) - m.vx) * k;
    m.vz += ((d > 1e-4 ? (dz / d) * sp : 0) - m.vz) * k;
    h.x += m.vx * dt;
    h.z += m.vz * dt;
    h.alt += (alt - h.alt) * Math.min(1, dt * 1.5);
    const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw);
    const fwd = m.vx * sy + m.vz * cy, side = -m.vx * cy + m.vz * sy;
    h.pitch += (clamp(-0.06 * fwd, -0.3, 0.3) - h.pitch) * Math.min(1, dt * 3);
    h.bank += (clamp(0.06 * side, -0.3, 0.3) - h.bank) * Math.min(1, dt * 3);
  }

  // the jet: it leaps into it, makes a strafing pass through the hero (its guns walked along the floor), turns
  // back high, then dives and lands on where he stood
  _jet(m, dt) {
    const def = m.def, h = this.h, P = def.pass;
    if (m.stage === 'start' || m.stage === 'fold') {
      if (m.stage === 'start') {
        h.play('toJet');
        this._stage(m, 'fold');
        this.game.world?.groundBlow?.(h.x, h.z, { kind: 'blast', power: 0.9, r: 1.8, by: 'boss' });
        this.fx.puff(h.x, h.z, 1.8, 22);
      }
      // it springs forward off the floor, already turned to the hero
      this._face(dt, 2.5);
      const u = h.clipT;
      h.speed = u < 0.3 ? 0 : Math.min(P.speed, (u - 0.3) * 12);
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      if (h.mode !== 'jet') return;
      // (it flies on out past the hero, turns, and makes its pass from `from` m out)
      this._stage(m, 'away');
    }
    const p = this._hero();
    if (m.stage === 'away') {
      h.speed = P.speed;
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      h.alt += (P.alt + 1 - h.alt) * Math.min(1, dt * 2);
      const d = p ? Math.hypot(p.x - h.x, p.z - h.z) : 99;
      const behind = p ? (p.x - h.x) * Math.sin(h.yaw) + (p.z - h.z) * Math.cos(h.yaw) < 0 : true;
      if ((behind && d >= P.from) || m.st > 1.4 || Math.hypot(h.x, h.z) > fin(CONFIG.world.dragonBound, 12) + 6) {
        this._stage(m, 'turn');
        m.turnFrom = h.yaw;
        m.after = 'pass';
      }
      return;
    }
    if (m.stage === 'pass') {
      h.speed = P.speed;
      h.x += m.dx * h.speed * dt;
      h.z += m.dz * h.speed * dt;
      h.alt += (P.alt - h.alt) * Math.min(1, dt * 2);
      h.pitch += (-0.08 - h.pitch) * Math.min(1, dt * 3);
      const along = p ? (p.x - h.x) * m.dx + (p.z - h.z) * m.dz : -99;
      // the guns: a round every `every` s at the floor `ahead` m in front, while the hero is in front of it
      m.fireT -= dt;
      if (p && along > 1 && along < P.from + P.ahead && m.fireT <= 0) {
        m.fireT = P.every;
        const nose = h.P.chest, side = (this._rnd() - 0.5) * 1.2;
        const tx = h.x + m.dx * P.ahead - m.dz * side, tz = h.z + m.dz * P.ahead + m.dx * side;
        const travel = Math.hypot(tx - nose.x, nose.y, tz - nose.z) / P.round;
        const b = { tell: TELL.RED, part: 'point' };
        this._tell(m.name, b, travel, { x: tx, z: tz });
        this.fx.launch('bullet', nose, { x: tx, y: 0, z: tz }, {
          speed: P.round,
          lead: FLASH,
          onCue: (x, y, z) => this._flash(m.name, b, { x, y, z }),
          onLand: (x, y, z) => {
            this.fx.spark(x, 0.1, z);
            this.game.world?.groundBlow?.(x, z, { kind: 'thrust', power: 0.4, r: 0.5, by: 'boss' });
            if (this._reaches(x, z, P.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: P.damage, knockback: 1 });
          },
        });
      }
      if (along < -P.past || m.st > 6) {
        this._stage(m, 'turn');
        m.turnFrom = h.yaw;
        m.after = 'dive';
      }
      return;
    }
    if (m.stage === 'turn') {
      // a hard banked turn back, climbing
      const u = Math.min(1, m.st / def.turn);
      h.yaw = m.turnFrom + Math.PI * u;
      h.speed = 12;
      h.x += Math.sin(h.yaw) * h.speed * dt;
      h.z += Math.cos(h.yaw) * h.speed * dt;
      h.alt += (6.5 - h.alt) * Math.min(1, dt * 2);
      h.bank += (-0.8 * Math.sin(Math.PI * u) - h.bank) * Math.min(1, dt * 6);
      h.pitch += (0.12 - h.pitch) * Math.min(1, dt * 3);
      if (u >= 1 && m.after === 'pass') {
        // the pass runs through where the hero is: lined up on him
        const q = p ?? h, a = Math.atan2(q.x - h.x, q.z - h.z);
        m.dx = Math.sin(a);
        m.dz = Math.cos(a);
        h.yaw = a;
        h.bank = 0;
        m.fireT = 0;
        this._stage(m, 'pass');
        return;
      }
      if (u >= 1) {
        const c = this._inside(p ?? h, 1);
        m.to = { x: c.x, z: c.z, y: 0.3 };
        m.from = { x: h.x, z: h.z };
        h.yaw = Math.atan2(m.to.x - h.x, m.to.z - h.z);
        h.bank = 0;
        h.pitch = 0;
        h.play('jetToRobot');
        this._stage(m, 'dive');
        this._tell(m.name, { tell: TELL.RED, part: 'point' }, 1.1 / h.clipRate, m.to);
      }
      return;
    }
    if (m.stage === 'dive') {
      // down onto the spot by the slam (jetToRobot's beat at 1.1 s of its own clock)
      const ct = h.clip ? h.clipT : 99;
      const u = Math.min(1, ct / 1.1), e = 1 - (1 - u) * (1 - u);
      h.x = m.from.x + (m.to.x - m.from.x) * e;
      h.z = m.from.z + (m.to.z - m.from.z) * e;
      if (!m.flashed[0] && (1.1 - ct) / h.clipRate <= FLASH) {
        m.flashed[0] = true;
        this._flash(m.name, { tell: TELL.RED, part: 'point' }, m.to);
      }
      if (!m.struck[0] && ct >= 1.1) {
        m.struck[0] = true;
        this.open = true;
        const g = this.game;
        g.world?.impact?.(h.x, h.z, def.radius, 1.4, { mark: 'slam', by: 'boss' });
        g.cameraRig?.addTrauma?.(0.55);
        this.fx.puff(h.x, h.z, 3, 36);
        this.fx.debris(h.x, h.z, 18);
        if (this._reaches(h.x, h.z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback, knockdown: true });
      }
      if (h.mode === 'robot') {
        h.alt = 0;
        this._endMove();
      }
    }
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
        onLand: (x, y, z) => {
          this.fx.spark(x, y, z);
          if (this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.NORMAL, damage: def.damage, knockback: def.knockback, light: true, perfect: false, bullet: true, last: false });
        },
      });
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
        onLand: (x, y, z) => {
          this.fx.blast(x, z, 0.6);
          if (this._reaches(x, z, def.radius)) this.hitPlayer({ attack: m.name, tell: TELL.RED, damage: def.damage, knockback: def.knockback });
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
    // a vehicle (or a body under the floor) comes back up as the robot to fall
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
      abilities: () => Object.entries(T.moves).map(([name, d]) => ({ name, label: d.label, tell: d.kind === 'melee' ? d.hits[d.hits.length - 1].tell : d.kind === 'cannon' ? 'normal' : 'red', phase: 1 })),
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
