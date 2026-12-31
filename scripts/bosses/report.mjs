// The bosses' bodies before and after, in words and numbers (ADR-boss-anatomy): what meter.mjs counted over every move, phase and
// state of the nine duelists, as shares of the time and centimetres, boss by boss; and which of the game's movements the review holds.
//
//   node scripts/bosses/meter.mjs ash --json=<dir>/ash.json        (one file per level, every phase, with states)
//   node scripts/bosses/wyrmMeter.mjs --moves=all --states=all --phase=1,2,3 --out=<dir>/cinderwood.json
//   node scripts/bosses/haulerMeter.mjs --moves=all --states=all --phases=1,2,3 --json=<dir>/interchange.json
//   node scripts/bosses/report.mjs --meter=<dir> [--inventory=file] [--library=library.json] [--looked=<dir of LOOKED-<level>.md>] --out=<dir>
//
// Writes <out>/measurements.md and, given an inventory, <out>/coverage.md.
import fs from 'node:fs';
import path from 'node:path';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || '1']; }));
const NAMES = {
  ash: 'Shen Hui', starless: 'Varr Nihil', ring: 'Tian Lei', fox: 'Wen Yao', grove: 'Lu Wusheng', code: 'Xin Yi', city: 'Halcyon', veil: 'Bai Wuji', foundry: 'Anselm',
  cinderwood: 'Vaelgrim', interchange: 'The Hauler',
};
const ORDER = Object.keys(NAMES), out = path.resolve(opt.out ?? '.');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
fs.mkdirSync(out, { recursive: true });

// ---- measurements
const pct = (n, N) => (N ? (100 * n) / N : 0), p1 = (x) => (x >= 9.95 ? x.toFixed(0) : x.toFixed(1)), to = (a, b, f = p1, u = '') => `${f(a)} → ${f(b)}${u}`;
/** What is told, in the order it strikes the eye: [key, words, how it is given]. */
const TOLD = [
  ['twist', 'A standing knee points more than 35° away from its foot *', '%'],
  ['ankle', 'A standing ankle is folded past 50° *', '%'],
  ['kneel', 'A knee under 20 cm (sunk to the floor in a standing move)', '%'],
  ['bal', 'Holds a pose with his weight outside his feet', '%'],
  ['under', 'A sole in the floor (over 1.2 cm)', '%'],
  ['both', 'Both feet off the floor though he has not jumped', '%'],
  ['thru', 'An arm inside his own trunk or head', '%'],
  ['fold', 'An elbow folded past what an elbow does (under 38°)', '%'],
  ['lock', 'An elbow locked straight (over 172°)', '%'],
  ['slip', 'A flat foot slides while he stands', 'cm/s'],
  ['skate', 'Any sole on the floor goes over it: that, skids out of a dash, and …', 'cm/s'],
  ['drag', '… the toe he trails in a lunge', 'cm/s'],
  ['pop', 'A joint gone and back again in one frame', '/10 s'],
  ['air', 'Blows that land with the foot he stands on in the air', '/'],
];
const sum = (rows) => {
  const T = { frames: 0 };
  for (const r of rows) for (const [k, v] of Object.entries(r)) if (typeof v === 'number') T[k] = k === 'worst' || k === 'deep' ? Math.max(T[k] ?? 0, v) : (T[k] ?? 0) + v;
  return T;
};
/** The share of the time `k` is seen (%): of the pictures with it, or, for a leg he stands on, of the time a foot stands. */
const share = (k, r) => (k === 'twist' || k === 'ankle' ? pct(r[k] ?? 0, r.stood ?? 2 * r.frames) : pct(r[k + '1'] ?? r[k] ?? 0, r.frames));
const cell = (k, how, a, b) => (how === '%' ? to(share(k, a), share(k, b), p1, ' %')
  : how === '/' ? `${a[k]} → ${b[k]} of ${b.blows}` : how === '/10 s' ? to((a[k] ?? 0) / (a.frames / 600), (b[k] ?? 0) / (b.frames / 600), p1)
    : to((100 * (a[k] ?? 0)) / (a.frames / 60), (100 * (b[k] ?? 0)) / (b.frames / 60), p1));
