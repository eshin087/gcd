// Standalone so a reviewed copy outside the checkout also works from older branches.
// Only worktree creation changes a checkout. A report may update the remote ref and its cache.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const creating = args[0] === 'worktree';
const checking = args[0] === '--check';
const fallback = args[0] === '--hook-for';
const hook = fallback || args[0] === '--hook';
const target = 'refs/remotes/origin/main';
const short = (oid) => oid.slice(0, 12);
const fail = (msg) => { throw new Error(msg); };
const safe = (s) => s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '?');
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never',
  GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1' };

function git(cwd, params, timeout = 4000) {
  try {
    return execFileSync('git', params, { cwd, env, timeout, windowsHide: true, encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024 }).trimEnd();
  } catch (e) {
    const reason = e.code === 'ETIMEDOUT' ? 'timed out' :
      /bad config|invalid config/i.test(e.stderr) ? 'invalid Git config' :
      /permission denied|access is denied/i.test(e.stderr) ? 'permission denied' :
      /not a git repository/i.test(e.stderr) ? 'outside a Git repository' :
      e.code === 'ENOENT' ? 'Git unavailable' : 'failed';
    // Git errors can include private remote URLs. Keep hook output to a single safe line.
    fail('git ' + params[0] + ' ' + reason);
  }
}

function readTip(root) {
  return git(root, ['rev-parse', '--verify', target + '^{commit}']);
}

// The lock and last successful fetch belong to the common repo. FETCH_HEAD is per worktree.
// A concurrent report can use a labelled snapshot. Creation and --check require their own fetch.
function refresh(root, common, force) {
  const stamp = join(common, 'gcd-sync.last');
  const lock = join(common, 'gcd-sync.lock');
  const cached = () => {
    try {
      const age = Date.now() - statSync(stamp).mtimeMs;
      if (age < 0 || age >= 60000) return;
      const oid = readFileSync(stamp, 'utf8').trim();
      if (oid === readTip(root)) return { oid, source: 'cached ' + Math.floor(age / 1000) + 's' };
    } catch { /* no usable success record */ }
  };
  if (!force) {
    const hit = cached();
    if (hit) return hit;
  }

  try {
    // Recover an orphan left by a terminated hook, well past the fetch deadline.
    if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 60000) unlinkSync(lock);
    writeFileSync(lock, String(process.pid), { flag: 'wx' });
  } catch (e) {
    fail(e.code === 'EEXIST' ? 'another fetch is running' : 'cannot lock shared Git directory');
  }
  try {
    if (!force) {
      const hit = cached();
      if (hit) return hit;
    }
    git(root, ['fetch', '--quiet', '--no-tags', '--no-prune', '--no-recurse-submodules',
      '--no-auto-maintenance', '--no-write-fetch-head', '--refmap=', 'origin', '+refs/heads/main:' + target], 5000);
    const oid = readTip(root);
    try { writeFileSync(stamp, oid + '\n'); } catch { /* cache is optional */ }
    return { oid, source: 'fetched' };
  } finally {
    try { unlinkSync(lock); } catch { /* next session can recover an abandoned lock */ }
  }
}

function paths(root, ...params) {
  return git(root, params).split('\0').filter(Boolean);
}

function overlaps(root, base, head, oid) {
  const diff = (...refs) => paths(root, 'diff', '--no-ext-diff', '--no-textconv', '--no-renames',
    '--name-only', '-z', ...refs, '--');
  // Keep the layers separate. An unstaged undo can otherwise hide a staged change.
  const local = new Set([...diff(base, head), ...diff('--cached', head), ...diff(),
    ...paths(root, 'ls-files', '-z', '--others', '--exclude-standard')]);
  return diff(base, oid).filter((path) => local.has(path));
}

