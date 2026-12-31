// Puts what record.mjs recorded together as one Motion Lab review (scripts/bosses/lab/README.md): library.json beside the
// clips, which scripts/motion/serve.mjs serves in the shared viewer. A card per boss with everything of his, and short lists
// that lead to what matters. The words of a correction come from the changes files; a take nobody wrote about says so, with
// what its two recordings measure. library.json is written last and in one piece, so a review that is open stays whole.
// coverage.json (not served) says what of the game is in the review, what is not, and why.
//
//   node scripts/bosses/lab/collect.mjs --out=.moves/lab/review --play=5200
//   node scripts/motion/serve.mjs .moves/lab/review --port=5364 --lan
// Options: --out=<folder of the clips> · --changes=<folder,...> (default .moves/overhaul/changes) · --inventory=<file>
//   --play=<port the NEW build is served on> · --play-previous=<port of a build of PREVIOUS> (default: the same server, its switch off)
//   --only= --takes= --phase= (takes.mjs; default: everything recorded) · --title= --round=
//   --scope= (the key the owner's picks and notes are saved under: keep it for a whole round, or they are left behind)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readClip } from '../../motion/capture.mjs';
import { cameras } from '../../motion/record.js';
import { markers } from '../../motion/review.js';
import { playlists, reviewRoute } from '../../motion/library.js';
import { BOSSES, CATEGORIES, PICKING, catalogue, choose, inventory, options, run, slip, unknown } from './takes.mjs';
import { ANGLES, clipId, receipt } from './record.mjs';
import { KINDS, MANY, PLAYLISTS, apart, foldersOf, leadOf, listed, pictureOf, readChanges, share, stopFor } from './changes.mjs';
import { RULES, found } from './measured.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..', '..', '..');
export const LABELS = ['PREVIOUS', 'NEW'];
/** The words of the review's decisions (the viewer keeps its own four; these are what they are called here). */
export const PICKS = { keep: 'Accept New', change: 'More Edits', stock: 'Keep Previous', revisit: 'Revisit' };

export const F = (i) => 'F' + String(i).padStart(3, '0');
/** A marker's name in a sentence: a point under a boot is the foot to whoever reads it. */
const joint = (k) => (/^(sole|bootLow)[LR]$/.test(k) ? `${k.endsWith('L') ? 'left' : 'right'} foot` : (markers[k] ?? k).toLowerCase());
const NEAR = { neck: 'head', mouth: 'head', tail: 'pelvis', tip: 'palmR', grip: 'palmR', bootL: 'soleL', bootR: 'soleR' };
const cm = (n) => `${n >= 10 ? Math.round(n) : n.toFixed(1)} cm`;
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const line = (s) => {
  const x = String(s).trim();
  return /[.!?]$/.test(x) ? x : x + '.';
};

/** An entry's stops as the viewer's: { frame, point, text, cam }. One without any gets the moment its joint moved the most. */
export function stopsOf(e, clip, before, take) {
  if (e.seen) return e.seen; // (what the recordings say themselves: measured.mjs)
  const list = [];
  for (const s of e.stops ?? []) {
    if (!stopFor(s, take)) continue;
    const frame = pictureOf(s, clip);
    if (frame == null) continue;
    const cam = s.angle ?? e.angle, point = s.joint ?? e.joint ?? 'pelvis';
    if (list.some((o) => o.frame === frame && o.point === point && o.cam === cam)) continue; // (the first blow and the last are one in a move that strikes once)
    list.push({ frame, point, text: s.text.trim(), ...(cam ? { cam } : null) });
  }
  if (!list.length && before) {
    const m = apart(before, clip, e.joint ?? null);
    list.push({ frame: m.frame, point: m.joint, text: m.cm ? `The two versions are furthest apart here: ${joint(m.joint)}, ${cm(m.cm)}.` : line(e.look), ...(e.angle ? { cam: e.angle } : null) });
  }
  return list;
}

