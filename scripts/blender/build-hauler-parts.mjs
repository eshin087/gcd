// node scripts/blender/build-hauler-parts.mjs
//
// Rebuilds src/entities/enemies/hauler/haulerParts.js: the Hauler's sculpted robot armour after the owner's sheet
// (ADR-hauler-sheet-body), modelled by scripts/blender/hauler_parts.py in a headless Blender and written out as packed
// vertex data that hauler/body.js hangs on the rig's joints (`?haulerBody=sheet`).
//
// Needs Blender 4.2+ on PATH, or its executable in the BLENDER environment variable.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const candidates = [
  process.env.BLENDER,
  'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((c) => c === 'blender' || existsSync(c));
const out = path.join(root, 'src', 'entities', 'enemies', 'hauler', 'haulerParts.js');
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'hauler_parts.py'), '--', out], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
