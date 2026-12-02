// The Keep moving bot (scripts/keep-moving.mjs, .github/workflows/keep-moving.yml; ADR-325): which PR it
// brings up to date with main, and the shape of the workflows it relies on (ci.yml accepts its dispatch).
// `node tests/movecheck.mjs .`
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.');
const { decide, ciState, cancelCount, CANCEL_RETRIES } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'keep-moving.mjs')).href);
const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
};

// a PR that takes part, behind and green, unless a case says otherwise
const pr = (number, o = {}) => ({ number, draft: false, crossRepo: false, auto: true, hold: false, mergeable: 'MERGEABLE', behind: 2, ci: 'green', ...o });
const cases = [
  ['the oldest behind green PR moves first', [pr(12), pr(10), pr(11)], { candidates: [10, 11, 12], inFlight: [] }],
  ['one up to date with CI running holds the rest', [pr(10), pr(11, { behind: 0, ci: 'running' })], { candidates: [10], inFlight: [11] }],
  ['one up to date and green (about to merge) holds the rest', [pr(10), pr(11, { behind: 0 })], { inFlight: [11] }],
  ['up to date and red holds nothing', [pr(10), pr(11, { behind: 0, ci: 'red' })], { candidates: [10], inFlight: [] }],
  ['a stuck green one holds nothing', [pr(10), pr(11, { behind: 0 })], { candidates: [10], inFlight: [] }, [11]],
  ['behind and red is left to its author', [pr(10, { ci: 'red' }), pr(11, { ci: 'running' }), pr(12, { ci: 'none' })], { candidates: [], inFlight: [] }],
  ['draft, hold, auto-merge off and forks are left alone', [pr(1, { draft: true }), pr(2, { hold: true }), pr(3, { auto: false }), pr(4, { crossRepo: true }), pr(5, { draft: true, behind: 0, ci: 'running' })], { candidates: [], inFlight: [], conflicts: [] }],
  ['a conflict is noted, not updated', [pr(10, { mergeable: 'CONFLICTING', behind: null }), pr(11)], { candidates: [11], conflicts: [10] }],
  ['a draft conflict is not noted', [pr(10, { mergeable: 'CONFLICTING', draft: true })], { conflicts: [] }],
  ['up to date and cancelled: run CI again', [pr(10), pr(11, { behind: 0, ci: 'cancelled', cancels: 1 })], { reruns: [11], candidates: [10], inFlight: [] }],
  ['behind and cancelled: update it like a green one', [pr(10, { ci: 'cancelled', cancels: 1 })], { candidates: [10], reruns: [] }],
  ['cancelled too often: left for a look', [pr(10, { ci: 'cancelled', cancels: CANCEL_RETRIES + 1 }), pr(11, { behind: 0, ci: 'cancelled', cancels: CANCEL_RETRIES + 1 })], { candidates: [], reruns: [], inFlight: [] }],
  ['a cancelled draft is left alone', [pr(10, { draft: true, behind: 0, ci: 'cancelled', cancels: 1 })], { reruns: [] }],
  ['mergeability not known yet: wait', [pr(10, { mergeable: 'UNKNOWN', behind: null })], { candidates: [] }],
];
for (const [name, prs, want, stuck] of cases) {
  const got = decide(prs, stuck);
  const nums = { ...got, inFlight: got.inFlight.map((f) => f.number) };
  for (const k of Object.keys(want)) check(JSON.stringify(nums[k]) === JSON.stringify(want[k]), `${name}: ${k} ${JSON.stringify(want[k])} (got ${JSON.stringify(nums[k])})`);
}

