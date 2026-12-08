// THE LANCE (?dbLance=0|a|b|c|d|e|f|g|h|i; default 0 = the deathblow as the owner last saw it; ADR-kill-frame). The owner,
// 2026-12-05, on round 5 with their reference clip again: "it still doesn't look clear the sword went into the boss's
// body. also the special effect doesn't look similar to the reference video. i want it to look almost the same vfx
// from 02 - 04 sec mark ... show me 2-3 more variations to make it similar and epic like the video".
//
// What the reference does in those two seconds, frame by frame (12 fps): a red ring spirals in on the target to a
// bright core (the wind-up); a long white-pink LANCE shoots through him along the blow, far past his back (four or
// five times his height), a cross-shaped flare with a thin halo where it passes; the impact frame (white paper, a
// black ink SPLAT of spikes round the hit); then a big burst of red streaks along the same line, both ways, a white
// core, sparks. At our game camera (high, behind the hero) the thrust runs straight up the screen, so a line along
// it at chest height is what makes "through him" read: the fire field's soft depth test hides the part inside him.
//
//   a  the lance: at the contact the line through him and on out of his back, a racing head, the cross flare and
//      its halo; when the world comes back, a burst of streaks out of his back along the line
//   b  a + the wind-up: a ring spiralling in on his chest through the last cut's run-in, a core that brightens,
//      thin crescents; the contact held a little longer
//   c  b + the reference's impact frame and finale: a splat of hot spikes round the wound that the paper frame
//      prints as black ink, and the burst both ways along the line, bigger, in a longer slow motion
//
// Round 7 (the owner, 2026-12-05, with three stills of the clip): "i want the lance effect to show as the character
// is doing his motion (1st picture), the lance showing the impact with the streak coming out behind the boss, and the
// black and white moment to capture the impact during the hit". So the lance is the hero's, from the wind-up on:
//   d  THE CHARGE through the last cut's run-in (a white-hot core on his blade's point, a long streak behind it
//      along his run, a crown of red spikes round it, a fan of hot streaks ahead); at the contact the streak shoots
//      out of his back, a ring round the wound, needle sparks, red smears behind him; then the paper frames (the
//      ring, the streak's lines and a big comet of ink out of his back, its edges rust red); then the burst
//   e  d with the paper frames ON the contact: the hit is the black and white frame, the colour comes after it
//
// Round 8 (the owner, 2026-12-05, on d and e): "every deathblow hit would cause the vfx black and white, not at the
// end. i still think D is better. E is too messy ... show the red streak following the motion of the sword before it
// hits the boss ... and when it hits the boss, the streak aftershock should show the impact air of the motion of the
// sword in a clean cool way". Their answers: a short paper flash on every hit, d's long one on the last; and three
// looks to compare, each its own switch:
//   f  d on the last blow, and on EVERY blow of the combo: a red streak on the blade's point through its swing, at the
//      contact the aftershock (`?dbAfter=`), then two paper frames (`?dbInk=`) inside the blow's own hit-pause
//   ?dbAfter=crescent  a thin air crescent in the swing's own shape flies on through him and past (default)
//            lines     clean straight speed lines out of his back along the blade
//            ring      the crescent and a thin shock ring snapping out of the contact
//            both      the crescent and the lines
//   ?dbStreak=hot   a red ribbon with a white-hot core at its leading end (default)
//             deep  deep red only, no white
//             ramp  faint red on the blows before the last, the hot streak on the last
//   ?dbInk=line      the paper frame's ink: a sharp stroke along the sword's swing, no splash (default)
//          comet     the stroke on the blows before the last, d's ink comet on the last
//          cometAll  d's ink comet on every blow (smaller before the last)
//
// Round 9 (the owner, 2026-12-05, on f): "the black and white frame flashes are really distracting and hurtful to the
// eye. the black and white flash needs to happen as soon as the hit lands to make it look like a delayed super impact
// quickly ... capture the VFX as closely as the video". The clip again, frame by frame (30 fps): the colour impact, then
// ONE black and white run on the finishing blow: three paper frames of a black ink SPLAT (a blot with spikes all round,
// long strokes trailing along the blow, flecks; small, then big), a black frame with the lines in white, a black frame
// with them red, a paper frame of thin fragments, a paper frame of the lance, a ring and a big comet with a red rim, a
// black frame; the paper vignetted grey toward its edges; then the colour lance and burst. The ink is the IMPACT's
// shape, not the fighters'. So, from the contact itself (no colour frame first; the lance and burst after the frames):
//   g  the clip's eight frames in its order, the shapes drawn frame by frame, on the last blow only
//   h  gentle: the same shapes on paper only (splat, splat, splat, fragments, comet, comet), no dark frame
//   i  h, and on every blow before the last one paper frame of a small splat at the contact (with f's streak and air
//      crescent), the paper vignetted
//
// Round 10 (the owner, 2026-12-05, on g, h, i): "i dont want the black and white effect on every hit, only on the last
// one. also make it easier the eyes a bit as its too bright. each non finisher deathblow swing should show the red wave
// effect from the video and each hit needs to look impactful and weightful like the video and the last hit does the
// black and white effect that makes it look like the impact of the power comes a split second after the hit". The
// clip's earlier hits: a hot crescent along the sword's arc that flares into a star where it lands, red shards and a red
// glow that stay about half a second. Its last hit lands in colour, the black and white comes about a quarter second
// later, then a big blast along the blow. Their answers: the crescent and the star; all four weights (a longer
// hit-pause, a small shake, the boss jolted back, the lingering glow); the clip's delay; the four ways to make the
// black and white easier on the eyes shown side by side (`?dbEasy=`):
//   j  every blow: the red wave on the point through its swing (f's streak, wider), at the contact a star, red shards
//      and a glow that lingers, a heavier blow (LANCE_LOOK.weight: deathblow.js); no paper on these. The last blow:
//      the star in colour, LANCE_LOOK.hold.j later the clip's frames with the impact's shapes (g's), then the big
//      blast along the swing and a red spray
//   ?dbEasy=none    the clip's eight frames on near-white paper (default)
//           grey    the paper a mid-light grey, every frame dimmer (the ink stays dark), a darker edge
//           fade    the run eases in and out over two frames instead of cutting hard
//           nodark  no white-on-black or red-on-black frame (h's six paper frames)
//           fewer   half as many frames (splat, splat, lines on black, comet)
//           all     every one of them
//
// Round 11 (the owner, 2026-12-05, on j, with six stills of the clip in order): "i dont think it feels the same as
// the vid clip ... 1 after the hit - 2 white background with characters and effects blank ink effect - 3 then it
// changes to black background with characters and effects with mix of white red effect - 4 then goes back to white
// background with blank effect on everything else - 5 then back to normal game effect with the red wave impact vfx
// traveling from 6 behind the player to the boss and then through the boss". The black and white is the HIT'S OWN
// effects reprinted (a long streak along the blow, a four-point star, a crescent round him, red spikes), not shapes
// of its own; the dark frame prints them white and red together; the colour comes back with a beam that runs from
// behind the hero, through him and on out of the boss's back:
//   k  j's earlier blows; on the last, at the contact, the finale in colour (LANCE_LOOK.finale: the streak along the
//      blow from behind the hero through him, the star, the crescent, the spikes), alive through the frames so they
//      print it; LANCE_LOOK.hold.k later the frames W W W M M W W (M: black, the hot effects white and the red ones
//      red, the final pass's uKill 5), the last two adding the ink comet; then the beam (lanceAfter, every frame:
//      a hot head racing along the blow from behind the hero to far past the boss, its trail, streaks off it), the
//      blast and the spray. ?dbEasy= grey and fade apply to it too
//
// All of it is heat in the fire field (the house style's small letters) in the void slot, which the kill frame lends
// the brighter `glare` palette (crimson rim, rose body, white heart: the reference's colours) while a lance variant
// is on; the sparks are glyph particles a cell in size. Driven by the kill frame (combat/killFrame.js): it calls
// lanceContact / lanceSplat / lanceBurst at its beats and lancePrelude every frame. Seeded through the kill frame's
// rng, never Math.random; nothing allocated per frame; never throws.

import { FIRE_KIND, FIRE_SEEN } from '../render/firePalettes.js';

