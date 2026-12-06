// node scripts/blender/build-tripo-hauler.mjs [model.glb] [--report out.json] [--render DIR]
//
// Rebuilds src/entities/enemies/hauler/tripoParts.js: the rigged Tripo AI robot (default docs/art/tripo/transformerbase.glb)
// cut into rigid parts on its own bones by its skin weights, with its clips (scripts/blender/tripo_hauler.py, in a headless
// Blender), worn by `?haulerBody=tripo` (hauler/tripo.js). The GLB itself is not committed: only the parts it makes.
// Needs Blender 4.2+ on PATH, or its executable in the BLENDER environment variable.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const args = process.argv.slice(2);
const NAME = 'transformerbase.glb';
let glb = args.find((a) => a.endsWith('.glb'));
if (!glb) {
  // (the main checkout's copy when this is a worktree without the untracked model)
  const dirs = [path.join(root, 'docs', 'art', 'tripo'), path.resolve(root, '..', '..', '..', 'docs', 'art', 'tripo'), path.join(root, '..', 'gcdAbyss', 'docs', 'art', 'tripo')];
  for (const d of dirs) if (existsSync(path.join(d, NAME))) { glb = path.join(d, NAME); break; }
}
if (!glb) throw new Error(`no .glb given and no docs/art/tripo/${NAME}`);
const candidates = [process.env.BLENDER, 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', '/Applications/Blender.app/Contents/MacOS/Blender', 'blender'].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const out = path.join(root, 'src', 'entities', 'enemies', 'hauler', 'tripoParts.js');
const rest = args.filter((a) => a !== glb);
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_hauler.py'), '--', glb, out, ...rest], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
