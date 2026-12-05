import { CLASH_GUST } from './clashGustTuning.js';
import { LetterBatch } from './letterBatch.js';
import { BLOW } from '../breakTuning.js';

// THE CLASH GUST (`?gust=0|a|b`; default a, the owner's pick 2026-12-05; ADR-clash-gust): a big clash pushes the air.
// A parry, a perfect parry, the trade clash, the blade lock's crossing and its end, the hero's charged cut
// landing and a big blast on the ground (the black blow's impact) each send a RING of air out from the contact:
// a ring front in the wind's own slots (wind.front({ ring: true }), world/life/windRing.js). The grass flattens
// in an expanding circle, the trees, the bamboo and what hangs lean away as it passes, the litter, the smoke,
// the fire and the hero's cloth are blown outward (they all read the wind already). It starts ON the contact,
// at full strength (the owner: effects subtle AND immediate, no line before it), and changes no colour.
// Its strength by the moment's kind (clashGustTuning.js): a plain parry small, a perfect parry, a clash, a lock
// and a blast bigger; the clash dance's run (ADR-247) adds to each parry of it.
//   a   the air alone (what already reads the wind answers it): the default, the owner's pick (2026-12-05),
//       at the strength filmed ("as it is")
//   b   a, and clumps of tiny faint dust letters thrown out on the ring's edge (LetterBatch, STYLE "The living
//       world"): for floors with no grass. Turned down by the owner ("a is enough"), kept behind the switch
//   0   none (the game before)
//
// A LAYER of the living world (life.js THE CONTRACT; piece 'wind'): it hears the fight's events (player:parry,
// combat:clash, player:lock, player:hitDragon) and the world's blows (life.impact), and does nothing at all with
// the switch at 0 or the wind off: no ring, no letter, no uniform. Its letters' batch is made on the first ring
// of `b` (life.build). Never Math.random (life.rand); no allocation per frame; never throws.
//
//   life.clashGust.ring(x, z, kind, k)   send one (the Lab; the events call it): kind a row of CLASH_GUST.kinds,
//                                        k a factor on its strength. Returns the wind's slot, or -1
//   life.clashGust.stat                  { rings, merged, last } (the tests)

const OPTS = ['0', 'a', 'b'];
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
/** what a page with no `?gust=` gets: a, the owner's pick (2026-12-05). The headless sims (no `location`)
 *  get 0, so a suite that does not ask for the gust runs as before (tests/integration/life/gust.mjs sets it). */
export const GUST_DEFAULT = typeof location === 'undefined' ? '0' : 'a';
/** The switch (the Lab cycles it). */
export const GUST = { opts: OPTS, mode: OPTS.includes(q('gust')) ? q('gust') : GUST_DEFAULT };
export const gustMode = () => GUST.mode;
export const setGust = (m) => (GUST.mode = OPTS.includes(String(m)) ? String(m) : GUST_DEFAULT);

/** Glyphs this module prints (tests/glyphcheck.mjs reads every *_GLYPHS list). */
export const CLASH_GUST_GLYPHS = ['.', ',', "'", '`', ':', '~'];

const TAU = Math.PI * 2;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** dust rings at once (each its own share of the letters) */
const DUST_RINGS = 4;
/** fields of one dust letter: angle, lag, y, alpha, glyph column, phase */
const DL = 6;

export class ClashGust {
  constructor(life) {
    this.life = life;
    this.stat = { rings: 0, merged: 0, last: null };
    this._recent = { t: -1e9, x: 0, z: 0, slot: -1 };
    this._o = { ring: true, x: 0, z: 0, strength: 1, reach: 8, r0: 0.6, speed: 14, vmin: 2.5, slow: 0.5, tail: 2.2, lead: 0.7, air: 3.4, grass: 2.6 };
    // the dust (`b`): a batch made on first use, its rings, and each letter's numbers
    this._db = undefined;
    this._dr = Array.from({ length: DUST_RINGS }, (_, i) => ({ i, on: false, x: 0, z: 0, pos: 0, speed: 0, end: 1, age: 0, n: 0, s: 1 }));
    this._dl = null;
    this._per = 0;
    this._col = [0, 0, 0];
    const ev = life.game?.events;
    if (ev?.on) {
      ev.on('player:parry', (d) => this._parry(d));
      ev.on('combat:clash', (d) => this._at(d?.x, d?.z, d?.heavy || d?.crush ? 'clashHeavy' : 'clash', 1));
      ev.on('player:lock', (d) => {
        const ph = d?.phase;
        if (ph === 'start') this._mid('lock');
        else if (ph === 'won' || ph === 'lost') this._mid('lockEnd');
      });
      ev.on('player:hitDragon', (d) => {
        if (d?.kind === 'cleave' && !d.guarded) this._at(d.point?.x, d.point?.z, 'cleave', 1);
      });
    }
    life.action('gust ring', () => {
      const h = this.life.hero, P = this.life.game?.player;
      const yaw = fin(P?.yaw) ? P.yaw : Math.PI;
      this.ring(h.x + Math.sin(yaw) * 0.9, h.z + Math.cos(yaw) * 0.9, 'perfect', 1, true);
    }, "the clash gust (?gust=): a perfect parry's ring of air from in front of the hero");
    life.action('gust mode', () => setGust(OPTS[(OPTS.indexOf(GUST.mode) + 1) % OPTS.length]), 'cycle ?gust= 0 (off) / a (the air) / b (the air and its dust)');
  }