/** The What Changed text: a paragraph a correction, numbered when there are several, a line a fact. */
export function storyOf(entries, stops) {
  return entries.map((e, i) => {
    const f = [...new Set(stops[i].map((s) => s.frame))].sort((a, b) => a - b), span = f.length ? (f.length > 1 ? `${F(f[0])} to ${F(f.at(-1))}` : F(f[0])) : '';
    const cam = e.angle ?? stops[i].find((s) => s.cam)?.cam;
    return [
      `${entries.length > 1 ? `${i + 1} of ${entries.length} · ` : ''}${line(e.part)}`, `Was wrong: ${line(e.wrong)}`, `Cause: ${line(e.cause)}`, `Corrected: ${line(e.corrected)}`, `Look at: ${line(e.look)}`,
      cam || span ? `Best seen: ${line([cam && cameras[cam], span].filter(Boolean).join(', '))}` : '',
      e.kind === 'measured' ? '' : `${line(KINDS[e.kind])}`,
    ].filter(Boolean).join('\n');
  }).join('\n\n');
}
/** What a take says that no entry speaks of. */
export function untold(r) {
  const m = r.apart;
  if (!m || m.cm < 0.05) return 'Nothing was changed here. Both versions draw the same body in every picture.';
  return `Nothing was changed for this movement alone. What differs comes from the rules all of his movements share.\nLargest difference measured: ${joint(m.joint)}, ${cm(m.cm)}, ${F(m.frame)}.`;
}
const PAIR = 'Both versions play the same fight, step for step. Orange is PREVIOUS, cyan is NEW.';
/** What a take of a move that draws some of its blows by chance says of that (stage.js plays the ones it is asked for). */
const chance = (t) => (!t.draws ? '' : t.draws > 1 ? ` Some of its blows are drawn by chance in the game: this is ${t.draw + 1} of ${t.draws}.` : ' In the game he leaves one of these blows out now and then.');

/**
 * The review: { library, coverage, notes }. `have(take)`: its receipts { previous, new } or null; `clip(take, side)`: its game
 * picture's table; `changes`: readChanges(); o: { title, round, scope, play: { before, after }, from: { previous, new } }.
 */
