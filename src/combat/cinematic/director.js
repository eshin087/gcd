import { Pen, v3, ok, max, min, sat, atan2, validNumber } from './pen.js';
import { reception, measure } from './reactions.js';
import { Grit } from './grit.js';
import { isTide, foam } from './tides.js';
import { exposed, optic } from './sunstrike.js';
import { Lift } from './lift.js';
import { Course } from './course.js';
import { Signals } from './signals.js';
import { HeroPose, impact, cutKey, drawn, artKey } from './steel.js';
import { scores, phase, player, environment, contact, travel } from './registry.js';

const no = () => false;
const state = () => ({ frames: 0, heat: 0, glyphs: 0, triggers: 0, high: 0 });
import { bindStyles } from './binding.js';
import { makeBrush, paintCue } from './brush.js';
export function createDirector(game, reduced = false) {
  return bindStyles(new Director(game, reduced));
}

export class Director {
  constructor(game, reduced) {
    this.game = game;
    this.id = game.level.id;
    if (
      this.id === 'cinderwood' ||
      this.id === 'fox' ||
      this.id === 'veil' ||
      this.id === 'foundry' ||
      this.id === 'ring' ||
      this.id === 'city' ||
      this.id === 'starless'
    ) {
      const mat = game.fx.fire.printMat;
      if (this.id === 'fox') mat.defines.FX_HERO_PEARL = 1;
      if (this.id === 'veil') mat.defines.FX_HERO_NULL = 1;
      if (this.id === 'ring' || this.id === 'starless') mat.defines.FX_HERO_SKY = 1;
      if (this.id === 'ring') {
        this.split = [v3(), v3()];
      }
      mat.defines.FX_HERO_FLAME = 1;
      mat.uniforms.uFlameClearance = game.pipeline.asciiMat.uniforms.uHeroHalo;
      this.clearHero = mat.uniforms.uClearHero = { value: 0 };
    }
    this.haul = this.id === 'city' ? new Lift() : null;
    this.reduced = reduced;
    this.worldFxDt = this.clock = 0;
    this.revision = 11;
    this.singleExposure = true;
    this.refined = true;
    this.score = scores[this.id] ?? {};
    this.pen = new Pen(game);
    this.grit = new Grit(this);
    this.course = new Course();
    this.pen.hero = new HeroPose();
    this.pointMark = { p: v3(), at: -100, name: null, x: 0, z: 1, side: 1 };
    this.edgeTip = v3();
    this.entry = { point: v3(), at: -100 };
    this.sig = new Signals(this);
    const sig = this.sig;
    this.stats = { events: {}, peak: 0, spawned: 0, dropped: 0 };
    this.extra = {
      heat: 0,
      letters: 0,
      peak: 0,
      shed: 0,
      hits: state(),
      actor: state(),
      responses: state(),
      world: state(),
      flight: state(),
      phase: state(),
    };
    this.signatures = {
      stats: (this.extra.signatures = state()),
      fired: null,
      muzzle: (p, aim) => {
        if (!ok(p) || !ok(aim)) return;
        const q = sig.bolts.add(this.clock, 'muzzle', p.x, p.y, p.z, 0.34);
        q.to.copy(aim);
      },
      cannonContact: (x, y, z) => sig.bolts.add(this.clock, 'cannon', x, y, z, 0.36),
      spellOrigin: (name, p, b) => {
        if (!ok(p)) return;
        const q = sig.bolts.add(this.clock, name, p.x, p.y, p.z, 0.62);
        if (ok(b)) q.to.copy(b);
        this.signatures.fired = name;
      },
    };
    this.urn = { p: v3(), dir: v3(), at: -100 };
    this.arena = {
      current: true,
      keepImpactCue: true,
      shatterUrn: (x, z) => {
        const q = this.urn;
        q.p.set(x, 0.117, z);
        q.dir.copy(q.p).sub(game.dragon.position);
        q.at = this.clock;
        return true;
      },
      arc: (p, b) => {
        const q = sig.bolts.add(this.clock, 'crownFall', p.x, p.y, p.z, 0.44);
        q.to.set(b.x, min(b.h, 4) * 0.8, b.z);
        q.source = b;
      },
      gale: (x, z, yaw) => {
        sig.echos.add(this.clock, 'ashWind', x, 0.11, z, 2.5).yaw = yaw;
      },
    };
    this.mode = '';
    this.pen.app = this;
    this.ink = makeBrush(this);
    this.pen.sig = sig;
    this.pen.c = this.course;
    this.reset();
    this.defeated = false;
    game.events.on('player:died', () => {
      this.defeated = true;
    });
    game.events.on('game:retry', () => {
      this.reset();
      if (!this.defeated) return;
      this.defeated = false;
      const p = game.player.position;
      this.sig.status.add(this.clock, 'retry', p.x, p.y, p.z, 1.823).yaw = game.player.yaw;
    });
    game.events.on('combat:flash', e => {
      this.quiet = 0.14;
    });
    game.events.on('player:hitDragon', e => {
      if (!e || e.shards) return;
      const p = game.player;
      const end =
        e.kind === 'execute' ||
        (e.kind === 'plunge' && e.crit) ||
        (e.heavy && (e.kind === 'flurry' || e.combo === 5)) ||
        (p.atk?.rip?.db && p.db.i + 1 === p.db.n);
      if (this.id === 'grove' && e.kind === 'execute') this.pen.throughReeds = this.clock;
      if (e.guarded && sig.contacts.latest().name === 'clash' && sig.contacts.latest().at === this.clock) return;
      if (e.guarded) impact(this, e, this.mark('bounce', e.point), p);
      else if (e.damage > 0) impact(this, e, this.mark(end ? 'finish' : 'hit', e.point), p);
    });
    game.events.on('player:slam', e => {
      this.floor(e.x, e.z, { kind: 'slam', by: 'player', hot: true }, 1, 2);
      const p = game.player,
        m = cutKey(p);
      const q = sig.contacts.add(this.clock, 'landing', e.x, 0.075, e.z, m === 'gcd-heavy4' ? 1.035 : 0.629);
      q.key = m;
      q.yaw = p.yaw;
      q.n = 0;
      q.move = null;
      q.art = null;
      drawn(p, q.to);
      q.to.y = 0.104;
      if (!ok(q.to) || q.to.distanceToSquared(q.p) > 1.52) q.to.copy(q.p);
      q.small = m === 'gcd-l5v1';
      q.bare = false;
      q.tag = p.atk?.def?.name;
    });
    this._take = game.level.id;
  }
  reset() {
    this.ink.scarAt = this.ink.hopAt = -10;
    this.ink.cutAt = undefined;
    this.clock = this.pen.emitAt = this.quiet = 0;
    this.pen.throughReeds = -1e5;
    this.nightTime = -1;
    if (this.clearHero) this.clearHero.value = 0;
    this.entry.at = this.urn.at = -100;
    this.grit.reset();
    if (this.haul) this.haul.reset();
    this.course.clear();
    this.sig.reset();
    this.signatures.fired = null;
    this.arena.chainStart = undefined;
    this.pen.layer.reset();
    this.pen.hero?.reset?.();
    this.pen.scenery?.reset?.();
    this.pen.continuity?.reset?.();
  }
  guardSplit(p) {
    if (!ok(p)) return;
    const q = this.sig.balance.add(this.clock, 'crush', p.x, p.y, p.z, 0.52);
    q.yaw = this.game.player.yaw;
  }
  recoil(x, y, z, nx, nz, big, guard) {
    if (!validNumber(x + y + z + nx + nz)) return;
    const r = this.sig.spot;
    r.p.set(x, y, z);
    r.at = this.clock;
    r.yaw = atan2(nx, nz);
    r.big = big;
    r.guard = guard;
  }
  scoredArt() {
    const flow = this.game.player?.flurry;
    return !!flow?.on && this.allows(artKey(flow));
  }
  worldInk() {
    return true;
  }
  allows(name) {
    return true;
  }
  // Only a witnessed contact (or the end of a deliberate feint) can
  // finish a signature. If the actor was interrupted before that beat,
  // its stored pin can still belong to an older attack. Travelling
  // shots, active hazards and resolved contacts have separate lifetimes.
  canFinish(c) {
    return !!(c.name && !c.aborted && (c.act || (c.exit < 0.82 && (c.hasPin || c.feint))));
  }
  starHit(f) {
    if (!this.allows(f.attack)) return;
    const q = this.sig.shards.add(this.clock, f.attack, f.x, 0.085, f.z, 0.69);
    q.a = f.r;
    q.tag = f.style;
  }
  inkCut(mode, x, y, z, bx, by, bz) {
    const name = mode === 'late' ? 'lateRain' : this.game.dragon?.brain?.act?.name;
    if (!name || !validNumber(x + y + z + bx + by + bz)) return;
    const q = this.sig.shards.add(this.clock, name, x, y, z, 0.76);
    q.to.set(bx, by, bz);
    q.tag = mode;
    q.a = this.game.dragon?.brain?.act?.beats?.findIndex(b => b === this.game.dragon?.brain?.act?.striking) ?? 0;
  }
  toe(palm = false) {
    if (!palm && !this.allows('gcd-mikiri')) return;
    const p = this.game.player,
      legs = p.rig?.legs;
    const a = legs?.L?.foot?.matrixWorld?.elements,
      b = legs?.R?.foot?.matrixWorld?.elements;
    const x = Math.sin(p.yaw),
      z = Math.cos(p.yaw);
    if (!a || !b) return this.edgeTip.copy(p.position).addScaledVector(this.pen.pt(x, 0, z), 0.28);
    const m = (a[12] - b[12]) * x + (a[14] - b[14]) * z > 0 ? a : b;
    const f = this.edgeTip.set(m[12] + 0.118 * x, 0.147, m[14] + 0.118 * z);
    if (ok(f) && f.distanceToSquared(p.position) < 1.4) return f;
    return f.set(p.position.x + 0.28 * x, 0.147, p.position.z + 0.28 * z);
  }
  plungeEntry(p) {
    if (ok(p)) {
      this.entry.at = this.clock;
      this.entry.point.copy(p);
    }
  }
  lance(x, y, z, bx, by, bz) {
    const name = this.game.dragon?.brain?.act?.name;
    if (!name || this.id !== 'ring') return;
    const q = this.sig.lightning.add(this.clock, name, x, y, z, 0.38);
    q.to.set(bx, by, bz);
  }
  pointAccent(name, p, x, z) {
    if (!ok(p) || !Number.isFinite(x + z)) return;
    const a = this.pointMark;
    a.name = name;
    a.at = this.clock;
    a.x = x;
    a.z = z;
    a.p.copy(p);
    const me = this.game.dragon.position;
    a.side = (p.x - me.x) * z - (p.z - me.z) * x >= 0 ? 1 : -1;
  }
  shot(kind, p) {
    if (kind === 'wake' || !ok(p)) return;
    this.sig.bolts.add(this.clock, p.attack ?? kind, p.x, p.y, p.z, 0.3).tag = kind;
  }
  returnCode(h, p) {
    if (!this.allows('sentBack')) return;
    this.sig.shards.add(this.clock, 'sentBack', h.x, h.y, h.z, 0.42).to.copy(p);
  }
  saintExhaust(tag, x, y, z, dx, dy, dz, k) {
    const name = this.game.dragon?.brain?.act?.name;
    if (!name || !this.allows(name) || k < 0.06 || !validNumber(x + y + z + dx + dy + dz)) return;
    const q = this.sig.nozzles.add(this.clock, name, x, y, z, 0.066);
    q.tag = tag;
    q.vx = dx;
    q.vy = dy;
    q.vz = dz;
    q.a = k;
  }
  saintChain(ax, ay, az, bx, by, bz, k, taut) {
    const d = this.game.dragon,
      act = d?.brain?.act;
    if (!act || !this.allows(act.name) || !validNumber(ax + ay + az + bx + by + bz)) return;
    const q = this.sig.beams.add(this.clock, act.name, ax, ay, az, 0.072);
    q.to.set(bx, by, bz);
    q.a = k;
    q.b = taut;
    q.tag = 'chain';
  }
  saintBeam(kind, x, y, z, bx, by, bz, w, k) {
    const d = this.game.dragon,
      B = d?.parts?.arsenal?.B;
    const name = B?.a?.name ?? d?.brain?.act?.name;
    if (!name || !this.allows(name) || !validNumber(x + y + z + bx + by + bz + w + k)) return;
    const q = this.sig.beams.add(this.clock, name, x, y, z, 0.061);
    q.to.set(bx, by, bz);
    q.a = w;
    q.b = k;
    q.c = B?.kind;
    q.tag = kind;
    q.source = B?.cover;
    if (kind === 'flame' && name === 'pentecost' && this.ink?.uses('foundry-pentecost')) {
      if (this.ink.uses('foundry-pentecost')) {
        const jet = this.sig.lens.latest();
        if (w > 1 && (!jet.live || jet.name !== 'jet06' || this.clock - jet.at >= 0.069)) {
          const m = this.sig.lens.add(this.clock, 'jet06', x, y, z, 1.19);
          m.to.set(bx, B?.cover ? Math.max(0.24, B.ey) : 0.123, bz);
          m.a = k;
          m.b = B?.cover ? 1 : 0;
        }
        return true;
      }
      const old = this.sig.lens.latest();
      if (!old.live || old.name !== 'coal05' || this.clock - old.at >= 0.123) {
        const ember = this.sig.lens.add(this.clock, 'coal05', x, y, z, 0.81);
        ember.to.set(bx, B?.cover ? Math.max(0.24, B.ey) : 0.135, bz);
        ember.a = 0.138 + Math.min(0.177, ember.p.distanceTo(ember.to) * 0.013);
        ember.b = B?.cover ? 1 : 0;
      }
    }
    // Keep the identical stream of seeded flame parcels but dim the
    // combined white bloom where the new jet supplies the visible flame.
    return kind === 'flame' && name === 'pentecost';
  }
  saintFlight(f, end) {
    if (!this.allows(f.attack) || !ok(f)) return;
    const ground = end && f.kind !== 'bolt';
    const q = (end ? this.sig.shards : this.sig.bolts).add(
      this.clock,
      f.attack,
      ground ? f.tx : f.x,
      ground ? 0.11 : f.y,
      ground ? f.tz : f.z,
      end ? 0.72 : 0.28
    );
    if (!end && f.kind === 'missile') q.p.set(f.x0, f.y0, f.z0);
    q.a = f.r;
    q.b = f.power;
    q.c = f.back;
    q.tag = f.kind;
    q.vx = f.vx;
    q.vy = f.vy;
    q.vz = f.vz;
  }
  lanternOrb(x, y, z, r, k) {
    if (!this.allows('skyLantern')) return;
    const q = this.sig.lens.add(this.clock, 'orb', x, y, z, 0.08);
    q.a = r;
    q.b = k;
  }
  lantern(x, y, z, r, how) {
    if (!this.allows('skyLantern')) return;
    const q = this.sig.shards.add(this.clock, 'lantern', x, y, z, 0.9);
    q.a = r;
    q.tag = how;
  }
  pressure(name, x, y, z, r) {
    if (!this.allows(name)) return;
    this.sig.lens.add(this.clock, name, x, y, z, 0.87).a = r;
  }
  converge(a, b, u) {
    const pulse = this.sig.lens.add(this.clock, 'charge', a.x, a.y, a.z, 0.072);
    pulse.to.copy(b);
    pulse.a = u;
  }
  spark(x, y, z, ux, uz, hit) {
    const q = this.sig.lens.add(this.clock, 'spark', x, y, z, 0.51);
    q.vx = ux;
    q.vz = uz;
    q.a = hit;
  }
  pearlBreak(name, x, z, r) {
    this.sig.shards.add(this.clock, name, x, 0.12, z, 0.85).a = r;
  }
  vehicle(f, b, burst, limit) {
    if (!this.sig.vehicles || !this.responds('world-vehicle')) return;
    const q = this.sig.vehicles.add(this.clock, burst ? 'vent' : 'fuse', b.x, 0.17, b.z, burst ? 0.963 : 4);
    q.source = f;
    q.id = b.id;
    q.a = b.def.carRy;
    q.b = b.def.carHalf;
    q.c = b.def.carSide;
    q.limit = limit;
    return 2;
  }
  cityDrop(x, z, r) {
    if (!this.allows(r.attack)) return;
    const point = this.sig.bolts.add(this.clock, r.attack, x, 0.13, z, 0.59);
    point.tag = 'cityDrop';
    point.vx = r.dx;
    point.vz = r.dz;
    point.c = r.car;
    return r.car && r.attack === 'curbside';
  }
  roadContact(shot, blocked) {
    const q = this.sig.echoSparks.add(this.clock, shot.visualMove, shot.bx, shot.by, shot.bz, 0.68);
    q.to.set(shot.visualX ?? shot.ax, shot.visualY ?? shot.ay, shot.visualZ ?? shot.az);
    q.tag = shot.kind;
    q.a = blocked;
  }
  mark(kind, p, from) {
    if (!ok(p)) return;
    const q = this.strike(kind, p.x, p.y, p.z);
    if (q && ok(from)) q.to.copy(from);
    return q;
  }
  splitTile(line, i, x, z) {
    if (!this.sig.slate || !this.allows(line.attack)) return;
    const q = this.sig.slate.add(this.clock, 'heave', x, 0.132, z, 0.613);
    q.vx = line.dx;
    q.vz = line.dz;
    q.id = i;
    q.b = line.quiet;
    q.tag = line.attack;
  }
  strike(kind, x, y, z) {
    if (!validNumber(x + y + z)) return;
    const q = this.sig.contacts.add(
      this.clock,
      kind,
      x,
      y,
      z,
      kind === 'break' ? 0.72 : kind === 'finish' ? 0.68 : 0.5
    );
    const p = this.game.player;
    q.tag = p?.atk?.def?.name;
    q.a = p?.atk?.def?.kind;
    q.move = null;
    q.art = null;
    q.last = false;
    q.n = 0;
    q.bare = false;
    q.perfect = !!p?.deflect?.perfect;
    q.chain = p?.deflect?.n ?? 1;
    q.yaw = p?.yaw ?? 0;
    this.stats.events[kind] = (this.stats.events[kind] ?? 0) + 1;
    return q;
  }
  plume(m, yaw, pitch, reach, half, k, dt) {
    if (!ok(m)) return;
    const q = this.sig.jets.add(this.clock, 'breath', m.x, m.y, m.z, 0.78);
    q.a = reach;
    q.b = half;
    q.c = k;
    q.yaw = yaw;
    q.angle = pitch;
  }
  partBeam(sd, vx, vz, k) {
    // At the real fork, before either tine is drawn. Read the exact
    // diverging axes, including the small oscillation during its decay.
    if (this.split && this.responds('fx-ascClash')) {
      this.split[sd < 0 ? 0 : 1].set(vx, k, vz);
      return 0.49;
    }
  }
  // The short, harmless cut across the statue is a separate end point.
  // Its fade must stay on that last cut. B.ex is still the damaging ray
  // through the hero, and belongs to the simulation.
  glareTail() {
    const p = this.sig.beams.latest();
    return p.tag === 'stare' && p.saved && this.clock - p.at < 0.19 ? p : null;
  }
  beamLine(x, y, z, tx, ty, tz, w, k, optic = false) {
    if (!validNumber(x + y + z + tx + ty + tz + w + k)) return;
    if (this.id === 'foundry') {
      // The shared beam renderer is called immediately after saintBeam.
      // Keep the real palm/core samples together rather than interleaving
      // anonymous lines. Dampen just the old additive centre, never the
      // width, paths, elapsed time, light, particles or world interactions.
      const v = this.sig.beams.latest();
      if (
        v.live &&
        v.tag === 'shaft' &&
        v.at === this.clock &&
        v.p.x === x &&
        v.p.z === z &&
        v.to.x === tx &&
        v.to.z === tz
      )
        return v.c === 'twin' ? 0.262 : v.c === 'core' ? 0.519 : 0.632;
    }
    const q = this.sig.beams.add(this.clock, 'beam', x, y, z, 0.08);
    q.to.set(tx, ty, tz);
    q.a = w;
    q.b = k;
    if (this.id === 'ring') {
      const b = this.game.dragon?.ki?.beams?.B;
      if (b?.on && isTide(b.attack) && this.allows(b.attack)) {
        q.tag = b.attack;
        q.c = b.w;
        return b.kind === 'great' ? 0.607 : b.kind === 'twin' ? 0.631 : 0.566;
      }
    }
    if (this.id === 'city') {
      const f = this.game.dragon?.glare?.B;
      q.tag = f?.attack;
      if (!f || !this.allows(q.tag)) return;
      q.saved = f.kind === 'stare' && (f.phase === 'flick' || (f.phase === 'fade' && this.sig.beams.latest(1).saved));
      q.c = f.phase;
      q.vz = f.w0 < 0 ? -1 : 1;
      if (f?.phase === 'lit' && f.kind === 'high' && this.allows(f.attack)) {
        const prior = this.sig.lens.latest();
        if (!prior.live || prior.name !== f.attack || Math.hypot(prior.p.x - tx, prior.p.z - tz) > 0.92) {
          const g = this.sig.lens.add(this.clock, f.attack, tx, 0.09, tz, 0.71);
          g.to.set(x, y, z);
          g.vx = f.dx;
          g.vz = f.dz;
        }
      }
      const pc = f?.coverPiece;
      if (f?.phase === 'lit' && pc && (f.kind === 'sweep' || f.kind === 'stare') && this.allows(f.attack)) {
        const prior = this.sig.echoSparks.latest();
        const point = this.sig.echoSparks.add(this.clock, f.attack, tx, ty, tz, 0.39);
        point.to.set(x, y, z);
        point.vx = f.dx;
        point.vz = f.dz;
        point.tag = pc.kind;
        point.c = f.w0 < 0 ? -1 : 1;
        point.id = pc.id;
        point.a = !prior.live || prior.id !== pc.id || prior.age > 0.08 || prior.name !== f.attack;
        if (pc.kind === 'car') this.extra.flight.carSteps = (this.extra.flight.carSteps || 0) + 1;
      }
      // The shoulder of the old glow was constant even after release.
      // Preserve the opening flash and both source threads. A narrower
      // backing frees room for the moving filaments and reflected light.
      const tail = f.phase === 'fade' || f.phase === 'returned' || f.phase === 'flick';
      const hold = f.phase === 'returned' ? 1 : 0.72;
      const decay = tail ? min(1, k / hold) * (q.saved && f.phase === 'fade' ? 0.58 : 1) : 1;
      const strength = f.kind === 'high' ? 0.768 : f.kind === 'stare' ? 0.724 : f.kind === 'sweep' ? 0.809 : 0.854;
      q.b = decay * (k > 0.94 ? 1 : 0.89);
      q.vy = max(0.12, ty);
      q.vx = strength * decay;
      return optic ? q : q.vx;
    }
  }
  floor(x, z, o, power, r, n = 0) {
    if (!o || !validNumber(x + z + power) || !(power > 0.18)) return;
    const q = this.sig.drops.add(this.clock, o.kind ?? 'floor', x, 0.085, z, 0.84);
    q.tag = o.by ?? 'ground';
    q.a = power;
    q.b = r ?? 1;
    q.c = !!(o.hot || o.fire > 0);
    q.id = n;
    q.vx = o.dx ?? 0;
    q.vz = o.dz ?? 0;
  }
  // Called once after the final simulation step and before the particle
  // batches advance. Every group debits the same frame allowance.
  responds(key) {
    return true;
  }
  printStep(surface, x, z, dx, dz, side, mode) {
    if (!validNumber(x + z + dx + dz)) return;
    const mat =
      this.id === 'city' && surface === 'stone'
        ? 'wet'
        : this.id === 'code' && surface === 'stone'
          ? 'script'
          : surface;
    const q = this.sig.steps.add(this.clock, mat, x, 0.069, z, 0.82);
    q.vx = dx;
    q.vz = dz;
    q.a = side || 0;
    q.tag = mode;
  }
  cutGrass(x, y, z, dx, dz) {
    if (!validNumber(x + y + z + dx + dz)) return;
    const prev = this.sig.grass.latest();
    if (prev.live && prev.age < 0.03 && (prev.p.x - x) ** 2 + (prev.p.z - z) ** 2 < 0.073) return;
    this.extra.world.cuts = (this.extra.world.cuts ?? 0) + 1;
    const q = this.sig.grass.add(this.clock, 'mow', x, y, z, 0.47);
    q.vx = dx;
    q.vz = dz;
  }
  depart(d, x, z) {
    const name = d.brain?.act?.name;
    if (!name || !this.allows(name)) return;
    const q = this.sig.displaced.add(this.clock, name, x, 0.078, z, 0.62);
    q.yaw = d.yaw;
    q.to.copy(d.position);
  }
  inkStop(q, cover = false) {
    if (!q.iron || !this.allows(cover && q.attack === 'ironRain' ? 'fx-wokeRain' : q.attack)) return;
    const a = this.sig.shards.add(this.clock, q.attack, q.x, q.y, q.z, 0.37);
    a.tag = 'ink';
    a.a = q.heavy;
    a.vx = q.dx;
    a.vz = q.dz;
    a.b = cover;
  }
  paint(f, t, limit, small, bits, crumbs) {
    if (!f && !this.ink.on) return;
    const s = this.pen;
    s.begin(limit, small, bits, crumbs);
    if (t === this.extra.signatures) {
      const block = this.sig.contacts.latest();
      // A caught blade loses its decorative afterlight. Leave telegraphs,
      // projectiles and other follow-through outside the crossing alone.
      if (
        block.live &&
        block.age < 0.152 &&
        (block.name === 'guard' || block.name === 'parry') &&
        this.course.after > -0.042 &&
        this.course.after < 0.22 &&
        block.p.distanceToSquared(s.d.position) < 12.2
      )
        s.scale = 0.17 + 0.83 * sat((block.age - 0.106) * 22);
    }
    const before = s.cells,
      free = s.glyphs;
    s.face(s.d.yaw ?? 0);
    paintCue(this, s, t, f);
    const count = s.cells - before,
      detail = s.glyphs - free;
    if (count || detail) {
      t.heat += count;
      t.glyphs += detail;
      t.high = max(t.high, count);
      t.frames++;
      if (t === this.extra.signatures) {
        s.tally.peakBoss = max(s.tally.peakBoss, count);
        s.tally.peakBossGlyphs = max(s.tally.peakBossGlyphs, detail);
      }
    }
  }
  update(dt) {
    if (!(dt > 0)) return;
    const g = this.game,
      d = g.dragon,
      s = this.pen,
      c = this.course,
      ev = this.sig;
    this.low = !!(this.reduced || g.liteWorld || g.settings.quality === 0 || g.frameDt >= 0.04);
    s.setFrame(dt, this.low, this.clock);
    ev.step(this.clock);
    this.quiet = max(0, this.quiet - dt);
    if (!d || !g.player) {
      s.finish();
      this.clock += dt;
      return;
    }
    s.d = d;
    s.p = g.player;
    s.id = this.id;
    s.phase = d.phase || 1;
    s.quiet = this.quiet;
    const a = d.brain?.act ?? d.brain?.action ?? d.move,
      name = a?.name;
    c.update(s, d, a, name);
    s.hero.update(s);
    if (this.haul) this.haul.carried(this, c, d);
    if (c.fresh) this.extra.signatures.triggers++;
    s.move = c.name;
    if (this.clearHero) {
      const active = c.name && c.name !== 'plunged' && c.name !== 'face' && (c.act || c.exit < 0.83);
      if (this.id === 'fox') {
        // Only the fox fire left at contact. Never affect the shot or
        // warning itself. The standard jade color occupies the void slot.
        const q = ev.shards.latest();
        this.clearHero.value =
          q.live && q.name === 'pearlRain' && q.age < 0.46 && this.allows(q.name) ? 1 - sat((q.age - 0.28) / 0.18) : 0;
      } else if (this.id === 'city') {
        // Only an exploding car. Never thin a warning, beam or projectile.
        const q = ev.bolts.latest();
        let vent = q.live && q.tag === 'cityDrop' && q.c && q.age < 0.587;
        const cars = ev.vehicles;
        for (let i = 0; !vent && i < cars.n; i++) {
          const b = cars.latest(i);
          if (this.clock - b.at > 0.688) break;
          if (b.live && b.name === 'vent') vent = true;
        }
        const last = ev.hits.latest();
        const slam =
          last.live && last.move === 'seeTheWorld' && last.b === 'crush' && last.age < 0.53 && this.allows(last.move);
        this.clearHero.value = vent || slam ? 1.64 : 0;
      } else if (this.id === 'foundry') {
        this.clearHero.value = this.clock - this.urn.at < 0.94 ? 1 : 0;
      } else if (this.id === 'veil') {
        const lit = d.parts?.spells?.lit;
        this.clearHero.value = lit && !lit.done && this.allows(lit.last ? 'lastNull' : 'violetNull') ? 2 : 0;
      } else if (this.id === 'starless') {
        // In a close cast, the call and the impact may project exactly
        // down both figures. Keep native tint zones intact.
        let clear = false;
        for (const q of d.fx?.strikes ?? []) {
          if (q.alive && (q.attack === 'storm' || q.attack === 'starlessSky') && this.allows(q.attack)) {
            clear = true;
            break;
          }
        }
        const b = ev.shards.latest();
        const burst = b.live && b.age < 0.41 && (b.name === 'storm' || b.name === 'starlessSky') && this.allows(b.name);
        this.clearHero.value = burst ? 1 + 1.58 * sat((0.34 - b.age) / 0.19) : clear ? 1 : 0;
      } else if (this.id === 'ring') {
        // The white column can meet a falling hand and the player in
        // the same cell. Follow the named bolt even after interruption.
        let flash = active && c.name === 'skyVolley';
        if (!flash) {
          for (const q of d.fx?.strikes ?? [])
            if (q.alive && q.attack === 'skyVolley') {
              flash = true;
              break;
            }
          const h = ev.shards.latest();
          flash = flash || (h.live && h.name === 'skyVolley' && h.age < 0.49);
        }
        let thunder = false;
        for (const q of d.fx?.strikes ?? [])
          if (q.alive && q.attack === 'thunderfall') {
            thunder = true;
            break;
          }
        const strike = ev.shards.latest();
        const weather =
          (thunder || (strike.live && strike.name === 'thunderfall' && strike.age < 0.41)) &&
          this.allows('thunderfall');
        const shaft = d.ki?.beams?.B;
        const flood = shaft?.on && isTide(shaft.attack) && this.allows(shaft.attack);
        const fork = d.fx?._split?.alive && this.responds('fx-ascClash');
        const rise =
          (c.name === 'ascend2' || c.name === 'ascend3') &&
          !c.aborted &&
          c.exit < 0.48 &&
          this.allows(c.name === 'ascend2' ? 'phase2' : 'phase3');
        this.clearHero.value = rise
          ? 1 + 2 * sat((c.after + 0.13) / 0.14) * sat((0.48 - c.exit) / 0.28)
          : weather
            ? strike.live && strike.name === 'thunderfall'
              ? 1 + 1.56 * sat((0.34 - strike.age) / 0.19)
              : 1
            : (flash && this.allows('skyVolley')) || flood || fork
              ? 1
              : 0;
      } else {
        let mask = 0;
        if (active && this.allows(c.name)) {
          mask = c.name === 'skyCataclysm' || c.name === 'firestorm' ? 2 : 1;
          if (c.name === 'breath') {
            // Keep the guard legible when the whitest part of the flame
            // crosses the hood. As the last jet cools, return the letters
            // at the fringe to the burning ground. Never erase the cone.
            const jet = ev.jets.latest();
            if (jet.live) mask = 2 + 0.61 * sat((0.54 - jet.age) / 0.33);
          }
          // The vortex winds tighter for the actual burst. Ease the shadow
          // under the hero open with the same event. The damage tell and
          // the expanding outer ring have their own space.
          if (c.name === 'cataclysm' || c.name === 'furnaceMaw') {
            const press = ev.notes.latest();
            if (press.live && press.move === c.name && press.name === 'wingSlam' && press.age < 0.65) {
              mask = 2 + sat((0.65 - press.age) / 0.34);
            }
          }
          if (
            c.name === 'skyCataclysm' ||
            c.name === 'skyHunt' ||
            c.name === 'skyFurnace' ||
            c.name === 'skyStrafe' ||
            c.name === 'hoverBarrage'
          ) {
            const landed = ev.leaps.latest();
            const impact = landed.live && landed.move === c.name ? 1 - sat((landed.age - 0.11) / 0.56) : 0;
            mask = 2 + 0.72 * impact;
          }
          if (c.name === 'nova') {
            const blast = ev.shards.latest();
            mask = blast.live && blast.name === 'nova' ? 2.13 + 0.87 * (1 - sat((blast.age - 0.14) / 0.7)) : 1.14;
          }
          if (c.name === 'firestorm') {
            const v = c.act?.v;
            // Hero and torso can overlap the moving helix for several
            // damage ticks. Treat its crossing like the final collapse.
            // The rim and the underlying hazard retain their own colour.
            if (v?.mode === 'gather') mask += 0.9 + 0.1 * sat(v.gather);
            else if (v?.mode === 'burst') mask += 1 - sat((v.t - 0.11) / 0.235);
            else if (v && v.mode !== 'gone' && v.mode !== 'wait') mask += 0.9 * sat(v.up * 1.41);
          }
        }
        this.clearHero.value = mask;
      }
    }
    const sigil = this.signatures.fired;
    if (sigil && !ev.bolts.latest().live) this.signatures.fired = null;
    const part = this.extra;
    measure(s, ev);
    this.paint(contact, part.hits, 44, 12, 6, 2);
    this.paint(travel, part.flight, 38, 10, 2, 1);
    this.paint(player, part.actor, 36, 8, 4, 1);
    this.paint(reception, part.responses, 30, 8, 4, 1);
    this.paint(phase, part.phase, 36, 8, 6, 1);
    // The clash interrupts the pose, but the beam runs all the way
    // through the lock and split. Use the same signature budget.
    const shaft = this.id === 'ring' && ev.beams.latest();
    const live =
      shaft &&
      shaft.tag &&
      isTide(shaft.tag) &&
      this.allows(shaft.tag) &&
      (d.ki?.beams?.B?.on || (this.clock - shaft.at < 0.46 && (!c.act || !c.form)));
    const ray = this.id === 'city' && ev.beams.latest();
    if (ray?.live && optic(ray.tag) && d.glare?.B?.on && this.allows(ray.tag))
      this.paint(exposed, part.signatures, 42, 10, 6, 1);
    else if (live) this.paint(foam, part.signatures, 42, 10, 6, 1);
    else if (this.canFinish(c)) this.paint(this.score[c.name], part.signatures, 42, 10, 6, 1);
    this.paint(environment, part.world, 36, 8, 6, 1);
    s.finish();
    this.stats.peak = part.peak = max(part.peak, s.cells);
    part.heat += s.cells;
    part.letters += s.glyphs;
    this.stats.spawned += s.glyphs;
    this.stats.dropped += s.rejected;
    this.clock += dt;
  }
}
