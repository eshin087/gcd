// ADR-astra-practice. The Lab places the fighters and fires one move. Only the player answers.
import { RUSH_KEY, rushUrl } from '../game/rush.js';
import { Unlocks } from '../game/unlocks.js';
import { lessons, adviceFor, verdict, drillFor, passed } from './astraLessons.js';
export { lessons, adviceFor, verdict };

// Only these two existing techniques can be used. The fox's reward remains a keepsake (ADR-148).
function rewardList(getLevel) {
  return [
    { level: 'fox', ...getLevel('fox').reward, hint: 'Keepsake only · decoy unavailable' },
    { level: 'grove', id: 'oneBreath', name: 'One Breath', hint: 'Hold {block} and charge {heavy}, then release' },
    { level: 'code', ...getLevel('code').reward, hint: 'Hold {block} and tap {dodge} without moving' },
  ];
}

const progressKey = 'practice.astra.v1';
const lessonKeys = ['drill', 'stage', 'rush', 'repeatMove', 'repeatPhase', 'repeatTell', 'returnRush', 'opener'];

function progress(storage, rewards) {
  let data;
  try { data = JSON.parse(storage?.getItem(progressKey)); } catch { /* use memory */ }
  return {
    cleared: new Set(lessons.filter(l => Array.isArray(data?.cleared) && data.cleared.includes(l.id)).map(l => l.id)),
    won: new Set(rewards.filter(r => Array.isArray(data?.won) && data.won.includes(r.id)).map(r => r.id)),
  };
}

function device(game) {
  return game.gamepad?.active ? game.gamepad.layout || 'pad' : game.touch?.active ? 'touch' : 'keys';
}

export function promptText(game, text) {
  const pad = game.gamepad, keys = game.input.bindings;
  return text?.replace(/\{(\w+)\}/g, (_, action) => {
    if (pad?.active) return action === 'move' ? 'LS' : pad.actionText(action) || action;
    if (game.touch?.active) return ({ move: 'stick', block: 'BLOCK', pause: '||', sprint: 'stick rim', attack: 'ATTACK', heavy: 'HEAVY', flask: 'FLASK', dodge: 'DODGE' })[action] || action;
    return action === 'move' ? keys.moveText() : keys.keyText(action);
  });
}

export function practicePlan(search, getLevel) {
  const q = new URLSearchParams(search);
  // Rush and the Lab's own scripted takes keep sole control of their pages.
  if (['rush', 'training', 'show', 'lab', 'hauler'].some(k => q.has(k))) return new Practice(null, new URLSearchParams(), getLevel);
  if (q.get('drill') === 'repeat' && getLevel(q.get('level')) && q.has('repeatMove')) {
    // The actor's public Lab list is checked at mount, before anything can be triggered.
    return new Practice({ id: 'repeat', level: getLevel(q.get('level')).id, move: q.get('repeatMove'),
      phase: Number(q.get('repeatPhase')), tell: q.get('repeatTell'), goal: 'replay' }, q, getLevel);
  }
  const lesson = lessons.find(x => x.id === q.get('drill')) ?? (q.has('level') || q.get('drill') === 'field' ? null : lessons[0]);
  return new Practice(lesson, q, getLevel);
}

// A drill accepts a held guard before the cue and after contact. Waiting for idle
// here would turn a correct hold into the Lab's settle / completion timeout.
function lessonRunner(game) {
  // Reuse the installed Lab's Training class without importing its async module graph a second time.
  const Training = game.lab.training.constructor;
  class LessonRunner extends Training {
    // The Hauler runs a move directly, without a duelist brain.
    moving() {
      return !!this.d?.move || super.moving();
    }

    _bossFree() {
      return !this.d?.move && super._bossFree();
    }

    _heroFree() {
      return this.p?.state === 'block' || super._heroFree();
    }
  }
  return new LessonRunner(game);
}

