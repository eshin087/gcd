// Run from the checkout root. Writes one JSON object per line to stdout.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { makeReplay } from './replay.mjs';
import { report } from './report.mjs';

const { values: opts } = parseArgs({
  options: {
    actor: { type: 'string', multiple: true },
    take: { type: 'string', multiple: true },
    phases: { type: 'boolean' },
    list: { type: 'boolean' },
    frames: { type: 'boolean' }
  }
});

// Match the page defaults (Tripo hero and combo A). The wyrm's procedural
// gameplay rig is measured here. Its GLB needs a separate rendered check.
globalThis.location = new URL('http://127.0.0.1/?wyrmModel=0');
const { makeHarness } = await import(pathToFileURL(process.cwd() + '/tests/integration/moveHarness.mjs'));
const H = await makeHarness(process.cwd());
const { levels, inventory, replay } = await makeReplay(H, { phases: opts.phases });
const actors = [...new Set(opts.actor ?? levels)];
// A long all-roster run retains enough engine state to exhaust a default
// Node heap. Bound its lifetime to one actor. Keep JSON lines streaming.
const separate = !opts.list && actors.length > 1;
for (const id of actors) if (!levels.includes(id)) throw Error('unknown actor ' + id);
const seen = new Set();
let count = 0, failures = 0;
for (const id of actors) {
  const list = (await inventory(id)).filter(t => !opts.take || opts.take.includes(t.name));
  if (!list.length) continue;
  for (const t of list) seen.add(t.name);
  count += list.length;
  if (separate) {
    const args = [fileURLToPath(import.meta.url), '--actor', id];
    if (opts.frames) args.push('--frames');
    if (opts.phases) args.push('--phases');
    if (opts.take) for (const name of new Set(list.map(t => t.name))) args.push('--take', name);
    const child = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (child.error) throw child.error;
    if (child.status !== 0) {
      failures++;
      console.error('Failed actor ' + id + ' (' + (child.signal ?? child.status) + ')');
    }
    continue;
  }
  for (const take of list) {
    try {
      const row = opts.list ? { take } : report(take, await replay(id, take), opts.frames);
      console.log(JSON.stringify({ actor: id, ...row }));
    } catch (e) {
      failures++;
      console.log(JSON.stringify({ actor: id, take, error: e.message }));
    }
  }
}
for (const name of opts.take ?? []) if (!seen.has(name)) throw Error('unknown take ' + name);
console.error(count + ' takes' + (opts.list ? ' listed' :
  ', ' + failures + (separate ? ' failed actors' : ' playback errors')));
if (failures || !count) process.exitCode = 1;
