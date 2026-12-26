// What a recorded pair says by itself (scripts/bosses/lab/README.md, "What the recordings say"): the table of a take holds where every joint
// of the boss is in every picture, of the model that ships, in both versions. This reads the two and finds what a body does not do:
// a foot in the air as the blow lands, a sole in the floor, a foot that slides, a knee off its foot, a weight beside the feet, a limb
// that jumps. What PREVIOUS has and NEW has not becomes the What Changed text of a take that nobody wrote about, with the picture it is
// seen in; what NEW still has is a list for whoever corrects him.
//
//   node scripts/bosses/lab/measured.mjs --out=.moves/lab/review [--only=ash,fox] [--takes=plumThrust*] [--worst=12] [--of=under,slide]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readClip } from '../../motion/capture.mjs';
import { BOSSES, catalogue, choose, inventory, options, PICKING } from './takes.mjs';
import { clipId, receipt } from './record.mjs';
import { blows } from './changes.mjs';

/** Raise it when a rule below changes: what was found by the old ones is found again. */
export const RULES = 2;
const SIDE = { R: 'right', L: 'left' }, SIDES = ['R', 'L'];
const deg = (r) => (r * 180) / Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** A point of the world in his own space: x his left, y up from the floor he stands on, z before him, in the model's metres. (The figure is
 *  drawn sheared away from the camera; the root's matrix has that in it, so it comes out here.) */
const own = (m, p) => (m && p ? [0, 1, 2].map((r) => m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2] + m[r + 12]) : p);

/** What each kind of body is read at. `man`: the rules of a man's joints count too. */
const KIND = {
  man: { feet: ['bootLowR', 'bootLowL'], man: true, down: 0.018 },
  // (`sole`: a joint of each foot. The lowest point of a paw is now one claw and now the next while it stands)
  wyrm: { feet: ['hindPadR', 'hindPadL', 'forePadR', 'forePadL'], sole: ['soleR', 'soleL', 'wristR', 'wristL'], size: 6, down: 0.03 },
  machine: { feet: ['bootLowR', 'bootLowL'], sole: ['soleR', 'soleL'], size: 2.4, down: 0.03 },
};
export const kindOf = (level) => (level === 'cinderwood' ? 'wyrm' : level === 'interchange' ? 'machine' : 'man');

