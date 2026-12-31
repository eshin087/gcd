// A hero who answers shots with his sword on the beat (ADR-shot-cut): the practice range's demonstrations, the
// films and the headless test. It reads what the blade's rules read (shotCut.shots, his boss's beam beats, the
// duel's next beat) and presses the real buttons at the time a good player would; it moves nothing itself.
//   step(mode): 'light' | 'heavy' | 'charged' | 'flow' (lights until the green has fed on `hoard` shots, then he goes
//         in and lets it out on the boss: `strike` 'light' | 'heavy'; none named: the one, then the other)
//   beam: how a beam or the great orb is met: 'light' | 'heavy' | 'charged' | 'guard' (the great ones). In a clash he then cuts surge
//         after surge to the end of it, and sends that back; `calls`: a heavy for the end of it after that many cuts; `stops`: after
//         that many he does nothing more
import { CHARGE, CLEAVE, HEAVY, LIGHT, SWAT, SWAT_FULL } from '../entities/player/combat.js';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class ShotCutBot {
  /** `key(code, down)`: the virtual button. */
  constructor(game, key) {
    this.game = game;
    this.key = key;
    this.err = 0; // s added to every press (a test's early / late hand)
    this.held = ''; // the direction keys down
    this.room = 0; // m from him it goes back to between two of his throws (0: it stays where it is)
    this.then = null; // how it will meet the throw after this one (null: the same way)
    this.lull = Infinity; // s of quiet after which it takes hold of the button, for a full charge (else as his throw begins)
    this.reset();
  }

  reset() {
    if (this.holding) this.key('@heavy', false);
    if (this.tapT > 0) this.key(this.tapCode, false);
    if (this.wardT > 0) this.key('@block', false);
    this._walk();
    this.holding = this.going = false;
    this.out = this.goT = this.goes = 0;
    this.tapT = 0;
    this.tapCode = '@attack';
    this.wait = this.calm = this.wardT = 0;
  }

  /** At the boss, forward held, till he is in the reach of the blade with its green; then the blow. */
  _go(dt, strike) {
    const g = this.game, sc = g.shotCut, p = g.player, t = sc.target(g.dragon, (this._t ??= { x: 0, y: 0, z: 0 }));
    strike ??= this.goes % 2 ? 'heavy' : 'light';
    const l = Math.hypot(t.x - p.position.x, t.z - p.position.z), near = l < (strike === 'heavy' ? 3.8 : 2.2), down = !(fin(g.dragon.position.y) > 0.05); // (not at one who hangs in the air: he waits till he is down)
    // (it is out; or he has been at it too long to reach him: some other time)
    if (!sc.power.n || (this.goT += dt) > 6) {
      this.goes++;
      this._walk();
      this.going = false;
      this.goT = 0;
      this.wait = 0.5;
      this.out = 2.2;
      return;
    }
    this.going = true;
    if (near) this._walk();
    else this._walk(t.x - p.position.x, t.z - p.position.z);
    if (near && down && this.wait <= 0 && (p.state === 'idle' || p.state === 'run' || p.state === 'sprint')) this.tap(strike === 'light' ? '@attack' : '@heavy', 0.6);
  }

  /** Out again after the blow, till there is room for his shots to be answered (`due`: s to the next). */
  _leave(dt, due, room = 8.5) {
    const t = this._t, q = this.game.player.position, on = (this.out -= dt) > 0 && due > 0.7 && Math.hypot(t.x - q.x, t.z - q.z) < room;
    if (on) this._walk(q.x - t.x, q.z - t.z);
    else {
      this.out = 0;
      this._walk();
    }
  }

  /** The direction keys nearest to the way (x, z), from the game's camera (it looks along -z); none: he stops. */
  _walk(x = 0, z = 0) {
    const l = Math.hypot(x, z) || 1, was = this.held;
    let on = '';
    if (z / l < -0.38) on += 'W';
    else if (z / l > 0.38) on += 'S';
    if (x / l < -0.38) on += 'A';
    else if (x / l > 0.38) on += 'D';
    if (on === was) return;
    this.held = on;
    for (const c of 'WASD') if (on.includes(c) !== was.includes(c)) this.key(`Key${c}`, on.includes(c));
  }

  tap(code, wait = 0.16) {
    if (this.tapT > 0 || this.holding) return;
    this.key(code, true);
    this.tapCode = code;
    this.tapT = 0.035;
    this.wait = wait; // (not again before this one has cut)
  }

  /** s until something of his is where the blade would meet it: of a `how` swing for a shot, a `great` one for the
   *  orb (`beam`: it is a beam's head, the orb or the next surge of a clash; `ray`: a beam that he has yet to let go). */
  next(how = 'light', great = how) {
    const g = this.game, sc = g.shotCut, o = (this._o ??= { t: Infinity, beam: false, ray: false });
    o.t = Infinity;
    o.beam = o.ray = false;
    if (sc.duel.on) {
      o.t = sc.duel.due;
      o.beam = true;
      return o;
    }
    if (sc.holding) return o; // (what he threw back is on its way: he stands in the end of his swing)
    const L = sc.shots, swing = how === 'charged' ? SWAT_FULL : how === 'heavy' ? SWAT : LIGHT[0], wide = great === 'charged' ? sc.nextCharge(CLEAVE) : great === 'heavy' ? sc.nextHeavy(HEAVY[0]) : LIGHT[0];
    for (let i = 0; i < L.n; i++) {
      const h = L.list[i];
      if (h.gone || h.eta === Infinity) continue;
      const t = sc.due(h.huge ? wide : swing, h);
      if (t < o.t) {
        o.t = t;
        o.beam = h.huge;
      }
    }
    // (a swing that goes out to a fast shot is begun before that shot is in the air: he reads the windup, as a player does)
    const T = swing !== LIGHT[0] ? L.thrown() : null;
    if (T && T.along > sc.T.swat.room) o.t = Math.min(o.t, Math.max(0, sc.due(swing, T)));
    const b = L.beamDue();
    if (b < o.t) {
      o.t = b;
      o.beam = o.ray = true;
    }
    return o;
  }

  /** s until the great orb leaves his raised arms; Infinity: he is not gathering one. */
  _orbIn() {
    const a = this.game.dragon?.brain?.act, b = a?.beats?.find?.((o) => o.def?.cast?.kind === 'lantern');
    return b && b.impact > a.t ? b.impact - a.t : Infinity;
  }

  /** The light a press would swing now (each of the chain has a windup of its own). */
  _nextLight(p) {
    const a = p.state === 'attack' ? p.atk : null, on = a?.def?.kind === 'light', next = on ? LIGHT[a.def.combo % LIGHT.length] : LIGHT[0];
    return this.game.shotCut.nextLight(on ? a.def : null, next) ?? next;
  }

  /** s from a press now to the blade's crossing (shotCut.js crossAt). */
  _lead(def) {
    const p = this.game.player, a = p.atk, sp = Math.max(0.1, fin(p._attackSpeed?.(), 1));
    let busy = 0;
    if (a && (p.state === 'attack' || p.state === 'heavy')) {
      const D = a.def;
      // (in a clash he is on guard again 0.1 s after a cut: duel.js)
      const after = this.game.shotCut.duel.on ? Math.min(0.1 + 1 / 60, fin(D.chain, 0) * D.recovery) : this.game.shotCut.chains(a) * D.recovery;
      busy = Math.max(0, D.windup + D.active + after - a.t) / sp;
    }
    return busy + this.game.shotCut.crossAt(def) / sp + 1 / 60;
  }

  /** `coming`: his throw has begun and nothing of it is in the air yet (a charge takes longer than a shot flies). */
  step(dt, { mode = 'light', beam = 'light', calls = Infinity, stops = Infinity, hoard = 10, strike, lull = this.lull } = {}, coming = false) {
    const g = this.game, sc = g.shotCut, p = g.player;
    if (!sc?.on || !p) return;
    if (this.tapT > 0) {
      this.tapT -= dt;
      if (this.tapT <= 0) this.key(this.tapCode, false);
    }
    this.wait -= dt;
    if (this.wardT > 0 && (this.wardT -= dt) <= 0) this.key('@block', false);
    const D = sc.duel, great = !D.on ? beam : D.phase === 'last' ? (D.called ? '' : 'light') : D.cuts >= stops ? '' : D.cuts >= calls ? 'heavy' : 'light';
    let how = mode === 'flow' ? 'light' : mode;
    const n = this.next(this.holding ? 'charged' : how, great);
    if (n.beam) how = great;
    if (n.beam && !how) return;
    if (n.beam && how === 'guard') {
      // (his guard up as it gets to him, and no sooner)
      if (!this.holding && n.t + this.err <= 0.07 && !(this.wardT > 0)) {
        this.key('@block', true);
        this.wardT = 0.3;
      }
      return;
    }
    // the air is clear and the sword is full: in, and let it out on him (and back to the shots if more of them come)
    const goes = mode === 'flow' && !coming && !sc.holding && (this.going ? n.t > 0.5 || p.state === 'attack' || p.state === 'heavy' : sc.power.n >= hoard && n.t > 1.4 && !sc.shots.n && !g.dragon.brain?.act && !(this.out > 0));
    if (goes) {
      this._go(dt, strike);
      return;
    }
    if (this.going) {
      this.going = false;
      this.goT = 0;
      this._walk();
      this.wait = 0;
    }
    if (this.out > 0) this._leave(dt, n.t, this.room || 8.5);
    else if (this.room > 0 && !coming && !sc.holding && !this.holding && n.t > 1.2 && this.wait <= 0 && (p.state === 'idle' || p.state === 'run')) {
      // (a swing that goes out to its shot leaves him nearer than he stood: back to where he was)
      const t = sc.target(g.dragon, (this._t ??= { x: 0, y: 0, z: 0 }));
      if (Math.hypot(t.x - p.position.x, t.z - p.position.z) < this.room - 0.9) this.out = 1.6;
    }
    // the charge: held while the shot is on its way, let go as it arrives
    if (this.holding) {
      if (n.t + this.err <= sc.crossAt(n.beam ? sc.nextCharge(CLEAVE) : SWAT_FULL) + 1 / 60) {
        this.key('@heavy', false);
        this.holding = false;
        this.wait = 0.3;
      } else if (n.t === Infinity && (this.idle += dt) > 3) this.reset();
      return;
    }
    if (((coming && mode === 'charged') || (great === 'charged' && this._orbIn() < 0.3)) && n.t > CHARGE.hold + 0.06 && this.wait <= 0) {
      this.key('@heavy', true);
      this.holding = true;
      this.idle = 0;
      return;
    }
    // (at full strength: his hand is on it before the throw, as it is of a player who means it)
    this.calm = n.t < Infinity || coming || sc.holding || g.dragon.bullets || g.dragon.mode !== 'foot' ? 0 : this.calm + dt;
    if ((this.then ?? mode) === 'charged' && this.calm > lull && this.wait <= 0 && !(this.out > 0) && (p.state === 'idle' || p.state === 'run')) {
      this.key('@heavy', true);
      this.holding = true;
      this.idle = this.calm = 0;
      return;
    }
    if (n.t === Infinity) return;
    if (how === 'charged') {
      // (long enough for the hold to become a charge, and for its swing)
      const full = CHARGE.hold + 0.06 + sc.crossAt(n.beam ? sc.nextCharge(CLEAVE) : SWAT_FULL);
      if (this.wait <= 0 && n.t < 2.2 && n.t > full) {
        this.key('@heavy', true);
        this.holding = true;
        this.idle = 0;
        return;
      }
      if (n.t > full) return;
      how = 'light'; // (no time for one: cut it)
    }
    if (this.wait > 0) return;
    const def = how === 'heavy' ? (n.beam ? sc.nextHeavy(HEAVY[0]) : SWAT) : this._nextLight(p);
    const lead = this._lead(def), late = n.ray ? sc.T.duel.comes - 0.02 : 0; // (his beam waits on a swing: the blade is there as its head is)
    if (n.t + late + this.err <= lead - 0.02) this.tap(how === 'heavy' ? '@heavy' : '@attack', lead + 0.03);
  }
}