const OPTS = ['0', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm'];
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
// the owner's pick, 2026-12-06 (round 17): m, the beam through him; the headless suites keep it off unless a test asks
export const DBLANCE_DEFAULT = typeof location === 'undefined' ? '0' : 'm';
/** The switch (the Lab cycles it). */
export const DB_LANCE = { opts: OPTS, mode: OPTS.includes(q('dbLance')) ? q('dbLance') : DBLANCE_DEFAULT };
export const setDbLance = (m) => (DB_LANCE.mode = OPTS.includes(m) ? m : DBLANCE_DEFAULT);
export const lanceOn = () => DB_LANCE.mode !== '0';
// round 8's three looks (f only; the Lab cycles them)
const sw = (name, opts) => ({ opts, mode: opts.includes(q(name)) ? q(name) : opts[0] });
export const DB_AFTER = sw('dbAfter', ['crescent', 'lines', 'ring', 'both']);
export const DB_STREAK = sw('dbStreak', ['hot', 'deep', 'ramp']);
export const DB_INK = sw('dbInk', ['line', 'comet', 'cometAll']);
// round 10's ways to make the last blow's black and white easier on the eyes (j only; the Lab cycles it)
// (a comma list combines them: ?dbEasy=grey,fade)
const EASY_OPTS = ['none', 'grey', 'fade', 'nodark', 'fewer', 'all'];
const easyOk = (m) => typeof m === 'string' && m.split(',').every((x) => EASY_OPTS.includes(x));
export const DB_EASY = { opts: EASY_OPTS, mode: easyOk(q('dbEasy')) ? q('dbEasy') : 'none' };
const easy = (k) => DB_EASY.mode === 'all' || DB_EASY.mode.split(',').includes(k);
export const setLanceLook = (o, m) => (o.mode = o.opts.includes(m) || (o === DB_EASY && easyOk(m)) ? m : o.opts[0]);
/** f: the lance plays on every blow of the combo (the streak, the aftershock, the short paper flash). */
export const lanceEvery = () => DB_LANCE.mode === 'f' || DB_LANCE.mode === 'i' || DB_LANCE.mode === 'j' || DB_LANCE.mode === 'k' || DB_LANCE.mode === 'l' || DB_LANCE.mode === 'm';
/** f, i: a short paper flash on every blow before the last (j: none, its black and white is the last blow's alone). */
export const lanceTaps = () => DB_LANCE.mode === 'f' || DB_LANCE.mode === 'i';
const J = () => 'jklm'.includes(DB_LANCE.mode) && DB_LANCE.mode !== ''; // (k, l, m: j's earlier blows)
const KF = () => 'klm'.includes(DB_LANCE.mode) && DB_LANCE.mode !== ''; // (l, m: k's finale, no bottom ray)
const LL = () => DB_LANCE.mode === 'l' || DB_LANCE.mode === 'm'; // (no streak behind the hero at the contact, no ray down)
// THE IAI'S ENDING (?iaiBurst=0|a|b|c; ADR-deathblow-moves). The owner, 2026-12-06 (round 4 of the iai, deathblow.js): its
// last cut lands front to back (he zipped through him), so the beam comes out of his BACK along the zip and he is knocked
// back that way (the blow's line: o.beam), and it stops `iai.gapMin` m short of the hero, who stands on that line; and
// "the burst sparks are also too circly/fireworks like. make it more spiky/slash cool effect like. show me some
// variations": on the iai's last cut the rings, the crescent and the round sprays give way to
//   a  the cross: two long thin slashes crossing on the wound, flashing again longer at the release, breaking into needles
//   b  needles: long thin needles thrown out of his back in a tight cone along the blow, a few short ones back
//   c  the cuts: every cut of the iai flashes across him at once as a thin straight line, then they slide apart in needles
//      (the default: the owner's pick, round 5, "C, the cuts")
//   0  the shapes of today's ending
const IAIB_OPTS = ['0', 'a', 'b', 'c'];
export const IAI_BURST = { opts: IAIB_OPTS, mode: IAIB_OPTS.includes(q('iaiBurst')) ? q('iaiBurst') : 'c' };
export const setIaiBurst = (m) => (IAI_BURST.mode = IAIB_OPTS.includes(m) ? m : 'c');
/** The iai's last cut is being drawn (its beam stops short of the hero). */
const iaiLast = (kf) => !!kf?.bl?.iai && !!kf.bl.last;
/** Its burst's variant, '' when today's shapes are drawn. */
const iaiB = (kf) => (iaiLast(kf) && IAI_BURST.mode !== '0' ? IAI_BURST.mode : '');
const MM = () => DB_LANCE.mode === 'm';
/** A blob drawn over the scene (l: the beam through him, never cut by his body). */
const SEEN = FIRE_KIND.void + FIRE_SEEN;
/** g, h, i: the clip's black and white from the contact, its shapes drawn frame by frame (round 9). */
const CLIP = () => DB_LANCE.mode === 'g' || DB_LANCE.mode === 'h' || DB_LANCE.mode === 'i' || DB_LANCE.mode === 'j' || DB_LANCE.mode === 'k' || DB_LANCE.mode === 'l' || DB_LANCE.mode === 'm';

/** The numbers (m, s; heat as the fire field reads it). */
export const LANCE_LOOK = Object.freeze({
  // the contact's hold and when the impact frames begin, per variant (the kill frame's own: 0.12 / 0.12)
  hold: { a: 0.14, b: 0.22, c: 0.22, d: 0.14, e: 0.02, f: 0.14, g: 0, h: 0, i: 0, j: 0.25, k: 0.18, l: 0.18, m: 0.18 },
  // the impact frames for the round-7 looks (one letter per 1/30 s, the kill frame's W paper; null: the kill frame's)
  frames: { d: 'WWWWWWWW', e: 'WWWWWWWWWW', f: 'WWWWWWWW', g: 'WWWBRWWK', h: 'WWWWWW', i: 'WWWWWW', j: 'WWWBRWWK', k: 'WWWMMWW', l: 'WWWMMWW', m: 'WWWMMWW' },
  // after the frames: [s, scale] of slow motion (the kill frame's own: 0.35 s at 0.4)
  slow: { a: [0.4, 0.4], b: [0.45, 0.38], c: [0.6, 0.32], d: [0.55, 0.34], e: [0.55, 0.34], f: [0.55, 0.34], g: [0.55, 0.34], h: [0.55, 0.34], i: [0.55, 0.34], j: [0.55, 0.34], k: [0.7, 0.34], l: [0.95, 0.34], m: [1.1, 0.34] },
  // the line: from `front` m before his centre to `len` m past it, a blob every `step` m; `core` the white heart
  // just out of his back (`exit` m past his centre), tapering to `tip` at the far end
  line: { front: 0.9, exit: 0.35, step: 0.07, len: { a: 6.5, b: 7.5, c: 8.5, d: 8.5, e: 8.5, f: 8.5, g: 8.5, h: 8.5, i: 8.5, j: 8.5, k: 8.5, l: 8.5, m: 8.5 }, w: [0.12, 0.55, 0.07], heat: [1.3, 3.0, 0.9], life: [0.22, 0.38] },
  head: { n: 8, speed: 30, size: 0.42, heat: 2.6, life: 0.24 }, // the racing head out of his back
  // the cross flare at the exit, in the picture's plane: long [right, up] rays, short rays, the core, the halo
  flare: { long: [2.6, 1.7], w: 0.28, short: 12, shortLen: [0.4, 0.9], core: 0.8, heat: 2.6, life: 0.16, halo: { r: 0.7, n: 34, grow: 3.2, w: 0.2, life: 0.26 } },
  // the wind-up ring (b, c): radius from r0 to r1 over `dur` s of the last cut, turning `spin` rad/s, an arc of
  // `arc` of the circle; the core on his chest; crescents round him
  ring: { r0: 2.1, r1: 0.55, dur: 0.42, spin: 9, arc: 0.82, n: 30, w: 0.24, heat: [1.5, 2.7], core: [0.18, 0.6], crescents: 3, cresR: [1.2, 1.8] },
  // the paper frame's ink splat (c): spikes round the wound
  splat: { n: 24, len: [0.8, 2.8], w: 0.46, step: 0.07, heat: 2.6, life: 0.42, core: 1.4 },
  // the burst when the world comes back: streaks along the line (`spread` rad off it), sparks
  burst: { n: { a: 26, b: 32, c: 52, d: 46, e: 46, f: 46, g: 52, h: 52, i: 52, j: 52, k: 40, l: 0, m: 0 }, seg: 10, speed: [10, 28], spread: 0.26, up: 0.35, w: [0.34, 0.05], heat: 2.1, life: [0.32, 0.6], drag: 2.2, core: 1.1, sparks: { a: 40, b: 50, c: 90, d: 110, e: 110, f: 110, g: 120, h: 120, i: 120, j: 120, k: 120, l: 0, m: 0 } },
  // d, e: the charge on the blade's point through the run-in (u: 0 at the last cut's start, 1 at its wind-up's end):
  // the core; the streak behind it (`len` m, a blob every `step`); the crown's spikes (red: low heat); the fan ahead
  // (sized for the game camera, ~28 m off: a 0.1 m blob is ~4 px there, so everything here is big). `path`: the
  // streak the point leaves along its own swing (the last `n` points, ~1/60 s apart), the motion's diagonal on screen
  charge: {
    core: [0.5, 1.5], coreHeat: [2.2, 3.0], life: 0.06,
    trail: { len: [2.0, 7.0], step: 0.12, w: [0.35, 0.9, 0.08], heat: [2.8, 1.0] },
    path: { n: 16, keep: 0.16, step: 0.1, w: [0.6, 0.1], heat: [2.9, 1.2] },
    spikes: { n: 12, len: [1.2, 3.8], step: 0.14, w: [0.5, 0.06], heat: [1.5, 0.6] },
    fan: { n: 6, spread: 0.42, len: [1.5, 4.5], step: 0.15, w: [0.42, 0.05], heat: [2.4, 0.8] },
  },
  // d, e: the ring round the wound at the contact (in the picture's plane; hot to the end of the paper frames: ink)
  iring: { r: 1.8, n: 70, arc: 0.86, w: 0.36, heat: 2.4, heatEnd: 1.4, life: 0.32 },
  // d, e: needle sparks at the contact (glyph particles), both ways along the blow
  needles: { n: 70, speed: [10, 30], fan: 0.9, life: [0.18, 0.42], size: [0.08, 0.12] },
  // d, e: red smears behind him (wide, dull, slow): at the contact and with the burst
  smear: { n: 8, seg: 10, back: 0.9, side: [0.3, 1.6], speed: [3, 9], size: [0.7, 0.25], heat: [0.36, 0.5], life: [0.6, 0.95], drag: 1.6 },
  // d, e: the paper frames' ink: a comet out of his back (from `s0` m past his centre, `len` long, `wide` m at its
  // widest, rounded at the far end, `gap` of its blobs left out: ragged) and the streak's lines back toward the hero,
  // both turned `tilt` rad off the blow so the splash crosses the picture on a diagonal, as on the reference's frame
  comet: { s0: 0.35, len: 4.6, wide: 2.2, tilt: 0.6, gap: 0.22, step: 0.24, size: 0.62, heat: 2.5, heatEnd: 1.6, life: 0.22, edge: 26 },
  lines: { n: 7, len: [3.0, 7.0], side: [0.3, 1.6], step: 0.12, w: 0.24, heat: 2.5, life: 0.22 },
  rim: [0.72, 0.16, 0.03], // d, e: the ink's rust-red edge on the paper (linear)
  spark: { size: [0.07, 0.12], color: [1.0, 0.75, 0.7], colorEnd: [0.45, 0.04, 0.05] },
  // f, every blow: the paper flash (`at` real s after the contact, inside the blow's hit-pause; one letter per 1/30 s)
  tap: { at: 0.035, frames: 'WW' },
  // f: the streak on the point through each swing (from `from` of its wind-up): a red ribbon `w` wide (point to tail)
  // and, `hot`, a white core along its leading `core` share; `faint` (ramp, before the last) scales the red's size and heat
  streak: { from: 0.5, keep: 0.24, life: 0.09, w: [0.38, 0.08], red: [1.45, 1.05], deep: [1.15, 0.8], core: 0.55, coreW: 0.42, coreHeat: [2.9, 1.9], faint: [0.6, 0.7] },
  // f: the aftershock at the contact (the last blow `last` x bigger). crescent: in the picture's plane, `half` m each
  // side of its middle, bowed `sag` of its length, its chord along the swing on screen (square to the blow when the
  // swing is within acos(`along`) of it), starting `ahead` m on and flying at `speed`; a white core row, a red row behind. lines: `n` parallel speed lines out of his back. ring: thin,
  // in the picture's plane, snapping out
  after: {
    last: 1.45,
    crescent: { step: 0.07, half: 1.5, sag: 0.22, along: 0.82, ahead: 0.45, speed: 12, drag: 3.2, w: 0.16, wRed: 0.3, back: 0.12, heat: 2.7, heatRed: 1.35, life: 0.34 },
    lines: { n: 9, spread: 1.1, up: 0.45, start: [0.45, 1.0], len: [1.6, 3.4], step: 0.1, w: 0.15, heat: [2.7, 1.3], speed: [14, 24], drag: 2.6, life: [0.22, 0.3] },
    ring: { n: 52, r: 0.35, grow: 10, drag: 4, w: 0.14, heat: 2.4, life: 0.24 },
  },
  // g, h, i: the clip's frames, one shape each (splat0 small, splat big, lines, frags, comet; '' nothing), and the
  // paper's vignette (the share it greys toward the picture's edge)
  clip: {
    g: ['splat0', 'splat', 'splat', 'lines', 'lines', 'frags', 'comet', ''], h: ['splat0', 'splat', 'splat', 'frags', 'comet', 'comet'],
    i: ['splat0', 'splat', 'splat', 'frags', 'comet', 'comet'], k: ['', '', '', '', '', 'comet', 'comet'], l: ['', '', '', '', '', '', ''], m: ['', '', '', '', '', '', ''], vig: 0.42,
  },
  // i, every blow before the last: one paper frame of the small splat on the contact
  tapClip: { at: 0, frames: 'W' },
  // the splat in the picture's plane at the wound (m; times `k`: 0.55 the small one): a filled blot `core` m across, its
  // ragged rim of `spikes`, `streaks` trailing along the blow on screen (a few back the other way), `flecks` of ink
  splatInk: { core: 2.4, step: 0.3, blob: 0.62, spikes: 28, spike: [0.9, 3.4], streaks: 12, streak: [3.5, 8.0], back: 3, fan: 0.3, flecks: 22, fleckR: [3.0, 6.5], fleck: [0.18, 0.4], lineStep: 0.14, streakW: 0.36, heat: 2.6 },
  // the lines frame (white on black, then red): the lance's line along the blow on screen and a ring round the wound
  linesInk: { front: 4.0, len: 9.0, step: 0.12, w: 0.2, ring: 1.5, ringN: 64, streaks: 7, heat: 2.7 },
  cometInk: { len: 6.0, wide: 3.0, tilt: 0.45, step: 0.3, blob: 0.55, gap: 0.18, edge: 30 },
  fragsInk: { n: 22, len: [0.6, 2.0], spread: 1.6, from: -5, to: 8, w: 0.16, heat: 2.6 },
  // f, the paper frame's ink stroke along the swing: on through the contact `past` m, `w` at its widest
  inkLine: { step: 0.09, past: 2.6, w: 0.28, heat: 2.6, heatEnd: 1.8, cometSmall: 0.72 },
  // j, every blow (the last `last` x bigger): the red wave on the point (f's streak `streakW` x wider); at the contact
  // the star in the picture's plane (a core, `rays` spikes `ray` m long, hot at the root and red at the tip), `shards`
  // of red flying out of it, a red `glow` round his chest that lingers; the last blow's blast after the paper: `n`
  // streaks along the swing on screen both ways (`spread` rad), the CLIP red spray with it
  wave: {
    last: 1.4, streakW: 1.9,
    // the swing's arc stamped at the contact (the clip's crescent: the swings are a few frames, the streak on the point
    // hardly shows): along the blade's path, `w` thin at its start to thick at the contact, red with a hot core on its
    // last `core` share, fading over `life` s (the contact end last)
    arc: { step: 0.08, w: [0.1, 0.6], heat: [1.05, 1.35], core: 0.4, coreW: 0.38, coreHeat: [1.85, 2.35], life: [0.16, 0.3] },
    star: { core: 0.6, coreHeat: 2.25, coreLife: 0.12, rays: 11, ray: [0.8, 2.3], step: 0.08, w: [0.3, 0.04], heat: [2.4, 1.1], life: 0.15 },
    shards: { n: 18, speed: [5, 12], size: [0.12, 0.22], heat: 1.35, life: [0.3, 0.55], drag: 2.8, sparks: 26 },
    glow: { n: 7, r: 0.7, size: [0.7, 1.3], heat: 0.62, life: 0.55, rise: 0.4 },
    blast: { n: 26, seg: 9, spread: 0.22, speed: [12, 30], w: [0.32, 0.05], heat: 1.9, life: [0.3, 0.55], drag: 2.4 },
  },
  // k, the last blow's finale at the contact (alive `life` fx s: through the hold and the frames, cooling to red so
  // the last frames still print it): the streak along the blow from `back` m behind the hero to `ahead` m past him
  // (thick and hot at the wound), the four-point star in the picture's plane (`points` long rays, the rest short),
  // the crescent round him (`arc` of a circle `r` m, on the side the blow comes from), `spikes` of red round it
  stream: { back: 3.2, ahead: 7.5, step: 0.12, w: [0.14, 0.62, 0.08], heat: [1.5, 2.8, 1.2], life: 0.36, heatEnd: 0.7 },
  finale: {
    star: { long: 2.8, short: 1.2, n: 8, step: 0.07, w: 0.62, heat: 2.7, life: 0.36, core: 0.95 },
    crescent: { r: 1.75, arc: 0.6, n: 56, w: 0.38, heat: 2.5, life: 0.36 },
    spikes: { n: 22, len: [0.7, 2.2], r: 1.0, step: 0.1, w: [0.24, 0.04], heat: 1.25, life: 0.36 },
  },
  // k, the beam when the colour comes back (real s from the release): a head racing from `from` m behind the hero to
  // `to` m past the boss over `dur` s, its trail a hot core `core` wide in a red glow `glow` wide, each blob alive
  // `life`; `fan` streaks thrown along the blow off the head each frame
  beam: { from: 3.5, to: 14, dur: 0.32, step: 0.14, core: 0.42, glow: 1.05, coreHeat: 2.7, glowHeat: 1.45, life: [0.28, 0.5], fan: 3, fanSpeed: [18, 34], fanW: 0.18, fanLife: 0.28 },
  // l, the beam as a kamehameha (round 12), real s from the release: a spiky ball grows on the wound over `charge`
  // (its core `ball.r` m, `spikes` in the picture's plane growing to `len`, sparks drawn in from `suckR`), then the beam
  // shoots out of it along the blow over `fire` (the head eased out to `to` m past the wound, a bulb `head` wide), holds
  // `hold`, thins and fades over `fade`. Redrawn every frame with a short `life` (fx s), so it holds and thins as one.
  // Every blob is drawn over the scene: the part inside him was cut away by his body (the owner: "it looks like it's clipping").
  // m, the clip's last hit as close as the house style gets (round 13; its frames 98-140 at 30 fps). At the contact
  // (`contact`): a thin lance flying out of his back along the blow (`lance`: blobs thrown at `speed`), a ring round the
  // blow's line (in the plane square to it, `ring`), radial `rays` on his far side. After the frames (real s from the
  // release): the `rush` (a wide cone racing from `back` m behind the hero to the wound in `dur`, its tail dying behind
  // it), the `hit` on the wound (a ring thrown out, a spiky burst, the boss driven back `push` m over `pushDur`), the
  // `bolt` out of his back to `to` m in `dur` (held to `hold`), the line bursting into jagged `shards` at `at`, and red
  // `ribbons` drifting off it. Round 17 (the owner: the beam starts at the last hit point and the boss is always a
  // layer on top of it): no rush (`rush.on` false), no entry flash or ring, and the hit with `under` depth-tested like
  // the bolt, so nothing of it is ever drawn over him.
  clipM: {
    contact: {
      lance: { n: 18, speed: [8, 16], size: [0.3, 0.12], heat: 2.6, life: 0.36, drag: 3.2 }, // (stops a few metres past him)
      ring: { r: 0.95, n: 44, w: 0.2, heat: 2.4, life: 0.36 },
      rays: { n: 16, len: [0.8, 2.6], step: 0.12, w: [0.26, 0.04], heat: [2.4, 1.1], life: 0.3, cone: 1.2 },
    },
    rush: { on: false, back: 5, dur: 0.12, step: 0.1, tail: 2.2, w: [0.25, 1.0], heat: [1.1, 2.5], life: 0.022 },
    under: true, // (round 17: the hit's ring and spikes depth-tested too: he is always drawn over every blob of it)
    // (round 17: the palette the kill lends the void slot, on top of `glare`: the fire field's tongues climb the
    //  picture and its warp smears it, both after the depth test, so heat below him would climb over him; flat here)
    pal: { lick: 0, warp: 0.15 },
    hit: { ring: { r: [0.5, 2.2], n: 48, w: 0.26, heat: 2.6, life: 0.16, speed: 9 }, spikes: 22, len: [0.5, 2.0], step: 0.12, w: [0.26, 0.05], hollow: 0.6, heat: [2.7, 1.2], life: 0.1, shake: 0.55 },
    push: 1.0, pushDur: 0.32,
    // (round 16, the owner: "not like cover him but have the beam travel through the boss": it goes in at his front
    //  (`body` m before his centre: a small flash there drawn over him), the rest depth-tested so his body hides it inside
    //  him, and it comes out of his back (`exit`: a spray along the blow); it rides with him as he is driven back)
    bolt: { body: 0.3, from: 0, entry: { core: 0, heat: 2.6 }, exit: { n: 14, seg: 5, speed: [6, 14], spread: 0.35, w: [0.28, 0.05], heat: 2.3, life: [0.2, 0.35], drag: 2.6 }, to: 4.5, dur: 0.16, hold: 0.52, step: 0.12, core: [0.24, 0.08], glow: [0.6, 0.3], coreHeat: [2.8, 1.25], glowHeat: [1.6, 0.85], life: 0.035, jag: 0.14,
      // the owner, round 15: the beam shoots out whole, travels only `to` m past his back and stops (eased out over `dur`),
      // THEN it fizzles: from `fizzle` s it breaks into dashes `dash` m long that go out one by one (the far end first,
      // `gap` the share dark), cooling to red, `embers` a frame left where it goes out
      dash: 0.6, gap: [0, 1.05], fizzle: 0.24, embers: 6, ring: { r: 0.55, n: 0, w: 0.08, heat: 1.9 } },
    shards: { at: 0.36, every: 0.3, n: 3, seg: 6, speed: [6, 16], along: [-3, 8], w: [0.32, 0.05], heat: 2.2, life: [0.25, 0.5], drag: 2.4, sparks: 60 },
    ribbons: { at: 0.5, n: 90, size: [0.16, 0.4], heat: 0.8, life: [0.45, 0.85], drift: 0.8, rise: 0.35 },
  },
  beamL: {
    charge: 0.2, fire: 0.16, hold: 0.34, fade: 0.22, to: 13, step: 0.12, life: 0.035,
    core: [0.42, 0.3], glow: [1.0, 0.75], coreHeat: 2.8, glowHeat: 1.55, head: 1.5, wave: 0.16,
    ball: { r: [0.3, 0.95], heat: 2.9, spikes: 16, len: [0.4, 2.4], step: 0.1, w: [0.3, 0.05], spikeHeat: [2.6, 1.3], kick: 1.45, suck: 5, suckR: [1.8, 2.8], suckLife: 0.16 },
    sparks: 3,
  },
  // j, the blow's weight on top of the deathblow's own (deathblow.js): the hit-pause of the blows before the last
  // `hold` x, the shake and the punch `shake` x, the shove and the jolt
  weight: { hold: 1.35, shake: 1.7, punch: 1.3, shove: 1.5, jolt: 1.4 },
  // ?dbEasy=: grey (every frame `gain` x as bright, the paper's edge `vig`), fade (the first frames `fadeIn` of the way
  // in, the last ones `fadeOut`), nodark / fewer (their frames and shapes)
  easy: {
    gain: 0.6, vig: 0.62, fadeIn: [0.4, 0.75], fadeOut: [0.7, 0.35],
    nodark: { frames: 'WWWWWW', shapes: ['splat0', 'splat', 'splat', 'frags', 'comet', 'comet'] },
    fewer: { frames: 'WWBW', shapes: ['splat0', 'splat', 'lines', 'comet'] },
    both: { frames: 'WWWW', shapes: ['splat0', 'splat', 'frags', 'comet'] },
  },
  // the iai's ending (?iaiBurst=): `gapMin` m left between the beam's head and the hero; a needle is a straight line of
  // heat, thin at its ends (`w` at its widest), hot at its heart; `fly`: m/s a thrown needle travels, all of it at once
  iai: {
    gapMin: 1.0,
    cross: { len: [3.6, 5.6], turn: 1.1, w: 0.3, step: 0.09, heat: [3.0, 1.4], life: [0.32, 0.2], needles: 12, nLen: [0.6, 1.5], fly: [5, 12] },
    needles: { n: 22, cone: 0.38, up: 0.3, len: [1.2, 3.4], back: 6, backLen: [0.4, 1.0], w: 0.26, step: 0.09, heat: [2.9, 1.3], life: [0.3, 0.42], fly: [3, 9] },
    cuts: { len: 2.8, w: 0.22, step: 0.09, heat: [2.9, 1.3], life: [0.36, 0.24], slide: 2.2, needles: 2, nLen: [0.5, 1.2] },
    drag: 2.4,
  },
});

/** j: the last blow's frames and their shapes for ?dbEasy= (nodark and fewer together: four paper frames). */
const easyRun = () => {
  const E = LANCE_LOOK.easy, nd = easy('nodark'), fw = easy('fewer');
  if (nd && fw) return E.both;
  if (nd) return E.nodark;
  if (fw) return E.fewer;
  return null;
};
/** j, ?dbEasy=: how bright the kill frame prints (grey) and how far in it is at `fl` s into its `nF` frames (fade). */
export function lanceEasy(fl, nF, frame) {
  const E = LANCE_LOOK.easy, on = J();
  let mix = 1;
  if (on && easy('fade')) {
    const i = Math.floor(fl / frame), left = nF - 1 - i;
    if (i < E.fadeIn.length) mix = Math.min(mix, E.fadeIn[i]);
    if (left < E.fadeOut.length) mix = Math.min(mix, E.fadeOut[E.fadeOut.length - 1 - left]);
  }
  return { gain: on && easy('grey') ? E.gain : 1, mix };
}
/** j: the deathblow's extra weight per blow (null: none). */
/** m, the beam through him: the last blow's own drive-back (clipM.push) is his weight, so the arena slam (?slam=a,
 *  duelist/slam.js) does not throw him on top of it (the owner approved the ending as filmed, 2026-12-06). */
export const lanceBeamThrough = () => MM() && KILLFX_MODE() !== '0';
export const lanceWeight = () => (J() && KILLFX_MODE() !== '0' ? LANCE_LOOK.weight : null);

/** f's streak path: d's, kept longer (the whole swing). */
const PATH_F = Object.freeze({ ...LANCE_LOOK.charge.path, n: 30, keep: LANCE_LOOK.streak.keep });

let KILLFX_MODE = () => 'b';
/** The kill frame tells the lance how to read its own switch (no import cycle). */
export const lanceBind = (fn) => (KILLFX_MODE = fn);
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const V = (k) => (k !== '0' && OPTS.includes(k) ? k : 'a');
const REF = () => 'defghijklm'.includes(DB_LANCE.mode) && DB_LANCE.mode !== '0'; // (the round-7 looks; f: d's last blow)
const PRE = { lent: false, armed: false, t0: -1, last: -1, path: new Float32Array(3 * 32), pt: new Float32Array(32), pn: 0, blow: -1, seen: -1 }; // (+ the charge's point path, pooled) // the wind-up: the last cut's start (real time)

/** The kill frame's contact hold for the switch (null: the kill frame's own). */
export const lanceHold = () => (lanceOn() ? LANCE_LOOK.hold[V(DB_LANCE.mode)] : null);
/** The slow motion after the frames (null: the kill frame's own). */
/** The iai's slow motion after its burst (the owner, 2026-12-07, "still too slow": the lance's [1.1, 0.34], min-merged with
 *  the kill hold's 0.03, held the world and gcd near still for 1.1 s): short, and SET, not merged, so it runs at its own
 *  scale and the stick moves him through it. */
export const IAI_SLOW = Object.freeze(Object.assign([0.3, 0.45], { set: true }));
export const lanceSlow = (kf) => (lanceOn() ? (iaiLast(kf) ? IAI_SLOW : LANCE_LOOK.slow[V(DB_LANCE.mode)]) : null);

/** The impact frames for the switch (null: the kill frame's own). */
/** The palette the kill frame lends the void slot for the finisher's lance, or null for its own pick (m: glare, flat). */
export const lancePal = (base) => (MM() && LANCE_LOOK.clipM.under && base ? { ...base, ...LANCE_LOOK.clipM.pal } : null);
export const lanceFrames = () => (lanceOn() ? (J() && !KF() && easyRun()?.frames) || LANCE_LOOK.frames[DB_LANCE.mode] || null : null);
/** The paper's ink edge colour for the switch (null: none). */
export const lanceRim = () => (REF() ? LANCE_LOOK.rim : null);

/** A point at the boss's chest `s` m along the blow from his centre. */
function along(kf, s, out) {
  const b = kf.game?.dragon?.position, d = kf.d;
  out.x = fin(b?.x) + d.x * s;
  out.y = fin(b?.y) + 1.15;
  out.z = fin(b?.z) + d.z * s;
  return out;
}
const P0 = { x: 0, y: 0, z: 0 }, P1 = { x: 0, y: 0, z: 0 };

/** The contact (the kill frame's start): the line through him, the racing head, the cross flare and its halo. */
export function lanceContact(kf, late = false) {
  try {
    if (!lanceOn() || !kf?.blood) return;
    if (CLIP() && !late) return; // (g, h, i: the paper comes first; the lance with the colour, lanceRelease)
    const F = kf.game?.fx?.fire, L = LANCE_LOOK.line, k = V(DB_LANCE.mode), d = kf.d;
    if (!F) return;
    const len = L.len[k], n = Math.round((L.front + len) / L.step);
    for (let i = 0; i <= n; i++) {
      const s = -L.front + (L.front + len) * (i / n);
      // (thin before him, the white heart just out of his back, tapering to the far end)
      let u, w, h;
      if (s < L.exit) {
        u = (s + L.front) / (L.front + L.exit);
        w = L.w[0] + (L.w[1] - L.w[0]) * u * u;
        h = L.heat[0] + (L.heat[1] - L.heat[0]) * u * u;
      } else {
        u = (s - L.exit) / Math.max(0.01, len - L.exit);
        w = L.w[1] + (L.w[2] - L.w[1]) * Math.sqrt(u);
        h = L.heat[1] + (L.heat[2] - L.heat[1]) * u;
      }
      if (CLIP()) (w *= 0.5), (h = Math.min(h, 2.2)); // (g, h, i: a thin hot line, no white heart on his chest)
      along(kf, s, P0);
      F.spawn({ x: P0.x, y: P0.y + kf._r(-0.015, 0.015), z: P0.z, life: L.life[0] + (L.life[1] - L.life[0]) * (1 - u), size: w, sizeEnd: w * 0.3, heat: h, heatEnd: 0.25, kind: 'void' });
    }
    // the head: a few hot blobs racing on out of his back along the blow
    const H = LANCE_LOOK.head;
    along(kf, L.exit + 0.2, P0);
    for (let i = 0; i < (CLIP() ? 0 : H.n); i++) {
      const sp = H.speed * (0.7 + 0.3 * (i / Math.max(1, H.n - 1)));
      F.spawn({ x: P0.x, y: P0.y, z: P0.z, vx: d.x * sp, vy: 0, vz: d.z * sp, life: H.life, size: H.size * (1 - 0.1 * i), sizeEnd: 0.05, heat: H.heat, heatEnd: 0.4, kind: 'void', drag: 1.2 });
    }
    if (!CLIP()) flare(kf, F); // (g, h, i: no cross flare and halo, no ring round the wound: they read as a gun sight)
    if (REF()) {
      if (!CLIP()) impactRing(kf, F);
      needles(kf);
      smears(kf, F, 1);
    }
  } catch (err) {
    console.error('[lance] contact failed', err);
  }
}

/** The cross flare at the exit, in the picture's plane: two long rays each way, short ones, a core, a halo. */
function flare(kf, F) {
  const FL = LANCE_LOOK.flare, cr = kf.cr, cu = kf.cu;
  along(kf, LANCE_LOOK.line.exit, P1);
  const ray = (ax, ay, az, len, w, life) => {
    const n = Math.max(3, Math.round(len / 0.07));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      F.spawn({ x: P1.x + ax * len * t, y: P1.y + ay * len * t, z: P1.z + az * len * t, life: life * (1 - 0.4 * t), size: w * (1 - 0.8 * t), sizeEnd: 0.02, heat: FL.heat - 1.4 * t, heatEnd: 0.2, kind: 'void' });
    }
  };
  for (const sg of [1, -1]) {
    ray(cr.x * sg, cr.y * sg, cr.z * sg, FL.long[0], FL.w, FL.life);
    ray(cu.x * sg, cu.y * sg, cu.z * sg, FL.long[1], FL.w, FL.life);
  }
  for (let i = 0; i < FL.short; i++) {
    const a = kf._r(0, Math.PI * 2), c = Math.cos(a), s = Math.sin(a);
    ray(cr.x * c + cu.x * s, cr.y * c + cu.y * s, cr.z * c + cu.z * s, kf._r(FL.shortLen[0], FL.shortLen[1]), FL.w * 0.6, FL.life * 0.8);
  }
  F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: FL.life, size: FL.core, sizeEnd: FL.core * 1.4, heat: 3.0, heatEnd: 0, kind: 'void' });
  const HA = FL.halo;
  for (let i = 0; i < HA.n; i++) {
    const a = (i / HA.n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const ox = cr.x * c + cu.x * s, oy = cr.y * c + cu.y * s, oz = cr.z * c + cu.z * s;
    F.spawn({ x: P1.x + ox * HA.r, y: P1.y + oy * HA.r, z: P1.z + oz * HA.r, vx: ox * HA.grow, vy: oy * HA.grow, vz: oz * HA.grow, life: HA.life, size: HA.w, sizeEnd: 0.03, heat: 1.7, heatEnd: 0.2, kind: 'void', drag: 3 });
  }
}

