// Keep moving: brings ONE auto-merge PR up to date with `main` at a time, so the PRs waiting behind a
// merge land one after another without anyone running `gh pr update-branch` (ADR-325).
//
// Run by .github/workflows/keep-moving.yml (on a push to main, when a CI run finishes, or by hand).
// Locally, to see what it would do without doing it: `node scripts/keep-moving.mjs --dry`
// (needs `gh` signed in; it only reads).
//
// The rule (decide(), below, is the whole of it and tests/movecheck.mjs holds it):
//   - A PR takes part when it is open, from this repo, not a draft, has auto-merge on and no `hold` label.
//   - IN FLIGHT: one of them is up to date with main and its CI is running, or green (it merges in
//     seconds). Then nothing else is updated: when it merges, main moves and every other PR is behind
//     again, and a second update would only be a wasted full CI run. A green one is waited for (a few
//     minutes at most); a running one ends this run (its finish starts the next).
//   - Otherwise the OLDEST PR (lowest number) that is behind main, green on its last CI run and has no
//     conflict is updated (a merge of main into its branch, as `gh pr update-branch`), and CI is started
//     on it with workflow_dispatch: a push by the Actions token starts no `pull_request` run.
//   - A PR whose last CI run was CANCELLED (not failed: a test share ran past its time limit on a slow
//     runner, ADR-ci-cancel-retry) is not left behind as red: CI is started on it again, up to
//     CANCEL_RETRIES times per head commit (one behind is updated first, as above). After that it is
//     skipped like a red one and needs a look.
//   - A conflicting PR gets one comment per head commit saying it needs an agent or the owner.
//   - An update GitHub refuses (main changed a workflow file, which the Actions token may not push)
//     gets one comment per head commit asking for a hand update, and the next PR is tried.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const MARK = 'keep-moving'; // the hidden marker in the bot's comments: <!-- keep-moving:<kind>:<sha> -->
export const BASE = 'main';
export const CI_WORKFLOW = 'ci.yml';
export const WAIT_MERGE_S = 180;
export const CANCEL_RETRIES = 2; // fresh CI runs the bot starts on one head commit whose runs were cancelled // how long a green, up-to-date PR is waited for before it counts as stuck

// prs: [{ number, draft, crossRepo, auto, hold, mergeable: 'MERGEABLE'|'CONFLICTING'|'UNKNOWN',
//         behind: commits of main the branch lacks (null: unknown),
//         ci: 'green'|'red'|'cancelled'|'running'|'none', cancels: cancelled CI runs on its head commit }]
// stuck: numbers of PRs that were green and up to date but did not merge when waited for.
// Returns { inFlight, candidates, reruns, conflicts, skipped }: in flight first by number, candidates and
// reruns (up to date, CI cancelled: start CI again, no update) oldest first.
export function decide(prs, stuck = []) {
  const inFlight = [];
  const candidates = [];
  const reruns = [];
  const conflicts = [];
  const skipped = [];
  for (const p of [...prs].sort((a, b) => a.number - b.number)) {
    const skip = (why) => skipped.push({ number: p.number, why });
    if (p.crossRepo) { skip('from a fork'); continue; }
    if (p.draft) { skip('draft'); continue; }
    if (!p.auto) { skip('auto-merge off'); continue; }
    if (p.hold) { skip('hold label'); continue; }
    if (p.mergeable === 'CONFLICTING') { conflicts.push(p.number); continue; }
    if (p.behind == null || p.mergeable !== 'MERGEABLE') { skip('mergeability not known yet'); continue; }
    const retry = p.ci === 'cancelled' && (p.cancels || 0) <= CANCEL_RETRIES;
    if (p.ci === 'cancelled' && !retry) { skip(`CI cancelled ${p.cancels} times on this commit: needs a look`); continue; }
    if (p.behind === 0) {
      if (retry) reruns.push(p.number);
      else if ((p.ci === 'running' || p.ci === 'green') && !stuck.includes(p.number)) inFlight.push({ number: p.number, ci: p.ci });
      else skip(p.ci === 'green' ? 'up to date and green but did not merge' : `up to date, CI ${p.ci}`);
      continue;
    }
    if (p.ci !== 'green' && !retry) { skip(`behind, but its last CI run is ${p.ci}`); continue; }
    candidates.push(p.number);
  }
  return { inFlight, candidates, reruns, conflicts, skipped };
}

