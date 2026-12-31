// The practice range's own small panel (ADR-shot-cut): shown while a situation of dev/shotCutRange.js runs, and
// in a free fight with the rule on. Each thing he throws (▶ yours to answer, WATCH the demonstration), the
// timing read back after every answer (how the press met the shot, or how a miss missed), and
// the three numbers worth trying by hand: the window, the power, the beat of a beam. Dev only (the Lab's).
import { el, button, setText, setClass } from './labDom.js';
import { SHOTCUT } from '../combat/shotcut/tuning.js';
import { shotCutSituations } from './shotCutRange.js';
import { bossKinds } from './training.js';

const styleId = 'gcd-shotcut-style';
const CSS = `
.sc-root { position: absolute; right: 14px; top: 186px; z-index: 40; width: 232px; pointer-events: auto; user-select: none; -webkit-user-select: none;
  font: 11px/1.35 ui-monospace, Menlo, Consolas, monospace; color: #d6e4f0; background: rgba(4, 10, 18, 0.86); border: 1px solid rgba(150, 200, 255, 0.35); }
.sc-root.hid { display: none; }
.sc-root.beside { right: 366px; }
.sc-h { display: flex; gap: 6px; align-items: center; padding: 6px 8px; cursor: pointer; color: #bfe0ff; font-weight: 800; letter-spacing: 0.16em; font-size: 10px; }
.sc-h .c { margin-left: auto; color: #7f93a8; }
.sc-b { padding: 0 8px 8px; max-height: calc(100vh - 226px); overflow-y: auto; scrollbar-width: thin; scrollbar-color: #3a5470 transparent; } .sc-root.shut .sc-b { display: none; }
.sc-r { display: flex; gap: 3px; align-items: center; margin-top: 3px; }
.sc-r .n { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sc-r .l { width: 56px; color: #7f93a8; font-size: 9px; letter-spacing: 0.1em; }
.sc-root .lab-btn { cursor: pointer; padding: 3px 6px; background: rgba(20, 36, 56, 0.7); color: #d6e4f0; border: 1px solid rgba(150, 200, 255, 0.28); font: inherit; font-size: 10px; border-radius: 2px; }
.sc-root .lab-btn:hover { border-color: #bfe0ff; color: #fff; }
.sc-root .lab-btn.on { background: rgba(130, 190, 255, 0.28); border-color: #bfe0ff; color: #fff; }
.sc-root .lab-btn.wide { flex: 1; text-align: center; }
.sc-s { margin-top: 7px; padding-top: 6px; border-top: 1px solid rgba(150, 200, 255, 0.18); }
.sc-n { display: flex; justify-content: space-between; color: #9fb4c8; } .sc-n b { color: #fff; font-size: 13px; }
.sc-w { position: relative; height: 10px; margin: 6px 0 4px; background: rgba(150, 200, 255, 0.1); }
.sc-w i { position: absolute; top: 0; bottom: 0; background: rgba(130, 200, 255, 0.35); }
.sc-w u { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #fff; opacity: 0; }
.sc-w u.bad { background: #ff7a60; }
.sc-t { min-height: 15px; color: #bfe0ff; } .sc-t.bad { color: #ff9a80; }
`;
// the timing strip: s from the blade's crossing at its left and right ends
const T0 = -0.2, T1 = 0.4;
const WINDOWS = [['strict', 0.1], ['normal', 0.16], ['easy', 0.24]];
const POWERS = [['×0.5', 0.5], ['×1', 1], ['×1.5', 1.5], ['×2', 2]];
const BEATS = [['slow', 1.25], ['normal', 1], ['fast', 0.8]];
const GREENS = [['burst', 'a'], ['cuts', 'b'], ['through', 'c'], ['erupts', 'd']];
const SAID = { cut: 'CUT', deflect: 'SENT BACK', reflect: 'SENT BACK, CHARGED', lock: 'HELD', carve: 'CUT', carved: 'CUT OFF', last: 'ALL HE HAS LEFT', unleash: 'LET GO' };

