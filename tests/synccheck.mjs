// Real Git in an isolated temp directory. No network, user identity or game checkout needed.
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const project = resolve(process.argv[2] ?? '.');
const script = join(project, 'scripts/gcd-sync.mjs');
const temp = mkdtempSync(join(tmpdir(), 'gcd sync-'));
const upstream = join(temp, 'upstream');
const repo = join(temp, 'game');
const home = join(temp, 'codex');
const env = { ...process.env, CODEX_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(temp, 'empty'),
  GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_CONFIG_COUNT',
  'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) delete env[name];
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', windowsHide: true }).trim();
const put = (dir, file, value = 'changed\n') => writeFileSync(join(dir, file), value);
function run(cwd, args = [], code = 0) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.equal(r.status, code, String(r.error ?? '') + r.stderr + r.stdout);
  assert.equal(r.stderr, '');
  const line = r.stdout.trim();
  assert.ok(!line.includes('\n'), line);
  return line;
}

try {
  for (const file of ['.claude/settings.json', '.codex/hooks.json']) {
    const [hook] = JSON.parse(readFileSync(join(project, file), 'utf8')).hooks.SessionStart[0].hooks;
    assert.match([hook.command, ...(hook.args || [])].join(' '), /scripts\/gcd-sync\.mjs"? --hook$/);
    assert.ok(hook.timeout > 5 && hook.timeout <= 10);
  }
  git(temp, 'init', '-q', '-b', 'main', upstream);
  for (const name of ['shared file', 'old', 'staged', 'local']) put(upstream, name, 'start\n');
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-qm', 'start');
  git(temp, 'clone', '-q', '--no-local', upstream, repo);
  const start = git(repo, 'rev-parse', 'HEAD');
  const metadata = join(repo, '.git');
  const stamp = join(metadata, 'gcd-sync.last');
  const lock = join(metadata, 'gcd-sync.lock');
  const hook = ['--hook-for', repo, '.claude/settings.json'];
  assert.equal(run(upstream, hook), '');
  assert.match(run(repo, hook), /0 behind, 0 ahead.*fetched.*Read CLAUDE/);

  // Upstream advances during the cache window. Both agents must still get the new tip.
  for (const name of ['shared file', 'old', 'staged', 'local', 'new file']) put(upstream, name, 'upstream\n');
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-qm', 'advance');
  git(upstream, 'branch', 'other');
  git(upstream, 'tag', 'new-tag');
  const tip = git(upstream, 'rev-parse', 'HEAD');
  assert.match(run(repo), /cached/);
  const codex = join(home, 'worktrees', 'fresh', 'game');
  const claude = join(repo, '.claude', 'worktrees', 'second');
  assert.match(run(repo, ['worktree', 'fresh', '--codex']), new RegExp(tip));
  assert.match(run(codex, ['worktree', 'second', '--claude']), new RegExp(tip));
  assert.equal(git(repo, 'rev-parse', 'HEAD'), start);
  for (const [dir, name] of [[codex, 'codex/fresh'], [claude, 'claude/second']]) {
    assert.equal(git(dir, 'rev-parse', 'HEAD'), tip);
    assert.equal(git(dir, 'branch', '--show-current'), name);
    assert.equal(git(dir, 'for-each-ref', '--format=%(upstream)', 'refs/heads/' + name), '');
    assert.match(run(dir, ['--hook']), /cached/);
  }
  assert.equal(git(repo, 'tag'), '');
  assert.equal(git(repo, 'branch', '-r', '--list', 'origin/other'), '');
  assert.match(run(repo, ['worktree', '../bad'], 2), /usage/);
  assert.match(run(repo, ['worktree', 'fresh', '--codex'], 2), /already exists/);

  put(repo, 'shared file');
  git(repo, 'mv', 'old', 'renamed');
  git(repo, 'commit', '-qam', 'local work');
  put(repo, 'staged');
  git(repo, 'add', 'staged');
  put(repo, 'staged', 'start\n'); // unstaged undo
  put(repo, 'local');
  put(repo, 'new file');
  const before = git(repo, 'status', '--porcelain');
  const head = git(repo, 'rev-parse', 'HEAD');
  const line = run(repo, ['--check']);
  assert.match(line, /1 behind, 1 ahead.*fetched.*5 overlapping/);
  for (const name of ['shared file', 'old', 'staged', 'local', 'new file']) assert.ok(line.includes('"' + name + '"'), line);
  assert.match(run(repo, ['--merge'], 2), /manual/);
  assert.equal(git(repo, 'status', '--porcelain'), before);
  assert.equal(git(repo, 'rev-parse', 'HEAD'), head);
  git(codex, 'switch', '-q', '--detach');
  assert.match(run(codex), /detached/);

  // A handoff pin belongs only to the worktree that received it, even without its source folder.
  const pinned = join(repo, '.claude', 'worktrees', 'handoff');
  assert.match(run(repo, ['worktree', 'handoff', '--claude', '--base', start.slice(0, 10)]), /pinned/);
  assert.equal(git(pinned, 'rev-parse', 'HEAD'), start);
  assert.match(run(pinned), /pinned.*skipped/);
  assert.ok(!existsSync(join(pinned, 'BASE_COMMIT')));
  put(claude, 'BASE_COMMIT', start);
  assert.match(run(claude), /pinned.*skipped/);
  assert.match(run(codex), /cached/);

  put(metadata, 'gcd-sync.lock', 'busy');
  assert.match(run(repo, ['--check'], 2), /another fetch/);
  utimesSync(lock, new Date(0), new Date(0));
  utimesSync(stamp, new Date(0), new Date(0));
  assert.match(run(codex), /fetched/);
  assert.ok(!existsSync(lock));
  git(repo, 'remote', 'set-url', 'origin', join(temp, 'missing'));
  utimesSync(stamp, new Date(0), new Date(0));
  assert.match(run(repo), /STALE.*fetch failed/);
  assert.match(run(repo, ['--check'], 2), /fetch failed/);
  assert.match(run(repo, ['worktree', 'offline', '--codex'], 2), /fetch failed/);
  assert.equal(git(repo, 'branch', '--list', 'codex/offline'), '');
  assert.ok(!existsSync(join(home, 'worktrees', 'offline')));
  assert.ok(!existsSync(lock));
  put(metadata, 'config', '[bad config');
  assert.match(run(repo, ['--hook']), /invalid Git config/);
  assert.match(run(repo, ['--check'], 2), /invalid Git config/);
  console.log('synccheck: fresh branches, cache, pins, overlaps, isolation and failure modes passed');
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
