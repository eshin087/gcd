// node scripts/blender/build-tripo-ascendant.mjs [model.glb] [--render DIR]
//
// Rebuilds src/entities/enemies/ascendant/tripoModel.js: Tian Lei's rigged Tripo AI model (default: docs/art/tripo/Tian
// Lei.glb) re-posed onto the duelist rig at rest, its skin weights summed onto the rig's joints and its seven clips turned
// onto them (scripts/blender/tripo_ascendant.py, in a headless Blender; ADR-tripo-tian-lei). Worn by `?ascModel=tripo`
// (ascendant/tripo.js). The GLB is not committed: only what it makes.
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
const NAME = 'Tian Lei.glb';
let glb = args.find((a) => a.endsWith('.glb'));
if (!glb) {
  // (the main checkout's copy when this is a worktree without the untracked model)
  const dirs = [path.join(root, 'docs', 'art', 'tripo'), path.join(root, '..', 'gcdAbyss', 'docs', 'art', 'tripo'),
    path.join(root, '..', '..', '..', 'docs', 'art', 'tripo')];
  for (const d of dirs) {
    if (existsSync(path.join(d, NAME))) { glb = path.join(d, NAME); break; }
  }
}
if (!glb) throw new Error(`no .glb given and no docs/art/tripo/${NAME}`);
const candidates = [
  process.env.BLENDER,
  'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const dims = path.join(os.tmpdir(), `gcd-tripo-asc-dims-${process.pid}.json`);
await fs.writeFile(dims, JSON.stringify({ DIM, BODY }));
const out = path.join(root, 'src', 'entities', 'enemies', 'ascendant', 'tripoModel.js');
const rest = args.filter((a) => a !== glb);
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_ascendant.py'), '--', dims, glb, out, ...rest], { stdio: 'inherit' });
await fs.rm(dims, { force: true });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
