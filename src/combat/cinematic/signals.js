import { v3, ok, max, min, validNumber } from './pen.js';

// Immutable measurements from the most recent events. Storage is overwritten
// only after a bounded number of newer occurrences of the same event class.
export class Channel {
  constructor(n) {
    this.n = n;
    this.cursor = 0;
    this.list = Array.from({ length: n }, () => ({
      p: v3(),
      to: v3(),
      at: -1e6,
      name: '',
      a: 0,
      b: 0,
      c: 0,
      age: 1e6,
      live: false,
    }));
  }
  reset() {
    for (const q of this.list) {
      q.live = false;
      q.at = -1e6;
      q.age = 1e6;
      q.name = '';
    }
    this.cursor = 0;
  }
  latest(k = 0) {
    return this.list[(this.n + this.cursor - 1 - (k % this.n)) % this.n];
  }
  add(time, name, x, y, z, life = 1) {
    const q = this.list[this.cursor++];
    if (this.cursor === this.n) this.cursor = 0;
    q.at = time;
    q.name = name;
    q.life = life;
    q.age = 0;
    q.live = true;
    q.first = true;
    q.saved = false;
    q.vx = q.vy = q.vz = 0;
    q.a = q.b = q.c = 0;
    q.id = -1;
    q.tag = null;
    q.located = validNumber(x + z);
    q.p.set(q.located ? x : 0, validNumber(y) ? y : 0.09, q.located ? z : 0);
    q.to.copy(q.p);
    return q;
  }
  step(now) {
    for (const q of this.list)
      if (q.live) {
        q.age = max(0, now - q.at);
        if (q.age >= q.life) q.live = false;
      }
  }
}
export class Signals {
  constructor(app) {
    this.app = app;
    if (app.id === 'ring') this.slate = new Channel(9);
    this.life = new Channel(5);
    this.beams = new Channel(6);
    this.jets = new Channel(3);
    this.hits = new Channel(12);
    if (app.id === 'cinderwood') {
      this.scree = new Channel(3);
      for (const q of this.scree.list) {
        q.wood = false;
        q.weight = 1;
        q.move = 0;
        q.yaw = 0;
      }
    }
    this.points = new Channel(12);
    this.tells = new Channel(12);
    this.notes = new Channel(22);
    this.drops = new Channel(16);
    this.world = new Channel(16);
    this.leaps = new Channel(5);
    this.flags = new Channel(8);
    this.bolts = new Channel(5);
    this.contacts = new Channel(10);
    for (const q of this.contacts.list) q.trough = v3();
    this.lightning = new Channel(4);
    this.lens = new Channel(10);
    this.shards = new Channel(14);
    this.echoSparks = new Channel(14);
    this.echos = new Channel(8);
    this.feet = new Channel(6);
    this.status = new Channel(6);
    this.injury = new Channel(8);
    this.exit = new Channel(5);
    this.balance = new Channel(6);
    this.tempo = new Channel(5);
    this.spot = { p: v3(), at: -1e4 };
    if (app.id === 'city') this.vehicles = new Channel(12);
    this.all = Object.values(this).filter(c => c instanceof Channel);
    const game = app.game,
      ev = game.events;
    const bind = (name, channel, life = 1.5) =>
      ev.on(name, e => {
        if (!e) return;
        const p = e.point ?? e;
        const q = channel.add(app.clock, e.attack ?? e.name ?? e.kind ?? name, p.x, p.y, p.z, life);
        q.tag = name;
        q.a = e.impactIn ?? e.r ?? e.radius ?? 0;
        q.b = e.kind;
        q.c = e.tell ?? e.mat;
        q.id = e.id ?? -1;
        q.source = e.by ?? e.source;
        q.damage = e.damage;
        q.vx = e.dx ?? 0;
        q.vy = e.dy ?? 0;
        q.vz = e.dz ?? 0;
        const d = game.dragon;
        q.move = e.inkMove ?? d?.brain?.act?.name ?? app.course?.name;
        if (app.id === 'city' && name === 'player:hurt' && e.kind === 'crush') {
          // The slam is resolved after the grab beat. Its damage event
          // only supplies a kind and both bodies have moved by the render.
          const a = d?.flight?.carry;
          if (a?.on && a.hit && validNumber(a.tx + a.tz)) {
            q.move = 'seeTheWorld';
            q.located = true;
            q.p.set(a.tx, 0.098, a.tz);
            q.vx = a.tx - a.x;
            q.vz = a.tz - a.z;
          }
        }
        if (app.id === 'ring' && name === 'player:hurt' && e.kind === 'stone') {
          const hit = this.slate.latest();
          if (hit.name === 'chip' && hit.live && hit.at === app.clock && hit.tag === 'tileKick') {
            const chest = game.player?.getChestPos?.(hit.to, true);
            if (ok(chest)) {
              hit.to.copy(chest);
              hit.c = 1;
            }
          }
        }
        if (app.id === 'ring' && name === 'player:hurt' && e.kind === 'beam' && q.move === 'risingTide') {
          // A projectile hit uses the player's chest, even when pushed
          // back out of the strip by the very next step of the simulation.
          const p = game.player?.getChestPos?.(q.p, true);
          if (ok(p)) {
            q.p.copy(p);
            q.located = true;
          }
        }
        if (d?.position) {
          q.yaw = d.yaw || 0;
          if (!q.located) q.p.copy(d.position);
          q.to.copy(d.position);
        }
      });
    ev.on('dragon:step', e => {
      if (!e?.heavy || !validNumber(e.x + e.z)) return;
      const q = this.feet.add(app.clock, 'foot', e.x, 0.09, e.z, 0.88);
      q.a = true;
      const d = game.dragon,
        a = d?.brain?.action;
      if (
        a?.name === 'plunged' &&
        a.slammed &&
        a.phase === 'slam' &&
        d.rig?.pt?.head?.x === e.x &&
        d.rig.pt.head.z === e.z
      ) {
        q.tag = 'crash';
        q.yaw = d.yaw;
      }
    });
    this.clones = new Channel(8);
    this.sheath = new Channel(3);
    this.all.push(this.clones, this.sheath);
    bind('dragon:clone', this.clones, 0.72);
    ev.on('dragon:sheath', v => {
      const d = game.dragon,
        p = d?._mouth;
      if (ok(p)) this.sheath.add(app.clock, v.state, p.x, p.y, p.z, 0.84);
    });
    this.defense = new Channel(8);
    this.all.push(this.defense);
    ev.on('player:mikiri', a => {
      const pin =
        (app.id === 'ring' && a?.attack === 'piercingPalm' && app.responds('fx-mikiriAsc')) ||
        (app.id === 'grove' && a?.attack === 'tapStone' && app.responds('fx-mikiriSheath'));
      const p = app.toe(pin) ?? game.player?._v;
      if (!ok(p)) return;
      const q = this.defense.add(app.clock, a?.attack, p.x, 0.35, p.z, 0.62);
      q.tag = 'mikiri';
      q.yaw = game.player.yaw;
    });
    ev.on('player:roll', event => {
      const d = game.dragon,
        p = game.player.position;
      const q = this.defense.add(app.clock, d?.brain?.act?.name ?? app.course.name, p.x, p.y + 0.154, p.z, 0.72);
      q.tag = 'roll';
      q.yaw = game.player.yaw;
      q.vx = game.player.rollDir.x;
      q.vz = game.player.rollDir.z;
      q.a = event?.lean ? 'fx-lean' : event?.backstep ? 'fx-stepBack' : 'fx-rollAway';
    });
    this.cargo = new Channel(18);
    for (const q of this.cargo.list) {
      q.tail = v3();
      q.old = v3();
    }
    this.all.push(this.cargo);
    this.steps = new Channel(7);
    this.grass = new Channel(9);
    this.fuel = new Channel(5);
    this.all.push(this.steps, this.grass, this.fuel);
    bind('world:fire', this.fuel, 6);
    this.nozzles = new Channel(16);
    this.all.push(this.nozzles);
    this.displaced = new Channel(4);
    this.all.push(this.displaced);
    this.counters = new Channel(8);
    this.all.push(this.counters);
    bind('dragon:wallKick', this.counters, 0.58);
    bind('dragon:bend', this.counters, 0.51);
    bind('dragon:returned', this.counters, 0.74);
    bind('player:perfectDodge', this.counters, 0.53);
    if (app.id === 'fox') {
      ev.on('dragon:stagger', () => {
        const d = game.dragon,
          a = d?.brain?.act;
        if ((a?.name ?? app.course.name) !== 'foxPearl' || !d?._tipOk) return;
        const p = d._tip,
          q = this.counters.add(app.clock, 'breakPearl', p.x, p.y + 0.12, p.z, 0.72);
        q.yaw = d.yaw;
      });
      ev.on('player:dodge', a => {
        if (a?.kind !== 'beam' || !game.dragon?.howl?.B?.on) return;
        const p = game.player.position,
          q = this.counters.add(app.clock, 'pass', p.x, 0.164, p.z, 0.48);
        q.yaw = game.dragon.yaw;
      });
    }
    bind('dragon:attack', this.notes);
    bind('dragon:spell', this.notes, 3.8);
    bind('dragon:explosion', this.drops, 1.25);
    if (app.id === 'cinderwood')
      ev.on('dragon:hazard', v => {
        if (v?.stage !== 'hit' || !validNumber(v.x + v.z)) return;
        const q = this.shards.add(app.clock, v.kind, v.x, 0.096, v.z, 0.97);
        q.a = v.radius;
        q.tag = 'impact';
      });
    bind('dragon:land', this.leaps);
    bind('dragon:takeoff', this.leaps, 4.2);
    bind('player:hurt', this.hits);
    bind('player:parry', this.hits);
    bind('player:block', this.hits);
    bind('player:guardOpen', this.hits);
    bind('combat:tell', this.tells, 3.8);
    bind('combat:flash', this.points);
    ev.on('world:impact', v => {
      if (!v || !validNumber(v.x + v.z)) return;
      const b = game.world?.destructibles?.list?.[v.id];
      const q = this.world.add(app.clock, v.kind, v.x, v.y, v.z, v.kind === 'burn' ? 2.44 : 1.29);
      q.tag = v.mat;
      q.source = v.by;
      q.a = v.power ?? 0.53;
      q.id = v.id;
      q.move = game.dragon?.brain?.act?.name ?? app.course.name;
      if (b && (v.kind === 'throw' || v.kind === 'topple')) {
        const cargo = this.cargo.add(app.clock, v.kind, v.x, v.y, v.z, 36);
        cargo.id = v.id;
        cargo.source = b;
        cargo.move = q.move;
        cargo.state = b.state;
        cargo.tail.copy(cargo.p);
        cargo.old.copy(cargo.p);
      }
      q.piece = b?.kind ?? '';
      q.floor = b?.floor ?? false;
      q.b = min(4, b?.h ?? 1);
      q.c = b?.r ?? 1;
      q.vx = b?.dx ?? 0;
      q.vz = b?.dz ?? 0;
      if (this.slate && v.kind === 'crash' && b?.kind === 'tile' && b.blast > 0.31) {
        // A world blow can transiently generate more than sixteen chips.
        // Preserve the real landing here, before its hit or parry callback.
        for (const carry of this.cargo.list)
          if (carry.live && carry.source === b) {
            if (!carry.move || carry.move === 'stoneStorm' || carry.move === 'tileKick') {
              const hit = this.slate.add(app.clock, 'chip', v.x, 0.132, v.z, 0.612);
              hit.vx = q.vx;
              hit.vz = q.vz;
              hit.id = v.id;
              hit.tag = carry.move;
              hit.a = b.blastR;
              for (const f of game.dragon?.terrain?.fly ?? []) {
                if (f.live && f.piece === b) {
                  hit.b = f.quiet ? 1 : f.knockdown ? 2 : 0;
                  break;
                }
              }
            }
            break;
          }
      }
      q.span = v.kind === 'crash' && q.piece === 'column' ? min(30, b.h) : 0;
      if (!validNumber(q.vx + q.vz)) {
        q.vx = 0;
        q.vz = 1;
      }
    });
    bind('dragon:windup', this.flags, 8);
    for (let i = 2; i <= 4; i++) ev.on('dragon:phase' + i, () => this.start('phase', i));
    ev.on('dragon:death', () => this.start('death'));
    ev.on('dragon:wake', () => this.start('wake', 1));
    ev.on('dragon:introDone', () => {
      const q = this.life.latest();
      if (q.live && q.tag === 'wake') q.b = max(0.05, app.clock - q.at);
    });
    ev.on('combat:clash', e => {
      if (ok(e)) app.strike('clash', e.x, e.y, e.z);
    });
    ev.on('dragon:returned', e => {
      if (ok(e) && !e.lantern && game.level.id !== 'code') app.strike('return', e.x, e.y, e.z);
    });
    ev.on('dragon:postureBreak', () => {
      const p = game.dragon?.lockPoint?.(this.scratch);
      if (ok(p)) app.strike('break', p.x, p.y, p.z);
    });
    const at = (channel, name, life, dy = 0) => {
      const p = game.player;
      if (!ok(p?.position)) return;
      const r = p.position,
        q = channel.add(app.clock, name, r.x, r.y + dy, r.z, life);
      q.yaw = p.yaw;
      q.to.copy(r);
      return q;
    };
    ev.on('player:perfectDodge', v => {
      const q = at(this.exit, 'ghost', 0.61, 0.16);
      if (!q) return;
      q.n = max(1, v?.streak || 1);
      q.full = v?.tell === 'red';
      q.c = v?.tell;
      const r = this.defense.latest();
      if (r.live && r.tag === 'roll') {
        q.vx = r.vx;
        q.vz = r.vz;
        r.life = min(r.life, r.age + 0.057);
      }
    });
    ev.on('player:block', v => {
      if (game.player.streak < 1) return;
      const q = at(this.tempo, 'keep', 0.39, 1.12);
      if (q) q.n = game.player.streak;
    });
    ev.on('player:streak', v => {
      if (v?.lost > 0) {
        const q = at(this.tempo, 'lost', 0.56, 1.12);
        if (q) q.n = v.lost;
      }
    });
    ev.on('player:hurt', v => {
      const q = at(this.injury, v?.kind ?? 'hurt', 0.71, 1.04);
      if (!q) return;
      const hit = this.spot;
      q.a = v?.damage ?? 0;
      q.b = hit.at === app.clock && hit.big;
      q.c = hit.at === app.clock && hit.guard;
      q.tag = null;
      if (hit.at === app.clock) {
        q.p.copy(hit.p);
        q.yaw = hit.yaw;
        hit.at = -1e4;
      } else if (ok(game.dragon?.position)) {
        const p = game.dragon.position;
        q.yaw = Math.atan2(q.p.x - p.x, q.p.z - p.z);
      }
    });
    ev.on('player:guardBreak', () => {
      const q = this.injury.latest();
      if (q.at === app.clock) q.c = true;
    });
    ev.on('player:noFlask', () => at(this.status, 'empty', 0.372));
    ev.on('player:heal', () => at(this.status, 'heal', 1.01));
    ev.on('bonfire:rest', () => at(this.status, 'rest', 1.56));
    ev.on('dragon:stagger', () => {
      this.staggerAt = app.clock;
    });
    this.scratch = v3();
  }
  start(kind, phase = 0) {
    const d = this.app.game.dragon,
      p = d?.position;
    if (!ok(p)) return;
    const q = this.life.add(this.app.clock, kind, p.x, p.y, p.z, 12);
    q.a = phase;
    q.tag = kind;
    q.yaw = d.yaw || 0;
    if (kind === 'wake')
      q.b = this.app.id === 'cinderwood' ? 4 : this.app.id === 'interchange' ? 1.8 : (d.brain?.clip?.dur ?? 2.4);
    if (kind === 'death' && this.app.id === 'veil') {
      const a = d.fx?._shell?.(d);
      if (a?.ok) {
        q.to.set(a.x, a.y, a.z);
        q.b = a.rx;
        q.c = a.hu;
      }
    }
  }
  step(now) {
    for (const c of this.all) c.step(now);
  }
  reset() {
    this.staggerAt = this.spot.at = -1e4;
    this.react = null;
    this.posture = 0;
    this.dropped = false;
    for (const c of this.all) c.reset();
  }
}