// Only offer a return for a coherent, unfinished scored run. Never give Rush the
// real session here. Even its constructor can remove a completed or stale run.
function savedRush(raw, levels = []) {
  let s;
  try { s = JSON.parse(raw); } catch { return null; }
  if (s?.v !== 1 || s.done !== false || s.void !== null || typeof s.live !== 'boolean' || typeof s.id !== 'string') return null;

  const count = n => Number.isSafeInteger(n) && n >= 0;
  if (!count(s.index) || !count(s.deaths) || !count(s.flasks) || !Number.isFinite(s.levelMs) || s.levelMs < 0) return null;
  const { order, index, splits } = s;
  if (!Array.isArray(order) || index >= order.length || order.length > levels.length ||
      new Set(order).size !== order.length || !order.every(id => levels.some(l => l.id === id))) return null;
  if (!Array.isArray(splits) || splits.length !== index ||
      !splits.every((split, i) => split?.level === order[i] && split.eligible !== false &&
        count(split.timeMs) && count(split.deaths))) return null;
  return { level: levels.find(l => l.id === order[index]), live: s.live };
}

class Practice {
  // Only Exit can inspect the scored key. The field's own Rush stays on its separate key.
  session(storage) {
    this.storage = storage;
    this.progress = progress(storage, this.rewards);
    this.readRush = () => storage?.getItem(RUSH_KEY);
    if (!storage || this.lesson) return null;
    return {
      getItem: k => storage.getItem('practice.' + k),
      setItem: (k, v) => storage.setItem('practice.' + k, v),
      removeItem: k => storage.removeItem('practice.' + k),
    };
  }

  constructor(lesson, query, getLevel) {
    // Boot already loaded the registry. Reimporting the async level graph here stalls the web bundle.
    this.getLevel = getLevel;
    this.rewards = rewardList(getLevel);
    this.lesson = lesson;
    this.query = query;
    this.progress = progress(null, this.rewards);
  }

  unlocks() {
    const unlocks = new Unlocks(null);
    for (const id of this.progress.won) if (id !== 'paperDouble') unlocks.grant(id);
    return unlocks;
  }

  save() {
    const { cleared, won } = this.progress;
    try {
      this.storage?.setItem(progressKey, JSON.stringify({ cleared: [...cleared], won: [...won] }));
    } catch { this.storage = null; }
  }

  // Only a field victory carries a reward across practice page loads. A Lab toggle never does.
  reward() {
    const r = this.rewards.find(r => r.level === this.game.level.id);
    if (!r || this.lesson || this.progress.won.has(r.id)) return;
    this.progress.won.add(r.id);
    this.save();
    this.notice.textContent = 'Practice · ' + r.name + ' · ' + promptText(this.game, r.hint) + ' ';
  }

  lessonUrl(drill, kill) {
    const url = new URL(location.href), q = url.searchParams;
    for (const key of [...lessonKeys, 'training', 'lab', 'show', 'hauler', 'boss']) q.delete(key);
    q.set('astraPractice', '1');
    q.set('level', drill.level);
    q.set('drill', drill.id);
    if (kill) {
      q.set('repeatMove', kill.attack);
      q.set('repeatPhase', this.game.dragon.phase || 1);
      q.set('repeatTell', kill.tell || '');
    }
    if (this.game.rush?.active || this.query.has('returnRush')) q.set('returnRush', '1');
    return url.href;
  }

  fight() {
    const id = this.game.level.id;
    if (this.query.has('returnRush')) location.assign(rushUrl(id, this.fieldUrl(location.href)));
    else {
      const url = new URL(this.fieldUrl(location.href));
      url.searchParams.set('level', id);
      url.searchParams.set('opener', 'fight');
      location.assign(url.href);
    }
  }

  fieldUrl(href) {
    const url = new URL(href);
    for (const k of lessonKeys) url.searchParams.delete(k);
    url.searchParams.set('drill', 'field');
    return url.href;
  }

