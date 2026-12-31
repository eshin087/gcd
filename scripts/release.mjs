// Deploy live's release (ADR-auto-version; .github/workflows/deploy-live.yml runs it on main).
//
//   node scripts/release.mjs                     what it would release (writes and pushes nothing)
//   node scripts/release.mjs --push              release HEAD
//     --remote <name>  (origin)   --live <branch>  (live)   --notes <file>  the release's notes
//     --tag-prefix <p> (v)        a rehearsal's tag, e.g. rehearsal-v: not a version tag
//
// 1. Changes are waiting: tag HEAD with the version they make. None: the last version is deployed again.
// 2. Make the commit `live` gets: HEAD's tree with release.json added (the version, main's commit and
//    which changes came in which release), because Vercel's clone has no tags. main never holds it.
// 3. Push both in one step, or neither.
// Pressed again on the same main it makes the very same commit (its date and author are HEAD's), so a
// release that failed half way is finished and nothing is released or built twice.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import { RELEASE_FILE, git, versionInfo } from './version.mjs';
import { readHistory } from './history.mjs';

const MAX_NOTES = 120000; // (GitHub refuses a release body over 125,000 characters)

/** The GitHub Release's text: the player-facing notes of its changes, the big ones first. */
export function releaseNotes(changes) {
  const part = (title, list) => (list.length ? [`## ${title}`, '', ...list.flatMap((c) => [`**${c.title}**`, ...c.notes.map((n) => `- ${n}`), ''])] : []);
  const text = [
    ...part('New', changes.filter((c) => c.bump === 'minor' || c.bump === 'major')),
    ...part('Fixes and polish', changes.filter((c) => c.bump === 'patch')),
    ...part('Also in this version', changes.filter((c) => !c.bump)), // (from before a change said its size)
  ].join('\n').trim();
  if (text.length <= MAX_NOTES) return `${text || 'The same version, deployed again.'}\n`;
  return `${text.slice(0, text.lastIndexOf('\n', MAX_NOTES))}\n\nThe rest is in the game's WHAT'S NEW list.\n`;
}

export function release(root, { push = false, remote = 'origin', live = 'live', tagPrefix = 'v' } = {}) {
  if (fs.existsSync(path.join(root, RELEASE_FILE))) throw new Error(`${RELEASE_FILE} is here: this is the live branch, release from main`);
  if (git(root, ['rev-parse', '--is-shallow-repository']) === 'true') throw new Error('a shallow clone: the release needs the whole history and its tags');
  const { changes, errors } = readHistory(root);
  if (errors.length) throw new Error(`fix changes/ and the history files first:\n  ${errors.join('\n  ')}`);
  const info = versionInfo(root, changes);
  if (!info.known) throw new Error('no release tags here: git fetch --tags');
  const version = info.next;
  const isNew = info.pending.length > 0;
  const fresh = isNew ? info.pending : info.groups.find((g) => g.version === version)?.changes ?? [];
  const result = { version, isNew, bump: info.bump, count: fresh.length, tag: `${tagPrefix}${version}`, notes: releaseNotes(fresh), commit: null };
  if (!push) return result;

  const head = git(root, ['rev-parse', 'HEAD']);
  if (isNew) git(root, ['tag', '-a', result.tag, '-m', `gcd ${version}`, head]);
  const date = isNew ? git(root, ['for-each-ref', '--format=%(creatordate:short)', `refs/tags/${result.tag}`]) : null;
  const releases = isNew ? [...info.releases, { version, date, files: fresh.map((c) => c.file.replace(/^changes\//, '')).sort() }] : info.releases.map((r) => ({ ...r, files: [...r.files].sort() }));

  // the commit, made beside the checkout (an index of its own), so nothing in the folder moves
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-release-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, 'index') };
    git(root, ['read-tree', head], { env });
    const blob = git(root, ['hash-object', '-w', '--stdin'], { input: `${JSON.stringify({ version, commit: head, releases }, null, 1)}\n` });
    git(root, ['update-index', '--add', '--cacheinfo', `100644,${blob},${RELEASE_FILE}`], { env });
    const tree = git(root, ['write-tree'], { env });
    const [an, ae, ad, cd] = git(root, ['log', '-1', '--format=%an%n%ae%n%aI%n%cI', head]).split('\n');
    result.commit = git(root, ['commit-tree', tree, '-p', head, '-m', `gcd ${version}`], {
      env: { ...env, GIT_AUTHOR_NAME: an, GIT_AUTHOR_EMAIL: ae, GIT_AUTHOR_DATE: ad, GIT_COMMITTER_NAME: an, GIT_COMMITTER_EMAIL: ae, GIT_COMMITTER_DATE: cd },
    });
    git(root, ['push', '--atomic', remote, `+${result.commit}:refs/heads/${live}`, ...(isNew ? [`refs/tags/${result.tag}`] : [])]);
  } catch (e) {
    if (isNew) git(root, ['tag', '-d', result.tag]); // (not pushed: the next try makes it again)
    throw e;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
  const argv = process.argv.slice(2);
  const opt = (name) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
  const push = argv.includes('--push');
  const r = release(root, { push, remote: opt('remote'), live: opt('live'), tagPrefix: opt('tag-prefix') });
  if (opt('notes')) fs.writeFileSync(opt('notes'), r.notes);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${r.version}\ntag=${r.tag}\n`);
  const what = r.isNew ? `${r.version}: ${r.count} change(s), the biggest a ${r.bump}` : `${r.version} again (no change since)`;
  console.log(push ? `released ${what}; live is ${r.commit.slice(0, 8)}` : `would release ${what}`);
}