const TOES = 0.1;
/** The table as numbers the rules read: per picture and foot how high it is, where it stands, its knee over it. */
function read(clip, kind) {
  const K = KIND[kind], dt = clip.stage.every / 60;
  const rows = clip.frames.map((f) => {
    const P = f.boss.points, M = f.boss.rootInverse, L = (k) => own(M, P[k]);
    const row = { P, L, H: f.player?.points ?? {}, root: P.root ?? [0, 0, 0], feet: K.feet.map((k) => (P[k] ? { k, low: P[k][1], at: P[k] } : null)) };
    if (!K.man) {
      row.feet.forEach((F, i) => F && (F.sole = P[K.sole[i]]));
      return row;
    }
    row.feet.forEach((F, i) => {
      if (!F) return;
      const s = SIDES[i], a = L('ankle' + s), k = L('knee' + s), h = L('hip' + s), so = L('sole' + s);
      if (!a || !k || !h || !so) return;
      Object.assign(F, { sole: P['sole' + s], ankle: a, knee: k, hip: h });
      // (the sole's point is straight under the ankle in the foot's own frame, so the line between them is the way the foot is up. While it
      // is flat nothing here says which way its toes are; on its toes, its lowest point does, seen from under the ankle: TOES m or more
      // off it, which no heel and no edge of a foot is. Not the way it leans: a back foot leans out over its edge as well)
      const n = sub(so, a), len = Math.hypot(...n) || 1, up = n.map((x) => -x / len), b = L('boot' + s) ?? L(F.k);
      const d = sub(b, a), al = dot(d, up), w = d.map((x, j) => x - al * up[j]);
      const to = Math.hypot(up[0], up[2]) > 0.34 && Math.hypot(...w) > TOES ? Math.atan2(w[0], w[2]) : null;
      F.yaw = to;
      const l = sub(h, a), sh = sub(k, a), t = dot(sh, l) / (dot(l, l) || 1), off = [sh[0] - l[0] * t, 0, sh[2] - l[2] * t];
      F.off = to !== null && Math.hypot(off[0], off[2]) > 0.05 ? Math.abs(deg(wrap(Math.atan2(off[0], off[2]) - to))) : 0; // (how far his knee points off them)
      // (how far the ankle is bent: his shin against the way the foot is up; on his toes only where the shin leans on over them)
      const m = Math.hypot(...sh) || 1, over = to === null ? 1 : (sh[0] / m - up[0]) * Math.sin(to) + (sh[2] / m - up[2]) * Math.cos(to);
      F.fold = over > 0 ? deg(Math.acos(Math.max(-1, Math.min(1, dot(sh, up) / m)))) : 0;
    });
    return row;
  });
  return { rows, dt, every: clip.stage.every, K, blows: clip.stage.kind === 'move' ? blows(clip, 99) : [], clip };
}
/** Is he on the floor for the game (his place, not his picture)? */
const grounded = (r) => r.root[1] < 0.03;
const UP = 0.035;
/** How near `p` is to the hero: his limbs and trunk as lines from joint to joint. */
const LINES = [['head', 'pelvis'], ...['R', 'L'].flatMap((s) => [['hip' + s, 'knee' + s], ['knee' + s, 'ankle' + s], ['shoulder' + s, 'elbow' + s], ['elbow' + s, 'wrist' + s]])];
const onHero = (p, H) => Math.min(9, ...LINES.map(([a, b]) => {
  if (!H[a] || !H[b]) return 9;
  const ab = sub(H[b], H[a]), ap = sub(p, H[a]), t = Math.max(0, Math.min(1, dot(ap, ab) / (dot(ab, ab) || 1)));
  return len(ap.map((x, i) => x - ab[i] * t));
}));
/** Is he on his feet (not on a knee, not lying: there a knee or a foot has other places to be)? */
const upright = (r, F) => (r.L('pelvis')?.[1] ?? 1) > 0.5 && (!F || (F.knee[1] > 0.22 && F.ankle[1] < 0.16));

/** Where his weight is, in his own space, level: the parts of a man by what they weigh. */
function weight(r) {
  const at = r.L, c = [0, 0], add = (m, a, b, t) => { if (a && b) { c[0] += m * (a[0] + (b[0] - a[0]) * t); c[1] += m * (a[2] + (b[2] - a[2]) * t); } };
  add(0.08, at('head'), at('head'), 0);
  add(0.5, at('pelvis'), at('head'), 0.42);
  for (const s of SIDES) {
    add(0.028, at('shoulder' + s), at('elbow' + s), 0.45);
    add(0.022, at('elbow' + s), at('wrist' + s), 0.6);
    add(0.1, at('hip' + s), at('knee' + s), 0.43);
    add(0.06, at('knee' + s), at('ankle' + s), 0.6);
  }
  return c;
}
/** How far (x, z) is outside the ground these points stand on (0: over it). */
function outside(x, z, P) {
  if (P.length < 3) return 0;
  const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const H = [...half(S), ...half(S.reverse())];
  let inside = true, d = Infinity;
  H.forEach((a, i) => {
    const b = H[(i + 1) % H.length], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    if (turn(a, b, [x, z]) < 0) inside = false;
    d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t));
  });
  return inside ? 0 : d;
}
/** The ground a foot stands on: a boot's outline round its ankle, heel to toe. */
const print = (F) => {
  const y = F.yaw ?? 0, s = Math.sin(y), c = Math.cos(y);
  return [[-0.07, -0.045], [-0.07, 0.045], [0.19, -0.045], [0.19, 0.045]].map(([z, x]) => [F.ankle[0] + s * z + c * x, F.ankle[2] + c * z - s * x]);
};

