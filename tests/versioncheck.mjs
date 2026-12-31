// The version and the release (ADR-auto-version; scripts/version.mjs, scripts/release.mjs), on a real git
// repository of its own in the temp folder with a bare "GitHub" beside it. Nothing here touches this
// repository or the network.
// `node tests/versioncheck.mjs .`
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.');
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { BUMPS, UNKNOWN, bumpVersion, compareVersions, versionInfo } = await load('scripts/version.mjs');
const { BUMP_SINCE, parseChange, readHistory, whatsNewModule } = await load('scripts/history.mjs');
const { release, releaseNotes } = await load('scripts/release.mjs');
const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
};
const same = (got, want, what) => check(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

// the numbers
same(BUMPS.map((b) => bumpVersion('0.9.3', b)), ['0.9.4', '0.10.0', '1.0.0'], 'patch, minor, major from 0.9.3');
check(compareVersions('0.10.0', '0.9.0') > 0, '0.10.0 is newer than 0.9.0');

// the bump line
const text = (title, bump) => `- **${title}** (2026-12-31). *Changed:* it.\n${bump ? `bump: ${bump}\n` : ''}\n## What's new\n- ${title} is here.\n`;
const parse = (bump, date = BUMP_SINCE) => parseChange({ file: `changes/${date}-x.md`, date, text: text('X', bump) });
check(parse('minor').bump === 'minor' && !parse('minor').errors.length, 'bump: minor is read');
check(!/bump/.test(parse('minor').headline), 'the bump line is not part of the CHANGELOG headline');
check(parse('huge').errors.length === 1, 'an unknown size fails');
check(parse(null).errors.length === 1, 'a change with no bump line fails');
check(!parse(null, '2026-12-30').errors.length, 'a change from before the rule needs none');

const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'gcd-version-')));
try {
  const work = path.join(tmp, 'work'), hub = path.join(tmp, 'hub.git');
  // no config of this PC's (signing, hooks), and a fixed person
  Object.assign(process.env, { GIT_CONFIG_GLOBAL: path.join(tmp, 'none'), GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@x', GIT_COMMITTER_NAME: 'b', GIT_COMMITTER_EMAIL: 'b@x' });
  const g = (dir, ...args) => {
    const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const put = (rel, s) => {
    fs.mkdirSync(path.dirname(path.join(work, rel)), { recursive: true });
    fs.writeFileSync(path.join(work, rel), s);
  };
  const commit = (m) => (g(work, 'add', '-A'), g(work, 'commit', '-q', '-m', m), g(work, 'push', '-q', 'origin', 'main'));
  const info = (dir = work) => versionInfo(dir, readHistory(dir).changes);
  g(tmp, 'init', '-q', '--bare', '-b', 'main', hub);
  g(tmp, 'init', '-q', '-b', 'main', work);
  g(work, 'remote', 'add', 'origin', hub);
  put('changes/README.md', 'the format');
  put('game.txt', '1');
  commit('start');
  check(info().version === UNKNOWN, 'with no tags the version is unknown');
  let threw = false;
  try { release(work, { push: true }); } catch { threw = true; }
  check(threw, 'with no tags nothing is released');
  g(work, 'tag', 'v0.4.0');
  same(info().version, '0.4.0', 'a checkout at the tag is the release');

  // merges move the number
  put('changes/2026-12-30-old.md', text('Old', null));
  commit('old');
  same(info().version, '0.4.1-dev.1', 'a change from before the rule is a patch');
  put('changes/2026-12-31-boss.md', text('Boss', 'minor'));
  commit('boss');
  same(info().version, '0.5.0-dev.2', 'something new makes it a minor');
  put('game.txt', '2');
  commit('docs only');
  same(info().version, '0.5.0-dev.2', 'a merge with no change file leaves it');

  // a look releases nothing
  same([release(work).version, g(work, 'tag', '-l', 'v0.5.0')], ['0.5.0', ''], 'without --push nothing is made');

  // Deploy live
  const main = g(work, 'rev-parse', 'HEAD');
  const r = release(work, { push: true });
  same([r.version, r.isNew, r.count], ['0.5.0', true, 2], 'the first release');
  same(g(hub, 'rev-parse', 'v0.5.0^{commit}'), main, "the tag is on main's commit");
  same(g(hub, 'rev-parse', 'live~1'), main, 'live is main and one commit');
  same(g(hub, 'diff', '--name-only', 'main', 'live'), 'release.json', 'which adds release.json and nothing else');
  same(g(hub, 'rev-parse', 'main'), main, 'main is not pushed to');
  same(g(hub, 'log', '-1', '--format=%an', 'live'), 'a', "live's commit has the author of main's (Vercel checks who it is)");
  same([g(work, 'status', '--porcelain'), g(work, 'rev-parse', 'HEAD')], ['', main], 'the checkout itself is left alone');
  same(info().version, '0.5.0', 'main is then the release');

  // pressed again: the same commit, so Vercel builds nothing
  const again = release(work, { push: true });
  same([again.version, again.isNew, again.commit, again.notes], ['0.5.0', false, r.commit, r.notes], 'pressed again it is the same release, commit and notes');

  // what Vercel sees: live, one commit deep, no tags
  const site = path.join(tmp, 'site');
  g(tmp, 'clone', '-q', '--depth', '1', '--no-tags', '-b', 'live', pathToFileURL(hub).href, site);
  same([info(site).version, info(site).commit], ['0.5.0', main], 'the site knows its version and the commit of main');
  same(info(site).groups.map((x) => [x.version, x.changes.length]), [['0.5.0', 2]], 'the site lists its changes under the version');
  threw = false;
  try { release(site, { push: true }); } catch { threw = true; }
  check(threw, 'the live branch itself is never released from');

  // the next one, with a file dated before the last release (a PR that waited)
  put('changes/2026-12-29-late.md', text('Late', null));
  commit('late');
  same(info().version, '0.5.1-dev.1', 'a late PR counts by when it merged, not by its date');

  // a push that fails leaves no tag behind
  threw = false;
  try { release(work, { push: true, remote: path.join(tmp, 'nowhere') }); } catch { threw = true; }
  same([threw, g(work, 'tag', '-l', 'v0.5.1')], [true, ''], 'a failed push leaves no tag');
  same(release(work, { push: true }).version, '0.5.1', 'and the next try releases');

  // WHAT'S NEW: the game's own list, by release (the real changelog.js with this module beside it)
  put('changes/2027-01-02-new.md', text('New', 'major'));
  const ui = path.join(tmp, 'ui');
  fs.mkdirSync(ui);
  fs.writeFileSync(path.join(ui, 'package.json'), '{"type":"module"}');
  fs.copyFileSync(path.join(ROOT, 'src/ui/changelog.js'), path.join(ui, 'changelog.js'));
  fs.writeFileSync(path.join(ui, 'whatsNew.gen.js'), whatsNewModule(work));
  const { GAME_VERSION, RELEASES } = await import(pathToFileURL(path.join(ui, 'changelog.js')).href);
  same(GAME_VERSION, '1.0.0-dev.1', 'the game shows the version');
  same(RELEASES.slice(0, 4).map((x) => x.version), [null, '0.5.1', '0.5.0', '0.4.0'], "WHAT'S NEW goes by release");
  same([RELEASES[0].entries.length, RELEASES[1].entries.length], [1, 1], 'each lists its own changes');
  check(RELEASES[2].entries.length > 100 && RELEASES[2].entries[0].title === 'Boss', 'what was written before changes/ closes the first release after 0.4.0');

  const notes = releaseNotes(readHistory(work).changes);
  check(notes.indexOf('**Boss**') < notes.indexOf('**Late**') && /## New[\s\S]*## Also in this version/.test(notes), "the release's notes put what is new first");
  check(releaseNotes(Array.from({ length: 4000 }, (_, i) => ({ title: `T${i}`, notes: ['x'.repeat(60)] }))).length < 125000, 'the notes fit a GitHub release');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
check(!fs.existsSync(path.join(ROOT, 'release.json')), 'release.json is only on the live branch, never on main');

if (fails.length) {
  console.error(`versioncheck: ${fails.length} failed`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('versioncheck: ok (the numbers, the bump line, merges, a release, a second press, a failed push, the site, the list)');
