import { mulberry32 } from '../core/rng.js';

// THE REFERENCE'S HITS (ADR-kill-frame; the owner's Unity VFX clip, 2026-12-04, "show me a clip to see if i like
// it"). Two looks for the hero's blows that land on a boss, each behind its own switch, off by default:
//
//   ?bigHit=a     A STARBURST AND RINGS on a big hit (a heavy, the combo's finisher, a charged blow): a small
//                 white star of sharp rays at the contact, two thin rings that open round him in the picture's
//                 plane, tilted and turning, and a few dark red drops. Small and quick on purpose (the owner
//                 found the death blow's first starburst "way too messy, big").
//   ?crescent=a   CRESCENTS: a heavy blow that lands draws a FIRE CRESCENT through him (a thick arc of flame
//                 along the swing's side, licking as it cools); a light blow draws one or two thin CYAN
//                 crescents round him at a slant, so a light string reads as a flurry of crescents. (The owner
//                 turned the curved arcs into straight lines on 2026-11-26, ADR-240: these come on top of the
//                 line, behind a switch, as the reference draws them.)
//
// Heat in the fire field (fire for the crescent, steel for the rays, the rings and the cyan crescents, dyed
// cyan by a tint zone round him); the drops are glyph particles about a cell in size. Listens to
// `player:hitDragon` (a guarded or shard hit draws nothing; the death blow is the kill frame's). Seeded, never
// Math.random; no allocation per frame; never throws.

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
const OPTS = ['0', 'a'];
const pick = (v) => (OPTS.includes(v) ? v : '0');
// the burst's looks (the owner liked `a`, 2026-12-04, and asked for "a few more variations"): BURSTS below
const BIG_OPTS = ['0', 'a', 'b', 'c', 'd', 'e'];
const pickBig = (v) => (BIG_OPTS.includes(v) ? v : '0');
/** The switches (the Lab cycles them). */
export const REF_HITS = { opts: OPTS, bigOpts: BIG_OPTS, bigHit: pickBig(q('bigHit')), crescent: pick(q('crescent')) };
export const setBigHit = (m) => (REF_HITS.bigHit = pickBig(m));
export const setCrescent = (m) => (REF_HITS.crescent = pick(m));

/** Glyphs this module prints (the drops). */
export const REF_HIT_GLYPHS = ['.', ',', ':'];

export const REF_HIT_LOOK = Object.freeze({
  chest: 1.15,
  star: { step: 0.14 },
  rings: { seg: 34 },
  drops: { color: [0.55, 0.03, 0.02], colorEnd: [0.25, 0.01, 0.01], ember: [1.0, 0.45, 0.1], emberEnd: [0.35, 0.06, 0.02] },
  fire: { r: 1.8, span: 2.6, seg: 30, w: 0.85, heat: 1.7, life: [0.32, 0.5], rise: 0.6 },
  cyan: { r: [1.3, 1.9], span: [1.9, 2.5], seg: 24, w: 0.26, heat: 2.0, life: 0.22, rgb: [0.35, 1.7, 2.3], zone: 2.8 },
});

/**
 * The starburst + rings looks (`?bigHit=`). A star: `rays` rays in the picture's plane of `len` m (every other one
 * `alt` as long), `w` thick, living `life` s, plus `diag` short rays between them; `core` the flash at the centre.
 * Rings: each `{ r, grow, spin, w, life, sq }`: a circle of radius r that opens at `grow` m/s and turns at `spin`;
 * `sq` its up squashed (a tilt; 'tilt' a random 0.35..0.6, alternating sides); `ground` true lays it flat on the
 * floor round him instead of in the picture; `gap` every gap-th blob left out (a broken ring reads as motion).
 * `kind` the fire field's heat kind; `drops` how many and `ember` their colour (else blood red).
 */