// a head commit's CI: the newest run decides
const run = (t, status, conclusion = null) => ({ created_at: `2026-11-30T10:0${t}:00Z`, status, conclusion });
check(ciState([]) === 'none', 'no CI run: none');
check(ciState([run(1, 'completed', 'failure'), run(2, 'completed', 'success')]) === 'green', 'a newer green run wins');
check(ciState([run(2, 'completed', 'success'), run(1, 'completed', 'failure')]) === 'green', 'order of the list does not matter');
check(ciState([run(1, 'completed', 'success'), run(2, 'in_progress')]) === 'running', 'a newer run in progress: running');
check(ciState([run(1, 'completed', 'cancelled')]) === 'cancelled', 'a cancelled run is not green, and not red either');
check(ciState([run(1, 'completed', 'timed_out')]) === 'cancelled', 'a timed-out run counts as cancelled');
check(ciState([run(1, 'completed', 'cancelled'), run(2, 'in_progress')]) === 'running', 'a cancelled run with a newer one running: running');
check(ciState([run(1, 'completed', 'cancelled'), run(2, 'completed', 'failure')]) === 'red', 'a newer red run after a cancel: red');
check(cancelCount([run(1, 'completed', 'cancelled'), run(2, 'completed', 'cancelled'), run(3, 'completed', 'success'), { ...run(4, 'completed', 'cancelled'), event: 'pull_request', actor: 'github-actions[bot]' }]) === 2, "cancelCount counts the real cancelled runs, not the bot's ghost");
const ghost = { ...run(3, 'completed', 'failure'), event: 'pull_request', actor: 'github-actions[bot]' };
check(ciState([run(2, 'completed', 'success'), ghost]) === 'green', "the bot's ghost pull_request run (no jobs, failed) is ignored");
check(ciState([ghost]) === 'none', 'only a ghost run: no CI yet');
check(ciState([{ ...run(3, 'completed', 'failure'), event: 'pull_request', actor: 'someone' }, run(2, 'completed', 'success')]) === 'red', "a person's pull_request run counts");

// the workflows
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const km = read('.github/workflows/keep-moving.yml');
const ci = read('.github/workflows/ci.yml');
check(/^\s*push:\s*\n\s*branches: \[main\]/m.test(km), 'keep-moving runs when main moves');
check(/workflow_run:\s*\n\s*workflows: \[CI\]/m.test(km) && /^name: CI$/m.test(ci), 'keep-moving runs when a CI run finishes (the workflow named CI)');
check(/group: keep-moving\s*\n\s*cancel-in-progress: false/.test(km), 'keep-moving runs one at a time');
check(/^permissions: \{\}/m.test(km), 'keep-moving grants nothing by default');
check(!/workflow_run\.conclusion != 'cancelled'/.test(km), 'a cancelled CI run wakes keep-moving (that PR may need its run again)');
{
  const t = ci.match(/\n  tests:[\s\S]*?timeout-minutes: (\d+)/);
  check(t && Number(t[1]) >= 30, 'the test shares get at least 30 minutes (share 4 takes up to ~16; at 20 a slow runner timed out)');
}
check(!/pull_request_target/.test(km), 'keep-moving never runs on a PR event with a write token');
check(/ref: main/.test(km) && /sparse-checkout: scripts\/keep-moving\.mjs/.test(km), "keep-moving runs main's script only, never a PR's code");
check(/^\s*workflow_dispatch:\s*\n\s*inputs:\s*\n\s*pr:/m.test(ci), 'ci.yml can be started by the bot with a PR number');
check(ci.includes('github.event.pull_request.number || inputs.pr'), "a dispatched CI run shares its PR's concurrency group");
check(/statuses: write/.test(ci) && /repos\/\$REPO\/statuses\/\$SHA/.test(ci) && /context=test-and-build/.test(ci), 'a dispatched CI run reports test-and-build as a commit status (branch protection does not read its check runs)');
check(/gh workflow run keep-moving\.yml/.test(ci) && /actions: write/.test(ci), "a dispatched CI run wakes Keep moving when it ends (the bot's own events wake nothing)");
for (const [f, text] of [['keep-moving.yml', km], ['ci.yml', ci]]) {
  for (const m of text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) check(/@[0-9a-f]{40}$/.test(m[1]), `${f}: ${m[1]} is pinned to a commit`);
}

if (fails.length) {
  console.error(`movecheck: ${fails.length} failed`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`movecheck: ok (${cases.length} cases, the CI state, the workflows)`);