/** The dragon and the machine: { says, takes(json) -> [{ n, a (before), b (after) }], told: [words, value, bar, unit, times, least?] }. */
const OWN = {
  cinderwood: {
    says: 'The body that is drawn (his sculpture, not the hidden drake the fight is played on), take by take (scripts/bosses/wyrmMeter.mjs).',
    takes: (J) => Object.entries(J).map(([n, o]) => ({ n, a: o[0], b: o.a })),
    told: [
      ['Time without a paw on the floor in a move on the ground', (o) => o.air0 / 60, 0, ' s'],
      ['Both forepaws up though he does not rear', (o) => o.fore0 / 60, 0, ' s'],
      ['A blow of a forepaw without the other one down', (o) => (o.supp ? o.supp.filter((x) => !x).length : NaN), 0, ''],
      ['A hip below its own knee', (o) => o.hip, 0.15, ' s'],
      ['The most a joint moves in one frame', (o) => o.jump, 0.35, ' m'],
      ['The most a joint springs from one frame to the next', (o) => o.pop, 0.25, ' m'],
      ['The most the skull, the chest or the pelvis turns in one frame', (o) => o.turn, 14, '°'],
      ['Under the floor', (o) => o.under, 0.08, ' m'],
      ['The tail in his own hind leg', (o) => o.shins, 0.1, ' m'],
      ['One paw in another', (o) => o.paws, 0.15, ' m'],
      ['Two links of the neck bent against each other', (o) => o.kink, 75, '°'],
      ['Ground his paws slide over in a take', (o) => o.skate, 1, ' m'],
      ['Time with the skull upside down', (o) => o.head / 60, 0, ' s'],
    ],
  },
  interchange: {
    says: 'His plates, on the joints the fight is played on (before) and on the drawn ones (after), in the same frames (scripts/bosses/haulerMeter.mjs).',
    takes: (J) => J.map((r) => ({ n: `${r.name}-P${r.phase}`, a: { ...r.o, hit: mean(r.hits, 'o') }, b: { ...r.n, hit: mean(r.hits, 'n') } })),
    told: [
      ['A plate under the road', (o) => o.under, 0.06, ' m'],
      ['The most a joint leaves its way in one frame', (o) => o.jump, 0.35, ' m'],
      ['The most a planted sole is pulled along in a frame', (o) => o.slide, 0.03, ' cm', 100],
      ['In the air with nothing under him', (o) => o.float, 0.1, ' s'],
      ['His hips turned past a foot he stands on', (o) => o.twist, 60, '°'],
      ['One lower leg near the other', (o) => (o.near < 9 ? o.near : NaN), 0.3, ' m', 1, true],
      ['The part that strikes, from the hero as its blow lands', (o) => o.hit, null, ' m'],
    ],
  },
};
const misses = (x, bar, least) => bar !== null && (least ? x < bar : x > bar + 1e-6);
/** The mean over a take's blows (none: not measured). */
function mean(hits, k) {
  const v = (hits ?? []).filter((x) => x.o !== null && x.n !== null).map((x) => x[k]);
  return v.length ? v.reduce((q, x) => q + x, 0) / v.length : NaN;
}
const bosses = [];
if (opt.meter) {
  const dir = path.resolve(opt.meter);
  for (const L of ORDER) {
    const f = path.join(dir, `${L}.json`);
    if (fs.existsSync(f) && !OWN[L]) bosses.push({ L, rows: read(f), at: fs.statSync(f).mtime });
  }
  const M = ['# The bodies before and after, measured', ''];
  if (bosses.length) M.push('Every move of every phase and every state of the nine human bosses, played headless with one seed; in each frame the body before the overhaul (before) and the new one (after) are read off the same fight.',
    'Shares are of the time he is seen; * of the time a foot of his stands. A number says where to look, not that a pose is good: that was judged by eye, on the films.', '',
    `| | All | ${bosses.map((b) => NAMES[b.L]).join(' | ')} |`, `|---|---|${bosses.map(() => '---').join('|')}|`);
  const each = bosses.map((b) => ({ ...b, A: sum(b.rows.map((r) => r.A)), B: sum(b.rows.map((r) => r.B)) }));
  const all = each.length ? [{ L: '', rows: bosses.flatMap((b) => b.rows), A: sum(each.map((b) => b.A)), B: sum(each.map((b) => b.B)) }, ...each] : [];
  if (all.length) for (const [k, words, how] of TOLD) M.push(`| ${words}${how === 'cm/s' ? ' (cm a second)' : how === '/10 s' ? ' (times in ten seconds)' : ''} | ${all.map((b) => cell(k, how, b.A, b.B)).join(' | ')} |`);
  if (all.length) M.push(`| The worst standing knee, off its foot | ${all.map((b) => to(b.A.worst, b.B.worst, (x) => x.toFixed(0), '°')).join(' | ')} |`,
    `| The deepest sole in the floor | ${all.map((b) => to(100 * b.A.deep, 100 * b.B.deep, (x) => x.toFixed(0), ' cm')).join(' | ')} |`,
    `| Moves × phases and states measured | ${all.map((b) => b.rows.length).join(' | ')} |`, '');
  // boss by boss: the moves that gained most, and those that still show something
  const weigh = (r) => (r.twist + r.ankle + 2 * r.kneel + r.both + r.thru + 2 * r.fold + 0.5 * r.under) / Math.max(1, r.frames);
  for (const b of each) {
    const rows = b.rows.map((r) => ({ n: r.name, a: weigh(r.A), b: weigh(r.B), r }));
    const best = rows.slice().sort((x, y) => y.a - y.b - (x.a - x.b)).slice(0, 5), left = rows.filter((x) => x.b > 0.05).sort((x, y) => y.b - x.b).slice(0, 6);
    const says = (r) => TOLD.filter(([k, , how]) => how === '%' && share(k, r) > 2).map(([k]) => ({ twist: 'knee off the foot', ankle: 'ankle', kneel: 'low knee', under: 'sole in the floor', bal: 'out of balance', both: 'both feet up', thru: 'arm in the body', fold: 'elbow folded', lock: 'elbow locked' })[k] + ` ${p1(share(k, r))} %`).join(', ') || 'nothing over 2 %';
    M.push(`## ${NAMES[b.L]}`, '', `Gained most: ${best.map((x) => `**${x.n}** (${says(x.r.A)} → ${says(x.r.B)})`).join('; ')}.`, '',
      left.length ? `Still showing: ${left.map((x) => `**${x.n}** (${says(x.r.B)}; before: ${says(x.r.A)})`).join('; ')}.` : 'Nothing left over 5 % in any move.', '');
  }
  // the two that are no men, each by the meter of his own
  for (const [L, { says, takes, told }] of Object.entries(OWN)) {
    const f = path.join(dir, `${L}.json`);
    if (!fs.existsSync(f)) continue;
    const T = takes(read(f)).filter((t) => t.a && t.b);
    M.push(`## ${NAMES[L]}`, '', `${says} ${T.length} takes.`, '', '| | Takes over the bar | The worst | On average |', '|---|---|---|---|');
    for (const [words, get, bar, unit, k = 1, least] of told) {
      const v = T.map((t) => [get(t.a), get(t.b)]).filter((x) => Number.isFinite(x[0]) && Number.isFinite(x[1]));
      if (!v.length) continue;
      const over = (j) => v.filter((x) => misses(x[j], bar, least)).length, worst = (j) => (least ? Math.min : Math.max)(...v.map((x) => x[j])), mean = (j) => v.reduce((q, x) => q + x[j], 0) / v.length;
      const show = (x) => (x * k).toFixed(Math.abs(x * k) >= 9.95 || (k === 1 && !unit) ? 0 : k === 1 && /m/.test(unit) ? 2 : 1);
      M.push(`| ${words}${bar === null ? '' : ` (${least ? 'under' : 'over'} ${+(bar * k).toFixed(2)}${unit})`} | ${bar === null ? 'no bar' : `${over(0)} → ${over(1)} of ${v.length}`} | ${show(worst(0))} → ${show(worst(1))}${unit} | ${show(mean(0))} → ${show(mean(1))}${unit} |`);
    }
    const left = T.map((t) => [t.n, told.filter(([, get, bar, , , least]) => misses(get(t.b), bar, least)).map((x) => x[0].toLowerCase())]).filter((x) => x[1].length).sort((x, y) => y[1].length - x[1].length);
    M.push('', left.length ? `Still over a bar: ${left.slice(0, 12).map((x) => `**${x[0]}** (${x[1].join(', ')})`).join('; ')}${left.length > 12 ? `; and ${left.length - 12} more` : ''}.` : 'Nothing left over a bar.', '');
  }
  fs.writeFileSync(path.join(out, 'measurements.md'), M.join('\n'));
  console.log(`measurements.md: ${bosses.length} bosses, ${bosses.reduce((n, b) => n + b.rows.length, 0)} takes`);
}

