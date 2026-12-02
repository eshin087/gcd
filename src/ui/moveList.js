import { TELL } from '../combat/rules.js';
import { button, el } from './dom.js';

// The MOVES panel (pause menu → MOVES; ADR-settings-panel): every move of this level's boss the player
// has met so far (game/telemetry.js MoveLog.seen: the stored totals and this attempt), each with its
// tell, the answer it asks for, how often it came and how often it landed. Moves not met yet are not
// listed: the list fills in as he shows them. Read-only; BACK / Esc / the pad's B close it.

/** A tell's colour word and the answer it asks for (docs/COMBAT.md; combat/rules.js TELL). */
export const TELL_ANSWER = {
  [TELL.NORMAL]: { cls: 'n', word: 'WHITE', answer: 'block, parry or dodge' },
  [TELL.BLUE]: { cls: 'b', word: 'BLUE', answer: 'parry it' },
  [TELL.RED]: { cls: 'r', word: 'RED', answer: 'dodge it' },
  [TELL.BLACK]: { cls: 'k', word: 'BLACK', answer: 'dodge it' },
};

export class MoveListPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this.root = el('div', 'ab-remap ab-moves', null, parent);
    const panel = el('div', 'ab-remap-panel ab-panel', null, this.root);
    el('div', 'ab-pause-title', 'MOVES', panel);
    this.sub = el('div', 'ab-moves-sub', '', panel);
    this.list = el('div', 'ab-moves-list', null, panel);
    const foot = el('div', 'ab-remap-foot', null, panel);
    this.btnBack = button(foot, 'primary', () => this.close());
    this.btnBack.textContent = 'BACK';
    this.rows = [];
    if (typeof addEventListener === 'function') {
      addEventListener('keydown', (e) => {
        if (!this.on || (e?.code !== 'Escape' && e?.code !== 'Backspace')) return;
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        e.stopPropagation?.();
        this.close();
      }, true);
    }
  }

  get navButtons() {
    return [this.btnBack];
  }

  open() {
    this.on = true;
    this.root.classList.add('on');
    this.game.hud?.pauseUi?.root?.classList?.add('remap');
    this._render();
  }

  close() {
    if (!this.on) return;
    this.on = false;
    this.root.classList.remove('on');
    this.game.hud?.pauseUi?.root?.classList?.remove('remap');
  }

  _render() {
    const g = this.game, F = g.flow;
    let moves = [];
    try {
      moves = F?.moves?.seen?.((id) => F.moveLabel(id)) ?? [];
    } catch (err) {
      console.error('[moves] list failed', err);
    }
    this.sub.textContent = `${String(g.dragon?.name ?? '').toUpperCase()}  ·  ${moves.length ? `${moves.length} move${moves.length === 1 ? '' : 's'} met` : 'none met yet'}`;
    this.list.textContent = '';
    this.rows = moves;
    if (!moves.length) {
      el('div', 'ab-moves-none', 'his moves are written here as he shows them', this.list);
      return;
    }
    for (const m of moves) {
      const T = TELL_ANSWER[m.tell] ?? null;
      const row = el('div', 'ab-moves-row', null, this.list);
      el('span', 'nm', m.name, row);
      const t = el('span', `tl ${T?.cls ?? ''}`, null, row);
      el('b', '', T ? T.word : '—', t);
      el('span', 'an', T ? `  ${T.answer}` : '', t);
      const pct = m.seen > 0 ? Math.round((100 * m.hit) / m.seen) : 0;
      el('span', 'st', `${m.seen} seen · ${pct}% landed`, row);
    }
  }
}