// The state of a head commit from its CI runs: the newest run decides. A `pull_request` run started by the
// Actions bot is a ghost: the bot's own update of a branch leaves one that fails at once with no jobs
// ("a workflow file issue", seen on #262), and it says nothing about the code; the dispatched run does.
export const BOT = 'github-actions[bot]';
export function ciState(runs) {
  const real = (runs || []).filter((r) => !(r.event === 'pull_request' && r.actor === BOT));
  if (!real.length) return 'none';
  const last = [...real].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  if (last.status !== 'completed') return 'running';
  if (last.conclusion === 'success') return 'green';
  // cancelled with no newer run on the same commit: nothing superseded it (a new push is a new commit), so a
  // share ran out of time or someone pressed Cancel. Worth one more run, not the same as a failed test.
  return last.conclusion === 'cancelled' || last.conclusion === 'timed_out' ? 'cancelled' : 'red';
}

// how many real CI runs on a head commit ended cancelled (the bot's retries stop at CANCEL_RETRIES)
export function cancelCount(runs) {
  return (runs || []).filter((r) => !(r.event === 'pull_request' && r.actor === BOT) && r.status === 'completed' && (r.conclusion === 'cancelled' || r.conclusion === 'timed_out')).length;
}

// ---- talking to GitHub (only when run, not when imported by the test) ----

const DRY = process.argv.includes('--dry');
const REPO = process.env.GITHUB_REPOSITORY || '';
const lines = [];
const say = (s) => {
  console.log(s);
  lines.push(s);
};
const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const api = (path, ...rest) => gh(['api', path, ...rest]);
const json = (s) => (s ? JSON.parse(s) : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errText = (e) => String(e?.stderr || e?.message || e).trim().split('\n').slice(-3).join(' ');

async function gather(repo) {
  const fields = 'number,title,isDraft,isCrossRepository,autoMergeRequest,labels,mergeable,headRefName,headRefOid';
  let list = json(gh(['pr', 'list', '--repo', repo, '--state', 'open', '--base', BASE, '--limit', '100', '--json', fields]));
  // GitHub works out mergeability lazily: ask again for the ones it has not yet
  for (let i = 0; i < 4 && list.some((p) => p.mergeable === 'UNKNOWN' && !p.isDraft); i++) {
    await sleep(5000);
    list = json(gh(['pr', 'list', '--repo', repo, '--state', 'open', '--base', BASE, '--limit', '100', '--json', fields]));
  }
  const prs = [];
  for (const p of list) {
    const pr = {
      number: p.number,
      title: p.title,
      branch: p.headRefName,
      sha: p.headRefOid,
      draft: p.isDraft,
      crossRepo: p.isCrossRepository,
      auto: !!p.autoMergeRequest,
      hold: (p.labels || []).some((l) => l.name === 'hold'),
      mergeable: p.mergeable,
      behind: null,
      ci: 'none',
      cancels: 0,
    };
    if (!pr.draft && !pr.crossRepo && pr.auto && !pr.hold && pr.mergeable === 'MERGEABLE') {
      pr.behind = Number(api(`repos/${repo}/compare/${BASE}...${pr.sha}`, '--jq', '.behind_by'));
      const runs = json(api(`repos/${repo}/actions/workflows/${CI_WORKFLOW}/runs?head_sha=${pr.sha}&per_page=20`, '--jq', '.workflow_runs | map({status, conclusion, created_at, event, actor: .triggering_actor.login})'));
      pr.ci = ciState(runs);
      pr.cancels = cancelCount(runs);
    }
    prs.push(pr);
  }
  return prs;
}

// one comment per PR, head commit and kind: the marker says whether it was already left
function commentOnce(repo, pr, kind, body) {
  const marker = `<!-- ${MARK}:${kind}:${pr.sha} -->`;
  const bodies = api(`repos/${repo}/issues/${pr.number}/comments?per_page=100`, '--paginate', '--jq', '.[].body');
  if (bodies.includes(marker)) return say(`#${pr.number}: ${kind} note already left for ${pr.sha.slice(0, 7)}`);
  if (DRY) return say(`#${pr.number}: would leave a ${kind} note`);
  gh(['api', `repos/${repo}/issues/${pr.number}/comments`, '--input', '-'], JSON.stringify({ body: `${body}\n\n${marker}` }));
  say(`#${pr.number}: left a ${kind} note`);
}

const CONFLICT_NOTE = (n) =>
  `**Keep moving** (the bot that brings auto-merge PRs up to date with \`main\` one at a time, ADR-325) skipped this PR: ` +
  `**it conflicts with \`main\`**, and a conflict needs an agent or the owner. Merge \`main\` into the branch and resolve it ` +
  `(\`git fetch origin && git merge origin/main\`, fix, commit, push): CI runs on that push and the PR merges by itself when green. ` +
  `(One note per head commit.)`;
const FAILED_NOTE = (n, err) =>
  `**Keep moving** (ADR-325) could not bring this PR up to date with \`main\`: GitHub refused the update (${err.replace(/`/g, "'")}). ` +
  `When \`main\` changed a file under \`.github/workflows/\`, the bot's token may not push it into a branch. ` +
  `Bring it up to date as yourself, once: \`gh pr update-branch ${n}\` (its CI runs and it merges when green). (One note per head commit.)`;

