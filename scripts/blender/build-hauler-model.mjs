// node scripts/blender/build-hauler-model.mjs
//
// Rebuilds src/entities/enemies/hauler/haulerModel.js: the Hauler's robot, modelled from scratch after the owner's
// sheet (ADR-hauler-sheet-body; the `?haulerBody=model` option). scripts/blender/hauler_outlines.py traces the sheet into outlines (it needs Python with
// opencv; its output, hauler_outlines.json, is committed); scripts/blender/hauler_robot.py models the robot from them
// in a headless Blender and writes the packed vertex data that hauler/body.js hangs on the rig (`?haulerBody=model`).
// `--render DIR` also writes its plain renders (front, side, back, three-quarter) for review.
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
const out = path.join(root, 'src', 'entities', 'enemies', 'hauler', 'haulerModel.js');
const extra = process.argv.includes('--render') ? ['--render', process.argv[process.argv.indexOf('--render') + 1]] : [];
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'hauler_robot.py'), '--', '--js', out, ...extra], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
