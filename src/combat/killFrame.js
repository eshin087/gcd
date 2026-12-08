import { mulberry32 } from '../core/rng.js';
import { FIRE_PALETTES } from '../render/firePalettes.js';
import { lanceOn, lanceHold, lanceSlow, lanceContact, lanceSplat, lanceBurst, lancePrelude, lanceBind, lanceFrames, lanceRim, lanceBlow, lanceTap, lanceTapInk, lanceEvery, lanceInkFrame, lanceRelease, lanceVig, lanceTaps, lanceEasy, lanceBeamStart, lanceAfter, lancePal } from './killLance.js';

// THE KILL FRAME (?killfx=0|a|b; default 0 = as before; ADR-kill-frame). The owner's reference (a Unity VFX
// clip, 2026-12-04): the death blow lands, his blood is thrown out of his back, then a few IMPACT FRAMES
// (the picture inverted: white paper with the fighters and the blood as black ink; black with only the
// hit lit red; pure black), then a second gush as the world comes back, in a short slow motion. The death
// blow only (`dragon:death`, any boss); the hero's motion, the camera and the damage are untouched.
// Round 2 (the owner, 2026-12-04): the first crimson starburst was "way too messy, big" and its trailing
// streaks "too much"; the burst is now BLOOD, small and tidy (a thin white cut through him, a few arcing
// gushes out of his back, droplets that fall); and `b` flashes the dark once, not twice ("hurts the eyes").
//
//   a   paper, black (the blow white), red, paper, black: 8 frames at 1/30 s (the reference's order)
//   b   paper, then the red dark once: 8 frames, one change from light to dark
//   0   off: nothing is drawn, nothing written (today's game)
//
// The heat is the fire field's (house style: the blow prints in the small letters): the void slot is
// lent the crimson `glareDeep` palette (crimson all through, never a white heart) for the length of the
// effect and given back after; steel prints the thin white cut; the droplets are glyph particles about a
// cell in size, dark red, under the bloom threshold. The impact frames are the final
// pass's uKill (render/pipeline.js): the fighters are read off the scene's ASCII flag, as the blackout
// does. Real time drives the frames (a hit-stop must not stretch a flicker); seeded, never Math.random;
// no allocation per frame once built; never throws.

const OPTS = ['0', 'a', 'b'];
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
// the owner's pick, 2026-12-04 (round 3): b, one flash; the headless suites keep it off unless a test asks
export const KILLFX_DEFAULT = typeof location === 'undefined' ? '0' : 'b';
/** The switch (the Lab cycles it). */
export const KILLFX = { opts: OPTS, mode: OPTS.includes(q('killfx')) ? q('killfx') : KILLFX_DEFAULT };
export const getKillFx = () => KILLFX.mode;
export const setKillFx = (m) => (KILLFX.mode = OPTS.includes(m) ? m : KILLFX_DEFAULT);
lanceBind(() => KILLFX.mode);

// WHEN IT PLAYS (?killAt=parry|finisher|death; ADR-kill-frame). The owner, 2026-12-04, after round 2: "i didnt mean
// death blow as in the boss dying but when you do a perfect parry from a blue warning attack" (the game's DEATHBLOW,
// ADR-211: a parried blue blow of a duelist starts the hero's combo). `parry` (the default): on the perfect parry of
// a blue blow, at the crossed blades, steel sparks in place of the blood (no blade has entered him yet); `finisher`
// (the default, the owner's pick of round 3, 2026-12-04): on the deathblow's last blow (player:flurryHit, planted,
// last), his blood, as the blade runs through him (deathblow.js DB_THROUGH); `death`: on `dragon:death` (round 2).
const AT_OPTS = ['parry', 'finisher', 'death'];
export const KILL_AT = { opts: AT_OPTS, mode: AT_OPTS.includes(q('killAt')) ? q('killAt') : 'finisher' };
export const setKillAt = (m) => (KILL_AT.mode = AT_OPTS.includes(m) ? m : 'finisher');