/** g, h, i: the paper frames are over: the colour lance (then the kill frame's burst). */
export function lanceRelease(kf) {
  // (the lance itself is left out: from the game camera it runs away from the eye and printed as a white lump
  //  on his chest after the paper; the burst's streaks and sparks carry the colour back)
  void kf;
}

/** g, h, i: the kill frame entered paper frame `idx`: its shape (LANCE_LOOK.clip), drawn for that frame only. */
export function lanceInkFrame(kf, idx) {
  try {
    if (!CLIP() || !kf?.blood) return;
    const F = kf.game?.fx?.fire, key = ((J() && !KF() && easyRun()?.shapes) || LANCE_LOOK.clip[DB_LANCE.mode === 'j' ? 'g' : DB_LANCE.mode])?.[idx];
    if (!F || !key) return;
    const b = kf.game?.dragon?.position;
    if (!b) return;
    CL.c.x = fin(b.x); CL.c.y = fin(b.y) + 1.15; CL.c.z = fin(b.z);
    CL.d.x = kf.d.x; CL.d.z = kf.d.z;
    const lastIdx = (lanceFrames() || '').length - 1, fr = 1 / 30;
    // (?dbEasy=fade: a frame only part of the way in shows its shapes through in colour: deep red, not hot, there; red
    //  still prints as ink)
    const hk = lanceEasy(idx * fr + fr * 0.5, lastIdx + 1, fr).mix < 1 ? 0.5 : 1;
    clipShape(kf, F, key, CL.c, CL.d, idx >= lastIdx, hk);
  } catch (err) {
    console.error('[lance] ink frame failed', err);
  }
}
const CL = { c: { x: 0, y: 0, z: 0 }, d: { x: 0, z: 1 } };

/** One of the clip's shapes in the picture's plane at `c` (the blow `d` on the floor), hot for one frame: the paper
 *  prints it as ink (the dark frames: white, or red). */
function clipShape(kf, F, key, c, d, last = false, hk = 1) {
  // (the last paper frame's shape lives that frame only: a frame and a bit spilled it into the colour)
  const cr = kf.cr, cu = kf.cu, life = (1 / 30) * 0.6 * (last ? 1.02 : 1.7) + 0.004; // (a frame and a bit in fx time, CONFIG.render.fxLive: never a frame missed)
  // the blow on screen (u, v: the camera's right and up), and square to it
  let du = d.x * cr.x + d.z * cr.z, dv = d.x * cu.x + d.z * cu.z;
  const dn = Math.hypot(du, dv) || 1;
  du /= dn; dv /= dn;
  const pu = -dv, pv = du;
  const at = (u, v, size, heat = 2.6) => F.spawn({ x: c.x + cr.x * u + cu.x * v, y: c.y + cr.y * u + cu.y * v, z: c.z + cr.z * u + cu.z * v, life, size, sizeEnd: size, heat: heat * hk, heatEnd: heat * hk * 0.12, kind: 'void' }); // (cooled by the time the colour is back: no white mass after the paper)
  const line = (u0, v0, u1, v1, w0, w1, step, heat) => {
    const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(2, Math.round(L / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      at(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, w0 + (w1 - w0) * t, heat);
    }
  };
  if (key === 'splat0' || key === 'splat') {
    const S = LANCE_LOOK.splatInk, k = key === 'splat0' ? 0.55 : 1, R = S.core * 0.5 * k;
    // the blot: filled, its edge a little ragged
    for (let y = -R; y <= R; y += S.step * k) for (let x = -R; x <= R; x += S.step * k) {
      const r = Math.hypot(x, y);
      if (r <= R * kf._r(0.8, 1.05)) at(x, y, S.blob * k, S.heat);
    }
    // the rim's spikes, all round (longer toward the blow's onward side)
    for (let i = 0; i < S.spikes; i++) {
      const a = (i / S.spikes) * Math.PI * 2 + kf._r(-0.12, 0.12), ca = Math.cos(a), sa = Math.sin(a);
      const ou = ca * du + sa * pu, ov = ca * dv + sa * pv, fw = 0.6 + 0.6 * Math.max(0, ca);
      const L = kf._r(S.spike[0], S.spike[1]) * k * fw;
      line(ou * R * 0.8, ov * R * 0.8, ou * (R + L), ov * (R + L), S.blob * k * 0.8, 0.05, S.lineStep * k, S.heat);
    }
    // the strokes trailing along the blow (a few back the other way), fanned a little
    for (let i = 0; i < S.streaks + S.back; i++) {
      const bk = i >= S.streaks ? -0.6 : 1, f = kf._r(-S.fan, S.fan), cf = Math.cos(f), sf = Math.sin(f);
      const ou = (du * cf + pu * sf) * bk, ov = (dv * cf + pv * sf) * bk, L = kf._r(S.streak[0], S.streak[1]) * k;
      const off = kf._r(-0.35, 0.35) * R;
      line(ou * R * 0.6 + pu * off, ov * R * 0.6 + pv * off, ou * (R + L) + pu * off, ov * (R + L) + pv * off, S.streakW * k, 0.04, S.lineStep * k, S.heat);
    }
    // flecks of ink flying off
    for (let i = 0; i < S.flecks; i++) {
      const a = kf._r(0, Math.PI * 2), r = kf._r(S.fleckR[0], S.fleckR[1]) * k;
      at(Math.cos(a) * r, Math.sin(a) * r, kf._r(S.fleck[0], S.fleck[1]) * k, S.heat);
    }
  } else if (key === 'lines') {
    const Ln = LANCE_LOOK.linesInk;
    line(-du * Ln.front, -dv * Ln.front, du * Ln.len, dv * Ln.len, Ln.w * 1.6, Ln.w * 0.5, Ln.step, Ln.heat); // (the lance)
    for (let i = 0; i < Ln.ringN; i++) {
      const a = (i / Ln.ringN) * Math.PI * 2;
      at(Math.cos(a) * Ln.ring, Math.sin(a) * Ln.ring, Ln.w, Ln.heat);
    }
    for (let i = 0; i < Ln.streaks; i++) {
      const off = kf._r(-0.6, 0.6), s0 = kf._r(0.3, 1.2), L = kf._r(1.2, 2.8);
      line(du * s0 + pu * off, dv * s0 + pv * off, du * (s0 + L) + pu * off * 1.3, dv * (s0 + L) + pv * off * 1.3, Ln.w, 0.03, Ln.step, Ln.heat);
    }
  } else if (key === 'frags') {
    const G = LANCE_LOOK.fragsInk;
    for (let i = 0; i < G.n; i++) {
      const s = kf._r(G.from, G.to), off = kf._r(-G.spread, G.spread), L = kf._r(G.len[0], G.len[1]);
      line(du * s + pu * off, dv * s + pv * off, du * (s + L) + pu * off, dv * (s + L) + pv * off, G.w, G.w * 0.5, 0.1, G.heat);
    }
  } else if (key === 'comet') {
    const Ln = LANCE_LOOK.linesInk;
    line(-du * Ln.front * 1.5, -dv * Ln.front * 1.5, du * 1.2, dv * 1.2, Ln.w * 0.8, Ln.w * 0.4, Ln.step, Ln.heat); // (the lance's thin line)
    for (let i = 0; i < Ln.ringN; i++) {
      const a = (i / Ln.ringN) * Math.PI * 2;
      at(Math.cos(a) * Ln.ring * 0.8, Math.sin(a) * Ln.ring * 0.8, Ln.w * 1.2, Ln.heat);
    }
    // the comet out of his back in the picture's plane, turned `tilt` off the blow (the clip's diagonal), rounded at
    // its far end, ragged, its rim spiked (the paper's rust edge rims it)
    const C = LANCE_LOOK.cometInk, ct = Math.cos(C.tilt), st = Math.sin(C.tilt), au = du * ct - pu * st, av = dv * ct - pv * st, bu = -av, bv = au;
    const half = (t) => C.wide * 0.5 * Math.pow(t, 0.55) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 5))) + 0.15;
    for (let s = 0; s <= C.len; s += C.step) {
      const t = s / C.len, h = half(t), m = Math.max(1, Math.round((2 * h) / C.step)), a0 = 0.4 + s;
      for (let j = 0; j <= m; j++) {
        if (kf._r(0, 1) < C.gap * (0.3 + t)) continue;
        const o = -h + 2 * h * (j / m);
        at(au * a0 + bu * o, av * a0 + bv * o, C.blob * kf._r(0.85, 1.15), 2.6);
      }
    }
    for (let i = 0; i < C.edge; i++) {
      const t = kf._r(0.1, 0.95), sg = i % 2 ? 1 : -1, a0 = 0.4 + t * C.len, h = half(t), L = kf._r(0.4, 1.4);
      line(au * a0 + bu * sg * h, av * a0 + bv * sg * h, au * (a0 + 0.3) + bu * sg * (h + L), av * (a0 + 0.3) + bv * sg * (h + L), 0.3, 0.05, 0.12, 2.6);
    }
  }
}

/** The impact frames begin (c): a splat of hot spikes round the wound, printed as black ink on the paper. */
export function lanceSplat(kf) {
  try {
    if ((DB_LANCE.mode !== 'c' && !REF()) || !kf?.blood || CLIP()) return; // (g, h, i: lanceInkFrame)
    const F = kf.game?.fx?.fire, S = LANCE_LOOK.splat, cr = kf.cr, cu = kf.cu;
    if (!F) return;
    if (DB_LANCE.mode === 'f' && DB_INK.mode === 'line') return inkLine(kf, F, (lanceFrames() ?? 'WWWWWWWW').length, LANCE_LOOK.after.last); // (f: the stroke)
    if (REF()) return inkComet(kf, F); // (d, e: the comet of ink out of his back and the streak's lines)
    along(kf, LANCE_LOOK.line.exit * 0.5, P1);
    F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: S.life, size: S.core, sizeEnd: S.core * 0.8, heat: S.heat + 0.4, heatEnd: 0.5, kind: 'void' }); // (the blot's body)
    for (let i = 0; i < S.n; i++) {
      const a = (i / S.n) * Math.PI * 2 + kf._r(-0.18, 0.18), c = Math.cos(a), s = Math.sin(a);
      const ox = cr.x * c + cu.x * s, oy = cr.y * c + cu.y * s, oz = cr.z * c + cu.z * s;
      // (the reference's splat: longer spikes along the blow's line on screen, the rest short and ragged)
      const len = kf._r(S.len[0], S.len[1]) * (i % 3 === 0 ? 1 : 0.55), n = Math.max(3, Math.round(len / S.step));
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        F.spawn({ x: P1.x + ox * len * t, y: P1.y + oy * len * t, z: P1.z + oz * len * t, life: S.life * (1 - 0.3 * t), size: S.w * (1 - 0.85 * t), sizeEnd: 0.03, heat: S.heat, heatEnd: 0.3, kind: 'void' });
      }
    }
  } catch (err) {
    console.error('[lance] splat failed', err);
  }
}

