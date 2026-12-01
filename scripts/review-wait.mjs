// Wait for the owner's verdict on a review link (ADR-review-links): `node scripts/review-wait.mjs`
//
// Start it (in the background) when you send the owner a `?show=...&review=...` link on this checkout's
// dev server. It waits until the review bar's APPROVE / CHANGES lands in `.review/verdict.json` (written
// by scripts/serve.mjs, newer than the moment this started), prints the record as JSON and exits:
//   0 = approve, 1 = changes (read `note`), 2 = timed out.
// Options: --since <ms epoch> (count only verdicts after it; default now), --timeout <s> (default 3600).
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const file = path.join(root, '.review', 'verdict.json');
const arg = (name, d) => {
  const i = process.argv.indexOf(name);
  const v = i >= 0 ? Number(process.argv[i + 1]) : NaN;
  return Number.isFinite(v) ? v : d;
};
const since = arg('--since', Date.now());
const deadline = Date.now() + arg('--timeout', 3600) * 1000;

const read = () => {
  try {
    const v = JSON.parse(fs.readFileSync(file, 'utf8'));
    return v && Number.isFinite(v.t) && v.t > since ? v : null;
  } catch {
    return null;
  }
};

console.error(`waiting for the owner's verdict in ${path.relative(process.cwd(), file) || file} ...`);
const tick = () => {
  const v = read();
  if (v) {
    console.log(JSON.stringify(v, null, 2));
    process.exit(v.verdict === 'approve' ? 0 : 1);
  }
  if (Date.now() > deadline) {
    console.log(JSON.stringify({ verdict: 'timeout' }));
    process.exit(2);
  }
  setTimeout(tick, 1000);
};
tick();
