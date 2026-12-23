// The release page and the site's headers (ADR-310). scripts/page.mjs puts dist/index.html together
// with its Content-Security-Policy (every inline script allowed by its hash) and its copyright notice;
// vercel.json sends the response headers. This holds both to what they promise, without building:
// the real index.html and style.css, a stand-in for the bundle. `node tests/pagecheck.mjs .`
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] || '.');
const { POLICY, assemble, contentPolicy, hashOf, inlineHandlers, inlineScripts, noticeLines } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'page.mjs')).href);
const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
};
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const shell = read('index.html');
const css = read('src/style.css');
const pkg = JSON.parse(read('package.json'));
const license = read('LICENSE');
// (a bundle that holds a closing script tag in a string, as a minified game may)
const js = 'export{};const s="</script><script>alert(1)</script>";console.log(s.length);';
const notice = noticeLines({ pkg, license, commit: '0123456789abcdef' });
const page = assemble({ shell, css, js, notice: notice.map((l) => `  ${l}`).join('\n') });

// 1. the hash is the one a browser computes: SHA-256 of the script's text, base64
check(hashOf('') === "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='", 'hashOf: the SHA-256 of an empty script');

// 2. the page carries one policy, before anything it has to judge
const metas = [...page.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
check(metas.length === 1, `the page has one policy <meta> (found ${metas.length})`);
const policy = metas[0]?.[1] ?? '';
const at = page.indexOf('<meta http-equiv="Content-Security-Policy"');
check(at > 0 && at < page.search(/<(script|link|style)\b/i), 'the policy comes before every script, link and style');
check(/<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy"/.test(page), 'the policy sits right under the charset');
check(policy === contentPolicy(page), 'the policy in the page is the one contentPolicy gives for it');

// 3. every inline script is allowed, found here by a second reading of the page (not page.mjs's own)
const bodies = [];
for (let i = 0; ; ) {
  const open = page.indexOf('<script', i);
  if (open < 0) break;
  const gt = page.indexOf('>', open);
  const close = page.indexOf('</script>', gt);
  if (close < 0) {
    fails.push('a <script> in the page never closes');
    break;
  }
  if (!/\bsrc\s*=/.test(page.slice(open, gt))) bodies.push(page.slice(gt + 1, close));
  i = close + 9;
}
check(bodies.length >= 3, `the page has its inline scripts: the font loader, the loading screen, the game (found ${bodies.length})`);
check(bodies.length === inlineScripts(page).length, `both readings find the same scripts (${bodies.length} and ${inlineScripts(page).length})`);
for (const b of bodies) {
  const h = `'sha256-${createHash('sha256').update(b, 'utf8').digest('base64')}'`;
  check(policy.includes(h), `an inline script is not in the policy (it would not run): ${b.trim().slice(0, 50)}`);
}
check(bodies.some((b) => b.includes(js.replace(/<\/script/gi, '<\\/script'))), 'the bundle is in the page, its closing script tags escaped');
check(!/<script type="importmap"/.test(page) && !page.includes('./src/main.js') && !page.includes('./src/style.css'), 'no import map and no link to src/ is left');
check(!/\r/.test(page), 'the page has no CR (a browser hashes a script with LF line ends)');
const crlf = assemble({ shell: shell.replace(/\r?\n/g, '\r\n'), css, js, notice: '' });
const lf = assemble({ shell: shell.replace(/\r\n/g, '\n'), css, js, notice: '' });
check(crlf === lf, 'a CR LF checkout builds the same page');

// 4. the policy is strict where it counts
const dir = Object.fromEntries(policy.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
for (const k of Object.keys(POLICY)) check(Array.isArray(dir[k]), `the policy has ${k}`);
const scriptSrc = dir['script-src'] ?? [];
check(scriptSrc.includes("'self'") && scriptSrc.every((s) => s === "'self'" || /^'sha256-[A-Za-z0-9+/]{43}='$/.test(s)), `script-src is 'self' and hashes only (got ${scriptSrc.filter((s) => !s.startsWith("'sha256-")).join(' ')})`);
check(!/unsafe-eval|\*|\bhttp:/.test(policy), "the policy has no 'unsafe-eval', no wildcard, no http: source");
check((dir['default-src'] ?? []).join(' ') === "'self'" && (dir['connect-src'] ?? []).join(' ') === "'self'", "default-src and connect-src are 'self'");
check((dir['object-src'] ?? []).join(' ') === "'none'" && (dir['base-uri'] ?? []).join(' ') === "'none'", "object-src and base-uri are 'none'");

// 5. nothing in the page or the game is of a kind the policy refuses
check(inlineHandlers(shell).length === 0, `index.html has no inline handler and no javascript: link (${inlineHandlers(shell).join(' ')})`);
check(inlineHandlers('<a onclick="x()">').length === 1 && inlineHandlers('<a href="javascript:x()">').length === 1 && inlineHandlers('<a href="/x">ok</a>').length === 0, 'inlineHandlers finds a handler and a javascript: link');
check(throws(() => assemble({ shell: shell.replace('<canvas id="game">', '<canvas id="game" onclick="x()">'), css, js })), 'a page with an inline handler does not build');
check(throws(() => assemble({ shell, css, js: 'const a="<!--";const b="<script>";' })), 'a bundle a browser would not end where the build does is refused');
check(throws(() => assemble({ shell: shell.replace('<script type="module" src="./src/main.js"></script>', ''), css, js })), 'a page without its main script does not build');
// every outside host the page names is one the policy lets it reach
const allowed = new Set(Object.values(POLICY).flat().filter((s) => s.startsWith('https://')).map((s) => new URL(s).host));
for (const m of shell.replace(/<!--[\s\S]*?-->/g, '').matchAll(/https:\/\/([a-z0-9.-]+)/gi)) {
  check(allowed.has(m[1].toLowerCase()), `index.html loads from ${m[1]}, which the policy (scripts/page.mjs POLICY) does not name`);
}
// (the policy has no 'unsafe-eval' and refuses handlers set as text: none may be in the game's code)
const REFUSED = /\beval\s*\(|\bnew Function\s*\(|setAttribute\(\s*['"`]on[a-z]+['"`]/;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.js$/.test(e.name)) {
      const lines = fs.readFileSync(p, 'utf8').split('\n');
      lines.forEach((l, i) => check(!REFUSED.test(l), `${path.relative(ROOT, p).replace(/\\/g, '/')}:${i + 1} uses eval, new Function or a handler set as text: the site's policy refuses it`));
    }
  }
};
walk(path.join(ROOT, 'src'));

// 6. the notice: LICENSE's copyright line, in the page (under the doctype) and ready for the script
const rights = license.split(/\r?\n/).find((l) => l.trim()).trim();
check(/^Copyright\b.*All Rights Reserved/i.test(rights), `LICENSE opens with its copyright line (${rights})`);
check(notice.includes(rights) && notice[0].includes(pkg.version) && notice[0].includes('012345678'), 'the notice holds the copyright line, the version and the build');
check(/^<!doctype html>\n<!--\n/i.test(page) && page.slice(0, 1200).includes(rights), 'the notice is the first thing under the doctype');
check(throws(() => noticeLines({ pkg, license: 'MIT License\n' })), 'a LICENSE without a copyright line does not build');
const build = read('scripts/build.mjs');
check(/banner:\s*\{\s*js:/.test(build) && build.includes('dist/THIRD-PARTY-NOTICES.txt') && build.includes('dist/LICENSE.txt') && build.includes('node_modules/three/LICENSE'), 'the build puts the notice in the script and publishes LICENSE.txt and the third-party notices (three.js: MIT)');

// 7. the headers the site answers with (vercel.json)
const cfg = JSON.parse(read('vercel.json'));
const rule = (cfg.headers ?? []).find((r) => r.source === '/(.*)');
const H = Object.fromEntries((rule?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));
check(!!rule, 'vercel.json sends headers on every path');
check(/(^|;)\s*frame-ancestors 'self'\s*(;|$)/.test(H['content-security-policy'] ?? ''), "only the site itself may frame the game (frame-ancestors 'self')");
check(H['x-frame-options'] === 'SAMEORIGIN', 'X-Frame-Options: SAMEORIGIN (the same, for browsers without frame-ancestors)');
check(H['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options: nosniff');
check(/^(strict-origin-when-cross-origin|strict-origin|same-origin|no-referrer)$/.test(H['referrer-policy'] ?? ''), 'a Referrer-Policy that gives no path away');
check(H['cross-origin-opener-policy'] === 'same-origin' && H['cross-origin-resource-policy'] === 'same-origin', 'Cross-Origin-Opener-Policy and -Resource-Policy: same-origin');
const acao = H['access-control-allow-origin'] ?? '';
check(acao !== '*' && acao === new URL(pkg.homepage).origin, `other sites may not read the game's files from the page (Access-Control-Allow-Origin is the site itself, got ${acao})`);
const pp = H['permissions-policy'] ?? '';
for (const f of ['camera', 'microphone', 'geolocation', 'payment']) check(new RegExp(`(^|,\\s*)${f}=\\(\\)`).test(pp), `Permissions-Policy turns ${f} off`);
// (the game goes fullscreen and reads gamepads: ui/screens.js, ui/gamepad.js)
for (const f of ['fullscreen', 'gamepad']) check(!new RegExp(`(^|,\\s*)${f}=\\(\\)`).test(pp), `Permissions-Policy leaves ${f} on`);

// 8. the site lock (scripts/sitelock.mjs): the built game runs on the owner's sites, this PC and the home network
const { allowsHost, lockHosts, siteLockJs } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'sitelock.mjs')).href);
const home = new URL(pkg.homepage).host;
const project = home.split('.')[0];
const bare = lockHosts({ pkg });
check(bare.hosts.includes(home) && bare.spans.length === 0 && bare.home === pkg.homepage, 'the lock knows the live site from package.json');
check(throws(() => lockHosts({ pkg: { ...pkg, homepage: undefined } })), 'a build without a homepage has no lock to make, and fails');
// (as Vercel names them: the deployment, its branch, the project's other addresses in the same scope)
const L = lockHosts({ pkg, env: { VERCEL_URL: `${project}-62rivi9qv-some-team.vercel.app`, VERCEL_BRANCH_URL: `${project}-git-fix-x-some-team.vercel.app` }, sites: ['Play.Example.com'] });
const ok = (h, proto = 'https:') => allowsHost(h, proto, L.hosts, L.spans);
for (const h of [home, 'play.example.com', 'localhost', '127.0.0.1', '[::1]', 'film.localhost', '192.168.1.79', '10.0.0.4', '172.20.1.1',
  `${project}-62rivi9qv-some-team.vercel.app`, `${project}-git-fix-x-some-team.vercel.app`, `${project}-git-main-some-team.vercel.app`, `${project}-some-team.vercel.app`]) {
  check(ok(h), `the game runs on ${h}`);
}
for (const h of ['evil.example.com', `${home}.evil.com`, `x${home}`, `${project}-evil.vercel.app`, `${project}x-some-team.vercel.app`, `${project}-x-other-team.vercel.app`,
  'some-team.vercel.app', '127.0.0.2', '172.32.0.1', '11.0.0.1', '192.169.1.1', 'localhost.evil.com', 'notlocalhost', '']) {
  check(!ok(h), `the game does not run on "${h}"`);
}
check(ok('', 'file:') && ok('anything', 'file:'), 'the game runs from disk (file:)');
check(!allowsHost(`${project}-some-team.vercel.app`, 'https:', bare.hosts, bare.spans), "another project's address is not allowed off Vercel's own build");
// the script the bundle opens with, run against a page that is and is not the game's
const lockJs = siteLockJs(L);
check(!/<\/script|<!--/i.test(lockJs), 'the lock holds no closing script tag and no comment opener');
const vm = await import('node:vm');
const runLock = (hostname, protocol = 'https:') => {
  const made = [];
  const el = () => ({ style: {}, children: [], appendChild(c) { this.children.push(c); } });
  const body = { children: ['canvas', 'ui'], get firstChild() { return this.children[0]; }, removeChild(c) { this.children.splice(this.children.indexOf(c), 1); }, appendChild(c) { this.children.push(c); } };
  const win = { failed: 0, __gcdLoad: { fail() { win.failed++; } } };
  const ctx = { location: { hostname, protocol }, window: win, document: { body, createElement: () => { const e = el(); made.push(e); return e; } } };
  let stopped = false;
  try {
    vm.runInNewContext(lockJs, ctx);
  } catch {
    stopped = true;
  }
  return { stopped, body, made, failed: win.failed };
};
const there = runLock(home);
check(!there.stopped && there.body.children.length === 2 && there.failed === 0, 'on its own site the lock does nothing');
const away = runLock('games.example.com');
check(away.stopped, 'on another site the lock stops the bundle (it throws before the game starts)');
check(away.failed === 1 && away.body.children.length === 1, 'on another site the loading screen goes and the page is cleared for one line');
check(away.made.some((e) => e.href === pkg.homepage && e.textContent === pkg.homepage), 'on another site the page links to the real one');
check(!runLock('', 'file:').stopped && !runLock('192.168.1.79', 'http:').stopped, 'the lock lets a file from disk and the home network run');
check(/siteLockJs\(/.test(build) && /banner:[^\n]*siteLockJs/.test(build), 'the build opens the bundle with the lock');

// 9. the store build (src/core/build.js STORE_BUILD; scripts/build.mjs --store): no Lab, no ?tech=, no console aids
const { STORE_BUILD } = await import(pathToFileURL(path.join(ROOT, 'src', 'core', 'build.js')).href);
check(STORE_BUILD === false, 'STORE_BUILD is false outside the store build');
check(/__GCD_STORE__:\s*'true'/.test(build) && /labStub\.js/.test(build) && /--store/.test(build) && pkg.scripts?.['build:store'] === 'node scripts/build.mjs --store', 'npm run build:store sets the flag and swaps the Lab for its stand-in');
const { Lab: LabStub } = await import(pathToFileURL(path.join(ROOT, 'src', 'dev', 'labStub.js')).href);
const stub = new LabStub({});
const labReads = new Set();
const globalsSet = [];
const scan = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    const rel = path.relative(ROOT, p).replace(/\\/g, '/');
    if (e.isDirectory()) {
      if (rel !== 'src/dev') scan(p);
    } else if (/\.js$/.test(e.name)) {
      const text = fs.readFileSync(p, 'utf8');
      for (const m of text.matchAll(/\.lab\??\.([A-Za-z_]\w*)/g)) labReads.add(m[1]);
      text.split('\n').forEach((l, i) => {
        if (/\b(window|globalThis)\.__\w+\s*=[^=]/.test(l) && !/^\s*(\/\/|\*)/.test(l)) globalsSet.push([`${rel}:${i + 1}`, l.trim()]);
      });
    }
  }
};
scan(path.join(ROOT, 'src'));
check(labReads.size >= 3, `the game reads the Lab outside src/dev (found ${[...labReads].join(', ')})`);
for (const name of labReads) check(name in stub, `the store build's Lab stand-in (src/dev/labStub.js) lacks .${name}, which the game reads`);
for (const name of ['update', 'postUpdate', 'postRender']) check(typeof stub[name] === 'function' && stub[name]() === undefined, `the stand-in's ${name}() does nothing`);
check(globalsSet.length >= 4, `the dev aids on window are found (${globalsSet.length})`);
for (const [where, line] of globalsSet) check(/STORE_BUILD/.test(line), `${where} sets a console global the store build would carry (check STORE_BUILD): ${line.slice(0, 60)}`);
check(/STORE_BUILD \? null : new URLSearchParams\(search\)\.get\('tech'\)/.test(read('src/game/unlocks.js')), 'the store build does not read ?tech=');
check(/npm run build:store/.test(read('.github/workflows/ci.yml')), 'CI builds the store build too, so the switch cannot rot');

// 10. the one-file build starts. A module that waits while it loads (a top-level await: the hero's model, a boss's) inside a
// circle of imports is fine when the page loads it at once. Reached by an import() it is wrapped to load late, and in a circle each
// module then waits for the next until the first one waits for itself: the page stays on its loading screen with no error, and
// only there (the dev page and every suite load the real modules). So: no such circle (ADR-boss-body, where one was made).
const { build: bundle, transform } = await import('esbuild');
const gen = { name: 'gen', setup(b) { b.onResolve({ filter: /whatsNew\.gen\.js$/ }, () => ({ path: 'gen', namespace: 'gen' })); b.onLoad({ filter: /.*/, namespace: 'gen' }, () => ({ contents: 'export default [];' })); } };
const { metafile } = await bundle({ absWorkingDir: ROOT, entryPoints: ['src/main.js'], bundle: true, format: 'esm', target: 'es2022', write: false, metafile: true, plugins: [gen], logLevel: 'silent' });
const inputs = Object.entries(metafile.inputs).filter(([f]) => f.startsWith('src/'));
const now = new Map(inputs.map(([f, m]) => [f, m.imports.filter((i) => i.kind === 'import-statement' && i.path.startsWith('src/')).map((i) => i.path)]));
const later = inputs.flatMap(([, m]) => m.imports.filter((i) => i.kind === 'dynamic-import').map((i) => i.path));
/** Every module that loading `from` loads, each with the one that asked for it. */
const loads = (from) => {
  const by = new Map(from.map((f) => [f, null]));
  for (const f of by.keys()) for (const g of now.get(f) ?? []) if (!by.has(g)) by.set(g, f); // (a Map's walk takes in what is added to it)
  return by;
};
const waits = new Set();
await Promise.all([...now.keys()].map(async (f) => {
  const code = read(f);
  // (esbuild itself says which module waits at its top level: as CommonJS it cannot be written)
  if (/\bawait\b/.test(code)) await transform(code, { format: 'cjs', target: 'es2022', logLevel: 'silent' }).catch((e) => /top-level await/i.test(e.message) && waits.add(f));
}));
check(waits.has('src/entities/player/tripoModel.js') && later.length > 0 && now.size > 400, `the modules that wait while they load are found (${waits.size} of ${now.size})`);
for (const f of loads(later).keys()) {
  const by = loads(now.get(f) ?? []);
  const w = by.has(f) ? [...waits].find((x) => by.has(x)) : null; // (it loads itself again: a circle)
  if (!w) continue;
  const way = [w];
  while (by.get(way[0])) way.unshift(by.get(way[0]));
  check(false, `the built page would never start: ${f} loads late, sits in a circle of imports and waits for ${w} (${[f, ...way].map((x) => path.basename(x)).join(' > ')})`);
}

if (fails.length) {
  console.error(`pagecheck: ${fails.length} failed`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`pagecheck: ok (${bodies.length} inline scripts allowed by hash, ${Object.keys(H).length} headers)`);