/** The world comes back: streaks along the line out of his back (c: both ways), a core, sparks. */
export function lanceBurst(kf) {
  try {
    if (!lanceOn() || !kf?.blood) return;
    const F = kf.game?.fx?.fire, A = kf.game?.fx?.add, B = LANCE_LOOK.burst, k = V(DB_LANCE.mode), d = kf.d, both = k === 'c' || REF();
    if (!F) return;
    along(kf, LANCE_LOOK.line.exit, P1);
    if (!CLIP()) F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: 0.16, size: B.core * (both ? 1.3 : 1), sizeEnd: 0.2, heat: 3.0, heatEnd: 0, kind: 'void' }); // (g, h, i: no white core: it read as a lamp on his chest)
    const n = B.n[k], clip = CLIP() && kf.cr && kf.cu;
    for (let i = 0; i < n; i++) {
      const back = both && i % 3 === 2 ? -1 : 1; // (c: a third of them back along the line, through him toward the hero)
      const fan = kf._r(-B.spread, B.spread), c = Math.cos(fan), sn = Math.sin(fan);
      let ux = (d.x * c - d.z * sn) * back, uz = (d.z * c + d.x * sn) * back, uy = kf._r(-B.up, B.up) * 0.5;
      if (clip) {
        // (g, h, i: a red spray in the picture's plane: streaks along the blow run away from the game camera and
        //  stacked into white lumps on his chest)
        const a = kf._r(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a);
        ux = kf.cr.x * ca + kf.cu.x * sa; uy = kf.cr.y * ca + kf.cu.y * sa; uz = kf.cr.z * ca + kf.cu.z * sa;
      }
      const top = kf._r(B.speed[0], B.speed[1]), life = kf._r(B.life[0], B.life[1]);
      const ox = back < 0 ? -LANCE_LOOK.line.exit * 2 * d.x : 0, oz = back < 0 ? -LANCE_LOOK.line.exit * 2 * d.z : 0;
      for (let j = 0; j < B.seg; j++) {
        const f = j / (B.seg - 1), sp = top * (0.35 + 0.65 * f); // (the fast head, the slow tail: a streak)
        F.spawn({
          x: P1.x + ox, y: P1.y + kf._r(-0.08, 0.08), z: P1.z + oz, vx: ux * sp, vy: uy * sp, vz: uz * sp,
          life: life * (0.6 + 0.4 * f), size: B.w[0] * (0.5 + 0.5 * f), sizeEnd: B.w[1], heat: B.heat * (0.7 + 0.3 * f) * (clip ? 0.55 : 1), heatEnd: 0.2, kind: 'void', drag: B.drag,
        });
      }
    }
    const SP = LANCE_LOOK.spark;
    if (A) {
      for (let i = 0, m = B.sparks[k]; i < m; i++) {
        const back = both && i % 3 === 2 ? -1 : 1, fan = kf._r(-0.6, 0.6), c = Math.cos(fan), sn = Math.sin(fan), sp = kf._r(4, 16);
        A.spawn({
          x: P1.x, y: P1.y + kf._r(-0.2, 0.2), z: P1.z, vx: (d.x * c - d.z * sn) * sp * back, vy: kf._r(-1, 3), vz: (d.z * c + d.x * sn) * sp * back,
          life: kf._r(0.25, 0.6), size: kf._r(SP.size[0], SP.size[1]), sizeEnd: 0.03, glyph: ".'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 1.5, gravity: -4,
        });
      }
    }
    if (J() && !LL()) blast(kf, F); // (l: the beam is the release)
    if (REF() && !CLIP()) smears(kf, F, 1.2);
  } catch (err) {
    console.error('[lance] burst failed', err);
  }
}

/** Every frame (b, c): through the deathblow's last cut, before it lands, a ring spirals in on his chest. (d, e: the
 *  charge on his blade's point instead; f: the streak on the point through EVERY blow's swing, d's charge on the last) */
export function lancePrelude(kf) {
  try {
    const k = DB_LANCE.mode;
    if (k !== 'b' && k !== 'c' && !REF()) return (PRE.armed = false);
    if (KILLFX_MODE() === '0') return (PRE.armed = false);
    const g = kf?.game, P = g?.player, S = P?.db, F = g?.fx?.fire;
    const now = kf.realNow, every = lanceEvery();
    const lastCut = !!S && S.n >= 1 && S.i >= S.n - 1;
    // (the deathblow's iai, player/deathblow.js: its blade is sheathed through the set and he zips through him, so the
    // point's streak would draw a dot behind him and a bar across the teleport; its cuts bring their own: lanceBlow)
    if (S?.iai) PRE.pn = 0;
    // (never in the tail, after the last blow: the iai's cuts land through iaiCut, not the attack's own hit, so its
    // attack never `hit` and the prelude woke as S.iai cleared, burning a white ball on the point until he let go;
    // ?iaiEnd=w's sheathe held it there ~1 s)
    const live = !!F && !kf.on && !!P?.atk?.rip?.db && !P.atk.hit && !!S && !S.iai && S.phase !== 'tail' && S.n >= 1 && (every || lastCut);
    // (f: the slot stays lent through the whole combo and a little after it, while its aftershocks still fly)
    if (every && S?.phase === 'combo') PRE.seen = now;
    const keep = every && (now - PRE.seen < 0.8 || fin(kf.tapT, -1) >= 0);
    if (!live) {
      if (PRE.lent && !kf.on && !keep) {
        kf._giveBack?.(); // (a last cut that never landed: the slot back)
        PRE.lent = false;
      }
      return (PRE.armed = false);
    }
    if (!PRE.armed || PRE.blow !== S.i) {
      kf._lend?.(); // (the ring is the void slot's: the brighter glare, lent until the kill frame gives it back)
      PRE.lent = true;
      PRE.armed = true;
      PRE.blow = S.i;
      PRE.t0 = now;
      PRE.last = -1;
      PRE.pn = 0;
    }
    if (now - PRE.last < 1 / 60) return; // (once a frame, whatever the steps)
    PRE.last = now;
    const R = LANCE_LOOK.ring, u = Math.min(1, (now - PRE.t0) / R.dur), e = u * u * (3 - 2 * u);
    const r = R.r0 + (R.r1 - R.r0) * e, rot = (now - PRE.t0) * R.spin, cam = g.camera;
    if (cam?.matrixWorld) {
      const m = cam.matrixWorld.elements;
      kf.cr.x = m[0]; kf.cr.y = m[1]; kf.cr.z = m[2];
      kf.cu.x = m[4]; kf.cu.y = m[5]; kf.cu.z = m[6];
    }
    if (J()) return charge(kf, g, F, P, 'wave', true); // (j: the red wave on every blow, the last too)
    if (every) return charge(kf, g, F, P, streakStyle(lastCut), !lastCut); // (f: the streak; d's charge on the last)
    if (REF()) return charge(kf, g, F, P, 'd', false); // (d, e: the charge on his blade's point, not the ring)
    const cr = kf.cr, cu = kf.cu, b = g.dragon?.position;
    if (!b) return;
    const cx = fin(b.x), cy = fin(b.y) + 1.15, cz = fin(b.z), h = R.heat[0] + (R.heat[1] - R.heat[0]) * e;
    for (let i = 0; i < R.n; i++) {
      const a = rot + (i / R.n) * Math.PI * 2 * R.arc, c = Math.cos(a), s = Math.sin(a), t = i / R.n;
      F.spawn({ x: cx + (cr.x * c + cu.x * s) * r, y: cy + (cr.y * c + cu.y * s) * r, z: cz + (cr.z * c + cu.z * s) * r, life: 0.07, size: R.w * (0.4 + 0.6 * t), sizeEnd: R.w * 0.3, heat: h * (0.5 + 0.5 * t), heatEnd: 0.2, kind: 'void' });
    }
    // thin crescents a little further out, turning the other way
    for (let j = 0; j < R.crescents; j++) {
      const rr = R.cresR[0] + (R.cresR[1] - R.cresR[0]) * (j / Math.max(1, R.crescents - 1)), a0 = -rot * 0.7 + (j / R.crescents) * Math.PI * 2;
      for (let i = 0; i < 7; i++) {
        const a = a0 + i * 0.12, c = Math.cos(a), s = Math.sin(a);
        F.spawn({ x: cx + (cr.x * c + cu.x * s) * rr, y: cy + (cr.y * c + cu.y * s) * rr, z: cz + (cr.z * c + cu.z * s) * rr, life: 0.05, size: 0.07 * (1 - Math.abs(i - 3) / 4), sizeEnd: 0.02, heat: 1.2 * e + 0.4, heatEnd: 0.1, kind: 'void' });
      }
    }
    const cs = R.core[0] + (R.core[1] - R.core[0]) * e;
    F.spawn({ x: cx, y: cy, z: cz, life: 0.05, size: cs, sizeEnd: cs, heat: 1.2 + 1.4 * e, heatEnd: 0.6, kind: 'void' });
  } catch (err) {
    console.error('[lance] prelude failed', err);
  }
}

/** f: the streak's look for this blow (?dbStreak=). */
const streakStyle = (last) => (DB_STREAK.mode === 'deep' ? 'deep' : DB_STREAK.mode === 'ramp' && !last ? 'faint' : 'hot');

/** d, e, every frame of the last cut's run-in: the charge on the hero's blade point (the owner's first still). f: the
 *  streak on the point through every blow (`style` hot / deep / faint; `only`: the streak alone, no core, crown or fan). */
