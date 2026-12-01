// THE CATHEDRAL'S STAINED GLASS (ADR-saint-cathedral): one figure per window, drawn as a function of a point in the
// window (metres: x across from its middle, y up from its sill), shared by the panes on the wall (cathedralProps.js
// samples it per pane) and the light the sun throws through it onto the floor (glassLight.js rasters it into the
// wall's texture). Original figures in the Gothic manner, no window copied: a saint or an angel standing on a
// pedestal under a gilt canopy, a halo, a robe and a mantle, an attribute in the hands (a book, a key, a lily, a lamp,
// a sword, a palm, a scroll), on a field of blue diamond quarries inside a border of red and blue squares and a gold
// bead. Every region carries an id, so the leads (the dark lines between regions) fall on its edges.
// No Math.random: a window's figure is its index's.

const GLASS = Object.freeze({
  blue: [0.1, 0.22, 0.78],
  deep: [0.05, 0.1, 0.48],
  red: [0.82, 0.07, 0.07],
  ruby: [0.55, 0.03, 0.08],
  gold: [0.92, 0.66, 0.12],
  amber: [0.85, 0.42, 0.06],
  green: [0.1, 0.55, 0.22],
  white: [0.86, 0.86, 0.8],
  purple: [0.45, 0.12, 0.62],
  flesh: [0.9, 0.66, 0.5],
  dark: [0.1, 0.07, 0.06],
});
export { GLASS as GLASS_HUES };

const ROBES = [['red', 'blue'], ['white', 'red'], ['green', 'gold'], ['purple', 'white'], ['blue', 'ruby'], ['gold', 'green'], ['ruby', 'white']];
const THINGS = ['book', 'key', 'lily', 'lamp', 'sword', 'palm', 'scroll'];

/** The figure of window `k` (fixed by its index): its kind (a saint or, one in three, an angel), its robe, mantle and
 *  attribute, which way it turns. */
export function glassFigure(k) {
  const i = Math.abs(Math.floor(k));
  const [robe, mantle] = ROBES[(i * 3 + 1) % ROBES.length];
  return { angel: i % 3 === 1, robe, mantle, thing: THINGS[(i * 5 + 2) % THINGS.length], turn: i % 2 ? 1 : -1 };
}

const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/**
 * The glass at (x, y) of a window `w` wide whose straight sides rise `hs` from the sill, a pointed (equilateral) arch on
 * them; `fig` its figure (glassFigure). Writes into `out` [r, g, b] (transmission, 0..1) and returns the region's id (an
 * integer; -1: outside the window). The quarries' leads are part of the field (id 0 lines).
 */
