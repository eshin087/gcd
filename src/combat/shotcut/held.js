// A beam of a boss who has no clash of his own, on the hero's blade (ADR-shot-cut): Halcyon's stare, the False Saint's palm and his core, the Fox's Howl, Bai
// Wuji's Null. Tian Lei's are held by their own code (ascendant/kiBeam.js: its host contract is written in duel.js); this keeps the same contract for all the others,
// so that a beam's own file asks one question before it strikes the hero, and stands aside while the answer is yes:
//   this.held = new HeldBeam(d, { palm(out), stop(), reels(D) });
//   if (this.held.frame(dt)) return;                                          // on his steel, or on its way home: his move stands still
//   ... the hero is in it, and it has not struck him yet ...
//   if (this.held.asks(p, { big, w, damage, kb, beat })) return;             // held now, or his swing is on its way and its head waits on it
// `palm(out)`: where it leaves him; `stop()`: his own beam is out (cut off, thrown back, or poured over him: duel.js draws that); `reels(D)`: true: he has
// taken it home in a way of his own; `home`: it is thrown back at where it leaves him, not at his chest (the Fox's Howl: down its throat); `tone()`: the
// palette it burns in, where that is not the void slot's now; `fire`: the fire field's kind of its bursts. A clash never turns the beam: it lies from the palm to where the hero stood as it came.
import { wrapAngle } from '../../core/math.js';
import { DEFENSE } from '../rules.js';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class HeldBeam {
  constructor(d, o) {
    this.d = d;
    this.o = o;
    this.on = false;
    this.waits = false; // its head waited on his swing, this frame
    this.waitT = 0; // s of that so far
    this.act = this.by = null;
    this.holdT = 0;
    this.dx = 0;
    this.dz = 1;
    this.offer = { kind: 'beam', big: false, w: 1, fire: o.fire ?? 2, damage: 0, kb: 0, dx: 0, dz: 1, how: '' };
    this._p = { x: 0, y: 0, z: 0 };
    this._m = { x: 0, y: 0, z: 0 };
  }

  /** The palette it burns in (shotCut.js paints the clash in it), or null: his own. */
  tone() {
    return this.o.tone?.() ?? null;
  }

  /** It goes home to where it leaves him: that place, or null: his chest. */
  cutAim(out) {
    return this.o.home ? this.cutPalm(out) : null;
  }

  get sc() {
    const s = this.d.game.shotCut;
    return s?.on ? s : null;
  }

  reset() {
    this.on = this.waits = false;
    this.waitT = 0;
    this.act = this.by = null;
  }

  /** The hero stands in it. 0: nothing of his is in its way; 1: its head waits on his swing; 2: he holds it. */
  asks(p, { big = false, w = 1, damage = 0, kb = 4, beat = null }) {
    const sc = this.sc, d = this.d, act = d.brain?.act, o = this.offer;
    this.waits = false;
    if (!sc || !act || !p?.alive || !p.position) return 0;
    const h = this.cutPalm(this._p);
    if (this.by !== act) {
      // (its line: from here to him, whichever way he steps after)
      const x = p.position.x - h.x, z = p.position.z - h.z, l = Math.hypot(x, z) || 1;
      this.by = act;
      this.waitT = 0;
      this.dx = x / l;
      this.dz = z / l;
    }
    o.big = big;
    o.w = w;
    o.damage = damage;
    o.kb = kb;
    o.dx = this.dx;
    o.dz = this.dz;
    this.beat = beat;
    if (big && p.blocking && p.time - fin(p.rmb?.parryT, -9) <= DEFENSE.parryWindow && Math.abs(wrapAngle(Math.atan2(-o.dx, -o.dz) - p.yaw)) <= DEFENSE.parryArc * 0.5 && sc.meetGuard(this, p, o)) return 2;
    const r = sc.meetBeam(this, p, o);
    if (r === true) return 2;
    if (r !== 'wait') return 0;
    this.waits = true;
    this.waitT += Math.max(0, fin(d.game.dt, 1 / 60));
    d.yaw = Math.atan2(this.dx, this.dz);
    // (drawn on its way to the steel, there as that is)
    const m = this._m, u = Math.max(sc.comes(p, m), 0.08), y = big ? sc.duel.level : h.y, s = big ? (m.x - h.x) * this.dx + (m.z - h.z) * this.dz : 0;
    if (big) sc.runs(h.x, y, h.z, h.x + this.dx * s * u, y, h.z + this.dz * s * u, true);
    else sc.runs(h.x, h.y, h.z, h.x + (m.x - h.x) * u, h.y + (m.y - h.y) * u, h.z + (m.z - h.z) * u);
    return 1;
  }

  /** Each frame of his, after his brain: true while it is held or thrown back: his move stands still in it. */
  frame() {
    this.waits = false;
    if (!this.on) return false;
    const d = this.d, sc = d.game.shotCut, D = sc.duel, b = sc.back, held = D.on && D.host === this, thrown = b.on && b.host === this;
    if ((!held && !thrown) || d.brain.act !== this.act || d.mode !== 'act') {
      if (held) D.drop();
      if (thrown) b.host = null;
      this._out();
      return false;
    }
    this.act.t = this.holdT; // (the brain has just run it on)
    d.yaw = Math.atan2(this.dx, this.dz);
    const rig = d.game.cameraRig, q = d.game.player.position;
    rig?.keep?.(d.position.x, fin(d.position.y) + 1.2, d.position.z, 1.6, true);
    rig?.keep?.(q.x, 1, q.z, 1.6, true);
    return true;
  }

  _out() {
    this.on = false;
    this.act = null;
    this.o.stop?.();
  }

  // ---------------------------------------------------------------- the clash's host (duel.js)
  cutPalm(out) {
    this.o.palm(out);
    const q = this.d.position;
    out.x = fin(out.x, q.x);
    out.y = fin(out.y, 1.3);
    out.z = fin(out.z, q.z);
    return out;
  }

  cutBegin() {
    const d = this.d, a = d.brain?.act, b = this.beat;
    if (!a || d.mode !== 'act' || d.broken) return false;
    this.on = true;
    this.waits = false;
    this.act = a;
    this.holdT = b ? Math.max(b.impact + 1e-3, Math.min(a.t, fin(b.end, a.t + 0.1) - 0.1)) : a.t;
    d.game.fx?.astra?.pass?.('@boss')?.sig?.beams?.reset?.(); // (nothing remembered of it is drawn under the one on the blade)
    return true;
  }

  cutGather() {
    this.d.game.world?.forest?.ambience?.flare?.(0.6);
  }

  cutThrow() {
    this.d.game.world?.forest?.ambience?.flare?.(1);
  }

  cutEnd(D, how) {
    const d = this.d;
    if (!this.on || how === 'back') return;
    this._out();
    if (d.mode === 'dying' || d.mode === 'dead' || d.broken || d.mode === 'broken') return;
    if (how === 'home') {
      d.emit?.('dragon:stagger');
      if (this.o.reels?.(D)) return;
      if (d.brain.startReact('reeling') && D.back > 0) d.brain.react.travel = 0; // (it carries him back with it: shotCut.js _driven)
      return;
    }
    d.brain._toFoot?.(0.6);
  }
}
