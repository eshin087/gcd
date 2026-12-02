import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';

// The Hall of Falling Script's ink (`?scriptInk=0|a|b|c`; read when the set and Xin Yi's effects are
// built, a reload): the one colour every written thing of the level takes. The script wave inside the
// props and the floor (materials.js SCRIPT_GLSL's hue), the falling script down the walls and round the
// Source, the Source's columns and its watchers, a struck watcher's burst, the scenes' light cast, the
// hall's inlay, and Xin Yi's own effects (the fire field's void slot on this level, his glyph colours and
// his lights: wokenOne/fx.js, fxIron.js). His coat's jade is his own and stays.
//   0  green on black (as shipped)
//   a  gold letters on ink black
//   b  paper on ink: a warm ivory brush script (his brightest letters stay warm, never a cue's white)
//   c  ember: cinder orange, dimming to ash (no red in its body: red is the perfect dodge's cue)
// None of these is a cue's colour: no blue or cyan, no pure white, no red. Data only; the call sites
// read `scriptInk()` once, when they are built.

/** Every ink. `wave` the script wave's hue (GLSL); `head` / `tail` the falling script's; `burst` /
 *  `burstEnd` a watcher's; `code` / `codeEdge` the Source's columns; `tone` the hue a watcher of the
 *  Source is drawn in (luminance x tone); `inlay` / `joint` the pale hall's dark inlay; `light` each
 *  scene's light overrides; `fire` the void slot's palette (firePalettes.js's fields); `fx` his glyph
 *  colours and lights (HDR). */
