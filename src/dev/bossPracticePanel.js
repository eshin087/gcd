// The boss practice's buttons (bossPractice.js): a strip at the foot of the screen that never leaves (which version is drawn, play
// again, pause, the menu) and a menu that folds away (every move of the boss with a search, his phases, the opponent, the speed,
// the camera). Mouse, touch, keys and pad reach the same calls. Plain buttons only: the touch layer clicks those by hand on a
// quick second tap (ui/touch.js), and lets nothing scroll but what is marked `gm-scroll`.
import { el, setText, setClass, button } from './labDom.js';
import { copyText, isTyping, keepKeys, norm, words } from './labFind.js';
import { keyLabel } from '../core/bindings.js';
import { SIDES, SPEEDS, doing } from './bossPracticeMoves.js';

const fin = (v, d) => (Number.isFinite(v) ? v : d);
const styleId = 'gcd-boss-practice-style'; // (not an UPPER_CASE const: the glyph check reads those as glyph strings)
const oldInk = '#ff9d45', newInk = '#4fd8ff'; // PREVIOUS and NEW, as the Motion Lab marks them
export const MENU = 372; // px wide, on a screen with room for it
const LATE = { text: 'Switched on mid-move: this pose is still part PREVIOUS. AGAIN plays NEW from the start' };
const CSS = `
.bp-bar, .bp-root { --bp-line: rgba(207, 214, 230, 0.2); --bp-ink: #d9e0ec; --bp-dim: #8b95a8; --bp-on: ${oldInk}; box-sizing: border-box; pointer-events: auto;
  color: var(--bp-ink); font: 11px/1.35 'JetBrains Mono', 'Cascadia Mono', ui-monospace, Menlo, Consolas, monospace; user-select: none; -webkit-user-select: none; }
.bp-bar.new, .bp-root.new { --bp-on: ${newInk}; }
.bp-bar *, .bp-root * { box-sizing: border-box; }
.bp-hide { display: none !important; }
/* (this page opens in the fight: the title never shows) */
.ab-title { display: none !important; }
.bp-bar { position: absolute; left: 50%; bottom: calc(8px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 41; max-width: calc(100% - 16px); text-align: center; pointer-events: none; }
.bp-bar.up { bottom: 66px; }
.bp-now { margin-bottom: 4px; min-height: 15px; color: var(--bp-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 0 3px #000, 0 1px 2px #000; }
.bp-now b { color: #fff; font-weight: 700; }
.bp-note { margin: 0 auto 4px; padding: 4px 8px; width: fit-content; max-width: 460px; background: rgba(6, 9, 14, 0.9); border: 1px solid var(--bp-line); color: #ffd9a8; }
.bp-note .bp-btn { margin-left: 8px; pointer-events: auto; }
.bp-keys { display: inline-flex; gap: 4px; padding: 4px; pointer-events: auto; background: rgba(6, 9, 14, 0.82); border: 1px solid var(--bp-line); border-bottom: 2px solid var(--bp-on); }
.bp-btn { flex: 0 0 auto; min-height: 26px; padding: 3px 8px; border: 1px solid var(--bp-line); border-radius: 0; background: rgba(24, 30, 42, 0.75); color: var(--bp-ink);
  font: inherit; letter-spacing: 0.04em; white-space: nowrap; cursor: pointer; touch-action: manipulation; overflow: visible; }
@media (hover: hover) { .bp-btn:hover { border-color: #fff; color: #fff; } .bp-row:hover { background: rgba(207, 214, 230, 0.1); } }
.bp-btn.on { background: rgba(207, 214, 230, 0.86); border-color: #fff; color: #0a0d13; font-weight: 700; }
.bp-btn.pad { outline: 2px solid #fff; outline-offset: 1px; }
.bp-btn i { font-style: normal; opacity: 0.6; margin-left: 5px; font-size: 9px; }
.bp-ver { min-width: 172px; padding: 0; display: inline-flex; border-color: var(--bp-on); }
.bp-ver span { flex: 1; padding: 5px 7px; color: var(--bp-dim); }
.bp-ver span.on { color: #0a0d13; font-weight: 800; background: var(--bp-on); }
.bp-root { position: absolute; right: 12px; top: 108px; bottom: calc(66px + env(safe-area-inset-bottom, 0px)); width: ${MENU}px; z-index: 40; display: flex; flex-direction: column;
  background: rgba(6, 9, 14, 0.9); border: 1px solid var(--bp-line); border-top: 2px solid var(--bp-on); }
.bp-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-bottom: 1px solid var(--bp-line); }
.bp-title { flex: 1; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bp-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.bp-ctl { flex: 0 0 auto; padding: 5px 8px 6px; border-bottom: 1px solid var(--bp-line); scrollbar-width: thin; scrollbar-color: rgba(207, 214, 230, 0.3) transparent; }
.bp-line { display: flex; gap: 3px; align-items: center; padding: 2px 0; }
.bp-set { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 3px; }
.bp-lbl { flex: 0 0 66px; color: var(--bp-dim); font-size: 10px; }
.bp-line .bp-btn { min-height: 22px; padding: 1px 6px; font-size: 10px; }
.bp-boss { flex: 1; min-width: 0; height: 24px; background: #141a25; color: #fff; border: 1px solid var(--bp-line); font: inherit; }
.bp-boss.pad { outline: 2px solid #fff; }
.bp-pick { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.bp-q { flex: 0 0 auto; margin: 6px 8px; padding: 4px 7px; border: 1px solid var(--bp-line); border-radius: 0; background: rgba(0, 0, 0, 0.45); color: #fff; font: inherit; outline: none; user-select: text; -webkit-user-select: text; }
.bp-q:focus { border-color: #fff; }
.bp-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain; padding-bottom: 6px; scrollbar-width: thin; scrollbar-color: rgba(207, 214, 230, 0.3) transparent; }
.bp-cat { padding: 7px 8px 2px; color: var(--bp-dim); font-size: 10px; }
.bp-row { display: flex; width: 100%; align-items: center; gap: 7px; min-height: 22px; padding: 1px 8px; border: 0; border-left: 2px solid transparent; border-radius: 0; background: none; color: var(--bp-ink);
  font: inherit; text-align: left; cursor: pointer; touch-action: pan-y; }
.bp-row.on { background: rgba(207, 214, 230, 0.16); border-left-color: var(--bp-on); color: #fff; }
.bp-row.pad { outline: 2px solid #fff; outline-offset: -2px; }
.bp-row.no .bp-name { color: var(--bp-dim); }
.bp-dot { flex: 0 0 6px; height: 6px; border-radius: 50%; background: #cfd6e6; opacity: 0.75; }
.bp-dot.blue { background: #5fb4ff; opacity: 1; } .bp-dot.red { background: #ff5a4a; opacity: 1; } .bp-dot.none { background: none; }
.bp-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bp-ph { color: var(--bp-dim); font-size: 10px; }
.bp-none { padding: 8px; color: var(--bp-dim); }
/* (a narrow window on a PC: the strip in two rows, the menu over them, the game's own hint line out of their way) */
@media (max-width: 830px) { .ab-hint { display: none !important; } }
@media (max-width: 600px) {
  .bp-bar { left: 8px; right: 8px; transform: none; }
  .bp-keys { flex-wrap: wrap; justify-content: center; }
  html:not(.gcd-touch) .bp-root { bottom: 104px; }
}
.gcd-touch .bp-bar { left: calc(42% + 6px); transform: none; width: min(31.5vw, 340px); }
.gcd-touch .bp-bar.up { left: 38%; } /* (over a review's bar: off the pad's second row) */
.gcd-touch .bp-now { font-size: 10px; }
.gcd-touch .bp-note { margin: 0 14% 4px -14%; } /* (off BLOCK) */
.gcd-touch .bp-keys { display: flex; flex-wrap: nowrap; gap: 3px; padding: 3px; }
.gcd-touch .bp-keys .bp-btn { flex: 1 1 0; min-width: 0; min-height: 38px; padding: 0; }
.gcd-touch .bp-keys .bp-ver { flex: 2.6 1 0; min-width: 92px; }
.gcd-touch .bp-ver span { display: none; padding: 12px 0; } .gcd-touch .bp-ver span.on { display: block; }
.gcd-touch .bp-keys .wide { display: none; }
.gcd-touch .bp-btn i { display: none; }
.gcd-touch .bp-row { min-height: 34px; } .gcd-touch .bp-head .bp-btn { min-height: 34px; } .gcd-touch .bp-line .bp-btn { min-height: 32px; padding: 1px 9px; } .gcd-touch .bp-boss, .gcd-touch .bp-q { height: 34px; font-size: 16px; }
@media (max-height: 520px) {
  .bp-root { top: calc(6px + env(safe-area-inset-top, 0px)); bottom: calc(6px + env(safe-area-inset-bottom, 0px)); right: calc(6px + env(safe-area-inset-right, 0px)); width: min(700px, calc(100% - 12px)); z-index: 43; }
  .bp-body { flex-direction: row; }
  .bp-ctl { flex: 0 0 54%; overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain; border-bottom: 0; border-right: 1px solid var(--bp-line); }
  .bp-lbl { flex-basis: 58px; }
}
/* held upright the strip lies under the touch pad, off the two of them; the menu over it. (.high: a pad set so low that nothing is
   free under it, or a review's bar there: the strip is up under his bar, the menu down to the foot) */
@media (max-width: 560px) {
  .bp-root { left: 6px; right: 6px; width: auto; top: calc(118px + env(safe-area-inset-top, 0px)); bottom: calc(82px + env(safe-area-inset-bottom, 0px)); z-index: 43; }
  .bp-root.high { top: calc(200px + env(safe-area-inset-top, 0px)); bottom: 6px; }
  .bp-pick { order: -1; flex: 1 1 50%; border-bottom: 1px solid var(--bp-line); }
  .bp-ctl { flex: 0 1 48%; overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain; border-bottom: 0; }
  .gcd-touch .bp-bar, .gcd-touch .bp-bar.up { left: 6px; right: 6px; width: auto; bottom: calc(6px + env(safe-area-inset-bottom, 0px)); }
  .gcd-touch .bp-bar.high { bottom: auto; top: calc(118px + env(safe-area-inset-top, 0px)); }
  .gcd-touch .bp-note { margin: 0 auto 4px; }
}
`;

