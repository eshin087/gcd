// The release page (dist/index.html): how scripts/build.mjs puts it together, and the
// Content-Security-Policy it carries. Pure functions, no file access: tests/pagecheck.mjs calls them too.
//
// THE POLICY (ADR-308). The page runs only the scripts it was built with: every inline script is named
// by its SHA-256, so a script that gets into the page later does not run, and there is no eval. It talks
// only to the site it came from, and loads its fonts only from Google Fonts. It is a <meta> in the page,
// because the hashes are known only once the bundle is built. Who may put the page in a frame
// (`frame-ancestors`) cannot be said by a <meta>: that is a response header in vercel.json, beside the
// other headers.
//
// What this asks of index.html and of the game's code:
//   - no inline handler (onclick="...", onload="...") and no javascript: link: the policy refuses them.
//     Set a handler from a script (el.onload = fn, addEventListener).
//   - a new outside host (a CDN, an API, a tracker) is named in POLICY below, or the browser blocks it.
//     Only the built page carries the policy (the dev page has none), so it would fail on the site alone:
//     check a change of this kind on the built page (npm run build, then open dist/index.html through
//     the dev server: /dist/index.html).
//   - Vercel's preview toolbar (vercel.live) is not on the list: it stays off on preview builds.
import { createHash } from 'node:crypto';

export const POLICY = {
  'default-src': ["'self'"],
  'script-src': ["'self'"], // + one hash per inline script (contentPolicy)
  // (the HUD, the menus and the Lab add <style> elements of their own, so styles stay open to the page)
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'font-src': ["'self'", 'https://fonts.gstatic.com'],
  'img-src': ["'self'", 'data:', 'blob:'],
  'media-src': ["'self'", 'data:', 'blob:'],
  'connect-src': ["'self'"],
  'worker-src': ["'self'", 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
};

/**
 * The notice every copy of the build carries, in the page (a comment) and in the script itself (a
 * comment a minifier keeps): whose it is, and that it may not be copied. The rights line is LICENSE's
 * first line, so the two cannot drift apart. `commit`: the build's commit, when the host gives one.
 */
export function noticeLines({ pkg, license, commit = '' }) {
  const rights = license.split(/\r?\n/).find((l) => l.trim())?.trim() ?? '';
  if (!/^Copyright\b/.test(rights)) throw new Error(`LICENSE: its first line is not a copyright line (${rights})`);
  return [
    [`${pkg.name} ${pkg.version}${commit ? ` (build ${String(commit).slice(0, 9)})` : ''}`, pkg.homepage].filter(Boolean).join(' · '),
    rights,
    'This game, its code, art and writing may not be copied, modified, re-hosted, redistributed or sold,',
    'in whole or in part, without prior written permission: LICENSE.txt, beside this page.',
    'What it is built with keeps its own licence: THIRD-PARTY-NOTICES.txt, beside this page.',
  ];
}

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

/** The text of every inline script in the page (a script with a `src` has none), in order. */
export function inlineScripts(html) {
  const out = [];
  for (const m of html.matchAll(SCRIPT)) if (!/\bsrc\s*=/i.test(m[1])) out.push(m[2]);
  return out;
}

/** A script's name in the policy: 'sha256-<base64 of its text as UTF-8>'. */
export const hashOf = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

/** The policy for this page: POLICY, with the page's own inline scripts allowed by hash. */
export function contentPolicy(html) {
  const hashes = [...new Set(inlineScripts(html).map(hashOf))];
  return Object.entries(POLICY)
    .map(([k, v]) => `${k} ${(k === 'script-src' ? [...v, ...hashes] : v).join(' ')}`)
    .join('; ');
}

/** The inline handlers (on...="") and javascript: links in a page: the policy refuses them, so none may be there. */
export function inlineHandlers(html) {
  const out = [];
  for (const tag of html.replace(/<!--[\s\S]*?-->/g, '').replace(SCRIPT, '').match(/<[a-z][^>]*>/gi) ?? []) {
    if (/\son[a-z]+\s*=/i.test(tag) || /=\s*["']?\s*javascript:/i.test(tag)) out.push(tag);
  }
  return out;
}

/**
 * The release page: the dev page (`shell`, index.html) with the stylesheet and the bundle inside it, the
 * import map gone, the notice as a comment under the doctype, and the policy as its first <meta>.
 * Throws when the page is not what it expects: a build that fails is better than a page that does not start.
 */
export function assemble({ shell, css, js, notice = '' }) {
  const STYLE = '<link rel="stylesheet" href="./src/style.css">';
  const MAIN = '<script type="module" src="./src/main.js"></script>';
  for (const [what, mark] of [['stylesheet link', STYLE], ['main script', MAIN], ['charset', '<meta charset="utf-8">']]) {
    if (!shell.includes(mark)) throw new Error(`index.html: the ${what} (${mark}) is not there`);
  }
  if (/--/.test(notice)) throw new Error('the notice holds "--": it cannot sit in an HTML comment');
  const safe = js.replace(/<\/script/gi, '<\\/script');
  let html = shell
    .replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '')
    .replace(STYLE, () => `<style>\n${css}\n</style>`)
    .replace(MAIN, () => `<script type="module">\n${safe}\n</script>`);
  if (notice) html = html.replace(/<!doctype html>\s*/i, (m) => `${m}<!--\n${notice}\n-->\n`);
  // a browser reads CR LF as LF before it hashes a script: the file is written the way it is hashed
  html = html.replace(/\r\n?/g, '\n');

  const bad = inlineHandlers(html);
  if (bad.length) throw new Error(`index.html has inline handlers the policy refuses (set them from a script): ${bad.join(' ')}`);
  // what is hashed must be what a browser runs: every <script> closes where this reads it to close
  if (/<script\b/i.test(html.replace(/<!--[\s\S]*?-->/g, '').replace(SCRIPT, ''))) throw new Error('the page has a <script> that never closes');
  for (const body of inlineScripts(html)) {
    // ("<!--" then "<script" inside a script makes a browser read past its end)
    if (/<!--/.test(body) && /<script/i.test(body)) throw new Error('an inline script holds "<!--" and "<script": a browser would not end it where the build does');
  }

  const meta = `<meta http-equiv="Content-Security-Policy" content="${contentPolicy(html)}">`;
  return html.replace(/<meta charset="utf-8">\s*/i, (m) => `${m}${meta}\n`);
}
