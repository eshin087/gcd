// node scripts/blender/build-tripo-halcyon.mjs [model.glb] [--render DIR] [--clips-from other.glb]
//
// Rebuilds src/entities/enemies/halcyon/tripoParts.js: the rigged Tripo AI model of Halcyon (default:
// docs/art/tripo/halycyon.glb, the file's own spelling) as one skinned body on the hero's skeleton
// (scripts/blender/tripo_halcyon.py, in a headless Blender), worn by `?halModel=tripo` (halcyon/tripo.js;
// ADR-hal-tripo). The GLB itself is not committed: only the parts it makes.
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
const ci = args.indexOf('--clips-from');
let glb = args.find((a, i) => a.endsWith('.glb') && i !== ci + 1);
// (a worktree without the untracked models: the main checkout's copies)
const ART = [path.join(root, 'docs', 'art', 'tripo'), path.resolve(root, '..', '..', '..', 'docs', 'art', 'tripo')];
const art = (f) => ART.map((d) => path.join(d, f)).find((p) => existsSync(p));
glb ??= art('halycyon.glb');
if (!glb) throw new Error('no .glb given and no docs/art/tripo/halycyon.glb');
// the boxing and kicks borrowed for `?halClips=a` (ADR-hal-tripo): Tian Lei's model's, unless another is named
if (ci < 0 && art('Tian Lei.glb')) args.push('--clips-from', art('Tian Lei.glb'));
const candidates = [
  process.env.BLENDER,
  'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const dims = path.join(os.tmpdir(), `gcd-tripo-hal-dims-${process.pid}.json`);
await fs.writeFile(dims, JSON.stringify({ DIM, BODY }));
const out = path.join(root, 'src', 'entities', 'enemies', 'halcyon', 'tripoParts.js');
const rest = args.filter((a) => a !== glb);
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_halcyon.py'), '--', dims, glb, out, ...rest], { stdio: 'inherit' });
await fs.rm(dims, { force: true });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
