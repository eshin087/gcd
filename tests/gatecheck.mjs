// The Vercel build gate (scripts/vercel-ignore.mjs, vercel.json's ignoreCommand): a branch push, main's
// included, builds only when its commit message asks ("[preview]"); `live` (moved only by the Deploy live
// workflow) always builds (ADR-319).
// `node tests/gatecheck.mjs .`
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.');
const SCRIPT = path.join(ROOT, 'scripts', 'vercel-ignore.mjs');
const { decide } = await import(pathToFileURL(SCRIPT).href);
const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
};

// the rule itself
const cases = [
  ['a branch push of code', { ref: 'player/hero-run-arms', message: 'player: the run' }, false],
  ['a branch whose name holds an old trigger word', { ref: 'player/slash-playtest', message: 'player: animation and motion' }, false],
  ['a merge of main into a branch', { ref: 'player/x', message: "Merge branch 'main' into player/x" }, false],
  ['a branch push that asks', { ref: 'player/x', message: 'chore: preview [preview]' }, true],
  ['a branch push that asks in its body', { ref: 'player/x', message: 'player: the run\n\nfor the phone [preview]' }, true],
  ['a merge to main (the site waits for Deploy live)', { ref: 'main', message: 'player: the run (#1)' }, false],
  ['a docs merge to main', { ref: 'main', message: 'docs: the log (#2)' }, false],
  ['live, the Deploy live workflow moved it', { ref: 'live', message: 'player: the run (#1)' }, true],
  ['live, its newest commit is docs only (earlier ones may change the game)', { ref: 'live', message: 'docs: the log (#2)' }, true],
  ['no branch given (as before the gate)', { ref: '', message: '' }, true],
];
for (const [name, input, build] of cases) {
  const got = decide(input);
  check(got.build === build && typeof got.why === 'string', `${name}: ${build ? 'builds' : 'is skipped'} (got ${JSON.stringify(got)})`);
}

// the command Vercel runs: exit 0 skips, exit 1 builds
const run = (env) =>
  spawnSync(process.execPath, [SCRIPT], { cwd: ROOT, env: { ...process.env, VERCEL_GIT_COMMIT_REF: '', VERCEL_GIT_COMMIT_MESSAGE: '', ...env }, encoding: 'utf8' });
const skip = run({ VERCEL_GIT_COMMIT_REF: 'player/x', VERCEL_GIT_COMMIT_MESSAGE: 'player: the run' });
check(skip.status === 0 && /skip/.test(skip.stdout), `the command skips a branch push (exit ${skip.status})`);
const ask = run({ VERCEL_GIT_COMMIT_REF: 'player/x', VERCEL_GIT_COMMIT_MESSAGE: 'chore: preview [preview]' });
check(ask.status === 1 && /build/.test(ask.stdout), `the command builds a branch push that asks (exit ${ask.status})`);
const main = run({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_COMMIT_MESSAGE: 'player: the run (#1)' });
check(main.status === 0 && /skip/.test(main.stdout), `the command skips a merge to main (exit ${main.status})`);
const live = run({ VERCEL_GIT_COMMIT_REF: 'live', VERCEL_GIT_COMMIT_MESSAGE: 'docs: x' });
check(live.status === 1 && /build/.test(live.stdout), `the command builds live (exit ${live.status})`);

// the workflow that moves live: a button only (no schedule), main only, the ref the gate builds
const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'deploy-live.yml'), 'utf8');
check(/^\s*workflow_dispatch:/m.test(wf), 'deploy-live.yml runs from the Run workflow button');
check(!/^\s*(schedule|push|pull_request|workflow_run):/m.test(wf), "deploy-live.yml runs on nothing but the button (the owner's call: no schedule)");
check(wf.includes("github.ref == 'refs/heads/main'"), 'deploy-live.yml deploys main only');
check(/release\.mjs --push --live live\b/.test(wf), 'deploy-live.yml releases main to the live branch');
check(/fetch-depth: 0/.test(wf), 'deploy-live.yml checks out the whole history (the version comes from the tags)');

// vercel.json runs it
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
check(cfg.ignoreCommand === 'node scripts/vercel-ignore.mjs', `vercel.json's ignoreCommand runs the gate (got ${JSON.stringify(cfg.ignoreCommand)})`);

if (fails.length) {
  console.error(`gatecheck: ${fails.length} failed`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`gatecheck: ok (${cases.length} cases, the command, the Deploy live workflow, vercel.json)`);
