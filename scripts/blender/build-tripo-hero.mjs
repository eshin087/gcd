// node scripts/blender/build-tripo-hero.mjs [model.glb] [--raw] [--out FILE] [--no-sword] [--render DIR]
//
// `--out FILE`: write the parts there instead (another model's own cut, e.g. src/entities/player/tripoPartsGcd2.js for
// `?tripoModel=gcd2`; tripoParts.js / tripoPartsRaw.js untouched). `--no-sword`: the model's right hand may be empty.
//
// Rebuilds src/entities/player/tripoParts.js (with `--raw`, tripoPartsRaw.js): a rigged Tripo AI model (default: docs/art/tripo/gcd.glb) cut into rigid
// parts on the hero's joints by its skin weights (scripts/blender/tripo_hero.py, in a headless Blender), worn by
// `?heroLook=tripo` (gear/tripo.js). The GLB itself is not committed: only the parts it makes.
//
// Needs Blender 4.2+ on PATH, or its executable in the BLENDER environment variable.
import { spawnSync } from 'node:child_process';
import { promises as fs, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const { DIM, BODY } = await import('../../src/entities/player/heroDims.js');
const args = process.argv.slice(2);
const dir = path.join(root, 'docs', 'art', 'tripo');
let glb = args.find((a) => a.endsWith('.glb'));
if (!glb) {
  // the main checkout's copy when this is a worktree without the (untracked) model
  const dirs = [dir, path.join(root, '..', 'gcdAbyss', 'docs', 'art', 'tripo')];
  for (const d of dirs) {
    if (existsSync(path.join(d, 'gcd.glb'))) { glb = path.join(d, 'gcd.glb'); break; }
  }
}
if (!glb) throw new Error('no .glb given and no docs/art/tripo/gcd.glb');
const candidates = [
  process.env.BLENDER,
  'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const dims = path.join(os.tmpdir(), `gcd-tripo-dims-${process.pid}.json`);
await fs.writeFile(dims, JSON.stringify({ DIM, BODY }));
// (`--raw`, the model as it is: tripoPartsRaw.js, the raw look's data; without it the cut with the fixes: tripoParts.js)
const oi = args.indexOf('--out');
const out = oi >= 0 && args[oi + 1] ? path.resolve(args[oi + 1])
  : path.join(root, 'src', 'entities', 'player', args.includes('--raw') ? 'tripoPartsRaw.js' : 'tripoParts.js');
const rest = args.filter((a, i) => a !== glb && !(oi >= 0 && (i === oi || i === oi + 1)));
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_hero.py'), '--', dims, glb, out, ...rest], { stdio: 'inherit' });
await fs.rm(dims, { force: true });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