export function glassAt(x, y, w, hs, fig, out) {
  const a = w / 2;
  if (y < 0 || Math.abs(x) > a) return -1;
  const H = hs + a * Math.sqrt(3);
  if (y > hs) {
    // the arch: |x| inside a circle of radius w centred on the far side's spring point
    const dy = y - hs;
    if ((Math.abs(x) + a) ** 2 + dy * dy > w * w) return -1;
  }
  const set = (c, k = 1) => {
    out[0] = c[0] * k;
    out[1] = c[1] * k;
    out[2] = c[2] * k;
  };
  // the border: red and blue squares, a gold bead inside them
  const bw = Math.min(0.32, w * 0.09);
  const edge = y > hs ? w - Math.hypot(Math.abs(x) + a, y - hs) : a - Math.abs(x);
  if (edge < bw || y < bw) {
    if (edge < bw * 0.22 || y < bw * 0.22) return set(GLASS.dark), 1;
    const sq = Math.floor((y + (y > hs ? x * 0.7 : 0)) / bw) % 2 === 0;
    set(sq ? GLASS.ruby : GLASS.blue);
    return sq ? 2 : 3;
  }
  if (edge < bw * 1.35 || y < bw * 1.35) return set(GLASS.gold), 4;
  // the figure, sized by the window's inner width `ia` (half): about six of it tall on its pedestal, under a canopy
  const ia = a - bw * 1.4, base = bw * 1.6;
  const fx = x * fig.turn;
  const yF = base + 0.55 * ia, Hfig = 5.6 * ia, yS = yF + Hfig - 1.0 * ia, yH = yF + Hfig - 0.42 * ia;
  const yC = yH + 0.95 * ia; // the canopy's spring
  // the canopy: a gilt pointed arch over the figure, its pinnacles, a pale gold vault inside it; above, the field
  if (y > yC - 0.3 * ia) {
    const ca = ia * 0.98, rr = Math.hypot(Math.abs(fx) + ca * 0.5, Math.max(0, y - yC));
    if (y < yC + ca * 1.3) {
      if (Math.abs(rr - ca * 1.5) < 0.08 || (y < yC && Math.abs(y - (yC - 0.15 * ia)) < 0.07)) return set(GLASS.gold), 5;
      if (rr < ca * 1.5 && y > yC - 0.15 * ia) return set(GLASS.gold, 0.55), 6;
      if (Math.abs(Math.abs(fx) - ca * 0.86) < 0.1 && y < yC + ca * 1.3 - (Math.abs(fx) - ca * 0.86) * 4) return set(GLASS.gold), 5;
    }
    // above it: a medallion (a gold star in a white ring) on ruby
    const my = yC + ca * 1.3 + (H - bw - yC - ca * 1.3) * 0.5, mr = Math.min(ia * 0.75, (H - bw - yC - ca * 1.3) * 0.45);
    const dm = Math.hypot(fx, y - my);
    if (dm < mr && dm > mr * 0.82) return set(GLASS.white), 24;
    if (dm < mr * 0.82) {
      const ang = Math.atan2(y - my, fx), star = 0.45 + 0.25 * Math.cos(ang * 8);
      return dm < mr * star ? (set(GLASS.gold), 7) : (set(GLASS.blue), 25);
    }
    if (y >= yC + ca * 1.3) return set(GLASS.ruby), 8;
  }
  // the pedestal: a gold block, a white band of lettering
  if (y >= base && y < yF) {
    if (Math.abs(fx) > ia * 0.85) return fieldAt(x, y, out);
    if (y > base + 0.2 * ia && y < base + 0.36 * ia) return set(GLASS.white), 9;
    return set(GLASS.gold), 10;
  }
  const k = ia / 0.6; // (the attributes are drawn at 0.6 m: scaled to the figure)
  // the wings (an angel): two great feathers sweeping out and down from the shoulders, above them at their tips
  if (fig.angel && y > yF + 1.4 * ia && y < yS + 1.3 * ia) {
    const ax = Math.abs(fx), up = (y - (yF + 1.4 * ia)) / (yS + 1.3 * ia - (yF + 1.4 * ia));
    const outer = ia * (0.55 + 0.45 * Math.sin(Math.min(1, up * 1.15) * 2.2));
    if (ax > 0.35 * ia && ax < outer) {
      const band = Math.floor((ax * 2.2 - y * 0.9) / (0.18 * ia)) % 2 === 0;
      return set(band ? GLASS.white : GLASS.gold, band ? 0.9 : 0.85), band ? 11 : 12;
    }
  }
  // the halo and the head
  const dh = Math.hypot(fx, y - yH);
  if (dh < 0.3 * ia) return dh < 0.27 * ia && Math.abs(y - yH + 0.02 * ia) < 0.025 * ia && Math.abs(fx) > 0.05 * ia && Math.abs(fx) < 0.18 * ia ? (set(GLASS.dark), 26) : (set(GLASS.flesh), 13);
  if (dh < 0.36 * ia) return set(GLASS.dark), 14;
  if (dh < 0.62 * ia) return set(GLASS.gold, 0.95), 15;
  // the body: the neck, shoulders at yS, the robe widening to the hem at yF
  if (y >= yF && y < yS + 0.3 * ia) {
    const t = (yS - y) / (yS - yF);
    const half = y > yS ? Math.max(0.16, 0.62 * (1 - (y - yS) / (0.3 * ia))) * ia : (0.6 + 0.22 * Math.max(0, t)) * ia;
    if (Math.abs(fx) < half) {
      const hy = yS - 1.25 * ia;
      if (Math.hypot(fx - 0.1 * ia, y - hy) < 0.17 * ia) return set(GLASS.flesh), 16;
      const th = thingAt(fig.thing, (fx - 0.1 * ia) / k + 0.1, (y - hy) / k, out);
      if (th >= 0) return th;
      // the mantle: across one shoulder and down that side
      if (fx < -0.15 * ia + (y - (yS - 2 * ia)) * 0.32 && y < yS) return set(GLASS[fig.mantle], Math.sin(fx * 9 / ia + y) > 0.7 ? 0.7 : 0.95), 17;
      // the robe's folds
      const fold = Math.sin((fx / ia) * 11 + (y / ia) * 0.6) > 0.6;
      return set(GLASS[fig.robe], fold ? 0.62 : 1), fold ? 18 : 19;
    }
  }
  // (the attribute may reach past the body)
  {
    const th = thingAt(fig.thing, (fx - 0.1 * ia) / k + 0.1, (y - (yS - 1.25 * ia)) / k, out);
    if (th >= 0 && y > yF && y < yC) return th;
  }
  return fieldAt(x, y, out);
}