  // Check again on click, including after browser history restores this page.
  // A changed destination or death warning needs a fresh click.
  refreshExit() {
    let raw;
    try { raw = this.readRush?.() ?? null; } catch {
      if (!this.resume) return false;
      this.exit.textContent = 'Retry';
      this.hint.textContent = 'Could not check your saved Rush. Try again.';
      this.lastRush = undefined;
      return true;
    }
    if (raw === this.lastRush) return false;
    this.lastRush = raw;
    const saved = raw && savedRush(raw, this.game.levels);
    if (!saved && !this.resume) return false;
    this.resume = saved;
    this.exit.textContent = saved ? 'Resume Rush' : 'Exit';
    this.exit.setAttribute('aria-describedby', saved ? 'astra-rush-return' : '');
    this.hint?.remove();
    if (this.note) {
      this.note.style.whiteSpace = 'normal';
      this.note.style.width = saved ? 'max-content' : '';
      this.note.style.maxWidth = saved ? 'calc(100vw - 24px)' : '';
    }
    if (saved) {
      const hint = this.hint = document.createElement('small');
      hint.id = 'astra-rush-return';
      hint.style.display = 'block';
      hint.textContent = saved.level.name + (saved.live ? ' · Resuming mid-fight counts as one death.' : '');
      this.exit.parentNode.append(hint);
    }
    return true;
  }

  leave() {
    if (this.refreshExit()) return;
    const url = new URL(location.href);
    if (this.resume) {
      // Lab, technique and other practice switches could void the resumed run.
      url.search = url.hash = '';
      location.assign(rushUrl(this.resume.level.id, url.href));
      return;
    }
    for (const key of ['astraPractice', ...lessonKeys]) url.searchParams.delete(key);
    location.assign(url.href);
  }

  advice(kill) {
    const source = this.source?.attack === kill.attack ? this.source : kill;
    return promptText(this.game, adviceFor(this.game.level.id, source));
  }

