// node scripts/blender/build-knight-sword.mjs [sword.glb]
//
// Rebuilds src/entities/player/knightSword.js: the owner's knight sword (default: docs/art/tripo/gcdknightsword.glb) laid in the
// game's sword space, split into its parts by place and colour (scripts/blender/knight_sword.py, in a headless Blender),
// for gear/knightSword.js (`?sword=knight`). The GLB itself is not committed: only the table it makes.
//
// Needs Blender 4.2+ on PATH, or its executable in the BLENDER environment variable.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
let glb = process.argv.slice(2).find((a) => a.endsWith('.glb'));
if (!glb) {
  // the main checkout's copy when this is a worktree without the (untracked) model
  for (const d of [path.join(root, 'docs', 'art', 'tripo'), path.join(root, '..', 'gcdAbyss', 'docs', 'art', 'tripo'), path.join(root, '..', '..', '..', 'docs', 'art', 'tripo')]) {
    if (existsSync(path.join(d, 'gcdknightsword.glb'))) { glb = path.join(d, 'gcdknightsword.glb'); break; }
  }
}
if (!glb) throw new Error('no .glb given and no docs/art/tripo/gcdknightsword.glb');
const blender = [process.env.BLENDER, 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', '/Applications/Blender.app/Contents/MacOS/Blender', 'blender']
  .filter(Boolean).find((c) => c === 'blender' || existsSync(c));
const out = path.join(root, 'src', 'entities', 'player', 'knightSword.js');
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'knight_sword.py'), '--', glb, out], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
