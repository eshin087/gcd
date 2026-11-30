// The history docs, one file per entry (ADR-history-fragments).
//
// Every PR used to add its entry at the same place in the same five files (CHANGELOG.md, the WHAT'S NEW
// list in src/ui/changelog.js, docs/DEVLOG.md, docs/DECISIONS.md, docs/ROADMAP.md), so any two open PRs
// conflicted as soon as one merged. New entries are now files of their own, which never conflict:
//
//   changes/<date>-<slug>.md       a CHANGELOG headline and its WHAT'S NEW notes (one file, same title)
//   docs/devlog/<date>-<slug>.md   a DEVLOG entry
//   docs/adr/<slug>.md             an ADR, cited as ADR-<slug> (the numbers stop at ADR-321)
//   docs/roadmap/<date>-<slug>.md  a new ROADMAP section (ticking an existing box still edits ROADMAP.md)
//
// Each folder's README.md shows the format. The old entries stay in the big files, which are closed:
// nothing new is added to them (checkHistory fails if it is). This module reads the folders for:
//   - the WHAT'S NEW list: the dev server (scripts/serve.mjs) and the build (scripts/build.mjs) serve
//     the changes as the module src/ui/whatsNew.gen.js (never a file on disk), which src/ui/changelog.js
//     puts at the top of the LATEST release;
//   - tests/changelogcheck.mjs (checkHistory);
//   - the views (`npm run history -- <view>`), and the release, which folds changes/ into CHANGELOG.md
//     and changelog.js (`npm run history -- release <x.y.z>`).
//
//   npm run history                       what is new, in short (counts and the newest of each)
//   npm run history -- changelog          CHANGELOG.md → [Unreleased] as it reads with changes/ (computed count)
//   npm run history -- whatsnew           the LATEST titles the game lists
//   npm run history -- devlog [n]         the newest n DEVLOG entries, the folder's then the file's (default 5)
//   npm run history -- adr [slug]         the new ADRs (or one of them, whole)
//   npm run history -- roadmap            the new ROADMAP sections
//   npm run history -- check              the history checks (what tests/changelogcheck.mjs runs)
//   npm run history -- release 0.5.0 [--summary "..."] [--date YYYY-MM-DD]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

export const DIRS = { changes: 'changes', devlog: 'docs/devlog', adr: 'docs/adr', roadmap: 'docs/roadmap' };

/** The URL the game imports the new WHAT'S NEW entries from (served, never written). */
export const WHATS_NEW_PATH = '/src/ui/whatsNew.gen.js';

/**
 * The big files as they were closed (2026-11-30). Nothing is added above these entries: the newest
 * entry of each stays this one until a release moves [Unreleased] / LATEST under a version.
 */
export const CLOSED = {
  adrMax: 321,
  devlogTop: "## 2026-11-29 — Three stage block-outs for the False Saint's fight (prototype; `level/saint-stage-proto`)",
  changelogTop: 'The Nave of Glass: the False Saint in a cathedral that breaks',
  whatsNewTop: 'The Nave of Glass: the False Saint in a cathedral that breaks',
  roadmapSections: 114,
};

/** The line CHANGELOG.md → [Unreleased] opens with: where the new pieces are (no hand-kept count). */
export const UNRELEASED_POINTER =
  'New pieces of work are written in `changes/`, one file each (CLAUDE.md "Keep history"); `npm run history -- changelog` prints this section with them, and its count.';