  mount(game) {
    this.game = game;
    if (this.lesson?.goal === 'replay') this.prepareReplay();
    game.eligibility.void('lab');
    game.events.on('player:hurt', e => { if (e.hp <= 0) this.kind = e.kind; });
    game.events.on('combat:answer', e => {
      if (e.dead) this.source = { ...e, kind: this.kind };
      if (this.runner?.ph === 'run') this.answers.push(e);
    });
    game.events.on('game:retry', () => { this.kind = this.source = null; });
    const style = document.createElement('style');
    style.textContent = `
      #astra-field { position:fixed; top:env(safe-area-inset-top,0px); left:50%; transform:translateX(-50%);
        z-index:30; background:#17130fef; color:#efd29d; font:12px/1.5 monospace; white-space:nowrap;
        box-sizing:border-box; padding:0 8px; pointer-events:auto }
      .ab-title.gm > #astra-field { z-index:auto }
      @media(max-width:1180px) {
        .ab-title.gm > #astra-field { position:static; transform:none; flex:none; align-self:center;
          text-align:center; margin-bottom:5px; max-width:100% !important }
      }
      @media(max-width:540px) {
        .ab-title.gm > #astra-field ~ .gm-top { flex-wrap:wrap; justify-content:center; gap:6px 14px }
        .ab-title.gm > #astra-field ~ .gm-top .gm-corner { flex-wrap:wrap; justify-content:center; gap:4px }
      }
      .ab-banner .recap.on { white-space:normal; overflow-wrap:anywhere; padding:0 3vw; color:#ddd6c8 }
      #astra-practice { position:fixed; z-index:18; top:18%; left:2vw; width:min(360px,43vw); max-height:75vh; overflow:auto;
        box-sizing:border-box; padding:10px 13px; border-left:2px solid #dcad68; color:#fff7df;
        background:#100e0df0; font:14px/1.38 Consolas,monospace; pointer-events:none }
      #astra-field button, #astra-after button, #astra-practice select {
        background:#26221d; border:1px solid #77634a; color:#ffe2ae; font:inherit; padding:6px; cursor:pointer }
      #astra-field button { margin:2px }
      #astra-field { max-width:calc(100vw - 16px); white-space:normal; text-align:center }
      #astra-practice nav { display:flex; flex-wrap:wrap; gap:5px; margin-top:6px }
      #astra-practice nav[hidden] { display:none }
      #astra-practice nav button { margin:0; flex:auto }
      #astra-practice nav button[data-selected=true], #astra-practice[data-pad=false] nav button:first-child { color:#1b1007; background:#efc581; font-weight:bold }
      #astra-practice [role=status] { color:#ebc78c }
      #astra-practice [data-cleared=true] { color:#9fe0b3 }
      #astra-after { position:fixed; z-index:32; bottom:calc(50% + 65px); left:50%; transform:translateX(-50%);
        width:min(96vw,560px); text-align:center; font:14px/1.3 Consolas,monospace }
      #astra-after button { min-height:42px; margin:3px; padding:6px 12px }
      #astra-after button:first-child { background:#e7bc78; color:#180e06; font-weight:bold }
      #astra-practice select { width:100%; margin:6px 0; pointer-events:auto; font-size:.93em }
      #astra-practice button[data-selected=true] { outline:2px solid #ffdba6; color:#fff }
      #astra-practice small:last-child { color:#b7aa98; margin-top:4px; font-size:11px; line-height:1.4 }
      #astra-practice strong { color:#f6c47b; font-size:.9em; letter-spacing:.06em }
      #astra-practice div { margin:5px 0 }
      #astra-practice small:not([hidden]) { display:block; color:#c7c3b9 }
      #astra-practice button { pointer-events:auto; background:#26221d; color:#ffe2ae; cursor:pointer;
        border:1px solid #77634a; font:inherit; padding:5px 8px; margin:4px 5px 2px 0 }
      #astra-practice button:focus-visible, #astra-practice button:hover { outline:1px solid #ffdba6 }
      @media(max-width:650px) { #astra-practice { width:96vw; font-size:12px; padding:6px 8px; top:16% } }
      @media(pointer:coarse) {
        #astra-practice button, #astra-practice select { min-height:40px }
        #astra-practice { pointer-events:auto }
        #astra-practice[data-running=true] { pointer-events:none }
      }
      @media(max-height:500px) { #astra-practice { width:36vw; font-size:11px; padding:4px 6px; top:12% }
        #astra-practice button { padding:4px 5px }
        #astra-practice small:last-child { display:none }
        #astra-after { font-size:12px; bottom:calc(55% + 64px) }
        .ab-banner.k-death { top:45% }
        .ab-banner.k-death .sub { margin-top:55px; letter-spacing:.05em }
        .ab-banner .recap.on { margin-top:74px; line-height:14px } }
    `;
    document.head.append(style);
    if (!this.lesson) {
      const note = document.createElement('aside');
      note.id = 'astra-field';
      this.notice = document.createElement('span');
      this.notice.textContent = 'Practice · unscored ';
      const drills = document.createElement('button');
      drills.textContent = 'Drills';
      drills.onclick = () => location.assign(this.lessonUrl(lessons.find(l => l.level === game.level.id) || lessons[0]));
      game.events.on('game:victory', () => this.reward());
      const exit = document.createElement('button');
      exit.textContent = 'Exit';
      exit.onclick = () => this.leave();
      note.append(this.notice, drills, exit);
      document.body.append(note);
      this.note = note;
      this.title = document.querySelector?.('.ab-title.gm');
      this.exit = exit;
      this.refreshExit();
      this.installDefeat();
      if (!game.rush?.active) {
        const opener = this.query.get('opener');
        if (opener === 'fight' || (opener === 'breath' && game.level.id === 'cinderwood')) this.openFight(opener);
      }
      return;
    }
    this.runner = lessonRunner(game);
    this.panel = document.createElement('section');
    this.panel.id = 'astra-practice';
    document.body.append(this.panel);
    const add = tag => this.panel.appendChild(document.createElement(tag));
    this.heading = add('strong');
    this.cue = add('div');
    this.status = add('div');
    this.status.setAttribute('role', 'status');
    this.controls = add('small');
    this.buttons = add('nav');
    const button = (label, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onpointerdown = e => e.stopPropagation();
      b.onmousedown = e => e.stopPropagation();
      b.onclick = () => { b.blur(); fn(); };
      this.buttons.append(b);
      return b;
    };
    this.selector = add('select');
    this.selector.setAttribute('aria-label', 'Choose a drill');
    this.selector.onkeydown = e => e.stopPropagation();
    this.selector.onchange = () => {
      const choice = lessons.find(l => l.id === this.selector.value);
      this.selector.blur();
      if (choice) this.choose(choice);
    };
    this.fillSelector();
    this.progressText = add('small');
    this.rewardText = add('small');
    this.rewardText.textContent = 'Field wins · ' + this.rewards.map(r => this.progress.won.has(r.id)
      ? r.name + (r.usable === false ? ' (keepsake)' : ' ✓') : this.getLevel(r.level).boss.split(',')[0] + ' → ' + r.name).join('  /  ');
    this.retry = button('Start', () => this.run());
    this.advance = button('Next', () => this.next());
    this.rematch = button(this.query.has('returnRush') ? 'Back to Rush' : 'Fight boss', () => this.fight());
    this.field = button('Field', () => location.assign(this.fieldUrl(location.href)));
    this.exit = button('Exit', () => this.leave());
    this.refreshExit();
    game.events.on('combat:clash', () => { if (this.runner.ph === 'run') this.clash = true; });
    game.events.on('player:mikiri', () => { if (this.runner.ph === 'run') this.mikiri = true; });
    game.events.on('player:lock', e => { if (this.runner.ph === 'run') this.lock = e.phase; });
    game.events.on('game:retry', () => { this.resetPending = true; });
    this.actions = [this.retry, this.advance, this.rematch, this.field, this.exit];
    this.selected = 0;
    this.attempt = 0;
    this.ready();
  }