function charge(kf, g, F, P, style = 'd', only = false) {
  const C = LANCE_LOOK.charge, sw = P.sweep, a = P.atk, b = g.dragon?.position;
  if (!sw?.valid || !sw.b || !a?.def || !b) return;
  const u = Math.min(1, Math.max(0, fin(a.t) / Math.max(0.05, fin(a.def.windup, 0.3)))), e = u * u * (3 - 2 * u);
  const ST = LANCE_LOOK.streak;
  if (style !== 'd' && u < ST.from) return; // (f: the streak from the swing's start, not the coil back)
  const tx = fin(sw.b.x), ty = fin(sw.b.y), tz = fin(sw.b.z);
  if (!Number.isFinite(tx + ty + tz)) return;
  let dx = fin(b.x) - fin(P.position?.x), dz = fin(b.z) - fin(P.position?.z);
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  const cr = kf.cr, cu = kf.cu, life = style === 'd' ? C.life : ST.life;
  // the point's own path: kept, and drawn as a streak tapering back along it (f: longer, the whole swing)
  const PA = style === 'd' ? C.path : PATH_F, pp = PRE.path, cap = Math.min(PA.n, pp.length / 3);
  const now = kf.realNow;
  let old = 0; // (points older than `keep` s drop off: the streak shrinks back to the point when the blade stops)
  while (old < PRE.pn && now - PRE.pt[old] > PA.keep) old++;
  if (PRE.pn - old >= cap) old = PRE.pn - cap + 1;
  if (old > 0) { pp.copyWithin(0, old * 3, PRE.pn * 3); PRE.pt.copyWithin(0, old, PRE.pn); PRE.pn -= old; }
  pp[PRE.pn * 3] = tx; pp[PRE.pn * 3 + 1] = ty; pp[PRE.pn * 3 + 2] = tz;
  PRE.pt[PRE.pn] = now;
  PRE.pn++;
  let walked = 0;
  for (let i = PRE.pn - 1; i > 0; i--) {
    const ax = pp[i * 3], ay = pp[i * 3 + 1], az = pp[i * 3 + 2], bx = pp[i * 3 - 3], by = pp[i * 3 - 2], bz = pp[i * 3 - 1];
    const seg = Math.hypot(bx - ax, by - ay, bz - az);
    if (style !== 'd' && seg < PA.step * 0.5) continue; // (f: a point at rest draws nothing: no blob piled up in the coil)
    const m = Math.max(1, Math.round(seg / PA.step));
    for (let j = 0; j < m; j++) {
      const f = j / m, t = Math.min(1, (PRE.pn - 1 - i + f) / Math.max(1, cap - 1));
      const x = ax + (bx - ax) * f, y = ay + (by - ay) * f, z = az + (bz - az) * f;
      if (style === 'd') {
        const w = (PA.w[0] + (PA.w[1] - PA.w[0]) * t) * (0.5 + 0.5 * e);
        F.spawn({ x, y, z, life, size: w, sizeEnd: w * 0.6, heat: PA.heat[0] + (PA.heat[1] - PA.heat[0]) * t, heatEnd: 0.3, kind: 'void' });
      } else {
        // f: the red ribbon (deep: darker; faint: thinner and dimmer), and (hot) its white core at the leading end
        const fk = style === 'faint' ? ST.faint : null, hr = style === 'deep' ? ST.deep : ST.red;
        const w = (ST.w[0] + (ST.w[1] - ST.w[0]) * t) * (0.55 + 0.45 * e) * (fk ? fk[0] : 1) * (style === 'wave' ? LANCE_LOOK.wave.streakW : 1);
        F.spawn({ x, y, z, life, size: w, sizeEnd: w * 0.6, heat: (hr[0] + (hr[1] - hr[0]) * t) * (fk ? fk[1] : 1), heatEnd: 0.2, kind: 'void' });
        if ((style === 'hot' || style === 'wave') && t < ST.core) {
          const tc = t / ST.core, wc = w * ST.coreW * (1 - 0.5 * tc);
          F.spawn({ x, y, z, life, size: wc, sizeEnd: wc * 0.6, heat: ST.coreHeat[0] + (ST.coreHeat[1] - ST.coreHeat[0]) * tc, heatEnd: 0.4, kind: 'void' });
        }
      }
      if (++walked > 220) break; // (a wild swing never floods the field)
    }
  }
  if (only) return; // (f, the blows before the last: the streak alone)
  const cs = C.core[0] + (C.core[1] - C.core[0]) * e;
  F.spawn({ x: tx, y: ty, z: tz, life, size: cs, sizeEnd: cs * 0.8, heat: C.coreHeat[0] + (C.coreHeat[1] - C.coreHeat[0]) * e, heatEnd: 0.8, kind: 'void' });
  // the streak behind the point, back along his run (thick at the point, a thread at the far end)
  const T = C.trail, len = T.len[0] + (T.len[1] - T.len[0]) * e, n = Math.max(2, Math.round(len / T.step)), wk = 0.4 + 0.6 * e;
  for (let i = 1; i <= n; i++) {
    const t = i / n, w = (t < 0.1 ? T.w[0] + (T.w[1] - T.w[0]) * (t / 0.1) : T.w[1] + (T.w[2] - T.w[1]) * Math.sqrt((t - 0.1) / 0.9)) * wk;
    F.spawn({ x: tx - dx * len * t, y: ty, z: tz - dz * len * t, life, size: w, sizeEnd: w * 0.5, heat: T.heat[0] + (T.heat[1] - T.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
  }
  // the crown: red spikes round the point in the picture's plane, new every frame (a flicker)
  const S = C.spikes;
  for (let j = 0; j < S.n; j++) {
    const ang = kf._r(0, Math.PI * 2), c = Math.cos(ang), s = Math.sin(ang);
    const ox = cr.x * c + cu.x * s, oy = cr.y * c + cu.y * s, oz = cr.z * c + cu.z * s;
    const L = kf._r(S.len[0], S.len[1]) * (0.35 + 0.65 * e), m = Math.max(2, Math.round(L / S.step));
    for (let i = 1; i <= m; i++) {
      const t = i / m;
      F.spawn({ x: tx + ox * L * t, y: ty + oy * L * t, z: tz + oz * L * t, life, size: S.w[0] + (S.w[1] - S.w[0]) * t, sizeEnd: 0.02, heat: (S.heat[0] + (S.heat[1] - S.heat[0]) * t) * (0.6 + 0.4 * e), heatEnd: 0.1, kind: 'void' });
    }
  }
  // the fan of hot streaks ahead of the point, along the blow
  const FA = C.fan;
  for (let j = 0; j < FA.n; j++) {
    const f = (FA.n > 1 ? j / (FA.n - 1) - 0.5 : 0) * 2 * FA.spread + kf._r(-0.08, 0.08), c = Math.cos(f), s = Math.sin(f);
    const ux = dx * c - dz * s, uz = dz * c + dx * s, uy = kf._r(-0.15, 0.15);
    const L = (FA.len[0] + (FA.len[1] - FA.len[0]) * e) * kf._r(0.7, 1), m = Math.max(2, Math.round(L / FA.step));
    for (let i = 1; i <= m; i++) {
      const t = i / m;
      F.spawn({ x: tx + ux * L * t, y: ty + uy * L * t, z: tz + uz * L * t, life, size: FA.w[0] + (FA.w[1] - FA.w[0]) * t, sizeEnd: 0.02, heat: FA.heat[0] + (FA.heat[1] - FA.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
    }
  }
}

/** d, e, the contact: a crescent ring round the wound in the picture's plane, hot to the end of the paper frames. */
function impactRing(kf, F) {
  const R = LANCE_LOOK.iring, cr = kf.cr, cu = kf.cu, a0 = kf._r(0, Math.PI * 2);
  along(kf, LANCE_LOOK.line.exit * 0.5, P1);
  for (let i = 0; i < R.n; i++) {
    const t = i / R.n, a = a0 + t * Math.PI * 2 * R.arc, c = Math.cos(a), s = Math.sin(a), w = R.w * (0.35 + 0.65 * Math.sin(Math.PI * t));
    F.spawn({ x: P1.x + (cr.x * c + cu.x * s) * R.r, y: P1.y + (cr.y * c + cu.y * s) * R.r, z: P1.z + (cr.z * c + cu.z * s) * R.r, life: R.life, size: w, sizeEnd: w * 0.8, heat: R.heat, heatEnd: R.heatEnd, kind: 'void' });
  }
}

/** d, e, the contact: needle sparks (glyph particles) thrown both ways along the blow. */
function needles(kf) {
  const A = kf.game?.fx?.add, N = LANCE_LOOK.needles, SP = LANCE_LOOK.spark, d = kf.d;
  if (!A) return;
  along(kf, LANCE_LOOK.line.exit * 0.5, P1);
  for (let i = 0; i < N.n; i++) {
    const back = i % 3 === 2 ? -1 : 1, f = kf._r(-N.fan, N.fan), c = Math.cos(f), s = Math.sin(f), sp = kf._r(N.speed[0], N.speed[1]);
    A.spawn({
      x: P1.x, y: P1.y + kf._r(-0.15, 0.15), z: P1.z, vx: (d.x * c - d.z * s) * sp * back, vy: kf._r(-2, 4), vz: (d.z * c + d.x * s) * sp * back,
      life: kf._r(N.life[0], N.life[1]), size: kf._r(N.size[0], N.size[1]), sizeEnd: 0.03, glyph: "'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 2.5, gravity: -3,
    });
  }
}

/** d, e: wide dull red smears drifting out behind him, spreading to the sides. */
function smears(kf, F, k) {
  const M = LANCE_LOOK.smear, d = kf.d;
  along(kf, LANCE_LOOK.line.exit + M.back, P1);
  for (let i = 0; i < M.n; i++) {
    const side = (i % 2 ? 1 : -1) * kf._r(M.side[0], M.side[1]), sx = -d.z * side, sz = d.x * side;
    const top = kf._r(M.speed[0], M.speed[1]) * k, life = kf._r(M.life[0], M.life[1]), h = kf._r(M.heat[0], M.heat[1]), y = kf._r(-0.35, 0.25);
    for (let j = 0; j < M.seg; j++) {
      const f = j / (M.seg - 1), sp = top * (0.3 + 0.7 * f), sk = 0.6 * (0.3 + 0.7 * f);
      F.spawn({
        x: P1.x + sx * 0.4 + d.x * f * 0.9, y: P1.y + y, z: P1.z + sz * 0.4 + d.z * f * 0.9, vx: d.x * sp + sx * sk, vy: 0.2, vz: d.z * sp + sz * sk, // (laid out along the smear: no pile of heat at its root)
        life: life * (0.7 + 0.3 * f), size: M.size[0] * (0.6 + 0.4 * f) * k, sizeEnd: M.size[1], heat: h, heatEnd: 0.15, kind: 'void', drag: M.drag,
      });
    }
  }
}

/** d, e, the paper frames: a comet of hot heat out of his back and the streak's lines back toward the hero, all
 *  of it printed as black ink on the paper (and gone as the colour comes back). */
function inkComet(kf, F, frames = 0, sc = 1) {
  const C0 = LANCE_LOOK.comet, Ln0 = LANCE_LOOK.lines, b = kf.game?.dragon?.position;
  // (f's smaller comet on the blows before the last: every length times `sc`)
  const C = sc === 1 ? C0 : { ...C0, len: C0.len * sc, wide: C0.wide * sc, size: C0.size * sc, edge: Math.round(C0.edge * sc) };
  const Ln = sc === 1 ? Ln0 : { ...Ln0, len: [Ln0.len[0] * sc, Ln0.len[1] * sc], side: [Ln0.side[0] * sc, Ln0.side[1] * sc], w: Ln0.w * sc };
  const ct = Math.cos(C.tilt), st = Math.sin(C.tilt), d = { x: kf.d.x * ct - kf.d.z * st, z: kf.d.z * ct + kf.d.x * st }, px = -d.z, pz = d.x;
  const cx = fin(b?.x), cy = fin(b?.y) + 1.15, cz = fin(b?.z);
  const life = ((frames || (lanceFrames() ?? 'WWWWWWWW').length) / 30) * 0.6 + 0.005; // (the paper frames' length in fx time: CONFIG.render.fxLive)
  const half = (t) => C.wide * 0.5 * Math.pow(t, 0.6) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 6))) + 0.12;
  for (let s = 0; s <= C.len; s += C.step) {
    const t = s / C.len, h = half(t), m = Math.max(1, Math.round((2 * h) / C.step)), at = C.s0 + s;
    for (let j = 0; j <= m; j++) {
      const o = -h + 2 * h * (j / m) + kf._r(-0.05, 0.05);
      if (kf._r(0, 1) < C.gap * (0.3 + t)) continue; // (ragged: more holes toward the far end)
      F.spawn({ x: cx + d.x * at + px * o, y: cy + kf._r(-0.08, 0.08), z: cz + d.z * at + pz * o, life, size: C.size * kf._r(0.8, 1.15), sizeEnd: C.size * 0.9, heat: C.heat, heatEnd: C.heatEnd, kind: 'void' });
    }
  }
  // its ragged rim: short spikes off the sides
  for (let i = 0; i < C.edge; i++) {
    const t = kf._r(0.1, 0.95), sg = i % 2 ? 1 : -1, at = C.s0 + t * C.len, h = half(t), L = kf._r(0.2, 0.75);
    for (let j = 1; j <= 4; j++) {
      const o = sg * (h + (L * j) / 4);
      F.spawn({ x: cx + d.x * (at + 0.12 * j) + px * o, y: cy, z: cz + d.z * (at + 0.12 * j) + pz * o, life, size: 0.2 * (1 - j / 5), sizeEnd: 0.05, heat: C.heat, heatEnd: C.heatEnd, kind: 'void' });
    }
  }
  // the streak's lines from his front back toward the hero, spreading a little
  for (let i = 0; i < Ln.n; i++) {
    const off = (i % 2 ? 1 : -1) * kf._r(Ln.side[0], Ln.side[1]), L = kf._r(Ln.len[0], Ln.len[1]), m = Math.max(2, Math.round(L / Ln.step));
    for (let j = 0; j <= m; j++) {
      const t = j / m, at = -0.1 - L * t, o = off * (1 + 0.4 * t);
      F.spawn({ x: cx + d.x * at + px * o, y: cy, z: cz + d.z * at + pz * o, life, size: Ln.w * (1 - 0.6 * t), sizeEnd: Ln.w * 0.5, heat: Ln.heat, heatEnd: 1.4, kind: 'void' });
    }
  }
}

// ---- f: every blow ------------------------------------------------------------------------------------------------

/** f, a blow of the deathblow landed (deathblow.js deathblowLanded, through the kill frame's `blow`): its contact `o`
 *  (x, y, z; the bearing dx, dz; `base` the hilt; `path` the point's swing, flat x y z; `last`). The aftershock now;
 *  the swing kept for the paper frame's ink; before the last blow, the short paper flash armed (the kill frame's tap). */
export function lanceBlow(kf, o) {
  try {
    if (!lanceEvery() || !kf || !o || KILLFX_MODE() === '0') return false;
    const F = kf.game?.fx?.fire;
    if (!F || !Number.isFinite(o.x + o.y + o.z)) return false;
    const B = kf.bl;
    B.c.x = o.x; B.c.y = o.y; B.c.z = o.z;
    // the blow's line on the floor: the hero through him (the bearing; the blade's own hilt-to-point runs across a
    // cut, and an aftershock along it flew off to his side)
    let dx = fin(o.dx), dz = fin(o.dz, 1);
    if (o.beam) (dx = fin(o.beam.x)), (dz = fin(o.beam.z, 1)); // (the iai's last: front to back along the zip, not the cut)
    const dl = Math.hypot(dx, dz) || 1;
    B.d.x = dx / dl;
    B.d.z = dz / dl;
    // the swing: the point's path the streak kept through this blow (the whole swing), else the deathblow's (its last
    // stretch only), and the contact last
    const cap = B.path.length / 3 - 1;
    let n = 0;
    if (PRE.pn >= 3 && PRE.blow === fin(kf.game?.player?.db?.i, -9)) {
      const st = Math.max(1, Math.ceil(PRE.pn / cap));
      for (let i = 0; i < PRE.pn && n < cap; i += st, n++) for (let c = 0; c < 3; c++) B.path[n * 3 + c] = PRE.path[i * 3 + c];
    } else {
      const src = o.path, m = src && src.length >= 6 ? Math.min(cap, Math.floor(src.length / 3)) : 0;
      for (let i = 0; i < m * 3; i++) B.path[i] = fin(src[i]);
      n = m;
    }
    B.path[n * 3] = o.x; B.path[n * 3 + 1] = o.y; B.path[n * 3 + 2] = o.z;
    B.pn = n + 1;
    B.last = !!o.last;
    B.iai = !!o.iai; // (the iai's cuts: its last one's ending, ?iaiBurst=)
    B.cuts = o.cuts ?? null;
    B.cutH = o.cutH ?? null;
    B.cutY0 = o.cutY0;
    const cam = kf.game?.camera;
    if (cam?.matrixWorld) {
      const m = cam.matrixWorld.elements;
      kf.cr.x = m[0]; kf.cr.y = m[1]; kf.cr.z = m[2];
      kf.cu.x = m[4]; kf.cu.y = m[5]; kf.cu.z = m[6];
    }
    if (J()) {
      waveHit(kf, F, B.last ? LANCE_LOOK.wave.last : 1);
      if (KF() && B.last) (iaiB(kf) ? iaiBurst(kf, F, false) : finale(kf, F)); // (the iai's: its burst in place of the star, crescent and spikes)
      if (MM() && B.last) clipContact(kf, F);
      kf._lend?.(); // (the slot is lent through the combo: lancePrelude; the kill frame keeps it for the last)
      return true;
    }
    const k = B.last ? LANCE_LOOK.after.last : 1, A = DB_AFTER.mode;
    if (A !== 'lines') airCrescent(kf, F, k);
    if (A === 'lines' || A === 'both') airLines(kf, F, k);
    if (A === 'ring') airRing(kf, F, k);
    if (!B.last) kf._lend?.(); // (the slot is lent through the combo: lancePrelude)
    return true;
  } catch (err) {
    console.error('[lance] blow failed', err);
    return false;
  }
}

/** f, the short paper flash of a blow before the last began: its ink (?dbInk=). */
export function lanceTapInk(kf) {
  try {
    const F = kf?.game?.fx?.fire;
    if (!F || !lanceEvery()) return;
    const nF = lanceTap().frames.length;
    if (DB_LANCE.mode === 'i') return clipShape(kf, F, 'splat0', kf.bl.c, kf.bl.d); // (i: the small splat on the contact)
    if (DB_INK.mode === 'cometAll') {
      const d0x = kf.d.x, d0z = kf.d.z; // (the comet reads the kill frame's bearing: this blow's for the while)
      kf.d.x = kf.bl.d.x;
      kf.d.z = kf.bl.d.z;
      inkComet(kf, F, nF, LANCE_LOOK.inkLine.cometSmall);
      kf.d.x = d0x;
      kf.d.z = d0z;
    } else inkLine(kf, F, nF, 1);
  } catch (err) {
    console.error('[lance] tap ink failed', err);
  }
}

/** The tap's frames (the kill frame plays them inside the blow's own hit-pause). */
export const lanceTap = () => (DB_LANCE.mode === 'i' ? LANCE_LOOK.tapClip : LANCE_LOOK.tap);
/** The paper's vignette for the switch (0: none). */
export const lanceVig = () => (CLIP() ? (J() && easy('grey') ? LANCE_LOOK.easy.vig : LANCE_LOOK.clip.vig) : 0);

const Q0 = { x: 0, y: 0, z: 0 };

/** The air crescent, in the picture's plane (it reads as a crescent from the game camera whatever the swing): its chord
 *  along the swing as seen on screen (turned square to the blow when the swing runs along it: a thrust, an overhead
 *  cut), bowed toward the far side of him, and flying that way, on through him and past. A white core row, a red row
 *  just behind it. */
function airCrescent(kf, F, k) {
  const C = LANCE_LOOK.after.crescent, B = kf.bl, cr = kf.cr, cu = kf.cu, P = B.path;
  // the blow's line on screen (u: the camera's right, v: its up)
  let du = B.d.x * cr.x + B.d.z * cr.z, dv = B.d.x * cu.x + B.d.z * cu.z;
  const dn = Math.hypot(du, dv) || 1;
  du /= dn;
  dv /= dn;
  // the swing's chord on screen: its start to the contact
  let cu0 = 0, cv0 = 0;
  if (B.pn >= 2) {
    const L = B.pn - 1, ex = P[L * 3] - P[0], ey = P[L * 3 + 1] - P[1], ez = P[L * 3 + 2] - P[2];
    cu0 = ex * cr.x + ey * cr.y + ez * cr.z;
    cv0 = ex * cu.x + ey * cu.y + ez * cu.z;
  }
  let ch = Math.hypot(cu0, cv0);
  if (ch < 0.2 || Math.abs((cu0 * du + cv0 * dv) / (ch || 1)) > C.along) (cu0 = -dv), (cv0 = du), (ch = 1); // (square to the blow)
  cu0 /= ch;
  cv0 /= ch;
  // the bow and the flight: square to the chord, toward the blow's far side
  let fu = -cv0, fv = cu0;
  if (fu * du + fv * dv < 0) (fu = -fu), (fv = -fv);
  const half = C.half * k, sag = C.sag * half * 2, n = Math.max(8, Math.round((2 * half) / C.step));
  const ox = B.c.x + (cr.x * fu + cu.x * fv) * C.ahead * k, oy = B.c.y + (cr.y * fu + cu.y * fv) * C.ahead * k, oz = B.c.z + (cr.z * fu + cu.z * fv) * C.ahead * k;
  const wx = cr.x * fu + cu.x * fv, wy = cr.y * fu + cu.y * fv, wz = cr.z * fu + cu.z * fv; // (the flight, world)
  const hx = cr.x * cu0 + cu.x * cv0, hy = cr.y * cu0 + cu.y * cv0, hz = cr.z * cu0 + cu.z * cv0; // (the chord, world)
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = -1 + 2 * t, prof = Math.sin(Math.PI * t), bow = sag * (1 - a * a); // (a parabola: the tips trail)
    const x = ox + hx * a * half + wx * bow, y = oy + hy * a * half + wy * bow, z = oz + hz * a * half + wz * bow;
    const sp = C.speed * k * (0.8 + 0.35 * prof); // (the middle a little faster: the bow deepens as it flies)
    const wr = C.wRed * k * (0.1 + 0.9 * prof), wc = C.w * k * (0.08 + 0.92 * prof);
    F.spawn({ x: x - wx * C.back * k, y: y - wy * C.back * k, z: z - wz * C.back * k, vx: wx * sp, vy: wy * sp, vz: wz * sp, life: C.life, size: wr, sizeEnd: wr * 0.4, heat: C.heatRed, heatEnd: 0.2, kind: 'void', drag: C.drag });
    F.spawn({ x, y, z, vx: wx * sp, vy: wy * sp, vz: wz * sp, life: C.life * 0.85, size: wc, sizeEnd: wc * 0.3, heat: C.heat, heatEnd: 0.5, kind: 'void', drag: C.drag });
  }
}

/** Clean straight speed lines out of his back along the blade, spread evenly across and a little up and down. */
function airLines(kf, F, k) {
  const Ln = LANCE_LOOK.after.lines, B = kf.bl, d = B.d, sx = -d.z, sz = d.x;
  for (let j = 0; j < Ln.n; j++) {
    const a = Ln.n > 1 ? j / (Ln.n - 1) - 0.5 : 0, os = (a * 2 * Ln.spread + kf._r(-0.08, 0.08)) * k, oy = kf._r(-Ln.up, Ln.up) * k;
    const s0 = kf._r(Ln.start[0], Ln.start[1]) * k, L = kf._r(Ln.len[0], Ln.len[1]) * k * (1 - 0.35 * Math.abs(a));
    const sp = kf._r(Ln.speed[0], Ln.speed[1]) * k, life = kf._r(Ln.life[0], Ln.life[1]), m = Math.max(3, Math.round(L / Ln.step));
    for (let i = 0; i <= m; i++) {
      const t = i / m, at = s0 + L * (1 - t); // (t 0: the head, furthest out)
      F.spawn({
        x: B.c.x + d.x * at + sx * os, y: B.c.y + oy, z: B.c.z + d.z * at + sz * os, vx: d.x * sp, vy: 0, vz: d.z * sp,
        life: life * (1 - 0.4 * t), size: Ln.w * k * (1 - 0.6 * t), sizeEnd: 0.03, heat: Ln.heat[0] + (Ln.heat[1] - Ln.heat[0]) * t, heatEnd: 0.3, kind: 'void', drag: Ln.drag,
      });
    }
  }
}

/** A thin shock ring snapping out of the contact, in the picture's plane. */
function airRing(kf, F, k) {
  const R = LANCE_LOOK.after.ring, c = kf.bl.c, cr = kf.cr, cu = kf.cu;
  for (let i = 0; i < R.n; i++) {
    const a = (i / R.n) * Math.PI * 2, co = Math.cos(a), si = Math.sin(a);
    const ox = cr.x * co + cu.x * si, oy = cr.y * co + cu.y * si, oz = cr.z * co + cu.z * si, r = R.r * k, g = R.grow * k;
    F.spawn({ x: c.x + ox * r, y: c.y + oy * r, z: c.z + oz * r, vx: ox * g, vy: oy * g, vz: oz * g, life: R.life, size: R.w * k, sizeEnd: 0.03, heat: R.heat, heatEnd: 0.2, kind: 'void', drag: R.drag });
  }
}

/** f, the paper frame's ink: a sharp stroke along the sword's swing, on through the contact `past` m (a thrust: along
 *  the blow), hot to the end of the frames (the paper prints it as ink). */
function inkLine(kf, F, frames, k) {
  const I = LANCE_LOOK.inkLine, B = kf.bl, P = B.path, life = (frames / 30) * 0.6 + 0.005;
  if (B.pn < 2) return;
  // the stroke's points: the swing, then on past the contact along its last stretch
  let tot = 0;
  for (let i = 0; i < B.pn - 1; i++) tot += Math.hypot(P[i * 3 + 3] - P[i * 3], P[i * 3 + 4] - P[i * 3 + 1], P[i * 3 + 5] - P[i * 3 + 2]);
  const L = B.pn - 1;
  let ex = P[L * 3] - P[L * 3 - 3], ey = P[L * 3 + 1] - P[L * 3 - 2], ez = P[L * 3 + 2] - P[L * 3 - 1];
  const el = Math.hypot(ex, ey, ez);
  if (el > 1e-3) (ex /= el), (ey /= el), (ez /= el);
  else (ex = B.d.x), (ey = 0), (ez = B.d.z);
  const past = I.past * k, all = tot + past;
  if (!(all > 0.05)) return;
  let walked = 0, seg = 0, segAt = 0;
  for (let s = 0; s <= all; s += I.step) {
    if (s <= tot) {
      while (seg < L - 1 && segAt + Math.hypot(P[seg * 3 + 3] - P[seg * 3], P[seg * 3 + 4] - P[seg * 3 + 1], P[seg * 3 + 5] - P[seg * 3 + 2]) < s) {
        segAt += Math.hypot(P[seg * 3 + 3] - P[seg * 3], P[seg * 3 + 4] - P[seg * 3 + 1], P[seg * 3 + 5] - P[seg * 3 + 2]);
        seg++;
      }
      const sl = Math.hypot(P[seg * 3 + 3] - P[seg * 3], P[seg * 3 + 4] - P[seg * 3 + 1], P[seg * 3 + 5] - P[seg * 3 + 2]) || 1, f = Math.min(1, (s - segAt) / sl);
      Q0.x = P[seg * 3] + (P[seg * 3 + 3] - P[seg * 3]) * f;
      Q0.y = P[seg * 3 + 1] + (P[seg * 3 + 4] - P[seg * 3 + 1]) * f;
      Q0.z = P[seg * 3 + 2] + (P[seg * 3 + 5] - P[seg * 3 + 2]) * f;
    } else {
      const o = s - tot;
      Q0.x = P[L * 3] + ex * o;
      Q0.y = P[L * 3 + 1] + ey * o * 0.3;
      Q0.z = P[L * 3 + 2] + ez * o;
    }
    const t = s / all, w = I.w * k * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.6) + 0.04;
    F.spawn({ x: Q0.x, y: Q0.y, z: Q0.z, life, size: w, sizeEnd: w * 0.9, heat: I.heat, heatEnd: I.heatEnd, kind: 'void' });
    if (++walked > 200) break;
  }
}

/** The swing's chord on screen (u: the camera's right, v: its up) from kf.bl's path: its start to the contact; square to
 *  the blow when the swing runs along it (a thrust, an overhead cut seen from behind). Unit length. */
function swingOnScreen(kf, out) {
  const B = kf.bl, cr = kf.cr, cu = kf.cu, P = B.path;
  let du = B.d.x * cr.x + B.d.z * cr.z, dv = B.d.x * cu.x + B.d.z * cu.z;
  const dn = Math.hypot(du, dv) || 1;
  du /= dn;
  dv /= dn;
  let u = 0, v = 0;
  if (B.pn >= 2) {
    const L = B.pn - 1, ex = P[L * 3] - P[0], ey = P[L * 3 + 1] - P[1], ez = P[L * 3 + 2] - P[2];
    u = ex * cr.x + ey * cr.y + ez * cr.z;
    v = ex * cu.x + ey * cu.y + ez * cu.z;
  }
  let ch = Math.hypot(u, v);
  if (ch < 0.2 || Math.abs((u * du + v * dv) / (ch || 1)) > LANCE_LOOK.after.crescent.along) (u = -dv), (v = du), (ch = 1);
  out.u = u / ch;
  out.v = v / ch;
  return out;
}
const SW = { u: 1, v: 0 };

/** j, a blow's contact: the star in the picture's plane (a core and spikes, hot at the root, red at the tip), red
 *  shards out of it, glyph sparks, and a dim red glow round his chest that stays about half a second. */
function waveHit(kf, F, k) {
  const W = LANCE_LOOK.wave, S = W.star, B = kf.bl, cr = kf.cr, cu = kf.cu, c = B.c;
  const px = (u, v) => c.x + cr.x * u + cu.x * v, py = (u, v) => c.y + cr.y * u + cu.y * v, pz = (u, v) => c.z + cr.z * u + cu.z * v;
  // (?iaiBurst=: on every cut of the iai, not its last alone: its seven land within 0.4 s, and their round stars, sprays
  // and glows piled up into one white ball on him; each cut keeps its arc and the two long rays along it, a smaller core)
  const spiky = !!B.iai && IAI_BURST.mode !== '0';
  F.spawn({ x: c.x, y: c.y, z: c.z, life: S.coreLife, size: S.core * k * (spiky ? 0.45 : 1), sizeEnd: S.core * k * 0.3, heat: S.coreHeat, heatEnd: 0.6, kind: 'void' });
  waveArc(kf, F, k);
  swingOnScreen(kf, SW);
  for (let i = 0; i < (spiky ? 2 : S.rays); i++) {
    // (two long rays along the swing, the rest round it)
    const a = i < 2 ? Math.atan2(SW.v, SW.u) + (i ? Math.PI : 0) : (i / S.rays) * Math.PI * 2 + kf._r(-0.25, 0.25);
    const ca = Math.cos(a), sa = Math.sin(a), L = (i < 2 ? S.ray[1] * 1.2 : kf._r(S.ray[0], S.ray[1])) * k, n = Math.max(3, Math.round(L / S.step));
    if (LL() && B.last && sa < -0.15) continue; // (l, the last blow: no ray down the picture, toward the hero)
    for (let j = 1; j <= n; j++) {
      const t = j / n, u = ca * L * t, v = sa * L * t, w = (S.w[0] + (S.w[1] - S.w[0]) * t) * k;
      F.spawn({ x: px(u, v), y: py(u, v), z: pz(u, v), life: S.life * (1 - 0.35 * t), size: w, sizeEnd: w * 0.3, heat: S.heat[0] + (S.heat[1] - S.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
    }
  }
  const SH = W.shards;
  if (spiky) return;
  for (let i = 0; i < SH.n; i++) {
    const a = kf._r(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a), sp = kf._r(SH.speed[0], SH.speed[1]) * k;
    const vx = (cr.x * ca + cu.x * sa) * sp, vy = (cr.y * ca + cu.y * sa) * sp, vz = (cr.z * ca + cu.z * sa) * sp, sz = kf._r(SH.size[0], SH.size[1]) * k;
    F.spawn({ x: c.x, y: c.y, z: c.z, vx, vy, vz, life: kf._r(SH.life[0], SH.life[1]), size: sz, sizeEnd: sz * 0.4, heat: SH.heat, heatEnd: 0.3, kind: 'void', drag: SH.drag });
  }
  const A = kf.game?.fx?.add, SP = LANCE_LOOK.spark;
  if (A) {
    for (let i = 0, m = Math.round(SH.sparks * k); i < m; i++) {
      const a = kf._r(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a), sp = kf._r(4, 13);
      A.spawn({
        x: c.x, y: c.y, z: c.z, vx: (cr.x * ca + cu.x * sa) * sp, vy: (cr.y * ca + cu.y * sa) * sp + kf._r(0, 2), vz: (cr.z * ca + cu.z * sa) * sp,
        life: kf._r(0.25, 0.55), size: kf._r(SP.size[0], SP.size[1]), sizeEnd: 0.03, glyph: ".'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 1.8, gravity: -4,
      });
    }
  }
  const G = W.glow;
  for (let i = 0; i < G.n; i++) {
    const a = kf._r(0, Math.PI * 2), r = kf._r(0, G.r), u = Math.cos(a) * r, v = Math.sin(a) * r, sz = kf._r(G.size[0], G.size[1]) * k;
    F.spawn({ x: px(u, v), y: py(u, v), z: pz(u, v), vy: G.rise, life: G.life * kf._r(0.8, 1.15), size: sz, sizeEnd: sz * 1.2, heat: G.heat, heatEnd: 0.15, kind: 'void', drag: 1 });
  }
}

/** j, a blow's contact: the swing's arc along the blade's path (kf.bl.path, the contact last), a red wave thick and hot
 *  at the contact, thin at its start, the start fading first. */
function waveArc(kf, F, k) {
  const AR = LANCE_LOOK.wave.arc, B = kf.bl, P = B.path, n = B.pn;
  if (n < 2) return;
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]);
  if (!(total > 0.05)) return;
  let walked = 0, drawn = 0;
  for (let i = 1; i < n; i++) {
    const ax = P[i * 3 - 3], ay = P[i * 3 - 2], az = P[i * 3 - 1], bx = P[i * 3], by = P[i * 3 + 1], bz = P[i * 3 + 2];
    const seg = Math.hypot(bx - ax, by - ay, bz - az), m = Math.max(1, Math.round(seg / AR.step));
    for (let j = 0; j < m; j++) {
      const f = j / m, t = (walked + seg * f) / total, e = t * t;
      const x = ax + (bx - ax) * f, y = ay + (by - ay) * f, z = az + (bz - az) * f;
      const w = (AR.w[0] + (AR.w[1] - AR.w[0]) * e) * k, life = AR.life[0] + (AR.life[1] - AR.life[0]) * t;
      F.spawn({ x, y, z, life, size: w, sizeEnd: w * 0.5, heat: AR.heat[0] + (AR.heat[1] - AR.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
      if (t > 1 - AR.core) {
        const tc = (t - (1 - AR.core)) / AR.core, wc = w * AR.coreW;
        F.spawn({ x, y, z, life: life * 0.8, size: wc, sizeEnd: wc * 0.4, heat: AR.coreHeat[0] + (AR.coreHeat[1] - AR.coreHeat[0]) * tc, heatEnd: 0.3, kind: 'void' });
      }
      if (++drawn > 260) return; // (a wild path never floods the field)
    }
    walked += seg;
  }
}

/** j, the last blow's blast after the paper: streaks along the swing on screen, both ways, from his chest. */
function blast(kf, F) {
  const BL = LANCE_LOOK.wave.blast, cr = kf.cr, cu = kf.cu, c = kf.bl.c;
  swingOnScreen(kf, SW);
  const base = Math.atan2(SW.v, SW.u);
  for (let i = 0; i < BL.n; i++) {
    const a = base + (i % 2 ? Math.PI : 0) + kf._r(-BL.spread, BL.spread), ca = Math.cos(a), sa = Math.sin(a);
    const ux = cr.x * ca + cu.x * sa, uy = cr.y * ca + cu.y * sa, uz = cr.z * ca + cu.z * sa;
    const top = kf._r(BL.speed[0], BL.speed[1]) * (i % 2 ? 0.7 : 1), life = kf._r(BL.life[0], BL.life[1]);
    for (let j = 0; j < BL.seg; j++) {
      const f = j / (BL.seg - 1), sp = top * (0.35 + 0.65 * f);
      F.spawn({ x: c.x, y: c.y, z: c.z, vx: ux * sp, vy: uy * sp, vz: uz * sp, life: life * (0.6 + 0.4 * f), size: BL.w[0] * (0.5 + 0.5 * f), sizeEnd: BL.w[1], heat: BL.heat * (0.7 + 0.3 * f), heatEnd: 0.2, kind: 'void', drag: BL.drag });
    }
  }
}

/** k, the last blow's contact: the finale in colour, alive through the hold and the paper frames (they print it). */
function finale(kf, F) {
  const FI = LANCE_LOOK.finale, ST = LANCE_LOOK.stream, cr = kf.cr, cu = kf.cu, B = kf.bl, c = B.c;
  const g = kf.game, hp = g?.player?.position, d = B.d;
  // the streak along the blow: from behind the hero, through the wound, out of his back (world, at the wound's height)
  const gap = hp ? Math.max(0.5, Math.hypot(fin(hp.x) - c.x, fin(hp.z) - c.z)) : 1.2;
  const s0 = -(gap + ST.back), s1 = ST.ahead, n = LL() ? -1 : Math.max(4, Math.round((s1 - s0) / ST.step)); // (l: none; the beam comes out of the burst)
  const kind = 'void'; // (l too: drawn over the scene, the finale painted over the hero in front of him)
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * (i / n);
    // (thin far behind, thickest and hottest at the wound, tapering out of his back)
    const u = s < 0 ? 1 - s / s0 : 1 - s / s1, w = s < 0 ? ST.w[0] + (ST.w[1] - ST.w[0]) * u * u : ST.w[2] + (ST.w[1] - ST.w[2]) * u;
    const h = s < 0 ? ST.heat[0] + (ST.heat[1] - ST.heat[0]) * u : ST.heat[2] + (ST.heat[1] - ST.heat[2]) * u;
    F.spawn({ x: c.x + d.x * s, y: c.y + kf._r(-0.02, 0.02), z: c.z + d.z * s, life: ST.life * (0.85 + 0.15 * u), size: w, sizeEnd: w * 0.7, heat: h, heatEnd: ST.heatEnd, kind: 'void' });
  }
  const at = (u, v, size, heat, life, heatEnd = 0.6) => F.spawn({ x: c.x + cr.x * u + cu.x * v, y: c.y + cr.y * u + cu.y * v, z: c.z + cr.z * u + cu.z * v, life, size, sizeEnd: size * 0.6, heat, heatEnd, kind });
  // the four-point star: two long rays along the swing on screen, two short across it, small ones between
  const S = FI.star;
  swingOnScreen(kf, SW);
  const a0 = Math.atan2(SW.v, SW.u);
  at(0, 0, S.core, S.heat + 0.2, S.life);
  for (let i = 0; i < S.n; i++) {
    const a = a0 + (i / S.n) * Math.PI * 2, L = i % 4 === 0 ? S.long : i % 2 === 0 ? S.short * 1.4 : S.short * 0.6, ca = Math.cos(a), sa = Math.sin(a);
    if (LL() && sa < -0.15) continue; // (l: no ray down the picture, toward the hero: the owner's "bottom cross section")
    const m = Math.max(3, Math.round(L / S.step));
    for (let j = 1; j <= m; j++) {
      const t = j / m;
      at(ca * L * t, sa * L * t, S.w * (1 - 0.85 * t), S.heat - 0.9 * t, S.life);
    }
  }
  // the crescent round him, on the side the blow comes from (toward the bottom of the picture from the game camera)
  const C = FI.crescent;
  let bu = -(d.x * cr.x + d.z * cr.z), bv = -(d.x * cu.x + d.z * cu.z);
  const bn = Math.hypot(bu, bv) || 1;
  const mid = Math.atan2(bv / bn, bu / bn);
  for (let i = 0; i < C.n; i++) {
    const t = i / (C.n - 1), a = mid + (t - 0.5) * Math.PI * 2 * C.arc, prof = Math.sin(Math.PI * t);
    at(Math.cos(a) * C.r, Math.sin(a) * C.r, C.w * (0.25 + 0.75 * prof), C.heat * (0.6 + 0.4 * prof), C.life);
  }
  // red spikes all round (they print as ink: red is blood to the paper)
  const SP = FI.spikes;
  for (let i = 0; i < SP.n; i++) {
    const a = kf._r(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a), L = kf._r(SP.len[0], SP.len[1]), m = Math.max(2, Math.round(L / SP.step));
    for (let j = 0; j <= m; j++) {
      const t = j / m, r = SP.r + L * t;
      at(ca * r, sa * r, SP.w[0] + (SP.w[1] - SP.w[0]) * t, SP.heat, SP.life, 0.4);
    }
  }
}

const BEAM = { t0: -1, s: 0, last: -1, gap: 1.2, ph: 0, pushed: 0, seed: 0, ox: 0, oz: 0, sc: 0 };
/** 0 .. 1 from a number, the same every time (a dash's gate). */
const hash01 = (x) => {
  const v = Math.sin(x * 12.9898 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
};
/** k: the release began (the kill frame's second beat): the beam starts from behind the hero. */
export function lanceBeamStart(kf) {
  if (!KF() || !kf?.blood) return;
  const hp = kf.game?.player?.position, b = kf.game?.dragon?.position;
  const gap = hp && b ? Math.max(0.5, Math.hypot(fin(hp.x) - fin(b.x), fin(hp.z) - fin(b.z))) : 1.2;
  BEAM.t0 = kf.realNow;
  BEAM.s = MM() ? (LANCE_LOOK.clipM.rush.on ? -(gap + LANCE_LOOK.clipM.rush.back) : 0) : LL() ? 0 : -(gap + LANCE_LOOK.beam.from); // (l: out of the wound, never behind the hero; m: the rush from behind him)
  BEAM.last = -1;
  BEAM.gap = gap;
  BEAM.seed = kf._r?.(0, 97) ?? 0;
  BEAM.ph = 0;
  BEAM.pushed = 0;
}
/** k, every frame after the release: the beam's head runs along the blow, its trail and streaks behind it. */
export function lanceAfter(kf) {
  try {
    if (BEAM.t0 < 0 || !KF()) return;
    const F = kf?.game?.fx?.fire, BM = LANCE_LOOK.beam;
    if (!F) return;
    if (MM()) return clipBeam(kf, F);
    if (LL()) return kamehameha(kf, F);
    const now = kf.realNow, u = Math.min(1, (now - BEAM.t0) / BM.dur);
    if (now - BEAM.last < 1 / 60 && u < 1) return; // (once a frame)
    BEAM.last = now;
    const hp = kf.game?.player?.position, b = kf.game?.dragon?.position;
    const gap = hp && b ? Math.max(0.5, Math.hypot(fin(hp.x) - fin(b.x), fin(hp.z) - fin(b.z))) : 1.2;
    const s0 = -(gap + BM.from), e = 1 - (1 - u) * (1 - u), sh = s0 + (BM.to - s0) * e, d = kf.d;
    for (let s = BEAM.s; s <= sh; s += BM.step) {
      along(kf, s, P0);
      const near = Math.max(0, 1 - Math.abs(s) / 4); // (fattest through him)
      F.spawn({ x: P0.x, y: P0.y, z: P0.z, life: kf._r(BM.life[0], BM.life[1]), size: BM.glow * (0.7 + 0.5 * near), sizeEnd: BM.glow * 0.3, heat: BM.glowHeat, heatEnd: 0.2, kind: 'void' });
      F.spawn({ x: P0.x, y: P0.y, z: P0.z, life: BM.life[0] * 0.8, size: BM.core * (0.8 + 0.4 * near), sizeEnd: BM.core * 0.2, heat: BM.coreHeat, heatEnd: 0.5, kind: 'void' });
    }
    BEAM.s = Math.max(BEAM.s, sh);
    // streaks thrown on ahead along the blow off the head
    along(kf, sh, P0);
    for (let i = 0; i < BM.fan && u < 1; i++) {
      const sp = kf._r(BM.fanSpeed[0], BM.fanSpeed[1]), side = kf._r(-0.35, 0.35);
      const ux = d.x - d.z * side, uz = d.z + d.x * side;
      for (let j = 0; j < 6; j++) {
        const f = j / 5;
        F.spawn({ x: P0.x, y: P0.y + kf._r(-0.3, 0.3), z: P0.z, vx: ux * sp * (0.4 + 0.6 * f), vy: kf._r(-1, 1), vz: uz * sp * (0.4 + 0.6 * f), life: BM.fanLife * (0.6 + 0.4 * f), size: BM.fanW * (0.5 + 0.5 * f), sizeEnd: 0.03, heat: 2.0, heatEnd: 0.2, kind: 'void', drag: 2 });
      }
    }
    if (u >= 1) BEAM.t0 = -1;
  } catch (err) {
    console.error('[lance] beam failed', err);
  }
}

/** The blow's frame: `side` square to it on the floor, `up`. */
const SIDE = { x: 0, y: 0, z: 0 }, UPV = { x: 0, y: 1, z: 0 };
function sideOf(d) {
  SIDE.x = -d.z;
  SIDE.z = d.x;
  return SIDE;
}
/** The boss's drawn lean, m per metre of height (installLean): a point `h` m above the blow's height is drawn
 *  (x + lx * h, z + lz * h); 0 for a body without one. The burst laid in this sheared plane sits in his drawn body. */
function leanOf(g, out) {
  const ln = g?.dragon?.lean;
  out.x = ln?.on ? fin(ln.k) * fin(ln.dx) : 0;
  out.z = ln?.on ? fin(ln.k) * fin(ln.dz) : 0;
  return out;
}
const LEANV = { x: 0, z: 0 };

/** m, the last blow's contact (the clip's 100-104): a thin lance thrown out of his back, a ring round the blow's line,
 *  rays fanned out on his far side; drawn over the scene (the lance goes through him). */
function clipContact(kf, F) {
  const C = LANCE_LOOK.clipM.contact, B = kf.bl, c = B.c, d = B.d, sd = sideOf(d), cr = kf.cr, cu = kf.cu;
  const L = C.lance, room = iaiLast(kf) ? Math.min(1, Math.max(0.1, iaiRoom(kf, c.x, c.z) / (L.speed[1] / L.drag))) : 1;
  for (let i = 0; i < L.n; i++) {
    const f = i / (L.n - 1), sp = (L.speed[0] + (L.speed[1] - L.speed[0]) * f) * room, w = L.size[0] + (L.size[1] - L.size[0]) * f;
    F.spawn({ x: c.x + d.x * 0.3, y: c.y, z: c.z + d.z * 0.3, vx: d.x * sp, vz: d.z * sp, life: L.life * (0.7 + 0.3 * f), size: w, sizeEnd: w * 0.4, heat: L.heat, heatEnd: 0.5, kind: 'void', drag: L.drag }); // (his body hides it inside him)
  }
  if (iaiB(kf)) return; // (?iaiBurst=: no ring, no fan of rays)
  const R = C.ring, lv = LANCE_LOOK.clipM.under ? leanOf(kf.game, LEANV) : ((LEANV.x = 0), (LEANV.z = 0), LEANV);
  for (let i = 0; i < R.n; i++) {
    const a = (i / R.n) * Math.PI * 2, ca = Math.cos(a) * R.r, sa = Math.sin(a) * R.r;
    F.spawn({ x: c.x + sd.x * ca + lv.x * sa, y: c.y + sa, z: c.z + sd.z * ca + lv.z * sa, life: R.life, size: R.w, sizeEnd: R.w * 0.5, heat: R.heat, heatEnd: 0.4, kind: LANCE_LOOK.clipM.under ? 'void' : SEEN });
  }
  // the rays: in the picture's plane, round the direction the blow runs on screen (up, away from the hero)
  let du = d.x * cr.x + d.z * cr.z, dv = d.x * cu.x + d.z * cu.z;
  const dn = Math.hypot(du, dv) || 1;
  const a0 = Math.atan2(dv / dn, du / dn), RY = C.rays;
  for (let i = 0; i < RY.n; i++) {
    const a = a0 + kf._r(-RY.cone, RY.cone), ca = Math.cos(a), sa = Math.sin(a), Ln = kf._r(RY.len[0], RY.len[1]), m = Math.max(3, Math.round(Ln / RY.step));
    for (let j = 1; j <= m; j++) {
      const t = j / m, u = ca * Ln * t, v = sa * Ln * t, w = RY.w[0] + (RY.w[1] - RY.w[0]) * t;
      F.spawn({ x: c.x + cr.x * u + cu.x * v, y: c.y + cr.y * u + cu.y * v, z: c.z + cr.z * u + cu.z * v, life: RY.life * (1 - 0.3 * t), size: w, sizeEnd: w * 0.4, heat: RY.heat[0] + (RY.heat[1] - RY.heat[0]) * t, heatEnd: 0.2, kind: 'void' });
    }
  }
}

/** The iai's last cut: m along the blow from (x, z) to `gapMin` m short of the hero (he stands on the blow's line). */
function iaiRoom(kf, x, z) {
  const hp = kf.game?.player?.position, d = kf.bl.d;
  if (!hp) return 9;
  return (fin(hp.x) - x) * d.x + (fin(hp.z) - z) * d.z - LANCE_LOOK.iai.gapMin;
}
/** One needle: a straight line of heat `L` m along (ux, uy, uz) from (ax, ay, az) (`both`: centred on it), thin at its
 *  ends, `w` at its widest, `h0` hot at its heart to `h1` at its ends; `fly` m/s along `v` (all of it at once). */
function needle(F, ax, ay, az, ux, uy, uz, L, w, step, h0, h1, life, both, kind, fly = 0, vx = 0, vy = 0, vz = 0) {
  const m = Math.max(2, Math.round(L / step)), drag = LANCE_LOOK.iai.drag;
  for (let j = 0; j <= m; j++) {
    const t = j / m, sp = both ? (t - 0.5) * L : t * L;
    const prof = both ? Math.pow(Math.sin(Math.PI * t), 0.6) : Math.pow(1 - t, 0.8) * Math.min(1, 0.35 + 6 * t);
    const ww = w * Math.max(0.12, prof), e = both ? Math.abs(t - 0.5) * 2 : t, h = h0 + (h1 - h0) * e;
    F.spawn({ x: ax + ux * sp, y: ay + uy * sp, z: az + uz * sp, vx: vx * fly, vy: vy * fly, vz: vz * fly, life: life * (0.7 + 0.3 * prof), size: ww, sizeEnd: ww * 0.35, heat: h, heatEnd: 0.25, kind, drag: fly ? drag : 0 });
  }
}
/** The iai's burst (?iaiBurst=a|b|c), at the contact (`release` false) and once more as the world comes back. */
function iaiBurst(kf, F, release) {
  const k = iaiB(kf), I = LANCE_LOOK.iai, B = kf.bl, c = B.c, d = B.d, cr = kf.cr, cu = kf.cu, sd = { x: -d.z, z: d.x };
  if (!k) return;
  const r = (a, b) => kf._r(a, b), li = release ? 1 : 0;
  if (k === 'a') {
    // the cross: two slashes on the wound in the picture's plane, one along the swing on screen, one turned `turn` off it
    const C = I.cross;
    swingOnScreen(kf, SW);
    const a0 = Math.atan2(SW.v, SW.u);
    for (let q = 0; q < 2; q++) {
      const a = a0 + q * C.turn, ca = Math.cos(a), sa = Math.sin(a);
      const ux = cr.x * ca + cu.x * sa, uy = cr.y * ca + cu.y * sa, uz = cr.z * ca + cu.z * sa, L = C.len[li] * (q ? 0.8 : 1);
      needle(F, c.x, c.y, c.z, ux, uy, uz, L, C.w * (release ? 0.8 : 1), C.step, C.heat[0], C.heat[1], C.life[li], true, SEEN);
      if (!release) continue;
      for (let i = 0; i < C.needles; i++) { // (the slash breaks: needles thrown on along it, both ways)
        const sg = i % 2 ? 1 : -1, at = r(0.15, 0.5) * L * sg, nl = r(C.nLen[0], C.nLen[1]);
        needle(F, c.x + ux * at, c.y + uy * at, c.z + uz * at, ux * sg, uy * sg, uz * sg, nl, C.w * 0.55, C.step, C.heat[0] - 0.4, C.heat[1], C.life[1] + 0.12, false, 'void', r(C.fly[0], C.fly[1]), ux * sg, uy * sg, uz * sg);
      }
    }
    return;
  }
  if (k === 'b') {
    // needles out of his back in a tight cone along the blow (the room before the hero caps them), a few short ones back
    const N = I.needles, room = Math.max(0.6, iaiRoom(kf, c.x, c.z)), n = release ? N.n : Math.round(N.n * 0.6);
    for (let i = 0; i < n + N.back; i++) {
      const back = i >= n, a = r(-N.cone, N.cone) * (back ? 1.6 : 1), up = r(-N.up, N.up) + (back ? 0.15 : 0.05), ca = Math.cos(a), sa = Math.sin(a);
      let ux = (d.x * ca + sd.x * sa) * (back ? -1 : 1), uz = (d.z * ca + sd.z * sa) * (back ? -1 : 1), uy = up;
      const un = Math.hypot(ux, uy, uz) || 1;
      ux /= un; uy /= un; uz /= un;
      const L = back ? r(N.backLen[0], N.backLen[1]) : Math.min(room * 0.8, r(N.len[0], N.len[1]) * (release ? 1.2 : 1)), fly = back ? 0 : Math.min(r(N.fly[0], N.fly[1]), room * 1.5);
      const o = back ? 0.2 : 0.35;
      needle(F, c.x + ux * o, c.y + uy * o, c.z + uz * o, ux, uy, uz, L, N.w * (back ? 0.6 : 1), N.step, N.heat[0], N.heat[1], N.life[li], false, 'void', release ? fly : fly * 0.3, ux, uy, uz);
    }
    return;
  }
  // c: every cut of the iai across him (its angle in the plane square to the zip, its height), at once; at the release
  // each line comes apart, its halves sliding off along it, and breaks into needles
  const C = I.cuts, deg = B.cuts?.length ? B.cuts : [0], hs = B.cutH?.length ? B.cutH : null, y0 = fin(B.cutY0, 1);
  const n = deg.length + 1;
  for (let i = 0; i < n; i++) {
    const an = ((i < deg.length ? deg[i] : 0) * Math.PI) / 180, ca = Math.cos(an), sa = Math.sin(an);
    const ux = sd.x * ca, uy = sa, uz = sd.z * ca, y = c.y + (hs && i < deg.length ? fin(hs[i], y0) - y0 : 0);
    if (!release) {
      needle(F, c.x, y, c.z, ux, uy, uz, C.len, C.w, C.step, C.heat[0], C.heat[1], C.life[0], true, SEEN);
      continue;
    }
    for (const sg of [-1, 1]) { // (the two halves of the line, sliding apart)
      const h = C.len * 0.5, ax = c.x + ux * sg * h * 0.5, ay = y + uy * sg * h * 0.5, az = c.z + uz * sg * h * 0.5;
      needle(F, ax, ay, az, ux, uy, uz, h, C.w * 0.8, C.step, C.heat[0] - 0.3, C.heat[1], C.life[1], true, SEEN, C.slide, ux * sg, uy * sg, uz * sg);
      for (let q = 0; q < C.needles; q++) {
        const nl = r(C.nLen[0], C.nLen[1]);
        needle(F, ax + ux * sg * h * 0.5, ay + uy * sg * h * 0.5, az + uz * sg * h * 0.5, ux * sg, uy * sg, uz * sg, nl, C.w * 0.5, C.step, C.heat[0] - 0.5, C.heat[1], C.life[1] + 0.1, false, 'void', C.slide * r(1.6, 3), ux * sg, uy * sg, uz * sg);
      }
    }
  }
}

/** m, every frame after the release (LANCE_LOOK.clipM): the rush from behind the hero to the wound, the hit (ring,
 *  spikes, the boss driven back, a shake), the bolt out of his back, the shards off the line, the ribbons. */
function clipBeam(kf, F) {
  const M = LANCE_LOOK.clipM, now = kf.realNow, t = now - BEAM.t0;
  if (now - BEAM.last < 1 / 60) return; // (once a frame)
  BEAM.last = now;
  const g = kf.game, B = kf.bl, c = B.c, d = B.d, sd = sideOf(d), cr = kf.cr, cu = kf.cu, A = g?.fx?.add, SP = LANCE_LOOK.spark;
  const RU = M.rush, BO = M.bolt, rd = RU.on ? RU.dur : 0, end = rd + BO.hold + 0.2, HK = M.under ? 'void' : SEEN;
  if (t > Math.max(end, M.ribbons.at + 0.05)) return void (BEAM.t0 = -1);
  const pt = (s, out) => ((out.x = c.x + d.x * s), (out.y = c.y), (out.z = c.z + d.z * s), out);
  // the rush: a wide cone racing from behind the hero to the wound; only the stretch the head crossed this frame is drawn
  if (RU.on && t <= RU.dur + 1 / 60) {
    // (a comet: the head and a short tail redrawn each frame; it never leaves a column behind the hero)
    const s0 = -(BEAM.gap + RU.back), u = Math.min(1, t / RU.dur), sh = s0 * (1 - u * u), st = Math.max(s0, sh - RU.tail);
    for (let s = st; s <= sh; s += RU.step) {
      const f = (s - st) / Math.max(0.01, sh - st), w = RU.w[0] + (RU.w[1] - RU.w[0]) * f * f;
      pt(s, P0);
      F.spawn({ x: P0.x, y: P0.y, z: P0.z, life: RU.life, size: w, sizeEnd: w * 0.6, heat: RU.heat[0] + (RU.heat[1] - RU.heat[0]) * f, heatEnd: 0.4, kind: SEEN });
    }
    BEAM.s = sh;
  }
  if (t < rd) return;
  // the hit, once: a ring thrown out round the line, spikes all round the wound, a shake
  const H = M.hit;
  const dr0 = g?.dragon?.position, lv = M.under ? leanOf(g, LEANV) : ((LEANV.x = 0), (LEANV.z = 0), LEANV);
  if (BEAM.ph < 1) {
    BEAM.ph = 1;
    BEAM.s = 0;
    // (the beam rides with him: its line from where he stands now; s along it from the contact; his centre at `sc`)
    BEAM.ox = fin(dr0?.x, c.x);
    BEAM.oz = fin(dr0?.z, c.z);
    // (his centre where he is DRAWN at the blow's height: a duelist is drawn sheared away from the camera,
    //  installLean, k m per metre of height; the contact is a point of the drawn blade, so the two agree. From his
    //  root the centre sat ~0.6 m in front of his drawn chest and the beam was drawn over him; round 17)
    const ln = g?.dragon?.lean, hy = c.y - fin(dr0?.y, 0), lx = ln?.on ? fin(ln.k) * fin(ln.dx) * hy + fin(ln.ox) : 0, lz = ln?.on ? fin(ln.k) * fin(ln.dz) * hy + fin(ln.oz) : 0;
    BEAM.sc = dr0 ? (dr0.x + lx - c.x) * d.x + (dr0.z + lz - c.z) * d.z : 0.3;
    if (iaiB(kf)) iaiBurst(kf, F, true); // (?iaiBurst=: the burst again, no ring)
    for (let i = 0; i < (iaiB(kf) ? 0 : H.ring.n); i++) {
      const a = (i / H.ring.n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), r = H.ring.r[0];
      F.spawn({ x: c.x + sd.x * ca * r + lv.x * sa * r, y: c.y + sa * r, z: c.z + sd.z * ca * r + lv.z * sa * r, vx: (sd.x * ca + lv.x * sa) * H.ring.speed, vy: sa * H.ring.speed, vz: (sd.z * ca + lv.z * sa) * H.ring.speed, life: H.ring.life, size: H.ring.w, sizeEnd: H.ring.w * 0.6, heat: H.ring.heat, heatEnd: 0.5, kind: HK, drag: 3 });
    }
    g?.shake?.(H.shake);
  }
  // the spikes: a fresh crackling set each frame while the bolt is young
  if (t < rd + 0.16 && !iaiB(kf)) {
    const k = 1 - (t - rd) / 0.16;
    for (let i = 0; i < H.spikes; i++) {
      const a = (i / H.spikes) * Math.PI * 2 + kf._r(-0.15, 0.15), ca = Math.cos(a), sa = Math.sin(a);
      const Ln = kf._r(H.len[0], H.len[1]) * (sa < -0.3 ? 0.45 : 1) * (0.6 + 0.4 * k), m = Math.max(2, Math.round(Ln / H.step));
      for (let j = 1; j <= m; j++) {
        const f = j / m, r = H.hollow + Ln * f, w = H.w[0] + (H.w[1] - H.w[0]) * f; // (hollow: he shows through the burst's middle)
        const px = M.under ? sd.x * ca + lv.x * sa : cr.x * ca + cu.x * sa, py = M.under ? sa : cr.y * ca + cu.y * sa, pz = M.under ? sd.z * ca + lv.z * sa : cr.z * ca + cu.z * sa;
        F.spawn({ x: c.x + px * r, y: c.y + py * r, z: c.z + pz * r, life: H.life, size: w, sizeEnd: w * 0.4, heat: H.heat[0] + (H.heat[1] - H.heat[0]) * f, heatEnd: 0.3, kind: HK });
      }
    }
  }
  // the push: he is driven back along the blow, eased out
  const dr = g?.dragon, pu = Math.min(1, (t - rd) / M.pushDur), want = M.push * (1 - (1 - pu) * (1 - pu));
  if (dr?.moveBy && want > BEAM.pushed) {
    dr.moveBy(d.x * (want - BEAM.pushed), d.z * (want - BEAM.pushed));
    BEAM.pushed = want;
  }
  // the bolt: in at his front, hidden inside him, out of his back to `to` m past it, eased to a stop, THEN fizzling
  // (dashes going out one by one, the far end first, cooling to red, embers); it rides with him (the push)
  const tb = t - rd, mx = fin(dr0?.x, BEAM.ox) - BEAM.ox, mz = fin(dr0?.z, BEAM.oz) - BEAM.oz;
  const ptB = (s, out) => ((out.x = c.x + mx + d.x * s), (out.y = c.y), (out.z = c.z + mz + d.z * s), out);
  // (round 17: from `from` m before his centre, 0: it starts inside him, so no blob of it is ever in front of him)
  // (the iai's last: the hero stands on the line, `gapMin` m past where it stops; the room shrinks as he is driven back)
  const roomS = iaiLast(kf) ? iaiRoom(kf, c.x + mx, c.z + mz) : Infinity;
  const sIn = BEAM.sc - BO.from, sOut = BEAM.sc + BO.body, toB = Math.max(0.3, Math.min(BO.to, roomS - sOut)), len = BO.from + BO.body + toB;
  if (tb < BO.hold) {
    const u = Math.min(1, tb / BO.dur), sh = len * (1 - (1 - u) * (1 - u) * (1 - u)), fade = tb < BO.hold - 0.1 ? 1 : (BO.hold - tb) / 0.1;
    const z = Math.max(0, Math.min(1, (tb - BO.fizzle) / (BO.hold - BO.fizzle))), zz = z * z * (3 - 2 * z); // (the fizzle, 0 .. 1)
    const gap = BO.gap[0] + (BO.gap[1] - BO.gap[0]) * zz, coreHeat = BO.coreHeat[0] + (BO.coreHeat[1] - BO.coreHeat[0]) * zz, glowHeat = BO.glowHeat[0] + (BO.glowHeat[1] - BO.glowHeat[0]) * zz;
    const n = Math.max(1, Math.round(sh / BO.step)), BR = BO.ring, EN = BO.entry;
    // the entry: where it goes into his front, a small flash and a thin ring round the line, drawn over him
    ptB(sIn - 0.05, P1);
    if (EN.core > 0) F.spawn({ x: P1.x, y: P1.y, z: P1.z, life: BO.life, size: EN.core * (0.5 + 0.5 * fade) * (1 - 0.5 * zz), sizeEnd: EN.core * 0.6, heat: EN.heat - 1.2 * zz, heatEnd: 0.8, kind: SEEN });
    for (let i = 0; i < BR.n; i++) {
      const a = (i / BR.n) * Math.PI * 2, ca = Math.cos(a) * BR.r, sa = Math.sin(a) * BR.r;
      F.spawn({ x: P1.x + sd.x * ca, y: P1.y + sa, z: P1.z + sd.z * ca, life: BO.life, size: BR.w * fade * (1 - zz), sizeEnd: BR.w * 0.7, heat: BR.heat, heatEnd: 0.6, kind: SEEN });
    }
    // the beam itself, depth-tested: his body hides the stretch inside him
    for (let i = 0; i <= n; i++) {
      const q = (sh * i) / n, s = sIn + q, f = q / len, k = Math.floor(q / BO.dash), inD = q / BO.dash - k;
      // (once it fizzles, each dash keeps its own gate, so the lit ones go out in turn, the far end first, their ends
      //  tapering into streaks)
      const gate = hash01(k * 1.7 + BEAM.seed) * 0.8 + (1 - f) * 0.2;
      const lo = 0.12 * zz, hi = 1 - 0.3 * zz; // (whole until it fizzles; then each dash shrinks to a streak)
      if (gate < gap || inD < lo || inD > hi) continue;
      const taper = z > 0 ? Math.pow(Math.sin(Math.PI * Math.min(1, (inD - lo) / (hi - lo))), zz) : 1, jx = kf._r(-BO.jag, BO.jag), jy = kf._r(-BO.jag, BO.jag);
      const gw = (BO.glow[0] + (BO.glow[1] - BO.glow[0]) * f) * fade * (0.45 + 0.55 * taper), cw = (BO.core[0] + (BO.core[1] - BO.core[0]) * f) * (0.4 + 0.6 * fade) * (0.5 + 0.5 * taper);
      ptB(s, P0);
      F.spawn({ x: P0.x, y: P0.y, z: P0.z, life: BO.life, size: gw, sizeEnd: gw * 0.8, heat: glowHeat, heatEnd: 0.5, kind: 'void' });
      F.spawn({ x: P0.x + sd.x * jx, y: P0.y + jy, z: P0.z + sd.z * jx, life: BO.life, size: cw, sizeEnd: cw * 0.7, heat: coreHeat, heatEnd: 1.0, kind: 'void' });
    }
    // the exit, once the head is out of his back: a spray thrown on along the blow
    if (BEAM.ph < 1.5 && sIn + sh > sOut) {
      BEAM.ph = 1.5;
      const X = BO.exit, xk = iaiLast(kf) ? Math.min(1, toB / (X.speed[1] / X.drag)) : 1; // (the iai: inside the room)
      ptB(sOut, P1);
      for (let i = 0; i < X.n; i++) {
        const a = kf._r(0, Math.PI * 2), r = kf._r(0, X.spread), top = kf._r(X.speed[0], X.speed[1]) * xk, life = kf._r(X.life[0], X.life[1]);
        const ux = d.x + sd.x * Math.cos(a) * r, uy = Math.sin(a) * r, uz = d.z + sd.z * Math.cos(a) * r;
        for (let j = 0; j < X.seg; j++) {
          const f = j / (X.seg - 1), sp = top * (0.35 + 0.65 * f);
          F.spawn({ x: P1.x, y: P1.y, z: P1.z, vx: ux * sp, vy: uy * sp, vz: uz * sp, life: life * (0.6 + 0.4 * f), size: X.w[0] * (0.5 + 0.5 * f), sizeEnd: X.w[1], heat: X.heat * (0.7 + 0.3 * f), heatEnd: 0.2, kind: 'void', drag: X.drag });
        }
      }
    }
    // embers where it goes out: small red heat left drifting off the line
    for (let i = 0; z > 0 && i < BO.embers; i++) {
      const s = sOut + kf._r(0, Math.max(0, sh - 2 * BO.body)), sw = kf._r(-0.6, 0.6), sz = kf._r(0.12, 0.26);
      ptB(s, P0);
      F.spawn({ x: P0.x, y: P0.y + kf._r(-0.15, 0.15), z: P0.z, vx: sd.x * sw + d.x * 1.5, vy: kf._r(0.1, 0.6), vz: sd.z * sw + d.z * 1.5, life: kf._r(0.2, 0.4), size: sz, sizeEnd: sz * 0.5, heat: 1.3, heatEnd: 0.15, kind: 'void', drag: 1.2 });
    }
  }
  // the shards, once: the line bursts into jagged streaks flying off it
  const S = M.shards;
  if (t >= S.at && BEAM.ph < 2) {
    BEAM.ph = 2;
    for (let s = sOut; s <= sOut + toB; s += S.every) {
      const near = Math.max(0.35, 1 - (s - sOut) / toB);
      for (let q = 0; q < S.n; q++) {
        const a = kf._r(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a) * 0.8 + 0.2, al = kf._r(S.along[0], S.along[1]) * 0.3;
        const top = kf._r(S.speed[0], S.speed[1]) * near, life = kf._r(S.life[0], S.life[1]);
        const vx = (sd.x * ca + d.x * al) * top, vy = sa * top, vz = (sd.z * ca + d.z * al) * top;
        ptB(s, P0);
        for (let j = 0; j < S.seg; j++) {
          const f = j / (S.seg - 1);
          F.spawn({ x: P0.x, y: P0.y, z: P0.z, vx: vx * (0.35 + 0.65 * f), vy: vy * (0.35 + 0.65 * f), vz: vz * (0.35 + 0.65 * f), life: life * (0.6 + 0.4 * f), size: S.w[0] * (0.5 + 0.5 * f), sizeEnd: S.w[1], heat: S.heat * (0.7 + 0.3 * f), heatEnd: 0.2, kind: 'void', drag: S.drag });
        }
      }
    }
    if (A && !iaiB(kf)) { // (?iaiBurst=: no round spray of sparks)
      for (let i = 0; i < S.sparks; i++) {
        const s = sOut + kf._r(0, toB * 0.7), a = kf._r(0, Math.PI * 2), sp = kf._r(4, 12);
        ptB(s, P0);
        A.spawn({
          x: P0.x, y: P0.y, z: P0.z, vx: sd.x * Math.cos(a) * sp + d.x * 3, vy: Math.sin(a) * sp * 0.6 + 1.5, vz: sd.z * Math.cos(a) * sp + d.z * 3,
          life: kf._r(0.25, 0.55), size: kf._r(SP.size[0], SP.size[1]), sizeEnd: 0.03, glyph: ".'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 1.6, gravity: -3,
        });
      }
    }
  }
  // the ribbons, once: red heat drifting off the line, slowly fading
  const RB = M.ribbons;
  if (t >= RB.at && BEAM.ph < 3) {
    BEAM.ph = 3;
    for (let i = 0; i < RB.n; i++) {
      const s = sOut + kf._r(0, toB), sz = kf._r(RB.size[0], RB.size[1]), sw = kf._r(-RB.drift, RB.drift);
      ptB(s, P0);
      F.spawn({ x: P0.x + sd.x * kf._r(-0.3, 0.3), y: P0.y + kf._r(-0.2, 0.2), z: P0.z + sd.z * kf._r(-0.3, 0.3), vx: sd.x * sw, vy: RB.rise * kf._r(0.5, 1), vz: sd.z * sw, life: kf._r(RB.life[0], RB.life[1]), size: sz, sizeEnd: sz * 1.3, heat: RB.heat, heatEnd: 0.1, kind: 'void', drag: 0.8 });
    }
  }
}

/** l, every frame after the release: the spiky ball grows on the wound, the beam shoots out of it along the blow,
 *  holds, thins and fades (LANCE_LOOK.beamL). Everything drawn over the scene (SEEN). */
function kamehameha(kf, F) {
  const K = LANCE_LOOK.beamL, BA = K.ball, now = kf.realNow, t = now - BEAM.t0;
  if (now - BEAM.last < 1 / 60) return; // (once a frame)
  BEAM.last = now;
  const tf = K.charge, th = tf + K.fire, tz = th + K.hold, te = tz + K.fade;
  if (t >= te) return void (BEAM.t0 = -1);
  const c = kf.bl.c, d = kf.bl.d, cr = kf.cr, cu = kf.cu, A = kf.game?.fx?.add, SP = LANCE_LOOK.spark;
  // how far each part has come: the ball's growth, the head's run, the fade at the end
  const grow = Math.min(1, t / tf), run = t < tf ? 0 : Math.min(1, (t - tf) / K.fire), fade = t < tz ? 1 : 1 - (t - tz) / K.fade;
  const kick = t >= tf && t < tf + 0.06 ? BA.kick : 1; // (the beam's first frames: the spikes thrown out)
  // the ball: a hot core and spikes in the picture's plane, a fresh set each frame (the burst crackles)
  const g = Math.pow(grow, 0.7) * fade, r = BA.r[0] + (BA.r[1] - BA.r[0]) * g;
  const px = (u, v) => c.x + cr.x * u + cu.x * v, py = (u, v) => c.y + cr.y * u + cu.y * v, pz = (u, v) => c.z + cr.z * u + cu.z * v;
  F.spawn({ x: c.x, y: c.y, z: c.z, life: K.life * 1.2, size: r * 2, sizeEnd: r * 1.7, heat: BA.heat, heatEnd: 1.4, kind: SEEN });
  F.spawn({ x: c.x, y: c.y, z: c.z, life: K.life * 1.2, size: r * 3.1, sizeEnd: r * 2.6, heat: 1.35, heatEnd: 0.5, kind: SEEN });
  for (let i = 0; i < BA.spikes; i++) {
    const a = (i / BA.spikes) * Math.PI * 2 + kf._r(-0.2, 0.2), ca = Math.cos(a), sa = Math.sin(a);
    const L = (BA.len[0] + (BA.len[1] - BA.len[0]) * g * kf._r(0.55, 1)) * kick, m = Math.max(2, Math.round(L / BA.step));
    for (let j = 1; j <= m; j++) {
      const f = j / m, rr = r * 0.8 + L * f, w = (BA.w[0] + (BA.w[1] - BA.w[0]) * f) * (0.6 + 0.4 * g);
      F.spawn({ x: px(ca * rr, sa * rr), y: py(ca * rr, sa * rr), z: pz(ca * rr, sa * rr), life: K.life, size: w, sizeEnd: w * 0.5, heat: BA.spikeHeat[0] + (BA.spikeHeat[1] - BA.spikeHeat[0]) * f, heatEnd: 0.3, kind: SEEN });
    }
  }
  if (t < tf) {
    // the charge: sparks of heat drawn in to the wound from round it
    for (let i = 0; i < BA.suck; i++) {
      const a = kf._r(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a), R = kf._r(BA.suckR[0], BA.suckR[1]), sp = R / BA.suckLife;
      F.spawn({ x: px(ca * R, sa * R), y: py(ca * R, sa * R), z: pz(ca * R, sa * R), vx: -(cr.x * ca + cu.x * sa) * sp, vy: -(cr.y * ca + cu.y * sa) * sp, vz: -(cr.z * ca + cu.z * sa) * sp, life: BA.suckLife * 0.95, size: 0.16, sizeEnd: 0.3, heat: 1.6, heatEnd: 2.4, kind: SEEN });
    }
    return;
  }
  // the beam: out of the ball along the blow, the head eased out; a red glow round a white heart, a ripple running out
  const sh = K.to * (1 - (1 - run) * (1 - run)), n = Math.max(1, Math.round(sh / K.step));
  for (let i = 0; i <= n; i++) {
    const s = (sh * i) / n, f = s / K.to, rip = 1 + K.wave * Math.sin(s * 2.6 - t * 38);
    const x = c.x + d.x * s, z = c.z + d.z * s, gw = (K.glow[0] + (K.glow[1] - K.glow[0]) * f) * rip * fade, cw = (K.core[0] + (K.core[1] - K.core[0]) * f) * fade;
    F.spawn({ x, y: c.y, z, life: K.life, size: gw, sizeEnd: gw * 0.85, heat: K.glowHeat * (0.75 + 0.25 * fade), heatEnd: 0.6, kind: SEEN });
    F.spawn({ x, y: c.y, z, life: K.life, size: cw, sizeEnd: cw * 0.8, heat: K.coreHeat * (0.7 + 0.3 * fade), heatEnd: 1.2, kind: SEEN });
  }
  // the head: a bulb at the front while it runs, a smaller one after
  const hx = c.x + d.x * sh, hz = c.z + d.z * sh, hw = K.head * (run < 1 ? 1 : 0.8) * fade;
  F.spawn({ x: hx, y: c.y, z: hz, life: K.life, size: hw, sizeEnd: hw * 0.8, heat: 2.5, heatEnd: 0.8, kind: SEEN });
  if (A && fade > 0.3) {
    for (let i = 0; i < K.sparks; i++) {
      // glyph sparks off the head and out of the ball, along the blow
      const at = i ? kf._r(0, sh) : sh, sp = kf._r(5, 14), side = kf._r(-0.5, 0.5);
      A.spawn({
        x: c.x + d.x * at, y: c.y + kf._r(-0.3, 0.3), z: c.z + d.z * at, vx: (d.x - d.z * side) * sp, vy: kf._r(-1, 2.5), vz: (d.z + d.x * side) * sp,
        life: kf._r(0.2, 0.45), size: kf._r(SP.size[0], SP.size[1]), sizeEnd: 0.03, glyph: ".'", color: SP.color, colorEnd: SP.colorEnd, alpha: 1, alphaEnd: 0, drag: 1.5, gravity: -3,
      });
    }
  }
}
