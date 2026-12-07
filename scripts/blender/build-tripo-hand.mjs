// node scripts/blender/build-tripo-hand.mjs [model.glb]
//
// Rebuilds src/entities/player/tripoHand.js: the sword hand of the segmented Tripo model (default:
// docs/art/tripo/gcdsegmentApose.glb, its own gloved fist round an empty grip) in sword space, worn by the Tripo hero's
// `sword` joint (gear/tripo.js `?tripoHand=`; scripts/blender/tripo_hand.py, in a headless Blender). The GLB itself is not
// committed: only the part it makes.
//
// Needs Blender 4.2+ on PATH, or its executable in the BLENDER environment variable.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const args = process.argv.slice(2);
let glb = args.find((a) => a.endsWith('.glb'));
if (!glb) {
  // the main checkout's copy when this is a worktree without the (untracked) model
  for (const d of [path.join(root, 'docs', 'art', 'tripo'), path.join(root, '..', 'gcdAbyss', 'docs', 'art', 'tripo'), path.join(root, '..', '..', '..', 'docs', 'art', 'tripo')]) {
    if (existsSync(path.join(d, 'gcdsegmentApose.glb'))) { glb = path.join(d, 'gcdsegmentApose.glb'); break; }
  }
}
if (!glb) throw new Error('no .glb given and no docs/art/tripo/gcdsegmentApose.glb');
const blender = [process.env.BLENDER, 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', '/Applications/Blender.app/Contents/MacOS/Blender', 'blender']
  .filter(Boolean).find((c) => c === 'blender' || existsSync(c));
const out = path.join(root, 'src', 'entities', 'player', 'tripoHand.js');
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'tripo_hand.py'), '--', glb, out], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
