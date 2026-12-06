// node scripts/blender/build-tripo-saint.mjs [--render DIR]
//
// Rebuilds src/entities/enemies/falseSaint/tripoParts.js: the False Saint's two rigged Tripo AI models (the calm man,
// docs/art/tripo/False Saint.glb, and the machine, docs/art/tripo/falsesaintcyborg.glb) baked for skinning on the rig's
// joints, with their clips (scripts/blender/tripo_saint.py, in a headless Blender), worn by `?saintModel=tripo`
// (falseSaint/tripo.js; ADR-tripo-saint). The GLBs are not committed (Tripo's output licence is to be checked before
// anything ships): only what this bakes from them.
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
// the worktree's (untracked) copies, else the main checkout's
const dirs = [path.join(root, 'docs', 'art', 'tripo'), path.resolve(root, '..', '..', '..', 'docs', 'art', 'tripo'), path.join(root, '..', 'gcdAbyss', 'docs', 'art', 'tripo')];
const find = (name) => dirs.map((d) => path.join(d, name)).find((p) => existsSync(p));
const human = find('False Saint.glb'), cyborg = find('falsesaintcyborg.glb');
if (!human || !cyborg) throw new Error('docs/art/tripo/False Saint.glb and falsesaintcyborg.glb are needed');
const candidates = [
  process.env.BLENDER,
  'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const dims = path.join(os.tmpdir(), `gcd-tripo-saint-dims-${process.pid}.json`);
await fs.writeFile(dims, JSON.stringify({ DIM, BODY }));
const out = path.join(root, 'src', 'entities', 'enemies', 'falseSaint', 'tripoParts.js');
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_saint.py'), '--', dims, out, human, cyborg, ...args], { stdio: 'inherit' });
await fs.rm(dims, { force: true });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
