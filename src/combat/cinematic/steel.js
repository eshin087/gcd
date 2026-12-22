import {
  sin,
  cos,
  min,
  max,
  hypot,
  abs,
  floor,
  sqrt,
  PI,
  tau,
  atan2,
  rand,
  out,
  gate,
  soft,
  sat,
  wave,
  spin,
  fract,
  empty,
  ok,
  tent,
  lerp,
  v3,
  validNumber,
} from './pen.js';
import {
  FIRE,
  VOID,
  GOLD,
  JADE,
  MOON,
  CODE,
  PEARL,
  IVORY,
  GLARE,
  RUBY,
  BLUE,
  RED,
  SAINT,
  IRON,
  STEEL,
  DUSK,
  EDGE,
  FLAME,
  DIGITS,
  CHIP,
  MIST,
  BEAD,
  RAY,
  RIFT,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';

import { comboMode } from './form.js';
import { DIM } from '../../entities/player/heroDims.js';

const frame = () => ({ base: v3(), tip: v3(), body: v3(), at: -20, step: 0, stroke: 0 });
function edge(p, z, result) {
  const m = (p.rig?.blade ?? p.rig?.sword)?.matrixWorld;
  if (!m) return result.copy(p.position);
  return result.set(0, 0, z).applyMatrix4(m);
}

// Read only the drawn steel and the last completed pose. Weapon hit tests
// deliberately use a longer segment. Advancing a rig here, or extending the
// trail to the gameplay hit radius, would make a new pose inaccurate.
export class HeroPose {
  constructor() {
    this.past = Array.from({ length: 32 }, frame);
    this.now = frame();
    this.reset();
  }
  reset() {
    this.n = 0;
    this.step = 0;
    this.now.at = -20;
    this.who = null;
    this.stroke = 0;
    this.kind = '';
    this.attack = null;
    this.start = -20;
    this.name = null;
    this.was = null;
    this.plunge = null;
    this.action = null;
  }
  update(s) {
    const p = s.p,
      prior = this.now;
    if (this.who !== p) {
      this.reset();
      this.who = p;
    }
    if (prior.at >= 0 && s.now - prior.at >= 1 / 91) {
      const i = min(this.n, this.past.length - 1),
        next = this.past[i];
      for (let j = i; j > 0; j--) this.past[j] = this.past[j - 1];
      this.past[0] = prior;
      this.now = next;
      this.n = i + 1;
    }
    const f = this.now,
      a = p.atk,
      k = a?.def,
      name = k?.name;
    if (a !== this.attack || name !== this.name || (a && this.age > a.t + 0.001)) {
      this.start = s.now;
      this.stroke++;
      this.was = this.name;
      this.attack = a;
      this.name = name;
    }
    if (this.action !== p.state) {
      this.step++;
      this.action = p.state;
    }
    this.age = a?.t ?? 0;
    this.at = this.age - (k?.windup ?? 0);
    this.span = k?.active ?? 0;
    this.kind = k?.kind;
    f.body.copy(p.position);
    edge(p, DIM.bladeBase, f.base);
    edge(p, DIM.drawnTip, f.tip);
    if (!ok(f.base) || !ok(f.tip)) {
      f.tip.copy(f.body);
      f.base.copy(f.body);
    }
    if (this.n && (prior.body.distanceToSquared(f.body) > 10 || prior.tip.distanceToSquared(f.tip) > 18)) this.n = 0;
    f.at = s.now;
    f.step = this.step;
    f.stroke = this.stroke;
    this.drawn = !!(p.rig?.loadout?.weapon ?? p.rig?.sword) && f.tip.distanceToSquared(f.base) > 0.007;
    // Explicitly record the current action's address for mixed versions.
    this.key = heroKey(p);
    this.clip = (p.anim?.atkDef === k ? p.anim.atkAnim : k?.anim)?.clip;
    this.cut = k ? cutKey(p) : null;
    this.plunge = p.state === 'plunge' ? p.pl : null;
  }
  trail(s, tone, kind, width, h, life = 0.116, detail = 6, mix = 0.97, loose = false, skip = 0) {
    if (!this.drawn || !this.n || h < 0.06 || !s.left) return;
    let b = this.now,
      k = 0;
    const end = min(this.n, 1 + detail * 2);
    for (let j = 0; j < end && s.left && k < detail; j++) {
      const a = this.past[j],
        age = s.now - a.at;
      if (age >= life || (!loose && a.stroke !== this.stroke)) break;
      if (j < skip) {
        b = a;
        continue;
      }
      if (a.tip.distanceToSquared(b.tip) < 0.00043) continue;
      const next = max(0, 1 - age / life),
        now = 1 - (s.now - b.at) / life;
      const p = mix === 1 ? b.tip : s.mix(b.base, b.tip, mix),
        q = mix === 1 ? a.tip : s.mix(a.base, a.tip, mix);
      s.line(p, q, tone, kind, width * now, h * now, width * next, h * next, j);
      b = a;
      k++;
    }
  }
}
// The animator is the authority on the chosen variant. Read the choice once
// on each frame so a substituted clip (or Phase 2 animation) remains aligned.
const quickLights = ['', 'quick-L', 'quick-LL', 'quick-LLL', 'quick-LLLL', 'quick-LLLLL'];
const heavies = {
  piercingGale: 'gcd-heavy0',
  risingCrescent: 'gcd-heavy1',
  horizonCleave: 'gcd-heavy2',
  mountainSplitter: 'gcd-heavy3',
  earthbreaker: 'gcd-heavy4',
  sprintSlash: 'gcd-sprint',
  rollCut: 'gcd-roll',
  oneBreath: 'gcd-draw',
};
const byForm = { a: [], b: [], c: [], d: [] },
  classic = [];
for (let i = 1; i <= 5; i++) {
  for (const id in byForm) byForm[id][i] = 'gcd-' + (id === 'a' ? 'iai' : id) + i;
  classic[i] = Array.from({ length: 3 }, (_, j) => 'gcd-l' + i + 'v' + j);
}
export function cutKey(p) {
  const a = p.atk,
    d = a?.def;
  if (!d) return null;
  if (!a.rip && !a.exec && !a.killDash && d.name !== 'oneBreath') {
    if (d.name === 'piercingGale') return a.runningHeavy ? 'quick-RH' : 'quick-H';
    if (d.name === 'risingCrescent') return 'quick-HH';
    if (d.name === 'rollCut') return 'gcd-roll';
    if (d.name === 'sprintSlash') return 'gcd-sprint';
    if (d.motionSpan && d.combo >= 1 && d.combo <= 5) return quickLights[d.combo];
  }
  if (d.name === 'cleave') return a.charge >= 0.975 ? 'gcd-cleave' : 'gcd-charge';
  if (d.name === 'riposteCut') return 'fx-parryBlue';
  if (heavies[d.name]) return heavies[d.name];
  const id = comboMode(),
    i = d.combo,
    am = p.anim;
  if (!i || i > 5) return null;
  const clip = (am?.atkDef === d ? am.atkAnim : d.anim)?.clip;
  if (id === 'a' && i === 3 && clip === 'risingSlash') return 'gcd-iai3-rise';
  if (byForm[id]) return byForm[id][i];
  let j = am?.atkVar || 0;
  if (!d.variants?.length) {
    if (i === 5) j = (d.anim?.hop ?? 0.26) < 0.18 ? 1 : 0;
    else
      j =
        clip === 'drawCut' || clip === 'flatBackhand' || clip === 'risingWhirl' || clip === 'risingThrust'
          ? 1
          : clip === 'risingSlash' || clip === 'fallingBackhand' || clip === 'lowSweep'
            ? 2
            : 0;
  }
  return classic[i]?.[j];
}
const arts = {
  passing: 'gcd-passing',
  falling: 'gcd-falling',
  rising: 'gcd-rising',
  thrust: 'gcd-thrust',
  skyfall: 'gcd-skyfall',
  severing: 'gcd-severing',
  heavensplit: 'gcd-heavensplit',
  riposte: 'gcd-riposte',
  counter: 'gcd-counter',
};
export function artKey(f) {
  if (f.counter && f.n === 3) return 'fx-flare';
  if (f.art === 'riposte') {
    if (f.n === 3) return 'gcd-riposte3';
    if (f.n === 7) return 'gcd-riposte7';
  }
  if (!f.riposte && f.n === 7) return 'gcd-art-max';
  return arts[f.art];
}
export function drawn(p, out) {
  return edge(p, DIM.drawnTip, out);
}
export function heroKey(p) {
  const a = p.atk;
  if (a?.killDash) return 'fx-killDash';
  if (a?.exec) return 'execute';
  if (p.state === 'plunge') return p.pl.exec ? 'gcd-execute' : 'gcd-plunge';
  if (a?.rip?.db || p.db?.phase === 'combo')
    return p.db.blue || p.db.tell === 'blue' ? 'gcd-deathblowBlue' : p.db.n > 4 ? 'gcd-deathblow7' : 'gcd-deathblow3';
  if (p.state === 'dead' || p.alive === false) return 'fx-death';
  return null;
}

// Tick-time contact. The actor can step several metres or advance to a
// different attack before the next display update. Save the contact, the
// true entry direction and the attack identity at the moment of the event.
export function impact(app, e, q, p) {
  if (!q) return;
  const k = heroKey(p),
    db = p.db;
  q.move = k;
  q.cascade = k === 'gcd-plunge' && e.kind === 'plunge' && p.flurry?.pending && p.flurry.art === 'skyfall';
  q.last = !!(p.atk?.rip?.db && db.i + 1 === db.n);
  q.n = q.last || p.atk?.rip?.db ? db.i + 1 : 0;
  q.count = q.n ? db.n : 0;
  q.crit = !!e.crit;
  q.cut = p.atk?.def?.name;
  q.key = cutKey(p);
  q.clip = p.anim?.atkAnim?.clip;
  q.heavy = !!e.heavy;
  q.style = e.kind;
  q.weight = e.weight;
  q.charge = p.atk?.charge ?? 0;
  q.index = e.combo ?? 0;
  q.wall = p.state === 'bounce' || p.state === 'bounced';
  q.bare = !!e.bare;
  q.force = e.damage ?? 0;
  const life = app.sig.life.latest();
  if (life.name === 'death' && abs(life.at - q.at) < 0.00001 && !q.n) q.move = k === 'fx-killDash' ? k : 'fx-lastcut';
  const flow = p.flurry;
  if (flow?.on && (e.kind === 'flurry' || e.kind === 'plunge')) {
    q.art = flow.art;
    q.index = flow.i;
    q.count = flow.n;
    q.key = artKey(flow);
    q.yaw = atan2(flow.d.x, flow.d.z);
    q.peak = !!e.heavy;
    q.rapid = !q.peak && flow._stormStep(flow.i) > 0;
    if (flow.chain && flow.i < flow.cuts) flow._onPath(q.p);
    if (q.peak) {
      q.life = 0.74;
      q.trough.copy(flow.A);
      if (flow.art === 'falling' || flow.art === 'heavensplit') {
        const h = app.pen.hero,
          high = h.now.tip;
        if (ok(high)) q.trough.copy(high);
        for (let j = 0; j < min(7, h.n); j++) {
          const b = h.past[j];
          if (h.now.at - b.at > min(0.072, flow.t)) break;
          if (b.tip.y > q.trough.y && b.tip.distanceToSquared(high) < (flow.art === 'heavensplit' ? 81 : 12.25))
            q.trough.copy(b.tip);
        }
      }
    }
  }
  if (e.kind === 'plunge' && !q.art) {
    const v = app.entry;
    if (v && v.at === app.clock) q.p.copy(v.point);
    if (!q.cascade && app.id === 'cinderwood') q.trough.copy(app.game.dragon.rig.pt.head);
    q.yaw = atan2(p.pl.dx, p.pl.dz);
  }
  edge(p, DIM.bladeBase, q.to);
  if (!ok(q.to)) q.to.copy(q.p);
  const tip = edge(p, DIM.drawnTip, app.edgeTip);
  q.vx = tip.x - q.to.x;
  q.vy = tip.y - q.to.y;
  q.vz = tip.z - q.to.z;
  if (!validNumber(q.vx + q.vy + q.vz)) q.vx = q.vy = q.vz = 0;
  const f = app.pen.hero.now;
  q.dx = q.to.x + q.vx - f.tip.x;
  q.dy = q.to.y + q.vy - f.tip.y;
  q.dz = q.to.z + q.vz - f.tip.z;
  const l = hypot(q.dx, q.dy, q.dz);
  if (l > 0.018 && l < 3.37) {
    q.dx /= l;
    q.dy /= l;
    q.dz /= l;
  } else {
    const d = max(0.01, hypot(q.vx, q.vy, q.vz));
    q.dx = q.vx / d;
    q.dy = q.vy / d;
    q.dz = q.vz / d;
  }
  if (q.cut === 'mountainSplitter' || q.cut === 'earthbreaker') q.life = 1.061;
  if (e.kind === 'execute' || e.kind === 'plunge' || q.last || q.move === 'fx-lastcut') q.life = 1.19;
  return q;
}
