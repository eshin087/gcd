#!/usr/bin/env node
// Generates candidate sound effects with the ElevenLabs Sound Effects API from a slot manifest
// (scripts/audio/elevenlabs-sfx.json), for the owner to audition and pick.
//
//   node scripts/audio/gen-elevenlabs.mjs [--manifest <file>] [--only a,b] [--takes N] [--out .sfx-gen] [--dry]
//
// Key: ELEVENLABS_API_KEY from the environment, else from .env.local / .env (gitignored; never committed).
// Each take is written to <out>/<slot>/<slot>-t<n>.mp3; a take already on disk is skipped (a rerun spends
// nothing on it), so `--takes 6` after a run of 4 makes only takes 5 and 6. <out>/designed.json lists every
// take in the format build-sfx.py --designed reads ({ files: [{ file, slot, name, idea, recipe }] }), so the
// owner's picks build with the existing script. --dry prints what would be generated and the seconds asked
// for, and calls nothing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const API = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL = 'eleven_text_to_sound_v3';
const FORMAT = 'mp3_44100_128';
const JOBS = 2; // requests at once (keeps under the plan's concurrency limit)

function args() {
  const a = { manifest: 'scripts/audio/elevenlabs-sfx.json', out: '.sfx-gen', only: null, takes: null, dry: false };
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    const k = v[i];
    if (k === '--dry') a.dry = true;
    else if (k === '--manifest') a.manifest = v[++i];
    else if (k === '--out') a.out = v[++i];
    else if (k === '--only') a.only = v[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (k === '--takes') a.takes = Math.max(1, parseInt(v[++i], 10) || 1);
    else throw new Error(`unknown argument ${k}`);
  }
  return a;
}

function apiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  for (const f of ['.env.local', '.env']) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, 'utf8').match(/^\s*ELEVENLABS_API_KEY\s*=\s*["']?([^"'\r\n]+)/m);
    if (m) return m[1].trim();
  }
  return null;
}

async function generate(key, job) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${API}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: job.text, model_id: MODEL, duration_seconds: job.duration, prompt_influence: job.influence }),
    });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    const body = (await r.text()).slice(0, 400);
    if ((r.status === 429 || r.status >= 500) && attempt < 5) {
      await new Promise((res) => setTimeout(res, 2000 * attempt));
      continue;
    }
    throw new Error(`${job.slot} take ${job.n}: HTTP ${r.status} ${body}`);
  }
}

async function main() {
  const a = args();
  const man = JSON.parse(fs.readFileSync(path.resolve(ROOT, a.manifest), 'utf8'));
  const out = path.resolve(ROOT, a.out);
  const def = man.defaults || {};
  const slots = Object.entries(man.slots).filter(([s]) => !a.only || a.only.includes(s));
  if (a.only) for (const s of a.only) if (!man.slots[s]) throw new Error(`no slot ${s} in the manifest`);

  const jobs = [];
  const listed = [];
  for (const [slot, s] of slots) {
    const takes = a.takes ?? s.takes ?? def.takes ?? 4;
    for (let n = 1; n <= takes; n++) {
      const file = path.join(out, slot, `${slot}-t${n}.mp3`);
      // `prompts`: one per new take in turn (variety inside one round), else the slot's `prompt`
      const prompt = Array.isArray(s.prompts) && s.prompts.length ? s.prompts[(n - 1) % s.prompts.length] : s.prompt;
      const text = man.style && !s.raw ? `${prompt}. ${man.style}` : prompt;
      const job = { slot, n, file, prompt, text, duration: s.duration ?? null, influence: s.prompt_influence ?? def.prompt_influence ?? 0.3 };
      listed.push(job);
      if (!fs.existsSync(file)) jobs.push(job);
    }
  }
  const secs = jobs.reduce((t, j) => t + (j.duration ?? 0), 0);
  console.log(`${listed.length} takes listed, ${jobs.length} to generate (${secs.toFixed(1)} s of audio asked for, model ${MODEL})`);
  if (a.dry) {
    for (const j of jobs) console.log(`  ${j.slot} t${j.n}  ${j.duration ?? 'auto'} s`);
    return;
  }
  const key = apiKey();
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set (environment, .env.local or .env)');

  let done = 0, failed = 0;
  const queue = jobs.slice();
  await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
    for (let j; (j = queue.shift()); ) {
      try {
        const buf = await generate(key, j);
        fs.mkdirSync(path.dirname(j.file), { recursive: true });
        fs.writeFileSync(j.file, buf);
        // the take's own recipe beside it (a later round may change the slot's prompt)
        fs.writeFileSync(j.file.replace(/\.mp3$/, '.json'), JSON.stringify({ prompt: j.prompt, text: j.text, duration: j.duration, influence: j.influence, model: MODEL, round: man.round ?? 1, at: new Date().toISOString() }, null, 1) + '\n');
        console.log(`  ok   ${path.relative(ROOT, j.file)} (${(buf.length / 1024).toFixed(0)} KB)  [${++done}/${jobs.length}]`);
      } catch (e) {
        failed++;
        console.error(`  FAIL ${e.message}`);
      }
    }
  }));

  // every take on disk, in the designed-manifest format build-sfx.py reads
  fs.mkdirSync(out, { recursive: true });
  const meta = (j) => {
    try { return JSON.parse(fs.readFileSync(j.file.replace(/\.mp3$/, '.json'), 'utf8')); } catch { return null; }
  };
  const files = listed.filter((j) => fs.existsSync(j.file)).map((j) => {
    const m = meta(j) || { prompt: j.prompt, duration: j.duration, influence: j.influence, model: MODEL };
    return {
      file: path.relative(out, j.file).replaceAll('\\', '/'),
      slot: j.slot,
      name: `${j.slot}-t${j.n}`,
      idea: `ElevenLabs sound effect: ${m.prompt}`,
      recipe: `ElevenLabs ${m.model}, ${m.duration ?? 'auto'} s, prompt influence ${m.influence}`,
    };
  });
  fs.writeFileSync(path.join(out, 'designed.json'), JSON.stringify({ files }, null, 2) + '\n');
  console.log(`${done} generated, ${failed} failed; ${files.length} takes listed in ${path.relative(ROOT, path.join(out, 'designed.json'))}`);
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