  _live() {
    return GUST.mode !== '0' && this.life.on('wind');
  }

  /** A parry: its kind, the clash dance's run on top, at the crossing (or a stride in front of the hero). */
  _parry(d) {
    if (!d || d.light || !this._live()) return;
    const kind = d.perfect ? 'perfect' : d.tell === 'blue' ? 'blue' : 'parry';
    const R = CLASH_GUST.run, run = fin(d.clash) ? Math.max(0, d.clash - 1) : 0;
    const k = 1 + Math.min(R.max, R.step * run);
    if (fin(d.x) && fin(d.z)) this._at(d.x, d.z, kind, k);
    else this._front(kind, k);
  }

  _at(x, z, kind, k) {
    if (!this._live()) return;
    if (fin(x) && fin(z)) this.ring(x, z, kind, k);
    else this._front(kind, k);
  }

  /** a stride in front of the hero (no point was given) */
  _front(kind, k) {
    const P = this.life.game?.player, p = P?.position;
    if (!p || !fin(p.x + p.z)) return;
    const yaw = fin(P.yaw) ? P.yaw : 0;
    this.ring(p.x + Math.sin(yaw) * 0.9, p.z + Math.cos(yaw) * 0.9, kind, k);
  }

  /** between the hero and the boss (the blade lock) */
  _mid(kind) {
    if (!this._live()) return;
    const p = this.life.game?.player?.position, b = (this.life.game?.boss ?? this.life.game?.dragon)?.position;
    if (p && b && fin(p.x + p.z + b.x + b.z)) this.ring((p.x + b.x) / 2, (p.z + b.z) / 2, kind, 1);
    else this._front(kind, 1);
  }

  /** world.impact / groundBlow (life.impact): a big blast pushes its ring. */
  impact(x, z, r, power, o) {
    const B = CLASH_GUST.kinds.blast;
    if (!this._live() || o?.kind !== BLOW.BLAST || !(power >= B.min)) return;
    this.ring(x, z, 'blast', 1);
  }

  /** Send a ring of `kind` from (x, z). `lab`: the Lab's button (any switch but the wind off). */
  ring(x, z, kind = 'parry', k = 1, lab = false) {
    if (!(lab ? this.life.on('wind') : this._live())) return -1;
    const K = CLASH_GUST.kinds[kind];
    const W = this.life.wind;
    if (!K || !fin(x) || !fin(z) || typeof W?.front !== 'function') return -1;
    const s = K.s * (fin(k) ? Math.max(0, k) : 1);
    const t = this.life.t, M = CLASH_GUST.merge, rc = this._recent;
    // (the same moment twice: a parry that crosses into a blade lock makes its ring stronger, not a second)
    const F = rc.slot >= 0 ? W.fronts?.[rc.slot] : null;
    if (F?.on && F.ring && t - rc.t <= M.t && Math.hypot(x - rc.x, z - rc.z) <= M.r) {
      F.strength = Math.max(F.strength, Math.min(3, s));
      F.end = Math.max(F.end, K.reach);
      F.speed = Math.max(F.speed, K.speed);
      this.stat.merged++;
      this._dustMerge(s, K.reach, K.speed);
      return rc.slot;
    }
    const R = CLASH_GUST.ring, o = this._o;
    o.x = x;
    o.z = z;
    o.strength = s;
    o.reach = K.reach;
    o.speed = K.speed;
    o.r0 = R.r0;
    o.vmin = R.vmin;
    o.slow = R.slow;
    o.tail = R.tail;
    o.lead = R.lead;
    o.air = R.air;
    o.grass = R.grass;
    const slot = W.front(o);
    if (slot < 0) return -1;
    rc.t = t;
    rc.x = x;
    rc.z = z;
    rc.slot = slot;
    this.stat.rings++;
    this.stat.last = { kind, x, z, s, slot, t };
    if (GUST.mode === 'b') this._dustBorn(x, z, s, K.reach, K.speed);
    return slot;
  }

  // ---- the dust (`b`)

  _batch() {
    if (this._db !== undefined) return this._db;
    this._db = null;
    const L = this.life, D = CLASH_GUST.dust;
    if (!L.game?.U) return null;
    try {
      this._per = Math.floor(D.max / DUST_RINGS);
      this._dl = new Float32Array(DUST_RINGS * this._per * DL);
      this._db = L.build(() => new LetterBatch(L.game, DUST_RINGS * this._per, CLASH_GUST_GLYPHS.join(''), { rand: () => L.rand() }));
      this._gcol = CLASH_GUST_GLYPHS.map((c) => this._db.col(c));
      this._db.mesh.visible = !this._hidden;
      L.game.pipeline?.registerParticles?.(this._db);
    } catch {
      this._db = null;
    }
    return this._db;
  }