export const SCRIPT_INKS = Object.freeze({
  0: Object.freeze({
    wave: [0.1, 1.0, 0.36],
    head: [1.0, 2.4, 1.3], tail: [0.07, 0.85, 0.28],
    burst: [0.25, 1.5, 0.55], burstEnd: [0.02, 0.22, 0.07],
    code: [0.012, 0.06, 0.028], codeEdge: [0.04, 0.26, 0.11],
    tone: [0.16, 1.0, 0.37],
    inlay: [0.01, 0.03, 0.019], joint: [0.006, 0.022, 0.013],
    light: null,
    fire: {
      stops: [[0.0, 0.2, 0.05], [0.03, 0.62, 0.14], [0.14, 1.32, 0.34], [0.5, 2.2, 0.8], [1.7, 3.1, 2.0]],
      hdr: 0.6, fill: 0.07, back: [0.5, 0.8], lick: 0.3, erode: 0.55, boil: 14, warp: 0.4, haze: [0.3, 0.95, 0.45],
    },
    fx: {
      code: [0.55, 3.3, 1.05], codeEnd: [0.02, 0.5, 0.12],
      mint: [1.9, 3.4, 2.2], mintEnd: [0.12, 0.9, 0.35],
      dim: [0.22, 1.05, 0.4], dimEnd: [0.02, 0.3, 0.08],
      light: [0.36, 1.0, 0.5], lightHot: [0.72, 1.0, 0.8],
    },
  }),
  // gold on ink: the letters of a gilded scripture on black lacquer
  a: Object.freeze({
    wave: [1.0, 0.7, 0.16],
    head: [2.5, 1.9, 0.75], tail: [0.85, 0.5, 0.06],
    burst: [1.5, 1.0, 0.25], burstEnd: [0.22, 0.12, 0.02],
    code: [0.05, 0.035, 0.012], codeEdge: [0.27, 0.18, 0.05],
    tone: [1.0, 0.68, 0.22],
    inlay: [0.03, 0.022, 0.01], joint: [0.022, 0.016, 0.007],
    light: {
      hall: { moon: [0.38, 0.36, 0.32], ambient: [0.038, 0.034, 0.028], fog: [0.007, 0.005, 0.003] },
      source: { moon: [0.165, 0.115, 0.032], ambient: [0.02, 0.013, 0.004], fog: [0.003, 0.002, 0.0] },
    },
    fire: {
      stops: [[0.24, 0.13, 0.0], [0.68, 0.42, 0.04], [1.32, 0.9, 0.18], [2.2, 1.7, 0.55], [3.0, 2.6, 1.4]],
      hdr: 0.6, fill: 0.07, back: [0.5, 0.8], lick: 0.3, erode: 0.55, boil: 14, warp: 0.4, haze: [1.0, 0.74, 0.3],
    },
    fx: {
      code: [3.2, 2.1, 0.5], codeEnd: [0.5, 0.26, 0.02],
      mint: [3.4, 2.8, 1.4], mintEnd: [0.9, 0.55, 0.12],
      dim: [1.05, 0.66, 0.16], dimEnd: [0.3, 0.16, 0.02],
      light: [1.0, 0.72, 0.3], lightHot: [1.0, 0.86, 0.6],
    },
  }),
  // paper on ink: a brush script in warm ivory on ink black, the Source a page of it
  b: Object.freeze({
    wave: [0.78, 0.72, 0.58],
    head: [2.1, 1.95, 1.6], tail: [0.62, 0.56, 0.44],
    burst: [1.3, 1.2, 0.95], burstEnd: [0.2, 0.18, 0.14],
    code: [0.045, 0.042, 0.036], codeEdge: [0.24, 0.22, 0.18],
    tone: [1.0, 0.92, 0.75],
    inlay: [0.022, 0.02, 0.018], joint: [0.016, 0.015, 0.013],
    light: {
      hall: { moon: [0.36, 0.355, 0.345], ambient: [0.035, 0.034, 0.032], fog: [0.006, 0.006, 0.005] },
      source: { moon: [0.13, 0.124, 0.104], ambient: [0.014, 0.013, 0.011], fog: [0.002, 0.002, 0.0015] },
    },
    fire: {
      stops: [[0.16, 0.13, 0.08], [0.5, 0.43, 0.3], [1.05, 0.9, 0.6], [1.75, 1.48, 0.95], [2.4, 2.0, 1.3]],
      hdr: 0.6, fill: 0.07, back: [0.55, 0.85], lick: 0.3, erode: 0.55, boil: 14, warp: 0.4, haze: [0.85, 0.8, 0.66],
    },
    fx: {
      code: [2.1, 1.72, 1.05], codeEnd: [0.34, 0.27, 0.16],
      mint: [2.5, 2.05, 1.25], mintEnd: [0.62, 0.5, 0.3],
      dim: [0.78, 0.72, 0.56], dimEnd: [0.2, 0.18, 0.13],
      light: [0.85, 0.8, 0.66], lightHot: [0.95, 0.88, 0.7],
    },
  }),
  // ember: cinders cooling to ash, the Source a bed of them in the dark
  c: Object.freeze({
    wave: [1.0, 0.42, 0.08],
    head: [2.6, 1.3, 0.35], tail: [0.8, 0.26, 0.03],
    burst: [1.6, 0.62, 0.12], burstEnd: [0.16, 0.1, 0.08],
    code: [0.05, 0.022, 0.012], codeEdge: [0.3, 0.12, 0.03],
    tone: [1.0, 0.45, 0.12],
    inlay: [0.03, 0.016, 0.01], joint: [0.022, 0.012, 0.008],
    light: {
      hall: { moon: [0.38, 0.34, 0.31], ambient: [0.038, 0.031, 0.026], fog: [0.007, 0.004, 0.003] },
      source: { moon: [0.175, 0.07, 0.026], ambient: [0.02, 0.008, 0.003], fog: [0.003, 0.001, 0.0] },
    },
    fire: {
      stops: [[0.28, 0.07, 0.01], [0.85, 0.3, 0.04], [1.6, 0.72, 0.14], [2.3, 1.35, 0.45], [2.9, 2.2, 1.2]],
      hdr: 0.6, fill: 0.07, back: [0.5, 0.8], lick: 0.3, erode: 0.55, boil: 14, warp: 0.4, haze: [1.0, 0.5, 0.2],
    },
    fx: {
      code: [3.2, 1.35, 0.3], codeEnd: [0.36, 0.14, 0.05],
      mint: [3.3, 2.1, 0.9], mintEnd: [0.8, 0.32, 0.06],
      dim: [1.0, 0.42, 0.1], dimEnd: [0.18, 0.08, 0.04],
      light: [1.0, 0.5, 0.2], lightHot: [1.0, 0.72, 0.42],
    },
  }),
});

/** The ink drawn now (the switch's option, '0' when unknown). */
export function scriptInk() {
  return SCRIPT_INKS[lookOf('scriptInk', '0')] ?? SCRIPT_INKS[0];
}

/** A set of a figure's part colours drawn as script in `tone` (each part: its luminance in the hue). */
export function inkFigure(cols, tone) {
  const o = {};
  for (const k of Object.keys(cols)) {
    const c = cols[k], l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const g = 0.012 + l * 0.95;
    o[k] = [tone[0] * g, tone[1] * g, tone[2] * g];
  }
  return Object.freeze(o);
}
