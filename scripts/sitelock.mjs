// The site lock (ADR-308): the built game runs on the owner's sites only. A copy of dist/index.html put
// on another website shows one line that points to the real site, and the game does not start.
//
// What it stops: the common theft of a browser game, a portal that copies the built file and hosts it
// with its own ads. What it does not stop: someone who edits the lock out of the file. Only the built
// page has it (scripts/build.mjs puts it at the top of the bundle); the dev page has none.
//
// Where the game may run:
//   - package.json's `homepage` (the live site) and SITES below,
//   - this project's addresses on Vercel (the deployment, its branch, its previews), read from Vercel's
//     own environment when it builds,
//   - this PC and the home network (localhost, *.localhost, private addresses), and a file opened
//     from disk.
// tests/pagecheck.mjs holds it to that.

/**
 * More hosts the game may run on, lowercase, without `https://`. Add one when the game goes somewhere
 * new: a domain of your own ('play.example.com'), or itch.io, which serves a web game from
 * 'html-classic.itch.zone'.
 */
export const SITES = [];

/**
 * True when a page at this address may run the game. `hosts`: exact host names; `spans`: [start, end]
 * pairs, a host that starts with `start`, ends with `end` and has nothing or `-...` between them.
 * (Written to be pasted into the page as it is: no outside names, plain syntax.)
 */
export function allowsHost(host, protocol, hosts, spans) {
  if (protocol === 'file:') return true;
  var h = String(host || '').toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || /\.localhost$/.test(h)) return true;
  if (/^(10\.\d{1,3}|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  for (var i = 0; i < hosts.length; i++) if (h === hosts[i]) return true;
  for (var j = 0; j < spans.length; j++) {
    var a = spans[j][0];
    var b = spans[j][1];
    if (h.length < a.length + b.length || h.slice(0, a.length) !== a || h.slice(h.length - b.length) !== b) continue;
    var mid = h.slice(a.length, h.length - b.length);
    if (mid === '' || mid.charAt(0) === '-') return true;
  }
  return false;
}

/**
 * The hosts and spans for this build. `env`: Vercel's build environment (VERCEL_URL is the deployment's
 * host, <project>-<9 characters>-<scope>.vercel.app; the project's other addresses there have the same
 * start and end: <project>-git-<branch>-<scope>, <project>-<scope>).
 */
export function lockHosts({ pkg, env = {}, sites = SITES }) {
  const hosts = new Set(sites.map((s) => String(s).toLowerCase()));
  if (!pkg.homepage) throw new Error("package.json has no homepage: the site lock does not know the game's own site");
  hosts.add(new URL(pkg.homepage).host);
  const spans = [];
  for (const k of ['VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_BRANCH_URL', 'VERCEL_URL']) {
    if (env[k]) hosts.add(String(env[k]).toLowerCase());
  }
  const m = /^([a-z0-9-]+?)-[a-z0-9]{9}-([a-z0-9-]+)\.vercel\.app$/.exec(String(env.VERCEL_URL || '').toLowerCase());
  if (m) spans.push([m[1], `-${m[2]}.vercel.app`]);
  return { hosts: [...hosts], spans, home: pkg.homepage };
}

// What runs in the page (pasted with its arguments by siteLockJs). On a host that is not allowed: the
// loading screen goes, the page says where the game is, and the throw stops the bundle right there.
function lock(allows, hosts, spans, home) {
  if (allows(location.hostname, location.protocol, hosts, spans)) return;
  try {
    if (window.__gcdLoad) window.__gcdLoad.fail();
  } catch (e) {}
  try {
    var d = document;
    var b = d.body;
    while (b.firstChild) b.removeChild(b.firstChild);
    var p = d.createElement('div');
    p.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;background:#04060a;color:#cfd6e6;font:14px/1.6 Consolas,Menlo,monospace;text-align:center';
    var t = d.createElement('div');
    t.textContent = 'This is a copy of gcd. The game is played at';
    var a = d.createElement('a');
    a.href = home;
    a.textContent = home;
    a.style.cssText = 'color:#ff8a3d';
    p.appendChild(t);
    p.appendChild(a);
    b.appendChild(p);
  } catch (e) {}
  throw new Error('gcd: this copy is not on the game\'s own site (' + home + ')');
}

/** The lock as script text for the top of the bundle. */
export function siteLockJs({ hosts, spans, home }) {
  return `(${lock.toString()})(${allowsHost.toString()},${JSON.stringify(hosts)},${JSON.stringify(spans)},${JSON.stringify(home)});`;
}
