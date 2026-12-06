// THE COMBAT STANDARD (ADR-combat-standard, COMBAT.md "The standard"): every boss, every phase, every move as the
// game realises it at its default switches, against one set of timing floors:
//   - the cue (the glint or the flare) at least CUE s before every blow lands (a spell's own cue aside);
//   - a melee move's first real blow at least FIRST s after the move starts in phase 1 (feints before it count),
//     at least CUE s in a later phase;
//   - a string's real blows at least GAP s apart (impact to impact), every phase;
//   - the exceptions, each the owner's pick: a quick blow (one white hit thrown from the guard at close range,
//     ADR-223 / ADR-225 / ADR-226: its cue comes with its tell), the answers to the hero's own play (counters,
//     flurries), transitions, a spell beat (its own cue), and Tian Lei's run-in blows (a dash from before the cock:
//     the run is the tell, ADR-248; their cue is still paced).
// Also: every boss's folder is known here (a new boss fails until he is added), and every quick move is one white
// blow. The wyrm (TUNING.attacks) and the Hauler (TUNING.moves) are read from their own tables.
// usage: node standard.mjs <repoRoot>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import './shim.mjs';

const ROOT = process.argv[2] || '.';
const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; out('FAIL', m); } else out('ok  ', m); };
const EPS = 1e-6;
const CUE = 0.35, FIRST = 0.7, GAP = 0.45, QUICK_MIN = 0.28;

const { paceExempt, paceOwn } = await imp('src/entities/enemies/duelist/realise.js');

// [level, name, folder]; the folders under src/entities/enemies that are not a boss of the duelist engine
const DUELISTS = [
  ['ash', 'Shen Hui', 'ashDisciple'], ['starless', 'Varr Nihil', 'starlessLord'], ['ring', 'Tian Lei', 'ascendant'],
  ['fox', 'Wen Yao', 'thousandFox'], ['grove', 'Lu Wusheng', 'sheathed'], ['code', 'Xin Yi', 'wokenOne'],
  ['city', 'Halcyon', 'halcyon'], ['veil', 'Bai Wuji', 'untouched'], ['foundry', 'Anselm', 'falseSaint'],
];
const OTHERS = new Set(['duelist', 'hauler']);
const RUN_IN = new Set(['ring']); // (Tian Lei's run-in blows, ADR-248)