export class ShotCutPanel {
  constructor(game, lab) {
    this.game = game;
    this.lab = lab;
    this.T = lab.training;
    this.root = null;
    this.t = 0;
    this.last = { text: 'swing as it reaches you', bad: false, at: NaN };
    const on = (n, f) => game.events?.on?.(n, f);
    on('player:shotcut', (e) => this._said(e));
    on('player:hurt', (e) => this._missed(e));
  }

  /** Does anything on screen want it? */
  get wanted() {
    const T = this.T, s = T?.cur;
    return !!(this.game.shotCut && s && T.running && (s.shotcut || (s.id === 'fight' && this.game.shotCut.on)));
  }

  _said(e) {
    const sc = this.game.shotCut;
    if (!sc || !SAID[e.kind]) return;
    const duel = e.kind === 'carve' || e.kind === 'lock' || e.kind === 'last';
    const at = duel ? NaN : sc.sw.rel;
    this.last.text = `${SAID[e.kind]}${e.n > 1 && e.kind !== 'last' && e.kind !== 'reflect' ? ` · ${e.n}${duel ? ' to go' : ''}` : ''}${Number.isFinite(at) ? ` · ${at >= 0 ? '+' : ''}${at.toFixed(2)} s` : ''}`;
    this.last.bad = false;
    this.last.at = at;
    this.t = 0;
  }

  _missed(e) {
    const sc = this.game.shotCut;
    if (!sc?.on || !this.wanted || e?.kind === 'slash') return;
    const S = sc.sw, since = sc.time - sc.cutT, W = SHOTCUT.window * SHOTCUT.after * S.k;
    let text = 'hit: no swing', at = NaN;
    if (S.atk && !S.crossed) {
      text = `too late by ${Math.max(0.01, -S.rel).toFixed(2)} s`;
      at = S.rel;
    } else if (since < 0.9) {
      text = `too early by ${Math.max(0.01, since - W).toFixed(2)} s`;
      at = since;
      if (S.k < 1) text += ' (mashed)';
    }
    this.last.text = text;
    this.last.bad = true;
    this.last.at = at;
    this.t = 0;
  }

  _run(id) {
    this.game.shotCut?.reset();
    this.T.run(id);
    this.t = 0;
  }

  /** The rule in the game itself, once the range is left (`?shotcut=`). */
  _real(on) {
    if (this.T._shotCutSaved != null) this.T._shotCutSaved = on;
    else this.game.shotCut?.set(on);
  }
  get real() {
    return this.T._shotCutSaved ?? !!this.game.shotCut?.on;
  }

