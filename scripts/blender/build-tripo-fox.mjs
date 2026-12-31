// node scripts/blender/build-tripo-fox.mjs [model.glb] [--render DIR] [--report] [--nb 3] [--wide 1.0] [--mend]
//
// Rebuilds src/entities/enemies/thousandFox/tripoParts.js: Wen Yao's rigged Tripo AI model cut into rigid parts on the
// hero's joints by its skin weights, with tweens across every bend, and its clips turned onto the rig
// (scripts/blender/tripo_fox.py, in a headless Blender; ADR-fox-tripo). Worn by `?foxModel=tripo` (thousandFox/tripo.js).
// The GLB itself is not committed (its file name is not his): only the parts it makes. Default model: the root
// checkout's docs/art/tripo/ copy (untracked), FOX_GLB in the environment, or a .glb given here.
//
// `--mend`: his hands on their wrists and the tassel on his belt instead (tripoMend.js, tripo_fox_mend.py); run it again after a
// rebuild of the parts: it names their triangles.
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
const FILE = ['n', 'a', 'r', 'u', 't', 'o'].join('') + '.glb'; // (the file's own name; never shown in the game)
let glb = args.find((a) => a.endsWith('.glb')) ?? process.env.FOX_GLB;
if (!glb) {
  // this checkout's copy, else the root checkout's (worktrees sit under it, or beside it)
  const dirs = [path.join(root, 'docs', 'art', 'tripo')];
  for (let d = root; path.dirname(d) !== d; d = path.dirname(d)) dirs.push(path.join(d, 'gcdAbyss', 'docs', 'art', 'tripo'), path.join(d, 'docs', 'art', 'tripo'));
  glb = dirs.map((d) => path.join(d, FILE)).find((f) => existsSync(f));
}
if (!glb) throw new Error(`no .glb given and no docs/art/tripo/${FILE}`);
const candidates = [
  process.env.BLENDER,
  'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const dims = path.join(os.tmpdir(), `gcd-tripo-fox-dims-${process.pid}.json`);
await fs.writeFile(dims, JSON.stringify({ DIM, BODY }));
const out = path.join(root, 'src', 'entities', 'enemies', 'thousandFox', 'tripoParts.js');
const rest = args.filter((a) => a !== glb);
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_fox.py'), '--', dims, glb, out, ...rest], { stdio: 'inherit' });
await fs.rm(dims, { force: true });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