export function review(cat, picked, changes, have, clip, o) {
  const notes = [...changes.bad], entries = [], coverage = [], lists = new Map(), own = new Map();
  const order = Object.keys(CATEGORIES), names = new Map(), id = new Map();
  for (const t of cat.takes) names.set(t.level + t.name, (names.get(t.level + t.name) ?? 0) + 1);
  const cards = [];
  for (const B of BOSSES) {
    const all = cat.takes.filter((t) => t.level === B.level);
    if (!all.length) continue;
    const row = { boss: B.name, level: B.level, takes: all.length, recorded: 0, corrected: 0, failed: [], notRecorded: [], notStaged: cat.missing.filter((m) => m.level === B.level).map(({ name, title, why }) => ({ name, title, why })) };
    const phases = Math.max(...all.map((t) => t.phase)), mine = [];
    for (const t of all.filter((x) => picked.has(x)).sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))) {
      const r = have(t);
      if (!r.new?.ok || !r.previous?.ok) {
        const why = r.previous?.error ?? r.new?.error ?? (r.new?.pair ? 'the two versions are not the same fight: ' + r.new.pair : null);
        if (why) row.failed.push({ id: t.id, why });
        else row.notRecorded.push(t.id);
        continue;
      }
      if (r.new.previous !== r.previous.digest) {
        row.failed.push({ id: t.id, why: 'PREVIOUS was recorded again after NEW: run record.mjs once more' });
        continue;
      }
      row.recorded++;
      // (what nobody wrote about says what the two recordings measure)
      const wrote = changes.of.get(t.id) ?? [], told = wrote.length ? wrote : (o.found?.(t) ?? []), tables = told.length ? [clip(t, 'previous'), clip(t, 'new')] : null;
      // (a joint this boss's table does not have, a man's neck, would be a marker that never shows)
      const his = (k) => k === 'contact' || tables[1].frames.some((f) => f.boss.points[k]), real = (k) => {
        if (!k || his(k)) return k;
        const by = his(NEAR[k]) ? NEAR[k] : 'pelvis', word = `${B.name} has no ${joint(k)} to mark: ${joint(by)} stands in`;
        if (!notes.includes(word)) notes.push(word);
        return by;
      };
      const each = told.map((e) => stopsOf(e, tables[1], tables[0], t).map((s) => ({ ...s, point: real(s.point) })));
      let stops = each.flat();
      if (!stops.length) {
        const m = r.new.apart;
        stops = (r.new.blows ?? []).map((frame, i, l) => ({ frame, point: 'contact', text: l.length > 1 ? `Blow ${i + 1} lands.` : 'The blow lands.' }));
        if (m?.cm >= 0.05) stops.push({ frame: m.frame, point: m.joint, text: `The two versions are furthest apart here: ${joint(m.joint)}, ${cm(m.cm)}.` });
      }
      stops = stops.filter((s, i) => stops.findIndex((x) => x.frame === s.frame && x.point === s.point && x.text === s.text) === i).sort((a, b) => a.frame - b.frame);
      const word = B.phase ?? 'Phase', lead = told[0], kind = told.length ? told.map((e) => e.kind).sort((a, b) => Object.keys(KINDS).indexOf(b) - Object.keys(KINDS).indexOf(a))[0] : 'measured';
      // (a cut to his head, his leg, his side or his back is yours to give: he stands there and the hero is in your hands)
      const yours = t.fresh && /^hit/.test(t.name);
      const scene = (v) => new URLSearchParams({ bossPractice: 1, level: t.level, phase: t.phase, ...(yours ? { do: 'state:stand', hero: 'me' } : { do: t.do, loop: 1 }), anatomy: v, ...(t.arena ? null : { stage: 'lab' }) }).toString();
      const entry = {
        // (his name in the title: a list, a note and an exported pick have to say whose it is)
        name: t.id, title: `${B.name} · ${t.title}${phases > 1 && (t.kind === 'move' || names.get(t.level + t.name) > 1) ? ` · ${word} ${t.phase}` : ''}`, boss: B.name, actor: 'boss', phase: B.id, group: CATEGORIES[t.category],
        angles: Object.fromEntries(ANGLES.map((a) => [a, [clipId(t.id, a, 'previous'), clipId(t.id, a, 'new')]])), angle: lead?.angle ?? 'close',
        point: real(lead?.joint) ?? stops.find((s) => s.point !== 'contact')?.point ?? 'pelvis', review: stops, poster: stops[0]?.frame ?? 0,
        changes: told.length ? storyOf(told, each) : untold(r.new), hint: `${line(KINDS[kind])} ${PAIR}${chance(t)}`,
        // (a scene the game's practice may not have yet has no link)
        ...(t.fresh && !yours ? null : { play: { previous: scene('0'), new: scene('a') } }),
      };
      const x = { t, entry, told, level: t.level, real };
      entries.push(entry);
      mine.push(x);
      id.set(t.id, x);
      if (wrote.length) row.corrected++;
      else if (told.length) row.measured = (row.measured ?? 0) + 1;
    }
    coverage.push(row);
    if (!mine.length) continue;
    // (a card opens on his first correction, else on the first thing he does)
    const first = mine.filter((m) => m.told.length).sort((a, b) => a.told[0].order - b.told[0].order || a.t.phase - b.t.phase);
    own.set(B, mine);
    cards.push({ id: B.id, title: `${B.name}, ${B.title}`, short: B.name, start: (first[0] ?? mine[0]).entry.name, kind: 'Everything he does', summary: `Every recorded movement, ${row.corrected ? `${row.corrected} of them corrected` : 'nothing corrected yet'}.` });
  }
  if (!entries.length) throw slip('none of these takes is recorded in both versions: nothing to show');

  // one take an entry in a list: the others are a step away in the boss's own card
  const shown = [...id.values()].map((x) => x.t);
  for (const name in PLAYLISTS) lists.set(name, listed(changes, shown, name).map((r) => ({ ...r, x: id.get(r.t.id) })));
  const firstOf = (x) => !x.t.draw && x.t.phase === Math.min(...[...id.values()].filter((y) => y.level === x.level && y.t.name === x.t.name).map((y) => y.t.phase));
  const problems = [...id.values()].filter((x) => x.t.problem && firstOf(x));
  if (!lists.get('highlights').length) {
    notes.push('no entry is in Highlights yet: the earlier problem areas stand in');
    lists.set('highlights', problems.map((x) => ({ x, e: x.told[0], level: x.level })));
  }
  // (the changes of shape and of phase have a list whether or not one was corrected)
  const bare = !lists.get('transformations').length;
  if (bare) lists.set('transformations', [...id.values()].filter((x) => ['transform', 'phase'].includes(x.t.category) && firstOf(x)).map((x) => ({ x, level: x.level })));
  const item = ({ x, e }) => ({ name: x.entry.name, featured: `${x.entry.boss} · ${x.t.title}`, ...(e?.angle ? { angle: e.angle } : null), ...(e?.joint ? { point: x.real(e.joint) } : null) });
  const route = (rid, title, rows, summary, short = title) => ({ id: rid, title, short, summary, kind: 'Short list', items: rows.map(item) });
  const routes = [];
  for (const [name, title] of Object.entries(PLAYLISTS)) {
    const all = lists.get(name), rows = share(all);
    if (!rows.length) { notes.push(`${title}: nothing to show yet, left out`); continue; }
    if (rows.length < all.length) notes.push(`${title}: ${rows.length} of ${all.length}, the rest are in the bosses' own lists`);
    const who = [...new Set(rows.map((r) => r.x.entry.boss))].join(', ');
    routes.push(route('list-' + name, title, rows, `${many(rows.length, 'take')}: ${who}.${name === 'transformations' && bare ? ' Nothing in them was corrected.' : ''}`));
  }
  if (problems.length) routes.push(route('list-problems', 'Earlier problem areas', share(problems.map((x) => ({ x, e: x.told[0], level: x.level })), 16), 'The movements you had already pointed at before this round.'));
  const KNOWN = ['stand', 'approach', 'circle', 'behind', 'break', 'death', 'intro', 'execute'];
  for (const [B, his] of own) {
    // (a take for every entry that is not in one of the takes before it)
    let rows = [];
    for (const e of changes) {
      const its = his.filter((x) => x.told.includes(e));
      if (its.length && !its.some((x) => rows.some((r) => r.x === x))) rows.push({ x: id.get(leadOf(e, its.map((x) => x.t)).id), e });
    }
    const told = !!rows.length;
    // (nothing told of him yet: how he stands, walks, turns, strikes and dies)
    if (!told) rows = his.filter((x) => (x.t.problem || KNOWN.includes(x.t.name) || x.t.category === 'transform') && firstOf(x)).slice(0, MANY).map((x) => ({ x }));
    if (!rows.length) rows = his.slice(0, MANY).map((x) => ({ x }));
    for (let i = 0, n = 1; i < rows.length; i += MANY, n++) {
      const part = rows.slice(i, i + MANY);
      routes.push(route(`boss-${B.id}${n > 1 ? '-' + n : ''}`, `${B.name}: ${told ? 'what was corrected' : 'a first look'}${rows.length > MANY ? `, part ${n}` : ''}`, part, told ? `${many(part.length, 'corrected movement')}.` : `${many(part.length, 'movement')} to know him by.`, B.name));
    }
  }
  for (const r of routes) r.start = r.items[0].name;
  const library = {
    title: o.title ?? 'The bosses, PREVIOUS and NEW', round: o.round ?? 'Boss overhaul', scope: o.scope ?? 'gcd-boss-overhaul-1',
    intro: 'Every movement of every boss in two versions of the same fight. Start with the Highlights, or pick a boss.',
    source: [o.from?.previous && `PREVIOUS ${o.from.previous}`, o.from?.new && `NEW ${o.from.new}`].filter(Boolean).join(' · ') || 'Local review',
    player: 'gcd', labels: LABELS, picks: PICKS, routesFirst: true, first: routes[0].id === 'list-highlights' ? routes[0].items.map((i) => i.name) : [],
    phases: cards, routes, takes: entries,
    ...(o.play ? { play: {
      before: o.play.before, after: o.play.after, opponents: BOSSES.filter((b) => entries.some((e) => e.phase === b.id)).map((b) => [b.level, b.name]),
      variants: [{ title: 'NEW, in his arena', flags: { anatomy: 'a' } }, { title: 'NEW, in the training room', flags: { anatomy: 'a', stage: 'lab' } }], practice: { bossPractice: 1, level: BOSSES.find((b) => entries.some((e) => e.phase === b.id)).level, anatomy: 'a', stage: 'lab' },
    } } : null),
  };
  reviewRoute(library);
  playlists(library);
  return { library, coverage, notes };
}

