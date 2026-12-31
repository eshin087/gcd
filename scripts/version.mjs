// The game's version, worked out and never typed (ADR-auto-version).
//
// Semantic Versioning, from two things git already has:
//   - the release tags (`v0.5.0`), which only Deploy live makes (scripts/release.mjs);
//   - the files in changes/ that came after the newest tag, each saying how big it is (`bump: patch |
//     minor | major`; scripts/history.mjs parseChange).
// With changes waiting, a checkout calls itself the version they will become and how many there are:
// `0.6.0-dev.7`. With none it is the release itself, `0.5.0`.
//
// The `live` branch carries release.json (scripts/release.mjs writes it there, never on main), because
// Vercel's clone has no tags. A checkout with neither (a shallow clone, a zip) is UNKNOWN.
//
// `npm run history` prints this checkout's version, `node scripts/release.mjs` what would be released next.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** The last version cut by hand: its entries are written out in CHANGELOG.md and changelog.js. */
export const HAND_CUT = '0.4.0';
export const UNKNOWN = '0.0.0-dev';
export const RELEASE_FILE = 'release.json';
export const BUMPS = ['patch', 'minor', 'major'];

const XYZ = /^\d+\.\d+\.\d+$/;

export function compareVersions(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

export function bumpVersion(version, bump) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
  throw new Error(`bump: ${bump} is not one of ${BUMPS.join(', ')}`);
}

/** The biggest bump of a list of changes (one that says nothing, from before the rule, is a patch). */
export const biggestBump = (changes) => BUMPS[Math.max(0, ...changes.map((c) => BUMPS.indexOf(c.bump ?? 'patch')))];

export function git(root, args, opts = {}) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, ...opts });
  if (r.error || r.status !== 0) throw new Error(`git ${args[0]}: ${(r.error?.message ?? r.stderr ?? '').trim()}`);
  return r.stdout.trim();
}

const filesAt = new Map(); // a tag's commit → the changes/ files it holds (a commit never changes)

/** The releases behind HEAD, oldest first: [{ version, date, files }]; null when git cannot say. */
function taggedReleases(root) {
  let rows;
  try {
    rows = git(root, ['for-each-ref', '--merged=HEAD', '--format=%(refname:short) %(creatordate:short) %(objectname) %(*objectname)', 'refs/tags/v*']);
  } catch {
    return null;
  }
  const tags = rows
    .split('\n')
    .map((l) => l.trim().split(' '))
    .map(([name, date, object, peeled]) => ({ version: (name ?? '').slice(1), date, commit: peeled || object }))
    .filter((t) => XYZ.test(t.version) && compareVersions(t.version, HAND_CUT) >= 0)
    .sort((a, b) => compareVersions(a.version, b.version));
  if (!tags.length) return null;
  const before = new Set();
  const out = [];
  for (const t of tags) {
    if (!filesAt.has(t.commit)) {
      const names = git(root, ['ls-tree', '--name-only', t.commit, 'changes/']).split('\n');
      filesAt.set(t.commit, names.map((n) => n.replace(/^changes\//, '')).filter((n) => n.endsWith('.md') && n !== 'README.md'));
    }
    const files = filesAt.get(t.commit).filter((f) => !before.has(f));
    for (const f of files) before.add(f);
    if (t.version !== HAND_CUT) out.push({ version: t.version, date: t.date, files });
  }
  return out;
}

/** release.json, on the live branch: { version, commit, releases: [{ version, date, files }] }. */
function releaseFile(root) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/**
 * What this checkout is. `changes`: the parsed files of changes/, newest first (history.mjs).
 * → { version, known, base, next, bump, commit, releases (oldest first), pending, groups }.
 * `groups` are the changes by release, newest first: [{ version | null, date?, changes }], the ones
 * waiting (version null) on top; a release with no change left in the folder is not listed.
 */
export function versionInfo(root, changes) {
  const live = releaseFile(root);
  const releases = live?.releases ?? taggedReleases(root);
  const known = !!releases;
  const list = releases ?? [];
  const of = new Map();
  for (const r of list) for (const f of r.files) of.set(f, r.version);
  const name = (c) => c.file.replace(/^changes\//, '');
  const pending = changes.filter((c) => !of.has(name(c)));
  const base = list.at(-1)?.version ?? HAND_CUT;
  const bump = pending.length ? biggestBump(pending) : null;
  const next = bump ? bumpVersion(base, bump) : base;
  const groups = [...list].reverse().map((r) => ({ version: r.version, date: r.date, changes: changes.filter((c) => of.get(name(c)) === r.version) }));
  if (pending.length) groups.unshift({ version: null, changes: pending });
  return {
    version: !known ? UNKNOWN : bump ? `${next}-dev.${pending.length}` : base,
    known,
    base,
    next,
    bump,
    commit: live?.commit ?? null,
    releases: list,
    pending,
    groups: groups.filter((g) => g.changes.length),
  };
}