async function waitMerged(repo, n) {
  const until = Date.now() + WAIT_MERGE_S * 1000;
  while (Date.now() < until) {
    const s = json(gh(['pr', 'view', String(n), '--repo', repo, '--json', 'state'])).state;
    if (s !== 'OPEN') return s;
    await sleep(10000);
  }
  return 'OPEN';
}

async function update(repo, pr) {
  if (DRY) return say(`#${pr.number}: would update ${pr.branch} with ${BASE} and start CI on it`), true;
  try {
    gh(['api', '-X', 'PUT', `repos/${repo}/pulls/${pr.number}/update-branch`, '-f', `expected_head_sha=${pr.sha}`]);
  } catch (e) {
    const err = errText(e);
    say(`#${pr.number}: update refused: ${err}`);
    commentOnce(repo, pr, 'failed', FAILED_NOTE(pr.number, err));
    return false;
  }
  // the update is made in the background: wait for the branch to move before CI is started on it
  let sha = pr.sha;
  for (let i = 0; i < 18 && sha === pr.sha; i++) {
    await sleep(5000);
    sha = api(`repos/${repo}/git/ref/heads/${pr.branch}`, '--jq', '.object.sha');
  }
  if (sha === pr.sha) {
    say(`#${pr.number}: the branch did not move within 90 s`);
    commentOnce(repo, pr, 'failed', FAILED_NOTE(pr.number, 'the update never landed'));
    return false;
  }
  gh(['workflow', 'run', CI_WORKFLOW, '--repo', repo, '--ref', pr.branch, '-f', `pr=${pr.number}`]);
  say(`#${pr.number}: updated ${pr.branch} ${pr.sha.slice(0, 7)} → ${sha.slice(0, 7)} with ${BASE}; CI started (workflow_dispatch)`);
  return true;
}

// up to date, CI cancelled: start CI on it again (no update needed)
function rerun(repo, pr) {
  if (DRY) return say(`#${pr.number}: would start CI again (its last run was cancelled, ${pr.cancels} so far)`), true;
  try {
    gh(['workflow', 'run', CI_WORKFLOW, '--repo', repo, '--ref', pr.branch, '-f', `pr=${pr.number}`]);
  } catch (e) {
    say(`#${pr.number}: could not start CI again: ${errText(e)}`);
    return false;
  }
  say(`#${pr.number}: its last CI run was cancelled (${pr.cancels} so far); CI started again (workflow_dispatch)`);
  return true;
}

async function main() {
  const repo = REPO || gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  const stuck = [];
  for (let round = 1; round <= 4; round++) {
    const prs = await gather(repo);
    const byNumber = new Map(prs.map((p) => [p.number, p]));
    const d = decide(prs, stuck);
    say(`round ${round}: ${prs.length} open · in flight ${d.inFlight.map((f) => `#${f.number} (${f.ci})`).join(' ') || 'none'} · next ${d.candidates.map((n) => `#${n}`).join(' ') || 'none'} · rerun ${d.reruns.map((n) => `#${n}`).join(' ') || 'none'} · conflicting ${d.conflicts.map((n) => `#${n}`).join(' ') || 'none'}`);
    for (const s of d.skipped) say(`  #${s.number}: ${s.why}`);
    for (const n of d.conflicts) commentOnce(repo, byNumber.get(n), 'conflict', CONFLICT_NOTE(n));

    const running = d.inFlight.find((f) => f.ci === 'running');
    if (running) return say(`#${running.number} is up to date and its CI is running: nothing else moves until it lands or fails`);
    const green = d.inFlight.find((f) => f.ci === 'green');
    if (green) {
      if (DRY) return say(`#${green.number} is up to date and green: would wait for it to merge`);
      say(`#${green.number} is up to date and green: waiting for it to merge`);
      const state = await waitMerged(repo, green.number);
      say(`#${green.number}: ${state}`);
      if (state === 'OPEN') stuck.push(green.number);
      continue; // look again: main has moved (or the stuck one no longer blocks)
    }
    // a cancelled one that is already up to date goes first: it needs only a run, not an update
    for (const n of d.reruns) if (rerun(repo, byNumber.get(n))) return;
    for (const n of d.candidates) if (await update(repo, byNumber.get(n))) return;
    return say(d.candidates.length || d.reruns.length ? 'no PR could be moved' : 'nothing to update');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    await main();
  } finally {
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['### Keep moving', '```', ...lines, '```', ''].join('\n'));
  }
}
