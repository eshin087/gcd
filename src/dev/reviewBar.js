// The review bar (ADR-review-links): an agent sends the owner a localhost link (`?show=<situation>`, often
// `&review=<what to look at>`); the page plays it, and this bar at the foot of the screen takes the
// owner's verdict, APPROVE or CHANGES with an optional note, and posts it to the dev server
// (`POST /__review`, scripts/serve.mjs), which writes it to `.review/verdict.json` in that checkout. The
// agent that sent the link waits on that file (`node scripts/review-wait.mjs`) and goes on from there.
//
// - Shown only on a local address (the dev server: the live site has no endpoint) and only for a link
//   that shows something (`?show=`) or names a review (`?review=`).
// - Never throws into the frame; no DOM (headless) = nothing built.
// - The note's keys stay in the box (labFind.js keepKeys / isTyping): typing never moves the hero.

import { el, button, setText, setClass } from './labDom.js';
import { isLocalHost, keepKeys } from './labFind.js';

export const REVIEW_PATH = '/__review';
export const VERDICTS = Object.freeze(['approve', 'changes']);

const styleId = 'gcd-review-style';
const CSS = `
.rv-root { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 42; pointer-events: auto;
  display: flex; gap: 6px; align-items: center; padding: 6px 8px; max-width: calc(100vw - 32px); box-sizing: border-box;
  background: rgba(8, 6, 4, 0.88); border: 1px solid rgba(255, 150, 60, 0.45);
  font: 600 11px 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace; color: #e8d6c0; }
.rv-root.rv-hidden { display: none; }
.rv-what { flex: 0 1 auto; min-width: 0; color: #ffb070; letter-spacing: 0.12em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 26vw; }
.rv-note { flex: 1 1 180px; min-width: 90px; background: rgba(0, 0, 0, 0.5); border: 1px solid rgba(255, 255, 255, 0.18);
  color: #f2e6d8; font: inherit; padding: 4px 6px; outline: none; }
.rv-note:focus { border-color: rgba(255, 170, 90, 0.8); }
.rv-root .lab-btn { flex: none; overflow: visible; cursor: pointer; padding: 4px 10px; font: 800 11px ui-monospace, Menlo, Consolas, monospace; letter-spacing: 0.14em;
  background: rgba(0, 0, 0, 0.4); color: #e8d6c0; border: 1px solid rgba(255, 255, 255, 0.25); }
.rv-root .rv-ok { color: #9dffb0; border-color: rgba(120, 255, 150, 0.6); }
.rv-root .rv-no { color: #ffb0a0; border-color: rgba(255, 120, 100, 0.6); }
.rv-root .lab-btn:hover { background: rgba(255, 150, 60, 0.18); }
.rv-msg { white-space: nowrap; color: #c8b8a4; }
.rv-msg.ok { color: #9dffb0; } .rv-msg.err { color: #ff9a8a; }
.rv-x { cursor: pointer; color: #8a7a68; padding: 0 4px; }
@media (max-width: 700px) { .rv-root { flex-wrap: wrap; bottom: 6px; } .rv-what { max-width: 100%; flex-basis: 100%; } }
`;

/** What the page asks to review, or null: `{ label, show, level }` (a local page only). */
export function reviewRequest(search = globalThis.location?.search ?? '', host = globalThis.location?.hostname ?? '') {
  try {
    if (!isLocalHost(host)) return null;
    const q = new URLSearchParams(search);
    const show = q.get('show');
    const label = q.get('review');
    if (!show && label == null) return null;
    return { label: label || show || '', show: show || null, level: q.get('level') };
  } catch {
    return null;
  }
}

/** The record the dev server stores (also what review-wait prints). */
export function verdictRecord(verdict, note, req, href = globalThis.location?.href ?? '') {
  return {
    verdict,
    note: String(note ?? '').slice(0, 2000),
    label: req?.label ?? '',
    show: req?.show ?? null,
    level: req?.level ?? null,
    url: String(href).slice(0, 2000),
  };
}

export class ReviewBar {
  constructor(game, req = reviewRequest()) {
    this.game = game;
    this.req = req;
    this.root = null;
    this.sent = null; // the last verdict the server took
    if (req) this._build();
  }

  _build() {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
    try {
      if (!document.getElementById?.(styleId)) {
        const s = document.createElement('style');
        s.id = styleId;
        s.textContent = CSS;
        (document.head ?? document.body)?.appendChild(s);
      }
      const host = document.getElementById?.('ui') ?? document.body;
      if (!host) return;
      const root = el('div', 'rv-root', null, host);
      this.root = root;
      el('span', 'rv-what', `REVIEW · ${this.req.label}`, root).title = 'what this link is for';
      this.note = keepKeys(el('input', 'rv-note', null, root));
      this.note.type = 'text';
      this.note.placeholder = 'note (optional): what to change';
      this.note.maxLength = 2000;
      this.note.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && this.note.value.trim()) this.send('changes'); // (approving is always the button)
        if (e.key === 'Escape') this.note.blur?.();
      });
      button(root, 'APPROVE', () => this.send('approve'), 'rv-ok').title = 'ship it: the agent goes on to the PR';
      button(root, 'CHANGES', () => this.send('changes'), 'rv-no').title = 'not yet: the agent reads your note and changes it';
      this.msg = el('span', 'rv-msg', '', root);
      const x = el('span', 'rv-x', '×', root);
      x.title = 'hide the bar (reload to bring it back)';
      x.addEventListener('click', () => setClass(root, 'rv-hidden', true));
    } catch (err) {
      console.error('[review] bar build failed', err);
      this.root?.remove?.();
      this.root = null;
    }
  }

  _say(text, cls = '') {
    if (!this.msg) return;
    setText(this.msg, text);
    setClass(this.msg, 'ok', cls === 'ok');
    setClass(this.msg, 'err', cls === 'err');
  }

  /** Post the verdict. Resolves true when the dev server stored it. */
  async send(verdict) {
    if (!VERDICTS.includes(verdict)) return false;
    const rec = verdictRecord(verdict, this.note?.value, this.req);
    this._say('sending…');
    try {
      const res = await fetch(REVIEW_PATH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) });
      if (!res.ok) throw new Error(`the server answered ${res.status}`);
      this.sent = rec;
      this._say(verdict === 'approve' ? 'approved ✓' : 'changes sent ✓', 'ok');
      return true;
    } catch (err) {
      // (an older dev server without the endpoint): say it in chat instead
      this._say(`not sent (${err?.message ?? err}): tell the agent in chat`, 'err');
      return false;
    }
  }

  dispose() {
    this.root?.remove?.();
    this.root = null;
  }
}