  _build() {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
    try {
      const host = document.getElementById?.('ui') ?? document.body;
      if (!host) return;
      if (!document.getElementById?.(styleId)) {
        const s = document.createElement('style');
        s.id = styleId;
        s.textContent = CSS;
        (document.head ?? document.body)?.appendChild(s);
      }
      const root = (this.root = el('div', 'sc-root hid', null, host));
      root.addEventListener('contextmenu', (e) => e.preventDefault?.());
      const h = el('div', 'sc-h', 'BLADE VS SHOTS', root);
      this.caret = el('span', 'c', '-', h);
      const shut = (v) => {
        setClass(root, 'shut', v);
        setText(this.caret, v ? '+' : '-');
      };
      h.addEventListener('click', () => shut(!root.classList.contains('shut')));
      if (this.game.touch?.active) shut(true); // (a phone's screen: folded until asked for)
      const b = el('div', 'sc-b', null, root);
      this.rows = [];
      const all = shotCutSituations(bossKinds(this.game));
      for (const s of all) {
        if (s.demo) continue;
        const r = el('div', 'sc-r', null, b), demo = all.find((x) => x.id === `${s.id}-demo`);
        const n = button(r, s.name, () => this._run(s.id), 'n');
        n.title = s.desc;
        const w = demo ? button(r, 'WATCH', () => this._run(demo.id)) : null;
        if (w) w.title = 'he plays it for you';
        this.rows.push({ id: s.id, el: n }, { id: demo?.id, el: w });
      }
      const fr = el('div', 'sc-r', null, b);
      this.fight = button(fr, 'FIGHT HIM WITH IT', () => {
        this._real(true);
        this._run('fight');
      }, 'wide');
      this.fight.title = 'the boss fights for real and the rule is on (you cannot die)';

      const st = el('div', 'sc-s', null, b);
      const nums = el('div', 'sc-n', null, st);
      const num = (name) => {
        const s = el('span', '', `${name} `, nums);
        return el('b', '', '0', s);
      };
      this.nStreak = num('streak');
      this.nBest = num('best');
      this.nPower = num('green');
      const w = el('div', 'sc-w', null, st);
      w.title = 'where the shot met the swing: the lit part is the window';
      this.zone = el('i', '', null, w);
      this.tick = el('u', '', null, w);
      this.said = el('div', 'sc-t', '', st);

      const tn = el('div', 'sc-s', null, b);
      const choice = (label, title, opts, get, set) => {
        const r = el('div', 'sc-r', null, tn);
        el('span', 'l', label, r).title = title;
        return opts.map(([name, v]) => ({ v, get, el: button(r, name, () => set(v), 'wide') }));
      };
      this.picks = [
        ...choice('TIMING', 'how much a press may be off and still meet the shot: strict, normal, easy', WINDOWS, () => SHOTCUT.window, (v) => (SHOTCUT.window = v)),
        ...choice('POWER', 'the damage of everything sent back and of the green let go', POWERS, () => SHOTCUT.dmgK, (v) => (SHOTCUT.dmgK = v)),
        ...choice('GREEN', 'what the green he had stored does in the boss (?greenHit=): it cracks him, stands still and bursts; one cut for every shot; straight through him; the blade empties into him: a star behind him and a short burst of shards out of his back', GREENS, () => SHOTCUT.power.look, (v) => (SHOTCUT.power.look = v)),
        ...choice('BEAT', 'the beat of the surges in a clash with his ultimate or the great orb', BEATS, () => SHOTCUT.duel.beatK, (v) => (SHOTCUT.duel.beatK = v)),
        ...choice('SPEED', 'the speed of the whole game', [['×0.25', 0.25], ['×0.5', 0.5], ['×1', 1]], () => this.game.debugTimeScale ?? 1, (v) => this.lab.setTimeScale?.(v)),
        ...choice('IN FIGHTS', 'the rule in the game itself, outside this range (?shotcut=0: off)', [['off', false], ['on', true]], () => this.real, (v) => this._real(v)),
      ];
    } catch (err) {
      console.error('[shotcut] panel build failed', err);
      this.root?.remove?.();
      this.root = null;
    }
  }

  update(dt) {
    const want = this.wanted;
    if (want && !this.root && !this._tried) {
      this._tried = true;
      this._build();
    }
    if (!this.root) return;
    setClass(this.root, 'hid', !want);
    if (!want) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.12;
    const sc = this.game.shotCut, L = this.last;
    setClass(this.root, 'beside', !!this.lab.trainingPanel?.open);
    setText(this.nStreak, String(sc.streak));
    setText(this.nBest, String(sc.best));
    setText(this.nPower, `${sc.power.n}/${SHOTCUT.power.cap}`);
    setText(this.said, L.text);
    setClass(this.said, 'bad', L.bad);
    const pc = (s) => `${(100 * (Math.min(T1, Math.max(T0, s)) - T0)) / (T1 - T0)}%`;
    this.zone.style.left = pc(0);
    this.zone.style.width = `${(100 * SHOTCUT.after * SHOTCUT.window) / (T1 - T0)}%`;
    this.tick.style.left = pc(L.at);
    this.tick.style.opacity = Number.isFinite(L.at) ? '1' : '0';
    setClass(this.tick, 'bad', L.bad);
    const cur = this.T.cur?.id;
    for (const r of this.rows) if (r.el) setClass(r.el, 'on', r.id === cur);
    setClass(this.fight, 'on', cur === 'fight');
    for (const p of this.picks) setClass(p.el, 'on', p.get() === p.v);
  }
}
