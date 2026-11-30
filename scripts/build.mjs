// Bundles the game into ONE self-contained HTML file (dist/index.html) that runs by double-click.
// The page carries its Content-Security-Policy and a copyright notice (scripts/page.mjs, ADR-308), and
// the licences of what it is built with are published beside it (dist/LICENSE.txt,
// dist/THIRD-PARTY-NOTICES.txt).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { assemble, noticeLines } from './page.mjs';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
process.chdir(root);

// the copyright notice in the page and in the script (page.mjs noticeLines), with Vercel's commit
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const license = fs.readFileSync('LICENSE', 'utf8').replace(/\r\n?/g, '\n');
const NOTICE = noticeLines({ pkg, license, commit: process.env.VERCEL_GIT_COMMIT_SHA || '' });

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: 'es2022',
  // (the libraries' licence comments are not kept in the bundle: their licences ship whole, below)
  legalComments: 'none',
  banner: { js: `/*! ${NOTICE.join(' | ')} */` },
});

const html = assemble({
  shell: fs.readFileSync('index.html', 'utf8'),
  css: fs.readFileSync('src/style.css', 'utf8'),
  js: result.outputFiles[0].text,
  notice: NOTICE.map((l) => `  ${l}`).join('\n'),
});

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log(`Built dist/index.html (${(html.length / 1024).toFixed(0)} KB)`);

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
