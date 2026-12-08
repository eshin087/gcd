// node scripts/blender/build-sheath-sword.mjs [sword.glb]
//
// Rebuilds src/entities/enemies/sheathed/tripoSword.js: Lu Wusheng's Tripo sword (default: docs/art/tripo/wushengsword.glb)
// laid in sword space, split into its parts by place (scripts/blender/sheath_sword.py, in a headless Blender), for
// sheathed/tripo.js (`?wsModel=tripo`; ADR-sheath-tripo). The GLB itself is not committed: only the table it makes.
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
    if (existsSync(path.join(d, 'wushengsword.glb'))) { glb = path.join(d, 'wushengsword.glb'); break; }
  }
}
if (!glb) throw new Error('no .glb given and no docs/art/tripo/wushengsword.glb');
const blender = [process.env.BLENDER, 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', '/Applications/Blender.app/Contents/MacOS/Blender', 'blender']
  .filter(Boolean).find((c) => c === 'blender' || existsSync(c));
const out = path.join(root, 'src', 'entities', 'enemies', 'sheathed', 'tripoSword.js');
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'sheath_sword.py'), '--', glb, out], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