export function write(dir, name, data) {
  const f = path.join(dir, name);
  fs.writeFileSync(f + '.part', JSON.stringify(data) + '\n');
  fs.renameSync(f + '.part', f);
}

const KNOWN = { ...PICKING, out: 'text', changes: 'text', title: 'text', round: 'text', scope: 'text', play: 'link', 'play-previous': 'link', found: 'off' };
function main() {
  const opt = options(process.argv.slice(2), KNOWN), t0 = Date.now();
  const out = path.resolve(opt.out ?? path.join(REPO, '.moves/lab/review'));
  if (!fs.existsSync(path.join(out, '.record'))) throw slip(`nothing recorded in ${out}`);
  const cat = catalogue(inventory(REPO, opt.inventory && path.resolve(opt.inventory)));
  const changes = readChanges(foldersOf(opt.changes, REPO), cat.takes);
  const picked = new Set(choose(cat.takes, opt)), rows = new Map(), from = { previous: {}, new: {} }, lost = unknown(cat.takes, opt);
  if (lost.length) console.log(`no take answers to ${lost.join(', ')}`);
  let bytes = 0;
  // (which commits the takes are from: after a fix to one boss his are from a later one)
  for (const t of picked) {
    const r = { previous: receipt(out, t.id, 'previous'), new: receipt(out, t.id, 'new') };
    rows.set(t, r);
    for (const s in from) if (r[s]?.ok) {
      const c = r[s].revision?.slice(0, 8) ?? 'no commit';
      from[s][c] = (from[s][c] ?? 0) + 1;
      bytes += r[s].bytes;
    }
  }
  const have = (t) => rows.get(t), word = (s) => {
    const list = Object.entries(from[s]).sort((a, b) => b[1] - a[1]).map(([c]) => c);
    return list.length > 1 ? `${list[0]} and ${many(list.length - 1, 'other commit')}` : list[0];
  };
  const port = opt.play === undefined ? 5200 : Number(opt.play);
  const table = (t, side) => readClip(out, clipId(t.id, 'ascii', side));
  // (reading two tables is a twentieth of a second, and there are fourteen hundred pairs: what was found is kept with them)
  const kept = path.join(out, '.record', 'found.json'), had = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : {}, now = {};
  const own = (t) => {
    const key = [RULES, rows.get(t).previous.digest, rows.get(t).new.digest].join(' ');
    return (now[t.id] = had[t.id]?.key === key ? had[t.id] : { key, entries: found(table(t, 'previous'), table(t, 'new'), t.level) }).entries;
  };
  const o = { title: opt.title, round: opt.round, scope: opt.scope, from: { previous: word('previous'), new: word('new') }, play: port ? { after: port, before: Number(opt['play-previous'] ?? port) } : null, found: opt.found === '0' ? null : own };
  const { library, coverage, notes } = review(cat, picked, changes, have, table, o);
  write(path.dirname(kept), path.basename(kept), { ...had, ...now });
  write(out, 'coverage.json', { made: new Date().toISOString(), from, bosses: coverage });
  write(out, 'library.json', library);
  for (const r of coverage) {
    if (!r.recorded && !r.failed.length) continue;
    console.log(`${r.boss}: ${r.recorded} of ${r.takes} takes in the review, ${r.corrected} corrected${r.measured ? `, ${r.measured} by the rules all share` : ''}${r.failed.length ? `, ${r.failed.length} failed` : ''}${r.notRecorded.length ? `, ${r.notRecorded.length} not recorded` : ''}${r.notStaged.length ? `, ${r.notStaged.length} not staged` : ''}`);
    for (const f of r.failed) console.log(`  ${f.id}: ${f.why}`);
  }
  for (const n of notes) console.log('note: ' + n);
  console.log(`${library.takes.length} takes, ${library.routes.length} lists, ${(bytes / 1e9).toFixed(2)} GB of clips, library.json ${(fs.statSync(path.join(out, 'library.json')).size / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`open it: node scripts/motion/serve.mjs "${out}" --port=5364 (a server that is running must be started again: it knows the clips it was started with)`);
}

run(import.meta, main);