out('\n== every boss is covered ==');
const dirs = fs.readdirSync(`${ROOT}/src/entities/enemies`, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const known = new Set([...DUELISTS.map((d) => d[2]), ...OTHERS]);
const unknown = dirs.filter((d) => !known.has(d));
assert(!unknown.length, `every boss folder is in the standard's list${unknown.length ? ` (add: ${unknown.join(', ')})` : ''}`);

const melee = (b) => !!b.zone && !paceOwn(b);
const real = (b) => !b.feint && (b.damage ?? 0) > 0;

out('\n== the duelists ==');
for (const [lvl, boss, dir] of DUELISTS) {
  const M = await imp(`src/entities/enemies/${dir}/moves.js`);
  const T = (await imp(`src/entities/enemies/${dir}/tuning.js`)).TUNING;
  let links = {};
  try { links = (await imp(`src/entities/enemies/${dir}/links.js`)).LINKS ?? {}; } catch { /* no links */ }
  const linked = new Set();
  for (const list of Object.values(links)) for (const x of Array.isArray(list) ? list : []) if (typeof x?.to === 'string') linked.add(x.to);
  let phases = T.forms ?? T.phases ?? 3;
  for (const d of Object.values(M.MOVES)) if (Array.isArray(d.weight)) phases = Math.max(phases, d.weight.length);
  assert(T.flashLead >= CUE - EPS, `${boss}: his cue lead ${T.flashLead} s >= ${CUE} s`);
  const bad = { first: [], gap: [], cue: [], quick: [] };
  let checked = 0;
  for (const name of M.MOVE_NAMES) {
    const d = M.MOVES[name];
    if (d.transition) continue;
    const quick = !!(d.quick || d.snap || d.motionOnly);
    for (let ph = 1; ph <= phases; ph++) {
      const w = Array.isArray(d.weight) ? (d.weight[ph - 1] ?? 0) : (d.weight ?? 0);
      if (!(w > 0) && !(linked.has(name) && (d.phase ?? 1) <= ph)) continue;
      for (const r of [0, 0.5, 0.9999]) {
        const A = M.realise(name, ph, () => r);
        if (!A) continue;
        checked++;
        const hits = A.beats.filter((b) => real(b.def) && !b.feint);
        if (quick) {
          // one white blow from the guard
          if (r === 0 && ph === 1 && !(hits.length === 1 && (hits[0].def.tell ?? 'normal') === 'normal')) bad.quick.push(`${name}`);
          // its windup >= QUICK_MIN, its glint just after its tell (decision 3: the jab kept as it is)
          const q = hits[0];
          if (q && !(q.impact - q.tellAt >= QUICK_MIN - EPS && q.flash > q.tellAt)) bad.quick.push(`${name} P${ph} windup ${(q.impact - q.tellAt).toFixed(2)}`);
          continue;
        }
        if (paceExempt(d)) continue;
        let prev = null, first = true;
        for (const b of hits) {
          const D = b.def;
          const runIn = RUN_IN.has(lvl) && !!D.dash && (D.dash.from ?? 0) < (D.cock ?? 0.8);
          if (!paceOwn(D)) {
            const lead = b.impact - b.flash;
            if (lead < CUE - EPS) bad.cue.push(`${name} P${ph} ${lead.toFixed(2)}`);
          }
          if (melee(D) && !runIn) {
            if (first) {
              const floor = ph === 1 ? FIRST : CUE;
              if (b.impact < floor - EPS) bad.first.push(`${name} P${ph} ${b.impact.toFixed(2)}`);
            } else if (prev !== null && b.impact - prev < GAP - EPS) bad.gap.push(`${name} P${ph} ${(b.impact - prev).toFixed(2)}`);
          }
          first = false;
          prev = b.impact;
        }
      }
    }
  }
  const uniq = (a) => [...new Set(a)];
  assert(!bad.first.length, `${boss}: first blows >= ${FIRST} s in phase 1, >= ${CUE} s after (${checked} realisations)${bad.first.length ? `: ${uniq(bad.first).slice(0, 6).join(', ')}` : ''}`);
  assert(!bad.gap.length, `${boss}: a string's blows >= ${GAP} s apart${bad.gap.length ? `: ${uniq(bad.gap).slice(0, 6).join(', ')}` : ''}`);
  assert(!bad.cue.length, `${boss}: the cue >= ${CUE} s before every blow${bad.cue.length ? `: ${uniq(bad.cue).slice(0, 6).join(', ')}` : ''}`);
  // (decision 5: one black blow in every fight, a move he picks)
  const blacks = M.MOVE_NAMES.filter((n) => { const d = M.MOVES[n], w = d.weight; return (Array.isArray(w) ? w.some((x) => x > 0) : w > 0) && d.beats.some((b) => [b, ...(Array.isArray(b.pick) ? b.pick : [])].some((x) => x.tell === "black")); });
  assert(blacks.length > 0, `${boss}: a black blow in his fight (${blacks.join(", ") || "none"})`);
  assert(!bad.quick.length, `${boss}: every quick move is one white blow, winds up >= ${QUICK_MIN} s, glints after its tell${bad.quick.length ? `: ${uniq(bad.quick).join(', ')}` : ''}`);
}

out('\n== the wyrm ==');
{
  const T = (await imp('src/entities/dragon/tuning.js')).TUNING;
  assert(T.flashLead >= CUE - EPS, `the wyrm: his cue lead ${T.flashLead} s >= ${CUE} s`);
  const bad = [];
  for (const [name, a] of Object.entries(T.attacks)) {
    if (a.quick) continue;
    const H = a.hits ?? [];
    for (let ph = 1; ph <= 3; ph++) {
      if ((a.phase ?? 1) > ph) continue;
      const ts = T.phaseTimeScale[ph - 1];
      let t = 0, prev = null;
      H.forEach((h, i) => {
        const impact = t + h.windup * ts + (h.impact ?? 0);
        const meleeHit = !h.projectile && !a.fire;
        if (meleeHit && i === 0 && ph === 1 && impact < FIRST - EPS) bad.push(`${name} first ${impact.toFixed(2)}`);
        if (meleeHit && prev !== null && impact - prev < GAP - EPS) bad.push(`${name} P${ph} gap ${(impact - prev).toFixed(2)}`);
        prev = impact;
        t += h.windup * ts + (h.active ?? 0);
      });
    }
  }
  const wb = Object.entries(T.attacks).filter(([, a]) => a.tell === "black" || (a.hits ?? []).some((h) => h.tell === "black")).map(([n]) => n);
  assert(wb.length > 0, `the wyrm: a black blow in his fight (${wb.join(", ") || "none"})`);
  assert(!bad.length, `the wyrm: first blows >= ${FIRST} s, blows >= ${GAP} s apart${bad.length ? `: ${bad.slice(0, 6).join(', ')}` : ''}`);
}

out('\n== the Hauler ==');
{
  const { TUNING: T, FLASH } = await imp('src/entities/enemies/hauler/tuning.js');
  assert(FLASH >= CUE - EPS, `the Hauler: his cue lead ${FLASH} s >= ${CUE} s`);
  const bad = [];
  for (const [name, m] of Object.entries(T.moves)) {
    if (!m.hits) continue;
    for (let ph = 1; ph <= T.rate.length; ph++) {
      let prev = null;
      m.hits.forEach((h, i) => {
        const at = h.at / T.rate[ph - 1];
        if (i === 0 && ph === 1 && at < FIRST - EPS) bad.push(`${name} first ${at.toFixed(2)}`);
        if (prev !== null && at - prev < GAP - EPS) bad.push(`${name} P${ph} gap ${(at - prev).toFixed(2)}`);
        prev = at;
      });
    }
  }
  const hb = Object.entries(T.moves).filter(([, m]) => (m.hits ?? []).some((h) => h.tell === "black")).map(([n]) => n);
  assert(hb.length > 0, `the Hauler: a black blow in his fight (${hb.join(", ") || "none"})`);
  assert(!bad.length, `the Hauler: first blows >= ${FIRST} s, blows >= ${GAP} s apart${bad.length ? `: ${bad.slice(0, 6).join(', ')}` : ''}`);
}

out(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
