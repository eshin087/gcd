import { el, fillNumberText, fmtClock, num } from './dom.js';

// MMO-style chat/log panel (bottom-left) with [General][Combat][System] tabs.
// Lines fade with a CSS animation (no per-frame work); identical consecutive lines stack as "×N".

const CHANNELS = new Set(['system', 'combat', 'warn', 'lore']);
const TABS = [
  ['general', 'General', null],
  ['combat', 'Combat', new Set(['combat', 'warn'])],
  ['system', 'System', new Set(['system'])],
];
const MAX_VISIBLE = 7;
const MAX_KEEP = 60;
const STACK_WINDOW = 6; // seconds in which a repeated line stacks instead of adding a new one

// The log's looks (ADR-log-looks, 2026-12-10, the owner asked for four to pick from; `?logLook=`):
//   old  the panel before: a dark panel with the three tabs, timestamps, seven lines
//   a  bare: no panel, no tabs, no clock; the last five lines in halo'd text, older ones dimmer, gone after 8 s
//   b  the default (the owner's pick, 2026-12-11, with header 1): ASCII box: the frame typed in letters (+--[ General ]--Combat--System--+ / | ... / +-----+), no fill
//   c  glyph feed: no panel or tabs; a mark per kind (> combat, ! warning, ~ lore, . system), each line types
//      itself in, the newest bright and the older ones stepping down
//   d  rule: a thin lit rule at the left, the tabs as small capitals over it (GEN / CMB / SYS), the clock on the
//      right, a soft dark fade behind the text instead of a panel
export const LOG_LOOKS = Object.freeze(['a', 'b', 'c', 'd']);
const LOG_LOOK = (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('logLook') : null;
    return v === 'old' ? '' : LOG_LOOKS.includes(v) ? v : 'b';
  } catch {
    return 'b';
  }
})();
// B's header (`?logHead=1|2|3`; the owner picked B and asked for a better header, 2026-12-10, then picked 1,
// the default, 2026-12-11):
//   1  .--[ GENERAL ]--( combat )--( system )-----.   rounded corners, the tab in view in capitals
//   2  a terminal: +----+ / | > GENERAL   combat   system | / +----+, the tabs in a row of their own
//   3  +== LOG ==[ GENERAL ]= combat = system =====+   a titled double rule
export const LOG_HEADS = Object.freeze(['1', '2', '3']);
const LOG_HEAD = (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('logHead') : null;
    return LOG_HEADS.includes(v) ? v : '1';
  } catch {
    return '1';
  }
})();
const LOOK = {
  '': { panel: true, tabs: TABS.map((t) => t[1]), clock: 'ts', max: MAX_VISIBLE },
  a: { panel: false, tabs: null, clock: null, max: 5 },
  b: { panel: false, tabs: TABS.map((t) => t[1]), clock: 'br', max: 6, box: true },
  c: { panel: false, tabs: null, clock: null, max: 6, mark: true, type: true },
  d: { panel: false, tabs: ['GEN', 'CMB', 'SYS'], clock: 'right', max: 6, span: true },
};
const MARK = { combat: '>', warn: '!', lore: '~', system: '.' };

export class LogPanel {
  constructor(game, parent) {
    this.game = game;
    this.look = LOG_LOOK;
    const L = (this.L = LOOK[LOG_LOOK]);
    this.root = el('div', `ab-log${L.panel ? ' ab-panel' : ''} ab-play${LOG_LOOK ? ` log-${LOG_LOOK}` : ''}${L.box ? ` head-${LOG_HEAD}` : ''}`, null, parent);
    if (L.box) el('div', 'ab-box-top', null, this.root);
    const tabs = L.tabs ? el('div', 'ab-tabs', null, this.root) : null;
    if (tabs && L.box) el('span', 'ab-box-edge', null, tabs);
    this.tabs = new Map();
    TABS.forEach(([id, , filter], i) => {
      const t = tabs ? el('span', 'ab-tab', L.tabs[i], tabs) : null;
      if (t) {
        t.addEventListener('mousedown', (e) => e.preventDefault());
        t.addEventListener('click', () => this.setFilter(id));
      }
      this.tabs.set(id, { node: t, filter });
    });
    if (tabs && L.box) el('span', 'ab-box-fill', '', tabs);
    if (L.box) el('div', 'ab-box-sep', null, this.root);
    this.lines = el('div', 'ab-lines', null, this.root);
    if (L.box) el('div', 'ab-box-bottom', '', this.root);
    this.entries = [];
    this.filter = 'general';
    this.tabs.get('general').node?.classList.add('on');
  }

  _passes(channel) {
    const f = this.tabs.get(this.filter)?.filter;
    return !f || f.has(channel);
  }

  add(text, channel = 'system') {
    const ch = CHANNELS.has(channel) ? channel : 'system';
    const str = String(text ?? '').trim();
    if (!str) return;
    const now = num(this.game.realTime, 0);
    const last = this.entries[this.entries.length - 1];
    if (last && last.text === str && last.channel === ch && now - last.time < STACK_WINDOW) {
      last.count++;
      last.time = now;
      if (last.node && last.node.isConnected) {
        last.cnt.textContent = `×${last.count}`;
        // restart the fade so the stacked line reads as fresh
        last.node.style.animation = 'none';
        void last.node.offsetWidth;
        last.node.style.animation = '';
      }
      return;
    }
    const entry = { text: str, channel: ch, time: now, count: 1, node: null, cnt: null };
    this.entries.push(entry);
    if (this.entries.length > MAX_KEEP) this.entries.shift();
    if (this._passes(ch)) this._append(entry);
  }

  _append(entry) {
    const L = this.L;
    const node = el('div', `ab-ln ch-${entry.channel}`);
    if (L.mark) el('span', 'mk', MARK[entry.channel] ?? '.', node);
    if (L.clock === 'ts') el('span', 'ts', fmtClock(entry.time), node);
    else if (L.clock === 'br') el('span', 'ts', `[${fmtClock(entry.time)}]`, node);
    const body = L.type || L.span ? el('span', 'tx', null, node) : node;
    fillNumberText(body, entry.text);
    if (L.type) body.style.setProperty('--n', String(Math.max(1, entry.text.length)));
    entry.cnt = el('span', 'cnt', entry.count > 1 ? `×${entry.count}` : '', node);
    if (L.clock === 'right') el('span', 'ts', fmtClock(entry.time), node);
    entry.node = node;
    this.lines.appendChild(node);
    while (this.lines.childElementCount > L.max) this.lines.firstElementChild.remove();
  }

  setFilter(id) {
    if (!this.tabs.has(id) || id === this.filter) return;
    this.tabs.get(this.filter).node?.classList.remove('on');
    this.filter = id;
    this.tabs.get(id).node?.classList.add('on');
    this.lines.textContent = '';
    for (const e of this.entries) e.node = null;
    const shown = this.entries.filter((e) => this._passes(e.channel)).slice(-this.L.max);
    for (const e of shown) this._append(e);
  }
}