const PER = { palmR: 'hand', palmL: 'hand', elbowR: 'elbow', elbowL: 'elbow', kneeR: 'knee', kneeL: 'knee', ankleR: 'foot', ankleL: 'foot' };
/**
 * What his body does in this version that no body does: { what, point, frame, size, secs, score, many }, one of a kind and a joint, the
 * worst of it. A score of 1 is plain to see. `size` is in centimetres (degrees for `knee` and `ankle`).
 */
export function faults(clip, level) {
  const kind = kindOf(level), T = read(clip, kind), { rows, dt, K } = T, out = new Map(), n = rows.length, Z = K.size ?? 1;
  const say = (what, point, frame, size, score, secs = dt) => {
    const id = `${what} ${point}`, o = out.get(id) ?? { what, point, frame, size: 0, secs: 0, score: 0, frames: [] };
    o.secs += secs;
    o.frames.push(frame);
    o.score += score;
    if (size > o.size) Object.assign(o, { size, frame });
    out.set(id, o);
  };
  const first = Math.ceil(clip.stage.lead / clip.stage.every);
  for (let i = 0; i < n; i++) {
    const r = rows[i], q = rows[i - 1], ground = grounded(r);
    r.feet.forEach((F, f) => {
      if (!F) return;
      if (F.low < -0.015 * Z && ground) say('under', F.k, i, -100 * F.low, ((-100 * F.low) / Z / 4) * (dt / 0.2));
      const B = q?.feet[f];
      if (B && ground && grounded(q) && F.low < K.down && B.low < K.down && flat(r.root, q.root) / dt < 25) { // (faster: he is gone and there again)
        const d = Math.min(flat(F.at, B.at), F.sole && B.sole ? flat(F.sole, B.sole) : 9);
        if (d / dt > 0.2 * Z) say('slide', F.k, i, 0, d / Z / 0.25);
        if (d / dt > 0.2 * Z) { const o = out.get(`slide ${F.k}`); o.sum = (o.sum ?? 0) + 100 * d; o.most = Math.max(o.most ?? 0, d); if (d === o.most) o.frame = i; o.size = o.sum; }
      }
      if (!K.man || !F.ankle) return;
      const stands = F.low < K.down && ground && upright(r, F);
      if (stands && F.off > 40) say('knee', 'knee' + SIDES[f], i, F.off, ((F.off - 30) / 25) * (dt / 0.2));
      if (stands && F.fold > 48) say('ankle', 'ankle' + SIDES[f], i, F.fold, ((F.fold - 40) / 12) * (dt / 0.2));
      if (ground && F.knee[1] < 0.16 && clip.stage.kind === 'move') say('kneel', 'knee' + SIDES[f], i, 100 * (0.3 - F.knee[1]), dt / 0.3);
    });
    if (!K.man) continue;
    const up = r.feet.map((F) => (F ? F.low : 0));
    if (ground && Math.min(...up) > UP && upright(r)) say('float', up[0] < up[1] ? 'soleR' : 'soleL', i, 100 * Math.min(...up), dt / 0.15);
    // the blow lands: is the foot he does not strike with down? (the one that is high up kicks, and so does one that is on the hero)
    if (T.blows.includes(i) && ground) up.forEach((h, f) => { if (h > 0.04 && !(r.feet[f]?.sole && onHero(r.feet[f].sole, r.H) < 0.3) && (h < 0.25 || Math.min(...up) > 0.04)) say('hang', 'sole' + SIDES[f], i, 100 * h, (100 * h) / 8, dt); });
    // he stands still: is his weight over his feet?
    const W = weight(r);
    r.w = W;
    if (q?.w && Math.hypot(W[0] - q.w[0], W[1] - q.w[1]) / dt < 0.5 && flat(r.root, q.root) / dt < 0.3 && ground && upright(r)) {
      // (a hand on the floor carries him too)
      const hands = SIDES.map((s) => r.L('palm' + s)).filter((h) => h && h[1] < 0.12).map((h) => [h[0], h[2]]);
      const on = [...r.feet.filter((F) => F && F.low < 0.03 && F.ankle).flatMap(print), ...hands], o = on.length ? outside(W[0], W[1], on) : 0;
      r.out = o > 0.07 ? (q.out ?? 0) + dt : 0;
      if (r.out > 0.24) say('weight', 'pelvis', i, 100 * o, (o / 0.12) * (dt / 0.35));
    }
    // a limb that is gone and back again, or goes in one picture what those beside it do not (at 60 pictures a second only)
    if (T.every === 1 && i > first && i + 1 < n) for (const k of Object.keys(PER)) {
      const [d, c, b, a] = [rows[i - 2], q, r, rows[i + 1]].map((x) => x?.L(k));
      if (!a || !b || !c || !d) continue;
      const d0 = sub(c, d), d1 = sub(b, c), d2 = sub(a, b), n0 = len(d0), n1 = len(d1), n2 = len(d2);
      const g = [rows[i - 2], q, r, rows[i + 1]].map((x) => x.P[k]), w1 = len(sub(g[2], g[1])), w0 = len(sub(g[1], g[0])), w2 = len(sub(g[3], g[2]));
      if (flat(r.root, q.root) / dt > 25 || flat(rows[i + 1].root, r.root) / dt > 25) continue;
      const zig = n1 > 0.08 && n2 > 0.08 && dot(d1, d2) < -0.3 * n1 * n2, lone = n1 > 0.17 && n1 > 2.5 * Math.max(n0, n2) && w1 > 2.2 * Math.max(w0, w2);
      const into = T.blows.some((x) => Math.abs(x - i) <= 2); // (the end of a whip into a blow)
      if (zig || (lone && !into)) say('jump', k, i, 100 * n1, (100 * n1) / 20, dt);
    }
  }
  const list = [...out.values()];
  // (what counts by the whole of it: a slide by its way, a jump by its worst)
  return { list: list.filter((o) => o.score > 0.12).sort((a, b) => b.score - a.score), rows, dt, blows: T.blows };
}

