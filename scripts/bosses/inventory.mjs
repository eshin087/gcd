// Every boss of the level registry and everything he can be seen doing, read from the game itself: his moves in every
// phase they are used in, the beats of each, his reactions and scripted clips, his switches. A review or an audit is
// reconciled against this list, so a move added later cannot be missed by hand.
//
// The nine duelists come from their kits (duelist/realise.js), the wyrm from its attack and sequence tables
// (dragon/attacks.js), the Hauler from its move table and forms (hauler/tuning.js, hauler/parts.js).
//
//   node scripts/bosses/inventory.mjs [repoRoot] [--json=file] [--md=file] [--only=ash,ring]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)]; }));
const ROOT = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const say = (...a) => process.stdout.write(a.join(' ') + '\n');

// (as in the page: the browser's defaults, not the older ones the headless suites keep)
const u = new URL('http://localhost:5173/');
globalThis.location = { href: u.href, search: '', hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
const log = console.log;
console.log = console.warn = console.error = () => {};
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const H = await makeHarness(ROOT);
const only = opt.only ? opt.only.split(',') : null;

const perPhase = (v, f) => (Array.isArray(v) ? v[Math.min(v.length, Math.max(1, f)) - 1] : v);
const beatRow = (b) => ({
  tell: b.tell ?? (b.feint ? 'feint' : 'normal'), feint: !!b.feint || undefined, cast: b.cast ?? undefined,
  windup: b.windup, hold: b.hold, dash: b.dash ? true : undefined, leap: b.leap || b.lift ? true : undefined, stance: b.stance ? true : undefined,
  zone: b.zone?.kind ?? b.zone?.type ?? undefined, lock: b.lock === true || undefined,
});
/** What a beat may be drawn from: a blow that stands twice in the list only comes twice as often. */
const picksOf = (b) => (b.pick ? [...new Set(b.pick)] : [b]);
/** What a move draws by chance as it starts (duelist/realise.js): how many different blows each drawn one is chosen from, in order;
 *  [] when it only leaves a blow out now and then; undefined when it plays the same every time. */
const drawsOf = (m) => {
  const from = m.beats.filter((b) => b.pick).map((b) => picksOf(b).length);
  return from.length || m.beats.some((b) => picksOf(b).some((x) => x.chance < 1)) ? from : undefined;
};

function duelist(level, d) {
  const K = d.kit, phases = Math.max(1, K.maxPhase ?? (d.T?.phaseAt?.length ?? 3));
  const moves = K.MOVE_NAMES.map((name) => {
    // (`manual`: his mind starts it by a rule of its own, in any phase, or in those its weights name: Xin Yi's mirrored moves)
    const m = K.MOVES[name], ph = [], free = m.counter || (m.manual && ![m.weight].flat().some((w) => w > 0));
    if (m.transition) ph.push(Math.max(1, (m.phase ?? 2) - 1));
    else for (let f = Math.max(1, m.phase ?? 1); f <= phases; f++) if (free || (perPhase(m.weight, f) ?? 0) > 0) ph.push(f);
    const beats = [];
    for (const b of m.beats) for (const x of picksOf(b)) beats.push(beatRow(x));
    return {
      id: name, label: m.label ?? name, phases: ph.length ? ph : [m.phase ?? 1], band: m.band,
      kind: m.transition ? 'transition' : m.counter ? 'counter' : m.streak ? 'flurry' : m.terrain ? 'terrain' : beats.some((b) => b.cast) ? 'spell' : m.beats.length > 1 ? 'string' : 'blow',
      hidden: !!m.hidden || undefined, manual: !!m.manual || undefined, mirrorOf: m.mirrorOf, terrain: m.terrain ? String(m.terrain) : undefined,
      unweighted: ph.length ? undefined : true, draws: drawsOf(m), beats,
    };
  });
  return { rig: 'duelist', phases, moves, clips: Object.keys(K.CLIP ?? {}), react: Object.keys(K.REACT ?? {}) };
}

function wyrm(d, A, S) {
  // (a move's tell and first phase are in its tuning or in the attack itself: dragon.js abilities() reads both; the name is the one the player is shown)
  const row = (name, def, a) => ({ id: name, label: d.attackLabel?.(name) ?? a?.label ?? name, phases: [a?.phase ?? 1], kind: 'attack', tell: a?.tell, steps: Array.isArray(def.phases) ? def.phases.length : undefined });
  const said = new Map(d.debug.abilities().map((a) => [a.name, a]));
  const moves = Object.entries(A.ATTACKS).map(([n, x]) => row(n, x, said.get(n)));
  // (his scripted sequences: the wake, the stagger, the break, the recoil, the plunge, the turn, the death)
  return { rig: 'wyrm', phases: 3, moves, clips: Object.keys(S.SEQ ?? {}) };
}

function hauler(d, T, extra) {
  const moves = Object.entries(T.moves).map(([id, m]) => ({ id, label: m.label ?? id, phases: [1, 2, 3], kind: m.kind, form: m.form, tripo: !!m.tripo || undefined, hits: m.hits?.map((h) => ({ tell: h.tell, act: h.act })), weight: m.weight }));
  return { rig: 'machine', phases: 3, moves, forms: extra.forms, acts: extra.acts };
}

const out = { roster: [] };
for (const L of H.LEVELS) {
  if (only && !only.includes(L.id)) continue;
  const G = H.build(L.id);
  const d = G.game.dragon;
  let row;
  if (d.kit?.MOVES) row = duelist(L, d);
  else if (!d.h) row = wyrm(d, await imp('src/entities/dragon/attacks.js'), await imp('src/entities/dragon/ai.js'));
  else {
    const M = await imp('src/entities/enemies/hauler/moves.js');
    const src = fs.readFileSync(path.join(ROOT, 'src/entities/enemies/hauler/hauler.js'), 'utf8');
    const forms = (/const FORMS = \[([^\]]+)\]/.exec(src)?.[1] ?? '').split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean);
    row = hauler(d, (await imp('src/entities/enemies/hauler/tuning.js')).TUNING, { acts: Object.keys(M.ACTS ?? {}), forms });
  }
  out.roster.push({ level: L.id, set: L.name, boss: d.name ?? L.id, ...row });
}
console.log = log;
const n = out.roster.reduce((s, r) => s + r.moves.length, 0);
const takes = out.roster.reduce((s, r) => s + r.moves.reduce((t, m) => t + m.phases.length, 0), 0);
out.total = { bosses: out.roster.length, moves: n, movePhases: takes };
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(out, null, 1) + '\n');
for (const r of out.roster) {
  say(`\n${r.boss}  (level ${r.level}, ${r.rig}, ${r.phases} phases)  ${r.moves.length} moves, ${r.moves.reduce((t, m) => t + m.phases.length, 0)} move-phases`);
  for (const m of r.moves) say(`  ${m.id.padEnd(22)} ${String(m.label).slice(0, 46).padEnd(47)} P${m.phases.join('')}  ${m.kind}${m.hidden ? ' hidden' : ''}${m.manual ? ' manual' : ''}${m.unweighted ? ' unweighted' : ''}${m.beats ? '  ' + m.beats.map((b) => b.tell + (b.cast ? '*' : '') + (b.dash ? '>' : '') + (b.leap ? '^' : '')).join(' ') : ''}${m.hits ? '  ' + m.hits.map((h) => h.tell).join(' ') : ''}`);
  if (r.clips?.length) say(`  clips: ${r.clips.join(', ')}`);
  if (r.forms?.length) say(`  forms: ${r.forms.join(', ')}`);
  if (r.acts?.length) say(`  acts: ${r.acts.join(', ')}`);
}
say(`\n${out.total.bosses} bosses, ${n} moves, ${takes} move-phases`);
process.exit(0);