// A CLEAN ENTRY (?killClean=a|0; default a; ADR-kill-frame). The owner, 2026-12-04, on the run-through (?dbThrough=a):
// "the sword doesn't look like its piercing the character. make it go into the charcter and the tip disappears like
// its going intto him". Filmed with every effect off, the blade does go into him and its point vanishes in his body;
// what hid that, found frame by frame: the kill frame's white cut line and flash (he is drawn shifted away from the
// camera, so anything a little behind his centre lands on his front), the big hit's starburst (refHits), his own hit
// spark (duelist / dragon hitSpark), the blade's contact flare and the damage number. 'a': on the deathblow's last cut
// run through him (deathblow.js deathblowBareHit; player:hitDragon carries `bare`) none of those is drawn; the wound
// is at his BACK (`exitAt` m past his centre along the blow) and only the blood comes out there, so the blade goes in,
// its point vanishes in him, and his blood bursts out behind. '0': as before.
const CLEAN_OPTS = ['0', 'a'];
export const KILLCLEAN_DEFAULT = typeof location === 'undefined' ? '0' : 'a'; // (the headless suites keep it off)
export const KILL_CLEAN = { opts: CLEAN_OPTS, mode: CLEAN_OPTS.includes(q('killClean')) ? q('killClean') : KILLCLEAN_DEFAULT, exitAt: 0.5 };
export const setKillClean = (m) => (KILL_CLEAN.mode = CLEAN_OPTS.includes(m) ? m : KILLCLEAN_DEFAULT);
/** Is the kill frame's clean entry on for the deathblow's last cut (refHits asks it before its starburst)? */
export const killCleanFinisher = () => KILLFX.mode !== '0' && KILL_AT.mode === 'finisher' && KILL_CLEAN.mode === 'a';

// THE KILL MOVE (?killMove=0|a; default 0; ADR-kill-frame; the owner picked it from the reference, 2026-12-04, "show
// me a clip"): when the hero's next blow would kill a duelist boss in his last phase (hp at most `hp` of his max, or
// `hpMin`), an attack press within `range` m and `arc` of his facing becomes a DASH-THROUGH THRUST: the execution's
// lunging thrust (combat.js THRUST), carried `past` m beyond him (through his body: no push-out while it runs), the
// blow landing as the point crosses him (within `at` m). player.js _tryKillDash / _executeHit read it.
const MOVE_OPTS = ['0', 'a'];
export const KILL_MOVE = { opts: MOVE_OPTS, mode: MOVE_OPTS.includes(q('killMove')) ? q('killMove') : '0', hp: 0.06, hpMin: 18, range: 5, arc: 1.3, past: 2.2, at: 1.3, maxTravel: 7.5 };
export const setKillMove = (m) => (KILL_MOVE.mode = MOVE_OPTS.includes(m) ? m : '0');

/** Glyphs this module prints (the sparks): checked by the glyph test. */
export const KILL_GLYPHS = ['.', ',', ':', "'"];

/** The look and the timing: data, not logic. Times in real seconds from the contact. */
export const KILL_LOOK = Object.freeze({
  chest: 1.15, // m: the height of the blow
  hitstop: [0.12, 0.03], // the contact's freeze [s, scale]
  flickerAt: 0.12, // s: the impact frames begin
  frame: 1 / 30, // s: one impact frame
  // the impact frames per variant, one letter each: W paper (fighters and blood in ink), B black (the blow
  // in white), R black (only the hit lit red), K pure black
  frames: { a: 'WWWBRWWK', b: 'WWWWWRRR' },
  freeze: 0.05, // the game's time scale while the frames run (the world holds still)
  slowAfter: [0.35, 0.4], // after the frames: [s, scale] of slow motion while the second gush flies
  cut: { back: 0.9, ahead: 2.2, step: 0.1, w: 0.22, life: 0.16 }, // the thin white cut through him (m)
  flash: [0.45, 0.9, 0.09], // the small white flash at the wound: size, sizeEnd, life
  // the gushes: arcing streams of crimson heat out of his back along the blow (n streams of `seg` blobs,
  // each blob a little faster than the last so a stream draws its arc), and the fan they spread in
  gush: { n: 5, seg: 14, fan: 0.6, speed: [3, 11], up: [1.6, 4.2], size: [0.36, 0.1], heat: 1.45, life: [0.55, 0.85], gravity: -9.5, drag: 0.9 },
  gush2: 1.35, // the second gush's size against the first
  drops: { contact: 40, release: 60, size: [0.09, 0.15], color: [0.55, 0.03, 0.02], colorEnd: [0.25, 0.01, 0.01] },
  // the parry's sparks in place of the blood: steel streams thrown out to both sides of the crossed blades, smaller,
  // and pale steel letters; `at` the share of the way from the hero to him where the blades meet (at most `atMax` m)
  sparks: { size: 0.6, speed: 1.15, up: 0.7, at: 0.45, atMax: 1.0, color: [0.85, 0.9, 1.0], colorEnd: [0.3, 0.34, 0.42] },
  restoreAt: 2.2, // s: the void slot's own palette back
  ink: [0.02, 0.0, 0.0], // the impact frame's ink and paper (linear)
  paper: [0.95, 0.93, 0.9],
  red: [1.0, 0.07, 0.05],
});

