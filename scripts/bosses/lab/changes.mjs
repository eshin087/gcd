// What was changed, told by the agent who changed it: <changes>/<level>.json, one entry a correction (the schema with an
// example is in README.md, "The changes files"). This reads them, says what is wrong with one, and turns the moments they
// name into the recorded take's own pictures. And what a recorded pair says by itself: how far apart the two bodies are.
import fs from 'node:fs';
import path from 'node:path';
import { BOSSES, matches } from './takes.mjs';
import { markers } from '../../motion/review.js';

export const PLAYLISTS = {
  highlights: 'Highlights', anatomy: 'Major anatomical corrections', legs: 'Legs, knees and footwork', arms: 'Arms, elbows, wrists and hands', weapon: 'Weapon handling',
  movement: 'Major movement improvements', attacks: 'Attack improvements', transformations: 'Transformations', concerns: 'Remaining concerns',
};
/** How a change is shown: seen in the recorded game; seen on the rendered body only; a proposal that is not in the game. */
export const KINDS = { measured: 'Recorded in the game', rendered: 'Seen on the rendered model', proposal: 'Proposal, not in the game' };
export const VIEWS = ['ascii', 'asciiLeft', 'asciiFront', 'asciiRight', 'close', 'bodyFront', 'bodyRight', 'bodyBack', 'bodyLeft'];
const WORDS = ['part', 'wrong', 'cause', 'corrected', 'look'];

// What a joint is called by somebody who writes about a body, and the viewer's own word for it.
const SAID = {
  foot: 'ankle', feet: 'ankle', hock: 'ankle', heel: 'sole', toe: 'sole', toes: 'sole', boot: 'bootLow', leg: 'knee', shin: 'knee', 'hind leg': 'knee', thigh: 'hip',
  hand: 'palm', fist: 'palm', finger: 'palm', fingers: 'palm', thumb: 'palm', glove: 'palm', forearm: 'wrist', arm: 'elbow', foreleg: 'elbow', 'front leg': 'elbow',
  'upper arm': 'shoulder', collarbone: 'shoulder', forepaw: 'forePad', 'front paw': 'forePad', 'hind paw': 'hindPad', 'back paw': 'hindPad',
  hips: 'pelvis', waist: 'pelvis', body: 'pelvis', back: 'spine', torso: 'chest', ribs: 'chest', face: 'head', skull: 'head', jaw: 'mouth', jaws: 'mouth',
  blade: 'tip', sword: 'tip', 'sword tip': 'tip', 'blade tip': 'tip', weapon: 'tip', point: 'tip', staff: 'tip', hilt: 'grip', handle: 'grip', scabbard: 'sheath',
};
/** A joint's key in the viewer, from the key itself or from its name: `kneeR`, "rightKnee", "Right knee", "his left foot". null: no
 *  such joint, or one there are two of with no side given. */
export function jointOf(name) {
  if (typeof name !== 'string') return null;
  const has = (k) => Object.hasOwn(markers, k);
  if (has(name)) return name;
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z]+/g) ?? [], side = words.some((w) => w === 'left' || w === 'l') ? 'L' : words.some((w) => w === 'right' || w === 'r') ? 'R' : '';
  const part = words.filter((w) => !['left', 'right', 'l', 'r', 'the', 'his', 'its', 'of', 'joint'].includes(w)), key = SAID[part.join(' ')] ?? part.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('');
  if (has(key + side) || has(key)) return has(key + side) ? key + side : key;
  return Object.keys(markers).find((k) => markers[k].toLowerCase() === name.trim().toLowerCase()) ?? null;
}

/** What is wrong with one entry: a list of sentences, empty when nothing is. `takes`: that boss's. */
export function check(e, takes) {
  const bad = [], say = (x) => bad.push(x);
  if (!Array.isArray(e.takes) || !e.takes.length) return ['no takes'];
  const lost = takes ? e.takes.filter((p) => !takes.some((t) => named(t, p))) : [];
  if (lost.length) say(`no take answers to ${lost.map((p) => `"${p}"`).join(', ')}`);
  for (const k of WORDS) if (typeof e[k] !== 'string' || !e[k].trim()) say(`no "${k}"`);
  if (e.angle && !VIEWS.includes(e.angle)) say(`no camera "${e.angle}"`);
  if (e.joint && !jointOf(e.joint)) say(`no joint "${e.joint}"`);
  if (e.kind && !KINDS[e.kind]) say(`kind is ${Object.keys(KINDS).join(' | ')}`);
  for (const p of e.playlists ?? []) if (!PLAYLISTS[p]) say(`no playlist "${p}"`);
  for (const [i, s] of (e.stops ?? []).entries()) {
    const at = ['frame', 'time', 'beat'].filter((k) => s[k] !== undefined);
    if (at.length !== 1 || !Number.isFinite(s[at[0]])) say(`stop ${i + 1}: one of frame, time or beat, a number`);
    if (typeof s.text !== 'string' || !s.text.trim()) say(`stop ${i + 1}: no text`);
    if (s.angle && !VIEWS.includes(s.angle)) say(`stop ${i + 1}: no camera "${s.angle}"`);
    if (s.joint && !jointOf(s.joint)) say(`stop ${i + 1}: no joint "${s.joint}"`);
    const none = s.takes === undefined ? [] : !Array.isArray(s.takes) ? ['a list'] : takes ? s.takes.filter((p) => !takes.some((t) => named(t, p))) : [];
    if (none.length) say(`stop ${i + 1}: no take answers to ${none.map((p) => `"${p}"`).join(', ')}`);
  }
  return bad;
}
/** Does a take answer to the name an entry gives it? A pattern (takes.mjs), and it may say what kind of take it means as the film tool
 *  does: `state-stand`, `react-ward`, `seq-execute`; `state-phase2` is the change into his second phase, whatever the game calls that. */
