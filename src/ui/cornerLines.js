import { CONFIG } from '../core/config.js';
import { qualityLabel } from '../render/autoQuality.js';
import { el, num } from './dom.js';

// The top-right corner's lines (ADR-no-minimap): the FPS readout (Settings → Show FPS), and in a boss
// rush the fight's number and the rush's time with the split against the best rush (ADR-179,
// ADR-settings-panel). Nothing else: the minimap disc that stood above them was removed (the owner,
// 2026-12-10: "not required"); an arena with one boss needs no map.

export class CornerLines {
  constructor(game, parent) {
    this.game = game;
    this.root = el('div', 'ab-corner ab-play', null, parent);
    this.fpsEl = el('div', 'ab-corner-line fps', '', this.root);
    // the boss rush's line (ADR-179): the fight's number and the rush's time, small
    this.rushEl = el('div', 'ab-corner-line rush', '', this.root);
    this._rush = null;
    // ... and against the best rush's splits (green ahead, red behind; ADR-settings-panel)
    this.splitEl = el('div', 'ab-corner-line split', '', this.root);
    this._split = null;
    this.textAcc = 1;
    this._fps = '';
    this._fpsOn = null;
  }

  update(dt) {
    this._rushLine();
    this.textAcc += dt;
    if (this.textAcc >= 0.12) {
      this.textAcc = 0;
      this._text();
    }
  }

  _text() {
    const g = this.game;
    const on = !!g.settings?.showFps;
    if (on !== this._fpsOn) {
      this._fpsOn = on;
      this.fpsEl.classList.toggle('on', on);
    }
    if (on) {
      const q = qualityLabel(g.settings, g.autoQ, CONFIG.quality);
      const s = `FPS ${Math.round(num(g.fps))}  ·  ${q}`;
      if (s !== this._fps) {
        this._fps = s;
        this.fpsEl.textContent = s;
      }
    }
  }

  /** '3 / 8  4:12.3': written only when it changes (a tenth of a second); hidden outside a rush. */
  _rushLine() {
    const c = this.game.flow?.recorder?.rushClock?.();
    let s = '';
    if (c) {
      const ds = Math.floor(num(c.ms) / 100);
      const t = ds % 10, sec = Math.floor(ds / 10) % 60, m = Math.floor(ds / 600);
      s = `${c.index} / ${c.count}  ${m}:${sec < 10 ? '0' : ''}${sec}.${t}`;
    }
    this._splitLine(c);
    if (s === this._rush) return;
    if (!s !== !this._rush) this.rushEl.classList.toggle('on', !!s);
    this._rush = s;
    this.rushEl.textContent = s;
  }

  /** '-0:12.4' / '+0:03.1' against the best rush; hidden without a best (or outside a rush). */
  _splitLine(c) {
    const d = c ? c.delta : null;
    let s = '';
    if (typeof d === 'number' && Number.isFinite(d)) {
      const ds = Math.floor(Math.abs(d) / 100);
      const t = ds % 10, sec = Math.floor(ds / 10) % 60, m = Math.floor(ds / 600);
      s = `${d < 0 ? '-' : '+'}${m}:${sec < 10 ? '0' : ''}${sec}.${t}`;
    }
    if (s === this._split) return;
    this._split = s;
    this.splitEl.textContent = s;
    this.splitEl.className = `ab-corner-line split${s ? ' on' : ''}${s && d < 0 ? ' ahead' : s ? ' behind' : ''}`;
  }
}