/** How a man goes on foot in a take: { steps (a minute), bend (degrees his knee is bent over a foot that carries him), long (m a step),
 *  frame } or null. `frame`: where the knee that carries him is bent most. */
export function gait(clip, level) {
  if (kindOf(level) !== 'man' || clip.stage.kind !== 'state') return null;
  const { rows, dt } = read(clip, 'man'), up = [false, false];
  let steps = 0, bend = 0, n = 0, way = 0, time = 0, most = 0, frame = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i], went = flat(r.root, rows[i - 1].root), going = went / dt > 0.5 && went / dt < 12 && grounded(r);
    if (going) { way += went; time += dt; }
    r.feet.forEach((F, f) => {
      if (!F?.ankle) return;
      if (!up[f] && F.low > UP) { up[f] = true; if (going) steps++; } else if (up[f] && F.low < 0.018) up[f] = false;
      if (!going || F.low >= 0.018) return;
      const a = sub(F.hip, F.knee), b = sub(F.ankle, F.knee), k = 180 - deg(Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b) || 1)))));
      bend += k;
      n++;
      if (k > most) [most, frame] = [k, i];
    });
  }
  return time > 0.5 && steps > 2 && n ? { steps: (60 * steps) / time, bend: bend / n, long: way / steps, frame } : null;
}
const CLIPS = new Set(['ring', 'fox', 'grove']); // (their models' own walks and runs are the owner's picks, and kept)
/** What is told of his walk, when it is another one. */
function walked(before, after, level) {
  const a = gait(before, level), b = gait(after, level);
  if (!a || !b) return null;
  const less = a.bend - b.bend > 5, fewer = a.steps > 1.12 * b.steps, glides = a.long > 1.6 && b.long < 0.7 * a.long, m = (x) => `${x.toFixed(x < 1.6 ? 2 : 1)} m`;
  if (!less && !fewer && !glides) return null;
  const n = Math.round, had = [less && `with his knees bent ${n(a.bend)} degrees`, fewer && `in ${n(a.steps)} steps a minute of ${m(a.long)}`].filter(Boolean), has = [less && `his knees are bent ${n(b.bend)} degrees`, (fewer || glides) && `he takes ${n(b.steps)} steps a minute of ${m(b.long)}`].filter(Boolean);
  const point = after.frames[a.frame].boss.points.kneeR ? 'kneeR' : 'pelvis';
  return {
    kind: 'measured', what: 'walk', by: 'recording', score: 9, part: 'Walk', wrong: glides ? `He took one step in ${m(a.long)} and glided in between.` : `He went ${had.join(', ')}${less && fewer ? ': a crouched shuffle' : ''}.`,
    cause: CLIPS.has(level) ? 'The walk of his model ran at a pace of its own, not at the one he goes over the ground.' : 'The walk was made for the hero, his size, his pace and his guard, and every boss used it.',
    corrected: `Now ${has.join(' and ')}. ${CLIPS.has(level) ? 'His own walk is kept, and each step falls where the ground is.' : 'The hips, the ribs, the arms and the head each have their own part in it.'}`,
    look: 'his legs from the side, then his hips against his shoulders', angle: 'bodyRight', joint: point, takes: [], stops: [], playlists: [],
    seen: [{ frame: a.frame, point, text: `PREVIOUS: the knee that carries him is bent the most here.`, cam: 'bodyRight' }],
  };
}