function named(t, p) {
  const [, kind, name] = /^(move|state|react|seq)[-:](.+)$/.exec(p) ?? [null, null, p];
  const into = kind && /^phase([23])$/.exec(name);
  if (into && t.category === 'phase') return t.phase === into[1] - 1;
  if (kind && (kind === 'move') !== (t.kind === 'move')) return false;
  return matches(t, [kind && name === 'executed' ? 'execute' : name]);
}
/** Is a stop for this take? One that names none is for every take of its entry. */
export const stopFor = (s, t) => !s.takes || !t || s.takes.some((p) => named(t, p));
export const takesOf = (e, takes) => takes.filter((t) => t.level === e.level && e.takes.some((p) => named(t, p)));

const speaks = (dir) => BOSSES.filter((b) => fs.existsSync(path.join(dir, b.level + '.json'))).length;
/** The folders `--changes` names: several with a comma between them, a `*` in a name for whatever is there (each agent has his files in
 *  a checkout of his own). What a `*` finds comes in this order: who speaks of one boss before who speaks of many (his own agent knows
 *  him best), then by name. One that is not there is a slip of the hand, and said. Without the option: `root`'s, there or not. */
export function foldersOf(said, root) {
  if (typeof said !== 'string') return [path.join(root, '.moves/overhaul/changes')];
  const found = [];
  for (const p of said.split(',').map((x) => x.trim()).filter(Boolean)) {
    const full = path.resolve(p), top = path.parse(full).root;
    let at = [top];
    for (const part of path.relative(top, full).split(path.sep)) {
      const like = part.includes('*') && RegExp('^' + part.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
      at = at.flatMap((d) => (like ? fs.readdirSync(d).filter((n) => like.test(n)).map((n) => path.join(d, n)) : [path.join(d, part)])).filter((d) => fs.statSync(d, { throwIfNoEntry: false })?.isDirectory());
    }
    if (!at.length) throw Error(`no changes folder ${p}`);
    found.push(...at.map((d) => [d, speaks(d)]).sort((a, b) => a[1] - b[1]).map(([d]) => d));
  }
  return [...new Set(found)];
}

/** The folder all of these lie in. */
const above = (dirs) => dirs.map((d) => path.resolve(d).split(path.sep)).reduce((a, b) => a.filter((_, i) => a.slice(0, i + 1).every((x, n) => x === b[n]))).join(path.sep) + path.sep;
/** Every entry of the changes folders, with `.bad` (sentences) and `.of` (take id → its entries). A boss's own come in the folders'
 *  order, one said twice once. A file that is not there yet is a boss with nothing told. */
export function readChanges(dirs, takes) {
  const list = [], bad = [], folders = [dirs ?? []].flat();
  // (which of them a word is about: the path from where they part)
  const top = folders.length > 1 ? above(folders) : null;
  for (const B of BOSSES) {
    const mine = takes?.filter((t) => t.level === B.level), told = new Set();
    for (const dir of folders) {
      const file = path.join(dir, B.level + '.json'), name = top ? path.relative(top, file) : B.level + '.json';
      if (!fs.existsSync(file)) continue;
      let rows;
      try {
        const j = JSON.parse(fs.readFileSync(file, 'utf8'));
        rows = Array.isArray(j) ? j : j.changes;
        if (!Array.isArray(rows)) throw Error('no "changes" list');
      } catch (e) {
        bad.push(`${name}: ${e.message}`);
        continue;
      }
      rows.forEach((r, i) => {
        const said = JSON.stringify(r);
        if (told.has(said)) return;
        const e = { kind: 'measured', stops: [], playlists: [], ...r, level: B.level, order: told.size };
        told.add(said);
        for (const x of check(e, mine)) bad.push(`${name}, entry ${i + 1} (${e.part ?? 'no name'}): ${x}`);
        // (from here on the viewer's own words)
        const key = (o) => (o?.joint ? { ...o, joint: jointOf(o.joint) ?? undefined } : o);
        Object.assign(e, key(e), { stops: Array.isArray(e.stops) ? e.stops.map(key) : [] });
        if (Array.isArray(e.takes)) list.push(e);
      });
    }
  }
  list.bad = bad;
  list.of = new Map();
  if (takes) for (const e of list) for (const t of takesOf(e, takes)) list.of.set(t.id, [...(list.of.get(t.id) ?? []), e]);
  return list;
}

const ATTACKS = ['basic', 'heavy', 'combo', 'special', 'spell', 'ultimate'];
const has = (e, re) => re.test(e.part ?? '') || [e.joint, ...(e.stops ?? []).map((s) => s.joint)].some((k) => k && re.test(k));
/** Does an entry belong in a list? The ones it names; an entry that names none goes by its body part and its take. */
export function belongs(e, t, name) {
  if (e.playlists?.length) return e.playlists.includes(name);
  if (name === 'concerns') return e.kind === 'proposal';
  if (name === 'legs') return has(e, /knee|ankle|sole|foot|feet|boot|hip[LR]|leg|step|wheel|pad/i);
  if (name === 'arms') return has(e, /shoulder|elbow|wrist|palm|hand|finger|arm|cuff/i);
  if (name === 'weapon') return has(e, /blade|sword|weapon|scabbard|sheath|grip|^tip$/i);
  if (name === 'movement') return ['idle', 'model', 'locomotion', 'turning'].includes(t.category);
  if (name === 'attacks') return ATTACKS.includes(t.category);
  if (name === 'transformations') return ['transform', 'phase'].includes(t.category);
  return false;
}
/** The take that stands for an entry in a list: of those it names first, the earliest phase there is. */
export function leadOf(e, its) {
  for (const p of e.takes) {
    const t = its.filter((x) => named(x, p)).sort((a, b) => a.phase - b.phase)[0];
    if (t) return t;
  }
  return null;
}
/** What a list is made from: [{ t, e, level }], one take for each entry that belongs in it. `takes`: the ones there are. */
export function listed(changes, takes, name) {
  const rows = [];
  for (const e of changes) {
    const t = leadOf(e, takes.filter((x) => changes.of.get(x.id)?.includes(e)));
    if (t && belongs(e, t, name) && !rows.some((r) => r.t === t)) rows.push({ t, e, level: t.level });
  }
  return rows;
}
/** A short list of them: about ten, a boss at a time in turn, and every boss who has one shows at least that. Of his own the first
 *  whose move or state the list shows least so far: they all go down on a knee when their balance breaks, and one of them will do. */
export const MANY = 10;
export function share(rows, most = MANY) {
  const by = new Map(), out = [];
  for (const r of rows) by.set(r.level, [...(by.get(r.level) ?? []), r]);
  const n = Math.max(most, by.size), seen = (r) => out.filter((o) => o.t?.name === r.t?.name).length;
  const next = (l) => l.splice(l.indexOf(l.reduce((a, b) => (seen(b) < seen(a) ? b : a))), 1)[0];
  while (out.length < n && [...by.values()].some((l) => l.length)) for (const l of by.values()) if (l.length && out.length < n) out.push(next(l));
  const at = BOSSES.map((b) => b.level);
  return out.sort((a, b) => at.indexOf(a.level) - at.indexOf(b.level));
}

/** The picture the film tool counts from: the first of what is played. (A deathblow comes a second after his balance breaks: film.js
 *  `executed` begins with the blow, which costs him health, and so does the one who writes about it.) */
function startOf({ stage: { kind, name, every, lead }, frames }) {
  const first = Math.ceil(lead / every), hp = frames[first]?.combat.boss[0];
  const blow = kind === 'seq' && name === 'execute' ? frames.findIndex((f, i) => i >= first && (f.combat.boss[2] === 'react' || f.combat.boss[0] < hp)) : -1;
  return blow < 0 ? first : blow;
}
/** The seconds the film tool prints beside each picture (film.js `take`): a duelist's move has a clock of its own, which stands still in a
 *  hit-stop and is read off the pictures; everything else, and what comes after the move, is counted from the first step. `on`: his
 *  clock goes on where it ended instead, for what is told from a blow. */
function clockOf(clip, on = false) {
  const { stage: { kind, every }, frames } = clip, from = startOf(clip), out = [];
  let own = kind === 'move', ended = 0;
  frames.forEach((f, i) => {
    const t = ((i - from) * every) / 60, c = f.combat.boss[4], was = out[i - 1];
    if (i < from) return out.push(t);
    // (gone, or that of the move after it)
    if (own && (c == null || (i > from && c < was - 1e-9))) [own, ended] = [false, on && i > from ? was - ((i - 1 - from) * every) / 60 : 0];
    out.push(own ? c : t + ended);
  });
  return out;
}
/** His blows, each with the second of its contact: those of the move as the stage knows them (a duelist's), else as they were heard. The
 *  dragon's and the machine's moves have no list: each blow of theirs flashes under the move's own name a third of a second before it
 *  lands, and lands under that name if it meets the hero. (What else falls on the hero in a take has a name of its own.) */
const FLASH = 1 / 3, LAST = 99;
export function blowsOf(clip) {
  const { stage: { kind, name, every, beats }, frames } = clip;
  // (one his clock never came to is none: a stance nobody cut into ends before its answer)
  if (beats) {
    const end = frames.reduce((m, f) => Math.max(m, f.combat?.boss?.[4] ?? 0), 0);
    return beats.filter((b) => !b.feint && b.impact <= end + 1 / 30);
  }
  if (kind !== 'move') return [];
  const from = startOf(clip), word = name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), out = [];
  const his = frames.flatMap((f, i) => (i < from ? [] : (f.events ?? []).filter((e) => e.label?.endsWith(' · ' + word)).map((e) => ({ type: e.type, t: ((i - from) * every) / 60 }))));
  for (const f of his.filter((e) => e.type === 'flash')) {
    const met = his.find((e) => e.type !== 'flash' && e.type !== 'tell' && e.t > f.t && e.t < f.t + 0.6), impact = met?.t ?? f.t + FLASH;
    if (!out.some((b) => Math.abs(b.impact - impact) < 0.05)) out.push({ impact });
  }
  return out;
}
/**
 * A stop's picture in a recorded take. `frame`: a step of the film's own count (scripts/bosses/film.mjs prints it as f28: 60 a
 * second, 0 the first of the move); `time`: the seconds it prints beside that; `beat`: the blow, 1 the first, at its contact, `after`
 * seconds later (99: the last; one the take does not have is no stop of it). A take's other phases run faster: `beat` is right in all
 * of them.
 */
