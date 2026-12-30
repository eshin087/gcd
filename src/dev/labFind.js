// Finding things in the Lab and the Training panel (ADR-lab-find), and sharing a move as a link.
//
// - The search: one box at the top of each panel. Every word typed must appear in a button's text,
//   its tooltip, its row's label or its section's title (any order, any case). Sections with a match
//   open (without touching the saved collapse state), everything else hides; Enter presses the first
//   match, Esc clears the box (a second Esc leaves it), `/` jumps into it.
// - Keys typed in a box never reach the game or the panels' own keys (`isTyping`, `keepKeys`).
// - The share link: `?level=<id>&show=<situation id>` (training.js ids: `move-<ability>` for a boss
//   move) plays that situation looped on load, the panels closed: one click and a friend sees the
//   move. `&answer=` the hero's answer to a move, `&speed=` the game speed, `&stage=lab` the
//   training room, `&lock=1` free play that starts locked on. Read once by the Lab on its first frame
//   with a boss (lab.js `_showFromUrl`).

export const LIVE_ORIGIN = 'https://thegcd.vercel.app';
// (the params that belong to the page that made the link, not to the clip it shares)
const LOCAL_ONLY = ['lab', 'training', 'show', 'answer', 'speed', 'loop', 'review', 'lock'];

export const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
export const words = (q) => norm(q).split(' ').filter(Boolean);
const hits = (hay, ws) => ws.every((w) => hay.includes(w));

/** The event comes from a text box (the panels' keys and the game's keys stay out of it). */
export function isTyping(e) {
  const t = e?.target;
  if (!t || typeof t.tagName !== 'string') return false;
  const tag = t.tagName.toUpperCase();
  return (tag === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox') || tag === 'TEXTAREA' || !!t.isContentEditable;
}

/** A text box: its keys stop at the box (the game's window listeners never see them). */
export function keepKeys(input) {
  const stop = (e) => e.stopPropagation?.();
  input.addEventListener('keydown', stop);
  input.addEventListener('keyup', stop);
  input.addEventListener('keypress', stop);
  return input;
}

/**
 * Filter the Lab panel (`root`) by `query`. Returns the first matching button (Enter presses it) or
 * null. The empty query puts every section back as it was.
 */
export function filterLab(root, query) {
  const ws = words(query);
  let first = null;
  for (const sec of root?.querySelectorAll?.('.lab-sec') ?? []) {
    const body = sec.querySelector('.lab-sec-b');
    for (const n of sec.querySelectorAll('.lab-find-hide, .lab-find-first')) n.classList.remove('lab-find-hide', 'lab-find-first');
    sec.classList.remove('lab-find-open', 'lab-find-hide');
    if (!ws.length || !body) continue;
    const title = norm(sec.querySelector('.lab-sec-h')?.textContent);
    if (hits(title, ws)) {
      // the whole section (its title is the match)
      sec.classList.add('lab-find-open');
      first ??= body.querySelector('.lab-btn');
      continue;
    }
    // the units: each button, and each row whose label matches (with all it holds)
    const keep = new Set();
    for (const row of body.querySelectorAll('.lab-row, .lab-grid, .lab-abs, div')) {
      const lbl = row.querySelector(':scope > .lab-lbl');
      if (lbl && hits(`${title} ${norm(lbl.textContent)}`, ws)) keep.add(row);
    }
    const inKept = (n) => {
      for (let p = n; p && p !== body; p = p.parentElement) if (keep.has(p)) return true;
      return false;
    };
    const shown = [];
    for (const b of body.querySelectorAll('.lab-btn')) {
      let ctx = '';
      for (let p = b.parentElement; p && p !== body; p = p.parentElement) {
        const l = p.querySelector(':scope > .lab-lbl');
        if (l) ctx += ` ${l.textContent}`;
      }
      const ok = inKept(b) || hits(`${title} ${norm(ctx)} ${norm(b.textContent)} ${norm(b.title)}`, ws);
      if (ok) shown.push(b);
      else b.classList.add('lab-find-hide');
    }
    // a block with nothing shown in it goes too (labels, notes, sliders of other rows)
    for (const d of body.querySelectorAll('div')) {
      if (inKept(d)) continue;
      if (d.closest('.lab-btn')) continue;
      if (!shown.some((b) => d.contains(b))) d.classList.add('lab-find-hide');
    }
    if (shown.length || keep.size) {
      sec.classList.add('lab-find-open');
      first ??= shown[0] ?? body.querySelector('.lab-btn');
    } else sec.classList.add('lab-find-hide');
  }
  first?.classList.add('lab-find-first');
  return first;
}

/** Does a training situation match the query (its name, category, description, move name)? */
export function situationHits(s, query) {
  const ws = words(query);
  if (!ws.length) return true;
  return hits(norm(`${s.cat} ${s.name} ${s.desc ?? ''} ${s.move ?? ''} ${s.tell ?? ''} ${s.id}`), ws);
}

/**
 * The link that shows situation `id` on level `level`. `live`: the address on the live site (a link
 * made on the dev server points there, so a friend can open it); else this page's own address.
 * The page's other switches (the looks, the stage) are kept.
 */
export function shareUrl({ level, show, answer = null, speed = 1, live = true }) {
  let u;
  try {
    u = new URL(globalThis.location?.href ?? `${LIVE_ORIGIN}/`);
  } catch {
    u = new URL(`${LIVE_ORIGIN}/`);
  }
  if (live && isLocalHost(u.hostname)) {
    const l = new URL(`${LIVE_ORIGIN}/`);
    l.search = u.search;
    u = l;
  }
  u.hash = '';
  for (const k of LOCAL_ONLY) u.searchParams.delete(k);
  if (level) u.searchParams.set('level', level);
  u.searchParams.set('show', show);
  if (answer) u.searchParams.set('answer', answer);
  if (Number.isFinite(speed) && Math.abs(speed - 1) > 1e-6) u.searchParams.set('speed', String(+speed.toFixed(3)));
  return u.toString();
}

export function isLocalHost(h) {
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || /\.localhost$/.test(h ?? '') || /^192\.168\./.test(h ?? '') || /^10\./.test(h ?? '') || /^172\.(1[6-9]|2\d|3[01])\./.test(h ?? '');
}

/** Copy text; resolves true when it reached the clipboard. */
export async function copyText(text) {
  try {
    if (typeof globalThis.navigator?.clipboard?.writeText !== 'function') throw new Error('no clipboard api');
    await globalThis.navigator.clipboard.writeText(text);
    return true;
  } catch {
    // (an http page that is not localhost, or no permission): the old way
    try {
      const t = document.createElement('textarea');
      t.value = text;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand?.('copy');
      t.remove();
      return !!ok;
    } catch {
      return false;
    }
  }
}

/** The clip a page asks for (`?show=`, `&answer=`, `&speed=`, `&lock=1`), or null. */
export function showRequest(search = globalThis.location?.search ?? '') {
  try {
    const q = new URLSearchParams(search);
    const show = q.get('show');
    if (!show) return null;
    const speed = Number(q.get('speed'));
    return { show, answer: q.get('answer'), speed: Number.isFinite(speed) && speed > 0 && speed <= 2 ? speed : 1, loop: q.get('loop') !== '0', lock: q.get('lock') === '1' };
  } catch {
    return null;
  }
}