const MODE = { W: 1, B: 2, R: 3, K: 4, M: 5 }; // (M: black, the hot white and the red red: ?dbLance=k)
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export class KillFrame {
  constructor(game) {
    this.game = game;
    this.rng = mulberry32(0x6b11f7);
    this.on = false; // a sequence is running
    this.t0 = 0; // real time of the contact
    this.stage = 0; // 0 contact drawn, 1 frames, 2 exploded
    this.p = { x: 0, y: 0, z: 0 }; // the contact
    this.d = { x: 0, z: 1 }; // the blow's direction (ground plane)
    this.cr = { x: 1, y: 0, z: 0 }; // the camera's right and up at the contact
    this.cu = { x: 0, y: 1, z: 0 };
    this.lent = null; // the void slot's palette while it is lent
    const ev = game?.events;
    this.art = ''; // the flurry running (player:flurry's art): the deathblow's is 'deathblow'
    this.blood = true; // blood (a blow in him) or the parry's sparks
    this.lance = false; // the lance's variant plays on this one (?dbLance=, combat/killLance.js)
    this.clean = false; // the deathblow last cut with a clean entry (KILL_CLEAN): the wound at his back
    // ?dbLance=f: every blow of the combo (killLance.js lanceBlow): its contact, bearing and swing (pooled), and the
    // short paper flash ("the tap") inside its hit-pause: real time it was armed (-1 none), its ink drawn
    this.bl = { c: { x: 0, y: 0, z: 0 }, d: { x: 0, z: 1 }, path: new Float32Array(3 * 20), pn: 0, last: false };
    this.tapT = -1;
    this.tapInked = false;
    this.fi = -1; // the impact frame last entered (the clip's looks draw a shape per frame: killLance.js lanceInkFrame)
    ev?.on('dragon:death', () => KILL_AT.mode === 'death' && this.start(true));
    ev?.on('player:flurry', (e) => (this.art = e?.art ?? ''));
    ev?.on('player:flurryHit', (e) => KILL_AT.mode === 'finisher' && e?.planted && e?.last && this.art === 'deathblow' && this.start(true));
    ev?.on('player:parry', (e) => KILL_AT.mode === 'parry' && e?.perfect && e?.tell === 'blue' && !e?.light && this.start(false));
    ev?.on('game:retry', () => this.clear());
    ev?.on('state', (e) => {
      if (e?.to === 'title' || e?.to === 'dead') this.clear();
    });
  }

  get realNow() {
    return fin(this.game?.realTime, fin(this.game?.time));
  }

  /** The moment landed: `blood` a blow in him (the finisher, the death), else the parry's crossed blades. */
  start(blood = true) {
    if (KILLFX.mode === '0' || this.on) return;
    const g = this.game, hp = g?.player?.position, b = g?.dragon?.position ?? g?.dragon?.object3d?.position;
    if (!hp || !b) return;
    let dx = fin(b.x) - fin(hp.x), dz = fin(b.z) - fin(hp.z);
    const len = Math.hypot(dx, dz);
    if (len > 1e-3) (dx /= len), (dz /= len);
    else (dx = 0), (dz = 1);
    this.d.x = dx;
    this.d.z = dz;
    this.blood = !!blood;
    this.clean = this.blood && KILL_AT.mode === 'finisher' && KILL_CLEAN.mode === 'a';
    if (this.blood) {
      const w = this.clean ? KILL_CLEAN.exitAt : -0.25; // (the wound: his back, or his front as before)
      this.p.x = fin(b.x) + dx * w;
      this.p.y = fin(b.y) + KILL_LOOK.chest;
      this.p.z = fin(b.z) + dz * w;
    } else {
      const S = KILL_LOOK.sparks, at = Math.min(S.atMax, len * S.at);
      this.p.x = fin(hp.x) + dx * at;
      this.p.y = fin(hp.y) + KILL_LOOK.chest;
      this.p.z = fin(hp.z) + dz * at;
    }
    const cam = g.camera;
    if (cam?.matrixWorld) {
      const e = cam.matrixWorld.elements;
      this.cr.x = e[0]; this.cr.y = e[1]; this.cr.z = e[2];
      this.cu.x = e[4]; this.cu.y = e[5]; this.cu.z = e[6];
    }
    this.on = true;
    this.stage = 0;
    this.fi = -1;
    this.t0 = this.realNow;
    if (this.blood) this._lend();
    this.lance = this.blood && KILL_AT.mode === 'finisher' && lanceOn(); // (?dbLance=, combat/killLance.js)
    g.hitstop?.(this.lance ? lanceHold() : KILL_LOOK.hitstop[0], KILL_LOOK.hitstop[1]);
    this._contact();
    if (this.lance) lanceContact(this);
  }

  /** A blow of the deathblow landed (deathblow.js deathblowLanded): ?dbLance=f's aftershock, and before the last blow
   *  the short paper flash. */
  blow(o) {
    if (KILLFX.mode === '0' || KILL_AT.mode !== 'finisher' || !lanceEvery()) return;
    if (!lanceBlow(this, o) || o?.last || !lanceTaps()) return; // (j: no paper on the blows before the last)
    this.tapT = this.realNow;
    this.tapInked = false;
  }

  clear() {
    this.tapT = -1;
    this.on = false;
    this.stage = 0;
    this._write(0);
    this._giveBack();
  }

  _lend() {
    const f = this.game?.fx?.fire;
    if (!f?.setPalette || this.lent) return;
    this.lent = f.paletteOf?.('void') ?? FIRE_PALETTES.void;
    const P = lanceOn() && KILL_AT.mode === 'finisher' ? FIRE_PALETTES.glare : FIRE_PALETTES.glareDeep; // (the lance: the reference's white heart)
    f.setPalette('void', (lanceOn() && KILL_AT.mode === 'finisher' && lancePal(P)) || P); // (m: no tongues climbing over him)
  }

  _giveBack() {
    const f = this.game?.fx?.fire;
    if (this.lent && f?.setPalette) f.setPalette('void', this.lent);
    this.lent = null;
  }

  _r(a, b) {
    return a + (b - a) * this.rng();
  }

  /** The contact: the thin white cut through him, a small flash at the wound, the first gush. */
  _contact() {
    const F = this.game?.fx?.fire, L = KILL_LOOK, p = this.p, d = this.d;
    if (F) {
      // (the clean entry, KILL_CLEAN: no white cut through him either. He is drawn shifted away from the camera, so a
      // line that starts behind his centre lands on his front and reads as a flash where the blade goes in; the blood
      // out of his back is the exit)
      const C = L.cut;
      const n = this.clean ? -1 : Math.round((C.back + C.ahead) / C.step);
      for (let i = 0; i <= n; i++) {
        const s = -C.back + (C.back + C.ahead) * (i / n), t = Math.abs(s) / Math.max(C.back, C.ahead);
        F.spawn({ x: p.x + d.x * s, y: p.y, z: p.z + d.z * s, life: C.life * (1 - 0.5 * t), size: C.w * (1 - 0.6 * t), sizeEnd: 0.03, heat: 2.2, heatEnd: 0.2, kind: 'steel' });
      }
      // (the clean entry: no white flash at the wound, its glow wraps his chest and reads as the blade's entry)
      if (!this.clean) F.spawn({ x: p.x, y: p.y, z: p.z, life: L.flash[2], size: L.flash[0], sizeEnd: L.flash[1], heat: 2.2, heatEnd: 0, kind: 'steel' });
    }
    if (!this.lance) this._gush(1); // (the lance draws its own streaks in place of the arcing gushes: combat/killLance.js)
    this._drops(L.drops.contact, 1);
  }

  /** The gushes: arcing streams of blood (crimson heat) out of his back along the blow, falling. */
  _gush(k) {
    const F = this.game?.fx?.fire, G = KILL_LOOK.gush, S = KILL_LOOK.sparks, p = this.p, d = this.d, bl = this.blood;
    if (!F) return;
    const kind = bl ? 'void' : 'steel';
    for (let i = 0; i < G.n; i++) {
      const fan = (G.n > 1 ? i / (G.n - 1) - 0.5 : 0) * 2 * G.fan + this._r(-0.12, 0.12);
      const c = Math.cos(fan), sn = Math.sin(fan);
      // blood out of his back along the blow; the parry's sparks out to the sides of the crossed blades, in turn
      const side = i % 2 ? 1 : -1, bx = bl ? d.x : -d.z * side, bz = bl ? d.z : d.x * side;
      const ux = bx * c - bz * sn, uz = bz * c + bx * sn;
      const sk = bl ? 1 : S.speed, zk = bl ? 1 : S.size;
      const up = this._r(G.up[0], G.up[1]) * (bl ? 1 : S.up), top = this._r(G.speed[0] + 0.5 * (G.speed[1] - G.speed[0]), G.speed[1]) * k * sk;
      const life = this._r(G.life[0], G.life[1]) * (0.85 + 0.15 * k);
      for (let j = 0; j < G.seg; j++) {
        const f = j / (G.seg - 1), sp = G.speed[0] * k + (top - G.speed[0] * k) * f; // the fast head, the slow tail
        F.spawn({
          x: p.x + ux * (0.2 + 0.55 * f), y: p.y - 0.05 + 0.15 * f, z: p.z + uz * (0.2 + 0.55 * f), vx: ux * sp, vy: up * (0.6 + 0.4 * f) * k, vz: uz * sp,
          life: life * (0.7 + 0.3 * f), size: G.size[0] * k * zk * (0.6 + 0.4 * f), sizeEnd: G.size[1] * zk, heat: G.heat * (0.75 + 0.25 * f), heatEnd: 0.15,
          kind, drag: G.drag, gravity: G.gravity,
        });
      }
    }
  }

  /** Droplets: dark red letters thrown along the blow (a few back toward the hero), falling. */
  _drops(n, k) {
    const A = this.game?.fx?.alpha, D = KILL_LOOK.drops, S = KILL_LOOK.sparks, p = this.p, d = this.d, bl = this.blood;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const back = bl ? (i % 6 === 0 && !this.clean ? -0.5 : 1) : 1, sd = i % 2 ? 1 : -1, dx = bl ? d.x : -d.z * sd, dz = bl ? d.z : d.x * sd;
      const fan = this._r(-0.7, 0.7), c = Math.cos(fan), sn = Math.sin(fan), sp = this._r(2, 8) * k;
      A.spawn({
        x: p.x, y: p.y + this._r(-0.25, 0.2), z: p.z,
        vx: (dx * c - dz * sn) * sp * back, vy: this._r(0.5, 3.6) * k, vz: (dz * c + dx * sn) * sp * back,
        life: this._r(0.5, 0.95), size: this._r(D.size[0], D.size[1]), sizeEnd: D.size[0] * 0.6,
        glyph: ".,:'", color: bl ? D.color : S.color, colorEnd: bl ? D.colorEnd : S.colorEnd, alpha: 1, alphaEnd: 0.6, drag: 0.8, gravity: -9.8,
      });
    }
  }

  /** The release after the frames: the second, bigger gush as the world comes back. */
  _explode() {
    const L = KILL_LOOK;
    if (!this.lance) this._gush(L.gush2);
    this._drops(L.drops.release, 1.2);
  }

  /** The final pass's impact frame: 0 none, 1 paper, 2 black with the blow white, 3 red, 4 black. */
  _write(mode, gain = 1, mix = 1) {
    const u = this.game?.pipeline?.finalMat?.uniforms;
    if (!u?.uKill) return;
    u.uKill.value = mode;
    if (u.uKillGain) u.uKillGain.value = mode ? gain : 1; // (?dbEasy=grey: the frames dimmer; fade: eased in and out)
    if (u.uKillMix) u.uKillMix.value = mode ? mix : 1;
    if (mode && u.uKillInk) {
      const L = KILL_LOOK;
      u.uKillInk.value.set(L.ink[0], L.ink[1], L.ink[2]);
      u.uKillPaper.value.set(L.paper[0], L.paper[1], L.paper[2]);
      u.uKillRed.value.set(L.red[0], L.red[1], L.red[2]);
      const rim = this.lance || this.tapT >= 0 ? lanceRim() : null; // (the lance's round-7 looks: the ink's rust-red edge)
      if (u.uKillRim) u.uKillRim.value.set(rim?.[0] ?? 0, rim?.[1] ?? 0, rim?.[2] ?? 0, rim ? 1 : 0);
      if (u.uKillVig) u.uKillVig.value = this.lance || this.tapT >= 0 ? lanceVig() : 0; // (the clip's paper greys toward its edges)
    }
  }

  /** ?dbLance=f, a blow before the last: its paper frames, `at` s after the contact (the blow's own hit-pause holds the
   *  world: no freeze of the kill frame's). */
  _tap() {
    if (KILLFX.mode === '0') return (this.tapT = -1), this._write(0);
    const T = lanceTap(), fl = this.realNow - this.tapT - T.at, nF = T.frames.length;
    if (fl < 0) return;
    if (fl < nF * KILL_LOOK.frame) {
      if (!this.tapInked) {
        this.tapInked = true;
        lanceTapInk(this);
      }
      return this._write(MODE[T.frames[Math.min(nF - 1, Math.floor(fl / KILL_LOOK.frame))]] ?? 0);
    }
    this._write(0);
    this.tapT = -1;
  }

  /** Every frame (real time). */
  update() {
    if (KILL_AT.mode === 'finisher') lancePrelude(this); // (the lance's wind-up ring: before the kill frame starts)
    if (this.tapT >= 0 && !this.on) this._tap();
    if (!this.on) return;
    if (KILLFX.mode === '0') return this.clear();
    const L = KILL_LOOK, t = this.realNow - this.t0;
    const seq = (this.lance && lanceFrames()) || (L.frames[KILLFX.mode] ?? L.frames.a), fl = t - (this.lance ? lanceHold() : L.flickerAt), nF = seq.length;
    if (fl >= 0 && fl < nF * L.frame) {
      if (this.stage === 0) {
        this.stage = 1;
        if (this.lance) lanceSplat(this);
      }
      const fi = Math.min(nF - 1, Math.floor(fl / L.frame)), ch = seq[fi];
      const entered = fi !== this.fi;
      this.fi = fi;
      if (this.lance && entered) lanceInkFrame(this, fi); // (g, h, i: this frame's shape)
      const ez = this.lance ? lanceEasy(fl, nF, L.frame) : null; // (j, ?dbEasy=)
      this._write(MODE[ch] ?? 0, ez?.gain ?? 1, ez?.mix ?? 1);
      // the world holds while the frames run
      this.game?.hitstop?.(L.frame * 1.5, L.freeze);
      return;
    }
    this._write(0);
    if (this.stage === 1 && fl >= nF * L.frame) {
      this.stage = 2;
      const sl = this.lance ? lanceSlow(this) : L.slowAfter, g = this.game;
      if (sl.set && g) { g.hitstopTimer = sl[0]; g.hitstopScale = sl[1]; } // (the iai's: killLance.js IAI_SLOW)
      else g?.hitstop?.(sl[0], sl[1]);
      this._explode();
      if (this.lance) {
        lanceRelease(this); // (g, h, i: the colour lance after the paper)
        lanceBurst(this);
        lanceBeamStart(this); // (k: the beam from behind the hero through him)
      }
    }
    if (this.lance && this.stage === 2) lanceAfter(this);
    if (t >= L.restoreAt) {
      this.on = false;
      this._giveBack();
    }
  }
}