export function pictureOf(stop, clip) {
  const { every } = clip.stage, n = clip.frames.length, from = startOf(clip);
  if (stop.frame !== undefined) return Math.max(0, Math.min(n - 1, from + Math.round(stop.frame / every)));
  let t = stop.time, may = (c, i) => i >= from;
  const at = clockOf(clip, stop.beat !== undefined);
  if (stop.beat !== undefined) {
    const real = blowsOf(clip);
    if (!real.length || (stop.beat > real.length && stop.beat !== LAST)) return null;
    const { impact } = real[Math.min(real.length, Math.max(1, stop.beat)) - 1], after = stop.after ?? 0;
    // (a blade that comes round in a frame or two: the picture nearest to its contact may still be the one before it)
    may = (c, i) => i >= from && (after < 0 ? c < impact - 1e-6 : c > impact - 1e-6);
    t = impact + after;
  }
  const near = (ok) => at.reduce((best, c, i) => (ok(c, i) && (best < 0 || Math.abs(c - t) < Math.abs(at[best] - t) - 1e-9) ? i : best), -1);
  const i = near(may);
  return i < 0 ? near((c, k) => k >= from) : i;
}

const BODY = ['pelvis', 'spine', 'chest', 'neck', 'head', 'mouth', 'tail', ...['L', 'R'].flatMap((s) => ['shoulder', 'elbow', 'wrist', 'palm', 'hip', 'knee', 'ankle', 'sole', 'bootLow', 'forePad', 'hindPad', 'wheelFront', 'wheelMid', 'wheelRear', 'muzzle'].map((k) => k + s))];
const HELD = ['grip', 'tip', 'sheath'];
/** Where the two bodies of a pair are furthest apart: { cm, joint, frame }, of one joint (`only`) or of all. What he holds counts while his
 *  body is the same in both: a long blade's tip makes much of the hand's least turn. */
export function apart(before, after, only = null) {
  const most = (keys) => {
    const best = { cm: 0, joint: only ?? 'pelvis', frame: 0 };
    before.frames.forEach((row, i) => {
      const a = row.boss.points, b = after.frames[i].boss.points;
      for (const k of keys) {
        if (!a[k] || !b[k]) continue;
        const cm = 100 * Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1], a[k][2] - b[k][2]);
        if (cm > best.cm) Object.assign(best, { cm, joint: k, frame: i });
      }
    });
    best.cm = Math.round(best.cm * 10) / 10;
    return best;
  };
  const m = most(only ? [only] : BODY);
  return only || m.cm ? m : most(HELD);
}
/** The pictures his blows land in, at most `most` of them. */
export function blows(clip, most = 3) {
  const real = blowsOf(clip).length;
  return Array.from({ length: Math.min(real, most) }, (_, i) => pictureOf({ beat: i + 1 }, clip)).filter((i) => i != null);
}