  fillSelector() {
    this.selector.textContent = '';
    for (const l of this.lesson.goal === 'replay' ? [this.lesson, ...lessons] : lessons) {
      const option = document.createElement('option');
      option.value = l.id;
      const mark = this.progress.cleared.has(l.id) ? '✓ ' : '';
      option.textContent = mark + this.getLevel(l.level).name + ' · ' + l.title;
      this.selector.append(option);
    }
    this.selector.value = this.lesson.id;
  }

  prepareReplay() {
    const l = this.lesson, g = this.game;
    const move = g.dragon.debug.abilities?.().find(a => a.name === l.move);
    if (!move) {
      this.lesson = lessons.find(item => item.level === g.level.id);
      return;
    }
    l.title = move.label + ' · replay';
    l.phase = Math.max(move.phase || 1, [1, 2, 3, 4].includes(l.phase) ? l.phase : 1);
    l.cue = adviceFor(l.level, { attack: l.move, tell: l.tell || move.tell }) || 'Watch the tell and try a response.';
    // Leave time for projectiles still travelling after the attack ends.
    l.until = t => t.t > 4 && !t.moving() && t.heroFree();
    l.max = 18;
  }

  // A shareable field exercise. Damage, burn and the recap all come from the Wyrm's own attack.
  openFight(opener) {
    const g = this.game;
    g.flow.debug.toState('boss');
    const d = g.dragon, p = g.player;
    const spot = g.flow.quickSpot();
    if (!spot) return;
    p.debug.teleport(spot.x, spot.z);
    g.cameraRig.snap(p.position);
    if (opener === 'breath') {
      p.hp = 1;
      d.debug.trigger('breath');
    }
  }

  installDefeat() {
    this.after = document.createElement('nav');
    this.after.id = 'astra-after';
    this.after.hidden = true;
    this.study = document.createElement('button');
    this.again = document.createElement('button');
    this.study.onclick = () => this.openDrill();
    this.again.onclick = () => { this.retryRequested = true; };
    this.after.append(this.study, this.again);
    document.body.append(this.after);
  }

  openDrill() {
    const g = this.game;
    if (g.state !== 'dead' || g.flow.respawning || this.after.hidden) return;
    const target = this.match || lessons.find(l => l.level === g.level.id);
    if (target) location.assign(this.lessonUrl(target, target.id === 'repeat' ? g.flow.moves.killedBy : null));
  }