const cm = (x) => (x >= 10 ? `${Math.round(x)} cm` : `${x.toFixed(1)} cm`), secs = (t) => (t >= 0.095 ? `${t.toFixed(1)} s` : `${t.toFixed(2)} s`);
const nameOf = (k) => k.replace(/^(bootLow|sole|hindPad|forePad|knee|ankle|palm|elbow)([RL])$/, (_, p, s) => `${SIDE[s]} ${{ bootLow: 'foot', sole: 'foot', hindPad: 'hind paw', forePad: 'forepaw', knee: 'knee', ankle: 'foot', palm: 'hand', elbow: 'elbow' }[p]}`);
const viewOf = (k) => (/R$/.test(k) ? 'bodyRight' : /L$/.test(k) ? 'bodyLeft' : 'bodyRight');
/** The words for each: what was wrong, why, what is different, where to look. `p`: PREVIOUS's fault, `w`: how much of it NEW has. */
const WORDS = {
  hang: (p, w) => ({
    part: 'Feet as the blow lands', wrong: `The ${nameOf(p.point)} was ${cm(p.size)} off the floor as the blow landed: nothing carried the strike.`,
    cause: 'His step ran on a time of its own and ended after the blow.', corrected: `The foot is ${w > 1.5 ? `${cm(w)} from the floor` : 'on the floor'} when the blow lands.`, look: `the ${nameOf(p.point)} at the contact`,
    stop: `PREVIOUS: the ${nameOf(p.point)} hangs ${cm(p.size)} up as the blow lands.`,
  }),
  float: (p, w) => ({
    part: 'Feet on the floor', wrong: `Both feet were off the floor for ${secs(p.secs)} while he was not leaping.`,
    cause: 'Each foot was lifted by its own key poses, whatever the other one did.', corrected: w > 0.02 ? `That is down to ${secs(w)}: one foot stays until the other has landed.` : 'One foot stays on the floor until the other has landed.', look: 'both soles against the floor',
    stop: `PREVIOUS: the lower of his two feet is ${cm(p.size)} up.`,
  }),
  under: (p, w, kind) => ({
    part: kind === 'wyrm' ? 'Paws and floor' : 'Soles and floor', wrong: `The ${nameOf(p.point)} went ${cm(p.size)} into the floor.`,
    cause: { man: 'The floor was reckoned at the ankle, so the sole and the toes went on below it.', wyrm: 'The floor was reckoned at the bones he is moved by, and the paws of the body that is drawn reach lower.', machine: 'The floor was reckoned at the joint of the leg, and the plates of the foot reach lower.' }[kind],
    corrected: w > 1.2 * (KIND[kind].size ?? 1) ? `The lowest point of it is ${cm(w)} deep at the most.` : `The lowest point of the ${kind === 'wyrm' ? 'paw' : 'sole'} is held on the floor.`, look: `the ${nameOf(p.point)} against the floor`,
    stop: `PREVIOUS: the ${nameOf(p.point)} is ${cm(p.size)} under the floor.`,
  }),
  slide: (p, w) => ({
    part: 'Feet that stand', wrong: `The ${nameOf(p.point)} slid ${cm(p.size)} over the floor while it carried him.`,
    cause: 'The legs followed their key poses while the body went on over the ground.', corrected: w > 3 ? `It slides ${cm(w)}: a foot that is down stays, and the next one steps.` : 'A foot that is down stays where it is, and the next one steps.', look: `the ${nameOf(p.point)} against the ground`,
    stop: `PREVIOUS: the ${nameOf(p.point)} slides here.`,
  }),
  knee: (p, w) => ({
    part: 'Knees and feet', wrong: `The ${nameOf(p.point)} pointed ${Math.round(p.size)} degrees away from its own toes.`,
    cause: 'The knee was pointed with the hips, which turn with the blow, while the foot stood.', corrected: w > 40 ? `It stays within ${Math.round(w)} degrees of them.` : 'The knee bends over its own foot.', look: `the ${nameOf(p.point)} above its foot`,
    stop: `PREVIOUS: the knee is ${Math.round(p.size)} degrees off its toes.`, angle: 'bodyFront',
  }),
  ankle: (p, w) => ({
    part: 'Ankles', wrong: `The shin lay ${Math.round(p.size)} degrees over the ${nameOf(p.point)}, further than an ankle bends.`,
    cause: 'The sole was kept flat however far the knee went forward.', corrected: w > 48 ? `It bends ${Math.round(w)} degrees at the most.` : 'The heel comes up before the ankle is at its limit.', look: `the ${nameOf(p.point)}'s ankle and heel`,
    stop: `PREVIOUS: the ankle is bent ${Math.round(p.size)} degrees.`,
  }),
  kneel: (p) => ({
    part: 'Rear knee', wrong: `The ${nameOf(p.point)} dropped to the floor for ${secs(p.secs)} in a move that does not kneel.`,
    cause: 'The hips sank further than the leg under them could bend.', corrected: 'The hips stay as high as his legs need, and the knee stays over the floor.', look: `the ${nameOf(p.point)}`,
    stop: 'PREVIOUS: the knee is on the floor.',
  }),
  weight: (p, w) => ({
    part: 'Weight and feet', wrong: `He held still for ${secs(p.secs)} with his weight ${cm(p.size)} outside his feet.`,
    cause: 'The hips went with the blow and nothing brought the feet under them.', corrected: w > 7 ? `His weight is ${cm(w)} outside them at the most.` : 'His weight is over the feet that carry him.', look: 'his hips above his feet',
    stop: `PREVIOUS: his weight is ${cm(p.size)} beside the ground he stands on.`,
  }),
  jump: (p) => ({
    part: 'Continuity', wrong: `The ${nameOf(p.point)} jumped ${cm(p.size)} in one picture.`,
    cause: 'Two rules placed it one after the other, and the change from one to the other took no time.', corrected: 'It goes there over several pictures.', look: `the ${nameOf(p.point)}, one picture at a time`,
    stop: `PREVIOUS: the ${nameOf(p.point)} jumps ${cm(p.size)} in this picture.`,
  }),
};
const AMOUNT = { hang: 'size', float: 'secs', kneel: 'secs' }; // (what of a fault says how much of it there is; the rest: `size`)
/** The entries a pair writes by itself, the plainest first: what PREVIOUS has and NEW has not, or less than half as much of. */
export function found(before, after, level, most = 3) {
  const A = faults(before, level), B = faults(after, level), out = [walked(before, after, level)].filter(Boolean);
  for (const p of A.list) {
    if (p.score < 0.5 || out.some((e) => e.what === p.what)) continue;
    const w = B.list.find((x) => x.what === p.what && x.point === p.point), any = B.list.filter((x) => x.what === p.what).reduce((s, x) => s + x.score, 0);
    if (any > 0.5 * p.score) continue;
    const left = w ? w[AMOUNT[p.what] ?? 'size'] : 0, { stop, angle, ...text } = WORDS[p.what](p, left, kindOf(level));
    const cam = angle ?? viewOf(p.point);
    out.push({ kind: 'measured', what: p.what, by: 'recording', score: p.score, ...text, angle: cam, joint: p.point, takes: [], stops: [], playlists: [], seen: [{ frame: p.frame, point: p.point, text: stop, cam }] });
    if (out.length >= most) break;
  }
  return out;
}

