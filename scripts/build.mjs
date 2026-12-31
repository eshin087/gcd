// Bundles the game into ONE self-contained HTML file (dist/index.html) that runs by double-click.
// The page carries its Content-Security-Policy and a copyright notice (scripts/page.mjs, ADR-310), the
// bundle opens with the site lock (scripts/sitelock.mjs: a copy on another website does not start), and
// the licences of what it is built with are published beside it (dist/LICENSE.txt,
// dist/THIRD-PARTY-NOTICES.txt).
//
//   node scripts/build.mjs           the build the live site serves (npm run build)
//   node scripts/build.mjs --store   the build that is sold (npm run build:store, or GCD_STORE=1): no Lab,
//                                    no `?tech=`, no console aids (src/core/build.js STORE_BUILD)
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { assemble, noticeLines } from './page.mjs';
import { lockHosts, siteLockJs } from './sitelock.mjs';
import { historyVersion, whatsNewEntries, whatsNewModule } from './history.mjs';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
process.chdir(root);

// the copyright notice in the page and in the script (page.mjs noticeLines), with the version and the
// commit of main it is built from (release.json's on live, else Vercel's; ADR-auto-version)
const VERSION = historyVersion(root);
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const license = fs.readFileSync('LICENSE', 'utf8').replace(/\r\n?/g, '\n');
const NOTICE = noticeLines({ pkg: { ...pkg, version: VERSION.version }, license, commit: VERSION.commit || process.env.VERCEL_GIT_COMMIT_SHA || '' });
const LOCK = lockHosts({ pkg, env: process.env });

// The store build: STORE_BUILD is true in the bundle, and the Lab is swapped for its stand-in, so the
// Lab and everything only it imports are not in the file at all.
const STORE = process.argv.includes('--store') || process.env.GCD_STORE === '1';
const storePlugin = {
  name: 'gcd-store',
  setup(b) {
    b.onResolve({ filter: /[\\/]dev[\\/]lab\.js$/ }, () => ({ path: path.join(root, 'src', 'dev', 'labStub.js') }));
  },
};

// The WHAT'S NEW entries from changes/ (ADR-history-fragments): src/ui/changelog.js imports them as
// ./whatsNew.gen.js, which is no file; the bundle gets the module scripts/history.mjs makes.
const historyPlugin = {
  name: 'gcd-history',
  setup(b) {
    b.onResolve({ filter: /whatsNew\.gen\.js$/ }, () => ({ path: 'whatsNew.gen.js', namespace: 'gcd-history' }));
    b.onLoad({ filter: /.*/, namespace: 'gcd-history' }, () => ({ contents: whatsNewModule(root), loader: 'js' }));
  },
};

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: 'es2022',
  // (the libraries' licence comments are not kept in the bundle: their licences ship whole, below)
  legalComments: 'none',
  // the notice first, then the site lock: it runs before any of the game does
  banner: { js: [`/*! ${NOTICE.join(' | ')} */`, siteLockJs(LOCK)].join('\n') },
  define: STORE ? { __GCD_STORE__: 'true' } : {},
  plugins: STORE ? [storePlugin, historyPlugin] : [historyPlugin],
});
const bundle = result.outputFiles[0].text;
// (the newest change's title is in the bundle: the WHAT'S NEW list did get changes/)
// (its longest plain run: the minifier may quote and escape the rest its own way)
const newest = whatsNewEntries(root)[0];
const plain = (newest?.title.match(/[A-Za-z0-9 ,.]+/g) ?? []).sort((a, b) => b.length - a.length)[0] ?? '';
if (!bundle.includes(VERSION.version)) throw new Error(`the build does not hold its version (${VERSION.version})`);
if (plain.length >= 6 && !bundle.includes(plain)) throw new Error(`the build's WHAT'S NEW list lacks changes/ ("${newest.title}")`);
// (what only the Lab's own code holds: its panel's class names)
const hasLab = /lab-hint|lab-close/.test(bundle);
if (STORE && hasLab) throw new Error('the store build still holds the Lab (does something outside src/dev import it?)');
if (!STORE && !hasLab) throw new Error("the build has no Lab: the store build's check (lab-hint, lab-close) no longer tells them apart");

const html = assemble({
  shell: fs.readFileSync('index.html', 'utf8'),
  css: fs.readFileSync('src/style.css', 'utf8'),
  js: bundle,
  notice: NOTICE.map((l) => `  ${l}`).join('\n'),
});

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log(`Built gcd ${VERSION.version}: dist/index.html (${(html.length / 1024).toFixed(0)} KB)${STORE ? ', the store build: no Lab, no ?tech=, no console aids' : ''}`);
console.log(`  runs on: ${LOCK.hosts.join(', ')}${LOCK.spans.map(([a, b]) => `, ${a}*${b}`).join('')}, this PC and the home network`);

// the recorded music (ADR-117) is fetched next to the page: dist/assets/audio/. Opened
// from disk (file://) the game cannot fetch it and plays its synthesised score instead.
fs.rmSync('dist/assets', { recursive: true, force: true });
fs.cpSync('assets', 'dist/assets', { recursive: true, filter: (src) => !/\.md$/i.test(src) });
let bytes = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else bytes += fs.statSync(p).size; } };
walk('dist/assets');
console.log(`Copied dist/assets (${(bytes / 1048576).toFixed(1)} MB)`);

// The licences. three.js is MIT: its notice must travel with every copy of it, and the bundle holds a
// copy. The fonts are not in the build (Google Fonts serves them). The music and the recorded sounds
// are CC0: no notice is owed, the credits are published anyway.
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n').trim();
const three = JSON.parse(fs.readFileSync('node_modules/three/package.json', 'utf8'));
const notices = [
  `${pkg.name}: third-party notices`,
  '',
  `${pkg.name} itself is not open source: see LICENSE.txt. This file lists what it is built with or plays,`,
  'each under its own licence.',
  '',
  '='.repeat(78),
  `three.js ${three.version} (https://threejs.org), bundled in the game's script`,
  '='.repeat(78),
  '',
  read('node_modules/three/LICENSE'),
  '',
  '='.repeat(78),
  'Fonts: JetBrains Mono (JetBrains s.r.o.) and Cinzel (Natanael Gama), SIL Open Font License 1.1.',
  'Loaded from Google Fonts when online; not part of this build.',
  '='.repeat(78),
  '',
  '='.repeat(78),
  'Music and recorded sounds (assets/audio/)',
  '='.repeat(78),
  '',
  read('assets/audio/CREDITS.md'),
  '',
].join('\n');
fs.writeFileSync('dist/THIRD-PARTY-NOTICES.txt', notices);
fs.writeFileSync('dist/LICENSE.txt', `${license.trim()}\n`);
console.log('Wrote dist/LICENSE.txt, dist/THIRD-PARTY-NOTICES.txt');
