// A name given twice: a class with two methods of one name keeps only the last one, an object with two keys of one name the last
// value, and nothing says so when it runs (a second `_held` in duelist/footwork.js took the first one's place, and the dashes'
// feet were held by the wrong rule for a day). esbuild sees both as it reads a file; the page is served unbundled, so nobody
// hears it there. Every module of the game, its scripts and its tests.
//   node tests/namecheck.mjs [root]
import fs from 'node:fs';
import path from 'node:path';
import { transform } from 'esbuild';

const ROOT = path.resolve(process.argv[2] || '.');
const IDS = new Set(['duplicate-class-member', 'duplicate-object-key']);

/** What esbuild says of `code` that is a name given twice: [line, text]. */
export async function twice(code) {
  const r = await transform(code, { loader: 'js', format: 'esm', target: 'esnext', logLevel: 'silent', logLimit: 0 });
  return r.warnings.filter((w) => IDS.has(w.id)).map((w) => [w.location?.line ?? 0, w.text]);
}

const files = [];
const walk = (d) => {
  if (!fs.existsSync(d)) return;
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.name === 'node_modules' || f.name.startsWith('.')) continue;
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p);
    else if (/\.m?js$/.test(f.name)) files.push(p);
  }
};
for (const d of ['src', 'scripts', 'tests']) walk(path.join(ROOT, d));

const bad = [];
// (the check itself: it sees both, and a getter with its setter is one name rightly given twice)
const seen = await twice('class A { a() {} b() {} a() {} }\nconst o = { x: 1, y: 2, x: 3 };\nclass B { get v() { return 1; } set v(n) {} }');
if (seen.length !== 2) bad.push(`the check finds ${seen.length} of the 2 names given twice in its own sample: ${JSON.stringify(seen)}`);
await Promise.all(files.map(async (f) => {
  try {
    for (const [line, text] of await twice(fs.readFileSync(f, 'utf8'))) bad.push(`${path.relative(ROOT, f).replaceAll('\\', '/')}:${line} ${text}`);
  } catch (e) {
    bad.push(`${path.relative(ROOT, f).replaceAll('\\', '/')} ${String(e.message ?? e).split('\n').slice(0, 2).join(' ')}`);
  }
}));
if (bad.length) {
  for (const b of bad.sort()) process.stdout.write(`FAIL ${b}\n`);
  process.exit(1);
}
process.stdout.write(`namecheck: no class and no object gives a name twice, ${files.length} files: ok\n`);