/** The field: blue diamond quarries (their leads), a small ruby flower where four meet. */
function fieldAt(x, y, out) {
  const q = 0.34, u = (x + y) / q, v = (x - y) / q;
  const fu = u - Math.floor(u), fv = v - Math.floor(v);
  if (fu < 0.07 || fv < 0.07) {
    out[0] = 0.06;
    out[1] = 0.05;
    out[2] = 0.06;
    return 20;
  }
  const c = Math.abs(fu - 0.53) + Math.abs(fv - 0.53) < 0.12 ? GLASS.red : (Math.floor(u) + Math.floor(v)) % 3 === 0 ? GLASS.deep : GLASS.blue;
  out[0] = c[0];
  out[1] = c[1];
  out[2] = c[2];
  return c === GLASS.red ? 21 : c === GLASS.deep ? 22 : 23;
}

/** An attribute held at the hands (x across, y up from the hands, metres); -1 where it is not. */
function thingAt(kind, x, y, out) {
  const set = (c, id) => {
    out[0] = c[0];
    out[1] = c[1];
    out[2] = c[2];
    return id;
  };
  switch (kind) {
    case 'book':
      if (x > -0.05 && x < 0.32 && y > -0.18 && y < 0.14) return Math.abs(x - 0.135) < 0.02 ? set(GLASS.gold, 30) : set(GLASS.red, 31);
      break;
    case 'key':
      if (Math.abs(x - 0.15) < 0.035 && y > -0.6 && y < 0.5) return set(GLASS.gold, 32);
      if (Math.hypot(x - 0.15, y - 0.6) < 0.13 && Math.hypot(x - 0.15, y - 0.6) > 0.06) return set(GLASS.gold, 32);
      if (y > -0.62 && y < -0.45 && x > 0.15 && x < 0.32) return set(GLASS.gold, 32);
      break;
    case 'lily':
      if (Math.abs(x - 0.16) < 0.025 && y > -0.5 && y < 0.7) return set(GLASS.green, 33);
      if (Math.hypot(x - 0.16, (y - 0.8) * 0.8) < 0.15) return set(GLASS.white, 34);
      break;
    case 'lamp':
      if (Math.hypot(x - 0.2, y - 0.05) < 0.17) return set(GLASS.gold, 35);
      if (Math.abs(x - 0.2) < 0.04 && y > 0.2 && y < 0.38) return set(GLASS.amber, 36);
      break;
    case 'sword':
      if (Math.abs(x - 0.18) < 0.04 && y > -0.1 && y < 1.1) return set(GLASS.white, 37);
      if (Math.abs(y + 0.05) < 0.04 && Math.abs(x - 0.18) < 0.17) return set(GLASS.gold, 38);
      break;
    case 'palm':
      if (Math.abs(x - 0.12 - y * 0.12) < 0.03 && y > -0.3 && y < 0.9) return set(GLASS.green, 39);
      if (y > 0.3 && y < 0.95 && Math.abs(x - 0.12 - y * 0.12) < 0.04 + (0.95 - y) * 0.25 && Math.sin((y - x) * 40) > 0) return set(GLASS.green, 40);
      break;
    case 'scroll':
      if (x > -0.25 && x < 0.3 && y > -0.12 && y < 0.06) return set(GLASS.white, 41);
      if (inEllipse(x, y, -0.25, -0.03, 0.05, 0.11) || inEllipse(x, y, 0.3, -0.03, 0.05, 0.11)) return set(GLASS.gold, 42);
      break;
  }
  return -1;
}

/** The glass at (x, y) with its leads: a point within `lead` m of another region is the lead's dark (ids compared at
 *  four neighbours). Returns the id (-1 outside, 0 a lead). */
export function leadedAt(x, y, w, hs, fig, out, lead = 0.035) {
  const id = glassAt(x, y, w, hs, fig, out);
  if (id < 0) return id;
  const t = [0, 0, 0];
  for (const [dx, dy] of [[lead, 0], [-lead, 0], [0, lead], [0, -lead]]) {
    const j = glassAt(x + dx, y + dy, w, hs, fig, t);
    if (j !== id && j >= 0 && !(id >= 20 && id <= 23 && j >= 20 && j <= 23)) {
      out[0] = 0.05;
      out[1] = 0.045;
      out[2] = 0.05;
      return 0;
    }
  }
  return id;
}