const NOTED = { hang: 'cm', float: 's', under: 'cm', slide: 'cm', knee: 'deg', ankle: 'deg', kneel: 's', weight: 'cm', jump: 'cm' };
function main() {
  const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..', '..', '..');
  const opt = options(process.argv.slice(2), { ...PICKING, out: 'text', of: 'text', worst: 'count', json: 'text' }), out = path.resolve(opt.out ?? path.join(REPO, '.moves/lab/review'));
  const cat = catalogue(inventory(REPO, typeof opt.inventory === 'string' ? path.resolve(opt.inventory) : null)), only = opt.of ? new Set(String(opt.of).split(',')) : null;
  const left = [], sum = new Map(), kinds = Object.keys(NOTED).filter((k) => !only || only.has(k));
  let takes = 0;
  for (const t of choose(cat.takes, opt)) {
    if (!receipt(out, t.id, 'previous')?.ok || !receipt(out, t.id, 'new')?.ok) continue;
    takes++;
    const [a, b] = ['previous', 'new'].map((s) => faults(readClip(out, clipId(t.id, 'ascii', s)), t.level).list);
    const S = sum.get(t.level) ?? sum.set(t.level, Object.fromEntries(kinds.map((k) => [k, [0, 0]]))).get(t.level);
    for (const [i, l] of [a, b].entries()) for (const o of l) if (S[o.what] && o.score >= 0.5) S[o.what][i]++;
    for (const o of b) if (kinds.includes(o.what) && o.score >= 0.5) left.push({ t, o, was: a.find((x) => x.what === o.what && x.point === o.point)?.score ?? 0 });
  }
  console.log(`${takes} takes. How many of them show it plainly, PREVIOUS > NEW:`);
  console.log(`${''.padEnd(12)}${kinds.map((k) => k.padStart(11)).join('')}`);
  for (const B of BOSSES) if (sum.has(B.level)) console.log(`${B.level.padEnd(12)}${kinds.map((k) => sum.get(B.level)[k].join('>').padStart(11)).join('')}`);
  const n = Number(opt.worst ?? 12);
  for (const k of kinds) {
    const l = left.filter((x) => x.o.what === k).sort((x, y) => y.o.score - x.o.score).slice(0, n);
    if (l.length) console.log(`\nleft in NEW, ${k}:\n` + l.map(({ t, o, was }) => `  ${t.id.padEnd(30)} ${nameOf(o.point).padEnd(12)} F${String(o.frame).padStart(3, '0')} ${(k === 'float' || k === 'kneel' ? o.secs : o.size).toFixed(k === 'float' || k === 'kneel' ? 2 : 0)} ${NOTED[k]}  (${was.toFixed(1)} > ${o.score.toFixed(1)})`).join('\n'));
  }
  if (opt.json) fs.writeFileSync(path.resolve(opt.json), JSON.stringify(left.map(({ t, o, was }) => ({ id: t.id, level: t.level, ...o, frames: undefined, was }))));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
