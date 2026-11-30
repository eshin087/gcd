// The Vercel build gate (scripts/vercel-ignore.mjs, vercel.json's ignoreCommand): a branch push builds
// only when its commit message asks ("[preview]"); main deploys unless the commit is docs / tests only.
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
const never = () => {
  throw new Error('a branch push must not read the diff');
};
const cases = [
  ['a branch push of code', { ref: 'player/hero-run-arms', message: 'player: the run', isDocsOnly: never }, false],
  ['a branch whose name holds an old trigger word', { ref: 'player/slash-playtest', message: 'player: animation and motion', isDocsOnly: never }, false],
  ['a merge of main into a branch', { ref: 'player/x', message: "Merge branch 'main' into player/x", isDocsOnly: never }, false],
  ['a branch push that asks', { ref: 'player/x', message: 'chore: preview [preview]', isDocsOnly: never }, true],
  ['a branch push that asks in its body', { ref: 'player/x', message: 'player: the run\n\nfor the phone [preview]', isDocsOnly: never }, true],
  ['main, the game changed', { ref: 'main', message: 'player: the run (#1)', isDocsOnly: () => false }, true],
  ['main, docs only', { ref: 'main', message: 'docs: the log (#2)', isDocsOnly: () => true }, false],
  ['main, docs only, the message says [preview]', { ref: 'main', message: 'docs: x [preview] (#3)', isDocsOnly: () => true }, false],
  ['no branch given, the game changed (as before the gate)', { ref: '', message: '', isDocsOnly: () => false }, true],
  ['no branch given, docs only', { ref: '', message: '', isDocsOnly: () => true }, false],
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
const main = run({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_COMMIT_MESSAGE: 'x' });
check(main.status === 0 || main.status === 1, `the command answers for main (exit ${main.status})`);

// vercel.json runs it
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
check(cfg.ignoreCommand === 'node scripts/vercel-ignore.mjs', `vercel.json's ignoreCommand runs the gate (got ${JSON.stringify(cfg.ignoreCommand)})`);

if (fails.length) {
  console.error(`gatecheck: ${fails.length} failed`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`gatecheck: ok (${cases.length} cases, the command, vercel.json)`);