function report(root, common, privateDir) {
  const pin = [join(privateDir, 'BASE_COMMIT'), join(root, 'BASE_COMMIT')].find((p) => existsSync(p));
  if (pin) {
    const value = readFileSync(pin, 'utf8').trim();
    if (!/^[0-9a-f]{7,64}$/i.test(value)) fail('invalid BASE_COMMIT, skipped');
    console.log('gcd sync | pinned at ' + value + ' | skipped');
    return;
  }
  const head = git(root, ['rev-parse', '--verify', 'HEAD']);
  const branch = git(root, ['rev-parse', '--abbrev-ref', 'HEAD']);
  let snapshot;
  try {
    snapshot = refresh(root, common, checking);
  } catch (e) {
    if (checking) throw e;
    let oid;
    try { oid = readTip(root); } catch { fail(e.message + ', no local origin/main'); }
    snapshot = { oid, source: 'STALE, ' + e.message };
  }
  const { oid, source } = snapshot;
  const base = git(root, ['merge-base', head, oid]);
  const [ahead, behind] = git(root, ['rev-list', '--left-right', '--count', head + '...' + oid]).split(/\s+/);
  const files = behind === '0' ? [] : overlaps(root, base, head, oid);
  const label = branch === 'HEAD' ? 'detached' : safe(branch);
  let line = 'gcd sync | ' + label + '@' + short(head) + ' | ' + behind + ' behind, ' + ahead +
    ' ahead | origin/main ' + short(oid) + ' (' + source + ') | base ' + short(base) +
    ' | ' + files.length + ' overlapping file' + (files.length === 1 ? '' : 's');
  const launcher = 'node "' + fileURLToPath(import.meta.url) + '"';
  if (files.length) {
    const shown = hook ? files.slice(0, 3) : files;
    line += ' (review only) ' + shown.map((f) => JSON.stringify(safe(f))).join(', ');
    if (shown.length < files.length) line += ' … run ' + (fallback ? launcher : 'npm run sync') + ' for all';
  }
  if (fallback) {
    const agent = args[2] === '.codex/hooks.json' ? '--codex' : '--claude';
    line += ' | Read CLAUDE.md and HANDOVER.md in the task checkout. For new work use ' + launcher + ' worktree <name> ' +
      agent + ' (append --base <sha> for a pinned handoff). Leave the root checkout intact.';
  }
  console.log(line);
}

// git worktree list always puts the main checkout first, even when run from a linked checkout.
function roots(main) {
  return paths(main, 'worktree', 'list', '--porcelain', '-z')
    .filter((s) => s.startsWith('worktree ')).map((s) => resolve(s.slice(9)));
}

function create(root, common, main) {
  const [, name, ...flags] = args;
  const agent = flags[0] === '--codex' || flags[0] === '--claude' ? flags.shift().slice(2) :
    process.env.CODEX_THREAD_ID ? 'codex' : 'claude';
  const pin = flags[0] === '--base' && flags.length === 2 ? flags[1] : null;
  if (!name || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(name) || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)
    || (flags.length && !/^[0-9a-f]{7,64}$/i.test(pin ?? ''))) {
    fail('usage: npm run worktree -- <simple-name> [--codex|--claude] [--base <handoff-sha>]');
  }
  const branch = agent + '/' + name;
  const home = process.env.CODEX_HOME || join(homedir(), '.codex');
  if (agent === 'codex' && !isAbsolute(home)) fail('CODEX_HOME must be absolute');
  const dest = agent === 'codex' ? resolve(home, 'worktrees', name, basename(main)) :
    join(main, '.claude', 'worktrees', name);
  if (existsSync(dest)) fail('destination already exists: ' + dest);
  if (git(root, ['branch', '--list', branch])) fail('branch already exists: ' + branch);
  // Resolve once. A fetch by a different agent cannot move the starting point after this.
  const oid = pin ? git(root, ['rev-parse', '--verify', pin + '^{commit}']) :
    refresh(root, common, true).oid;
  git(root, ['worktree', 'add', '--no-track', '-b', branch, dest, oid], 120000);
  if (pin) {
    const marker = join(git(dest, ['rev-parse', '--absolute-git-dir']), 'BASE_COMMIT');
    try { writeFileSync(marker, oid + '\n', { flag: 'wx' }); }
    catch { fail('created ' + dest + ' but could not record its pin. Stop and inspect ' + marker); }
  }
  console.log('gcd worktree | ' + branch + ' | ' + (pin ? 'pinned ' : 'origin/main ') + oid + ' | ' + dest);
}

function main() {
  if (fallback) {
    // The optional personal hook runs a trusted standalone copy. Stay silent outside this one clone.
    // Check registration from the known checkout before invoking Git in the session directory.
    const cwd = resolve(process.cwd());
    try {
      if (!roots(args[1]).some((dir) => cwd === dir || cwd.startsWith(dir + sep))) return;
    } catch { return; } // A missing personal installation must stay silent in unrelated projects.
  } else if (!creating && (args.length > 1 || (args.length && !hook && !checking))) {
    fail('usage: npm run sync [-- --check] (merges are manual)');
  }
  const [root, common, privateDir] = git(process.cwd(),
    ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir', '--absolute-git-dir']).split('\n');
  if (fallback) {
    if (realpathSync(common) !== realpathSync(join(args[1], '.git'))) return;
    if (existsSync(join(root, 'scripts/gcd-sync.mjs')) && existsSync(join(root, args[2]))) return;
  }
  if (creating) create(root, common, roots(root)[0]);
  else report(root, common, privateDir);
}

try {
  main();
} catch (e) {
  console.log('gcd sync | ' + safe(e.message) + ' | ' + (creating || checking ? 'stopped' : 'skipped'));
  if (!hook && args.length) process.exitCode = 2;
}