const DATE = '\\d{4}-\\d{2}-\\d{2}';
const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const DATED_FILE = new RegExp(`^(${DATE})-(${SLUG})\\.md$`);
const ADR_FILE = /^([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\.md$/;
const ADR_HEAD = new RegExp(`^## ADR-([a-z][a-z0-9-]*) — (.+) \\((${DATE})\\)$`);
const DEVLOG_HEAD = new RegExp(`^## (${DATE}) — .+`);
const HEADLINE = /^- \*\*(.+?)\*\*/;
const WHATS_NEW_HEAD = /^## what['’]s new\s*$/i;
// a WHAT'S NEW note is plain text: no markup, no ADR, no URL (the same rule as changelog.js's own)
export const NOTE_FORBIDDEN = /[`*]|ADR-[0-9a-z]|https?:/;

const lf = (s) => s.replace(/\r\n?/g, '\n');
const read = (root, rel) => lf(fs.readFileSync(path.join(root, rel), 'utf8'));
const firstLine = (text) => text.split('\n').find((l) => l.trim()) ?? '';

/** The fragment files of one folder, newest first: [{ file, name, date, slug, text }]. */
function listDir(root, dir, re) {
  let names = [];
  try {
    names = fs.readdirSync(path.join(root, dir));
  } catch {
    return [];
  }
  return names
    .filter((n) => n.endsWith('.md') && n !== 'README.md')
    .sort()
    .reverse()
    .map((name) => {
      const m = re.exec(name);
      return {
        file: `${dir}/${name}`,
        name,
        bad: !m,
        date: m && re === DATED_FILE ? m[1] : null,
        slug: m ? (re === DATED_FILE ? m[2] : m[1]) : null,
        text: read(root, `${dir}/${name}`),
      };
    });
}

/**
 * A changes/ fragment: the CHANGELOG headline (its first lines, as CHANGELOG.md has it) and its
 * WHAT'S NEW notes (the list under "## What's new"; a line indented under a note continues it).
 */
export function parseChange(f) {
  const errors = [];
  const lines = f.text.split('\n');
  const start = lines.findIndex((l) => l.trim());
  const m = HEADLINE.exec(lines[start] ?? '');
  const wn = lines.findIndex((l) => WHATS_NEW_HEAD.test(l));
  if (!m) errors.push(`${f.file}: the first line is not a headline ("- **Title** (date, ...). *Changed:* ...")`);
  if (wn < 0) errors.push(`${f.file}: no "## What's new" list (the player-facing notes)`);
  const headline = lines.slice(start, wn < 0 ? lines.length : wn).join('\n').replace(/\s+$/, '');
  const notes = [];
  for (const l of wn < 0 ? [] : lines.slice(wn + 1)) {
    if (/^- /.test(l)) notes.push(l.slice(2).trim());
    else if (/^\s+\S/.test(l) && notes.length) notes[notes.length - 1] += ` ${l.trim()}`;
    else if (l.trim()) errors.push(`${f.file}: under "What's new", a line that is not a note ("- ...") or its continuation: ${l}`);
  }
  if (wn >= 0 && !notes.length) errors.push(`${f.file}: "What's new" has no notes`);
  for (const n of notes) if (NOTE_FORBIDDEN.test(n)) errors.push(`${f.file}: a note has markup, an ADR or a URL: ${n}`);
  return { file: f.file, date: f.date, title: m?.[1] ?? '', headline, notes, errors };
}

/** Every fragment, parsed, newest first, with what is wrong with each. */
export function readHistory(root) {
  const errors = [];
  const named = (list, what) => {
    for (const f of list) if (f.bad) errors.push(`${f.file}: the name is not ${what}`);
    return list.filter((f) => !f.bad);
  };
  const changes = named(listDir(root, DIRS.changes, DATED_FILE), '<YYYY-MM-DD>-<slug>.md').map(parseChange);
  for (const c of changes) errors.push(...c.errors);

  const devlog = named(listDir(root, DIRS.devlog, DATED_FILE), '<YYYY-MM-DD>-<slug>.md').map((f) => {
    const m = DEVLOG_HEAD.exec(firstLine(f.text));
    if (!m) errors.push(`${f.file}: the first line is not "## <date> — <title>"`);
    else if (m[1] !== f.date) errors.push(`${f.file}: the heading's date ${m[1]} is not the file's ${f.date}`);
    return { ...f, title: firstLine(f.text).replace(/^##\s*/, '') };
  });

  const adr = named(listDir(root, DIRS.adr, ADR_FILE), '<slug>.md (lower case, starting with a letter)').map((f) => {
    const m = ADR_HEAD.exec(firstLine(f.text));
    if (!m) errors.push(`${f.file}: the first line is not "## ADR-${f.slug} — <title> (<date>)"`);
    else if (m[1] !== f.slug) errors.push(`${f.file}: the heading says ADR-${m[1]}, the file is ADR-${f.slug}`);
    return { ...f, id: `ADR-${f.slug}`, title: m?.[2] ?? '', date: m?.[3] ?? '' };
  });
  adr.sort((a, b) => (a.date === b.date ? (a.slug < b.slug ? 1 : -1) : a.date < b.date ? 1 : -1));

  const roadmap = named(listDir(root, DIRS.roadmap, DATED_FILE), '<YYYY-MM-DD>-<slug>.md').map((f) => {
    if (!/^## \S/.test(firstLine(f.text))) errors.push(`${f.file}: the first line is not a "## " heading`);
    return { ...f, title: firstLine(f.text).replace(/^##\s*/, '') };
  });
  return { changes, devlog, adr, roadmap, errors };
}

/** The new WHAT'S NEW entries, newest first: { date, title, notes } as changelog.js's own. */
export function whatsNewEntries(root) {
  return readHistory(root)
    .changes.filter((c) => !c.errors.length)
    .map((c) => ({ date: c.date, title: c.title, notes: c.notes }));
}

/** The module the game imports as ./whatsNew.gen.js. */
export function whatsNewModule(root) {
  return `// Generated from changes/ by scripts/history.mjs (ADR-history-fragments). Not a file in the repo.\nexport const ENTRIES = ${JSON.stringify(whatsNewEntries(root), null, 1)};\n`;
}

/** CHANGELOG.md's [Unreleased] section: its line range and its headlines (before the first ###). */
function unreleased(lines) {
  const u = lines.findIndex((l) => /^## \[Unreleased\]/.test(l));
  if (u < 0) return null;
  let v = lines.findIndex((l, i) => i > u && /^## /.test(l));
  if (v < 0) v = lines.length;
  const sub = lines.findIndex((l, i) => i > u && i < v && /^### /.test(l));
  const headlines = [];
  for (let i = u + 1; i < (sub < 0 ? v : sub); i++) {
    const m = HEADLINE.exec(lines[i]);
    if (m) headlines.push(m[1]);
  }
  return { u, v, headlines };
}

/** The static LATEST entries' titles in changelog.js, as a module import reads them. */
async function staticLatest(root) {
  const mod = await import(url.pathToFileURL(path.join(root, 'src/ui/changelog.js')).href);
  // (headless there is no whatsNew.gen.js, so LATEST holds only the entries written in the file)
  return { mod, titles: (mod.RELEASES.find((r) => r.version == null)?.entries ?? []).map((e) => e.title) };
}

const walk = (root, rel, out = []) => {
  let ents = [];
  try {
    ents = fs.readdirSync(path.join(root, rel), { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of ents) {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(root, p, out);
    else if (/\.(m?js|md|json)$/.test(e.name)) out.push(p);
  }
  return out;
};

/** The history checks: the fragments are well formed, the big files stay closed, every ADR cited exists. */
export async function checkHistory(root) {
  const h = readHistory(root);
  const errors = [...h.errors];
  const closedNote = (what, where) => `${what} — the file is closed (ADR-history-fragments): write ${where} instead (CLAUDE.md "Keep history")`;

  // the big files take nothing new
  const devlog = read(root, 'docs/DEVLOG.md').split('\n');
  const top = devlog.find((l) => /^## /.test(l));
  if (top !== CLOSED.devlogTop) errors.push(closedNote(`docs/DEVLOG.md has a new entry at the top ("${top}")`, 'docs/devlog/<date>-<slug>.md'));
  for (const m of read(root, 'docs/DECISIONS.md').matchAll(/^## ADR-(\d+)/gm)) {
    if (+m[1] > CLOSED.adrMax) errors.push(closedNote(`docs/DECISIONS.md has ADR-${m[1]}`, 'docs/adr/<slug>.md, cited as ADR-<slug>'));
  }
  const roadmapSections = read(root, 'docs/ROADMAP.md').split('\n').filter((l) => /^## /.test(l)).length;
  if (roadmapSections > CLOSED.roadmapSections) {
    errors.push(closedNote(`docs/ROADMAP.md has ${roadmapSections - CLOSED.roadmapSections} new section(s)`, 'docs/roadmap/<date>-<slug>.md (ticking a box in place is fine)'));
  }
  const cl = read(root, 'CHANGELOG.md').split('\n');
  const un = unreleased(cl);
  if (!un) errors.push('CHANGELOG.md has no [Unreleased] section');
  else if (un.headlines.length && un.headlines[0] !== CLOSED.changelogTop) {
    errors.push(closedNote(`CHANGELOG.md [Unreleased] has a new headline at the top ("${un.headlines[0]}")`, 'changes/<date>-<slug>.md'));
  }
  const { titles } = await staticLatest(root);
  if (titles.length && titles[0] !== CLOSED.whatsNewTop) {
    errors.push(closedNote(`src/ui/changelog.js LATEST has a new entry at the top ("${titles[0]}")`, "the \"## What's new\" list of changes/<date>-<slug>.md"));
  }

  // one title per change, and none the written LATEST already has
  const seen = new Set(titles);
  for (const c of h.changes) {
    if (c.title && seen.has(c.title)) errors.push(`${c.file}: the title "${c.title}" is already in the WHAT'S NEW list`);
    seen.add(c.title);
  }

  // ADRs: the numbers stop at CLOSED.adrMax; every ADR-<slug> cited is a file in docs/adr/
  const slugs = new Set(h.adr.map((a) => a.slug));
  const files = ['CLAUDE.md', 'GEMINI.md', 'README.md', 'CHANGELOG.md', ...['src', 'tests', 'docs', 'scripts', DIRS.changes].flatMap((d) => walk(root, d))];
  for (const f of files) {
    let text;
    try {
      text = fs.readFileSync(path.join(root, f), 'utf8');
    } catch {
      continue;
    }
    for (const m of text.matchAll(/ADR-(\d+)/g)) {
      if (+m[1] > CLOSED.adrMax) errors.push(`${f}: ADR-${m[1]}: the ADR numbers stop at ${CLOSED.adrMax}; a new ADR is docs/adr/<slug>.md, cited as ADR-<slug>`);
    }
    if (Object.values(DIRS).some((d) => f === `${d}/README.md`)) continue; // (the formats' examples)
    for (const m of text.matchAll(/ADR-([a-z][a-z0-9]*(?:-[a-z0-9]+)*)/g)) {
      if (!slugs.has(m[1])) errors.push(`${f}: ADR-${m[1]} is cited, but there is no docs/adr/${m[1]}.md`);
    }
  }
  return { errors, history: h };
}

// ---- the views -------------------------------------------------------------------------------------

const indentHeadline = (s) => s.split('\n').map((l, i) => (i && l.trim() && !/^\s/.test(l) ? `  ${l}` : l)).join('\n');

/** CHANGELOG.md → [Unreleased] as it reads with changes/: the count, the new headlines, then the old. */
export function changelogView(root) {
  const h = readHistory(root);
  const lines = read(root, 'CHANGELOG.md').split('\n');
  const un = unreleased(lines);
  const prev = /^## \[(\d+\.\d+\.\d+)\]/.exec(lines[un.v] ?? '')?.[1] ?? 'the last release';
  const old = lines.slice(un.u + 1, un.v).filter((l) => l !== UNRELEASED_POINTER);
  return [
    '## [Unreleased]',
    `${h.changes.length + un.headlines.length} pieces of work since ${prev}:`,
    ...h.changes.map((c) => indentHeadline(c.headline)),
    ...old,
  ].join('\n');
}

function devlogView(root, n) {
  const h = readHistory(root);
  const out = h.devlog.slice(0, n).map((d) => `${d.text.trim()}\n\n(${d.file})`);
  if (out.length < n) {
    const text = read(root, 'docs/DEVLOG.md');
    const entries = text.split(/\n(?=## \d{4}-\d{2}-\d{2})/).slice(1);
    out.push(...entries.slice(0, n - out.length).map((e) => `${e.replace(/\n---\s*$/, '').trim()}\n\n(docs/DEVLOG.md)`));
  }
  return out.join('\n\n---\n\n');
}

// ---- the release -----------------------------------------------------------------------------------

const jsq = (s) => (s.includes("'") ? JSON.stringify(s) : `'${s.replace(/\\/g, '\\\\')}'`);
const entryJs = (e) =>
  [
    '      {',
    `        date: ${jsq(e.date)},`,
    `        title: ${jsq(e.title)},`,
    '        notes: [',
    ...e.notes.map((n) => `          ${jsq(n)},`),
    '        ],',
    '      },',
  ].join('\n');

/**
 * Cut a release: CHANGELOG.md's [Unreleased] (changes/ first) becomes `## [version] - date` with its
 * count, the LATEST release in changelog.js (changes/ first) becomes `version`, GAME_VERSION and
 * package.json's version move, and changes/ is emptied (its entries now live in the two files).
 */
export function release(root, version, { date, summary } = {}) {
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error('release: give the version, x.y.z');
  date ??= new Date().toISOString().slice(0, 10);
  const h = readHistory(root);
  if (h.errors.length) throw new Error(`release: fix the fragments first:\n  ${h.errors.join('\n  ')}`);

  // CHANGELOG.md
  const lines = read(root, 'CHANGELOG.md').split('\n');
  const un = unreleased(lines);
  const prev = /^## \[(\d+\.\d+\.\d+)\]/.exec(lines[un.v] ?? '')?.[1];
  const count = h.changes.length + un.headlines.length;
  const old = lines.slice(un.u + 1, un.v).filter((l) => l !== UNRELEASED_POINTER);
  while (old.length && !old[0].trim()) old.shift();
  const section = [
    `## [${version}] - ${date}`,
    `${count} pieces of work${prev ? ` since ${prev}` : ''}:`,
    ...h.changes.map((c) => indentHeadline(c.headline)),
    ...old,
  ];
  if (section[section.length - 1].trim()) section.push('');
  const md = [...lines.slice(0, un.u + 1), UNRELEASED_POINTER, '', ...section, ...lines.slice(un.v)];
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), md.join('\n'));

  // src/ui/changelog.js
  const jsPath = path.join(root, 'src/ui/changelog.js');
  let js = read(root, 'src/ui/changelog.js');
  const head = `  {\n    version: '${version}',\n    date: '${date}',\n    summary: ${jsq(summary ?? `${count} pieces of work${prev ? ` since ${prev}` : ''}.`)},\n    entries: [\n`;
  const fresh = h.changes.map((c) => `${entryJs({ date: c.date, title: c.title, notes: c.notes })}\n`).join('');
  const latest = /  \{\n    version: null,\n    label: 'LATEST',\n    summary: (?:'[^'\n]*'|"[^"\n]*"),\n    entries: \[\n/;
  if (latest.test(js)) js = js.replace(latest, () => head + fresh);
  else if (fresh) js = js.replace('export const RELEASES = [\n', () => `export const RELEASES = [\n${head}${fresh}    ],\n  },\n`);
  else throw new Error('release: nothing to release (no LATEST release in changelog.js and no changes/)');
  js = js.replace(/export const GAME_VERSION = '[^']*';/, `export const GAME_VERSION = '${version}';`);
  fs.writeFileSync(jsPath, js);

  // package.json
  const pkgPath = path.join(root, 'package.json');
  fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace(/"version": "[^"]*"/, `"version": "${version}"`));

  for (const c of h.changes) fs.unlinkSync(path.join(root, c.file));
  return { count, changes: h.changes.length };
}

// ---- the command line ------------------------------------------------------------------------------

const isMain = process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
  const [view = 'summary', arg, ...rest] = process.argv.slice(2);
  const opt = (name) => {
    const all = [arg, ...rest];
    const i = all.indexOf(`--${name}`);
    return i >= 0 ? all[i + 1] : undefined;
  };
  const h = readHistory(root);
  if (view === 'summary') {
    const cl = unreleased(read(root, 'CHANGELOG.md').split('\n'));
    console.log(`${h.changes.length + cl.headlines.length} pieces of work since the last release (${h.changes.length} in ${DIRS.changes}/)`);
    for (const c of h.changes.slice(0, 5)) console.log(`  ${c.date}  ${c.title}`);
    console.log(`DEVLOG: ${h.devlog.length} in ${DIRS.devlog}/`);
    for (const d of h.devlog.slice(0, 5)) console.log(`  ${d.title}`);
    console.log(`ADRs: ${h.adr.length} in ${DIRS.adr}/ (numbered ADRs end at ADR-${CLOSED.adrMax})`);
    for (const a of h.adr.slice(0, 5)) console.log(`  ${a.id}  ${a.date}  ${a.title}`);
    console.log(`ROADMAP: ${h.roadmap.length} in ${DIRS.roadmap}/`);
    for (const r of h.roadmap.slice(0, 5)) console.log(`  ${r.title}`);
    if (h.errors.length) console.log(`\n${h.errors.length} problem(s):\n  ${h.errors.join('\n  ')}`);
  } else if (view === 'changelog') console.log(changelogView(root));
  else if (view === 'whatsnew') {
    const { titles } = await staticLatest(root);
    for (const c of h.changes) console.log(`  ${c.date}  ${c.title}   (${c.file})`);
    for (const t of titles) console.log(`  ${t}`);
  } else if (view === 'devlog') console.log(devlogView(root, Number(arg) || 5));
  else if (view === 'adr') {
    if (arg) {
      const a = h.adr.find((x) => x.slug === arg.replace(/^ADR-/, ''));
      console.log(a ? a.text : `no ADR ${arg} in ${DIRS.adr}/ (a numbered one is in docs/DECISIONS.md)`);
    } else for (const a of h.adr) console.log(`${a.id}  ${a.date}  ${a.title}`);
  } else if (view === 'roadmap') console.log(h.roadmap.map((r) => `${r.text.trim()}\n\n(${r.file})`).join('\n\n'));
  else if (view === 'check') {
    const { errors } = await checkHistory(root);
    console.log(errors.length ? `${errors.length} problem(s):\n  ${errors.join('\n  ')}` : 'history: ok');
    process.exitCode = errors.length ? 1 : 0;
  } else if (view === 'module') console.log(whatsNewModule(root));
  else if (view === 'release') {
    const r = release(root, arg, { date: opt('date'), summary: opt('summary') });
    console.log(`released ${arg}: ${r.count} pieces of work (${r.changes} from ${DIRS.changes}/). Now: npm test -- --only changelogcheck, commit, tag v${arg}.`);
  } else {
    console.error(`unknown view "${view}": summary | changelog | whatsnew | devlog [n] | adr [slug] | roadmap | check | module | release <x.y.z>`);
    process.exitCode = 2;
  }
}