export const BURSTS = Object.freeze({
  // a: the owner's pick of round 2: eight rays, two tilted rings turning opposite ways, blood drops
  a: { kind: 'steel', core: 0.5, rays: 8, len: [1.5, 2.8], alt: 0.7, w: 0.24, life: [0.1, 0.16], diag: null,
    rings: [{ r: 0.9, grow: 5, spin: 6, w: 0.2, life: 0.32, sq: 'tilt', gap: 5 }, { r: 0.9, grow: 5, spin: -6, w: 0.2, life: 0.32, sq: 'tilt', gap: 5 }], drops: 14 },
  // b: the glint: four long needle rays (a cross) and four short ones between, one thin flat ring that snaps open fast
  b: { kind: 'steel', core: 0.4, rays: 4, len: [3.0, 3.5], alt: 1, w: 0.2, life: [0.08, 0.12], diag: { len: 1.0, w: 0.14 },
    rings: [{ r: 0.4, grow: 10, spin: 0, w: 0.13, life: 0.2, sq: 1, gap: 0 }], drops: 6 },
  // c: the echo: a short six-ray star, three round rings opening at three speeds (a ripple of shockwaves)
  c: { kind: 'steel', core: 0.55, rays: 6, len: [0.9, 1.4], alt: 0.8, w: 0.26, life: [0.08, 0.12], diag: null,
    rings: [{ r: 0.5, grow: 3, spin: 0, w: 0.2, life: 0.38, sq: 1, gap: 0 }, { r: 0.5, grow: 5.5, spin: 0, w: 0.17, life: 0.38, sq: 1, gap: 0 }, { r: 0.5, grow: 8, spin: 0, w: 0.14, life: 0.38, sq: 1, gap: 0 }], drops: 10 },
  // d: the ember: a looks' star and rings in FIRE, a little heavier and slower to cool, ember sparks for drops
  d: { kind: 'fire', core: 0.6, rays: 8, len: [1.2, 2.3], alt: 0.7, w: 0.32, life: [0.14, 0.22], diag: null,
    rings: [{ r: 0.8, grow: 4, spin: 4, w: 0.26, life: 0.42, sq: 'tilt', gap: 4 }, { r: 0.8, grow: 4, spin: -4, w: 0.26, life: 0.42, sq: 'tilt', gap: 4 }], drops: 16, ember: true },
  // e: the ground ring: a's star, one tilted ring, and a wide ring that opens flat on the floor round him
  e: { kind: 'steel', core: 0.5, rays: 8, len: [1.5, 2.8], alt: 0.7, w: 0.24, life: [0.1, 0.16], diag: null,
    rings: [{ r: 0.9, grow: 5, spin: 6, w: 0.2, life: 0.32, sq: 'tilt', gap: 5 }, { r: 0.5, grow: 7.5, spin: 0, w: 0.24, life: 0.45, ground: true, gap: 0, seg: 48 }], drops: 12 },
});

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export class RefHits {
  constructor(game) {
    this.game = game;
    this.rng = mulberry32(0x7e5b17);
    this.cr = { x: 1, y: 0, z: 0 };
    this.cu = { x: 0, y: 1, z: 0 };
    this.cf = { x: 0, y: 0, z: -1 };
    this.tint = null; // a cyan zone held round him: { x, y, z, until }
    game?.events?.on('player:hitDragon', (d) => this.onHit(d));
  }

  _r(a, b) {
    return a + (b - a) * this.rng();
  }

  _cam() {
    const e = this.game?.camera?.matrixWorld?.elements;
    if (!e) return;
    this.cr.x = e[0]; this.cr.y = e[1]; this.cr.z = e[2];
    this.cu.x = e[4]; this.cu.y = e[5]; this.cu.z = e[6];
    this.cf.x = -e[8]; this.cf.y = -e[9]; this.cf.z = -e[10];
  }

  onHit(d) {
    if (!d || d.guarded || d.shards || !(fin(d.damage) > 0) || d.kind === 'execute') return;
    const big = REF_HITS.bigHit !== '0', cres = REF_HITS.crescent !== '0';
    if (!big && !cres) return;
    const dr = this.game?.dragon;
    if (!dr || dr.state === 'dying' || dr.state === 'dead' || dr.mode === 'dying' || !(fin(dr.hp, 1) > 0)) return; // (the death blow: the kill frame)
    const pt = d.point, bp = dr.position;
    const x = fin(pt?.x, fin(bp?.x)), y = fin(pt?.y, fin(bp?.y) + REF_HIT_LOOK.chest), z = fin(pt?.z, fin(bp?.z));
    this._cam();
    const heavy = !!d.heavy || d.kind === 'flurry' || fin(d.combo, 1) >= 5;
    if (big && heavy) this._burst(x, y, z);
    if (cres) {
      if (d.heavy) this._fire(x, y, z);
      else this._cyan(x, y, z, fin(d.combo, 1) >= 3 ? 2 : 1);
    }
  }

  /** A point on a circle of radius r in the picture's plane, at angle a, the circle's up squashed by `sq`. */
  _onCircle(cx, cy, cz, r, a, sq, out) {
    const ca = Math.cos(a) * r, sa = Math.sin(a) * r * sq;
    out.x = cx + this.cr.x * ca + this.cu.x * sa;
    out.y = cy + this.cr.y * ca + this.cu.y * sa;
    out.z = cz + this.cr.z * ca + this.cu.z * sa;
    return out;
  }

  _burst(x, y, z) {
    const B = BURSTS[REF_HITS.bigHit] ?? BURSTS.a, F = this.game?.fx?.fire, L = REF_HIT_LOOK, kind = B.kind;
    if (F) {
      const o = { x: 0, y: 0, z: 0 }, step = L.star.step;
      F.spawn({ x, y, z, life: 0.07, size: B.core, sizeEnd: B.core * 1.6, heat: 2.2, heatEnd: 0, kind });
      const ray = (a, len, w, life) => {
        const n = Math.max(3, Math.round(len / step));
        for (let k = 1; k <= n; k++) {
          const t = k / n;
          this._onCircle(x, y, z, len * t, a, 1, o);
          F.spawn({ x: o.x, y: o.y, z: o.z, life, size: w * (1 - 0.75 * t), sizeEnd: 0.03, heat: 2.1 - t, heatEnd: 0.2, kind });
        }
      };
      const a0 = this._r(0, Math.PI * 2);
      for (let i = 0; i < B.rays; i++) {
        const a = a0 + (i / B.rays) * Math.PI * 2 + this._r(-0.12, 0.12);
        ray(a, this._r(B.len[0], B.len[1]) * (i % 2 ? B.alt : 1), B.w, this._r(B.life[0], B.life[1]));
        if (B.diag) ray(a + Math.PI / B.rays, B.diag.len * this._r(0.8, 1.1), B.diag.w, B.life[0]);
      }
      // the rings: circles round him (in the picture, tilted, or flat on the floor) that open and turn
      for (let j = 0; j < B.rings.length; j++) {
        const R = B.rings[j], seg = R.seg ?? L.rings.seg, off = this._r(0, Math.PI);
        const sq = R.sq === 'tilt' ? this._r(0.35, 0.6) * (j % 2 ? -1 : 1) : fin(R.sq, 1);
        const gy = this.game?.dragon?.position?.y;
        const cy = R.ground ? fin(gy, y - L.chest) + 0.08 : y;
        for (let i = 0; i < seg; i++) {
          if (R.gap && (i + j) % R.gap === 0) continue;
          const a = off + (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          let ox, oy, oz, tx, ty, tz;
          if (R.ground) {
            ox = ca; oy = 0; oz = sa; tx = -sa; ty = 0; tz = ca;
          } else {
            ox = this.cr.x * ca + this.cu.x * sa * sq; oy = this.cr.y * ca + this.cu.y * sa * sq; oz = this.cr.z * ca + this.cu.z * sa * sq;
            tx = -this.cr.x * sa + this.cu.x * ca * sq; ty = -this.cr.y * sa + this.cu.y * ca * sq; tz = -this.cr.z * sa + this.cu.z * ca * sq;
          }
          F.spawn({
            x: x + ox * R.r, y: cy + oy * R.r, z: z + oz * R.r,
            vx: ox * R.grow + tx * R.spin, vy: oy * R.grow + ty * R.spin, vz: oz * R.grow + tz * R.spin,
            life: R.life, size: R.w, sizeEnd: 0.05, heat: 1.6, heatEnd: 0.1, kind, drag: 3.5,
          });
        }
      }
    }
    const A = this.game?.fx?.alpha, D = L.drops;
    if (A) {
      for (let i = 0; i < B.drops; i++) {
        const a = this._r(0, Math.PI * 2), sp = this._r(1.5, 5);
        A.spawn({
          x, y, z, vx: Math.cos(a) * sp, vy: this._r(0.5, 3), vz: Math.sin(a) * sp, life: this._r(0.4, 0.75), size: this._r(0.08, 0.13), sizeEnd: 0.05,
          glyph: '.,:', color: B.ember ? D.ember : D.color, colorEnd: B.ember ? D.emberEnd : D.colorEnd, alpha: 1, alphaEnd: 0.5, drag: 0.8, gravity: -9.8,
        });
      }
    }
  }


  /** A fire crescent through him: a thick arc of flame, widest in its middle, on a slant across the picture. */
  _fire(x, y, z) {
    const F = this.game?.fx?.fire, C = REF_HIT_LOOK.fire;
    if (!F) return;
    const o = { x: 0, y: 0, z: 0 }, mid = this._r(0, Math.PI * 2), sq = this._r(0.45, 0.8);
    // the arc's centre sits behind the contact, so the arc passes through him
    const cx = x - (this.cr.x * Math.cos(mid) + this.cu.x * Math.sin(mid) * sq) * C.r;
    const cy = y - (this.cr.y * Math.cos(mid) + this.cu.y * Math.sin(mid) * sq) * C.r;
    const cz = z - (this.cr.z * Math.cos(mid) + this.cu.z * Math.sin(mid) * sq) * C.r;
    for (let i = 0; i <= C.seg; i++) {
      const t = i / C.seg, a = mid + (t - 0.5) * C.span, w = Math.sin(Math.PI * t); // thick in the middle, sharp at both ends
      this._onCircle(cx, cy, cz, C.r, a, sq, o);
      const life = this._r(C.life[0], C.life[1]) * (0.6 + 0.4 * w);
      F.spawn({ x: o.x, y: o.y, z: o.z, vy: C.rise, life, size: C.w * (0.25 + 0.75 * w), sizeEnd: 0.1, heat: C.heat * (0.55 + 0.45 * w), heatEnd: 0.2, kind: 'fire', gravity: 1.5 });
      if (w > 0.5) F.spawn({ x: o.x, y: o.y, z: o.z, life: life * 0.5, size: C.w * 0.35 * w, sizeEnd: 0.05, heat: 2.2, heatEnd: 0.2, kind: 'steel' });
    }
  }

  /** One or two thin cyan crescents round him at a slant (steel, dyed cyan by a zone round him). */
  _cyan(x, y, z, n) {
    const F = this.game?.fx?.fire, C = REF_HIT_LOOK.cyan;
    if (!F) return;
    const o = { x: 0, y: 0, z: 0 };
    for (let j = 0; j < n; j++) {
      const r = this._r(C.r[0], C.r[1]), span = this._r(C.span[0], C.span[1]), mid = this._r(0, Math.PI * 2), sq = this._r(0.35, 0.75) * (j ? -1 : 1);
      for (let i = 0; i <= C.seg; i++) {
        const t = i / C.seg, a = mid + (t - 0.5) * span, w = Math.sin(Math.PI * t);
        this._onCircle(x, y, z, r, a, sq, o);
        F.spawn({ x: o.x, y: o.y, z: o.z, life: C.life * (0.5 + 0.5 * w) + t * 0.05, size: C.w * (0.3 + 0.7 * w), sizeEnd: 0.03, heat: C.heat * (0.5 + 0.5 * w), heatEnd: 0.2, kind: 'steel' });
      }
    }
    this.tint = this.tint ?? { x: 0, y: 0, z: 0, until: 0 };
    this.tint.x = x; this.tint.y = y; this.tint.z = z;
    this.tint.until = fin(this.game?.realTime) + 0.3;
  }

  /** Every frame: the cyan zone follows him on the screen while it lasts. */
  update() {
    const T = this.tint, g = this.game;
    if (!T || !(fin(g?.realTime) < T.until)) return;
    const F = g?.fx?.fire, cam = g?.camera, pl = g?.pipeline;
    if (!F?.tint || !cam || !pl) return;
    const v = (this._v ??= new g.THREE.Vector3());
    v.set(T.x, T.y, T.z).project(cam);
    if (!(v.z < 1)) return;
    const W = fin(pl.width, 1), H = fin(pl.height, 1);
    const px = (v.x * 0.5 + 0.5) * W, py = (v.y * 0.5 + 0.5) * H;
    // the zone's radius: `zone` m at his depth, in frame pixels
    const dist = Math.hypot(T.x - cam.position.x, T.y - cam.position.y, T.z - cam.position.z);
    const rPx = (REF_HIT_LOOK.cyan.zone * 0.5 * H * cam.projectionMatrix.elements[5]) / Math.max(1, dist);
    F.tint(0x5c1a, px, py, rPx, rPx, REF_HIT_LOOK.cyan.rgb, 1, 0, 0.05);
  }
}
