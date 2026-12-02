import { PREF_DEFS } from '../game/prefs.js';
import { button, el } from './dom.js';

// The SETTINGS panel (pause menu → SETTINGS; game/prefs.js; ADR-settings-panel): one row per setting,
// grouped SOUND / VIEW / CONTROLS. A click on a row (or the pad's A, the right arrow) steps it on; its ‹
// steps it back (the left arrow, the pad's D-pad left). RESET puts every setting back, BACK / Esc / the
// pad's B close the panel and leave the pause menu open. The settings apply at once (main.js
// applyPrefs) and are saved per browser. The same shape as the CONTROLS panel (ui/remap.js): the pause
// root takes the class 'remap' so its own list hides while this one is open.

export class SettingsPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this.rows = [];
    this.hot = null;
    this.root = el('div', 'ab-remap ab-settings', null, parent);
    const panel = el('div', 'ab-remap-panel ab-panel', null, this.root);
    el('div', 'ab-pause-title', 'SETTINGS', panel);
    this.list = el('div', 'ab-remap-list', null, panel);
    let group = null;
    for (const d of PREF_DEFS) {
      if (d.group !== group) {
        group = d.group;
        el('div', 'ab-set-group', group, this.list);
      }
      const line = el('div', 'ab-set-row', null, this.list);
      const back = button(line, 'ab-set-back', () => this.step(d.id, -1));
      back.textContent = '‹';
      const btn = button(line, 'ab-remap-row ab-set-main', () => this.step(d.id, 1));
      el('span', 'n', d.label.toUpperCase(), btn);
      const v = el('span', 'v', '', btn);
      const row = { id: d.id, btn, back, v };
      line.addEventListener('pointerenter', () => (this.hot = row)); // the arrow keys step the row under the mouse
      this.rows.push(row);
    }
    this.hint = el('div', 'ab-remap-hint', 'click a setting to change it  ·  ‹ steps back  ·  Esc: back', panel);
    const foot = el('div', 'ab-remap-foot', null, panel);
    this.btnReset = button(foot, '', () => this.game.prefs?.reset?.());
    this.btnReset.textContent = 'RESET ALL';
    this.btnBack = button(foot, 'primary', () => this.close());
    this.btnBack.textContent = 'BACK';
    if (typeof addEventListener === 'function') addEventListener('keydown', (e) => this._guard(() => this._onKey(e)), true);
    game.prefs?.onChange?.(() => this._render());
  }

  /** The buttons the gamepad walks (the rows, RESET, BACK); left / right step the row in focus. */
  get navButtons() {
    return [...this.rows.map((r) => r.btn), this.btnReset, this.btnBack];
  }

  step(id, dir) {
    this.game.prefs?.step?.(id, dir);
    this._render();
  }

  /** The pad's D-pad left / right on a focused row (ui/gamepad.js). */
  stepButton(btn, dir) {
    const r = this.rows.find((x) => x.btn === btn);
    if (r) this.step(r.id, dir);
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

  _onKey(e) {
    if (!this.on) return;
    const code = e?.code;
    const r = this.rows.find((x) => x.btn.classList?.contains('pad-focus')) ?? this.hot ?? null;
    if (code === 'Escape' || code === 'Backspace') {
      swallow(e); // Esc closes this panel, not the pause menu
      this.close();
    } else if ((code === 'ArrowLeft' || code === 'ArrowRight') && r) {
      swallow(e);
      this.step(r.id, code === 'ArrowLeft' ? -1 : 1);
    }
  }

  _render() {
    if (!this.on) return;
    const P = this.game.prefs;
    for (const r of this.rows) {
      const t = P?.text?.(r.id) ?? '';
      if (r.v.textContent !== t) r.v.textContent = t;
    }
    this.btnReset.classList.toggle('dim', !!P?.isDefault?.());
  }

  _guard(fn) {
    try {
      fn();
    } catch (err) {
      if ((this._errors = (this._errors ?? 0) + 1) <= 3) console.error('[settings] handler failed', err);
    }
  }
}

function swallow(e) {
  e.preventDefault?.();
  e.stopImmediatePropagation?.();
  e.stopPropagation?.();
}