  _dustBorn(x, z, s, reach, speed) {
    if (!this._batch()) return;
    const L = this.life, D = CLASH_GUST.dust, R = CLASH_GUST.ring;
    let c = null;
    for (const r of this._dr) {
      if (!r.on) {
        c = r;
        break;
      }
      if (!c || r.pos / r.end > c.pos / c.end) c = r;
    }
    const q = Math.max(0.3, Math.min(1, L.quality)) * Math.min(1.5, L.k);
    const clumps = Math.max(2, Math.min(D.cap, Math.round(L.range(D.clumps[0], D.clumps[1]) * s * q)));
    const n = Math.min(this._per, clumps * D.per);
    c.on = true;
    c.x = x;
    c.z = z;
    c.pos = R.r0;
    c.speed = speed;
    c.end = reach;
    c.age = 0;
    c.s = s;
    c.n = n;
    const l = this._dl, g = this._gcol, a0 = L.range(0, TAU);
    for (let j = 0, o = c.i * this._per * DL; j < n; j++, o += DL) {
      // each letter in a clump: the clumps spaced round the ring (a little uneven), the letters spread along it
      const cl = j % clumps, arcHalf = D.arc / Math.max(1, reach) * 0.5 * (1 + 0.6 * L.rand());
      l[o] = a0 + ((cl + 0.3 * (L.rand() - 0.5)) / clumps) * TAU + (L.rand() + L.rand() - 1) * arcHalf * TAU * 0.5;
      l[o + 1] = L.range(D.lag[0], D.lag[1]);
      l[o + 2] = L.range(D.y[0], D.y[1]);
      l[o + 3] = D.alpha * L.range(0.45, 1);
      l[o + 4] = g[Math.floor(L.rand() * g.length)] ?? 0;
      l[o + 5] = L.range(0, TAU);
    }
  }

  _dustMerge(s, reach, speed) {
    // (the newest dust ring takes the stronger moment's reach and pace)
    let c = null;
    for (const r of this._dr) if (r.on && (!c || r.age < c.age)) c = r;
    if (!c) return;
    c.end = Math.max(c.end, reach);
    c.speed = Math.max(c.speed, speed);
    c.s = Math.max(c.s, s);
  }

  _dustGo() {
    for (const r of this._dr) r.on = false;
    this._db?.empty?.();
  }

  update(dt) {
    const b = this._db;
    if (!b) return;
    if (GUST.mode !== 'b' || !this.life.on('wind') || this._hidden) {
      if (b.count || this._dr.some((r) => r.on)) this._dustGo();
      return;
    }
    if (!fin(dt) || !(dt > 0)) return;
    if (!b.count && !this._dr.some((r) => r.on)) return;
    dt = Math.min(dt, 0.1);
    const L = this.life, D = CLASH_GUST.dust, R = CLASH_GUST.ring, H = L.hero, hc = D.heroClear;
    const gy = L.set?.groundY ?? 0, l = this._dl, per = this._per, col = this._col;
    const wc = L.wind?.T?.wisps?.color ?? D.color;
    let any = false;
    b.begin();
    for (const c of this._dr) {
      if (!c.on) continue;
      // (the same motion as the ring's air, windRing.js ringStep)
      c.age += dt;
      c.pos += c.speed * dt;
      c.speed = R.vmin + (c.speed - R.vmin) * Math.exp(-dt / R.slow);
      const u = c.pos / c.end;
      if (!(u < 1)) {
        c.on = false;
        continue;
      }
      any = true;
      const env = Math.pow(1 - u, 1.2) * smooth(0, 0.04, c.age) * Math.min(1.2, 0.55 + 0.25 * c.s);
      const lift = D.rise * Math.min(1, u * 1.6);
      for (let j = 0, o = c.i * per * DL; j < c.n; j++, o += DL) {
        const r = c.pos - l[o + 1] * (0.4 + 0.6 * u);
        if (!(r > 0.2)) continue;
        const a = l[o], ph = l[o + 5];
        const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        let al = l[o + 3] * env * (0.8 + 0.2 * Math.sin(c.age * 9 + ph));
        const dx = x - H.x, dz = z - H.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < hc[1]) al *= smooth(hc[0], hc[1], d);
        if (!(al > 0.01)) continue;
        const sh = 0.85 + 0.3 * Math.sin(ph * 2.7);
        col[0] = wc[0] * sh;
        col[1] = wc[1] * sh;
        col[2] = wc[2] * sh;
        b.put(x, gy + l[o + 2] + lift * (0.5 + 0.5 * Math.sin(ph)), z, D.size, l[o + 4], 0, col, al);
      }
    }
    b.end();
    if (!any && b.count) b.empty();
  }

  clear() {
    this._recent.slot = -1;
    this._dustGo();
  }

  setVisible(on) {
    this._hidden = !on;
    if (this._db?.mesh) this._db.mesh.visible = !!on;
  }

  takes() {
    return false;
  }
}