  // Called before the flow's any-button dismissal. Never consume a remapped flask as a respawn.
  defeat() {
    const g = this.game;
    if (this.lesson) return g.input.actPressed('interact') ? 'retry' : null;
    const kill = g.flow.moves.killedBy;
    if (this.after.hidden) {
      this.after.hidden = false;
      this.retryRequested = false;
      this.match = drillFor(g.level.id, kill.attack);
      if (!this.match && g.dragon.debug.abilities?.().some(a => a.name === kill.attack))
        this.match = { level: g.level.id, id: 'repeat' };
      this.lastDevice = null;
    }
    if (this.lastDevice !== device(g) || this.version !== g.input.bindings.version) {
      this.lastDevice = device(g);
      this.version = g.input.bindings.version;
      const touch = this.lastDevice === 'touch';
      const label = this.match ? 'Practice ' + g.flow.moveLabel(kill.attack) : 'Browse drills';
      this.study.textContent = touch ? label : promptText(g, '{flask} · ' + label);
      this.again.textContent = touch ? 'Fight again' : promptText(g, '{interact} · Fight again');
      g.hud?.bannerRecap?.(g.flow.deathRecap());
    }
    if (g.input.actPressed('flask')) {
      this.openDrill();
      return 'study';
    }
    if (this.retryRequested || g.input.actPressed('interact')) {
      this.retryRequested = false;
      this.after.hidden = true;
      return 'retry';
    }
    return null;
  }

  ready() {
    const game = this.game;
    this.runner.stop();
    this.running = this.resetPending = false;
    this.hold = 0;
    this.firstPoll = true;
    this.result = '';
    game.flow.debug.toState('boss');
    game.dragon.debug.setAI(false);
    this.origin = game.dragon.position.clone();
    this.facing = game.dragon.yaw;
    const gap = this.lesson.level === 'cinderwood' ? 6 : 3;
    game.player.debug.teleport(this.origin.x + Math.sin(this.facing) * gap, this.origin.z + Math.cos(this.facing) * gap);
    game.cameraRig.snap(game.player.position);
    this.paint();
  }

  next() {
    this.choose(lessons[(lessons.indexOf(this.lesson) + 1) % lessons.length]);
  }

  choose(choice) {
    if (choice.level !== this.lesson.level || this.lesson.goal === 'replay' || this.lesson.goal === 'lock') {
      location.assign(this.lessonUrl(choice));
      return;
    }
    this.hold = 0;
    this.result = '';
    this.lesson = choice;
    this.attempt = 0;
    this.selected = 0;
    this.selector.value = choice.id;
    history.replaceState(null, '', this.lessonUrl(choice));
    this.paint();
  }

  run() {
    if (this.game.state !== 'boss' || this.running) return;
    this.hold = 0;
    this.selected = 0;
    this.game.flow.moves.reset();
    this.running = true;
    this.attempt++;
    this.answers = [];
    this.lock = null;
    this.clash = this.mikiri = this.stepped = this.rolled = this.fired = false;
    this.result = '';
    this.runner.run({
      ...this.lesson, answer: 'none', god: false, streak: 0, tail: 0.25,
      at: t => {
        t.d.position.copy(this.origin);
        t.d.yaw = this.facing;
      },
      go: t => {
        const phase = this.lesson.goal === 'lock' ? 3 : this.lesson.phase;
        if (phase > t.d.phase) {
          if (t.d.debug.setForm) t.d.debug.setForm(phase);
          else t.d.enterPhase?.(phase);
        }
        this.start = t.p.position.clone();
        this.fired = t.d.debug.trigger(this.lesson.move) !== false;
      },
      tick: t => {
        if (t.p.state === 'roll') this.rolled = true;
        if (t.p.state === 'sprint' && Math.abs(t.p.position.x - this.start.x) > 0.8) this.stepped = true;
      },
    });
    this.paint();
  }