const PART_TEXT = [['whole', 'WHOLE'], ['first', 'FIRST BLOW'], ['chain', 'AS IN A FIGHT']];
const FAR = [0, 2, 4, 6, 9];

export class PracticePanel {
  constructor(game, practice) {
    this.game = game;
    this.P = practice;
    this.open = false;
    this.lines = []; // what the pad walks: one array of buttons per line
    this.at = [0, 0];
    this.padOn = false; // the pad is in the menu, not in the hero's hands
    this.query = '';
    this.saidT = 0;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
    this._build();
    this._keys();
    this._pad();
    this.toggle(!practice.row && practice.foe !== 'fight');
    this.refresh();
  }

  // ---------------------------------------------------------------- build
  _build() {
    const P = this.P, g = this.game;
    if (!document.getElementById?.(styleId)) {
      const s = el('style', '', CSS, document.head ?? document.body);
      s.id = styleId;
    }
    const host = document.getElementById?.('ui') ?? document.body;
    const btn = (parent, text, fn, title = '', key = null, cls = '') => {
      const b = button(parent, text, fn, `bp-btn ${cls}`.trim());
      b.classList?.remove?.('lab-btn'); // (the Lab's own look for its buttons)
      if (title) b.title = title;
      if (key) el('i', '', keyLabel(key), b);
      return b;
    };
    const live = P.live ? '' : ' (the page loads again at the same place)';

    // ---- the strip
    const bar = (this.bar = el('div', 'bp-bar', null, host));
    // (the Lab's own badge sits there; a review's bar under it stays)
    this.up = /[?&]review=/.test(globalThis.location?.search ?? '');
    setClass(bar, 'up', this.up);
    this.note = el('div', 'bp-note bp-hide', null, bar);
    this.noteText = el('span', '', '', this.note);
    this.offer = btn(this.note, 'OPEN ITS ARENA', () => P.goStage(false));
    this.line = el('div', 'bp-now', null, bar);
    this.b1 = el('b', '', '', this.line);
    this.b2 = el('span', '', '', this.line);
    const K = el('div', 'bp-keys', null, bar);
    this.ver = btn(K, '', () => P.flip(), `NEW is what ships, PREVIOUS the bosses before the overhaul: the same fight, another body drawn${live}`, null, 'bp-ver');
    this.vOld = el('span', '', 'PREVIOUS', this.ver);
    this.vNew = el('span', '', 'NEW', this.ver);
    el('i', '', keyLabel('KeyQ'), this.vNew);
    btn(K, 'AGAIN', () => P.again(), 'play it again from the marks', 'KeyC');
    this.loopB = btn(K, 'LOOP', () => P.setLoop(), 'play it again and again', 'KeyX', 'wide');
    this.slowB = btn(K, '×1', () => P.slower(), 'slow motion: 1, 0.5, 0.25', 'KeyZ', 'wide');
    this.pauseB = btn(K, 'PAUSE', () => P.pause(), 'time stands still; the version can still be switched', 'KeyP');
    btn(K, 'FRAME', () => P.frame(), 'one frame on (1/60 s)', 'Period', 'wide');
    this.menuB = btn(K, 'MENU', () => this.toggle(), 'every move, state and setting', 'KeyT');

    // ---- the menu
    const root = (this.root = el('div', 'bp-root bp-hide', null, host));
    root.addEventListener('contextmenu', (e) => e.preventDefault?.());
    const head = el('div', 'bp-head', null, root);
    this.title = el('span', 'bp-title', 'BOSS PRACTICE', head);
    const close = btn(head, 'CLOSE', () => this.toggle(false), 'fold the menu away', 'KeyT');
    const body = el('div', 'bp-body', null, root);
    const ctl = el('div', 'bp-ctl gm-scroll', null, body);
    const line = (name, items) => {
      const L = el('div', 'bp-line', null, ctl), out = [];
      el('span', 'bp-lbl', name, L);
      const set = el('div', 'bp-set', null, L);
      for (const [text, fn, title, on] of items) {
        const b = btn(set, text, fn, title);
        out.push(b);
        if (on) this.lit.push([b, on]);
      }
      this.lines.push(out);
      return out;
    };
    this.lit = []; // [button, is it on?]
    this.lines.push([close]);

    const bl = el('div', 'bp-line', null, ctl);
    el('span', 'bp-lbl', 'Boss', bl);
    const S = (this.boss = keepKeys(el('select', 'bp-boss', null, bl)));
    for (const L of g.levels ?? []) {
      const o = el('option', '', `${L.boss ?? L.name}`, S);
      o.value = L.id;
      if (L.id === g.level?.id) o.selected = true;
    }
    S.addEventListener('change', () => {
      const to = S.value;
      S.blur?.();
      if (to !== g.level?.id) P.goTo(to);
    });
    this.lines.push([S]);

    const word = P.cat.word;
    line(word, Array.from({ length: P.cat.phases }, (_, i) => [String(i + 1), () => P.setPhase(i + 1), `he stands in ${word.toLowerCase()} ${i + 1}`, () => P.d.phase === i + 1]));
    line('Opponent', [
      ['PASSIVE', () => P.setFoe('passive'), 'he stands, turns to you and takes your cuts', () => P.foe !== 'fight'],
      ['NORMAL FIGHT', () => P.setFoe('fight'), 'the fight as it is played; you cannot die', () => P.foe === 'fight'],
    ]);
    line('Plays', [
      ...PART_TEXT.map(([k, text]) => [text, () => P.setPart(k), { whole: 'the whole string', first: 'its first blow only', chain: 'with the moves he follows it with in a fight' }[k], () => P.part === k]),
      ['LOOP', () => P.setLoop(), 'again and again', () => P.loop],
    ]);
    line('Speed', [
      ...SPEEDS.map((v) => [`×${v}`, () => P.setSpeed(v), '', () => !P.paused && P.speed === v]),
      ['PAUSE', () => P.pause(), '', () => P.paused],
      ['FRAME', () => P.frame(), 'one frame on (1/60 s)'],
    ]);
    line('Camera', [['GAME', () => P.setSide(null), "the game's own", () => !P.side], ...Object.keys(SIDES).map((k) => [k.toUpperCase(), () => P.setSide(k), `from his ${k}`, () => P.side === k])]);
    line('You', [
      ['WALKED', () => P.setHero('page'), 'the page runs you round him in the movement rows, until you take the stick', () => P.hero === 'page' && !P.mine],
      ['MY HANDS', () => P.setHero('me'), 'you run where you like and he follows, for as long as you like', () => P.hero === 'me' || P.mine],
    ]);
    line('Distance', FAR.map((m) => [m ? `${m} m` : 'ITS OWN', () => P.setDist(m), m ? `you start ${m} m from him` : 'where each move is meant to start', () => P.dist === m]));
    const lab = /[?&]stage=lab\b/.test(globalThis.location?.search ?? '');
    line('Page', [
      ['RESET', () => P.reset(), 'everything as at the start; he stands'],
      ['COPY LINK', () => this._copy(), 'a link to exactly this'],
      [lab ? 'ITS ARENA' : 'TRAINING ROOM', () => P.goStage(!lab), lab ? 'this boss in the arena of his level' : 'this boss in the training room'],
    ]);

    // ---- what there is to play
    const pick = el('div', 'bp-pick', null, body);
    const q = (this.q = keepKeys(el('input', 'bp-q', null, pick)));
    q.type = 'search';
    q.placeholder = 'Find a move or a state';
    q.autocomplete = 'off';
    q.spellcheck = false;
    q.addEventListener('input', () => this.find(q.value));
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = this.rows.find((r) => r.seen);
        if (first) this._pick(first.r);
        q.blur?.();
      } else if (e.key === 'Escape') {
        if (q.value) this.find('');
        else q.blur?.();
      } else return;
      e.preventDefault?.();
    });
    // (a press anywhere else is the end of typing: the letters are commands again)
    globalThis.addEventListener?.('pointerdown', (e) => e.target !== q && document.activeElement === q && q.blur?.(), true);
    const list = (this.list = el('div', 'bp-list gm-scroll', null, pick));
    this.rows = [];
    this.cats = [];
    for (const G of P.cat.groups) {
      const h = el('div', 'bp-cat', G.name, list), mine = [];
      this.cats.push({ h, mine });
      for (const r of G.rows) {
        const b = button(list, '', () => this._pick(r), 'bp-row');
        b.classList?.remove?.('lab-btn');
        el('span', `bp-dot ${r.kind === 'move' ? r.tell ?? 'normal' : 'none'}`, null, b);
        el('span', 'bp-name', r.label, b);
        el('span', 'bp-ph', this._phases(r) + (r.arena && lab ? ' arena' : ''), b);
        b.title = [r.id, r.arena ? 'it uses pieces of his own arena' : '', r.note ?? ''].filter(Boolean).join(' · ');
        setClass(b, 'no', !!(r.arena && lab));
        const row = { r, b, seen: true, hay: norm(`${r.label} ${r.name} ${G.name} ${r.tell ?? ''}`) };
        mine.push(row);
        this.rows.push(row);
      }
    }
    this.none = el('div', 'bp-none bp-hide', '', list);
    this.fixed = this.lines.length;
    this._lines();
  }

  /** The phases a move is used in, when it is not all of them. */
  _phases(r) {
    const all = this.P.cat.phases, p = r.phases, w = this.P.cat.word[0];
    if (r.to || p.length >= all) return '';
    return p.at(-1) === all && p.length > 1 && p.length === all - p[0] + 1 ? `${w}${p[0]}+` : `${w}${p.join(',')}`;
  }

  _pick(row) {
    this.P.pick(row);
    // (on a phone the menu covers the fight: it makes room for what was asked for)
    if (this._small()) this.toggle(false);
  }
  _small() {
    return !!this.game.touch?.active || fin(globalThis.innerHeight, 900) < 521 || fin(globalThis.innerWidth, 1200) < 561;
  }

  async _copy() {
    const ok = await copyText(this.P.address());
    this.P.say(ok ? 'The link is copied' : this.P.address());
  }

  find(query) {
    this.query = String(query ?? '');
    if (this.q.value !== this.query) this.q.value = this.query;
    const ws = words(this.query);
    let n = 0;
    for (const row of this.rows) {
      row.seen = ws.every((w) => row.hay.includes(w));
      if (row.seen) n++;
      setClass(row.b, 'bp-hide', !row.seen);
    }
    for (const c of this.cats) setClass(c.h, 'bp-hide', !c.mine.some((r) => r.seen));
    setClass(this.none, 'bp-hide', n > 0);
    setText(this.none, `Nothing is called "${this.query}"`);
    this._lines();
  }
  _lines() {
    this.lines.length = this.fixed;
    for (const row of this.rows) if (row.seen) this.lines.push([row.b]);
  }

  toggle(on = !this.open) {
    if (!this.root) return;
    this.open = !!on;
    setClass(this.root, 'bp-hide', !this.open);
    setClass(this.menuB, 'on', this.open);
    if (!this.open) {
      this.q.blur?.();
      this._padOut();
    } else this._show(this.rows.find((r) => r.r === this.P.row)?.b);
  }
  _show(node) {
    node?.scrollIntoView?.({ block: 'nearest' });
  }

  // ---------------------------------------------------------------- what is on
  refresh() {
    const P = this.P;
    if (!this.bar) return;
    const neu = P.version !== '0', piece = neu && P.version !== 'a' ? ` ${P.version}` : '';
    for (const n of [this.bar, this.root]) setClass(n, 'new', neu);
    setClass(this.vOld, 'on', !neu);
    setClass(this.vNew, 'on', neu);
    if (this._piece !== piece) {
      // (a piece of it asked for by the address, `anatomy=walk`)
      this._piece = piece;
      this.vNew.firstChild ? (this.vNew.firstChild.nodeValue = `NEW${piece}`) : (this.vNew.textContent = `NEW${piece}`);
    }
    setClass(this.loopB, 'on', P.loop);
    setClass(this.pauseB, 'on', P.paused);
    if (this.slowB.firstChild) this.slowB.firstChild.nodeValue = `×${P.speed}`;
    setClass(this.slowB, 'on', P.speed !== 1);
    for (const [b, on] of this.lit) setClass(b, 'on', on());
    for (const row of this.rows) setClass(row.b, 'on', row.r === P.row);
    // (a still picture of a NEW that was not on from the start is not what NEW looks like there)
    const N = P.note ?? (neu && P.paused && P.late ? LATE : null);
    setClass(this.note, 'bp-hide', !N);
    if (N) {
      setText(this.noteText, N.text);
      setClass(this.offer, 'bp-hide', N.offer !== 'arena');
    }
    this._line();
  }

  /** One line over the strip: who, which phase, what plays. */
  _line() {
    const P = this.P, d = P.d, r = P.row, playing = P.ph === 'run' || P.ph === 'set' || P.ph === 'walk' || P.ph === 'tail';
    const now = doing(d), said = now && d.kit?.MOVES?.[now] ? d.attackLabel?.(now) : now && !d.kit ? d.attackLabel?.(now) ?? now : null;
    let what = 'he stands, cut him';
    if (P.foe === 'fight') what = said ? `the fight: ${said}` : 'the fight';
    else if (playing && r) what = `${r.label}${P.part === 'first' && r.many ? ', first blow' : P.part === 'chain' && said && said !== r.label ? `, then ${said}` : ''}${r.foot && (P.mine || P.hero === 'me') ? ': he follows you' : r.waits ? ': cut into it' : ''}`;
    else if (r) what = P.count ? `${r.label}: played` : r.label;
    if (d.h || !d.kit) what = what.replace(/^he stands, cut him$/, 'it stands, cut it').replace(': he follows you', ': it follows you');
    const time = P.paused ? ' · paused' : P.speed !== 1 ? ` · ×${P.speed}` : '';
    setText(this.b1, what);
    setText(this.b2, ` · ${P.cat.word.toLowerCase()} ${d.phase}${P.loop && r && P.foe !== 'fight' ? ` · loop ${P.count + (playing ? 1 : 0)}` : ''}${time}`);
  }

  update(rdt) {
    if (!this.bar) return;
    const P = this.P, g = this.game, away = g.state === 'paused' || !!P.away;
    if (this._away !== away) {
      this._away = away;
      setClass(this.bar, 'bp-hide', away);
      setClass(this.root, 'bp-hide', away || !this.open);
      if (away) this._padOut();
    }
    // (a line said while the page loads is read once it is up)
    if (P.note && !P.note.offer && !away && P.ph !== 'boot' && (P.note.left -= rdt) < 0) P.say(null);
    // (the Lab writes the time scale's name where the strip is)
    if (!this.badge) this.badge = document.querySelector?.('.lab-badge') ?? null;
    if (this.badge) setClass(this.badge, 'bp-hide', !away);
    this.saidT -= rdt;
    if (this.saidT > 0) return;
    this.saidT = 0.12;
    this._seat();
    const phase = P.d.phase, ph = P.ph;
    if (this._phase !== phase || this._ph !== ph || this._foe !== P.foe) {
      this._phase = phase;
      this._ph = ph;
      this._foe = P.foe;
      this.refresh();
    } else this._line();
  }
  /** Is there room for the strip under the touch pad (the player's own place for it: ui/touch.js)? */
  _seat() {
    const t = this.game.touch, G = t?.active ? t.padGeo : null, high = !!G && (this.up || fin(globalThis.innerHeight, 0) - G.cy < 78);
    if (this._high === high) return;
    this._high = high;
    setClass(this.bar, 'high', high);
    setClass(this.root, 'high', high);
  }

  // ---------------------------------------------------------------- keys
  _keys() {
    if (typeof addEventListener !== 'function') return;
    const P = this.P, g = this.game;
    const DO = {
      KeyQ: () => P.flip(), KeyC: () => P.again(), KeyX: () => P.setLoop(), KeyZ: () => P.slower(), KeyP: () => P.pause(), Period: () => P.frame(),
      KeyV: () => P.nextSide(), KeyG: () => P.setFoe(), KeyB: () => P.reset(), KeyT: () => this.toggle(), BracketLeft: () => P.move(-1), BracketRight: () => P.move(1),
    };
    const held = new Set(['Period', 'BracketLeft', 'BracketRight']); // (held down, these go on)
    addEventListener('keydown', (e) => {
      const fn = DO[e.code];
      if (!fn || isTyping(e) || e.ctrlKey || e.metaKey || e.altKey || g.state === 'paused' || P.away) return;
      // (a key the player has put a move of the hero on is the hero's; the Lab's brackets are the Lab's while it is open)
      const kb = g.input?.bindings?.kb;
      if (kb && Object.values(kb).some((codes) => codes?.includes?.(e.code))) return;
      if (g.lab?.open && e.code.startsWith('Bracket')) return;
      e.preventDefault?.();
      e.stopPropagation?.();
      if (e.repeat && !held.has(e.code)) return;
      try {
        fn();
      } catch (err) {
        console.error('[practice] key', e.code, err);
      }
    }, true);
  }

  // ---------------------------------------------------------------- the pad
  /** D-pad left: the version. Right: again; held: the menu, where the pad stays (up / down, A; B or START to leave). The hero's own
   *  buttons are untouched outside it. */
  _pad() {
    const pad = this.game.gamepad;
    if (typeof pad?._play !== 'function') return;
    const play = pad._play, B = { A: 0, B: 1, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
    let t0 = 0, dir = 0, next = 0;
    const now = () => globalThis.performance?.now?.() ?? 0;
    pad._play = (...a) => {
      const on = (i) => pad.eff[i], hit = (i) => pad.eff[i] && !pad.prev[i], free = (i) => !this.game.input?.bindings?.padAction?.(i);
      if (this.padOn && !this.open) this._padOut();
      if (!this.padOn) {
        if (hit(B.LEFT) && free(B.LEFT)) this.P.flip();
        if (free(B.RIGHT)) {
          if (hit(B.RIGHT)) t0 = now();
          else if (t0 && on(B.RIGHT) && now() - t0 > 380) {
            t0 = 0;
            this._padIn();
            return;
          } else if (t0 && !on(B.RIGHT)) {
            t0 = 0;
            this.P.again();
          }
        }
        return play.apply(pad, a);
      }
      const y = (on(B.DOWN) ? 1 : on(B.UP) ? -1 : 0) || (Math.abs(a[1]) > 0.5 ? Math.sign(a[1]) : 0), x = (on(B.RIGHT) ? 1 : on(B.LEFT) ? -1 : 0) || (!y && Math.abs(a[0]) > 0.5 ? Math.sign(a[0]) : 0);
      const want = y * 2 || x;
      if (want && (want !== dir || now() > next)) {
        next = now() + (want === dir ? 70 : 320);
        this._walk(x && !y ? 0 : y, y ? 0 : x);
      }
      dir = want;
      if (hit(B.A)) this._press();
      if (hit(B.B) || hit(B.START)) this.toggle(false); // (as the game's own menus)
      return undefined;
    };
  }
  _padIn() {
    if (this.padOn) return;
    this.toggle(true);
    this.padOn = true;
    this.game.input?.releasePad?.();
    const i = this.lines.findIndex((L) => L[0] === this.rows.find((r) => r.r === this.P.row)?.b);
    this._focus(i < 0 ? this.fixed : i, 0);
  }
  _padOut() {
    if (!this.padOn) return;
    this.padOn = false;
    this._focus(-1, 0);
    this.game.gamepad?._blockHeld?.(); // (the button that closed it is not a move of the hero's)
  }
  _focus(i, j) {
    for (const L of this.lines) for (const b of L) setClass(b, 'pad', false);
    if (i < 0) return;
    const L = this.lines[(i + this.lines.length) % this.lines.length];
    this.at = [(i + this.lines.length) % this.lines.length, Math.min(j, L.length - 1)];
    const b = L[this.at[1]];
    setClass(b, 'pad', true);
    this._show(b);
  }
  _walk(dy, dx) {
    const [i, j] = this.at, L = this.lines[i] ?? this.lines[0];
    if (dx && L[0] === this.boss) {
      const S = this.boss, n = S.options.length;
      S.selectedIndex = (S.selectedIndex + dx + n) % n;
    } else if (dx) this._focus(i, (j + dx + L.length) % L.length);
    else if (dy) this._focus(i + dy, j);
  }
  _press() {
    const b = this.lines[this.at[0]]?.[this.at[1]];
    if (b === this.boss) {
      if (b.value !== this.game.level?.id) this.P.goTo(b.value);
    } else b?.click?.();
    if (this.padOn && this.rows.some((r) => r.b === b)) this.toggle(false);
  }
}