// ---- coverage: the game's own tables against the review's library and what was looked at
if (opt.inventory) {
  const inv = read(opt.inventory).roster, lib = opt.library ? read(opt.library).takes : null;
  const C = ['# Which movements are covered', '', 'The game\'s own tables (scripts/bosses/inventory.mjs) against the review collection and the sheets that were looked at by eye.', '',
    `| Boss | Moves | Moves × phases | States and reactions | In the review | Looked at | Not in the review, and why |`, '|---|---|---|---|---|---|---|'];
  const miss = [];
  for (const b of inv.slice().sort((x, y) => ORDER.indexOf(x.level) - ORDER.indexOf(y.level))) {
    const pairs = b.moves.flatMap((m) => m.phases.map((f) => `${m.id}-P${f}`));
    const T = lib?.filter((t) => (t.level ?? t.actor ?? t.id?.split('-')[0]) === b.level || t.boss === NAMES[b.level]) ?? [];
    const ids = new Set(T.map((t) => t.id ?? t.name)), has = (p) => [...ids].some((i) => i === p || i.endsWith(`-${p}`));
    const gone = lib ? pairs.filter((p) => !has(p)) : [];
    const f = opt.looked ? path.join(path.resolve(opt.looked), `LOOKED-${b.level}.md`) : '', L = f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter((l) => /^\|(?!\s*(take|-))/.test(l)).length : null;
    miss.push([b.level, gone]);
    C.push(`| ${NAMES[b.level]} | ${b.moves.length} | ${pairs.length} | ${b.clips?.length ?? 0} | ${lib ? T.length : '-'} | ${L ?? '-'} | ${lib ? gone.length || 'none' : '-'} |`);
  }
  C.push('');
  for (const [l, g] of miss) if (g.length) C.push(`- **${NAMES[l]}**: ${g.join(', ')}`);
  fs.writeFileSync(path.join(out, 'coverage.md'), C.join('\n'));
  console.log('coverage.md');
}