  update(dt) {
    const g = this.game;
    if (!this.lesson) {
      // On narrow titles, make space in the layout. A fixed notice can
      // otherwise cover the logo and the buttons in the top corner.
      if ((g.state !== 'dead' || g.flow.respawning) && !this.after.hidden) this.after.hidden = true;
      if (this.title) {
        const host = g.state === 'title' ? this.title : document.body;
        if (this.note.parentNode !== host) host.prepend(this.note);
      }
      const hidden = !['title', 'paused', 'dead', 'victory'].includes(g.state);
      if (this.note.hidden !== hidden) this.note.hidden = hidden;
      return;
    }
    if (this.resetPending && g.state !== 'paused') this.ready();
    const hidden = g.state !== 'boss' || g.lab.open;
    if (this.panel.hidden !== hidden) this.panel.hidden = hidden;
    if (this.panel.hidden) {
      this.hold = 0;
      return;
    }
    // Each gesture starts here. A pad held across navigation reports a press on its first poll.
    if (this.device !== device(g) || this.version !== g.input.bindings.version || this.hud !== g.prefs.get('hud')) this.paint();
    const pressed = g.input.actPressed('interact') && !(this.firstPoll && g.gamepad?.active);
    // The gamepad polls once per frame. At low frame rates several simulation steps see that edge.
    const direction = this.canNavigate && (g.gamepad.eff?.[14] ? -1 : g.gamepad.eff?.[15] ? 1 : 0);
    const step = !this.firstPoll && direction && !this.direction;
    this.direction = direction;
    this.firstPoll = false;
    if (this.running) {
      this.runner.update(dt);
      if (this.runner.ph === 'done') {
        this.running = false;
        this.result = verdict(this.lesson, this);
        this.cleared = passed(this.lesson, this);
        if (this.cleared && !this.progress.cleared.has(this.lesson.id)) {
          this.progress.cleared.add(this.lesson.id);
          this.save();
          this.fillSelector();
        }
        this.runner.stop();
        this.paint();
      }
    } else if (pressed || (this.hold && g.input.act('interact'))) {
      this.hold += dt;
      if (this.hold >= 0.65) { this.hold = 0; this.next(); }
    } else if (this.hold) {
      this.hold = 0;
      if (this.selected === 0) this.run();
      else this.actions[this.selected].onclick();
    } else if (step) {
      this.selected = (this.selected + direction + this.actions.length) % this.actions.length;
      this.paint();
    }
  }

  paint() {
    const g = this.game, l = this.lesson;
    const text = s => promptText(g, s);
    this.version = g.input.bindings.version;
    this.device = device(g);
    this.hud = g.prefs.get('hud');
    this.canNavigate = g.gamepad?.active && !g.input.bindings.padAction(14) && !g.input.bindings.padAction(15);
    if (!this.canNavigate) this.selected = 0;
    this.panel.setAttribute('data-pad', String(!!this.canNavigate));
    this.actions.forEach((b, i) => b.setAttribute('data-selected', String(!!this.canNavigate && i === this.selected)));
    this.heading.textContent = (l.goal === 'replay' ? 'REPLAY' : 'PRACTICE') + ' · ' + this.getLevel(l.level).boss.split(',')[0] + ' · ' + g.flow.moveLabel(l.move);
    this.cue.textContent = text(l.id === 'step' && g.touch.active && !g.gamepad?.active
      ? 'Push the stick sideways to the rim as he winds up. Keep sprinting.' : l.cue);
    this.status.setAttribute('data-cleared', String(!!this.result && this.cleared));
    this.status.textContent = this.running ? 'Attempt ' + this.attempt : this.result
      ? '#' + this.attempt + (this.cleared ? '  ✓ ' : '  ') + this.result
      : l.goal === 'replay' ? 'Free replay · ungraded' : l.title;
    this.selector.hidden = this.progressText.hidden = this.rewardText.hidden = this.running;
    this.progressText.textContent = this.progress.cleared.size + '/' + lessons.length + ' cleared · practice only' +
      (this.storage ? ' · this tab' : ' · this page');
    this.panel.setAttribute('data-running', String(this.running));
    this.buttons.hidden = this.running;
    this.controls.hidden = this.running;
    this.retry.textContent = this.attempt ? 'Retry' : 'Start';
    this.controls.textContent = text(this.canNavigate ? 'D-pad ← → select · {interact} confirm · hold for next'
      : this.device === 'touch' ? '' : 'Tap {interact} to play · hold for next · {pause} Settings');
    this.controls.style.whiteSpace = 'pre-line';
    this.panel.style.fontSize = `clamp(11px, ${14 * g.prefs.get('hud')}px, min(4vw, 3.4vh))`;
  }
}
